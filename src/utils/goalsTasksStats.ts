import type { MonthData } from '../types/habit'
import type {
  GoalItem,
  GoalsTasksStore,
  TaskCategory,
  TaskItem,
  TaskPriority,
} from '../types/goalsTasks'
import type { FocusSessionRecord, TimerStore } from '../types/timer'
import { getTodayParts } from './calendar'
import { addDaysToDateKey } from './goalsTasksStorage'

export interface ComputedGoalProgress {
  goalId: string
  current: number
  target: number
  pct: number
  expectedPct: number
  daysLeft: number
  paceStatus: 'ahead' | 'on_track' | 'behind' | 'completed'
  projectedFinishDate: string | null
  childGoalCount: number
  linkedTaskCount: number
  linkedTaskDoneCount: number
}

export interface YearHeatmapCell {
  dateKey: string
  tasksDone: number
  goalScore: number
  focusMinutes: number
  level: 0 | 1 | 2 | 3 | 4
  month: number
  day: number
}

export interface AchievementBadge {
  id: string
  label: string
  emoji: string
  description: string
  earned: boolean
}

export interface DailyQuestItem {
  id: string
  title: string
  emoji: string
  current: number
  target: number
  xpReward: number
  completed: boolean
  claimed: boolean
}

export interface GoalsTasksAnalytics {
  completedToday: number
  completedThisWeek: number
  completedThisMonth: number
  completedThisYear: number
  overallCompletionRate: number
  overdueCount: number
  todayDueCount: number
  avgTasksPerDay: number
  totalTaskFocusMinutes: number
  mostProductiveCategory: TaskCategory | null
  currentTaskStreak: number
  longestTaskStreak: number
  goalSuccessRate: number
  weeklyBars: Array<{ label: string; completed: number; created: number }>
  trend30Days: Array<{ dateKey: string; label: string; completed: number; ratePct: number }>
  categoryBreakdown: Array<{
    category: TaskCategory
    taskCount: number
    doneCount: number
    focusMinutes: number
    pct: number
  }>
  priorityBreakdown: Array<{
    priority: TaskPriority
    label: string
    color: string
    count: number
    doneCount: number
  }>
  hourBreakdown: Array<{ hourLabel: string; count: number }>
  estimationPairs: Array<{
    taskId: string
    title: string
    est: number
    actual: number
  }>
  radarBalance: Array<{ category: string; score: number }>
  insights: string[]
  xpTotal: number
  level: number
  levelTitle: string
  levelProgressPct: number
  xpIntoLevel: number
  xpForNextLevel: number
  achievements: AchievementBadge[]
  dailyQuests: DailyQuestItem[]
}

function diffDaysInclusive(startKey: string, endKey: string): number {
  const a = new Date(`${startKey}T12:00:00`).getTime()
  const b = new Date(`${endKey}T12:00:00`).getTime()
  if (Number.isNaN(a) || Number.isNaN(b)) return 1
  return Math.max(1, Math.round((b - a) / 86_400_000) + 1)
}

export function computeGoalProgressMap(
  goals: GoalItem[],
  tasks: TaskItem[],
  timerSessions: FocusSessionRecord[],
  monthData?: MonthData | null,
  now: Date = new Date(),
): Record<string, ComputedGoalProgress> {
  const todayKey = getTodayParts(now).dateKey
  const activeGoals = goals.filter((g) => !g.deletedAt)
  const activeTasks = tasks.filter((t) => !t.deletedAt && !t.archived)

  // First pass: leaf/direct progress for each goal
  const directPctMap = new Map<string, number>()
  const directCountsMap = new Map<
    string,
    { current: number; target: number; linkedCount: number; linkedDone: number }
  >()

  for (const g of activeGoals) {
    const linkedTasks = activeTasks.filter((t) => t.goalId === g.id)
    const linkedDone = linkedTasks.filter((t) => t.status === 'done').length
    let current = g.currentValue
    let target = Math.max(1, g.targetValue || 1)

    if (g.status === 'completed') {
      directPctMap.set(g.id, 100)
      directCountsMap.set(g.id, {
        current: target,
        target,
        linkedCount: linkedTasks.length,
        linkedDone,
      })
      continue
    }

    if (g.measureType === 'tasks') {
      current = linkedTasks.length > 0 ? linkedDone : g.currentValue
      target = linkedTasks.length > 0 ? Math.max(g.targetValue, linkedTasks.length) : Math.max(1, g.targetValue)
    } else if (g.measureType === 'focus') {
      // Sum focus session minutes for matching goalId, linked tasks, OR matching focusCategoryId within date window
      const taskIds = new Set(linkedTasks.map((t) => t.id))
      let sec = 0
      for (const s of timerSessions) {
        if (s.mode === 'shortBreak' || s.mode === 'longBreak') continue
        if (s.dateKey < g.startDate || s.dateKey > g.endDate) continue
        const matchGoal =
          s.linkedGoalId === g.id ||
          (s.linkedTaskId && taskIds.has(s.linkedTaskId)) ||
          (g.focusCategoryId && s.categoryId === g.focusCategoryId)
        if (matchGoal) sec += s.durationSec
      }
      current = Number((sec / 3600).toFixed(1))
    } else if (g.measureType === 'habit' && g.linkedHabitId && monthData) {
      const row = monthData.entries[g.linkedHabitId] ?? {}
      const doneDays = Object.values(row).filter((v) => v === 'done').length
      current = doneDays
    } else if (g.measureType === 'yesno') {
      target = 1
      current = g.currentValue >= 1 ? 1 : 0
    }

    let pct = Math.min(100, Math.max(0, Math.round((current / target) * 100)))
    // Blend milestone completion cleanly if manual numeric/yesno hasn't updated yet
    if (g.milestones.length > 0 && current === 0) {
      const msDone = g.milestones.filter((m) => m.done).length
      pct = Math.round((msDone / g.milestones.length) * 100)
    }

    directPctMap.set(g.id, pct)
    directCountsMap.set(g.id, {
      current,
      target,
      linkedCount: linkedTasks.length,
      linkedDone,
    })
  }

  // Recursive rollup helper with cycle protection so child goals roll up into parent goals
  const visitedPct = new Map<string, number>()
  const computeRolledPct = (goalId: string, stack = new Set<string>()): number => {
    if (visitedPct.has(goalId)) return visitedPct.get(goalId)!
    const goal = activeGoals.find((x) => x.id === goalId)
    if (!goal) return 0
    if (goal.status === 'completed') {
      visitedPct.set(goalId, 100)
      return 100
    }
    const children = activeGoals.filter(
      (c) => c.parentGoalId === goalId && !stack.has(c.id),
    )
    const directPct = directPctMap.get(goalId) ?? 0
    if (children.length === 0) {
      visitedPct.set(goalId, directPct)
      return directPct
    }
    const nextStack = new Set(stack)
    nextStack.add(goalId)
    const childAvg =
      children.reduce((sum, c) => sum + computeRolledPct(c.id, nextStack), 0) /
      children.length
    // If parent also has direct tracking (>0), blend cleanly; otherwise roll up children directly
    const rolled =
      directPct > 0
        ? Math.round(directPct * 0.45 + childAvg * 0.55)
        : Math.round(childAvg)
    visitedPct.set(goalId, rolled)
    return rolled
  }

  const out: Record<string, ComputedGoalProgress> = {}
  for (const g of activeGoals) {
    const pct = computeRolledPct(g.id)
    const counts = directCountsMap.get(g.id) ?? {
      current: g.currentValue,
      target: Math.max(1, g.targetValue),
      linkedCount: 0,
      linkedDone: 0,
    }
    const childCount = activeGoals.filter((c) => c.parentGoalId === g.id).length

    const totalDays = diffDaysInclusive(g.startDate, g.endDate)
    const elapsedDays =
      todayKey < g.startDate
        ? 0
        : Math.min(totalDays, diffDaysInclusive(g.startDate, todayKey))
    const expectedPct = Math.min(100, Math.round((elapsedDays / totalDays) * 100))
    const daysLeft =
      todayKey > g.endDate
        ? 0
        : Math.max(0, diffDaysInclusive(todayKey, g.endDate) - 1)

    let paceStatus: ComputedGoalProgress['paceStatus'] = 'on_track'
    if (pct >= 100 || g.status === 'completed') paceStatus = 'completed'
    else if (pct >= expectedPct + 10) paceStatus = 'ahead'
    else if (pct + 10 < expectedPct) paceStatus = 'behind'

    let projectedFinishDate: string | null = null
    if (pct >= 100) {
      projectedFinishDate = g.completedAt?.slice(0, 10) ?? todayKey
    } else if (pct > 0 && elapsedDays > 0) {
      const totalEstimatedDays = Math.ceil((elapsedDays * 100) / pct)
      projectedFinishDate = addDaysToDateKey(g.startDate, totalEstimatedDays - 1)
    }

    out[g.id] = {
      goalId: g.id,
      current: counts.current,
      target: counts.target,
      pct,
      expectedPct,
      daysLeft,
      paceStatus,
      projectedFinishDate,
      childGoalCount: childCount,
      linkedTaskCount: counts.linkedCount,
      linkedTaskDoneCount: counts.linkedDone,
    }
  }

  return out
}

export function getSuggestedNextTask(
  tasks: TaskItem[],
  now: Date = new Date(),
): TaskItem | null {
  const todayKey = getTodayParts(now).dateKey
  const weight: Record<TaskPriority, number> = {
    urgent: 400,
    high: 250,
    medium: 120,
    low: 40,
  }
  const open = tasks.filter(
    (t) => !t.deletedAt && !t.archived && t.status !== 'done',
  )
  if (open.length === 0) return null

  const scored = [...open].sort((a, b) => {
    const scoreOf = (t: TaskItem) => {
      let s = weight[t.priority]
      if (t.isFrog) s += 180
      if (t.isTopThree) s += 140
      if (t.dueDate && t.dueDate < todayKey) s += 200
      else if (t.dueDate === todayKey) s += 150
      if (t.status === 'in_progress') s += 90
      s -= Math.min(80, t.estimatedPomodoros * 10) // prefer crisp achievable next step if tied
      return s
    }
    return scoreOf(b) - scoreOf(a)
  })
  return scored[0]
}

export function buildTasksGoalsYearHeatmap(
  store: GoalsTasksStore,
  timerSessions: FocusSessionRecord[],
  year: number,
  mode: 'tasks' | 'goals' | 'focus',
): Array<Array<YearHeatmapCell | null>> {
  const tasksByDate = new Map<string, number>()
  for (const t of store.tasks) {
    if (t.deletedAt || t.status !== 'done') continue
    const dk = (t.completedAt || t.updatedAt || '').slice(0, 10)
    if (!dk.startsWith(`${year}-`)) continue
    tasksByDate.set(dk, (tasksByDate.get(dk) ?? 0) + 1)
  }

  const focusByDate = new Map<string, number>()
  for (const s of timerSessions) {
    if (s.mode === 'shortBreak' || s.mode === 'longBreak') continue
    if (!s.dateKey.startsWith(`${year}-`)) continue
    focusByDate.set(
      s.dateKey,
      (focusByDate.get(s.dateKey) ?? 0) + Math.round(s.durationSec / 60),
    )
  }

  const goalByDate = new Map<string, number>()
  for (const g of store.goals) {
    if (g.deletedAt) continue
    for (const ci of g.checkIns) {
      if (ci.dateKey.startsWith(`${year}-`)) {
        goalByDate.set(ci.dateKey, (goalByDate.get(ci.dateKey) ?? 0) + 1)
      }
    }
    if (g.completedAt && g.completedAt.startsWith(`${year}-`)) {
      const dk = g.completedAt.slice(0, 10)
      goalByDate.set(dk, (goalByDate.get(dk) ?? 0) + 3)
    }
  }
  for (const [dk, dp] of Object.entries(store.dayPlans)) {
    if (dk.startsWith(`${year}-`) && dp.completedMorning) {
      goalByDate.set(dk, (goalByDate.get(dk) ?? 0) + 2)
    }
  }

  const jan1 = new Date(year, 0, 1)
  const dec31 = new Date(year, 11, 31)
  const startOffset = jan1.getDay()
  const weeks: Array<Array<YearHeatmapCell | null>> = []
  let currentWeek: Array<YearHeatmapCell | null> = Array.from(
    { length: startOffset },
    () => null,
  )

  const cursor = new Date(jan1)
  while (cursor <= dec31) {
    const dk = getTodayParts(cursor).dateKey
    const tasksDone = tasksByDate.get(dk) ?? 0
    const focusMinutes = focusByDate.get(dk) ?? 0
    const goalScore = goalByDate.get(dk) ?? 0

    let level: 0 | 1 | 2 | 3 | 4 = 0
    if (mode === 'tasks') {
      level =
        tasksDone === 0 ? 0 : tasksDone === 1 ? 1 : tasksDone <= 3 ? 2 : tasksDone <= 5 ? 3 : 4
    } else if (mode === 'focus') {
      level =
        focusMinutes === 0
          ? 0
          : focusMinutes < 25
            ? 1
            : focusMinutes < 60
              ? 2
              : focusMinutes < 120
                ? 3
                : 4
    } else {
      level =
        goalScore === 0 ? 0 : goalScore === 1 ? 1 : goalScore === 2 ? 2 : goalScore <= 4 ? 3 : 4
    }

    currentWeek.push({
      dateKey: dk,
      tasksDone,
      goalScore,
      focusMinutes,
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

const RANK_TITLES = [
  'Seedling',
  'Sprout Builder',
  'Momentum Crafter',
  'Focus Ranger',
  'MUGEN Strategist',
  'Flow Architect',
  'Infinite Legend',
]

export function computeGoalsTasksAnalytics(
  store: GoalsTasksStore,
  timerStore: TimerStore,
  goalProgressMap: Record<string, ComputedGoalProgress>,
  now: Date = new Date(),
): GoalsTasksAnalytics {
  const { dateKey: todayKey, year, month } = getTodayParts(now)
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}`
  const yearPrefix = `${year}-`

  // Monday of current week
  const weekStart = new Date(now)
  const dow = (now.getDay() + 6) % 7
  weekStart.setDate(now.getDate() - dow)
  const weekStartKey = getTodayParts(weekStart).dateKey

  const liveTasks = store.tasks.filter((t) => !t.deletedAt && !t.archived)
  const doneTasks = store.tasks.filter((t) => !t.deletedAt && t.status === 'done')

  let completedToday = 0
  let completedThisWeek = 0
  let completedThisMonth = 0
  let completedThisYear = 0
  let overdueCount = 0
  let todayDueCount = 0
  let totalTaskFocusMinutes = 0

  const byDoneDate = new Map<string, number>()
  const byWeekday = Array.from({ length: 7 }, () => 0)
  const byHour = Array.from({ length: 24 }, () => 0)

  for (const t of liveTasks) {
    totalTaskFocusMinutes += t.focusMinutesLogged || 0
    if (t.status !== 'done') {
      if (t.dueDate && t.dueDate < todayKey) overdueCount += 1
      if (t.dueDate === todayKey) todayDueCount += 1
    }
  }

  for (const t of doneTasks) {
    const dk = (t.completedAt || t.updatedAt || '').slice(0, 10)
    if (dk === todayKey) completedToday += 1
    if (dk >= weekStartKey && dk <= todayKey) completedThisWeek += 1
    if (dk.startsWith(monthPrefix)) completedThisMonth += 1
    if (dk.startsWith(yearPrefix)) completedThisYear += 1
    if (dk) {
      byDoneDate.set(dk, (byDoneDate.get(dk) ?? 0) + 1)
      const dt = new Date(t.completedAt || t.updatedAt)
      if (!Number.isNaN(dt.getTime())) {
        byWeekday[dt.getDay()] += 1
        byHour[dt.getHours()] += 1
      }
    }
  }

  const overallCompletionRate =
    liveTasks.length > 0
      ? Math.round((liveTasks.filter((t) => t.status === 'done').length / liveTasks.length) * 100)
      : 0

  // Task completion streak (honoring streak freeze days)
  const activeDatesSet = new Set([
    ...byDoneDate.keys(),
    ...(store.gamification.frozenDateKeys ?? []),
  ])
  let currentTaskStreak = 0
  let cursorKey = todayKey
  if (!activeDatesSet.has(cursorKey)) {
    cursorKey = addDaysToDateKey(todayKey, -1)
  }
  while (activeDatesSet.has(cursorKey)) {
    currentTaskStreak += 1
    cursorKey = addDaysToDateKey(cursorKey, -1)
  }

  const sortedActive = [...activeDatesSet].sort()
  let longestTaskStreak = 0
  let run = 0
  let prevKey: string | null = null
  for (const dk of sortedActive) {
    if (prevKey && addDaysToDateKey(prevKey, 1) === dk) run += 1
    else run = 1
    if (run > longestTaskStreak) longestTaskStreak = run
    prevKey = dk
  }

  // Last 7 days completed vs created
  const weeklyBars: GoalsTasksAnalytics['weeklyBars'] = []
  for (let i = 6; i >= 0; i--) {
    const dk = addDaysToDateKey(todayKey, -i)
    const dt = new Date(`${dk}T12:00:00`)
    const label = dt.toLocaleDateString('en-US', { weekday: 'short' })
    const created = store.tasks.filter(
      (t) => !t.deletedAt && t.createdAt.slice(0, 10) === dk,
    ).length
    weeklyBars.push({ label, completed: byDoneDate.get(dk) ?? 0, created })
  }

  // Last 30 days trend
  const trend30Days: GoalsTasksAnalytics['trend30Days'] = []
  for (let i = 29; i >= 0; i--) {
    const dk = addDaysToDateKey(todayKey, -i)
    const done = byDoneDate.get(dk) ?? 0
    const dueOnDay = store.tasks.filter((t) => !t.deletedAt && t.dueDate === dk).length
    const ratePct = dueOnDay > 0 ? Math.min(100, Math.round((done / dueOnDay) * 100)) : done > 0 ? 100 : 0
    trend30Days.push({
      dateKey: dk,
      label: dk.slice(5),
      completed: done,
      ratePct,
    })
  }

  const activeDaySpan = Math.max(1, byDoneDate.size)
  const avgTasksPerDay = Number((doneTasks.length / activeDaySpan).toFixed(1))

  // Category breakdown
  const totalCatTasks = Math.max(1, liveTasks.length)
  const categoryBreakdown = store.categories.map((cat) => {
    const list = liveTasks.filter((t) => t.categoryId === cat.id)
    const focusMin = list.reduce((s, t) => s + (t.focusMinutesLogged || 0), 0)
    return {
      category: cat,
      taskCount: list.length,
      doneCount: list.filter((t) => t.status === 'done').length,
      focusMinutes: focusMin,
      pct: Math.round((list.length / totalCatTasks) * 100),
    }
  })

  const mostProductiveCategory =
    [...categoryBreakdown].sort(
      (a, b) => b.doneCount * 30 + b.focusMinutes - (a.doneCount * 30 + a.focusMinutes),
    )[0]?.category ?? null

  const priorityMeta: Array<[TaskPriority, string, string]> = [
    ['urgent', 'Urgent', '#E11D48'],
    ['high', 'High', '#F4A261'],
    ['medium', 'Medium', '#6FA8DC'],
    ['low', 'Low', '#52B788'],
  ]
  const priorityBreakdown = priorityMeta.map(([priority, label, color]) => {
    const list = liveTasks.filter((t) => t.priority === priority)
    return {
      priority,
      label,
      color,
      count: list.length,
      doneCount: list.filter((t) => t.status === 'done').length,
    }
  })

  const hourBreakdown = [
    { hourLabel: '5-9am', count: byHour.slice(5, 9).reduce((a, b) => a + b, 0) },
    { hourLabel: '9-12pm', count: byHour.slice(9, 12).reduce((a, b) => a + b, 0) },
    { hourLabel: '12-5pm', count: byHour.slice(12, 17).reduce((a, b) => a + b, 0) },
    { hourLabel: '5-9pm', count: byHour.slice(17, 21).reduce((a, b) => a + b, 0) },
    { hourLabel: 'Night', count: byHour.slice(21, 24).reduce((a, b) => a + b, 0) + byHour.slice(0, 5).reduce((a, b) => a + b, 0) },
  ]

  const estimationPairs = liveTasks
    .filter((t) => t.estimatedPomodoros > 0 && (t.completedPomodoros > 0 || t.status === 'done'))
    .slice(0, 8)
    .map((t) => ({
      taskId: t.id,
      title: t.title,
      est: t.estimatedPomodoros,
      actual: t.completedPomodoros,
    }))

  const activeGoals = store.goals.filter((g) => !g.deletedAt && g.status !== 'archived')
  const finishedGoals = store.goals.filter((g) => !g.deletedAt && g.status === 'completed')
  const goalSuccessRate =
    activeGoals.length > 0
      ? Math.round(
          activeGoals.reduce((s, g) => s + (goalProgressMap[g.id]?.pct ?? 0), 0) /
            activeGoals.length,
        )
      : 0

  // Radar life balance wheel across core life pillars
  const pillars = ['Health', 'Career', 'Learning', 'Finance', 'Personal', 'Creative']
  const radarBalance = pillars.map((pillar) => {
    const catObj = store.categories.find(
      (c) => c.name.toLowerCase() === pillar.toLowerCase(),
    )
    const pTasks = catObj ? liveTasks.filter((t) => t.categoryId === catObj.id) : []
    const pGoals = activeGoals.filter(
      (g) => g.category.toLowerCase() === pillar.toLowerCase(),
    )
    const taskScore =
      pTasks.length > 0
        ? (pTasks.filter((t) => t.status === 'done').length / pTasks.length) * 60 +
          Math.min(40, pTasks.length * 10)
        : 20
    const goalScore =
      pGoals.length > 0
        ? pGoals.reduce((s, g) => s + (goalProgressMap[g.id]?.pct ?? 0), 0) / pGoals.length
        : taskScore
    return {
      category: pillar,
      score: Math.min(100, Math.round(pGoals.length > 0 ? (taskScore + goalScore) / 2 : taskScore)),
    }
  })

  // Friendly auto-insights
  const insights: string[] = []
  const maxWday = Math.max(...byWeekday)
  if (maxWday > 0) {
    const wdayNames = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']
    const bestWday = wdayNames[byWeekday.indexOf(maxWday)]
    insights.push(`You complete most tasks on ${bestWday} 🔥`)
  }
  const maxHr = Math.max(...byHour)
  if (maxHr > 0) {
    const hrIdx = byHour.indexOf(maxHr)
    const hrStr =
      hrIdx === 0 ? '12 AM' : hrIdx < 12 ? `${hrIdx} AM` : hrIdx === 12 ? '12 PM' : `${hrIdx - 12} PM`
    insights.push(`Your peak task completion hour is ${hrStr} ⏰`)
  }
  const behindGoals = activeGoals.filter(
    (g) => goalProgressMap[g.id]?.paceStatus === 'behind',
  )
  if (behindGoals.length > 0) {
    insights.push(
      `${behindGoals[0].category} goal "${behindGoals[0].title}" needs a nudge to catch pace 🌱`,
    )
  } else if (activeGoals.length > 0) {
    insights.push(`All active goals are right on pace or ahead! 🚀`)
  }
  if (estimationPairs.length >= 2) {
    const totEst = estimationPairs.reduce((s, p) => s + p.est, 0)
    const totAct = estimationPairs.reduce((s, p) => s + p.actual, 0)
    if (totAct > totEst) {
      const diffPct = Math.round(((totAct - totEst) / Math.max(1, totEst)) * 100)
      insights.push(`Tasks take ~${diffPct}% more Pomodoros than estimated — pad estimates slightly!`)
    } else {
      insights.push(`Your Pomodoro time estimation is sharp and well-paced! 🎯`)
    }
  }

  // XP & Levels
  const taskXp = doneTasks.reduce((sum, t) => {
    const mult =
      t.priority === 'urgent' ? 45 : t.priority === 'high' ? 30 : t.priority === 'medium' ? 20 : 12
    return sum + mult
  }, 0)
  const goalXp = finishedGoals.length * 150
  const planCount = Object.values(store.dayPlans).filter((p) => p.completedMorning).length
  const xpTotal = taskXp + goalXp + planCount * 25 + (store.gamification.bonusXp || 0)
  const xpPerLevel = 250
  const level = Math.floor(xpTotal / xpPerLevel) + 1
  const xpIntoLevel = xpTotal % xpPerLevel
  const levelProgressPct = Math.round((xpIntoLevel / xpPerLevel) * 100)
  const levelTitle = RANK_TITLES[Math.min(RANK_TITLES.length - 1, level - 1)]

  const maxTasksInSingleDay = Math.max(0, ...byDoneDate.values())
  const todayPlan = store.dayPlans[todayKey]
  const top3Tasks = liveTasks.filter(
    (t) => t.isTopThree || todayPlan?.morningTopTaskIds.includes(t.id),
  )
  const top3AllDone =
    top3Tasks.length >= 1 && top3Tasks.every((t) => t.status === 'done')

  const todayFocusMin = timerStore.sessions
    .filter(
      (s) =>
        s.dateKey === todayKey &&
        s.mode !== 'shortBreak' &&
        s.mode !== 'longBreak',
    )
    .reduce((sum, s) => sum + Math.round(s.durationSec / 60), 0)

  const achievements: AchievementBadge[] = [
    {
      id: 'first-task',
      label: 'First Step',
      emoji: '🌱',
      description: 'Complete your first task',
      earned: doneTasks.length >= 1,
    },
    {
      id: 'ten-in-day',
      label: '10 in a Day',
      emoji: '⚡',
      description: 'Finish 10 tasks in one day',
      earned: maxTasksInSingleDay >= 10,
    },
    {
      id: 'streak-7',
      label: '7-Day Task Streak',
      emoji: '🔥',
      description: 'Complete tasks 7 days running',
      earned: longestTaskStreak >= 7,
    },
    {
      id: 'goal-crusher',
      label: 'Goal Crusher',
      emoji: '🏆',
      description: 'Finish any horizon goal',
      earned: finishedGoals.length >= 1,
    },
    {
      id: 'early-planner',
      label: 'Early Planner',
      emoji: '☀️',
      description: 'Complete morning Plan My Day',
      earned: planCount >= 1,
    },
    {
      id: 'inbox-zero',
      label: 'Inbox Zero',
      emoji: '✨',
      description: 'Zero overdue tasks remaining',
      earned: overdueCount === 0 && doneTasks.length >= 1,
    },
    {
      id: 'yearly-champion',
      label: 'Yearly Goal',
      emoji: '👑',
      description: 'Complete a Yearly or Life goal',
      earned: finishedGoals.some((g) => g.horizon === 'yearly' || g.horizon === 'life'),
    },
  ]

  const claimedToday = store.gamification.dailyQuestsClaimed?.[todayKey] ?? []
  const dailyQuests: DailyQuestItem[] = [
    {
      id: 'q-5-tasks',
      title: 'Complete 5 tasks today',
      emoji: '✅',
      current: Math.min(5, completedToday),
      target: 5,
      xpReward: 60,
      completed: completedToday >= 5,
      claimed: claimedToday.includes('q-5-tasks'),
    },
    {
      id: 'q-top-3',
      title: 'Finish Today’s Top 3 priorities',
      emoji: '🎯',
      current: top3Tasks.filter((t) => t.status === 'done').length,
      target: Math.max(1, top3Tasks.length),
      xpReward: 50,
      completed: top3AllDone,
      claimed: claimedToday.includes('q-top-3'),
    },
    {
      id: 'q-focus-90',
      title: 'Focus for 90 minutes today',
      emoji: '⏱️',
      current: Math.min(90, todayFocusMin),
      target: 90,
      xpReward: 75,
      completed: todayFocusMin >= 90,
      claimed: claimedToday.includes('q-focus-90'),
    },
  ]

  return {
    completedToday,
    completedThisWeek,
    completedThisMonth,
    completedThisYear,
    overallCompletionRate,
    overdueCount,
    todayDueCount,
    avgTasksPerDay,
    totalTaskFocusMinutes,
    mostProductiveCategory,
    currentTaskStreak,
    longestTaskStreak,
    goalSuccessRate,
    weeklyBars,
    trend30Days,
    categoryBreakdown,
    priorityBreakdown,
    hourBreakdown,
    estimationPairs,
    radarBalance,
    insights,
    xpTotal,
    level,
    levelTitle,
    levelProgressPct,
    xpIntoLevel,
    xpForNextLevel: xpPerLevel,
    achievements,
    dailyQuests,
  }
}
