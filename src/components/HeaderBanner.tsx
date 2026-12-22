import React, { useState } from 'react'
import {
  Bell,
  Calendar,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Grid3X3,
  Home,
  Keyboard,
  LayoutList,
  MapPin,
  Monitor,
  Moon,
  MoreHorizontal,
  NotebookPen,
  Redo2,
  Search,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Undo2,
} from 'lucide-react'
import type { SyncStateInfo } from '../services/data/types'
import { WEATHER_MAP } from '../constants/palette'
import type { AppSettings, SyncMetadata, ThemeMode } from '../types/habit'
import type { LiveWeatherSummary } from '../utils/weatherLocation'
import { getMonthName, parseMonthKey } from '../utils/calendar'
import { BotanicalSproutSvg, PineTreeSvg } from './BotanicalIcons'
import { GoogleMarkSvg } from './GoogleSyncModal'
import type { AppTabId } from './MobileAppView'
import { MugenLogo } from './MugenLogo'

interface HeaderBannerProps {
  activeAppTab: AppTabId
  onChangeAppTab: (tab: AppTabId) => void
  remindersBadgeCount?: number
  timerBadgeText?: string | null
  onOpenGlobalSearch: () => void
  onOpenShortcuts: () => void
  monthKey: string
  settings: AppSettings
  resolvedTheme: 'light' | 'dark'
  canUndo: boolean
  canRedo: boolean
  sampleMode: boolean
  simpleMode: boolean
  syncMeta: SyncMetadata
  realtimeSyncState?: SyncStateInfo
  liveWeather: LiveWeatherSummary | null
  showCopyFromPrevBanner: boolean
  showLogYesterdayNudge: boolean
  onPrevMonth: () => void
  onNextMonth: () => void
  onSelectMonth: (monthKey: string) => void
  onJumpToday: () => void
  onChangeTheme: (mode: ThemeMode) => void
  onUndo: () => void
  onRedo: () => void
  onToggleHeatmap: () => void
  onToggleSimpleMode: () => void
  onUpdateSettings: (patch: Partial<AppSettings>) => void
  onOpenSettings: () => void
  onOpenProfile: () => void
  onOpenSyncModal: () => void
  onOpenLoginModal?: () => void
  onSignOutGoogle?: () => void
  onOpenDeleteAccount?: () => void
  onOpenLegal?: (tab: 'privacy' | 'terms') => void
  onOpenYearCalendar: () => void
  onOpenLocationWeather: () => void
  onExportJson: () => void
  onExportCsv: () => void
  onExportPng: () => void
  onExportPdf: () => void
  onClearSampleData: () => void
  onCopyFromPreviousMonth: () => void
  onDismissCopyBanner: () => void
  onJumpLogYesterday: () => void
  onDismissYesterdayNudge: () => void
}

const LEFT_MOOD_BUBBLES = [
  { emoji: '😊', label: 'Happy', offset: 'mt-0' },
  { emoji: '🥰', label: 'Loved', offset: 'mt-3' },
  { emoji: '😌', label: 'Calm', offset: '-mt-1' },
  { emoji: '😴', label: 'Tired', offset: 'mt-2' },
  { emoji: '😢', label: 'Sad', offset: '-mt-2 hidden lg:flex' },
  { emoji: '😤', label: 'Stressed', offset: 'mt-1 hidden xl:flex' },
]

const RIGHT_WEATHER_BUBBLES = [
  { emoji: '☀️', label: 'Sunny', offset: 'mt-1' },
  { emoji: '⛅', label: 'Partly cloudy', offset: '-mt-2' },
  { emoji: '☁️', label: 'Cloudy', offset: 'mt-2' },
  { emoji: '🌧️', label: 'Rainy', offset: '-mt-1' },
  { emoji: '⛈️', label: 'Stormy', offset: 'mt-2 hidden lg:flex' },
  { emoji: '💨', label: 'Windy', offset: 'mt-0 hidden xl:flex' },
]

export const HeaderBanner: React.FC<HeaderBannerProps> = ({
  activeAppTab,
  onChangeAppTab,
  remindersBadgeCount = 0,
  timerBadgeText,
  onOpenGlobalSearch,
  onOpenShortcuts,
  monthKey,
  settings,
  resolvedTheme,
  canUndo,
  canRedo,
  sampleMode,
  simpleMode,
  syncMeta,
  realtimeSyncState,
  liveWeather,
  showCopyFromPrevBanner,
  showLogYesterdayNudge,
  onPrevMonth,
  onNextMonth,
  onSelectMonth,
  onJumpToday,
  onChangeTheme,
  onUndo,
  onRedo,
  onToggleHeatmap,
  onToggleSimpleMode,
  onUpdateSettings,
  onOpenSettings,
  onOpenProfile,
  onOpenSyncModal,
  onOpenLoginModal,
  onSignOutGoogle,
  onOpenDeleteAccount,
  onOpenLegal,
  onOpenYearCalendar,
  onOpenLocationWeather,
  onExportJson,
  onExportCsv,
  onExportPng,
  onExportPdf,
  onClearSampleData,
  onCopyFromPreviousMonth,
  onDismissCopyBanner,
  onJumpLogYesterday,
  onDismissYesterdayNudge,
}) => {
  const { year, month } = parseMonthKey(monthKey)
  const [moreOpen, setMoreOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [editingTagline, setEditingTagline] = useState(false)

  const cycleTheme = () => {
    const next: ThemeMode =
      settings.theme === 'light'
        ? 'dark'
        : settings.theme === 'dark'
          ? 'auto'
          : 'light'
    onChangeTheme(next)
  }

  const fullMonthName = getMonthName(month)
  const shortMonthName = fullMonthName.slice(0, 3)

  return (
    <header className="space-y-2">
      {/* Clean Single-Row Global Controls Bar */}
      <div className="no-print bujo-card px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-1.5">
        {/* Left: Month Picker + Today + Year */}
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Previous month"
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <label className="relative flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-xs font-semibold cursor-pointer shrink-0">
            <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)] hidden sm:block" />
            <span className="sm:hidden">
              {shortMonthName} {String(year).slice(-2)}
            </span>
            <span className="hidden sm:inline">
              {fullMonthName} {year}
            </span>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => {
                if (e.target.value) onSelectMonth(e.target.value)
              }}
              aria-label="Select month and year"
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Next month"
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-80 cursor-pointer shrink-0"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onJumpToday}
            className="hidden sm:inline-flex px-2 py-1 rounded-lg text-[11px] font-semibold border border-[var(--border-card)] bg-[var(--header-strip)] text-[var(--header-strip-text)] hover:opacity-90 cursor-pointer shrink-0"
          >
            Today
          </button>

          <button
            type="button"
            onClick={onOpenYearCalendar}
            aria-label="Open full-year calendar"
            className="hidden sm:inline-flex px-2 py-1 rounded-lg text-[11px] font-semibold border border-[var(--border-card)] bg-[var(--bg-subtle)] items-center gap-1 hover:opacity-85 cursor-pointer shrink-0"
          >
            <CalendarDays className="w-3.5 h-3.5 text-[var(--title-green)]" />
            <span>Year</span>
          </button>
        </div>

        {/* Right: Global Search, Simple Toggle, Undo/Redo, Profile, Sign In, Theme, More, Settings */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenGlobalSearch}
            title="Global Search (Ctrl+K)"
            aria-label="Open global search"
            className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-85 cursor-pointer flex items-center gap-1 text-[11px] font-semibold"
          >
            <Search className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span className="hidden xl:inline text-[var(--text-muted)]">Ctrl+K</span>
          </button>

          <button
            type="button"
            onClick={onToggleSimpleMode}
            aria-pressed={simpleMode}
            title="Switch between Easy Simple Mode (beginner friendly) and Full MUGEN Version"
            className={`inline-flex px-2.5 py-1 rounded-lg text-[11px] font-bold border items-center gap-1 cursor-pointer shrink-0 ${
              simpleMode
                ? 'bg-[var(--title-green)] text-white border-[var(--title-green)]'
                : 'bg-[var(--header-strip)] text-[var(--header-strip-text)] border-[var(--border-card)]'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>{simpleMode ? 'Simple View' : 'Simple Mode'}</span>
          </button>

          <div className="hidden lg:flex items-center border border-[var(--border-card)] rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="p-1.5 bg-[var(--bg-subtle)] hover:opacity-80 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="p-1.5 bg-[var(--bg-subtle)] border-l border-[var(--border-card)] hover:opacity-80 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Open profile and stats"
            title="Profile, Stats & Streaks"
            className="px-2 py-1 rounded-lg text-[11px] font-semibold border border-[var(--border-card)] bg-[var(--bg-subtle)] flex items-center gap-1 cursor-pointer hover:opacity-85"
          >
            <span>{settings.userAvatar || '🌸'}</span>
            <span className="hidden sm:inline max-w-[70px] truncate">
              {settings.userName || 'Profile'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSyncModal}
            aria-label="Google Sign-In and Sync"
            title={
              syncMeta.user
                ? `Signed in as ${syncMeta.user.email} (${realtimeSyncState?.status ?? syncMeta.status})`
                : 'Sync PC & Mobile / Google Sign-In'
            }
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 cursor-pointer hover:opacity-90 ${
              realtimeSyncState?.status === 'quota_exceeded'
                ? 'bg-amber-100 text-amber-800 border-amber-400/50 dark:bg-amber-950/60 dark:text-amber-300'
                : realtimeSyncState?.status === 'offline'
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-card)]'
                  : syncMeta.user
                    ? 'bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)] border-[var(--title-green)]/40'
                    : 'bg-[var(--bg-card)] text-[var(--text-primary)] border-[var(--border-card)]'
            }`}
          >
            {syncMeta.user?.picture ? (
              <img src={syncMeta.user.picture} alt="" className="w-3.5 h-3.5 rounded-full" />
            ) : (
              <GoogleMarkSvg className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {syncMeta.user
                ? realtimeSyncState?.status === 'syncing'
                  ? 'Syncing...'
                  : realtimeSyncState?.status === 'offline'
                    ? 'Offline'
                    : realtimeSyncState?.status === 'quota_exceeded'
                      ? 'Quota'
                      : realtimeSyncState?.status === 'error'
                        ? 'Error'
                        : 'Synced'
                : 'Sync'}
            </span>
          </button>

          {onOpenLoginModal && (
            <div className="relative">
              {syncMeta.user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((v) => !v)}
                    aria-label="Account menu"
                    aria-expanded={accountMenuOpen}
                    className="px-1.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:opacity-85"
                  >
                    {syncMeta.user.picture ? (
                      <img src={syncMeta.user.picture} alt="" className="w-4 h-4 rounded-full" />
                    ) : (
                      <span className="w-4 h-4 rounded-full bg-[var(--accent-primary)] text-white text-[9px] font-bold flex items-center justify-center">
                        {syncMeta.user.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="hidden md:inline max-w-[70px] truncate">
                      {syncMeta.user.name.split(' ')[0]}
                    </span>
                  </button>
                  {accountMenuOpen && (
                    <div
                      className="absolute right-0 mt-1.5 w-60 bujo-card p-2 z-40 shadow-xl text-xs space-y-1.5"
                      onMouseLeave={() => setAccountMenuOpen(false)}
                    >
                      <div className="px-2 py-1 border-b border-[var(--border-cell)]">
                        <div className="font-bold truncate">{syncMeta.user.name}</div>
                        <div className="text-[10px] text-[var(--text-muted)] truncate">
                          {syncMeta.user.email}
                        </div>
                        {import.meta.env.DEV && realtimeSyncState && (
                          <div className="text-[9px] font-mono text-[var(--text-muted)] mt-0.5">
                            Sync: {realtimeSyncState.status} · R:{realtimeSyncState.reads} W:{realtimeSyncState.writes}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false)
                          onOpenSyncModal()
                        }}
                        className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer font-semibold"
                      >
                        Cloud &amp; LAN Sync Settings
                      </button>
                      {onOpenLegal && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false)
                            onOpenLegal('privacy')
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
                        >
                          Privacy Policy &amp; Terms
                        </button>
                      )}
                      {onSignOutGoogle && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false)
                            onSignOutGoogle()
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer font-semibold"
                        >
                          Sign out
                        </button>
                      )}
                      {onOpenDeleteAccount && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false)
                            onOpenDeleteAccount()
                          }}
                          className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[var(--badge-behind-bg)] text-rose-600 dark:text-rose-400 cursor-pointer font-semibold"
                        >
                          Delete account &amp; data
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLoginModal}
                  aria-label="Sign in with Google"
                  className="hidden sm:inline-flex px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--header-strip)] text-[var(--header-strip-text)] text-[11px] font-bold cursor-pointer hover:opacity-90"
                >
                  Sign in
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={cycleTheme}
            title={`Theme: ${settings.theme} (${resolvedTheme})`}
            aria-label={`Cycle theme mode (currently ${settings.theme})`}
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer hover:opacity-85"
          >
            {settings.theme === 'light' && <Sun className="w-3.5 h-3.5 text-amber-500" />}
            {settings.theme === 'dark' && <Moon className="w-3.5 h-3.5 text-indigo-400" />}
            {settings.theme === 'auto' && <Monitor className="w-3.5 h-3.5 text-emerald-500" />}
          </button>

          {/* More Tools & Exports Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-label="More tools and exports"
              className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] cursor-pointer hover:opacity-85"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {moreOpen && (
              <div
                className="absolute right-0 mt-1.5 w-52 bujo-card p-1.5 z-40 shadow-xl text-xs space-y-0.5"
                onMouseLeave={() => setMoreOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    onOpenShortcuts()
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Keyboard className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>Keyboard Shortcuts</span>
                  </span>
                  <kbd className="text-[10px] font-bold px-1 rounded bg-[var(--bg-subtle)]">?</kbd>
                </button>
                <div className="my-1 border-t border-[var(--border-cell)]" />
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    onOpenLocationWeather()
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center gap-2 cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>Locations &amp; Weather Sync</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    onOpenYearCalendar()
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center gap-2 cursor-pointer"
                >
                  <CalendarDays className="w-3.5 h-3.5 text-[var(--title-green)]" />
                  <span>Full-Year Calendar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    onToggleHeatmap()
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Grid3X3 className="w-3.5 h-3.5" />
                    <span>Heatmap Grid</span>
                  </span>
                  <span className="text-[10px] font-bold">
                    {settings.heatmapView ? 'ON' : 'OFF'}
                  </span>
                </button>
                <div className="my-1 border-t border-[var(--border-cell)]" />
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    onExportPng()
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export PNG Image</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    onExportPdf()
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  🖨️ Print / PDF (A3)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    onExportJson()
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  📦 Backup JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false)
                    onExportCsv()
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  📊 Export Month CSV
                </button>
                {sampleMode && (
                  <>
                    <div className="my-1 border-t border-[var(--border-cell)]" />
                    <button
                      type="button"
                      onClick={() => {
                        setMoreOpen(false)
                        onClearSampleData()
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-subtle)] text-rose-500 font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear sample data</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="p-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-85 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Primary Desktop Navigation Bar (>= 768px) */}
      <nav
        aria-label="Main application sections"
        className="no-print hidden md:flex items-center justify-between gap-2 bujo-card px-3 py-1.5"
      >
        <div className="flex items-center gap-3">
          <MugenLogo className="w-7 h-7" showWordmark size="sm" />
          <div className="h-5 w-px bg-[var(--border-card)]" />
          <div className="flex items-center gap-1.5">
          {[
            { id: 'home' as const, label: 'Home', Icon: Home, accent: '#6FA8DC' },
            { id: 'habits' as const, label: 'Habit Tracker', Icon: Sparkles, accent: '#F29BB5' },
            { id: 'goals' as const, label: 'Goals & Tasks', Icon: CheckSquare, accent: '#52B788' },
            { id: 'reminders' as const, label: 'Reminders', Icon: Bell, accent: '#E76F51' },
            { id: 'notes' as const, label: 'Notes', Icon: NotebookPen, accent: '#F4A261' },
            { id: 'timer' as const, label: 'Focus Timer', Icon: Timer, accent: '#9B8AE6' },
          ].map(({ id, label, Icon, accent }) => {
            const active = activeAppTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeAppTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all duration-200 active:scale-95 ${
                  active
                    ? 'text-[var(--header-strip-text)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--header-strip)',
                        boxShadow: `inset 0 -2.5px 0 ${accent}`,
                      }
                    : undefined
                }
              >
                <Icon
                  className="w-3.5 h-3.5 transition-transform duration-200"
                  style={{ color: active ? accent : undefined }}
                />
                <span>{label}</span>
                {id === 'reminders' && remindersBadgeCount > 0 && (
                  <span
                    className="ml-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold text-white tabular-nums"
                    style={{ backgroundColor: accent }}
                  >
                    {remindersBadgeCount}
                  </span>
                )}
                {id === 'timer' && timerBadgeText && (
                  <span
                    className="ml-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold text-white animate-pulse tabular-nums"
                    style={{ backgroundColor: accent }}
                  >
                    {timerBadgeText}
                  </span>
                )}
              </button>
            )
          })}
          </div>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="px-2 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
            title="View keyboard shortcuts"
          >
            <Keyboard className="w-3 h-3" />
            <span>Shortcuts</span>
            <kbd className="text-[9px] font-bold px-1 rounded bg-[var(--bg-card)] border border-[var(--border-card)]">
              ?
            </kbd>
          </button>
        </div>
      </nav>

      {/* Compact Mobile Title Strip (< 768px) */}
      <div className="md:hidden bujo-card px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MugenLogo className="w-6 h-6" />
          <span
            className="font-display text-xl leading-none truncate"
            style={{ color: 'var(--title-green)' }}
          >
            {settings.headerTitle || 'MUGEN'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onJumpToday}
            className="sm:hidden px-2 py-1 rounded-full text-[10px] font-semibold border border-[var(--border-card)] bg-[var(--header-strip)] text-[var(--header-strip-text)] cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={onOpenLocationWeather}
            aria-label="Locations and internet weather sync"
            className="px-2 py-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
          >
            {liveWeather ? (
              <>
                <span>{WEATHER_MAP[liveWeather.currentWeather]?.emoji}</span>
                <span className="max-w-[72px] truncate">{liveWeather.locationName}</span>
                {liveWeather.currentTempC !== null && (
                  <span>{liveWeather.currentTempC}°C</span>
                )}
              </>
            ) : (
              <>
                <MapPin className="w-3 h-3 text-[var(--accent-primary)]" />
                <span>Weather</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Decorative Desktop Bullet-Journal Sheet Header (>= 768px, Habits Tab) */}
      {activeAppTab === 'habits' && (
        <div className="hidden md:block bujo-card px-4 py-3 relative overflow-hidden">
        <div className="flex items-center justify-between gap-2">
          {/* Left Floating Mood Bubbles + Pine Tree */}
          <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
            {LEFT_MOOD_BUBBLES.map((b, i) => (
              <span
                key={b.label}
                title={b.label}
                className={`w-7 h-7 lg:w-8 lg:h-8 rounded-full border border-[var(--border-card)] bg-[var(--bg-subtle)] flex items-center justify-center text-sm shadow-xs animate-float-slow ${b.offset}`}
                style={{ animationDelay: `${i * 0.35}s` }}
              >
                {b.emoji}
              </span>
            ))}
            <PineTreeSvg className="w-6 h-8 ml-1 hidden lg:block" />
          </div>

          {/* Center Script Title + Plants + Editable Greeting & Location Pill */}
          <div className="flex-1 flex flex-col items-center text-center min-w-0">
            <div className="flex items-center justify-center gap-2.5">
              <MugenLogo className="w-9 h-9" />
              <h1
                className="font-display text-3xl lg:text-4xl tracking-wider leading-none select-none"
                style={{ color: 'var(--title-green)' }}
              >
                {settings.headerTitle || 'MUGEN'}
              </h1>
              <PineTreeSvg className="w-5 h-7 shrink-0" />
              <BotanicalSproutSvg className="w-5 h-5 shrink-0" />
            </div>

            <div className="mt-1.5 flex items-center justify-center gap-2.5 flex-wrap">
              {editingTagline ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={settings.userName}
                    onChange={(e) => onUpdateSettings({ userName: e.target.value })}
                    placeholder="Name"
                    aria-label="Your name"
                    className="w-20 px-2 py-0.5 text-xs rounded border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                  <input
                    type="text"
                    value={settings.tagline}
                    onChange={(e) => onUpdateSettings({ tagline: e.target.value })}
                    onBlur={() => setEditingTagline(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setEditingTagline(false)
                    }}
                    autoFocus
                    aria-label="Personal tagline"
                    className="w-64 px-2 py-0.5 text-xs rounded border border-[var(--border-card)] bg-[var(--bg-input)]"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingTagline(true)}
                  className="text-xs sm:text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline decoration-dotted underline-offset-4 cursor-pointer"
                  title="Click to edit your name and tagline"
                >
                  {settings.tagline}
                </button>
              )}

              <button
                type="button"
                onClick={onOpenLocationWeather}
                aria-label="Locations and internet weather sync"
                className="px-2 py-0.5 rounded-full border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[10px] font-semibold flex items-center gap-1 hover:opacity-85 cursor-pointer"
              >
                {liveWeather ? (
                  <>
                    <span>{WEATHER_MAP[liveWeather.currentWeather]?.emoji}</span>
                    <span>{liveWeather.locationName}</span>
                    {liveWeather.currentTempC !== null && (
                      <span className="text-[var(--text-muted)]">
                        {liveWeather.currentTempC}°C
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <MapPin className="w-3 h-3 text-[var(--accent-primary)]" />
                    <span>Add location &amp; weather</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right Botanical + Floating Weather Bubbles */}
          <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
            <BotanicalSproutSvg className="w-5 h-5 mr-1 hidden lg:block" />
            {RIGHT_WEATHER_BUBBLES.map((b, i) => (
              <span
                key={b.label}
                title={b.label}
                className={`w-7 h-7 lg:w-8 lg:h-8 rounded-full border border-[var(--border-card)] bg-[var(--bg-subtle)] flex items-center justify-center text-sm shadow-xs animate-float-slow ${b.offset}`}
                style={{ animationDelay: `${(i + 2) * 0.35}s` }}
              >
                {b.emoji}
              </span>
            ))}
          </div>
        </div>
        </div>
      )}

      {/* Contextual Nudges */}
      {activeAppTab === 'habits' && (showCopyFromPrevBanner || showLogYesterdayNudge) && (
        <div className="no-print flex flex-wrap gap-2">
          {showCopyFromPrevBanner && (
            <div className="flex-1 min-w-[260px] bujo-card px-3 py-2 flex items-center justify-between gap-2 bg-[var(--header-strip)]/40">
              <span className="text-xs font-medium">
                🌱 Fresh month — copy habits from previous month?
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onCopyFromPreviousMonth}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[var(--title-green)] text-white cursor-pointer"
                >
                  Copy habits
                </button>
                <button
                  type="button"
                  onClick={onDismissCopyBanner}
                  className="px-2 py-1 rounded-md text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {showLogYesterdayNudge && (
            <div className="flex-1 min-w-[260px] bujo-card px-3 py-2 flex items-center justify-between gap-2">
              <span className="text-xs font-medium flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-amber-500" />
                Yesterday isn&apos;t logged yet.
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onJumpLogYesterday}
                  className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[var(--header-strip)] text-[var(--header-strip-text)] cursor-pointer"
                >
                  Log yesterday
                </button>
                <button
                  type="button"
                  onClick={onDismissYesterdayNudge}
                  className="px-2 py-1 rounded-md text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Later
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </header>
  )
}
