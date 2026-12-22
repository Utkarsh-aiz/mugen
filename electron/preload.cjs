const { contextBridge, ipcRenderer } = require('electron')

function subscribe(channel, cb) {
  const listener = (_event, payload) => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

contextBridge.exposeInMainWorld('desktop', {
  isElectron: true,
  platform: process.platform,
  appVersion: process.env.MUGEN_APP_VERSION || '1.0.0',

  showNotification: (payload) => ipcRenderer.invoke('desktop:show-notification', payload),
  openCriticalAlarmWindow: (payload) => ipcRenderer.invoke('desktop:open-alarm-window', payload),
  closeCriticalAlarmWindow: () => ipcRenderer.invoke('desktop:close-alarm-window'),
  playHiddenAudio: (payload) => ipcRenderer.invoke('desktop:play-hidden-audio', payload),
  stopHiddenAudio: () => ipcRenderer.invoke('desktop:stop-hidden-audio'),
  updateTrayState: (state) => ipcRenderer.invoke('desktop:update-tray', state),
  syncSchedule: (events) => ipcRenderer.invoke('desktop:sync-schedule', events),
  toggleMiniTimer: () => ipcRenderer.invoke('desktop:toggle-mini-timer'),
  syncMiniTimerState: (state) => ipcRenderer.invoke('desktop:sync-mini-timer', state),
  setStartupLaunch: (enabled) => ipcRenderer.invoke('desktop:set-startup', Boolean(enabled)),
  setMinimizeToTray: (enabled) => ipcRenderer.invoke('desktop:set-minimize-to-tray', Boolean(enabled)),
  setGlobalShortcuts: (opts) => ipcRenderer.invoke('desktop:set-shortcuts', opts),
  saveExportFile: (opts) => ipcRenderer.invoke('desktop:save-file', opts),
  openImportFile: (opts) => ipcRenderer.invoke('desktop:open-file', opts),
  googleOAuthLoopback: (opts) => ipcRenderer.invoke('desktop:google-oauth', opts),
  googleOAuthRefresh: (opts) => ipcRenderer.invoke('desktop:google-oauth-refresh', opts),
  googleOAuthClear: () => ipcRenderer.invoke('desktop:google-oauth-clear'),
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-updates'),
  installUpdateNow: () => ipcRenderer.invoke('desktop:install-update'),
  getUpdateState: () => ipcRenderer.invoke('desktop:get-update-state'),
  getBuildInfo: () => ipcRenderer.invoke('desktop:get-build-info'),
  windowControl: (action) => ipcRenderer.invoke('desktop:window-control', action),
  showContextMenu: (items) => ipcRenderer.invoke('desktop:show-context-menu', items),

  onUpdateState: (cb) => subscribe('desktop:update-state', cb),
  onAction: (cb) => subscribe('desktop:action', cb),
  onDeepLink: (cb) => subscribe('desktop:deep-link', cb),
  onSystemResume: (cb) => subscribe('desktop:system-resume', cb),
  onMiniTimerCommand: (cb) => subscribe('desktop:mini-timer-cmd', cb),
  onWindowFocus: (cb) => subscribe('desktop:window-focus', cb),
  onNativeThemeChanged: (cb) => subscribe('desktop:native-theme-changed', cb),
})

// Internal helpers for auxiliary Electron windows (alarm / mini-timer / hidden audio)
contextBridge.exposeInMainWorld('desktopAux', {
  sendAlarmAction: (action, reminderId, snoozeMinutes) =>
    ipcRenderer.invoke('desktop:aux-alarm-action', { action, reminderId, snoozeMinutes }),
  sendMiniTimerCmd: (cmd) => ipcRenderer.invoke('desktop:aux-mini-cmd', cmd),
  onAudioCommand: (cb) => subscribe('desktop:audio-cmd', cb),
  onAlarmData: (cb) => subscribe('desktop:alarm-data', cb),
  onMiniTimerData: (cb) => subscribe('desktop:mini-timer-data', cb),
})
