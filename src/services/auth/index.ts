import { Capacitor } from '@capacitor/core'
import { createAndroidAuthService } from './androidAuth'
import { createElectronAuthService } from './electronAuth'
import type { AuthService } from './types'
import { createWebAuthService } from './webAuth'

export type { AuthService, AuthUser } from './types'

const GUEST_MODE_KEY = 'mugen_guest_mode_v1'
const AUTH_ONBOARDED_KEY = 'mugen_auth_prompt_seen_v1'

let cachedService: AuthService | null = null

export function getAuthService(): AuthService {
  if (cachedService) return cachedService
  if (typeof window !== 'undefined' && window.desktop?.isElectron) {
    cachedService = createElectronAuthService()
  } else if (Capacitor.isNativePlatform()) {
    cachedService = createAndroidAuthService()
  } else {
    cachedService = createWebAuthService()
  }
  return cachedService
}

export function isGuestModeActive(): boolean {
  try {
    return localStorage.getItem(GUEST_MODE_KEY) === 'true'
  } catch {
    return false
  }
}

export function setGuestModeActive(enabled: boolean): void {
  try {
    localStorage.setItem(GUEST_MODE_KEY, String(enabled))
    localStorage.setItem(AUTH_ONBOARDED_KEY, 'true')
  } catch {
    // ignore
  }
}

export function hasSeenAuthPrompt(): boolean {
  try {
    return localStorage.getItem(AUTH_ONBOARDED_KEY) === 'true'
  } catch {
    return false
  }
}

export function markAuthPromptSeen(): void {
  try {
    localStorage.setItem(AUTH_ONBOARDED_KEY, 'true')
  } catch {
    // ignore
  }
}
