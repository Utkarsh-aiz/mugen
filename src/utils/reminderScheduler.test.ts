import { describe, expect, it } from 'vitest'
import { zonedDateTimeToUtcMs } from './reminderRecurrence'
import {
  computeScheduledAlerts,
  isInQuietHours,
} from './reminderScheduler'
import {
  DEFAULT_REMINDER_CATEGORIES,
  DEFAULT_REMINDER_SETTINGS,
  createSeedRemindersStore,
  makeAlertStages,
} from './remindersStorage'
import { SOUND_LIBRARY } from './soundDefinitions'

describe('reminderScheduler & sound library', () => {
  it('provides 25+ sounds across soft, medium, high, and urgent groups with Android raw names', () => {
    expect(SOUND_LIBRARY.length).toBeGreaterThanOrEqual(25)
    const groups = new Set(SOUND_LIBRARY.map((s) => s.group))
    expect(groups).toEqual(new Set(['soft', 'medium', 'high', 'urgent']))
    for (const s of SOUND_LIBRARY) {
      expect(s.androidRawName).toMatch(/^[a-z0-9_]+$/)
      expect(s.steps.length).toBeGreaterThan(0)
    }
  })

  it('evaluates overnight and daytime quiet hours accurately', () => {
    const overnight = {
      quietHoursEnabled: true,
      quietStart: '23:00',
      quietEnd: '07:00',
    }
    expect(isInQuietHours(new Date('2026-12-18T23:30:00').getTime(), overnight)).toBe(true)
    expect(isInQuietHours(new Date('2026-12-19T06:15:00').getTime(), overnight)).toBe(true)
    expect(isInQuietHours(new Date('2026-12-19T12:00:00').getTime(), overnight)).toBe(false)

    const daytime = {
      quietHoursEnabled: true,
      quietStart: '13:00',
      quietEnd: '15:00',
    }
    expect(isInQuietHours(new Date('2026-12-18T14:00:00').getTime(), daytime)).toBe(true)
    expect(isInQuietHours(new Date('2026-12-18T16:00:00').getTime(), daytime)).toBe(false)
  })

  it('classifies dueNow, missedWhileAsleep, upcoming, snooze, and escalation stages', () => {
    const seed = createSeedRemindersStore()
    const base = seed.reminders[0]
    const dueMs = zonedDateTimeToUtcMs('2026-12-18', '10:00', 'UTC', false)
    const criticalRem = {
      ...base,
      id: 'rem-crit',
      title: 'Server SSL Cert',
      dueDate: '2026-12-18',
      dueTime: '10:00',
      allDay: false,
      timeZone: 'UTC',
      priority: 'critical' as const,
      recurrence: { kind: 'none' as const, interval: 1 },
      alerts: makeAlertStages([60, 0]),
      snoozedUntilIso: null,
      createdAt: '2026-12-18T08:00:00.000Z',
    }

    // At 10:00:30 UTC -> 09:00 alert was missedWhileAsleep, 10:00 is dueNow, 10:05 escalation is upcoming
    const nowMs = dueMs + 30_000
    const res = computeScheduledAlerts(
      [criticalRem],
      { ...DEFAULT_REMINDER_SETTINGS, escalationEnabled: true, escalationIntervalMin: 5, escalationMaxRepeats: 2 },
      DEFAULT_REMINDER_CATEGORIES,
      nowMs,
      { firedLog: {} },
    )
    expect(res.missedWhileAsleep.some((a) => a.stageLabel === '1h before')).toBe(true)
    expect(res.dueNow.some((a) => a.stageLabel === 'At due time')).toBe(true)
    expect(res.upcoming.filter((a) => a.isEscalation).length).toBe(2)
  })
})
