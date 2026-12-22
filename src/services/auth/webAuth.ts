import {
  GoogleAuthProvider,
  deleteUser,
  getRedirectResult,
  onAuthStateChanged as fbOnAuthStateChanged,
  reauthenticateWithPopup,
  reauthenticateWithRedirect,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import { getFirebaseAuthInstance } from '../data/firebaseApp'
import type { AuthService, AuthUser } from './types'

export function mapFirebaseUser(user: User): AuthUser {
  return {
    uid: user.uid,
    email: user.email || 'google-user',
    name: user.displayName || user.email?.split('@')[0] || 'Google User',
    picture: user.photoURL || undefined,
    providerId: user.providerData[0]?.providerId || 'google.com',
  }
}

function makeGoogleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider()
  provider.addScope('email')
  provider.addScope('profile')
  provider.setCustomParameters({ prompt: 'select_account' })
  return provider
}

function shouldFallbackToRedirect(err: unknown): boolean {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : ''
  if (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment'
  ) {
    return true
  }
  if (typeof navigator !== 'undefined') {
    const ua = navigator.userAgent || ''
    if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua) && code === 'auth/cancelled-popup-request') {
      return true
    }
  }
  return false
}

export function createWebAuthService(): AuthService {
  return {
    platform: 'web',

    async signInWithGoogle(): Promise<AuthUser> {
      const auth = getFirebaseAuthInstance()
      if (!auth) {
        throw new Error(
          'Firebase configuration is missing. Add VITE_FIREBASE_* in .env or paste config in Sync Settings.',
        )
      }
      const provider = makeGoogleProvider()
      try {
        const cred = await signInWithPopup(auth, provider)
        return mapFirebaseUser(cred.user)
      } catch (err) {
        if (shouldFallbackToRedirect(err)) {
          await signInWithRedirect(auth, provider)
          throw new Error('Redirecting to Google Sign-In...')
        }
        throw err
      }
    },

    async reauthenticateWithGoogle(): Promise<AuthUser> {
      const auth = getFirebaseAuthInstance()
      if (!auth?.currentUser) {
        throw new Error('No active signed-in account.')
      }
      const provider = makeGoogleProvider()
      try {
        const cred = await reauthenticateWithPopup(auth.currentUser, provider)
        return mapFirebaseUser(cred.user)
      } catch (err) {
        if (shouldFallbackToRedirect(err)) {
          await reauthenticateWithRedirect(auth.currentUser, provider)
          throw new Error('Redirecting to confirm Google account...')
        }
        throw err
      }
    },

    async signOut(): Promise<void> {
      const auth = getFirebaseAuthInstance()
      if (!auth) return
      await fbSignOut(auth)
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
      const auth = getFirebaseAuthInstance()
      if (!auth) return null
      try {
        const res = await getRedirectResult(auth)
        return res?.user ? mapFirebaseUser(res.user) : null
      } catch {
        return null
      }
    },

    async restoreSessionOnBoot(): Promise<AuthUser | null> {
      const redirectUser = await this.completeRedirectResult()
      if (redirectUser) return redirectUser
      return this.getUser()
    },

    async deleteAccount(wipeCloudFn: (uid: string) => Promise<void>): Promise<void> {
      const auth = getFirebaseAuthInstance()
      if (!auth?.currentUser) {
        throw new Error('Sign in with Google before deleting your cloud account.')
      }
      const uid = auth.currentUser.uid
      await this.reauthenticateWithGoogle()
      await wipeCloudFn(uid)
      if (auth.currentUser) {
        await deleteUser(auth.currentUser)
      }
    },
  }
}
