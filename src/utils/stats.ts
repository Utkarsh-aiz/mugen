import {
  MOODS,
  MOOD_MAP,
  WEATHERS,
  WEATHER_MAP,
  type MoodSpec,
  type WeatherSpec,
} from '../constants/palette'
import type {
  BadgeInfo,
  CellStatus,
  DailyHabit,
  DayMeta,
  MonthData,
  MonthlyGoal,
  MoodId,
  WeatherId,
  WeeklyColumn,
} from '../types/habit'
import { getDaysInMonth, getJsDayOfWeek, getMonthWeeks, parseMonthKey } from './calendar'
import type { WeekGroup } from './calendar'
import type { WeekStartDay } from '../types/habit'

export interface HabitStats {
  habitId: string
  done: number
  skips: number
  goal: number
  pct: number
  currentStreak: number
  longestStreak: number
}

export type PlantStage = 'none' | 'seed' | 'sprout' | 'plant' | 'tree'

export interface DayActivityStat {
  day: number
  doneCount: number
  possibleCount: number
  pct: number
  plantStage: PlantStage
}

export interface WeekProgressStat {
  weekNumber: number
  label: string
  hex: string
  done: number
  possible: number
  pct: number
}

export interface DailyOverviewStats {
  activeHabits: DailyHabit[]
  habitStatsMap: Record<string, HabitStats>
  topHabits: Array<{ habit: DailyHabit; stats: HabitStats }>
  totalTicks: number
  totalGoalTicks: number
  dailyPct: number
  expectedPacePct: number
  onTrack: boolean
  dayStats: DayActivityStat[]
  weekProgress: WeekProgressStat[]
  bestWeek: WeekProgressStat | null
  perfectDaysCount: number
  bestStreakOverall: number
  bestWeekday: { name: string; pct: number } | null
  worstWeekday: { name: string; pct: number } | null
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

export function getPlantStageForPct(pct: number, doneCount: number): PlantStage {
  if (doneCount <= 0 || pct <= 0) return 'none'
  if (pct >= 100) return 'tree'
  if (pct >= 65) return 'plant'
  if (pct >= 35) return 'sprout'
  return 'seed'
}

/**
 * Computes completion stats and streaks for a single habit in a month.
 * Skip/rest days ('skip') preserve streaks without incrementing or breaking them.
 */
export function computeHabitStats(
  habit: DailyHabit,
  entriesForHabit: Record<number, CellStatus> | undefined,
  daysInMonth: number,
  anchorDay: number,
  allowTodayGrace: boolean,
): HabitStats {
  const row = entriesForHabit ?? {}
  let done = 0
  let skips = 0
  let longestStreak = 0
  let running = 0

  for (let d = 1; d <= daysInMonth; d++) {
    const status = row[d] ?? 'empty'
    if (status === 'done') {
      done += 1
      running += 1
      if (running > longestStreak) longestStreak = running
    } else if (status === 'skip') {
      skips += 1
      // Rest/skip day preserves streak without breaking or inflating count.
    } else {
      running = 0
    }
  }

  // Compute current streak backwards from anchorDay
  let currentStreak = 0
  let cursor = Math.min(daysInMonth, Math.max(1, anchorDay))
  if (allowTodayGrace && (row[cursor] ?? 'empty') === 'empty' && cursor > 1) {
    cursor -= 1
  }
  for (let d = cursor; d >= 1; d--) {
    const status = row[d] ?? 'empty'
    if (status === 'done') {
      currentStreak += 1
    } else if (status === 'skip') {
      continue
    } else {
      break
    }
  }

  const goal = Math.max(1, Math.round(habit.goal || 1))
  const pct = Math.round((done / goal) * 100)

  return {
    habitId: habit.id,
    done,
    skips,
    goal,
    pct,
    currentStreak,
    longestStreak,
  }
}

export function computeExpectedPacePct(
  year: number,
  month: number,
  daysInMonth: number,
  now: Date = new Date(),
): number {
  const curY = now.getFullYear()
  const curM = now.getMonth() + 1
  if (year < curY || (year === curY && month < curM)) return 100
  if (year > curY || (year === curY && month > curM)) return 0
  return Math.round((now.getDate() / daysInMonth) * 100)
}

export function computeDailyOverview(
  habits: DailyHabit[],
  entries: Record<string, Record<number, CellStatus>>,
  year: number,
  month: number,
  weeks: WeekGroup[],
  now: Date = new Date(),
): DailyOverviewStats {
  const daysInMonth = getDaysInMonth(year, month)
  const isCurrentMonth =
    now.getFullYear() === year && now.getMonth() + 1 === month
  const isPastMonth =
    year < now.getFullYear() ||
    (year === now.getFullYear() && month < now.getMonth() + 1)

  const anchorDay = isCurrentMonth
    ? now.getDate()
    : isPastMonth
      ? daysInMonth
      : 1

  const activeHabits = habits.filter(
    (h) => !h.archived && h.name.trim().length > 0,
  )

  const habitStatsMap: Record<string, HabitStats> = {}
  let totalTicks = 0
  let totalGoalTicks = 0
  let bestStreakOverall = 0

  for (const habit of activeHabits) {
    const stats = computeHabitStats(
      habit,
      entries[habit.id],
      daysInMonth,
      anchorDay,
      isCurrentMonth,
    )
    habitStatsMap[habit.id] = stats
    totalTicks += stats.done
    totalGoalTicks += stats.goal
    if (stats.longestStreak > bestStreakOverall) {
      bestStreakOverall = stats.longestStreak
    }
  }

  const dailyPct =
    totalGoalTicks > 0 ? Math.round((totalTicks / totalGoalTicks) * 100) : 0
  const expectedPacePct = computeExpectedPacePct(year, month, daysInMonth, now)
  const onTrack = totalGoalTicks > 0 ? dailyPct >= expectedPacePct : true

  const topHabits = activeHabits
    .map((habit) => ({ habit, stats: habitStatsMap[habit.id] }))
    .sort((a, b) => b.stats.pct - a.stats.pct || b.stats.done - a.stats.done)
    .slice(0, 4)

  const dayStats: DayActivityStat[] = []
  let perfectDaysCount = 0

  const weekdaySums = Array.from({ length: 7 }, () => ({ sumPct: 0, count: 0 }))

  for (let day = 1; day <= daysInMonth; day++) {
    let doneCount = 0
    let skipCount = 0
    for (const habit of activeHabits) {
      const status = entries[habit.id]?.[day] ?? 'empty'
      if (status === 'done') doneCount += 1
      else if (status === 'skip') skipCount += 1
    }
    const possibleCount = Math.max(0, activeHabits.length - skipCount)
    const pct =
      possibleCount > 0 ? Math.min(100, Math.round((doneCount / possibleCount) * 100)) : 0

    if (possibleCount > 0 && pct === 100 && doneCount > 0) {
      perfectDaysCount += 1
    }

    if (doneCount > 0 || !isCurrentMonth || day <= now.getDate()) {
      const jsDay = getJsDayOfWeek(year, month, day)
      weekdaySums[jsDay].sumPct += pct
      weekdaySums[jsDay].count += 1
    }

    dayStats.push({
      day,
      doneCount,
      possibleCount,
      pct,
      plantStage: getPlantStageForPct(pct, doneCount),
    })
  }

  const weekProgress: WeekProgressStat[] = weeks.map((w) => {
    let done = 0
    let possible = 0
    for (const d of w.days) {
      const stat = dayStats[d.day - 1]
      if (stat) {
        done += stat.doneCount
        possible += stat.possibleCount
      }
    }
    const pct = possible > 0 ? Math.round((done / possible) * 100) : 0
    return {
      weekNumber: w.weekNumber,
      label: w.label,
      hex: w.color.hex,
      done,
      possible,
      pct,
    }
  })

  const nonZeroWeeks = weekProgress.filter((w) => w.possible > 0)
  const bestWeek =
    nonZeroWeeks.length > 0
      ? nonZeroWeeks.reduce((best, cur) =>
          cur.pct > best.pct || (cur.pct === best.pct && cur.done > best.done)
            ? cur
            : best,
        )
      : null

  const weekdayAverages = weekdaySums
    .map((entry, idx) => ({
      name: WEEKDAY_NAMES[idx],
      pct: entry.count > 0 ? Math.round(entry.sumPct / entry.count) : -1,
    }))
    .filter((w) => w.pct >= 0)

  const bestWeekday =
    weekdayAverages.length > 0
      ? weekdayAverages.reduce((a, b) => (b.pct > a.pct ? b : a))
      : null
  const worstWeekday =
    weekdayAverages.length > 0
      ? weekdayAverages.reduce((a, b) => (b.pct < a.pct ? b : a))
      : null

  return {
    activeHabits,
    habitStatsMap,
    topHabits,
    totalTicks,
    totalGoalTicks,
    dailyPct,
    expectedPacePct,
    onTrack,
    dayStats,
    weekProgress,
    bestWeek,
    perfectDaysCount,
    bestStreakOverall,
    bestWeekday,
    worstWeekday,
  }
}

export interface WeeklySectionStats {
  done: number
  total: number
  pct: number
  expectedPacePct: number
  onTrack: boolean
  perColumn: Array<{ key: string; title: string; done: number; total: number; pct: number }>
}

export function computeWeeklySectionStats(
  columns: WeeklyColumn[],
  expectedPacePct: number,
): WeeklySectionStats {
  let done = 0
  let total = 0
  const perColumn = columns.map((col) => {
    const valid = col.tasks.filter((t) => t.text.trim().length > 0)
    const colDone = valid.filter((t) => t.done).length
    const colTotal = valid.length
    done += colDone
    total += colTotal
    return {
      key: col.key,
      title: col.title,
      done: colDone,
      total: colTotal,
      pct: colTotal > 0 ? Math.round((colDone / colTotal) * 100) : 0,
    }
  })

  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  return {
    done,
    total,
    pct,
    expectedPacePct,
    onTrack: total > 0 ? pct >= expectedPacePct : true,
    perColumn,
  }
}

export interface MonthlySectionStats {
  done: number
  total: number
  pct: number
  expectedPacePct: number
  onTrack: boolean
}

export function computeMonthlySectionStats(
  goals: MonthlyGoal[],
  expectedPacePct: number,
): MonthlySectionStats {
  const valid = goals.filter((g) => g.text.trim().length > 0)
  const done = valid.filter((g) => g.done).length
  const total = valid.length
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  return {
    done,
    total,
    pct,
    expectedPacePct,
    onTrack: total > 0 ? pct >= expectedPacePct : true,
  }
}

export interface MoodWeatherSleepStats {
  moodDistribution: Array<{ spec: MoodSpec; count: number; pct: number }>
  weatherDistribution: Array<{ spec: WeatherSpec; count: number; pct: number }>
  topMood: { spec: MoodSpec; count: number; pct: number } | null
  topWeather: { spec: WeatherSpec; count: number; pct: number } | null
  loggedMoodDays: number
  loggedWeatherDays: number
  avgSleep: number | null
  sleepCounts: { good: number; short: number; low: number; total: number }
}

export function computeMoodWeatherSleepStats(
  dayMeta: Record<number, DayMeta>,
  daysInMonth: number,
): MoodWeatherSleepStats {
  const moodCounts = new Map<MoodId, number>()
  const weatherCounts = new Map<WeatherId, number>()
  let loggedMoodDays = 0
  let loggedWeatherDays = 0
  let sleepSum = 0
  let sleepTotal = 0
  let good = 0
  let short = 0
  let low = 0

  for (let d = 1; d <= daysInMonth; d++) {
    const meta = dayMeta[d]
    if (!meta) continue

    if (meta.mood && MOOD_MAP[meta.mood]) {
      moodCounts.set(meta.mood, (moodCounts.get(meta.mood) ?? 0) + 1)
      loggedMoodDays += 1
    }

    if (meta.weather && WEATHER_MAP[meta.weather]) {
      weatherCounts.set(meta.weather, (weatherCounts.get(meta.weather) ?? 0) + 1)
      loggedWeatherDays += 1
    }

    if (typeof meta.sleep === 'number' && Number.isFinite(meta.sleep) && meta.sleep > 0) {
      sleepSum += meta.sleep
      sleepTotal += 1
      if (meta.sleep >= 7) good += 1
      else if (meta.sleep >= 6) short += 1
      else low += 1
    }
  }

  const moodDistribution = MOODS.map((spec) => {
    const count = moodCounts.get(spec.id) ?? 0
    const pct = loggedMoodDays > 0 ? Math.round((count / loggedMoodDays) * 100) : 0
    return { spec, count, pct }
  })

  const weatherDistribution = WEATHERS.map((spec) => {
    const count = weatherCounts.get(spec.id) ?? 0
    const pct = loggedWeatherDays > 0 ? Math.round((count / loggedWeatherDays) * 100) : 0
    return { spec, count, pct }
  })

  const sortedMoods = [...moodDistribution]
    .filter((m) => m.count > 0)
    .sort((a, b) => b.count - a.count)
  const sortedWeather = [...weatherDistribution]
    .filter((w) => w.count > 0)
    .sort((a, b) => b.count - a.count)

  return {
    moodDistribution,
    weatherDistribution,
    topMood: sortedMoods[0] ?? null,
    topWeather: sortedWeather[0] ?? null,
    loggedMoodDays,
    loggedWeatherDays,
    avgSleep: sleepTotal > 0 ? Math.round((sleepSum / sleepTotal) * 10) / 10 : null,
    sleepCounts: { good, short, low, total: sleepTotal },
  }
}

export function computeAutoInsights(
  monthData: MonthData,
  dailyOverview: DailyOverviewStats,
): Array<{ id: string; text: string }> {
  const { year, month } = parseMonthKey(monthData.monthKey)
  const daysInMonth = getDaysInMonth(year, month)
  const insights: Array<{ id: string; text: string }> = []

  // 1. Sleep vs mood correlation
  let goodSleepPositive = 0
  let goodSleepTotal = 0
  let shortSleepLow = 0
  let shortSleepTotal = 0

  // 2. Weather vs mood correlation
  let sunnyPositive = 0
  let sunnyTotal = 0

  // 3. Sleep >= 7h vs habit completion %
  let wellRestedPctSum = 0
  let wellRestedDays = 0
  let tiredPctSum = 0
  let tiredDays = 0

  for (let d = 1; d <= daysInMonth; d++) {
    const meta = monthData.dayMeta[d]
    const dayStat = dailyOverview.dayStats[d - 1]
    if (!meta) continue

    const moodValence = meta.mood ? MOOD_MAP[meta.mood]?.valence : undefined

    if (typeof meta.sleep === 'number' && meta.sleep > 0) {
      if (meta.sleep >= 7) {
        if (moodValence) {
          goodSleepTotal += 1
          if (moodValence === 'positive') goodSleepPositive += 1
        }
        if (dayStat && dayStat.possibleCount > 0) {
          wellRestedPctSum += dayStat.pct
          wellRestedDays += 1
        }
      } else if (meta.sleep < 6.5) {
        if (moodValence) {
          shortSleepTotal += 1
          if (meta.mood === 'tired' || meta.mood === 'stressed' || meta.mood === 'sad') {
            shortSleepLow += 1
          }
        }
        if (dayStat && dayStat.possibleCount > 0) {
          tiredPctSum += dayStat.pct
          tiredDays += 1
        }
      }
    }

    if (meta.weather === 'sunny' && moodValence) {
      sunnyTotal += 1
      if (moodValence === 'positive') sunnyPositive += 1
    }
  }

  if (sunnyTotal >= 2 && sunnyPositive / sunnyTotal >= 0.5) {
    const pct = Math.round((sunnyPositive / sunnyTotal) * 100)
    insights.push({
      id: 'auto-sunny-mood',
      text: `Sunny mornings = brighter days (${pct}% happy, loved, or calm on sunny days).`,
    })
  }

  if (shortSleepTotal >= 2 && shortSleepLow / shortSleepTotal >= 0.4) {
    insights.push({
      id: 'auto-short-sleep',
      text: `Late nights show up as tired/stressed days (${shortSleepLow} of ${shortSleepTotal} short-sleep days).`,
    })
  } else if (goodSleepTotal >= 3 && goodSleepPositive / goodSleepTotal >= 0.6) {
    const pct = Math.round((goodSleepPositive / goodSleepTotal) * 100)
    insights.push({
      id: 'auto-good-sleep',
      text: `7h+ sleep strongly supports your mood (${pct}% positive days after 7h+ rest).`,
    })
  }

  if (wellRestedDays >= 2 && tiredDays >= 2) {
    const wellAvg = Math.round(wellRestedPctSum / wellRestedDays)
    const tiredAvg = Math.round(tiredPctSum / tiredDays)
    if (wellAvg - tiredAvg >= 8) {
      insights.push({
        id: 'auto-sleep-habits',
        text: `You complete ${wellAvg}% of habits on 7h+ sleep vs ${tiredAvg}% on short sleep.`,
      })
    }
  }

  if (dailyOverview.bestWeekday && dailyOverview.worstWeekday && dailyOverview.bestWeekday.name !== dailyOverview.worstWeekday.name) {
    insights.push({
      id: 'auto-weekday',
      text: `${dailyOverview.bestWeekday.name} is your strongest day (${dailyOverview.bestWeekday.pct}%), while ${dailyOverview.worstWeekday.name} dips to ${dailyOverview.worstWeekday.pct}%.`,
    })
  }

  return insights
}

export interface GamificationStats {
  xp: number
  level: number
  levelProgressPct: number
  xpToNext: number
  badges: BadgeInfo[]
}

export function computeGamification(
  daily: DailyOverviewStats,
  weekly: WeeklySectionStats,
  monthly: MonthlySectionStats,
  mws: MoodWeatherSleepStats,
): GamificationStats {
  const xp =
    daily.totalTicks * 10 +
    weekly.done * 25 +
    monthly.done * 40 +
    daily.perfectDaysCount * 50

  const xpPerLevel = 250
  const level = Math.floor(xp / xpPerLevel) + 1
  const currentLevelXp = xp % xpPerLevel
  const levelProgressPct = Math.round((currentLevelXp / xpPerLevel) * 100)
  const xpToNext = xpPerLevel - currentLevelXp

  const hasPerfectWeek = daily.weekProgress.some(
    (w) => w.possible > 0 && w.pct >= 90,
  )

  const badges: BadgeInfo[] = [
    {
      id: 'streak-7',
      label: '7-Day Flame',
      emoji: '🔥',
      description: 'Reach a 7+ day streak on any habit',
      earned: daily.bestStreakOverall >= 7,
    },
    {
      id: 'perfect-day',
      label: '100% Day',
      emoji: '🌱',
      description: 'Complete all habits on a single day',
      earned: daily.perfectDaysCount >= 1,
    },
    {
      id: 'perfect-week',
      label: 'Stellar Week',
      emoji: '⭐',
      description: 'Hit 90%+ completion in any week',
      earned: hasPerfectWeek,
    },
    {
      id: 'bloom-75',
      label: 'Full Bloom',
      emoji: '🌸',
      description: 'Reach 75%+ monthly daily habit completion',
      earned: daily.dailyPct >= 75,
    },
    {
      id: 'sleep-star',
      label: 'Rested Mind',
      emoji: '😴',
      description: 'Average 7+ hours of sleep this month',
      earned: (mws.avgSleep ?? 0) >= 7,
    },
    {
      id: 'monthly-finisher',
      label: 'Goal Getter',
      emoji: '🏆',
      description: 'Complete at least 50% of monthly goals',
      earned: monthly.pct >= 50,
    },
  ]

  return { xp, level, levelProgressPct, xpToNext, badges }
}

export interface MonthlyReviewData {
  trendDelta: number | null
  prevMonthPct: number | null
  wins: string[]
  suggestions: string[]
}

export function computeMonthlyReview(
  daily: DailyOverviewStats,
  weekly: WeeklySectionStats,
  monthly: MonthlySectionStats,
  mws: MoodWeatherSleepStats,
  prevMonthPct: number | null,
): MonthlyReviewData {
  const trendDelta = prevMonthPct !== null ? daily.dailyPct - prevMonthPct : null
  const wins: string[] = []
  const suggestions: string[] = []

  if (daily.topHabits[0]) {
    wins.push(
      `Top habit: ${daily.topHabits[0].habit.emoji} ${daily.topHabits[0].habit.name} at ${daily.topHabits[0].stats.pct}% (${daily.topHabits[0].stats.done} ticks).`,
    )
  }
  if (daily.bestStreakOverall >= 3) {
    wins.push(`Longest streak hit ${daily.bestStreakOverall} days — strong momentum!`)
  }
  if (daily.bestWeek) {
    wins.push(`Peak week was Week ${daily.bestWeek.weekNumber} at ${daily.bestWeek.pct}%.`)
  }
  if (weekly.pct >= 70) {
    wins.push(`Crushed ${weekly.done} of ${weekly.total} weekly tasks (${weekly.pct}%).`)
  }
  if (monthly.done > 0) {
    wins.push(`Checked off ${monthly.done} of ${monthly.total} monthly goals.`)
  }

  if (daily.worstWeekday && daily.worstWeekday.pct < 65) {
    suggestions.push(
      `Protect ${daily.worstWeekday.name}s (${daily.worstWeekday.pct}% avg) with an easier minimum habit or planned rest day.`,
    )
  }
  if (mws.avgSleep !== null && mws.avgSleep < 7) {
    suggestions.push(
      `Sleep averaged ${mws.avgSleep}h — aiming for 7h+ can lift energy and habit consistency.`,
    )
  }
  const lowestHabit = [...daily.activeHabits]
    .map((h) => ({ h, s: daily.habitStatsMap[h.id] }))
    .sort((a, b) => a.s.pct - b.s.pct)[0]
  if (lowestHabit && lowestHabit.s.pct < 55) {
    suggestions.push(
      `Try lowering the goal or habit-stacking "${lowestHabit.h.name}" (currently ${lowestHabit.s.pct}%).`,
    )
  }
  if (suggestions.length === 0) {
    suggestions.push('Keep your steady rhythm! Consider adding 1 stretch goal next month.')
  }

  return { trendDelta, prevMonthPct, wins, suggestions }
}

export interface LifetimeProfileStats {
  totalMonthsTracked: number
  lifetimeTicks: number
  lifetimeGoalTicks: number
  lifetimePct: number
  lifetimePerfectDays: number
  lifetimeWeeklyDone: number
  lifetimeMonthlyDone: number
  lifetimeXp: number
  lifetimeLevel: number
  lifetimeLevelProgressPct: number
  allTimeBestStreak: {
    days: number
    habitName: string
    emoji: string
    monthKey: string
  } | null
  topAllTimeHabit: {
    name: string
    emoji: string
    totalDone: number
  } | null
  favoriteMood: { spec: MoodSpec; count: number } | null
  avgSleepAllTime: number | null
  monthlyHistory: Array<{ monthKey: string; pct: number; done: number }>
  recentJournalEntries: Array<{
    monthKey: string
    day: number
    note?: string
    gratitude?: string
  }>
}

export function computeLifetimeProfileStats(
  allMonths: Record<string, MonthData>,
  weekStart: WeekStartDay = 'mon',
  now: Date = new Date(),
): LifetimeProfileStats {
  const keys = Object.keys(allMonths).sort()
  let totalMonthsTracked = 0
  let lifetimeTicks = 0
  let lifetimeGoalTicks = 0
  let lifetimePerfectDays = 0
  let lifetimeWeeklyDone = 0
  let lifetimeMonthlyDone = 0
  let sleepSum = 0
  let sleepCount = 0

  const moodTotals = new Map<MoodId, number>()
  const habitTotals = new Map<
    string,
    { name: string; emoji: string; totalDone: number }
  >()
  let allTimeBestStreak: LifetimeProfileStats['allTimeBestStreak'] = null

  const monthlyHistory: Array<{ monthKey: string; pct: number; done: number }> = []
  const recentJournalEntries: LifetimeProfileStats['recentJournalEntries'] = []

  for (const monthKey of keys) {
    const mData = allMonths[monthKey]
    if (!mData) continue
    const { year, month } = parseMonthKey(monthKey)
    const daysInMonth = getDaysInMonth(year, month)
    const weeks = getMonthWeeks(year, month, weekStart)
    const daily = computeDailyOverview(
      mData.dailyHabits,
      mData.entries,
      year,
      month,
      weeks,
      now,
    )
    const weekly = computeWeeklySectionStats(
      mData.weeklyColumns,
      daily.expectedPacePct,
    )
    const monthly = computeMonthlySectionStats(
      mData.monthlyGoals,
      daily.expectedPacePct,
    )

    const hasActivity =
      daily.totalTicks > 0 ||
      weekly.done > 0 ||
      monthly.done > 0 ||
      Object.keys(mData.dayMeta ?? {}).length > 0

    if (hasActivity) {
      totalMonthsTracked += 1
      monthlyHistory.push({
        monthKey,
        pct: daily.dailyPct,
        done: daily.totalTicks,
      })
    }

    lifetimeTicks += daily.totalTicks
    lifetimeGoalTicks += daily.totalGoalTicks
    lifetimePerfectDays += daily.perfectDaysCount
    lifetimeWeeklyDone += weekly.done
    lifetimeMonthlyDone += monthly.done

    for (const h of daily.activeHabits) {
      const hStat = daily.habitStatsMap[h.id]
      if (!hStat) continue

      if (
        hStat.longestStreak > 0 &&
        (!allTimeBestStreak || hStat.longestStreak > allTimeBestStreak.days)
      ) {
        allTimeBestStreak = {
          days: hStat.longestStreak,
          habitName: h.name,
          emoji: h.emoji,
          monthKey,
        }
      }

      const normName = h.name.trim().toLowerCase()
      const existing = habitTotals.get(normName)
      if (existing) {
        existing.totalDone += hStat.done
      } else {
        habitTotals.set(normName, {
          name: h.name,
          emoji: h.emoji,
          totalDone: hStat.done,
        })
      }
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const meta = mData.dayMeta?.[d]
      if (!meta) continue
      if (meta.mood && MOOD_MAP[meta.mood]) {
        moodTotals.set(meta.mood, (moodTotals.get(meta.mood) ?? 0) + 1)
      }
      if (
        typeof meta.sleep === 'number' &&
        Number.isFinite(meta.sleep) &&
        meta.sleep > 0
      ) {
        sleepSum += meta.sleep
        sleepCount += 1
      }
      if (meta.note?.trim() || meta.gratitude?.trim()) {
        recentJournalEntries.push({
          monthKey,
          day: d,
          note: meta.note?.trim() || undefined,
          gratitude: meta.gratitude?.trim() || undefined,
        })
      }
    }
  }

  let topAllTimeHabit: LifetimeProfileStats['topAllTimeHabit'] = null
  for (const item of habitTotals.values()) {
    if (!topAllTimeHabit || item.totalDone > topAllTimeHabit.totalDone) {
      topAllTimeHabit = item
    }
  }

  let favoriteMood: LifetimeProfileStats['favoriteMood'] = null
  for (const [moodId, count] of moodTotals.entries()) {
    const spec = MOOD_MAP[moodId]
    if (spec && (!favoriteMood || count > favoriteMood.count)) {
      favoriteMood = { spec, count }
    }
  }

  const lifetimeXp =
    lifetimeTicks * 10 +
    lifetimeWeeklyDone * 25 +
    lifetimeMonthlyDone * 40 +
    lifetimePerfectDays * 50
  const xpPerLevel = 250
  const lifetimeLevel = Math.floor(lifetimeXp / xpPerLevel) + 1
  const lifetimeLevelProgressPct = Math.round(
    ((lifetimeXp % xpPerLevel) / xpPerLevel) * 100,
  )

  recentJournalEntries.sort((a, b) =>
    a.monthKey === b.monthKey
      ? b.day - a.day
      : b.monthKey.localeCompare(a.monthKey),
  )

  return {
    totalMonthsTracked,
    lifetimeTicks,
    lifetimeGoalTicks,
    lifetimePct:
      lifetimeGoalTicks > 0
        ? Math.round((lifetimeTicks / lifetimeGoalTicks) * 100)
        : 0,
    lifetimePerfectDays,
    lifetimeWeeklyDone,
    lifetimeMonthlyDone,
    lifetimeXp,
    lifetimeLevel,
    lifetimeLevelProgressPct,
    allTimeBestStreak,
    topAllTimeHabit,
    favoriteMood,
    avgSleepAllTime:
      sleepCount > 0 ? Math.round((sleepSum / sleepCount) * 10) / 10 : null,
    monthlyHistory,
    recentJournalEntries: recentJournalEntries.slice(0, 12),
  }
}
