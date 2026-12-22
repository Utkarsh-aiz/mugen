import { FirebaseAuthentication } from '@capacitor-firebase/authentication'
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

async function getNativeGoogleCredential() {
  const result = await FirebaseAuthentication.signInWithGoogle()
  const idToken = result.credential?.idToken
  const accessToken = result.credential?.accessToken
  if (!idToken && !accessToken) {
    throw new Error('Google Sign-In did not return a valid credential.')
  }
  return GoogleAuthProvider.credential(idToken ?? null, accessToken ?? null)
}

export function createAndroidAuthService(): AuthService {
  return {
    platform: 'android',

    async signInWithGoogle(): Promise<AuthUser> {
      const auth = getFirebaseAuthInstance()
      if (!auth) {
        throw new Error('Firebase configuration is missing for this APK build.')
      }
      const credential = await getNativeGoogleCredential()
      const userCred = await signInWithCredential(auth, credential)
      return mapFirebaseUser(userCred.user)
    },

    async reauthenticateWithGoogle(): Promise<AuthUser> {
      const auth = getFirebaseAuthInstance()
      if (!auth?.currentUser) {
        throw new Error('No active signed-in account.')
      }
      const credential = await getNativeGoogleCredential()
      const res = await reauthenticateWithCredential(auth.currentUser, credential)
      return mapFirebaseUser(res.user)
    },

    async signOut(): Promise<void> {
      try {
        await FirebaseAuthentication.signOut()
      } catch {
        // Ignore native plugin sign-out error if already signed out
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
      return this.getUser()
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
        await FirebaseAuthentication.signOut()
      } catch {
        // ignore
      }
    },
  }
}
