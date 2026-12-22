import React from 'react'

export interface DonutSegment {
  label: string
  value: number
  color: string
}

interface SvgDonutProps {
  pct?: number
  color?: string
  segments?: DonutSegment[]
  size?: number
  strokeWidth?: number
  centerTop?: React.ReactNode
  centerBottom?: React.ReactNode
  ariaLabel: string
}

export const SvgDonut: React.FC<SvgDonutProps> = ({
  pct = 0,
  color = '#F29BB5',
  segments,
  size = 72,
  strokeWidth = 8,
  centerTop,
  centerBottom,
  ariaLabel,
}) => {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const cx = size / 2
  const cy = size / 2

  const clampedPct = Math.max(0, Math.min(100, pct))
  const totalSegmentVal = segments
    ? segments.reduce((acc, s) => acc + Math.max(0, s.value), 0)
    : 0

  const computedSegments = (() => {
    if (!segments || totalSegmentVal <= 0) return []
    return segments
      .filter((s) => s.value > 0)
      .reduce<{
        items: Array<{ label: string; color: string; dashLen: number; offset: number }>
        acc: number
      }>(
        (state, seg) => {
          const frac = seg.value / totalSegmentVal
          const dashLen = frac * circumference
          return {
            items: [
              ...state.items,
              { label: seg.label, color: seg.color, dashLen, offset: -state.acc },
            ],
            acc: state.acc + dashLen,
          }
        },
        { items: [], acc: 0 },
      ).items
  })()

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="var(--border-cell)"
          strokeWidth={strokeWidth}
        />

        {computedSegments.length > 0 ? (
          computedSegments.map((seg) => (
            <circle
              key={seg.label}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={seg.color}
              strokeWidth={strokeWidth}
              strokeDasharray={`${seg.dashLen} ${circumference}`}
              strokeDashoffset={seg.offset}
              className="smooth-transition"
            />
          ))
        ) : (
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - clampedPct / 100)}
            className="smooth-transition"
          />
        )}
      </svg>

      {(centerTop !== undefined || centerBottom !== undefined) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none leading-tight">
          {centerTop !== undefined && (
            <div className="font-bold text-[var(--text-primary)]">{centerTop}</div>
          )}
          {centerBottom !== undefined && (
            <div className="text-[10px] text-[var(--text-muted)]">{centerBottom}</div>
          )}
        </div>
      )}
    </div>
  )
}
