export interface AuthUser {
  uid: string
  email: string
  name: string
  picture?: string
  providerId: string
}

export interface AuthService {
  readonly platform: 'web' | 'android' | 'desktop'
  signInWithGoogle(): Promise<AuthUser>
  reauthenticateWithGoogle(): Promise<AuthUser>
  signOut(): Promise<void>
  getUser(): AuthUser | null
  onAuthStateChanged(cb: (user: AuthUser | null) => void): () => void
  deleteAccount(wipeCloudFn: (uid: string) => Promise<void>): Promise<void>
  completeRedirectResult(): Promise<AuthUser | null>
  restoreSessionOnBoot(): Promise<AuthUser | null>
}
