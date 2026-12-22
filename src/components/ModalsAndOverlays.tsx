import React, { useEffect, useRef, useState } from 'react'
import {
  Bell,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  ACCENT_PALETTES,
  DEFAULT_SECTION_TITLES,
} from '../constants/palette'
import type {
  AccentPaletteId,
  AppSettings,
  BackupSnapshot,
  CellStatus,
  DailyHabit,
  DateFormatId,
  SectionKey,
  ThemeMode,
  WeekStartDay,
} from '../types/habit'

/* -------------------------------------------------------------------------- */
/* 1. Vision Image Crop Modal (Canvas-based pan & zoom crop -> IndexedDB)     */
/* -------------------------------------------------------------------------- */

interface VisionCropModalProps {
  sourceDataUrl: string
  onCancel: () => void
  onSaveCropped: (croppedDataUrl: string) => void
}

export const VisionCropModal: React.FC<VisionCropModalProps> = ({
  sourceDataUrl,
  onCancel,
  onSaveCropped,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const dragRef = useRef<{ active: boolean; startX: number; startY: number }>({
    active: false,
    startX: 0,
    startY: 0,
  })

  const drawPreview = (
    canvas: HTMLCanvasElement | null,
    img: HTMLImageElement,
    curZoom: number,
    curOffset: { x: number; y: number },
  ) => {
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const w = canvas.width
    const h = canvas.height
    ctx.clearRect(0, 0, w, h)

    const baseScale = Math.max(w / img.width, h / img.height)
    const scale = baseScale * curZoom
    const drawW = img.width * scale
    const drawH = img.height * scale
    const dx = (w - drawW) / 2 + curOffset.x
    const dy = (h - drawH) / 2 + curOffset.y

    ctx.drawImage(img, dx, dy, drawW, drawH)
  }

  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      imgRef.current = img
      drawPreview(canvasRef.current, img, zoom, offset)
    }
    img.src = sourceDataUrl
  }, [sourceDataUrl, zoom, offset])

  const handleSave = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    onSaveCropped(canvas.toDataURL('image/jpeg', 0.88))
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Crop monthly vision image"
    >
      <div className="bujo-card w-full max-w-md p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Crop Monthly Vision Image</h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close cropper"
            className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-muted)]">
          Drag the image to position and use the slider to zoom.
        </p>

        <div className="flex justify-center">
          <canvas
            ref={canvasRef}
            width={320}
            height={220}
            onPointerDown={(e) => {
              dragRef.current = {
                active: true,
                startX: e.clientX - offset.x,
                startY: e.clientY - offset.y,
              }
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.active) return
              setOffset({
                x: e.clientX - dragRef.current.startX,
                y: e.clientY - dragRef.current.startY,
              })
            }}
            onPointerUp={() => {
              dragRef.current.active = false
            }}
            onPointerLeave={() => {
              dragRef.current.active = false
            }}
            className="rounded-xl border border-[var(--border-card)] cursor-grab active:cursor-grabbing touch-none bg-[var(--bg-subtle)]"
          />
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-[var(--text-muted)]">Zoom</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="flex-1"
            aria-label="Image zoom"
          />
          <button
            type="button"
            onClick={() => {
              setZoom(1)
              setOffset({ x: 0, y: 0 })
            }}
            className="px-2 py-0.5 rounded border border-[var(--border-card)] text-[11px] cursor-pointer"
          >
            Reset
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-cell)]">
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-lg text-xs border border-[var(--border-card)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--title-green)] text-white cursor-pointer"
          >
            Save Vision Image
          </button>
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 2. Settings & Data Safety Modal                                            */
/* -------------------------------------------------------------------------- */

interface SettingsModalProps {
  settings: AppSettings
  backups: BackupSnapshot[]
  simpleMode?: boolean
  onToggleSimpleMode?: () => void
  onClose: () => void
  onUpdateSettings: (patch: Partial<AppSettings>) => void
  onExportJson: () => void
  onImportJson: (raw: string) => void
  onExportCsv: () => void
  onCreateBackup: () => void
  onRestoreBackup: (snapshot: BackupSnapshot) => void
  onClearSampleData: () => void
  onResetAllData?: () => void
  onTestReminder: () => void
}

const SECTION_LABELS: Array<{ key: SectionKey; defaultTitle: string }> = [
  { key: 'summary', defaultTitle: DEFAULT_SECTION_TITLES.summary },
  { key: 'activity', defaultTitle: DEFAULT_SECTION_TITLES.activity },
  { key: 'daily', defaultTitle: DEFAULT_SECTION_TITLES.daily },
  { key: 'moodWeatherSleep', defaultTitle: DEFAULT_SECTION_TITLES.moodWeatherSleep },
  { key: 'weekly', defaultTitle: DEFAULT_SECTION_TITLES.weekly },
  { key: 'monthly', defaultTitle: DEFAULT_SECTION_TITLES.monthly },
  { key: 'review', defaultTitle: DEFAULT_SECTION_TITLES.review },
]

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  backups,
  simpleMode,
  onToggleSimpleMode,
  onClose,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onExportCsv,
  onCreateBackup,
  onRestoreBackup,
  onClearSampleData,
  onResetAllData,
  onTestReminder,
}) => {
  const fileRef = useRef<HTMLInputElement>(null)
  const [importStatus, setImportStatus] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const toggleSectionHidden = (key: SectionKey) => {
    const exists = settings.hiddenSections.includes(key)
    const next = exists
      ? settings.hiddenSections.filter((k) => k !== key)
      : [...settings.hiddenSections, key]
    onUpdateSettings({ hiddenSections: next })
  }

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        try {
          onImportJson(reader.result)
          setImportStatus('Imported successfully!')
        } catch {
          setImportStatus('Invalid JSON backup file.')
        }
      }
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings and data management"
    >
      <div className="bujo-card w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="bujo-header-strip">
          <span>Settings, Themes &amp; Data Safety</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-5 text-xs">
          {onToggleSimpleMode && (
            <div className="p-3 rounded-xl border border-[var(--border-card)] bg-[var(--header-strip)]/35 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold">
                  App Interface: {simpleMode ? 'Simple / Easy Mode' : 'Full Original Version'}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Switch anytime without losing any habits, notes, tasks, or reminders.
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleSimpleMode}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--title-green)] text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                {simpleMode ? 'Switch to Full Version' : 'Switch to Simple Mode'}
              </button>
            </div>
          )}

          {/* Profile */}
          <div className="space-y-2">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Profile &amp; Header
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Sheet Title</span>
                <input
                  type="text"
                  value={settings.headerTitle}
                  onChange={(e) => onUpdateSettings({ headerTitle: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Name</span>
                <input
                  type="text"
                  value={settings.userName}
                  onChange={(e) => onUpdateSettings({ userName: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Tagline</span>
                <input
                  type="text"
                  value={settings.tagline}
                  onChange={(e) => onUpdateSettings({ tagline: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                />
              </label>
            </div>
          </div>

          {/* Theme & Accent Palette */}
          <div className="space-y-2 pt-3 border-t border-[var(--border-cell)]">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Appearance &amp; Calendar
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Theme Mode</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['light', 'dark', 'auto'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: mode })}
                      className={`py-1.5 rounded-lg border capitalize font-semibold cursor-pointer ${
                        settings.theme === mode
                          ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Accent Palette</span>
                <select
                  value={settings.accentPalette}
                  onChange={(e) =>
                    onUpdateSettings({
                      accentPalette: e.target.value as AccentPaletteId,
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  {Object.entries(ACCENT_PALETTES).map(([id, pal]) => (
                    <option key={id} value={id}>
                      {pal.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Week Starts On</span>
                <div className="grid grid-cols-2 gap-1">
                  {(
                    [
                      ['mon', 'Monday'],
                      ['sun', 'Sunday'],
                    ] as Array<[WeekStartDay, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => onUpdateSettings({ weekStart: val })}
                      className={`py-1.5 rounded-lg border font-semibold cursor-pointer ${
                        settings.weekStart === val
                          ? 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Date Format</span>
                <select
                  value={settings.dateFormat}
                  onChange={(e) =>
                    onUpdateSettings({ dateFormat: e.target.value as DateFormatId })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)]"
                >
                  <option value="DD/MM">DD/MM/YYYY</option>
                  <option value="MM/DD">MM/DD/YYYY</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.animationsEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ animationsEnabled: e.target.checked })
                  }
                />
                <span>Enable animations &amp; celebrations</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.heatmapView}
                  onChange={(e) =>
                    onUpdateSettings({ heatmapView: e.target.checked })
                  }
                />
                <span>Heatmap grid mode</span>
              </label>
            </div>
          </div>

          {/* Reminders */}
          <div className="space-y-2 pt-3 border-t border-[var(--border-cell)]">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Daily Reminder Notification
            </h3>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.reminderEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ reminderEnabled: e.target.checked })
                  }
                />
                <span>Remind me daily at</span>
              </label>
              <input
                type="time"
                value={settings.reminderTime}
                onChange={(e) => onUpdateSettings({ reminderTime: e.target.value })}
                className="px-2 py-1 rounded border border-[var(--border-card)] bg-[var(--bg-input)]"
              />
              <button
                type="button"
                onClick={onTestReminder}
                className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                Test notification
              </button>
            </div>
          </div>

          {/* Customize Sections */}
          <div className="space-y-2 pt-3 border-t border-[var(--border-cell)]">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Show / Hide &amp; Rename Sections
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {SECTION_LABELS.map(({ key }) => {
                const isHidden = settings.hiddenSections.includes(key)
                return (
                  <div
                    key={key}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-[var(--border-cell)] bg-[var(--bg-subtle)]"
                  >
                    <input
                      type="checkbox"
                      checked={!isHidden}
                      onChange={() => toggleSectionHidden(key)}
                      aria-label={`Show ${key} section`}
                    />
                    <input
                      type="text"
                      value={settings.sectionTitles[key] ?? DEFAULT_SECTION_TITLES[key]}
                      onChange={(e) =>
                        onUpdateSettings({
                          sectionTitles: {
                            ...settings.sectionTitles,
                            [key]: e.target.value,
                          },
                        })
                      }
                      className="flex-1 bg-transparent text-[11px] font-semibold border-0 focus:outline-none"
                    />
                  </div>
                )
              })}
            </div>
          </div>

          {/* Data Safety & Auto-Backups */}
          <div className="space-y-2 pt-3 border-t border-[var(--border-cell)]">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Data Safety, Backups &amp; Sample Data
            </h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export JSON
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" /> Import JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={onExportCsv}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold cursor-pointer"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={onCreateBackup}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold cursor-pointer"
              >
                Snapshot Now
              </button>
              <button
                type="button"
                onClick={onClearSampleData}
                className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-600 dark:text-rose-300 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear sample data
              </button>
              {onResetAllData && !confirmReset && (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="px-3 py-1.5 rounded-lg border border-rose-500/60 bg-rose-500/10 text-rose-600 dark:text-rose-300 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Reset All Data
                </button>
              )}
              {onResetAllData && confirmReset && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-rose-500 bg-rose-500/15">
                  <span className="text-[11px] font-bold text-rose-600 dark:text-rose-300">
                    Erase Habits, Notes &amp; Timer?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData()
                      setConfirmReset(false)
                      onClose()
                    }}
                    className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                  >
                    Yes, Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2 py-0.5 rounded border border-[var(--border-card)] text-[10px] font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
            {importStatus && (
              <p className="text-[11px] font-semibold text-[var(--title-green)]">
                {importStatus}
              </p>
            )}

            {backups.length > 0 && (
              <div className="space-y-1 pt-1">
                <div className="text-[10px] text-[var(--text-muted)]">
                  Auto-backup snapshots ({backups.length})
                </div>
                <div className="max-h-28 overflow-y-auto space-y-1">
                  {backups.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-cell)]"
                    >
                      <span className="text-[11px]">
                        {b.dateKey} · {Object.keys(b.months).length} month(s)
                      </span>
                      <button
                        type="button"
                        onClick={() => onRestoreBackup(b)}
                        className="text-[10px] font-semibold text-[var(--title-green)] flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 3. Mobile Bottom "Today" Quick-Check Sheet                                 */
/* -------------------------------------------------------------------------- */

interface MobileTodaySheetProps {
  day: number
  habits: DailyHabit[]
  entries: Record<string, Record<number, CellStatus>>
  onToggleTodayHabit: (habitId: string) => void
}

export const MobileTodaySheet: React.FC<MobileTodaySheetProps> = ({
  day,
  habits,
  entries,
  onToggleTodayHabit,
}) => {
  const [expanded, setExpanded] = useState(false)
  const active = habits.filter((h) => !h.archived && h.name.trim().length > 0)
  const doneCount = active.filter((h) => entries[h.id]?.[day] === 'done').length

  return (
    <div className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 bujo-card rounded-b-none border-b-0 shadow-2xl">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-4 py-3 flex items-center justify-between bg-[var(--header-strip)] text-[var(--header-strip-text)] cursor-pointer"
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
          <Sparkles className="w-4 h-4" />
          <span>Today · Day {day} Quick-Check</span>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span>
            {doneCount}/{active.length}
          </span>
          {expanded ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronUp className="w-4 h-4" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-2 bg-[var(--bg-card)]">
          {active.map((habit) => {
            const isDone = entries[habit.id]?.[day] === 'done'
            return (
              <button
                key={habit.id}
                type="button"
                onClick={() => onToggleTodayHabit(habit.id)}
                className={`w-full min-h-[46px] px-3 py-2 rounded-xl border flex items-center justify-between gap-3 text-left cursor-pointer smooth-transition ${
                  isDone
                    ? 'bg-[var(--badge-ontrack-bg)] border-[var(--title-green)]'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-card)]'
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-medium min-w-0">
                  <span>{habit.emoji}</span>
                  <span className={`truncate ${isDone ? 'line-through opacity-75' : ''}`}>
                    {habit.name}
                  </span>
                </span>
                <span
                  className={`w-7 h-7 rounded-lg border-2 flex items-center justify-center shrink-0 ${
                    isDone
                      ? 'bg-[var(--title-green)] border-[var(--title-green)] text-white'
                      : 'border-[var(--accent-primary)] bg-[var(--bg-card)]'
                  }`}
                >
                  {isDone && <Check className="w-4 h-4" strokeWidth={3} />}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* 4. Confetti & Sprout Milestone Celebration Overlay                         */
/* -------------------------------------------------------------------------- */

const CONFETTI_PIECES = [
  { left: '8%', color: '#F29BB5', delay: '0s', dur: '2.4s' },
  { left: '16%', color: '#F4A261', delay: '0.15s', dur: '2.7s' },
  { left: '25%', color: '#F2C94C', delay: '0.05s', dur: '2.2s' },
  { left: '34%', color: '#6FA8DC', delay: '0.2s', dur: '2.6s' },
  { left: '43%', color: '#9B8AE6', delay: '0.1s', dur: '2.5s' },
  { left: '54%', color: '#52B788', delay: '0.25s', dur: '2.3s' },
  { left: '63%', color: '#F29BB5', delay: '0.08s', dur: '2.8s' },
  { left: '72%', color: '#F4A261', delay: '0.18s', dur: '2.4s' },
  { left: '81%', color: '#F2C94C', delay: '0.12s', dur: '2.6s' },
  { left: '90%', color: '#6FA8DC', delay: '0.22s', dur: '2.3s' },
]

export const CelebrationOverlay: React.FC<{
  message: string | null
  showConfetti: boolean
  animationsEnabled: boolean
  onDismiss: () => void
}> = ({ message, showConfetti, animationsEnabled, onDismiss }) => {
  if (!message) return null

  return (
    <div className="no-print fixed inset-0 pointer-events-none z-50">
      {showConfetti &&
        animationsEnabled &&
        CONFETTI_PIECES.map((p, idx) => (
          <span
            key={idx}
            style={{
              left: p.left,
              backgroundColor: p.color,
              animation: `confettiFall ${p.dur} ease-out ${p.delay} forwards`,
            }}
            className="absolute top-0 w-2.5 h-3.5 rounded-xs"
          />
        ))}

      <div className="fixed bottom-16 md:bottom-5 right-4 pointer-events-auto bujo-card px-4 py-2.5 shadow-xl flex items-center gap-2.5 animate-sprout-pop bg-[var(--bg-card)]">
        <span className="text-lg">🌱</span>
        <span className="text-xs font-bold text-[var(--text-primary)]">{message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss celebration"
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
