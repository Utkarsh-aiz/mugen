import React, { useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bell,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  NotebookPen,
  Play,
  SlidersHorizontal,
  Timer,
} from 'lucide-react'
import type { HomeWidgetId, PremiumPreferences } from '../../config/edition'
import type { CellStatus, DailyHabit } from '../../types/habit'
import type { GoalItem, TaskItem } from '../../types/goalsTasks'
import type { NotePage } from '../../types/notes'
import type { ReminderItem } from '../../types/reminders'
import type { AppTabId } from '../MobileAppView'
import { EmberStreak, EmptyStateIllustration } from './PremiumPrimitives'

interface PremiumHomeDashboardProps {
  userName: string
  todayKey: string
  habits: DailyHabit[]
  entries: Record<string, Record<number, CellStatus>>
  tasks: TaskItem[]
  goals: GoalItem[]
  reminders: ReminderItem[]
  pages: NotePage[]
  todayHabitDone: number
  todayHabitTotal: number
  streakCount: number
  focusMinutesToday: number
  timerRunning: boolean
  timerClockText: string
  prefs: PremiumPreferences
  onUpdatePrefs: (patch: Partial<PremiumPreferences>) => void
  onToggleHabitToday: (habitId: string) => void
  onToggleTask: (taskId: string) => void
  onCompleteReminder: (reminderId: string) => void
  onNavigateTab: (tab: AppTabId) => void
  onOpenNote: (pageId: string) => void
  onQuickStartFocus: () => void
}

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function formatReadableDate(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })
}

export const PremiumHomeDashboard: React.FC<PremiumHomeDashboardProps> = ({
  userName,
  todayKey,
  habits,
  entries,
  tasks,
  goals,
  reminders,
  pages,
  todayHabitDone,
  todayHabitTotal,
  streakCount,
  focusMinutesToday,
  timerRunning,
  timerClockText,
  prefs,
  onUpdatePrefs,
  onToggleHabitToday,
  onToggleTask,
  onCompleteReminder,
  onNavigateTab,
  onOpenNote,
  onQuickStartFocus,
}) => {
  const [customizing, setCustomizing] = useState(false)
  const firstName = (userName || '').trim().split(/\s+/)[0] || 'there'

  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived && h.name.trim()).slice(0, 7),
    [habits],
  )

  const todayTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.deletedAt && !t.archived && t.status !== 'done')
        .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
        .slice(0, 5),
    [tasks],
  )

  const upcomingReminders = useMemo(
    () =>
      reminders
        .filter((r) => !r.deletedAt && r.status !== 'completed')
        .sort((a, b) => `${a.dueDate} ${a.dueTime}`.localeCompare(`${b.dueDate} ${b.dueTime}`))
        .slice(0, 4),
    [reminders],
  )

  const recentNotes = useMemo(
    () =>
      pages
        .filter((p) => !p.deletedAt)
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
        .slice(0, 4),
    [pages],
  )

  const dayOfMonth = Number(todayKey.split('-')[2] || 1)
  const completionPct =
    todayHabitTotal > 0 ? Math.round((todayHabitDone / todayHabitTotal) * 100) : 0

  const moveWidget = (id: HomeWidgetId, dir: -1 | 1) => {
    const order = [...prefs.homeWidgetOrder]
    const idx = order.indexOf(id)
    if (idx < 0) return
    const next = idx + dir
    if (next < 0 || next >= order.length) return
    ;[order[idx], order[next]] = [order[next], order[idx]]
    onUpdatePrefs({ homeWidgetOrder: order })
  }

  const toggleWidgetVisibility = (id: HomeWidgetId) => {
    const hidden = new Set(prefs.hiddenHomeWidgets)
    if (hidden.has(id)) hidden.delete(id)
    else hidden.add(id)
    onUpdatePrefs({ hiddenHomeWidgets: Array.from(hidden) })
  }

  const widgetLabels: Record<HomeWidgetId, string> = {
    'today-habits': 'Daily Rituals',
    'focus-card': 'Focus Session',
    'tasks-card': 'Priority Tasks',
    'reminders-card': 'Upcoming Reminders',
    'notes-card': 'Recent Notes',
  }

  const visibleWidgets = prefs.homeWidgetOrder.filter(
    (id) => !prefs.hiddenHomeWidgets.includes(id),
  )

  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 py-6 space-y-6 mugen-premium-enter">
      {/* Hero Greeting Surface */}
      <section className="mugen-premium-hero-surface p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
              {formatReadableDate()}
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-medium tracking-tight text-[var(--text-primary)]">
              {getGreeting()}, {firstName}.
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
              {todayHabitTotal > 0
                ? `${todayHabitDone} of ${todayHabitTotal} rituals completed today · ${todayTasks.length} open tasks · ${focusMinutesToday} min focused.`
                : 'A calm space for your rituals, focus blocks, and priorities.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <EmberStreak count={streakCount} />
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/70 px-3.5 py-2 text-right">
              <span className="block text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Today
              </span>
              <span className="font-display text-xl font-medium tabular-nums text-[var(--text-primary)]">
                {completionPct}%
              </span>
            </div>
            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                customizing
                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Customize</span>
            </button>
          </div>
        </div>

        {customizing && (
          <div className="mt-6 pt-5 border-t border-[var(--border-cell)]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-3">
              Widget Layout — Reorder or Hide
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {prefs.homeWidgetOrder.map((id, idx) => {
                const isHidden = prefs.hiddenHomeWidgets.includes(id)
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-2 text-xs"
                  >
                    <span className={isHidden ? 'text-[var(--text-muted)] line-through' : 'font-medium'}>
                      {widgetLabels[id]}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveWidget(id, -1)}
                        aria-label={`Move ${widgetLabels[id]} up`}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === prefs.homeWidgetOrder.length - 1}
                        onClick={() => moveWidget(id, 1)}
                        aria-label={`Move ${widgetLabels[id]} down`}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWidgetVisibility(id)}
                        aria-label={isHidden ? `Show ${widgetLabels[id]}` : `Hide ${widgetLabels[id]}`}
                        className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
                      >
                        {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {/* Bento Widget Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {visibleWidgets.map((widgetId) => {
          if (widgetId === 'today-habits') {
            return (
              <section
                key={widgetId}
                className="lg:col-span-7 bujo-card p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                        Daily Rituals
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
                        {todayHabitDone} of {todayHabitTotal} completed
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('habits')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      <span>Open matrix</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {activeHabits.length === 0 ? (
                    <EmptyStateIllustration
                      title="No rituals configured"
                      subtitle="Add your core daily habits in the Habits tab to track consistency."
                    />
                  ) : (
                    <ul className="space-y-2">
                      {activeHabits.map((h) => {
                        const done = entries[h.id]?.[dayOfMonth] === 'done'
                        return (
                          <li key={h.id}>
                            <button
                              type="button"
                              onClick={() => onToggleHabitToday(h.id)}
                              className={`w-full flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                                done
                                  ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]/70'
                                  : 'border-[var(--border-cell)] bg-[var(--bg-subtle)]/40 hover:border-[var(--border-strong)]'
                              }`}
                            >
                              <span className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                                    done
                                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--tone-0)]'
                                      : 'border-[var(--border-strong)] bg-[var(--bg-card)]'
                                  }`}
                                >
                                  {done && <Check className="w-3.5 h-3.5" strokeWidth={2.4} />}
                                </span>
                                <span
                                  className={`text-sm font-medium truncate ${
                                    done
                                      ? 'text-[var(--text-secondary)] line-through decoration-[var(--accent-primary)]/50'
                                      : 'text-[var(--text-primary)]'
                                  }`}
                                >
                                  {h.name}
                                </span>
                              </span>
                              <span className="font-mono-num text-[11px] text-[var(--text-muted)] shrink-0">
                                Goal {h.goal}d
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              </section>
            )
          }

          if (widgetId === 'focus-card') {
            return (
              <section
                key={widgetId}
                className="lg:col-span-5 bujo-card p-5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Focus Session
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('timer')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    <span>Open studio</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <div className="font-mono-num text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
                      {timerClockText}
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--text-muted)] tabular-nums">
                      {timerRunning ? 'Session in progress' : `${focusMinutesToday} min logged today`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onQuickStartFocus}
                    className="inline-flex items-center gap-2 rounded-2xl bg-[var(--accent-primary)] text-[var(--tone-0)] px-4 py-3 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                  >
                    {timerRunning ? (
                      <Timer className="w-4 h-4" strokeWidth={2} />
                    ) : (
                      <Play className="w-4 h-4" strokeWidth={2} />
                    )}
                    <span>{timerRunning ? 'View Timer' : 'Start Focus'}</span>
                  </button>
                </div>

                <div className="mt-4 pt-3 border-t border-[var(--border-cell)] flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>Active Goals</span>
                  <span className="font-mono-num font-medium text-[var(--text-primary)]">
                    {goals.filter((g) => !g.deletedAt && g.status === 'active').length}
                  </span>
                </div>
              </section>
            )
          }

          if (widgetId === 'tasks-card') {
            return (
              <section key={widgetId} className="lg:col-span-4 bujo-card p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Priority Tasks
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('goals')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    <span>All tasks</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {todayTasks.length === 0 ? (
                  <EmptyStateIllustration
                    title="Clear slate"
                    subtitle="All priority tasks are complete."
                  />
                ) : (
                  <ul className="space-y-2">
                    {todayTasks.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center justify-between gap-2.5 rounded-xl border border-[var(--border-cell)] px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => onToggleTask(t.id)}
                          className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                        >
                          <CheckCircle2
                            className="w-4 h-4 text-[var(--text-muted)] hover:text-[var(--accent-primary)] shrink-0"
                            strokeWidth={1.6}
                          />
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {t.title}
                          </span>
                        </button>
                        {t.dueDate && (
                          <span className="font-mono-num text-[10px] text-[var(--text-muted)] shrink-0">
                            {t.dueDate.slice(5)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          }

          if (widgetId === 'reminders-card') {
            return (
              <section key={widgetId} className="lg:col-span-4 bujo-card p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                    Upcoming Reminders
                  </h3>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('reminders')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    <span>View all</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
                {upcomingReminders.length === 0 ? (
                  <EmptyStateIllustration
                    title="No upcoming alerts"
                    subtitle="Your schedule is clear."
                  />
                ) : (
                  <ul className="space-y-2">
                    {upcomingReminders.map((r) => (
                      <li
                        key={r.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-cell)] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Bell className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" strokeWidth={1.6} />
                          <div className="min-w-0">
                            <p className="font-medium text-[var(--text-primary)] truncate">
                              {r.title}
                            </p>
                            <p className="font-mono-num text-[10px] text-[var(--text-muted)]">
                              {r.dueDate} · {r.dueTime || 'All day'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCompleteReminder(r.id)}
                          aria-label={`Complete reminder ${r.title}`}
                          className="text-[11px] font-medium px-2 py-1 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)] cursor-pointer shrink-0"
                        >
                          Done
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          }

          return (
            <section key={widgetId} className="lg:col-span-4 bujo-card p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Recent Notes
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('notes')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  <span>Open studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              {recentNotes.length === 0 ? (
                <EmptyStateIllustration
                  title="No notes yet"
                  subtitle="Capture ideas, reflections, or meeting notes in a distraction-free editor."
                />
              ) : (
                <ul className="space-y-2">
                  {recentNotes.map((n) => (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => onOpenNote(n.id)}
                        className="w-full flex items-center justify-between gap-2 rounded-xl border border-[var(--border-cell)] px-3 py-2 text-left text-xs hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <NotebookPen className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" strokeWidth={1.6} />
                          <span className="truncate font-medium text-[var(--text-primary)]">
                            {n.title || 'Untitled Note'}
                          </span>
                        </span>
                        <span className="font-mono-num text-[10px] text-[var(--text-muted)] shrink-0">
                          {(n.updatedAt || '').slice(5, 10)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
