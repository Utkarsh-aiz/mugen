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
} from './types'

export class ElectronNotificationAdapter implements NotificationAdapter {
  readonly platform = 'electron' as const
  private unsubAction: (() => void) | null = null
  private scheduledCount = 0
  private nextAlertAtMs: number | null = null

  async init(onAction: (payload: NotificationActionPayload) => void): Promise<void> {
    const api = window.desktop
    if (!api) return
    this.unsubAction = api.onAction((ev) => {
      if (
        (ev.action === 'done' || ev.action === 'snooze' || ev.action === 'open') &&
        ev.reminderId
      ) {
        onAction({
          action: ev.action,
          reminderId: ev.reminderId,
          snoozeMinutes: ev.snoozeMinutes,
        })
      }
    })
  }

  async getDiagnostics(): Promise<NotificationPermissionReport> {
    return {
      platform: 'electron',
      notifications: 'granted',
      exactAlarm: 'granted',
      scheduledCount: this.scheduledCount,
      nextAlertAtMs: this.nextAlertAtMs,
      detail: 'Desktop tray + background audio + wake recovery active.',
    }
  }

  async requestPermissions(): Promise<NotificationPermissionReport> {
    return this.getDiagnostics()
  }

  async syncUpcomingSchedule(
    events: ScheduledAlertEvent[],
    _settings: ReminderSettings,
  ): Promise<void> {
    this.scheduledCount = events.length
    this.nextAlertAtMs = events[0]?.scheduledAtMs ?? null
    await window.desktop?.syncSchedule(
      events.slice(0, 120).map((e) => ({
        uid: e.uid,
        reminderId: e.reminderId,
        scheduledAtMs: e.scheduledAtMs,
        title: e.title,
        body: e.body,
        priority: e.priority,
        soundId: e.soundId,
      })),
    )
  }

  async fireAlertNow(
    event: ScheduledAlertEvent,
    reminder: ReminderItem,
    category: ReminderCategory | undefined,
    settings: ReminderSettings,
    _customSounds: ReminderCustomSound[],
    options?: { missedWhileAsleep?: boolean },
  ): Promise<void> {
    const api = window.desktop
    if (!api) return
    const prioRule = settings.prioritySounds[reminder.priority]
    const amt = reminder.metadata.amount ?? reminder.metadata.premium
    const amountLabel =
      typeof amt === 'number' && amt > 0
        ? `${reminder.metadata.currency ?? settings.currency}${amt.toLocaleString()}`
        : undefined

    const payload = {
      uid: event.uid,
      reminderId: reminder.id,
      title: event.title,
      body: event.body,
      priority: reminder.priority,
      soundId: event.soundId,
      volume: settings.volume,
      toneShift: settings.toneShift,
      repeatCount:
        reminder.ringCount ?? prioRule?.repeatCount ?? settings.repeatCount,
      ringUntilDismissed:
        reminder.ringMode === 'until_dismissed' ||
        Boolean(prioRule?.ringUntilDismissed) ||
        settings.ringUntilDismissed,
      ringDurationSec: settings.ringDurationSec,
      gentleWakeFadeIn: settings.gentleWakeFadeIn,
      muted: settings.muted,
      soundOffStillNotify: settings.soundOffStillNotify,
      ttsEnabled: settings.ttsEnabled,
      dueLabel: event.stageLabel,
      amountLabel,
      categoryEmoji: category?.emoji ?? '🔔',
      missedWhileAsleep: options?.missedWhileAsleep,
    }

    await api.showNotification(payload)
    if (!settings.muted) {
      await api.playHiddenAudio(payload)
    }
    if (reminder.priority === 'critical') {
      await api.openCriticalAlarmWindow(payload)
    }
  }

  updateBadge(
    overdueCount: number,
    nextSummary?: { title: string; dueText: string } | null,
    extra?: { timerRunning?: boolean; timerText?: string | null; muted?: boolean },
  ): void {
    void window.desktop?.updateTrayState({
      overdueCount,
      nextReminderTitle: nextSummary?.title ?? null,
      nextReminderTime: nextSummary?.dueText ?? null,
      timerRunning: extra?.timerRunning,
      timerText: extra?.timerText,
      muted: extra?.muted,
    })
  }

  dispose(): void {
    this.unsubAction?.()
    this.unsubAction = null
  }
}
