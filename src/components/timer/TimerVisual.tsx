import React from 'react'
import { isPremium } from '../../config/edition'
import type { TimerMode, TimerSkinId } from '../../types/timer'
import { formatClockSeconds } from '../../utils/timerStorage'
import { PremiumTimerVisual } from '../premium/PremiumTimerVisual'

interface TimerVisualProps {
  skin: TimerSkinId
  mode: TimerMode
  status: 'idle' | 'running' | 'paused'
  remainingSec: number
  progressFrac: number
  cycleCount: number
  sessionsBeforeLongBreak: number
  celebrating: boolean
  isZenFullscreen?: boolean
}

function getModePalette(mode: TimerMode): {
  label: string
  gradStart: string
  gradEnd: string
  aura: string
  waveBack: string
  waveFront: string
} {
  if (mode === 'shortBreak' || mode === 'longBreak') {
    return {
      label: mode === 'shortBreak' ? 'Short Break · Breathe' : 'Long Break · Recharge',
      gradStart: '#52B788',
      gradEnd: '#6FA8DC',
      aura: 'rgba(111, 168, 220, 0.32)',
      waveBack: 'rgba(82, 183, 136, 0.30)',
      waveFront: 'rgba(111, 168, 220, 0.48)',
    }
  }
  if (mode === 'deepFocus') {
    return {
      label: 'Deep Focus · Locked In',
      gradStart: '#9B8AE6',
      gradEnd: '#F29BB5',
      aura: 'rgba(155, 138, 230, 0.38)',
      waveBack: 'rgba(155, 138, 230, 0.32)',
      waveFront: 'rgba(242, 155, 181, 0.45)',
    }
  }
  if (mode === 'stopwatch') {
    return {
      label: 'Stopwatch · Open Flow',
      gradStart: '#F2C94C',
      gradEnd: '#52B788',
      aura: 'rgba(242, 201, 76, 0.28)',
      waveBack: 'rgba(242, 201, 76, 0.26)',
      waveFront: 'rgba(82, 183, 136, 0.38)',
    }
  }
  return {
    label: mode === 'custom' ? 'Custom Focus' : 'Focus Session',
    gradStart: '#F29BB5',
    gradEnd: '#F4A261',
    aura: 'rgba(242, 155, 181, 0.34)',
    waveBack: 'rgba(244, 162, 97, 0.28)',
    waveFront: 'rgba(242, 155, 181, 0.44)',
  }
}

export const TimerVisual: React.FC<TimerVisualProps> = ({
  skin,
  mode,
  status,
  remainingSec,
  progressFrac,
  cycleCount,
  sessionsBeforeLongBreak,
  celebrating,
  isZenFullscreen = false,
}) => {
  const palette = getModePalette(mode)
  const isBreak = mode === 'shortBreak' || mode === 'longBreak'
  const isRunning = status === 'running'
  const timeText = formatClockSeconds(remainingSec)

  if (isPremium) {
    const totalSec =
      progressFrac > 0 && progressFrac < 1
        ? Math.round(remainingSec / Math.max(0.01, 1 - progressFrac))
        : Math.max(remainingSec, 1)
    return (
      <PremiumTimerVisual
        mode={mode}
        remainingSec={remainingSec}
        totalSec={totalSec}
        running={isRunning}
        clockText={timeText}
      />
    )
  }

  const size = isZenFullscreen ? 320 : 256
  const strokeWidth = 11
  const radius = (size - strokeWidth * 2) / 2
  const circumference = 2 * Math.PI * radius
  const remainingFrac =
    mode === 'stopwatch' ? progressFrac : Math.max(0, 1 - progressFrac)
  const dashOffset =
    mode === 'stopwatch'
      ? circumference * (1 - progressFrac)
      : circumference * progressFrac

  // Liquid Y position (y=20 is 100% full, y=236 is 0% empty inside 256 viewBox)
  const liquidTopY = 24 + (1 - remainingFrac) * 208

  return (
    <div className="relative flex flex-col items-center justify-center py-2 select-none">
      {/* Pulsing Background Aura */}
      <div
        className={`absolute rounded-full blur-2xl pointer-events-none transition-all duration-700 ${
          isBreak && isRunning ? 'animate-breathe' : ''
        }`}
        style={{
          width: size * 0.92,
          height: size * 0.92,
          background: `radial-gradient(circle, ${palette.aura} 0%, transparent 72%)`,
          opacity: isRunning ? 1 : 0.45,
          transform: celebrating ? 'scale(1.22)' : 'scale(1)',
        }}
      />

      {/* SKIN 1: AURORA LIQUID ORB */}
      {skin === 'liquid-orb' && (
        <div
          className="relative flex items-center justify-center"
          style={{ width: size, height: size }}
        >
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="overflow-visible"
          >
            <defs>
              <linearGradient id="htpTimerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={palette.gradStart} />
                <stop offset="100%" stopColor={palette.gradEnd} />
              </linearGradient>
              <clipPath id="htpOrbClip">
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius - 10}
                />
              </clipPath>
            </defs>

            {/* Inner liquid fill clipped inside orb */}
            <g clipPath="url(#htpOrbClip)">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius - 10}
                fill="var(--bg-subtle)"
                opacity="0.7"
              />
              {/* Back Wave */}
              <g
                style={{
                  transform: `translateY(${(liquidTopY * size) / 256}px)`,
                  transition: 'transform 450ms ease-out',
                }}
              >
                <path
                  d={`M -140 0 Q -105 -12 -70 0 T 0 0 T 70 0 T 140 0 T 210 0 T 280 0 T 350 0 T 420 0 V ${size} H -140 Z`}
                  fill={palette.waveBack}
                  className={isRunning ? 'animate-wave-slide' : ''}
                />
                <path
                  d={`M -140 6 Q -105 16 -70 6 T 0 6 T 70 6 T 140 6 T 210 6 T 280 6 T 350 6 T 420 6 V ${size} H -140 Z`}
                  fill={palette.waveFront}
                  className={isRunning ? 'animate-wave-slide' : ''}
                  style={{ animationDuration: '3.6s' }}
                />
              </g>

              {/* Floating Particles */}
              {isRunning && (
                <g>
                  <circle
                    cx={size * 0.34}
                    cy={size * 0.65}
                    r="3.2"
                    fill="#FFFFFF"
                    opacity="0.65"
                    className="animate-particle-rise"
                  />
                  <circle
                    cx={size * 0.56}
                    cy={size * 0.72}
                    r="2.4"
                    fill="#FFFFFF"
                    opacity="0.55"
                    className="animate-particle-rise"
                    style={{ animationDelay: '1.2s' }}
                  />
                  <circle
                    cx={size * 0.66}
                    cy={size * 0.6}
                    r="3"
                    fill={palette.gradStart}
                    opacity="0.7"
                    className="animate-particle-rise"
                    style={{ animationDelay: '2.1s' }}
                  />
                </g>
              )}
            </g>

            {/* Outer Track Ring */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--border-card)"
              strokeWidth={strokeWidth}
              opacity="0.55"
            />
            {/* Glowing Depleting Gradient Ring */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="url(#htpTimerGrad)"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{
                transition: 'stroke-dashoffset 450ms linear',
                filter: `drop-shadow(0 0 8px ${palette.aura})`,
              }}
            />
          </svg>

          {/* Center Time Readout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span
              className="text-[10px] font-bold uppercase tracking-[2.5px] mb-1"
              style={{ color: palette.gradStart }}
            >
              {palette.label}
            </span>
            <div
              className={`font-bold tabular-nums tracking-tight leading-none ${
                isZenFullscreen ? 'text-6xl' : 'text-5xl'
              } ${isRunning ? 'scale-100' : 'opacity-90'} transition-all duration-300`}
            >
              {timeText}
            </div>
            <span className="mt-1.5 text-[10px] font-semibold uppercase tracking-widest text-[var(--text-muted)]">
              {status === 'running'
                ? isBreak
                  ? 'Inhale · Exhale'
                  : 'Stay in flow'
                : status === 'paused'
                  ? 'Paused'
                  : 'Ready'}
            </span>
          </div>
        </div>
      )}

      {/* SKIN 2: COSMIC ORBIT */}
      {skin === 'cosmic-orbit' && (
        <div
          className="relative flex items-center justify-center"
          style={{ width: size, height: size }}
        >
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <defs>
              <linearGradient id="htpOrbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={palette.gradStart} />
                <stop offset="100%" stopColor={palette.gradEnd} />
              </linearGradient>
            </defs>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--border-card)"
              strokeWidth="2"
              strokeDasharray="4 6"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius * 0.78}
              fill="var(--bg-subtle)"
              stroke="url(#htpOrbitGrad)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * radius * 0.78}
              strokeDashoffset={
                2 * Math.PI * radius * 0.78 * (1 - remainingFrac)
              }
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: 'stroke-dashoffset 450ms linear' }}
            />
            {/* Orbiting Planet 1 */}
            <g
              style={{ transformOrigin: `${size / 2}px ${size / 2}px` }}
              className={isRunning ? 'animate-orbit-slow' : ''}
            >
              <circle
                cx={size / 2}
                cy={strokeWidth}
                r="8"
                fill={palette.gradStart}
                style={{ filter: `drop-shadow(0 0 6px ${palette.gradStart})` }}
              />
            </g>
            {/* Orbiting Moon 2 */}
            <g
              style={{ transformOrigin: `${size / 2}px ${size / 2}px` }}
              className={isRunning ? 'animate-orbit-fast' : ''}
            >
              <circle
                cx={size - strokeWidth * 1.4}
                cy={size / 2}
                r="5"
                fill={palette.gradEnd}
              />
            </g>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
              {palette.label}
            </span>
            <div className="text-4xl sm:text-5xl font-bold tabular-nums mt-1">
              {timeText}
            </div>
          </div>
        </div>
      )}

      {/* SKIN 3: LUMINOUS HOURGLASS */}
      {skin === 'hourglass' && (
        <div
          className="relative flex flex-col items-center justify-center gap-2"
          style={{ minHeight: size }}
        >
          <svg width="140" height="168" viewBox="0 0 140 168">
            <defs>
              <linearGradient id="htpSandGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette.gradStart} />
                <stop offset="100%" stopColor={palette.gradEnd} />
              </linearGradient>
              <clipPath id="htpTopGlass">
                <path d="M 28 16 H 112 L 74 80 H 66 Z" />
              </clipPath>
              <clipPath id="htpBottomGlass">
                <path d="M 66 88 H 74 L 112 152 H 28 Z" />
              </clipPath>
            </defs>

            {/* Wooden Top/Bottom Caps */}
            <rect x="20" y="8" width="100" height="8" rx="4" fill={palette.gradStart} />
            <rect x="20" y="152" width="100" height="8" rx="4" fill={palette.gradEnd} />

            {/* Glass Outline */}
            <path
              d="M 28 16 H 112 L 74 80 L 74 88 L 112 152 H 28 L 66 88 L 66 80 Z"
              fill="var(--bg-subtle)"
              stroke="var(--border-card)"
              strokeWidth="3"
              strokeLinejoin="round"
            />

            {/* Top Sand (shrinks with progress) */}
            <rect
              x="24"
              y={16 + (1 - remainingFrac) * 64}
              width="92"
              height={64 * remainingFrac}
              fill="url(#htpSandGrad)"
              clipPath="url(#htpTopGlass)"
              style={{ transition: 'all 400ms linear' }}
            />

            {/* Falling Stream */}
            {isRunning && (
              <line
                x1="70"
                y1="82"
                x2="70"
                y2="150"
                stroke={palette.gradStart}
                strokeWidth="2.5"
                strokeDasharray="4 4"
              />
            )}

            {/* Bottom Sand (grows with progress) */}
            <rect
              x="24"
              y={152 - (1 - remainingFrac) * 64}
              width="92"
              height={(1 - remainingFrac) * 64}
              fill="url(#htpSandGrad)"
              clipPath="url(#htpBottomGlass)"
              style={{ transition: 'all 400ms linear' }}
            />
          </svg>
          <div className="text-4xl font-bold tabular-nums leading-none">
            {timeText}
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
            {palette.label}
          </span>
        </div>
      )}

      {/* SKIN 4: KINETIC ZEN FLIP */}
      {skin === 'zen-flip' && (
        <div
          className="flex flex-col items-center justify-center gap-3"
          style={{ minHeight: size }}
        >
          <span
            className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[2.5px] border border-[var(--border-card)] bg-[var(--bg-subtle)]"
            style={{ color: palette.gradStart }}
          >
            {palette.label}
          </span>
          <div className="flex items-center gap-2">
            {timeText.split(':').map((chunk, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && (
                  <span
                    className={`text-4xl font-bold ${
                      isRunning ? 'animate-pulse' : 'opacity-50'
                    }`}
                    style={{ color: palette.gradStart }}
                  >
                    :
                  </span>
                )}
                <div
                  className="px-4 py-5 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)] shadow-md text-5xl sm:text-6xl font-bold tabular-nums tracking-tight relative overflow-hidden"
                  style={{
                    boxShadow: isRunning
                      ? `0 8px 26px ${palette.aura}`
                      : undefined,
                  }}
                >
                  <div className="absolute inset-x-0 top-1/2 h-px bg-[var(--border-card)] opacity-60" />
                  <span className="relative">{chunk}</span>
                </div>
              </React.Fragment>
            ))}
          </div>
          <div className="w-48 h-2 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-cell)] overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.round(progressFrac * 100)}%`,
                background: `linear-gradient(90deg, ${palette.gradStart}, ${palette.gradEnd})`,
                transition: 'width 400ms linear',
              }}
            />
          </div>
        </div>
      )}

      {/* Session Progress Dots (● ● ○ ○) */}
      <div className="mt-2 flex items-center gap-2" aria-label="Session cycle progress">
        {Array.from({ length: sessionsBeforeLongBreak }, (_, i) => {
          const filled = i < (cycleCount % sessionsBeforeLongBreak)
          return (
            <span
              key={i}
              style={{
                backgroundColor: filled ? palette.gradStart : 'transparent',
                borderColor: palette.gradStart,
              }}
              className="w-2.5 h-2.5 rounded-full border-2 transition-all duration-300"
            />
          )
        })}
        <span className="text-[10px] font-semibold text-[var(--text-muted)] ml-1">
          {cycleCount % sessionsBeforeLongBreak}/{sessionsBeforeLongBreak} before long break
        </span>
      </div>
    </div>
  )
}
