import React, { useState } from 'react'
import {
  Bell,
  Calendar,
  Check,
  Copy,
  Flame,
  NotebookPen,
  Play,
  Plus,
  Repeat,
  Tag,
  Trash2,
  X,
} from 'lucide-react'
import { EMOJI_CHOICES, HABIT_COLOR_CHOICES } from '../../constants/palette'
import type { DailyHabit } from '../../types/habit'
import type { NotePage } from '../../types/notes'
import type {
  GoalItem,
  KanbanColumn,
  SubtaskItem,
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskRecurrence,
} from '../../types/goalsTasks'
import { getTodayParts } from '../../utils/calendar'
import { createGtId } from '../../utils/goalsTasksStorage'

interface TaskModalProps {
  initialTask?: TaskItem | null
  defaultDate?: string | null
  defaultGoalId?: string | null
  categories: TaskCategory[]
  kanbanColumns: KanbanColumn[]
  goals: GoalItem[]
  habits: DailyHabit[]
  notes: NotePage[]
  onSave: (task: TaskItem, isNew: boolean) => void
  onDuplicate?: (task: TaskItem) => void
  onDelete?: (taskId: string) => void
  onStartFocus?: (task: TaskItem) => void
  onAddCategory: (cat: TaskCategory) => void
  onCreateLinkedNote?: (taskTitle: string) => string
  onOpenNote?: (pageId: string) => void
  onClose: () => void
}

const WEEKDAY_BTNS = [
  [0, 'Su'],
  [1, 'Mo'],
  [2, 'Tu'],
  [3, 'We'],
  [4, 'Th'],
  [5, 'Fr'],
  [6, 'Sa'],
] as const

export const TaskModal: React.FC<TaskModalProps> = ({
  initialTask,
  defaultDate,
  defaultGoalId,
  categories,
  kanbanColumns,
  goals,
  habits,
  notes,
  onSave,
  onDuplicate,
  onDelete,
  onStartFocus,
  onAddCategory,
  onCreateLinkedNote,
  onOpenNote,
  onClose,
}) => {
  const isNew = !initialTask
  const todayKey = getTodayParts().dateKey

  const [title, setTitle] = useState(initialTask?.title ?? '')
  const [description, setDescription] = useState(initialTask?.description ?? '')
  const [status, setStatus] = useState(initialTask?.status ?? 'todo')
  const [priority, setPriority] = useState<TaskPriority>(
    initialTask?.priority ?? 'medium',
  )
  const [categoryId, setCategoryId] = useState(
    initialTask?.categoryId ?? categories[0]?.id ?? 'tcat-work',
  )
  const [dueDate, setDueDate] = useState(
    initialTask?.dueDate !== undefined ? initialTask.dueDate ?? '' : defaultDate ?? todayKey,
  )
  const [dueTime, setDueTime] = useState(initialTask?.dueTime ?? '')
  const [estimatedPomodoros, setEstimatedPomodoros] = useState(
    initialTask?.estimatedPomodoros ?? 1,
  )
  const [recurrence, setRecurrence] = useState<TaskRecurrence>(
    initialTask?.recurrence ?? 'none',
  )
  const [recurrenceWeekdays, setRecurrenceWeekdays] = useState<number[]>(
    initialTask?.recurrenceWeekdays ?? [1, 3, 5],
  )
  const [recurrenceIntervalDays, setRecurrenceIntervalDays] = useState(
    initialTask?.recurrenceIntervalDays ?? 2,
  )
  const [tags, setTags] = useState<string[]>(initialTask?.tags ?? [])
  const [tagDraft, setTagDraft] = useState('')
  const [notesText, setNotesText] = useState(initialTask?.notes ?? '')
  const [goalId, setGoalId] = useState(
    initialTask?.goalId !== undefined ? initialTask.goalId ?? '' : defaultGoalId ?? '',
  )
  const [linkedHabitId, setLinkedHabitId] = useState(
    initialTask?.linkedHabitId ?? '',
  )
  const [linkedNoteIds, setLinkedNoteIds] = useState<string[]>(
    initialTask?.linkedNoteIds ?? [],
  )
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>(
    initialTask?.subtasks ?? [],
  )
  const [subtaskDraft, setSubtaskDraft] = useState('')
  const [isTopThree, setIsTopThree] = useState(Boolean(initialTask?.isTopThree))
  const [isFrog, setIsFrog] = useState(Boolean(initialTask?.isFrog))
  const [newCatOpen, setNewCatOpen] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatEmoji, setNewCatEmoji] = useState('🚀')
  const [newCatColor, setNewCatColor] = useState(HABIT_COLOR_CHOICES[0])

  const activeHabits = habits.filter((h) => !h.archived && h.name.trim())
  const activeGoals = goals.filter((g) => !g.deletedAt && g.status !== 'archived')
  const availableNotes = notes.filter((n) => !n.deletedAt)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    const nowIso = new Date().toISOString()
    const saved: TaskItem = {
      id: initialTask?.id ?? createGtId('tsk'),
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      categoryId,
      tags,
      dueDate: dueDate || null,
      dueTime: dueTime || null,
      estimatedPomodoros: Math.max(1, estimatedPomodoros),
      completedPomodoros: initialTask?.completedPomodoros ?? 0,
      focusMinutesLogged: initialTask?.focusMinutesLogged ?? 0,
      interruptions: initialTask?.interruptions ?? 0,
      recurrence,
      recurrenceWeekdays: recurrence === 'weekly' ? recurrenceWeekdays : undefined,
      recurrenceIntervalDays:
        recurrence === 'custom' ? Math.max(1, recurrenceIntervalDays) : undefined,
      snoozedUntilIso: initialTask?.snoozedUntilIso ?? null,
      subtasks,
      notes: notesText,
      goalId: goalId || null,
      linkedHabitId: linkedHabitId || null,
      linkedNoteIds,
      isTopThree,
      isFrog,
      archived: initialTask?.archived ?? false,
      deletedAt: initialTask?.deletedAt ?? null,
      completedAt:
        status === 'done'
          ? initialTask?.completedAt ?? nowIso
          : null,
      order: initialTask?.order ?? 0,
      createdAt: initialTask?.createdAt ?? nowIso,
      updatedAt: nowIso,
    }
    onSave(saved, isNew)
    onClose()
  }

  const addSubtask = () => {
    if (!subtaskDraft.trim()) return
    setSubtasks((prev) => [
      ...prev,
      { id: createGtId('sub'), title: subtaskDraft.trim(), done: false },
    ])
    setSubtaskDraft('')
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Create task' : 'Edit task'}
    >
      <form
        onSubmit={handleSubmit}
        className="bujo-card w-full max-w-2xl max-h-[92vh] flex flex-col"
      >
        <div className="bujo-header-strip">
          <span>{isNew ? 'New Task' : 'Edit Task'}</span>
          <div className="flex items-center gap-1.5 tracking-normal normal-case">
            {initialTask && onStartFocus && (
              <button
                type="button"
                onClick={() => {
                  onStartFocus(initialTask)
                  onClose()
                }}
                className="px-2 py-0.5 rounded bg-[var(--title-green)] text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Play className="w-3 h-3" /> Start Focus
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close task dialog"
              className="p-0.5 rounded hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          {/* Title + Flags */}
          <div className="space-y-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to get done?"
              autoFocus
              required
              aria-label="Task title"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-sm font-bold"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description or markdown details..."
              aria-label="Task description"
              className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
            />
            <div className="flex flex-wrap gap-3 pt-0.5">
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={isTopThree}
                  onChange={(e) => setIsTopThree(e.target.checked)}
                />
                <span>🎯 Today’s Top 3</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-amber-600 dark:text-amber-300">
                <input
                  type="checkbox"
                  checked={isFrog}
                  onChange={(e) => setIsFrog(e.target.checked)}
                />
                <Flame className="w-3.5 h-3.5" />
                <span>🐸 Eat the Frog (Hardest Task)</span>
              </label>
            </div>
          </div>

          {/* Core Grid: Priority, Status, Category, Pomodoros */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Priority
              </span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                aria-label="Task priority"
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] font-semibold"
              >
                <option value="low">🟢 Low</option>
                <option value="medium">🔵 Medium</option>
                <option value="high">🟠 High</option>
                <option value="urgent">🔴 Urgent</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Status / Column
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="Task status"
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] font-semibold"
              >
                {kanbanColumns.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.title}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[var(--text-muted)]">
                <span>Project</span>
                <button
                  type="button"
                  onClick={() => setNewCatOpen((v) => !v)}
                  className="text-[var(--title-green)] cursor-pointer"
                >
                  +New
                </button>
              </div>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                aria-label="Task category"
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Est. Pomodoros
              </span>
              <input
                type="number"
                min={1}
                max={20}
                value={estimatedPomodoros}
                onChange={(e) => setEstimatedPomodoros(Number(e.target.value) || 1)}
                aria-label="Estimated pomodoros"
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] font-bold"
              />
            </label>
          </div>

          {newCatOpen && (
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2.5 flex flex-wrap items-center gap-2">
              <select
                value={newCatEmoji}
                onChange={(e) => setNewCatEmoji(e.target.value)}
                className="px-1.5 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)]"
              >
                {EMOJI_CHOICES.slice(0, 12).map((em, i) => (
                  <option key={`${em}-${i}`} value={em}>
                    {em}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name..."
                className="flex-1 px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)]"
              />
              <div className="flex gap-1">
                {HABIT_COLOR_CHOICES.slice(0, 5).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewCatColor(c)}
                    style={{ backgroundColor: c }}
                    className={`w-4 h-4 rounded-full cursor-pointer ${
                      newCatColor === c ? 'ring-2 ring-[var(--text-primary)]' : ''
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!newCatName.trim()) return
                  const cat: TaskCategory = {
                    id: createGtId('tcat'),
                    name: newCatName.trim(),
                    emoji: newCatEmoji,
                    color: newCatColor,
                  }
                  onAddCategory(cat)
                  setCategoryId(cat.id)
                  setNewCatName('')
                  setNewCatOpen(false)
                }}
                className="px-2.5 py-1 rounded bg-[var(--title-green)] text-white font-bold cursor-pointer"
              >
                Add
              </button>
            </div>
          )}

          {/* Schedule & Recurrence */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> Due Date
                </span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] flex items-center gap-1">
                  <Bell className="w-3 h-3" /> Reminder Time
                </span>
                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] flex items-center gap-1">
                  <Repeat className="w-3 h-3" /> Repeat
                </span>
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                  aria-label="Task recurrence"
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
                >
                  <option value="none">No repeat</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly (choose days)</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                  <option value="custom">Custom interval (days)</option>
                </select>
              </label>
            </div>

            {recurrence === 'weekly' && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-[var(--text-muted)] font-semibold mr-1">
                  On:
                </span>
                {WEEKDAY_BTNS.map(([idx, lbl]) => {
                  const active = recurrenceWeekdays.includes(idx)
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setRecurrenceWeekdays((prev) =>
                          prev.includes(idx)
                            ? prev.filter((x) => x !== idx)
                            : [...prev, idx],
                        )
                      }
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                        active
                          ? 'bg-[var(--title-green)] text-white border-[var(--title-green)]'
                          : 'bg-[var(--bg-card)] border-[var(--border-card)]'
                      }`}
                    >
                      {lbl}
                    </button>
                  )
                })}
              </div>
            )}

            {recurrence === 'custom' && (
              <div className="flex items-center gap-2 text-[11px]">
                <span>Repeat every</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={recurrenceIntervalDays}
                  onChange={(e) => setRecurrenceIntervalDays(Number(e.target.value) || 1)}
                  className="w-16 px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-center font-bold"
                />
                <span>days after completion</span>
              </div>
            )}
          </div>

          {/* Subtasks Nested Checklist */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Subtasks ({subtasks.filter((s) => s.done).length}/{subtasks.length})
              </span>
            </div>
            {subtasks.length > 0 && (
              <div className="h-1.5 rounded-full bg-[var(--bg-card)] overflow-hidden">
                <div
                  className="h-full bg-[var(--title-green)] smooth-transition"
                  style={{
                    width: `${Math.round(
                      (subtasks.filter((s) => s.done).length / subtasks.length) * 100,
                    )}%`,
                  }}
                />
              </div>
            )}
            <div className="space-y-1 max-h-36 overflow-y-auto">
              {subtasks.map((st) => (
                <div
                  key={st.id}
                  className="flex items-center gap-2 px-2 py-1 rounded-lg bg-[var(--bg-card)] border border-[var(--border-cell)]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSubtasks((prev) =>
                        prev.map((x) =>
                          x.id === st.id ? { ...x, done: !x.done } : x,
                        ),
                      )
                    }
                    className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                      st.done
                        ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
                        : 'border-[var(--accent-primary)]'
                    }`}
                  >
                    {st.done && <Check className="w-3 h-3" strokeWidth={3} />}
                  </button>
                  <input
                    type="text"
                    value={st.title}
                    onChange={(e) =>
                      setSubtasks((prev) =>
                        prev.map((x) =>
                          x.id === st.id ? { ...x, title: e.target.value } : x,
                        ),
                      )
                    }
                    className={`flex-1 bg-transparent text-xs focus:outline-none ${
                      st.done ? 'line-through opacity-60' : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setSubtasks((prev) => prev.filter((x) => x.id !== st.id))
                    }
                    className="text-rose-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={subtaskDraft}
                onChange={(e) => setSubtaskDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addSubtask()
                  }
                }}
                placeholder="Add subtask step..."
                className="flex-1 px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)]"
              />
              <button
                type="button"
                onClick={addSubtask}
                className="px-2.5 py-1 rounded-lg bg-[var(--header-strip)] text-[var(--header-strip-text)] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Tags & Cross-module Links (Goal, Habit, Notes) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Link Goal
              </span>
              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="">No linked goal</option>
                {activeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.emoji} {g.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Link Habit (auto-complete)
              </span>
              <select
                value={linkedHabitId}
                onChange={(e) => setLinkedHabitId(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="">No linked habit</option>
                {activeHabits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.emoji} {h.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[var(--text-muted)]">
                <span>Link Note</span>
                {onCreateLinkedNote && (
                  <button
                    type="button"
                    onClick={() => {
                      const newPageId = onCreateLinkedNote(title.trim() || 'Task Note')
                      if (newPageId) {
                        setLinkedNoteIds((prev) => [...new Set([...prev, newPageId])])
                      }
                    }}
                    className="text-[var(--title-green)] cursor-pointer"
                  >
                    +New Note
                  </button>
                )}
              </div>
              <select
                value=""
                onChange={(e) => {
                  const id = e.target.value
                  if (id && !linkedNoteIds.includes(id)) {
                    setLinkedNoteIds((prev) => [...prev, id])
                  }
                }}
                className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="">Attach note page...</option>
                {availableNotes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.emoji} {n.title || 'Untitled'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {linkedNoteIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {linkedNoteIds.map((nid) => {
                const pg = availableNotes.find((n) => n.id === nid)
                if (!pg) return null
                return (
                  <span
                    key={nid}
                    className="px-2 py-0.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[11px] font-semibold inline-flex items-center gap-1"
                  >
                    <NotebookPen className="w-3 h-3 text-amber-500" />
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
                      <span>
                        {pg.emoji} {pg.title}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setLinkedNoteIds((prev) => prev.filter((x) => x !== nid))
                      }
                      className="text-rose-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )
              })}
            </div>
          )}

          {/* Tags & Notes */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            {tags.map((tg) => (
              <span
                key={tg}
                className="px-2 py-0.5 rounded-full bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[10px] font-bold inline-flex items-center gap-1"
              >
                #{tg}
                <button
                  type="button"
                  onClick={() => setTags((prev) => prev.filter((x) => x !== tg))}
                  className="cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </span>
            ))}
            <input
              type="text"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && tagDraft.trim()) {
                  e.preventDefault()
                  const clean = tagDraft.trim().replace(/^#/, '').toLowerCase()
                  if (clean && !tags.includes(clean)) setTags((prev) => [...prev, clean])
                  setTagDraft('')
                }
              }}
              placeholder="+ tag (Enter)"
              className="px-2 py-0.5 rounded border border-dashed border-[var(--border-card)] bg-transparent text-[11px] w-28"
            />
          </div>

          <textarea
            rows={2}
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            placeholder="Quick notes, links, or context..."
            className="w-full px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
          />
        </div>

        {/* Footer Actions */}
        <div className="p-3 border-t border-[var(--border-card)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-subtle)]">
          <div className="flex items-center gap-1.5">
            {initialTask && onDuplicate && (
              <button
                type="button"
                onClick={() => {
                  onDuplicate(initialTask)
                  onClose()
                }}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate
              </button>
            )}
            {initialTask && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(initialTask.id)
                  onClose()
                }}
                className="px-2.5 py-1.5 rounded-lg border border-rose-300 bg-[var(--bg-card)] text-rose-600 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-[var(--title-green)] text-white text-xs font-bold cursor-pointer hover:opacity-95"
            >
              {isNew ? 'Create Task' : 'Save Changes'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
