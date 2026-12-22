import React, { useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import { Award, Download, Printer, Sparkles, X } from 'lucide-react'
import { EDITION_CONFIG } from '../../config/edition'
import type { BadgeInfo } from '../../types/habit'
import { PremiumMembershipBadge } from './PremiumPrimitives'

interface PremiumReportModalProps {
  open: boolean
  onClose: () => void
  userName: string
  memberSince: string
  monthLabel: string
  habitsDone: number
  habitsGoal: number
  focusMinutes: number
  tasksCompleted: number
  streakCount: number
  dailySeries: number[] // e.g. last 14 days completion %
  badges: BadgeInfo[]
}

export const PremiumReportModal: React.FC<PremiumReportModalProps> = ({
  open,
  onClose,
  userName,
  memberSince,
  monthLabel,
  habitsDone,
  habitsGoal,
  focusMinutes,
  tasksCompleted,
  streakCount,
  dailySeries,
  badges,
}) => {
  const [tab, setTab] = useState<'report' | 'year' | 'about'>('report')
  const [exporting, setExporting] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)

  if (!open) return null

  const pct = habitsGoal > 0 ? Math.round((habitsDone / habitsGoal) * 100) : 0
  const focusHours = (focusMinutes / 60).toFixed(1)

  const handleExportPng = async () => {
    if (!cardRef.current) return
    setExporting(true)
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2 })
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `${EDITION_CONFIG.storagePrefix}-recap.png`
      a.click()
    } finally {
      setExporting(false)
    }
  }

  // Build SVG sparkline path
  const series = dailySeries.length > 1 ? dailySeries : [0, pct]
  const w = 280
  const h = 56
  const points = series.map((val, i) => {
    const x = (i / Math.max(1, series.length - 1)) * w
    const y = h - (Math.max(0, Math.min(100, val)) / 100) * (h - 8) - 4
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const polyline = points.join(' ')

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Reports, Milestones & About"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-[var(--shadow-elevated)] mugen-premium-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-cell)]">
          <div className="flex items-center gap-2">
            {(
              [
                ['report', 'Monthly Recap'],
                ['year', 'Year in Review'],
                ['about', `About ${EDITION_CONFIG.appName}`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  tab === id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {tab === 'report' && (
            <>
              <div
                ref={cardRef}
                className="mugen-premium-hero-surface p-6 space-y-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                      {monthLabel} · Executive Recap
                    </p>
                    <h2 className="font-display text-2xl font-medium text-[var(--text-primary)] mt-1">
                      {userName || 'Member'}’s Rhythm
                    </h2>
                  </div>
                  <PremiumMembershipBadge />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    ['Completion', `${pct}%`],
                    ['Focus Hours', `${focusHours}h`],
                    ['Tasks Done', String(tasksCompleted)],
                    ['Current Streak', `${streakCount}d`],
                  ].map(([label, val]) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-[var(--border-cell)] bg-[var(--bg-subtle)]/50 p-3.5"
                    >
                      <span className="block text-[10px] uppercase tracking-[0.12em] text-[var(--text-muted)]">
                        {label}
                      </span>
                      <span className="mt-1 block font-display text-2xl font-medium tabular-nums text-[var(--text-primary)]">
                        {val}
                      </span>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-2">
                    <span>Consistency Trend</span>
                    <span className="font-mono-num">
                      {habitsDone}/{habitsGoal} check-ins
                    </span>
                  </div>
                  <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-14 overflow-visible">
                    <polyline
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polyline}
                    />
                  </svg>
                </div>

                <p className="text-xs text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-cell)] pt-4">
                  {pct >= 75
                    ? 'Strong, steady execution. Your daily rituals are compounding cleanly with minimal friction.'
                    : 'A measured pace. Prioritizing two anchor rituals each morning will raise your baseline effortlessly.'}
                </p>
                <div className="flex items-center justify-between pt-2 text-[10px] uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  <span>{EDITION_CONFIG.appName}</span>
                  <span>{EDITION_CONFIG.tagline}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / PDF</span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleExportPng}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] text-[var(--tone-0)] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{exporting ? 'Exporting…' : 'Export PNG'}</span>
                </button>
              </div>
            </>
          )}

          {tab === 'year' && (
            <div className="space-y-6">
              <div className="mugen-premium-hero-surface p-6 text-center space-y-3">
                <Sparkles className="w-5 h-5 text-[var(--accent-primary)] mx-auto" strokeWidth={1.6} />
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  Member Since {memberSince || '2026'}
                </p>
                <h3 className="font-display text-3xl font-medium text-[var(--text-primary)]">
                  {focusHours} Hours of Deep Focus
                </h3>
                <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto">
                  {habitsDone} rituals honored and {tasksCompleted} tasks completed with{' '}
                  {EDITION_CONFIG.appName}.
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)] mb-3">
                  Collectible Milestones
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {badges.map((b) => (
                    <div
                      key={b.id}
                      className={`rounded-2xl border p-3.5 transition-all ${
                        b.earned
                          ? 'border-[var(--accent-border)] bg-gradient-to-br from-[var(--accent-soft)] to-transparent'
                          : 'border-[var(--border-cell)] bg-[var(--bg-subtle)]/30 opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <Award
                          className={`w-4 h-4 ${
                            b.earned ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                          }`}
                          strokeWidth={1.6}
                        />
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          {b.earned ? 'Unlocked' : 'Locked'}
                        </span>
                      </div>
                      <p className="mt-2 text-xs font-semibold text-[var(--text-primary)]">
                        {b.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)] leading-snug">
                        {b.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'about' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-2xl font-medium text-[var(--text-primary)]">
                    {EDITION_CONFIG.appName}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {EDITION_CONFIG.appName} v1.0.0 · {EDITION_CONFIG.appId}
                  </p>
                </div>
                <PremiumMembershipBadge />
              </div>

              <div className="rounded-2xl border border-[var(--border-cell)] bg-[var(--bg-subtle)]/40 p-4 space-y-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--accent-text)]">
                  What’s New in 1.0.0
                </h4>
                <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                  <li>• Obsidian &amp; Ivory flagship themes with 5 curated accents</li>
                  <li>• Signature Focus Orb &amp; distraction-free Zen Mode</li>
                  <li>• Command Palette (⌘K), customizable Today widgets &amp; Monthly Recap</li>
                  <li>• Curated glass-chime soundscape &amp; Android tactile haptics</li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
