import React, { useEffect, useState } from 'react'
import {
  Bell,
  Download,
  Lock,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Upload,
  Volume2,
  X,
} from 'lucide-react'
import {
  notificationService,
  type NotificationPermissionReport,
} from '../../services/notifications'
import type {
  ReminderCustomSound,
  ReminderPriority,
  ReminderSettings,
  SoundPitchLabel,
} from '../../types/reminders'
import { hashVaultPin } from '../../utils/remindersStorage'
import { SOUND_LIBRARY } from '../../utils/soundDefinitions'
import { SoundLibrarySelector } from './SoundPickerModal'

interface RemindersSettingsModalProps {
  settings: ReminderSettings
  customSounds: ReminderCustomSound[]
  onUpdateSettings: (patch: Partial<ReminderSettings>) => void
  onAddCustomSound: (sound: ReminderCustomSound) => void
  onDeleteCustomSound: (soundId: string) => void
  onTestAlarmIn10s: () => void
  onTestEverythingNow: () => void
  onExportIcs: () => void
  onImportIcs: (icsText: string) => void
  onExportCsv: () => void
  onExportJson: () => void
  onClose: () => void
}

export const RemindersSettingsModal: React.FC<RemindersSettingsModalProps> = ({
  settings,
  customSounds,
  onUpdateSettings,
  onAddCustomSound,
  onDeleteCustomSound,
  onTestAlarmIn10s,
  onTestEverythingNow,
  onExportIcs,
  onImportIcs,
  onExportCsv,
  onExportJson,
  onClose,
}) => {
  const [diag, setDiag] = useState<NotificationPermissionReport | null>(null)
  const [tab, setTab] = useState<'sounds' | 'rules' | 'diagnostics' | 'data'>('sounds')
  const [newPin, setNewPin] = useState('')
  const [updateMsg, setUpdateMsg] = useState<string | null>(null)

  const refreshDiag = () => {
    void notificationService.getDiagnostics().then(setDiag)
  }

  useEffect(() => {
    refreshDiag()
  }, [])

  const handleImportIcsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    onImportIcs(text)
    e.target.value = ''
  }

  const handleDesktopImportIcs = async () => {
    if (window.desktop?.openImportFile) {
      const res = await window.desktop.openImportFile({
        filters: [{ name: 'Calendar (.ics)', extensions: ['ics'] }],
      })
      if (!res.canceled && res.content) {
        onImportIcs(res.content)
      }
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Reminders sound and alarm settings"
    >
      <div className="bujo-card w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" />
            Reminders &amp; Alarm Settings
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reminder settings"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Subtabs */}
        <div className="px-4 pt-3 flex flex-wrap gap-1.5 border-b border-[var(--border-card)] pb-2.5">
          {(
            [
              { id: 'sounds', label: '🎵 Sound Library (28)' },
              { id: 'rules', label: '⏰ Escalation, Quiet & Prefs' },
              { id: 'diagnostics', label: '📱 Permissions & Test' },
              { id: 'data', label: '📦 ICS / Export / Vault PIN' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-4 overflow-y-auto thin-scroll text-xs">
          {tab === 'sounds' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[var(--bg-subtle)]/60 border border-[var(--border-card)]">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                    Master Volume ({Math.round(settings.volume * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.05}
                    max={1}
                    step={0.05}
                    value={settings.volume}
                    onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                    Tone Shift
                  </label>
                  <select
                    value={settings.toneShift}
                    onChange={(e) =>
                      onUpdateSettings({ toneShift: e.target.value as SoundPitchLabel })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  >
                    <option value="low">Low (Warmer)</option>
                    <option value="medium">Medium (Default)</option>
                    <option value="high">High (Sharper)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">
                    Repeats &amp; Duration
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={settings.repeatCount}
                      onChange={(e) =>
                        onUpdateSettings({ repeatCount: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                      title="Repeat count"
                    />
                    <input
                      type="number"
                      min={2}
                      max={120}
                      value={settings.ringDurationSec}
                      onChange={(e) =>
                        onUpdateSettings({ ringDurationSec: Math.max(2, Number(e.target.value) || 8) })
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                      title="Ring duration (sec)"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { key: 'gentleWakeFadeIn', label: 'Gentle wake fade-in' },
                  { key: 'ringUntilDismissed', label: 'Ring until dismissed' },
                  { key: 'vibrationEnabled', label: 'Vibration patterns' },
                  { key: 'muted', label: 'Mute all alarm sounds' },
                  { key: 'soundOffStillNotify', label: 'Sound off, still notify' },
                  { key: 'ttsEnabled', label: 'Speak reminder (TTS)' },
                ].map((opt) => (
                  <label
                    key={opt.key}
                    className="p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/50 flex items-center gap-2 font-semibold cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(settings[opt.key as keyof ReminderSettings])}
                      onChange={(e) => onUpdateSettings({ [opt.key]: e.target.checked })}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>

              <SoundLibrarySelector
                selectedSoundId={settings.defaultSoundId}
                volume={settings.volume}
                toneShift={settings.toneShift}
                customSounds={customSounds}
                onSelectSound={(id) => onUpdateSettings({ defaultSoundId: id })}
                onAddCustomSound={onAddCustomSound}
                onDeleteCustomSound={onDeleteCustomSound}
              />

              {/* Priority Sound Mapping */}
              <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-2">
                <div className="text-[10px] font-extrabold uppercase text-[var(--text-muted)]">
                  Priority Sound Mapping
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(['low', 'medium', 'high', 'critical'] as ReminderPriority[]).map((prio) => {
                    const rule = settings.prioritySounds[prio]
                    return (
                      <div key={prio} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)]">
                        <span className="capitalize font-bold w-16">{prio}</span>
                        <select
                          value={rule.soundId}
                          onChange={(e) =>
                            onUpdateSettings({
                              prioritySounds: {
                                ...settings.prioritySounds,
                                [prio]: { ...rule, soundId: e.target.value },
                              },
                            })
                          }
                          className="flex-1 px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-input)] text-[11px]"
                        >
                          {SOUND_LIBRARY.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </select>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'rules' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-2.5">
                <div className="font-extrabold">Critical Escalation Rules</div>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.escalationEnabled}
                    onChange={(e) => onUpdateSettings({ escalationEnabled: e.target.checked })}
                  />
                  Repeat unacknowledged Critical alarms with rising volume
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)]">Repeat every (min)</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={settings.escalationIntervalMin}
                      onChange={(e) =>
                        onUpdateSettings({ escalationIntervalMin: Math.max(1, Number(e.target.value) || 5) })
                      }
                      className="w-full px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)]">Max repeats</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={settings.escalationMaxRepeats}
                      onChange={(e) =>
                        onUpdateSettings({ escalationMaxRepeats: Math.max(1, Number(e.target.value) || 4) })
                      }
                      className="w-full px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)]">Default Snooze (min)</label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={settings.defaultSnoozeMinutes}
                      onChange={(e) =>
                        onUpdateSettings({ defaultSnoozeMinutes: Math.max(1, Number(e.target.value) || 10) })
                      }
                      className="w-full px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-2.5">
                <div className="font-extrabold">Quiet Hours / Do Not Disturb</div>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.quietHoursEnabled}
                    onChange={(e) => onUpdateSettings({ quietHoursEnabled: e.target.checked })}
                  />
                  Enable Quiet Hours
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-center">
                  <input
                    type="time"
                    value={settings.quietStart}
                    onChange={(e) => onUpdateSettings({ quietStart: e.target.value })}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                  <input
                    type="time"
                    value={settings.quietEnd}
                    onChange={(e) => onUpdateSettings({ quietEnd: e.target.value })}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                  <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.criticalOverridesQuietHours}
                      onChange={(e) =>
                        onUpdateSettings({ criticalOverridesQuietHours: e.target.checked })
                      }
                    />
                    Critical overrides DND
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">Currency</label>
                  <input
                    type="text"
                    value={settings.currency}
                    onChange={(e) => onUpdateSettings({ currency: e.target.value || '₹' })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">Time Format</label>
                  <select
                    value={settings.timeFormat}
                    onChange={(e) => onUpdateSettings({ timeFormat: e.target.value as '12h' | '24h' })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  >
                    <option value="12h">12-hour</option>
                    <option value="24h">24-hour</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1">Week Start</label>
                  <select
                    value={settings.weekStart}
                    onChange={(e) => onUpdateSettings({ weekStart: e.target.value as 'mon' | 'sun' })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  >
                    <option value="mon">Monday</option>
                    <option value="sun">Sunday</option>
                  </select>
                </div>
              </div>

              {window.desktop?.isElectron && (
                <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-2">
                  <div className="font-extrabold">Desktop Tray &amp; Startup</div>
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.minimizeToTray}
                        onChange={(e) => {
                          onUpdateSettings({ minimizeToTray: e.target.checked })
                          void window.desktop?.setMinimizeToTray(e.target.checked)
                        }}
                      />
                      Close button minimizes to tray
                    </label>
                    <label className="flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.launchAtStartup}
                        onChange={(e) => {
                          onUpdateSettings({ launchAtStartup: e.target.checked })
                          void window.desktop?.setStartupLaunch(e.target.checked)
                        }}
                      />
                      Launch hidden in tray at startup
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'diagnostics' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold uppercase tracking-wider text-[10px] text-[var(--text-muted)]">
                    Platform Diagnostics ({diag?.platform ?? 'detecting...'})
                  </span>
                  <button
                    type="button"
                    onClick={refreshDiag}
                    className="px-2 py-0.5 rounded border border-[var(--border-card)] bg-[var(--bg-card)] flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Refresh
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)]">
                    <div className="text-[10px] text-[var(--text-muted)]">Notifications</div>
                    <div className="font-extrabold capitalize">{diag?.notifications ?? '...'}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)]">
                    <div className="text-[10px] text-[var(--text-muted)]">Exact Alarms</div>
                    <div className="font-extrabold capitalize">{diag?.exactAlarm ?? '...'}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)]">
                    <div className="text-[10px] text-[var(--text-muted)]">Scheduled</div>
                    <div className="font-extrabold">{diag?.scheduledCount ?? 0}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)]">
                    <div className="text-[10px] text-[var(--text-muted)]">Next Alert</div>
                    <div className="font-bold text-[10px] truncate">
                      {diag?.nextAlertAtMs
                        ? new Date(diag.nextAlertAtMs).toLocaleString()
                        : 'None queued'}
                    </div>
                  </div>
                </div>
                {diag?.detail && (
                  <div className="text-[11px] text-[var(--text-secondary)]">{diag.detail}</div>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const next = await notificationService.requestPermissions()
                    setDiag(next)
                  }}
                  className="px-3 py-2 rounded-xl bg-[var(--title-green)] text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" /> Request Notification Permission
                </button>
                <button
                  type="button"
                  onClick={onTestAlarmIn10s}
                  className="px-3 py-2 rounded-xl bg-[var(--header-strip)] text-[var(--header-strip-text)] border border-[var(--border-card)] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  ⏱️ Test Alarm in 10 Seconds
                </button>
                <button
                  type="button"
                  onClick={onTestEverythingNow}
                  className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" /> Test Everything Now
                </button>
              </div>

              {diag?.platform === 'android' && (
                <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-amber-500" />
                    Android Background &amp; Exact Alarm Helper
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Phones from Xiaomi (MIUI/HyperOS), Oppo, Vivo, Realme, and OnePlus can delay background alarms unless Exact Alarms are allowed and Battery Optimization is set to &ldquo;Unrestricted&rdquo;.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void notificationService.openExactAlarmSettings?.()}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] font-bold cursor-pointer"
                    >
                      Exact Alarm Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => void notificationService.openBatterySettings?.()}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] font-bold cursor-pointer"
                    >
                      Battery Optimization Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => void notificationService.openAppNotificationSettings?.()}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] font-bold cursor-pointer"
                    >
                      App Notification Channels
                    </button>
                  </div>
                </div>
              )}

              {window.desktop?.isElectron && (
                <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">Desktop App Version {window.desktop.appVersion}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {updateMsg || 'Auto-checks GitHub Releases for updates'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setUpdateMsg('Checking for updates...')
                      await window.desktop?.checkForUpdates()
                      const st = await window.desktop?.getUpdateState()
                      if (st) setUpdateMsg(st.message || st.status)
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-card)] font-bold cursor-pointer"
                  >
                    Check for Updates
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)]/40 space-y-2">
                <div className="font-extrabold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  Privacy &amp; Vault Lock
                </div>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.privacyBlurSensitive}
                    onChange={(e) => onUpdateSettings({ privacyBlurSensitive: e.target.checked })}
                  />
                  Blur amounts and policy/account numbers until tapped
                </label>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="password"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder={settings.vaultPinHash ? 'Set new Vault PIN...' : 'Optional 4-digit Vault PIN'}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPin.trim()) return
                      onUpdateSettings({ vaultPinHash: hashVaultPin(newPin.trim()) })
                      setNewPin('')
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[var(--title-green)] text-white font-bold cursor-pointer"
                  >
                    Save PIN
                  </button>
                  {settings.vaultPinHash && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ vaultPinHash: null })}
                      className="px-2.5 py-1.5 rounded-lg border border-red-400/50 text-red-500 font-bold cursor-pointer"
                    >
                      Remove PIN
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={onExportIcs}
                  className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export ICS
                </button>
                {window.desktop?.isElectron ? (
                  <button
                    type="button"
                    onClick={handleDesktopImportIcs}
                    className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" /> Import ICS
                  </button>
                ) : (
                  <label className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Import ICS
                    <input
                      type="file"
                      accept=".ics,text/calendar"
                      onChange={handleImportIcsFile}
                      className="hidden"
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={onExportCsv}
                  className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={onExportJson}
                  className="p-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export JSON
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
