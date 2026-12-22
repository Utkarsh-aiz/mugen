import React from 'react'
import type { PlantStage } from '../utils/stats'

export const SproutBadgeIcon: React.FC<{ className?: string }> = ({
  className = 'w-3.5 h-3.5',
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 21V11"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M12 13C7.5 13 4.5 9.8 5 5.5C9.3 5.5 12 8.5 12 13Z"
      fill="#52B788"
      stroke="currentColor"
      strokeWidth="1.6"
    />
    <path
      d="M12 11C16.5 11 19.5 7.8 19 3.5C14.7 3.5 12 6.5 12 11Z"
      fill="#74C69D"
      stroke="currentColor"
      strokeWidth="1.6"
    />
  </svg>
)

export const PineTreeSvg: React.FC<{ className?: string }> = ({
  className = 'w-6 h-8',
}) => (
  <svg viewBox="0 0 32 42" fill="none" className={className} aria-hidden="true">
    <rect x="14" y="32" width="4" height="8" rx="1.5" fill="#8B5E3C" />
    <path d="M16 3L26 17H6L16 3Z" fill="#40916C" />
    <path d="M16 11L28 26H4L16 11Z" fill="#2D6A4F" />
    <path d="M16 19L30 34H2L16 19Z" fill="#1B4332" />
  </svg>
)

export const BotanicalSproutSvg: React.FC<{ className?: string }> = ({
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
    <ellipse cx="16" cy="27" rx="9" ry="2.5" fill="#D8C3B0" opacity="0.65" />
    <path d="M16 26V13" stroke="#2E6F40" strokeWidth="2.4" strokeLinecap="round" />
    <path
      d="M16 17C10 17 6.5 13 7 7.5C12.5 7.5 16 11.5 16 17Z"
      fill="#74C69D"
      stroke="#2E6F40"
      strokeWidth="1.5"
    />
    <path
      d="M16 14C22 14 25.5 10 25 4.5C19.5 4.5 16 8.5 16 14Z"
      fill="#52B788"
      stroke="#2E6F40"
      strokeWidth="1.5"
    />
  </svg>
)

export const DayPlantIcon: React.FC<{
  stage: PlantStage
  className?: string
}> = ({ stage, className = 'w-4 h-4' }) => {
  if (stage === 'none') {
    return (
      <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
        <circle cx="10" cy="14" r="2" fill="currentColor" opacity="0.22" />
      </svg>
    )
  }
  if (stage === 'seed') {
    return (
      <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
        <ellipse cx="10" cy="15" rx="5.5" ry="1.8" fill="#C4A484" opacity="0.7" />
        <path
          d="M10 9.5C11.8 11 12.2 13.5 10 15C7.8 13.5 8.2 11 10 9.5Z"
          fill="#A67C52"
        />
      </svg>
    )
  }
  if (stage === 'sprout') {
    return (
      <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
        <path d="M10 17V9.5" stroke="#2E6F40" strokeWidth="1.7" strokeLinecap="round" />
        <path d="M10 11.5C7 11.5 5 9.5 5.2 6.8C8 6.8 10 8.8 10 11.5Z" fill="#74C69D" />
        <path d="M10 10C13 10 15 8 14.8 5.3C12 5.3 10 7.3 10 10Z" fill="#52B788" />
      </svg>
    )
  }
  if (stage === 'plant') {
    return (
      <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
        <path d="M10 17V6" stroke="#2E6F40" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M10 13C6.5 13 4.5 10.5 4.8 7.8C7.8 7.8 10 10 10 13Z" fill="#52B788" />
        <path d="M10 11C13.5 11 15.5 8.5 15.2 5.8C12.2 5.8 10 8 10 11Z" fill="#74C69D" />
        <circle cx="10" cy="5" r="2.2" fill="#F29BB5" />
      </svg>
    )
  }
  // tree (100%)
  return (
    <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
      <rect x="8.8" y="13.5" width="2.4" height="4.5" rx="1" fill="#8B5E3C" />
      <circle cx="10" cy="8.5" r="5.5" fill="#40916C" />
      <circle cx="7" cy="9.5" r="3.4" fill="#52B788" />
      <circle cx="13" cy="9.5" r="3.4" fill="#52B788" />
      <circle cx="10" cy="5.5" r="1.4" fill="#F29BB5" />
    </svg>
  )
}

/**
 * "Today's Bloom" multi-stage SVG plant (6 distinct visual growth stages).
 */
export const TodaysBloomSvg: React.FC<{
  pct: number
  className?: string
}> = ({ pct, className = 'w-24 h-24' }) => {
  const stage =
    pct >= 95 ? 5 : pct >= 75 ? 4 : pct >= 55 ? 3 : pct >= 35 ? 2 : pct >= 15 ? 1 : 0

  return (
    <svg viewBox="0 0 110 110" fill="none" className={className} aria-label={`Plant growth stage ${stage + 1} of 6`}>
      {/* Terracotta pot */}
      <path d="M35 76H75L70 100H40L35 76Z" fill="#E08E6D" stroke="#B86B4B" strokeWidth="2" />
      <rect x="31" y="70" width="48" height="8" rx="3" fill="#ECA183" stroke="#B86B4B" strokeWidth="2" />
      <ellipse cx="55" cy="70" rx="19" ry="2.5" fill="#7F5539" />

      {stage === 0 && (
        <g>
          <path d="M55 61C58 63.5 58 67.5 55 69.5C52 67.5 52 63.5 55 61Z" fill="#B08968" />
          <circle cx="55" cy="60" r="1.5" fill="#74C69D" />
        </g>
      )}

      {stage >= 1 && (
        <path
          d={stage >= 3 ? 'M55 70C55 56 54 44 55 28' : 'M55 70V48'}
          stroke="#2E6F40"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )}

      {stage >= 1 && (
        <path
          d="M55 58C43 58 37 51 38 43C47 43 55 49 55 58Z"
          fill="#74C69D"
          stroke="#2E6F40"
          strokeWidth="1.6"
        />
      )}

      {stage >= 2 && (
        <path
          d="M55 53C67 53 73 46 72 38C63 38 55 44 55 53Z"
          fill="#52B788"
          stroke="#2E6F40"
          strokeWidth="1.6"
        />
      )}

      {stage >= 3 && (
        <>
          <path
            d="M55 41C44 40 39 33 41 26C49 27 55 33 55 41Z"
            fill="#52B788"
            stroke="#2E6F40"
            strokeWidth="1.5"
          />
          <circle cx="55" cy="26" r="4.5" fill="#F29BB5" stroke="#D96B8C" strokeWidth="1.4" />
        </>
      )}

      {stage >= 4 && (
        <g>
          <circle cx="55" cy="17" r="6" fill="#F7B2C6" />
          <circle cx="47" cy="23" r="6" fill="#F29BB5" />
          <circle cx="63" cy="23" r="6" fill="#F29BB5" />
          <circle cx="50" cy="30" r="6" fill="#F7B2C6" />
          <circle cx="60" cy="30" r="6" fill="#F7B2C6" />
          <circle cx="55" cy="24" r="5" fill="#F2C94C" />
        </g>
      )}

      {stage >= 5 && (
        <g>
          <circle cx="34" cy="29" r="4" fill="#F2C94C" opacity="0.85" />
          <circle cx="77" cy="27" r="3.5" fill="#9B8AE6" opacity="0.85" />
          <circle cx="38" cy="15" r="2.5" fill="#6FA8DC" opacity="0.85" />
          <circle cx="73" cy="14" r="2.5" fill="#F4A261" opacity="0.85" />
        </g>
      )}
    </svg>
  )
}
