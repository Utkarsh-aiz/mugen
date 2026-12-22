import React, { useMemo, useState } from 'react'
import {
  Award,
  CheckCircle2,
  Download,
  Flame,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import type {
  GoalItem,
  GoalsTasksSettings,
  GoalsTasksStore,
  TaskPriority,
  TasksViewMode,
} from '../../types/goalsTasks'
import type { TimerStore } from '../../types/timer'
import { getTodayParts } from '../../utils/calendar'
import {
  buildTasksGoalsYearHeatmap,
  type ComputedGoalProgress,
  type GoalsTasksAnalytics,
} from '../../utils/goalsTasksStats'
import { goalsTasksToCsv } from '../../utils/goalsTasksStorage'
import { SvgDonut } from '../SvgDonut'

interface GoalsTasksStatsPanelProps {
  store: GoalsTasksStore
  timerStore: TimerStore
  analytics: GoalsTasksAnalytics
  goalProgressMap: Record<string, ComputedGoalProgress>
  onChangeStore: (updater: (prev: GoalsTasksStore) => GoalsTasksStore) => void
  onNotify: (msg: string) => void
}

const HEAT_COLORS = [
  'var(--bg-subtle)',
  '#FDE2EA',
  '#F9B4CB',
  '#F29BB5',
  '#D65780',
]

export const GoalsTasksStatsPanel: React.FC<GoalsTasksStatsPanelProps> = ({
  store,
  timerStore,
  analytics,
  goalProgressMap,
  onChangeStore,
  onNotify,
}) => {
  const { dateKey: todayKey, year: currentYear, month: currentMonth } = getTodayParts()
  const [heatmapYear, setHeatmapYear] = useState(currentYear)
  const [heatmapMode, setHeatmapMode] = useState<'tasks' | 'goals' | 'focus'>(
    'tasks',
  )
  const [hoverInfo, setHoverInfo] = useState<string | null>(null)
  const [donutMetric, setDonutMetric] = useState<'tasks' | 'focus'>('tasks')
  const [selectedBurnGoalId, setSelectedBurnGoalId] = useState<string>(
    store.goals.find((g) => !g.deletedAt)?.id ?? '',
  )

  const heatmapWeeks = useMemo(
    () =>
      buildTasksGoalsYearHeatmap(
        store,
        timerStore.sessions,
        heatmapYear,
        heatmapMode,
      ),
    [store, timerStore.sessions, heatmapYear, heatmapMode],
  )

  // Monthly calendar goal check-in intensity
  const monthDaysCount = new Date(currentYear, currentMonth, 0).getDate()
  const monthPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`

  const activeGoals = store.goals.filter(
    (g) => !g.deletedAt && g.status !== 'archived',
  )
  const selectedBurnGoal: GoalItem | undefined =
    activeGoals.find((g) => g.id === selectedBurnGoalId) ?? activeGoals[0]

  const downloadReportCardSvg = () => {
    const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420" fill="none">
  <rect width="800" height="420" rx="24" fill="#1C1C22"/>
  <rect x="16" y="16" width="768" height="388" rx="18" stroke="#F29BB5" stroke-opacity="0.4" stroke-width="2"/>
  <text x="44" y="64" fill="#F29BB5" font-family="Poppins, sans-serif" font-size="14" font-weight="700" letter-spacing="4">MUGEN REPORT CARD</text>
  <text x="44" y="102" fill="#FFFFFF" font-family="Poppins, sans-serif" font-size="28" font-weight="800">Level ${analytics.level} · ${analytics.levelTitle}</text>
  <text x="44" y="168" fill="#80ED99" font-family="Poppins, sans-serif" font-size="40" font-weight="800">${analytics.completedThisMonth}</text>
  <text x="44" y="194" fill="#A39CB0" font-family="Poppins, sans-serif" font-size="14">Tasks Completed This Month</text>
  <text x="290" y="168" fill="#6FA8DC" font-family="Poppins, sans-serif" font-size="40" font-weight="800">${analytics.goalSuccessRate}%</text>
  <text x="290" y="194" fill="#A39CB0" font-family="Poppins, sans-serif" font-size="14">Goal Pace Progress</text>
  <text x="530" y="168" fill="#F4A261" font-family="Poppins, sans-serif" font-size="40" font-weight="800">${analytics.currentTaskStreak}d</text>
  <text x="530" y="194" fill="#A39CB0" font-family="Poppins, sans-serif" font-size="14">Task Streak (Best ${analytics.longestTaskStreak}d)</text>
  <text x="44" y="270" fill="#FFFFFF" font-family="Poppins, sans-serif" font-size="16" font-weight="700">Key Wins &amp; Insights</text>
  <text x="44" y="304" fill="#CCC6D6" font-family="Poppins, sans-serif" font-size="14">• ${analytics.insights[0] ?? 'Steady daily momentum!'}</text>
  <text x="44" y="334" fill="#CCC6D6" font-family="Poppins, sans-serif" font-size="14">• ${analytics.totalTaskFocusMinutes}m deep work logged across tasks</text>
  <text x="44" y="376" fill="#9B8AE6" font-family="Poppins, sans-serif" font-size="12" font-weight="700">Generated ${todayKey} · MUGEN Infinite Flow</text>
</svg>`.trim()
    const blob = new Blob([svg], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `mugen-report-${todayKey}.svg`
    a.click()
    URL.revokeObjectURL(url)
    onNotify('Downloaded shareable MUGEN Report Card!')
  }

  // Compute Radar Hexagon coordinates (6 axes at center 110,110 radius 82)
  const radarAxes = analytics.radarBalance
  const cx = 110
  const cy = 110
  const maxR = 78
  const radarPolygonPoints = radarAxes
    .map((pt, i) => {
      const ang = (Math.PI * 2 * i) / Math.max(1, radarAxes.length) - Math.PI / 2
      const r = (Math.max(10, pt.score) / 100) * maxR
      return `${(cx + r * Math.cos(ang)).toFixed(1)},${(cy + r * Math.sin(ang)).toFixed(1)}`
    })
    .join(' ')

  return (
    <div className="space-y-3">
      {/* 1. Summary KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Today Done', val: `${analytics.completedToday}`, sub: `${analytics.todayDueCount} left today`, accent: '#F29BB5' },
          { label: 'This Week', val: `${analytics.completedThisWeek}`, sub: `${analytics.completedThisMonth} month`, accent: '#F4A261' },
          { label: 'Completion Rate', val: `${analytics.overallCompletionRate}%`, sub: `${analytics.avgTasksPerDay}/day avg`, accent: '#6FA8DC' },
          { label: 'Overdue Tasks', val: `${analytics.overdueCount}`, sub: `${analytics.totalTaskFocusMinutes}m task focus`, accent: '#E11D48' },
          {
            label: 'Task Streak',
            val: `${analytics.currentTaskStreak}d`,
            sub: `Best: ${analytics.longestTaskStreak}d`,
            accent: '#F59E0B',
            flame: true,
          },
          { label: 'Goal Progress', val: `${analytics.goalSuccessRate}%`, sub: `${analytics.mostProductiveCategory?.name ?? 'All'} top`, accent: '#52B788' },
        ].map((k) => (
          <div key={k.label} className="bujo-card p-3 space-y-1">
            <div className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {k.label}
            </div>
            <div className="text-xl font-extrabold flex items-center gap-1" style={{ color: k.accent }}>
              {k.flame && <Flame className="w-4 h-4 animate-pulse" />}
              {k.val}
            </div>
            <div className="text-[10px] text-[var(--text-muted)] truncate">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* 2. Gamification: Level/XP, Streak Freeze, Daily Quests, Badges */}
      {store.settings.xpEnabled && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-5 bujo-card">
            <div className="bujo-header-strip">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Level &amp; Streak Shield
              </span>
              <span>{analytics.xpTotal} XP</span>
            </div>
            <div className="p-3.5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-base font-extrabold">
                    Lv.{analytics.level} · {analytics.levelTitle}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {analytics.xpIntoLevel} / {analytics.xpForNextLevel} XP to Level {analytics.level + 1}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={store.gamification.streakFreezesLeft <= 0}
                  onClick={() => {
                    if (store.gamification.streakFreezesLeft <= 0) return
                    onChangeStore((prev) => ({
                      ...prev,
                      gamification: {
                        ...prev.gamification,
                        streakFreezesLeft: Math.max(0, prev.gamification.streakFreezesLeft - 1),
                        frozenDateKeys: [...new Set([...prev.gamification.frozenDateKeys, todayKey])],
                      },
                    }))
                    onNotify('Activated Streak Freeze shield for today! 🛡️')
                  }}
                  className="px-2.5 py-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[10px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-45"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-500" />
                  Freeze ({store.gamification.streakFreezesLeft})
                </button>
              </div>
              <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F29BB5] via-[#9B8AE6] to-[#6FA8DC] smooth-transition"
                  style={{ width: `${analytics.levelProgressPct}%` }}
                />
              </div>

              {/* Daily Quests */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">
                  Daily Quests
                </div>
                {analytics.dailyQuests.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-card)]"
                  >
                    <span className="truncate font-semibold">
                      {q.emoji} {q.title}{' '}
                      <span className="text-[10px] text-[var(--text-muted)]">
                        ({q.current}/{q.target})
                      </span>
                    </span>
                    {q.claimed ? (
                      <span className="text-[10px] font-bold text-[var(--title-green)]">
                        Claimed ✓
                      </span>
                    ) : q.completed ? (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeStore((prev) => ({
                            ...prev,
                            gamification: {
                              ...prev.gamification,
                              bonusXp: prev.gamification.bonusXp + q.xpReward,
                              dailyQuestsClaimed: {
                                ...prev.gamification.dailyQuestsClaimed,
                                [todayKey]: [
                                  ...(prev.gamification.dailyQuestsClaimed[todayKey] ?? []),
                                  q.id,
                                ],
                              },
                            },
                          }))
                          onNotify(`Claimed +${q.xpReward} XP quest reward! ✨`)
                        }}
                        className="px-2 py-0.5 rounded bg-[var(--title-green)] text-white text-[10px] font-bold cursor-pointer animate-sprout-pop"
                      >
                        Claim +{q.xpReward} XP
                      </button>
                    ) : (
                      <span className="text-[10px] text-[var(--text-muted)]">
                        +{q.xpReward} XP
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Achievements + Insights + Report Card */}
          <div className="lg:col-span-7 bujo-card">
            <div className="bujo-header-strip">
              <span className="flex items-center gap-1">
                <Award className="w-3.5 h-3.5" /> Achievements &amp; Report Card
              </span>
              <button
                type="button"
                onClick={downloadReportCardSvg}
                className="px-2 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-bold tracking-normal normal-case flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" /> Share Report Card
              </button>
            </div>
            <div className="p-3.5 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {analytics.achievements.map((b) => (
                  <div
                    key={b.id}
                    className={`p-2 rounded-xl border text-center space-y-0.5 ${
                      b.earned
                        ? 'bg-[var(--badge-ontrack-bg)]/70 border-[var(--title-green)]'
                        : 'bg-[var(--bg-subtle)]/50 border-[var(--border-card)] opacity-45 grayscale'
                    }`}
                  >
                    <div className="text-xl">{b.emoji}</div>
                    <div className="text-[10px] font-bold truncate">{b.label}</div>
                    <div className="text-[9px] text-[var(--text-muted)] leading-tight">
                      {b.description}
                    </div>
                  </div>
                ))}
              </div>

              {analytics.insights.length > 0 && (
                <div className="p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-card)] space-y-1 text-xs">
                  <div className="text-[10px] font-bold uppercase text-[var(--text-secondary)]">
                    Friendly Productivity Insights
                  </div>
                  {analytics.insights.map((line, i) => (
                    <div key={i} className="text-[11px] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--title-green)] shrink-0" />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. GitHub-Style Year Activity Heatmap (3 Toggleable Modes) + Monthly Goal Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <div className="lg:col-span-8 bujo-card">
          <div className="bujo-header-strip flex-wrap">
            <span>{heatmapYear} Annual Activity Heatmap</span>
            <div className="flex items-center gap-1.5 tracking-normal normal-case">
              {(['tasks', 'goals', 'focus'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHeatmapMode(m)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold capitalize cursor-pointer ${
                    heatmapMode === m
                      ? 'bg-[var(--title-green)] text-white'
                      : 'bg-[var(--bg-card)] border border-[var(--border-card)]'
                  }`}
                >
                  {m}
                </button>
              ))}
              <select
                value={heatmapYear}
                onChange={(e) => setHeatmapYear(Number(e.target.value))}
                className="px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px]"
              >
                {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 overflow-x-auto">
            <div className="flex gap-[3px] min-w-[640px]">
              {heatmapWeeks.map((wk, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[3px]">
                  {wk.map((cell, dIdx) =>
                    cell ? (
                      <div
                        key={cell.dateKey}
                        onMouseEnter={() =>
                          setHoverInfo(
                            `${cell.dateKey}: ${cell.tasksDone} task(s), ${cell.focusMinutes}m focus, ${cell.goalScore} goal pts`,
                          )
                        }
                        onMouseLeave={() => setHoverInfo(null)}
                        title={`${cell.dateKey}: ${cell.tasksDone} tasks · ${cell.focusMinutes}m focus`}
                        style={{ backgroundColor: HEAT_COLORS[cell.level] }}
                        className="w-[10px] h-[10px] rounded-[2px] border border-[var(--border-cell)]"
                      />
                    ) : (
                      <div key={`empty-${wIdx}-${dIdx}`} className="w-[10px] h-[10px]" />
                    ),
                  )}
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
              <span>{hoverInfo || 'Hover any square for date details'}</span>
              <span className="inline-flex items-center gap-1">
                Less
                {HEAT_COLORS.map((c, idx) => (
                  <span
                    key={idx}
                    style={{ backgroundColor: c }}
                    className="w-2.5 h-2.5 rounded-[2px] border border-[var(--border-cell)] inline-block"
                  />
                ))}
                More
              </span>
            </div>
          </div>
        </div>

        {/* Monthly Goal Calendar Heatmap */}
        <div className="lg:col-span-4 bujo-card">
          <div className="bujo-header-strip">
            <span>Month Goal Heatmap ({monthPrefix})</span>
          </div>
          <div className="p-3 grid grid-cols-7 gap-1.5">
            {Array.from({ length: monthDaysCount }, (_, idx) => {
              const dk = `${monthPrefix}-${String(idx + 1).padStart(2, '0')}`
              const hasPlan = Boolean(store.dayPlans[dk]?.completedMorning)
              const checkIns = activeGoals.reduce(
                (s, g) => s + g.checkIns.filter((ci) => ci.dateKey === dk).length,
                0,
              )
              const lvl = Math.min(4, (hasPlan ? 1 : 0) + checkIns)
              return (
                <div
                  key={dk}
                  title={`${dk}: ${checkIns} goal check-ins`}
                  style={{ backgroundColor: HEAT_COLORS[lvl] }}
                  className="h-7 rounded-md border border-[var(--border-cell)] flex items-center justify-center text-[10px] font-bold"
                >
                  {idx + 1}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* 4. Visual Analytics: Completed vs Created, Category Donut, Radar Life Balance, Orbit & Roadmap */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* Weekly Completed vs Created Bar Chart + 30d Trend */}
        <div className="bujo-card p-3 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Weekly Tasks (Done vs Created)
          </div>
          <div className="h-28 flex items-end justify-between gap-2 pt-3 border-b border-[var(--border-cell)] pb-1">
            {analytics.weeklyBars.map((b) => {
              const maxVal = Math.max(
                4,
                ...analytics.weeklyBars.map((x) => Math.max(x.completed, x.created)),
              )
              return (
                <div key={b.label} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex items-end justify-center gap-0.5 h-20">
                    <div
                      title={`Done: ${b.completed}`}
                      className="w-2.5 rounded-t bg-[#52B788] smooth-transition"
                      style={{ height: `${Math.max(4, (b.completed / maxVal) * 100)}%` }}
                    />
                    <div
                      title={`Created: ${b.created}`}
                      className="w-2.5 rounded-t bg-[#6FA8DC]/65 smooth-transition"
                      style={{ height: `${Math.max(4, (b.created / maxVal) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-semibold text-[var(--text-muted)]">
                    {b.label}
                  </span>
                </div>
              )
            })}
          </div>
          {/* 30-day trend polyline */}
          <svg viewBox="0 0 280 44" className="w-full h-11">
            <polyline
              fill="none"
              stroke="#9B8AE6"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={analytics.trend30Days
                .map((p, i) => `${(i * 280) / 29},${40 - (Math.min(10, p.completed) / 10) * 34}`)
                .join(' ')}
            />
          </svg>
        </div>

        {/* Category Breakdown & Priority Distribution */}
        <div className="bujo-card p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              By Project / Priority
            </span>
            <div className="flex gap-1">
              {(['tasks', 'focus'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDonutMetric(m)}
                  className={`px-2 py-0.5 rounded text-[9px] font-bold capitalize cursor-pointer ${
                    donutMetric === m
                      ? 'bg-[var(--title-green)] text-white'
                      : 'bg-[var(--bg-subtle)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            {analytics.categoryBreakdown.map((c) => {
              const totalFocus = Math.max(1, analytics.totalTaskFocusMinutes)
              const pct =
                donutMetric === 'tasks'
                  ? c.pct
                  : Math.round((c.focusMinutes / totalFocus) * 100)
              return (
                <div key={c.category.id} className="space-y-0.5">
                  <div className="flex justify-between text-[10px] font-semibold">
                    <span>
                      {c.category.emoji} {c.category.name}
                    </span>
                    <span>
                      {donutMetric === 'tasks'
                        ? `${c.taskCount} tasks (${pct}%)`
                        : `${c.focusMinutes}m (${pct}%)`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: c.category.color }}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          <div className="grid grid-cols-4 gap-1 pt-2 border-t border-[var(--border-cell)] text-center">
            {analytics.priorityBreakdown.map((p) => (
              <div key={p.priority} className="p-1 rounded bg-[var(--bg-subtle)]">
                <div className="text-xs font-bold" style={{ color: p.color }}>
                  {p.count}
                </div>
                <div className="text-[9px] text-[var(--text-muted)]">{p.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Life Balance Radar Wheel */}
        <div className="bujo-card p-3 flex flex-col items-center">
          <div className="w-full text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Life Balance Wheel
          </div>
          <svg viewBox="0 0 220 220" className="w-48 h-48">
            {[25, 50, 75, 100].map((ring) => (
              <circle
                key={ring}
                cx={cx}
                cy={cy}
                r={(ring / 100) * maxR}
                fill="none"
                stroke="var(--border-cell)"
                strokeDasharray="3 3"
              />
            ))}
            {radarAxes.map((ax, i) => {
              const ang = (Math.PI * 2 * i) / Math.max(1, radarAxes.length) - Math.PI / 2
              const lx = cx + (maxR + 18) * Math.cos(ang)
              const ly = cy + (maxR + 18) * Math.sin(ang)
              return (
                <g key={ax.category}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={cx + maxR * Math.cos(ang)}
                    y2={cy + maxR * Math.sin(ang)}
                    stroke="var(--border-cell)"
                  />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill="var(--text-secondary)"
                  >
                    {ax.category}
                  </text>
                </g>
              )
            })}
            <polygon
              points={radarPolygonPoints}
              fill="#F29BB5"
              fillOpacity="0.32"
              stroke="#F29BB5"
              strokeWidth="2"
            />
          </svg>
        </div>
      </div>

      {/* 5. Goals Orbit Overview, Gantt Timeline, Estimation Accuracy & Burn-Up */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-6 bujo-card p-3 space-y-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Active Goals Orbit &amp; Roadmap Timeline
          </div>
          <div className="flex flex-wrap justify-center gap-3 py-1">
            {activeGoals.slice(0, 6).map((g) => {
              const pct = goalProgressMap[g.id]?.pct ?? 0
              return (
                <div key={g.id} className="flex flex-col items-center gap-1 w-20 text-center">
                  <SvgDonut
                    pct={pct}
                    color={g.color}
                    size={54}
                    strokeWidth={6}
                    centerTop={<span className="text-sm">{g.emoji}</span>}
                    centerBottom={<span className="text-[9px] font-bold">{pct}%</span>}
                    ariaLabel={`${g.title} orbit`}
                  />
                  <span className="text-[9.5px] font-semibold truncate w-full">
                    {g.title}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[var(--border-cell)]">
            {activeGoals.slice(0, 5).map((g) => (
              <div key={g.id} className="space-y-0.5 text-[10px]">
                <div className="flex justify-between">
                  <span className="font-semibold truncate">
                    {g.emoji} {g.title}
                  </span>
                  <span className="text-[var(--text-muted)]">
                    {g.startDate} → {g.endDate}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.max(8, goalProgressMap[g.id]?.pct ?? 0)}%`,
                      backgroundColor: g.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bujo-card p-3 space-y-2.5 text-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Estimation Accuracy (Est vs Actual Pomodoros) &amp; Burn-Up
          </div>
          {analytics.estimationPairs.length === 0 ? (
            <div className="text-[11px] text-[var(--text-muted)] py-3">
              Complete focus sessions on tasks to unlock your estimation accuracy chart!
            </div>
          ) : (
            <div className="space-y-1.5">
              {analytics.estimationPairs.slice(0, 4).map((p) => (
                <div key={p.taskId} className="flex items-center gap-2 text-[10px]">
                  <span className="w-28 truncate font-semibold">{p.title}</span>
                  <div className="flex-1 flex items-center gap-1">
                    <span className="px-1.5 py-0.5 rounded bg-[#6FA8DC]/25 font-bold">
                      Est {p.est}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#9B8AE6]/25 font-bold">
                      Act {p.actual}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Goal burn-up selector */}
          {selectedBurnGoal && (
            <div className="pt-2 border-t border-[var(--border-cell)] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-[var(--text-muted)]">
                  Goal Burn-Up
                </span>
                <select
                  value={selectedBurnGoal.id}
                  onChange={(e) => setSelectedBurnGoalId(e.target.value)}
                  className="px-2 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-card)] text-[10px]"
                >
                  {activeGoals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.emoji} {g.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span>Current: {goalProgressMap[selectedBurnGoal.id]?.pct ?? 0}%</span>
                <span>Target Pace: {goalProgressMap[selectedBurnGoal.id]?.expectedPct ?? 0}%</span>
                <span>Time-of-day Peak: {analytics.hourBreakdown.sort((a, b) => b.count - a.count)[0]?.hourLabel}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 6. Goals & Tasks Preferences + JSON/CSV Export & Import */}
      <div className="bujo-card p-3.5 space-y-3 text-xs">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          Goals &amp; Tasks Settings &amp; Data Export
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 items-end">
          <label className="space-y-1">
            <span className="text-[10px] text-[var(--text-muted)]">Default View</span>
            <select
              value={store.settings.defaultView}
              onChange={(e) =>
                onChangeStore((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    defaultView: e.target.value as TasksViewMode,
                  },
                }))
              }
              className="w-full px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
            >
              <option value="today">Today</option>
              <option value="list">List</option>
              <option value="kanban">Kanban</option>
              <option value="calendar">Calendar</option>
              <option value="matrix">Matrix</option>
              <option value="timeline">Timeline</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] text-[var(--text-muted)]">Default Priority</span>
            <select
              value={store.settings.defaultPriority}
              onChange={(e) =>
                onChangeStore((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    defaultPriority: e.target.value as TaskPriority,
                  },
                }))
              }
              className="w-full px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[10px] text-[var(--text-muted)]">Planning Time</span>
            <input
              type="time"
              value={store.settings.dailyPlanningTime}
              onChange={(e) =>
                onChangeStore((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, dailyPlanningTime: e.target.value },
                }))
              }
              className="w-full px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
            />
          </label>

          <label className="inline-flex items-center gap-1.5 pb-1.5 cursor-pointer font-semibold">
            <input
              type="checkbox"
              checked={store.settings.xpEnabled}
              onChange={(e) =>
                onChangeStore((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    xpEnabled: e.target.checked,
                  } satisfies GoalsTasksSettings,
                }))
              }
            />
            <span>XP &amp; Levels</span>
          </label>

          <button
            type="button"
            onClick={() => {
              const csv = goalsTasksToCsv(store)
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
              const url = URL.createObjectURL(blob)
              const a = document.createElement('a')
              a.href = url
              a.download = `mugen-goals-tasks-${todayKey}.csv`
              a.click()
              URL.revokeObjectURL(url)
              onNotify('Exported Goals & Tasks CSV')
            }}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>

          <label className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold flex items-center justify-center gap-1 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const r = new FileReader()
                r.onload = () => {
                  try {
                    const parsed = JSON.parse(String(r.result)) as Partial<GoalsTasksStore>
                    if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.goals)) {
                      throw new Error('Invalid file')
                    }
                    onChangeStore((prev) => ({
                      ...prev,
                      tasks: parsed.tasks!,
                      goals: parsed.goals!,
                    }))
                    onNotify('Imported Goals & Tasks JSON!')
                  } catch {
                    onNotify('Invalid Goals & Tasks JSON file')
                  }
                }
                r.readAsText(f)
                e.target.value = ''
              }}
            />
          </label>
        </div>
      </div>
    </div>
  )
}
