import React from 'react'
import { Check, Plus } from 'lucide-react'
import { DONUT_COLORS } from '../constants/palette'
import type { MonthlyGoal } from '../types/habit'
import type { MonthlySectionStats } from '../utils/stats'
import { SproutBadgeIcon } from './BotanicalIcons'
import { SvgDonut } from './SvgDonut'

interface MonthlyHabitsSectionProps {
  title: string
  goals: MonthlyGoal[]
  monthlyStats: MonthlySectionStats
  learningNotes: string[]
  onToggleGoal: (goalId: string) => void
  onUpdateGoalText: (goalId: string, text: string) => void
  onUpdateLearningNote: (index: number, text: string) => void
  onAddLearningNote: () => void
}

export const MonthlyHabitsSection: React.FC<MonthlyHabitsSectionProps> = ({
  title,
  goals,
  monthlyStats,
  learningNotes,
  onToggleGoal,
  onUpdateGoalText,
  onUpdateLearningNote,
  onAddLearningNote,
}) => {
  const peachHex = DONUT_COLORS.monthly

  return (
    <section className="bujo-card" aria-label="Monthly habits and learning">
      <div className="bujo-header-strip">
        <span>{title}</span>
        <span className="text-[9px] font-semibold tracking-wider opacity-80">
          {monthlyStats.done} / {monthlyStats.total} done ({monthlyStats.pct}%)
        </span>
      </div>

      <div className="p-3 grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        {/* Two-column Checklist of 14 Goals + Peach Progress Bar (8 cols) */}
        <div className="xl:col-span-8 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 flex flex-col justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
            {goals.map((goal, idx) => {
              const hasText = goal.text.trim().length > 0
              return (
                <div
                  key={goal.id}
                  className="flex items-center gap-2 pb-1 border-b border-[var(--border-cell)]"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={goal.done}
                    aria-label={`Monthly goal ${idx + 1}: ${goal.text || 'empty'}`}
                    onClick={() => onToggleGoal(goal.id)}
                    style={{
                      borderColor: peachHex,
                      backgroundColor: goal.done ? peachHex : 'var(--bg-card)',
                    }}
                    className="w-4 h-4 rounded-[4px] border-[1.5px] flex items-center justify-center shrink-0 cursor-pointer smooth-transition"
                  >
                    {goal.done && (
                      <Check className="w-2.5 h-2.5 text-white" strokeWidth={3.2} />
                    )}
                  </button>
                  <input
                    type="text"
                    value={goal.text}
                    onChange={(e) => onUpdateGoalText(goal.id, e.target.value)}
                    placeholder={`Monthly goal ${idx + 1}...`}
                    aria-label={`Monthly goal ${idx + 1} text`}
                    className={`flex-1 min-w-0 bg-transparent text-xs border-0 focus:outline-none truncate smooth-transition ${
                      goal.done && hasText
                        ? 'line-through opacity-50'
                        : 'text-[var(--text-primary)]'
                    } placeholder:text-[var(--text-muted)]/55`}
                  />
                </div>
              )
            })}
          </div>

          {/* Donut + Full-Width Peach Progress Bar */}
          <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
            <div className="flex items-center gap-2.5 shrink-0">
              <SvgDonut
                pct={monthlyStats.pct}
                color={peachHex}
                size={64}
                strokeWidth={7}
                centerTop={<span className="text-sm">{monthlyStats.pct}%</span>}
                ariaLabel={`Monthly goals completion ${monthlyStats.pct}%`}
              />
              <div className="text-xs font-bold whitespace-nowrap">
                {monthlyStats.done} / {monthlyStats.total} done
              </div>
            </div>

            <div className="flex-1 w-full space-y-1">
              <div className="flex items-center justify-between text-[10px] font-semibold text-[var(--text-muted)]">
                <span>Monthly Goals Progress</span>
                <span className="tabular-nums">{monthlyStats.pct}%</span>
              </div>
              <div className="h-3 w-full rounded-full bg-[var(--bg-subtle)] border border-[var(--border-cell)] overflow-hidden">
                <div
                  className="h-full rounded-full smooth-transition"
                  style={{
                    width: `${monthlyStats.pct}%`,
                    backgroundColor: peachHex,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Learning Lined Notes Area with Sprout Bullets (4 cols) */}
        <div className="xl:col-span-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                Monthly Learning
              </span>
              <button
                type="button"
                onClick={onAddLearningNote}
                className="no-print text-[10px] font-semibold text-[var(--title-green)] flex items-center gap-0.5 cursor-pointer hover:opacity-80"
              >
                <Plus className="w-3 h-3" /> Add line
              </button>
            </div>

            <div className="lined-paper bg-[var(--bg-card)] rounded-lg border border-[var(--border-cell)] px-2.5 py-1">
              {learningNotes.map((note, idx) => (
                <div key={idx} className="flex items-center gap-2 min-h-[28px]">
                  <SproutBadgeIcon className="w-3.5 h-3.5 text-[var(--title-green)] shrink-0" />
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => onUpdateLearningNote(idx, e.target.value)}
                    placeholder="What did you learn this month?"
                    aria-label={`Monthly learning note ${idx + 1}`}
                    className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/55 border-0 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="mt-2 text-[10px] text-[var(--text-muted)]">
            Capture systems that worked, friction points, and small wins.
          </div>
        </div>
      </div>
    </section>
  )
}
