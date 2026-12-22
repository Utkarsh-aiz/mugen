import type {
  ReminderCategory,
  ReminderCustomSound,
  ReminderItem,
  ReminderSettings,
} from '../../types/reminders'
import type { ScheduledAlertEvent } from '../../utils/reminderScheduler'

export type PlatformKind = 'web' | 'android' | 'electron'

export type PermissionStatusKind = 'granted' | 'denied' | 'prompt' | 'unsupported'

export interface NotificationPermissionReport {
  platform: PlatformKind
  notifications: PermissionStatusKind
  exactAlarm: PermissionStatusKind
  scheduledCount: number
  nextAlertAtMs: number | null
  detail?: string
}

export interface NotificationActionPayload {
  action: 'done' | 'snooze' | 'open'
  reminderId: string
  snoozeMinutes?: number
}

export interface NotificationAdapter {
  readonly platform: PlatformKind
  init(onAction: (payload: NotificationActionPayload) => void): Promise<void>
  getDiagnostics(): Promise<NotificationPermissionReport>
  requestPermissions(): Promise<NotificationPermissionReport>
  openExactAlarmSettings?: () => Promise<void>
  openBatterySettings?: () => Promise<void>
  openAppNotificationSettings?: () => Promise<void>
  syncUpcomingSchedule(
    events: ScheduledAlertEvent[],
    settings: ReminderSettings,
  ): Promise<void>
  fireAlertNow(
    event: ScheduledAlertEvent,
    reminder: ReminderItem,
    category: ReminderCategory | undefined,
    settings: ReminderSettings,
    customSounds: ReminderCustomSound[],
    options?: { missedWhileAsleep?: boolean },
  ): Promise<void>
  updateBadge(
    overdueCount: number,
    nextSummary?: { title: string; dueText: string } | null,
    extra?: { timerRunning?: boolean; timerText?: string | null; muted?: boolean },
  ): void
  dispose(): void
}
