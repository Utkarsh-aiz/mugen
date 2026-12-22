import React, { useMemo, useState } from 'react'
import {
  Award,
  Download,
  Flame,
  Pencil,
  Sparkles,
  Trash2,
} from 'lucide-react'
import type {
  FocusCategory,
  FocusSessionRecord,
  TimerSettings,
} from '../../types/timer'
import {
  buildYearHeatmapWeeks,
  computeTimerAnalytics,
} from '../../utils/timerStats'
import { SvgDonut } from '../SvgDonut'

interface TimerAnalyticsProps {
  sessions: FocusSessionRecord[]
  categories: FocusCategory[]
  settings: TimerSettings
  onDeleteSession: (id: string) => void
  onUpdateSession: (id: string, patch: Partial<FocusSessionRecord>) => void
  onExportCsv: () => void
  onExportJson: () => void
}

const HEATMAP_LEVEL_COLORS = [
  'var(--bg-subtle)',
  'rgba(242, 155, 181, 0.35)',
  'rgba(242, 155, 181, 0.62)',
  'rgba(244, 162, 97, 0.85)',
  '#2E6F40',
] as const

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const TimerAnalytics: React.FC<TimerAnalyticsProps> = ({
  sessions,
  categories,
  settings,
  onDeleteSession,
  onUpdateSession,
  onExportCsv,
  onExportJson,
}) => {
  const [barRange, setBarRange] = useState<'7' | '30'>('7')
  const [heatmapYear, setHeatmapYear] = useState(() => new Date().getFullYear())
  const [hoveredCell, setHoveredCell] = useState<{
    dateKey: string
    minutes: number
    sessions: number
  } | null>(null)
  const [historyFilter, setHistoryFilter] = useState<'all' | 'completed' | 'interrupted'>('all')
  const [historyCatFilter, setHistoryCatFilter] = useState<string>('')
  const [editingId, setEditingId] = useState<string | null>(null)

  const analytics = useMemo(
    () => computeTimerAnalytics(sessions, categories, settings),
    [sessions, categories, settings],
  )

  const heatmapWeeks = useMemo(
    () => buildYearHeatmapWeeks(sessions, heatmapYear),
    [sessions, heatmapYear],
  )

  const bars = barRange === '7' ? analytics.dailyBars7 : analytics.dailyBars30
  const maxBarMin = Math.max(1, ...bars.map((b) => b.minutes))
  const maxTrendMin = Math.max(1, ...analytics.weeklyTrend.map((w) => w.minutes))

  const catMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  )

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (historyFilter === 'completed' && !s.completed) return false
      if (historyFilter === 'interrupted' && s.completed) return false
      if (historyCatFilter && s.categoryId !== historyCatFilter) return false
      return true
    })
  }, [sessions, historyFilter, historyCatFilter])

  const formatDurationLabel = (mins: number) => {
    if (mins < 60) return `${mins}m`
    const h = Math.floor(mins / 60)
    const m = mins % 60
    return m > 0 ? `${h}h ${m}m` : `${h}h`
  }

  return (
    <div className="space-y-3">
      {/* 1. Summary KPIs + Daily Goal Ring + Streak */}
      <div className="bujo-card">
        <div className="bujo-header-strip">
          <span>Focus Stats &amp; Streaks</span>
          <div className="no-print flex items-center gap-1.5 tracking-normal normal-case">
            <button
              type="button"
              onClick={onExportCsv}
              className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> CSV
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" /> JSON
            </button>
          </div>
        </div>

        <div className="p-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {/* Daily Goal Progress Ring */}
          <div className="col-span-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2.5 flex items-center gap-3">
            <SvgDonut
              pct={analytics.dailyGoalPct}
              color="#F29BB5"
              size={58}
              strokeWidth={6}
              centerTop={<span className="text-xs">{analytics.dailyGoalPct}%</span>}
              ariaLabel={`Daily focus goal ${analytics.dailyGoalPct}%`}
            />
            <div>
              <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                Daily Goal
              </div>
              <div className="text-sm font-bold">
                {settings.dailyGoalMode === 'sessions'
                  ? `${analytics.todaySessions} / ${settings.dailyGoalSessions} sessions`
                  : `${analytics.todayMinutes} / ${settings.dailyGoalMinutes}m`}
              </div>
              <div className="text-[10px] text-[var(--title-green)] font-semibold flex items-center gap-1">
                <Flame className="w-3 h-3 text-orange-500" />
                {analytics.currentStreak}d streak (Best: {analytics.longestStreak}d)
              </div>
            </div>
          </div>

          {[
            ['Today', formatDurationLabel(analytics.todayMinutes), `${analytics.todaySessions} sessions`],
            ['This Week', formatDurationLabel(analytics.weekMinutes), `${analytics.daysActive} days active`],
            ['This Month', formatDurationLabel(analytics.monthMinutes), `Avg ${analytics.avgSessionMinutes}m`],
            ['All-Time', formatDurationLabel(analytics.allTimeMinutes), `${analytics.totalCompletedSessions} completed`],
            ['Longest', formatDurationLabel(analytics.longestSessionMinutes), 'Single session'],
            [
              'Best Day',
              analytics.bestDay ? formatDurationLabel(analytics.bestDay.minutes) : '—',
              analytics.bestDay?.dateKey ?? 'No sessions',
            ],
          ].map(([title, val, sub]) => (
            <div
              key={title}
              className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 flex flex-col justify-between"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {title}
              </div>
              <div className="text-base font-bold tabular-nums">{val}</div>
              <div className="text-[10px] text-[var(--text-muted)] truncate">{sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. GitHub-Style Contribution Heatmap */}
      <div className="bujo-card p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Focus Activity Heatmap · {heatmapYear}
            </span>
            {hoveredCell && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[10px] font-semibold">
                {hoveredCell.dateKey}: {hoveredCell.minutes}m ({hoveredCell.sessions} sessions)
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
              <span>Less</span>
              {HEATMAP_LEVEL_COLORS.map((bg, i) => (
                <span
                  key={i}
                  style={{ backgroundColor: bg }}
                  className="w-2.5 h-2.5 rounded-xs border border-[var(--border-cell)] inline-block"
                />
              ))}
              <span>More</span>
            </div>

            <select
              value={heatmapYear}
              onChange={(e) => setHeatmapYear(Number(e.target.value))}
              aria-label="Heatmap year"
              className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-input)] text-xs font-semibold"
            >
              {[heatmapYear - 1, heatmapYear, heatmapYear + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto thin-scroll pb-1">
          <div className="inline-flex flex-col gap-1 min-w-[680px]">
            {/* Month Labels */}
            <div className="flex gap-[3px] text-[9px] font-semibold text-[var(--text-muted)] pl-1">
              {heatmapWeeks.map((week, wIdx) => {
                const firstDayCell = week.find((c) => c !== null)
                const prevFirst = wIdx > 0 ? heatmapWeeks[wIdx - 1].find((c) => c !== null) : null
                const showMonth =
                  firstDayCell &&
                  (!prevFirst || firstDayCell.month !== prevFirst.month)
                return (
                  <div key={wIdx} className="w-[11px] shrink-0 overflow-visible whitespace-nowrap">
                    {showMonth ? MONTH_SHORT[firstDayCell.month - 1] : ''}
                  </div>
                )
              })}
            </div>

            {/* Weeks Grid */}
            <div className="flex gap-[3px]">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[3px]">
                  {week.map((cell, dIdx) =>
                    cell ? (
                      <button
                        key={cell.dateKey}
                        type="button"
                        onMouseEnter={() =>
                          setHoveredCell({
                            dateKey: cell.dateKey,
                            minutes: cell.minutes,
                            sessions: cell.sessions,
                          })
                        }
                        onFocus={() =>
                          setHoveredCell({
                            dateKey: cell.dateKey,
                            minutes: cell.minutes,
                            sessions: cell.sessions,
                          })
                        }
                        title={`${cell.dateKey}: ${cell.minutes} min (${cell.sessions} sessions)`}
                        aria-label={`${cell.dateKey}: ${cell.minutes} minutes focused`}
                        style={{ backgroundColor: HEATMAP_LEVEL_COLORS[cell.level] }}
                        className="w-[11px] h-[11px] rounded-[2px] border border-[var(--border-cell)]/60 cursor-pointer hover:ring-1 hover:ring-[var(--text-primary)]"
                      />
                    ) : (
                      <span key={`empty-${dIdx}`} className="w-[11px] h-[11px]" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Charts Grid: Daily Focus Bars, Weekly Trend Line, Time of Day, Category Donut */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3">
        {/* Daily Focus Bar Chart (7/30 days) */}
        <div className="xl:col-span-5 bujo-card p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Daily Focus Time &amp; Sessions
            </span>
            <div className="flex rounded-lg border border-[var(--border-card)] overflow-hidden text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setBarRange('7')}
                className={`px-2 py-0.5 cursor-pointer ${
                  barRange === '7'
                    ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)]'
                    : 'bg-[var(--bg-subtle)]'
                }`}
              >
                7d
              </button>
              <button
                type="button"
                onClick={() => setBarRange('30')}
                className={`px-2 py-0.5 cursor-pointer ${
                  barRange === '30'
                    ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)]'
                    : 'bg-[var(--bg-subtle)]'
                }`}
              >
                30d
              </button>
            </div>
          </div>

          <div
            className="grid gap-1 items-end h-28 pt-2 border-b border-[var(--border-cell)]"
            style={{ gridTemplateColumns: `repeat(${bars.length}, minmax(0, 1fr))` }}
          >
            {bars.map((b) => {
              const hPct = b.minutes > 0 ? Math.max(8, Math.round((b.minutes / maxBarMin) * 100)) : 4
              return (
                <div
                  key={b.dateKey}
                  className="h-full flex flex-col justify-end items-center"
                  title={`${b.dateKey}: ${b.minutes}m (${b.sessions} sessions)`}
                >
                  <div
                    className="w-full max-w-[16px] rounded-t-md smooth-transition"
                    style={{
                      height: `${hPct}%`,
                      backgroundColor: b.minutes > 0 ? '#F29BB5' : 'var(--border-cell)',
                    }}
                  />
                </div>
              )
            })}
          </div>
          <div className="flex justify-between text-[9px] text-[var(--text-muted)]">
            <span>{bars[0]?.label}</span>
            <span>{bars[Math.floor(bars.length / 2)]?.label}</span>
            <span>{bars[bars.length - 1]?.label}</span>
          </div>
        </div>

        {/* Weekly Trend Line + Time of Day */}
        <div className="xl:col-span-4 bujo-card p-3 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Weekly Trend &amp; Time of Day
          </div>

          <svg viewBox="0 0 280 72" className="w-full h-18 overflow-visible">
            {(() => {
              const pts = analytics.weeklyTrend.map((w, i) => {
                const x = 14 + (i / Math.max(1, analytics.weeklyTrend.length - 1)) * 252
                const y = 60 - (w.minutes / maxTrendMin) * 48
                return { x, y, ...w }
              })
              const pathD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
              return (
                <>
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#6FA8DC"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {pts.map((p) => (
                    <circle
                      key={p.label}
                      cx={p.x}
                      cy={p.y}
                      r="3.5"
                      fill="#6FA8DC"
                    >
                      <title>{`Week of ${p.label}: ${p.minutes}m`}</title>
                    </circle>
                  ))}
                </>
              )
            })()}
          </svg>

          <div className="space-y-1">
            {analytics.timeOfDayBuckets.map((b) => (
              <div key={b.label} className="flex items-center gap-2 text-[10px]">
                <span className="w-28 truncate text-[var(--text-secondary)]">
                  {b.label}
                </span>
                <div className="flex-1 h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#9B8AE6]"
                    style={{ width: `${b.pct}%` }}
                  />
                </div>
                <span className="w-10 text-right tabular-nums font-semibold">
                  {b.minutes}m
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Category Donut + Friendly Insights */}
        <div className="md:col-span-2 xl:col-span-3 bujo-card p-3 flex flex-col justify-between gap-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Categories &amp; Insights
          </div>

          <div className="flex items-center gap-3">
            <SvgDonut
              segments={analytics.categoryBreakdown.map((c) => ({
                label: c.category.name,
                value: c.minutes,
                color: c.category.color,
              }))}
              size={72}
              strokeWidth={9}
              centerTop={<span className="text-xs">{analytics.focusScore}</span>}
              centerBottom="score"
              ariaLabel="Focus categories breakdown"
            />
            <div className="flex-1 space-y-1 min-w-0">
              {analytics.categoryBreakdown.slice(0, 4).map((c) => (
                <div
                  key={c.category.id}
                  className="flex items-center justify-between text-[10px] gap-1"
                >
                  <span className="flex items-center gap-1 truncate">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: c.category.color }}
                    />
                    <span className="truncate">
                      {c.category.emoji} {c.category.name}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums shrink-0">
                    {c.minutes}m
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-cell)] p-2 text-[10px] space-y-0.5">
            <div className="flex items-center gap-1 font-bold text-[var(--title-green)]">
              <Sparkles className="w-3 h-3" />
              <span>Focus Insights</span>
            </div>
            <div>
              Best day:{' '}
              <strong>{analytics.mostProductiveDayName ?? 'Log a session'}</strong>
            </div>
            <div>
              Peak hour:{' '}
              <strong>{analytics.mostProductiveHourLabel ?? '—'}</strong> · Focus score:{' '}
              <strong>{analytics.focusScore}/100</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Badges + Session History Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Badges */}
        <div className="xl:col-span-4 bujo-card p-3 space-y-2">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            <Award className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Focus Badges</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {analytics.badges.map((b) => (
              <div
                key={b.id}
                title={b.description}
                className={`rounded-xl border p-2 text-center ${
                  b.earned
                    ? 'border-[var(--accent-primary)] bg-[var(--header-strip)]/35 animate-sprout-pop'
                    : 'border-[var(--border-cell)] bg-[var(--bg-subtle)] opacity-45 grayscale'
                }`}
              >
                <div className="text-xl leading-none">{b.emoji}</div>
                <div className="text-[10px] font-bold mt-1 truncate">{b.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Session History Log */}
        <div className="xl:col-span-8 bujo-card p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Session History Log ({filteredSessions.length})
            </span>
            <div className="flex items-center gap-1.5 text-[10px]">
              <select
                value={historyFilter}
                onChange={(e) =>
                  setHistoryFilter(
                    e.target.value as 'all' | 'completed' | 'interrupted',
                  )
                }
                aria-label="Filter sessions by status"
                className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="all">All statuses</option>
                <option value="completed">Completed</option>
                <option value="interrupted">Interrupted</option>
              </select>
              <select
                value={historyCatFilter}
                onChange={(e) => setHistoryCatFilter(e.target.value)}
                aria-label="Filter sessions by category"
                className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-input)]"
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--text-muted)]">
              No focus sessions recorded yet. Start the timer above! ⏱️
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto thin-scroll divide-y divide-[var(--border-cell)] text-xs">
              {filteredSessions.slice(0, 40).map((s) => {
                const cat = catMap.get(s.categoryId)
                const mins = Math.max(1, Math.round(s.durationSec / 60))
                const startTime = new Date(s.startedAtIso).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })
                return (
                  <div
                    key={s.id}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0"
                        style={{
                          backgroundColor: `${cat?.color ?? '#9CA3AF'}28`,
                          color: cat?.color ?? 'var(--text-primary)',
                        }}
                      >
                        {cat?.emoji ?? '⏱️'} {cat?.name ?? 'Focus'}
                      </span>
                      {editingId === s.id ? (
                        <input
                          type="text"
                          defaultValue={s.taskLabel}
                          autoFocus
                          onBlur={(e) => {
                            onUpdateSession(s.id, { taskLabel: e.target.value })
                            setEditingId(null)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              onUpdateSession(s.id, {
                                taskLabel: (e.target as HTMLInputElement).value,
                              })
                              setEditingId(null)
                            }
                          }}
                          className="px-1.5 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
                        />
                      ) : (
                        <span className="truncate font-medium">
                          {s.taskLabel || 'Focus session'}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 text-[10px]">
                      <span className="text-[var(--text-muted)]">
                        {s.dateKey} · {startTime}
                      </span>
                      <span className="font-bold tabular-nums">{mins}m</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full font-semibold ${
                          s.completed
                            ? 'bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)]'
                            : 'bg-[var(--badge-behind-bg)] text-[var(--badge-behind-text)]'
                        }`}
                      >
                        {s.completed ? 'Done' : 'Stopped'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingId(s.id)}
                        title="Edit label"
                        className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(s.id)}
                        title="Delete entry"
                        className="p-1 text-rose-500 hover:opacity-75 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
