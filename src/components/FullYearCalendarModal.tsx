import React, { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import type { MonthData, WeekStartDay } from '../types/habit'
import {
  getDaysInMonth,
  getJsDayOfWeek,
  getMonthName,
  getRelativeWeekdayIndex,
  toMonthKey,
} from '../utils/calendar'
import { loadMonthData } from '../utils/storage'

interface FullYearCalendarModalProps {
  initialYear: number
  currentMonthData: MonthData
  todayParts: { year: number; month: number; day: number }
  weekStart: WeekStartDay
  onSelectMonthDay: (monthKey: string, day?: number) => void
  onClose: () => void
}

const WEEKDAY_HEADERS_MON = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const WEEKDAY_HEADERS_SUN = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function getCellHeatColor(pct: number | null): string {
  if (pct === null) return 'var(--bg-subtle)'
  if (pct >= 90) return '#2E6F40'
  if (pct >= 70) return '#52B788'
  if (pct >= 45) return '#F2C94C'
  if (pct > 0) return '#F29BB5'
  return 'var(--bg-subtle)'
}

export const FullYearCalendarModal: React.FC<FullYearCalendarModalProps> = ({
  initialYear,
  currentMonthData,
  todayParts,
  weekStart,
  onSelectMonthDay,
  onClose,
}) => {
  const [year, setYear] = useState(initialYear)
  const weekdayLabels =
    weekStart === 'sun' ? WEEKDAY_HEADERS_SUN : WEEKDAY_HEADERS_MON

  const yearSummary = useMemo(() => {
    const months = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1
      const mKey = toMonthKey(year, m)
      const data =
        mKey === currentMonthData.monthKey
          ? currentMonthData
          : loadMonthData(mKey)
      const daysInMonth = getDaysInMonth(year, m)
      const firstWeekdayOffset = getRelativeWeekdayIndex(
        getJsDayOfWeek(year, m, 1),
        weekStart,
      )

      const activeHabits = data
        ? data.dailyHabits.filter((h) => !h.archived && h.name.trim().length > 0)
        : []

      let totalDone = 0
      let totalGoal = 0
      for (const h of activeHabits) {
        totalGoal += Math.max(1, h.goal)
      }

      const dayPcts: Record<number, number> = {}
      for (let d = 1; d <= daysInMonth; d++) {
        if (!data || activeHabits.length === 0) continue
        let done = 0
        let skips = 0
        for (const h of activeHabits) {
          const st = data.entries[h.id]?.[d] ?? 'empty'
          if (st === 'done') done += 1
          else if (st === 'skip') skips += 1
        }
        totalDone += done
        const possible = Math.max(0, activeHabits.length - skips)
        if (done > 0 && possible > 0) {
          dayPcts[d] = Math.min(100, Math.round((done / possible) * 100))
        }
      }

      const monthPct =
        totalGoal > 0 ? Math.round((totalDone / totalGoal) * 100) : null

      return {
        month: m,
        monthKey: mKey,
        name: getMonthName(m),
        daysInMonth,
        firstWeekdayOffset,
        dayPcts,
        monthPct,
        totalDone,
      }
    })

    const yearTicks = months.reduce((sum, m) => sum + m.totalDone, 0)
    return { months, yearTicks }
  }, [year, currentMonthData, weekStart])

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Full year calendar"
    >
      <div className="bujo-card w-full max-w-6xl max-h-[92vh] flex flex-col">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5" />
            Full-Year Calendar · {year}
          </span>
          <div className="flex items-center gap-2 tracking-normal normal-case">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              aria-label="Previous year"
              className="p-1 rounded bg-[var(--bg-card)] border border-[var(--border-card)] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-bold tabular-nums">{year}</span>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              aria-label="Next year"
              className="p-1 rounded bg-[var(--bg-card)] border border-[var(--border-card)] cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setYear(todayParts.year)
              }}
              className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-bold cursor-pointer"
            >
              Today ({todayParts.year})
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close full-year calendar"
              className="p-1 rounded hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-4 overflow-y-auto space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="font-semibold text-[var(--text-secondary)]">
              Total logged habit ticks in {year}:{' '}
              <strong className="text-[var(--title-green)]">
                {yearSummary.yearTicks}
              </strong>{' '}
              · Click any month or day to open it.
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F29BB5]" /> 1–44%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#F2C94C]" /> 45–69%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#52B788]" /> 70–89%
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#2E6F40]" /> 90%+
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {yearSummary.months.map((m) => (
              <div
                key={m.monthKey}
                className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectMonthDay(m.monthKey)
                      onClose()
                    }}
                    className="text-xs font-bold uppercase tracking-wider hover:text-[var(--title-green)] cursor-pointer"
                  >
                    {m.name}
                  </button>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-cell)] tabular-nums">
                    {m.monthPct !== null ? `${m.monthPct}%` : '—'}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-bold text-[var(--text-muted)]">
                  {weekdayLabels.map((lbl, idx) => (
                    <span key={idx}>{lbl}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {Array.from({ length: m.firstWeekdayOffset }).map((_, idx) => (
                    <span key={`pad-${idx}`} className="h-6" />
                  ))}
                  {Array.from({ length: m.daysInMonth }, (_, idx) => {
                    const day = idx + 1
                    const pct = m.dayPcts[day] ?? null
                    const isToday =
                      year === todayParts.year &&
                      m.month === todayParts.month &&
                      day === todayParts.day
                    const bg = getCellHeatColor(pct)
                    const darkFill = pct !== null && pct >= 70

                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => {
                          onSelectMonthDay(m.monthKey, day)
                          onClose()
                        }}
                        title={`${m.name} ${day}, ${year}${
                          pct !== null ? ` · ${pct}%` : ''
                        }`}
                        style={{
                          backgroundColor: bg,
                          color: darkFill ? '#FFFFFF' : 'var(--text-primary)',
                        }}
                        className={`h-6 rounded-md text-[10px] font-semibold tabular-nums flex items-center justify-center cursor-pointer hover:opacity-85 ${
                          isToday
                            ? 'ring-2 ring-[var(--accent-primary)] font-bold'
                            : ''
                        }`}
                      >
                        {day}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
