import React, { useEffect, useRef, useState } from 'react'
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  Flame,
  GripVertical,
  Minus,
  MoreHorizontal,
  Plus,
  RotateCcw,
  StickyNote,
  Trash2,
} from 'lucide-react'
import { EMOJI_CHOICES, HABIT_COLOR_CHOICES } from '../constants/palette'
import type { CellStatus, DailyHabit, DayMeta } from '../types/habit'
import type { NotePage } from '../types/notes'
import type { WeekGroup } from '../utils/calendar'
import type { DailyOverviewStats } from '../utils/stats'

interface DailyHabitsGridProps {
  title: string
  habits: DailyHabit[]
  entries: Record<string, Record<number, CellStatus>>
  dayMeta: Record<number, DayMeta>
  weeks: WeekGroup[]
  daily: DailyOverviewStats
  isCurrentMonth: boolean
  todayDay: number
  focusedDay: number
  heatmapView: boolean
  resolvedTheme: 'light' | 'dark'
  onSetCell: (
    habitId: string,
    day: number,
    status: CellStatus,
    recordUndo?: boolean,
  ) => void
  onUpdateHabit: (habitId: string, patch: Partial<DailyHabit>) => void
  onAddHabit: () => void
  onDeleteHabit: (habitId: string) => void
  onReorderHabits: (fromIndex: number, toIndex: number) => void
  onUpdateDayMeta: (day: number, patch: Partial<DayMeta>) => void
  onFocusDay: (day: number) => void
  linkedNotesByHabit?: Record<string, NotePage[]>
  onOpenLinkedNote?: (pageId: string) => void
}

export const DailyHabitsGrid: React.FC<DailyHabitsGridProps> = ({
  title,
  habits,
  entries,
  dayMeta,
  weeks,
  daily,
  isCurrentMonth,
  todayDay,
  focusedDay,
  heatmapView,
  resolvedTheme,
  onSetCell,
  onUpdateHabit,
  onAddHabit,
  onDeleteHabit,
  onReorderHabits,
  onUpdateDayMeta,
  onFocusDay,
  linkedNotesByHabit,
  onOpenLinkedNote,
}) => {
  const [skipBrush, setSkipBrush] = useState(false)
  const [editingMenuHabitId, setEditingMenuHabitId] = useState<string | null>(null)
  const [notePopoverDay, setNotePopoverDay] = useState<number | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [dragHabitIdx, setDragHabitIdx] = useState<number | null>(null)

  // Pointer click-drag painting state
  const dragPaintRef = useRef<{
    active: boolean
    targetStatus: CellStatus
    seenKeys: Set<string>
  }>({ active: false, targetStatus: 'done', seenKeys: new Set() })

  const visibleHabits = habits.filter((h) => !h.archived)
  const archivedHabits = habits.filter((h) => h.archived)
  const allDays = weeks.flatMap((w) => w.days)

  useEffect(() => {
    const finishDrag = () => {
      dragPaintRef.current.active = false
      dragPaintRef.current.seenKeys.clear()
    }
    window.addEventListener('pointerup', finishDrag)
    return () => window.removeEventListener('pointerup', finishDrag)
  }, [])

  const getNextToggleStatus = (
    current: CellStatus,
    useSkip: boolean,
  ): CellStatus => {
    if (useSkip) {
      return current === 'skip' ? 'empty' : 'skip'
    }
    return current === 'done' ? 'empty' : 'done'
  }

  const handleCellPointerDown = (
    e: React.PointerEvent,
    habitId: string,
    day: number,
  ) => {
    if (e.button === 2) return // handled by onContextMenu
    e.preventDefault()
    const current = entries[habitId]?.[day] ?? 'empty'
    const useSkip = skipBrush || e.shiftKey || e.altKey
    const targetStatus = getNextToggleStatus(current, useSkip)
    dragPaintRef.current.active = true
    dragPaintRef.current.targetStatus = targetStatus
    dragPaintRef.current.seenKeys.clear()
    dragPaintRef.current.seenKeys.add(`${habitId}:${day}`)
    onFocusDay(day)
    onSetCell(habitId, day, targetStatus, true)
  }

  const handleCellPointerEnter = (habitId: string, day: number) => {
    if (!dragPaintRef.current.active) return
    const key = `${habitId}:${day}`
    if (!dragPaintRef.current.seenKeys.has(key)) {
      dragPaintRef.current.seenKeys.add(key)
      onFocusDay(day)
      onSetCell(habitId, day, dragPaintRef.current.targetStatus, false)
    }
  }

  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    rowIdx: number,
    colIdx: number,
    habitId: string,
    day: number,
  ) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      const current = entries[habitId]?.[day] ?? 'empty'
      onFocusDay(day)
      onSetCell(habitId, day, getNextToggleStatus(current, skipBrush || e.shiftKey))
      return
    }
    if (e.key === 's' || e.key === 'S') {
      e.preventDefault()
      const current = entries[habitId]?.[day] ?? 'empty'
      onFocusDay(day)
      onSetCell(habitId, day, getNextToggleStatus(current, true))
      return
    }

    let nextRow = rowIdx
    let nextCol = colIdx
    if (e.key === 'ArrowRight') nextCol = Math.min(allDays.length - 1, colIdx + 1)
    else if (e.key === 'ArrowLeft') nextCol = Math.max(0, colIdx - 1)
    else if (e.key === 'ArrowDown') nextRow = Math.min(visibleHabits.length - 1, rowIdx + 1)
    else if (e.key === 'ArrowUp') nextRow = Math.max(0, rowIdx - 1)
    else return

    e.preventDefault()
    const targetEl = document.querySelector<HTMLButtonElement>(
      `[data-grid-cell="${nextRow}-${nextCol}"]`,
    )
    targetEl?.focus()
  }

  const activeNoteDayMeta = notePopoverDay ? dayMeta[notePopoverDay] : undefined

  return (
    <section className="bujo-card" aria-label="Daily habits grid">
      {/* Section Header */}
      <div className="bujo-header-strip flex-wrap">
        <span>{title}</span>
        <div className="no-print flex items-center gap-2 tracking-normal normal-case font-medium text-[10px]">
          <button
            type="button"
            onClick={() => setSkipBrush((v) => !v)}
            aria-pressed={skipBrush}
            title="Rest / skip day brush (or right-click / Shift+click any cell)"
            className={`px-2 py-0.5 rounded-full border cursor-pointer flex items-center gap-1 ${
              skipBrush
                ? 'bg-slate-600 text-white border-slate-500'
                : 'bg-[var(--bg-card)] text-[var(--text-secondary)] border-[var(--border-card)]'
            }`}
          >
            <Minus className="w-2.5 h-2.5" />
            <span>{skipBrush ? 'Rest-day mode ON' : 'Rest-day mode'}</span>
          </button>

          {archivedHabits.length > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((v) => !v)}
              className="px-2 py-0.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] cursor-pointer flex items-center gap-1"
            >
              <Archive className="w-2.5 h-2.5" />
              <span>Archived ({archivedHabits.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onAddHabit}
            className="px-2 py-0.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-primary)] font-semibold cursor-pointer flex items-center gap-1 hover:opacity-85"
          >
            <Plus className="w-2.5 h-2.5" />
            <span>Add habit</span>
          </button>
        </div>
      </div>

      {/* Main Dense Sheet Grid + Right Progress Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12">
        {/* Left + Center Grid (10 cols on XL, scrollable horizontally on narrow viewports) */}
        <div className="xl:col-span-9 overflow-x-auto thin-scroll border-b xl:border-b-0 xl:border-r border-[var(--border-card)]">
          <div className="min-w-[820px]">
            {/* Week Header Row */}
            <div className="flex border-b border-[var(--border-card)]">
              <div className="w-[218px] shrink-0 sticky left-0 z-20 bg-[var(--bg-card)] border-r border-[var(--border-card)] px-2.5 py-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                <span>Habit</span>
                <span className="text-[9px] font-normal">Drag · Type</span>
              </div>
              <div
                className="flex-1 grid"
                style={{
                  gridTemplateColumns: `repeat(${allDays.length}, minmax(22px, 1fr))`,
                }}
              >
                {weeks.map((week) => (
                  <div
                    key={week.weekNumber}
                    style={{
                      gridColumn: `span ${week.days.length}`,
                      backgroundColor:
                        resolvedTheme === 'dark'
                          ? week.color.headerBgDark
                          : week.color.headerBgLight,
                    }}
                    className="text-center py-1 text-[9px] font-bold tracking-widest uppercase border-r border-[var(--border-cell)] last:border-r-0 truncate px-1"
                  >
                    {week.label}
                  </div>
                ))}
              </div>
            </div>

            {/* Weekday Letter + Day Number Header Row */}
            <div className="flex border-b border-[var(--border-card)] bg-[var(--bg-subtle)]">
              <div className="w-[218px] shrink-0 sticky left-0 z-20 bg-[var(--bg-subtle)] border-r border-[var(--border-card)] px-2.5 py-1 text-[9px] text-[var(--text-muted)] flex items-center justify-between">
                <span>Click day # for note</span>
                <span>Space / Drag</span>
              </div>
              <div
                className="flex-1 grid"
                style={{
                  gridTemplateColumns: `repeat(${allDays.length}, minmax(22px, 1fr))`,
                }}
              >
                {allDays.map((d) => {
                  const isToday = isCurrentMonth && d.day === todayDay
                  const isFocused = d.day === focusedDay
                  const isFuture = isCurrentMonth && d.day > todayDay
                  const meta = dayMeta[d.day]
                  const hasNote = Boolean(
                    meta?.note?.trim() || meta?.gratitude?.trim(),
                  )

                  return (
                    <button
                      key={d.day}
                      type="button"
                      onClick={() => {
                        onFocusDay(d.day)
                        setNotePopoverDay((cur) => (cur === d.day ? null : d.day))
                      }}
                      title={
                        hasNote
                          ? `Day ${d.day} Note: ${meta?.note || meta?.gratitude}`
                          : `Click to add daily note for day ${d.day}`
                      }
                      style={{
                        backgroundColor: isToday
                          ? d.weekColor.hex
                          : resolvedTheme === 'dark'
                            ? d.weekColor.tintDark
                            : d.weekColor.tintLight,
                        color: isToday ? '#FFFFFF' : 'var(--text-primary)',
                      }}
                      className={`py-1 flex flex-col items-center justify-center border-r border-[var(--border-cell)] last:border-r-0 cursor-pointer relative ${
                        isFuture && !isToday ? 'opacity-60' : ''
                      } ${isFocused && !isToday ? 'ring-1 ring-inset ring-[var(--accent-primary)]' : ''}`}
                    >
                      <span className="text-[9px] font-semibold leading-none opacity-80">
                        {d.weekdayLetter}
                      </span>
                      <span className="text-[10px] font-bold leading-tight tabular-nums mt-0.5">
                        {d.day}
                      </span>
                      {hasNote && (
                        <span
                          className="w-1 h-1 rounded-full bg-emerald-500 absolute top-0.5 right-0.5"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Habit Rows */}
            {visibleHabits.map((habit, rowIdx) => {
              const allIdx = habits.findIndex((h) => h.id === habit.id)
              const isBlank = habit.name.trim().length === 0
              const isMenuOpen = editingMenuHabitId === habit.id

              return (
                <div
                  key={habit.id}
                  draggable
                  onDragStart={() => setDragHabitIdx(allIdx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragHabitIdx !== null && dragHabitIdx !== allIdx) {
                      onReorderHabits(dragHabitIdx, allIdx)
                    }
                    setDragHabitIdx(null)
                  }}
                  className="flex border-b border-[var(--border-cell)] hover:bg-[var(--bg-subtle)]/40 relative"
                >
                  {/* Sticky Left Habit Label Column */}
                  <div className="w-[218px] shrink-0 sticky left-0 z-10 bg-[var(--bg-card)] border-r border-[var(--border-card)] px-1.5 py-1 flex items-center gap-1">
                    <span
                      className="no-print text-[var(--text-muted)] cursor-grab active:cursor-grabbing shrink-0"
                      title="Drag to reorder"
                      aria-hidden="true"
                    >
                      <GripVertical className="w-3 h-3" />
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingMenuHabitId((cur) =>
                          cur === habit.id ? null : habit.id,
                        )
                      }
                      title="Customize emoji, color, type, or reorder"
                      className="text-xs leading-none shrink-0 hover:scale-110 transition-transform cursor-pointer"
                      aria-label={`Customize ${habit.name || 'habit'}`}
                    >
                      {habit.emoji}
                    </button>
                    <input
                      type="text"
                      value={habit.name}
                      onChange={(e) =>
                        onUpdateHabit(habit.id, { name: e.target.value })
                      }
                      placeholder="Add new habit..."
                      aria-label={`Habit row ${rowIdx + 1} name`}
                      className="flex-1 min-w-0 bg-transparent text-[11px] font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 border-0 focus:outline-none truncate"
                    />
                    {habit.habitType === 'quit' && !isBlank && (
                      <span
                        title="Quit habit"
                        className="text-[9px] font-bold uppercase px-1 rounded bg-rose-500/15 text-rose-600 dark:text-rose-300 shrink-0"
                      >
                        quit
                      </span>
                    )}
                    {(() => {
                      const linked = linkedNotesByHabit?.[habit.id]
                      if (!linked || linked.length === 0 || !onOpenLinkedNote) return null
                      return (
                        <button
                          type="button"
                          onClick={() => onOpenLinkedNote(linked[0].id)}
                          title={`Open linked note (${linked.length}): ${linked.map((p) => p.title).join(', ')}`}
                          className="no-print text-[9px] font-bold px-1 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:opacity-80 cursor-pointer shrink-0"
                        >
                          📝 {linked.length}
                        </button>
                      )
                    })()}
                    <button
                      type="button"
                      onClick={() =>
                        setEditingMenuHabitId((cur) =>
                          cur === habit.id ? null : habit.id,
                        )
                      }
                      aria-label={`Manage ${habit.name || 'blank habit'}`}
                      className="no-print p-0.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] cursor-pointer shrink-0"
                    >
                      <MoreHorizontal className="w-3 h-3" />
                    </button>

                    {/* Habit Customization Popover */}
                    {isMenuOpen && (
                      <div className="no-print absolute left-2 top-8 z-40 w-60 bujo-card p-2.5 shadow-xl space-y-2 text-xs">
                        <div className="flex items-center justify-between font-bold text-[10px] uppercase tracking-wider text-[var(--text-secondary)]">
                          <span>Habit Settings</span>
                          <button
                            type="button"
                            onClick={() => setEditingMenuHabitId(null)}
                            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>

                        {/* Emoji Picker */}
                        <div>
                          <div className="text-[10px] text-[var(--text-muted)] mb-1">
                            Icon
                          </div>
                          <div className="grid grid-cols-10 gap-1">
                            {EMOJI_CHOICES.slice(0, 20).map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() => onUpdateHabit(habit.id, { emoji: em })}
                                className={`h-5 w-5 rounded flex items-center justify-center text-xs cursor-pointer ${
                                  habit.emoji === em
                                    ? 'bg-[var(--header-strip)] ring-1 ring-[var(--accent-primary)]'
                                    : 'hover:bg-[var(--bg-subtle)]'
                                }`}
                              >
                                {em}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Color Picker */}
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-[var(--text-muted)]">
                            Bar Color
                          </span>
                          <div className="flex items-center gap-1">
                            {HABIT_COLOR_CHOICES.map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => onUpdateHabit(habit.id, { color: c })}
                                aria-label={`Color ${c}`}
                                style={{ backgroundColor: c }}
                                className={`w-3.5 h-3.5 rounded-full cursor-pointer ${
                                  habit.color === c ? 'ring-2 ring-offset-1 ring-[var(--text-primary)]' : ''
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        {/* Habit Type */}
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-[var(--text-muted)]">
                            Habit Type
                          </span>
                          <div className="flex rounded-md border border-[var(--border-card)] overflow-hidden text-[10px]">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateHabit(habit.id, { habitType: 'build' })
                              }
                              className={`px-2 py-0.5 cursor-pointer ${
                                habit.habitType === 'build'
                                  ? 'bg-[var(--title-green)] text-white'
                                  : 'bg-[var(--bg-subtle)]'
                              }`}
                            >
                              Build
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateHabit(habit.id, { habitType: 'quit' })
                              }
                              className={`px-2 py-0.5 cursor-pointer ${
                                habit.habitType === 'quit'
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-[var(--bg-subtle)]'
                              }`}
                            >
                              Quit
                            </button>
                          </div>
                        </div>

                        {/* Reorder / Archive / Delete */}
                        <div className="flex items-center justify-between pt-1 border-t border-[var(--border-cell)]">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={rowIdx === 0}
                              onClick={() => {
                                const prevHabit = visibleHabits[rowIdx - 1]
                                if (!prevHabit) return
                                const prevIdx = habits.findIndex(
                                  (h) => h.id === prevHabit.id,
                                )
                                onReorderHabits(allIdx, prevIdx)
                              }}
                              aria-label="Move habit up"
                              className="p-1 rounded border border-[var(--border-card)] disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={rowIdx === visibleHabits.length - 1}
                              onClick={() => {
                                const nextHabit = visibleHabits[rowIdx + 1]
                                if (!nextHabit) return
                                const nextIdx = habits.findIndex(
                                  (h) => h.id === nextHabit.id,
                                )
                                onReorderHabits(allIdx, nextIdx)
                              }}
                              aria-label="Move habit down"
                              className="p-1 rounded border border-[var(--border-card)] disabled:opacity-35 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateHabit(habit.id, { archived: true })
                                setEditingMenuHabitId(null)
                              }}
                              className="px-2 py-0.5 rounded border border-[var(--border-card)] text-[10px] hover:bg-[var(--bg-subtle)] cursor-pointer"
                            >
                              Archive
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteHabit(habit.id)
                                setEditingMenuHabitId(null)
                              }}
                              aria-label="Delete habit"
                              className="p-1 rounded border border-rose-300 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Day Checkbox Cells */}
                  <div
                    className="flex-1 grid"
                    style={{
                      gridTemplateColumns: `repeat(${allDays.length}, minmax(22px, 1fr))`,
                    }}
                  >
                    {allDays.map((d, colIdx) => {
                      const status = entries[habit.id]?.[d.day] ?? 'empty'
                      const isToday = isCurrentMonth && d.day === todayDay
                      const isFuture = isCurrentMonth && d.day > todayDay
                      const weekHex = d.weekColor.hex

                      return (
                        <div
                          key={d.day}
                          style={{
                            backgroundColor:
                              resolvedTheme === 'dark'
                                ? d.weekColor.tintDark
                                : d.weekColor.tintLight,
                          }}
                          className={`flex items-center justify-center py-1 border-r border-[var(--border-cell)] last:border-r-0 ${
                            isToday ? 'ring-1 ring-inset ring-[var(--accent-primary)]/60' : ''
                          } ${isFuture && status === 'empty' ? 'opacity-50' : ''}`}
                        >
                          <button
                            type="button"
                            data-grid-cell={`${rowIdx}-${colIdx}`}
                            role="checkbox"
                            aria-checked={
                              status === 'done'
                                ? true
                                : status === 'skip'
                                  ? 'mixed'
                                  : false
                            }
                            aria-label={`${habit.name || `Habit ${rowIdx + 1}`}, day ${d.day}, ${status}`}
                            onPointerDown={(e) =>
                              handleCellPointerDown(e, habit.id, d.day)
                            }
                            onPointerEnter={() =>
                              handleCellPointerEnter(habit.id, d.day)
                            }
                            onContextMenu={(e) => {
                              e.preventDefault()
                              const cur = entries[habit.id]?.[d.day] ?? 'empty'
                              onSetCell(
                                habit.id,
                                d.day,
                                getNextToggleStatus(cur, true),
                              )
                            }}
                            onKeyDown={(e) =>
                              handleCellKeyDown(e, rowIdx, colIdx, habit.id, d.day)
                            }
                            style={
                              heatmapView
                                ? {
                                    backgroundColor:
                                      status === 'done'
                                        ? weekHex
                                        : status === 'skip'
                                          ? 'rgba(156,163,175,0.4)'
                                          : 'rgba(156,163,175,0.12)',
                                    borderColor: 'transparent',
                                  }
                                : {
                                    borderColor:
                                      status === 'skip' ? '#9CA3AF' : weekHex,
                                    backgroundColor:
                                      status === 'done'
                                        ? weekHex
                                        : status === 'skip'
                                          ? 'rgba(156,163,175,0.22)'
                                          : 'var(--bg-card)',
                                  }
                            }
                            className={`w-[15px] h-[15px] rounded-[4px] border-[1.5px] flex items-center justify-center cursor-pointer smooth-transition ${
                              isBlank ? 'opacity-60' : ''
                            }`}
                          >
                            {!heatmapView && status === 'done' && (
                              <Check
                                className="w-2.5 h-2.5 text-white"
                                strokeWidth={3.2}
                              />
                            )}
                            {status === 'skip' && (
                              <Minus
                                className="w-2.5 h-2.5 text-slate-500 dark:text-slate-300"
                                strokeWidth={3}
                              />
                            )}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}

            {/* Week Progress -> Row */}
            <div className="flex bg-[var(--bg-subtle)]">
              <div className="w-[218px] shrink-0 sticky left-0 z-10 bg-[var(--bg-subtle)] border-r border-[var(--border-card)] px-2.5 py-1.5 text-[10px] font-bold text-[var(--text-secondary)]">
                Week progress →
              </div>
              <div
                className="flex-1 grid"
                style={{
                  gridTemplateColumns: `repeat(${allDays.length}, minmax(22px, 1fr))`,
                }}
              >
                {daily.weekProgress.map((wp, idx) => {
                  const spanDays = weeks[idx]?.days.length ?? 1
                  return (
                    <div
                      key={wp.weekNumber}
                      style={{ gridColumn: `span ${spanDays}` }}
                      className="px-2 py-1.5 border-r border-[var(--border-cell)] last:border-r-0 flex flex-col justify-center gap-1"
                    >
                      <div className="flex items-center justify-between text-[9px] font-bold tabular-nums">
                        <span style={{ color: wp.hex }}>W{wp.weekNumber}</span>
                        <span>{wp.pct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-card)] overflow-hidden">
                        <div
                          className="h-full rounded-full smooth-transition"
                          style={{
                            width: `${Math.min(100, wp.pct)}%`,
                            backgroundColor: wp.hex,
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Progress Panel (~25% -> 3 cols on XL) */}
        <div className="xl:col-span-3 flex flex-col justify-between bg-[var(--bg-card)]">
          <div>
            {/* Progress Header */}
            <div className="grid grid-cols-12 px-2.5 py-1.5 border-b border-[var(--border-card)] bg-[var(--bg-subtle)] text-[9px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <div className="col-span-2 text-center">Goal</div>
              <div className="col-span-2 text-center">Done</div>
              <div className="col-span-2 text-center">%</div>
              <div className="col-span-2 text-center">Streak</div>
              <div className="col-span-4 pl-2">Progress</div>
            </div>

            {/* Per-Habit Stat Rows aligned with habit rows */}
            {visibleHabits.map((habit) => {
              const stats = daily.habitStatsMap[habit.id]
              const isBlank = habit.name.trim().length === 0
              const pct = stats?.pct ?? 0
              const barColor = habit.color || '#F29BB5'

              return (
                <div
                  key={habit.id}
                  className="grid grid-cols-12 items-center px-2.5 py-[3.5px] border-b border-[var(--border-cell)] text-[10px] min-h-[25px]"
                >
                  <div className="col-span-2 flex justify-center">
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={habit.goal}
                      onChange={(e) => {
                        const val = Math.max(
                          1,
                          Math.min(31, Math.round(Number(e.target.value) || 1)),
                        )
                        onUpdateHabit(habit.id, { goal: val })
                      }}
                      aria-label={`Goal for ${habit.name || 'habit'}`}
                      className="w-8 text-center rounded border border-[var(--border-cell)] bg-[var(--bg-input)] text-[10px] font-semibold tabular-nums py-0"
                    />
                  </div>
                  <div className="col-span-2 text-center font-semibold tabular-nums">
                    {isBlank ? '—' : stats?.done ?? 0}
                  </div>
                  <div
                    className="col-span-2 text-center font-bold tabular-nums"
                    style={{
                      color: pct >= 100 ? 'var(--title-green)' : 'var(--text-primary)',
                    }}
                  >
                    {isBlank ? '—' : `${pct}%`}
                  </div>
                  <div className="col-span-2 text-center font-semibold tabular-nums flex items-center justify-center gap-0.5">
                    {!isBlank && (stats?.longestStreak ?? 0) > 0 ? (
                      <>
                        <Flame className="w-3 h-3 text-orange-500 shrink-0" />
                        <span>{stats.longestStreak}</span>
                      </>
                    ) : (
                      <span className="text-[var(--text-muted)]">0</span>
                    )}
                  </div>
                  <div className="col-span-4 pl-2 flex items-center">
                    <div className="w-full h-2 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-cell)] overflow-hidden">
                      <div
                        className="h-full rounded-full smooth-transition"
                        style={{
                          width: `${isBlank ? 0 : Math.min(100, pct)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Best Week Callout Footer */}
          <div className="px-3 py-2 bg-[var(--bg-subtle)] border-t border-[var(--border-card)] flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--text-secondary)]">
              {daily.bestWeek
                ? `Best week: Week ${daily.bestWeek.weekNumber} · ${daily.bestWeek.pct}%`
                : 'Best week: —'}
            </span>
            {daily.bestWeekday && (
              <span className="text-[10px] text-[var(--text-muted)]">
                Top day: {daily.bestWeekday.name}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Daily Note & Gratitude Popover / Inline Drawer */}
      {notePopoverDay !== null && (
        <div className="no-print border-t border-[var(--border-card)] bg-[var(--bg-subtle)] px-3 py-2.5 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold shrink-0">
            <StickyNote className="w-4 h-4 text-[var(--accent-primary)]" />
            <span>Day {notePopoverDay} Reflection</span>
          </div>
          <input
            type="text"
            value={activeNoteDayMeta?.note ?? ''}
            onChange={(e) =>
              onUpdateDayMeta(notePopoverDay, { note: e.target.value })
            }
            placeholder="One-line note for this day..."
            aria-label={`One-line note for day ${notePopoverDay}`}
            className="flex-1 min-w-[200px] px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs"
          />
          <input
            type="text"
            value={activeNoteDayMeta?.gratitude ?? ''}
            onChange={(e) =>
              onUpdateDayMeta(notePopoverDay, { gratitude: e.target.value })
            }
            placeholder="Gratitude: what felt good today?"
            aria-label={`Gratitude for day ${notePopoverDay}`}
            className="flex-1 min-w-[200px] px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs"
          />
          <button
            type="button"
            onClick={() => setNotePopoverDay(null)}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-[var(--border-card)] bg-[var(--bg-card)] cursor-pointer"
          >
            Done
          </button>
        </div>
      )}

      {/* Archived Habits Drawer */}
      {showArchived && archivedHabits.length > 0 && (
        <div className="no-print border-t border-[var(--border-card)] bg-[var(--bg-subtle)] px-3 py-2 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[var(--text-muted)]">Archived:</span>
          {archivedHabits.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => onUpdateHabit(h.id, { archived: false })}
              className="px-2 py-0.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] flex items-center gap-1 cursor-pointer hover:opacity-85"
            >
              <span>{h.emoji}</span>
              <span>{h.name || 'Unnamed'}</span>
              <RotateCcw className="w-3 h-3 text-[var(--title-green)]" />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
