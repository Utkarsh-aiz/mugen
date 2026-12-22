import React from 'react'

interface MugenPremiumLogoProps {
  className?: string
  showWordmark?: boolean
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Refined Mugen Premium mark: minimal circular infinity emblem +
 * "MUGEN" display wordmark with widely letter-spaced "PREMIUM" sub-label.
 */
export const MugenPremiumLogo: React.FC<MugenPremiumLogoProps> = ({
  className = 'w-8 h-8',
  showWordmark = false,
  size = 'md',
}) => {
  const uid = React.useId().replace(/:/g, '')
  const gradId = `mugen-prem-grad-${uid}`

  const wordmarkSize =
    size === 'sm' ? 'text-xs' : size === 'lg' ? 'text-lg' : 'text-sm'

  return (
    <span className="inline-flex items-center gap-2.5 select-none shrink-0">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="10" y1="14" x2="54" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--accent-text)" />
            <stop offset="55%" stopColor="var(--accent-primary)" />
            <stop offset="100%" stopColor="var(--accent-hover)" />
          </linearGradient>
        </defs>
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="16"
          fill="var(--bg-elevated)"
          stroke="var(--accent-border)"
          strokeWidth="1.5"
        />
        <circle
          cx="32"
          cy="32"
          r="20"
          stroke={`url(#${gradId})`}
          strokeOpacity="0.28"
          strokeWidth="1"
        />
        <path
          d="M21 39C16.5 39 13.5 35.8 13.5 32C13.5 28.2 16.5 25 21 25C25.8 25 29 29.2 32 32C35 34.8 38.2 39 43 39C47.5 39 50.5 35.8 50.5 32C50.5 28.2 47.5 25 43 25C38.2 25 35 29.2 32 32C29 34.8 25.8 39 21 39Z"
          stroke={`url(#${gradId})`}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className="inline-flex flex-col leading-none">
          <span
            className={`font-display font-semibold tracking-[0.14em] text-[var(--text-primary)] ${wordmarkSize}`}
          >
            MUGEN
          </span>
          <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-[0.32em] text-[var(--accent-text)]">
            PREMIUM
          </span>
        </span>
      )}
    </span>
  )
}

export type PremiumSectionKind =
  | 'home'
  | 'habits'
  | 'goals'
  | 'reminders'
  | 'notes'
  | 'timer'

/**
 * Custom duotone section icons with consistent 1.6px stroke weight.
 */
export const MugenSectionIcon: React.FC<{
  kind: PremiumSectionKind
  className?: string
}> = ({ kind, className = 'w-4 h-4' }) => {
  switch (kind) {
    case 'home':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 10.5L12 4L20 10.5V19.5C20 20.05 19.55 20.5 19 20.5H5C4.45 20.5 4 20.05 4 19.5V10.5Z"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M9.5 20.5V14.5H14.5V20.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'habits':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="3.5"
            y="3.5"
            width="17"
            height="17"
            rx="5"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path
            d="M8.5 12.2L10.8 14.5L15.5 9.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )
    case 'goals':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="8.5"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="1.2" fill="currentColor" />
        </svg>
      )
    case 'reminders':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M6.5 10.5C6.5 7.46 8.96 5 12 5C15.04 5 17.5 7.46 17.5 10.5V14.5L19.5 17H4.5L6.5 14.5V10.5Z"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path d="M10 19.5C10.5 20.4 11.2 20.8 12 20.8C12.8 20.8 13.5 20.4 14 19.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'notes':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect
            x="5"
            y="3.5"
            width="14"
            height="17"
            rx="3"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path d="M8.5 8.5H15.5M8.5 12H15.5M8.5 15.5H12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
    case 'timer':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle
            cx="12"
            cy="13"
            r="7.5"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.6"
          />
          <path d="M10 3.5H14M12 13L14.8 10.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )
  }
}
