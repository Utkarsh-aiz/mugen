import React from 'react'
import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  Flame,
  Pause,
  Play,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react'
import type { CellStatus, DailyHabit } from '../types/habit'
import type { GoalItem, TaskItem } from '../types/goalsTasks'
import type { NotePage } from '../types/notes'
import type { ReminderItem } from '../types/reminders'
import type { TimerStore } from '../types/timer'
import type { ComputedGoalProgress, GoalsTasksAnalytics } from '../utils/goalsTasksStats'
import type { RemindersAnalyticsData } from '../utils/remindersStats'
import type { DailyOverviewStats } from '../utils/stats'
import { computePageStats } from '../utils/notesStorage'
import { formatClockSeconds } from '../utils/timerStorage'
import type { TimerAnalyticsData } from '../utils/timerStats'
import { TodaysBloomSvg } from './BotanicalIcons'
import type { AppTabId } from './MobileAppView'
import { SvgDonut } from './SvgDonut'

interface HomeDashboardProps {
  userName: string
  day: number
  monthLabel: string
  habits: DailyHabit[]
  entries: Record<string, Record<number, CellStatus>>
  dailyStats: DailyOverviewStats
  timerStore: TimerStore
  timerAnalytics: TimerAnalyticsData
  timerRemainingSec: number
  timerElapsedSec: number
  recentNotes: NotePage[]
  onToggleHabitToday: (habitId: string) => void
  onStartPauseTimer: () => void
  onOpenNote: (pageId: string) => void
  onCreateQuickNote: () => void
  onNavigateTab: (tab: AppTabId) => void
  tasks?: TaskItem[]
  goals?: GoalItem[]
  reminders?: ReminderItem[]
  remindersAnalytics?: RemindersAnalyticsData
  remindersCurrency?: string
  onOpenReminder?: (id: string) => void
  goalProgressMap?: Record<string, ComputedGoalProgress>
  goalsTasksAnalytics?: GoalsTasksAnalytics
  onToggleTaskDone?: (task: TaskItem) => void
  onStartFocusTask?: (task: TaskItem) => void
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  userName,
  day,
  monthLabel,
  habits,
  entries,
  dailyStats,
  timerStore,
  timerAnalytics,
  timerRemainingSec,
  timerElapsedSec,
  recentNotes,
  onToggleHabitToday,
  onStartPauseTimer,
  onOpenNote,
  onCreateQuickNote,
  onNavigateTab,
  tasks = [],
  goals = [],
  reminders = [],
  remindersAnalytics,
  remindersCurrency = '₹',
  onOpenReminder,
  goalProgressMap = {},
  goalsTasksAnalytics,
  onToggleTaskDone,
  onStartFocusTask,
}) => {
  const openTodayTasks = tasks
    .filter((t) => !t.deletedAt && !t.archived && t.status !== 'done')
    .slice(0, 5)
  const activeGoals = goals
    .filter((g) => !g.deletedAt && g.status === 'active')
    .slice(0, 4)
  const activeHabits = habits.filter((h) => !h.archived && h.name.trim().length > 0)
  const dayStat = dailyStats.dayStats[day - 1]
  const todayPct = dayStat?.pct ?? 0
  const isTimerRunning = timerStore.active.status === 'running'
  const clockStr = formatClockSeconds(
    timerStore.active.mode === 'stopwatch' ? timerElapsedSec : timerRemainingSec,
  )

  return (
    <div className="space-y-3">
      {/* Welcome Hero Strip */}
      <div className="bujo-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <TodaysBloomSvg pct={dailyStats.dailyPct} className="w-16 h-16 shrink-0" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
              {monthLabel} · Day {day}
            </div>
            <h2 className="text-lg sm:text-xl font-bold">
              Welcome back, {userName || 'Friend'} 🌱
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {dayStat?.doneCount ?? 0} of {dayStat?.possibleCount ?? activeHabits.length} habits done ·{' '}
              {timerAnalytics.todayMinutes}m focused today
            </p>
          </div>
        </div>

        {/* Streak & Quick Summary Pills */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-center">
            <div className="text-sm font-bold flex items-center justify-center gap-1">
              <Flame className="w-4 h-4 text-orange-500" />
              {dailyStats.bestStreakOverall}d
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">Habit streak</div>
          </div>

          <div className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-center">
            <div className="text-sm font-bold flex items-center justify-center gap-1 text-[var(--title-green)]">
              <Timer className="w-4 h-4" />
              {timerAnalytics.currentStreak}d
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">Focus streak</div>
          </div>

          <SvgDonut
            pct={todayPct}
            color="#F29BB5"
            size={56}
            strokeWidth={6}
            centerTop={<span className="text-xs">{todayPct}%</span>}
            ariaLabel={`Today habit completion ${todayPct}%`}
          />
        </div>
      </div>

      {/* 3-Card Unified Hub: Today's Habits | Focus Timer Widget | Recent Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Card 1: Today's Habits Quick Check (5 cols) */}
        <div className="lg:col-span-5 bujo-card">
          <div className="bujo-header-strip">
            <span>Today&apos;s Habits</span>
            <button
              type="button"
              onClick={() => onNavigateTab('habits')}
              className="text-[10px] font-bold tracking-normal normal-case flex items-center gap-1 cursor-pointer hover:opacity-75"
            >
              Full tracker <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="p-3 space-y-1.5 max-h-[340px] overflow-y-auto thin-scroll">
            {activeHabits.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                No habits yet — head to Habits to add your first one! ✨
              </div>
            ) : (
              activeHabits.map((h) => {
                const isDone = entries[h.id]?.[day] === 'done'
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => onToggleHabitToday(h.id)}
                    className={`w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer smooth-transition ${
                      isDone
                        ? 'bg-[var(--badge-ontrack-bg)]/70 border-[var(--title-green)]'
                        : 'bg-[var(--bg-subtle)]/70 border-[var(--border-card)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0 text-xs font-medium">
                      <span
                        className={`w-5 h-5 rounded-md border-[1.5px] flex items-center justify-center shrink-0 ${
                          isDone
                            ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
                            : 'border-[var(--accent-primary)] bg-[var(--bg-card)]'
                        }`}
                      >
                        {isDone && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span>{h.emoji}</span>
                      <span className={`truncate ${isDone ? 'line-through opacity-65' : ''}`}>
                        {h.name}
                      </span>
                    </span>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] shrink-0">
                      {dailyStats.habitStatsMap[h.id]?.pct ?? 0}%
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Card 2: Focus Timer Quick Widget (3 cols) */}
        <div className="lg:col-span-3 bujo-card">
          <div className="bujo-header-strip">
            <span>Focus Timer</span>
            <button
              type="button"
              onClick={() => onNavigateTab('timer')}
              className="text-[10px] font-bold tracking-normal normal-case flex items-center gap-1 cursor-pointer hover:opacity-75"
            >
              Open <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="p-4 flex flex-col items-center text-center gap-3">
            <div className="w-32 h-32 rounded-full border-4 border-[var(--accent-primary)] bg-[var(--bg-subtle)] flex flex-col items-center justify-center shadow-inner">
              <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                {timerStore.active.mode}
              </span>
              <span className="text-2xl font-bold tabular-nums mt-0.5">
                {clockStr}
              </span>
            </div>

            <div className="text-xs text-[var(--text-secondary)] truncate max-w-full">
              {timerStore.active.taskLabel || 'Ready for a focus sprint'}
            </div>

            <button
              type="button"
              onClick={onStartPauseTimer}
              className="w-full py-2 rounded-xl bg-[var(--title-green)] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
            >
              {isTimerRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5" /> Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" /> Start Focus
                </>
              )}
            </button>

            <div className="w-full pt-2 border-t border-[var(--border-cell)] flex justify-between text-[11px] text-[var(--text-muted)]">
              <span>Today: {timerAnalytics.todayMinutes}m</span>
              <span>Goal: {timerAnalytics.dailyGoalPct}%</span>
            </div>
          </div>
        </div>

        {/* Card 3: Recent Notes (4 cols) */}
        <div className="lg:col-span-4 bujo-card">
          <div className="bujo-header-strip">
            <span>Recent Notes</span>
            <button
              type="button"
              onClick={() => onNavigateTab('notes')}
              className="text-[10px] font-bold tracking-normal normal-case flex items-center gap-1 cursor-pointer hover:opacity-75"
            >
              All notes <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="p-3 space-y-2">
            {recentNotes.length === 0 ? (
              <div className="py-6 text-center space-y-2 text-xs text-[var(--text-muted)]">
                <div>No notes yet ✨</div>
                <button
                  type="button"
                  onClick={onCreateQuickNote}
                  className="px-3 py-1.5 rounded-lg bg-[var(--header-strip)] text-[var(--header-strip-text)] font-semibold cursor-pointer"
                >
                  Create your first note
                </button>
              </div>
            ) : (
              <>
                {recentNotes.slice(0, 4).map((note) => {
                  const st = computePageStats(note.blocks)
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => onOpenNote(note.id)}
                      className="w-full p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)] text-left flex items-start justify-between gap-2 cursor-pointer smooth-transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate flex items-center gap-1.5">
                          <span>{note.emoji}</span>
                          <span className="truncate">{note.title || 'Untitled'}</span>
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                          {st.plainText.slice(0, 65) || 'Empty page'}
                        </div>
                      </div>
                      <span className="text-[9px] text-[var(--text-muted)] shrink-0">
                        {new Date(note.updatedAt).toLocaleDateString()}
                      </span>
                    </button>
                  )
                })}
                <button
                  type="button"
                  onClick={onCreateQuickNote}
                  className="w-full py-1.5 rounded-xl border border-dashed border-[var(--border-card)] text-xs font-semibold text-[var(--title-green)] flex items-center justify-center gap-1 cursor-pointer hover:bg-[var(--bg-subtle)]"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <Sparkles className="w-3 h-3" /> New Quick Note
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Upcoming Reminders & Bills Widget */}
      <div className="bujo-card">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5" />
            Reminders &amp; Bills
            {remindersAnalytics ? ` · ${remindersAnalytics.dueTodayCount} due today` : ''}
            {remindersAnalytics && remindersAnalytics.overdueCount > 0 ? ` · ${remindersAnalytics.overdueCount} overdue` : ''}
          </span>
          <button
            type="button"
            onClick={() => onNavigateTab('reminders')}
            className="text-[10px] font-bold tracking-normal normal-case flex items-center gap-1 cursor-pointer hover:opacity-75"
          >
            All reminders <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="p-3 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          <div className="lg:col-span-4 grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]">
              <div className="text-base font-extrabold text-[#E76F51]">
                {remindersAnalytics?.dueTodayCount ?? 0}
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">Due Today</div>
            </div>
            <div className="p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]">
              <div className="text-base font-extrabold text-rose-500">
                {remindersAnalytics?.overdueCount ?? 0}
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">Overdue</div>
            </div>
            <div className="p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]">
              <div className="text-sm font-extrabold text-[var(--title-green)] truncate">
                {remindersCurrency}
                {(remindersAnalytics?.amountDueWeek ?? 0).toLocaleString()}
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">Due 7d</div>
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {reminders
              .filter((r) => !r.deletedAt && !r.archived && r.status === 'active')
              .slice(0, 4)
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() =>
                    onOpenReminder ? onOpenReminder(r.id) : onNavigateTab('reminders')
                  }
                  className="px-2.5 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 text-left text-xs cursor-pointer"
                >
                  <span className="truncate font-semibold">🔔 {r.title}</span>
                  <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                    {r.dueDate}
                  </span>
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* Today's Tasks + Active Goals Progress Rings Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <div className="lg:col-span-6 bujo-card">
          <div className="bujo-header-strip">
            <span className="flex items-center gap-1.5">
              Top Tasks {goalsTasksAnalytics ? `· 🔥 ${goalsTasksAnalytics.currentTaskStreak}d streak` : ''}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('goals')}
              className="text-[10px] font-bold tracking-normal normal-case flex items-center gap-1 cursor-pointer hover:opacity-75"
            >
              Goals &amp; Tasks <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="p-3 space-y-1.5">
            {openTodayTasks.length === 0 ? (
              <div className="py-5 text-center text-xs text-[var(--text-muted)]">
                All tasks done for now! ✨
              </div>
            ) : (
              openTodayTasks.map((t) => (
                <div
                  key={t.id}
                  className="px-2.5 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 flex items-center justify-between gap-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => onToggleTaskDone?.(t)}
                    className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                  >
                    <span className="w-4 h-4 rounded border-2 border-[var(--accent-primary)] shrink-0" />
                    <span className="truncate font-semibold">{t.title}</span>
                  </button>
                  {onStartFocusTask && (
                    <button
                      type="button"
                      onClick={() => onStartFocusTask(t)}
                      className="px-2 py-0.5 rounded bg-[var(--title-green)] text-white text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      Focus
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-6 bujo-card">
          <div className="bujo-header-strip">
            <span className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" /> Active Goals Progress
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('goals')}
              className="text-[10px] font-bold tracking-normal normal-case flex items-center gap-1 cursor-pointer hover:opacity-75"
            >
              Manage goals <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {activeGoals.length === 0 ? (
              <div className="col-span-full py-5 text-center text-xs text-[var(--text-muted)]">
                Add a Daily, Weekly, Monthly, or Yearly goal in Goals &amp; Tasks! 🎯
              </div>
            ) : (
              activeGoals.map((g) => {
                const pct = goalProgressMap[g.id]?.pct ?? 0
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onNavigateTab('goals')}
                    className="p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/65 flex flex-col items-center text-center gap-1 cursor-pointer hover:bg-[var(--bg-subtle)]"
                  >
                    <SvgDonut
                      pct={pct}
                      color={g.color}
                      size={48}
                      strokeWidth={5}
                      centerTop={<span className="text-xs">{g.emoji}</span>}
                      centerBottom={<span className="text-[9px] font-bold">{pct}%</span>}
                      ariaLabel={`${g.title} ${pct}%`}
                    />
                    <span className="text-[10px] font-bold truncate w-full">
                      {g.title}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
