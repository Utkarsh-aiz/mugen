import { Capacitor } from '@capacitor/core'
import { AndroidNotificationAdapter } from './androidAdapter'
import { ElectronNotificationAdapter } from './electronAdapter'
import type { NotificationAdapter, PlatformKind } from './types'
import { WebNotificationAdapter } from './webAdapter'

export type {
  NotificationActionPayload,
  NotificationAdapter,
  NotificationPermissionReport,
  PermissionStatusKind,
  PlatformKind,
} from './types'

export function detectRuntimePlatform(): PlatformKind {
  if (typeof window !== 'undefined' && window.desktop?.isElectron) {
    return 'electron'
  }
  if (Capacitor.isNativePlatform()) {
    return 'android'
  }
  return 'web'
}

function createAdapter(): NotificationAdapter {
  const platform = detectRuntimePlatform()
  if (platform === 'electron') return new ElectronNotificationAdapter()
  if (platform === 'android') return new AndroidNotificationAdapter()
  return new WebNotificationAdapter()
}

export const notificationService: NotificationAdapter = createAdapter()
