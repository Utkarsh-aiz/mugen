import React from 'react'
import { Check } from 'lucide-react'
import { DONUT_COLORS, getWeekColorSpec } from '../constants/palette'
import type { WeeklyColumn } from '../types/habit'
import type { WeeklySectionStats } from '../utils/stats'
import { SvgDonut } from './SvgDonut'

interface WeeklyHabitsSectionProps {
  title: string
  columns: WeeklyColumn[]
  weeklyStats: WeeklySectionStats
  resolvedTheme: 'light' | 'dark'
  onToggleTask: (colKey: string, taskId: string) => void
  onUpdateTaskText: (colKey: string, taskId: string, text: string) => void
}

export const WeeklyHabitsSection: React.FC<WeeklyHabitsSectionProps> = ({
  title,
  columns,
  weeklyStats,
  resolvedTheme,
  onToggleTask,
  onUpdateTaskText,
}) => {
  return (
    <section className="bujo-card" aria-label="Weekly habits">
      <div className="bujo-header-strip">
        <span>{title}</span>
        <span className="text-[9px] font-semibold tracking-wider opacity-80">
          {weeklyStats.done} / {weeklyStats.total} done ({weeklyStats.pct}%)
        </span>
      </div>

      <div className="p-3 grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        {/* Week 1..5 + Extra Habits Columns */}
        <div className="xl:col-span-10 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
          {columns.map((col, idx) => {
            const weekSpec = getWeekColorSpec(idx + 1)
            const colStat = weeklyStats.perColumn[idx]
            const pct = colStat?.pct ?? 0

            return (
              <div
                key={col.key}
                className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] flex flex-col justify-between overflow-hidden"
              >
                <div>
                  <div
                    style={{
                      backgroundColor:
                        resolvedTheme === 'dark'
                          ? weekSpec.headerBgDark
                          : weekSpec.headerBgLight,
                    }}
                    className="px-2.5 py-1.5 border-b border-[var(--border-cell)] flex items-center justify-between text-[10px] font-bold uppercase tracking-wider"
                  >
                    <span>{col.title}</span>
                    <span className="tabular-nums">
                      {colStat?.done ?? 0}/{colStat?.total ?? 0}
                    </span>
                  </div>

                  <div className="p-2 space-y-1.5">
                    {col.tasks.map((task, tIdx) => {
                      const hasText = task.text.trim().length > 0
                      return (
                        <div key={task.id} className="flex items-center gap-1.5">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={task.done}
                            aria-label={`${col.title} task ${tIdx + 1}: ${task.text || 'empty'}`}
                            onClick={() => onToggleTask(col.key, task.id)}
                            style={{
                              borderColor: weekSpec.hex,
                              backgroundColor: task.done
                                ? weekSpec.hex
                                : 'var(--bg-card)',
                            }}
                            className="w-3.5 h-3.5 rounded-[4px] border-[1.5px] flex items-center justify-center shrink-0 cursor-pointer smooth-transition"
                          >
                            {task.done && (
                              <Check className="w-2.5 h-2.5 text-white" strokeWidth={3.2} />
                            )}
                          </button>

                          <input
                            type="text"
                            value={task.text}
                            onChange={(e) =>
                              onUpdateTaskText(col.key, task.id, e.target.value)
                            }
                            placeholder="Add weekly task..."
                            aria-label={`${col.title} task ${tIdx + 1}`}
                            className={`flex-1 min-w-0 bg-transparent text-[11px] border-0 focus:outline-none truncate smooth-transition ${
                              task.done && hasText
                                ? 'line-through opacity-50'
                                : 'text-[var(--text-primary)]'
                            } placeholder:text-[var(--text-muted)]/55`}
                          />
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Per-week % bar */}
                <div className="px-2.5 py-1.5 bg-[var(--bg-subtle)] border-t border-[var(--border-cell)] space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold tabular-nums">
                    <span className="text-[var(--text-muted)]">Progress</span>
                    <span style={{ color: weekSpec.hex }}>{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-card)] overflow-hidden">
                    <div
                      className="h-full rounded-full smooth-transition"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: weekSpec.hex,
                      }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Overall Weekly Donut Card */}
        <div className="xl:col-span-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 flex flex-col items-center justify-center text-center gap-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
            Overall Weekly
          </div>
          <SvgDonut
            pct={weeklyStats.pct}
            color={DONUT_COLORS.weekly}
            size={92}
            strokeWidth={10}
            centerTop={<span className="text-lg">{weeklyStats.pct}%</span>}
            ariaLabel={`Overall weekly tasks ${weeklyStats.pct}%`}
          />
          <div className="text-xs font-bold text-[var(--text-primary)]">
            {weeklyStats.done} / {weeklyStats.total} done
          </div>
          <div className="text-[10px] text-[var(--text-muted)]">
            Weekly reset keeps momentum steady.
          </div>
        </div>
      </div>
    </section>
  )
}
