export type CellStatus = 'empty' | 'done' | 'skip'

export type HabitType = 'build' | 'quit'

import type { GoalsTasksStore } from './goalsTasks'
import type { NotesStore } from './notes'
import type { RemindersStore } from './reminders'
import type { TimerStore } from './timer'

export type WeekStartDay = 'mon' | 'sun'

export type ThemeMode = 'light' | 'dark' | 'auto'

export type AccentPaletteId = 'rose-berry' | 'sage-botanical' | 'lavender-sky'

export type DateFormatId = 'DD/MM' | 'MM/DD' | 'YYYY-MM-DD'

export type MoodId =
  | 'happy'
  | 'loved'
  | 'calm'
  | 'okay'
  | 'tired'
  | 'sad'
  | 'stressed'

export type WeatherId =
  | 'sunny'
  | 'partly-cloudy'
  | 'cloudy'
  | 'rainy'
  | 'stormy'
  | 'windy'
  | 'snowy'

export type SectionKey =
  | 'summary'
  | 'activity'
  | 'daily'
  | 'moodWeatherSleep'
  | 'weekly'
  | 'monthly'
  | 'review'

export interface DailyHabit {
  id: string
  name: string
  emoji: string
  goal: number
  color?: string
  habitType: HabitType
  archived?: boolean
}

export interface DayMeta {
  mood?: MoodId
  weather?: WeatherId
  sleep?: number | null
  note?: string
  gratitude?: string
}

export interface WeeklyTask {
  id: string
  text: string
  done: boolean
}

export interface WeeklyColumn {
  key: string
  title: string
  tasks: WeeklyTask[]
}

export interface MonthlyGoal {
  id: string
  text: string
  done: boolean
}

export interface ReflectionInsight {
  id: string
  text: string
  dismissed?: boolean
  custom?: boolean
}

export interface MonthData {
  monthKey: string // YYYY-MM
  dailyHabits: DailyHabit[]
  /** Map of habitId -> dayNumber ("1".."31") -> CellStatus */
  entries: Record<string, Record<number, CellStatus>>
  /** Map of dayNumber (1..31) -> DayMeta */
  dayMeta: Record<number, DayMeta>
  weeklyColumns: WeeklyColumn[]
  monthlyGoals: MonthlyGoal[]
  moodReflectionNotes: string[]
  insights: ReflectionInsight[]
  monthlyLearningNotes: string[]
  defaultGoalInput: number
  visionImageId?: string | null
  updatedAt: string
}

export interface SavedLocation {
  id: string
  name: string
  admin1?: string
  country?: string
  latitude: number
  longitude: number
  timezone: string
}

export interface AppSettings {
  userName: string
  userAge: number | null
  userAvatar: string
  focusGoal: string
  targetSleepHours: number
  memberSince: string
  tagline: string
  headerTitle: string
  theme: ThemeMode
  accentPalette: AccentPaletteId
  weekStart: WeekStartDay
  dateFormat: DateFormatId
  animationsEnabled: boolean
  heatmapView: boolean
  reminderEnabled: boolean
  reminderTime: string // HH:mm
  internetSyncEnabled: boolean
  autoFillWeather: boolean
  savedLocations: SavedLocation[]
  activeLocationId: string | null
  hiddenSections: SectionKey[]
  sectionTitles: Record<SectionKey, string>
}

export interface BackupSnapshot {
  id: string
  dateKey: string // YYYY-MM-DD
  createdAt: string
  settings: AppSettings
  months: Record<string, MonthData>
}

export interface ExportBundle {
  version: 1
  exportedAt: string
  settings: AppSettings
  months: Record<string, MonthData>
  visionImages?: Record<string, string>
}

export interface SyncBundle extends ExportBundle {
  isSample?: boolean
  settingsUpdatedAt?: string
  deviceName?: string
  notes?: NotesStore
  timer?: TimerStore
  goalsTasks?: GoalsTasksStore
  reminders?: RemindersStore
  notesUpdatedAt?: string
  timerUpdatedAt?: string
  goalsTasksUpdatedAt?: string
  remindersUpdatedAt?: string
}

export interface GoogleUserProfile {
  email: string
  name: string
  picture?: string
}

export type SyncStateKind =
  | 'signed-out'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error'

export interface SyncMetadata {
  user: GoogleUserProfile | null
  lastSyncedAt: string | null
  driveFileId: string | null
  status: SyncStateKind
  errorMessage?: string
}

export type BadgeId =
  | 'streak-7'
  | 'perfect-week'
  | 'perfect-day'
  | 'bloom-75'
  | 'sleep-star'
  | 'monthly-finisher'

export interface BadgeInfo {
  id: BadgeId
  label: string
  emoji: string
  description: string
  earned: boolean
}
