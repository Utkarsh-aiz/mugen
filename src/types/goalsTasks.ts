import type { WeekStartDay } from './habit'

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskStatus = 'todo' | 'in_progress' | 'done'
export type TaskRecurrence =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'custom'

export type TasksViewMode =
  | 'today'
  | 'list'
  | 'kanban'
  | 'calendar'
  | 'matrix'
  | 'timeline'

export type TaskSmartList =
  | 'all'
  | 'today'
  | 'upcoming'
  | 'overdue'
  | 'high'
  | 'nodate'
  | 'completed'
  | 'archive'

export interface SubtaskItem {
  id: string
  title: string
  done: boolean
}

export interface TaskCategory {
  id: string
  name: string
  color: string
  emoji: string
}

export interface TaskItem {
  id: string
  title: string
  description: string
  status: string // matches KanbanColumn id ('todo' | 'in_progress' | 'done' | custom)
  priority: TaskPriority
  categoryId: string
  tags: string[]
  dueDate?: string | null // YYYY-MM-DD
  dueTime?: string | null // HH:mm
  estimatedPomodoros: number
  completedPomodoros: number
  focusMinutesLogged: number
  interruptions?: number
  recurrence: TaskRecurrence
  recurrenceWeekdays?: number[] // 0=Sun..6=Sat
  recurrenceIntervalDays?: number
  snoozedUntilIso?: string | null
  subtasks: SubtaskItem[]
  notes: string
  goalId?: string | null
  linkedHabitId?: string | null
  linkedNoteIds?: string[]
  isTopThree?: boolean
  isFrog?: boolean
  archived?: boolean
  deletedAt?: string | null
  completedAt?: string | null
  order: number
  createdAt: string
  updatedAt: string
}

export type GoalHorizon = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'life'
export type GoalMeasureType = 'tasks' | 'numeric' | 'focus' | 'habit' | 'yesno'
export type GoalStatus = 'active' | 'paused' | 'completed' | 'failed' | 'archived'

export interface GoalMilestone {
  id: string
  title: string
  dueDate?: string | null
  done: boolean
}

export interface GoalCheckIn {
  id: string
  dateKey: string // YYYY-MM-DD
  progressPct: number
  note?: string
  delta?: number
}

export interface GoalItem {
  id: string
  title: string
  emoji: string
  color: string
  whyMatters: string
  horizon: GoalHorizon
  category: string
  startDate: string // YYYY-MM-DD
  endDate: string // YYYY-MM-DD
  priority: TaskPriority
  status: GoalStatus
  parentGoalId?: string | null
  measureType: GoalMeasureType
  targetValue: number
  currentValue: number
  unitLabel: string
  focusCategoryId?: string | null
  linkedHabitId?: string | null
  linkedNoteIds?: string[]
  milestones: GoalMilestone[]
  checkIns: GoalCheckIn[]
  completedAt?: string | null
  deletedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface KanbanColumn {
  id: string
  title: string
  color: string
}

export interface TaskFilterPreset {
  id: string
  name: string
  categoryId?: string
  tag?: string
  priority?: TaskPriority | 'all'
  status?: string
  goalId?: string
  smartList?: TaskSmartList
  search?: string
}

export interface DayPlanRecord {
  dateKey: string
  morningTopTaskIds: string[]
  morningTopGoalIds: string[]
  focusTargetMin: number
  completedMorning?: boolean
  eveningMood?: string
  eveningEnergy?: number
  eveningWins?: string
  eveningLessons?: string
  eveningNotePageId?: string | null
  updatedAt: string
}

export interface GoalsTasksSettings {
  defaultView: TasksViewMode
  weekStart: WeekStartDay
  defaultPriority: TaskPriority
  reminderTime: string
  dailyPlanningTime: string
  xpEnabled: boolean
  taskQueueBreaks: boolean
  autoCarryOverPromptDismissedDate?: string
}

export interface GamificationState {
  bonusXp: number
  earnedBadgeIds: string[]
  streakFreezesLeft: number
  frozenDateKeys: string[]
  lastFreezeReplenishWeekKey?: string
  dailyQuestsClaimed: Record<string, string[]>
}

export interface GoalsTasksStore {
  tasks: TaskItem[]
  goals: GoalItem[]
  categories: TaskCategory[]
  kanbanColumns: KanbanColumn[]
  filterPresets: TaskFilterPreset[]
  dayPlans: Record<string, DayPlanRecord>
  settings: GoalsTasksSettings
  gamification: GamificationState
}
