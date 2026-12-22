import { App as CapApp } from '@capacitor/app'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toPng } from 'html-to-image'
import { DailyHabitsGrid } from './components/DailyHabitsGrid'
import { ErrorBoundary } from './components/ErrorBoundary'
import {
  GlobalSearchModal,
  ShortcutsModal,
  ToastContainer,
  type ToastItem,
} from './components/ExtraModals'
import { FullYearCalendarModal } from './components/FullYearCalendarModal'
import { GoogleSyncModal } from './components/GoogleSyncModal'
import { DeleteAccountModal } from './components/auth/DeleteAccountModal'
import { LegalModal } from './components/auth/LegalModal'
import { LoginModal } from './components/auth/LoginModal'
import { MigrationModal } from './components/auth/MigrationModal'
import { HeaderBanner } from './components/HeaderBanner'
import { GoalsTasksTab } from './components/goalsTasks/GoalsTasksTab'
import { HomeDashboard } from './components/HomeDashboard'
import { LocationWeatherModal } from './components/LocationWeatherModal'
import {
  HabitSubNav,
  MobileTabBar,
  MobileTodayView,
  type AppTabId,
  type MobileTabId,
} from './components/MobileAppView'
import { NotesWorkspace } from './components/notes/NotesWorkspace'
import { AlarmModal } from './components/reminders/AlarmModal'
import { RemindersTab } from './components/reminders/RemindersTab'
import { SimpleWorkspace } from './components/simple/SimpleWorkspace'
import { FocusTimerTab } from './components/timer/FocusTimerTab'
import {
  CelebrationOverlay,
  SettingsModal,
  VisionCropModal,
} from './components/ModalsAndOverlays'
import { MonthlyHabitsSection } from './components/MonthlyHabitsSection'
import { MonthlyReviewSection } from './components/MonthlyReviewSection'
import { MoodWeatherSleepSection } from './components/MoodWeatherSleepSection'
import { ProfileModal } from './components/ProfileModal'
import { SummaryBar } from './components/SummaryBar'
import { TopHabitsActivity } from './components/TopHabitsActivity'
import { WeeklyHabitsSection } from './components/WeeklyHabitsSection'
import {
  isPremium,
  PREMIUM_ACCENTS,
  loadPremiumPrefs,
  savePremiumPrefs,
  resolveEffectivePremiumTheme,
  type PremiumPreferences,
} from './config/edition'
import {
  CommandPalette,
  PremiumMobileBar,
  PremiumSidebar,
  PremiumTopBar,
} from './components/premium/PremiumShell'
import { PremiumHomeDashboard } from './components/premium/PremiumHomeDashboard'
import { PremiumOnboarding } from './components/premium/PremiumOnboarding'
import { PremiumReportModal } from './components/premium/PremiumReportModal'
import { PremiumSettingsModal } from './components/premium/PremiumSettingsModal'
import { triggerHapticTap } from './utils/haptics'
import { MugenDevice } from './services/notifications/androidAdapter'
import { getPlatformCapabilities } from './utils/platformCapabilities'
import { ACCENT_PALETTES, DEFAULT_SECTION_TITLES } from './constants/palette'
import type {
  AppSettings,
  BackupSnapshot,
  CellStatus,
  DailyHabit,
  DayMeta,
  MonthData,
  SavedLocation,
  SectionKey,
  SyncMetadata,
  ThemeMode,
} from './types/habit'
import type { GoalItem, GoalsTasksStore, TaskItem } from './types/goalsTasks'
import type { NotePage, NotesStore } from './types/notes'
import type { ReminderItem, RemindersStore } from './types/reminders'
import type {
  FocusCategory,
  FocusSessionRecord,
  TimerMode,
  TimerSettings,
  TimerStore,
} from './types/timer'
import {
  getAuthService,
  setGuestModeActive,
  type AuthUser,
} from './services/auth'
import {
  hasFirebaseWebConfig,
  saveFirebaseConfigOverride,
} from './services/data/firebaseApp'
import {
  clearSensitiveInMemoryDataOnSignOut,
  wipeAllLocalAppData,
} from './services/data/localReset'
import {
  loadPlaylistsStore,
  savePlaylistsStore,
} from './services/data/playlistsStorage'
import {
  firestoreSyncEngine,
  type LocalAppSnapshot,
  type RemoteAppliedPatch,
} from './services/data/syncEngine'
import type {
  MigrationInspectResult,
  PlaylistsStore,
  SyncStateInfo,
} from './services/data/types'
import { notificationService } from './services/notifications'
import { soundEngine } from './utils/audioEngine'
import { importRemindersFromIcs, spawnNextReminderOccurrence } from './utils/reminderRecurrence'
import {
  computeScheduledAlerts,
  isInQuietHours,
  markAlertFired,
  type ScheduledAlertEvent,
} from './utils/reminderScheduler'
import { computeRemindersAnalytics } from './utils/remindersStats'
import {
  createRemId,
  loadRemindersStore,
  makeAlertStages,
  resetRemindersStore,
  saveRemindersStore,
} from './utils/remindersStorage'
import {
  loadGoalsTasksStore,
  resetGoalsTasksStore,
  saveGoalsTasksStore,
  spawnNextRecurringTask,
  stripDefaultSeedFromGoalsTasksStore,
} from './utils/goalsTasksStorage'
import {
  computeGoalProgressMap,
  computeGoalsTasksAnalytics,
} from './utils/goalsTasksStats'
import {
  createEmptyBlock,
  createId as createNoteId,
  loadNotesStore,
  markdownToBlocks,
  saveNotesStore,
} from './utils/notesStorage'
import { computeTimerAnalytics } from './utils/timerStats'
import {
  computeTimerClock,
  createIdleActiveTimer,
  formatClockSeconds,
  getModeDurationSec,
  loadTimerStore,
  saveTimerStore,
} from './utils/timerStorage'
import {
  getDaysInMonth,
  getMonthName,
  getMonthWeeks,
  getNextMonthKey,
  getPreviousMonthKey,
  getTodayParts,
  parseMonthKey,
} from './utils/calendar'
import {
  exportPortableSyncToken,
  getLanSyncConfig,
  importPortableSyncToken,
  saveFirebaseConfigRaw,
  setLanSyncConfig,
  syncWithLanServer,
} from './utils/googleSync'
import {
  fetchWeatherForLocationMonth,
  type LiveWeatherSummary,
} from './utils/weatherLocation'
import {
  deleteVisionImage,
  getAllVisionImages,
  getVisionImage,
  saveVisionImage,
} from './utils/indexedDb'
import { createBlankMonthData } from './utils/sampleData'
import {
  computeAutoInsights,
  computeDailyOverview,
  computeGamification,
  computeLifetimeProfileStats,
  computeMonthlyReview,
  computeMonthlySectionStats,
  computeMoodWeatherSleepStats,
  computeWeeklySectionStats,
} from './utils/stats'
import {
  buildExportBundle,
  buildMonthCsv,
  clearSampleData,
  createManualBackup,
  ensureDailyBackup,
  importExportBundle,
  initializeStoreIfEmpty,
  isSampleModeActive,
  loadAllMonths,
  loadBackups,
  loadMonthData,
  loadSettings,
  markUserEdited,
  restoreBackupSnapshot,
  saveMonthData,
  saveSettings,
} from './utils/storage'

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export const DashboardApp: React.FC = () => {
  const sheetRef = useRef<HTMLDivElement>(null)

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [nowMs, setNowMs] = useState<number>(() => Date.now())
  const activeLocation = useMemo(
    () =>
      settings.savedLocations.find((l) => l.id === settings.activeLocationId) ??
      null,
    [settings.savedLocations, settings.activeLocationId],
  )
  const today = useMemo(
    () =>
      getTodayParts(
        new Date(nowMs),
        settings.internetSyncEnabled ? activeLocation?.timezone : undefined,
      ),
    [nowMs, settings.internetSyncEnabled, activeLocation?.timezone],
  )

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const [activeMonthKey, setActiveMonthKey] = useState<string>(today.monthKey)
  const [monthData, setMonthData] = useState<MonthData>(() => {
    const { current } = initializeStoreIfEmpty(today.monthKey, loadSettings())
    return current
  })
  const [sampleMode, setSampleMode] = useState<boolean>(() => isSampleModeActive())
  const [backups, setBackups] = useState<BackupSnapshot[]>(() =>
    ensureDailyBackup(loadSettings(), today.monthKey),
  )

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<MonthData[]>([])
  const [redoStack, setRedoStack] = useState<MonthData[]>([])

  // UI state
  const [focusedDay, setFocusedDay] = useState<number>(today.day)
  const [yearCalendarOpen, setYearCalendarOpen] = useState(false)
  const [locationModalOpen, setLocationModalOpen] = useState(false)
  const [liveWeather, setLiveWeather] = useState<LiveWeatherSummary | null>(null)
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [weatherError, setWeatherError] = useState<string | null>(null)
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches,
  )
  const [visionImageUrl, setVisionImageUrl] = useState<string | null>(null)
  const [pendingCropImage, setPendingCropImage] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [premiumPrefs, setPremiumPrefs] = useState<PremiumPreferences>(() =>
    loadPremiumPrefs(),
  )
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [reportModalOpen, setReportModalOpen] = useState(false)
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(
    () => isPremium && !loadPremiumPrefs().onboardingCompleted,
  )

  const updatePremiumPrefs = useCallback(
    (patch: Partial<PremiumPreferences>) => {
      setPremiumPrefs((prev) => {
        const next = { ...prev, ...patch }
        savePremiumPrefs(next)
        return next
      })
    },
    [],
  )
  const [profileOpen, setProfileOpen] = useState(false)
  const [syncModalOpen, setSyncModalOpen] = useState(false)
  const [simpleMode, setSimpleMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('htp_simple_mode_v1') === 'true'
    } catch {
      return false
    }
  })
  const [mobileTab, setMobileTab] = useState<MobileTabId>('today')
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(max-width: 767px)').matches),
  )
  const [syncMeta, setSyncMeta] = useState<SyncMetadata>({
    user: null,
    lastSyncedAt: null,
    driveFileId: null,
    status: 'signed-out',
  })
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [realtimeSyncState, setRealtimeSyncState] = useState<SyncStateInfo>(() =>
    firestoreSyncEngine.getState(),
  )
  const [loginModalOpen, setLoginModalOpen] = useState(false)
  const [loginLoading, setLoginLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const [migrationPending, setMigrationPending] = useState<{
    user: AuthUser
    inspection: MigrationInspectResult
  } | null>(null)
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false)
  const [legalModalTab, setLegalModalTab] = useState<'privacy' | 'terms' | null>(null)
  const [playlistsStore, setPlaylistsStore] = useState<PlaylistsStore>(() =>
    loadPlaylistsStore(),
  )
  const [copyBannerDismissed, setCopyBannerDismissed] = useState(false)
  const [yesterdayDismissed, setYesterdayDismissed] = useState(false)
  const [celebration, setCelebration] = useState<{
    message: string
    confetti: boolean
  } | null>(null)

  // Extended workspace state: Top-level tab, Notes, Focus Timer, Search, Shortcuts, Toasts
  const [activeTab, setActiveTab] = useState<AppTabId>('habits')
  const [notesStore, setNotesStore] = useState<NotesStore>(() => loadNotesStore())
  const [timerStore, setTimerStore] = useState<TimerStore>(() => loadTimerStore())
  const [goalsTasksStore, setGoalsTasksStore] = useState<GoalsTasksStore>(() =>
    loadGoalsTasksStore(),
  )
  const [remindersStore, setRemindersStore] = useState<RemindersStore>(() =>
    loadRemindersStore(),
  )
  const [extNewReminderOpen, setExtNewReminderOpen] = useState(false)
  const [extSelectedReminderId, setExtSelectedReminderId] = useState<string | null>(null)
  const [activeAlarm, setActiveAlarm] = useState<{
    event: ScheduledAlertEvent
    reminder: ReminderItem
    missedWhileAsleep?: boolean
  } | null>(null)
  const [desktopUpdateReady, setDesktopUpdateReady] = useState<{
    version?: string
    message?: string
  } | null>(null)
  const remindersStoreRef = useRef<RemindersStore>(remindersStore)
  useEffect(() => {
    remindersStoreRef.current = remindersStore
  }, [remindersStore])
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [extTaskModal, setExtTaskModal] = useState<{
    open: boolean
    task: TaskItem | null
  }>({ open: false, task: null })
  const [extGoalModalOpen, setExtGoalModalOpen] = useState(false)
  const [postSessionTaskPrompt, setPostSessionTaskPrompt] = useState<{
    taskId: string
    taskTitle: string
  } | null>(null)
  const [taskQueueEnabled, setTaskQueueEnabled] = useState(false)
  const [timerClockNowMs, setTimerClockNowMs] = useState<number>(() => Date.now())
  const [timerCelebrating, setTimerCelebrating] = useState(false)
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timerStoreRef = useRef<TimerStore>(timerStore)
  useEffect(() => {
    timerStoreRef.current = timerStore
  }, [timerStore])
  const completedSessionKeyRef = useRef<string | null>(null)

  const pushToast = useCallback((message: string, onUndo?: () => void) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    setToasts((prev) => [...prev.slice(-3), { id, message, onUndo }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4500)
  }, [])

  const updateNotesStore = useCallback(
    (updater: (prev: NotesStore) => NotesStore) => {
      setNotesStore((prev) => {
        const next = updater(prev)
        saveNotesStore(next)
        return next
      })
    },
    [],
  )

  const updateTimerStore = useCallback(
    (updater: (prev: TimerStore) => TimerStore) => {
      setTimerStore((prev) => {
        const next = updater(prev)
        saveTimerStore(next)
        return next
      })
    },
    [],
  )

  const updateGoalsTasksStore = useCallback(
    (updater: (prev: GoalsTasksStore) => GoalsTasksStore) => {
      setGoalsTasksStore((prev) => {
        const next = updater(prev)
        saveGoalsTasksStore(next)
        return next
      })
    },
    [],
  )

  const updateRemindersStore = useCallback(
    (updater: (prev: RemindersStore) => RemindersStore) => {
      setRemindersStore((prev) => {
        const next = updater(prev)
        saveRemindersStore(next)
        return next
      })
    },
    [],
  )

  const lastMilestoneRef = useRef<number>(0)
  const lastReminderDateRef = useRef<string>('')

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'auto'
      ? systemPrefersDark
        ? 'dark'
        : 'light'
      : settings.theme

  // Listen to prefers-color-scheme and mobile viewport breakpoint changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const listener = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches)
    mq.addEventListener('change', listener)

    const mqMobile = window.matchMedia('(max-width: 767px)')
    const mobileListener = (e: MediaQueryListEvent) =>
      setIsMobileViewport(e.matches)
    mqMobile.addEventListener('change', mobileListener)

    return () => {
      mq.removeEventListener('change', listener)
      mqMobile.removeEventListener('change', mobileListener)
    }
  }, [])

  const applyRemoteSyncResult = useCallback(
    (
      appliedData: {
        settings: AppSettings
        months: Record<string, MonthData>
        notes?: NotesStore
        timer?: TimerStore
        goalsTasks?: GoalsTasksStore
        reminders?: RemindersStore
      } | null,
    ) => {
      if (!appliedData) return
      setSettings(appliedData.settings)
      const updatedActive = appliedData.months[activeMonthKey]
      if (updatedActive) {
        setMonthData(updatedActive)
      }
      if (appliedData.notes) {
        setNotesStore(appliedData.notes)
      }
      if (appliedData.timer) {
        setTimerStore(appliedData.timer)
      }
      if (appliedData.goalsTasks) {
        setGoalsTasksStore(appliedData.goalsTasks)
      }
      if (appliedData.reminders) {
        setRemindersStore(appliedData.reminders)
      }
      setSampleMode(isSampleModeActive())
    },
    [activeMonthKey],
  )

  const updatePlaylistsStore = useCallback((next: PlaylistsStore) => {
    savePlaylistsStore(next)
    setPlaylistsStore(next)
  }, [])

  const applyRealtimeRemotePatch = useCallback(
    (patch: RemoteAppliedPatch) => {
      if (patch.settings) {
        saveSettings(patch.settings)
        setSettings(patch.settings)
      }
      if (patch.months) {
        for (const m of Object.values(patch.months)) {
          saveMonthData(m)
        }
        const activeM = patch.months[activeMonthKey]
        if (activeM) {
          setMonthData(activeM)
        }
      }
      if (patch.notes) {
        saveNotesStore(patch.notes)
        setNotesStore(patch.notes)
      }
      if (patch.timer) {
        saveTimerStore(patch.timer)
        setTimerStore(patch.timer)
      }
      if (patch.goalsTasks) {
        saveGoalsTasksStore(patch.goalsTasks)
        setGoalsTasksStore(patch.goalsTasks)
      }
      if (patch.reminders) {
        saveRemindersStore(patch.reminders)
        setRemindersStore(patch.reminders)
      }
      if (patch.playlists) {
        savePlaylistsStore(patch.playlists)
        setPlaylistsStore(patch.playlists)
      }
      if (patch.visionImages) {
        for (const [k, v] of Object.entries(patch.visionImages)) {
          void saveVisionImage(k, v)
          if (k === activeMonthKey) setVisionImageUrl(v)
        }
      }
      if (patch.conflictNoteTitle) {
        pushToast(
          `Saved a conflict copy for note "${patch.conflictNoteTitle}" so no offline edits were lost.`,
        )
      }
    },
    [activeMonthKey, pushToast],
  )

  const buildCurrentLocalSnapshot = useCallback(async (): Promise<LocalAppSnapshot> => {
    const months = { ...loadAllMonths(), [activeMonthKey]: monthData }
    const visionImages = await getAllVisionImages().catch(() => ({}))
    let settingsUpdatedAt = new Date().toISOString()
    try {
      settingsUpdatedAt = localStorage.getItem('htp_settings_updated_v1') || settingsUpdatedAt
    } catch {
      // ignore
    }
    return {
      settings,
      settingsUpdatedAt,
      months,
      notes: notesStore,
      timer: timerStore,
      goalsTasks: goalsTasksStore,
      reminders: remindersStore,
      playlists: playlistsStore,
      visionImages,
    }
  }, [
    activeMonthKey,
    monthData,
    settings,
    notesStore,
    timerStore,
    goalsTasksStore,
    remindersStore,
    playlistsStore,
  ])

  const handleSyncNowGoogle = useCallback(async () => {
    if (!authUser) return
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setSyncMeta((prev) => ({ ...prev, status: 'offline' }))
      return
    }
    const snap = await buildCurrentLocalSnapshot()
    await firestoreSyncEngine.flushPush(snap)
  }, [authUser, buildCurrentLocalSnapshot])

  const startSyncForUser = useCallback(
    async (user: AuthUser, opts: { skipInitialPush?: boolean } = {}) => {
      const snap = await buildCurrentLocalSnapshot()
      firestoreSyncEngine.start(user.uid, snap, applyRealtimeRemotePatch, opts)
    },
    [buildCurrentLocalSnapshot, applyRealtimeRemotePatch],
  )

  const handleSignInGoogle = useCallback(
    async (firebaseConfigText?: string) => {
      if (firebaseConfigText?.trim()) {
        saveFirebaseConfigRaw(firebaseConfigText)
        saveFirebaseConfigOverride(firebaseConfigText)
      }
      setLoginLoading(true)
      setLoginError(null)
      setSyncMeta((prev) => ({
        ...prev,
        status: 'syncing',
        errorMessage: undefined,
      }))
      try {
        const authSvc = getAuthService()
        const user = await authSvc.signInWithGoogle()
        setAuthUser(user)
        setGuestModeActive(false)
        setSyncMeta({
          user: { name: user.name, email: user.email, picture: user.picture },
          lastSyncedAt: null,
          driveFileId: null,
          status: 'syncing',
        })
        setLoginModalOpen(false)

        // First-sign-in migration inspection: detect local vs cloud data
        const snap = await buildCurrentLocalSnapshot()
        firestoreSyncEngine.savePreCloudBackup(snap)
        const inspection = await firestoreSyncEngine.inspectCloudVsLocal(user.uid, snap)
        if (inspection.hasLocalData) {
          setMigrationPending({ user, inspection })
        } else {
          await startSyncForUser(user, { skipInitialPush: true })
          pushToast(`Signed in as ${user.name}! ✨`)
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google Sign-In failed.'
        setLoginError(msg)
        setSyncMeta((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: msg,
        }))
        pushToast(msg)
        throw err
      } finally {
        setLoginLoading(false)
      }
    },
    [buildCurrentLocalSnapshot, startSyncForUser, pushToast],
  )

  const handleSignOutGoogle = useCallback(async () => {
    firestoreSyncEngine.stop()
    clearSensitiveInMemoryDataOnSignOut()
    await getAuthService().signOut()
    setAuthUser(null)
    firestoreSyncEngine.setGuestStatus('Signed out — local offline mode')
    setSyncMeta({
      user: null,
      lastSyncedAt: null,
      driveFileId: null,
      status: 'signed-out',
    })
    pushToast('Signed out cleanly.')
  }, [pushToast])

  const handleDeleteAccount = useCallback(async () => {
    const authSvc = getAuthService()
    await authSvc.deleteAccount(async (uid) => {
      await firestoreSyncEngine.wipeCloudUserData(uid)
    })
    await wipeAllLocalAppData(activeMonthKey)
    setAuthUser(null)
    setDeleteAccountOpen(false)
    setSyncMeta({
      user: null,
      lastSyncedAt: null,
      driveFileId: null,
      status: 'signed-out',
    })
    const freshBlank = createBlankMonthData(activeMonthKey)
    setMonthData(freshBlank)
    setSettings(loadSettings())
    setNotesStore(loadNotesStore())
    setTimerStore(loadTimerStore())
    setGoalsTasksStore(loadGoalsTasksStore())
    setRemindersStore(loadRemindersStore())
    setPlaylistsStore(loadPlaylistsStore())
    setSampleMode(false)
    pushToast('Account and all cloud/local data permanently deleted.')
  }, [activeMonthKey, pushToast])

  const handleSyncLan = useCallback(
    async (serverUrl: string, pairingKey: string, pin = '') => {
      const result = await syncWithLanServer(serverUrl, pairingKey, settings, pin)
      applyRemoteSyncResult(result.appliedData)
    },
    [settings, applyRemoteSyncResult],
  )

  // Keep Firebase Auth state & real-time Firestore engine synced across reloads + handle ?pair= links
  useEffect(() => {
    const unsubSync = firestoreSyncEngine.subscribeState((st) => {
      setRealtimeSyncState(st)
      setSyncMeta((prev) => ({
        ...prev,
        lastSyncedAt: st.lastSyncedAt ?? prev.lastSyncedAt,
        status:
          st.status === 'quota_exceeded' || st.status === 'error'
            ? 'error'
            : st.status === 'offline'
              ? 'offline'
              : st.status === 'syncing'
                ? 'syncing'
                : prev.user
                  ? 'synced'
                  : 'signed-out',
        errorMessage: st.message,
      }))
    })

    const authSvc = getAuthService()
    void authSvc.restoreSessionOnBoot().catch(() => {})

    const unsubAuth = authSvc.onAuthStateChanged((user) => {
      setAuthUser(user)
      if (user) {
        setGuestModeActive(false)
        setSyncMeta((prev) => ({
          ...prev,
          user: { name: user.name, email: user.email, picture: user.picture },
          status: 'syncing',
        }))
        void startSyncForUser(user)
      } else {
        firestoreSyncEngine.setGuestStatus()
        setSyncMeta({
          user: null,
          lastSyncedAt: null,
          driveFileId: null,
          status: 'signed-out',
        })
      }
    })

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const pairCode = params.get('pair')
      if (pairCode && window.location.origin.startsWith('http')) {
        setLanSyncConfig(window.location.origin, pairCode)
        void syncWithLanServer(window.location.origin, pairCode, settings)
          .then((res) => {
            applyRemoteSyncResult(res.appliedData)
            setCelebration({
              message: 'Synced with PC via QR code!',
              confetti: false,
            })
          })
          .catch(() => {})
        params.delete('pair')
        const cleanSearch = params.toString()
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}`,
        )
      }
    }
    return () => {
      unsubAuth()
      unsubSync()
      firestoreSyncEngine.stop()
    }
    // Run once on mount for QR pairing and Firebase listener
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Debounced auto-sync (Firestore 2.5s batched diff when signed in; LAN Wi-Fi Sync when enabled)
  // Note: running timer NEVER triggers writes every second — only completed sessions in timerStore.sessions.
  const initialMountRef = useRef(true)
  useEffect(() => {
    if (initialMountRef.current) {
      initialMountRef.current = false
      return
    }
    if (authUser && !migrationPending) {
      void buildCurrentLocalSnapshot().then((snap) => {
        firestoreSyncEngine.schedulePush(snap)
      })
    }
    const timer = window.setTimeout(() => {
      const lanCfg = getLanSyncConfig()
      if (lanCfg.autoEnabled && lanCfg.url && lanCfg.code) {
        void syncWithLanServer(lanCfg.url, lanCfg.code, settings, lanCfg.pin)
          .then((res) => applyRemoteSyncResult(res.appliedData))
          .catch(() => {})
      }
    }, 2500)
    return () => window.clearTimeout(timer)
  }, [
    monthData.updatedAt,
    notesStore.pages,
    timerStore.sessions,
    goalsTasksStore.tasks,
    goalsTasksStore.goals,
    remindersStore.updatedAt,
    playlistsStore,
    settings,
    authUser,
    migrationPending,
    buildCurrentLocalSnapshot,
    applyRemoteSyncResult,
  ])

  // Apply theme, accent palette & reduced-motion attributes on document root
  useEffect(() => {
    const root = document.documentElement
    if (isPremium) {
      const effective = resolveEffectivePremiumTheme(premiumPrefs.premiumTheme)
      root.setAttribute('data-theme', effective === 'ivory' ? 'light' : 'dark')
      root.setAttribute('data-premium-theme', effective)
      root.setAttribute('data-density', premiumPrefs.density)
      root.setAttribute('data-font-size', premiumPrefs.fontSize)
      root.setAttribute('data-animation', premiumPrefs.animationLevel)
      root.setAttribute(
        'data-reduced-motion',
        premiumPrefs.animationLevel === 'off' ? 'true' : 'false',
      )
      const accentSpec =
        PREMIUM_ACCENTS[premiumPrefs.premiumAccent] ?? PREMIUM_ACCENTS.champagne
      const tokens = effective === 'ivory' ? accentSpec.ivory : accentSpec.obsidian
      root.style.setProperty('--accent-primary', tokens.accent)
      root.style.setProperty('--accent-hover', tokens.accentHover)
      root.style.setProperty('--accent-soft', tokens.accentSoft)
      root.style.setProperty('--accent-text', tokens.accentText)
      root.style.setProperty('--accent-border', tokens.accentBorder)
      if (getPlatformCapabilities().isAndroid) {
        void MugenDevice.setSystemBarsAppearance({
          darkContent: effective === 'ivory',
        }).catch(() => {})
      }
      return
    }
    root.setAttribute('data-theme', resolvedTheme)
    root.setAttribute(
      'data-reduced-motion',
      settings.animationsEnabled ? 'false' : 'true',
    )
    const palette = ACCENT_PALETTES[settings.accentPalette] ?? ACCENT_PALETTES['rose-berry']
    root.style.setProperty(
      '--header-strip',
      resolvedTheme === 'dark' ? palette.headerDark : palette.headerLight,
    )
    root.style.setProperty(
      '--header-strip-text',
      resolvedTheme === 'dark' ? palette.headerTextDark : palette.headerTextLight,
    )
    root.style.setProperty('--accent-primary', palette.primaryAccent)
  }, [
    resolvedTheme,
    settings.accentPalette,
    settings.animationsEnabled,
    premiumPrefs.premiumTheme,
    premiumPrefs.premiumAccent,
    premiumPrefs.density,
    premiumPrefs.fontSize,
    premiumPrefs.animationLevel,
  ])

  // Premium Command Palette (Ctrl/Cmd+K) & numeric tab shortcuts
  useEffect(() => {
    if (!isPremium) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen((v) => !v)
        return
      }
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }
      const tabMap: Record<string, AppTabId> = {
        '1': 'home',
        '2': 'habits',
        '3': 'goals',
        '4': 'reminders',
        '5': 'notes',
        '6': 'timer',
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && tabMap[e.key]) {
        setActiveTab(tabMap[e.key])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Android hardware back button & Share Target consumption
  useEffect(() => {
    const caps = getPlatformCapabilities()
    if (!caps.isAndroid) return

    void MugenDevice.consumeSharedText()
      .then((res) => {
        if (res?.text) {
          pushToast(`Shared text captured: "${res.text.slice(0, 48)}"`)
        }
      })
      .catch(() => {})

    const backPromise = CapApp.addListener('backButton', () => {
      if (commandPaletteOpen) {
        setCommandPaletteOpen(false)
        return
      }
      if (settingsOpen) {
        setSettingsOpen(false)
        return
      }
      if (reportModalOpen) {
        setReportModalOpen(false)
        return
      }
      if (profileOpen) {
        setProfileOpen(false)
        return
      }
      if (syncModalOpen) {
        setSyncModalOpen(false)
        return
      }
      if (activeTab !== 'home') {
        setActiveTab('home')
        return
      }
      void CapApp.exitApp()
    })

    return () => {
      void backPromise.then((h) => h?.remove())
    }
  }, [
    activeTab,
    commandPaletteOpen,
    profileOpen,
    pushToast,
    reportModalOpen,
    settingsOpen,
    syncModalOpen,
  ])

  // Load IndexedDB vision image whenever activeMonthKey changes
  useEffect(() => {
    let active = true
    const key = monthData.visionImageId || activeMonthKey
    getVisionImage(key).then((url) => {
      if (active) setVisionImageUrl(url)
    })
    return () => {
      active = false
    }
  }, [activeMonthKey, monthData.visionImageId])

  // Browser notification reminder ticker
  useEffect(() => {
    if (!settings.reminderEnabled || typeof Notification === 'undefined') return
    const id = window.setInterval(() => {
      const now = new Date()
      const hh = String(now.getHours()).padStart(2, '0')
      const mm = String(now.getMinutes()).padStart(2, '0')
      const dateStr = getTodayParts(now).dateKey
      if (
        `${hh}:${mm}` === settings.reminderTime &&
        lastReminderDateRef.current !== dateStr &&
        Notification.permission === 'granted'
      ) {
        lastReminderDateRef.current = dateStr
        new Notification('MUGEN ∞', {
          body: `Hey ${settings.userName || 'there'}! Time for your daily habit check-in.`,
        })
      }
    }, 25000)
    return () => window.clearInterval(id)
  }, [settings.reminderEnabled, settings.reminderTime, settings.userName])

  // Persist monthData on change
  const commitMonthChange = useCallback(
    (updater: (prev: MonthData) => MonthData, recordUndo = true) => {
      setMonthData((prev) => {
        const next = updater(prev)
        if (recordUndo) {
          setUndoStack((u) => [...u.slice(-39), prev])
          setRedoStack([])
        }
        saveMonthData(next)
        markUserEdited()
        return next
      })
    },
    [],
  )

  const handleUndo = useCallback(() => {
    setUndoStack((u) => {
      if (u.length === 0) return u
      const previous = u[u.length - 1]
      setMonthData((cur) => {
        setRedoStack((r) => [...r, cur])
        saveMonthData(previous)
        return previous
      })
      return u.slice(0, -1)
    })
  }, [])

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r
      const next = r[r.length - 1]
      setMonthData((cur) => {
        setUndoStack((u) => [...u, cur])
        saveMonthData(next)
        return next
      })
      return r.slice(0, -1)
    })
  }, [])

  const handleCreateQuickNote = useCallback(() => {
    const targetNbId = notesStore.notebooks[0]?.id || 'nb-personal'
    const nowIso = new Date().toISOString()
    const newPage: NotePage = {
      id: createNoteId('page'),
      notebookId: targetNbId,
      sectionId: null,
      title: 'Untitled Note',
      emoji: '📝',
      coverColor: '#FBE4EC',
      backgroundStyle: 'plain',
      tags: [],
      pinned: false,
      archived: false,
      deletedAt: null,
      linkedHabitId: null,
      journalDate: null,
      blocks: [createEmptyBlock('paragraph', '')],
      order: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    updateNotesStore((prev) => ({
      ...prev,
      activePageId: newPage.id,
      pages: [newPage, ...prev.pages],
    }))
    setActiveTab('notes')
    pushToast('New note created')
  }, [notesStore.notebooks, updateNotesStore, pushToast])

  const linkedNotesByHabit = useMemo(() => {
    const map: Record<string, NotePage[]> = {}
    for (const p of notesStore.pages) {
      if (!p.deletedAt && !p.archived && p.linkedHabitId) {
        ;(map[p.linkedHabitId] ||= []).push(p)
      }
    }
    return map
  }, [notesStore.pages])

  const recentNotePages = useMemo(
    () =>
      [...notesStore.pages]
        .filter((p) => !p.deletedAt && !p.archived)
        .sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        ),
    [notesStore.pages],
  )

  const timerClock = useMemo(
    () => computeTimerClock(timerStore.active, timerClockNowMs),
    [timerStore.active, timerClockNowMs],
  )

  const timerAnalytics = useMemo(
    () =>
      computeTimerAnalytics(
        timerStore.sessions,
        timerStore.categories,
        timerStore.settings,
      ),
    [timerStore.sessions, timerStore.categories, timerStore.settings],
  )

  const goalProgressMap = useMemo(
    () =>
      computeGoalProgressMap(
        goalsTasksStore.goals,
        goalsTasksStore.tasks,
        timerStore.sessions,
        monthData,
      ),
    [goalsTasksStore.goals, goalsTasksStore.tasks, timerStore.sessions, monthData],
  )

  const goalsTasksAnalytics = useMemo(
    () => computeGoalsTasksAnalytics(goalsTasksStore, timerStore, goalProgressMap),
    [goalsTasksStore, timerStore, goalProgressMap],
  )

  const remindersAnalytics = useMemo(
    () => computeRemindersAnalytics(remindersStore, nowMs),
    [remindersStore, nowMs],
  )

  const handleCompleteReminderById = useCallback(
    (reminderId: string) => {
      soundEngine.stopReminderAlarm()
      void window.desktop?.stopHiddenAudio()
      void window.desktop?.closeCriticalAlarmWindow()
      const nowIso = new Date().toISOString()
      const target = remindersStoreRef.current.reminders.find((r) => r.id === reminderId)
      if (!target) return
      const spawned = spawnNextReminderOccurrence(target, createRemId('rem'), nowIso)
      updateRemindersStore((prev) => ({
        ...prev,
        reminders: [
          ...(spawned ? [spawned] : []),
          ...prev.reminders.map((r) =>
            r.id === reminderId
              ? {
                  ...r,
                  status: 'completed' as const,
                  completedAt: nowIso,
                  completedOnTime: true,
                  snoozedUntilIso: null,
                  updatedAt: nowIso,
                }
              : r,
          ),
        ],
        gamification: {
          ...prev.gamification,
          xp: prev.gamification.xp + 25,
          currentOnTimeStreak: prev.gamification.currentOnTimeStreak + 1,
          bestOnTimeStreak: Math.max(
            prev.gamification.bestOnTimeStreak,
            prev.gamification.currentOnTimeStreak + 1,
          ),
        },
        updatedAt: nowIso,
      }))
      setActiveAlarm((cur) => (cur?.reminder.id === reminderId ? null : cur))
      pushToast(`Completed "${target.title}" 🎉`)
    },
    [updateRemindersStore, pushToast],
  )

  const handleSnoozeReminderById = useCallback(
    (reminderId: string, minutes?: number) => {
      soundEngine.stopReminderAlarm()
      void window.desktop?.stopHiddenAudio()
      void window.desktop?.closeCriticalAlarmWindow()
      const mins = minutes ?? remindersStoreRef.current.settings.defaultSnoozeMinutes ?? 10
      const untilIso = new Date(Date.now() + mins * 60_000).toISOString()
      const nowIso = new Date().toISOString()
      updateRemindersStore((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === reminderId
            ? { ...r, snoozedUntilIso: untilIso, updatedAt: nowIso }
            : r,
        ),
        updatedAt: nowIso,
      }))
      setActiveAlarm((cur) => (cur?.reminder.id === reminderId ? null : cur))
      pushToast(`Snoozed for ${mins >= 1440 ? '1 day' : `${mins}m`} 💤`)
    },
    [updateRemindersStore, pushToast],
  )

  const handleSkipReminderById = useCallback(
    (reminderId: string) => {
      soundEngine.stopReminderAlarm()
      const nowIso = new Date().toISOString()
      const target = remindersStoreRef.current.reminders.find((r) => r.id === reminderId)
      if (!target) return
      const spawned = spawnNextReminderOccurrence(target, createRemId('rem'), nowIso)
      updateRemindersStore((prev) => ({
        ...prev,
        reminders: [
          ...(spawned ? [spawned] : []),
          ...prev.reminders.map((r) =>
            r.id === reminderId ? { ...r, status: 'skipped' as const, updatedAt: nowIso } : r,
          ),
        ],
        updatedAt: nowIso,
      }))
      setActiveAlarm((cur) => (cur?.reminder.id === reminderId ? null : cur))
      pushToast(`Skipped "${target.title}"`)
    },
    [updateRemindersStore, pushToast],
  )

  const handleStartFocusReminder = useCallback(
    (rem: ReminderItem) => {
      const now = Date.now()
      setTimerClockNowMs(now)
      updateTimerStore((prev) => ({
        ...prev,
        active: {
          ...createIdleActiveTimer('pomodoro', prev.settings, prev.active),
          status: 'running',
          startedAtMs: now,
          sessionOriginMs: now,
          taskLabel: rem.title,
          linkedTaskId: rem.linkedTaskId ?? null,
          linkedGoalId: rem.linkedGoalId ?? null,
          linkedHabitId: rem.linkedHabitId ?? null,
        },
      }))
      setActiveTab('timer')
      pushToast(`Started Focus on "${rem.title}" ⏱️`)
    },
    [updateTimerStore, pushToast],
  )

  const triggerReminderEvent = useCallback(
    (
      ev: ScheduledAlertEvent,
      rem: ReminderItem,
      missedWhileAsleep = false,
    ) => {
      const store = remindersStoreRef.current
      const s = store.settings
      if (isInQuietHours(Date.now(), s) && !ev.overrideQuietHours) {
        return
      }
      const cat = store.categories.find((c) => c.id === rem.categoryId)
      const prioRule = s.prioritySounds[rem.priority]

      if (!s.muted && notificationService.platform !== 'electron') {
        const ringUntil =
          rem.ringMode === 'until_dismissed' ||
          (rem.ringMode !== 'once' && Boolean(prioRule?.ringUntilDismissed)) ||
          s.ringUntilDismissed
        const repeatCount =
          rem.ringMode === 'once'
            ? 1
            : rem.ringCount ?? prioRule?.repeatCount ?? s.repeatCount
        soundEngine.playReminderAlarm(ev.soundId, {
          volume: s.volume,
          toneShift: s.toneShift,
          repeatCount,
          ringUntilDismissed: ringUntil,
          ringDurationSec: s.ringDurationSec,
          gentleWakeFadeIn: s.gentleWakeFadeIn,
          customSounds: store.customSounds,
          escalationStep: ev.escalationStep,
          escalationVolumeStep: s.escalationVolumeStep,
        })
        if (s.ttsEnabled) {
          soundEngine.speakReminder(`Reminder: ${rem.title}`, s.volume)
        }
      }
      if (s.vibrationEnabled) {
        soundEngine.vibrate(
          rem.priority === 'critical' ? [250, 120, 250, 120, 400] : [180, 80, 180],
        )
      }
      void notificationService.fireAlertNow(ev, rem, cat, s, store.customSounds, {
        missedWhileAsleep,
      })
      setActiveAlarm({ event: ev, reminder: rem, missedWhileAsleep })
    },
    [],
  )

  const evaluateReminderSchedule = useCallback(() => {
    const store = remindersStoreRef.current
    const now = Date.now()
    const { dueNow, missedWhileAsleep, upcoming } = computeScheduledAlerts(
      store.reminders,
      store.settings,
      store.categories,
      now,
    )
    void notificationService.syncUpcomingSchedule(upcoming, store.settings)

    for (const ev of missedWhileAsleep) {
      markAlertFired(ev.uid, now)
      const rem = store.reminders.find((r) => r.id === ev.reminderId)
      if (rem) triggerReminderEvent(ev, rem, true)
    }
    for (const ev of dueNow) {
      markAlertFired(ev.uid, now)
      const rem = store.reminders.find((r) => r.id === ev.reminderId)
      if (rem) triggerReminderEvent(ev, rem, false)
    }
  }, [triggerReminderEvent])

  const handleTestAlarmIn10s = useCallback(() => {
    const targetMs = Date.now() + 10_000
    const targetDt = new Date(targetMs)
    const todayP = getTodayParts(targetDt)
    const hh = String(targetDt.getHours()).padStart(2, '0')
    const mm = String(targetDt.getMinutes()).padStart(2, '0')
    const nowIso = new Date().toISOString()
    const testRem: ReminderItem = {
      id: createRemId('rem-test'),
      title: 'Test Alarm (10s check)',
      description: 'Verifying audio, notification, and lock-screen delivery',
      categoryId: 'custom',
      dueDate: todayP.dateKey,
      dueTime: `${hh}:${mm}`,
      allDay: false,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      priority: 'critical',
      tags: ['test'],
      attachments: [],
      recurrence: { kind: 'none', interval: 1 },
      alerts: makeAlertStages([0]),
      metadata: {},
      checklist: [],
      notes: '',
      paymentHistory: [],
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    updateRemindersStore((prev) => ({
      ...prev,
      reminders: [testRem, ...prev.reminders],
      updatedAt: nowIso,
    }))
    // Also schedule an exact 10s in-memory trigger for sub-minute accuracy in web/desktop
    window.setTimeout(() => {
      const uid = `${testRem.id}::test-10s`
      markAlertFired(uid, Date.now())
      triggerReminderEvent(
        {
          uid,
          numericId: Math.floor(Math.random() * 1_000_000) + 1000,
          reminderId: testRem.id,
          stageId: 'exact',
          stageLabel: '10-second test',
          scheduledAtMs: targetMs,
          dueAtMs: targetMs,
          priority: 'critical',
          soundId: remindersStoreRef.current.settings.defaultSoundId,
          categoryId: 'custom',
          title: testRem.title,
          body: testRem.description,
          isSnooze: false,
          isEscalation: false,
          escalationStep: 0,
          overrideQuietHours: true,
        },
        testRem,
        false,
      )
    }, 10_000)
    pushToast('Test alarm armed! Will ring in 10 seconds ⏱️')
  }, [updateRemindersStore, triggerReminderEvent, pushToast])

  const handleTestEverythingNow = useCallback(() => {
    void soundEngine.unlockAudio()
    const store = remindersStoreRef.current
    const sampleRem =
      store.reminders.find((r) => !r.deletedAt && r.status === 'active') ??
      store.reminders[0]
    if (!sampleRem) return
    const now = Date.now()
    triggerReminderEvent(
      {
        uid: `test-now-${now}`,
        numericId: 999111,
        reminderId: sampleRem.id,
        stageId: 'test-now',
        stageLabel: 'Instant System Check',
        scheduledAtMs: now,
        dueAtMs: now,
        priority: sampleRem.priority,
        soundId: store.settings.defaultSoundId,
        categoryId: sampleRem.categoryId,
        title: `Test: ${sampleRem.title}`,
        body: 'Sound + OS Notification + Alarm Modal check',
        isSnooze: false,
        isEscalation: false,
        escalationStep: 0,
        overrideQuietHours: true,
      },
      sampleRem,
      false,
    )
  }, [triggerReminderEvent])

  // Unlock Web Audio on first user gesture
  useEffect(() => {
    const unlock = () => {
      void soundEngine.unlockAudio()
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  // Initialize platform notification adapter, Capacitor resume, and Electron desktop listeners
  useEffect(() => {
    void notificationService.init((payload) => {
      if (payload.action === 'done') {
        handleCompleteReminderById(payload.reminderId)
      } else if (payload.action === 'snooze') {
        handleSnoozeReminderById(payload.reminderId, payload.snoozeMinutes)
      } else if (payload.action === 'open') {
        setActiveTab('reminders')
        setExtSelectedReminderId(payload.reminderId)
      }
    })

    const capHandlePromise = CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        evaluateReminderSchedule()
      }
    }).catch(() => null)

    const unsubDesktopAct = window.desktop?.onAction((ev) => {
      if (ev.action === 'quick-add-reminder') {
        setActiveTab('reminders')
        setExtNewReminderOpen(true)
      } else if (ev.action === 'mute-toggle') {
        updateRemindersStore((prev) => ({
          ...prev,
          settings: { ...prev.settings, muted: !prev.settings.muted },
          updatedAt: new Date().toISOString(),
        }))
      } else if (ev.action === 'toggle-timer') {
        setTimerClockNowMs(Date.now())
        updateTimerStore((prev) => {
          const now = Date.now()
          if (prev.active.status === 'running') {
            const clk = computeTimerClock(prev.active, now)
            return {
              ...prev,
              active: {
                ...prev.active,
                status: 'paused',
                startedAtMs: null,
                accumulatedMs: clk.elapsedSec * 1000,
              },
            }
          }
          return {
            ...prev,
            active: {
              ...prev.active,
              status: 'running',
              startedAtMs: now,
              sessionOriginMs: prev.active.sessionOriginMs ?? now,
            },
          }
        })
      }
    })

    const unsubDeepLink = window.desktop?.onDeepLink((url) => {
      const m = url.match(/reminder\/([^/?#]+)/i)
      if (m?.[1]) {
        setActiveTab('reminders')
        setExtSelectedReminderId(decodeURIComponent(m[1]))
      }
    })

    const unsubResume = window.desktop?.onSystemResume(() => {
      evaluateReminderSchedule()
    })

    const unsubMini = window.desktop?.onMiniTimerCommand((cmd) => {
      if (cmd === 'toggle') {
        const now = Date.now()
        setTimerClockNowMs(now)
        updateTimerStore((prev) => {
          if (prev.active.status === 'running') {
            const clk = computeTimerClock(prev.active, now)
            return {
              ...prev,
              active: {
                ...prev.active,
                status: 'paused',
                startedAtMs: null,
                accumulatedMs: clk.elapsedSec * 1000,
              },
            }
          }
          return {
            ...prev,
            active: {
              ...prev.active,
              status: 'running',
              startedAtMs: now,
              sessionOriginMs: prev.active.sessionOriginMs ?? now,
            },
          }
        })
      }
    })

    const unsubUpdate = window.desktop?.onUpdateState((st) => {
      if (st.status === 'downloaded') {
        setDesktopUpdateReady({ version: st.version, message: st.message })
      }
    })

    return () => {
      notificationService.dispose()
      void capHandlePromise.then((h) => h?.remove())
      unsubDesktopAct?.()
      unsubDeepLink?.()
      unsubResume?.()
      unsubMini?.()
      unsubUpdate?.()
    }
  }, [
    evaluateReminderSchedule,
    handleCompleteReminderById,
    handleSnoozeReminderById,
    updateRemindersStore,
    updateTimerStore,
  ])

  // Keep rolling OS schedule, overdue badge, and Electron mini-timer synced
  useEffect(() => {
    evaluateReminderSchedule()
    const nextActive = remindersStore.reminders
      .filter((r) => !r.deletedAt && !r.archived && r.status === 'active')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
    notificationService.updateBadge(
      remindersAnalytics.overdueCount,
      nextActive ? { title: nextActive.title, dueText: `${nextActive.dueDate} ${nextActive.dueTime ?? ''}`.trim() } : null,
      {
        timerRunning: timerStore.active.status === 'running',
        timerText: formatClockSeconds(
          timerStore.active.mode === 'stopwatch'
            ? timerClock.elapsedSec
            : timerClock.remainingSec,
        ),
        muted: remindersStore.settings.muted,
      },
    )
  }, [
    remindersStore,
    remindersAnalytics.overdueCount,
    evaluateReminderSchedule,
    timerStore.active.status,
    timerStore.active.mode,
    timerClock.elapsedSec,
    timerClock.remainingSec,
  ])

  useEffect(() => {
    void window.desktop?.syncMiniTimerState({
      status: timerStore.active.status,
      timeText: formatClockSeconds(
        timerStore.active.mode === 'stopwatch'
          ? timerClock.elapsedSec
          : timerClock.remainingSec,
      ),
      taskLabel: timerStore.active.taskLabel || 'Focus Timer',
      mode: timerStore.active.mode,
    })
  }, [
    timerStore.active.status,
    timerStore.active.mode,
    timerStore.active.taskLabel,
    timerClock.elapsedSec,
    timerClock.remainingSec,
  ])

  // 5s background-safe scheduler loop + tab visibility wake catch-up
  useEffect(() => {
    const id = window.setInterval(evaluateReminderSchedule, 5000)
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        evaluateReminderSchedule()
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [evaluateReminderSchedule])

  const handleStartFocusTask = useCallback(
    (task: TaskItem) => {
      const now = Date.now()
      setTimerClockNowMs(now)
      updateTimerStore((prev) => ({
        ...prev,
        active: {
          ...createIdleActiveTimer('pomodoro', prev.settings, prev.active),
          status: 'running',
          startedAtMs: now,
          sessionOriginMs: now,
          taskLabel: task.title,
          linkedTaskId: task.id,
          linkedGoalId: task.goalId ?? null,
          linkedHabitId: task.linkedHabitId ?? null,
        },
      }))
      setActiveTab('timer')
      pushToast(`Started Focus on "${task.title}" ⏱️`)
    },
    [updateTimerStore, pushToast],
  )

  const handleStartFocusGoal = useCallback(
    (goal: GoalItem) => {
      const now = Date.now()
      setTimerClockNowMs(now)
      updateTimerStore((prev) => ({
        ...prev,
        active: {
          ...createIdleActiveTimer('pomodoro', prev.settings, prev.active),
          status: 'running',
          startedAtMs: now,
          sessionOriginMs: now,
          taskLabel: goal.title,
          linkedTaskId: null,
          linkedGoalId: goal.id,
          categoryId: goal.focusCategoryId ?? prev.active.categoryId,
          linkedHabitId: goal.linkedHabitId ?? null,
        },
      }))
      setActiveTab('timer')
      pushToast(`Focused on Goal "${goal.title}" 🎯`)
    },
    [updateTimerStore, pushToast],
  )

  const handleCreateLinkedNoteForGt = useCallback(
    (title: string): string => {
      const nbId = notesStore.notebooks[0]?.id || 'nb-personal'
      const nowIso = new Date().toISOString()
      const pg: NotePage = {
        id: createNoteId('page'),
        notebookId: nbId,
        sectionId: null,
        title,
        emoji: '📌',
        coverColor: '#FBE4EC',
        backgroundStyle: 'plain',
        tags: ['linked'],
        pinned: false,
        archived: false,
        deletedAt: null,
        blocks: [createEmptyBlock('paragraph', '')],
        order: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      updateNotesStore((prev) => ({
        ...prev,
        activePageId: pg.id,
        pages: [pg, ...prev.pages],
      }))
      return pg.id
    },
    [notesStore.notebooks, updateNotesStore],
  )

  const handleSaveReviewNote = useCallback(
    (title: string, markdownBody: string): string => {
      const nbId = notesStore.notebooks[0]?.id || 'nb-personal'
      const nowIso = new Date().toISOString()
      const parsed = markdownToBlocks(`# 📝 ${title}\n\n${markdownBody}`)
      const pg: NotePage = {
        id: createNoteId('page'),
        notebookId: nbId,
        sectionId: null,
        title: `${title} · ${today.dateKey}`,
        emoji: '🌙',
        coverColor: '#9B8AE6',
        backgroundStyle: 'lined',
        tags: ['review', 'reflection'],
        pinned: false,
        archived: false,
        deletedAt: null,
        journalDate: today.dateKey,
        blocks: parsed.blocks,
        order: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      }
      updateNotesStore((prev) => ({
        ...prev,
        activePageId: pg.id,
        pages: [pg, ...prev.pages],
      }))
      return pg.id
    },
    [notesStore.notebooks, today.dateKey, updateNotesStore],
  )

  // Keyboard shortcuts for Undo / Redo + Workspace (Ctrl+K, ?, Space, N, G, E, Delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setGlobalSearchOpen((v) => !v)
        return
      }
      if (e.key === 'Escape') {
        setGlobalSearchOpen(false)
        setShortcutsOpen(false)
        if (activeAlarm) {
          soundEngine.stopReminderAlarm()
          setActiveAlarm(null)
        }
        return
      }

      if (activeAlarm) {
        if (e.key === 'Enter') {
          e.preventDefault()
          handleCompleteReminderById(activeAlarm.reminder.id)
          return
        }
        if (e.key.toLowerCase() === 's') {
          e.preventDefault()
          handleSnoozeReminderById(activeAlarm.reminder.id)
          return
        }
      }

      const target = e.target as HTMLElement | null
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      if (isInput) return

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) handleRedo()
        else handleUndo()
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        handleRedo()
      } else if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault()
        setShortcutsOpen((v) => !v)
      } else if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        setActiveTab('reminders')
        setExtNewReminderOpen(true)
      } else if (e.key.toLowerCase() === 'g' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        setActiveTab('goals')
        setExtGoalModalOpen(true)
      } else if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault()
        if (activeTab === 'goals') {
          setExtTaskModal({ open: true, task: null })
        } else {
          handleCreateQuickNote()
        }
      } else if (e.key.toLowerCase() === 'e' && activeTab === 'goals' && selectedTaskId) {
        const found = goalsTasksStore.tasks.find((t) => t.id === selectedTaskId && !t.deletedAt)
        if (found) {
          e.preventDefault()
          setExtTaskModal({ open: true, task: found })
        }
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && activeTab === 'goals' && selectedTaskId) {
        const snap = goalsTasksStore.tasks
        const nowIso = new Date().toISOString()
        e.preventDefault()
        updateGoalsTasksStore((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === selectedTaskId ? { ...t, deletedAt: nowIso, updatedAt: nowIso } : t,
          ),
        }))
        setSelectedTaskId(null)
        pushToast('Task deleted', () =>
          updateGoalsTasksStore((prev) => ({ ...prev, tasks: snap })),
        )
      } else if (e.code === 'Space' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (activeTab === 'goals' && selectedTaskId) {
          const found = goalsTasksStore.tasks.find((t) => t.id === selectedTaskId && !t.deletedAt)
          if (found) {
            e.preventDefault()
            handleStartFocusTask(found)
          }
        } else if (activeTab === 'timer' || activeTab === 'home') {
          e.preventDefault()
          const now = Date.now()
          setTimerClockNowMs(now)
          updateTimerStore((prev) => {
            if (prev.active.status === 'running') {
              const clk = computeTimerClock(prev.active, now)
              return {
                ...prev,
                active: {
                  ...prev.active,
                  status: 'paused',
                  startedAtMs: null,
                  accumulatedMs: clk.elapsedSec * 1000,
                },
              }
            }
            return {
              ...prev,
              active: {
                ...prev.active,
                status: 'running',
                startedAtMs: now,
                sessionOriginMs: prev.active.sessionOriginMs ?? now,
              },
            }
          })
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    handleUndo,
    handleRedo,
    handleCreateQuickNote,
    handleStartFocusTask,
    activeTab,
    activeAlarm,
    selectedTaskId,
    goalsTasksStore.tasks,
    updateGoalsTasksStore,
    updateTimerStore,
    handleCompleteReminderById,
    handleSnoozeReminderById,
    pushToast,
  ])

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      saveSettings(next)
      if (patch.reminderEnabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {})
      }
      return next
    })
  }, [])

  const switchMonth = useCallback(
    (nextKey: string) => {
      const existing = loadMonthData(nextKey)
      setUndoStack([])
      setRedoStack([])
      setCopyBannerDismissed(false)
      setActiveMonthKey(nextKey)
      setFocusedDay(1)
      if (existing) {
        setMonthData(existing)
      } else {
        const blank = createBlankMonthData(nextKey)
        saveMonthData(blank)
        setMonthData(blank)
      }
    },
    [],
  )

  const prevMonthKey = getPreviousMonthKey(activeMonthKey)
  const prevMonthData = useMemo(
    () => loadMonthData(prevMonthKey),
    [prevMonthKey],
  )

  // Calendar & Memoized Stats
  const { year, month } = parseMonthKey(activeMonthKey)
  const daysInMonth = getDaysInMonth(year, month)
  const isCurrentMonth = activeMonthKey === today.monthKey

  const syncWeatherForActiveLocation = useCallback(
    async (overwriteExisting: boolean, locOverride?: SavedLocation | null) => {
      const targetLoc = locOverride ?? activeLocation
      if (!targetLoc) return
      setWeatherLoading(true)
      setWeatherError(null)
      try {
        const summary = await fetchWeatherForLocationMonth(targetLoc, year, month)
        setLiveWeather(summary)
        if (settings.autoFillWeather || overwriteExisting) {
          setMonthData((prev) => {
            const nextMeta = { ...prev.dayMeta }
            let changed = false
            for (const [dayKeyStr, weatherId] of Object.entries(
              summary.dailyWeatherMap,
            )) {
              const dayNum = Number(dayKeyStr)
              const existing = nextMeta[dayNum]?.weather
              if (overwriteExisting || !existing || (isCurrentMonth && dayNum === today.day)) {
                if (existing !== weatherId) {
                  nextMeta[dayNum] = { ...(nextMeta[dayNum] ?? {}), weather: weatherId }
                  changed = true
                }
              }
            }
            if (!changed) return prev
            const updated: MonthData = { ...prev, dayMeta: nextMeta }
            saveMonthData(updated)
            return updated
          })
        }
      } catch (err) {
        setWeatherError(
          err instanceof Error ? err.message : 'Could not fetch live weather.',
        )
      } finally {
        setWeatherLoading(false)
      }
    },
    [activeLocation, year, month, settings.autoFillWeather, isCurrentMonth, today.day],
  )

  useEffect(() => {
    if (!settings.internetSyncEnabled || !activeLocation) return
    const timer = window.setTimeout(() => {
      void syncWeatherForActiveLocation(false)
    }, 0)
    return () => window.clearTimeout(timer)
  }, [settings.internetSyncEnabled, activeLocation, syncWeatherForActiveLocation])

  const weeks = useMemo(
    () => getMonthWeeks(year, month, settings.weekStart),
    [year, month, settings.weekStart],
  )

  const dailyStats = useMemo(
    () => computeDailyOverview(monthData.dailyHabits, monthData.entries, year, month, weeks),
    [monthData.dailyHabits, monthData.entries, year, month, weeks],
  )

  const weeklyStats = useMemo(
    () => computeWeeklySectionStats(monthData.weeklyColumns, dailyStats.expectedPacePct),
    [monthData.weeklyColumns, dailyStats.expectedPacePct],
  )

  const monthlyStats = useMemo(
    () => computeMonthlySectionStats(monthData.monthlyGoals, dailyStats.expectedPacePct),
    [monthData.monthlyGoals, dailyStats.expectedPacePct],
  )

  const mwsStats = useMemo(
    () => computeMoodWeatherSleepStats(monthData.dayMeta, daysInMonth),
    [monthData.dayMeta, daysInMonth],
  )

  const autoInsights = useMemo(
    () => computeAutoInsights(monthData, dailyStats),
    [monthData, dailyStats],
  )

  const gamification = useMemo(
    () => computeGamification(dailyStats, weeklyStats, monthlyStats, mwsStats),
    [dailyStats, weeklyStats, monthlyStats, mwsStats],
  )

  const lifetimeStats = useMemo(() => {
    const stored = loadAllMonths()
    stored[activeMonthKey] = monthData
    return computeLifetimeProfileStats(stored, settings.weekStart, new Date(nowMs))
  }, [activeMonthKey, monthData, settings.weekStart, nowMs])

  const prevMonthPct = useMemo(() => {
    if (!prevMonthData) return null
    const p = parseMonthKey(prevMonthData.monthKey)
    const pWeeks = getMonthWeeks(p.year, p.month, settings.weekStart)
    return computeDailyOverview(
      prevMonthData.dailyHabits,
      prevMonthData.entries,
      p.year,
      p.month,
      pWeeks,
    ).dailyPct
  }, [prevMonthData, settings.weekStart])

  const reviewData = useMemo(
    () =>
      computeMonthlyReview(
        dailyStats,
        weeklyStats,
        monthlyStats,
        mwsStats,
        prevMonthPct,
      ),
    [dailyStats, weeklyStats, monthlyStats, mwsStats, prevMonthPct],
  )

  // Detect milestone & 100% day celebrations
  const checkCelebrations = useCallback(
    (nextData: MonthData, affectedDay?: number) => {
      if (!settings.animationsEnabled) return
      const nextDaily = computeDailyOverview(
        nextData.dailyHabits,
        nextData.entries,
        year,
        month,
        weeks,
      )
      for (const milestone of [100, 75, 50]) {
        if (nextDaily.dailyPct >= milestone && lastMilestoneRef.current < milestone) {
          lastMilestoneRef.current = milestone
          setCelebration({
            message: `Milestone unlocked: ${milestone}% monthly completion!`,
            confetti: true,
          })
          return
        }
      }
      if (affectedDay) {
        const dayStat = nextDaily.dayStats[affectedDay - 1]
        if (dayStat && dayStat.possibleCount > 0 && dayStat.pct === 100 && dayStat.doneCount > 0) {
          setCelebration({
            message: `Day ${affectedDay} hit 100%! Sprout grew into a tree!`,
            confetti: false,
          })
        }
      }
    },
    [settings.animationsEnabled, year, month, weeks],
  )

  // Handlers
  const handleSetCell = useCallback(
    (habitId: string, day: number, status: CellStatus, recordUndo = true) => {
      commitMonthChange((prev) => {
        const habitRow = { ...(prev.entries[habitId] ?? {}) }
        if (status === 'empty') delete habitRow[day]
        else habitRow[day] = status
        const next: MonthData = {
          ...prev,
          entries: { ...prev.entries, [habitId]: habitRow },
        }
        if (status === 'done') checkCelebrations(next, day)
        return next
      }, recordUndo)
    },
    [commitMonthChange, checkCelebrations],
  )

  // Complete a finished or skipped focus timer session cleanly
  const finalizeTimerSession = useCallback(
    (options: { completedNaturally: boolean; skipped?: boolean; endMs?: number }) => {
      const snap = timerStoreRef.current
      const endMs = options.endMs ?? Date.now()
      const sessionKey = `${snap.active.startedAtMs ?? 'idle'}-${snap.active.mode}-${snap.active.accumulatedMs}`
      if (options.completedNaturally && completedSessionKeyRef.current === sessionKey) {
        return
      }
      if (options.completedNaturally) {
        completedSessionKeyRef.current = sessionKey
      }

      const clk = computeTimerClock(snap.active, endMs)
      const isFocusKind =
        snap.active.mode === 'pomodoro' ||
        snap.active.mode === 'deepFocus' ||
        snap.active.mode === 'custom' ||
        snap.active.mode === 'stopwatch'
      const durationSec = options.completedNaturally
        ? snap.active.plannedSec
        : clk.elapsedSec

      const shouldRecordSession =
        isFocusKind && (options.completedNaturally || durationSec >= 60)

      if (options.completedNaturally) {
        soundEngine.playAlert(snap.settings.soundId, snap.settings.soundVolume)
        setTimerCelebrating(true)
        window.setTimeout(() => setTimerCelebrating(false), 3500)
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('Focus Timer Complete! ✨', {
              body:
                snap.active.mode === 'shortBreak' || snap.active.mode === 'longBreak'
                  ? 'Break finished — ready for your next focus sprint!'
                  : `${Math.round(durationSec / 60)}m focus session completed!`,
            })
          } catch {
            // ignore notification error in headless/mobile environments
          }
        }
      }

      if (
        shouldRecordSession &&
        snap.active.linkedTaskId &&
        isFocusKind
      ) {
        const taskId = snap.active.linkedTaskId
        const addMin = Math.max(1, Math.round(durationSec / 60))
        updateGoalsTasksStore((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  completedPomodoros:
                    t.completedPomodoros + (options.completedNaturally ? 1 : 0),
                  focusMinutesLogged: (t.focusMinutesLogged || 0) + addMin,
                  updatedAt: new Date().toISOString(),
                }
              : t,
          ),
        }))
        if (options.completedNaturally) {
          setPostSessionTaskPrompt({
            taskId,
            taskTitle: snap.active.taskLabel || 'Focus Task',
          })
        }
      }

      if (
        shouldRecordSession &&
        options.completedNaturally &&
        snap.active.linkedHabitId &&
        snap.settings.autoCheckLinkedHabit
      ) {
        handleSetCell(snap.active.linkedHabitId, today.day, 'done', true)
        pushToast('Focus finished & linked habit checked off! ✅')
      } else if (options.completedNaturally) {
        pushToast(
          isFocusKind ? 'Focus session complete! 🎉' : 'Break over — back to focus!',
        )
      }

      updateTimerStore((prev) => {
        const startMs = prev.active.sessionOriginMs ?? endMs - durationSec * 1000
        const nextSessions: FocusSessionRecord[] = shouldRecordSession
          ? [
              {
                id: `fs-${endMs}`,
                dateKey: new Date(endMs).toISOString().slice(0, 10),
                startedAtIso: new Date(startMs).toISOString(),
                endedAtIso: new Date(endMs).toISOString(),
                durationSec,
                plannedSec:
                  prev.active.mode === 'stopwatch'
                    ? durationSec
                    : prev.active.plannedSec,
                mode: prev.active.mode,
                categoryId: prev.active.categoryId,
                taskLabel: prev.active.taskLabel.trim() || 'Focus Sprint',
                linkedHabitId: prev.active.linkedHabitId,
                linkedTaskId: prev.active.linkedTaskId ?? null,
                linkedGoalId: prev.active.linkedGoalId ?? null,
                completed: options.completedNaturally,
              },
              ...prev.sessions,
            ]
          : prev.sessions

        let nextMode: TimerMode = 'pomodoro'
        let nextCycleCount = prev.active.cycleCount
        if (prev.active.mode === 'pomodoro') {
          nextCycleCount += options.completedNaturally ? 1 : 0
          nextMode =
            nextCycleCount > 0 && nextCycleCount >= prev.settings.sessionsBeforeLongBreak
              ? 'longBreak'
              : 'shortBreak'
        } else if (prev.active.mode === 'shortBreak') {
          nextMode = 'pomodoro'
        } else if (prev.active.mode === 'longBreak') {
          nextMode = 'pomodoro'
          if (options.completedNaturally) nextCycleCount = 0
        } else {
          nextMode = prev.active.mode
        }

        const shouldAutoStart =
          options.completedNaturally &&
          (nextMode === 'shortBreak' || nextMode === 'longBreak'
            ? prev.settings.autoStartBreaks
            : prev.settings.autoStartNextSession)

        const nextIdle = createIdleActiveTimer(nextMode, prev.settings, {
          ...prev.active,
          cycleCount: nextCycleCount,
        })

        return {
          ...prev,
          sessions: nextSessions,
          active: shouldAutoStart
            ? {
                ...nextIdle,
                status: 'running',
                startedAtMs: endMs,
                sessionOriginMs: endMs,
              }
            : nextIdle,
        }
      })
      setTimerClockNowMs(endMs)
    },
    [handleSetCell, pushToast, today.day, updateGoalsTasksStore, updateTimerStore],
  )

  // Background-safe timestamp ticker & tab visibility catch-up
  useEffect(() => {
    if (timerStore.active.status !== 'running') return
    const checkTick = () => {
      const now = Date.now()
      setTimerClockNowMs(now)
      const cur = timerStoreRef.current
      if (cur.active.status === 'running' && cur.active.mode !== 'stopwatch') {
        const clk = computeTimerClock(cur.active, now)
        if (clk.isFinished) {
          finalizeTimerSession({ completedNaturally: true, endMs: now })
        }
      }
    }
    checkTick()
    const id = window.setInterval(checkTick, 250)
    const onVis = () => {
      if (document.visibilityState === 'visible') checkTick()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [timerStore.active.status, finalizeTimerSession])

  // Web Audio ambient soundscape lifecycle tied to active running timer
  useEffect(() => {
    if (
      timerStore.active.status === 'running' &&
      timerStore.settings.ambientSound !== 'none' &&
      !timerStore.settings.ambientMuted
    ) {
      soundEngine.startAmbient(
        timerStore.settings.ambientSound,
        timerStore.settings.ambientVolume,
        timerStore.settings.ambientMuted,
      )
    } else {
      soundEngine.stopAmbient()
    }
    return () => soundEngine.stopAmbient()
  }, [
    timerStore.active.status,
    timerStore.settings.ambientSound,
    timerStore.settings.ambientVolume,
    timerStore.settings.ambientMuted,
  ])

  // Document title live countdown
  useEffect(() => {
    if (timerStore.active.status === 'running') {
      const sec =
        timerStore.active.mode === 'stopwatch'
          ? timerClock.elapsedSec
          : timerClock.remainingSec
      const modeName =
        timerStore.active.mode === 'shortBreak' || timerStore.active.mode === 'longBreak'
          ? 'Break'
          : 'Focus'
      document.title = `${formatClockSeconds(sec)} ${modeName} · MUGEN`
    } else {
      document.title = 'MUGEN'
    }
  }, [
    timerStore.active.status,
    timerStore.active.mode,
    timerClock.elapsedSec,
    timerClock.remainingSec,
  ])

  const handleTimerStartOrResume = useCallback(() => {
    const now = Date.now()
    setTimerClockNowMs(now)
    completedSessionKeyRef.current = null
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'default'
    ) {
      Notification.requestPermission().catch(() => {})
    }
    updateTimerStore((prev) => ({
      ...prev,
      active: {
        ...prev.active,
        status: 'running',
        startedAtMs: now,
        sessionOriginMs: prev.active.sessionOriginMs ?? now,
      },
    }))
  }, [updateTimerStore])

  const handleTimerPause = useCallback(() => {
    const now = Date.now()
    setTimerClockNowMs(now)
    updateTimerStore((prev) => {
      const clk = computeTimerClock(prev.active, now)
      return {
        ...prev,
        active: {
          ...prev.active,
          status: 'paused',
          startedAtMs: null,
          accumulatedMs: clk.elapsedSec * 1000,
        },
      }
    })
  }, [updateTimerStore])

  const handleTimerReset = useCallback(() => {
    const now = Date.now()
    setTimerClockNowMs(now)
    completedSessionKeyRef.current = null
    updateTimerStore((prev) => ({
      ...prev,
      active: createIdleActiveTimer(prev.active.mode, prev.settings, prev.active),
    }))
  }, [updateTimerStore])

  const handleTimerAdjustMinutes = useCallback(
    (deltaMin: number) => {
      updateTimerStore((prev) => ({
        ...prev,
        active: {
          ...prev.active,
          plannedSec: Math.max(60, prev.active.plannedSec + deltaMin * 60),
        },
      }))
    },
    [updateTimerStore],
  )

  const handleTimerSwitchMode = useCallback(
    (mode: TimerMode) => {
      const now = Date.now()
      setTimerClockNowMs(now)
      completedSessionKeyRef.current = null
      updateTimerStore((prev) => ({
        ...prev,
        active: {
          ...prev.active,
          mode,
          status: 'idle',
          plannedSec: getModeDurationSec(mode, prev.settings),
          startedAtMs: null,
          sessionOriginMs: null,
          accumulatedMs: 0,
        },
      }))
    },
    [updateTimerStore],
  )

  const handleUpdateHabit = useCallback(
    (habitId: string, patch: Partial<DailyHabit>) => {
      commitMonthChange((prev) => ({
        ...prev,
        dailyHabits: prev.dailyHabits.map((h) =>
          h.id === habitId ? { ...h, ...patch } : h,
        ),
      }))
    },
    [commitMonthChange],
  )

  const handleAddHabit = useCallback(() => {
    commitMonthChange((prev) => ({
      ...prev,
      dailyHabits: [
        ...prev.dailyHabits,
        {
          id: `h-${Date.now()}`,
          name: '',
          emoji: '🌱',
          goal: prev.defaultGoalInput || 25,
          habitType: 'build',
        },
      ],
    }))
  }, [commitMonthChange])

  const handleDeleteHabit = useCallback(
    (habitId: string) => {
      commitMonthChange((prev) => {
        const nextEntries = { ...prev.entries }
        delete nextEntries[habitId]
        return {
          ...prev,
          dailyHabits: prev.dailyHabits.filter((h) => h.id !== habitId),
          entries: nextEntries,
        }
      })
    },
    [commitMonthChange],
  )

  const handleReorderHabits = useCallback(
    (fromIndex: number, toIndex: number) => {
      commitMonthChange((prev) => {
        const arr = [...prev.dailyHabits]
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= arr.length ||
          toIndex >= arr.length
        ) {
          return prev
        }
        const [moved] = arr.splice(fromIndex, 1)
        arr.splice(toIndex, 0, moved)
        return { ...prev, dailyHabits: arr }
      })
    },
    [commitMonthChange],
  )

  const handleUpdateDayMeta = useCallback(
    (day: number, patch: Partial<DayMeta>) => {
      commitMonthChange((prev) => ({
        ...prev,
        dayMeta: {
          ...prev.dayMeta,
          [day]: { ...(prev.dayMeta[day] ?? {}), ...patch },
        },
      }))
    },
    [commitMonthChange],
  )

  const handleApplyBulkGoal = useCallback(
    (goal: number) => {
      commitMonthChange((prev) => ({
        ...prev,
        defaultGoalInput: goal,
        dailyHabits: prev.dailyHabits.map((h) => ({ ...h, goal })),
      }))
    },
    [commitMonthChange],
  )

  // Contextual banners visibility
  const showCopyFromPrevBanner =
    !copyBannerDismissed &&
    prevMonthData !== null &&
    dailyStats.totalTicks === 0 &&
    Object.keys(monthData.entries).length === 0

  const yesterdayDay = today.day - 1
  const yesterdayHasData =
    !isCurrentMonth ||
    yesterdayDay < 1 ||
    dailyStats.dayStats[yesterdayDay - 1]?.doneCount > 0 ||
    Boolean(monthData.dayMeta[yesterdayDay]?.mood || monthData.dayMeta[yesterdayDay]?.sleep)

  const showLogYesterdayNudge =
    !yesterdayDismissed && isCurrentMonth && yesterdayDay >= 1 && !yesterdayHasData

  const handleCopyFromPreviousMonth = () => {
    if (!prevMonthData) return
    commitMonthChange(() => createBlankMonthData(activeMonthKey, prevMonthData))
    setCopyBannerDismissed(true)
  }

  // Exports
  const handleExportJson = async () => {
    const bundle = await buildExportBundle(settings)
    downloadBlob(
      new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }),
      `mugen-${activeMonthKey}.json`,
    )
  }

  const handleImportJson = async (raw: string) => {
    const imported = await importExportBundle(raw)
    setSettings(imported.settings)
    const targetMonth = imported.months[activeMonthKey] ?? Object.values(imported.months)[0]
    if (targetMonth) {
      setActiveMonthKey(targetMonth.monthKey)
      setMonthData(targetMonth)
    }
    setSampleMode(false)
    setBackups(loadBackups())
  }

  const handleExportCsv = () => {
    const csv = buildMonthCsv(monthData)
    downloadBlob(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      `mugen-${activeMonthKey}.csv`,
    )
  }

  const handleExportPng = async () => {
    if (!sheetRef.current) return
    try {
      const dataUrl = await toPng(sheetRef.current, {
        pixelRatio: 2,
        backgroundColor: resolvedTheme === 'dark' ? '#16161B' : '#FAF7F9',
      })
      const a = document.createElement('a')
      a.href = dataUrl
      a.download = `mugen-${activeMonthKey}.png`
      a.click()
    } catch {
      setCelebration({
        message: 'Could not render PNG image in this browser.',
        confetti: false,
      })
    }
  }

  const handleExportPdf = () => {
    window.print()
  }

  const handleClearSampleData = () => {
    const fresh = clearSampleData(activeMonthKey)
    setUndoStack([])
    setRedoStack([])
    setMonthData(fresh)
    setGoalsTasksStore((prev) => {
      const cleaned = stripDefaultSeedFromGoalsTasksStore(prev)
      if (cleaned.changed) {
        saveGoalsTasksStore(cleaned.store)
      }
      return cleaned.store
    })
    setSampleMode(false)
    setSettingsOpen(false)
  }

  const isSectionVisible = (key: SectionKey) =>
    !settings.hiddenSections.includes(key)
  const sectionTitle = (key: SectionKey) =>
    settings.sectionTitles[key] || DEFAULT_SECTION_TITLES[key]

  const toggleSimpleMode = useCallback(() => {
    setSimpleMode((prev) => {
      const next = !prev
      try {
        localStorage.setItem('htp_simple_mode_v1', String(next))
      } catch {
        // ignore
      }
      return next
    })
  }, [])

  const activeMobileDay = Math.min(daysInMonth, Math.max(1, focusedDay))
  const activeMobileDone = monthData.dailyHabits.filter(
    (h) =>
      !h.archived &&
      h.name.trim().length > 0 &&
      monthData.entries[h.id]?.[activeMobileDay] === 'done',
  ).length
  const activeMobileTotal = monthData.dailyHabits.filter(
    (h) => !h.archived && h.name.trim().length > 0,
  ).length

  return (
    <ErrorBoundary>
      <div
        className="min-h-screen pb-24 md:pb-8"
        onDragOver={(e) => {
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault()
          }
        }}
        onDrop={async (e) => {
          const file = e.dataTransfer?.files?.[0]
          if (!file) return
          if (!/\.(json|ics)$/i.test(file.name)) return
          e.preventDefault()
          const text = await file.text()
          if (file.name.toLowerCase().endsWith('.ics')) {
            const items = importRemindersFromIcs(text)
            const nowIso = new Date().toISOString()
            const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
            const created: ReminderItem[] = items.map((it) => ({
              id: createRemId('rem'),
              title: it.title,
              description: it.description,
              categoryId: 'custom',
              dueDate: it.dueDate,
              dueTime: it.dueTime,
              allDay: it.allDay,
              timeZone: tz,
              priority: 'medium',
              tags: ['imported'],
              attachments: [],
              url: it.url,
              recurrence: { kind: 'none', interval: 1 },
              alerts: makeAlertStages([60, 0]),
              metadata: { currency: remindersStoreRef.current.settings.currency },
              checklist: [],
              notes: '',
              paymentHistory: [],
              status: 'active',
              createdAt: nowIso,
              updatedAt: nowIso,
            }))
            updateRemindersStore((prev) => ({
              ...prev,
              reminders: [...created, ...prev.reminders],
              updatedAt: nowIso,
            }))
            pushToast(`Imported ${created.length} reminders from ${file.name} 📅`)
          } else {
            try {
              await handleImportJson(text)
              pushToast(`Imported backup ${file.name} ✨`)
            } catch {
              pushToast('Invalid JSON backup file.')
            }
          }
        }}
      >
        {desktopUpdateReady && (
          <div className="no-print bg-[var(--title-green)] text-white px-4 py-2 text-xs font-bold flex items-center justify-between gap-2">
            <span>
              ✨ {desktopUpdateReady.message || `Update v${desktopUpdateReady.version ?? ''} available — restart to install`}
            </span>
            <button
              type="button"
              onClick={() => void window.desktop?.installUpdateNow()}
              className="px-3 py-1 rounded-lg bg-white text-[var(--title-green)] font-extrabold cursor-pointer"
            >
              Restart to Install
            </button>
          </div>
        )}
        {simpleMode ? (
          <main ref={sheetRef}>
            <SimpleWorkspace
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              onExitSimpleMode={toggleSimpleMode}
              settings={settings}
              resolvedTheme={resolvedTheme}
              onChangeTheme={(mode: ThemeMode) => updateSettings({ theme: mode })}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenSync={() => setSyncModalOpen(true)}
              day={activeMobileDay}
              daysInMonth={daysInMonth}
              todayDay={today.day}
              isCurrentMonth={isCurrentMonth}
              monthLabel={`${getMonthName(month)} ${year}`}
              monthData={monthData}
              dailyStats={dailyStats}
              onChangeDay={setFocusedDay}
              onSetHabitCell={handleSetCell}
              onAddHabit={(name, emoji) =>
                commitMonthChange((prev) => ({
                  ...prev,
                  dailyHabits: [
                    ...prev.dailyHabits,
                    {
                      id: `h-${Date.now().toString(36)}`,
                      name,
                      emoji,
                      goal: prev.defaultGoalInput || 20,
                      habitType: 'build',
                    },
                  ],
                }))
              }
              onUpdateDayMeta={handleUpdateDayMeta}
              onToggleWeeklyTask={(colKey, taskId) =>
                commitMonthChange((prev) => ({
                  ...prev,
                  weeklyColumns: prev.weeklyColumns.map((col) =>
                    col.key === colKey
                      ? {
                          ...col,
                          tasks: col.tasks.map((t) =>
                            t.id === taskId ? { ...t, done: !t.done } : t,
                          ),
                        }
                      : col,
                  ),
                }))
              }
              onToggleMonthlyGoal={(goalId) =>
                commitMonthChange((prev) => ({
                  ...prev,
                  monthlyGoals: prev.monthlyGoals.map((g) =>
                    g.id === goalId ? { ...g, done: !g.done } : g,
                  ),
                }))
              }
              remindersStore={remindersStore}
              onChangeRemindersStore={updateRemindersStore}
              onTestAlarmNow={handleTestEverythingNow}
              goalsTasksStore={goalsTasksStore}
              goalProgressMap={goalProgressMap}
              onChangeGoalsTasksStore={updateGoalsTasksStore}
              notesStore={notesStore}
              onChangeNotesStore={updateNotesStore}
              timerStore={timerStore}
              timerRemainingSec={timerClock.remainingSec}
              timerElapsedSec={timerClock.elapsedSec}
              onStartPauseTimer={() =>
                timerStore.active.status === 'running'
                  ? handleTimerPause()
                  : handleTimerStartOrResume()
              }
              onResetTimer={handleTimerReset}
              onSwitchTimerMode={handleTimerSwitchMode}
              onUpdateTimerAmbient={(ambientSound) =>
                updateTimerStore((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, ambientSound, ambientMuted: false },
                }))
              }
              onNotify={pushToast}
            />
          </main>
        ) : (
        <div className={isPremium ? 'flex min-h-screen' : ''}>
          {isPremium && (
            <PremiumSidebar
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
              onOpenCommandPalette={() => setCommandPaletteOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenProfile={() => setReportModalOpen(true)}
              onOpenSync={() => setSyncModalOpen(true)}
              premiumTheme={premiumPrefs.premiumTheme}
              onCycleTheme={() => {
                const order = ['obsidian', 'ivory', 'system'] as const
                const next =
                  order[(order.indexOf(premiumPrefs.premiumTheme) + 1) % order.length]
                updatePremiumPrefs({ premiumTheme: next })
              }}
              userName={settings.userName || 'Member'}
              userAvatar={settings.userAvatar}
              syncStatus={syncMeta.status}
              todayDone={activeMobileDone}
              todayTotal={activeMobileTotal}
              openTasksCount={
                goalsTasksStore.tasks.filter(
                  (t) => !t.deletedAt && !t.archived && t.status !== 'done',
                ).length
              }
              remindersDueCount={
                remindersAnalytics.overdueCount + remindersAnalytics.dueTodayCount
              }
              timerBadgeText={
                timerStore.active.status === 'running'
                  ? formatClockSeconds(
                      timerStore.active.mode === 'stopwatch'
                        ? timerClock.elapsedSec
                        : timerClock.remainingSec,
                    )
                  : null
              }
              simpleMode={simpleMode}
              onToggleSimpleMode={toggleSimpleMode}
            />
          )}
          <div className={isPremium ? 'flex-1 min-w-0 flex flex-col pb-24 md:pb-6' : ''}>
            {isPremium && (
              <PremiumTopBar
                title={
                  activeTab === 'home'
                    ? 'Today'
                    : activeTab === 'habits'
                      ? 'Habits'
                      : activeTab === 'goals'
                        ? 'Goals & Tasks'
                        : activeTab === 'reminders'
                          ? 'Reminders'
                          : activeTab === 'notes'
                            ? 'Notes'
                            : 'Focus Studio'
                }
                onOpenCommandPalette={() => setCommandPaletteOpen(true)}
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenProfile={() => setReportModalOpen(true)}
                onOpenSync={() => setSyncModalOpen(true)}
                syncStatus={syncMeta.status}
              />
            )}
            <main
              ref={sheetRef}
              className={
                isPremium
                  ? 'dashboard-sheet max-w-[1360px] w-full mx-auto px-3 sm:px-6 py-4 space-y-4'
                  : 'dashboard-sheet max-w-[1460px] mx-auto px-2.5 sm:px-4 py-3 space-y-3'
              }
            >
              {!isPremium && (
                <HeaderBanner
                  activeAppTab={activeTab}
                  onChangeAppTab={setActiveTab}
                  remindersBadgeCount={remindersAnalytics.overdueCount + remindersAnalytics.dueTodayCount}
                  timerBadgeText={
                    timerStore.active.status === 'running'
                      ? formatClockSeconds(
                          timerStore.active.mode === 'stopwatch'
                            ? timerClock.elapsedSec
                            : timerClock.remainingSec,
                        )
                      : null
                  }
                  onOpenGlobalSearch={() => setGlobalSearchOpen(true)}
                  onOpenShortcuts={() => setShortcutsOpen(true)}
                  monthKey={activeMonthKey}
                  settings={settings}
                  resolvedTheme={resolvedTheme}
                  canUndo={undoStack.length > 0}
                  canRedo={redoStack.length > 0}
                  sampleMode={sampleMode}
                  simpleMode={simpleMode}
                  syncMeta={syncMeta}
                  realtimeSyncState={realtimeSyncState}
                  liveWeather={settings.internetSyncEnabled ? liveWeather : null}
            showCopyFromPrevBanner={showCopyFromPrevBanner}
            showLogYesterdayNudge={showLogYesterdayNudge}
            onPrevMonth={() => switchMonth(prevMonthKey)}
            onNextMonth={() => switchMonth(getNextMonthKey(activeMonthKey))}
            onSelectMonth={switchMonth}
            onJumpToday={() => {
              switchMonth(today.monthKey)
              setFocusedDay(today.day)
            }}
            onChangeTheme={(mode: ThemeMode) => updateSettings({ theme: mode })}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onToggleHeatmap={() =>
              updateSettings({ heatmapView: !settings.heatmapView })
            }
            onToggleSimpleMode={toggleSimpleMode}
            onUpdateSettings={updateSettings}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
            onOpenSyncModal={() => setSyncModalOpen(true)}
            onOpenLoginModal={() => {
              setLoginError(null)
              setLoginModalOpen(true)
            }}
            onSignOutGoogle={() => void handleSignOutGoogle()}
            onOpenDeleteAccount={() => setDeleteAccountOpen(true)}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
            onOpenYearCalendar={() => setYearCalendarOpen(true)}
            onOpenLocationWeather={() => setLocationModalOpen(true)}
            onExportJson={handleExportJson}
            onExportCsv={handleExportCsv}
            onExportPng={handleExportPng}
            onExportPdf={handleExportPdf}
            onClearSampleData={handleClearSampleData}
            onCopyFromPreviousMonth={handleCopyFromPreviousMonth}
            onDismissCopyBanner={() => setCopyBannerDismissed(true)}
            onJumpLogYesterday={() => {
              setFocusedDay(yesterdayDay)
              setYesterdayDismissed(true)
            }}
            onDismissYesterdayNudge={() => setYesterdayDismissed(true)}
          />
          )}

          {/* Home Overview Tab */}
          {activeTab === 'home' && (
            <div key="tab-home" className="tab-panel-enter">
              {isPremium ? (
                <PremiumHomeDashboard
                  userName={settings.userName || 'Member'}
                  todayKey={today.dateKey}
                  habits={monthData.dailyHabits}
                  entries={monthData.entries}
                  tasks={goalsTasksStore.tasks}
                  goals={goalsTasksStore.goals}
                  reminders={remindersStore.reminders}
                  pages={notesStore.pages}
                  todayHabitDone={activeMobileDone}
                  todayHabitTotal={activeMobileTotal}
                  streakCount={dailyStats.topHabits[0]?.stats.currentStreak ?? 0}
                  focusMinutesToday={timerAnalytics.todayMinutes}
                  timerRunning={timerStore.active.status === 'running'}
                  timerClockText={formatClockSeconds(
                    timerStore.active.mode === 'stopwatch'
                      ? timerClock.elapsedSec
                      : timerClock.remainingSec,
                  )}
                  prefs={premiumPrefs}
                  onUpdatePrefs={updatePremiumPrefs}
                  onToggleHabitToday={(habitId) => {
                    const cur = monthData.entries[habitId]?.[activeMobileDay] ?? 'empty'
                    handleSetCell(habitId, activeMobileDay, cur === 'done' ? 'empty' : 'done')
                    void triggerHapticTap()
                    if (premiumPrefs.uiClickSounds) soundEngine.playPremiumUiTap()
                  }}
                  onToggleTask={(taskId) => {
                    updateGoalsTasksStore((prev) => ({
                      ...prev,
                      tasks: prev.tasks.map((t) =>
                        t.id === taskId
                          ? {
                              ...t,
                              status: t.status === 'done' ? 'todo' : 'done',
                              completedAt:
                                t.status === 'done' ? null : new Date().toISOString(),
                            }
                          : t,
                      ),
                    }))
                    void triggerHapticTap()
                  }}
                  onCompleteReminder={(reminderId) => {
                    updateRemindersStore((prev) => ({
                      ...prev,
                      reminders: prev.reminders.map((r) =>
                        r.id === reminderId
                          ? { ...r, status: 'completed', completedAt: new Date().toISOString() }
                          : r,
                      ),
                    }))
                    void triggerHapticTap()
                  }}
                  onNavigateTab={setActiveTab}
                  onOpenNote={(pageId) => {
                    updateNotesStore((prev) => ({ ...prev, activePageId: pageId }))
                    setActiveTab('notes')
                  }}
                  onQuickStartFocus={() => {
                    if (timerStore.active.status !== 'running') {
                      handleTimerStartOrResume()
                    }
                    setActiveTab('timer')
                  }}
                />
              ) : (
                <HomeDashboard
                userName={settings.userName || 'Friend'}
                day={activeMobileDay}
                monthLabel={`${getMonthName(month)} ${year}`}
                habits={monthData.dailyHabits}
                entries={monthData.entries}
                dailyStats={dailyStats}
                timerStore={timerStore}
                timerAnalytics={timerAnalytics}
                timerRemainingSec={timerClock.remainingSec}
                timerElapsedSec={timerClock.elapsedSec}
                recentNotes={recentNotePages}
                onToggleHabitToday={(habitId) => {
                  const cur = monthData.entries[habitId]?.[activeMobileDay] ?? 'empty'
                  handleSetCell(habitId, activeMobileDay, cur === 'done' ? 'empty' : 'done')
                }}
                onStartPauseTimer={() =>
                  timerStore.active.status === 'running'
                    ? handleTimerPause()
                    : handleTimerStartOrResume()
                }
                onOpenNote={(pageId) => {
                  updateNotesStore((prev) => ({
                    ...prev,
                    activePageId: pageId,
                  }))
                  setActiveTab('notes')
                }}
                onCreateQuickNote={handleCreateQuickNote}
                onNavigateTab={setActiveTab}
                tasks={goalsTasksStore.tasks}
                goals={goalsTasksStore.goals}
                reminders={remindersStore.reminders}
                remindersAnalytics={remindersAnalytics}
                remindersCurrency={remindersStore.settings.currency}
                onOpenReminder={(id) => {
                  setActiveTab('reminders')
                  setExtSelectedReminderId(id)
                }}
                goalProgressMap={goalProgressMap}
                goalsTasksAnalytics={goalsTasksAnalytics}
                onToggleTaskDone={(task) => {
                  const markingDone = task.status !== 'done'
                  const nowIso = new Date().toISOString()
                  const updatedTask: TaskItem = {
                    ...task,
                    status: markingDone ? 'done' : 'todo',
                    completedAt: markingDone ? nowIso : null,
                    updatedAt: nowIso,
                  }
                  const nextSpawned = markingDone ? spawnNextRecurringTask(updatedTask) : null
                  updateGoalsTasksStore((prev) => ({
                    ...prev,
                    tasks: [
                      ...(nextSpawned ? [nextSpawned] : []),
                      ...prev.tasks.map((t) => (t.id === task.id ? updatedTask : t)),
                    ],
                  }))
                  if (markingDone && task.linkedHabitId) {
                    handleSetCell(task.linkedHabitId, today.day, 'done', true)
                  }
                  pushToast(markingDone ? `Completed "${task.title}" 🎉` : 'Task reopened')
                }}
                onStartFocusTask={handleStartFocusTask}
              />
              )}
            </div>
          )}

          {/* Goals & Tasks Hub Tab */}
          {activeTab === 'goals' && (
            <div key="tab-goals" className="tab-panel-enter">
              <GoalsTasksTab
                store={goalsTasksStore}
                timerStore={timerStore}
                habits={monthData.dailyHabits}
                monthData={monthData}
                notes={notesStore.pages}
                goalProgressMap={goalProgressMap}
                analytics={goalsTasksAnalytics}
                selectedTaskId={selectedTaskId}
                onSelectTask={setSelectedTaskId}
                onChangeStore={updateGoalsTasksStore}
                onStartFocusTask={handleStartFocusTask}
                onStartFocusGoal={handleStartFocusGoal}
                onAutoCheckHabitToday={(habitId) =>
                  handleSetCell(habitId, today.day, 'done', true)
                }
                onCreateLinkedNote={handleCreateLinkedNoteForGt}
                onSaveReviewNote={handleSaveReviewNote}
                onOpenNote={(pageId) => {
                  updateNotesStore((prev) => ({ ...prev, activePageId: pageId }))
                  setActiveTab('notes')
                }}
                onCelebrate={(msg, confetti) =>
                  setCelebration({ message: msg, confetti: Boolean(confetti) })
                }
                onNotify={pushToast}
                externalTaskModalOpen={extTaskModal.open}
                externalEditingTask={extTaskModal.task}
                externalGoalModalOpen={extGoalModalOpen}
                onClearExternalModals={() => {
                  setExtTaskModal({ open: false, task: null })
                  setExtGoalModalOpen(false)
                }}
              />
            </div>
          )}

          {/* Reminders & Alarms Tab */}
          {activeTab === 'reminders' && (
            <div key="tab-reminders" className="tab-panel-enter">
              <RemindersTab
                store={remindersStore}
                tasks={goalsTasksStore.tasks}
                goals={goalsTasksStore.goals}
                habits={monthData.dailyHabits}
                notes={notesStore.pages}
                onChangeStore={updateRemindersStore}
                onStartFocusReminder={handleStartFocusReminder}
                onTestAlarmIn10s={handleTestAlarmIn10s}
                onTestEverythingNow={handleTestEverythingNow}
                onNotify={pushToast}
                externalNewOpen={extNewReminderOpen}
                onClearExternalNew={() => setExtNewReminderOpen(false)}
                externalSelectedId={extSelectedReminderId}
                onClearExternalSelected={() => setExtSelectedReminderId(null)}
              />
            </div>
          )}

          {/* Notes (OneNote + Notion Style) Tab */}
          {activeTab === 'notes' && (
            <div key="tab-notes" className="tab-panel-enter">
              <NotesWorkspace
                store={notesStore}
                habits={monthData.dailyHabits}
                weekStart={settings.weekStart}
                tasks={goalsTasksStore.tasks}
                goals={goalsTasksStore.goals}
                onChangeStore={updateNotesStore}
                onNotify={pushToast}
                onJumpToHabitTab={() => setActiveTab('habits')}
                onJumpToGoalsTab={() => setActiveTab('goals')}
              />
            </div>
          )}

          {/* Focus Timer & Deep Work Analytics Tab */}
          {activeTab === 'timer' && (
            <div key="tab-timer" className="tab-panel-enter">
              <FocusTimerTab
                store={timerStore}
                habits={monthData.dailyHabits}
                remainingSec={timerClock.remainingSec}
                elapsedSec={timerClock.elapsedSec}
                progressFrac={timerClock.progressFrac}
                celebrating={timerCelebrating}
                onStartOrResume={handleTimerStartOrResume}
                onPause={handleTimerPause}
                onReset={handleTimerReset}
                onSkipOrFinish={() =>
                  finalizeTimerSession({
                    completedNaturally: false,
                    skipped: true,
                  })
                }
                onAdjustMinutes={handleTimerAdjustMinutes}
                onSwitchMode={handleTimerSwitchMode}
                onUpdateActive={(patch) =>
                  updateTimerStore((prev) => ({
                    ...prev,
                    active: { ...prev.active, ...patch },
                  }))
                }
                onUpdateSettings={(patch: Partial<TimerSettings>) =>
                  updateTimerStore((prev) => {
                    const nextSettings = { ...prev.settings, ...patch }
                    const shouldSyncIdleTarget =
                      prev.active.status === 'idle' &&
                      (patch.focusMinutes !== undefined ||
                        patch.shortBreakMinutes !== undefined ||
                        patch.longBreakMinutes !== undefined ||
                        patch.deepFocusMinutes !== undefined ||
                        patch.customMinutes !== undefined)
                    return {
                      ...prev,
                      settings: nextSettings,
                      active: shouldSyncIdleTarget
                        ? {
                            ...prev.active,
                            plannedSec: getModeDurationSec(
                              prev.active.mode,
                              nextSettings,
                            ),
                          }
                        : prev.active,
                    }
                  })
                }
                onAddCategory={(cat: FocusCategory) => {
                  updateTimerStore((prev) => ({
                    ...prev,
                    categories: [...prev.categories, cat],
                    active: { ...prev.active, categoryId: cat.id },
                  }))
                  pushToast(`Added category "${cat.name}"`)
                }}
                onDeleteSession={(id) => {
                  const snapshot = timerStore.sessions
                  updateTimerStore((prev) => ({
                    ...prev,
                    sessions: prev.sessions.filter((s) => s.id !== id),
                  }))
                  pushToast('Session deleted', () =>
                    updateTimerStore((prev) => ({ ...prev, sessions: snapshot })),
                  )
                }}
                onUpdateSession={(id, patch) =>
                  updateTimerStore((prev) => ({
                    ...prev,
                    sessions: prev.sessions.map((s) =>
                      s.id === id ? { ...s, ...patch } : s,
                    ),
                  }))
                }
                onNotify={pushToast}
                tasks={goalsTasksStore.tasks}
                goals={goalsTasksStore.goals}
                goalProgressMap={goalProgressMap}
                onToggleSubtask={(taskId, subtaskId) =>
                  updateGoalsTasksStore((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((t) =>
                      t.id === taskId
                        ? {
                            ...t,
                            subtasks: t.subtasks.map((s) =>
                              s.id === subtaskId ? { ...s, done: !s.done } : s,
                            ),
                            updatedAt: new Date().toISOString(),
                          }
                        : t,
                    ),
                  }))
                }
                onCompleteLinkedTask={(taskId) => {
                  const target = goalsTasksStore.tasks.find((t) => t.id === taskId)
                  if (!target) return
                  const nowIso = new Date().toISOString()
                  const updated: TaskItem = {
                    ...target,
                    status: 'done',
                    completedAt: nowIso,
                    updatedAt: nowIso,
                  }
                  const nextSpawned = spawnNextRecurringTask(updated)
                  updateGoalsTasksStore((prev) => ({
                    ...prev,
                    tasks: [
                      ...(nextSpawned ? [nextSpawned] : []),
                      ...prev.tasks.map((t) => (t.id === taskId ? updated : t)),
                    ],
                  }))
                  if (target.linkedHabitId) {
                    handleSetCell(target.linkedHabitId, today.day, 'done', true)
                  }
                  pushToast(`Task "${target.title}" marked done! 🎉`)
                }}
                postSessionTaskPrompt={postSessionTaskPrompt}
                onDismissPostSessionPrompt={() => setPostSessionTaskPrompt(null)}
                onLogTaskNoteOrInterruption={(taskId, note, ints) =>
                  updateGoalsTasksStore((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((t) =>
                      t.id === taskId
                        ? {
                            ...t,
                            notes: note ? `${t.notes ? t.notes + '\n' : ''}${note}` : t.notes,
                            interruptions: (t.interruptions ?? 0) + ints,
                            updatedAt: new Date().toISOString(),
                          }
                        : t,
                    ),
                  }))
                }
                taskQueueEnabled={taskQueueEnabled}
                onToggleTaskQueue={() => setTaskQueueEnabled((v) => !v)}
                playlistsStore={playlistsStore}
                onUpdatePlaylists={updatePlaylistsStore}
              />
            </div>
          )}

          {/* Habit Tracker Bullet-Journal Tab */}
          {activeTab === 'habits' && (
            <div key="tab-habits" className="space-y-3 tab-panel-enter">
              {isMobileViewport && !simpleMode && (
                <HabitSubNav
                  activeTab={mobileTab}
                  onChangeTab={setMobileTab}
                  todayDone={activeMobileDone}
                  todayTotal={activeMobileTotal}
                />
              )}

              {/* Desktop Simple Focus View (Full-width Summary + 2 clean columns) */}
              {!isMobileViewport && simpleMode ? (
            <div className="space-y-3">
              {isSectionVisible('summary') && (
                <SummaryBar
                  title={sectionTitle('summary')}
                  monthKey={activeMonthKey}
                  focusedDay={focusedDay}
                  dateFormat={settings.dateFormat}
                  daily={dailyStats}
                  weekly={weeklyStats}
                  monthly={monthlyStats}
                  mws={mwsStats}
                />
              )}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                <div className="lg:col-span-6">
                  <MobileTodayView
                    day={activeMobileDay}
                    daysInMonth={daysInMonth}
                    todayDay={today.day}
                    isCurrentMonth={isCurrentMonth}
                    monthLabel={`${getMonthName(month)} ${year}`}
                    habits={monthData.dailyHabits}
                    entries={monthData.entries}
                    dayMeta={monthData.dayMeta[activeMobileDay]}
                    dailyStats={dailyStats}
                    onSetCell={handleSetCell}
                    onUpdateDayMeta={handleUpdateDayMeta}
                    onChangeDay={setFocusedDay}
                  />
                </div>
                <div className="lg:col-span-6 space-y-3">
                  {isSectionVisible('monthly') && (
                    <MonthlyHabitsSection
                      title={sectionTitle('monthly')}
                      goals={monthData.monthlyGoals}
                      monthlyStats={monthlyStats}
                      learningNotes={monthData.monthlyLearningNotes}
                      onToggleGoal={(goalId) =>
                        commitMonthChange((prev) => ({
                          ...prev,
                          monthlyGoals: prev.monthlyGoals.map((g) =>
                            g.id === goalId ? { ...g, done: !g.done } : g,
                          ),
                        }))
                      }
                      onUpdateGoalText={(goalId, text) =>
                        commitMonthChange((prev) => ({
                          ...prev,
                          monthlyGoals: prev.monthlyGoals.map((g) =>
                            g.id === goalId ? { ...g, text } : g,
                          ),
                        }))
                      }
                      onUpdateLearningNote={(idx, text) =>
                        commitMonthChange((prev) => {
                          const notes = [...prev.monthlyLearningNotes]
                          notes[idx] = text
                          return { ...prev, monthlyLearningNotes: notes }
                        })
                      }
                      onAddLearningNote={() =>
                        commitMonthChange((prev) => ({
                          ...prev,
                          monthlyLearningNotes: [...prev.monthlyLearningNotes, ''],
                        }))
                      }
                    />
                  )}
                  {isSectionVisible('review') && (
                    <MonthlyReviewSection
                      title={sectionTitle('review')}
                      daily={dailyStats}
                      review={reviewData}
                      gamification={gamification}
                    />
                  )}
                </div>
              </div>
              {isSectionVisible('weekly') && (
                <WeeklyHabitsSection
                  title={sectionTitle('weekly')}
                  columns={monthData.weeklyColumns}
                  weeklyStats={weeklyStats}
                  resolvedTheme={resolvedTheme}
                  onToggleTask={(colKey, taskId) =>
                    commitMonthChange((prev) => ({
                      ...prev,
                      weeklyColumns: prev.weeklyColumns.map((col) =>
                        col.key === colKey
                          ? {
                              ...col,
                              tasks: col.tasks.map((t) =>
                                t.id === taskId ? { ...t, done: !t.done } : t,
                              ),
                            }
                          : col,
                      ),
                    }))
                  }
                  onUpdateTaskText={(colKey, taskId, text) =>
                    commitMonthChange((prev) => ({
                      ...prev,
                      weeklyColumns: prev.weeklyColumns.map((col) =>
                        col.key === colKey
                          ? {
                              ...col,
                              tasks: col.tasks.map((t) =>
                                t.id === taskId ? { ...t, text } : t,
                              ),
                            }
                          : col,
                      ),
                    }))
                  }
                />
              )}
            </div>
          ) : (
            <>
              {isMobileViewport && mobileTab === 'today' && (
                <MobileTodayView
                  day={activeMobileDay}
                  daysInMonth={daysInMonth}
                  todayDay={today.day}
                  isCurrentMonth={isCurrentMonth}
                  monthLabel={`${getMonthName(month)} ${year}`}
                  habits={monthData.dailyHabits}
                  entries={monthData.entries}
                  dayMeta={monthData.dayMeta[activeMobileDay]}
                  dailyStats={dailyStats}
                  onSetCell={handleSetCell}
                  onUpdateDayMeta={handleUpdateDayMeta}
                  onChangeDay={setFocusedDay}
                />
              )}

              {(!isMobileViewport || mobileTab === 'stats') &&
                isSectionVisible('summary') && (
                  <SummaryBar
                    title={sectionTitle('summary')}
                    monthKey={activeMonthKey}
                    focusedDay={focusedDay}
                    dateFormat={settings.dateFormat}
                    daily={dailyStats}
                    weekly={weeklyStats}
                    monthly={monthlyStats}
                    mws={mwsStats}
                  />
                )}

              {(!isMobileViewport || mobileTab === 'stats') &&
                isSectionVisible('activity') && (
                  <TopHabitsActivity
                    title={sectionTitle('activity')}
                    weeks={weeks}
                    daily={dailyStats}
                    visionImageUrl={visionImageUrl}
                    defaultGoalInput={monthData.defaultGoalInput}
                    onSelectImageFile={(dataUrl) => setPendingCropImage(dataUrl)}
                    onRemoveVisionImage={async () => {
                      await deleteVisionImage(monthData.visionImageId || activeMonthKey)
                      setVisionImageUrl(null)
                      commitMonthChange((prev) => ({ ...prev, visionImageId: null }))
                    }}
                    onApplyBulkGoal={handleApplyBulkGoal}
                    onChangeDefaultGoalInput={(goal) =>
                      commitMonthChange((prev) => ({ ...prev, defaultGoalInput: goal }))
                    }
                  />
                )}

              {(!isMobileViewport || mobileTab === 'calendar') &&
                isSectionVisible('daily') && (
                  <DailyHabitsGrid
                    title={sectionTitle('daily')}
                    habits={monthData.dailyHabits}
                    entries={monthData.entries}
                    dayMeta={monthData.dayMeta}
                    weeks={weeks}
                    daily={dailyStats}
                    isCurrentMonth={isCurrentMonth}
                    todayDay={today.day}
                    focusedDay={focusedDay}
                    heatmapView={settings.heatmapView}
                    resolvedTheme={resolvedTheme}
                    onSetCell={handleSetCell}
                    onUpdateHabit={handleUpdateHabit}
                    onAddHabit={handleAddHabit}
                    onDeleteHabit={handleDeleteHabit}
                    onReorderHabits={handleReorderHabits}
                    onUpdateDayMeta={handleUpdateDayMeta}
                    onFocusDay={setFocusedDay}
                    linkedNotesByHabit={linkedNotesByHabit}
                    onOpenLinkedNote={(pageId) => {
                      updateNotesStore((prev) => ({
                        ...prev,
                        activePageId: pageId,
                      }))
                      setActiveTab('notes')
                    }}
                  />
                )}

              {(!isMobileViewport || mobileTab === 'stats') &&
                isSectionVisible('moodWeatherSleep') && (
                  <MoodWeatherSleepSection
                    title={sectionTitle('moodWeatherSleep')}
                    weeks={weeks}
                    dayMeta={monthData.dayMeta}
                    mws={mwsStats}
                    moodReflectionNotes={monthData.moodReflectionNotes}
                    autoInsights={autoInsights}
                    savedInsights={monthData.insights}
                    resolvedTheme={resolvedTheme}
                    onUpdateDayMeta={handleUpdateDayMeta}
                    onUpdateReflectionNote={(idx, value) =>
                      commitMonthChange((prev) => {
                        const notes = [...prev.moodReflectionNotes]
                        notes[idx] = value
                        return { ...prev, moodReflectionNotes: notes }
                      })
                    }
                    onAddReflectionNote={() =>
                      commitMonthChange((prev) => ({
                        ...prev,
                        moodReflectionNotes: [...prev.moodReflectionNotes, ''],
                      }))
                    }
                    onSaveInsightEdit={(id, text) =>
                      commitMonthChange((prev) => {
                        const others = prev.insights.filter((i) => i.id !== id)
                        return { ...prev, insights: [...others, { id, text }] }
                      })
                    }
                    onDismissInsight={(id) =>
                      commitMonthChange((prev) => {
                        const others = prev.insights.filter((i) => i.id !== id)
                        return {
                          ...prev,
                          insights: [...others, { id, text: '', dismissed: true }],
                        }
                      })
                    }
                  />
                )}

              {(!isMobileViewport || mobileTab === 'goals') &&
                isSectionVisible('weekly') && (
                  <WeeklyHabitsSection
                    title={sectionTitle('weekly')}
                    columns={monthData.weeklyColumns}
                    weeklyStats={weeklyStats}
                    resolvedTheme={resolvedTheme}
                    onToggleTask={(colKey, taskId) =>
                      commitMonthChange((prev) => ({
                        ...prev,
                        weeklyColumns: prev.weeklyColumns.map((col) =>
                          col.key === colKey
                            ? {
                                ...col,
                                tasks: col.tasks.map((t) =>
                                  t.id === taskId ? { ...t, done: !t.done } : t,
                                ),
                              }
                            : col,
                        ),
                      }))
                    }
                    onUpdateTaskText={(colKey, taskId, text) =>
                      commitMonthChange((prev) => ({
                        ...prev,
                        weeklyColumns: prev.weeklyColumns.map((col) =>
                          col.key === colKey
                            ? {
                                ...col,
                                tasks: col.tasks.map((t) =>
                                  t.id === taskId ? { ...t, text } : t,
                                ),
                              }
                            : col,
                        ),
                      }))
                    }
                  />
                )}

              {(!isMobileViewport || mobileTab === 'goals') &&
                isSectionVisible('monthly') && (
                  <MonthlyHabitsSection
                    title={sectionTitle('monthly')}
                    goals={monthData.monthlyGoals}
                    monthlyStats={monthlyStats}
                    learningNotes={monthData.monthlyLearningNotes}
                    onToggleGoal={(goalId) =>
                      commitMonthChange((prev) => ({
                        ...prev,
                        monthlyGoals: prev.monthlyGoals.map((g) =>
                          g.id === goalId ? { ...g, done: !g.done } : g,
                        ),
                      }))
                    }
                    onUpdateGoalText={(goalId, text) =>
                      commitMonthChange((prev) => ({
                        ...prev,
                        monthlyGoals: prev.monthlyGoals.map((g) =>
                          g.id === goalId ? { ...g, text } : g,
                        ),
                      }))
                    }
                    onUpdateLearningNote={(idx, text) =>
                      commitMonthChange((prev) => {
                        const notes = [...prev.monthlyLearningNotes]
                        notes[idx] = text
                        return { ...prev, monthlyLearningNotes: notes }
                      })
                    }
                    onAddLearningNote={() =>
                      commitMonthChange((prev) => ({
                        ...prev,
                        monthlyLearningNotes: [...prev.monthlyLearningNotes, ''],
                      }))
                    }
                  />
                )}

              {(!isMobileViewport || mobileTab === 'stats') &&
                isSectionVisible('review') && (
                  <MonthlyReviewSection
                    title={sectionTitle('review')}
                    daily={dailyStats}
                    review={reviewData}
                    gamification={gamification}
                  />
                )}
            </>
          )}
            </div>
          )}
            </main>
          </div>
        </div>
        )}

        {/* Mobile App Bottom Bar */}
        {isPremium ? (
          <PremiumMobileBar
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            todayDone={activeMobileDone}
            todayTotal={activeMobileTotal}
            openTasksCount={
              goalsTasksStore.tasks.filter(
                (t) => !t.deletedAt && !t.archived && t.status !== 'done',
              ).length
            }
            remindersDueCount={
              remindersAnalytics.overdueCount + remindersAnalytics.dueTodayCount
            }
            timerBadgeText={
              timerStore.active.status === 'running'
                ? formatClockSeconds(
                    timerStore.active.mode === 'stopwatch'
                      ? timerClock.elapsedSec
                      : timerClock.remainingSec,
                  )
                : null
            }
          />
        ) : (
        <MobileTabBar
          activeAppTab={activeTab}
          onChangeAppTab={setActiveTab}
          todayDone={activeMobileDone}
          todayTotal={activeMobileTotal}
          openTasksCount={
            goalsTasksStore.tasks.filter(
              (t) => !t.deletedAt && !t.archived && t.status !== 'done',
            ).length
          }
          remindersDueCount={remindersAnalytics.overdueCount + remindersAnalytics.dueTodayCount}
          timerBadgeText={
            timerStore.active.status === 'running'
              ? formatClockSeconds(
                  timerStore.active.mode === 'stopwatch'
                    ? timerClock.elapsedSec
                    : timerClock.remainingSec,
                )
              : null
          }
        />
        )}

        {/* Profile, Stats & Streaks Modal */}
        {profileOpen && (
          <ProfileModal
            settings={settings}
            syncMeta={syncMeta}
            daily={dailyStats}
            gamification={gamification}
            lifetime={lifetimeStats}
            onUpdateSettings={updateSettings}
            onJumpToMonthDay={(targetMonthKey, day) => {
              switchMonth(targetMonthKey)
              setFocusedDay(day)
            }}
            onClose={() => setProfileOpen(false)}
          />
        )}

        {/* Sign-In & PC <-> Mobile Sync Modal */}
        {syncModalOpen && (
          <GoogleSyncModal
            syncMeta={syncMeta}
            realtimeSyncState={realtimeSyncState}
            onClose={() => setSyncModalOpen(false)}
            onOpenLoginModal={() => {
              setLoginError(null)
              setLoginModalOpen(true)
            }}
            onOpenDeleteAccount={() => setDeleteAccountOpen(true)}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
            onSignInGoogle={async (cfg) => {
              await handleSignInGoogle(cfg).catch(() => {})
            }}
            onSignOutGoogle={() => void handleSignOutGoogle()}
            onSyncNowGoogle={handleSyncNowGoogle}
            onSyncLan={handleSyncLan}
            onCreateSyncToken={() => exportPortableSyncToken(settings)}
            onImportSyncToken={async (token) => {
              const applied = await importPortableSyncToken(token, settings)
              applyRemoteSyncResult(applied)
              pushToast('Merged Snapshot Sync Token cleanly! ✨')
            }}
          />
        )}

        {/* Funky Google Login / Guest Upgrade Screen */}
        {loginModalOpen && (
          <LoginModal
            isGuestWithData={
              goalsTasksStore.tasks.length > 0 ||
              goalsTasksStore.goals.length > 0 ||
              remindersStore.reminders.length > 0 ||
              notesStore.pages.length > 0 ||
              monthData.dailyHabits.some((h) => h.name.trim().length > 0)
            }
            hasFirebaseConfigured={hasFirebaseWebConfig()}
            loading={loginLoading}
            errorMessage={loginError}
            onContinueWithGoogle={() => handleSignInGoogle()}
            onContinueAsGuest={() => {
              setGuestModeActive(true)
              setLoginModalOpen(false)
              pushToast('Continuing offline as Guest — your data stays saved on this device.')
            }}
            onOpenLegal={(tab) => setLegalModalTab(tab)}
            onOpenAdvancedSync={() => {
              setLoginModalOpen(false)
              setSyncModalOpen(true)
            }}
            onClose={() => setLoginModalOpen(false)}
          />
        )}

        {/* First Sign-In Merge / Upload Migration Dialog */}
        {migrationPending && (
          <MigrationModal
            userEmail={migrationPending.user.email}
            inspection={migrationPending.inspection}
            onConfirmMerge={async () => {
              const { user } = migrationPending
              setMigrationPending(null)
              await startSyncForUser(user, { skipInitialPush: false })
              pushToast('Merged & uploaded local data safely (backup saved)! ☁️')
            }}
            onConfirmCloudOnly={async () => {
              const { user } = migrationPending
              setMigrationPending(null)
              await wipeAllLocalAppData(activeMonthKey)
              const freshBlank = createBlankMonthData(activeMonthKey)
              setMonthData(freshBlank)
              await startSyncForUser(user, { skipInitialPush: true })
              pushToast('Downloaded your cloud data copy cleanly! ☁️')
            }}
            onCancel={() => {
              setMigrationPending(null)
              void handleSignOutGoogle()
            }}
          />
        )}

        {/* Account Deletion Confirmation */}
        {deleteAccountOpen && authUser && (
          <DeleteAccountModal
            userEmail={authUser.email}
            onConfirmDelete={handleDeleteAccount}
            onClose={() => setDeleteAccountOpen(false)}
          />
        )}

        {/* Privacy Policy & Terms Modal */}
        {legalModalTab && (
          <LegalModal
            initialTab={legalModalTab}
            onClose={() => setLegalModalTab(null)}
          />
        )}

        {/* Full-Year 12-Month Calendar Modal */}
        {yearCalendarOpen && (
          <FullYearCalendarModal
            initialYear={year}
            currentMonthData={monthData}
            todayParts={today}
            weekStart={settings.weekStart}
            onSelectMonthDay={(targetMonthKey, day) => {
              switchMonth(targetMonthKey)
              if (day) setFocusedDay(day)
            }}
            onClose={() => setYearCalendarOpen(false)}
          />
        )}

        {/* Locations, Timezone Date & Internet Weather Sync Modal */}
        {locationModalOpen && (
          <LocationWeatherModal
            settings={settings}
            liveWeather={liveWeather}
            weatherLoading={weatherLoading}
            weatherError={weatherError}
            onClose={() => setLocationModalOpen(false)}
            onUpdateSettings={updateSettings}
            onAddAndActivateLocation={(loc) => {
              const exists = settings.savedLocations.some((l) => l.id === loc.id)
              const nextLocs = exists
                ? settings.savedLocations
                : [...settings.savedLocations, loc]
              updateSettings({
                savedLocations: nextLocs,
                activeLocationId: loc.id,
                internetSyncEnabled: true,
              })
              syncWeatherForActiveLocation(false, loc)
            }}
            onRemoveLocation={(locId) => {
              const remaining = settings.savedLocations.filter(
                (l) => l.id !== locId,
              )
              const nextActive =
                settings.activeLocationId === locId
                  ? remaining[0]?.id ?? null
                  : settings.activeLocationId
              updateSettings({
                savedLocations: remaining,
                activeLocationId: nextActive,
              })
              if (!nextActive) setLiveWeather(null)
            }}
            onSyncWeatherNow={(overwrite) =>
              syncWeatherForActiveLocation(overwrite)
            }
          />
        )}

        {/* Vision Image Cropper Modal */}
        {pendingCropImage && (
          <VisionCropModal
            sourceDataUrl={pendingCropImage}
            onCancel={() => setPendingCropImage(null)}
            onSaveCropped={async (croppedDataUrl) => {
              const key = activeMonthKey
              await saveVisionImage(key, croppedDataUrl)
              setVisionImageUrl(croppedDataUrl)
              setPendingCropImage(null)
              commitMonthChange((prev) => ({ ...prev, visionImageId: key }))
            }}
          />
        )}

        {/* Settings & Data Safety Modal */}
        {settingsOpen && isPremium && (
          <PremiumSettingsModal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            settings={settings}
            onUpdateSettings={updateSettings}
            prefs={premiumPrefs}
            onUpdatePrefs={updatePremiumPrefs}
            onOpenAbout={() => setReportModalOpen(true)}
            onOpenSync={() => setSyncModalOpen(true)}
            onExportJson={handleExportJson}
          />
        )}
        {settingsOpen && !isPremium && (
          <SettingsModal
            settings={settings}
            backups={backups}
            simpleMode={simpleMode}
            onToggleSimpleMode={toggleSimpleMode}
            onClose={() => setSettingsOpen(false)}
            onUpdateSettings={updateSettings}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onExportCsv={handleExportCsv}
            onCreateBackup={() => setBackups(createManualBackup(settings))}
            onRestoreBackup={(snapshot) => {
              const restored = restoreBackupSnapshot(snapshot)
              setSettings(restored.settings)
              const restoredMonth =
                restored.months[activeMonthKey] ?? Object.values(restored.months)[0]
              if (restoredMonth) {
                setActiveMonthKey(restoredMonth.monthKey)
                setMonthData(restoredMonth)
              }
              setSampleMode(false)
              setSettingsOpen(false)
            }}
            onClearSampleData={handleClearSampleData}
            onResetAllData={() => {
              try {
                localStorage.removeItem('htp_notes_v1')
                localStorage.removeItem('htp_timer_v1')
                localStorage.removeItem('htp_simple_mode_v1')
                localStorage.removeItem('mugen_goals_tasks_v1')
                localStorage.removeItem('mugen_reminders_v1')
              } catch {
                // ignore
              }
              const freshMonth = clearSampleData(activeMonthKey)
              setUndoStack([])
              setRedoStack([])
              setMonthData(freshMonth)
              setSampleMode(false)
              setNotesStore(loadNotesStore())
              setGoalsTasksStore(resetGoalsTasksStore(true))
              setRemindersStore(resetRemindersStore(true))
              const cleanTimer = loadTimerStore()
              const emptyTimer: TimerStore = { ...cleanTimer, sessions: [] }
              saveTimerStore(emptyTimer)
              setTimerStore(emptyTimer)
              pushToast('All Habits, Goals, Tasks, Notes & Timer data reset')
            }}
            onTestReminder={async () => {
              if (typeof Notification === 'undefined') {
                setCelebration({
                  message: 'Browser notifications are not supported here.',
                  confetti: false,
                })
                return
              }
              if (Notification.permission === 'default') {
                await Notification.requestPermission()
              }
              if (Notification.permission === 'granted') {
                new Notification('MUGEN ∞', {
                  body: 'Daily check-in reminder is active!',
                })
              } else {
                setCelebration({
                  message: 'Enable notification permission in browser settings.',
                  confetti: false,
                })
              }
            }}
          />
        )}

        <CelebrationOverlay
          message={celebration?.message ?? null}
          showConfetti={celebration?.confetti ?? false}
          animationsEnabled={settings.animationsEnabled}
          onDismiss={() => setCelebration(null)}
        />

        {globalSearchOpen && (
          <GlobalSearchModal
            habits={monthData.dailyHabits}
            tasks={goalsTasksStore.tasks}
            goals={goalsTasksStore.goals}
            reminders={remindersStore.reminders}
            pages={notesStore.pages}
            sessions={timerStore.sessions}
            onSelectHabit={() => {
              setActiveTab('habits')
              setGlobalSearchOpen(false)
            }}
            onSelectGoalOrTask={() => {
              setActiveTab('goals')
              setGlobalSearchOpen(false)
            }}
            onSelectReminder={(id) => {
              setActiveTab('reminders')
              setExtSelectedReminderId(id)
              setGlobalSearchOpen(false)
            }}
            onSelectNote={(pageId) => {
              updateNotesStore((prev) => ({
                ...prev,
                activePageId: pageId,
              }))
              setActiveTab('notes')
              setGlobalSearchOpen(false)
            }}
            onSelectTimer={() => {
              setActiveTab('timer')
              setGlobalSearchOpen(false)
            }}
            onClose={() => setGlobalSearchOpen(false)}
          />
        )}

        {shortcutsOpen && (
          <ShortcutsModal onClose={() => setShortcutsOpen(false)} />
        )}

        {activeAlarm && (
          <AlarmModal
            event={activeAlarm.event}
            reminder={activeAlarm.reminder}
            category={remindersStore.categories.find(
              (c) => c.id === activeAlarm.reminder.categoryId,
            )}
            currency={remindersStore.settings.currency}
            missedWhileAsleep={activeAlarm.missedWhileAsleep}
            defaultSnoozeMinutes={remindersStore.settings.defaultSnoozeMinutes}
            onDone={(r) => handleCompleteReminderById(r.id)}
            onSnooze={(r, mins) => handleSnoozeReminderById(r.id, mins)}
            onSkip={(r) => handleSkipReminderById(r.id)}
            onOpen={(r) => {
              soundEngine.stopReminderAlarm()
              setActiveAlarm(null)
              setActiveTab('reminders')
              setExtSelectedReminderId(r.id)
            }}
            onDismiss={() => {
              soundEngine.stopReminderAlarm()
              void window.desktop?.stopHiddenAudio()
              setActiveAlarm(null)
            }}
          />
        )}

        <ToastContainer
          toasts={toasts}
          onDismiss={(id) =>
            setToasts((prev) => prev.filter((t) => t.id !== id))
          }
        />

        {isPremium && (
          <>
            <CommandPalette
              open={commandPaletteOpen}
              onClose={() => setCommandPaletteOpen(false)}
              habits={monthData.dailyHabits}
              tasks={goalsTasksStore.tasks}
              goals={goalsTasksStore.goals}
              reminders={remindersStore.reminders}
              pages={notesStore.pages}
              sessions={timerStore.sessions}
              onNavigate={setActiveTab}
              onSelectNote={(pageId) => {
                updateNotesStore((prev) => ({ ...prev, activePageId: pageId }))
                setActiveTab('notes')
              }}
              onCycleTheme={() => {
                const order = ['obsidian', 'ivory', 'system'] as const
                const next =
                  order[(order.indexOf(premiumPrefs.premiumTheme) + 1) % order.length]
                updatePremiumPrefs({ premiumTheme: next })
              }}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenProfile={() => setReportModalOpen(true)}
              onOpenSync={() => setSyncModalOpen(true)}
            />
            <PremiumReportModal
              open={reportModalOpen}
              onClose={() => setReportModalOpen(false)}
              userName={settings.userName || 'Member'}
              memberSince={settings.memberSince}
              monthLabel={`${getMonthName(month)} ${year}`}
              habitsDone={dailyStats.totalTicks}
              habitsGoal={dailyStats.totalGoalTicks}
              focusMinutes={timerAnalytics.monthMinutes}
              tasksCompleted={
                goalsTasksStore.tasks.filter((t) => !t.deletedAt && t.status === 'done')
                  .length
              }
              streakCount={dailyStats.topHabits[0]?.stats.currentStreak ?? 0}
              dailySeries={dailyStats.dayStats.slice(-14).map((d) => d.pct)}
              badges={gamification.badges}
            />
            {onboardingOpen && (
              <PremiumOnboarding
                prefs={premiumPrefs}
                onUpdatePrefs={updatePremiumPrefs}
                onRequestNotifications={async () => {
                  await notificationService.requestPermissions()
                }}
                onContinueWithGoogle={() => handleSignInGoogle()}
                onFinish={() => setOnboardingOpen(false)}
              />
            )}
          </>
        )}
      </div>
    </ErrorBoundary>
  )
}

export default DashboardApp
