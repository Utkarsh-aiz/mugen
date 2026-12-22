import { Capacitor } from '@capacitor/core'

export interface PlatformCapabilities {
  platform: 'android' | 'desktop' | 'web'
  isAndroid: boolean
  isDesktop: boolean
  isWeb: boolean
  supportsHaptics: boolean
  supportsTray: boolean
  supportsStartupLaunch: boolean
  supportsMiniTimer: boolean
  supportsWindowControls: boolean
  supportsAutoUpdate: boolean
}

export function getPlatformCapabilities(): PlatformCapabilities {
  const isDesktop =
    typeof window !== 'undefined' && Boolean(window.desktop?.isElectron)
  const isAndroid =
    !isDesktop &&
    Capacitor.isNativePlatform() &&
    Capacitor.getPlatform() === 'android'
  const isWeb = !isDesktop && !isAndroid

  return {
    platform: isDesktop ? 'desktop' : isAndroid ? 'android' : 'web',
    isAndroid,
    isDesktop,
    isWeb,
    supportsHaptics: isAndroid,
    supportsTray: isDesktop,
    supportsStartupLaunch: isDesktop,
    supportsMiniTimer: isDesktop,
    supportsWindowControls: isDesktop,
    supportsAutoUpdate: isDesktop,
  }
}
