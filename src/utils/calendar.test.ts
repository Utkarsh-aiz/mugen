import { describe, expect, it } from 'vitest'
import {
  formatDatePreference,
  getDaysInMonth,
  getMonthWeeks,
  getNextMonthKey,
  getPreviousMonthKey,
  getTodayParts,
  isLeapYear,
} from './calendar'

describe('calendar utilities', () => {
  it('handles leap years accurately including century rules', () => {
    expect(isLeapYear(2024)).toBe(true)
    expect(isLeapYear(2025)).toBe(false)
    expect(isLeapYear(2000)).toBe(true)
    expect(isLeapYear(1900)).toBe(false)
    expect(getDaysInMonth(2024, 2)).toBe(29)
    expect(getDaysInMonth(2025, 2)).toBe(28)
    expect(getDaysInMonth(1900, 2)).toBe(28)
    expect(getDaysInMonth(2000, 2)).toBe(29)
  })

  it('returns 30 or 31 days for standard months', () => {
    expect(getDaysInMonth(2026, 1)).toBe(31)
    expect(getDaysInMonth(2026, 4)).toBe(30)
    expect(getDaysInMonth(2026, 12)).toBe(31)
  })

  it('builds 4 week columns when Feb (non-leap) starts on Monday with Mon week start', () => {
    // Feb 2021 started on Monday, 28 days -> exact 4 weeks
    const weeks = getMonthWeeks(2021, 2, 'mon')
    expect(weeks).toHaveLength(4)
    expect(weeks[0].days).toHaveLength(7)
    expect(weeks[0].days[0].weekdayLetter).toBe('M')
    expect(weeks[3].days).toHaveLength(7)
    expect(weeks[3].days[6].day).toBe(28)
  })

  it('builds 6 week columns with grey spillover when 31-day month starts on Saturday (Mon start)', () => {
    // Aug 2026 starts on Saturday, 31 days -> W1 (1-2), W2 (3-9), W3 (10-16), W4 (17-23), W5 (24-30), W6 (31)
    const weeks = getMonthWeeks(2026, 8, 'mon')
    expect(weeks).toHaveLength(6)
    expect(weeks[0].days.map((d) => d.day)).toEqual([1, 2])
    expect(weeks[0].days[0].weekdayLetter).toBe('S')
    expect(weeks[5].days.map((d) => d.day)).toEqual([31])
    expect(weeks[5].color.hex).toBe('#9CA3AF')
  })

  it('respects Sunday week start setting', () => {
    // Dec 2026 starts on Tuesday
    const monWeeks = getMonthWeeks(2026, 12, 'mon')
    const sunWeeks = getMonthWeeks(2026, 12, 'sun')
    // Mon start: Tue..Sun = 6 days in W1
    expect(monWeeks[0].days).toHaveLength(6)
    // Sun start: Tue..Sat = 5 days in W1
    expect(sunWeeks[0].days).toHaveLength(5)
    expect(sunWeeks[0].days[0].weekdayLetter).toBe('T')
    expect(sunWeeks[1].days[0].weekdayLetter).toBe('S')
  })

  it('navigates previous and next month keys across year boundaries', () => {
    expect(getPreviousMonthKey('2026-01')).toBe('2025-12')
    expect(getNextMonthKey('2026-12')).toBe('2027-01')
  })

  it('formats dates according to preference', () => {
    expect(formatDatePreference(2026, 12, 5, 'DD/MM')).toBe('05/12/2026')
    expect(formatDatePreference(2026, 12, 5, 'MM/DD')).toBe('12/05/2026')
    expect(formatDatePreference(2026, 12, 5, 'YYYY-MM-DD')).toBe('2026-12-05')
  })

  it('computes location-synced date parts across timezones', () => {
    // 2026-12-17T22:00:00Z is Dec 17 in New York (-05:00) and Dec 18 in Tokyo (+09:00)
    const instant = new Date('2026-12-17T22:00:00.000Z')
    const ny = getTodayParts(instant, 'America/New_York')
    const tokyo = getTodayParts(instant, 'Asia/Tokyo')
    expect(ny.day).toBe(17)
    expect(tokyo.day).toBe(18)
  })
})
