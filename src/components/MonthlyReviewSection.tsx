import React from 'react'
import { Award, TrendingDown, TrendingUp } from 'lucide-react'
import type { DailyOverviewStats, GamificationStats, MonthlyReviewData } from '../utils/stats'

interface MonthlyReviewSectionProps {
  title: string
  daily: DailyOverviewStats
  review: MonthlyReviewData
  gamification: GamificationStats
}

export const MonthlyReviewSection: React.FC<MonthlyReviewSectionProps> = ({
  title,
  daily,
  review,
  gamification,
}) => {
  return (
    <section className="bujo-card" aria-label="Monthly review and smart insights">
      <div className="bujo-header-strip">
        <span>{title}</span>
        <span className="text-[9px] font-semibold tracking-wider opacity-80">
          Level {gamification.level} · {gamification.xp} XP ({gamification.xpToNext} XP to next)
        </span>
      </div>

      <div className="p-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3">
        {/* Wins & Suggestions */}
        <div className="xl:col-span-5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              End-of-Month Wins
            </span>
            {review.trendDelta !== null && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  review.trendDelta >= 0
                    ? 'bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)]'
                    : 'bg-[var(--badge-behind-bg)] text-[var(--badge-behind-text)]'
                }`}
              >
                {review.trendDelta >= 0 ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {review.trendDelta >= 0 ? `+${review.trendDelta}%` : `${review.trendDelta}%`} vs last month
              </span>
            )}
          </div>

          <ul className="space-y-1 text-xs text-[var(--text-primary)]">
            {review.wins.length > 0 ? (
              review.wins.map((w, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="text-[var(--title-green)] font-bold">•</span>
                  <span>{w}</span>
                </li>
              ))
            ) : (
              <li className="text-[var(--text-muted)]">
                Log habits throughout the month to unlock personalized wins.
              </li>
            )}
          </ul>
        </div>

        {/* Gentle Suggestions + Weekday Pattern */}
        <div className="xl:col-span-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Next-Month Adjustments
          </div>
          <ul className="space-y-1 text-xs text-[var(--text-primary)]">
            {review.suggestions.map((s, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <span className="text-[var(--accent-primary)] font-bold">→</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>

          <div className="pt-1 border-t border-[var(--border-cell)] flex items-center justify-between text-[10px] text-[var(--text-muted)]">
            <span>
              Best weekday:{' '}
              <strong className="text-[var(--text-primary)]">
                {daily.bestWeekday ? `${daily.bestWeekday.name} (${daily.bestWeekday.pct}%)` : '—'}
              </strong>
            </span>
            <span>
              Dip weekday:{' '}
              <strong className="text-[var(--text-primary)]">
                {daily.worstWeekday ? `${daily.worstWeekday.name} (${daily.worstWeekday.pct}%)` : '—'}
              </strong>
            </span>
          </div>
        </div>

        {/* Badges */}
        <div className="md:col-span-2 xl:col-span-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
            <Award className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Achievements</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {gamification.badges.map((b) => (
              <div
                key={b.id}
                title={b.description}
                className={`rounded-lg border p-1.5 text-center transition-opacity ${
                  b.earned
                    ? 'border-[var(--accent-primary)] bg-[var(--header-strip)]/35'
                    : 'border-[var(--border-cell)] bg-[var(--bg-subtle)] opacity-45 grayscale'
                }`}
              >
                <div className="text-base leading-none">{b.emoji}</div>
                <div className="text-[9px] font-bold mt-1 leading-tight truncate">
                  {b.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
