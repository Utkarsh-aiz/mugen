import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { isPremium, loadPremiumPrefs } from '../config/edition'

function shouldTriggerHaptics(): boolean {
  if (!isPremium) return false
  if (!Capacitor.isNativePlatform()) return false
  return loadPremiumPrefs().hapticsEnabled
}

export async function triggerHapticTap(): Promise<void> {
  if (!shouldTriggerHaptics()) return
  try {
    await Haptics.impact({ style: ImpactStyle.Light })
  } catch {
    // ignore on unsupported devices
  }
}

export async function triggerHapticMedium(): Promise<void> {
  if (!shouldTriggerHaptics()) return
  try {
    await Haptics.impact({ style: ImpactStyle.Medium })
  } catch {
    // ignore
  }
}

export async function triggerHapticSuccess(): Promise<void> {
  if (!shouldTriggerHaptics()) return
  try {
    await Haptics.notification({ type: NotificationType.Success })
  } catch {
    // ignore
  }
}
