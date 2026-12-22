import React, { useMemo, useState } from 'react'
import { Check, Search, X } from 'lucide-react'
import {
  EDITION_CONFIG,
  PREMIUM_ACCENTS,
  type AnimationLevel,
  type DensityMode,
  type FontScaleMode,
  type PremiumAccentId,
  type PremiumPreferences,
  type PremiumThemeMode,
} from '../../config/edition'
import type { AppSettings, WeekStartDay } from '../../types/habit'
import { getPlatformCapabilities } from '../../utils/platformCapabilities'

interface PremiumSettingsModalProps {
  open: boolean
  onClose: () => void
  settings: AppSettings
  onUpdateSettings: (patch: Partial<AppSettings>) => void
  prefs: PremiumPreferences
  onUpdatePrefs: (patch: Partial<PremiumPreferences>) => void
  onOpenAbout: () => void
  onOpenSync: () => void
  onExportJson: () => void
}

export const PremiumSettingsModal: React.FC<PremiumSettingsModalProps> = ({
  open,
  onClose,
  settings,
  onUpdateSettings,
  prefs,
  onUpdatePrefs,
  onOpenAbout,
  onOpenSync,
  onExportJson,
}) => {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const caps = getPlatformCapabilities()

  const showSection = useMemo(
    () => (keywords: string[]) =>
      !q || keywords.some((k) => k.toLowerCase().includes(q)),
    [q],
  )

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[86vh] flex flex-col rounded-3xl border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-[var(--shadow-elevated)] overflow-hidden mugen-premium-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-cell)]">
          <h2 className="font-display text-xl font-medium text-[var(--text-primary)]">
            Preferences
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-[var(--border-cell)]">
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3 py-2">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter settings (theme, accent, sound, haptics, sync)…"
              className="flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {showSection(['appearance', 'theme', 'obsidian', 'ivory', 'accent', 'density', 'font', 'motion', 'animation']) && (
            <section className="space-y-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Appearance &amp; Typography
              </h3>

              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-[var(--text-primary)]">Theme</span>
                <div className="inline-flex rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-0.5">
                  {(['obsidian', 'ivory', 'system'] as PremiumThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdatePrefs({ premiumTheme: mode })}
                      className={`px-3 py-1.5 rounded-lg capitalize font-medium cursor-pointer ${
                        prefs.premiumTheme === mode
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="block font-medium text-[var(--text-primary)]">Accent</span>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(PREMIUM_ACCENTS) as PremiumAccentId[]).map((id) => {
                    const spec = PREMIUM_ACCENTS[id]
                    const active = prefs.premiumAccent === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onUpdatePrefs({ premiumAccent: id })}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium cursor-pointer ${
                          active
                            ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                            : 'border-[var(--border-card)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: spec.swatch }}
                        />
                        <span>{spec.label}</span>
                        {active && <Check className="w-3 h-3" />}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-[var(--text-primary)]">Density</span>
                <div className="inline-flex rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-0.5">
                  {(['comfortable', 'compact'] as DensityMode[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onUpdatePrefs({ density: d })}
                      className={`px-3 py-1 rounded-lg capitalize cursor-pointer ${
                        prefs.density === d
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-[var(--text-primary)]">Font Scale</span>
                <div className="inline-flex rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-0.5">
                  {(['sm', 'md', 'lg'] as FontScaleMode[]).map((fs) => (
                    <button
                      key={fs}
                      type="button"
                      onClick={() => onUpdatePrefs({ fontSize: fs })}
                      className={`px-3 py-1 rounded-lg uppercase cursor-pointer ${
                        prefs.fontSize === fs
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {fs}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-[var(--text-primary)]">Motion</span>
                <div className="inline-flex rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-0.5">
                  {(['full', 'reduced', 'off'] as AnimationLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() =>
                        onUpdatePrefs({ animationLevel: lvl })
                      }
                      className={`px-3 py-1 rounded-lg capitalize cursor-pointer ${
                        prefs.animationLevel === lvl
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          )}

          {showSection(['schedule', 'week', 'sunday', 'monday', 'sound', 'haptics', 'audio']) && (
            <section className="space-y-4 pt-4 border-t border-[var(--border-cell)]">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Schedule, Audio &amp; Haptics
              </h3>

              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-[var(--text-primary)]">Week Starts On</span>
                <div className="inline-flex rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-0.5">
                  {(
                    [
                      ['mon', 'Monday'],
                      ['sun', 'Sunday'],
                    ] as Array<[WeekStartDay, string]>
                  ).map(([day, label]) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => onUpdateSettings({ weekStart: day })}
                      className={`px-3 py-1 rounded-lg cursor-pointer ${
                        settings.weekStart === day
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>
                  <span className="block font-medium text-[var(--text-primary)]">
                    Subtle UI Check-Off Sounds
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Soft glass tap on habit and task completion
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={prefs.uiClickSounds}
                  onChange={(e) => onUpdatePrefs({ uiClickSounds: e.target.checked })}
                  className="accent-[var(--accent-primary)] w-4 h-4"
                />
              </label>

              {caps.supportsHaptics && (
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span>
                    <span className="block font-medium text-[var(--text-primary)]">
                      Tactile Haptics (Android)
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Gentle vibration on check-off, timer, and toggles
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={prefs.hapticsEnabled}
                    onChange={(e) => onUpdatePrefs({ hapticsEnabled: e.target.checked })}
                    className="accent-[var(--accent-primary)] w-4 h-4"
                  />
                </label>
              )}

              {caps.isDesktop && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void window.desktop?.toggleMiniTimer()}
                    className="rounded-xl border border-[var(--border-card)] px-3 py-2 font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    Toggle Mini Timer
                  </button>
                  <button
                    type="button"
                    onClick={() => void window.desktop?.checkForUpdates()}
                    className="rounded-xl border border-[var(--border-card)] px-3 py-2 font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                  >
                    Check for Updates
                  </button>
                </div>
              )}
            </section>
          )}

          {showSection(['account', 'sync', 'export', 'about', 'backup']) && (
            <section className="space-y-3 pt-4 border-t border-[var(--border-cell)]">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                Account, Data &amp; About
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenSync()
                  }}
                  className="rounded-xl border border-[var(--border-card)] px-3 py-2.5 font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  Cloud Sync
                </button>
                <button
                  type="button"
                  onClick={onExportJson}
                  className="rounded-xl border border-[var(--border-card)] px-3 py-2.5 font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenAbout()
                  }}
                  className="rounded-xl border border-[var(--border-card)] px-3 py-2.5 font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  About {EDITION_CONFIG.appName}
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
