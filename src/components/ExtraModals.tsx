import React, { useMemo, useState } from 'react'
import { Bell, CheckSquare, Keyboard, RotateCcw, Search, Sparkles, Target, Timer, X } from 'lucide-react'
import type { DailyHabit } from '../types/habit'
import type { GoalItem, TaskItem } from '../types/goalsTasks'
import type { NotePage } from '../types/notes'
import type { ReminderItem } from '../types/reminders'
import type { FocusSessionRecord } from '../types/timer'
import { computePageStats } from '../utils/notesStorage'

export interface ToastItem {
  id: string
  message: string
  onUndo?: () => void
}

export const ToastContainer: React.FC<{
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null
  return (
    <div
      className="no-print fixed bottom-20 md:bottom-5 left-4 z-50 flex flex-col gap-2 max-w-sm"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="bujo-card px-3.5 py-2.5 shadow-xl flex items-center justify-between gap-3 text-xs animate-sprout-pop bg-[var(--bg-card)]"
        >
          <span className="font-medium">{t.message}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {t.onUndo && (
              <button
                type="button"
                onClick={() => {
                  t.onUndo?.()
                  onDismiss(t.id)
                }}
                className="px-2 py-0.5 rounded bg-[var(--header-strip)] text-[var(--header-strip-text)] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Undo
              </button>
            )}
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

export const GlobalSearchModal: React.FC<{
  habits: DailyHabit[]
  tasks?: TaskItem[]
  goals?: GoalItem[]
  reminders?: ReminderItem[]
  pages: NotePage[]
  sessions: FocusSessionRecord[]
  onSelectHabit: () => void
  onSelectGoalOrTask?: () => void
  onSelectReminder?: (reminderId: string) => void
  onSelectNote: (pageId: string) => void
  onSelectTimer: () => void
  onClose: () => void
}> = ({
  habits,
  tasks = [],
  goals = [],
  reminders = [],
  pages,
  sessions,
  onSelectHabit,
  onSelectGoalOrTask,
  onSelectReminder,
  onSelectNote,
  onSelectTimer,
  onClose,
}) => {
  const [query, setQuery] = useState('')

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const matchedTasks = tasks
      .filter((t) => !t.deletedAt && !t.archived)
      .filter(
        (t) =>
          !q ||
          t.title.toLowerCase().includes(q) ||
          t.tags.some((tg) => tg.toLowerCase().includes(q)),
      )
      .slice(0, 6)

    const matchedGoals = goals
      .filter((g) => !g.deletedAt && g.status !== 'archived')
      .filter(
        (g) =>
          !q ||
          g.title.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q),
      )
      .slice(0, 4)

    const matchedHabits = habits
      .filter((h) => !h.archived && h.name.trim())
      .filter((h) => !q || h.name.toLowerCase().includes(q))
      .slice(0, 5)

    const matchedNotes = pages
      .filter((p) => !p.deletedAt)
      .filter((p) => {
        if (!q) return true
        const st = computePageStats(p.blocks)
        return (
          p.title.toLowerCase().includes(q) ||
          st.plainText.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
        )
      })
      .slice(0, 6)

    const matchedReminders = reminders
      .filter((r) => !r.deletedAt && !r.archived)
      .filter(
        (r) =>
          !q ||
          r.title.toLowerCase().includes(q) ||
          r.tags.some((tg) => tg.toLowerCase().includes(q)),
      )
      .slice(0, 6)

    const matchedSessions = sessions
      .filter(
        (s) => !q || (s.taskLabel || '').toLowerCase().includes(q),
      )
      .slice(0, 4)

    return { matchedTasks, matchedGoals, matchedReminders, matchedHabits, matchedNotes, matchedSessions }
  }, [query, tasks, goals, reminders, habits, pages, sessions])

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center pt-16 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
    >
      <div className="bujo-card w-full max-w-lg overflow-hidden">
        <div className="px-3 py-2.5 border-b border-[var(--border-card)] flex items-center gap-2">
          <Search className="w-4 h-4 text-[var(--accent-primary)]" />
          <input
            type="text"
            value={query}
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
            }}
            placeholder="Search habits, notes, tags, or focus sessions..."
            aria-label="Global search query"
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close global search"
            className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 max-h-[65vh] overflow-y-auto space-y-3 text-xs">
          {results.matchedTasks.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Tasks
              </div>
              {results.matchedTasks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectGoalOrTask?.()
                    onClose()
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="truncate font-semibold flex items-center gap-1.5">
                    <CheckSquare className="w-3.5 h-3.5 text-[#52B788]" />
                    <span className={t.status === 'done' ? 'line-through opacity-60' : ''}>
                      {t.title}
                    </span>
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {t.dueDate || 'Task'}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedGoals.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Goals
              </div>
              {results.matchedGoals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    onSelectGoalOrTask?.()
                    onClose()
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="truncate font-semibold flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5" style={{ color: g.color }} />
                    {g.emoji} {g.title}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] capitalize">
                    {g.horizon}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedReminders.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Reminders
              </div>
              {results.matchedReminders.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    onSelectReminder?.(r.id)
                    onClose()
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="truncate font-semibold flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-[#E76F51]" />
                    <span className={r.status === 'completed' ? 'line-through opacity-60' : ''}>
                      {r.title}
                    </span>
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {r.dueDate}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedNotes.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Notes
              </div>
              {results.matchedNotes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    onSelectNote(n.id)
                    onClose()
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="truncate font-medium">
                    {n.emoji} {n.title}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    Note
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedHabits.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Habits
              </div>
              {results.matchedHabits.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    onSelectHabit()
                    onClose()
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="truncate font-medium">
                    {h.emoji} {h.name}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    Habit
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedSessions.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Focus Sessions
              </div>
              {results.matchedSessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSelectTimer()
                    onClose()
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="truncate font-medium flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5 text-[var(--title-green)]" />
                    {s.taskLabel || 'Focus session'}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {Math.round(s.durationSec / 60)}m · {s.dateKey}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.matchedNotes.length === 0 &&
            results.matchedHabits.length === 0 &&
            results.matchedSessions.length === 0 && (
              <div className="py-8 text-center text-[var(--text-muted)]">
                <Sparkles className="w-5 h-5 mx-auto mb-1 opacity-60" />
                Nothing matched &ldquo;{query}&rdquo;
              </div>
            )}
        </div>
      </div>
    </div>
  )
}

export const ShortcutsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
    role="dialog"
    aria-modal="true"
    aria-label="Keyboard shortcuts"
  >
    <div className="bujo-card w-full max-w-md overflow-hidden">
      <div className="bujo-header-strip">
        <span className="flex items-center gap-1.5">
          <Keyboard className="w-3.5 h-3.5" />
          Keyboard Shortcuts
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close shortcuts"
          className="p-0.5 rounded hover:opacity-75 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 space-y-2 text-xs">
        {[
          ['Space', 'Start Focus on selected task / Start or Pause Timer'],
          ['R', 'New Reminder'],
          ['Enter / S', 'Complete / Snooze active Reminder alarm'],
          ['N', 'New Task (in Goals & Tasks) / New Note elsewhere'],
          ['G', 'New Goal'],
          ['E / Delete', 'Edit / Delete selected task'],
          ['Ctrl / Cmd + K', 'Open Global Search'],
          ['?', 'Open this Shortcuts cheat sheet'],
          ['Ctrl / Cmd + Z / Y', 'Undo / Redo Habit edits'],
          ['Arrows + Space / S', 'Navigate Habit Grid & toggle Done / Rest day'],
          ['/', 'Slash commands inside any Notes block'],
        ].map(([key, desc]) => (
          <div
            key={key}
            className="flex items-center justify-between gap-3 py-1 border-b border-[var(--border-cell)] last:border-b-0"
          >
            <kbd className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-subtle)] font-mono text-[11px] font-bold shrink-0">
              {key}
            </kbd>
            <span className="text-right text-[var(--text-secondary)]">{desc}</span>
          </div>
        ))}
      </div>
    </div>
  </div>
)
