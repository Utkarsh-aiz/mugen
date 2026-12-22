import React from 'react'
import { isPremium } from '../config/edition'
import { MugenPremiumLogo } from './premium/MugenPremiumLogo'

interface MugenLogoProps {
  className?: string
  showWordmark?: boolean
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Custom geometric MUGEN (無限 - Infinite Flow) emblem combining a luminous
 * continuous infinity ribbon with a rising botanical sprout at the core node.
 */
export const MugenLogo: React.FC<MugenLogoProps> = ({
  className = 'w-8 h-8',
  showWordmark = false,
  size = 'md',
}) => {
  const uid = React.useId().replace(/:/g, '')
  if (isPremium) {
    return <MugenPremiumLogo className={className} showWordmark={showWordmark} size={size} />
  }
  const ribbonGradId = `mugen-ribbon-${uid}`
  const leafGradId = `mugen-leaf-${uid}`

  const textSize =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base'

  return (
    <span className="inline-flex items-center gap-2 select-none shrink-0">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={ribbonGradId} x1="6" y1="36" x2="58" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F29BB5" />
            <stop offset="35%" stopColor="#F4A261" />
            <stop offset="68%" stopColor="#9B8AE6" />
            <stop offset="100%" stopColor="#6FA8DC" />
          </linearGradient>
          <linearGradient id={leafGradId} x1="32" y1="10" x2="32" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#74C69D" />
            <stop offset="100%" stopColor="#2E6F40" />
          </linearGradient>
        </defs>

        {/* Soft emblem plate */}
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="16"
          fill="var(--bg-subtle)"
          stroke="var(--border-card)"
          strokeWidth="2.2"
        />

        {/* Subtle aura halo behind crossing */}
        <circle cx="32" cy="34" r="13" fill="#9B8AE6" opacity="0.14" />

        {/* Continuous infinity loop */}
        <path
          d="M19 42C12.8 42 8.5 37.5 8.5 32.5C8.5 27.5 12.8 23 19 23C25.5 23 29.5 29 32 32.5C34.5 36 38.5 42 45 42C51.2 42 55.5 37.5 55.5 32.5C55.5 27.5 51.2 23 45 23C38.5 23 34.5 29 32 32.5C29.5 36 25.5 42 19 42Z"
          stroke={`url(#${ribbonGradId})`}
          strokeWidth="5.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Inner highlight glint */}
        <path
          d="M19 40C14 40 10.5 36.6 10.5 32.5C10.5 28.4 14 25 19 25C24.2 25 27.8 29.4 30.2 32.5"
          stroke="#FFFFFF"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        {/* Botanical sprout rising through center nexus */}
        <path
          d="M32 32.5V16.5"
          stroke="#2E6F40"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M32 23.5C25.8 23.5 21.8 18.8 22.8 12.5C29.2 12.8 32 17.6 32 23.5Z"
          fill={`url(#${leafGradId})`}
          stroke="#2E6F40"
          strokeWidth="1.4"
        />
        <path
          d="M32 20.5C38.2 20.5 42 15.8 41 10C34.8 10.2 32 14.8 32 20.5Z"
          fill="#74C69D"
          stroke="#2E6F40"
          strokeWidth="1.4"
        />

        {/* Tiny focus sparkle dots */}
        <circle cx="15" cy="14" r="2" fill="#F2C94C" />
        <circle cx="49.5" cy="15" r="1.7" fill="#F29BB5" />
      </svg>

      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span
            className={`${textSize} font-extrabold tracking-[0.22em] uppercase`}
            style={{ color: 'var(--text-primary)' }}
          >
            MUGEN
          </span>
          <span className="text-[8.5px] font-bold tracking-[0.18em] uppercase text-[var(--title-green)]">
            Infinite Flow
          </span>
        </span>
      )}
    </span>
  )
}
