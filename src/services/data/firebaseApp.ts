import { Capacitor } from '@capacitor/core'
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
  initializeAppCheck,
  type AppCheck,
} from 'firebase/app-check'
import { getAuth, type Auth } from 'firebase/auth'
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
  type Firestore,
} from 'firebase/firestore'

export interface FirebaseWebConfig {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket?: string
  messagingSenderId?: string
  appId: string
  measurementId?: string
}

const FIREBASE_CONFIG_KEY = 'htp_firebase_config_v1'
let cachedFirestore: Firestore | null = null
let cachedAppCheck: AppCheck | null = null

export function parseFirebaseConfigSnippet(raw: string): FirebaseWebConfig | null {
  const text = raw.trim()
  if (!text) return null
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
        measurementId: parsed.measurementId ? String(parsed.measurementId) : undefined,
      }
    }
  } catch {
    // Fall through to JS snippet extraction
  }

  const extractField = (field: string): string => {
    const re = new RegExp(`["']?${field}["']?\\s*:\\s*["']([^"']+)["']`)
    return text.match(re)?.[1]?.trim() ?? ''
  }

  const apiKey = extractField('apiKey')
  const authDomain = extractField('authDomain')
  const projectId = extractField('projectId')
  const appId = extractField('appId')
  if (!apiKey || !authDomain || !projectId || !appId) return null

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: extractField('storageBucket') || undefined,
    messagingSenderId: extractField('messagingSenderId') || undefined,
    appId,
    measurementId: extractField('measurementId') || undefined,
  }
}

export function getFirebaseWebConfig(): FirebaseWebConfig | null {
  try {
    const apiKey = String(import.meta.env.VITE_FIREBASE_API_KEY || '').trim()
    const authDomain = String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim()
    const projectId = String(import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim()
    const appId = String(import.meta.env.VITE_FIREBASE_APP_ID || '').trim()
    if (apiKey && authDomain && projectId && appId) {
      const storageBucket =
        String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim() || undefined
      const messagingSenderId =
        String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '').trim() || undefined
      return {
        apiKey,
        authDomain,
        projectId,
        storageBucket,
        messagingSenderId,
        appId,
      }
    }

    const raw = localStorage.getItem(FIREBASE_CONFIG_KEY)
    return raw ? parseFirebaseConfigSnippet(raw) : null
  } catch {
    return null
  }
}

export function hasFirebaseWebConfig(): boolean {
  return getFirebaseWebConfig() !== null
}

export function saveFirebaseConfigOverride(rawText: string): FirebaseWebConfig | null {
  const parsed = parseFirebaseConfigSnippet(rawText)
  if (!parsed) return null
  try {
    localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(parsed))
  } catch {
    // Ignore storage quota errors
  }
  return parsed
}

export function clearFirebaseConfigOverride(): void {
  try {
    localStorage.removeItem(FIREBASE_CONFIG_KEY)
  } catch {
    // Ignore
  }
}

function initOptionalAppCheck(app: FirebaseApp): void {
  if (cachedAppCheck || typeof window === 'undefined' || Capacitor.isNativePlatform()) {
    return
  }
  const siteKey = String(import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY || '').trim()
  const enterpriseKey = String(
    import.meta.env.VITE_FIREBASE_APP_CHECK_ENTERPRISE_KEY || '',
  ).trim()
  if (!siteKey && !enterpriseKey) return
  try {
    cachedAppCheck = initializeAppCheck(app, {
      provider: enterpriseKey
        ? new ReCaptchaEnterpriseProvider(enterpriseKey)
        : new ReCaptchaV3Provider(siteKey),
      isTokenAutoRefreshEnabled: true,
    })
  } catch {
    // App Check already initialized or unsupported environment
  }
}

export function getOrInitFirebaseApp(): FirebaseApp | null {
  const cfg = getFirebaseWebConfig()
  if (!cfg) return null
  const app = getApps().length > 0 ? getApp() : initializeApp(cfg)
  initOptionalAppCheck(app)
  return app
}

export function getFirebaseAuthInstance(): Auth | null {
  const app = getOrInitFirebaseApp()
  if (!app) return null
  return getAuth(app)
}

export function getFirestoreInstance(): Firestore | null {
  if (cachedFirestore) return cachedFirestore
  const app = getOrInitFirebaseApp()
  if (!app) return null

  const isElectron =
    typeof window !== 'undefined' && Boolean(window.desktop?.isElectron)

  try {
    if (typeof indexedDB !== 'undefined' && !Capacitor.isNativePlatform() && !isElectron) {
      cachedFirestore = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      })
    } else if (typeof indexedDB !== 'undefined') {
      cachedFirestore = initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentSingleTabManager({ forceOwnership: true }),
        }),
      })
    } else {
      cachedFirestore = initializeFirestore(app, {
        localCache: memoryLocalCache(),
      })
    }
  } catch {
    // Fallback if already initialized (HMR / test suite / restricted IndexedDB)
    cachedFirestore = getFirestore(app)
  }

  return cachedFirestore
}
