export type TimerMode =
  | 'pomodoro'
  | 'shortBreak'
  | 'longBreak'
  | 'custom'
  | 'stopwatch'
  | 'deepFocus'

export type TimerSkinId =
  | 'liquid-orb'
  | 'cosmic-orbit'
  | 'hourglass'
  | 'zen-flip'

export type AlertSoundId =
  | 'zen-bell'
  | 'soft-chime'
  | 'arcade-spark'
  | 'forest-gong'

export type AmbientSoundId =
  | 'none'
  | 'rain'
  | 'lofi'
  | 'white-noise'
  | 'cafe'

export interface FocusCategory {
  id: string
  name: string
  color: string
  emoji: string
}

export interface TimerSettings {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  deepFocusMinutes: number
  customMinutes: number
  sessionsBeforeLongBreak: number
  autoStartNextSession: boolean
  autoStartBreaks: boolean
  autoCheckLinkedHabit: boolean
  soundId: AlertSoundId
  soundVolume: number
  ambientSound: AmbientSoundId
  ambientMuted: boolean
  ambientVolume: number
  dailyGoalMode: 'minutes' | 'sessions'
  dailyGoalMinutes: number
  dailyGoalSessions: number
  timerSkin: TimerSkinId
}

export interface ActiveTimerState {
  status: 'idle' | 'running' | 'paused'
  mode: TimerMode
  /** Planned duration in seconds (0 for stopwatch) */
  plannedSec: number
  /** Timestamp ms when current running interval began */
  startedAtMs: number | null
  /** Timestamp ms when the very first interval of this session began */
  sessionOriginMs: number | null
  /** Elapsed ms accumulated before latest pause/resume */
  accumulatedMs: number
  /** Completed focus intervals in current Pomodoro cycle */
  cycleCount: number
  taskLabel: string
  categoryId: string
  linkedHabitId: string | null
  linkedTaskId?: string | null
  linkedGoalId?: string | null
}

export interface FocusSessionRecord {
  id: string
  dateKey: string // YYYY-MM-DD
  startedAtIso: string
  endedAtIso: string
  durationSec: number
  plannedSec: number
  mode: TimerMode
  categoryId: string
  taskLabel: string
  completed: boolean
  interruptions?: number
  linkedHabitId?: string | null
  linkedTaskId?: string | null
  linkedGoalId?: string | null
}

export interface TimerStore {
  settings: TimerSettings
  active: ActiveTimerState
  categories: FocusCategory[]
  sessions: FocusSessionRecord[]
}
