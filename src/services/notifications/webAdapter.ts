import type {
  ReminderCategory,
  ReminderCustomSound,
  ReminderItem,
  ReminderSettings,
} from '../../types/reminders'
import type { ScheduledAlertEvent } from '../../utils/reminderScheduler'
import type {
  NotificationActionPayload,
  NotificationAdapter,
  NotificationPermissionReport,
  PermissionStatusKind,
} from './types'

function mapWebPerm(): PermissionStatusKind {
  if (typeof Notification === 'undefined') return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  return 'prompt'
}

export class WebNotificationAdapter implements NotificationAdapter {
  readonly platform = 'web' as const
  private onActionCb: ((payload: NotificationActionPayload) => void) | null = null
  private swMessageHandler: ((ev: MessageEvent) => void) | null = null
  private scheduledCount = 0
  private nextAlertAtMs: number | null = null
  private originalTitle = typeof document !== 'undefined' ? document.title : 'MUGEN'

  async init(onAction: (payload: NotificationActionPayload) => void): Promise<void> {
    this.onActionCb = onAction
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      this.swMessageHandler = (ev: MessageEvent) => {
        const data = ev.data as {
          type?: string
          action?: 'done' | 'snooze' | 'open'
          reminderId?: string
        } | null
        if (data?.type === 'MUGEN_NOTIFICATION_ACTION' && data.reminderId && data.action) {
          this.onActionCb?.({
            action: data.action,
            reminderId: data.reminderId,
          })
        }
      }
      navigator.serviceWorker.addEventListener('message', this.swMessageHandler)
    }
  }

  async getDiagnostics(): Promise<NotificationPermissionReport> {
    return {
      platform: 'web',
      notifications: mapWebPerm(),
      exactAlarm: 'unsupported',
      scheduledCount: this.scheduledCount,
      nextAlertAtMs: this.nextAlertAtMs,
      detail: 'Sound & foreground alarms play while MUGEN is open or installed and running.',
    }
  }

  async requestPermissions(): Promise<NotificationPermissionReport> {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission()
      } catch {
        // ignore
      }
    }
    return this.getDiagnostics()
  }

  async syncUpcomingSchedule(
    events: ScheduledAlertEvent[],
    _settings: ReminderSettings,
  ): Promise<void> {
    this.scheduledCount = events.length
    this.nextAlertAtMs = events[0]?.scheduledAtMs ?? null
  }

  async fireAlertNow(
    event: ScheduledAlertEvent,
    reminder: ReminderItem,
    _category: ReminderCategory | undefined,
    settings: ReminderSettings,
    _customSounds: ReminderCustomSound[],
  ): Promise<void> {
    if (settings.muted && !settings.soundOffStillNotify) return
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return
    }

    const title = event.title
    const body = event.body || 'Reminder due'
    const tag = `mugen-rem-${reminder.id}`

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration()
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(title, {
            body,
            icon: '/icon-192.svg',
            badge: '/favicon.svg',
            tag,
            requireInteraction: reminder.priority === 'critical' || reminder.priority === 'high',
            data: { reminderId: reminder.id },
            actions: [
              { action: 'done', title: 'Done' },
              { action: 'snooze', title: `Snooze ${settings.defaultSnoozeMinutes}m` },
            ],
          } as NotificationOptions)
          return
        }
      }
    } catch {
      // Fallback to standard Notification API
    }

    try {
      const n = new Notification(title, {
        body,
        icon: '/icon-192.svg',
        tag,
        requireInteraction: reminder.priority === 'critical',
      })
      n.onclick = () => {
        window.focus()
        this.onActionCb?.({ action: 'open', reminderId: reminder.id })
        n.close()
      }
    } catch {
      // ignore
    }
  }

  updateBadge(overdueCount: number): void {
    if (typeof document === 'undefined') return
    if (overdueCount > 0) {
      document.title = `(${overdueCount}) MUGEN`
    } else {
      document.title = this.originalTitle || 'MUGEN'
    }

    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (!link) return
    if (overdueCount <= 0) {
      link.href = '/favicon.svg'
      return
    }

    try {
      const canvas = document.createElement('canvas')
      canvas.width = 32
      canvas.height = 32
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.fillStyle = '#2E6F40'
      ctx.beginPath()
      ctx.arc(16, 16, 14, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#E63946'
      ctx.beginPath()
      ctx.arc(23, 9, 9, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#FFFFFF'
      ctx.font = 'bold 12px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(overdueCount > 9 ? '9+' : String(overdueCount), 23, 9.5)
      link.href = canvas.toDataURL('image/png')
    } catch {
      // ignore canvas errors in jsdom
    }
  }

  dispose(): void {
    if (this.swMessageHandler && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener('message', this.swMessageHandler)
    }
    this.swMessageHandler = null
  }
}
