import React from 'react'
import { Crown } from 'lucide-react'

export const SkeletonLine: React.FC<{ className?: string }> = ({
  className = 'h-3 w-full',
}) => (
  <div
    className={`rounded-md bg-[var(--bg-subtle)] animate-pulse ${className}`}
    aria-hidden="true"
  />
)

export const SkeletonCard: React.FC<{ lines?: number; className?: string }> = ({
  lines = 3,
  className = '',
}) => (
  <div
    className={`rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-5 space-y-3 ${className}`}
    aria-busy="true"
    aria-label="Loading content"
  >
    <SkeletonLine className="h-3.5 w-1/3" />
    {Array.from({ length: lines }).map((_, idx) => (
      <SkeletonLine
        key={idx}
        className={`h-3 ${idx === lines - 1 ? 'w-2/3' : 'w-full'}`}
      />
    ))}
  </div>
)

export const EmptyStateIllustration: React.FC<{
  title: string
  subtitle: string
  action?: React.ReactNode
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-6 rounded-2xl border border-dashed border-[var(--border-card)] bg-[var(--bg-card)]/60">
    <svg
      viewBox="0 0 96 64"
      fill="none"
      className="w-20 h-14 mb-4 text-[var(--accent-primary)] opacity-80"
      aria-hidden="true"
    >
      <circle cx="48" cy="32" r="22" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.2" />
      <circle cx="48" cy="32" r="13" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="3 3" />
      <path d="M48 14V19M48 45V50M30 32H35M61 32H66" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="48" cy="32" r="3.5" fill="currentColor" />
    </svg>
    <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">
      {title}
    </h3>
    <p className="mt-1.5 text-xs text-[var(--text-muted)] max-w-xs leading-relaxed">
      {subtitle}
    </p>
    {action && <div className="mt-4">{action}</div>}
  </div>
)

export const EmberStreak: React.FC<{
  count: number
  label?: string
  compact?: boolean
}> = ({ count, label = 'day streak', compact = false }) => {
  const active = count > 0
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
        active
          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
          : 'border-[var(--border-card)] bg-[var(--bg-subtle)] text-[var(--text-muted)]'
      }`}
    >
      <span
        className={`relative inline-flex items-center justify-center w-3.5 h-3.5 rounded-full ${
          active ? 'bg-[var(--accent-primary)]/25' : 'bg-transparent'
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            active ? 'bg-[var(--accent-primary)]' : 'bg-[var(--text-muted)]/50'
          }`}
        />
      </span>
      <span className="font-mono-num font-semibold">{count}</span>
      {!compact && <span className="text-[11px] opacity-80">{label}</span>}
    </span>
  )
}

export const PremiumMembershipBadge: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-text)]">
    <Crown className="w-3 h-3" strokeWidth={1.75} />
    {!compact && <span>Premium</span>}
  </span>
)
