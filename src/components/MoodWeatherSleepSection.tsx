import React, { useState } from 'react'
import { Plus, Sparkles, X } from 'lucide-react'
import { MOODS, MOOD_MAP, WEATHERS, WEATHER_MAP } from '../constants/palette'
import type { DayMeta, MoodId, ReflectionInsight, WeatherId } from '../types/habit'
import type { WeekGroup } from '../utils/calendar'
import type { MoodWeatherSleepStats } from '../utils/stats'
import { SvgDonut } from './SvgDonut'

interface MoodWeatherSleepSectionProps {
  title: string
  weeks: WeekGroup[]
  dayMeta: Record<number, DayMeta>
  mws: MoodWeatherSleepStats
  moodReflectionNotes: string[]
  autoInsights: Array<{ id: string; text: string }>
  savedInsights: ReflectionInsight[]
  resolvedTheme: 'light' | 'dark'
  onUpdateDayMeta: (day: number, patch: Partial<DayMeta>) => void
  onUpdateReflectionNote: (index: number, value: string) => void
  onAddReflectionNote: () => void
  onSaveInsightEdit: (id: string, text: string) => void
  onDismissInsight: (id: string) => void
}

type ActivePicker =
  | { kind: 'mood'; day: number }
  | { kind: 'weather'; day: number }
  | { kind: 'sleep'; day: number }
  | null

function getSleepBadgeColors(
  sleep: number | null | undefined,
  theme: 'light' | 'dark',
): { bg: string; text: string } {
  if (typeof sleep !== 'number' || sleep <= 0) {
    return { bg: 'transparent', text: 'var(--text-muted)' }
  }
  if (sleep >= 7) {
    return theme === 'dark'
      ? { bg: 'rgba(82, 183, 136, 0.25)', text: '#8BE0A4' }
      : { bg: '#E3F4E8', text: '#1F5B32' }
  }
  if (sleep >= 6) {
    return theme === 'dark'
      ? { bg: 'rgba(242, 201, 76, 0.22)', text: '#F7DC6F' }
      : { bg: '#FEF3C7', text: '#854D0E' }
  }
  return theme === 'dark'
    ? { bg: 'rgba(239, 68, 68, 0.22)', text: '#FCA5A5' }
    : { bg: '#FEE2E2', text: '#991B1B' }
}

export const MoodWeatherSleepSection: React.FC<MoodWeatherSleepSectionProps> = ({
  title,
  weeks,
  dayMeta,
  mws,
  moodReflectionNotes,
  autoInsights,
  savedInsights,
  resolvedTheme,
  onUpdateDayMeta,
  onUpdateReflectionNote,
  onAddReflectionNote,
  onSaveInsightEdit,
  onDismissInsight,
}) => {
  const [picker, setPicker] = useState<ActivePicker>(null)
  const [editingInsightId, setEditingInsightId] = useState<string | null>(null)
  const allDays = weeks.flatMap((w) => w.days)

  // Merge auto-generated insights with user edits / dismissals
  const insightOverrideMap = new Map(savedInsights.map((ins) => [ins.id, ins]))
  const visibleInsights = autoInsights
    .map((auto) => {
      const ov = insightOverrideMap.get(auto.id)
      if (ov?.dismissed) return null
      return { id: auto.id, text: ov?.text ?? auto.text }
    })
    .filter((x): x is { id: string; text: string } => x !== null)

  const moodSegments = mws.moodDistribution
    .filter((m) => m.count > 0)
    .map((m) => ({
      label: m.spec.label,
      value: m.count,
      color: m.spec.color,
    }))

  const weatherSegments = mws.weatherDistribution
    .filter((w) => w.count > 0)
    .map((w) => ({
      label: w.spec.label,
      value: w.count,
      color: w.spec.color,
    }))

  return (
    <section className="bujo-card" aria-label="Mood, weather and sleep tracker">
      <div className="bujo-header-strip flex-wrap">
        <span>{title}</span>
        <div className="flex items-center gap-3 tracking-normal normal-case font-medium text-[10px]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#E3F4E8] border border-emerald-500/40 inline-block" />
            7h+ Great for focus &amp; mood
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FEF3C7] border border-amber-500/40 inline-block" />
            6h A little short
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FEE2E2] border border-rose-500/40 inline-block" />
            &lt;6h Too little. Rest up!
          </span>
        </div>
      </div>

      {/* Per-day Mood / Weather / Sleep rows */}
      <div className="overflow-x-auto thin-scroll border-b border-[var(--border-card)] relative">
        <div className="min-w-[820px]">
          {/* Day numbers strip */}
          <div className="flex border-b border-[var(--border-cell)] bg-[var(--bg-subtle)]">
            <div className="w-[155px] shrink-0 sticky left-0 z-10 bg-[var(--bg-subtle)] border-r border-[var(--border-card)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Day
            </div>
            <div
              className="flex-1 grid"
              style={{
                gridTemplateColumns: `repeat(${allDays.length}, minmax(24px, 1fr))`,
              }}
            >
              {allDays.map((d) => (
                <div
                  key={d.day}
                  style={{
                    backgroundColor:
                      resolvedTheme === 'dark'
                        ? d.weekColor.tintDark
                        : d.weekColor.tintLight,
                  }}
                  className="text-center py-1 text-[9px] font-bold tabular-nums border-r border-[var(--border-cell)] last:border-r-0"
                >
                  {d.day}
                </div>
              ))}
            </div>
          </div>

          {/* Mood Row */}
          <div className="flex border-b border-[var(--border-cell)]">
            <div className="w-[155px] shrink-0 sticky left-0 z-10 bg-[var(--bg-card)] border-r border-[var(--border-card)] px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1.5">
              <span>😊</span>
              <span>Mood</span>
            </div>
            <div
              className="flex-1 grid"
              style={{
                gridTemplateColumns: `repeat(${allDays.length}, minmax(24px, 1fr))`,
              }}
            >
              {allDays.map((d) => {
                const moodId = dayMeta[d.day]?.mood
                const spec = moodId ? MOOD_MAP[moodId] : null
                const isOpen = picker?.kind === 'mood' && picker.day === d.day
                return (
                  <div
                    key={d.day}
                    className="relative flex items-center justify-center border-r border-[var(--border-cell)] last:border-r-0"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPicker(isOpen ? null : { kind: 'mood', day: d.day })
                      }
                      aria-label={`Mood day ${d.day}: ${spec?.label ?? 'unset'}`}
                      className="w-full h-7 flex items-center justify-center text-sm hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      {spec ? (
                        spec.emoji
                      ) : (
                        <span className="text-[10px] text-[var(--text-muted)]">·</span>
                      )}
                    </button>

                    {isOpen && (
                      <div
                        className={`no-print absolute top-8 z-40 bujo-card p-1.5 shadow-xl flex items-center gap-1 ${
                          d.day <= 5
                            ? 'left-0'
                            : d.day >= allDays.length - 4
                              ? 'right-0'
                              : 'left-1/2 -translate-x-1/2'
                        }`}
                      >
                        {MOODS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            title={m.label}
                            aria-label={m.label}
                            onClick={() => {
                              onUpdateDayMeta(d.day, { mood: m.id as MoodId })
                              setPicker(null)
                            }}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-base cursor-pointer hover:bg-[var(--bg-subtle)] ${
                              moodId === m.id ? 'bg-[var(--header-strip)]' : ''
                            }`}
                          >
                            {m.emoji}
                          </button>
                        ))}
                        <button
                          type="button"
                          title="Clear"
                          aria-label="Clear mood"
                          onClick={() => {
                            onUpdateDayMeta(d.day, { mood: undefined })
                            setPicker(null)
                          }}
                          className="w-6 h-6 rounded text-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Weather Row */}
          <div className="flex border-b border-[var(--border-cell)]">
            <div className="w-[155px] shrink-0 sticky left-0 z-10 bg-[var(--bg-card)] border-r border-[var(--border-card)] px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1.5">
              <span>☀️</span>
              <span>Weather</span>
            </div>
            <div
              className="flex-1 grid"
              style={{
                gridTemplateColumns: `repeat(${allDays.length}, minmax(24px, 1fr))`,
              }}
            >
              {allDays.map((d) => {
                const wId = dayMeta[d.day]?.weather
                const spec = wId ? WEATHER_MAP[wId] : null
                const isOpen = picker?.kind === 'weather' && picker.day === d.day
                return (
                  <div
                    key={d.day}
                    className="relative flex items-center justify-center border-r border-[var(--border-cell)] last:border-r-0"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPicker(isOpen ? null : { kind: 'weather', day: d.day })
                      }
                      aria-label={`Weather day ${d.day}: ${spec?.label ?? 'unset'}`}
                      className="w-full h-7 flex items-center justify-center text-sm hover:bg-[var(--bg-subtle)] cursor-pointer"
                    >
                      {spec ? (
                        spec.emoji
                      ) : (
                        <span className="text-[10px] text-[var(--text-muted)]">·</span>
                      )}
                    </button>

                    {isOpen && (
                      <div
                        className={`no-print absolute top-8 z-40 bujo-card p-1.5 shadow-xl flex items-center gap-1 ${
                          d.day <= 5
                            ? 'left-0'
                            : d.day >= allDays.length - 4
                              ? 'right-0'
                              : 'left-1/2 -translate-x-1/2'
                        }`}
                      >
                        {WEATHERS.map((w) => (
                          <button
                            key={w.id}
                            type="button"
                            title={w.label}
                            aria-label={w.label}
                            onClick={() => {
                              onUpdateDayMeta(d.day, { weather: w.id as WeatherId })
                              setPicker(null)
                            }}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-base cursor-pointer hover:bg-[var(--bg-subtle)] ${
                              wId === w.id ? 'bg-[var(--header-strip)]' : ''
                            }`}
                          >
                            {w.emoji}
                          </button>
                        ))}
                        <button
                          type="button"
                          title="Clear"
                          aria-label="Clear weather"
                          onClick={() => {
                            onUpdateDayMeta(d.day, { weather: undefined })
                            setPicker(null)
                          }}
                          className="w-6 h-6 rounded text-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Sleep Row */}
          <div className="flex">
            <div className="w-[155px] shrink-0 sticky left-0 z-10 bg-[var(--bg-card)] border-r border-[var(--border-card)] px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1.5">
              <span>🛏️</span>
              <span>Sleep (hrs)</span>
            </div>
            <div
              className="flex-1 grid"
              style={{
                gridTemplateColumns: `repeat(${allDays.length}, minmax(24px, 1fr))`,
              }}
            >
              {allDays.map((d) => {
                const sleepVal = dayMeta[d.day]?.sleep
                const colors = getSleepBadgeColors(sleepVal, resolvedTheme)
                const isOpen = picker?.kind === 'sleep' && picker.day === d.day
                return (
                  <div
                    key={d.day}
                    className="relative flex items-center justify-center border-r border-[var(--border-cell)] last:border-r-0"
                    style={{ backgroundColor: colors.bg }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setPicker(isOpen ? null : { kind: 'sleep', day: d.day })
                      }
                      aria-label={`Sleep day ${d.day}: ${sleepVal ?? 'unset'} hours`}
                      style={{ color: colors.text }}
                      className="w-full h-7 flex items-center justify-center text-[10px] font-bold tabular-nums cursor-pointer hover:opacity-80"
                    >
                      {typeof sleepVal === 'number' && sleepVal > 0 ? sleepVal : '—'}
                    </button>

                    {isOpen && (
                      <div
                        className={`no-print absolute bottom-8 z-40 bujo-card p-2 shadow-xl flex items-center gap-1.5 whitespace-nowrap ${
                          d.day <= 5
                            ? 'left-0'
                            : d.day >= allDays.length - 4
                              ? 'right-0'
                              : 'left-1/2 -translate-x-1/2'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.max(0, (sleepVal ?? 7) - 0.5)
                            onUpdateDayMeta(d.day, { sleep: next })
                          }}
                          className="w-6 h-6 rounded border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold cursor-pointer"
                          aria-label="Decrease sleep by 0.5h"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="16"
                          value={sleepVal ?? ''}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value)
                            onUpdateDayMeta(d.day, {
                              sleep: Number.isFinite(v)
                                ? Math.max(0, Math.min(16, v))
                                : null,
                            })
                          }}
                          className="w-12 text-center text-xs font-bold rounded border border-[var(--border-card)] bg-[var(--bg-input)] py-0.5 tabular-nums"
                          aria-label={`Sleep hours for day ${d.day}`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = Math.min(16, (sleepVal ?? 7) + 0.5)
                            onUpdateDayMeta(d.day, { sleep: next })
                          }}
                          className="w-6 h-6 rounded border border-[var(--border-card)] bg-[var(--bg-subtle)] text-xs font-bold cursor-pointer"
                          aria-label="Increase sleep by 0.5h"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => setPicker(null)}
                          className="px-1.5 py-0.5 text-[10px] rounded bg-[var(--header-strip)] text-[var(--header-strip-text)] font-semibold cursor-pointer"
                        >
                          OK
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Half: Frequency Tables + Donuts + Mood Reflection & Insights */}
      <div className="p-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3">
        {/* Mood Overview (Freq table + Donut) */}
        <div className="xl:col-span-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2.5 flex items-center gap-3">
          <div className="flex flex-col items-center shrink-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
              Mood Overview
            </div>
            <SvgDonut
              segments={moodSegments}
              size={84}
              strokeWidth={10}
              centerTop={
                <span className="text-xl leading-none">
                  {mws.topMood ? mws.topMood.spec.emoji : '🌿'}
                </span>
              }
              centerBottom={mws.topMood ? `${mws.topMood.pct}%` : '0%'}
              ariaLabel="Mood overview donut chart"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            {mws.moodDistribution.map(({ spec, count, pct }) => (
              <div
                key={spec.id}
                className="flex items-center justify-between text-[10px] gap-1"
              >
                <span className="flex items-center gap-1 min-w-0 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: spec.color }}
                  />
                  <span>{spec.emoji}</span>
                  <span className="truncate">{spec.label}</span>
                </span>
                <span className="font-semibold tabular-nums text-[var(--text-secondary)] shrink-0">
                  {count} ({pct}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Weather Overview (Freq table + Donut) */}
        <div className="xl:col-span-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2.5 flex items-center gap-3">
          <div className="flex flex-col items-center shrink-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1">
              Weather Overview
            </div>
            <SvgDonut
              segments={weatherSegments}
              size={84}
              strokeWidth={10}
              centerTop={
                <span className="text-xl leading-none">
                  {mws.topWeather ? mws.topWeather.spec.emoji : '☀️'}
                </span>
              }
              centerBottom={mws.topWeather ? `${mws.topWeather.pct}%` : '0%'}
              ariaLabel="Weather overview donut chart"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            {mws.weatherDistribution.map(({ spec, count, pct }) => (
              <div
                key={spec.id}
                className="flex items-center justify-between text-[10px] gap-1"
              >
                <span className="flex items-center gap-1 min-w-0 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: spec.color }}
                  />
                  <span>{spec.emoji}</span>
                  <span className="truncate">{spec.label}</span>
                </span>
                <span className="font-semibold tabular-nums text-[var(--text-secondary)] shrink-0">
                  {count} ({pct}%)
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Mood Reflection & Auto-Generated Correlation Insights */}
        <div className="md:col-span-2 xl:col-span-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Mood Reflection &amp; Insights
              </span>
              <button
                type="button"
                onClick={onAddReflectionNote}
                className="no-print text-[10px] font-semibold text-[var(--title-green)] flex items-center gap-0.5 cursor-pointer hover:opacity-80"
              >
                <Plus className="w-3 h-3" /> Add note
              </button>
            </div>

            {/* Auto-generated correlation insights (editable & dismissible) */}
            {visibleInsights.length > 0 && (
              <div className="space-y-1 mb-2">
                {visibleInsights.map((ins) => (
                  <div
                    key={ins.id}
                    className="flex items-start gap-1.5 px-2 py-1 rounded-lg bg-[var(--header-strip)]/45 border border-[var(--border-card)] text-[10px]"
                  >
                    <Sparkles className="w-3 h-3 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                    {editingInsightId === ins.id ? (
                      <input
                        type="text"
                        defaultValue={ins.text}
                        autoFocus
                        onBlur={(e) => {
                          onSaveInsightEdit(ins.id, e.target.value)
                          setEditingInsightId(null)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            onSaveInsightEdit(
                              ins.id,
                              (e.target as HTMLInputElement).value,
                            )
                            setEditingInsightId(null)
                          }
                        }}
                        className="flex-1 bg-[var(--bg-card)] px-1 rounded border border-[var(--border-card)] text-[10px]"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingInsightId(ins.id)}
                        title="Click to edit insight"
                        className="flex-1 text-left leading-snug cursor-text"
                      >
                        {ins.text}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDismissInsight(ins.id)}
                      aria-label="Dismiss insight"
                      className="no-print text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Lined Notes with Bullet Icons */}
            <div className="lined-paper px-1 space-y-0">
              {moodReflectionNotes.map((note, idx) => (
                <div key={idx} className="flex items-center gap-1.5 min-h-[28px]">
                  <span className="text-xs shrink-0" aria-hidden="true">
                    🌸
                  </span>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => onUpdateReflectionNote(idx, e.target.value)}
                    placeholder="Write a reflection note..."
                    aria-label={`Mood reflection note ${idx + 1}`}
                    className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]/60 border-0 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
