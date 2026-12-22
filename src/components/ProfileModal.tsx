import React, { useState } from 'react'
import {
  Award,
  BookOpen,
  CalendarCheck2,
  Flame,
  Keyboard,
  Moon,
  Sparkles,
  Target,
  Trophy,
  User,
  X,
} from 'lucide-react'
import type { AppSettings, SyncMetadata } from '../types/habit'
import type {
  DailyOverviewStats,
  GamificationStats,
  LifetimeProfileStats,
} from '../utils/stats'
import { SvgDonut } from './SvgDonut'

interface ProfileModalProps {
  settings: AppSettings
  syncMeta: SyncMetadata
  daily: DailyOverviewStats
  gamification: GamificationStats
  lifetime: LifetimeProfileStats
  onUpdateSettings: (patch: Partial<AppSettings>) => void
  onJumpToMonthDay: (monthKey: string, day: number) => void
  onClose: () => void
}

const AVATAR_CHOICES = [
  '🌸', '🌿', '🌱', '🦋', '🐝', '☀️', '🌙', '⭐',
  '🦊', '🐱', '🐼', '🐨', '🎨', '📚', '🏃‍♀️', '🧘',
]

export const ProfileModal: React.FC<ProfileModalProps> = ({
  settings,
  syncMeta,
  daily,
  gamification,
  lifetime,
  onUpdateSettings,
  onJumpToMonthDay,
  onClose,
}) => {
  const [tab, setTab] = useState<'overview' | 'streaks' | 'journal'>('overview')

  // Active habits with streaks in current month sorted by currentStreak desc, then longestStreak
  const habitStreaks = daily.activeHabits
    .map((h) => ({ habit: h, stats: daily.habitStatsMap[h.id] }))
    .filter((item) => item.stats && (item.stats.currentStreak > 0 || item.stats.longestStreak > 0))
    .sort(
      (a, b) =>
        b.stats.currentStreak - a.stats.currentStreak ||
        b.stats.longestStreak - a.stats.longestStreak,
    )

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Profile, Stats and Streaks"
    >
      <div className="bujo-card w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5" />
            Profile · Stats · Streaks
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Editable Profile Header Card */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3.5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] flex items-center justify-center text-3xl shrink-0 shadow-xs overflow-hidden">
                  {syncMeta.user?.picture ? (
                    <img
                      src={syncMeta.user.picture}
                      alt={settings.userName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{settings.userAvatar || '🌸'}</span>
                  )}
                </div>

                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-bold">
                      {settings.userName || 'Friend'}
                    </span>
                    {settings.userAge ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--bg-card)] border border-[var(--border-card)] text-[var(--text-secondary)]">
                        Age {settings.userAge}
                      </span>
                    ) : null}
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)] inline-flex items-center gap-1">
                      <Sparkles className="w-2.5 h-2.5" />
                      Lv.{lifetime.lifetimeLevel} · {lifetime.lifetimeXp} XP
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {settings.tagline}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    Member since {settings.memberSince || '2026-11-01'} ·{' '}
                    {lifetime.totalMonthsTracked} month(s) tracked
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <SvgDonut
                  pct={lifetime.lifetimePct}
                  color="#F29BB5"
                  size={56}
                  strokeWidth={6}
                  centerTop={<span className="text-xs">{lifetime.lifetimePct}%</span>}
                  ariaLabel={`Lifetime completion ${lifetime.lifetimePct}%`}
                />
                <div className="text-[10px]">
                  <div className="font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    All-Time
                  </div>
                  <div className="font-bold text-xs">
                    {lifetime.lifetimeTicks} ticks
                  </div>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-[var(--border-cell)]">
              <label className="sm:col-span-4 space-y-1">
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  Name
                </span>
                <input
                  type="text"
                  value={settings.userName}
                  onChange={(e) => {
                    const nextName = e.target.value
                    onUpdateSettings({ userName: nextName })
                  }}
                  placeholder="Your name"
                  aria-label="Profile name"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs font-medium"
                />
              </label>

              <label className="sm:col-span-2 space-y-1">
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  Age
                </span>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={settings.userAge ?? ''}
                  onChange={(e) => {
                    const raw = e.target.value
                    if (!raw) {
                      onUpdateSettings({ userAge: null })
                      return
                    }
                    const n = Math.max(5, Math.min(120, Math.round(Number(raw))))
                    onUpdateSettings({ userAge: Number.isFinite(n) ? n : null })
                  }}
                  placeholder="Age"
                  aria-label="Profile age"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs tabular-nums"
                />
              </label>

              <label className="sm:col-span-3 space-y-1">
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  Sleep Target (hrs)
                </span>
                <input
                  type="number"
                  step="0.5"
                  min={4}
                  max={12}
                  value={settings.targetSleepHours ?? 7.5}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value)
                    if (Number.isFinite(val)) {
                      onUpdateSettings({
                        targetSleepHours: Math.max(4, Math.min(12, val)),
                      })
                    }
                  }}
                  aria-label="Daily sleep target hours"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs tabular-nums"
                />
              </label>

              <label className="sm:col-span-3 space-y-1">
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  Member Since
                </span>
                <input
                  type="date"
                  value={settings.memberSince || '2026-11-01'}
                  onChange={(e) =>
                    onUpdateSettings({ memberSince: e.target.value })
                  }
                  aria-label="Member since date"
                  className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[11px]"
                />
              </label>

              <label className="sm:col-span-6 space-y-1">
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  Tagline
                </span>
                <input
                  type="text"
                  value={settings.tagline}
                  onChange={(e) => onUpdateSettings({ tagline: e.target.value })}
                  aria-label="Profile tagline"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs"
                />
              </label>

              <label className="sm:col-span-6 space-y-1">
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  Personal Focus / North Star Goal
                </span>
                <input
                  type="text"
                  value={settings.focusGoal ?? ''}
                  onChange={(e) => onUpdateSettings({ focusGoal: e.target.value })}
                  placeholder="What are you building toward?"
                  aria-label="Personal focus goal"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-xs"
                />
              </label>
            </div>

            {/* Avatar Picker */}
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[10px] font-semibold text-[var(--text-muted)] mr-1">
                Avatar:
              </span>
              {AVATAR_CHOICES.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onUpdateSettings({ userAvatar: em })}
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-sm cursor-pointer ${
                    settings.userAvatar === em
                      ? 'bg-[var(--header-strip)] ring-1 ring-[var(--accent-primary)]'
                      : 'hover:bg-[var(--bg-card)]'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          {/* Sub-tabs: Overview Stats / Streaks / Journal & Shortcuts */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-card)]">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'overview'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              Stats &amp; Badges
            </button>
            <button
              type="button"
              onClick={() => setTab('streaks')}
              className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'streaks'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-orange-500" />
              All Streaks
            </button>
            <button
              type="button"
              onClick={() => setTab('journal')}
              className={`py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'journal'
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[var(--title-green)]" />
              Journal &amp; Tips
            </button>
          </div>

          {/* TAB 1: Overview Stats & Badges */}
          {tab === 'overview' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)] font-semibold">
                    All-Time Best Streak
                  </div>
                  <div className="text-base font-bold flex items-center gap-1 mt-0.5">
                    <Flame className="w-4 h-4 text-orange-500" />
                    {lifetime.allTimeBestStreak
                      ? `${lifetime.allTimeBestStreak.days}d`
                      : '0d'}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)] truncate">
                    {lifetime.allTimeBestStreak
                      ? `${lifetime.allTimeBestStreak.emoji} ${lifetime.allTimeBestStreak.habitName}`
                      : 'Keep logging!'}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)] font-semibold">
                    100% Perfect Days
                  </div>
                  <div className="text-base font-bold text-[var(--title-green)] flex items-center gap-1 mt-0.5">
                    <CalendarCheck2 className="w-4 h-4" />
                    {lifetime.lifetimePerfectDays}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    Across {lifetime.totalMonthsTracked} month(s)
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)] font-semibold">
                    Top All-Time Habit
                  </div>
                  <div className="text-sm font-bold truncate mt-0.5">
                    {lifetime.topAllTimeHabit
                      ? `${lifetime.topAllTimeHabit.emoji} ${lifetime.topAllTimeHabit.name}`
                      : '—'}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {lifetime.topAllTimeHabit
                      ? `${lifetime.topAllTimeHabit.totalDone} total completions`
                      : 'No ticks yet'}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5">
                  <div className="text-[10px] text-[var(--text-muted)] font-semibold">
                    Sleep vs Target
                  </div>
                  <div className="text-base font-bold flex items-center gap-1 mt-0.5">
                    <Moon className="w-4 h-4 text-indigo-400" />
                    {lifetime.avgSleepAllTime !== null
                      ? `${lifetime.avgSleepAllTime}h`
                      : '—'}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    Target: {settings.targetSleepHours ?? 7.5}h · Mood:{' '}
                    {lifetime.favoriteMood ? lifetime.favoriteMood.spec.emoji : '—'}
                  </div>
                </div>
              </div>

              {/* Monthly Trend History */}
              {lifetime.monthlyHistory.length > 0 && (
                <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    <span>Monthly Consistency History</span>
                    <span>
                      Weekly done: {lifetime.lifetimeWeeklyDone} · Goals done:{' '}
                      {lifetime.lifetimeMonthlyDone}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {lifetime.monthlyHistory.map((m) => (
                      <div key={m.monthKey} className="flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            onJumpToMonthDay(m.monthKey, 1)
                            onClose()
                          }}
                          className="w-16 font-mono font-semibold text-left hover:text-[var(--title-green)] cursor-pointer"
                        >
                          {m.monthKey}
                        </button>
                        <div className="flex-1 h-2.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-cell)] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, m.pct)}%`,
                              backgroundColor: 'var(--accent-primary)',
                            }}
                          />
                        </div>
                        <span className="w-20 text-right tabular-nums font-bold">
                          {m.pct}% ({m.done})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Badges Showcase */}
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <Award className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>Achievement Badges</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {gamification.badges.map((b) => (
                    <div
                      key={b.id}
                      className={`rounded-xl border p-2 flex items-center gap-2 ${
                        b.earned
                          ? 'border-[var(--accent-primary)] bg-[var(--header-strip)]/35'
                          : 'border-[var(--border-cell)] bg-[var(--bg-subtle)] opacity-50 grayscale'
                      }`}
                    >
                      <span className="text-xl shrink-0">{b.emoji}</span>
                      <div className="min-w-0">
                        <div className="font-bold text-[11px] truncate">
                          {b.label}
                        </div>
                        <div className="text-[9px] text-[var(--text-muted)] leading-tight">
                          {b.description}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: All Habit Streaks */}
          {tab === 'streaks' && (
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Habit Streaks This Month
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">
                  Rest/skip days (—) preserve streaks
                </span>
              </div>

              {habitStreaks.length === 0 ? (
                <div className="py-6 text-center text-[var(--text-muted)]">
                  Check off habits consecutively to build your streaks!
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-cell)]">
                  {habitStreaks.map(({ habit, stats }) => (
                    <div
                      key={habit.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-base">{habit.emoji}</span>
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{habit.name}</div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {stats.done}/{stats.goal} ticks ({stats.pct}%)
                            {stats.skips > 0 ? ` · ${stats.skips} rest day(s)` : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-card)] text-[10px] font-semibold">
                          Current: 🔥 {stats.currentStreak}d
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[10px] font-bold">
                          Best: {stats.longestStreak}d
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Journal Feed & Keyboard Shortcuts */}
          {tab === 'journal' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <Target className="w-3.5 h-3.5 text-[var(--title-green)]" />
                  <span>Recent Daily Notes &amp; Gratitude</span>
                </div>

                {lifetime.recentJournalEntries.length === 0 ? (
                  <div className="py-4 text-center text-[var(--text-muted)]">
                    Click any day number in the grid to add a one-line note &amp; gratitude.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto">
                    {lifetime.recentJournalEntries.map((entry) => (
                      <button
                        key={`${entry.monthKey}-${entry.day}`}
                        type="button"
                        onClick={() => {
                          onJumpToMonthDay(entry.monthKey, entry.day)
                          onClose()
                        }}
                        className="w-full text-left rounded-lg border border-[var(--border-cell)] bg-[var(--bg-subtle)] hover:opacity-85 p-2 space-y-0.5 cursor-pointer"
                      >
                        <div className="text-[10px] font-bold text-[var(--title-green)]">
                          {entry.monthKey}-{String(entry.day).padStart(2, '0')}
                        </div>
                        {entry.note && (
                          <div className="text-[11px]">📝 {entry.note}</div>
                        )}
                        {entry.gratitude && (
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            💛 {entry.gratitude}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Power Shortcuts</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <div>
                    <strong>Click &amp; Drag</strong>: Tick/untick multiple cells
                  </div>
                  <div>
                    <strong>Shift+Click / Right-Click</strong>: Rest day (—)
                  </div>
                  <div>
                    <strong>Arrow Keys + Space</strong>: Navigate &amp; toggle
                  </div>
                  <div>
                    <strong>S key</strong>: Toggle rest day on focused cell
                  </div>
                  <div>
                    <strong>Ctrl+Z / Ctrl+Y</strong>: Undo / Redo edits
                  </div>
                  <div>
                    <strong>Click Day #</strong>: Add daily note &amp; gratitude
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
