import { describe, expect, it } from 'vitest'
import type { CellStatus, DailyHabit } from '../types/habit'
import { getMonthWeeks } from './calendar'
import { generateSampleMonthData } from './sampleData'
import {
  computeDailyOverview,
  computeHabitStats,
  computeLifetimeProfileStats,
  computeMonthlySectionStats,
  computeMoodWeatherSleepStats,
  computeWeeklySectionStats,
} from './stats'

describe('streak and percentage stats', () => {
  const habit: DailyHabit = {
    id: 'h-test',
    name: 'Drink water',
    emoji: '💧',
    goal: 10,
    habitType: 'build',
  }

  it('allows completion % to exceed 100% when done exceeds goal', () => {
    const entries: Record<number, CellStatus> = {}
    for (let d = 1; d <= 12; d++) entries[d] = 'done'
    const stats = computeHabitStats(habit, entries, 31, 15, false)
    expect(stats.done).toBe(12)
    expect(stats.goal).toBe(10)
    expect(stats.pct).toBe(120)
  })

  it('preserves streaks across skip/rest days without inflating count', () => {
    const entries: Record<number, CellStatus> = {
      1: 'done',
      2: 'done',
      3: 'skip', // rest day should not break streak
      4: 'done',
      5: 'done',
      6: 'empty',
      7: 'done',
    }
    const stats = computeHabitStats(habit, entries, 30, 7, false)
    expect(stats.done).toBe(5)
    expect(stats.skips).toBe(1)
    expect(stats.longestStreak).toBe(4) // days 1,2,(skip 3),4,5 = 4 done days
    expect(stats.currentStreak).toBe(1) // day 7
  })

  it('allows today grace when calculating current streak', () => {
    const entries: Record<number, CellStatus> = {
      8: 'done',
      9: 'done',
      10: 'done',
      // day 11 empty (today not checked yet)
    }
    const withGrace = computeHabitStats(habit, entries, 30, 11, true)
    const withoutGrace = computeHabitStats(habit, entries, 30, 11, false)
    expect(withGrace.currentStreak).toBe(3)
    expect(withoutGrace.currentStreak).toBe(0)
  })

  it('matches screenshot sample data targets (75% daily, 72% weekly, 64% monthly)', () => {
    const sample = generateSampleMonthData('2026-12', 'mon', 'primary')
    const weeks = getMonthWeeks(2026, 12, 'mon')
    const daily = computeDailyOverview(
      sample.dailyHabits,
      sample.entries,
      2026,
      12,
      weeks,
      new Date(2026, 11, 17),
    )
    const weekly = computeWeeklySectionStats(
      sample.weeklyColumns,
      daily.expectedPacePct,
    )
    const monthly = computeMonthlySectionStats(
      sample.monthlyGoals,
      daily.expectedPacePct,
    )
    const mws = computeMoodWeatherSleepStats(sample.dayMeta, 31)

    expect(daily.totalTicks).toBe(239)
    expect(daily.totalGoalTicks).toBe(320)
    expect(daily.dailyPct).toBe(75)
    expect(daily.bestWeek?.weekNumber).toBe(5)
    expect(daily.bestWeek?.pct).toBeGreaterThanOrEqual(80)

    expect(weekly.done).toBe(23)
    expect(weekly.total).toBe(32)
    expect(weekly.pct).toBe(72)

    expect(monthly.done).toBe(9)
    expect(monthly.total).toBe(14)
    expect(monthly.pct).toBe(64)

    expect(mws.topMood?.spec.id).toBe('calm')
    expect(mws.topMood?.count).toBe(10)
    expect(mws.avgSleep).toBeGreaterThan(7)
  })

  it('aggregates lifetime profile stats across multiple months', () => {
    const dec = generateSampleMonthData('2026-12', 'mon', 'primary')
    const nov = generateSampleMonthData('2026-11', 'mon', 'previous')
    const lifetime = computeLifetimeProfileStats({ '2026-11': nov, '2026-12': dec })

    expect(lifetime.totalMonthsTracked).toBe(2)
    expect(lifetime.lifetimeTicks).toBe(239 + 218)
    expect(lifetime.allTimeBestStreak?.days).toBeGreaterThan(0)
    expect(lifetime.monthlyHistory).toHaveLength(2)
    expect(lifetime.recentJournalEntries.length).toBeGreaterThan(0)
  })
})
