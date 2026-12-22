import { DEFAULT_SECTION_TITLES } from '../constants/palette'
import type {
  AppSettings,
  BackupSnapshot,
  ExportBundle,
  MonthData,
  SyncBundle,
} from '../types/habit'
import type { GoalsTasksStore } from '../types/goalsTasks'
import type { NotesStore } from '../types/notes'
import type { RemindersStore } from '../types/reminders'
import type { TimerStore } from '../types/timer'
import { getDaysInMonth, getPreviousMonthKey, getTodayParts, parseMonthKey } from './calendar'
import {
  loadGoalsTasksStore,
  saveGoalsTasksStore,
  stripDefaultSeedFromGoalsTasksStore,
} from './goalsTasksStorage'
import { getAllVisionImages, saveVisionImage } from './indexedDb'
import { loadNotesStore, saveNotesStore } from './notesStorage'
import { loadRemindersStore, saveRemindersStore } from './remindersStorage'
import { loadTimerStore, saveTimerStore } from './timerStorage'
import {
  DEFAULT_SETTINGS,
  createBlankMonthData,
  generateSampleMonthData,
} from './sampleData'

import { editionStorageKey } from '../config/edition'

const SETTINGS_KEY = editionStorageKey('htp_settings_v1')
const SETTINGS_UPDATED_KEY = editionStorageKey('htp_settings_updated_v1')
const MONTH_PREFIX = editionStorageKey('htp_month_v1_')
const MONTH_INDEX_KEY = editionStorageKey('htp_month_index_v1')
const BACKUPS_KEY = editionStorageKey('htp_backups_v1')
const INITIALIZED_KEY = editionStorageKey('htp_initialized_v1')

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignore
  }
}

export function loadSettings(): AppSettings {
  const raw = safeGetItem(SETTINGS_KEY)
  if (!raw) return { ...DEFAULT_SETTINGS }
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>
    const migratedTitle =
      parsed.headerTitle === 'Habit Tracker' ? 'MUGEN' : parsed.headerTitle
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      ...(migratedTitle ? { headerTitle: migratedTitle } : {}),
      sectionTitles: {
        ...DEFAULT_SECTION_TITLES,
        ...(parsed.sectionTitles ?? {}),
      },
      hiddenSections: Array.isArray(parsed.hiddenSections)
        ? parsed.hiddenSections
        : [],
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: AppSettings): void {
  safeSetItem(SETTINGS_KEY, JSON.stringify(settings))
  safeSetItem(SETTINGS_UPDATED_KEY, new Date().toISOString())
}

export function getSettingsUpdatedAt(): string {
  return safeGetItem(SETTINGS_UPDATED_KEY) ?? '1970-01-01T00:00:00.000Z'
}

export function listStoredMonthKeys(): string[] {
  const raw = safeGetItem(MONTH_INDEX_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.filter((k): k is string => typeof k === 'string').sort()
      : []
  } catch {
    return []
  }
}

function addMonthKeyToIndex(monthKey: string): void {
  const set = new Set(listStoredMonthKeys())
  set.add(monthKey)
  safeSetItem(MONTH_INDEX_KEY, JSON.stringify([...set].sort()))
}

export function loadMonthData(monthKey: string): MonthData | null {
  const raw = safeGetItem(`${MONTH_PREFIX}${monthKey}`)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as MonthData
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.dailyHabits)) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export function saveMonthData(data: MonthData): void {
  const next: MonthData = {
    ...data,
    updatedAt: new Date().toISOString(),
  }
  safeSetItem(`${MONTH_PREFIX}${data.monthKey}`, JSON.stringify(next))
  addMonthKeyToIndex(data.monthKey)
}

export function loadAllMonths(): Record<string, MonthData> {
  const keys = listStoredMonthKeys()
  const months: Record<string, MonthData> = {}
  for (const key of keys) {
    const data = loadMonthData(key)
    if (data) months[key] = data
  }
  return months
}

export function isSampleModeActive(): boolean {
  return safeGetItem(INITIALIZED_KEY) === 'sample'
}

export function initializeStoreIfEmpty(
  currentMonthKey: string,
  settings: AppSettings,
): { current: MonthData; previous: MonthData | null } {
  const alreadyInit = safeGetItem(INITIALIZED_KEY)
  const existing = loadMonthData(currentMonthKey)
  const prevKey = getPreviousMonthKey(currentMonthKey)
  const existingPrev = loadMonthData(prevKey)

  if (!alreadyInit && !existing) {
    const sampleCur = generateSampleMonthData(
      currentMonthKey,
      settings.weekStart,
      'primary',
    )
    const samplePrev = generateSampleMonthData(
      prevKey,
      settings.weekStart,
      'previous',
    )
    saveMonthData(sampleCur)
    saveMonthData(samplePrev)
    safeSetItem(INITIALIZED_KEY, 'sample')
    return { current: sampleCur, previous: samplePrev }
  }

  return {
    current: existing ?? createBlankMonthData(currentMonthKey, existingPrev),
    previous: existingPrev,
  }
}

export function clearSampleData(currentMonthKey: string): MonthData {
  const keys = listStoredMonthKeys()
  for (const key of keys) {
    safeRemoveItem(`${MONTH_PREFIX}${key}`)
  }
  safeSetItem(MONTH_INDEX_KEY, JSON.stringify([]))
  safeSetItem(INITIALIZED_KEY, 'user')
  const blank = createBlankMonthData(currentMonthKey)
  saveMonthData(blank)
  return blank
}

export function markUserEdited(): void {
  if (safeGetItem(INITIALIZED_KEY) !== 'user') {
    safeSetItem(INITIALIZED_KEY, 'user')
  }
}

export function loadBackups(): BackupSnapshot[] {
  const raw = safeGetItem(BACKUPS_KEY)
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function ensureDailyBackup(
  settings: AppSettings,
  currentMonthKey: string,
): BackupSnapshot[] {
  const { dateKey } = getTodayParts()
  const existing = loadBackups()
  if (existing.some((b) => b.dateKey === dateKey)) {
    return existing
  }
  const months = loadAllMonths()
  if (Object.keys(months).length === 0) {
    const cur = loadMonthData(currentMonthKey)
    if (cur) months[currentMonthKey] = cur
  }
  const snapshot: BackupSnapshot = {
    id: `bk-${dateKey}`,
    dateKey,
    createdAt: new Date().toISOString(),
    settings,
    months,
  }
  const next = [snapshot, ...existing].slice(0, 7)
  safeSetItem(BACKUPS_KEY, JSON.stringify(next))
  return next
}

export function createManualBackup(settings: AppSettings): BackupSnapshot[] {
  const { dateKey } = getTodayParts()
  const existing = loadBackups()
  const snapshot: BackupSnapshot = {
    id: `bk-${Date.now()}`,
    dateKey,
    createdAt: new Date().toISOString(),
    settings,
    months: loadAllMonths(),
  }
  const next = [snapshot, ...existing].slice(0, 10)
  safeSetItem(BACKUPS_KEY, JSON.stringify(next))
  return next
}

export function restoreBackupSnapshot(snapshot: BackupSnapshot): {
  settings: AppSettings
  months: Record<string, MonthData>
} {
  saveSettings(snapshot.settings)
  const existingKeys = listStoredMonthKeys()
  for (const key of existingKeys) {
    safeRemoveItem(`${MONTH_PREFIX}${key}`)
  }
  safeSetItem(MONTH_INDEX_KEY, JSON.stringify([]))
  for (const monthData of Object.values(snapshot.months)) {
    saveMonthData(monthData)
  }
  safeSetItem(INITIALIZED_KEY, 'user')
  return {
    settings: snapshot.settings,
    months: snapshot.months,
  }
}

export async function buildExportBundle(
  settings: AppSettings,
): Promise<ExportBundle> {
  const months = loadAllMonths()
  const visionImages = await getAllVisionImages()
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    months,
    visionImages,
  }
}

export async function buildSyncBundle(
  settings: AppSettings,
): Promise<SyncBundle> {
  const base = await buildExportBundle(settings)
  const notes = loadNotesStore()
  const timer = loadTimerStore()
  const goalsTasks = loadGoalsTasksStore()
  const reminders = loadRemindersStore()
  const latestNoteUpdated = notes.pages.reduce(
    (max, p) => (p.updatedAt > max ? p.updatedAt : max),
    '',
  )
  const latestSessionEnd = timer.sessions.reduce(
    (max, s) => (s.endedAtIso > max ? s.endedAtIso : max),
    '',
  )
  const latestGtUpdated = [
    ...goalsTasks.tasks.map((t) => t.updatedAt),
    ...goalsTasks.goals.map((g) => g.updatedAt),
  ].reduce((max, u) => (u > max ? u : max), '')
  const latestRemUpdated = [
    reminders.updatedAt,
    ...reminders.reminders.map((r) => r.updatedAt),
  ].reduce((max, u) => (u > max ? u : max), '')
  return {
    ...base,
    isSample: isSampleModeActive(),
    settingsUpdatedAt: getSettingsUpdatedAt(),
    notes,
    timer,
    goalsTasks,
    reminders,
    notesUpdatedAt: latestNoteUpdated || undefined,
    timerUpdatedAt: latestSessionEnd || undefined,
    goalsTasksUpdatedAt: latestGtUpdated || undefined,
    remindersUpdatedAt: latestRemUpdated || undefined,
    deviceName:
      typeof navigator !== 'undefined' ? navigator.platform || 'Web' : 'Web',
  }
}

export async function applyMergedSyncBundle(
  bundle: SyncBundle,
): Promise<{
  settings: AppSettings
  months: Record<string, MonthData>
  notes?: NotesStore
  timer?: TimerStore
  goalsTasks?: GoalsTasksStore
  reminders?: RemindersStore
}> {
  const nextSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(bundle.settings ?? {}),
    headerTitle:
      bundle.settings?.headerTitle === 'Habit Tracker'
        ? 'MUGEN'
        : bundle.settings?.headerTitle || 'MUGEN',
    sectionTitles: {
      ...DEFAULT_SECTION_TITLES,
      ...(bundle.settings?.sectionTitles ?? {}),
    },
  }
  safeSetItem(SETTINGS_KEY, JSON.stringify(nextSettings))
  if (bundle.settingsUpdatedAt) {
    safeSetItem(SETTINGS_UPDATED_KEY, bundle.settingsUpdatedAt)
  }

  const nextMonths: Record<string, MonthData> = {}
  for (const [key, value] of Object.entries(bundle.months ?? {})) {
    if (value && typeof value === 'object' && Array.isArray(value.dailyHabits)) {
      const normalized: MonthData = {
        ...value,
        monthKey: value.monthKey || key,
      }
      safeSetItem(`${MONTH_PREFIX}${normalized.monthKey}`, JSON.stringify(normalized))
      addMonthKeyToIndex(normalized.monthKey)
      nextMonths[normalized.monthKey] = normalized
    }
  }

  if (bundle.visionImages && typeof bundle.visionImages === 'object') {
    for (const [imgKey, dataUrl] of Object.entries(bundle.visionImages)) {
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        await saveVisionImage(imgKey, dataUrl)
      }
    }
  }

  if (bundle.isSample === false) {
    safeSetItem(INITIALIZED_KEY, 'user')
  }

  let savedNotes: NotesStore | undefined
  if (bundle.notes && Array.isArray(bundle.notes.pages)) {
    saveNotesStore(bundle.notes)
    savedNotes = bundle.notes
  }

  let savedTimer: TimerStore | undefined
  if (bundle.timer && Array.isArray(bundle.timer.sessions)) {
    const localTimer = loadTimerStore()
    const mergedTimer: TimerStore = {
      ...bundle.timer,
      // Preserve local actively running timer clock on this device
      active: localTimer.active.status === 'running' ? localTimer.active : bundle.timer.active,
    }
    saveTimerStore(mergedTimer)
    savedTimer = mergedTimer
  }

  let savedGoalsTasks: GoalsTasksStore | undefined
  if (bundle.goalsTasks && Array.isArray(bundle.goalsTasks.tasks)) {
    const cleanedGoalsTasks = stripDefaultSeedFromGoalsTasksStore(bundle.goalsTasks).store
    saveGoalsTasksStore(cleanedGoalsTasks)
    savedGoalsTasks = cleanedGoalsTasks
  }

  let savedReminders: RemindersStore | undefined
  if (bundle.reminders && Array.isArray(bundle.reminders.reminders)) {
    saveRemindersStore(bundle.reminders)
    savedReminders = bundle.reminders
  }

  return {
    settings: nextSettings,
    months: nextMonths,
    notes: savedNotes,
    timer: savedTimer,
    goalsTasks: savedGoalsTasks,
    reminders: savedReminders,
  }
}

export async function importExportBundle(
  rawText: string,
): Promise<{ settings: AppSettings; months: Record<string, MonthData> }> {
  const parsed = JSON.parse(rawText) as Partial<ExportBundle>
  if (!parsed || typeof parsed !== 'object' || !parsed.months || typeof parsed.months !== 'object') {
    throw new Error('Invalid MUGEN JSON file.')
  }

  const nextSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(parsed.settings ?? {}),
    sectionTitles: {
      ...DEFAULT_SECTION_TITLES,
      ...(parsed.settings?.sectionTitles ?? {}),
    },
  }
  saveSettings(nextSettings)

  const importedMonths: Record<string, MonthData> = {}
  for (const [key, value] of Object.entries(parsed.months)) {
    if (value && typeof value === 'object' && Array.isArray(value.dailyHabits)) {
      const normalized: MonthData = {
        ...value,
        monthKey: value.monthKey || key,
      }
      saveMonthData(normalized)
      importedMonths[normalized.monthKey] = normalized
    }
  }

  if (parsed.visionImages && typeof parsed.visionImages === 'object') {
    for (const [imgKey, dataUrl] of Object.entries(parsed.visionImages)) {
      if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
        await saveVisionImage(imgKey, dataUrl)
      }
    }
  }

  safeSetItem(INITIALIZED_KEY, 'user')
  return { settings: nextSettings, months: importedMonths }
}

export function buildMonthCsv(monthData: MonthData): string {
  const { year, month } = parseMonthKey(monthData.monthKey)
  const daysInMonth = getDaysInMonth(year, month)
  const dayHeaders = Array.from({ length: daysInMonth }, (_, i) => `Day ${i + 1}`)
  const rows: string[][] = [
    ['Section', 'Habit / Metric', 'Type', 'Goal', ...dayHeaders],
  ]

  const escapeCsv = (val: string | number): string => {
    const s = String(val)
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`
    }
    return s
  }

  for (const h of monthData.dailyHabits) {
    if (!h.name.trim()) continue
    const dayCols = Array.from({ length: daysInMonth }, (_, i) => {
      const st = monthData.entries[h.id]?.[i + 1] ?? 'empty'
      return st === 'done' ? '1' : st === 'skip' ? 'SKIP' : '0'
    })
    rows.push(['Daily Habit', `${h.emoji} ${h.name}`, h.habitType, String(h.goal), ...dayCols])
  }

  rows.push([
    'Meta',
    'Mood',
    '-',
    '-',
    ...Array.from({ length: daysInMonth }, (_, i) => monthData.dayMeta[i + 1]?.mood ?? ''),
  ])
  rows.push([
    'Meta',
    'Weather',
    '-',
    '-',
    ...Array.from({ length: daysInMonth }, (_, i) => monthData.dayMeta[i + 1]?.weather ?? ''),
  ])
  rows.push([
    'Meta',
    'Sleep (h)',
    '-',
    '-',
    ...Array.from({ length: daysInMonth }, (_, i) => {
      const sl = monthData.dayMeta[i + 1]?.sleep
      return typeof sl === 'number' ? String(sl) : ''
    }),
  ])
  rows.push([
    'Meta',
    'Daily Note',
    '-',
    '-',
    ...Array.from({ length: daysInMonth }, (_, i) => monthData.dayMeta[i + 1]?.note ?? ''),
  ])

  return rows.map((r) => r.map(escapeCsv).join(',')).join('\n')
}
