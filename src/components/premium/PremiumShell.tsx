import React, { useMemo, useState } from 'react'
import {
  CheckSquare,
  Cloud,
  CloudOff,
  Command,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Timer,
  User,
  X,
} from 'lucide-react'
import {
  EDITION_CONFIG,
  type PremiumThemeMode,
} from '../../config/edition'
import type { DailyHabit } from '../../types/habit'
import type { GoalItem, TaskItem } from '../../types/goalsTasks'
import type { NotePage } from '../../types/notes'
import type { ReminderItem } from '../../types/reminders'
import type { FocusSessionRecord } from '../../types/timer'
import type { AppTabId } from '../MobileAppView'
import {
  MugenPremiumLogo,
  MugenSectionIcon,
  type PremiumSectionKind,
} from './MugenPremiumLogo'
import { PremiumMembershipBadge } from './PremiumPrimitives'

interface PremiumSidebarProps {
  activeTab: AppTabId
  onChangeTab: (tab: AppTabId) => void
  collapsed: boolean
  onToggleCollapse: () => void
  onOpenCommandPalette: () => void
  onOpenSettings: () => void
  onOpenProfile: () => void
  onOpenSync: () => void
  premiumTheme: PremiumThemeMode
  onCycleTheme: () => void
  userName: string
  userAvatar?: string
  syncStatus: string
  todayDone: number
  todayTotal: number
  openTasksCount: number
  remindersDueCount: number
  timerBadgeText?: string | null
  simpleMode?: boolean
  onToggleSimpleMode?: () => void
}

const NAV_ITEMS: Array<{
  id: AppTabId
  label: string
  shortcut: string
  kind: PremiumSectionKind
}> = [
  { id: 'home', label: 'Today', shortcut: '1', kind: 'home' },
  { id: 'habits', label: 'Habits', shortcut: '2', kind: 'habits' },
  { id: 'goals', label: 'Goals & Tasks', shortcut: '3', kind: 'goals' },
  { id: 'reminders', label: 'Reminders', shortcut: '4', kind: 'reminders' },
  { id: 'notes', label: 'Notes', shortcut: '5', kind: 'notes' },
  { id: 'timer', label: 'Focus', shortcut: '6', kind: 'timer' },
]

export const PremiumSidebar: React.FC<PremiumSidebarProps> = ({
  activeTab,
  onChangeTab,
  collapsed,
  onToggleCollapse,
  onOpenCommandPalette,
  onOpenSettings,
  onOpenProfile,
  onOpenSync,
  premiumTheme,
  onCycleTheme,
  userName,
  userAvatar,
  syncStatus,
  todayDone,
  todayTotal,
  openTasksCount,
  remindersDueCount,
  timerBadgeText,
  simpleMode,
  onToggleSimpleMode,
}) => {
  const getBadge = (id: AppTabId): string | null => {
    if (id === 'habits' && todayTotal > 0) return `${todayDone}/${todayTotal}`
    if (id === 'goals' && openTasksCount > 0) return String(openTasksCount)
    if (id === 'reminders' && remindersDueCount > 0) return String(remindersDueCount)
    if (id === 'timer' && timerBadgeText) return timerBadgeText
    return null
  }

  return (
    <aside
      aria-label="Primary navigation"
      className={`hidden md:flex flex-col shrink-0 border-r border-[var(--border-card)] bg-[var(--bg-card)]/95 select-none transition-all duration-200 ${
        collapsed ? 'w-[72px]' : 'w-[244px]'
      }`}
    >
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-[var(--border-cell)]">
        <button
          type="button"
          onClick={() => onChangeTab('home')}
          className="flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-none"
          title={EDITION_CONFIG.appName}
        >
          <MugenPremiumLogo className="w-8 h-8" showWordmark={!collapsed} size="md" />
        </button>
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" strokeWidth={1.6} />
          ) : (
            <PanelLeftClose className="w-4 h-4" strokeWidth={1.6} />
          )}
        </button>
      </div>

      {/* Command Palette Trigger */}
      <div className="px-3 pt-3 pb-1">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className={`w-full flex items-center gap-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] transition-colors cursor-pointer ${
            collapsed ? 'justify-center px-0' : 'justify-between'
          }`}
          title="Search & commands (Ctrl+K)"
          aria-label="Open command palette"
        >
          <span className="inline-flex items-center gap-2">
            <Search className="w-3.5 h-3.5" strokeWidth={1.7} />
            {!collapsed && <span>Search or jump…</span>}
          </span>
          {!collapsed && (
            <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] border border-[var(--border-cell)] text-[var(--text-muted)]">
              ⌘K
            </kbd>
          )}
        </button>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id
          const badge = getBadge(item.id)
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              aria-current={active ? 'page' : undefined}
              title={collapsed ? `${item.label} (${item.shortcut})` : undefined}
              className={`group relative w-full flex items-center rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all cursor-pointer ${
                collapsed ? 'justify-center' : 'justify-between'
              } ${
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-border)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] border border-transparent'
              }`}
            >
              <span className="inline-flex items-center gap-3 min-w-0">
                <MugenSectionIcon kind={item.kind} className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && (
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  {badge && (
                    <span
                      className={`font-mono-num text-[10px] px-1.5 py-0.5 rounded-full ${
                        active
                          ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-text)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                  <span className="opacity-0 group-hover:opacity-60 font-mono-num text-[10px] text-[var(--text-muted)] transition-opacity">
                    {item.shortcut}
                  </span>
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Bottom utilities */}
      <div className="p-3 border-t border-[var(--border-cell)] space-y-1.5">
        {onToggleSimpleMode && !collapsed && (
          <button
            type="button"
            onClick={onToggleSimpleMode}
            className="w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>{simpleMode ? 'Full Workspace' : 'Focus Mode'}</span>
            </span>
          </button>
        )}

        <div className={`flex items-center gap-1 ${collapsed ? 'flex-col' : ''}`}>
          <button
            type="button"
            onClick={onOpenSync}
            title={`Cloud Sync (${syncStatus})`}
            aria-label="Cloud sync status"
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            {syncStatus === 'offline' || syncStatus === 'error' ? (
              <CloudOff className="w-3.5 h-3.5 text-amber-400" strokeWidth={1.6} />
            ) : syncStatus === 'syncing' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--accent-primary)]" strokeWidth={1.6} />
            ) : (
              <Cloud className="w-3.5 h-3.5 text-emerald-400" strokeWidth={1.6} />
            )}
            {!collapsed && (
              <span className="truncate capitalize">
                {syncStatus === 'signed-out' ? 'Local' : syncStatus}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onCycleTheme}
            title={`Theme: ${premiumTheme}`}
            aria-label="Switch theme"
            className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            {premiumTheme === 'ivory' ? (
              <Sun className="w-3.5 h-3.5" strokeWidth={1.6} />
            ) : (
              <Moon className="w-3.5 h-3.5" strokeWidth={1.6} />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Open settings"
            className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" strokeWidth={1.6} />
          </button>
        </div>

        {/* User profile */}
        <button
          type="button"
          onClick={onOpenProfile}
          className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer ${
            collapsed ? 'justify-center' : ''
          }`}
          title="Profile & Achievements"
        >
          <span className="w-7 h-7 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center text-xs font-semibold text-[var(--accent-text)] shrink-0">
            {userAvatar && !/\p{Emoji}/u.test(userAvatar) ? (
              userAvatar
            ) : (
              (userName || 'U').charAt(0).toUpperCase()
            )}
          </span>
          {!collapsed && (
            <div className="flex-1 min-w-0 text-left">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {userName || 'Member'}
                </span>
                <PremiumMembershipBadge compact />
              </div>
              <p className="text-[10px] text-[var(--text-muted)] truncate">
                Profile &amp; milestones
              </p>
            </div>
          )}
        </button>
      </div>
    </aside>
  )
}

export const PremiumMobileBar: React.FC<{
  activeTab: AppTabId
  onChangeTab: (tab: AppTabId) => void
  todayDone: number
  todayTotal: number
  openTasksCount?: number
  remindersDueCount?: number
  timerBadgeText?: string | null
}> = ({
  activeTab,
  onChangeTab,
  todayDone,
  todayTotal,
  openTasksCount = 0,
  remindersDueCount = 0,
  timerBadgeText,
}) => {
  return (
    <nav
      aria-label="Mobile navigation"
      className="no-print md:hidden fixed bottom-3 left-3 right-3 z-40 rounded-2xl border border-[var(--border-strong)] mugen-premium-glass shadow-[var(--shadow-elevated)] px-1.5 py-1.5"
      style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}
    >
      <div className="grid grid-cols-6 gap-0.5">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id
          let dot = false
          if (item.id === 'goals' && openTasksCount > 0) dot = true
          if (item.id === 'reminders' && remindersDueCount > 0) dot = true
          if (item.id === 'timer' && timerBadgeText) dot = true
          if (item.id === 'habits' && todayTotal > 0 && todayDone < todayTotal) dot = true

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <MugenSectionIcon kind={item.kind} className="w-4 h-4" />
              <span className="mt-0.5 text-[10px] font-medium tracking-tight truncate max-w-full px-0.5">
                {item.id === 'goals' ? 'Goals' : item.label}
              </span>
              {dot && !active && (
                <span className="absolute top-1.5 right-3 w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
              )}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

export const PremiumTopBar: React.FC<{
  title: string
  onOpenCommandPalette: () => void
  onOpenSettings: () => void
  onOpenProfile: () => void
  onOpenSync: () => void
  syncStatus: string
}> = ({
  title,
  onOpenCommandPalette,
  onOpenSettings,
  onOpenProfile,
  onOpenSync,
  syncStatus,
}) => {
  const isElectron = typeof window !== 'undefined' && Boolean(window.desktop?.isElectron)

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border-cell)] mugen-premium-glass">
      <div
        className="flex items-center justify-between px-4 md:px-6 h-14 max-w-[1440px] mx-auto"
        style={
          isElectron
            ? ({ WebkitAppRegion: 'drag' } as React.CSSProperties)
            : undefined
        }
      >
        <div className="flex items-center gap-3">
          <span className="md:hidden">
            <MugenPremiumLogo className="w-7 h-7" />
          </span>
          <h1 className="font-display text-lg md:text-xl font-medium tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          <span className="hidden sm:inline-flex">
            <PremiumMembershipBadge />
          </span>
        </div>

        <div
          className="flex items-center gap-1.5"
          style={
            isElectron
              ? ({ WebkitAppRegion: 'no-drag' } as React.CSSProperties)
              : undefined
          }
        >
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            aria-label="Command palette"
          >
            <Command className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span className="hidden sm:inline">Command</span>
            <kbd className="hidden sm:inline font-mono-num text-[10px] px-1 rounded bg-[var(--bg-subtle)]">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onOpenSync}
            className="md:hidden p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] cursor-pointer"
            aria-label={`Sync status: ${syncStatus}`}
          >
            {syncStatus === 'offline' ? (
              <CloudOff className="w-4 h-4 text-amber-400" strokeWidth={1.6} />
            ) : (
              <Cloud className="w-4 h-4 text-emerald-400" strokeWidth={1.6} />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            className="md:hidden p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] cursor-pointer"
            aria-label="Open profile"
          >
            <User className="w-4 h-4" strokeWidth={1.6} />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="md:hidden p-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] cursor-pointer"
            aria-label="Open settings"
          >
            <Menu className="w-4 h-4" strokeWidth={1.6} />
          </button>
        </div>
      </div>
    </header>
  )
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  habits: DailyHabit[]
  tasks: TaskItem[]
  goals: GoalItem[]
  reminders: ReminderItem[]
  pages: NotePage[]
  sessions: FocusSessionRecord[]
  onNavigate: (tab: AppTabId) => void
  onSelectNote: (pageId: string) => void
  onCycleTheme: () => void
  onOpenSettings: () => void
  onOpenProfile: () => void
  onOpenSync: () => void
}

function fuzzyMatch(text: string, query: string): boolean {
  if (!query) return true
  const t = text.toLowerCase()
  const q = query.toLowerCase().trim()
  if (t.includes(q)) return true
  let qi = 0
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) qi++
  }
  return qi === q.length
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  habits,
  tasks,
  goals,
  reminders,
  pages,
  onNavigate,
  onSelectNote,
  onCycleTheme,
  onOpenSettings,
  onOpenProfile,
  onOpenSync,
}) => {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)

  const handleClose = () => {
    setQuery('')
    setSelectedIndex(0)
    onClose()
  }

  const entries = useMemo(() => {
    const q = query.trim()
    const items: Array<{
      id: string
      group: string
      title: string
      subtitle?: string
      icon: React.ReactNode
      run: () => void
    }> = []

    // Quick Actions
    const quickActions = [
      {
        id: 'act-home',
        title: 'Go to Today Overview',
        subtitle: 'Shortcut: 1',
        icon: <MugenSectionIcon kind="home" className="w-4 h-4" />,
        run: () => onNavigate('home'),
      },
      {
        id: 'act-habits',
        title: 'Go to Habits',
        subtitle: 'Shortcut: 2',
        icon: <MugenSectionIcon kind="habits" className="w-4 h-4" />,
        run: () => onNavigate('habits'),
      },
      {
        id: 'act-goals',
        title: 'Go to Goals & Tasks',
        subtitle: 'Shortcut: 3',
        icon: <MugenSectionIcon kind="goals" className="w-4 h-4" />,
        run: () => onNavigate('goals'),
      },
      {
        id: 'act-reminders',
        title: 'Go to Reminders',
        subtitle: 'Shortcut: 4',
        icon: <MugenSectionIcon kind="reminders" className="w-4 h-4" />,
        run: () => onNavigate('reminders'),
      },
      {
        id: 'act-notes',
        title: 'Go to Notes',
        subtitle: 'Shortcut: 5',
        icon: <MugenSectionIcon kind="notes" className="w-4 h-4" />,
        run: () => onNavigate('notes'),
      },
      {
        id: 'act-timer',
        title: 'Go to Focus Timer',
        subtitle: 'Shortcut: 6',
        icon: <Timer className="w-4 h-4" strokeWidth={1.6} />,
        run: () => onNavigate('timer'),
      },
      {
        id: 'act-theme',
        title: 'Switch Theme (Obsidian / Ivory / System)',
        subtitle: 'Appearance',
        icon: <Sparkles className="w-4 h-4" strokeWidth={1.6} />,
        run: onCycleTheme,
      },
      {
        id: 'act-settings',
        title: 'Open Settings',
        subtitle: 'Preferences & personalization',
        icon: <Settings className="w-4 h-4" strokeWidth={1.6} />,
        run: onOpenSettings,
      },
      {
        id: 'act-profile',
        title: 'Open Profile & Year in Review',
        subtitle: 'Milestones & medals',
        icon: <User className="w-4 h-4" strokeWidth={1.6} />,
        run: onOpenProfile,
      },
      {
        id: 'act-sync',
        title: 'Open Cloud Sync & Account',
        subtitle: 'Google & LAN Sync',
        icon: <Cloud className="w-4 h-4" strokeWidth={1.6} />,
        run: onOpenSync,
      },
    ]

    for (const a of quickActions) {
      if (fuzzyMatch(a.title, q)) {
        items.push({ ...a, group: 'Actions' })
      }
    }

    for (const h of habits.filter((x) => !x.archived && x.name.trim())) {
      if (fuzzyMatch(h.name, q)) {
        items.push({
          id: `hab-${h.id}`,
          group: 'Habits',
          title: h.name,
          subtitle: `Goal: ${h.goal} days`,
          icon: <MugenSectionIcon kind="habits" className="w-4 h-4" />,
          run: () => onNavigate('habits'),
        })
      }
    }

    for (const t of tasks.filter((x) => !x.deletedAt && !x.archived).slice(0, 20)) {
      if (fuzzyMatch(t.title, q)) {
        items.push({
          id: `task-${t.id}`,
          group: 'Tasks',
          title: t.title,
          subtitle: t.dueDate ? `Due ${t.dueDate}` : t.priority,
          icon: <CheckSquare className="w-4 h-4" strokeWidth={1.6} />,
          run: () => onNavigate('goals'),
        })
      }
    }

    for (const g of goals.filter((x) => !x.deletedAt && x.status !== 'archived').slice(0, 12)) {
      if (fuzzyMatch(g.title, q)) {
        items.push({
          id: `goal-${g.id}`,
          group: 'Goals',
          title: g.title,
          subtitle: g.category,
          icon: <MugenSectionIcon kind="goals" className="w-4 h-4" />,
          run: () => onNavigate('goals'),
        })
      }
    }

    for (const r of reminders.filter((x) => !x.deletedAt && x.status !== 'completed').slice(0, 12)) {
      if (fuzzyMatch(r.title, q)) {
        items.push({
          id: `rem-${r.id}`,
          group: 'Reminders',
          title: r.title,
          subtitle: r.dueDate,
          icon: <MugenSectionIcon kind="reminders" className="w-4 h-4" />,
          run: () => onNavigate('reminders'),
        })
      }
    }

    for (const p of pages.filter((x) => !x.deletedAt).slice(0, 15)) {
      if (fuzzyMatch(p.title || 'Untitled Note', q)) {
        items.push({
          id: `note-${p.id}`,
          group: 'Notes',
          title: p.title || 'Untitled Note',
          subtitle: 'Note page',
          icon: <MugenSectionIcon kind="notes" className="w-4 h-4" />,
          run: () => onSelectNote(p.id),
        })
      }
    }

    return items.slice(0, 18)
  }, [
    query,
    habits,
    tasks,
    goals,
    reminders,
    pages,
    onNavigate,
    onSelectNote,
    onCycleTheme,
    onOpenSettings,
    onOpenProfile,
    onOpenSync,
  ])

  if (!open) return null

  const runSelected = (idx: number) => {
    const item = entries[idx]
    if (!item) return
    handleClose()
    item.run()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] shadow-[var(--shadow-elevated)] overflow-hidden mugen-premium-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-cell)]">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" strokeWidth={1.7} />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelectedIndex(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setSelectedIndex((i) => Math.min(entries.length - 1, i + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setSelectedIndex((i) => Math.max(0, i - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                runSelected(selectedIndex)
              } else if (e.key === 'Escape') {
                e.preventDefault()
                handleClose()
              }
            }}
            placeholder="Search habits, tasks, notes, or type a command…"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close command palette"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2 space-y-1">
          {entries.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">
              No matching items or commands.
            </div>
          ) : (
            entries.map((item, idx) => {
              const active = idx === selectedIndex
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => runSelected(idx)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-3 min-w-0">
                    <span className="text-[var(--accent-primary)] shrink-0">
                      {item.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-medium truncate">
                        {item.title}
                      </span>
                      {item.subtitle && (
                        <span className="block text-[11px] text-[var(--text-muted)] truncate">
                          {item.subtitle}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] shrink-0">
                    {item.group}
                  </span>
                </button>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
