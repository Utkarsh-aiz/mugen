import React, { useMemo, useState } from 'react'
import {
  AlarmClock,
  ArrowLeftRight,
  Bell,
  BookOpen,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Flame,
  Home,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Sparkles,
  Sun,
  Target,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type {
  AppSettings,
  CellStatus,
  DailyHabit,
  DayMeta,
  MonthData,
  ThemeMode,
} from '../../types/habit'
import type { GoalItem, GoalsTasksStore, TaskItem } from '../../types/goalsTasks'
import type { NotePage, NotesStore } from '../../types/notes'
import type {
  ReminderItem,
  RemindersStore,
} from '../../types/reminders'
import type { AmbientSoundId, TimerMode, TimerStore } from '../../types/timer'
import { soundEngine } from '../../utils/audioEngine'
import { getTodayParts } from '../../utils/calendar'
import { createGtId } from '../../utils/goalsTasksStorage'
import { createEmptyBlock, createId as createNoteId, computePageStats } from '../../utils/notesStorage'
import { getLocalTimeZone, spawnNextReminderOccurrence } from '../../utils/reminderRecurrence'
import { createRemId, makeAlertStages } from '../../utils/remindersStorage'
import { getReminderAmount, isReminderOverdue } from '../../utils/remindersStats'
import type { DailyOverviewStats } from '../../utils/stats'
import { formatClockSeconds } from '../../utils/timerStorage'
import { TodaysBloomSvg } from '../BotanicalIcons'
import type { AppTabId } from '../MobileAppView'
import { SvgDonut } from '../SvgDonut'

interface SimpleWorkspaceProps {
  activeTab: AppTabId
  onChangeTab: (tab: AppTabId) => void
  onExitSimpleMode: () => void
  settings: AppSettings
  resolvedTheme: 'light' | 'dark'
  onChangeTheme: (mode: ThemeMode) => void
  onOpenSettings: () => void
  onOpenSync: () => void

  // Habits
  day: number
  daysInMonth: number
  todayDay: number
  isCurrentMonth: boolean
  monthLabel: string
  monthData: MonthData
  dailyStats: DailyOverviewStats
  onChangeDay: (day: number) => void
  onSetHabitCell: (habitId: string, day: number, status: CellStatus) => void
  onAddHabit: (name: string, emoji: string) => void
  onUpdateDayMeta: (day: number, patch: Partial<DayMeta>) => void
  onToggleWeeklyTask: (colKey: string, taskId: string) => void
  onToggleMonthlyGoal: (goalId: string) => void

  // Reminders
  remindersStore: RemindersStore
  onChangeRemindersStore: (updater: (prev: RemindersStore) => RemindersStore) => void
  onTestAlarmNow: () => void

  // Goals & Tasks
  goalsTasksStore: GoalsTasksStore
  goalProgressMap: Record<string, { pct: number }>
  onChangeGoalsTasksStore: (updater: (prev: GoalsTasksStore) => GoalsTasksStore) => void

  // Notes
  notesStore: NotesStore
  onChangeNotesStore: (updater: (prev: NotesStore) => NotesStore) => void

  // Focus Timer
  timerStore: TimerStore
  timerRemainingSec: number
  timerElapsedSec: number
  onStartPauseTimer: () => void
  onResetTimer: () => void
  onSwitchTimerMode: (mode: TimerMode) => void
  onUpdateTimerAmbient: (ambientSound: AmbientSoundId) => void

  onNotify: (msg: string) => void
}

const SIMPLE_NAV_ITEMS: Array<{
  id: AppTabId
  label: string
  emoji: string
  Icon: React.ComponentType<{ className?: string }>
}> = [
  { id: 'home', label: 'Start', emoji: '🏠', Icon: Home },
  { id: 'habits', label: 'Habits', emoji: '🌱', Icon: Sparkles },
  { id: 'reminders', label: 'Reminders', emoji: '🔔', Icon: Bell },
  { id: 'goals', label: 'To-Do', emoji: '✅', Icon: CheckSquare },
  { id: 'notes', label: 'Notes', emoji: '📝', Icon: BookOpen },
  { id: 'timer', label: 'Timer', emoji: '⏱️', Icon: Timer },
]

export const SimpleWorkspace: React.FC<SimpleWorkspaceProps> = ({
  activeTab,
  onChangeTab,
  onExitSimpleMode,
  settings,
  resolvedTheme,
  onChangeTheme,
  onOpenSettings,
  onOpenSync,
  day,
  daysInMonth,
  todayDay,
  isCurrentMonth,
  monthLabel,
  monthData,
  dailyStats,
  onChangeDay,
  onSetHabitCell,
  onAddHabit,
  onToggleWeeklyTask,
  onToggleMonthlyGoal,
  remindersStore,
  onChangeRemindersStore,
  onTestAlarmNow,
  goalsTasksStore,
  goalProgressMap,
  onChangeGoalsTasksStore,
  notesStore,
  onChangeNotesStore,
  timerStore,
  timerRemainingSec,
  timerElapsedSec,
  onStartPauseTimer,
  onResetTimer,
  onSwitchTimerMode,
  onUpdateTimerAmbient,
  onNotify,
}) => {
  const todayKey = getTodayParts().dateKey

  // Simple Habit add form
  const [newHabitName, setNewHabitName] = useState('')
  const [newHabitEmoji, setNewHabitEmoji] = useState('🌱')

  // Simple Reminder add form (zero jargon, plain fields)
  const [remTitle, setRemTitle] = useState('')
  const [remDate, setRemDate] = useState(todayKey)
  const [remTime, setRemTime] = useState('09:00')
  const [remCat, setRemCat] = useState('bills')
  const [remRepeat, setRemRepeat] = useState<'none' | 'daily' | 'weekly' | 'monthly' | 'yearly'>('none')
  const [remAmount, setRemAmount] = useState('')
  const [remPriority, setRemPriority] = useState<'medium' | 'high' | 'critical'>('high')

  // Simple To-Do add form
  const [todoText, setTodoText] = useState('')
  const [goalText, setGoalText] = useState('')

  // Simple Notes state
  const [simpleNoteTitle, setSimpleNoteTitle] = useState('')
  const [simpleNoteBody, setSimpleNoteBody] = useState('')
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)

  const activeHabits: DailyHabit[] = useMemo(
    () => monthData.dailyHabits.filter((h) => !h.archived && h.name.trim().length > 0),
    [monthData.dailyHabits],
  )
  const dayStat = dailyStats.dayStats[day - 1]
  const todayHabitPct = dayStat?.pct ?? 0

  const activeReminders = useMemo(
    () =>
      remindersStore.reminders
        .filter((r) => !r.deletedAt && !r.archived && r.status === 'active')
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    [remindersStore.reminders],
  )
  const overdueRemindersCount = useMemo(
    () => activeReminders.filter((r) => isReminderOverdue(r)).length,
    [activeReminders],
  )

  const openTasks = useMemo(
    () =>
      goalsTasksStore.tasks.filter(
        (t) => !t.deletedAt && !t.archived && t.status !== 'done',
      ),
    [goalsTasksStore.tasks],
  )
  const doneTasksCount = useMemo(
    () =>
      goalsTasksStore.tasks.filter(
        (t) => !t.deletedAt && !t.archived && t.status === 'done',
      ).length,
    [goalsTasksStore.tasks],
  )
  const activeGoals = useMemo(
    () => goalsTasksStore.goals.filter((g) => !g.deletedAt && g.status === 'active'),
    [goalsTasksStore.goals],
  )

  const liveNotes = useMemo(
    () =>
      notesStore.pages
        .filter((p) => !p.deletedAt && !p.archived)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [notesStore.pages],
  )

  const isTimerRunning = timerStore.active.status === 'running'
  const timerClockStr = formatClockSeconds(
    timerStore.active.mode === 'stopwatch' ? timerElapsedSec : timerRemainingSec,
  )

  const handleCreateSimpleReminder = (e: React.FormEvent) => {
    e.preventDefault()
    if (!remTitle.trim()) return
    const nowIso = new Date().toISOString()
    const amt = Number(remAmount)
    const created: ReminderItem = {
      id: createRemId('rem'),
      title: remTitle.trim(),
      description: '',
      categoryId: remCat,
      dueDate: remDate || todayKey,
      dueTime: remTime || '09:00',
      allDay: false,
      timeZone: getLocalTimeZone(),
      priority: remPriority,
      tags: [],
      attachments: [],
      recurrence: { kind: remRepeat, interval: 1 },
      alerts: makeAlertStages([1440, 60, 0]),
      metadata: {
        ...(Number.isFinite(amt) && amt > 0 ? { amount: amt } : {}),
        currency: remindersStore.settings.currency,
      },
      checklist: [],
      notes: '',
      paymentHistory: [],
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    onChangeRemindersStore((prev) => ({
      ...prev,
      reminders: [created, ...prev.reminders],
      updatedAt: nowIso,
    }))
    setRemTitle('')
    setRemAmount('')
    onNotify(`Reminder set for ${created.dueDate} at ${created.dueTime} 🔔`)
  }

  const handleCompleteSimpleReminder = (rem: ReminderItem) => {
    soundEngine.stopReminderAlarm()
    const nowIso = new Date().toISOString()
    const spawned = spawnNextReminderOccurrence(rem, createRemId('rem'), nowIso)
    onChangeRemindersStore((prev) => ({
      ...prev,
      reminders: [
        ...(spawned ? [spawned] : []),
        ...prev.reminders.map((r) =>
          r.id === rem.id
            ? {
                ...r,
                status: 'completed' as const,
                completedAt: nowIso,
                completedOnTime: true,
                snoozedUntilIso: null,
                updatedAt: nowIso,
              }
            : r,
        ),
      ],
      updatedAt: nowIso,
    }))
    onNotify(
      spawned
        ? `Done! Next one set for ${spawned.dueDate} 🎉`
        : `Done with "${rem.title}" 🎉`,
    )
  }

  const handleSnoozeSimpleReminder = (rem: ReminderItem, mins: number) => {
    soundEngine.stopReminderAlarm()
    const nowIso = new Date().toISOString()
    const until = new Date(Date.now() + mins * 60_000).toISOString()
    onChangeRemindersStore((prev) => ({
      ...prev,
      reminders: prev.reminders.map((r) =>
        r.id === rem.id ? { ...r, snoozedUntilIso: until, updatedAt: nowIso } : r,
      ),
      updatedAt: nowIso,
    }))
    onNotify(`Will remind you again ${mins >= 1440 ? 'tomorrow' : `in ${mins} minutes`} 💤`)
  }

  const handleAddSimpleTodo = (e: React.FormEvent) => {
    e.preventDefault()
    if (!todoText.trim()) return
    const nowIso = new Date().toISOString()
    const created: TaskItem = {
      id: createGtId('tsk'),
      title: todoText.trim(),
      description: '',
      status: 'todo',
      priority: 'medium',
      categoryId: goalsTasksStore.categories[0]?.id ?? 'tcat-personal',
      tags: [],
      dueDate: todayKey,
      dueTime: null,
      estimatedPomodoros: 1,
      completedPomodoros: 0,
      focusMinutesLogged: 0,
      recurrence: 'none',
      subtasks: [],
      notes: '',
      order: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    onChangeGoalsTasksStore((prev) => ({
      ...prev,
      tasks: [created, ...prev.tasks],
    }))
    setTodoText('')
    onNotify(`Added "${created.title}" to your To-Do list!`)
  }

  const handleAddSimpleGoal = (e: React.FormEvent) => {
    e.preventDefault()
    if (!goalText.trim()) return
    const nowIso = new Date().toISOString()
    const created: GoalItem = {
      id: createGtId('goal'),
      title: goalText.trim(),
      emoji: '🎯',
      color: '#52B788',
      whyMatters: '',
      horizon: 'monthly',
      category: 'Personal',
      startDate: todayKey,
      endDate: todayKey,
      priority: 'medium',
      status: 'active',
      measureType: 'numeric',
      targetValue: 10,
      currentValue: 0,
      unitLabel: 'steps',
      milestones: [],
      checkIns: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    onChangeGoalsTasksStore((prev) => ({
      ...prev,
      goals: [created, ...prev.goals],
    }))
    setGoalText('')
    onNotify(`Added goal "${created.title}" 🎯`)
  }

  const handleSaveSimpleNote = (e: React.FormEvent) => {
    e.preventDefault()
    if (!simpleNoteTitle.trim() && !simpleNoteBody.trim()) return
    const nowIso = new Date().toISOString()
    const paragraphs = simpleNoteBody
      .split('\n')
      .map((line) => createEmptyBlock('paragraph', line))

    if (editingNoteId) {
      onChangeNotesStore((prev) => ({
        ...prev,
        pages: prev.pages.map((p) =>
          p.id === editingNoteId
            ? {
                ...p,
                title: simpleNoteTitle.trim() || 'My Note',
                blocks: paragraphs.length > 0 ? paragraphs : [createEmptyBlock('paragraph', '')],
                updatedAt: nowIso,
              }
            : p,
        ),
      }))
      onNotify('Note updated 📝')
    } else {
      const created: NotePage = {
        id: createNoteId('page'),
        notebookId: notesStore.notebooks[0]?.id ?? 'nb-wellness',
        sectionId: null,
        title: simpleNoteTitle.trim() || 'Quick Note',
        emoji: '📝',
        coverColor: '#FBE4EC',
        backgroundStyle: 'lined',
        tags: [],
        pinned: false,
        blocks: paragraphs.length > 0 ? paragraphs : [createEmptyBlock('paragraph', '')],
        order: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      onChangeNotesStore((prev) => ({
        ...prev,
        activePageId: created.id,
        pages: [created, ...prev.pages],
      }))
      onNotify('Saved new note 📝')
    }
    setSimpleNoteTitle('')
    setSimpleNoteBody('')
    setEditingNoteId(null)
  }

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-5 py-3 pb-28 md:pb-8 space-y-4">
      {/* Friendly, Uncluttered Top Bar (PC + Mobile/APK) */}
      <header className="bujo-card p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <TodaysBloomSvg pct={todayHabitPct} className="w-11 h-11 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="font-display text-2xl leading-none"
                style={{ color: 'var(--title-green)' }}
              >
                {settings.headerTitle || 'MUGEN'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)] text-[10px] font-extrabold uppercase">
                Easy Mode
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
              Hi {settings.userName || 'Friend'}! Tap a big button below to get started.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExitSimpleMode}
            aria-pressed={true}
            className="px-3.5 py-2 rounded-xl bg-[var(--header-strip)] text-[var(--header-strip-text)] border border-[var(--border-card)] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer hover:opacity-90 active:scale-95 smooth-transition"
            title="Switch back to the full MUGEN app"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Simple View · Switch to Full</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
            }
            aria-label="Switch light or dark theme"
            className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer hover:opacity-85"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-indigo-500" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSync}
            aria-label="Sync and backup"
            className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Cloud className="w-4 h-4 text-[var(--title-green)]" />
            <span className="hidden sm:inline">Sync</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Big Friendly Navigation Bar (Visible on PC & Tablet, Mobile uses big bottom bar too) */}
      <nav
        aria-label="Easy navigation"
        className="hidden md:grid grid-cols-6 gap-2"
      >
        {SIMPLE_NAV_ITEMS.map(({ id, label, emoji }) => {
          const active = activeTab === id
          const badge =
            id === 'reminders' && overdueRemindersCount > 0
              ? overdueRemindersCount
              : id === 'goals' && openTasks.length > 0
                ? openTasks.length
                : null
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[54px] px-3 py-2 rounded-2xl border text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer smooth-transition active:scale-95 ${
                active
                  ? 'bg-[var(--title-green)] text-white border-[var(--title-green)] shadow-md'
                  : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-card)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <span className="text-base">{emoji}</span>
              <span>{label}</span>
              {badge !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    active ? 'bg-white text-[var(--title-green)]' : 'bg-rose-500 text-white'
                  }`}
                >
                  {badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* 1. START / HOME SCREEN: 4 Big Cards */}
      {activeTab === 'home' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onChangeTab('habits')}
              className="bujo-card p-5 text-left hover:border-[var(--title-green)] cursor-pointer smooth-transition active:scale-[0.99] flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-2xl mb-1">🌱</div>
                <div className="text-base font-extrabold">Daily Habits</div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {dayStat?.doneCount ?? 0} of {activeHabits.length} done today
                </div>
              </div>
              <SvgDonut
                pct={todayHabitPct}
                color="#52B788"
                size={64}
                strokeWidth={7}
                centerTop={<span className="text-xs font-extrabold">{todayHabitPct}%</span>}
                ariaLabel={`Today habits ${todayHabitPct}%`}
              />
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('reminders')}
              className="bujo-card p-5 text-left hover:border-[#E76F51] cursor-pointer smooth-transition active:scale-[0.99] flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-2xl mb-1">🔔</div>
                <div className="text-base font-extrabold">Bills &amp; Reminders</div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {activeReminders.length} upcoming
                  {overdueRemindersCount > 0 ? ` · ${overdueRemindersCount} overdue!` : ''}
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-2xl bg-[var(--header-strip)] text-[var(--header-strip-text)] text-xs font-extrabold">
                Open →
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('goals')}
              className="bujo-card p-5 text-left hover:border-[#6FA8DC] cursor-pointer smooth-transition active:scale-[0.99] flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-2xl mb-1">✅</div>
                <div className="text-base font-extrabold">To-Do &amp; Goals</div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {openTasks.length} to do · {doneTasksCount} finished
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-card)] text-xs font-extrabold">
                Open →
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('timer')}
              className="bujo-card p-5 text-left hover:border-[#9B8AE6] cursor-pointer smooth-transition active:scale-[0.99] flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-2xl mb-1">⏱️</div>
                <div className="text-base font-extrabold">Focus Timer</div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {isTimerRunning ? `Running: ${timerClockStr}` : `Ready (${timerClockStr})`}
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-card)] text-xs font-extrabold">
                Open →
              </span>
            </button>
          </div>

          {/* Quick Check Today's Top Habits & Next Reminder right on Start screen */}
          <div className="bujo-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-orange-500" />
                Quick Check Today
              </h2>
              <button
                type="button"
                onClick={() => onChangeTab('notes')}
                className="text-xs font-bold text-[var(--title-green)] hover:underline cursor-pointer"
              >
                📝 {liveNotes.length} Notes →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {activeHabits.slice(0, 6).map((h) => {
                const isDone = monthData.entries[h.id]?.[day] === 'done'
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() =>
                      onSetHabitCell(h.id, day, isDone ? 'empty' : 'done')
                    }
                    className={`min-h-[48px] px-3.5 py-2.5 rounded-2xl border flex items-center gap-3 text-left text-sm font-bold cursor-pointer smooth-transition active:scale-95 ${
                      isDone
                        ? 'bg-[var(--badge-ontrack-bg)] border-[var(--title-green)] text-[var(--badge-ontrack-text)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
                          : 'border-[var(--accent-primary)] bg-[var(--bg-card)]'
                      }`}
                    >
                      {isDone && <Check className="w-4 h-4" strokeWidth={3} />}
                    </span>
                    <span className="text-lg">{h.emoji}</span>
                    <span className={`truncate ${isDone ? 'line-through opacity-70' : ''}`}>
                      {h.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* 2. SIMPLE HABITS SCREEN */}
      {activeTab === 'habits' && (
        <div className="space-y-4">
          <div className="bujo-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold">Today&apos;s Habits</h2>
                <div className="text-xs text-[var(--text-muted)]">
                  {monthLabel} · Day {day} ({dayStat?.doneCount ?? 0}/{activeHabits.length} completed)
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={day <= 1}
                  onClick={() => onChangeDay(Math.max(1, day - 1))}
                  aria-label="Previous day"
                  className="p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {isCurrentMonth && day !== todayDay && (
                  <button
                    type="button"
                    onClick={() => onChangeDay(todayDay)}
                    className="px-3 py-1.5 rounded-xl bg-[var(--header-strip)] text-[var(--header-strip-text)] text-xs font-extrabold cursor-pointer"
                  >
                    Today
                  </button>
                )}
                <button
                  type="button"
                  disabled={day >= daysInMonth}
                  onClick={() => onChangeDay(Math.min(daysInMonth, day + 1))}
                  aria-label="Next day"
                  className="p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {activeHabits.map((h) => {
                const isDone = monthData.entries[h.id]?.[day] === 'done'
                return (
                  <button
                    key={h.id}
                    type="button"
                    aria-label={`Toggle ${h.name}`}
                    aria-pressed={isDone}
                    onClick={() =>
                      onSetHabitCell(h.id, day, isDone ? 'empty' : 'done')
                    }
                    className={`w-full min-h-[54px] px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-left cursor-pointer smooth-transition active:scale-[0.99] ${
                      isDone
                        ? 'bg-[var(--badge-ontrack-bg)] border-[var(--title-green)]'
                        : 'bg-[var(--bg-subtle)]/75 border-[var(--border-card)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-xl border-2 flex items-center justify-center shrink-0 ${
                          isDone
                            ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
                            : 'border-[var(--accent-primary)] bg-[var(--bg-card)]'
                        }`}
                      >
                        {isDone && <Check className="w-4 h-4" strokeWidth={3} />}
                      </span>
                      <span className="text-xl">{h.emoji}</span>
                      <span className={`text-sm sm:text-base font-bold truncate ${isDone ? 'line-through opacity-65' : ''}`}>
                        {h.name}
                      </span>
                    </span>
                    <span className="text-xs font-extrabold text-[var(--text-muted)] shrink-0">
                      {isDone ? 'Done ✓' : 'Tap to check'}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Easy Add Habit */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!newHabitName.trim()) return
                onAddHabit(newHabitName.trim(), newHabitEmoji || '🌱')
                setNewHabitName('')
                onNotify('Added new habit! 🌱')
              }}
              className="pt-2 border-t border-[var(--border-cell)] flex flex-wrap gap-2"
            >
              <select
                value={newHabitEmoji}
                onChange={(e) => setNewHabitEmoji(e.target.value)}
                aria-label="Habit icon"
                className="px-2.5 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-base"
              >
                {['🌱', '💧', '📖', '🚶', '💊', '🧘', '🥗', '😴', '⭐'].map((em) => (
                  <option key={em} value={em}>{em}</option>
                ))}
              </select>
              <input
                type="text"
                value={newHabitName}
                onChange={(e) => setNewHabitName(e.target.value)}
                placeholder="Add a new daily habit (e.g. Take a 20 min walk)..."
                className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[var(--title-green)] text-white text-sm font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Habit
              </button>
            </form>
          </div>

          {/* Simplified Monthly & Weekly Checklists */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bujo-card p-4 space-y-2">
              <div className="text-sm font-extrabold">This Month&apos;s Goals</div>
              {monthData.monthlyGoals.filter((g) => g.text.trim()).slice(0, 6).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onToggleMonthlyGoal(g.id)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/60 flex items-center gap-2.5 text-left text-xs font-bold cursor-pointer"
                >
                  <span className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 ${g.done ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white' : 'border-[var(--accent-primary)]'}`}>
                    {g.done && <Check className="w-3 h-3" strokeWidth={3} />}
                  </span>
                  <span className={g.done ? 'line-through opacity-60' : ''}>{g.text}</span>
                </button>
              ))}
            </div>

            <div className="bujo-card p-4 space-y-2">
              <div className="text-sm font-extrabold">This Week&apos;s Checklist</div>
              {monthData.weeklyColumns.slice(0, 1).flatMap((col) =>
                col.tasks.filter((t) => t.text.trim()).slice(0, 6).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onToggleWeeklyTask(col.key, t.id)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/60 flex items-center gap-2.5 text-left text-xs font-bold cursor-pointer"
                  >
                    <span className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 ${t.done ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white' : 'border-[var(--accent-primary)]'}`}>
                      {t.done && <Check className="w-3 h-3" strokeWidth={3} />}
                    </span>
                    <span className={t.done ? 'line-through opacity-60' : ''}>{t.text}</span>
                  </button>
                )),
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. SIMPLE REMINDERS & ALARMS SCREEN */}
      {activeTab === 'reminders' && (
        <div className="space-y-4">
          <form onSubmit={handleCreateSimpleReminder} className="bujo-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold">Add a New Reminder or Bill</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeRemindersStore((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, muted: !prev.settings.muted },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  className="px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {remindersStore.settings.muted ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[var(--title-green)]" />
                  )}
                  {remindersStore.settings.muted ? 'Sound Off' : 'Sound On'}
                </button>
                <button
                  type="button"
                  onClick={onTestAlarmNow}
                  className="px-3 py-1.5 rounded-xl bg-[var(--header-strip)] text-[var(--header-strip-text)] text-xs font-extrabold cursor-pointer"
                >
                  🔔 Test Sound
                </button>
              </div>
            </div>

            <input
              type="text"
              required
              value={remTitle}
              onChange={(e) => setRemTitle(e.target.value)}
              placeholder="What should I remind you about? (e.g. Pay Electricity Bill)"
              className="w-full px-4 py-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm font-semibold"
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div>
                <label className="block font-bold text-[var(--text-muted)] mb-1">Which Day?</label>
                <input
                  type="date"
                  value={remDate}
                  onChange={(e) => setRemDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--text-muted)] mb-1">What Time?</label>
                <input
                  type="time"
                  value={remTime}
                  onChange={(e) => setRemTime(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--text-muted)] mb-1">Type</label>
                <select
                  value={remCat}
                  onChange={(e) => setRemCat(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="bills">🧾 Bill / Payment</option>
                  <option value="health">💊 Medicine / Health</option>
                  <option value="insurance">🛡️ Insurance</option>
                  <option value="birthdays">🎂 Birthday / Event</option>
                  <option value="documents">🪪 Document / ID</option>
                  <option value="custom">✨ General Reminder</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--text-muted)] mb-1">Repeat?</label>
                <select
                  value={remRepeat}
                  onChange={(e) =>
                    setRemRepeat(e.target.value as typeof remRepeat)
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="none">Just once</option>
                  <option value="daily">Every day</option>
                  <option value="weekly">Every week</option>
                  <option value="monthly">Every month</option>
                  <option value="yearly">Every year</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--text-muted)] mb-1">
                  Amount (Optional)
                </label>
                <input
                  type="number"
                  value={remAmount}
                  onChange={(e) => setRemAmount(e.target.value)}
                  placeholder={`e.g. 1500 (${remindersStore.settings.currency})`}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--text-muted)] mb-1">Importance</label>
                <select
                  value={remPriority}
                  onChange={(e) =>
                    setRemPriority(e.target.value as typeof remPriority)
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="medium">Normal Reminder</option>
                  <option value="high">Important</option>
                  <option value="critical">Very Important (Loud Alarm)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[var(--title-green)] text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90"
            >
              <Bell className="w-4 h-4" /> Save Reminder
            </button>
          </form>

          <div className="bujo-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                Your Upcoming Reminders ({activeReminders.length})
              </h3>
              <button
                type="button"
                onClick={onExitSimpleMode}
                className="text-xs font-bold text-[var(--title-green)] hover:underline cursor-pointer"
              >
                Need Calendar / Charts / Vault? Open Full Mode →
              </button>
            </div>

            {activeReminders.length === 0 ? (
              <div className="py-8 text-center text-sm text-[var(--text-muted)]">
                No reminders yet — add one above! 🔔
              </div>
            ) : (
              <div className="space-y-2">
                {activeReminders.map((r) => {
                  const overdue = isReminderOverdue(r)
                  const amt = getReminderAmount(r)
                  const cat = remindersStore.categories.find((c) => c.id === r.categoryId)
                  return (
                    <div
                      key={r.id}
                      className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        overdue
                          ? 'border-rose-500/60 bg-rose-500/[0.06]'
                          : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/65'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                          <span>{cat?.emoji ?? '🔔'}</span>
                          <span>{r.title}</span>
                          {overdue && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-extrabold">
                              Overdue
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          📅 {r.dueDate} at {r.allDay ? 'All day' : r.dueTime}
                          {amt > 0 && ` · ${r.metadata.currency ?? remindersStore.settings.currency}${amt.toLocaleString()}`}
                          {r.recurrence.kind !== 'none' && ` · Repeats ${r.recurrence.kind}`}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCompleteSimpleReminder(r)}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[var(--title-green)] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-4 h-4" strokeWidth={3} /> Done
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSnoozeSimpleReminder(r, 10)}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <AlarmClock className="w-3.5 h-3.5" /> +10m
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSnoozeSimpleReminder(r, 1440)}
                          className="min-h-[42px] px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold cursor-pointer"
                        >
                          Tomorrow
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. SIMPLE TO-DO & GOALS SCREEN */}
      {activeTab === 'goals' && (
        <div className="space-y-4">
          <div className="bujo-card p-4 space-y-3">
            <h2 className="text-base font-extrabold">My To-Do List ({openTasks.length} left)</h2>
            <form onSubmit={handleAddSimpleTodo} className="flex gap-2">
              <input
                type="text"
                value={todoText}
                onChange={(e) => setTodoText(e.target.value)}
                placeholder="Write something you want to get done..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[var(--title-green)] text-white text-sm font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </form>

            <div className="space-y-2">
              {openTasks.length === 0 ? (
                <div className="py-6 text-center text-sm text-[var(--text-muted)]">
                  Nothing left on your To-Do list — nice job! 🎉
                </div>
              ) : (
                openTasks.map((t) => (
                  <div
                    key={t.id}
                    className="px-4 py-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const nowIso = new Date().toISOString()
                        onChangeGoalsTasksStore((prev) => ({
                          ...prev,
                          tasks: prev.tasks.map((x) =>
                            x.id === t.id
                              ? { ...x, status: 'done', completedAt: nowIso, updatedAt: nowIso }
                              : x,
                          ),
                        }))
                        onNotify(`Finished "${t.title}" 🎉`)
                      }}
                      className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <span className="w-6 h-6 rounded-lg border-2 border-[var(--accent-primary)] bg-[var(--bg-card)] shrink-0" />
                      <span className="text-sm font-bold truncate">{t.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nowIso = new Date().toISOString()
                        onChangeGoalsTasksStore((prev) => ({
                          ...prev,
                          tasks: prev.tasks.map((x) =>
                            x.id === t.id ? { ...x, deletedAt: nowIso, updatedAt: nowIso } : x,
                          ),
                        }))
                      }}
                      aria-label={`Delete ${t.title}`}
                      className="p-2 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bujo-card p-4 space-y-3">
            <h2 className="text-base font-extrabold flex items-center gap-1.5">
              <Target className="w-4 h-4 text-[var(--title-green)]" />
              My Goals ({activeGoals.length})
            </h2>
            <form onSubmit={handleAddSimpleGoal} className="flex gap-2">
              <input
                type="text"
                value={goalText}
                onChange={(e) => setGoalText(e.target.value)}
                placeholder="Add a big goal (e.g. Read 10 books, Save for trip)..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-[var(--header-strip)] text-[var(--header-strip-text)] border border-[var(--border-card)] text-sm font-extrabold cursor-pointer"
              >
                + Goal
              </button>
            </form>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeGoals.map((g) => {
                const pct = goalProgressMap[g.id]?.pct ?? 0
                return (
                  <div key={g.id} className="p-3.5 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold truncate">{g.emoji} {g.title}</div>
                      <div className="text-xs text-[var(--text-muted)]">{pct}% complete</div>
                    </div>
                    {g.measureType === 'numeric' && (
                      <button
                        type="button"
                        onClick={() => {
                          const nowIso = new Date().toISOString()
                          onChangeGoalsTasksStore((prev) => ({
                            ...prev,
                            goals: prev.goals.map((x) =>
                              x.id === g.id
                                ? { ...x, currentValue: Math.min(x.targetValue, x.currentValue + 1), updatedAt: nowIso }
                                : x,
                            ),
                          }))
                        }}
                        className="px-3 py-1.5 rounded-xl bg-[var(--title-green)] text-white text-xs font-extrabold cursor-pointer shrink-0"
                      >
                        +1 Step
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. SIMPLE NOTES SCREEN */}
      {activeTab === 'notes' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveSimpleNote} className="bujo-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold">
                {editingNoteId ? 'Edit Your Note' : 'Write a Note'}
              </h2>
              {editingNoteId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingNoteId(null)
                    setSimpleNoteTitle('')
                    setSimpleNoteBody('')
                  }}
                  className="text-xs font-bold text-[var(--text-muted)] cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <input
              type="text"
              value={simpleNoteTitle}
              onChange={(e) => setSimpleNoteTitle(e.target.value)}
              placeholder="Note title..."
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm font-bold"
            />
            <textarea
              rows={5}
              value={simpleNoteBody}
              onChange={(e) => setSimpleNoteBody(e.target.value)}
              placeholder="Write anything here..."
              className="w-full px-4 py-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm leading-relaxed"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[var(--title-green)] text-white text-sm font-extrabold cursor-pointer"
            >
              {editingNoteId ? 'Save Changes' : 'Save Note'}
            </button>
          </form>

          <div className="bujo-card p-4 space-y-2.5">
            <h3 className="text-base font-extrabold">Saved Notes ({liveNotes.length})</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {liveNotes.map((pg) => {
                const st = computePageStats(pg.blocks)
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => {
                      setEditingNoteId(pg.id)
                      setSimpleNoteTitle(pg.title)
                      setSimpleNoteBody(st.plainText)
                    }}
                    className="p-3.5 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 hover:bg-[var(--bg-subtle)] text-left space-y-1 cursor-pointer"
                  >
                    <div className="text-sm font-extrabold truncate">{pg.emoji} {pg.title}</div>
                    <div className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {st.plainText || 'Empty note'}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* 6. SIMPLE FOCUS TIMER SCREEN */}
      {activeTab === 'timer' && (
        <div className="bujo-card p-6 text-center space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold">Easy Focus Timer</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Pick a timer length and press Start. We will play a gentle sound when time is up.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {[
              { id: 'pomodoro' as const, label: '25 min Focus' },
              { id: 'shortBreak' as const, label: '5 min Break' },
              { id: 'longBreak' as const, label: '15 min Rest' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSwitchTimerMode(m.id)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                  timerStore.active.mode === m.id
                    ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="w-52 h-52 mx-auto rounded-full border-8 border-[var(--accent-primary)] bg-[var(--bg-subtle)] flex flex-col items-center justify-center shadow-inner">
            <span className="text-5xl font-extrabold tabular-nums">{timerClockStr}</span>
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)] mt-1">
              {isTimerRunning ? 'Focusing...' : 'Ready'}
            </span>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onStartPauseTimer}
              className="px-8 py-3.5 rounded-2xl bg-[var(--title-green)] text-white text-base font-extrabold flex items-center gap-2 cursor-pointer shadow-md"
            >
              {isTimerRunning ? (
                <>
                  <Pause className="w-5 h-5" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" /> Start
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onResetTimer}
              className="px-5 py-3.5 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-sm font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
          </div>

          <div className="pt-3 border-t border-[var(--border-cell)] flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="font-bold text-[var(--text-muted)]">Relaxing background sound:</span>
            {(
              [
                { id: 'none', label: 'Off' },
                { id: 'rain', label: '🌧️ Rain' },
                { id: 'cafe', label: '☕ Cafe' },
                { id: 'lofi', label: '🎵 Calm Music' },
              ] as const
            ).map((amb) => (
              <button
                key={amb.id}
                type="button"
                onClick={() => onUpdateTimerAmbient(amb.id)}
                className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                  timerStore.settings.ambientSound === amb.id
                    ? 'bg-[var(--title-green)] text-white border-[var(--title-green)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                }`}
              >
                {amb.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
