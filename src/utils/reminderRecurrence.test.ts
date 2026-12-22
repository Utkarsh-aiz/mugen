import { describe, expect, it } from 'vitest'
import type { SyncBundle } from '../types/habit'
import {
  buildGoogleCalendarUrl,
  computeNextRecurrenceDate,
  exportRemindersToIcs,
  importRemindersFromIcs,
  parseQuickReminderInput,
  spawnNextReminderOccurrence,
  zonedDateTimeToUtcMs,
} from './reminderRecurrence'
import {
  createSeedRemindersStore,
  DEFAULT_REMINDER_CATEGORIES,
} from './remindersStorage'
import { createBlankMonthData, DEFAULT_SETTINGS } from './sampleData'
import { mergeSyncBundles } from './syncMerge'

describe('reminderRecurrence & syncMerge', () => {
  it('handles month-end, leap years, and last-day recurrence accurately', () => {
    // Jan 31 -> Feb 28 (non-leap 2026) -> Mar 31
    const feb2026 = computeNextRecurrenceDate('2026-01-31', {
      kind: 'monthly',
      interval: 1,
      anchorDay: 31,
    })
    expect(feb2026).toBe('2026-02-28')

    const mar2026 = computeNextRecurrenceDate('2026-02-28', {
      kind: 'monthly',
      interval: 1,
      anchorDay: 31,
    })
    expect(mar2026).toBe('2026-03-31')

    // Leap year 2028: Jan 31 -> Feb 29 -> Mar 31
    const feb2028 = computeNextRecurrenceDate('2028-01-31', {
      kind: 'monthly',
      interval: 1,
      anchorDay: 31,
    })
    expect(feb2028).toBe('2028-02-29')

    // Yearly from leap day Feb 29 2028 -> Feb 28 2029 -> Feb 29 2032
    expect(
      computeNextRecurrenceDate('2028-02-29', {
        kind: 'yearly',
        interval: 1,
        anchorDay: 29,
      }),
    ).toBe('2029-02-28')

    // Forced last-day mode
    expect(
      computeNextRecurrenceDate('2026-02-28', {
        kind: 'monthly',
        interval: 1,
        monthlyMode: 'last_day',
      }),
    ).toBe('2026-03-31')
  })

  it('handles DST transitions without 24h drift in zoned timestamps', () => {
    // America/New_York spring forward on 2026-03-08 (UTC-5 -> UTC-4)
    const beforeDst = zonedDateTimeToUtcMs('2026-03-07', '09:00', 'America/New_York')
    const afterDst = zonedDateTimeToUtcMs('2026-03-08', '09:00', 'America/New_York')
    // 23 hours apart in UTC because local clock jumped ahead 1h at 2am
    expect(afterDst - beforeDst).toBe(23 * 3600 * 1000)

    // Fall back on 2026-11-01 (UTC-4 -> UTC-5)
    const beforeFall = zonedDateTimeToUtcMs('2026-10-31', '09:00', 'America/New_York')
    const afterFall = zonedDateTimeToUtcMs('2026-11-01', '09:00', 'America/New_York')
    expect(afterFall - beforeFall).toBe(25 * 3600 * 1000)
  })

  it('parses natural-language quick-add reminders', () => {
    const parsed = parseQuickReminderInput(
      'Pay electricity bill 1500 on 5th every month 9am #bills !high',
      DEFAULT_REMINDER_CATEGORIES,
      '₹',
      new Date('2026-12-01T08:00:00'),
    )
    expect(parsed.title.toLowerCase()).toContain('pay electricity bill')
    expect(parsed.amount).toBe(1500)
    expect(parsed.dueDate).toBe('2026-12-05')
    expect(parsed.dueTime).toBe('09:00')
    expect(parsed.priority).toBe('high')
    expect(parsed.categoryId).toBe('bills')
    expect(parsed.recurrence.kind).toBe('monthly')
  })

  it('spawns next recurring occurrence and round-trips ICS & Google Calendar URL', () => {
    const seed = createSeedRemindersStore()
    const base = seed.reminders[0]
    const spawned = spawnNextReminderOccurrence(base, 'rem-next-1', '2026-12-19T10:00:00.000Z')
    expect(spawned).not.toBeNull()
    expect(spawned?.status).toBe('active')
    expect(spawned?.id).toBe('rem-next-1')

    const ics = exportRemindersToIcs([base])
    expect(ics).toContain('BEGIN:VCALENDAR')
    const imported = importRemindersFromIcs(ics)
    expect(imported.length).toBe(1)
    expect(imported[0].title).toBe(base.title)

    const gcalUrl = buildGoogleCalendarUrl(base)
    expect(gcalUrl).toContain('https://calendar.google.com/calendar/render')
    expect(gcalUrl).toContain('Pay+Electricity+Bill')
  })

  it('merges reminders across devices using LWW updatedAt and soft-deletes', () => {
    const seed = createSeedRemindersStore()
    const r0 = {
      ...seed.reminders[0],
      updatedAt: '2026-12-18T10:00:00.000Z',
    }
    const local: SyncBundle = {
      version: 1,
      exportedAt: '2026-12-18T10:00:00.000Z',
      isSample: false,
      settings: DEFAULT_SETTINGS,
      months: { '2026-12': createBlankMonthData('2026-12') },
      reminders: { ...seed, reminders: [r0] },
      remindersUpdatedAt: '2026-12-18T10:00:00.000Z',
    }
    const remote: SyncBundle = {
      ...local,
      reminders: {
        ...seed,
        reminders: [
          {
            ...r0,
            title: 'Paid on Phone',
            deletedAt: '2026-12-18T10:05:00.000Z',
            updatedAt: '2026-12-18T10:05:00.000Z',
          },
        ],
      },
      remindersUpdatedAt: '2026-12-18T10:05:00.000Z',
    }

    const res = mergeSyncBundles(local, remote)
    expect(res.changedLocal).toBe(true)
    expect(res.merged.reminders?.reminders[0].title).toBe('Paid on Phone')
    expect(res.merged.reminders?.reminders[0].deletedAt).toBe('2026-12-18T10:05:00.000Z')
  })
})
