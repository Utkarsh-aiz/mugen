import type {
  FocusCategory,
  FocusSessionRecord,
  TimerSettings,
} from '../types/timer'
import { getTodayParts } from './calendar'

export interface TimerBadge {
  id: string
  label: string
  emoji: string
  description: string
  earned: boolean
}

export interface TimerAnalyticsData {
  todayMinutes: number
  todaySessions: number
  weekMinutes: number
  monthMinutes: number
  allTimeMinutes: number
  totalCompletedSessions: number
  avgSessionMinutes: number
  longestSessionMinutes: number
  bestDay: { dateKey: string; minutes: number } | null
  currentStreak: number
  longestStreak: number
  daysActive: number
  dailyGoalPct: number
  dailyBars7: Array<{ label: string; dateKey: string; minutes: number; sessions: number }>
  dailyBars30: Array<{ label: string; dateKey: string; minutes: number; sessions: number }>
  weeklyTrend: Array<{ label: string; minutes: number }>
  timeOfDayBuckets: Array<{ label: string; minutes: number; pct: number }>
  categoryBreakdown: Array<{
    category: FocusCategory
    minutes: number
    pct: number
  }>
  mostProductiveDayName: string | null
  mostProductiveHourLabel: string | null
  focusScore: number
  badges: TimerBadge[]
}

export interface HeatmapCell {
  dateKey: string
  minutes: number
  sessions: number
  level: 0 | 1 | 2 | 3 | 4
  month: number
  day: number
}

function toDateKey(d: Date): string {
  return getTodayParts(d).dateKey
}

export function computeTimerAnalytics(
  sessions: FocusSessionRecord[],
  categories: FocusCategory[],
  settings: TimerSettings,
  now: Date = new Date(),
): TimerAnalyticsData {
  const focusOnly = sessions.filter(
    (s) =>
      s.mode !== 'shortBreak' &&
      s.mode !== 'longBreak' &&
      s.durationSec >= 10,
  )
  const completedFocus = focusOnly.filter((s) => s.completed)

  const todayKey = toDateKey(now)
  const monthPrefix = todayKey.slice(0, 7)

  // Start of current week (Monday)
  const weekStartDate = new Date(now)
  const dayOfWeek = (now.getDay() + 6) % 7
  weekStartDate.setDate(now.getDate() - dayOfWeek)
  weekStartDate.setHours(0, 0, 0, 0)
  const weekStartKey = toDateKey(weekStartDate)

  let todaySec = 0
  let todaySessions = 0
  let weekSec = 0
  let monthSec = 0
  let allTimeSec = 0
  let longestSec = 0

  const byDate = new Map<string, { sec: number; sessions: number }>()
  const byCategory = new Map<string, number>()
  const byWeekday = Array.from({ length: 7 }, () => 0)
  const byHour = Array.from({ length: 24 }, () => 0)
  let hasEarlyBird = false
  let hasNightOwl = false

  for (const s of focusOnly) {
    allTimeSec += s.durationSec
    if (s.durationSec > longestSec) longestSec = s.durationSec

    if (s.dateKey === todayKey) {
      todaySec += s.durationSec
      if (s.completed) todaySessions += 1
    }
    if (s.dateKey >= weekStartKey && s.dateKey <= todayKey) {
      weekSec += s.durationSec
    }
    if (s.dateKey.startsWith(monthPrefix)) {
      monthSec += s.durationSec
    }

    const cur = byDate.get(s.dateKey) ?? { sec: 0, sessions: 0 }
    cur.sec += s.durationSec
    if (s.completed) cur.sessions += 1
    byDate.set(s.dateKey, cur)

    byCategory.set(
      s.categoryId,
      (byCategory.get(s.categoryId) ?? 0) + s.durationSec,
    )

    const dt = new Date(s.startedAtIso)
    if (!Number.isNaN(dt.getTime())) {
      byWeekday[dt.getDay()] += s.durationSec
      const hr = dt.getHours()
      byHour[hr] += s.durationSec
      if (s.completed && hr < 7) hasEarlyBird = true
      if (s.completed && hr >= 22) hasNightOwl = true
    }
  }

  let bestDay: { dateKey: string; minutes: number } | null = null
  for (const [dateKey, info] of byDate.entries()) {
    const mins = Math.round(info.sec / 60)
    if (!bestDay || mins > bestDay.minutes) {
      bestDay = { dateKey, minutes: mins }
    }
  }

  // Streaks across calendar days
  const activeDatesSorted = [...byDate.keys()].sort()
  let longestStreak = 0
  let running = 0
  let prevDateObj: Date | null = null
  for (const dk of activeDatesSorted) {
    const dObj = new Date(`${dk}T12:00:00`)
    if (prevDateObj) {
      const diffDays = Math.round(
        (dObj.getTime() - prevDateObj.getTime()) / 86_400_000,
      )
      running = diffDays === 1 ? running + 1 : 1
    } else {
      running = 1
    }
    if (running > longestStreak) longestStreak = running
    prevDateObj = dObj
  }

  let currentStreak = 0
  const cursor = new Date(now)
  cursor.setHours(12, 0, 0, 0)
  if (!byDate.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (byDate.has(toDateKey(cursor))) {
    currentStreak += 1
    cursor.setDate(cursor.getDate() - 1)
  }

  const todayMinutes = Math.round(todaySec / 60)
  const dailyGoalPct =
    settings.dailyGoalMode === 'sessions'
      ? Math.min(
          100,
          Math.round(
            (todaySessions / Math.max(1, settings.dailyGoalSessions)) * 100,
          ),
        )
      : Math.min(
          100,
          Math.round(
            (todayMinutes / Math.max(1, settings.dailyGoalMinutes)) * 100,
          ),
        )

  // Daily bars (last 30 days & last 7 days)
  const dailyBars30: TimerAnalyticsData['dailyBars30'] = []
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    const dk = toDateKey(d)
    const entry = byDate.get(dk)
    dailyBars30.push({
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      dateKey: dk,
      minutes: entry ? Math.round(entry.sec / 60) : 0,
      sessions: entry?.sessions ?? 0,
    })
  }
  const dailyBars7 = dailyBars30.slice(-7)

  // Weekly trend (8 weeks)
  const weeklyTrend: TimerAnalyticsData['weeklyTrend'] = []
  for (let w = 7; w >= 0; w--) {
    const wStart = new Date(weekStartDate)
    wStart.setDate(weekStartDate.getDate() - w * 7)
    const wEnd = new Date(wStart)
    wEnd.setDate(wStart.getDate() + 6)
    const startKey = toDateKey(wStart)
    const endKey = toDateKey(wEnd)
    let sumSec = 0
    for (const [dk, val] of byDate.entries()) {
      if (dk >= startKey && dk <= endKey) sumSec += val.sec
    }
    weeklyTrend.push({
      label: `${wStart.getMonth() + 1}/${wStart.getDate()}`,
      minutes: Math.round(sumSec / 60),
    })
  }

  // Time-of-day buckets
  const bucketDefs = [
    { label: 'Morning (6–12)', hours: [6, 7, 8, 9, 10, 11] },
    { label: 'Afternoon (12–17)', hours: [12, 13, 14, 15, 16] },
    { label: 'Evening (17–22)', hours: [17, 18, 19, 20, 21] },
    { label: 'Night (22–6)', hours: [22, 23, 0, 1, 2, 3, 4, 5] },
  ]
  const totalHourSec = Math.max(
    1,
    byHour.reduce((a, b) => a + b, 0),
  )
  const timeOfDayBuckets = bucketDefs.map((b) => {
    const sec = b.hours.reduce((acc, h) => acc + byHour[h], 0)
    return {
      label: b.label,
      minutes: Math.round(sec / 60),
      pct: Math.round((sec / totalHourSec) * 100),
    }
  })

  // Category breakdown
  const catMap = new Map(categories.map((c) => [c.id, c]))
  const categoryBreakdown = [...byCategory.entries()]
    .map(([catId, sec]) => {
      const cat = catMap.get(catId) ?? {
        id: catId,
        name: 'General',
        color: '#9CA3AF',
        emoji: '⏱️',
      }
      return {
        category: cat,
        minutes: Math.round(sec / 60),
        pct: allTimeSec > 0 ? Math.round((sec / allTimeSec) * 100) : 0,
      }
    })
    .sort((a, b) => b.minutes - a.minutes)

  const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const maxWd = Math.max(...byWeekday)
  const mostProductiveDayName =
    maxWd > 0 ? weekdayNames[byWeekday.indexOf(maxWd)] : null

  const maxHr = Math.max(...byHour)
  const bestHrIdx = maxHr > 0 ? byHour.indexOf(maxHr) : -1
  const mostProductiveHourLabel =
    bestHrIdx >= 0
      ? `${bestHrIdx % 12 || 12}:00 ${bestHrIdx >= 12 ? 'PM' : 'AM'}`
      : null

  const completionRatio =
    focusOnly.length > 0 ? completedFocus.length / focusOnly.length : 0
  const streakFactor = Math.min(1, currentStreak / 7)
  const goalFactor = dailyGoalPct / 100
  const focusScore =
    focusOnly.length === 0
      ? 0
      : Math.round(
          completionRatio * 50 + streakFactor * 25 + goalFactor * 25,
        )

  const allTimeMinutes = Math.round(allTimeSec / 60)
  const badges: TimerBadge[] = [
    {
      id: 'first-session',
      label: 'First Focus',
      emoji: '🌱',
      description: 'Complete your first focus session',
      earned: completedFocus.length >= 1,
    },
    {
      id: 'streak-7',
      label: '7-Day Streak',
      emoji: '🔥',
      description: 'Focus 7 days in a row',
      earned: longestStreak >= 7,
    },
    {
      id: 'ten-hours',
      label: '10h Club',
      emoji: '⏳',
      description: 'Accumulate 10+ total hours focused',
      earned: allTimeMinutes >= 600,
    },
    {
      id: 'early-bird',
      label: 'Early Bird',
      emoji: '🌅',
      description: 'Finish a session before 7:00 AM',
      earned: hasEarlyBird,
    },
    {
      id: 'night-owl',
      label: 'Night Owl',
      emoji: '🦉',
      description: 'Finish a session after 10:00 PM',
      earned: hasNightOwl,
    },
    {
      id: 'hundred-sessions',
      label: '100 Sessions',
      emoji: '🏆',
      description: 'Complete 100 focus sessions',
      earned: completedFocus.length >= 100,
    },
  ]

  return {
    todayMinutes,
    todaySessions,
    weekMinutes: Math.round(weekSec / 60),
    monthMinutes: Math.round(monthSec / 60),
    allTimeMinutes,
    totalCompletedSessions: completedFocus.length,
    avgSessionMinutes:
      focusOnly.length > 0
        ? Math.round(allTimeSec / focusOnly.length / 60)
        : 0,
    longestSessionMinutes: Math.round(longestSec / 60),
    bestDay,
    currentStreak,
    longestStreak,
    daysActive: byDate.size,
    dailyGoalPct,
    dailyBars7,
    dailyBars30,
    weeklyTrend,
    timeOfDayBuckets,
    categoryBreakdown,
    mostProductiveDayName,
    mostProductiveHourLabel,
    focusScore,
    badges,
  }
}

export function buildYearHeatmapWeeks(
  sessions: FocusSessionRecord[],
  year: number,
): Array<Array<HeatmapCell | null>> {
  const byDate = new Map<string, { min: number; count: number }>()
  for (const s of sessions) {
    if (s.mode === 'shortBreak' || s.mode === 'longBreak') continue
    if (!s.dateKey.startsWith(`${year}-`)) continue
    const cur = byDate.get(s.dateKey) ?? { min: 0, count: 0 }
    cur.min += Math.round(s.durationSec / 60)
    if (s.completed) cur.count += 1
    byDate.set(s.dateKey, cur)
  }

  const jan1 = new Date(year, 0, 1)
  const dec31 = new Date(year, 11, 31)
  const startOffset = jan1.getDay() // 0=Sun..6=Sat

  const weeks: Array<Array<HeatmapCell | null>> = []
  let currentWeek: Array<HeatmapCell | null> = Array.from(
    { length: startOffset },
    () => null,
  )

  const cursor = new Date(jan1)
  while (cursor <= dec31) {
    const dk = toDateKey(cursor)
    const entry = byDate.get(dk)
    const min = entry?.min ?? 0
    const level: 0 | 1 | 2 | 3 | 4 =
      min === 0 ? 0 : min < 25 ? 1 : min < 55 ? 2 : min < 100 ? 3 : 4
    currentWeek.push({
      dateKey: dk,
      minutes: min,
      sessions: entry?.count ?? 0,
      level,
      month: cursor.getMonth() + 1,
      day: cursor.getDate(),
    })
    if (currentWeek.length === 7) {
      weeks.push(currentWeek)
      currentWeek = []
    }
    cursor.setDate(cursor.getDate() + 1)
  }

  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null)
    weeks.push(currentWeek)
  }

  return weeks
}
