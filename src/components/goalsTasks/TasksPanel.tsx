import React, { useMemo, useState } from 'react'
import {
  Archive,
  Bell,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Filter,
  Flame,
  FolderKanban,
  Grid2X2,
  List,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Star,
  Tag,
  Trash2,
} from 'lucide-react'
import type {
  GoalItem,
  GoalsTasksStore,
  KanbanColumn,
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskSmartList,
  TasksViewMode,
} from '../../types/goalsTasks'
import type { NotePage } from '../../types/notes'
import { getTodayParts } from '../../utils/calendar'
import {
  addDaysToDateKey,
  createGtId,
  parseQuickTaskInput,
} from '../../utils/goalsTasksStorage'
import { SvgDonut } from '../SvgDonut'

interface TasksPanelProps {
  store: GoalsTasksStore
  notes: NotePage[]
  selectedTaskId: string | null
  onSelectTask: (id: string | null) => void
  onChangeStore: (updater: (prev: GoalsTasksStore) => GoalsTasksStore) => void
  onToggleTaskDone: (task: TaskItem) => void
  onEditTask: (task: TaskItem) => void
  onNewTaskModal: (defaultDate?: string | null) => void
  onStartFocusTask: (task: TaskItem) => void
  onDeleteTask: (taskId: string) => void
  onOpenNote?: (pageId: string) => void
  onNotify: (msg: string, onUndo?: () => void) => void
}

const PRIORITY_STYLE: Record<
  TaskPriority,
  { label: string; bg: string; text: string }
> = {
  urgent: { label: 'Urgent', bg: '#FEE2E2', text: '#B91C1C' },
  high: { label: 'High', bg: '#FFEDD5', text: '#C2410C' },
  medium: { label: 'Med', bg: '#DBEAFE', text: '#1D4ED8' },
  low: { label: 'Low', bg: '#DCFCE7', text: '#15803D' },
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
}

export const TasksPanel: React.FC<TasksPanelProps> = ({
  store,
  notes,
  selectedTaskId,
  onSelectTask,
  onChangeStore,
  onToggleTaskDone,
  onEditTask,
  onNewTaskModal,
  onStartFocusTask,
  onDeleteTask,
  onOpenNote,
  onNotify,
}) => {
  const { dateKey: todayKey } = getTodayParts()

  const [viewMode, setViewMode] = useState<TasksViewMode>(
    store.settings.defaultView || 'today',
  )
  const [smartList, setSmartList] = useState<TaskSmartList>('all')
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')
  const [goalFilter, setGoalFilter] = useState<string>('all')
  const [tagFilter, setTagFilter] = useState<string>('all')
  const [filtersOpen, setFiltersOpen] = useState(false)

  // List grouping & sorting
  const [groupBy, setGroupBy] = useState<
    'none' | 'dueDate' | 'priority' | 'category' | 'status'
  >('none')
  const [sortBy, setSortBy] = useState<
    'order' | 'dueDate' | 'priority' | 'category' | 'createdAt'
  >('order')
  const [listLimit, setListLimit] = useState(40)

  // Calendar sub-mode & cursor
  const [calGranularity, setCalGranularity] = useState<'month' | 'week' | 'day'>(
    'month',
  )
  const [calCursorDate, setCalCursorDate] = useState(todayKey)
  const [timelineDays, setTimelineDays] = useState<7 | 30>(7)

  // Quick-add input & drag states
  const [quickInput, setQuickInput] = useState('')
  const [dragTaskId, setDragTaskId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkTagDraft, setBulkTagDraft] = useState('')
  const [bulkDateDraft, setBulkDateDraft] = useState(todayKey)
  const [newColTitle, setNewColTitle] = useState('')
  const [addingCol, setAddingCol] = useState(false)

  const parsedPreview = useMemo(() => {
    if (!quickInput.trim()) return null
    return parseQuickTaskInput(
      quickInput,
      store.categories,
      store.settings.defaultPriority,
    )
  }, [quickInput, store.categories, store.settings.defaultPriority])

  const allTags = useMemo(() => {
    const s = new Set<string>()
    for (const t of store.tasks) {
      if (!t.deletedAt) for (const tg of t.tags) s.add(tg)
    }
    return [...s].sort()
  }, [store.tasks])

  const liveTasks = useMemo(
    () => store.tasks.filter((t) => !t.deletedAt),
    [store.tasks],
  )

  const overdueTasks = useMemo(
    () =>
      liveTasks.filter(
        (t) => !t.archived && t.status !== 'done' && t.dueDate && t.dueDate < todayKey,
      ),
    [liveTasks, todayKey],
  )

  const todayTasks = useMemo(
    () =>
      liveTasks.filter(
        (t) => !t.archived && (t.dueDate === todayKey || t.isTopThree),
      ),
    [liveTasks, todayKey],
  )

  const frogTask = useMemo(
    () =>
      liveTasks.find((t) => !t.archived && t.status !== 'done' && t.isFrog) ??
      liveTasks.find(
        (t) => !t.archived && t.status !== 'done' && t.priority === 'urgent',
      ) ??
      null,
    [liveTasks],
  )

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase()
    const in7 = addDaysToDateKey(todayKey, 7)

    const matched = liveTasks.filter((t) => {
      if (smartList === 'archive') {
        if (!t.archived) return false
      } else if (t.archived) {
        return false
      }

      if (smartList === 'completed' && t.status !== 'done') return false
      if (smartList === 'today' && t.dueDate !== todayKey) return false
      if (
        smartList === 'overdue' &&
        !(t.status !== 'done' && t.dueDate && t.dueDate < todayKey)
      )
        return false
      if (
        smartList === 'upcoming' &&
        !(t.dueDate && t.dueDate >= todayKey && t.dueDate <= in7)
      )
        return false
      if (
        smartList === 'high' &&
        t.priority !== 'high' &&
        t.priority !== 'urgent'
      )
        return false
      if (smartList === 'nodate' && Boolean(t.dueDate)) return false

      if (catFilter !== 'all' && t.categoryId !== catFilter) return false
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false
      if (goalFilter !== 'all' && t.goalId !== goalFilter) return false
      if (tagFilter !== 'all' && !t.tags.includes(tagFilter)) return false

      if (q) {
        const hay = `${t.title} ${t.description} ${t.tags.join(' ')} ${t.notes}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    return [...matched].sort((a, b) => {
      if (sortBy === 'dueDate') {
        return (a.dueDate || '9999').localeCompare(b.dueDate || '9999')
      }
      if (sortBy === 'priority') {
        return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]
      }
      if (sortBy === 'category') {
        return a.categoryId.localeCompare(b.categoryId)
      }
      if (sortBy === 'createdAt') {
        return b.createdAt.localeCompare(a.createdAt)
      }
      return a.order - b.order
    })
  }, [
    liveTasks,
    smartList,
    todayKey,
    catFilter,
    priorityFilter,
    goalFilter,
    tagFilter,
    search,
    sortBy,
  ])

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!quickInput.trim()) return
    const parsed = parseQuickTaskInput(
      quickInput,
      store.categories,
      store.settings.defaultPriority,
    )
    const nowIso = new Date().toISOString()
    const newTask: TaskItem = {
      id: createGtId('tsk'),
      title: parsed.title,
      description: '',
      status: 'todo',
      priority: parsed.priority,
      categoryId: parsed.categoryId ?? store.categories[0]?.id ?? 'tcat-work',
      tags: parsed.tags,
      dueDate:
        parsed.dueDate ?? (viewMode === 'today' ? todayKey : null),
      dueTime: parsed.dueTime,
      estimatedPomodoros: parsed.estimatedPomodoros,
      completedPomodoros: 0,
      focusMinutesLogged: 0,
      recurrence: parsed.recurrence,
      subtasks: [],
      notes: '',
      isTopThree: false,
      order: store.tasks.length,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    onChangeStore((prev) => ({
      ...prev,
      tasks: [newTask, ...prev.tasks],
    }))
    setQuickInput('')
    onNotify(`Added "${newTask.title}" ✨`)
  }

  const handleRescheduleOverdue = () => {
    if (overdueTasks.length === 0) return
    const snap = store.tasks
    const nowIso = new Date().toISOString()
    onChangeStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        !t.deletedAt && !t.archived && t.status !== 'done' && t.dueDate && t.dueDate < todayKey
          ? { ...t, dueDate: todayKey, updatedAt: nowIso }
          : t,
      ),
    }))
    onNotify(
      `Rescheduled ${overdueTasks.length} overdue task(s) to today`,
      () => onChangeStore((prev) => ({ ...prev, tasks: snap })),
    )
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const runBulkUpdate = (
    fn: (t: TaskItem) => TaskItem,
    label: string,
  ) => {
    const snap = store.tasks
    const setIds = new Set(selectedIds)
    onChangeStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (setIds.has(t.id) ? fn(t) : t)),
    }))
    setSelectedIds([])
    onNotify(label, () => onChangeStore((prev) => ({ ...prev, tasks: snap })))
  }

  const moveTaskToStatus = (taskId: string, nextStatus: string) => {
    const task = store.tasks.find((t) => t.id === taskId)
    if (!task || task.status === nextStatus) return
    if (nextStatus === 'done' || task.status === 'done') {
      onToggleTaskDone(task)
      return
    }
    const nowIso = new Date().toISOString()
    onChangeStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status: nextStatus, updatedAt: nowIso } : t,
      ),
    }))
  }

  const reorderTasks = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) return
    onChangeStore((prev) => {
      const list = [...prev.tasks]
      const sIdx = list.findIndex((t) => t.id === sourceId)
      const tIdx = list.findIndex((t) => t.id === targetId)
      if (sIdx < 0 || tIdx < 0) return prev
      const [moved] = list.splice(sIdx, 1)
      list.splice(tIdx, 0, moved)
      return {
        ...prev,
        tasks: list.map((t, i) => ({ ...t, order: i })),
      }
    })
  }

  const getCategory = (catId: string): TaskCategory =>
    store.categories.find((c) => c.id === catId) ??
    store.categories[0] ?? {
      id: 'tcat-work',
      name: 'General',
      color: '#F29BB5',
      emoji: '📌',
    }

  const getGoal = (goalId?: string | null): GoalItem | null =>
    goalId ? store.goals.find((g) => g.id === goalId && !g.deletedAt) ?? null : null

  const renderTaskCard = (t: TaskItem, compact = false) => {
    const cat = getCategory(t.categoryId)
    const pri = PRIORITY_STYLE[t.priority]
    const goal = getGoal(t.goalId)
    const isDone = t.status === 'done'
    const isOverdue = !isDone && Boolean(t.dueDate && t.dueDate < todayKey)
    const isSelected = selectedIds.includes(t.id)
    const isFocused = selectedTaskId === t.id
    const subDone = t.subtasks.filter((s) => s.done).length
    const linkedNote =
      t.linkedNoteIds && t.linkedNoteIds.length > 0
        ? notes.find((n) => n.id === t.linkedNoteIds![0] && !n.deletedAt)
        : null

    return (
      <div
        key={t.id}
        draggable
        onDragStart={() => setDragTaskId(t.id)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.stopPropagation()
          if (dragTaskId) reorderTasks(dragTaskId, t.id)
          setDragTaskId(null)
        }}
        onClick={() => onSelectTask(t.id)}
        className={`rounded-xl border p-2.5 smooth-transition cursor-pointer ${
          isFocused
            ? 'ring-2 ring-[var(--accent-primary)] border-[var(--accent-primary)]'
            : isOverdue
              ? 'border-rose-400/70 bg-rose-500/5'
              : 'border-[var(--border-card)] bg-[var(--bg-card)] hover:bg-[var(--bg-subtle)]/55'
        } ${isDone ? 'opacity-65' : ''}`}
      >
        <div className="flex items-start gap-2">
          {/* Multi-select bulk checkbox */}
          {!compact && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                toggleSelect(t.id)
              }}
              aria-label={`Select ${t.title}`}
              className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
            >
              {isSelected ? (
                <CheckSquare className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {/* Complete Checkbox */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleTaskDone(t)
            }}
            aria-label={`Toggle ${t.title}`}
            style={{
              borderColor: cat.color,
              backgroundColor: isDone ? cat.color : 'transparent',
            }}
            className="mt-0.5 w-4 h-4 rounded-[5px] border-2 flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-90"
          >
            {isDone && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
          </button>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`text-xs font-bold leading-snug ${
                  isDone ? 'line-through' : ''
                }`}
              >
                {t.isFrog && <span title="Eat the Frog">🐸 </span>}
                {t.title}
              </span>
              <span
                className="px-1.5 py-0.5 rounded-full text-[9px] font-bold"
                style={{ backgroundColor: pri.bg, color: pri.text }}
              >
                {pri.label}
              </span>
              <span
                className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold"
                style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
              >
                {cat.emoji} {cat.name}
              </span>
              {t.recurrence !== 'none' && (
                <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[9px] font-semibold inline-flex items-center gap-0.5 text-[var(--text-muted)]">
                  <Repeat className="w-2.5 h-2.5" />
                  {t.recurrence}
                </span>
              )}
              {t.isTopThree && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[9px] font-bold">
                  🎯 Top 3
                </span>
              )}
            </div>

            {!compact && t.description && (
              <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                {t.description}
              </p>
            )}

            {/* Meta row: due date, subtasks, estimated/actual poms, goal & note link */}
            <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[10px] text-[var(--text-muted)]">
              {t.dueDate && (
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold ${
                    isOverdue ? 'text-rose-500' : ''
                  }`}
                >
                  <CalendarIcon className="w-3 h-3" />
                  {t.dueDate}
                  {t.dueTime ? ` ${t.dueTime}` : ''}
                </span>
              )}
              <span
                className="inline-flex items-center gap-0.5 font-semibold tabular-nums"
                title="Completed vs Estimated Pomodoros"
              >
                <Clock className="w-3 h-3 text-violet-400" />
                {t.completedPomodoros}/{t.estimatedPomodoros} poms
                {t.focusMinutesLogged > 0 ? ` (${t.focusMinutesLogged}m)` : ''}
              </span>
              {t.subtasks.length > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold">
                  ✓ {subDone}/{t.subtasks.length}
                </span>
              )}
              {goal && (
                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] font-semibold">
                  {goal.emoji} {goal.title}
                </span>
              )}
              {t.tags.map((tg) => (
                <span key={tg} className="text-[var(--accent-primary)] font-semibold">
                  #{tg}
                </span>
              ))}
              {linkedNote && onOpenNote && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenNote(linkedNote.id)
                  }}
                  className="text-amber-600 dark:text-amber-300 font-semibold hover:underline cursor-pointer"
                >
                  📝 {linkedNote.title}
                </button>
              )}
            </div>

            {t.subtasks.length > 0 && !compact && (
              <div className="mt-1.5 h-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full bg-[var(--title-green)] smooth-transition"
                  style={{
                    width: `${Math.round((subDone / t.subtasks.length) * 100)}%`,
                  }}
                />
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1 shrink-0">
            {!isDone && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onStartFocusTask(t)
                }}
                title="Start Focus Timer on this task"
                aria-label={`Start Focus on ${t.title}`}
                className="px-2 py-1 rounded-lg bg-[var(--title-green)] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-90 active:scale-95 transition-transform"
              >
                <Play className="w-3 h-3" /> Focus
              </button>
            )}
            {isOverdue && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onChangeStore((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((x) =>
                      x.id === t.id
                        ? {
                            ...x,
                            dueDate: addDaysToDateKey(todayKey, 1),
                            snoozedUntilIso: new Date(Date.now() + 3600_000).toISOString(),
                            updatedAt: new Date().toISOString(),
                          }
                        : x,
                    ),
                  }))
                  onNotify(`Snoozed "${t.title}" to tomorrow`)
                }}
                title="Snooze to tomorrow"
                className="p-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer hover:text-amber-500"
              >
                <Bell className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onEditTask(t)
              }}
              aria-label={`Edit ${t.title}`}
              className="p-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            {!compact && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onChangeStore((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((x) =>
                      x.id === t.id
                        ? {
                            ...x,
                            archived: !x.archived,
                            updatedAt: new Date().toISOString(),
                          }
                        : x,
                    ),
                  }))
                  onNotify(t.archived ? 'Restored from Archive' : 'Task archived')
                }}
                title={t.archived ? 'Unarchive' : 'Archive'}
                className="p-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Today progress calculation
  const todayDoneCount = todayTasks.filter((t) => t.status === 'done').length
  const todayPct =
    todayTasks.length > 0 ? Math.round((todayDoneCount / todayTasks.length) * 100) : 0
  const top3List = liveTasks.filter((t) => !t.archived && t.isTopThree)

  // Calendar grid dates for Month view
  const calDates = useMemo(() => {
    const [cy, cm] = calCursorDate.split('-').map(Number)
    if (calGranularity === 'day') return [calCursorDate]
    if (calGranularity === 'week') {
      const dt = new Date(`${calCursorDate}T12:00:00`)
      const mondayOffset = (dt.getDay() + 6) % 7
      const start = addDaysToDateKey(calCursorDate, -mondayOffset)
      return Array.from({ length: 7 }, (_, i) => addDaysToDateKey(start, i))
    }
    const firstOfMonth = new Date(cy, (cm || 1) - 1, 1, 12, 0, 0)
    const daysInMo = new Date(cy, cm || 1, 0).getDate()
    const lead = (firstOfMonth.getDay() + 6) % 7
    const totalCells = Math.ceil((lead + daysInMo) / 7) * 7
    const startKey = addDaysToDateKey(getTodayParts(firstOfMonth).dateKey, -lead)
    return Array.from({ length: totalCells }, (_, i) => addDaysToDateKey(startKey, i))
  }, [calCursorDate, calGranularity])

  return (
    <div className="space-y-3">
      {/* 1. Natural-Language Quick Add + View Switcher Bar */}
      <div className="bujo-card p-3 space-y-2.5">
        <form onSubmit={handleQuickAdd} className="flex flex-wrap gap-2">
          <div className="flex-1 min-w-[230px] relative">
            <input
              type="text"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder='Quick add: e.g. "Finish report tomorrow 5pm #work !high 3 pomodoros"'
              aria-label="Quick add task"
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-xs font-medium"
            />
            {parsedPreview && (
              <div className="flex flex-wrap items-center gap-1 mt-1.5 text-[10px]">
                <span className="text-[var(--text-muted)] font-semibold">Parsed:</span>
                {parsedPreview.dueDate && (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--header-strip)] text-[var(--header-strip-text)] font-bold">
                    📅 {parsedPreview.dueDate}
                    {parsedPreview.dueTime ? ` ${parsedPreview.dueTime}` : ''}
                  </span>
                )}
                <span
                  className="px-1.5 py-0.5 rounded font-bold"
                  style={{
                    backgroundColor: PRIORITY_STYLE[parsedPreview.priority].bg,
                    color: PRIORITY_STYLE[parsedPreview.priority].text,
                  }}
                >
                  !{parsedPreview.priority}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-600 dark:text-violet-300 font-bold">
                  🍅 {parsedPreview.estimatedPomodoros} pom(s)
                </span>
                {parsedPreview.recurrence !== 'none' && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 font-bold">
                    🔁 {parsedPreview.recurrence}
                  </span>
                )}
                {parsedPreview.tags.map((tg) => (
                  <span key={tg} className="text-[var(--accent-primary)] font-bold">
                    #{tg}
                  </span>
                ))}
              </div>
            )}
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[var(--title-green)] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer hover:opacity-95 shrink-0 h-fit"
          >
            <Plus className="w-3.5 h-3.5" /> Add Task
          </button>
          <button
            type="button"
            onClick={() => onNewTaskModal()}
            className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85 shrink-0 h-fit"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> Full Editor
          </button>
        </form>

        {/* Switchable View Toggle (6 Views) + Smart Lists */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-cell)]">
          <div className="flex flex-wrap items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-xl border border-[var(--border-card)]">
            {(
              [
                ['today', 'Today', Star],
                ['list', 'List', List],
                ['kanban', 'Kanban', FolderKanban],
                ['calendar', 'Calendar', CalendarIcon],
                ['matrix', 'Matrix', Grid2X2],
                ['timeline', 'Timeline', Clock],
              ] as Array<[TasksViewMode, string, React.FC<{ className?: string }>]>
            ).map(([id, label, Icon]) => {
              const active = viewMode === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer smooth-transition active:scale-95 ${
                    active
                      ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] shadow-xs'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="relative">
              <Search className="w-3 h-3 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks..."
                aria-label="Search tasks"
                className="pl-7 pr-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-[11px] w-36 sm:w-44"
              />
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                filtersOpen
                  ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
              }`}
            >
              <Filter className="w-3 h-3" /> Filters
            </button>
          </div>
        </div>

        {/* Smart Lists + Optional Filter Row */}
        <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold">
          {(
            [
              ['all', 'All Active'],
              ['today', `Today`],
              ['upcoming', 'Upcoming 7d'],
              ['overdue', `Overdue (${overdueTasks.length})`],
              ['high', 'High / Urgent'],
              ['nodate', 'No Date'],
              ['completed', 'Completed'],
              ['archive', 'Archive'],
            ] as Array<[TaskSmartList, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSmartList(id)
                if (viewMode === 'today' && id !== 'all' && id !== 'today') {
                  setViewMode('list')
                }
              }}
              className={`px-2 py-1 rounded-full border cursor-pointer smooth-transition ${
                smartList === id
                  ? 'bg-[var(--title-green)] text-white border-[var(--title-green)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-card)] hover:opacity-85'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filtersOpen && (
          <div className="pt-2 border-t border-[var(--border-cell)] space-y-2 text-[11px]">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                aria-label="Filter by category"
                className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="all">All Projects</option>
                {store.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                aria-label="Filter by priority"
                className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="all">All Priorities</option>
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>

              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label="Filter by tag"
                className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="all">All Tags</option>
                {allTags.map((tg) => (
                  <option key={tg} value={tg}>
                    #{tg}
                  </option>
                ))}
              </select>

              <select
                value={goalFilter}
                onChange={(e) => setGoalFilter(e.target.value)}
                aria-label="Filter by goal"
                className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="all">All Goals</option>
                {store.goals
                  .filter((g) => !g.deletedAt)
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.emoji} {g.title}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  Presets:
                </span>
                {store.filterPresets.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => {
                      setCatFilter(pr.categoryId ?? 'all')
                      setPriorityFilter(pr.priority ?? 'all')
                      if (pr.smartList) setSmartList(pr.smartList)
                    }}
                    className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-card)] text-[10px] font-semibold cursor-pointer hover:opacity-85"
                  >
                    {pr.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const name = `${catFilter !== 'all' ? getCategory(catFilter).name : 'Custom'} ${priorityFilter !== 'all' ? priorityFilter : 'View'}`
                    onChangeStore((prev) => ({
                      ...prev,
                      filterPresets: [
                        ...prev.filterPresets,
                        {
                          id: createGtId('pre'),
                          name,
                          categoryId: catFilter === 'all' ? undefined : catFilter,
                          priority: (priorityFilter as TaskPriority) || 'all',
                          smartList,
                        },
                      ],
                    }))
                    onNotify(`Saved filter preset "${name}"`)
                  }}
                  className="px-2 py-0.5 rounded-full border border-dashed border-[var(--border-card)] text-[10px] font-bold text-[var(--title-green)] cursor-pointer"
                >
                  + Save Preset
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCatFilter('all')
                  setPriorityFilter('all')
                  setGoalFilter('all')
                  setTagFilter('all')
                  setSmartList('all')
                  setSearch('')
                }}
                className="text-[10px] font-semibold text-rose-500 cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Overdue Alert Banner */}
      {overdueTasks.length > 0 && viewMode !== 'matrix' && (
        <div className="bujo-card px-3 py-2 flex flex-wrap items-center justify-between gap-2 bg-rose-500/10 border-rose-400/50">
          <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
            ⏰ {overdueTasks.length} overdue task(s) waiting for action
          </span>
          <button
            type="button"
            onClick={handleRescheduleOverdue}
            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-90"
          >
            <RotateCcw className="w-3 h-3" /> Reschedule Overdue to Today
          </button>
        </div>
      )}

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="bujo-card p-2.5 flex flex-wrap items-center justify-between gap-2 bg-[var(--header-strip)]/45 text-xs">
          <span className="font-bold">
            {selectedIds.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                runBulkUpdate(
                  (t) => ({
                    ...t,
                    status: 'done',
                    completedAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  }),
                  `Completed ${selectedIds.length} task(s)`,
                )
              }
              className="px-2 py-1 rounded bg-[var(--title-green)] text-white font-bold cursor-pointer"
            >
              ✓ Complete
            </button>
            <select
              defaultValue=""
              onChange={(e) => {
                const st = e.target.value
                if (!st) return
                runBulkUpdate(
                  (t) => ({ ...t, status: st, updatedAt: new Date().toISOString() }),
                  `Moved ${selectedIds.length} task(s)`,
                )
              }}
              className="px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[11px]"
            >
              <option value="">Move to...</option>
              {store.kanbanColumns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              <input
                type="date"
                value={bulkDateDraft}
                onChange={(e) => setBulkDateDraft(e.target.value)}
                className="px-1.5 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px]"
              />
              <button
                type="button"
                onClick={() =>
                  runBulkUpdate(
                    (t) => ({
                      ...t,
                      dueDate: bulkDateDraft,
                      updatedAt: new Date().toISOString(),
                    }),
                    `Rescheduled ${selectedIds.length} task(s) to ${bulkDateDraft}`,
                  )
                }
                className="px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold cursor-pointer"
              >
                Reschedule
              </button>
            </div>
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={bulkTagDraft}
                onChange={(e) => setBulkTagDraft(e.target.value)}
                placeholder="#tag"
                className="w-16 px-1.5 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px]"
              />
              <button
                type="button"
                onClick={() => {
                  const tg = bulkTagDraft.trim().replace(/^#/, '').toLowerCase()
                  if (!tg) return
                  setBulkTagDraft('')
                  runBulkUpdate(
                    (t) => ({
                      ...t,
                      tags: t.tags.includes(tg) ? t.tags : [...t.tags, tg],
                      updatedAt: new Date().toISOString(),
                    }),
                    `Tagged #${tg}`,
                  )
                }}
                className="px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Tag className="w-3 h-3" /> Tag
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                for (const id of selectedIds) onDeleteTask(id)
                setSelectedIds([])
              }}
              className="px-2 py-1 rounded bg-rose-600 text-white font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <Trash2 className="w-3 h-3" /> Delete
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-1 text-[var(--text-muted)] cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* ===================== VIEW 1: TODAY ===================== */}
      {viewMode === 'today' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          {/* Left: Top 3 + Frog + Progress Ring (4 cols) */}
          <div className="lg:col-span-4 space-y-3">
            <div className="bujo-card">
              <div className="bujo-header-strip">
                <span>Today&apos;s Focus Ring</span>
                <span>{todayDoneCount}/{todayTasks.length}</span>
              </div>
              <div className="p-4 flex items-center gap-4">
                <SvgDonut
                  pct={todayPct}
                  color="#F29BB5"
                  size={74}
                  strokeWidth={7}
                  centerTop={<span className="text-sm font-bold">{todayPct}%</span>}
                  ariaLabel={`Today task progress ${todayPct}%`}
                />
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-sm">
                    {todayTasks.length > 0 && todayDoneCount === todayTasks.length
                      ? '🎉 All Today Tasks Cleared!'
                      : `${todayTasks.length - todayDoneCount} left today`}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Complete your Top 3 first to earn +50 bonus XP today.
                  </p>
                </div>
              </div>
            </div>

            {/* Eat the Frog Highlight */}
            {frogTask && (
              <div className="bujo-card border-amber-400/60">
                <div className="bujo-header-strip">
                  <span className="flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-amber-500" />
                    Eat the Frog
                  </span>
                  <span>Hardest Task</span>
                </div>
                <div className="p-3 space-y-2">
                  <div className="text-xs font-bold">🐸 {frogTask.title}</div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>
                      🍅 {frogTask.completedPomodoros}/{frogTask.estimatedPomodoros} poms
                    </span>
                    <button
                      type="button"
                      onClick={() => onStartFocusTask(frogTask)}
                      className="px-2.5 py-1 rounded-lg bg-[var(--title-green)] text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3" /> Tackle Now
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Today's Top 3 Picker */}
            <div className="bujo-card">
              <div className="bujo-header-strip">
                <span>🎯 Today&apos;s Top 3 Priorities</span>
                <span>{top3List.length}/3</span>
              </div>
              <div className="p-3 space-y-1.5 text-xs">
                {top3List.length === 0 ? (
                  <div className="text-[11px] text-[var(--text-muted)] py-2">
                    Pick up to 3 high-impact tasks below as your non-negotiables today.
                  </div>
                ) : (
                  top3List.slice(0, 3).map((t) => renderTaskCard(t, true))
                )}
                <select
                  value=""
                  onChange={(e) => {
                    const id = e.target.value
                    if (!id) return
                    onChangeStore((prev) => ({
                      ...prev,
                      tasks: prev.tasks.map((t) =>
                        t.id === id
                          ? { ...t, isTopThree: true, updatedAt: new Date().toISOString() }
                          : t,
                      ),
                    }))
                  }}
                  aria-label="Pick Top 3 priority task"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-dashed border-[var(--border-card)] bg-[var(--bg-subtle)] text-[11px]"
                >
                  <option value="">+ Pin task to Top 3...</option>
                  {liveTasks
                    .filter((t) => !t.archived && !t.isTopThree && t.status !== 'done')
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          {/* Right: Due Today & Overdue List (8 cols) */}
          <div className="lg:col-span-8 space-y-3">
            {overdueTasks.length > 0 && (
              <div className="bujo-card">
                <div className="bujo-header-strip">
                  <span>Overdue</span>
                  <span>{overdueTasks.length}</span>
                </div>
                <div className="p-3 space-y-2">
                  {overdueTasks.map((t) => renderTaskCard(t))}
                </div>
              </div>
            )}

            <div className="bujo-card">
              <div className="bujo-header-strip">
                <span>Due Today ({todayKey})</span>
                <span>{todayTasks.length} tasks</span>
              </div>
              <div className="p-3 space-y-2">
                {todayTasks.length === 0 ? (
                  <div className="py-10 text-center space-y-2 text-xs text-[var(--text-muted)]">
                    <div className="text-3xl">🌿</div>
                    <div className="font-bold text-[var(--text-primary)]">
                      Your Today list is crystal clear!
                    </div>
                    <p>Type a quick task above or switch to Upcoming to plan ahead.</p>
                  </div>
                ) : (
                  todayTasks.map((t) => renderTaskCard(t))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== VIEW 2: LIST VIEW ===================== */}
      {viewMode === 'list' && (
        <div className="bujo-card">
          <div className="bujo-header-strip flex-wrap">
            <span>Tasks List ({filteredTasks.length})</span>
            <div className="flex items-center gap-2 tracking-normal normal-case">
              <label className="inline-flex items-center gap-1 text-[10px]">
                Group:
                <select
                  value={groupBy}
                  onChange={(e) =>
                    setGroupBy(e.target.value as typeof groupBy)
                  }
                  className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)]"
                >
                  <option value="none">None</option>
                  <option value="dueDate">Due Date</option>
                  <option value="priority">Priority</option>
                  <option value="category">Project</option>
                  <option value="status">Status</option>
                </select>
              </label>
              <label className="inline-flex items-center gap-1 text-[10px]">
                Sort:
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)]"
                >
                  <option value="order">Manual Order</option>
                  <option value="dueDate">Due Date</option>
                  <option value="priority">Priority</option>
                  <option value="category">Project</option>
                  <option value="createdAt">Created Date</option>
                </select>
              </label>
            </div>
          </div>

          <div className="p-3 space-y-3">
            {filteredTasks.length === 0 ? (
              <div className="py-10 text-center space-y-2 text-xs text-[var(--text-muted)]">
                <div className="text-3xl">✨</div>
                <div className="font-bold text-[var(--text-primary)]">
                  No tasks match this filter
                </div>
                <button
                  type="button"
                  onClick={() => onNewTaskModal()}
                  className="px-3 py-1.5 rounded-lg bg-[var(--title-green)] text-white font-bold cursor-pointer"
                >
                  + Create Task
                </button>
              </div>
            ) : groupBy === 'none' ? (
              <>
                <div className="space-y-2">
                  {filteredTasks.slice(0, listLimit).map((t) => renderTaskCard(t))}
                </div>
                {filteredTasks.length > listLimit && (
                  <button
                    type="button"
                    onClick={() => setListLimit((l) => l + 40)}
                    className="w-full py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold cursor-pointer"
                  >
                    Show more ({filteredTasks.length - listLimit} remaining)
                  </button>
                )}
              </>
            ) : (
              (() => {
                const groups = new Map<string, TaskItem[]>()
                for (const t of filteredTasks) {
                  let gk = 'Other'
                  if (groupBy === 'dueDate') gk = t.dueDate || 'No Due Date'
                  else if (groupBy === 'priority') gk = PRIORITY_STYLE[t.priority].label
                  else if (groupBy === 'category') gk = `${getCategory(t.categoryId).emoji} ${getCategory(t.categoryId).name}`
                  else if (groupBy === 'status')
                    gk =
                      store.kanbanColumns.find((c) => c.id === t.status)?.title ||
                      t.status
                  const arr = groups.get(gk) ?? []
                  arr.push(t)
                  groups.set(gk, arr)
                }
                return [...groups.entries()].map(([gName, items]) => (
                  <div key={gName} className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] px-1 flex items-center justify-between">
                      <span>{gName}</span>
                      <span>{items.length}</span>
                    </div>
                    <div className="space-y-2">{items.map((t) => renderTaskCard(t))}</div>
                  </div>
                ))
              })()
            )}
          </div>
        </div>
      )}

      {/* ===================== VIEW 3: KANBAN BOARD ===================== */}
      {viewMode === 'kanban' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-[var(--text-muted)]">
              Drag tasks between columns cleanly
            </span>
            {addingCol ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newColTitle}
                  onChange={(e) => setNewColTitle(e.target.value)}
                  placeholder="Column name..."
                  className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newColTitle.trim()) return
                    const col: KanbanColumn = {
                      id: createGtId('col'),
                      title: newColTitle.trim(),
                      color: '#9B8AE6',
                    }
                    onChangeStore((prev) => ({
                      ...prev,
                      kanbanColumns: [...prev.kanbanColumns, col],
                    }))
                    setNewColTitle('')
                    setAddingCol(false)
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[var(--title-green)] text-white text-xs font-bold cursor-pointer"
                >
                  Add
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingCol(true)}
                className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-bold cursor-pointer"
              >
                + Custom Column
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-4 gap-3 items-start">
            {store.kanbanColumns.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col.id)
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragTaskId) moveTaskToStatus(dragTaskId, col.id)
                    setDragTaskId(null)
                  }}
                  className="bujo-card min-h-[260px] flex flex-col"
                >
                  <div
                    className="bujo-header-strip"
                    style={{ borderBottomColor: col.color }}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: col.color }}
                      />
                      {col.title}
                    </span>
                    <span>{colTasks.length}</span>
                  </div>
                  <div className="p-2.5 space-y-2 flex-1">
                    {colTasks.map((t) => renderTaskCard(t, true))}
                    {colTasks.length === 0 && (
                      <div className="py-10 text-center text-[11px] text-[var(--text-muted)] border border-dashed border-[var(--border-card)] rounded-xl">
                        Drop tasks here
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* ===================== VIEW 4: CALENDAR VIEW ===================== */}
      {viewMode === 'calendar' && (
        <div className="bujo-card">
          <div className="bujo-header-strip flex-wrap">
            <div className="flex items-center gap-1.5 tracking-normal normal-case">
              <button
                type="button"
                onClick={() =>
                  setCalCursorDate((d) =>
                    addDaysToDateKey(
                      d,
                      calGranularity === 'day'
                        ? -1
                        : calGranularity === 'week'
                          ? -7
                          : -30,
                    ),
                  )
                }
                className="p-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-bold">{calCursorDate}</span>
              <button
                type="button"
                onClick={() =>
                  setCalCursorDate((d) =>
                    addDaysToDateKey(
                      d,
                      calGranularity === 'day'
                        ? 1
                        : calGranularity === 'week'
                          ? 7
                          : 30,
                    ),
                  )
                }
                className="p-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCalCursorDate(todayKey)}
                className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-bold cursor-pointer"
              >
                Today
              </button>
            </div>

            <div className="flex items-center gap-1 tracking-normal normal-case">
              {(['month', 'week', 'day'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setCalGranularity(g)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize cursor-pointer ${
                    calGranularity === g
                      ? 'bg-[var(--title-green)] text-white'
                      : 'bg-[var(--bg-card)] border border-[var(--border-card)]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3">
            {calGranularity !== 'day' && (
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[var(--text-muted)] mb-1">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>
            )}

            <div
              className={`grid gap-1.5 ${
                calGranularity === 'day' ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-7'
              }`}
            >
              {calDates.map((dk) => {
                const dayTasks = liveTasks.filter(
                  (t) => !t.archived && t.dueDate === dk,
                )
                const dayGoals = store.goals.filter(
                  (g) => !g.deletedAt && g.endDate === dk,
                )
                const isToday = dk === todayKey
                return (
                  <div
                    key={dk}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (!dragTaskId) return
                      onChangeStore((prev) => ({
                        ...prev,
                        tasks: prev.tasks.map((t) =>
                          t.id === dragTaskId
                            ? { ...t, dueDate: dk, updatedAt: new Date().toISOString() }
                            : t,
                        ),
                      }))
                      onNotify(`Rescheduled task to ${dk}`)
                      setDragTaskId(null)
                    }}
                    className={`rounded-xl border p-1.5 min-h-[86px] flex flex-col gap-1 ${
                      isToday
                        ? 'border-[var(--accent-primary)] bg-[var(--header-strip)]/35'
                        : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span>{dk.slice(5)}</span>
                      <button
                        type="button"
                        onClick={() => onNewTaskModal(dk)}
                        title={`Add task on ${dk}`}
                        className="text-[var(--text-muted)] hover:text-[var(--title-green)] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    {dayGoals.map((g) => (
                      <div
                        key={g.id}
                        className="px-1.5 py-0.5 rounded text-[9px] font-bold text-white truncate"
                        style={{ backgroundColor: g.color }}
                        title={`Goal deadline: ${g.title}`}
                      >
                        🎯 {g.title}
                      </div>
                    ))}
                    {dayTasks.map((t) => (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={() => setDragTaskId(t.id)}
                        onClick={() => onEditTask(t)}
                        className={`px-1.5 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[9.5px] font-semibold truncate cursor-pointer ${
                          t.status === 'done' ? 'line-through opacity-55' : ''
                        }`}
                      >
                        {t.status === 'done' ? '✓ ' : ''}
                        {t.title}
                      </div>
                    ))}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================== VIEW 5: EISENHOWER MATRIX ===================== */}
      {viewMode === 'matrix' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(
            [
              {
                id: 'do',
                title: '1. Do First (Urgent & Important)',
                color: '#E11D48',
                match: (t: TaskItem) => t.priority === 'urgent',
                applyDrop: (): Partial<TaskItem> => ({ priority: 'urgent' }),
              },
              {
                id: 'schedule',
                title: '2. Schedule (Important, Less Urgent)',
                color: '#F4A261',
                match: (t: TaskItem) => t.priority === 'high',
                applyDrop: (): Partial<TaskItem> => ({ priority: 'high' }),
              },
              {
                id: 'delegate',
                title: '3. Quick / Delegate (Urgent, Routine)',
                color: '#6FA8DC',
                match: (t: TaskItem) => t.priority === 'medium',
                applyDrop: (): Partial<TaskItem> => ({ priority: 'medium' }),
              },
              {
                id: 'eliminate',
                title: '4. Later / Simplify (Low Priority)',
                color: '#52B788',
                match: (t: TaskItem) => t.priority === 'low',
                applyDrop: (): Partial<TaskItem> => ({ priority: 'low' }),
              },
            ] as const
          ).map((q) => {
            const qTasks = filteredTasks.filter(
              (t) => t.status !== 'done' && q.match(t),
            )
            return (
              <div
                key={q.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!dragTaskId) return
                  const patch = q.applyDrop()
                  onChangeStore((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((t) =>
                      t.id === dragTaskId
                        ? { ...t, ...patch, updatedAt: new Date().toISOString() }
                        : t,
                    ),
                  }))
                  setDragTaskId(null)
                }}
                className="bujo-card min-h-[210px] flex flex-col"
              >
                <div
                  className="bujo-header-strip"
                  style={{ borderBottomColor: q.color }}
                >
                  <span>{q.title}</span>
                  <span>{qTasks.length}</span>
                </div>
                <div className="p-2.5 space-y-2 flex-1">
                  {qTasks.length === 0 ? (
                    <div className="py-8 text-center text-[11px] text-[var(--text-muted)]">
                      Drag tasks here to reprioritize
                    </div>
                  ) : (
                    qTasks.map((t) => renderTaskCard(t, true))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ===================== VIEW 6: TIMELINE / UPCOMING ===================== */}
      {viewMode === 'timeline' && (
        <div className="bujo-card">
          <div className="bujo-header-strip">
            <span>Upcoming Timeline</span>
            <div className="flex items-center gap-1 tracking-normal normal-case">
              <button
                type="button"
                onClick={() => setTimelineDays(7)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  timelineDays === 7
                    ? 'bg-[var(--title-green)] text-white'
                    : 'bg-[var(--bg-card)] border border-[var(--border-card)]'
                }`}
              >
                Next 7 Days
              </button>
              <button
                type="button"
                onClick={() => setTimelineDays(30)}
                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                  timelineDays === 30
                    ? 'bg-[var(--title-green)] text-white'
                    : 'bg-[var(--bg-card)] border border-[var(--border-card)]'
                }`}
              >
                Next 30 Days
              </button>
            </div>
          </div>

          <div className="p-3 space-y-3 max-h-[560px] overflow-y-auto">
            {Array.from({ length: timelineDays }, (_, i) => {
              const dk = addDaysToDateKey(todayKey, i)
              const dayList = liveTasks.filter(
                (t) => !t.archived && t.dueDate === dk,
              )
              const dt = new Date(`${dk}T12:00:00`)
              const dayLabel =
                i === 0
                  ? 'Today'
                  : i === 1
                    ? 'Tomorrow'
                    : dt.toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })
              return (
                <div
                  key={dk}
                  className="border-l-2 border-[var(--accent-primary)] pl-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>
                      {dayLabel}{' '}
                      <span className="text-[10px] font-normal text-[var(--text-muted)]">
                        ({dk})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => onNewTaskModal(dk)}
                      className="text-[10px] text-[var(--title-green)] cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>
                  {dayList.length === 0 ? (
                    <div className="text-[10px] text-[var(--text-muted)]">
                      No scheduled tasks
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {dayList.map((t) => renderTaskCard(t, true))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
