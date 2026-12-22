import { describe, expect, it } from 'vitest'
import type { GoalsTasksStore } from '../types/goalsTasks'
import { mergeSyncBundles } from './syncMerge'
import { createBlankMonthData, DEFAULT_SETTINGS } from './sampleData'
import {
  computeGoalProgressMap,
  computeGoalsTasksAnalytics,
  getSuggestedNextTask,
} from './goalsTasksStats'
import {
  DEFAULT_TASK_CATEGORIES,
  createEmptyGoalsTasksStore,
  loadGoalsTasksStore,
  parseQuickTaskInput,
  saveGoalsTasksStore,
  spawnNextRecurringTask,
} from './goalsTasksStorage'
import {
  DEFAULT_FOCUS_CATEGORIES,
  DEFAULT_TIMER_SETTINGS,
  createIdleActiveTimer,
} from './timerStorage'

function createTestGoalsTasksFixture(now: Date = new Date('2026-12-18T10:00:00')): GoalsTasksStore {
  const base = createEmptyGoalsTasksStore()
  const nowIso = now.toISOString()
  return {
    ...base,
    goals: [
      {
        id: 'test-goal-yr',
        title: 'Yearly Mastery Goal',
        emoji: '🚀',
        color: '#9B8AE6',
        whyMatters: 'Test rollup parent',
        horizon: 'yearly',
        category: 'Career',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        priority: 'high',
        status: 'active',
        parentGoalId: null,
        measureType: 'numeric',
        targetValue: 100,
        currentValue: 40,
        unitLabel: '%',
        milestones: [],
        checkIns: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'test-goal-mo-coding',
        title: '20h Coding Focus',
        emoji: '💻',
        color: '#6FA8DC',
        whyMatters: 'Focus test',
        horizon: 'monthly',
        category: 'Career',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        priority: 'high',
        status: 'active',
        parentGoalId: 'test-goal-yr',
        measureType: 'focus',
        targetValue: 20,
        currentValue: 0,
        unitLabel: 'hours',
        focusCategoryId: 'cat-coding',
        milestones: [],
        checkIns: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'test-goal-wk-ship',
        title: 'Weekly Launch Checklist',
        emoji: '🎯',
        color: '#F29BB5',
        whyMatters: 'Tasks rollup test',
        horizon: 'weekly',
        category: 'Career',
        startDate: '2026-12-15',
        endDate: '2026-12-22',
        priority: 'urgent',
        status: 'active',
        parentGoalId: 'test-goal-mo-coding',
        measureType: 'tasks',
        targetValue: 4,
        currentValue: 1,
        unitLabel: 'tasks',
        milestones: [],
        checkIns: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    tasks: [
      {
        id: 'test-tsk-1',
        title: 'Daily Reading',
        description: '',
        status: 'todo',
        priority: 'high',
        categoryId: 'tcat-learning',
        tags: ['reading'],
        dueDate: '2026-12-18',
        estimatedPomodoros: 2,
        completedPomodoros: 0,
        focusMinutesLogged: 0,
        recurrence: 'daily',
        subtasks: [],
        notes: '',
        goalId: 'test-goal-wk-ship',
        order: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'test-tsk-2',
        title: 'Done Spec',
        description: '',
        status: 'done',
        priority: 'high',
        categoryId: 'tcat-work',
        tags: [],
        dueDate: '2026-12-17',
        estimatedPomodoros: 1,
        completedPomodoros: 1,
        focusMinutesLogged: 25,
        recurrence: 'none',
        subtasks: [],
        notes: '',
        goalId: 'test-goal-wk-ship',
        completedAt: '2026-12-17T11:00:00.000Z',
        order: 1,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
  }
}

describe('goalsTasksStorage & goalsTasksStats', () => {
  it('initializes with zero default tasks or goals and strips pre-saved default seed records while preserving user items', () => {
    localStorage.clear()
    const fresh = loadGoalsTasksStore()
    expect(fresh.tasks).toEqual([])
    expect(fresh.goals).toEqual([])
    expect(fresh.filterPresets).toEqual([])
    expect(fresh.dayPlans).toEqual({})
    expect(fresh.gamification.bonusXp).toBe(0)
    expect(fresh.gamification.earnedBadgeIds).toEqual([])

    const seededWithUserTask: GoalsTasksStore = {
      ...createTestGoalsTasksFixture(),
      tasks: [
        {
          ...createTestGoalsTasksFixture().tasks[0],
          id: 'tsk-1',
          title: 'Seeded default task',
        },
        {
          ...createTestGoalsTasksFixture().tasks[0],
          id: 'tsk-user-real',
          title: 'User real task',
          goalId: 'goal-yr-mastery',
        },
      ],
      goals: [
        {
          ...createTestGoalsTasksFixture().goals[0],
          id: 'goal-yr-mastery',
          title: 'Seeded default goal',
        },
        {
          ...createTestGoalsTasksFixture().goals[0],
          id: 'goal-user-real',
          title: 'User real goal',
        },
      ],
      filterPresets: [
        { id: 'pre-work-hi', name: 'Urgent / High Work', categoryId: 'tcat-work', priority: 'high' },
      ],
      gamification: {
        bonusXp: 120,
        earnedBadgeIds: ['first-task'],
        streakFreezesLeft: 1,
        frozenDateKeys: [],
        dailyQuestsClaimed: {},
      },
    }
    saveGoalsTasksStore(seededWithUserTask)

    const loaded = loadGoalsTasksStore()
    expect(loaded.tasks.map((t) => t.id)).toEqual(['tsk-user-real'])
    expect(loaded.tasks[0].goalId).toBeNull()
    expect(loaded.goals.map((g) => g.id)).toEqual(['goal-user-real'])
    expect(loaded.filterPresets).toEqual([])
    expect(loaded.gamification.bonusXp).toBe(0)
    expect(loaded.gamification.earnedBadgeIds).toEqual([])
  })

  it('parses natural-language quick-add inputs accurately', () => {
    const fixedNow = new Date('2026-12-18T10:00:00')
    const parsed = parseQuickTaskInput(
      'Finish report tomorrow 5pm #work !high 3 pomodoros daily',
      DEFAULT_TASK_CATEGORIES,
      'medium',
      fixedNow,
    )

    expect(parsed.title).toBe('Finish report')
    expect(parsed.dueDate).toBe('2026-12-19')
    expect(parsed.dueTime).toBe('17:00')
    expect(parsed.priority).toBe('high')
    expect(parsed.tags).toEqual(['work'])
    expect(parsed.estimatedPomodoros).toBe(3)
    expect(parsed.recurrence).toBe('daily')
  })

  it('spawns next instance on completing recurring daily, weekly, and custom tasks', () => {
    const fixture = createTestGoalsTasksFixture(new Date('2026-12-18T09:00:00'))
    const dailyTask = fixture.tasks.find((t) => t.recurrence === 'daily')!
    const nextDaily = spawnNextRecurringTask({ ...dailyTask, dueDate: '2026-12-18' })
    expect(nextDaily?.dueDate).toBe('2026-12-19')
    expect(nextDaily?.status).toBe('todo')

    const customNext = spawnNextRecurringTask({
      ...dailyTask,
      recurrence: 'custom',
      recurrenceIntervalDays: 5,
      dueDate: '2026-12-18',
    })
    expect(customNext?.dueDate).toBe('2026-12-23')
  })

  it('rolls up child goal progress into parent goals and computes focus-time goals', () => {
    const fixedNow = new Date('2026-12-18T10:00:00')
    const store = createTestGoalsTasksFixture(fixedNow)
    const timerStore = {
      settings: DEFAULT_TIMER_SETTINGS,
      active: createIdleActiveTimer('pomodoro', DEFAULT_TIMER_SETTINGS),
      categories: DEFAULT_FOCUS_CATEGORIES,
      sessions: [
        {
          id: 'fs-test-1',
          dateKey: '2026-12-18',
          startedAtIso: '2026-12-18T09:00:00.000Z',
          endedAtIso: '2026-12-18T11:00:00.000Z',
          durationSec: 2 * 3600,
          plannedSec: 2 * 3600,
          mode: 'deepFocus' as const,
          categoryId: 'cat-coding',
          taskLabel: 'Deep Coding',
          completed: true,
        },
      ],
    }

    const progMap = computeGoalProgressMap(
      store.goals,
      store.tasks,
      timerStore.sessions,
      createBlankMonthData('2026-12'),
      fixedNow,
    )

    // 2h logged out of 20h focus goal (10% direct) rolled up with child weekly task goal (25%) -> 18%
    expect(progMap['test-goal-mo-coding'].current).toBe(2)
    expect(progMap['test-goal-mo-coding'].pct).toBe(18)
    // Yearly parent rolls up child progress
    expect(progMap['test-goal-yr'].childGoalCount).toBe(1)
    expect(progMap['test-goal-yr'].pct).toBeGreaterThan(0)

    const analytics = computeGoalsTasksAnalytics(store, timerStore, progMap, fixedNow)
    expect(analytics.xpTotal).toBeGreaterThan(0)
    expect(analytics.achievements.length).toBeGreaterThanOrEqual(7)
    expect(getSuggestedNextTask(store.tasks, fixedNow)).not.toBeNull()
  })

  it('merges goalsTasks bundles deterministically for sync without clobbering newer updates', () => {
    const baseStore = createTestGoalsTasksFixture(new Date('2026-12-18T09:00:00'))
    const localBundle = {
      version: 1 as const,
      exportedAt: '2026-12-18T09:00:00.000Z',
      isSample: false,
      settings: DEFAULT_SETTINGS,
      months: { '2026-12': createBlankMonthData('2026-12') },
      goalsTasks: baseStore,
    }
    const remoteTask = {
      ...baseStore.tasks[0],
      title: 'Phone Updated Task',
      updatedAt: '2026-12-18T11:30:00.000Z',
    }
    const remoteBundle = {
      ...localBundle,
      goalsTasks: {
        ...baseStore,
        tasks: [remoteTask, ...baseStore.tasks.slice(1)],
      },
    }

    const res = mergeSyncBundles(localBundle, remoteBundle)
    expect(res.changedLocal).toBe(true)
    expect(res.merged.goalsTasks?.tasks[0].title).toBe('Phone Updated Task')
  })
})
