import {
  GoogleAuthProvider,
  deleteUser,
  onAuthStateChanged as fbOnAuthStateChanged,
  reauthenticateWithCredential,
  signInWithCredential,
  signOut as fbSignOut,
} from 'firebase/auth'
import { getFirebaseAuthInstance } from '../data/firebaseApp'
import type { AuthService, AuthUser } from './types'
import { mapFirebaseUser } from './webAuth'

const DESKTOP_OAUTH_STORAGE_KEY = 'htp_desktop_oauth_v1'

export interface DesktopOAuthConfig {
  clientId: string
  clientSecret?: string
}

export function saveDesktopOAuthConfig(cfg: DesktopOAuthConfig): void {
  try {
    if (!cfg.clientId.trim()) {
      localStorage.removeItem(DESKTOP_OAUTH_STORAGE_KEY)
      return
    }
    localStorage.setItem(
      DESKTOP_OAUTH_STORAGE_KEY,
      JSON.stringify({
        clientId: cfg.clientId.trim(),
        clientSecret: cfg.clientSecret?.trim() || undefined,
      }),
    )
  } catch {
    // ignore storage quota errors
  }
}

export function getDesktopOAuthOptions(): DesktopOAuthConfig {
  const envClientId = String(import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID || '').trim()
  const envClientSecret =
    String(import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_SECRET || '').trim() || undefined
  if (envClientId) {
    return { clientId: envClientId, clientSecret: envClientSecret }
  }
  try {
    const raw = localStorage.getItem(DESKTOP_OAUTH_STORAGE_KEY)
    if (!raw) return { clientId: '' }
    const parsed = JSON.parse(raw) as Partial<DesktopOAuthConfig>
    return {
      clientId: String(parsed.clientId || '').trim(),
      clientSecret: parsed.clientSecret ? String(parsed.clientSecret).trim() : undefined,
    }
  } catch {
    return { clientId: '' }
  }
}

export function hasDesktopOAuthConfig(): boolean {
  return Boolean(getDesktopOAuthOptions().clientId)
}

async function runDesktopPkceFlow() {
  const desktop = window.desktop
  if (!desktop?.isElectron) {
    throw new Error('Electron bridge unavailable.')
  }
  const { clientId, clientSecret } = getDesktopOAuthOptions()
  if (!clientId) {
    throw new Error(
      'Paste your Google Desktop App OAuth Client ID above (or set VITE_GOOGLE_OAUTH_CLIENT_ID in .env) to sign in on Desktop.',
    )
  }
  const oauth = await desktop.googleOAuthLoopback({ clientId, clientSecret })
  if (oauth.error || (!oauth.idToken && !oauth.accessToken)) {
    throw new Error(oauth.error || 'System browser Google Sign-In was canceled.')
  }
  return GoogleAuthProvider.credential(oauth.idToken || null, oauth.accessToken || null)
}

export function createElectronAuthService(): AuthService {
  return {
    platform: 'desktop',

    async signInWithGoogle(): Promise<AuthUser> {
      const auth = getFirebaseAuthInstance()
      if (!auth) {
        throw new Error(
          'Paste your Firebase Web Config above (or add VITE_FIREBASE_* to .env) first.',
        )
      }
      const credential = await runDesktopPkceFlow()
      const userCred = await signInWithCredential(auth, credential)
      return mapFirebaseUser(userCred.user)
    },

    async reauthenticateWithGoogle(): Promise<AuthUser> {
      const auth = getFirebaseAuthInstance()
      if (!auth?.currentUser) {
        throw new Error('No active signed-in account.')
      }
      const credential = await runDesktopPkceFlow()
      const res = await reauthenticateWithCredential(auth.currentUser, credential)
      return mapFirebaseUser(res.user)
    },

    async signOut(): Promise<void> {
      try {
        await window.desktop?.googleOAuthClear?.()
      } catch {
        // ignore
      }
      const auth = getFirebaseAuthInstance()
      if (auth) {
        await fbSignOut(auth)
      }
    },

    getUser(): AuthUser | null {
      const u = getFirebaseAuthInstance()?.currentUser
      return u ? mapFirebaseUser(u) : null
    },

    onAuthStateChanged(cb: (user: AuthUser | null) => void): () => void {
      const auth = getFirebaseAuthInstance()
      if (!auth) {
        cb(null)
        return () => {}
      }
      return fbOnAuthStateChanged(auth, (fbUser) => {
        cb(fbUser ? mapFirebaseUser(fbUser) : null)
      })
    },

    async completeRedirectResult(): Promise<AuthUser | null> {
      return null
    },

    async restoreSessionOnBoot(): Promise<AuthUser | null> {
      const existing = this.getUser()
      if (existing) return existing
      const auth = getFirebaseAuthInstance()
      const { clientId, clientSecret } = getDesktopOAuthOptions()
      if (!auth || !clientId || !window.desktop?.googleOAuthRefresh) {
        return null
      }
      try {
        const refreshed = await window.desktop.googleOAuthRefresh({ clientId, clientSecret })
        if (!refreshed.idToken && !refreshed.accessToken) return null
        const cred = GoogleAuthProvider.credential(
          refreshed.idToken || null,
          refreshed.accessToken || null,
        )
        const res = await signInWithCredential(auth, cred)
        return mapFirebaseUser(res.user)
      } catch {
        return null
      }
    },

    async deleteAccount(wipeCloudFn: (uid: string) => Promise<void>): Promise<void> {
      const auth = getFirebaseAuthInstance()
      if (!auth?.currentUser) {
        throw new Error('Sign in with Google before deleting your account.')
      }
      const uid = auth.currentUser.uid
      await this.reauthenticateWithGoogle()
      await wipeCloudFn(uid)
      if (auth.currentUser) {
        await deleteUser(auth.currentUser)
      }
      try {
        await window.desktop?.googleOAuthClear?.()
      } catch {
        // ignore
      }
    },
  }
}
