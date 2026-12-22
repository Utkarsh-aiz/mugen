import React, { useState } from 'react'
import {
  BarChart3,
  Bell,
  Calendar,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Flame,
  Home,
  Minus,
  NotebookPen,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react'
import { MOODS, MOOD_MAP, WEATHERS, WEATHER_MAP } from '../constants/palette'
import type {
  CellStatus,
  DailyHabit,
  DayMeta,
  MoodId,
  WeatherId,
} from '../types/habit'
import type { DailyOverviewStats } from '../utils/stats'
import { TodaysBloomSvg } from './BotanicalIcons'
import { SvgDonut } from './SvgDonut'

export type AppTabId = 'home' | 'habits' | 'goals' | 'reminders' | 'notes' | 'timer'
export type MobileTabId = 'today' | 'calendar' | 'goals' | 'stats'

interface MobileTabBarProps {
  activeAppTab: AppTabId
  onChangeAppTab: (tab: AppTabId) => void
  todayDone: number
  todayTotal: number
  openTasksCount?: number
  remindersDueCount?: number
  timerBadgeText?: string | null
}

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeAppTab,
  onChangeAppTab,
  todayDone,
  todayTotal,
  openTasksCount,
  remindersDueCount,
  timerBadgeText,
}) => {
  const tabs: Array<{
    id: AppTabId
    label: string
    icon: React.ReactNode
    badge?: string | null
  }> = [
    {
      id: 'home',
      label: 'Home',
      icon: <Home className="w-4 h-4" />,
    },
    {
      id: 'habits',
      label: 'Habits',
      icon: <Sparkles className="w-4 h-4" />,
      badge: `${todayDone}/${todayTotal}`,
    },
    {
      id: 'goals',
      label: 'Goals',
      icon: <CheckSquare className="w-4 h-4" />,
      badge: openTasksCount && openTasksCount > 0 ? String(openTasksCount) : null,
    },
    {
      id: 'reminders',
      label: 'Alarms',
      icon: <Bell className="w-4 h-4" />,
      badge: remindersDueCount && remindersDueCount > 0 ? String(remindersDueCount) : null,
    },
    {
      id: 'notes',
      label: 'Notes',
      icon: <NotebookPen className="w-4 h-4" />,
    },
    {
      id: 'timer',
      label: 'Timer',
      icon: <Timer className="w-4 h-4" />,
      badge: timerBadgeText,
    },
  ]

  return (
    <nav
      aria-label="Mobile navigation"
      className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--bg-card)] border-t border-[var(--border-card)] shadow-2xl px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-6 gap-0.5">
        {tabs.map((tab) => {
          const active = activeAppTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeAppTab(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold cursor-pointer smooth-transition active:scale-95 ${
                active
                  ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <div className="relative">
                {tab.icon}
                {tab.badge && (
                  <span
                    className={`absolute -top-1.5 -right-5 px-1.5 rounded-full text-[9px] font-bold text-white leading-tight ${
                      tab.id === 'timer' ? 'bg-violet-500 animate-pulse tabular-nums' : 'bg-[var(--title-green)]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </div>
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

interface HabitSubNavProps {
  activeTab: MobileTabId
  onChangeTab: (tab: MobileTabId) => void
  todayDone: number
  todayTotal: number
}

export const HabitSubNav: React.FC<HabitSubNavProps> = ({
  activeTab,
  onChangeTab,
  todayDone,
  todayTotal,
}) => {
  const tabs: Array<{ id: MobileTabId; label: string; icon: React.ReactNode }> = [
    { id: 'today', label: `Today (${todayDone}/${todayTotal})`, icon: <CalendarDays className="w-3.5 h-3.5" /> },
    { id: 'calendar', label: 'Calendar', icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'goals', label: 'Goals', icon: <Target className="w-3.5 h-3.5" /> },
    { id: 'stats', label: 'Stats', icon: <BarChart3 className="w-3.5 h-3.5" /> },
  ]
  return (
    <div className="md:hidden bujo-card p-1 grid grid-cols-4 gap-1" aria-label="Habit sections">
      {tabs.map((tab) => {
        const active = activeTab === tab.id
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChangeTab(tab.id)}
            className={`py-1.5 px-1 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer smooth-transition ${
              active
                ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {tab.icon}
            <span className="truncate">{tab.label}</span>
          </button>
        )
      })}
    </div>
  )
}

interface MobileTodayViewProps {
  day: number
  daysInMonth: number
  todayDay: number
  isCurrentMonth: boolean
  monthLabel: string
  habits: DailyHabit[]
  entries: Record<string, Record<number, CellStatus>>
  dayMeta: DayMeta | undefined
  dailyStats: DailyOverviewStats
  onSetCell: (habitId: string, day: number, status: CellStatus) => void
  onUpdateDayMeta: (day: number, patch: Partial<DayMeta>) => void
  onChangeDay: (day: number) => void
}

export const MobileTodayView: React.FC<MobileTodayViewProps> = ({
  day,
  daysInMonth,
  todayDay,
  isCurrentMonth,
  monthLabel,
  habits,
  entries,
  dayMeta,
  dailyStats,
  onSetCell,
  onUpdateDayMeta,
  onChangeDay,
}) => {
  const [moodOpen, setMoodOpen] = useState(false)
  const [weatherOpen, setWeatherOpen] = useState(false)
  const activeHabits = habits.filter((h) => !h.archived && h.name.trim().length > 0)
  const dayStat = dailyStats.dayStats[day - 1]
  const todayPct = dayStat?.pct ?? 0

  const currentMood = dayMeta?.mood ? MOOD_MAP[dayMeta.mood] : null
  const currentWeather = dayMeta?.weather ? WEATHER_MAP[dayMeta.weather] : null
  const currentSleep = dayMeta?.sleep ?? 7

  return (
    <div className="space-y-3">
      {/* Today Progress Summary with Day Switcher */}
      <div className="bujo-card p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SvgDonut
            pct={todayPct}
            color="#F29BB5"
            size={60}
            strokeWidth={7}
            centerTop={<span className="text-sm">{todayPct}%</span>}
            ariaLabel={`Day ${day} completion ${todayPct}%`}
          />
          <div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={day <= 1}
                onClick={() => onChangeDay(Math.max(1, day - 1))}
                aria-label="Previous day"
                className="p-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-subtle)] disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                {monthLabel} · Day {day}
              </span>
              <button
                type="button"
                disabled={day >= daysInMonth}
                onClick={() => onChangeDay(Math.min(daysInMonth, day + 1))}
                aria-label="Next day"
                className="p-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-subtle)] disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
              {isCurrentMonth && day !== todayDay && (
                <button
                  type="button"
                  onClick={() => onChangeDay(todayDay)}
                  className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--header-strip)] text-[var(--header-strip-text)] cursor-pointer"
                >
                  Today
                </button>
              )}
            </div>
            <div className="text-base font-bold mt-0.5">
              {dayStat?.doneCount ?? 0} of {dayStat?.possibleCount ?? activeHabits.length} done
            </div>
            <div className="text-[11px] text-[var(--title-green)] font-semibold">
              Month average: {dailyStats.dailyPct}%
            </div>
          </div>
        </div>
        <TodaysBloomSvg pct={dailyStats.dailyPct} className="w-14 h-14 shrink-0" />
      </div>

      {/* Simple Large Tap-Target Habit Checklist */}
      <div className="bujo-card">
        <div className="bujo-header-strip">
          <span>Today&apos;s Habits</span>
          <span className="text-[9px]">Tap to tick · Dash to skip</span>
        </div>
        <div className="p-2.5 space-y-2">
          {activeHabits.map((habit) => {
            const status = entries[habit.id]?.[day] ?? 'empty'
            const isDone = status === 'done'
            const isSkip = status === 'skip'
            const stats = dailyStats.habitStatsMap[habit.id]

            return (
              <div
                key={habit.id}
                className={`min-h-[50px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 smooth-transition ${
                  isDone
                    ? 'bg-[var(--badge-ontrack-bg)]/65 border-[var(--title-green)]'
                    : isSkip
                      ? 'bg-[var(--bg-subtle)] border-slate-400/40 opacity-75'
                      : 'bg-[var(--bg-card)] border-[var(--border-card)]'
                }`}
              >
                <button
                  type="button"
                  aria-pressed={isDone}
                  aria-label={`Toggle ${habit.name}`}
                  onClick={() =>
                    onSetCell(habit.id, day, isDone ? 'empty' : 'done')
                  }
                  className="flex-1 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                >
                  <span
                    className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                      isDone
                        ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
                        : isSkip
                          ? 'bg-slate-400/30 border-slate-400 text-slate-600'
                          : 'border-[var(--accent-primary)] bg-[var(--bg-card)]'
                    }`}
                  >
                    {isDone && <Check className="w-4 h-4" strokeWidth={3} />}
                    {isSkip && <Minus className="w-4 h-4" strokeWidth={3} />}
                  </span>
                  <span className="text-base shrink-0">{habit.emoji}</span>
                  <span
                    className={`text-sm font-medium truncate ${
                      isDone ? 'opacity-80' : ''
                    }`}
                  >
                    {habit.name}
                  </span>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {(stats?.currentStreak ?? 0) > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[10px] font-bold text-orange-500 inline-flex items-center gap-0.5">
                      <Flame className="w-3 h-3" />
                      {stats.currentStreak}d
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onSetCell(habit.id, day, isSkip ? 'empty' : 'skip')
                    }
                    aria-label={`Mark ${habit.name} as rest day`}
                    title="Rest / Skip day"
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
                      isSkip
                        ? 'bg-slate-600 text-white border-slate-600'
                        : 'border-[var(--border-card)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Quick Mood, Weather, Sleep & Daily Note */}
      <div className="bujo-card p-3 space-y-2.5">
        <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Mood, Weather, Sleep &amp; Note
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setMoodOpen((v) => !v)
              setWeatherOpen(false)
            }}
            className="min-h-[46px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2 py-1.5 flex flex-col items-center justify-center cursor-pointer"
          >
            <span className="text-lg leading-none">
              {currentMood ? currentMood.emoji : '😊'}
            </span>
            <span className="text-[10px] font-semibold mt-1">
              {currentMood ? currentMood.label : 'Mood'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setWeatherOpen((v) => !v)
              setMoodOpen(false)
            }}
            className="min-h-[46px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2 py-1.5 flex flex-col items-center justify-center cursor-pointer"
          >
            <span className="text-lg leading-none">
              {currentWeather ? currentWeather.emoji : '☀️'}
            </span>
            <span className="text-[10px] font-semibold mt-1">
              {currentWeather ? currentWeather.label : 'Weather'}
            </span>
          </button>

          <div className="min-h-[46px] rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2 py-1.5 flex flex-col items-center justify-center">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease today sleep"
                onClick={() =>
                  onUpdateDayMeta(day, {
                    sleep: Math.max(0, currentSleep - 0.5),
                  })
                }
                className="w-5 h-5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-xs font-bold cursor-pointer"
              >
                -
              </button>
              <span className="text-xs font-bold tabular-nums">
                {dayMeta?.sleep ? `${dayMeta.sleep}h` : '—'}
              </span>
              <button
                type="button"
                aria-label="Increase today sleep"
                onClick={() =>
                  onUpdateDayMeta(day, {
                    sleep: Math.min(16, currentSleep + 0.5),
                  })
                }
                className="w-5 h-5 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-xs font-bold cursor-pointer"
              >
                +
              </button>
            </div>
            <span className="text-[10px] text-[var(--text-muted)] mt-0.5">Sleep</span>
          </div>
        </div>

        {moodOpen && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onUpdateDayMeta(day, { mood: m.id as MoodId })
                  setMoodOpen(false)
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1 cursor-pointer ${
                  dayMeta?.mood === m.id
                    ? 'bg-[var(--header-strip)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                }`}
              >
                <span>{m.emoji}</span>
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        )}

        {weatherOpen && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {WEATHERS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  onUpdateDayMeta(day, { weather: w.id as WeatherId })
                  setWeatherOpen(false)
                }}
                className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1 cursor-pointer ${
                  dayMeta?.weather === w.id
                    ? 'bg-[var(--header-strip)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                }`}
              >
                <span>{w.emoji}</span>
                <span>{w.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          <input
            type="text"
            value={dayMeta?.note ?? ''}
            onChange={(e) => onUpdateDayMeta(day, { note: e.target.value })}
            placeholder="One-line note for today..."
            aria-label="Today's one-line note"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
          />
          <input
            type="text"
            value={dayMeta?.gratitude ?? ''}
            onChange={(e) => onUpdateDayMeta(day, { gratitude: e.target.value })}
            placeholder="Gratitude: what felt good today?"
            aria-label="Today's gratitude"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
          />
        </div>
      </div>
    </div>
  )
}
