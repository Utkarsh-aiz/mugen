import { getWeekColorSpec, type WeekColorSpec } from '../constants/palette'
import type { DateFormatId, WeekStartDay } from '../types/habit'

export interface DayInfo {
  day: number
  monthKey: string
  weekdayIndex: number // 0..6 relative to weekStart
  weekdayLetter: string // M, T, W, T, F, S, S
  weekdayShort: string // Mon, Tue, ...
  weekNumber: number // 1..6
  weekColor: WeekColorSpec
}

export interface WeekGroup {
  weekNumber: number
  label: string
  color: WeekColorSpec
  days: DayInfo[]
}

const WEEKDAY_LETTERS_FROM_SUN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const
const WEEKDAY_SHORT_FROM_SUN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

/** Month is 1-indexed (1 = January .. 12 = December). */
export function getDaysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30
  }
  return 31
}

export function toMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`
}

export function parseMonthKey(monthKey: string): { year: number; month: number } {
  const [yStr, mStr] = monthKey.split('-')
  const year = Number(yStr)
  const month = Number(mStr)
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() + 1 }
  }
  return { year, month }
}

export function getMonthName(month: number): string {
  return MONTH_NAMES[Math.max(0, Math.min(11, month - 1))]
}

export function getPreviousMonthKey(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey)
  if (month === 1) return toMonthKey(year - 1, 12)
  return toMonthKey(year, month - 1)
}

export function getNextMonthKey(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey)
  if (month === 12) return toMonthKey(year + 1, 1)
  return toMonthKey(year, month + 1)
}

export function getJsDayOfWeek(year: number, month: number, day: number): number {
  return new Date(year, month - 1, day).getDay() // 0 = Sun .. 6 = Sat
}

export function getRelativeWeekdayIndex(
  jsDay: number,
  weekStart: WeekStartDay,
): number {
  if (weekStart === 'sun') return jsDay
  return (jsDay + 6) % 7 // Mon=0 .. Sun=6
}

export function getMonthWeeks(
  year: number,
  month: number,
  weekStart: WeekStartDay,
): WeekGroup[] {
  const totalDays = getDaysInMonth(year, month)
  const monthKey = toMonthKey(year, month)
  const weeks: WeekGroup[] = []

  let currentWeekNumber = 1
  let currentDays: DayInfo[] = []

  for (let day = 1; day <= totalDays; day++) {
    const jsDay = getJsDayOfWeek(year, month, day)
    const relativeIdx = getRelativeWeekdayIndex(jsDay, weekStart)

    if (day > 1 && relativeIdx === 0) {
      const color = getWeekColorSpec(currentWeekNumber)
      weeks.push({
        weekNumber: currentWeekNumber,
        label: color.label,
        color,
        days: currentDays,
      })
      currentWeekNumber += 1
      currentDays = []
    }

    const weekColor = getWeekColorSpec(currentWeekNumber)
    currentDays.push({
      day,
      monthKey,
      weekdayIndex: relativeIdx,
      weekdayLetter: WEEKDAY_LETTERS_FROM_SUN[jsDay],
      weekdayShort: WEEKDAY_SHORT_FROM_SUN[jsDay],
      weekNumber: currentWeekNumber,
      weekColor,
    })
  }

  if (currentDays.length > 0) {
    const color = getWeekColorSpec(currentWeekNumber)
    weeks.push({
      weekNumber: currentWeekNumber,
      label: color.label,
      color,
      days: currentDays,
    })
  }

  return weeks
}

export function formatDatePreference(
  year: number,
  month: number,
  day: number,
  format: DateFormatId,
): string {
  const dd = String(day).padStart(2, '0')
  const mm = String(month).padStart(2, '0')
  if (format === 'MM/DD') return `${mm}/${dd}/${year}`
  if (format === 'YYYY-MM-DD') return `${year}-${mm}-${dd}`
  return `${dd}/${mm}/${year}`
}

export function getTodayParts(
  now: Date = new Date(),
  timeZone?: string,
): {
  year: number
  month: number
  day: number
  monthKey: string
  dateKey: string
} {
  if (timeZone && typeof Intl !== 'undefined') {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(now)
      const y = Number(parts.find((p) => p.type === 'year')?.value)
      const m = Number(parts.find((p) => p.type === 'month')?.value)
      const d = Number(parts.find((p) => p.type === 'day')?.value)
      if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
        return {
          year: y,
          month: m,
          day: d,
          monthKey: toMonthKey(y, m),
          dateKey: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
        }
      }
    } catch {
      // Fallback to local Date if timeZone string is unsupported
    }
  }

  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const day = now.getDate()
  return {
    year,
    month,
    day,
    monthKey: toMonthKey(year, month),
    dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
  }
}
