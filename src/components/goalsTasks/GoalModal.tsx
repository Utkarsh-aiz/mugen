import React, { useState } from 'react'
import { Check, NotebookPen, Plus, Trash2, X } from 'lucide-react'
import { EMOJI_CHOICES, HABIT_COLOR_CHOICES } from '../../constants/palette'
import type { DailyHabit } from '../../types/habit'
import type { NotePage } from '../../types/notes'
import type {
  GoalHorizon,
  GoalItem,
  GoalMeasureType,
  GoalMilestone,
  GoalStatus,
  TaskPriority,
} from '../../types/goalsTasks'
import type { FocusCategory } from '../../types/timer'
import { getTodayParts } from '../../utils/calendar'
import { addDaysToDateKey, createGtId } from '../../utils/goalsTasksStorage'

interface GoalModalProps {
  initialGoal?: GoalItem | null
  allGoals: GoalItem[]
  habits: DailyHabit[]
  focusCategories: FocusCategory[]
  notes: NotePage[]
  onSave: (goal: GoalItem, isNew: boolean) => void
  onDelete?: (goalId: string) => void
  onCreateLinkedNote?: (title: string) => string
  onOpenNote?: (pageId: string) => void
  onClose: () => void
}

const GOAL_CATEGORIES = [
  'Health',
  'Career',
  'Learning',
  'Finance',
  'Personal',
  'Creative',
]

export const GoalModal: React.FC<GoalModalProps> = ({
  initialGoal,
  allGoals,
  habits,
  focusCategories,
  notes,
  onSave,
  onDelete,
  onCreateLinkedNote,
  onOpenNote,
  onClose,
}) => {
  const isNew = !initialGoal
  const { dateKey: todayKey } = getTodayParts()

  const [title, setTitle] = useState(initialGoal?.title ?? '')
  const [emoji, setEmoji] = useState(initialGoal?.emoji ?? '🎯')
  const [color, setColor] = useState(initialGoal?.color ?? '#9B8AE6')
  const [whyMatters, setWhyMatters] = useState(initialGoal?.whyMatters ?? '')
  const [horizon, setHorizon] = useState<GoalHorizon>(
    initialGoal?.horizon ?? 'monthly',
  )
  const [category, setCategory] = useState(initialGoal?.category ?? 'Career')
  const [startDate, setStartDate] = useState(initialGoal?.startDate ?? todayKey)
  const [endDate, setEndDate] = useState(
    initialGoal?.endDate ?? addDaysToDateKey(todayKey, 30),
  )
  const [priority, setPriority] = useState<TaskPriority>(
    initialGoal?.priority ?? 'high',
  )
  const [status, setStatus] = useState<GoalStatus>(
    initialGoal?.status ?? 'active',
  )
  const [parentGoalId, setParentGoalId] = useState(
    initialGoal?.parentGoalId ?? '',
  )
  const [measureType, setMeasureType] = useState<GoalMeasureType>(
    initialGoal?.measureType ?? 'numeric',
  )
  const [targetValue, setTargetValue] = useState(initialGoal?.targetValue ?? 10)
  const [currentValue, setCurrentValue] = useState(initialGoal?.currentValue ?? 0)
  const [unitLabel, setUnitLabel] = useState(initialGoal?.unitLabel ?? 'steps')
  const [focusCategoryId, setFocusCategoryId] = useState(
    initialGoal?.focusCategoryId ?? focusCategories[0]?.id ?? '',
  )
  const [linkedHabitId, setLinkedHabitId] = useState(
    initialGoal?.linkedHabitId ?? '',
  )
  const [linkedNoteIds, setLinkedNoteIds] = useState<string[]>(
    initialGoal?.linkedNoteIds ?? [],
  )
  const [milestones, setMilestones] = useState<GoalMilestone[]>(
    initialGoal?.milestones ?? [],
  )
  const [msDraftTitle, setMsDraftTitle] = useState('')
  const [msDraftDate, setMsDraftDate] = useState(endDate)

  const parentCandidates = allGoals.filter(
    (g) => !g.deletedAt && g.id !== initialGoal?.id,
  )
  const activeHabits = habits.filter((h) => !h.archived && h.name.trim())
  const availableNotes = notes.filter((n) => !n.deletedAt)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const nowIso = new Date().toISOString()
    const goal: GoalItem = {
      id: initialGoal?.id ?? createGtId('goal'),
      title: title.trim(),
      emoji,
      color,
      whyMatters: whyMatters.trim(),
      horizon,
      category,
      startDate,
      endDate,
      priority,
      status,
      parentGoalId: parentGoalId || null,
      measureType,
      targetValue: Math.max(1, targetValue),
      currentValue: Math.max(0, currentValue),
      unitLabel: unitLabel.trim() || 'units',
      focusCategoryId: measureType === 'focus' ? focusCategoryId || null : null,
      linkedHabitId: measureType === 'habit' ? linkedHabitId || null : null,
      linkedNoteIds,
      milestones,
      checkIns: initialGoal?.checkIns ?? [],
      completedAt:
        status === 'completed'
          ? initialGoal?.completedAt ?? nowIso
          : null,
      deletedAt: initialGoal?.deletedAt ?? null,
      createdAt: initialGoal?.createdAt ?? nowIso,
      updatedAt: nowIso,
    }
    onSave(goal, isNew)
    onClose()
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Create goal' : 'Edit goal'}
    >
      <form
        onSubmit={handleSubmit}
        className="bujo-card w-full max-w-2xl max-h-[92vh] flex flex-col"
      >
        <div className="bujo-header-strip">
          <span>{isNew ? 'New Goal' : 'Edit Goal'}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close goal modal"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          {/* Emoji + Title + Color */}
          <div className="flex flex-wrap gap-2 items-center">
            <select
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              aria-label="Goal emoji"
              className="px-2 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-base"
            >
              {['🎯', '🚀', '📚', '💪', '💰', '🧘', '🌱', '⚡', '🏆', ...EMOJI_CHOICES.slice(0, 8)].map(
                (em, i) => (
                  <option key={`${em}-${i}`} value={em}>
                    {em}
                  </option>
                ),
              )}
            </select>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Goal title (e.g., Launch v2, Run 100 km)..."
              autoFocus
              required
              aria-label="Goal title"
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm font-bold"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] mr-1">
              Color:
            </span>
            {HABIT_COLOR_CHOICES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                style={{ backgroundColor: c }}
                className={`w-5 h-5 rounded-full cursor-pointer ${
                  color === c ? 'ring-2 ring-[var(--text-primary)]' : ''
                }`}
              />
            ))}
          </div>

          <textarea
            rows={2}
            value={whyMatters}
            onChange={(e) => setWhyMatters(e.target.value)}
            placeholder="Why this matters — your core motivation..."
            className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
          />

          {/* Horizon, Category, Priority, Status */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Horizon
              </span>
              <select
                value={horizon}
                onChange={(e) => setHorizon(e.target.value as GoalHorizon)}
                aria-label="Goal horizon"
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] font-semibold"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="life">Life Goal</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Category
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Goal category"
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Priority
              </span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Status
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as GoalStatus)}
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
                <option value="failed">Failed / Dropped</option>
                <option value="archived">Archived</option>
              </select>
            </label>
          </div>

          {/* Dates + Parent Goal Hierarchy */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Start Date
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Target End Date
              </span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Parent Goal (Cascade Rollup)
              </span>
              <select
                value={parentGoalId}
                onChange={(e) => setParentGoalId(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="">Top-level goal</option>
                {parentCandidates.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.emoji} {p.title} ({p.horizon})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Measurement Config */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Measurement &amp; Target
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Target Type</span>
                <select
                  value={measureType}
                  onChange={(e) => setMeasureType(e.target.value as GoalMeasureType)}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
                >
                  <option value="numeric">Numeric (books, ₹, km)</option>
                  <option value="tasks">Task-based (linked tasks)</option>
                  <option value="focus">Focus Time (hours)</option>
                  <option value="habit">Habit-based (days)</option>
                  <option value="yesno">Simple Yes / No</option>
                </select>
              </label>

              {measureType !== 'yesno' && (
                <>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[var(--text-muted)]">Current</span>
                    <input
                      type="number"
                      value={currentValue}
                      onChange={(e) => setCurrentValue(Number(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] font-bold"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[var(--text-muted)]">Target</span>
                    <input
                      type="number"
                      min={1}
                      value={targetValue}
                      onChange={(e) => setTargetValue(Number(e.target.value) || 1)}
                      className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] font-bold"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-[var(--text-muted)]">Unit</span>
                    <input
                      type="text"
                      value={unitLabel}
                      onChange={(e) => setUnitLabel(e.target.value)}
                      placeholder="books / km / hours"
                      className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
                    />
                  </label>
                </>
              )}
            </div>

            {measureType === 'focus' && (
              <label className="block space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">
                  Track Focus Sessions from Category (in addition to linked tasks):
                </span>
                <select
                  value={focusCategoryId}
                  onChange={(e) => setFocusCategoryId(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
                >
                  <option value="">Only directly linked tasks/goal</option>
                  {focusCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji} {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {measureType === 'habit' && (
              <label className="block space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">
                  Linked Monthly Habit:
                </span>
                <select
                  value={linkedHabitId}
                  onChange={(e) => setLinkedHabitId(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
                >
                  <option value="">Select habit...</option>
                  {activeHabits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.emoji} {h.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {/* Milestones Path Builder */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Milestones Roadmap ({milestones.filter((m) => m.done).length}/{milestones.length})
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {milestones.map((ms) => (
                <div
                  key={ms.id}
                  className="flex items-center gap-2 px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-cell)]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setMilestones((prev) =>
                        prev.map((m) => (m.id === ms.id ? { ...m, done: !m.done } : m)),
                      )
                    }
                    className={`w-4 h-4 rounded-full border flex items-center justify-center cursor-pointer ${
                      ms.done
                        ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
                        : 'border-[var(--accent-primary)]'
                    }`}
                  >
                    {ms.done && <Check className="w-3 h-3" strokeWidth={3} />}
                  </button>
                  <span className={`flex-1 ${ms.done ? 'line-through opacity-60' : ''}`}>
                    {ms.title}
                  </span>
                  {ms.dueDate && (
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {ms.dueDate}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setMilestones((prev) => prev.filter((m) => m.id !== ms.id))
                    }
                    className="text-rose-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <input
                type="text"
                value={msDraftTitle}
                onChange={(e) => setMsDraftTitle(e.target.value)}
                placeholder="Milestone step..."
                className="flex-1 min-w-[140px] px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
              />
              <input
                type="date"
                value={msDraftDate}
                onChange={(e) => setMsDraftDate(e.target.value)}
                className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!msDraftTitle.trim()) return
                  setMilestones((prev) => [
                    ...prev,
                    {
                      id: createGtId('ms'),
                      title: msDraftTitle.trim(),
                      dueDate: msDraftDate || null,
                      done: false,
                    },
                  ])
                  setMsDraftTitle('')
                }}
                className="px-2.5 py-1 rounded-lg bg-[var(--header-strip)] text-[var(--header-strip-text)] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Linked Notes */}
          <div className="flex flex-wrap items-center gap-2">
            <NotebookPen className="w-3.5 h-3.5 text-amber-500" />
            <select
              value=""
              onChange={(e) => {
                const nid = e.target.value
                if (nid && !linkedNoteIds.includes(nid)) {
                  setLinkedNoteIds((prev) => [...prev, nid])
                }
              }}
              className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-[11px]"
            >
              <option value="">Link note page...</option>
              {availableNotes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.emoji} {n.title || 'Untitled'}
                </option>
              ))}
            </select>
            {onCreateLinkedNote && (
              <button
                type="button"
                onClick={() => {
                  const nid = onCreateLinkedNote(title.trim() || 'Goal Journal')
                  if (nid) setLinkedNoteIds((prev) => [...new Set([...prev, nid])])
                }}
                className="text-[11px] font-bold text-[var(--title-green)] cursor-pointer"
              >
                + Create Linked Note
              </button>
            )}
            {linkedNoteIds.map((nid) => {
              const pg = availableNotes.find((n) => n.id === nid)
              if (!pg) return null
              return (
                <span
                  key={nid}
                  className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-card)] text-[10px] font-semibold inline-flex items-center gap-1"
                >
                  {onOpenNote ? (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenNote(pg.id)
                        onClose()
                      }}
                      className="hover:underline cursor-pointer"
                    >
                      {pg.emoji} {pg.title}
                    </button>
                  ) : (
                    pg.title
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setLinkedNoteIds((prev) => prev.filter((x) => x !== nid))
                    }
                    className="text-rose-500 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              )
            })}
          </div>
        </div>

        <div className="p-3 border-t border-[var(--border-card)] flex items-center justify-between gap-2 bg-[var(--bg-subtle)]">
          {initialGoal && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete(initialGoal.id)
                onClose()
              }}
              className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-600 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[var(--title-green)] text-white font-bold cursor-pointer"
            >
              {isNew ? 'Create Goal' : 'Save Goal'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
