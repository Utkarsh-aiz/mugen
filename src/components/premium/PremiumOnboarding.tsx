import React, { useState } from 'react'
import { ArrowRight, Bell, Check, Moon, Sparkles, Sun, X } from 'lucide-react'
import {
  EDITION_CONFIG,
  PREMIUM_ACCENTS,
  type PremiumAccentId,
  type PremiumPreferences,
  type PremiumThemeMode,
} from '../../config/edition'
import { MugenPremiumLogo } from './MugenPremiumLogo'
import { PremiumMembershipBadge } from './PremiumPrimitives'

interface PremiumOnboardingProps {
  prefs: PremiumPreferences
  onUpdatePrefs: (patch: Partial<PremiumPreferences>) => void
  onRequestNotifications: () => Promise<void>
  onContinueWithGoogle: () => Promise<void>
  onFinish: () => void
}

export const PremiumOnboarding: React.FC<PremiumOnboardingProps> = ({
  prefs,
  onUpdatePrefs,
  onRequestNotifications,
  onContinueWithGoogle,
  onFinish,
}) => {
  const [step, setStep] = useState(0)
  const [notifGranted, setNotifGranted] = useState(false)
  const [signingIn, setSigningIn] = useState(false)

  const handleFinish = () => {
    onUpdatePrefs({ onboardingCompleted: true, memberWelcomeSeen: true })
    onFinish()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Welcome to ${EDITION_CONFIG.appName}`}
    >
      <div className="w-full max-w-lg rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-[var(--shadow-elevated)] overflow-hidden mugen-premium-enter">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <div className="flex items-center gap-2">
            <MugenPremiumLogo className="w-7 h-7" showWordmark size="sm" />
            <PremiumMembershipBadge />
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Skip</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Step content */}
        <div className="px-6 py-5 min-h-[300px] flex flex-col justify-between">
          {step === 0 && (
            <div className="space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                Thank you for being a member · {EDITION_CONFIG.tagline}
              </p>
              <h2 className="font-display text-3xl font-medium tracking-tight text-[var(--text-primary)]">
                Welcome to {EDITION_CONFIG.appName}.
              </h2>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                A calm, intentional workspace uniting daily rituals, deep focus, goals,
                notes, and smart reminders — synchronized across Web, Desktop, and Android.
              </p>
              <div className="grid grid-cols-3 gap-2.5 pt-2">
                {['Quiet Luxury', 'Offline-First', 'Real-Time Sync'].map((pill) => (
                  <div
                    key={pill}
                    className="rounded-xl border border-[var(--border-cell)] bg-[var(--bg-subtle)]/60 px-3 py-2.5 text-center text-xs font-medium text-[var(--text-primary)]"
                  >
                    {pill}
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                Everything in one place
              </p>
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                Five pillars, zero clutter.
              </h2>
              <ul className="space-y-2.5 text-xs text-[var(--text-secondary)]">
                {[
                  ['Daily Rituals', 'Precision habit matrix, streaks, and monochrome-to-accent heatmaps.'],
                  ['Focus Studio', 'Minimalist timer orb with Deep Focus and distraction-free Zen mode.'],
                  ['Goals & Tasks', 'Structured milestones linked directly to your focus blocks.'],
                  ['Notes & Reminders', 'Markdown studio and multi-stage intelligent alerts.'],
                ].map(([title, desc]) => (
                  <li
                    key={title}
                    className="rounded-xl border border-[var(--border-cell)] bg-[var(--bg-subtle)]/40 px-3.5 py-2.5"
                  >
                    <span className="font-semibold text-[var(--text-primary)]">{title}</span>
                    <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">
                      {desc}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                  Personalize
                </p>
                <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text-primary)] mt-1">
                  Choose your atmosphere.
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {(
                  [
                    { id: 'obsidian', label: 'Obsidian', icon: <Moon className="w-4 h-4" /> },
                    { id: 'ivory', label: 'Ivory', icon: <Sun className="w-4 h-4" /> },
                    { id: 'system', label: 'System', icon: <Sparkles className="w-4 h-4" /> },
                  ] as Array<{ id: PremiumThemeMode; label: string; icon: React.ReactNode }>
                ).map((t) => {
                  const active = prefs.premiumTheme === t.id
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onUpdatePrefs({ premiumTheme: t.id })}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3.5 text-xs font-medium transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                          : 'border-[var(--border-card)] bg-[var(--bg-subtle)]/40 text-[var(--text-secondary)]'
                      }`}
                    >
                      {t.icon}
                      <span>{t.label}</span>
                    </button>
                  )
                })}
              </div>

              <div>
                <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">
                  Curated Accent
                </p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(PREMIUM_ACCENTS) as PremiumAccentId[]).map((id) => {
                    const spec = PREMIUM_ACCENTS[id]
                    const active = prefs.premiumAccent === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onUpdatePrefs({ premiumAccent: id })}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-[var(--border-card)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: spec.swatch }}
                        />
                        <span>{spec.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-text)]">
                Stay in sync
              </p>
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text-primary)]">
                Alerts &amp; Cloud Sync.
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Enable gentle reminders for your scheduled rituals and connect your Google
                account to keep everything backed up across devices.
              </p>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    await onRequestNotifications()
                    setNotifGranted(true)
                  }}
                  className="w-full flex items-center justify-between rounded-2xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/50 px-4 py-3 text-xs font-medium hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Bell className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>Enable Notifications</span>
                  </span>
                  {notifGranted && <Check className="w-4 h-4 text-emerald-400" />}
                </button>

                <button
                  type="button"
                  disabled={signingIn}
                  onClick={async () => {
                    setSigningIn(true)
                    try {
                      await onContinueWithGoogle()
                    } finally {
                      setSigningIn(false)
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-primary)] text-[var(--tone-0)] px-4 py-3 text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
                >
                  <span>{signingIn ? 'Connecting…' : 'Continue with Google'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Footer controls */}
          <div className="flex items-center justify-between pt-6 mt-4 border-t border-[var(--border-cell)]">
            <div className="flex items-center gap-1.5">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${
                    i === step ? 'w-6 bg-[var(--accent-primary)]' : 'w-1.5 bg-[var(--border-strong)]'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className="rounded-xl border border-[var(--border-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                >
                  Back
                </button>
              )}
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] text-[var(--tone-0)] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinish}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] text-[var(--tone-0)] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <span>Enter {EDITION_CONFIG.appName}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
