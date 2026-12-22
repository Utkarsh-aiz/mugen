import React, { useEffect, useState } from 'react'
import { Maximize2, Minimize2 } from 'lucide-react'
import type { TimerMode } from '../../types/timer'

interface PremiumTimerVisualProps {
  mode: TimerMode
  remainingSec: number
  totalSec: number
  running: boolean
  clockText: string
  sessionLabel?: string
  onToggleRun?: () => void
}

const MODE_LABELS: Record<TimerMode, { label: string; tint: string }> = {
  pomodoro: { label: 'Focus', tint: 'var(--accent-primary)' },
  shortBreak: { label: 'Short Rest', tint: '#34D399' },
  longBreak: { label: 'Long Rest', tint: '#6EA8FE' },
  custom: { label: 'Custom Flow', tint: 'var(--accent-primary)' },
  deepFocus: { label: 'Deep Focus', tint: 'var(--accent-primary)' },
  stopwatch: { label: 'Open Flow', tint: 'var(--accent-primary)' },
}

/**
 * Signature Mugen Premium Timer Orb: precision tick marks, hairline progress arc,
 * calm ambient glow, tabular countdown, and optional full-screen Zen mode.
 */
export const PremiumTimerVisual: React.FC<PremiumTimerVisualProps> = ({
  mode,
  remainingSec,
  totalSec,
  running,
  clockText,
  sessionLabel,
  onToggleRun,
}) => {
  const [zenMode, setZenMode] = useState(false)
  const spec = MODE_LABELS[mode] || MODE_LABELS.pomodoro

  useEffect(() => {
    if (!zenMode) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZenMode(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zenMode])

  const progress =
    totalSec > 0
      ? Math.max(0, Math.min(1, 1 - remainingSec / totalSec))
      : 0
  const radius = 112
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference * (1 - progress)

  const orb = (sizeClass: string) => (
    <div className={`relative flex items-center justify-center ${sizeClass} select-none`}>
      {/* Ambient breathing halo */}
      <div
        className="absolute inset-6 rounded-full blur-2xl pointer-events-none transition-opacity duration-700"
        style={{
          background: `radial-gradient(circle, ${spec.tint} 0%, transparent 70%)`,
          opacity: running ? 0.24 : 0.1,
          animation: running ? 'mugenPremiumPulseAmbient 6s ease-in-out infinite' : 'none',
        }}
      />

      <svg viewBox="0 0 260 260" className="w-full h-full -rotate-90">
        {/* Precision tick marks */}
        {Array.from({ length: 60 }).map((_, idx) => {
          const angle = (idx / 60) * 360
          const major = idx % 5 === 0
          return (
            <line
              key={idx}
              x1="130"
              y1={major ? '10' : '13'}
              x2="130"
              y2={major ? '18' : '16'}
              stroke="var(--text-muted)"
              strokeOpacity={major ? 0.45 : 0.18}
              strokeWidth={major ? 1.4 : 1}
              transform={`rotate(${angle} 130 130)`}
            />
          )
        })}

        {/* Track circle */}
        <circle
          cx="130"
          cy="130"
          r={radius}
          fill="none"
          stroke="var(--border-card)"
          strokeWidth="2.5"
        />

        {/* Progress arc */}
        <circle
          cx="130"
          cy="130"
          r={radius}
          fill="none"
          stroke={spec.tint}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          style={{
            transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      </svg>

      {/* Center readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
        <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
          {spec.label}
        </span>
        <span className="mt-2 font-mono-num text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--text-primary)]">
          {clockText}
        </span>
        {sessionLabel && (
          <span className="mt-2 text-xs text-[var(--text-secondary)] max-w-[180px] truncate">
            {sessionLabel}
          </span>
        )}
      </div>
    </div>
  )

  return (
    <>
      <div className="relative flex flex-col items-center">
        <button
          type="button"
          onClick={() => setZenMode(true)}
          title="Enter Zen Mode"
          aria-label="Enter full-screen Zen Mode"
          className="absolute top-0 right-0 p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.6} />
        </button>
        {orb('w-64 h-64 sm:w-72 sm:h-72')}
      </div>

      {zenMode && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-canvas)] px-6"
          role="dialog"
          aria-modal="true"
          aria-label="Zen Focus Mode"
        >
          <div
            className="absolute inset-0 pointer-events-none opacity-45"
            style={{
              background: `radial-gradient(60% 50% at 50% 45%, var(--accent-soft), transparent 70%)`,
              animation: 'mugenPremiumPulseAmbient 10s ease-in-out infinite',
            }}
          />
          <button
            type="button"
            onClick={() => setZenMode(false)}
            aria-label="Exit Zen Mode"
            className="absolute top-6 right-6 inline-flex items-center gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Exit Zen</span>
          </button>

          <div className="relative z-10 flex flex-col items-center gap-8">
            {orb('w-80 h-80 sm:w-96 sm:h-96')}
            {onToggleRun && (
              <button
                type="button"
                onClick={onToggleRun}
                className="rounded-full bg-[var(--accent-primary)] text-[var(--tone-0)] px-8 py-3 text-sm font-semibold tracking-wide hover:opacity-90 transition-opacity cursor-pointer"
              >
                {running ? 'Pause' : 'Resume Focus'}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
