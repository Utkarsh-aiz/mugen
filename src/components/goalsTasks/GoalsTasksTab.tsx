import React, { useState } from 'react'
import { BarChart3, CheckSquare, Target } from 'lucide-react'
import type { DailyHabit, MonthData } from '../../types/habit'
import type { NotePage } from '../../types/notes'
import type {
  GoalItem,
  GoalsTasksStore,
  TaskCategory,
  TaskItem,
} from '../../types/goalsTasks'
import type { TimerStore } from '../../types/timer'
import type { ComputedGoalProgress, GoalsTasksAnalytics } from '../../utils/goalsTasksStats'
import { createGtId, spawnNextRecurringTask } from '../../utils/goalsTasksStorage'
import { GoalModal } from './GoalModal'
import { GoalsPanel } from './GoalsPanel'
import { GoalsTasksStatsPanel } from './GoalsTasksStatsPanel'
import { PlanMyDayModal, ReviewReflectionModal } from './PlanningReviewModals'
import { TaskModal } from './TaskModal'
import { TasksPanel } from './TasksPanel'

interface GoalsTasksTabProps {
  store: GoalsTasksStore
  timerStore: TimerStore
  habits: DailyHabit[]
  monthData: MonthData
  notes: NotePage[]
  goalProgressMap: Record<string, ComputedGoalProgress>
  analytics: GoalsTasksAnalytics
  selectedTaskId: string | null
  onSelectTask: (id: string | null) => void
  onChangeStore: (updater: (prev: GoalsTasksStore) => GoalsTasksStore) => void
  onStartFocusTask: (task: TaskItem) => void
  onStartFocusGoal: (goal: GoalItem) => void
  onAutoCheckHabitToday: (habitId: string) => void
  onCreateLinkedNote: (title: string) => string
  onSaveReviewNote: (title: string, markdownBody: string) => string
  onOpenNote: (pageId: string) => void
  onCelebrate: (message: string, confetti?: boolean) => void
  onNotify: (msg: string, onUndo?: () => void) => void
  // External triggers (keyboard N / G / E)
  externalTaskModalOpen?: boolean
  externalEditingTask?: TaskItem | null
  externalGoalModalOpen?: boolean
  onClearExternalModals?: () => void
}

export const GoalsTasksTab: React.FC<GoalsTasksTabProps> = ({
  store,
  timerStore,
  habits,
  notes,
  goalProgressMap,
  analytics,
  selectedTaskId,
  onSelectTask,
  onChangeStore,
  onStartFocusTask,
  onStartFocusGoal,
  onAutoCheckHabitToday,
  onCreateLinkedNote,
  onSaveReviewNote,
  onOpenNote,
  onCelebrate,
  onNotify,
  externalTaskModalOpen,
  externalEditingTask,
  externalGoalModalOpen,
  onClearExternalModals,
}) => {
  const [subTab, setSubTab] = useState<'tasks' | 'goals' | 'analytics'>('tasks')
  const [taskModalState, setTaskModalState] = useState<{
    open: boolean
    task: TaskItem | null
    defaultDate?: string | null
  }>({ open: false, task: null })
  const [goalModalState, setGoalModalState] = useState<{
    open: boolean
    goal: GoalItem | null
  }>({ open: false, goal: null })
  const [planDayOpen, setPlanDayOpen] = useState(false)
  const [reviewHorizon, setReviewHorizon] = useState<
    'daily' | 'weekly' | 'monthly' | 'yearly' | null
  >(null)

  const handleToggleTaskDone = (task: TaskItem) => {
    const nowIso = new Date().toISOString()
    const markingDone = task.status !== 'done'
    const nextStatus = markingDone ? 'done' : 'todo'
    const updatedTask: TaskItem = {
      ...task,
      status: nextStatus,
      completedAt: markingDone ? nowIso : null,
      updatedAt: nowIso,
    }
    const nextSpawned = markingDone ? spawnNextRecurringTask(updatedTask) : null

    onChangeStore((prev) => ({
      ...prev,
      tasks: [
        ...(nextSpawned ? [nextSpawned] : []),
        ...prev.tasks.map((t) => (t.id === task.id ? updatedTask : t)),
      ],
    }))

    if (markingDone && task.linkedHabitId) {
      onAutoCheckHabitToday(task.linkedHabitId)
    }

    if (markingDone) {
      onNotify(
        nextSpawned
          ? `Done! Created next recurring task (${nextSpawned.dueDate}) 🔁`
          : `Completed "${task.title}" 🎉`,
      )
    }
  }

  const handleDeleteTask = (taskId: string) => {
    const snap = store.tasks
    const nowIso = new Date().toISOString()
    onChangeStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, deletedAt: nowIso, updatedAt: nowIso } : t,
      ),
    }))
    onNotify('Task deleted', () =>
      onChangeStore((prev) => ({ ...prev, tasks: snap })),
    )
  }

  const isTaskModalVisible = taskModalState.open || Boolean(externalTaskModalOpen)
  const effectiveEditingTask = externalTaskModalOpen
    ? externalEditingTask ?? null
    : taskModalState.task
  const isGoalModalVisible = goalModalState.open || Boolean(externalGoalModalOpen)

  return (
    <div className="space-y-3">
      {/* Sub-navigation switcher (Tasks | Goals & Hierarchy | Analytics & XP) */}
      <div className="bujo-card p-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {(
            [
              ['tasks', `Tasks (${store.tasks.filter((t) => !t.deletedAt && !t.archived && t.status !== 'done').length})`, CheckSquare, '#F29BB5'],
              ['goals', `Goals (${store.goals.filter((g) => !g.deletedAt && g.status === 'active').length})`, Target, '#6FA8DC'],
              ['analytics', 'Stats, Heatmaps & XP', BarChart3, '#9B8AE6'],
            ] as Array<[typeof subTab, string, React.FC<{ className?: string; style?: React.CSSProperties }>, string]>
          ).map(([id, label, Icon, color]) => {
            const active = subTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer smooth-transition ${
                  active
                    ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] shadow-xs'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" style={{ color: active ? color : undefined }} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        <div className="hidden sm:flex items-center gap-2 text-[11px] font-semibold text-[var(--text-muted)] pr-2">
          <span>Lv.{analytics.level} {analytics.levelTitle}</span>
          <span>·</span>
          <span>🔥 {analytics.currentTaskStreak}d streak</span>
        </div>
      </div>

      {subTab === 'tasks' && (
        <TasksPanel
          store={store}
          notes={notes}
          selectedTaskId={selectedTaskId}
          onSelectTask={onSelectTask}
          onChangeStore={onChangeStore}
          onToggleTaskDone={handleToggleTaskDone}
          onEditTask={(task) =>
            setTaskModalState({ open: true, task, defaultDate: null })
          }
          onNewTaskModal={(defaultDate) =>
            setTaskModalState({ open: true, task: null, defaultDate })
          }
          onStartFocusTask={onStartFocusTask}
          onDeleteTask={handleDeleteTask}
          onOpenNote={onOpenNote}
          onNotify={onNotify}
        />
      )}

      {subTab === 'goals' && (
        <GoalsPanel
          store={store}
          goalProgressMap={goalProgressMap}
          notes={notes}
          onChangeStore={onChangeStore}
          onNewGoalModal={() => setGoalModalState({ open: true, goal: null })}
          onEditGoalModal={(goal) => setGoalModalState({ open: true, goal })}
          onStartFocusGoal={onStartFocusGoal}
          onOpenPlanMyDay={() => setPlanDayOpen(true)}
          onOpenReview={(h) => setReviewHorizon(h)}
          onOpenNote={onOpenNote}
          onGoalCompletedCelebration={(g) =>
            onCelebrate(`🏆 Goal Achieved: ${g.emoji} ${g.title}! (+150 XP)`, true)
          }
          onNotify={onNotify}
        />
      )}

      {subTab === 'analytics' && (
        <GoalsTasksStatsPanel
          store={store}
          timerStore={timerStore}
          analytics={analytics}
          goalProgressMap={goalProgressMap}
          onChangeStore={onChangeStore}
          onNotify={onNotify}
        />
      )}

      {isTaskModalVisible && (
        <TaskModal
          initialTask={effectiveEditingTask}
          defaultDate={taskModalState.defaultDate}
          categories={store.categories}
          kanbanColumns={store.kanbanColumns}
          goals={store.goals}
          habits={habits}
          notes={notes}
          onSave={(saved, isNew) => {
            onChangeStore((prev) => ({
              ...prev,
              tasks: isNew
                ? [saved, ...prev.tasks]
                : prev.tasks.map((t) => (t.id === saved.id ? saved : t)),
            }))
            onNotify(isNew ? `Created "${saved.title}"` : `Updated "${saved.title}"`)
          }}
          onDuplicate={(task) => {
            const nowIso = new Date().toISOString()
            const copy: TaskItem = {
              ...task,
              id: createGtId('tsk'),
              title: `${task.title} (Copy)`,
              status: 'todo',
              completedPomodoros: 0,
              createdAt: nowIso,
              updatedAt: nowIso,
            }
            onChangeStore((prev) => ({ ...prev, tasks: [copy, ...prev.tasks] }))
            onNotify(`Duplicated "${task.title}"`)
          }}
          onDelete={handleDeleteTask}
          onStartFocus={onStartFocusTask}
          onAddCategory={(cat: TaskCategory) =>
            onChangeStore((prev) => ({
              ...prev,
              categories: [...prev.categories, cat],
            }))
          }
          onCreateLinkedNote={onCreateLinkedNote}
          onOpenNote={onOpenNote}
          onClose={() => {
            setTaskModalState({ open: false, task: null })
            onClearExternalModals?.()
          }}
        />
      )}

      {isGoalModalVisible && (
        <GoalModal
          initialGoal={goalModalState.goal}
          allGoals={store.goals}
          habits={habits}
          focusCategories={timerStore.categories}
          notes={notes}
          onSave={(saved, isNew) => {
            const prevGoal = store.goals.find((g) => g.id === saved.id)
            onChangeStore((prev) => ({
              ...prev,
              goals: isNew
                ? [saved, ...prev.goals]
                : prev.goals.map((g) => (g.id === saved.id ? saved : g)),
            }))
            if (saved.status === 'completed' && prevGoal?.status !== 'completed') {
              onCelebrate(`🏆 Goal Achieved: ${saved.emoji} ${saved.title}!`, true)
            } else {
              onNotify(isNew ? `Goal "${saved.title}" added 🎯` : `Saved "${saved.title}"`)
            }
          }}
          onDelete={(goalId) => {
            const snap = store.goals
            const nowIso = new Date().toISOString()
            onChangeStore((prev) => ({
              ...prev,
              goals: prev.goals.map((g) =>
                g.id === goalId ? { ...g, deletedAt: nowIso, updatedAt: nowIso } : g,
              ),
            }))
            onNotify('Goal deleted', () =>
              onChangeStore((prev) => ({ ...prev, goals: snap })),
            )
          }}
          onCreateLinkedNote={onCreateLinkedNote}
          onOpenNote={onOpenNote}
          onClose={() => {
            setGoalModalState({ open: false, goal: null })
            onClearExternalModals?.()
          }}
        />
      )}

      {planDayOpen && (
        <PlanMyDayModal
          tasks={store.tasks}
          goals={store.goals}
          onSavePlan={(plan) => {
            const topSet = new Set(plan.morningTopTaskIds)
            const nowIso = new Date().toISOString()
            onChangeStore((prev) => ({
              ...prev,
              dayPlans: { ...prev.dayPlans, [plan.dateKey]: plan },
              tasks: prev.tasks.map((t) => ({
                ...t,
                isTopThree: topSet.has(t.id),
                updatedAt: nowIso,
              })),
            }))
            onNotify('Daily plan locked in! +25 XP 🎯')
          }}
          onClose={() => setPlanDayOpen(false)}
        />
      )}

      {reviewHorizon && (
        <ReviewReflectionModal
          horizon={reviewHorizon}
          completedCount={analytics.completedToday}
          openTasks={store.tasks.filter(
            (t) => !t.deletedAt && !t.archived && t.status !== 'done',
          )}
          onSaveReviewToNote={({
            horizon,
            mood,
            energy,
            wins,
            lessons,
            nextPeriod,
            rolloverTaskIds,
          }) => {
            const md = `## ${horizon.toUpperCase()} Reflection (${mood} · Energy ${energy}/5)\n\n### 🏆 Wins\n${wins || '-'}\n\n### 💡 Lessons\n${lessons || '-'}\n\n### 🎯 Next Period Goals\n${nextPeriod || '-'}`
            const noteTitle = `${horizon[0].toUpperCase() + horizon.slice(1)} Review`
            const pageId = onSaveReviewNote(noteTitle, md)
            if (rolloverTaskIds.length > 0) {
              const tomorrowKey = new Date(Date.now() + 86_400_000)
                .toISOString()
                .slice(0, 10)
              const setIds = new Set(rolloverTaskIds)
              const nowIso = new Date().toISOString()
              onChangeStore((prev) => ({
                ...prev,
                tasks: prev.tasks.map((t) =>
                  setIds.has(t.id)
                    ? { ...t, dueDate: tomorrowKey, updatedAt: nowIso }
                    : t,
                ),
              }))
            }
            onNotify('Review saved into your Notes tab! 📝')
            if (pageId) onOpenNote(pageId)
          }}
          onClose={() => setReviewHorizon(null)}
        />
      )}
    </div>
  )
}
