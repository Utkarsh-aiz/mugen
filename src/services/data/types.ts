import type {
  AppSettings,
  CellStatus,
  DailyHabit,
  DayMeta,
  MonthlyGoal,
  ReflectionInsight,
  WeeklyColumn,
} from '../../types/habit'
import type {
  DayPlanRecord,
  GamificationState,
  GoalItem,
  GoalsTasksSettings,
  KanbanColumn,
  TaskCategory,
  TaskFilterPreset,
  TaskItem,
} from '../../types/goalsTasks'
import type {
  NoteBackgroundStyle,
  NoteBlock,
  NotebookCoverStyle,
  NoteSection,
} from '../../types/notes'
import type {
  ReminderCategory,
  ReminderItem,
  ReminderSettings,
} from '../../types/reminders'
import type {
  FocusCategory,
  FocusSessionRecord,
  TimerSettings,
} from '../../types/timer'

export const FIRESTORE_COLLECTIONS = {
  habits: 'habits',
  habitLogs: 'habitLogs',
  notebooks: 'notebooks',
  pages: 'pages',
  tasks: 'tasks',
  goals: 'goals',
  timerSessions: 'timerSessions',
  reminders: 'reminders',
  playlists: 'playlists',
  settings: 'settings',
} as const

export type FirestoreCollectionKey = keyof typeof FIRESTORE_COLLECTIONS

export interface SyncDocBase {
  id: string
  createdAt: string
  updatedAt: string
  deleted: boolean
  deviceId: string
}

export interface HabitDoc extends SyncDocBase {
  monthKey: string
  name: string
  emoji: string
  goal: number
  color?: string
  habitType: DailyHabit['habitType']
  archived?: boolean
  order: number
}

/** Combined per-day log document stored at users/{uid}/habitLogs/{YYYY-MM-DD} */
export interface HabitLogDayDoc extends SyncDocBase {
  kind: 'day'
  dateKey: string
  monthKey: string
  entries: Record<string, CellStatus>
  dayMeta: DayMeta
}

/** Per-month bullet-journal sections stored at users/{uid}/habitLogs/{YYYY-MM}__meta */
export interface HabitMonthMetaDoc extends SyncDocBase {
  kind: 'monthMeta'
  monthKey: string
  weeklyColumns: WeeklyColumn[]
  monthlyGoals: MonthlyGoal[]
  moodReflectionNotes: string[]
  insights: ReflectionInsight[]
  monthlyLearningNotes: string[]
  defaultGoalInput: number
  visionImageId?: string | null
}

export interface NotebookDoc extends SyncDocBase {
  title: string
  emoji: string
  color: string
  coverStyle: NotebookCoverStyle
  order: number
  archived?: boolean
  sections: NoteSection[]
}

export interface PageDoc extends SyncDocBase {
  notebookId: string
  sectionId: string | null
  title: string
  emoji: string
  coverColor: string
  backgroundStyle: NoteBackgroundStyle
  tags: string[]
  pinned: boolean
  archived?: boolean
  order: number
  blocks: NoteBlock[]
}

export interface TaskDoc extends SyncDocBase, Omit<TaskItem, 'createdAt' | 'updatedAt'> {}

export interface GoalDoc extends SyncDocBase, Omit<GoalItem, 'createdAt' | 'updatedAt'> {}

export interface TimerSessionDoc extends SyncDocBase {
  session: FocusSessionRecord
}

export interface ReminderDoc extends SyncDocBase, Omit<ReminderItem, 'createdAt' | 'updatedAt'> {}

export interface PlaylistTrack {
  id: string
  title: string
  artist?: string
  ambientId?: 'rain' | 'lofi' | 'white-noise' | 'cafe'
  url?: string
  durationLabel?: string
}

export interface FocusPlaylist {
  id: string
  name: string
  emoji: string
  color: string
  description: string
  tracks: PlaylistTrack[]
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export interface PlaylistsStore {
  playlists: FocusPlaylist[]
  activePlaylistId: string | null
}

export interface PlaylistDoc extends SyncDocBase {
  name: string
  emoji: string
  color: string
  description: string
  tracks: PlaylistTrack[]
}

export interface SettingsDoc extends SyncDocBase {
  appSettings: AppSettings
  timerSettings: TimerSettings
  timerCategories: FocusCategory[]
  goalsTasksSettings: GoalsTasksSettings
  goalsTasksCategories: TaskCategory[]
  kanbanColumns: KanbanColumn[]
  filterPresets: TaskFilterPreset[]
  dayPlans: Record<string, DayPlanRecord>
  goalsTasksGamification: GamificationState
  remindersSettings: ReminderSettings
  remindersCategories: ReminderCategory[]
  soundMix?: string
  visionImages: Record<string, string>
}

export type SyncStatusCode =
  | 'guest'
  | 'synced'
  | 'syncing'
  | 'offline'
  | 'quota_exceeded'
  | 'error'

export interface SyncStateInfo {
  status: SyncStatusCode
  lastSyncedAt: string | null
  pendingWrites: number
  reads: number
  writes: number
  message?: string
}

export interface MigrationInspectResult {
  hasLocalData: boolean
  hasCloudData: boolean
  localCounts: {
    habits: number
    notebooks: number
    pages: number
    tasks: number
    goals: number
    timerSessions: number
    reminders: number
    playlists: number
  }
  cloudCounts: {
    habits: number
    notebooks: number
    pages: number
    tasks: number
    goals: number
    timerSessions: number
    reminders: number
    playlists: number
  }
}
