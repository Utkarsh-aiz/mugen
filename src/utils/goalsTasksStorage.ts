import type {
  GoalsTasksSettings,
  GoalsTasksStore,
  GoalItem,
  KanbanColumn,
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskRecurrence,
} from '../types/goalsTasks'
import { getTodayParts } from './calendar'

import { editionStorageKey } from '../config/edition'

const GOALS_TASKS_STORAGE_KEY = editionStorageKey('mugen_goals_tasks_v1')

export function createGtId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0)
  dt.setDate(dt.getDate() + days)
  return getTodayParts(dt).dateKey
}

export function addMonthsToDateKey(dateKey: string, months: number): string {
  const [y, m, d] = dateKey.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1 + months, d || 1, 12, 0, 0)
  return getTodayParts(dt).dateKey
}

export const DEFAULT_TASK_CATEGORIES: TaskCategory[] = [
  { id: 'tcat-work', name: 'Career', color: '#9B8AE6', emoji: '💼' },
  { id: 'tcat-health', name: 'Health', color: '#52B788', emoji: '💪' },
  { id: 'tcat-learning', name: 'Learning', color: '#6FA8DC', emoji: '📚' },
  { id: 'tcat-finance', name: 'Finance', color: '#F2C94C', emoji: '💰' },
  { id: 'tcat-personal', name: 'Personal', color: '#F29BB5', emoji: '🌸' },
  { id: 'tcat-creative', name: 'Creative', color: '#F4A261', emoji: '🎨' },
]

export const DEFAULT_KANBAN_COLUMNS: KanbanColumn[] = [
  { id: 'todo', title: 'To Do', color: '#F29BB5' },
  { id: 'in_progress', title: 'In Progress', color: '#6FA8DC' },
  { id: 'done', title: 'Done', color: '#52B788' },
]

export const DEFAULT_GOALS_TASKS_SETTINGS: GoalsTasksSettings = {
  defaultView: 'today',
  weekStart: 'mon',
  defaultPriority: 'medium',
  reminderTime: '09:00',
  dailyPlanningTime: '08:30',
  xpEnabled: true,
  taskQueueBreaks: true,
}

export interface GoalTemplate {
  id: string
  title: string
  emoji: string
  color: string
  category: string
  horizon: GoalItem['horizon']
  measureType: GoalItem['measureType']
  targetValue: number
  unitLabel: string
  whyMatters: string
  durationDays: number
  milestones: string[]
}

export const GOAL_TEMPLATES: GoalTemplate[] = [
  {
    id: 'tpl-read-12',
    title: 'Read 12 books this year',
    emoji: '📚',
    color: '#6FA8DC',
    category: 'Learning',
    horizon: 'yearly',
    measureType: 'numeric',
    targetValue: 12,
    unitLabel: 'books',
    whyMatters: 'Expand mental models & wind down offline daily.',
    durationDays: 365,
    milestones: ['Finish 3 books (Q1)', 'Finish 6 books (Q2)', 'Finish 9 books (Q3)', 'Complete 12 books!'],
  },
  {
    id: 'tpl-fit-30',
    title: 'Get fit in 30 days',
    emoji: '🏃',
    color: '#52B788',
    category: 'Health',
    horizon: 'monthly',
    measureType: 'numeric',
    targetValue: 30,
    unitLabel: 'workouts',
    whyMatters: 'Boost daily energy, mood, and deep sleep.',
    durationDays: 30,
    milestones: ['Week 1 foundation', '15 sessions milestone', 'Finish 30-day streak'],
  },
  {
    id: 'tpl-skill-90',
    title: 'Learn a new skill in 90 days',
    emoji: '⚡',
    color: '#9B8AE6',
    category: 'Career',
    horizon: 'monthly',
    measureType: 'focus',
    targetValue: 45,
    unitLabel: 'hours',
    whyMatters: 'Ship real projects through deliberate focus sprints.',
    durationDays: 90,
    milestones: ['Core fundamentals (15h)', 'First mini-project (30h)', 'Capstone launch (45h)'],
  },
  {
    id: 'tpl-save-50k',
    title: 'Build ₹50,000 Emergency Fund',
    emoji: '💰',
    color: '#F2C94C',
    category: 'Finance',
    horizon: 'yearly',
    measureType: 'numeric',
    targetValue: 50000,
    unitLabel: '₹',
    whyMatters: 'Create calm financial cushion for unexpected life events.',
    durationDays: 180,
    milestones: ['First ₹10,000 saved', 'Halfway ₹25,000', 'Goal ₹50,000 unlocked!'],
  },
]

export interface ParsedQuickTask {
  title: string
  dueDate: string | null
  dueTime: string | null
  priority: TaskPriority
  tags: string[]
  estimatedPomodoros: number
  categoryId: string | null
  recurrence: TaskRecurrence
}

/**
 * Natural language parser for quick-add bar:
 * e.g. "Finish report tomorrow 5pm #work !high 3 pomodoros"
 */
export function parseQuickTaskInput(
  rawText: string,
  categories: TaskCategory[] = DEFAULT_TASK_CATEGORIES,
  defaultPriority: TaskPriority = 'medium',
  now: Date = new Date(),
): ParsedQuickTask {
  let text = rawText.trim()
  const todayKey = getTodayParts(now).dateKey

  let priority: TaskPriority = defaultPriority
  text = text.replace(/\s*!(urgent|high|med|medium|low)\b/gi, (_, p: string) => {
    const lower = p.toLowerCase()
    priority = lower === 'med' ? 'medium' : (lower as TaskPriority)
    return ' '
  })

  let estimatedPomodoros = 1
  text = text.replace(/\s*(\d+)\s*(?:pomodoros?|poms?|p)\b/gi, (_, num: string) => {
    estimatedPomodoros = Math.max(1, Math.min(20, Number(num) || 1))
    return ' '
  })

  const tags: string[] = []
  let matchedCategoryId: string | null = null
  text = text.replace(/\s*[#@]([a-z0-9_-]+)/gi, (full, word: string) => {
    const clean = word.toLowerCase()
    const catHit = categories.find((c) => c.name.toLowerCase() === clean)
    if (full.trim().startsWith('@') && catHit) {
      matchedCategoryId = catHit.id
    } else {
      if (!tags.includes(clean)) tags.push(clean)
      if (!matchedCategoryId && catHit) matchedCategoryId = catHit.id
    }
    return ' '
  })

  let recurrence: TaskRecurrence = 'none'
  text = text.replace(
    /\s*\b(?:every\s+day|daily|weekly|monthly|yearly)\b/gi,
    (m: string) => {
      const lower = m.toLowerCase().trim()
      if (lower.includes('day') || lower === 'daily') recurrence = 'daily'
      else if (lower === 'weekly') recurrence = 'weekly'
      else if (lower === 'monthly') recurrence = 'monthly'
      else if (lower === 'yearly') recurrence = 'yearly'
      return ' '
    },
  )

  let dueTime: string | null = null
  text = text.replace(
    /\s*\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/gi,
    (match, hhRaw: string, mmRaw: string | undefined, ampm: string | undefined) => {
      // Only treat bare numbers without am/pm or ':' as normal text unless ':' or am/pm exists
      if (!mmRaw && !ampm) return match
      let hh = Number(hhRaw)
      const mm = Number(mmRaw ?? '0')
      if (hh > 23 || mm > 59) return match
      if (ampm) {
        const lower = ampm.toLowerCase()
        if (lower === 'pm' && hh < 12) hh += 12
        if (lower === 'am' && hh === 12) hh = 0
      }
      dueTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
      return ' '
    },
  )

  let dueDate: string | null = null
  text = text.replace(
    /\s*\b(today|tomorrow|tmr|\+\d+d|\d{4}-\d{2}-\d{2}|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/gi,
    (m: string) => {
      const lower = m.trim().toLowerCase()
      if (lower === 'today') {
        dueDate = todayKey
      } else if (lower === 'tomorrow' || lower === 'tmr') {
        dueDate = addDaysToDateKey(todayKey, 1)
      } else if (lower.startsWith('+')) {
        dueDate = addDaysToDateKey(todayKey, Number(lower.slice(1, -1)) || 1)
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(lower)) {
        dueDate = lower
      } else {
        const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
        const targetIdx = dayNames.findIndex((d) => lower.startsWith(d))
        if (targetIdx >= 0) {
          const curIdx = now.getDay()
          let diff = targetIdx - curIdx
          if (diff <= 0) diff += 7
          dueDate = addDaysToDateKey(todayKey, diff)
        }
      }
      return ' '
    },
  )

  return {
    title: text.replace(/\s+/g, ' ').trim() || rawText.trim(),
    dueDate,
    dueTime,
    priority,
    tags,
    estimatedPomodoros,
    categoryId: matchedCategoryId,
    recurrence,
  }
}

export function spawnNextRecurringTask(task: TaskItem): TaskItem | null {
  if (task.recurrence === 'none') return null
  const baseDate = task.dueDate || getTodayParts().dateKey
  let nextDate = baseDate

  switch (task.recurrence) {
    case 'daily':
      nextDate = addDaysToDateKey(baseDate, 1)
      break
    case 'weekly': {
      const weekdays = task.recurrenceWeekdays
      if (weekdays && weekdays.length > 0) {
        const curDt = new Date(`${baseDate}T12:00:00`)
        let offset = 1
        while (offset <= 7) {
          const probe = new Date(curDt)
          probe.setDate(curDt.getDate() + offset)
          if (weekdays.includes(probe.getDay())) {
            nextDate = getTodayParts(probe).dateKey
            break
          }
          offset += 1
        }
      } else {
        nextDate = addDaysToDateKey(baseDate, 7)
      }
      break
    }
    case 'monthly':
      nextDate = addMonthsToDateKey(baseDate, 1)
      break
    case 'yearly':
      nextDate = addMonthsToDateKey(baseDate, 12)
      break
    case 'custom':
      nextDate = addDaysToDateKey(baseDate, Math.max(1, task.recurrenceIntervalDays || 2))
      break
  }

  const nowIso = new Date().toISOString()
  return {
    ...task,
    id: createGtId('tsk'),
    status: 'todo',
    dueDate: nextDate,
    completedPomodoros: 0,
    focusMinutesLogged: 0,
    interruptions: 0,
    completedAt: null,
    subtasks: task.subtasks.map((s) => ({ ...s, id: createGtId('sub'), done: false })),
    createdAt: nowIso,
    updatedAt: nowIso,
  }
}

export const DEFAULT_SEED_TASK_IDS = new Set([
  'tsk-1',
  'tsk-2',
  'tsk-3',
  'tsk-4',
  'tsk-5',
  'tsk-6',
  'tsk-7',
  'tsk-8',
])

export const DEFAULT_SEED_GOAL_IDS = new Set([
  'goal-yr-mastery',
  'goal-mo-coding',
  'goal-wk-ship',
  'goal-mo-water',
  'goal-yr-books',
])

export const DEFAULT_SEED_FILTER_PRESET_IDS = new Set([
  'pre-work-hi',
  'pre-quick-wins',
])

export function createEmptyGoalsTasksStore(): GoalsTasksStore {
  return {
    tasks: [],
    goals: [],
    categories: DEFAULT_TASK_CATEGORIES,
    kanbanColumns: DEFAULT_KANBAN_COLUMNS,
    filterPresets: [],
    dayPlans: {},
    settings: { ...DEFAULT_GOALS_TASKS_SETTINGS },
    gamification: {
      bonusXp: 0,
      earnedBadgeIds: [],
      streakFreezesLeft: 1,
      frozenDateKeys: [],
      dailyQuestsClaimed: {},
    },
  }
}

export function stripDefaultSeedFromGoalsTasksStore(
  store: GoalsTasksStore,
): { store: GoalsTasksStore; changed: boolean } {
  const filteredTasks = store.tasks
    .filter((t) => !DEFAULT_SEED_TASK_IDS.has(t.id))
    .map((t) =>
      t.goalId && DEFAULT_SEED_GOAL_IDS.has(t.goalId) ? { ...t, goalId: null } : t,
    )
  const filteredGoals = store.goals
    .filter((g) => !DEFAULT_SEED_GOAL_IDS.has(g.id))
    .map((g) =>
      g.parentGoalId && DEFAULT_SEED_GOAL_IDS.has(g.parentGoalId)
        ? { ...g, parentGoalId: null }
        : g,
    )
  const filteredPresets = store.filterPresets.filter(
    (p) => !DEFAULT_SEED_FILTER_PRESET_IDS.has(p.id),
  )

  let dayPlansChanged = false
  const nextDayPlans: GoalsTasksStore['dayPlans'] = {}
  for (const [dateKey, plan] of Object.entries(store.dayPlans ?? {})) {
    const cleanTaskIds = (plan.morningTopTaskIds ?? []).filter(
      (id) => !DEFAULT_SEED_TASK_IDS.has(id),
    )
    const cleanGoalIds = (plan.morningTopGoalIds ?? []).filter(
      (id) => !DEFAULT_SEED_GOAL_IDS.has(id),
    )
    const removedAny =
      cleanTaskIds.length !== (plan.morningTopTaskIds ?? []).length ||
      cleanGoalIds.length !== (plan.morningTopGoalIds ?? []).length
    if (removedAny) {
      dayPlansChanged = true
    }
    if (cleanTaskIds.length === 0 && cleanGoalIds.length === 0 && !plan.completedMorning && removedAny) {
      continue
    }
    nextDayPlans[dateKey] = removedAny
      ? {
          ...plan,
          morningTopTaskIds: cleanTaskIds,
          morningTopGoalIds: cleanGoalIds,
        }
      : plan
  }

  const removedTasks = filteredTasks.length !== store.tasks.length
  const removedGoals = filteredGoals.length !== store.goals.length
  const removedPresets = filteredPresets.length !== store.filterPresets.length
  const relinked =
    filteredTasks.some((t, idx) => t !== store.tasks[idx]) ||
    filteredGoals.some((g, idx) => g !== store.goals[idx])

  let nextGamification = store.gamification
  let gamificationChanged = false
  if (
    (removedTasks || removedGoals) &&
    store.gamification.bonusXp === 120 &&
    store.gamification.earnedBadgeIds.length === 1 &&
    store.gamification.earnedBadgeIds[0] === 'first-task'
  ) {
    nextGamification = {
      ...store.gamification,
      bonusXp: 0,
      earnedBadgeIds: [],
    }
    gamificationChanged = true
  }

  const changed =
    removedTasks ||
    removedGoals ||
    removedPresets ||
    dayPlansChanged ||
    relinked ||
    gamificationChanged

  if (!changed) {
    return { store, changed: false }
  }

  return {
    changed: true,
    store: {
      ...store,
      tasks: filteredTasks,
      goals: filteredGoals,
      filterPresets: filteredPresets,
      dayPlans: nextDayPlans,
      gamification: nextGamification,
    },
  }
}

export function loadGoalsTasksStore(): GoalsTasksStore {
  try {
    const raw = localStorage.getItem(GOALS_TASKS_STORAGE_KEY)
    if (!raw) {
      const empty = createEmptyGoalsTasksStore()
      saveGoalsTasksStore(empty)
      return empty
    }
    const parsed = JSON.parse(raw) as Partial<GoalsTasksStore>
    if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.goals)) {
      const empty = createEmptyGoalsTasksStore()
      saveGoalsTasksStore(empty)
      return empty
    }
    const normalized: GoalsTasksStore = {
      tasks: parsed.tasks,
      goals: parsed.goals,
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_TASK_CATEGORIES,
      kanbanColumns:
        Array.isArray(parsed.kanbanColumns) && parsed.kanbanColumns.length > 0
          ? parsed.kanbanColumns
          : DEFAULT_KANBAN_COLUMNS,
      filterPresets: Array.isArray(parsed.filterPresets) ? parsed.filterPresets : [],
      dayPlans: parsed.dayPlans && typeof parsed.dayPlans === 'object' ? parsed.dayPlans : {},
      settings: {
        ...DEFAULT_GOALS_TASKS_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      gamification: {
        bonusXp: parsed.gamification?.bonusXp ?? 0,
        earnedBadgeIds: Array.isArray(parsed.gamification?.earnedBadgeIds)
          ? parsed.gamification.earnedBadgeIds
          : [],
        streakFreezesLeft: parsed.gamification?.streakFreezesLeft ?? 1,
        frozenDateKeys: Array.isArray(parsed.gamification?.frozenDateKeys)
          ? parsed.gamification.frozenDateKeys
          : [],
        lastFreezeReplenishWeekKey: parsed.gamification?.lastFreezeReplenishWeekKey,
        dailyQuestsClaimed: parsed.gamification?.dailyQuestsClaimed ?? {},
      },
    }
    const cleaned = stripDefaultSeedFromGoalsTasksStore(normalized)
    if (cleaned.changed) {
      saveGoalsTasksStore(cleaned.store)
    }
    return cleaned.store
  } catch {
    return createEmptyGoalsTasksStore()
  }
}

export function saveGoalsTasksStore(store: GoalsTasksStore): void {
  try {
    localStorage.setItem(GOALS_TASKS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage quota errors
  }
}

export function resetGoalsTasksStore(_keepEmpty = true): GoalsTasksStore {
  const empty = createEmptyGoalsTasksStore()
  saveGoalsTasksStore(empty)
  return empty
}

export function goalsTasksToCsv(store: GoalsTasksStore): string {
  const esc = (v: string | number) => {
    const s = String(v ?? '')
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s
  }
  const rows: string[][] = [
    ['Kind', 'Title', 'Status', 'Priority', 'Category', 'Due/End Date', 'Progress', 'Focus Min', 'Tags'],
  ]
  for (const g of store.goals) {
    if (g.deletedAt) continue
    rows.push([
      `Goal (${g.horizon})`,
      `${g.emoji} ${g.title}`,
      g.status,
      g.priority,
      g.category,
      g.endDate,
      `${g.currentValue}/${g.targetValue} ${g.unitLabel}`,
      '',
      '',
    ])
  }
  for (const t of store.tasks) {
    if (t.deletedAt) continue
    const cat = store.categories.find((c) => c.id === t.categoryId)?.name ?? t.categoryId
    rows.push([
      'Task',
      t.title,
      t.status,
      t.priority,
      cat,
      t.dueDate ?? '',
      `${t.completedPomodoros}/${t.estimatedPomodoros} poms`,
      String(t.focusMinutesLogged),
      t.tags.join(';'),
    ])
  }
  return rows.map((r) => r.map(esc).join(',')).join('\n')
}
