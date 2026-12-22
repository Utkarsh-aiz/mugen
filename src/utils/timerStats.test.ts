import { describe, expect, it } from 'vitest'
import type { FocusSessionRecord } from '../types/timer'
import { computeTimerAnalytics, buildYearHeatmapWeeks } from './timerStats'
import {
  DEFAULT_FOCUS_CATEGORIES,
  DEFAULT_TIMER_SETTINGS,
  computeTimerClock,
  createIdleActiveTimer,
} from './timerStorage'

describe('timerStorage & timerStats utilities', () => {
  it('computes background-accurate countdown using elapsed timestamps across pauses', () => {
    const startMs = 1_700_000_000_000
    const active = {
      ...createIdleActiveTimer('pomodoro', DEFAULT_TIMER_SETTINGS),
      status: 'running' as const,
      plannedSec: 25 * 60,
      startedAtMs: startMs,
      sessionOriginMs: startMs,
      accumulatedMs: 5 * 60 * 1000, // already paused after 5m
    }

    // 10 minutes elapsed since resume -> 15 minutes total elapsed, 10 minutes remaining
    const mid = computeTimerClock(active, startMs + 10 * 60 * 1000)
    expect(mid.elapsedSec).toBe(15 * 60)
    expect(mid.remainingSec).toBe(10 * 60)
    expect(mid.isFinished).toBe(false)
    expect(mid.progressFrac).toBeCloseTo(0.6, 2)

    // 25+ minutes elapsed -> finishes cleanly
    const done = computeTimerClock(active, startMs + 22 * 60 * 1000)
    expect(done.remainingSec).toBe(0)
    expect(done.isFinished).toBe(true)
    expect(done.progressFrac).toBe(1)
  })

  it('computes streaks, minutes, category breakdown, and year heatmap accurately', () => {
    const now = new Date('2026-04-12T15:00:00')
    const sessions: FocusSessionRecord[] = [
      {
        id: 's1',
        dateKey: '2026-04-12',
        startedAtIso: '2026-04-12T06:30:00',
        endedAtIso: '2026-04-12T07:15:00',
        durationSec: 45 * 60,
        plannedSec: 45 * 60,
        mode: 'custom',
        categoryId: 'cat-coding',
        taskLabel: 'Build UI',
        completed: true,
      },
      {
        id: 's2',
        dateKey: '2026-04-11',
        startedAtIso: '2026-04-11T10:00:00',
        endedAtIso: '2026-04-11T10:25:00',
        durationSec: 25 * 60,
        plannedSec: 25 * 60,
        mode: 'pomodoro',
        categoryId: 'cat-study',
        taskLabel: 'Algorithms',
        completed: true,
      },
      {
        id: 's-break',
        dateKey: '2026-04-12',
        startedAtIso: '2026-04-12T08:15:00',
        endedAtIso: '2026-04-12T08:20:00',
        durationSec: 5 * 60,
        plannedSec: 5 * 60,
        mode: 'shortBreak',
        categoryId: 'cat-coding',
        taskLabel: 'Break',
        completed: true,
      },
    ]

    const analytics = computeTimerAnalytics(
      sessions,
      DEFAULT_FOCUS_CATEGORIES,
      DEFAULT_TIMER_SETTINGS,
      now,
    )

    expect(analytics.todayMinutes).toBe(45)
    expect(analytics.todaySessions).toBe(1)
    expect(analytics.allTimeMinutes).toBe(70)
    expect(analytics.currentStreak).toBe(2)
    expect(analytics.daysActive).toBe(2)
    expect(analytics.badges.find((b) => b.id === 'first-session')?.earned).toBe(true)
    expect(analytics.badges.find((b) => b.id === 'early-bird')?.earned).toBe(true)

    const weeks = buildYearHeatmapWeeks(sessions, 2026)
    expect(weeks.length).toBeGreaterThanOrEqual(52)
    const flatCells = weeks.flat().filter((c): c is NonNullable<typeof c> => c !== null)
    expect(flatCells.length).toBe(365)
    const apr12 = flatCells.find((c) => c.dateKey === '2026-04-12')
    expect(apr12?.minutes).toBe(45)
    expect(apr12?.level).toBe(2)
  })
})
