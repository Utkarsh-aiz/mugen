import React, { useState } from 'react'
import {
  Check,
  Maximize2,
  Minimize2,
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  SkipForward,
  Sparkles,
  Square,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { EMOJI_CHOICES, HABIT_COLOR_CHOICES } from '../../constants/palette'
import type { DailyHabit } from '../../types/habit'
import type { GoalItem, TaskItem } from '../../types/goalsTasks'
import type {
  AlertSoundId,
  AmbientSoundId,
  FocusCategory,
  FocusSessionRecord,
  TimerMode,
  TimerSettings,
  TimerSkinId,
  TimerStore,
} from '../../types/timer'
import type { PlaylistsStore } from '../../services/data/types'
import { createPlaylistItem } from '../../services/data/playlistsStorage'
import { soundEngine } from '../../utils/audioEngine'
import { getTodayParts } from '../../utils/calendar'
import {
  getSuggestedNextTask,
  type ComputedGoalProgress,
} from '../../utils/goalsTasksStats'
import { getModeDurationSec } from '../../utils/timerStorage'
import { SvgDonut } from '../SvgDonut'
import { TimerAnalytics } from './TimerAnalytics'
import { TimerVisual } from './TimerVisual'

interface FocusTimerTabProps {
  store: TimerStore
  habits: DailyHabit[]
  remainingSec: number
  elapsedSec: number
  progressFrac: number
  celebrating: boolean
  onStartOrResume: () => void
  onPause: () => void
  onReset: () => void
  onSkipOrFinish: () => void
  onAdjustMinutes: (deltaMin: number) => void
  onSwitchMode: (mode: TimerMode) => void
  onUpdateActive: (patch: Partial<TimerStore['active']>) => void
  onUpdateSettings: (patch: Partial<TimerSettings>) => void
  onAddCategory: (cat: FocusCategory) => void
  onDeleteSession: (id: string) => void
  onUpdateSession: (id: string, patch: Partial<FocusSessionRecord>) => void
  onNotify: (msg: string, undo?: () => void) => void
  tasks?: TaskItem[]
  goals?: GoalItem[]
  goalProgressMap?: Record<string, ComputedGoalProgress>
  onToggleSubtask?: (taskId: string, subtaskId: string) => void
  onCompleteLinkedTask?: (taskId: string) => void
  postSessionTaskPrompt?: { taskId: string; taskTitle: string } | null
  onDismissPostSessionPrompt?: () => void
  onLogTaskNoteOrInterruption?: (taskId: string, note: string, interruptionsDelta: number) => void
  taskQueueEnabled?: boolean
  onToggleTaskQueue?: () => void
  playlistsStore?: PlaylistsStore
  onUpdatePlaylists?: (next: PlaylistsStore) => void
}

const MODE_TABS: Array<{ id: TimerMode; label: string }> = [
  { id: 'pomodoro', label: 'Pomodoro' },
  { id: 'shortBreak', label: 'Short Break' },
  { id: 'longBreak', label: 'Long Break' },
  { id: 'deepFocus', label: 'Deep Focus' },
  { id: 'custom', label: 'Custom' },
  { id: 'stopwatch', label: 'Stopwatch' },
]

const SKINS: Array<{ id: TimerSkinId; label: string }> = [
  { id: 'liquid-orb', label: 'Liquid Orb' },
  { id: 'cosmic-orbit', label: 'Cosmic Orbit' },
  { id: 'hourglass', label: 'Hourglass' },
  { id: 'zen-flip', label: 'Zen Flip' },
]

export const FocusTimerTab: React.FC<FocusTimerTabProps> = ({
  store,
  habits,
  remainingSec,
  elapsedSec,
  progressFrac,
  celebrating,
  onStartOrResume,
  onPause,
  onReset,
  onSkipOrFinish,
  onAdjustMinutes,
  onSwitchMode,
  onUpdateActive,
  onUpdateSettings,
  onAddCategory,
  onDeleteSession,
  onUpdateSession,
  onNotify,
  tasks = [],
  goals = [],
  goalProgressMap = {},
  onToggleSubtask,
  onCompleteLinkedTask,
  postSessionTaskPrompt,
  onDismissPostSessionPrompt,
  onLogTaskNoteOrInterruption,
  taskQueueEnabled = false,
  onToggleTaskQueue,
  playlistsStore,
  onUpdatePlaylists,
}) => {
  const [zenOpen, setZenOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [newCatOpen, setNewCatOpen] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatEmoji, setNewCatEmoji] = useState('🎯')
  const [newCatColor, setNewCatColor] = useState('#F29BB5')
  const [sessionNoteDraft, setSessionNoteDraft] = useState('')
  const [sessionInterruptions, setSessionInterruptions] = useState(0)

  const { active, settings, categories, sessions } = store
  const openTasks = tasks.filter(
    (t) => !t.deletedAt && !t.archived && t.status !== 'done',
  )
  const activeGoals = goals.filter((g) => !g.deletedAt && g.status === 'active')
  const linkedTask = tasks.find((t) => t.id === active.linkedTaskId && !t.deletedAt) ?? null
  const effectiveGoalId = active.linkedGoalId || linkedTask?.goalId || null
  const linkedGoal =
    goals.find((g) => g.id === effectiveGoalId && !g.deletedAt) ?? null
  const linkedGoalProg = linkedGoal ? goalProgressMap[linkedGoal.id] : undefined
  const suggestedNext = getSuggestedNextTask(
    tasks.filter((t) => t.id !== active.linkedTaskId),
  )
  const isRunning = active.status === 'running'
  const activeHabits = habits.filter((h) => !h.archived && h.name.trim().length > 0)

  const handleExportCsv = () => {
    const rows = [
      ['Date', 'Start', 'Duration (min)', 'Mode', 'Category', 'Task', 'Completed'],
      ...sessions.map((s) => {
        const cat = categories.find((c) => c.id === s.categoryId)?.name ?? s.categoryId
        return [
          s.dateKey,
          s.startedAtIso,
          String(Math.round(s.durationSec / 60)),
          s.mode,
          cat,
          `"${(s.taskLabel || '').replace(/"/g, '""')}"`,
          s.completed ? 'yes' : 'no',
        ]
      }),
    ]
    const csv = rows.map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `focus-stats-${getTodayParts().dateKey}.csv`
    a.click()
    URL.revokeObjectURL(url)
    onNotify('Exported Focus Stats CSV')
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `focus-stats-${getTodayParts().dateKey}.json`
    a.click()
    URL.revokeObjectURL(url)
    onNotify('Exported Focus Stats JSON')
  }

  const renderControls = (isZen = false) => (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {active.mode !== 'stopwatch' && (
        <button
          type="button"
          onClick={() => onAdjustMinutes(-5)}
          aria-label="Subtract 5 minutes"
          className="px-2.5 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1 cursor-pointer hover:opacity-85 active:scale-95 transition-transform"
        >
          <Minus className="w-3.5 h-3.5" />
          5m
        </button>
      )}

      <button
        type="button"
        onClick={isRunning ? onPause : onStartOrResume}
        className="px-6 py-2.5 rounded-2xl bg-[var(--title-green)] text-white font-bold text-sm shadow-md flex items-center gap-2 cursor-pointer hover:opacity-95 active:scale-95 transition-transform"
      >
        {isRunning ? (
          <>
            <Pause className="w-4 h-4" /> Pause
          </>
        ) : (
          <>
            <Play className="w-4 h-4" />{' '}
            {active.status === 'paused' ? 'Resume' : 'Start Focus'}
          </>
        )}
      </button>

      {active.mode !== 'stopwatch' && (
        <button
          type="button"
          onClick={() => onAdjustMinutes(5)}
          aria-label="Add 5 minutes"
          className="px-2.5 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1 cursor-pointer hover:opacity-85 active:scale-95 transition-transform"
        >
          <Plus className="w-3.5 h-3.5" />
          5m
        </button>
      )}

      <button
        type="button"
        onClick={onReset}
        title="Reset timer"
        aria-label="Reset timer"
        className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer hover:opacity-85 active:scale-95 transition-transform"
      >
        <RotateCcw className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={onSkipOrFinish}
        title={
          active.mode === 'stopwatch'
            ? 'Finish & save stopwatch session'
            : 'Skip / Complete session'
        }
        aria-label={
          active.mode === 'stopwatch' ? 'Finish session' : 'Skip session'
        }
        className="px-3 py-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold flex items-center gap-1 cursor-pointer hover:opacity-85 active:scale-95 transition-transform"
      >
        {active.mode === 'stopwatch' ? (
          <>
            <Square className="w-3.5 h-3.5" /> Finish
          </>
        ) : (
          <>
            <SkipForward className="w-3.5 h-3.5" /> Skip
          </>
        )}
      </button>

      {!isZen && (
        <button
          type="button"
          onClick={() => setZenOpen(true)}
          title="Fullscreen Zen Focus Mode"
          aria-label="Enter fullscreen Zen mode"
          className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer hover:opacity-85"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      )}
    </div>
  )

  return (
    <div className="space-y-3">
      {/* Main Timer Hero Card */}
      <section className="bujo-card overflow-visible" aria-label="Focus Timer">
        <div className="bujo-header-strip flex-wrap">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Focus Timer Studio
          </span>
          <div className="flex items-center gap-1.5 tracking-normal normal-case">
            <select
              value={settings.timerSkin}
              onChange={(e) =>
                onUpdateSettings({ timerSkin: e.target.value as TimerSkinId })
              }
              aria-label="Timer visual skin"
              className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-semibold"
            >
              {SKINS.map((sk) => (
                <option key={sk.id} value={sk.id}>
                  Skin: {sk.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              aria-expanded={settingsOpen}
              className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Settings2 className="w-3 h-3" /> Timer Settings
            </button>
          </div>
        </div>

        <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Left/Center: Mode Tabs + Animated Timer Visual + Controls (7 cols) */}
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {MODE_TABS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSwitchMode(m.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer smooth-transition ${
                    active.mode === m.id
                      ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)] shadow-xs'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-card)] hover:opacity-85'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {active.mode === 'custom' && active.status === 'idle' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[var(--text-muted)] font-semibold">
                  Custom minutes:
                </span>
                <input
                  type="number"
                  min={1}
                  max={240}
                  value={settings.customMinutes}
                  onChange={(e) => {
                    const m = Math.max(1, Math.min(240, Number(e.target.value) || 1))
                    onUpdateSettings({ customMinutes: m })
                    onUpdateActive({ plannedSec: m * 60 })
                  }}
                  aria-label="Custom timer duration minutes"
                  className="w-16 px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-center font-bold tabular-nums"
                />
              </div>
            )}

            <TimerVisual
              skin={settings.timerSkin}
              mode={active.mode}
              status={active.status}
              remainingSec={
                active.mode === 'stopwatch' ? elapsedSec : remainingSec
              }
              progressFrac={progressFrac}
              cycleCount={active.cycleCount}
              sessionsBeforeLongBreak={settings.sessionsBeforeLongBreak}
              celebrating={celebrating}
            />

            {celebrating && (
              <div className="px-4 py-1.5 rounded-full bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)] text-xs font-bold animate-sprout-pop">
                🎉 Session complete! Amazing focus!
              </div>
            )}

            {/* Post-Session Task Reflection Prompt ("Did you finish this task?") */}
            {postSessionTaskPrompt && (
              <div className="w-full max-w-md rounded-xl border-2 border-[var(--title-green)] bg-[var(--bg-subtle)] p-3 space-y-2 text-xs">
                <div className="font-bold text-[var(--title-green)]">
                  ✅ Session done! Did you finish &ldquo;{postSessionTaskPrompt.taskTitle}&rdquo;?
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onCompleteLinkedTask?.(postSessionTaskPrompt.taskId)
                      if (sessionNoteDraft.trim() || sessionInterruptions > 0) {
                        onLogTaskNoteOrInterruption?.(
                          postSessionTaskPrompt.taskId,
                          sessionNoteDraft,
                          sessionInterruptions,
                        )
                      }
                      setSessionNoteDraft('')
                      setSessionInterruptions(0)
                      onDismissPostSessionPrompt?.()
                    }}
                    className="px-3 py-1 rounded-lg bg-[var(--title-green)] text-white font-bold cursor-pointer"
                  >
                    Done! 🎉
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (sessionNoteDraft.trim() || sessionInterruptions > 0) {
                        onLogTaskNoteOrInterruption?.(
                          postSessionTaskPrompt.taskId,
                          sessionNoteDraft,
                          sessionInterruptions,
                        )
                      }
                      setSessionNoteDraft('')
                      setSessionInterruptions(0)
                      onDismissPostSessionPrompt?.()
                      onSwitchMode('pomodoro')
                      onStartOrResume()
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[var(--header-strip)] text-[var(--header-strip-text)] font-bold cursor-pointer"
                  >
                    Need Another Session
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDismissPostSessionPrompt?.()
                      onSwitchMode('shortBreak')
                      onStartOrResume()
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold cursor-pointer"
                  >
                    Take a Break
                  </button>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={sessionNoteDraft}
                    onChange={(e) => setSessionNoteDraft(e.target.value)}
                    placeholder="Add session note (optional)..."
                    className="flex-1 px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => setSessionInterruptions((c) => c + 1)}
                    className="px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] font-semibold cursor-pointer"
                  >
                    +1 Interrupt ({sessionInterruptions})
                  </button>
                </div>
              </div>
            )}

            {renderControls(false)}
          </div>

          {/* Right: Task Label, Category, Linked Habit, Ambient Audio (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            {/* What are you working on? */}
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  What are you working on?
                </span>
                <input
                  type="text"
                  value={active.taskLabel}
                  onChange={(e) => onUpdateActive({ taskLabel: e.target.value })}
                  placeholder="e.g., Ship feature, Read Ch. 4, Study notes..."
                  aria-label="What are you working on"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-medium"
                />
              </label>

              {/* Category Pills */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Category
                  </span>
                  <button
                    type="button"
                    onClick={() => setNewCatOpen((v) => !v)}
                    className="text-[10px] font-bold text-[var(--title-green)] cursor-pointer"
                  >
                    {newCatOpen ? 'Cancel' : '+ Category'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const selected = active.categoryId === cat.id
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => onUpdateActive({ categoryId: cat.id })}
                        style={{
                          borderColor: selected ? cat.color : 'var(--border-card)',
                          backgroundColor: selected
                            ? `${cat.color}28`
                            : 'var(--bg-card)',
                        }}
                        className="px-2.5 py-1 rounded-full border text-[11px] font-semibold flex items-center gap-1 cursor-pointer smooth-transition"
                      >
                        <span>{cat.emoji}</span>
                        <span>{cat.name}</span>
                      </button>
                    )
                  })}
                </div>

                {newCatOpen && (
                  <div className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] p-2 space-y-2 text-xs">
                    <div className="flex gap-1.5">
                      <select
                        value={newCatEmoji}
                        onChange={(e) => setNewCatEmoji(e.target.value)}
                        className="px-1.5 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-input)]"
                      >
                        {EMOJI_CHOICES.slice(0, 14).map((em, i) => (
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
                        className="flex-1 px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-input)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newCatName.trim()) return
                          const cat: FocusCategory = {
                            id: `cat-${Date.now().toString(36)}`,
                            name: newCatName.trim(),
                            emoji: newCatEmoji,
                            color: newCatColor,
                          }
                          onAddCategory(cat)
                          onUpdateActive({ categoryId: cat.id })
                          setNewCatName('')
                          setNewCatOpen(false)
                        }}
                        className="px-2.5 py-1 rounded bg-[var(--title-green)] text-white font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {HABIT_COLOR_CHOICES.map((c) => (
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
                  </div>
                )}
              </div>

              {/* Linked Task & Goal + Subtasks inside Timer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Link Task
                  </span>
                  <select
                    value={active.linkedTaskId ?? ''}
                    onChange={(e) => {
                      const tid = e.target.value || null
                      const found = tasks.find((t) => t.id === tid)
                      onUpdateActive({
                        linkedTaskId: tid,
                        taskLabel: found ? found.title : active.taskLabel,
                        linkedGoalId: found?.goalId ?? active.linkedGoalId,
                        linkedHabitId: found?.linkedHabitId ?? active.linkedHabitId,
                      })
                    }}
                    aria-label="Link focus session to task"
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs"
                  >
                    <option value="">No task linked</option>
                    {openTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.completedPomodoros}/{t.estimatedPomodoros})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Link Goal
                  </span>
                  <select
                    value={effectiveGoalId ?? ''}
                    onChange={(e) =>
                      onUpdateActive({ linkedGoalId: e.target.value || null })
                    }
                    aria-label="Link focus session to goal"
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs"
                  >
                    <option value="">No goal linked</option>
                    {activeGoals.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.emoji} {g.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Active Task Subtasks & Quick Complete inside Timer */}
              {linkedTask && (
                <div className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold truncate">
                      📌 {linkedTask.title} ({linkedTask.completedPomodoros}/{linkedTask.estimatedPomodoros} poms)
                    </span>
                    {linkedTask.status !== 'done' && onCompleteLinkedTask && (
                      <button
                        type="button"
                        onClick={() => onCompleteLinkedTask(linkedTask.id)}
                        className="px-2 py-0.5 rounded bg-[var(--title-green)] text-white text-[10px] font-bold shrink-0 cursor-pointer"
                      >
                        ✓ Mark Complete
                      </button>
                    )}
                  </div>
                  {linkedTask.subtasks.length > 0 && (
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {linkedTask.subtasks.map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onToggleSubtask?.(linkedTask.id, st.id)}
                          className="w-full flex items-center gap-2 text-left text-[11px] py-0.5 cursor-pointer hover:opacity-80"
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                              st.done
                                ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
                                : 'border-[var(--accent-primary)]'
                            }`}
                          >
                            {st.done && <Check className="w-2.5 h-2.5" strokeWidth={3} />}
                          </span>
                          <span className={st.done ? 'line-through opacity-55' : ''}>
                            {st.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Live Mini Goal Progress Ring */}
              {linkedGoal && linkedGoalProg && (
                <div className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] p-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SvgDonut
                      pct={linkedGoalProg.pct}
                      color={linkedGoal.color}
                      size={40}
                      strokeWidth={4.5}
                      centerTop={<span className="text-[9px] font-bold">{linkedGoalProg.pct}%</span>}
                      ariaLabel="Linked goal progress"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate flex items-center gap-1">
                        <Target className="w-3 h-3" style={{ color: linkedGoal.color }} />
                        {linkedGoal.emoji} {linkedGoal.title}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {linkedGoalProg.current}/{linkedGoalProg.target} {linkedGoal.unitLabel}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Task Queue Toggle + Suggested Next Task */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
                {onToggleTaskQueue && (
                  <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={taskQueueEnabled}
                      onChange={onToggleTaskQueue}
                    />
                    <span>Task Queue mode (auto-queue next)</span>
                  </label>
                )}
                {suggestedNext && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateActive({
                        linkedTaskId: suggestedNext.id,
                        taskLabel: suggestedNext.title,
                        linkedGoalId: suggestedNext.goalId ?? null,
                        linkedHabitId: suggestedNext.linkedHabitId ?? null,
                      })
                      onNotify(`Queued next: "${suggestedNext.title}" 🚀`)
                    }}
                    className="px-2 py-1 rounded-lg bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[10px] font-bold cursor-pointer truncate max-w-full"
                    title={`Next best task: ${suggestedNext.title}`}
                  >
                    Next: {suggestedNext.title.slice(0, 26)}...
                  </button>
                )}
              </div>

              {/* Linked Habit (auto-checks off on completion) */}
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Link Habit (auto-check when session finishes)
                </span>
                <select
                  value={active.linkedHabitId ?? ''}
                  onChange={(e) =>
                    onUpdateActive({ linkedHabitId: e.target.value || null })
                  }
                  aria-label="Link focus session to habit"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs"
                >
                  <option value="">None</option>
                  {activeHabits.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.emoji} {h.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Ambient Soundscapes & Alert Sound */}
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  Ambient Soundscape
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ambientMuted: !settings.ambientMuted })
                  }
                  aria-label={settings.ambientMuted ? 'Unmute ambient sound' : 'Mute ambient sound'}
                  className="p-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] cursor-pointer"
                >
                  {settings.ambientMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 text-[var(--title-green)]" />
                  )}
                </button>
              </div>

              <div className="grid grid-cols-5 gap-1 text-[10px] font-semibold">
                {(
                  [
                    ['none', 'Off'],
                    ['rain', '🌧️ Rain'],
                    ['lofi', '🎧 Lo-Fi'],
                    ['white-noise', '🌊 Noise'],
                    ['cafe', '☕ Cafe'],
                  ] as Array<[AmbientSoundId, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ ambientSound: id, ambientMuted: false })
                    }
                    className={`py-1.5 px-1 rounded-lg border text-center cursor-pointer truncate ${
                      settings.ambientSound === id && !settings.ambientMuted
                        ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-card)] border-[var(--border-card)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-[10px]">
                <span className="text-[var(--text-muted)] w-14">Ambient</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.ambientVolume}
                  onChange={(e) =>
                    onUpdateSettings({ ambientVolume: parseFloat(e.target.value) })
                  }
                  aria-label="Ambient volume"
                  className="flex-1"
                />
              </div>

              <div className="flex items-center gap-2 pt-1 border-t border-[var(--border-cell)] text-[10px]">
                <span className="text-[var(--text-muted)] w-14">Alert</span>
                <select
                  value={settings.soundId}
                  onChange={(e) =>
                    onUpdateSettings({ soundId: e.target.value as AlertSoundId })
                  }
                  aria-label="Completion sound"
                  className="px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)]"
                >
                  <option value="zen-bell">🔔 Zen Bell</option>
                  <option value="soft-chime">✨ Soft Chime</option>
                  <option value="arcade-spark">⚡ Arcade Spark</option>
                  <option value="forest-gong">🌿 Forest Gong</option>
                </select>
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={settings.soundVolume}
                  onChange={(e) =>
                    onUpdateSettings({ soundVolume: parseFloat(e.target.value) })
                  }
                  aria-label="Alert volume"
                  className="flex-1"
                />
                <button
                  type="button"
                  onClick={() =>
                    soundEngine.playAlert(settings.soundId, settings.soundVolume)
                  }
                  className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold cursor-pointer"
                >
                  Test
                </button>
              </div>

              {playlistsStore && onUpdatePlaylists && (
                <div className="pt-1.5 border-t border-[var(--border-cell)] space-y-1.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold text-[var(--text-secondary)]">
                      Synced Focus Playlists
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const name = window.prompt('Playlist name:', 'Evening Focus Mix')
                        if (!name?.trim()) return
                        const ambientChoice =
                          settings.ambientSound === 'none' ? 'lofi' : settings.ambientSound
                        const item = createPlaylistItem({
                          name: name.trim(),
                          emoji: '🎵',
                          color: '#F29BB5',
                          description: 'Custom focus sound preset',
                          tracks: [
                            {
                              id: `tr-${Date.now().toString(36)}`,
                              title: `${ambientChoice} mix`,
                              artist: 'Custom',
                              ambientId: ambientChoice,
                            },
                          ],
                        })
                        onUpdatePlaylists({
                          activePlaylistId: item.id,
                          playlists: [...playlistsStore.playlists, item],
                        })
                      }}
                      className="px-1.5 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold cursor-pointer hover:opacity-85"
                    >
                      + Save Mix
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {playlistsStore.playlists
                      .filter((pl) => !pl.deletedAt)
                      .map((pl) => {
                        const activePl = playlistsStore.activePlaylistId === pl.id
                        return (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                              const trackAmbient = pl.tracks[0]?.ambientId
                              onUpdatePlaylists({
                                ...playlistsStore,
                                activePlaylistId: pl.id,
                              })
                              if (trackAmbient) {
                                onUpdateSettings({
                                  ambientSound: trackAmbient,
                                  ambientMuted: false,
                                })
                              }
                            }}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer transition-colors ${
                              activePl
                                ? 'bg-[var(--title-green)] text-white border-[var(--title-green)]'
                                : 'bg-[var(--bg-card)] border-[var(--border-card)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {pl.emoji} {pl.name}
                          </button>
                        )
                      })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible Timer Customization Panel */}
        {settingsOpen && (
          <div className="border-t border-[var(--border-card)] bg-[var(--bg-subtle)] p-3.5 space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                ['Focus (min)', 'focusMinutes', settings.focusMinutes, 1, 180],
                ['Short Break', 'shortBreakMinutes', settings.shortBreakMinutes, 1, 60],
                ['Long Break', 'longBreakMinutes', settings.longBreakMinutes, 1, 90],
                ['Deep Focus', 'deepFocusMinutes', settings.deepFocusMinutes, 45, 180],
                ['Cycles / Long', 'sessionsBeforeLongBreak', settings.sessionsBeforeLongBreak, 2, 8],
              ].map(([label, key, val, min, max]) => (
                <label key={String(key)} className="space-y-1">
                  <span className="text-[10px] text-[var(--text-muted)] font-semibold">
                    {label}
                  </span>
                  <input
                    type="number"
                    min={Number(min)}
                    max={Number(max)}
                    value={Number(val)}
                    onChange={(e) => {
                      const n = Math.max(
                        Number(min),
                        Math.min(Number(max), Math.round(Number(e.target.value) || 1)),
                      )
                      onUpdateSettings({ [key]: n } as Partial<TimerSettings>)
                      if (active.status === 'idle') {
                        onUpdateActive({
                          plannedSec: getModeDurationSec(active.mode, {
                            ...settings,
                            [key]: n,
                          }),
                        })
                      }
                    }}
                    className="w-full px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-card)] tabular-nums font-semibold"
                  />
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoStartBreaks}
                  onChange={(e) =>
                    onUpdateSettings({ autoStartBreaks: e.target.checked })
                  }
                />
                <span>Auto-start breaks</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoStartNextSession}
                  onChange={(e) =>
                    onUpdateSettings({ autoStartNextSession: e.target.checked })
                  }
                />
                <span>Auto-start next focus</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoCheckLinkedHabit}
                  onChange={(e) =>
                    onUpdateSettings({ autoCheckLinkedHabit: e.target.checked })
                  }
                />
                <span>Auto-check linked habit</span>
              </label>

              <div className="flex items-center gap-1.5 ml-auto">
                <span className="text-[var(--text-muted)]">Daily goal:</span>
                <select
                  value={settings.dailyGoalMode}
                  onChange={(e) =>
                    onUpdateSettings({
                      dailyGoalMode: e.target.value as 'minutes' | 'sessions',
                    })
                  }
                  className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)]"
                >
                  <option value="minutes">Minutes</option>
                  <option value="sessions">Sessions</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={
                    settings.dailyGoalMode === 'sessions'
                      ? settings.dailyGoalSessions
                      : settings.dailyGoalMinutes
                  }
                  onChange={(e) => {
                    const n = Math.max(1, Math.round(Number(e.target.value) || 1))
                    onUpdateSettings(
                      settings.dailyGoalMode === 'sessions'
                        ? { dailyGoalSessions: n }
                        : { dailyGoalMinutes: n },
                    )
                  }}
                  className="w-16 px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] tabular-nums"
                />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Analytics, Heatmap, Charts, Badges, History Log */}
      <TimerAnalytics
        sessions={sessions}
        categories={categories}
        settings={settings}
        onDeleteSession={onDeleteSession}
        onUpdateSession={onUpdateSession}
        onExportCsv={handleExportCsv}
        onExportJson={handleExportJson}
      />

      {/* Fullscreen Zen Focus Mode */}
      {zenOpen && (
        <div
          className="fixed inset-0 z-50 bg-[var(--bg-canvas)] flex flex-col items-center justify-center p-6 gap-6"
          role="dialog"
          aria-modal="true"
          aria-label="Zen Focus Mode"
        >
          <button
            type="button"
            onClick={() => setZenOpen(false)}
            className="absolute top-5 right-5 px-3 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" /> Exit Zen
          </button>

          {active.taskLabel && (
            <div className="px-4 py-1.5 rounded-full bg-[var(--header-strip)] text-[var(--header-strip-text)] text-xs font-bold">
              🎯 {active.taskLabel}
            </div>
          )}

          <TimerVisual
            skin={settings.timerSkin}
            mode={active.mode}
            status={active.status}
            remainingSec={
              active.mode === 'stopwatch' ? elapsedSec : remainingSec
            }
            progressFrac={progressFrac}
            cycleCount={active.cycleCount}
            sessionsBeforeLongBreak={settings.sessionsBeforeLongBreak}
            celebrating={celebrating}
            isZenFullscreen
          />

          {renderControls(true)}
        </div>
      )}
    </div>
  )
}
