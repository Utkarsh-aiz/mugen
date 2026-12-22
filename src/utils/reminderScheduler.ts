import type {
  ReminderCategory,
  ReminderItem,
  ReminderPriority,
  ReminderSettings,
} from '../types/reminders'
import {
  computeNextRecurrenceDate,
  getReminderDueUtcMs,
  zonedDateTimeToUtcMs,
} from './reminderRecurrence'

const FIRED_LOG_KEY = 'mugen_reminders_fired_v1'

export interface ScheduledAlertEvent {
  uid: string
  numericId: number
  reminderId: string
  stageId: string
  stageLabel: string
  scheduledAtMs: number
  dueAtMs: number
  priority: ReminderPriority
  soundId: string
  categoryId: string
  title: string
  body: string
  isSnooze: boolean
  isEscalation: boolean
  escalationStep: number
  overrideQuietHours: boolean
}

export function hashToPositiveInt32(input: string): number {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const positive = (hash >>> 0) % 2147483000
  return Math.max(1000, positive)
}

export function isInQuietHours(
  nowMs: number,
  settings: Pick<
    ReminderSettings,
    'quietHoursEnabled' | 'quietStart' | 'quietEnd'
  >,
): boolean {
  if (!settings.quietHoursEnabled) return false
  const dt = new Date(nowMs)
  const mins = dt.getHours() * 60 + dt.getMinutes()
  const [sh, sm] = settings.quietStart.split(':').map(Number)
  const [eh, em] = settings.quietEnd.split(':').map(Number)
  if (!Number.isFinite(sh) || !Number.isFinite(eh)) return false
  const startMin = sh * 60 + (sm || 0)
  const endMin = eh * 60 + (em || 0)
  if (startMin === endMin) return false
  if (startMin < endMin) {
    return mins >= startMin && mins < endMin
  }
  // Overnight range, e.g. 23:00 -> 07:00
  return mins >= startMin || mins < endMin
}

export function resolveSoundIdForReminder(
  reminder: ReminderItem,
  settings: ReminderSettings,
  categories: ReminderCategory[],
): string {
  if (reminder.soundId) return reminder.soundId
  const cat = categories.find((c) => c.id === reminder.categoryId)
  if (cat?.defaultSoundId) return cat.defaultSoundId
  const prioRule = settings.prioritySounds?.[reminder.priority]
  if (prioRule?.soundId) return prioRule.soundId
  return settings.defaultSoundId || 'classic-bell'
}

export function loadFiredAlertLog(): Record<string, number> {
  try {
    const raw = localStorage.getItem(FIRED_LOG_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, number>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function markAlertFired(uid: string, timestampMs: number = Date.now()): void {
  try {
    const current = loadFiredAlertLog()
    current[uid] = timestampMs
    const cutoff = timestampMs - 14 * 86_400_000
    const pruned: Record<string, number> = {}
    for (const [k, v] of Object.entries(current)) {
      if (typeof v === 'number' && v >= cutoff) {
        pruned[k] = v
      }
    }
    localStorage.setItem(FIRED_LOG_KEY, JSON.stringify(pruned))
  } catch {
    // ignore storage errors
  }
}

function buildAlertBody(
  reminder: ReminderItem,
  stageLabel: string,
  currency: string,
): string {
  const parts: string[] = []
  if (stageLabel && stageLabel !== 'At due time') {
    parts.push(stageLabel)
  } else {
    parts.push(reminder.allDay ? 'Due today' : `Due at ${reminder.dueTime || '09:00'}`)
  }
  const amt = reminder.metadata.amount ?? reminder.metadata.premium
  if (typeof amt === 'number' && amt > 0) {
    parts.push(`${reminder.metadata.currency ?? currency}${amt.toLocaleString()}`)
  }
  if (reminder.description) {
    parts.push(reminder.description)
  }
  return parts.join(' · ')
}

/**
 * Computes due, missed-while-asleep, and rolling upcoming alerts using exact UTC epoch timestamps.
 * Projects recurring reminders up to `horizonDays` ahead for native OS rolling scheduling.
 */
export function computeScheduledAlerts(
  reminders: ReminderItem[],
  settings: ReminderSettings,
  categories: ReminderCategory[],
  nowMs: number = Date.now(),
  options?: {
    horizonDays?: number
    firedLog?: Record<string, number>
    missedGraceWindowMs?: number
  },
): {
  dueNow: ScheduledAlertEvent[]
  missedWhileAsleep: ScheduledAlertEvent[]
  upcoming: ScheduledAlertEvent[]
} {
  const horizonDays = options?.horizonDays ?? 40
  const horizonEndMs = nowMs + horizonDays * 86_400_000
  const firedLog = options?.firedLog ?? loadFiredAlertLog()
  const dueWindowMs = options?.missedGraceWindowMs ?? 2 * 60_000
  const maxMissedLookbackMs = 7 * 86_400_000

  const dueNow: ScheduledAlertEvent[] = []
  const missedWhileAsleep: ScheduledAlertEvent[] = []
  const upcoming: ScheduledAlertEvent[] = []

  const classify = (ev: ScheduledAlertEvent, createdAtMs: number) => {
    if (firedLog[ev.uid]) return
    if (ev.scheduledAtMs > nowMs) {
      if (ev.scheduledAtMs <= horizonEndMs) {
        upcoming.push(ev)
      }
      return
    }
    const ageMs = nowMs - ev.scheduledAtMs
    if (ageMs <= dueWindowMs) {
      dueNow.push(ev)
    } else if (
      ageMs <= maxMissedLookbackMs &&
      (ev.isSnooze || ev.scheduledAtMs >= createdAtMs - 60_000)
    ) {
      missedWhileAsleep.push(ev)
    }
  }

  for (const r of reminders) {
    if (r.deletedAt || r.archived || r.status !== 'active') continue

    const createdAtMs = Date.parse(r.createdAt) || 0
    const soundId = resolveSoundIdForReminder(r, settings, categories)
    const dueAtMs = getReminderDueUtcMs(r)
    const overrideQuietHours =
      r.priority === 'critical' && settings.criticalOverridesQuietHours

    if (r.snoozedUntilIso) {
      const snoozeMs = Date.parse(r.snoozedUntilIso)
      if (Number.isFinite(snoozeMs)) {
        const uid = `${r.id}::snooze::${snoozeMs}`
        classify(
          {
            uid,
            numericId: hashToPositiveInt32(uid),
            reminderId: r.id,
            stageId: 'snooze',
            stageLabel: 'Snoozed',
            scheduledAtMs: snoozeMs,
            dueAtMs,
            priority: r.priority,
            soundId,
            categoryId: r.categoryId,
            title: `⏰ ${r.title}`,
            body: buildAlertBody(r, 'Snoozed reminder', settings.currency),
            isSnooze: true,
            isEscalation: false,
            escalationStep: 0,
            overrideQuietHours,
          },
          createdAtMs,
        )
      }
    } else {
      const stages =
        r.alerts.length > 0
          ? r.alerts.filter((a) => a.enabled)
          : [{ id: 'exact', offsetMinutes: 0, label: 'At due time', enabled: true }]

      for (const st of stages) {
        const scheduledAtMs = dueAtMs - Math.max(0, st.offsetMinutes) * 60_000
        const uid = `${r.id}::${st.id}::${dueAtMs}`
        classify(
          {
            uid,
            numericId: hashToPositiveInt32(uid),
            reminderId: r.id,
            stageId: st.id,
            stageLabel: st.label || 'At due time',
            scheduledAtMs,
            dueAtMs,
            priority: r.priority,
            soundId,
            categoryId: r.categoryId,
            title: r.title,
            body: buildAlertBody(r, st.label || 'At due time', settings.currency),
            isSnooze: false,
            isEscalation: false,
            escalationStep: 0,
            overrideQuietHours,
          },
          createdAtMs,
        )
      }

      // Escalation stages for unacknowledged Critical reminders
      if (
        r.priority === 'critical' &&
        settings.escalationEnabled &&
        settings.escalationMaxRepeats > 0
      ) {
        const stepMin = Math.max(1, settings.escalationIntervalMin || 5)
        for (let step = 1; step <= settings.escalationMaxRepeats; step++) {
          const escMs = dueAtMs + step * stepMin * 60_000
          const uid = `${r.id}::esc::${dueAtMs}::${step}`
          classify(
            {
              uid,
              numericId: hashToPositiveInt32(uid),
              reminderId: r.id,
              stageId: `esc-${step}`,
              stageLabel: `Escalation #${step}`,
              scheduledAtMs: escMs,
              dueAtMs,
              priority: r.priority,
              soundId,
              categoryId: r.categoryId,
              title: `🚨 CRITICAL: ${r.title}`,
              body: buildAlertBody(r, `Escalation #${step} — needs action`, settings.currency),
              isSnooze: false,
              isEscalation: true,
              escalationStep: step,
              overrideQuietHours: true,
            },
            createdAtMs,
          )
        }
      }

      // Project future recurring occurrences inside the rolling 40-day window
      if (r.recurrence.kind !== 'none') {
        let cursorDate = r.dueDate
        let guard = 0
        while (guard < 45) {
          guard += 1
          const nextDate = computeNextRecurrenceDate(cursorDate, r.recurrence)
          if (!nextDate) break
          cursorDate = nextDate
          const nextDueMs = zonedDateTimeToUtcMs(
            nextDate,
            r.dueTime,
            r.timeZone,
            r.allDay,
          )
          if (nextDueMs > horizonEndMs) break
          if (nextDueMs > nowMs) {
            for (const st of stages) {
              const schedMs = nextDueMs - Math.max(0, st.offsetMinutes) * 60_000
              if (schedMs > nowMs && schedMs <= horizonEndMs) {
                const uid = `${r.id}::proj::${nextDate}::${st.id}`
                classify(
                  {
                    uid,
                    numericId: hashToPositiveInt32(uid),
                    reminderId: r.id,
                    stageId: st.id,
                    stageLabel: st.label || 'At due time',
                    scheduledAtMs: schedMs,
                    dueAtMs: nextDueMs,
                    priority: r.priority,
                    soundId,
                    categoryId: r.categoryId,
                    title: r.title,
                    body: buildAlertBody(
                      { ...r, dueDate: nextDate },
                      st.label || 'At due time',
                      settings.currency,
                    ),
                    isSnooze: false,
                    isEscalation: false,
                    escalationStep: 0,
                    overrideQuietHours,
                  },
                  createdAtMs,
                )
              }
            }
          }
        }
      }
    }
  }

  dueNow.sort((a, b) => a.scheduledAtMs - b.scheduledAtMs)
  missedWhileAsleep.sort((a, b) => a.scheduledAtMs - b.scheduledAtMs)
  upcoming.sort((a, b) => a.scheduledAtMs - b.scheduledAtMs)

  return { dueNow, missedWhileAsleep, upcoming }
}
