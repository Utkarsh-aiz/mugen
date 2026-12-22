import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth'
import {
  doc,
  getDoc,
  getFirestore,
  setDoc,
} from 'firebase/firestore'
import type {
  AppSettings,
  GoogleUserProfile,
  SyncBundle,
} from '../types/habit'
import { applyMergedSyncBundle, buildSyncBundle } from './storage'
import { mergeSyncBundles } from './syncMerge'

const FIREBASE_CONFIG_KEY = 'htp_firebase_config_v1'
const FIREBASE_META_KEY = 'htp_firebase_sync_meta_v1'
const LAN_SYNC_URL_KEY = 'htp_lan_sync_url_v1'
const LAN_SYNC_CODE_KEY = 'htp_lan_sync_code_v1'
const LAN_SYNC_PIN_KEY = 'htp_lan_sync_pin_v1'
const LAN_SYNC_ENABLED_KEY = 'htp_lan_sync_enabled_v1'
const LAN_LAST_SYNC_KEY = 'htp_lan_last_sync_v1'

export interface FirebaseWebConfig {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket?: string
  messagingSenderId?: string
  appId: string
}

export interface StoredGoogleSession {
  user: GoogleUserProfile
  lastSyncedAt?: string | null
}

/**
 * Parses either raw JSON or a JS snippet copied straight from Firebase Console
 * (e.g. `const firebaseConfig = { apiKey: "...", authDomain: "...", ... };`).
 */
export function parseFirebaseConfigText(raw: string): FirebaseWebConfig | null {
  const text = raw.trim()
  if (!text) return null

  // Try strict JSON first
  try {
    const parsed = JSON.parse(text) as Partial<FirebaseWebConfig>
    if (parsed.apiKey && parsed.authDomain && parsed.projectId && parsed.appId) {
      return {
        apiKey: String(parsed.apiKey),
        authDomain: String(parsed.authDomain),
        projectId: String(parsed.projectId),
        storageBucket: parsed.storageBucket ? String(parsed.storageBucket) : undefined,
        messagingSenderId: parsed.messagingSenderId
          ? String(parsed.messagingSenderId)
          : undefined,
        appId: String(parsed.appId),
      }
    }
  } catch {
    // Fall through to flexible JS object extraction
  }

  const extractField = (field: string): string => {
    const re = new RegExp(
      `["']?${field}["']?\\s*:\\s*["']([^"']+)["']`,
    )
    return text.match(re)?.[1]?.trim() ?? ''
  }

  const apiKey = extractField('apiKey')
  const authDomain = extractField('authDomain')
  const projectId = extractField('projectId')
  const appId = extractField('appId')
  if (!apiKey || !authDomain || !projectId || !appId) {
    return null
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: extractField('storageBucket') || undefined,
    messagingSenderId: extractField('messagingSenderId') || undefined,
    appId,
  }
}

export function getFirebaseConfig(): FirebaseWebConfig | null {
  try {
    const envKey = import.meta.env.VITE_FIREBASE_API_KEY
    const envDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN
    const envProject = import.meta.env.VITE_FIREBASE_PROJECT_ID
    const envAppId = import.meta.env.VITE_FIREBASE_APP_ID
    if (envKey && envDomain && envProject && envAppId) {
      return {
        apiKey: envKey,
        authDomain: envDomain,
        projectId: envProject,
        appId: envAppId,
      }
    }

    const raw = localStorage.getItem(FIREBASE_CONFIG_KEY)
    if (!raw) return null
    return parseFirebaseConfigText(raw)
  } catch {
    return null
  }
}

export function saveFirebaseConfigRaw(rawText: string): FirebaseWebConfig | null {
  const parsed = parseFirebaseConfigText(rawText)
  if (!parsed) return null
  try {
    localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(parsed))
  } catch {
    // ignore
  }
  return parsed
}

export function clearFirebaseConfig(): void {
  try {
    localStorage.removeItem(FIREBASE_CONFIG_KEY)
    localStorage.removeItem(FIREBASE_META_KEY)
  } catch {
    // ignore
  }
}

export function loadGoogleSession(): StoredGoogleSession | null {
  try {
    const raw = localStorage.getItem(FIREBASE_META_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredGoogleSession
    return parsed?.user?.email ? parsed : null
  } catch {
    return null
  }
}

export function saveGoogleSession(session: StoredGoogleSession | null): void {
  try {
    if (!session) localStorage.removeItem(FIREBASE_META_KEY)
    else localStorage.setItem(FIREBASE_META_KEY, JSON.stringify(session))
  } catch {
    // ignore
  }
}

export function getLanSyncConfig(): {
  url: string
  code: string
  pin: string
  autoEnabled: boolean
  lastSyncedAt: string | null
} {
  try {
    const publicEnvUrl = String(import.meta.env.VITE_PUBLIC_SYNC_URL || '').trim()
    const defaultUrl =
      publicEnvUrl ||
      (typeof window !== 'undefined' &&
      !Capacitor.isNativePlatform() &&
      window.location.origin.startsWith('http')
        ? window.location.origin
        : '')
    let savedCode = localStorage.getItem(LAN_SYNC_CODE_KEY) || ''
    if (!savedCode) {
      savedCode = `habit-${Math.random().toString(36).slice(2, 6)}`
      localStorage.setItem(LAN_SYNC_CODE_KEY, savedCode)
    }
    return {
      url: localStorage.getItem(LAN_SYNC_URL_KEY) || defaultUrl,
      code: savedCode,
      pin: localStorage.getItem(LAN_SYNC_PIN_KEY) || '',
      autoEnabled: localStorage.getItem(LAN_SYNC_ENABLED_KEY) === 'true',
      lastSyncedAt: localStorage.getItem(LAN_LAST_SYNC_KEY) || null,
    }
  } catch {
    return {
      url: '',
      code: 'habit-sync',
      pin: '',
      autoEnabled: false,
      lastSyncedAt: null,
    }
  }
}

export function setLanSyncConfig(
  url: string,
  code: string,
  opts?: { pin?: string; autoEnabled?: boolean; lastSyncedAt?: string },
): void {
  try {
    localStorage.setItem(LAN_SYNC_URL_KEY, url.trim().replace(/\/+$/, ''))
    if (code.trim()) localStorage.setItem(LAN_SYNC_CODE_KEY, code.trim())
    if (opts?.pin !== undefined) {
      localStorage.setItem(LAN_SYNC_PIN_KEY, opts.pin.trim())
    }
    if (opts?.autoEnabled !== undefined) {
      localStorage.setItem(LAN_SYNC_ENABLED_KEY, String(opts.autoEnabled))
    }
    if (opts?.lastSyncedAt !== undefined) {
      localStorage.setItem(LAN_LAST_SYNC_KEY, opts.lastSyncedAt)
    }
  } catch {
    // ignore
  }
}

export function parsePairInput(
  raw: string,
): { url?: string; code?: string } {
  const txt = raw.trim()
  if (!txt) return {}
  if (/^https?:\/\//i.test(txt)) {
    try {
      const parsed = new URL(txt)
      const pair = parsed.searchParams.get('pair') || undefined
      return {
        url: `${parsed.protocol}//${parsed.host}`,
        code: pair,
      }
    } catch {
      return {}
    }
  }
  return { code: txt.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64) }
}

function getOrInitFirebaseApp(config: FirebaseWebConfig): FirebaseApp {
  if (getApps().length > 0) {
    return getApp()
  }
  return initializeApp(config)
}

function userToProfile(user: User): GoogleUserProfile {
  return {
    email: user.email || 'google-user',
    name: user.displayName || user.email?.split('@')[0] || 'Google User',
    picture: user.photoURL || undefined,
  }
}

export function subscribeFirebaseAuth(
  onUserChange: (user: GoogleUserProfile | null) => void,
): () => void {
  const cfg = getFirebaseConfig()
  if (!cfg) return () => {}
  try {
    const app = getOrInitFirebaseApp(cfg)
    const auth = getAuth(app)
    return onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const profile = userToProfile(fbUser)
        const prev = loadGoogleSession()
        saveGoogleSession({
          user: profile,
          lastSyncedAt: prev?.lastSyncedAt ?? null,
        })
        onUserChange(profile)
      } else {
        onUserChange(null)
      }
    })
  } catch {
    return () => {}
  }
}

export async function signInWithGoogle(): Promise<StoredGoogleSession> {
  const cfg = getFirebaseConfig()
  if (!cfg) {
    throw new Error('Paste your Firebase config snippet first (1-step setup below).')
  }

  const app = getOrInitFirebaseApp(cfg)
  const auth = getAuth(app)
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })

  if (typeof window !== 'undefined' && window.desktop?.isElectron) {
    const clientId = String(import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID || '').trim()
    if (!clientId) {
      throw new Error(
        'Set VITE_GOOGLE_OAUTH_CLIENT_ID in .env for Electron system-browser Google Sign-In, or use instant Wi-Fi LAN Sync.',
      )
    }
    const oauth = await window.desktop.googleOAuthLoopback(clientId)
    if (oauth.error || (!oauth.idToken && !oauth.accessToken)) {
      throw new Error(oauth.error || 'System browser Google Sign-In was canceled.')
    }
    const credential = GoogleAuthProvider.credential(
      oauth.idToken || null,
      oauth.accessToken || null,
    )
    const cred = await signInWithCredential(auth, credential)
    const profile = userToProfile(cred.user)
    const prev = loadGoogleSession()
    const session: StoredGoogleSession = {
      user: profile,
      lastSyncedAt: prev?.lastSyncedAt ?? null,
    }
    saveGoogleSession(session)
    return session
  }

  if (Capacitor.isNativePlatform()) {
    // Note: Embedded WebViews may be blocked by Google OAuth policy; redirect or PWA is recommended.
    await signInWithRedirect(auth, provider)
    throw new Error(
      'Redirecting to Google Sign-In. Tip: If Android WebView blocks Google login, use the Mobile PWA in Chrome/Brave or instant QR Wi-Fi Sync!',
    )
  }

  const cred = await signInWithPopup(auth, provider)
  const profile = userToProfile(cred.user)
  const prev = loadGoogleSession()
  const session: StoredGoogleSession = {
    user: profile,
    lastSyncedAt: prev?.lastSyncedAt ?? null,
  }
  saveGoogleSession(session)
  return session
}

export async function signOutGoogle(): Promise<void> {
  const cfg = getFirebaseConfig()
  if (cfg && getApps().length > 0) {
    try {
      await signOut(getAuth(getApp()))
    } catch {
      // ignore
    }
  }
  saveGoogleSession(null)
}

export async function syncNowWithGoogleDrive(
  currentSettings: AppSettings,
): Promise<{
  session: StoredGoogleSession
  mergedApplied: boolean
  appliedData: Awaited<ReturnType<typeof applyMergedSyncBundle>> | null
}> {
  const cfg = getFirebaseConfig()
  if (!cfg) {
    throw new Error('Firebase config is not set.')
  }
  const app = getOrInitFirebaseApp(cfg)
  const auth = getAuth(app)
  const user = auth.currentUser
  if (!user) {
    throw new Error('Please sign in with Google first.')
  }

  const db = getFirestore(app)
  const syncDocRef = doc(db, 'users', user.uid, 'habitSync', 'bundle')
  const snap = await getDoc(syncDocRef)
  const remoteBundle = snap.exists() ? (snap.data() as SyncBundle) : null
  const localBundle = await buildSyncBundle(currentSettings)

  const { merged, changedLocal, changedRemote } = mergeSyncBundles(
    localBundle,
    remoteBundle,
  )

  let appliedData: Awaited<ReturnType<typeof applyMergedSyncBundle>> | null = null
  if (changedLocal) {
    appliedData = await applyMergedSyncBundle(merged)
  }

  if (changedRemote || !snap.exists()) {
    // Keep document safely under Firestore 1 MiB limit by capping oversized vision images
    const safeImages: Record<string, string> = {}
    for (const [k, v] of Object.entries(merged.visionImages ?? {})) {
      if (typeof v === 'string' && v.length < 400_000) {
        safeImages[k] = v
      }
    }
    await setDoc(syncDocRef, { ...merged, visionImages: safeImages })
  }

  const session: StoredGoogleSession = {
    user: userToProfile(user),
    lastSyncedAt: new Date().toISOString(),
  }
  saveGoogleSession(session)

  return {
    session,
    mergedApplied: changedLocal,
    appliedData,
  }
}

/** Native-safe HTTP JSON helper using CapacitorHttp on Android APK to avoid WebView mixed-content blocks */
async function httpJsonRequest<T>(
  url: string,
  options: {
    method?: 'GET' | 'POST'
    headers?: Record<string, string>
    body?: unknown
    timeoutMs?: number
  } = {},
): Promise<{ ok: boolean; status: number; data: T | null; error?: string }> {
  const method = options.method ?? 'GET'
  const timeoutMs = options.timeoutMs ?? 5000

  if (Capacitor.isNativePlatform()) {
    try {
      const res = await CapacitorHttp.request({
        url,
        method,
        headers: options.headers,
        data: options.body,
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      })
      const ok = res.status >= 200 && res.status < 300
      const data =
        typeof res.data === 'string'
          ? (JSON.parse(res.data) as T)
          : ((res.data ?? null) as T | null)
      return { ok, status: res.status, data }
    } catch (err) {
      return {
        ok: false,
        status: 0,
        data: null,
        error: err instanceof Error ? err.message : 'Network error',
      }
    }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      method,
      headers: options.headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    })
    clearTimeout(timer)
    let data: T | null = null
    try {
      data = (await res.json()) as T
    } catch {
      data = null
    }
    return { ok: res.ok, status: res.status, data }
  } catch (err) {
    clearTimeout(timer)
    return {
      ok: false,
      status: 0,
      data: null,
      error: err instanceof Error ? err.message : 'Network error',
    }
  }
}

export async function discoverLanServer(
  preferredUrl?: string,
): Promise<string | null> {
  const candidates: string[] = []
  if (preferredUrl && /^https?:\/\//i.test(preferredUrl)) {
    candidates.push(preferredUrl.replace(/\/+$/, ''))
  }
  // Probe common home Wi-Fi & mobile hotspot ranges on port 4173
  for (const prefix of ['192.168.1', '192.168.0']) {
    for (let i = 1; i <= 35; i++) {
      candidates.push(`http://${prefix}.${i}:4173`)
    }
  }
  for (const prefix of ['192.168.43', '10.0.0']) {
    for (let i = 1; i <= 15; i++) {
      candidates.push(`http://${prefix}.${i}:4173`)
    }
  }

  const unique = [...new Set(candidates)]
  const batchSize = 20
  for (let i = 0; i < unique.length; i += batchSize) {
    const chunk = unique.slice(i, i + batchSize)
    const hit = await Promise.all(
      chunk.map(async (baseUrl) => {
        const res = await httpJsonRequest<{ ok?: boolean; app?: string }>(
          `${baseUrl}/api/ping`,
          { timeoutMs: 650 },
        )
        return res.ok && (res.data?.app === 'mugen' || res.data?.app === 'habit-tracker-pro')
          ? baseUrl
          : null
      }),
    )
    const found = hit.find(Boolean)
    if (found) return found
  }
  return null
}

export async function syncWithLanServer(
  serverBaseUrl: string,
  syncCode: string,
  currentSettings: AppSettings,
  pin = '',
): Promise<{
  mergedApplied: boolean
  appliedData: Awaited<ReturnType<typeof applyMergedSyncBundle>> | null
  syncedAt: string
}> {
  const cleanUrl = serverBaseUrl.trim().replace(/\/+$/, '')
  const cleanCode = syncCode.trim()
  const cleanPin = pin.trim()
  if (!cleanUrl || !cleanCode) {
    throw new Error('Enter both the Sync Server URL and Sync Code.')
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)/i.test(cleanUrl) && Capacitor.isNativePlatform()) {
    throw new Error(
      'Cannot use 127.0.0.1 / localhost from your phone — enter your PC LAN IP (e.g. http://192.168.1.9:4173) or tap Find PC.',
    )
  }

  const headers: Record<string, string> = {}
  if (cleanPin) headers['X-Sync-Pin'] = cleanPin

  const getRes = await httpJsonRequest<{ bundle?: SyncBundle | null; error?: string }>(
    `${cleanUrl}/api/lan-sync?key=${encodeURIComponent(cleanCode)}`,
    { method: 'GET', headers, timeoutMs: 5500 },
  )

  if (getRes.status === 0) {
    throw new Error(
      `Cannot connect to ${cleanUrl}. Check both devices are on the same Wi-Fi and port 4173 is open on PC firewall.`,
    )
  }
  if (getRes.status === 403) {
    throw new Error(getRes.data?.error || 'Incorrect Sync PIN for this room.')
  }
  if (!getRes.ok && getRes.status !== 404) {
    throw new Error(getRes.data?.error || `Sync read failed (${getRes.status})`)
  }

  const remoteBundle = getRes.data?.bundle ?? null
  const localBundle = await buildSyncBundle(currentSettings)
  const { merged, changedLocal, changedRemote } = mergeSyncBundles(
    localBundle,
    remoteBundle,
  )

  let appliedData: Awaited<ReturnType<typeof applyMergedSyncBundle>> | null = null
  if (changedLocal) {
    appliedData = await applyMergedSyncBundle(merged)
  }

  if (changedRemote || !remoteBundle) {
    const postRes = await httpJsonRequest<{ ok?: boolean; error?: string }>(
      `${cleanUrl}/api/lan-sync?key=${encodeURIComponent(cleanCode)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: merged,
        timeoutMs: 7000,
      },
    )
    if (postRes.status === 403) {
      throw new Error(postRes.data?.error || 'Incorrect Sync PIN for this room.')
    }
    if (!postRes.ok) {
      throw new Error(postRes.data?.error || `Sync upload failed (${postRes.status})`)
    }
  }

  const syncedAt = new Date().toISOString()
  setLanSyncConfig(cleanUrl, cleanCode, {
    pin: cleanPin,
    autoEnabled: true,
    lastSyncedAt: syncedAt,
  })

  return {
    mergedApplied: changedLocal,
    appliedData,
    syncedAt,
  }
}

/** Serverless portable Snapshot Token for static hosting (copy on device A, paste & merge on device B) */
export async function exportPortableSyncToken(
  currentSettings: AppSettings,
): Promise<string> {
  const bundle = await buildSyncBundle(currentSettings)
  // Omit bulky images in copy-paste token so string stays compact for messaging apps
  const lite: SyncBundle = { ...bundle, visionImages: {} }
  const json = JSON.stringify(lite)
  const bytes = new TextEncoder().encode(json)

  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('gzip')
    const readerPromise = new Response(cs.readable).arrayBuffer()
    const writer = cs.writable.getWriter()
    void writer.write(bytes).then(() => writer.close())
    const compressed = new Uint8Array(await readerPromise)
    let bin = ''
    for (let i = 0; i < compressed.length; i++) bin += String.fromCharCode(compressed[i])
    return `HTPZ1:${btoa(bin)}`
  }

  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return `HTPR1:${btoa(bin)}`
}

export async function importPortableSyncToken(
  rawToken: string,
  currentSettings: AppSettings,
): Promise<Awaited<ReturnType<typeof applyMergedSyncBundle>> | null> {
  const trimmed = rawToken.trim()
  let jsonStr = ''

  if (trimmed.startsWith('HTPZ1:')) {
    const b64 = trimmed.slice(6)
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('This browser cannot decode compressed sync tokens.')
    }
    const ds = new DecompressionStream('gzip')
    const outPromise = new Response(ds.readable).arrayBuffer()
    const writer = ds.writable.getWriter()
    void writer.write(bytes).then(() => writer.close())
    const out = await outPromise
    jsonStr = new TextDecoder().decode(out)
  } else if (trimmed.startsWith('HTPR1:')) {
    const b64 = trimmed.slice(6)
    const bin = atob(b64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    jsonStr = new TextDecoder().decode(bytes)
  } else {
    throw new Error('Invalid sync token. Token must start with HTPZ1: or HTPR1:.')
  }

  const remoteBundle = JSON.parse(jsonStr) as SyncBundle
  const localBundle = await buildSyncBundle(currentSettings)
  const { merged, changedLocal } = mergeSyncBundles(localBundle, remoteBundle)
  if (changedLocal) {
    return await applyMergedSyncBundle(merged)
  }
  return await applyMergedSyncBundle(merged)
}
