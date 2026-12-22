import type {
  ActiveTimerState,
  FocusCategory,
  FocusSessionRecord,
  TimerMode,
  TimerSettings,
  TimerStore,
} from '../types/timer'
import { getTodayParts } from './calendar'

import { editionStorageKey } from '../config/edition'

const TIMER_STORAGE_KEY = editionStorageKey('htp_timer_v1')

export const DEFAULT_TIMER_SETTINGS: TimerSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  deepFocusMinutes: 90,
  customMinutes: 45,
  sessionsBeforeLongBreak: 4,
  autoStartNextSession: false,
  autoStartBreaks: false,
  autoCheckLinkedHabit: true,
  soundId: 'zen-bell',
  soundVolume: 0.75,
  ambientSound: 'none',
  ambientMuted: false,
  ambientVolume: 0.45,
  dailyGoalMode: 'minutes',
  dailyGoalMinutes: 120,
  dailyGoalSessions: 4,
  timerSkin: 'liquid-orb',
}

export const DEFAULT_FOCUS_CATEGORIES: FocusCategory[] = [
  { id: 'cat-coding', name: 'Coding', color: '#9B8AE6', emoji: '💻' },
  { id: 'cat-study', name: 'Study', color: '#6FA8DC', emoji: '📚' },
  { id: 'cat-reading', name: 'Reading', color: '#F4A261', emoji: '📖' },
  { id: 'cat-deep', name: 'Deep Work', color: '#F29BB5', emoji: '🔥' },
  { id: 'cat-writing', name: 'Writing', color: '#52B788', emoji: '✍️' },
]

export function getModeDurationSec(
  mode: TimerMode,
  settings: TimerSettings,
): number {
  switch (mode) {
    case 'pomodoro':
      return Math.max(60, Math.round(settings.focusMinutes * 60))
    case 'shortBreak':
      return Math.max(60, Math.round(settings.shortBreakMinutes * 60))
    case 'longBreak':
      return Math.max(60, Math.round(settings.longBreakMinutes * 60))
    case 'deepFocus':
      return Math.max(60, Math.round(settings.deepFocusMinutes * 60))
    case 'custom':
      return Math.max(60, Math.round(settings.customMinutes * 60))
    case 'stopwatch':
      return 0
  }
}

export function createIdleActiveTimer(
  mode: TimerMode = 'pomodoro',
  settings: TimerSettings = DEFAULT_TIMER_SETTINGS,
  prev?: Partial<ActiveTimerState>,
): ActiveTimerState {
  return {
    status: 'idle',
    mode,
    plannedSec: getModeDurationSec(mode, settings),
    startedAtMs: null,
    sessionOriginMs: null,
    accumulatedMs: 0,
    cycleCount: prev?.cycleCount ?? 0,
    taskLabel: prev?.taskLabel ?? '',
    categoryId: prev?.categoryId ?? DEFAULT_FOCUS_CATEGORIES[0].id,
    linkedHabitId: prev?.linkedHabitId ?? null,
    linkedTaskId: prev?.linkedTaskId ?? null,
    linkedGoalId: prev?.linkedGoalId ?? null,
  }
}

/**
 * Computes exact elapsed and remaining seconds from timestamps so timer remains
 * 100% accurate even when browser tabs throttle timers in the background.
 */
export function computeTimerClock(
  active: ActiveTimerState,
  nowMs: number = Date.now(),
): {
  elapsedSec: number
  remainingSec: number
  progressFrac: number
  isFinished: boolean
} {
  const runningDelta =
    active.status === 'running' && active.startedAtMs !== null
      ? Math.max(0, nowMs - active.startedAtMs)
      : 0
  const totalElapsedMs = active.accumulatedMs + runningDelta
  const elapsedSec = Math.floor(totalElapsedMs / 1000)

  if (active.mode === 'stopwatch') {
    return {
      elapsedSec,
      remainingSec: elapsedSec,
      progressFrac: (elapsedSec % 60) / 60,
      isFinished: false,
    }
  }

  const planned = Math.max(1, active.plannedSec)
  const remainingSec = Math.max(0, planned - elapsedSec)
  const progressFrac = Math.min(1, Math.max(0, totalElapsedMs / (planned * 1000)))
  return {
    elapsedSec,
    remainingSec,
    progressFrac,
    isFinished: active.status === 'running' && totalElapsedMs >= planned * 1000,
  }
}

export function formatClockSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const hrs = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const secs = s % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function generateSampleFocusSessions(): FocusSessionRecord[] {
  const today = new Date()
  const records: FocusSessionRecord[] = []
  const cats = DEFAULT_FOCUS_CATEGORIES
  const labels = [
    'Morning reading sprint',
    'Feature coding block',
    'System design notes',
    'Deep focus writing',
    'Algorithm practice',
  ]

  // Seed realistic sessions across past 21 days + today so heatmap & charts look rich
  for (let offset = 20; offset >= 0; offset--) {
    if (offset % 5 === 3) continue // natural rest gap
    const d = new Date(today)
    d.setDate(d.getDate() - offset)
    const { dateKey } = getTodayParts(d)
    const sessionsToday = offset === 0 ? 2 : 1 + (offset % 3)

    for (let j = 0; j < sessionsToday; j++) {
      const hour = j === 0 ? 9 + (offset % 2) : 14 + (j % 4)
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, 15, 0)
      const durMin = j === 1 && offset % 4 === 0 ? 50 : 25
      const end = new Date(start.getTime() + durMin * 60_000)
      const cat = cats[(offset + j) % cats.length]

      records.push({
        id: `fs-seed-${offset}-${j}`,
        dateKey,
        startedAtIso: start.toISOString(),
        endedAtIso: end.toISOString(),
        durationSec: durMin * 60,
        plannedSec: durMin * 60,
        mode: durMin >= 50 ? 'deepFocus' : 'pomodoro',
        categoryId: cat.id,
        taskLabel: labels[(offset + j) % labels.length],
        completed: true,
      })
    }
  }

  return records.reverse()
}

export function createSeedTimerStore(): TimerStore {
  return {
    settings: { ...DEFAULT_TIMER_SETTINGS },
    active: createIdleActiveTimer('pomodoro', DEFAULT_TIMER_SETTINGS),
    categories: DEFAULT_FOCUS_CATEGORIES,
    sessions: generateSampleFocusSessions(),
  }
}

export function loadTimerStore(): TimerStore {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY)
    if (!raw) {
      const seed = createSeedTimerStore()
      saveTimerStore(seed)
      return seed
    }
    const parsed = JSON.parse(raw) as Partial<TimerStore>
    const settings = { ...DEFAULT_TIMER_SETTINGS, ...(parsed.settings ?? {}) }
    return {
      settings,
      active: parsed.active ?? createIdleActiveTimer('pomodoro', settings),
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_FOCUS_CATEGORIES,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    }
  } catch {
    return createSeedTimerStore()
  }
}

export function saveTimerStore(store: TimerStore): void {
  try {
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage errors
  }
}
