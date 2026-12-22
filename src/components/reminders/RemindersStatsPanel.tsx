import React, { useMemo, useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import {
  Award,
  Calendar,
  Download,
  Flame,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import type { RemindersStore } from '../../types/reminders'
import { getTodayParts } from '../../utils/calendar'
import {
  buildYearlyReminderHeatmap,
  type RemindersAnalyticsData,
} from '../../utils/remindersStats'
import { SvgDonut } from '../SvgDonut'

interface RemindersStatsPanelProps {
  store: RemindersStore
  analytics: RemindersAnalyticsData
  onNotify?: (msg: string) => void
}

const BADGE_META: Record<string, { label: string; emoji: string; desc: string }> = {
  'never-late': { label: 'Never Late', emoji: '⚡', desc: '100% on-time streak across 10+ reminders' },
  'early-bird-payer': { label: 'Early Bird Payer', emoji: '🐦', desc: 'Paid bills ahead of due date' },
  'renewal-master': { label: 'Renewal Master', emoji: '🛡️', desc: 'Tracked & completed renewals smoothly' },
  'streak-7-ontime': { label: 'On-Time Hero 7d', emoji: '🔥', desc: '7 consecutive on-time completions' },
  'zero-overdue': { label: 'Zero Overdue', emoji: '✨', desc: 'Cleared all overdue reminders' },
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DOW_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const RemindersStatsPanel: React.FC<RemindersStatsPanelProps> = ({
  store,
  analytics,
  onNotify,
}) => {
  const currentYear = getTodayParts().year
  const [heatmapYear, setHeatmapYear] = useState(currentYear)
  const [heatmapMode, setHeatmapMode] = useState<'completed' | 'due'>('completed')
  const [hoveredCell, setHoveredCell] = useState<{
    dateKey: string
    count: number
    amountPaid: number
  } | null>(null)
  const reportCardRef = useRef<HTMLDivElement>(null)

  const cur = store.settings.currency

  const heatmapCells = useMemo(
    () => buildYearlyReminderHeatmap(store, heatmapYear, heatmapMode),
    [store, heatmapYear, heatmapMode],
  )

  // Group heatmap into columns of 7 days (weeks across the year)
  const heatmapWeeks = useMemo(() => {
    const firstDow = new Date(Date.UTC(heatmapYear, 0, 1)).getUTCDay()
    const padded: Array<(typeof heatmapCells)[number] | null> = [
      ...Array.from({ length: firstDow }, () => null),
      ...heatmapCells,
    ]
    const weeks: Array<Array<(typeof heatmapCells)[number] | null>> = []
    for (let i = 0; i < padded.length; i += 7) {
      weeks.push(padded.slice(i, i + 7))
    }
    return weeks
  }, [heatmapCells, heatmapYear])

  const maxMonthlyVal = Math.max(
    1,
    ...analytics.monthlyBillsSeries.map((m) => Math.max(m.dueTotal, m.paidTotal)),
  )
  const maxDow = Math.max(1, ...analytics.dayOfWeekCounts)

  const handleShareReportCard = async () => {
    if (!reportCardRef.current) return
    try {
      const dataUrl = await toPng(reportCardRef.current, { pixelRatio: 2 })
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `mugen-reminders-report-${getTodayParts().monthKey}.png`
      a.click()
      onNotify?.('Exported monthly report card PNG! 📸')
    } catch {
      onNotify?.('Could not export report image in this environment.')
    }
  }

  return (
    <div className="space-y-3">
      {/* 8 Summary Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[
          { label: 'Active', val: String(analytics.totalActive), sub: `${analytics.dueTodayCount} due today`, color: '#6FA8DC' },
          { label: 'Overdue', val: String(analytics.overdueCount), sub: analytics.overdueCount === 0 ? 'All caught up!' : 'Needs attention', color: '#E63946' },
          { label: 'On-Time Rate', val: `${analytics.onTimeRatePct}%`, sub: `${analytics.completedThisMonthCount} done this mo`, color: '#52B788' },
          { label: 'On-Time Streak', val: `${store.gamification.currentOnTimeStreak}d`, sub: `Best ${store.gamification.bestOnTimeStreak}d · ${store.gamification.xp} XP`, color: '#F4A261', flame: true },
          { label: 'Due Next 7d', val: `${cur}${analytics.amountDueWeek.toLocaleString()}`, sub: `Month: ${cur}${analytics.amountDueMonth.toLocaleString()}`, color: '#9B8AE6' },
          { label: 'Paid This Month', val: `${cur}${analytics.totalPaidThisMonth.toLocaleString()}`, sub: `Year: ${cur}${analytics.totalPaidThisYear.toLocaleString()}`, color: '#2A9D8F' },
          { label: 'Subscriptions', val: `${cur}${analytics.subscriptionsMonthlyCost.toLocaleString()}/mo`, sub: `${cur}${analytics.subscriptionsYearlyCost.toLocaleString()}/yr`, color: '#F29BB5' },
          { label: 'Completed (Mo)', val: String(analytics.completedThisMonthCount), sub: `${analytics.onTimeCount} on time`, color: '#F2C94C' },
        ].map((card) => (
          <div key={card.label} className="bujo-card p-3 flex flex-col justify-between">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {card.label}
            </div>
            <div className="text-lg font-extrabold flex items-center gap-1 mt-1" style={{ color: card.color }}>
              {card.flame && <Flame className="w-4 h-4 animate-pulse" />}
              <span className="tabular-nums">{card.val}</span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
              {card.sub}
            </div>
          </div>
        ))}
      </div>

      {/* GitHub-Style Yearly Heatmap */}
      <div className="bujo-card">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            Yearly Activity Heatmap ({heatmapYear})
          </span>
          <div className="flex items-center gap-1.5 tracking-normal normal-case">
            <button
              type="button"
              onClick={() =>
                setHeatmapMode((m) => (m === 'completed' ? 'due' : 'completed'))
              }
              className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-bold cursor-pointer"
            >
              Mode: {heatmapMode === 'completed' ? 'Completed' : 'Due-Date Density'}
            </button>
            <select
              value={heatmapYear}
              onChange={(e) => setHeatmapYear(Number(e.target.value))}
              aria-label="Heatmap year"
              className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-bold"
            >
              {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>
              {hoveredCell
                ? `${hoveredCell.dateKey}: ${hoveredCell.count} item${hoveredCell.count === 1 ? '' : 's'}${hoveredCell.amountPaid > 0 ? ` · ${cur}${hoveredCell.amountPaid.toLocaleString()}` : ''}`
                : heatmapMode === 'completed'
                  ? 'Hover a day to inspect completions & amount paid'
                  : 'Hover a day to inspect due-date density'}
            </span>
            <div className="flex items-center gap-1 text-[10px]">
              <span>Less</span>
              {[0.12, 0.35, 0.55, 0.78, 1].map((op, i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 rounded-xs border border-[var(--border-cell)]"
                  style={{
                    backgroundColor: i === 0 ? 'var(--bg-subtle)' : 'var(--accent-primary)',
                    opacity: i === 0 ? 1 : op,
                  }}
                />
              ))}
              <span>More</span>
            </div>
          </div>

          <div className="overflow-x-auto thin-scroll pb-1">
            <div className="inline-flex flex-col gap-1 min-w-max">
              <div className="flex gap-1 text-[9px] font-bold text-[var(--text-muted)] pl-1">
                {MONTH_SHORT.map((m) => (
                  <span key={m} className="w-[46px]">{m}</span>
                ))}
              </div>
              <div className="flex gap-1">
                {heatmapWeeks.map((week, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-1">
                    {week.map((cell, dIdx) =>
                      cell ? (
                        <button
                          key={cell.dateKey}
                          type="button"
                          onMouseEnter={() => setHoveredCell(cell)}
                          onFocus={() => setHoveredCell(cell)}
                          title={`${cell.dateKey}: ${cell.count} items`}
                          className="w-2.5 h-2.5 rounded-xs border border-[var(--border-cell)] cursor-pointer transition-transform hover:scale-125"
                          style={{
                            backgroundColor:
                              cell.level === 0 ? 'var(--bg-subtle)' : 'var(--accent-primary)',
                            opacity:
                              cell.level === 0
                                ? 1
                                : cell.level === 1
                                  ? 0.38
                                  : cell.level === 2
                                    ? 0.58
                                    : cell.level === 3
                                      ? 0.8
                                      : 1,
                          }}
                        />
                      ) : (
                        <span key={`pad-${wIdx}-${dIdx}`} className="w-2.5 h-2.5" />
                      ),
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row: On-time Donut | Monthly Bills & Spending Trend | Day of Week & Forecast */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Donut + Category Breakdown */}
        <div className="bujo-card p-3 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            On-Time Performance
          </div>
          <div className="flex items-center gap-4">
            <SvgDonut
              pct={analytics.onTimeRatePct}
              color="#52B788"
              size={84}
              strokeWidth={9}
              centerTop={<span className="text-sm font-extrabold">{analytics.onTimeRatePct}%</span>}
              ariaLabel={`On-time completion rate ${analytics.onTimeRatePct}%`}
            />
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                ✓ On time: {analytics.onTimeCount}
              </div>
              <div className="font-semibold text-amber-600 dark:text-amber-400">
                ⏰ Late: {analytics.lateCount}
              </div>
              <div className="font-semibold text-rose-500">
                ⚠️ Overdue: {analytics.missedCount}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--border-cell)]">
            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
              By Category
            </div>
            {analytics.categoryBreakdown.slice(0, 5).map((c) => {
              const pct = Math.round((c.totalCount / Math.max(1, analytics.totalActive + analytics.onTimeCount + analytics.lateCount)) * 100)
              return (
                <div key={c.categoryId} className="space-y-0.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="truncate font-semibold">{c.emoji} {c.name}</span>
                    <span className="text-[var(--text-muted)] tabular-nums">{c.totalCount}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${Math.min(100, Math.max(8, pct))}%`, backgroundColor: c.color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Monthly Bill Totals Bar + Spending Line */}
        <div className="bujo-card p-3 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] flex items-center justify-between">
            <span>Monthly Bills &amp; Spend</span>
            <TrendingUp className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          </div>

          <div className="h-32 flex items-end justify-between gap-2 pt-4">
            {analytics.monthlyBillsSeries.map((m) => {
              const dueH = Math.round((m.dueTotal / maxMonthlyVal) * 100)
              const paidH = Math.round((m.paidTotal / maxMonthlyVal) * 100)
              return (
                <div key={m.monthKey} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <div className="w-full flex items-end justify-center gap-0.5 h-24">
                    <div
                      className="w-2.5 rounded-t bg-[#F4A261]/75 smooth-transition"
                      style={{ height: `${Math.max(4, dueH)}%` }}
                      title={`${m.label} Due: ${cur}${m.dueTotal.toLocaleString()}`}
                    />
                    <div
                      className="w-2.5 rounded-t bg-[#52B788] smooth-transition"
                      style={{ height: `${Math.max(4, paidH)}%` }}
                      title={`${m.label} Paid: ${cur}${m.paidTotal.toLocaleString()}`}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-[var(--text-muted)]">{m.label}</span>
                </div>
              )
            })}
          </div>
          <div className="flex items-center justify-center gap-4 text-[10px] text-[var(--text-muted)]">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-[#F4A261]" /> Due</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-xs bg-[#52B788]" /> Paid</span>
          </div>

          {/* Spending Trend Sparkline SVG */}
          <div className="pt-2 border-t border-[var(--border-cell)]">
            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
              Paid Spending Trend
            </div>
            <svg viewBox="0 0 240 48" className="w-full h-12 overflow-visible">
              <polyline
                fill="none"
                stroke="#52B788"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={analytics.monthlyBillsSeries
                  .map((m, i) => {
                    const x = i * 44 + 10
                    const y = 42 - Math.round((m.paidTotal / maxMonthlyVal) * 34)
                    return `${x},${y}`
                  })
                  .join(' ')}
              />
            </svg>
          </div>
        </div>

        {/* Day-of-Week Distribution + Busy Months Forecast */}
        <div className="bujo-card p-3 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
            Due-Date Day Distribution
          </div>
          <div className="flex items-end justify-between gap-1.5 h-20">
            {analytics.dayOfWeekCounts.map((cnt, idx) => (
              <div key={DOW_LABELS[idx]} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  className="w-full max-w-[20px] rounded-t bg-[var(--accent-primary)]"
                  style={{ height: `${Math.max(8, Math.round((cnt / maxDow) * 100))}%` }}
                  title={`${DOW_LABELS[idx]}: ${cnt}`}
                />
                <span className="text-[9px] font-bold text-[var(--text-muted)]">
                  {DOW_LABELS[idx]}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--border-cell)] space-y-1.5">
            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
              Busy Months Ahead
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {analytics.busyMonthsAhead.map((bm) => (
                <div
                  key={bm.monthKey}
                  className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-center"
                >
                  <div className="text-[10px] font-bold">{bm.label}</div>
                  <div className="text-xs font-extrabold text-[var(--title-green)]">{bm.count} due</div>
                  {bm.amount > 0 && (
                    <div className="text-[9px] text-[var(--text-muted)] truncate">
                      {cur}{bm.amount.toLocaleString()}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Friendly Insights & Shareable Monthly Report Card + Gamification */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div ref={reportCardRef} className="lg:col-span-7 bujo-card p-4 space-y-3 bg-[var(--bg-card)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-[var(--text-muted)]">
                MUGEN Monthly Report Card · {getTodayParts().monthKey}
              </div>
              <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                Smart Insights &amp; Highlights
              </h3>
            </div>
            <button
              type="button"
              onClick={handleShareReportCard}
              className="no-print px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Share PNG
            </button>
          </div>

          <ul className="space-y-1.5 text-xs">
            {analytics.insights.map((line, i) => (
              <li
                key={i}
                className="px-3 py-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-cell)] font-medium"
              >
                💡 {line}
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 bujo-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              On-Time Hero Badges
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[10px] font-extrabold">
              {store.gamification.xp} XP
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {Object.entries(BADGE_META).map(([id, meta]) => {
              const earned = store.gamification.earnedBadgeIds.includes(
                id as (typeof store.gamification.earnedBadgeIds)[number],
              )
              return (
                <div
                  key={id}
                  className={`p-2 rounded-xl border text-xs flex items-center gap-2 ${
                    earned
                      ? 'border-[var(--title-green)] bg-[var(--badge-ontrack-bg)]/50'
                      : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/40 opacity-55'
                  }`}
                >
                  <span className="text-lg">{meta.emoji}</span>
                  <div className="min-w-0">
                    <div className="font-bold truncate">{meta.label}</div>
                    <div className="text-[10px] text-[var(--text-muted)] truncate">{meta.desc}</div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
