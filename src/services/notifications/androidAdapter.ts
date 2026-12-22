import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { isPremium } from '../../config/edition'
import type {
  ReminderCategory,
  ReminderCustomSound,
  ReminderItem,
  ReminderSettings,
} from '../../types/reminders'
import type { ScheduledAlertEvent } from '../../utils/reminderScheduler'
import { SOUND_LIBRARY, getSoundDefinition } from '../../utils/soundDefinitions'
import type {
  NotificationActionPayload,
  NotificationAdapter,
  NotificationPermissionReport,
  PermissionStatusKind,
} from './types'

export interface MugenDevicePlugin {
  openBatteryOptimizationSettings(): Promise<void>
  openAppNotificationSettings(): Promise<void>
  setSystemBarsAppearance(opts: { darkContent: boolean }): Promise<void>
  consumeSharedText(): Promise<{ text: string | null }>
}

export const MugenDevice = registerPlugin<MugenDevicePlugin>('MugenDevice')

const ACTION_TYPE_ID = 'MUGEN_REMINDER_ACTIONS'

function mapCapPerm(status?: string): PermissionStatusKind {
  if (status === 'granted') return 'granted'
  if (status === 'denied') return 'denied'
  return 'prompt'
}

function channelIdForSound(soundId: string, isCritical: boolean): string {
  const def = getSoundDefinition(soundId)
  const prefix = isPremium ? 'mugen_premium' : 'mugen'
  return isCritical ? `${prefix}_crit_${def.androidRawName}` : `${prefix}_std_${def.androidRawName}`
}

export class AndroidNotificationAdapter implements NotificationAdapter {
  readonly platform = 'android' as const
  private onActionCb: ((payload: NotificationActionPayload) => void) | null = null
  private listenerHandle: PluginListenerHandle | null = null
  private channelsInitialized = false
  private scheduledCount = 0
  private nextAlertAtMs: number | null = null

  async init(onAction: (payload: NotificationActionPayload) => void): Promise<void> {
    this.onActionCb = onAction

    try {
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: ACTION_TYPE_ID,
            actions: [
              { id: 'done', title: 'Done' },
              { id: 'snooze', title: 'Snooze' },
            ],
          },
        ],
      })
    } catch {
      // ignore if unsupported
    }

    await this.ensureSoundChannels()

    try {
      this.listenerHandle = await LocalNotifications.addListener(
        'localNotificationActionPerformed',
        (ev) => {
          const reminderId = ev.notification?.extra?.reminderId as string | undefined
          if (!reminderId) return
          if (ev.actionId === 'done') {
            this.onActionCb?.({ action: 'done', reminderId })
          } else if (ev.actionId === 'snooze') {
            this.onActionCb?.({ action: 'snooze', reminderId })
          } else {
            this.onActionCb?.({ action: 'open', reminderId })
          }
        },
      )
    } catch {
      // ignore
    }
  }

  private async ensureSoundChannels(): Promise<void> {
    if (this.channelsInitialized) return
    this.channelsInitialized = true
    try {
      // Create one high-importance channel per bundled res/raw sound (+ critical channels)
      for (const sound of SOUND_LIBRARY) {
        await LocalNotifications.createChannel({
          id: `mugen_std_${sound.androidRawName}`,
          name: `MUGEN · ${sound.name}`,
          description: sound.description,
          importance: 4,
          visibility: 1,
          sound: `${sound.androidRawName}.wav`,
          vibration: true,
        })
        await LocalNotifications.createChannel({
          id: `mugen_crit_${sound.androidRawName}`,
          name: `MUGEN Urgent · ${sound.name}`,
          description: `Critical alarm channel (${sound.name})`,
          importance: 5,
          visibility: 1,
          sound: `${sound.androidRawName}.wav`,
          vibration: true,
        })
      }
    } catch {
      // ignore on older OS or unsupported environments
    }
  }

  async getDiagnostics(): Promise<NotificationPermissionReport> {
    let notifPerm: PermissionStatusKind = 'prompt'
    let exactPerm: PermissionStatusKind = 'prompt'
    let count = this.scheduledCount
    let nextMs = this.nextAlertAtMs

    try {
      const p = await LocalNotifications.checkPermissions()
      notifPerm = mapCapPerm(p.display)
    } catch {
      notifPerm = 'unsupported'
    }

    try {
      const exact = await LocalNotifications.checkExactNotificationSetting()
      exactPerm = mapCapPerm(exact.exact_alarm)
    } catch {
      exactPerm = 'granted'
    }

    try {
      const pending = await LocalNotifications.getPending()
      count = pending.notifications.length
      const times = pending.notifications
        .map((n) => (n.schedule?.at ? new Date(n.schedule.at).getTime() : 0))
        .filter((t) => t > Date.now())
        .sort((a, b) => a - b)
      nextMs = times[0] ?? nextMs
    } catch {
      // ignore
    }

    return {
      platform: 'android',
      notifications: notifPerm,
      exactAlarm: exactPerm,
      scheduledCount: count,
      nextAlertAtMs: nextMs,
      detail: 'Rolling 40-day schedule synced to Android AlarmManager.',
    }
  }

  async requestPermissions(): Promise<NotificationPermissionReport> {
    try {
      await LocalNotifications.requestPermissions()
    } catch {
      // ignore
    }
    return this.getDiagnostics()
  }

  async openExactAlarmSettings(): Promise<void> {
    try {
      await LocalNotifications.changeExactNotificationSetting()
    } catch {
      // ignore
    }
  }

  async openBatterySettings(): Promise<void> {
    try {
      await MugenDevice.openBatteryOptimizationSettings()
    } catch {
      // ignore
    }
  }

  async openAppNotificationSettings(): Promise<void> {
    try {
      await MugenDevice.openAppNotificationSettings()
    } catch {
      // ignore
    }
  }

  async syncUpcomingSchedule(
    events: ScheduledAlertEvent[],
    settings: ReminderSettings,
  ): Promise<void> {
    await this.ensureSoundChannels()

    try {
      const pending = await LocalNotifications.getPending()
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        })
      }
    } catch {
      // ignore
    }

    // Android AlarmManager safe cap: top 60 upcoming alerts in the rolling 40-day window
    const slice = events.slice(0, 60)
    this.scheduledCount = slice.length
    this.nextAlertAtMs = slice[0]?.scheduledAtMs ?? null

    if (slice.length === 0) return

    try {
      await LocalNotifications.schedule({
        notifications: slice.map((ev) => {
          const isCritical = ev.priority === 'critical'
          const def = getSoundDefinition(ev.soundId)
          return {
            id: ev.numericId,
            title: ev.title,
            body: ev.body,
            channelId: channelIdForSound(ev.soundId, isCritical),
            sound: settings.muted ? undefined : `${def.androidRawName}.wav`,
            actionTypeId: ACTION_TYPE_ID,
            smallIcon: isPremium ? 'ic_stat_mugen_premium' : 'ic_stat_mugen',
            iconColor: isPremium ? '#D4B270' : '#2E6F40',
            group: ev.categoryId || 'reminders',
            extra: {
              reminderId: ev.reminderId,
              uid: ev.uid,
              priority: ev.priority,
            },
            schedule: {
              at: new Date(ev.scheduledAtMs),
              allowWhileIdle: true,
            },
          }
        }),
      })
    } catch {
      // ignore scheduling failures if permission denied
    }
  }

  async fireAlertNow(
    event: ScheduledAlertEvent,
    reminder: ReminderItem,
    _category: ReminderCategory | undefined,
    settings: ReminderSettings,
    _customSounds: ReminderCustomSound[],
  ): Promise<void> {
    if (settings.muted && !settings.soundOffStillNotify) return
    await this.ensureSoundChannels()
    try {
      const isCritical = reminder.priority === 'critical'
      const def = getSoundDefinition(event.soundId)
      await LocalNotifications.schedule({
        notifications: [
          {
            id: event.numericId,
            title: event.title,
            body: event.body,
            channelId: channelIdForSound(event.soundId, isCritical),
            sound: settings.muted ? undefined : `${def.androidRawName}.wav`,
            actionTypeId: ACTION_TYPE_ID,
            extra: { reminderId: reminder.id, uid: event.uid },
            schedule: { at: new Date(Date.now() + 250), allowWhileIdle: true },
          },
        ],
      })
    } catch {
      // ignore
    }
  }

  updateBadge(_overdueCount: number): void {
    // Android launcher badges are driven by active notifications
  }

  dispose(): void {
    void this.listenerHandle?.remove()
    this.listenerHandle = null
  }
}
