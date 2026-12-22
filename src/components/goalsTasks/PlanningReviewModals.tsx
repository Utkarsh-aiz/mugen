import React, { useState } from 'react'
import { Check, Moon, RotateCcw, Sparkles, Sun, X } from 'lucide-react'
import type {
  DayPlanRecord,
  GoalItem,
  TaskItem,
} from '../../types/goalsTasks'
import { getTodayParts } from '../../utils/calendar'
import { addDaysToDateKey } from '../../utils/goalsTasksStorage'

const QUOTES = [
  'Small daily improvements over time create stunning results.',
  'Discipline is choosing between what you want now and what you want most.',
  'Focus on the next clean step, not the whole mountain.',
  'One deep Pomodoro today beats five distracted hours tomorrow.',
]

export const PlanMyDayModal: React.FC<{
  tasks: TaskItem[]
  goals: GoalItem[]
  existingPlan?: DayPlanRecord
  onSavePlan: (plan: DayPlanRecord) => void
  onClose: () => void
}> = ({ tasks, goals, existingPlan, onSavePlan, onClose }) => {
  const { dateKey: todayKey } = getTodayParts()
  const openTasks = tasks.filter(
    (t) => !t.deletedAt && !t.archived && t.status !== 'done',
  )
  const activeGoals = goals.filter((g) => !g.deletedAt && g.status === 'active')

  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>(
    existingPlan?.morningTopTaskIds ??
      openTasks.filter((t) => t.isTopThree).map((t) => t.id).slice(0, 3),
  )
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>(
    existingPlan?.morningTopGoalIds ?? activeGoals.slice(0, 2).map((g) => g.id),
  )
  const [focusTargetMin, setFocusTargetMin] = useState(
    existingPlan?.focusTargetMin ?? 120,
  )

  const quote = QUOTES[(Number(todayKey.slice(-2)) || 0) % QUOTES.length]

  const toggleTask = (id: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length < 3
          ? [...prev, id]
          : [...prev.slice(1), id],
    )
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Plan my day"
    >
      <div className="bujo-card w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5 text-amber-500" />
            Morning Plan My Day ({todayKey})
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close plan my day"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          <div className="p-2.5 rounded-xl bg-[var(--header-strip)]/45 border border-[var(--border-card)] italic text-[11px] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <span>&ldquo;{quote}&rdquo;</span>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-[11px] uppercase text-[var(--text-secondary)]">
              1. Pick up to 3 Top Priority Tasks ({selectedTaskIds.length}/3)
            </div>
            <div className="space-y-1 max-h-44 overflow-y-auto">
              {openTasks.map((t) => {
                const picked = selectedTaskIds.includes(t.id)
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleTask(t.id)}
                    className={`w-full px-2.5 py-1.5 rounded-lg border flex items-center justify-between text-left cursor-pointer ${
                      picked
                        ? 'bg-[var(--badge-ontrack-bg)] border-[var(--title-green)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                    }`}
                  >
                    <span className="truncate font-semibold">{t.title}</span>
                    {picked && <Check className="w-3.5 h-3.5 text-[var(--title-green)]" />}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-[11px] uppercase text-[var(--text-secondary)]">
              2. Focus on Active Goals Today
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeGoals.map((g) => {
                const picked = selectedGoalIds.includes(g.id)
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      setSelectedGoalIds((prev) =>
                        prev.includes(g.id)
                          ? prev.filter((x) => x !== g.id)
                          : [...prev, g.id],
                      )
                    }
                    className={`px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer ${
                      picked
                        ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                    }`}
                  >
                    {g.emoji} {g.title}
                  </button>
                )
              })}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="font-bold text-[11px] uppercase text-[var(--text-secondary)]">
              3. Daily Focus Target (minutes)
            </span>
            <input
              type="number"
              min={15}
              max={600}
              step={15}
              value={focusTargetMin}
              onChange={(e) => setFocusTargetMin(Number(e.target.value) || 60)}
              className="w-28 px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] font-bold"
            />
          </label>
        </div>

        <div className="p-3 border-t border-[var(--border-card)] flex justify-end gap-2 bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSavePlan({
                dateKey: todayKey,
                morningTopTaskIds: selectedTaskIds,
                morningTopGoalIds: selectedGoalIds,
                focusTargetMin,
                completedMorning: true,
                updatedAt: new Date().toISOString(),
              })
              onClose()
            }}
            className="px-4 py-1.5 rounded-lg bg-[var(--title-green)] text-white text-xs font-bold cursor-pointer"
          >
            Lock In Today&apos;s Plan (+25 XP)
          </button>
        </div>
      </div>
    </div>
  )
}

export const ReviewReflectionModal: React.FC<{
  horizon: 'daily' | 'weekly' | 'monthly' | 'yearly'
  completedCount: number
  openTasks: TaskItem[]
  onSaveReviewToNote: (payload: {
    horizon: 'daily' | 'weekly' | 'monthly' | 'yearly'
    mood: string
    energy: number
    wins: string
    lessons: string
    nextPeriod: string
    rolloverTaskIds: string[]
  }) => void
  onClose: () => void
}> = ({ horizon, completedCount, openTasks, onSaveReviewToNote, onClose }) => {
  const [mood, setMood] = useState('😊')
  const [energy, setEnergy] = useState(4)
  const [wins, setWins] = useState('')
  const [lessons, setLessons] = useState('')
  const [nextPeriod, setNextPeriod] = useState('')
  const [rollIds, setRollIds] = useState<string[]>(
    openTasks.slice(0, 5).map((t) => t.id),
  )

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Period review reflection"
    >
      <div className="bujo-card w-full max-w-lg max-h-[90vh] flex flex-col">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5 text-indigo-400" />
            {horizon.toUpperCase()} Review &amp; Save to Notes
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review modal"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3 text-xs">
          <div className="p-2.5 rounded-xl bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)] font-semibold">
            🎉 You completed {completedCount} task(s) in this window!
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Mood
              </span>
              <div className="flex gap-1.5">
                {['😊', '🥰', '😌', '😴', '😤'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`w-8 h-8 rounded-lg border text-base cursor-pointer ${
                      mood === m
                        ? 'bg-[var(--header-strip)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </label>

            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Energy ({energy}/5)
              </span>
              <input
                type="range"
                min={1}
                max={5}
                value={energy}
                onChange={(e) => setEnergy(Number(e.target.value))}
                className="w-full accent-[var(--accent-primary)]"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="font-bold text-[10px] uppercase text-[var(--text-muted)]">
              Biggest Wins
            </span>
            <textarea
              rows={2}
              value={wins}
              onChange={(e) => setWins(e.target.value)}
              placeholder="What went well?"
              className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-bold text-[10px] uppercase text-[var(--text-muted)]">
              Lessons &amp; Blockers
            </span>
            <textarea
              rows={2}
              value={lessons}
              onChange={(e) => setLessons(e.target.value)}
              placeholder="What did you learn?"
              className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
            />
          </label>

          <label className="block space-y-1">
            <span className="font-bold text-[10px] uppercase text-[var(--text-muted)]">
              Next Period Goals &amp; Focus
            </span>
            <textarea
              rows={2}
              value={nextPeriod}
              onChange={(e) => setNextPeriod(e.target.value)}
              placeholder="Key priorities next..."
              className="w-full px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)]"
            />
          </label>

          {openTasks.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Roll unfinished tasks to tomorrow ({addDaysToDateKey(getTodayParts().dateKey, 1)})
              </div>
              <div className="space-y-1 max-h-28 overflow-y-auto">
                {openTasks.map((t) => (
                  <label
                    key={t.id}
                    className="flex items-center gap-2 text-[11px] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={rollIds.includes(t.id)}
                      onChange={() =>
                        setRollIds((prev) =>
                          prev.includes(t.id)
                            ? prev.filter((x) => x !== t.id)
                            : [...prev, t.id],
                        )
                      }
                    />
                    <span className="truncate">{t.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-3 border-t border-[var(--border-card)] flex justify-end gap-2 bg-[var(--bg-subtle)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveReviewToNote({
                horizon,
                mood,
                energy,
                wins,
                lessons,
                nextPeriod,
                rolloverTaskIds: rollIds,
              })
              onClose()
            }}
            className="px-4 py-1.5 rounded-lg bg-[var(--title-green)] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Save Review to Notes
          </button>
        </div>
      </div>
    </div>
  )
}
