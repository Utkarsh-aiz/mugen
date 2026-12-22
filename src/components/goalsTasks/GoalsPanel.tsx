import React, { useMemo, useState } from 'react'
import {
  Check,
  Edit3,
  GitBranch,
  LayoutGrid,
  NotebookPen,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Sun,
  Trophy,
} from 'lucide-react'
import type {
  GoalHorizon,
  GoalItem,
  GoalsTasksStore,
  TaskItem,
} from '../../types/goalsTasks'
import type { NotePage } from '../../types/notes'
import type { ComputedGoalProgress } from '../../utils/goalsTasksStats'
import { getTodayParts } from '../../utils/calendar'
import {
  GOAL_TEMPLATES,
  addDaysToDateKey,
  createGtId,
  type GoalTemplate,
} from '../../utils/goalsTasksStorage'
import { SvgDonut } from '../SvgDonut'

interface GoalsPanelProps {
  store: GoalsTasksStore
  goalProgressMap: Record<string, ComputedGoalProgress>
  notes: NotePage[]
  onChangeStore: (updater: (prev: GoalsTasksStore) => GoalsTasksStore) => void
  onNewGoalModal: () => void
  onEditGoalModal: (goal: GoalItem) => void
  onStartFocusGoal: (goal: GoalItem) => void
  onOpenPlanMyDay: () => void
  onOpenReview: (horizon: 'daily' | 'weekly' | 'monthly' | 'yearly') => void
  onOpenNote?: (pageId: string) => void
  onGoalCompletedCelebration: (goal: GoalItem) => void
  onNotify: (msg: string, onUndo?: () => void) => void
}

const PACE_BADGE: Record<
  ComputedGoalProgress['paceStatus'],
  { label: string; cls: string }
> = {
  completed: {
    label: '🏆 Completed',
    cls: 'bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)]',
  },
  ahead: {
    label: '🚀 Ahead',
    cls: 'bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)]',
  },
  on_track: {
    label: '🌱 On track',
    cls: 'bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)]',
  },
  behind: {
    label: '⏳ Behind',
    cls: 'bg-[var(--badge-behind-bg)] text-[var(--badge-behind-text)]',
  },
}

export const GoalsPanel: React.FC<GoalsPanelProps> = ({
  store,
  goalProgressMap,
  notes,
  onChangeStore,
  onNewGoalModal,
  onEditGoalModal,
  onStartFocusGoal,
  onOpenPlanMyDay,
  onOpenReview,
  onOpenNote,
  onGoalCompletedCelebration,
  onNotify,
}) => {
  const { dateKey: todayKey } = getTodayParts()
  const [horizonFilter, setHorizonFilter] = useState<'all' | GoalHorizon>('all')
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'completed'>(
    'active',
  )
  const [viewKind, setViewKind] = useState<'cards' | 'tree'>('cards')
  const [showTemplates, setShowTemplates] = useState(false)

  const expiredCarryOverGoals = useMemo(
    () =>
      store.goals.filter(
        (g) =>
          !g.deletedAt &&
          g.status === 'active' &&
          (g.horizon === 'daily' || g.horizon === 'weekly') &&
          g.endDate < todayKey,
      ),
    [store.goals, todayKey],
  )

  const filteredGoals = useMemo(
    () =>
      store.goals.filter((g) => {
        if (g.deletedAt) return false
        if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false
        if (statusFilter === 'active' && g.status !== 'active' && g.status !== 'paused')
          return false
        if (statusFilter === 'completed' && g.status !== 'completed') return false
        return true
      }),
    [store.goals, horizonFilter, statusFilter],
  )

  const adoptTemplate = (tpl: GoalTemplate) => {
    const nowIso = new Date().toISOString()
    const goal: GoalItem = {
      id: createGtId('goal'),
      title: tpl.title,
      emoji: tpl.emoji,
      color: tpl.color,
      whyMatters: tpl.whyMatters,
      horizon: tpl.horizon,
      category: tpl.category,
      startDate: todayKey,
      endDate: addDaysToDateKey(todayKey, tpl.durationDays),
      priority: 'high',
      status: 'active',
      parentGoalId: null,
      measureType: tpl.measureType,
      targetValue: tpl.targetValue,
      currentValue: 0,
      unitLabel: tpl.unitLabel,
      milestones: tpl.milestones.map((mTitle, idx) => ({
        id: createGtId('ms'),
        title: mTitle,
        dueDate: addDaysToDateKey(
          todayKey,
          Math.round(((idx + 1) / tpl.milestones.length) * tpl.durationDays),
        ),
        done: false,
      })),
      checkIns: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    onChangeStore((prev) => ({ ...prev, goals: [goal, ...prev.goals] }))
    setShowTemplates(false)
    onNotify(`Adopted goal "${tpl.title}"! 🚀`)
  }

  const updateNumericGoal = (goal: GoalItem, delta: number) => {
    const nextVal = Math.max(0, goal.currentValue + delta)
    const nowIso = new Date().toISOString()
    const hitTarget = nextVal >= goal.targetValue && goal.status !== 'completed'
    const updatedGoal: GoalItem = {
      ...goal,
      currentValue: nextVal,
      status: hitTarget ? 'completed' : goal.status,
      completedAt: hitTarget ? nowIso : goal.completedAt,
      checkIns: [
        ...goal.checkIns,
        {
          id: createGtId('ci'),
          dateKey: todayKey,
          progressPct: Math.min(100, Math.round((nextVal / Math.max(1, goal.targetValue)) * 100)),
          delta,
        },
      ],
      updatedAt: nowIso,
    }
    onChangeStore((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === goal.id ? updatedGoal : g)),
    }))
    if (hitTarget) onGoalCompletedCelebration(updatedGoal)
  }

  const toggleMilestone = (goal: GoalItem, msId: string) => {
    const nowIso = new Date().toISOString()
    const nextMs = goal.milestones.map((m) =>
      m.id === msId ? { ...m, done: !m.done } : m,
    )
    onChangeStore((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goal.id ? { ...g, milestones: nextMs, updatedAt: nowIso } : g,
      ),
    }))
  }

  const renderGoalCard = (g: GoalItem, depth = 0) => {
    const prog = goalProgressMap[g.id] ?? {
      goalId: g.id,
      current: g.currentValue,
      target: g.targetValue,
      pct: 0,
      expectedPct: 0,
      daysLeft: 0,
      paceStatus: 'on_track',
      projectedFinishDate: null,
      childGoalCount: 0,
      linkedTaskCount: 0,
      linkedTaskDoneCount: 0,
    }
    const pace = PACE_BADGE[prog.paceStatus]
    const linkedTasks = store.tasks.filter(
      (t) => !t.deletedAt && !t.archived && t.goalId === g.id,
    )
    const linkedNote =
      g.linkedNoteIds && g.linkedNoteIds.length > 0
        ? notes.find((n) => n.id === g.linkedNoteIds![0] && !n.deletedAt)
        : null

    return (
      <div
        key={g.id}
        style={depth > 0 ? { marginLeft: `${Math.min(3, depth) * 20}px` } : undefined}
        className="bujo-card p-3.5 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SvgDonut
              pct={prog.pct}
              color={g.color}
              size={58}
              strokeWidth={6}
              centerTop={<span className="text-xs font-bold">{prog.pct}%</span>}
              ariaLabel={`${g.title} progress ${prog.pct}%`}
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-base leading-none">{g.emoji}</span>
                <span className="text-sm font-bold truncate">{g.title}</span>
                <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[9px] font-bold uppercase text-[var(--text-muted)]">
                  {g.horizon}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${pace.cls}`}>
                  {pace.label}
                </span>
              </div>
              {g.whyMatters && (
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {g.whyMatters}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-[var(--text-secondary)] font-semibold">
                <span>
                  {prog.current} / {prog.target} {g.unitLabel}
                </span>
                <span>· {prog.daysLeft}d left</span>
                {prog.projectedFinishDate && (
                  <span>· Proj: {prog.projectedFinishDate}</span>
                )}
                {prog.childGoalCount > 0 && (
                  <span>· 🌿 {prog.childGoalCount} sub-goal(s)</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {g.measureType === 'numeric' && g.status === 'active' && (
              <>
                <button
                  type="button"
                  onClick={() => updateNumericGoal(g, 1)}
                  className="px-2 py-1 rounded-lg bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[10px] font-bold cursor-pointer"
                >
                  +1
                </button>
                {g.targetValue >= 20 && (
                  <button
                    type="button"
                    onClick={() =>
                      updateNumericGoal(g, g.targetValue >= 1000 ? 500 : 5)
                    }
                    className="px-2 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-card)] text-[10px] font-bold cursor-pointer"
                  >
                    +{g.targetValue >= 1000 ? 500 : 5}
                  </button>
                )}
              </>
            )}
            {g.status === 'active' && (
              <button
                type="button"
                onClick={() => onStartFocusGoal(g)}
                className="px-2 py-1 rounded-lg bg-[var(--title-green)] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Play className="w-3 h-3" /> Focus
              </button>
            )}
            {g.status !== 'completed' && (
              <button
                type="button"
                onClick={() => {
                  const updated: GoalItem = {
                    ...g,
                    status: 'completed',
                    currentValue: g.targetValue,
                    completedAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  }
                  onChangeStore((prev) => ({
                    ...prev,
                    goals: prev.goals.map((x) => (x.id === g.id ? updated : x)),
                  }))
                  onGoalCompletedCelebration(updated)
                }}
                title="Mark Goal Complete"
                className="p-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--title-green)] cursor-pointer hover:opacity-80"
              >
                <Trophy className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onEditGoalModal(g)}
              aria-label={`Edit ${g.title}`}
              className="p-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Pace comparison progress bar */}
        <div className="space-y-1">
          <div className="h-2 rounded-full bg-[var(--bg-subtle)] relative overflow-hidden">
            <div
              className="h-full rounded-full smooth-transition"
              style={{ width: `${prog.pct}%`, backgroundColor: g.color }}
            />
            {g.status === 'active' && prog.expectedPct > 0 && prog.expectedPct < 100 && (
              <div
                title={`Expected pace today: ${prog.expectedPct}%`}
                className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)]/50"
                style={{ left: `${prog.expectedPct}%` }}
              />
            )}
          </div>
        </div>

        {/* Milestone Visual Path */}
        {g.milestones.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {g.milestones.map((ms, idx) => (
              <button
                key={ms.id}
                type="button"
                onClick={() => toggleMilestone(g, ms.id)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1 cursor-pointer smooth-transition ${
                  ms.done
                    ? 'bg-[var(--badge-ontrack-bg)] border-[var(--title-green)] text-[var(--badge-ontrack-text)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-card)] text-[var(--text-secondary)]'
                }`}
              >
                <span
                  className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-bold ${
                    ms.done ? 'bg-[var(--title-green)] text-white' : 'bg-[var(--bg-card)] border border-[var(--border-card)]'
                  }`}
                >
                  {ms.done ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                </span>
                <span className={ms.done ? 'line-through opacity-80' : ''}>
                  {ms.title}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Linked Tasks summary + Note */}
        {(linkedTasks.length > 0 || linkedNote) && (
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-cell)]">
            {linkedTasks.length > 0 && (
              <span>
                Linked tasks: {prog.linkedTaskDoneCount}/{prog.linkedTaskCount} done
              </span>
            )}
            {linkedNote && onOpenNote && (
              <button
                type="button"
                onClick={() => onOpenNote(linkedNote.id)}
                className="text-amber-600 dark:text-amber-300 font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                <NotebookPen className="w-3 h-3" /> {linkedNote.title}
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  // Recursive tree renderer
  const renderHierarchyNode = (
    g: GoalItem,
    depth = 0,
    seen = new Set<string>(),
  ): React.ReactNode => {
    if (seen.has(g.id)) return null
    const nextSeen = new Set(seen)
    nextSeen.add(g.id)
    const children = store.goals.filter(
      (c) => !c.deletedAt && c.parentGoalId === g.id,
    )
    const childTasks = store.tasks.filter(
      (t) => !t.deletedAt && !t.archived && t.goalId === g.id,
    )
    return (
      <div key={g.id} className="space-y-2">
        {renderGoalCard(g, depth)}
        {childTasks.length > 0 && (
          <div
            style={{ marginLeft: `${(depth + 1) * 20}px` }}
            className="flex flex-wrap gap-1.5"
          >
            {childTasks.map((t: TaskItem) => (
              <span
                key={t.id}
                className={`px-2 py-0.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[10px] font-medium ${
                  t.status === 'done' ? 'line-through opacity-60' : ''
                }`}
              >
                {t.status === 'done' ? '✓ ' : '○ '}
                {t.title}
              </span>
            ))}
          </div>
        )}
        {children.map((c) => renderHierarchyNode(c, depth + 1, nextSeen))}
      </div>
    )
  }

  const rootGoals = filteredGoals.filter(
    (g) => !g.parentGoalId || !filteredGoals.some((p) => p.id === g.parentGoalId),
  )

  return (
    <div className="space-y-3">
      {/* Top Goals Bar: Planning / Review / Templates / Tree View */}
      <div className="bujo-card p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'daily', 'weekly', 'monthly', 'yearly', 'life'] as const).map(
            (h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorizonFilter(h)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold capitalize border cursor-pointer smooth-transition ${
                  horizonFilter === h
                    ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-card)]'
                }`}
              >
                {h === 'all' ? 'All Horizons' : h}
              </button>
            ),
          )}

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-[11px] font-semibold"
          >
            <option value="active">Active &amp; Paused</option>
            <option value="completed">Completed</option>
            <option value="all">All Statuses</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewKind((v) => (v === 'cards' ? 'tree' : 'cards'))}
            className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            {viewKind === 'tree' ? (
              <>
                <LayoutGrid className="w-3.5 h-3.5" /> Cards
              </>
            ) : (
              <>
                <GitBranch className="w-3.5 h-3.5" /> Hierarchy Tree
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenPlanMyDay}
            className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Sun className="w-3.5 h-3.5" /> Plan My Day
          </button>

          <button
            type="button"
            onClick={() => onOpenReview('daily')}
            className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[11px] font-semibold cursor-pointer"
          >
            🌙 Day/Period Review
          </button>

          <button
            type="button"
            onClick={() => setShowTemplates((v) => !v)}
            className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> Templates
          </button>

          <button
            type="button"
            onClick={onNewGoalModal}
            className="px-3 py-1 rounded-lg bg-[var(--title-green)] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> New Goal
          </button>
        </div>
      </div>

      {/* Carry-Over Prompt for Unfinished Past Daily/Weekly Goals */}
      {expiredCarryOverGoals.length > 0 && (
        <div className="bujo-card p-3 flex flex-wrap items-center justify-between gap-2 bg-amber-500/10 border-amber-400/50 text-xs">
          <span>
            📅 <strong>{expiredCarryOverGoals.length}</strong> past daily/weekly goal(s) need carry-over!
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const nowIso = new Date().toISOString()
                onChangeStore((prev) => ({
                  ...prev,
                  goals: prev.goals.map((g) => {
                    if (!expiredCarryOverGoals.some((e) => e.id === g.id)) return g
                    const span = g.horizon === 'daily' ? 0 : 7
                    return {
                      ...g,
                      startDate: todayKey,
                      endDate: addDaysToDateKey(todayKey, span),
                      updatedAt: nowIso,
                    }
                  }),
                }))
                onNotify(`Rolled ${expiredCarryOverGoals.length} goal(s) forward!`)
              }}
              className="px-2.5 py-1 rounded-lg bg-[var(--title-green)] text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Roll Forward
            </button>
            <button
              type="button"
              onClick={() => {
                const nowIso = new Date().toISOString()
                onChangeStore((prev) => ({
                  ...prev,
                  goals: prev.goals.map((g) =>
                    expiredCarryOverGoals.some((e) => e.id === g.id)
                      ? { ...g, status: 'archived', updatedAt: nowIso }
                      : g,
                  ),
                }))
                onNotify('Archived finished period goals')
              }}
              className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold cursor-pointer"
            >
              Archive Past Goals
            </button>
          </div>
        </div>
      )}

      {/* Goal Templates Drawer */}
      {showTemplates && (
        <div className="bujo-card p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>🚀 One-Click Goal Templates</span>
            <button
              type="button"
              onClick={() => setShowTemplates(false)}
              className="text-[11px] text-[var(--text-muted)] cursor-pointer"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {GOAL_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => adoptTemplate(tpl)}
                className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:bg-[var(--header-strip)]/45 text-left space-y-1 cursor-pointer smooth-transition"
              >
                <div className="text-lg">{tpl.emoji}</div>
                <div className="text-xs font-bold">{tpl.title}</div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  {tpl.horizon} · {tpl.targetValue} {tpl.unitLabel}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Goals Render Area */}
      {filteredGoals.length === 0 ? (
        <div className="bujo-card py-12 text-center space-y-2 text-xs text-[var(--text-muted)]">
          <div className="text-3xl">🎯</div>
          <div className="font-bold text-[var(--text-primary)]">
            No goals in this view yet
          </div>
          <button
            type="button"
            onClick={onNewGoalModal}
            className="px-3.5 py-1.5 rounded-lg bg-[var(--title-green)] text-white font-bold cursor-pointer"
          >
            + Create First Goal
          </button>
        </div>
      ) : viewKind === 'tree' ? (
        <div className="space-y-3">
          {rootGoals.map((g) => renderHierarchyNode(g, 0))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filteredGoals.map((g) => renderGoalCard(g, 0))}
        </div>
      )}
    </div>
  )
}
