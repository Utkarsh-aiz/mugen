export interface DesktopNotificationPayload {
  uid: string
  reminderId: string
  title: string
  body: string
  priority: 'low' | 'medium' | 'high' | 'critical'
  soundId: string
  volume: number
  toneShift: 'low' | 'medium' | 'high'
  repeatCount: number
  ringUntilDismissed: boolean
  ringDurationSec: number
  gentleWakeFadeIn: boolean
  muted: boolean
  soundOffStillNotify: boolean
  ttsEnabled: boolean
  dueLabel: string
  amountLabel?: string
  categoryEmoji?: string
  missedWhileAsleep?: boolean
}

export interface DesktopActionEvent {
  action: 'done' | 'snooze' | 'open' | 'quick-add-reminder' | 'toggle-timer' | 'mute-toggle'
  reminderId?: string
  snoozeMinutes?: number
}

export interface DesktopOAuthResult {
  idToken?: string
  accessToken?: string
  email?: string
  error?: string
}

export interface DesktopUpdateState {
  status: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error'
  version?: string
  progress?: number
  message?: string
}

export interface DesktopBridgeApi {
  isElectron: true
  platform: 'win32' | 'darwin' | 'linux' | string
  appVersion: string
  showNotification: (payload: DesktopNotificationPayload) => Promise<void>
  openCriticalAlarmWindow: (payload: DesktopNotificationPayload) => Promise<void>
  closeCriticalAlarmWindow: () => Promise<void>
  playHiddenAudio: (payload: DesktopNotificationPayload) => Promise<void>
  stopHiddenAudio: () => Promise<void>
  updateTrayState: (state: {
    overdueCount: number
    nextReminderTitle?: string | null
    nextReminderTime?: string | null
    timerRunning?: boolean
    timerText?: string | null
    timerProgress?: number
    muted?: boolean
  }) => Promise<void>
  syncSchedule: (events: Array<{
    uid: string
    reminderId: string
    scheduledAtMs: number
    title: string
    body: string
    priority: 'low' | 'medium' | 'high' | 'critical'
    soundId: string
  }>) => Promise<void>
  toggleMiniTimer: () => Promise<void>
  syncMiniTimerState: (state: {
    status: 'idle' | 'running' | 'paused'
    timeText: string
    taskLabel: string
    mode: string
  }) => Promise<void>
  setStartupLaunch: (enabled: boolean) => Promise<boolean>
  setMinimizeToTray: (enabled: boolean) => Promise<boolean>
  setGlobalShortcuts: (opts: { quickAdd?: string; timer?: string }) => Promise<void>
  saveExportFile: (opts: {
    defaultName: string
    filters: Array<{ name: string; extensions: string[] }>
    content: string
    encoding?: 'utf8' | 'base64'
  }) => Promise<{ canceled: boolean; filePath?: string }>
  openImportFile: (opts: {
    filters: Array<{ name: string; extensions: string[] }>
  }) => Promise<{ canceled: boolean; content?: string; filePath?: string }>
  googleOAuthLoopback: (
    opts: string | { clientId: string; clientSecret?: string },
  ) => Promise<DesktopOAuthResult>
  googleOAuthRefresh?: (opts: {
    clientId: string
    clientSecret?: string
  }) => Promise<DesktopOAuthResult>
  googleOAuthClear?: () => Promise<void>
  checkForUpdates: () => Promise<void>
  installUpdateNow: () => Promise<void>
  getUpdateState: () => Promise<DesktopUpdateState>
  getBuildInfo?: () => Promise<{
    distribution: 'nsis' | 'portable' | 'store' | 'desktop'
    version: string
    electron: string
    chromium: string
    platform: string
  }>
  windowControl?: (action: 'minimize' | 'maximize' | 'close' | 'isMaximized') => Promise<boolean>
  showContextMenu?: (
    items: Array<{ id?: string; label?: string; type?: 'separator' }>,
  ) => Promise<string | null>
  onUpdateState: (cb: (state: DesktopUpdateState) => void) => () => void
  onAction: (cb: (ev: DesktopActionEvent) => void) => () => void
  onDeepLink: (cb: (url: string) => void) => () => void
  onSystemResume: (cb: () => void) => () => void
  onMiniTimerCommand: (cb: (cmd: 'toggle' | 'reset') => void) => () => void
  onWindowFocus?: (cb: (focused: boolean) => void) => () => void
  onNativeThemeChanged?: (cb: (theme: 'dark' | 'light') => void) => () => void
}

declare global {
  interface Window {
    desktop?: DesktopBridgeApi
  }
}
