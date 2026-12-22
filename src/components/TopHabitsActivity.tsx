import React, { useRef, useState } from 'react'
import { ImagePlus, Sparkles, Trash2 } from 'lucide-react'
import type { WeekGroup } from '../utils/calendar'
import type { DailyOverviewStats } from '../utils/stats'
import { fileToCompressedDataUrl, MAX_VISION_IMAGE_CHARS } from '../services/data/imageUtils'
import { DayPlantIcon, TodaysBloomSvg } from './BotanicalIcons'

interface TopHabitsActivityProps {
  title: string
  weeks: WeekGroup[]
  daily: DailyOverviewStats
  visionImageUrl: string | null
  defaultGoalInput: number
  onSelectImageFile: (dataUrl: string) => void
  onRemoveVisionImage: () => void
  onApplyBulkGoal: (goal: number) => void
  onChangeDefaultGoalInput: (goal: number) => void
}

export const TopHabitsActivity: React.FC<TopHabitsActivityProps> = ({
  title,
  weeks,
  daily,
  visionImageUrl,
  defaultGoalInput,
  onSelectImageFile,
  onRemoveVisionImage,
  onApplyBulkGoal,
  onChangeDefaultGoalInput,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [goalDraft, setGoalDraft] = useState(String(defaultGoalInput))

  // Flatten weeks -> day info with week color
  const allDays = weeks.flatMap((w) => w.days)
  const maxDoneInDay = Math.max(
    1,
    ...daily.dayStats.map((d) => d.doneCount),
    daily.activeHabits.length,
  )

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const compressed = await fileToCompressedDataUrl(file, {
        maxEdgePx: 1000,
        quality: 0.74,
        maxChars: MAX_VISION_IMAGE_CHARS,
      })
      onSelectImageFile(compressed)
    } catch (err) {
      window.alert(
        err instanceof Error
          ? err.message
          : 'Image is too large for free cloud sync.',
      )
    }
  }

  const commitGoalInput = (applyToAll: boolean) => {
    const parsed = Math.max(1, Math.min(31, Math.round(Number(goalDraft) || 25)))
    setGoalDraft(String(parsed))
    onChangeDefaultGoalInput(parsed)
    if (applyToAll) {
      onApplyBulkGoal(parsed)
    }
  }

  return (
    <section className="bujo-card" aria-label="Top habits and daily activity">
      <div className="bujo-header-strip">
        <span>{title}</span>
        <span className="text-[9px] font-semibold tracking-wider opacity-80">
          Daily Activity · Top 4 · Today&apos;s Bloom
        </span>
      </div>

      <div className="p-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-stretch">
        {/* Left (~17% -> 2 cols on 12-col): Top 4 Habits */}
        <div className="xl:col-span-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2.5 flex flex-col justify-between">
          <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] mb-2">
            Top Habits
          </div>
          {daily.topHabits.length === 0 ? (
            <div className="text-xs text-[var(--text-muted)] py-6 text-center">
              Add habits below to see your top performers.
            </div>
          ) : (
            <div className="space-y-2.5 my-auto">
              {daily.topHabits.map(({ habit, stats }, idx) => {
                const barWidth = Math.min(100, stats.pct)
                const barColor = habit.color || '#F29BB5'
                return (
                  <div key={habit.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="flex items-center gap-1 min-w-0 font-medium">
                        <span className="text-[10px] font-bold text-[var(--text-muted)]">
                          {idx + 1}.
                        </span>
                        <span aria-hidden="true">{habit.emoji}</span>
                        <span className="truncate">{habit.name}</span>
                      </span>
                      <span
                        className="font-bold tabular-nums shrink-0 text-[10px]"
                        style={{
                          color: stats.pct > 100 ? 'var(--title-green)' : 'var(--text-primary)',
                        }}
                      >
                        {stats.pct}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[var(--bg-card)] border border-[var(--border-cell)] overflow-hidden">
                      <div
                        className="h-full rounded-full smooth-transition"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Center (~58% -> 7 cols): Daily Activity Bar Chart + % + Plant Row */}
        <div className="xl:col-span-7 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 flex flex-col justify-between overflow-x-auto thin-scroll">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
              Daily Activity
            </span>
            <span className="text-[10px] text-[var(--text-muted)]">
              Count · % · Daily Bloom
            </span>
          </div>

          <div className="min-w-[540px]">
            {/* Bar chart */}
            <div
              className="grid gap-1 items-end h-28 pt-2 pb-1 border-b border-[var(--border-cell)]"
              style={{
                gridTemplateColumns: `repeat(${allDays.length}, minmax(14px, 1fr))`,
              }}
            >
              {allDays.map((d) => {
                const stat = daily.dayStats[d.day - 1]
                const count = stat?.doneCount ?? 0
                const heightPct =
                  maxDoneInDay > 0 ? Math.round((count / maxDoneInDay) * 100) : 0
                return (
                  <div
                    key={d.day}
                    className="h-full flex flex-col items-center justify-end group"
                    title={`Day ${d.day}: ${count} habits (${stat?.pct ?? 0}%)`}
                  >
                    <div className="w-full max-w-[14px] flex-1 flex items-end justify-center">
                      <div
                        className="w-full rounded-t-md smooth-transition"
                        style={{
                          height: `${count > 0 ? Math.max(8, heightPct) : 3}%`,
                          backgroundColor: count > 0 ? d.weekColor.hex : 'var(--border-cell)',
                          opacity: count > 0 ? 0.92 : 0.45,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Count row */}
            <div
              className="grid gap-1 text-center pt-1"
              style={{
                gridTemplateColumns: `repeat(${allDays.length}, minmax(14px, 1fr))`,
              }}
            >
              {allDays.map((d) => {
                const stat = daily.dayStats[d.day - 1]
                return (
                  <div
                    key={d.day}
                    className="text-[9px] font-semibold tabular-nums text-[var(--text-secondary)]"
                  >
                    {stat?.doneCount ?? 0}
                  </div>
                )
              })}
            </div>

            {/* Completion % row with ✓ when 100% */}
            <div
              className="grid gap-1 text-center pt-0.5"
              style={{
                gridTemplateColumns: `repeat(${allDays.length}, minmax(14px, 1fr))`,
              }}
            >
              {allDays.map((d) => {
                const stat = daily.dayStats[d.day - 1]
                const pct = stat?.pct ?? 0
                const isFull = pct >= 100 && (stat?.doneCount ?? 0) > 0
                return (
                  <div
                    key={d.day}
                    className="text-[9px] font-bold tabular-nums"
                    style={{
                      color: isFull ? 'var(--title-green)' : 'var(--text-muted)',
                    }}
                  >
                    {isFull ? '✓' : pct}
                  </div>
                )
              })}
            </div>

            {/* Plant growth icons row */}
            <div
              className="grid gap-1 pt-1 mt-1 border-t border-[var(--border-cell)]"
              style={{
                gridTemplateColumns: `repeat(${allDays.length}, minmax(14px, 1fr))`,
              }}
            >
              {allDays.map((d) => {
                const stat = daily.dayStats[d.day - 1]
                return (
                  <div
                    key={d.day}
                    className="flex items-center justify-center text-[var(--text-muted)]"
                    title={`Day ${d.day}: ${stat?.plantStage ?? 'none'}`}
                  >
                    <DayPlantIcon stage={stat?.plantStage ?? 'none'} className="w-3.5 h-3.5" />
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Right (~25% -> 3 cols): Today's Bloom + Vision Image + Goal Automation */}
        <div className="md:col-span-2 xl:col-span-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2.5">
          <div className="grid grid-cols-2 gap-2">
            {/* Today's Bloom Card */}
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2 flex flex-col items-center justify-center text-center">
              <div className="text-[9px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                Today&apos;s Bloom
              </div>
              <TodaysBloomSvg pct={daily.dailyPct} className="w-20 h-20 my-0.5" />
              <div
                className="text-[10px] font-bold tracking-wider uppercase"
                style={{ color: 'var(--title-green)' }}
              >
                THIS MONTH · {daily.dailyPct}%
              </div>
              <div className="text-[9px] text-[var(--text-muted)] leading-tight mt-0.5">
                Every habit helps it grow.
              </div>
            </div>

            {/* Monthly Vision Image Upload Card */}
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-2 flex flex-col items-center justify-center text-center relative overflow-hidden">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload monthly vision image"
              />
              {visionImageUrl ? (
                <>
                  <img
                    src={visionImageUrl}
                    alt="Monthly vision board"
                    className="w-full h-24 object-cover rounded-lg border border-[var(--border-card)]"
                  />
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-2 py-0.5 rounded text-[9px] font-semibold bg-[var(--bg-card)] border border-[var(--border-card)] cursor-pointer hover:opacity-80"
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      onClick={onRemoveVisionImage}
                      aria-label="Remove vision image"
                      className="p-1 rounded text-rose-500 bg-[var(--bg-card)] border border-[var(--border-card)] cursor-pointer hover:opacity-80"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-full min-h-[112px] flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--border-card)] bg-[var(--bg-card)]/60 hover:bg-[var(--bg-card)] p-2 cursor-pointer smooth-transition"
                >
                  <ImagePlus className="w-5 h-5 text-[var(--accent-primary)]" />
                  <span className="text-[10px] font-medium text-[var(--text-secondary)] leading-snug">
                    Add your monthly vision image
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Goal Automation Input */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] px-2.5 py-2 flex items-center justify-between gap-2">
            <label
              htmlFor="goal-automation-input"
              className="text-[10px] font-medium text-[var(--text-secondary)] leading-tight flex items-center gap-1"
            >
              <Sparkles className="w-3 h-3 shrink-0 text-[var(--accent-primary)]" />
              <span>Set goal (ex - 30) so the automation works</span>
            </label>
            <div className="flex items-center gap-1 shrink-0">
              <input
                id="goal-automation-input"
                type="number"
                min={1}
                max={31}
                value={goalDraft}
                onChange={(e) => setGoalDraft(e.target.value)}
                onBlur={() => commitGoalInput(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitGoalInput(true)
                }}
                className="w-11 px-1.5 py-1 text-center text-xs font-bold rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] tabular-nums"
              />
              <button
                type="button"
                onClick={() => commitGoalInput(true)}
                title="Apply this goal to all daily habits"
                className="px-2 py-1 rounded-md text-[10px] font-semibold bg-[var(--header-strip)] text-[var(--header-strip-text)] hover:opacity-90 cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
