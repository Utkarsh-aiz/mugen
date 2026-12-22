import React from 'react'
import { Flame } from 'lucide-react'
import { DONUT_COLORS } from '../constants/palette'
import type { DateFormatId } from '../types/habit'
import { formatDatePreference, getDaysInMonth, getMonthName, parseMonthKey } from '../utils/calendar'
import type {
  DailyOverviewStats,
  MonthlySectionStats,
  MoodWeatherSleepStats,
  WeeklySectionStats,
} from '../utils/stats'
import { SproutBadgeIcon } from './BotanicalIcons'
import { SvgDonut } from './SvgDonut'

interface SummaryBarProps {
  title: string
  monthKey: string
  focusedDay: number
  dateFormat: DateFormatId
  daily: DailyOverviewStats
  weekly: WeeklySectionStats
  monthly: MonthlySectionStats
  mws: MoodWeatherSleepStats
}

const StatusPill: React.FC<{ onTrack: boolean }> = ({ onTrack }) => (
  <span
    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap"
    style={{
      backgroundColor: onTrack ? 'var(--badge-ontrack-bg)' : 'var(--badge-behind-bg)',
      color: onTrack ? 'var(--badge-ontrack-text)' : 'var(--badge-behind-text)',
    }}
  >
    <SproutBadgeIcon className="w-3 h-3" />
    {onTrack ? 'On track' : 'Behind'}
  </span>
)

export const SummaryBar: React.FC<SummaryBarProps> = ({
  title,
  monthKey,
  focusedDay,
  dateFormat,
  daily,
  weekly,
  monthly,
  mws,
}) => {
  const { year, month } = parseMonthKey(monthKey)
  const daysInMonth = getDaysInMonth(year, month)
  const monthName = getMonthName(month)

  return (
    <section className="bujo-card" aria-label="Monthly summary">
      <div className="bujo-header-strip">
        <span>{title}</span>
        <span className="text-[9px] font-semibold tracking-wider opacity-80">
          Target pace: {daily.expectedPacePct}% · {formatDatePreference(year, month, focusedDay, dateFormat)}
        </span>
      </div>

      <div className="p-3 sm:p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-stretch">
        {/* Big Date Number + Month Title */}
        <div className="xl:col-span-2 flex items-center gap-3 px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-card)]">
          <div
            className="text-4xl sm:text-5xl font-bold tracking-tight leading-none tabular-nums"
            style={{ color: 'var(--title-green)' }}
          >
            {String(focusedDay).padStart(2, '0')}
          </div>
          <div className="min-w-0">
            <div className="text-sm sm:text-base font-bold uppercase tracking-wider truncate">
              {monthName}
            </div>
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {year} · {daysInMonth} days
            </div>
          </div>
        </div>

        {/* Three Donuts: Daily, Weekly, Monthly */}
        <div className="xl:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Daily Donut */}
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)]">
            <SvgDonut
              pct={daily.dailyPct}
              color={DONUT_COLORS.daily}
              size={64}
              strokeWidth={7}
              centerTop={<span className="text-sm">{daily.dailyPct}%</span>}
              ariaLabel={`Daily completion ${daily.dailyPct}%`}
            />
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Daily
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap">
                {daily.totalTicks} of {daily.totalGoalTicks} ticks
              </div>
              <StatusPill onTrack={daily.onTrack} />
            </div>
          </div>

          {/* Weekly Donut */}
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)]">
            <SvgDonut
              pct={weekly.pct}
              color={DONUT_COLORS.weekly}
              size={64}
              strokeWidth={7}
              centerTop={<span className="text-sm">{weekly.pct}%</span>}
              ariaLabel={`Weekly completion ${weekly.pct}%`}
            />
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Weekly
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap">
                {weekly.done} of {weekly.total} tasks
              </div>
              <StatusPill onTrack={weekly.onTrack} />
            </div>
          </div>

          {/* Monthly Donut */}
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)]">
            <SvgDonut
              pct={monthly.pct}
              color={DONUT_COLORS.monthly}
              size={64}
              strokeWidth={7}
              centerTop={<span className="text-sm">{monthly.pct}%</span>}
              ariaLabel={`Monthly goals completion ${monthly.pct}%`}
            />
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Monthly
              </div>
              <div className="text-[11px] font-medium text-[var(--text-muted)] whitespace-nowrap">
                {monthly.done} of {monthly.total} goals
              </div>
              <StatusPill onTrack={monthly.onTrack} />
            </div>
          </div>
        </div>

        {/* Mood of the Month + This Month Stats */}
        <div className="xl:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* Mood of the Month */}
          <div className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] flex items-center gap-2.5">
            <div className="w-11 h-11 rounded-full bg-[var(--bg-card)] border border-[var(--border-card)] flex items-center justify-center text-2xl shrink-0">
              {mws.topMood ? mws.topMood.spec.emoji : '🌿'}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Mood of the Month
              </div>
              <div className="text-sm font-bold truncate">
                {mws.topMood ? mws.topMood.spec.label : 'Not logged'}
              </div>
              <div className="text-[10px] text-[var(--text-secondary)]">
                {mws.topMood
                  ? `${mws.topMood.count} of ${daysInMonth} days · most felt mood`
                  : 'Log daily moods below'}
              </div>
            </div>
          </div>

          {/* This Month Card */}
          <div className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] flex flex-col justify-between">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              This Month
            </div>
            <div className="grid grid-cols-3 gap-1.5 mt-1 text-center">
              <div className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] py-1 px-1">
                <div className="text-xs font-bold flex items-center justify-center gap-0.5">
                  <Flame className="w-3 h-3 text-orange-500" />
                  {daily.bestStreakOverall}d
                </div>
                <div className="text-[9px] text-[var(--text-muted)]">Best streak</div>
              </div>
              <div className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] py-1 px-1">
                <div className="text-xs font-bold text-[var(--title-green)]">
                  {daily.perfectDaysCount}
                </div>
                <div className="text-[9px] text-[var(--text-muted)]">100% days</div>
              </div>
              <div className="rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] py-1 px-1">
                <div className="text-xs font-bold">
                  {mws.avgSleep !== null ? `${mws.avgSleep}h` : '—'}
                </div>
                <div className="text-[9px] text-[var(--text-muted)]">Avg sleep</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
