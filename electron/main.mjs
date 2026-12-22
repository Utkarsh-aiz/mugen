import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  Notification,
  powerMonitor,
  powerSaveBlocker,
  safeStorage,
  screen,
  session,
  shell,
  Tray,
} from 'electron'
import pkg from 'electron-updater'

const { autoUpdater } = pkg

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const distDir = path.join(rootDir, 'dist')
const isPremiumEdition =
  process.env.VITE_EDITION === 'premium' || app.getName() === 'Mugen Premium'
const buildIconsDir = path.join(
  rootDir,
  'build',
  isPremiumEdition ? 'icons-premium' : 'icons',
)

const APP_ID = isPremiumEdition ? 'com.mugen.premium' : 'com.mugen.timetable'
const PROTOCOL_SCHEME = isPremiumEdition ? 'mugen-premium' : 'mugen'
const APP_DISPLAY_NAME = isPremiumEdition ? 'Mugen Premium' : 'MUGEN'

function getWindowsDistribution() {
  if (process.platform !== 'win32') return 'desktop'
  if (process.windowsStore) return 'store'
  const exeDir = path.dirname(process.execPath)
  if (
    process.env.PORTABLE_EXECUTABLE_DIR ||
    fs.existsSync(path.join(exeDir, 'portable.dat'))
  ) {
    return 'portable'
  }
  return 'nsis'
}

const WIN_DISTRIBUTION = getWindowsDistribution()

// Portable mode: when portable.dat sits beside the .exe, store userData beside it
if (WIN_DISTRIBUTION === 'portable' && !process.env.PORTABLE_EXECUTABLE_DIR) {
  const exeDir = path.dirname(process.execPath)
  if (fs.existsSync(path.join(exeDir, 'portable.dat'))) {
    app.setPath('userData', path.join(exeDir, 'data'))
  }
}

if (process.platform === 'win32') {
  app.setAppUserModelId(APP_ID)
}

const gotSingleLock = app.requestSingleInstanceLock()
if (!gotSingleLock) {
  app.quit()
}

if (process.defaultApp && process.argv.length >= 2) {
  app.setAsDefaultProtocolClient(PROTOCOL_SCHEME, process.execPath, [
    path.resolve(process.argv[1]),
  ])
} else {
  app.setAsDefaultProtocolClient(PROTOCOL_SCHEME)
}

let mainWindow = null
let audioWindow = null
let alarmWindow = null
let miniTimerWindow = null
let tray = null
let localServer = null
let baseOrigin = process.env.ELECTRON_DEV_URL || ''
let isQuitting = false
let minimizeToTray = true
let firstTrayNoticeShown = false
let zenMode = false
let psbId = null
let pendingDeepLink = null
let scheduleCheckTimer = null

let trayState = {
  overdueCount: 0,
  nextReminderTitle: null,
  nextReminderTime: null,
  timerRunning: false,
  timerText: null,
  muted: false,
}

let inMainSchedule = []
const inMainFired = new Set()

let updateState = {
  status: 'idle',
  version: app.getVersion(),
  message: '',
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.ico': 'image/x-icon',
}

function getWindowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json')
}

function loadWindowState() {
  try {
    const raw = fs.readFileSync(getWindowStatePath(), 'utf8')
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed.width === 'number' && typeof parsed.height === 'number') {
      const displays = screen.getAllDisplays()
      const primary = screen.getPrimaryDisplay().workAreaSize
      const width = Math.min(Math.max(380, parsed.width), primary.width)
      const height = Math.min(Math.max(540, parsed.height), primary.height)
      const hasCoords = typeof parsed.x === 'number' && typeof parsed.y === 'number'
      const onScreen =
        hasCoords &&
        displays.some((d) => {
          const wa = d.workArea
          return (
            parsed.x >= wa.x - 40 &&
            parsed.x < wa.x + wa.width - 40 &&
            parsed.y >= wa.y - 40 &&
            parsed.y < wa.y + wa.height - 40
          )
        })
      return onScreen
        ? { width, height, x: parsed.x, y: parsed.y, maximized: Boolean(parsed.maximized) }
        : { width, height, maximized: Boolean(parsed.maximized) }
    }
  } catch {
    // ignore
  }
  return { width: 1280, height: 840 }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return
  try {
    const bounds = win.getBounds()
    fs.writeFileSync(
      getWindowStatePath(),
      JSON.stringify({
        ...bounds,
        maximized: win.isMaximized(),
      }),
    )
  } catch {
    // ignore
  }
}

function resolveAppIconPath(preferred = 'icon-512.png') {
  const candidate = path.join(buildIconsDir, preferred)
  if (fs.existsSync(candidate)) return candidate
  const fallback = path.join(rootDir, 'public', 'icon-192.svg')
  return fs.existsSync(fallback) ? fallback : undefined
}

function startStaticDistServer() {
  if (baseOrigin) return Promise.resolve(baseOrigin)
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
      let pathname = decodeURIComponent(reqUrl.pathname)
      if (pathname === '/') pathname = '/index.html'
      const safePath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '')
      let filePath = path.join(distDir, safePath)
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html')
      }
      const ext = path.extname(filePath).toLowerCase()
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      })
      fs.createReadStream(filePath).pipe(res)
    })

    server.on('error', () => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address()
        baseOrigin = `http://127.0.0.1:${addr.port}`
        localServer = server
        resolve(baseOrigin)
      })
    })

    // Deterministic loopback port preserves localStorage & IndexedDB origin across restarts
    server.listen(4179, '127.0.0.1', () => {
      baseOrigin = 'http://127.0.0.1:4179'
      localServer = server
      resolve(baseOrigin)
    })
  })
}

function applyStrictCsp() {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://apis.google.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      "media-src 'self' data: blob:",
      "connect-src 'self' http://127.0.0.1:* http://localhost:* http://192.168.*.*:* http://10.*.*.*:* https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://oauth2.googleapis.com https://content-firebaseappcheck.googleapis.com https://www.google.com https://www.gstatic.com https://api.open-meteo.com https://geocoding-api.open-meteo.com https://github.com https://api.github.com",
      "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com https://www.google.com",
    ].join('; ')

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    })
  })
}

function buildAppMenu() {
  const template = [
    {
      label: APP_DISPLAY_NAME,
      submenu: [
        {
          label: `About ${APP_DISPLAY_NAME}`,
          click: () => {
            void dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: `About ${APP_DISPLAY_NAME}`,
              message: `${APP_DISPLAY_NAME} v${app.getVersion()}`,
              detail: [
                `Distribution: ${WIN_DISTRIBUTION.toUpperCase()}`,
                `Electron ${process.versions.electron} · Chromium ${process.versions.chrome}`,
                'Local-first Habits, Notes, Focus Timer, Goals & Reminders across Web, Android, and Desktop.',
              ].join('\n'),
            })
          },
        },
        {
          label: 'Check for Updates',
          click: () => void triggerUpdateCheck(),
        },
        { type: 'separator' },
        {
          label: `Quit ${APP_DISPLAY_NAME}`,
          accelerator: 'CommandOrControl+Q',
          click: () => {
            isQuitting = true
            app.quit()
          },
        },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        {
          label: 'Zen Focus Mode',
          accelerator: 'F11',
          click: () => {
            zenMode = !zenMode
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.setMenuBarVisibility(!zenMode)
              mainWindow.setFullScreen(zenMode)
            }
          },
        },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function rebuildTrayMenu() {
  if (!tray) return
  const nextLabel = trayState.nextReminderTitle
    ? `Next: ${trayState.nextReminderTitle}${trayState.nextReminderTime ? ` (${trayState.nextReminderTime})` : ''}`
    : 'No upcoming reminders'
  const timerLabel = trayState.timerRunning
    ? `Pause Focus Timer (${trayState.timerText || ''})`
    : 'Start Focus Timer'

  const menu = Menu.buildFromTemplate([
    { label: `Open ${APP_DISPLAY_NAME}`, click: showMainWindow },
    { label: nextLabel, enabled: false },
    { type: 'separator' },
    {
      label: timerLabel,
      click: () => mainWindow?.webContents.send('desktop:action', { action: 'toggle-timer' }),
    },
    {
      label: 'Quick Add Reminder',
      click: () => {
        showMainWindow()
        mainWindow?.webContents.send('desktop:action', { action: 'quick-add-reminder' })
      },
    },
    {
      label: 'Floating Mini Timer',
      click: () => toggleMiniTimerWindow(),
    },
    {
      label: 'Mute Alarms',
      type: 'checkbox',
      checked: Boolean(trayState.muted),
      click: () => mainWindow?.webContents.send('desktop:action', { action: 'mute-toggle' }),
    },
    { type: 'separator' },
    {
      label: 'Check for Updates',
      click: () => void triggerUpdateCheck(),
    },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true
        app.quit()
      },
    },
  ])
  tray.setContextMenu(menu)
  const tooltip =
    trayState.overdueCount > 0
      ? `${APP_DISPLAY_NAME} · ${trayState.overdueCount} overdue reminder(s)`
      : isPremiumEdition
        ? `${APP_DISPLAY_NAME} · Your time, limitless.`
        : 'MUGEN · Infinite Flow'
  tray.setToolTip(tooltip)

  if (process.platform === 'darwin' || process.platform === 'linux') {
    app.setBadgeCount(trayState.overdueCount || 0)
  }
}

function resolveTrayIconPath() {
  if (!isPremiumEdition) {
    return resolveAppIconPath('icon-32.png') || resolveAppIconPath('icon-192.png')
  }
  if (process.platform === 'win32') {
    const variant = nativeTheme.shouldUseDarkColors ? 'tray-light.png' : 'tray-dark.png'
    return resolveAppIconPath(variant) || resolveAppIconPath('icon-32.png')
  }
  return resolveAppIconPath('icon-32.png') || path.join(rootDir, 'public', 'tray-mugen-premium.svg')
}

function createTray() {
  const iconPath = resolveTrayIconPath()
  let img = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty()
  if (!img.isEmpty()) {
    img = img.resize({ width: 18, height: 18 })
    if (isPremiumEdition && process.platform === 'darwin') {
      img.setTemplateImage(true)
    }
  }
  tray = new Tray(img)
  tray.on('click', showMainWindow)
  tray.on('double-click', showMainWindow)
  rebuildTrayMenu()
}

function createAudioWindow() {
  audioWindow = new BrowserWindow({
    width: 200,
    height: 120,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  })
  void audioWindow.loadFile(path.join(__dirname, 'audio.html'))
}

function openCriticalAlarmWindow(payload) {
  if (alarmWindow && !alarmWindow.isDestroyed()) {
    alarmWindow.webContents.send('desktop:alarm-data', payload)
    alarmWindow.show()
    alarmWindow.focus()
    return
  }

  alarmWindow = new BrowserWindow({
    width: 390,
    height: 310,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    backgroundColor: '#1c1c22',
    icon: resolveAppIconPath('icon-256.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  })
  alarmWindow.setAlwaysOnTop(true, 'screen-saver')
  alarmWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  void alarmWindow.loadFile(
    path.join(__dirname, isPremiumEdition ? 'alarm-premium.html' : 'alarm.html'),
  )
  alarmWindow.webContents.once('did-finish-load', () => {
    alarmWindow?.webContents.send('desktop:alarm-data', payload)
  })
  alarmWindow.on('closed', () => {
    alarmWindow = null
  })

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.flashFrame(true)
  }
}

function toggleMiniTimerWindow() {
  if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
    miniTimerWindow.close()
    miniTimerWindow = null
    return
  }
  miniTimerWindow = new BrowserWindow({
    width: 250,
    height: 92,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  })
  miniTimerWindow.setAlwaysOnTop(true, 'floating')
  if (process.platform === 'win32' && isPremiumEdition) {
    try {
      miniTimerWindow.setBackgroundMaterial?.('acrylic')
    } catch {
      // fallback on Windows 10
    }
  }
  // Snap mini timer to screen edges within 16px
  miniTimerWindow.on('move', () => {
    if (!miniTimerWindow || miniTimerWindow.isDestroyed()) return
    const bounds = miniTimerWindow.getBounds()
    const wa = screen.getDisplayMatching(bounds).workArea
    const snap = 16
    let nextX = bounds.x
    let nextY = bounds.y
    if (Math.abs(bounds.x - wa.x) < snap) nextX = wa.x
    else if (Math.abs(bounds.x + bounds.width - (wa.x + wa.width)) < snap) {
      nextX = wa.x + wa.width - bounds.width
    }
    if (Math.abs(bounds.y - wa.y) < snap) nextY = wa.y
    else if (Math.abs(bounds.y + bounds.height - (wa.y + wa.height)) < snap) {
      nextY = wa.y + wa.height - bounds.height
    }
    if (nextX !== bounds.x || nextY !== bounds.y) {
      miniTimerWindow.setPosition(nextX, nextY)
    }
  })
  void miniTimerWindow.loadFile(
    path.join(__dirname, isPremiumEdition ? 'mini-timer-premium.html' : 'mini-timer.html'),
  )
  miniTimerWindow.on('closed', () => {
    miniTimerWindow = null
  })
}

function updatePowerBlocker() {
  const shouldPreventSleep = Boolean(trayState.timerRunning) || Boolean(alarmWindow && !alarmWindow.isDestroyed())
  if (shouldPreventSleep && psbId === null) {
    psbId = powerSaveBlocker.start('prevent-app-suspension')
  } else if (!shouldPreventSleep && psbId !== null) {
    powerSaveBlocker.stop(psbId)
    psbId = null
  }
}

function createMainWindow() {
  const state = loadWindowState()
  const startHidden = process.argv.includes('--hidden')

  const winOpts = {
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 380,
    minHeight: 540,
    show: isPremiumEdition ? false : !startHidden,
    icon: resolveAppIconPath('icon-512.png'),
    backgroundColor: isPremiumEdition
      ? nativeTheme.shouldUseDarkColors
        ? '#0D0D10'
        : '#FAF8F5'
      : nativeTheme.shouldUseDarkColors
        ? '#16161B'
        : '#FAF7F9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      backgroundThrottling: false,
    },
  }

  if (isPremiumEdition) {
    winOpts.titleBarStyle = process.platform === 'darwin' ? 'hiddenInset' : 'hidden'
    if (process.platform !== 'darwin') {
      winOpts.titleBarOverlay = {
        color: '#00000000',
        symbolColor: nativeTheme.shouldUseDarkColors ? '#F4F3F0' : '#161513',
        height: 44,
      }
    }
    if (process.platform === 'win32') {
      winOpts.backgroundMaterial = 'mica'
    }
    if (process.platform === 'darwin') {
      winOpts.vibrancy = 'sidebar'
    }
  }

  mainWindow = new BrowserWindow(winOpts)

  if (isPremiumEdition && !startHidden) {
    mainWindow.once('ready-to-show', () => {
      mainWindow?.show()
    })
  }

  mainWindow.on('focus', () => {
    mainWindow?.webContents.send('desktop:window-focus', true)
  })
  mainWindow.on('blur', () => {
    mainWindow?.webContents.send('desktop:window-focus', false)
  })

  if (state.maximized && !startHidden) {
    mainWindow.maximize()
  }

  // Block external navigation & open external links in OS default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!targetUrl.startsWith(baseOrigin)) {
      event.preventDefault()
      if (/^https?:\/\//i.test(targetUrl)) {
        void shell.openExternal(targetUrl)
      }
    }
  })

  mainWindow.on('resize', () => saveWindowState(mainWindow))
  mainWindow.on('move', () => saveWindowState(mainWindow))

  mainWindow.on('close', (e) => {
    if (!isQuitting && minimizeToTray) {
      e.preventDefault()
      mainWindow.hide()
      if (!firstTrayNoticeShown && Notification.isSupported()) {
        firstTrayNoticeShown = true
        new Notification({
          title: `${APP_DISPLAY_NAME} is still running`,
          body: 'Minimized to system tray so your reminders & timers keep running. Click Quit in tray to exit.',
          icon: resolveAppIconPath('icon-192.png'),
        }).show()
      }
    }
  })

  mainWindow.on('focus', () => {
    mainWindow?.flashFrame(false)
  })

  void mainWindow.loadURL(baseOrigin)
  mainWindow.webContents.once('did-finish-load', () => {
    if (pendingDeepLink) {
      mainWindow?.webContents.send('desktop:deep-link', pendingDeepLink)
      pendingDeepLink = null
    }
  })
}

function showOsNotification(payload) {
  if (!Notification.isSupported()) return
  if (payload.muted && !payload.soundOffStillNotify) return
  const opts = {
    title: payload.title,
    body: payload.missedWhileAsleep
      ? `⚠️ Missed while PC slept · ${payload.body}`
      : payload.body,
    icon: resolveAppIconPath('icon-192.png'),
    silent: true, // Hidden audio window plays our custom Web Audio / WAV sound
    urgency: payload.priority === 'critical' ? 'critical' : 'normal',
  }
  if (process.platform === 'darwin') {
    opts.actions = [
      { type: 'button', text: 'Done' },
      { type: 'button', text: 'Snooze 10m' },
    ]
  }
  const n = new Notification(opts)
  n.on('click', () => {
    showMainWindow()
    mainWindow?.webContents.send('desktop:action', {
      action: 'open',
      reminderId: payload.reminderId,
    })
  })
  n.on('action', (_ev, index) => {
    mainWindow?.webContents.send('desktop:action', {
      action: index === 0 ? 'done' : 'snooze',
      reminderId: payload.reminderId,
      snoozeMinutes: 10,
    })
  })
  n.show()
}

function registerShortcuts(
  quickAddAccel = 'CommandOrControl+Shift+N',
  timerAccel = 'CommandOrControl+Shift+Space',
) {
  globalShortcut.unregisterAll()
  try {
    globalShortcut.register(quickAddAccel, () => {
      showMainWindow()
      mainWindow?.webContents.send('desktop:action', { action: 'quick-add-reminder' })
    })
  } catch {
    // ignore invalid accelerator
  }
  try {
    globalShortcut.register(timerAccel, () => {
      mainWindow?.webContents.send('desktop:action', { action: 'toggle-timer' })
    })
  } catch {
    // ignore
  }
}

function startMainScheduleWatchdog() {
  if (scheduleCheckTimer) clearInterval(scheduleCheckTimer)
  scheduleCheckTimer = setInterval(() => {
    const now = Date.now()
    for (const ev of inMainSchedule) {
      if (inMainFired.has(ev.uid)) continue
      if (ev.scheduledAtMs <= now) {
        inMainFired.add(ev.uid)
        const missed = now - ev.scheduledAtMs > 120_000
        if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) {
          showOsNotification({
            ...ev,
            missedWhileAsleep: missed,
            muted: trayState.muted,
            soundOffStillNotify: true,
          })
          if (!trayState.muted) {
            audioWindow?.webContents.send('desktop:audio-cmd', {
              type: 'play',
              payload: { ...ev, volume: 0.85, repeatCount: ev.priority === 'critical' ? 5 : 2 },
              baseOrigin,
            })
          }
          if (ev.priority === 'critical') {
            openCriticalAlarmWindow({ ...ev, missedWhileAsleep: missed })
          }
        }
      }
    }
  }, 5000)
}

function base64UrlEncode(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

function getOAuthRefreshPath() {
  return path.join(app.getPath('userData'), 'oauth-refresh.enc')
}

function saveEncryptedRefreshToken(refreshToken) {
  if (!refreshToken) return
  try {
    if (safeStorage.isEncryptionAvailable()) {
      const encrypted = safeStorage.encryptString(refreshToken)
      fs.writeFileSync(getOAuthRefreshPath(), encrypted)
    }
  } catch {
    // Ignore storage write error; never store unencrypted fallback
  }
}

function loadEncryptedRefreshToken() {
  try {
    const file = getOAuthRefreshPath()
    if (!fs.existsSync(file) || !safeStorage.isEncryptionAvailable()) return null
    const buf = fs.readFileSync(file)
    return safeStorage.decryptString(buf)
  } catch {
    return null
  }
}

function clearEncryptedRefreshToken() {
  try {
    const file = getOAuthRefreshPath()
    if (fs.existsSync(file)) fs.unlinkSync(file)
  } catch {
    // ignore
  }
}

async function exchangeOAuthCode({
  code,
  clientId,
  clientSecret,
  redirectUri,
  codeVerifier,
}) {
  const body = new URLSearchParams()
  body.set('grant_type', 'authorization_code')
  body.set('code', code)
  body.set('client_id', clientId)
  if (clientSecret) body.set('client_secret', clientSecret)
  body.set('redirect_uri', redirectUri)
  body.set('code_verifier', codeVerifier)

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    return {
      error:
        data.error_description || data.error || `Token exchange failed (${res.status})`,
    }
  }
  if (data.refresh_token) {
    saveEncryptedRefreshToken(String(data.refresh_token))
  }
  return {
    idToken: data.id_token || undefined,
    accessToken: data.access_token || undefined,
  }
}

async function refreshDesktopGoogleOAuth(opts) {
  const clientId = typeof opts === 'string' ? opts : opts?.clientId
  const clientSecret =
    (typeof opts === 'object' ? opts?.clientSecret : undefined) ||
    process.env.VITE_GOOGLE_OAUTH_CLIENT_SECRET ||
    undefined
  if (!clientId) return { error: 'Missing OAuth clientId' }

  const refreshToken = loadEncryptedRefreshToken()
  if (!refreshToken) return { error: 'No stored desktop session' }

  const body = new URLSearchParams()
  body.set('grant_type', 'refresh_token')
  body.set('client_id', clientId)
  if (clientSecret) body.set('client_secret', clientSecret)
  body.set('refresh_token', refreshToken)

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      if (data.error === 'invalid_grant') clearEncryptedRefreshToken()
      return { error: data.error_description || data.error || 'Refresh failed' }
    }
    if (data.refresh_token) saveEncryptedRefreshToken(String(data.refresh_token))
    return {
      idToken: data.id_token || undefined,
      accessToken: data.access_token || undefined,
    }
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Network error during refresh' }
  }
}

async function runSystemBrowserGoogleOAuth(opts) {
  const clientId = typeof opts === 'string' ? opts : opts?.clientId
  const clientSecret =
    (typeof opts === 'object' ? opts?.clientSecret : undefined) ||
    process.env.VITE_GOOGLE_OAUTH_CLIENT_SECRET ||
    undefined

  return new Promise((resolve) => {
    const stateToken = crypto.randomBytes(16).toString('hex')
    const codeVerifier = base64UrlEncode(crypto.randomBytes(32))
    const codeChallenge = base64UrlEncode(
      crypto.createHash('sha256').update(codeVerifier).digest(),
    )
    let redirectUri = ''
    let settled = false
    const finish = (res) => {
      if (settled) return
      settled = true
      try {
        server.close()
      } catch {}
      resolve(res)
    }

    const renderHtml = (ok, title, subtitle) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>
      body{font-family:system-ui,-apple-system,sans-serif;background:#FAF7F9;color:#221D24;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
      .card{background:#fff;border:1px solid #E4DCE1;border-radius:18px;padding:32px 36px;max-width:420px;text-align:center;box-shadow:0 8px 28px rgba(36,20,32,.08)}
      .badge{display:inline-block;padding:6px 14px;border-radius:999px;font-weight:700;font-size:13px;background:${ok ? '#E3F4E8' : '#FDE8E8'};color:${ok ? '#1F5B32' : '#8C2323'}}
      h2{margin:16px 0 8px}p{color:#534A58;font-size:14px;line-height:1.5}
    </style></head><body><div class="card"><span class="badge">${ok ? 'MUGEN Connected' : 'Sign-In Notice'}</span><h2>${title}</h2><p>${subtitle}</p></div></body></html>`

    const server = http.createServer(async (req, res) => {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1')
      if (reqUrl.pathname === '/oauth/callback') {
        const returnedState = reqUrl.searchParams.get('state')
        const code = reqUrl.searchParams.get('code')
        const error = reqUrl.searchParams.get('error')

        if (error) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(
            renderHtml(
              false,
              'Sign-In Canceled',
              'Google sign-in was canceled. You can close this tab and return to MUGEN.',
            ),
          )
          finish({ error: error === 'access_denied' ? 'Google Sign-In canceled' : error })
          return
        }

        if (returnedState !== stateToken || !code) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' })
          res.end(
            renderHtml(
              false,
              'Invalid OAuth Response',
              'State mismatch or missing authorization code. Close this tab and retry in MUGEN.',
            ),
          )
          finish({ error: 'OAuth state mismatch' })
          return
        }

        const exchanged = await exchangeOAuthCode({
          code,
          clientId,
          clientSecret,
          redirectUri,
          codeVerifier,
        })

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        if (exchanged.error) {
          res.end(
            renderHtml(
              false,
              'Could Not Complete Sign-In',
              'Please close this tab, return to MUGEN, and try again.',
            ),
          )
        } else {
          res.end(
            renderHtml(
              true,
              'Signed in to MUGEN!',
              'You can safely close this browser tab and return to the MUGEN desktop app.',
            ),
          )
        }
        showMainWindow()
        finish(exchanged)
        return
      }
      res.writeHead(404)
      res.end()
    })

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port
      redirectUri = `http://127.0.0.1:${port}/oauth/callback`
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
      authUrl.searchParams.set('client_id', clientId)
      authUrl.searchParams.set('redirect_uri', redirectUri)
      authUrl.searchParams.set('response_type', 'code')
      authUrl.searchParams.set('scope', 'openid email profile')
      authUrl.searchParams.set('code_challenge', codeChallenge)
      authUrl.searchParams.set('code_challenge_method', 'S256')
      authUrl.searchParams.set('access_type', 'offline')
      authUrl.searchParams.set('state', stateToken)
      authUrl.searchParams.set('prompt', 'consent select_account')
      void shell.openExternal(authUrl.toString())
    })

    setTimeout(() => finish({ error: 'Google Sign-In timed out (3 min)' }), 180_000)
  })
}

async function triggerUpdateCheck() {
  if (WIN_DISTRIBUTION === 'store') {
    updateState = {
      status: 'not-available',
      version: app.getVersion(),
      message: 'Updates are managed automatically by the Microsoft Store.',
    }
    mainWindow?.webContents.send('desktop:update-state', updateState)
    return
  }
  if (WIN_DISTRIBUTION === 'portable') {
    updateState = {
      status: 'not-available',
      version: app.getVersion(),
      message: 'Portable build — download updates from GitHub Releases.',
    }
    mainWindow?.webContents.send('desktop:update-state', updateState)
    return
  }
  if (!app.isPackaged) {
    updateState = {
      status: 'not-available',
      version: app.getVersion(),
      message: 'Auto-update checks GitHub Releases in packaged builds.',
    }
    mainWindow?.webContents.send('desktop:update-state', updateState)
    return
  }
  try {
    updateState = { status: 'checking', message: 'Checking for updates...' }
    mainWindow?.webContents.send('desktop:update-state', updateState)
    await autoUpdater.checkForUpdates()
  } catch (err) {
    updateState = {
      status: 'error',
      message: err instanceof Error ? err.message : 'Update check failed',
    }
    mainWindow?.webContents.send('desktop:update-state', updateState)
  }
}

function setupAutoUpdater() {
  if (!app.isPackaged || WIN_DISTRIBUTION === 'store' || WIN_DISTRIBUTION === 'portable') {
    return
  }
  autoUpdater.autoDownload = true
  autoUpdater.on('update-available', (info) => {
    updateState = {
      status: 'available',
      version: info.version,
      message: `Update v${info.version} available — downloading...`,
    }
    mainWindow?.webContents.send('desktop:update-state', updateState)
  })
  autoUpdater.on('update-not-available', () => {
    updateState = {
      status: 'not-available',
      version: app.getVersion(),
      message: 'You are on the latest version.',
    }
    mainWindow?.webContents.send('desktop:update-state', updateState)
  })
  autoUpdater.on('update-downloaded', (info) => {
    updateState = {
      status: 'downloaded',
      version: info.version,
      message: `Update v${info.version} ready — restart to install`,
    }
    mainWindow?.webContents.send('desktop:update-state', updateState)
  })
}

function registerIpc() {
  ipcMain.handle('desktop:show-notification', (_ev, payload) => {
    showOsNotification(payload)
  })
  ipcMain.handle('desktop:open-alarm-window', (_ev, payload) => {
    openCriticalAlarmWindow(payload)
    updatePowerBlocker()
  })
  ipcMain.handle('desktop:close-alarm-window', () => {
    if (alarmWindow && !alarmWindow.isDestroyed()) alarmWindow.close()
    updatePowerBlocker()
  })
  ipcMain.handle('desktop:play-hidden-audio', (_ev, payload) => {
    audioWindow?.webContents.send('desktop:audio-cmd', {
      type: 'play',
      payload,
      baseOrigin,
    })
  })
  ipcMain.handle('desktop:stop-hidden-audio', () => {
    audioWindow?.webContents.send('desktop:audio-cmd', { type: 'stop' })
  })
  ipcMain.handle('desktop:update-tray', (_ev, next) => {
    trayState = { ...trayState, ...next }
    rebuildTrayMenu()
    updatePowerBlocker()
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (next?.timerRunning && typeof next.timerProgress === 'number') {
        mainWindow.setProgressBar(Math.max(0, Math.min(1, next.timerProgress)))
      } else {
        mainWindow.setProgressBar(-1)
      }
      if (process.platform === 'win32') {
        const overdue = Number(next?.overdueCount || 0)
        if (overdue > 0) {
          const badgeSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="8" fill="#D4B270"/><text x="8" y="11.5" font-size="10" font-weight="700" font-family="Segoe UI, sans-serif" text-anchor="middle" fill="#09090B">${overdue > 9 ? '9+' : overdue}</text></svg>`
          const badgeImg = nativeImage.createFromDataURL(
            `data:image/svg+xml;base64,${Buffer.from(badgeSvg).toString('base64')}`,
          )
          mainWindow.setOverlayIcon(badgeImg, `${overdue} overdue reminder(s)`)
        } else {
          mainWindow.setOverlayIcon(null, '')
        }
        const iconPath = resolveAppIconPath('icon-32.png')
        const playIcon = iconPath ? nativeImage.createFromPath(iconPath) : nativeImage.createEmpty()
        mainWindow.setThumbarButtons([
          {
            tooltip: next?.timerRunning ? 'Pause Focus Timer' : 'Start Focus Timer',
            icon: playIcon,
            click: () => mainWindow?.webContents.send('desktop:action', { action: 'toggle-timer' }),
          },
        ])
      }
    }
  })
  ipcMain.handle('desktop:get-build-info', () => ({
    distribution: WIN_DISTRIBUTION,
    version: app.getVersion(),
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    platform: process.platform,
  }))
  ipcMain.handle('desktop:window-control', (_ev, action) => {
    if (!mainWindow || mainWindow.isDestroyed()) return false
    if (action === 'minimize') mainWindow.minimize()
    else if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize()
      else mainWindow.maximize()
    } else if (action === 'close') mainWindow.close()
    else if (action === 'isMaximized') return mainWindow.isMaximized()
    return true
  })
  ipcMain.handle('desktop:show-context-menu', (_ev, items) => {
    if (!Array.isArray(items) || !mainWindow || mainWindow.isDestroyed()) return null
    return new Promise((resolve) => {
      const menu = Menu.buildFromTemplate(
        items.map((item) =>
          item.type === 'separator'
            ? { type: 'separator' }
            : {
                label: String(item.label || ''),
                click: () => resolve(item.id),
              },
        ),
      )
      menu.popup({
        window: mainWindow,
        callback: () => resolve(null),
      })
    })
  })
  ipcMain.handle('desktop:sync-schedule', (_ev, events) => {
    inMainSchedule = Array.isArray(events) ? events : []
  })
  ipcMain.handle('desktop:toggle-mini-timer', () => {
    toggleMiniTimerWindow()
  })
  ipcMain.handle('desktop:sync-mini-timer', (_ev, state) => {
    if (miniTimerWindow && !miniTimerWindow.isDestroyed()) {
      miniTimerWindow.webContents.send('desktop:mini-timer-data', state)
    }
  })
  ipcMain.handle('desktop:set-startup', (_ev, enabled) => {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      args: enabled ? ['--hidden'] : [],
    })
    return Boolean(enabled)
  })
  ipcMain.handle('desktop:set-minimize-to-tray', (_ev, enabled) => {
    minimizeToTray = Boolean(enabled)
    return minimizeToTray
  })
  ipcMain.handle('desktop:set-shortcuts', (_ev, opts) => {
    registerShortcuts(opts?.quickAdd, opts?.timer)
  })
  ipcMain.handle('desktop:save-file', async (_ev, opts) => {
    const res = await dialog.showSaveDialog(mainWindow, {
      defaultPath: opts.defaultName,
      filters: opts.filters,
    })
    if (res.canceled || !res.filePath) return { canceled: true }
    fs.writeFileSync(
      res.filePath,
      opts.encoding === 'base64'
        ? Buffer.from(opts.content, 'base64')
        : opts.content,
    )
    return { canceled: false, filePath: res.filePath }
  })
  ipcMain.handle('desktop:open-file', async (_ev, opts) => {
    const res = await dialog.showOpenDialog(mainWindow, {
      properties: ['openFile'],
      filters: opts.filters,
    })
    if (res.canceled || !res.filePaths[0]) return { canceled: true }
    const content = fs.readFileSync(res.filePaths[0], 'utf8')
    return { canceled: false, content, filePath: res.filePaths[0] }
  })
  ipcMain.handle('desktop:google-oauth', async (_ev, opts) => {
    return runSystemBrowserGoogleOAuth(opts)
  })
  ipcMain.handle('desktop:google-oauth-refresh', async (_ev, opts) => {
    return refreshDesktopGoogleOAuth(opts)
  })
  ipcMain.handle('desktop:google-oauth-clear', () => {
    clearEncryptedRefreshToken()
  })
  ipcMain.handle('desktop:check-updates', () => triggerUpdateCheck())
  ipcMain.handle('desktop:install-update', () => {
    isQuitting = true
    autoUpdater.quitAndInstall()
  })
  ipcMain.handle('desktop:get-update-state', () => updateState)

  ipcMain.handle('desktop:aux-alarm-action', (_ev, { action, reminderId, snoozeMinutes }) => {
    audioWindow?.webContents.send('desktop:audio-cmd', { type: 'stop' })
    if (alarmWindow && !alarmWindow.isDestroyed()) alarmWindow.close()
    if (action === 'open') showMainWindow()
    mainWindow?.webContents.send('desktop:action', {
      action,
      reminderId,
      snoozeMinutes,
    })
    updatePowerBlocker()
  })
  ipcMain.handle('desktop:aux-mini-cmd', (_ev, cmd) => {
    mainWindow?.webContents.send('desktop:mini-timer-cmd', cmd)
  })
}

app.on('second-instance', (_ev, argv) => {
  showMainWindow()
  const deepUrl = argv.find((a) => a.startsWith(`${PROTOCOL_SCHEME}://`))
  if (deepUrl) {
    mainWindow?.webContents.send('desktop:deep-link', deepUrl)
  }
})

app.on('open-url', (ev, url) => {
  ev.preventDefault()
  if (mainWindow && !mainWindow.isDestroyed()) {
    showMainWindow()
    mainWindow.webContents.send('desktop:deep-link', url)
  } else {
    pendingDeepLink = url
  }
})

app.whenReady().then(async () => {
  process.env.MUGEN_APP_VERSION = app.getVersion()
  await startStaticDistServer()
  applyStrictCsp()
  buildAppMenu()
  registerIpc()
  createMainWindow()
  createAudioWindow()
  createTray()
  registerShortcuts()
  startMainScheduleWatchdog()
  setupAutoUpdater()
  void triggerUpdateCheck()

  powerMonitor.on('resume', () => {
    mainWindow?.webContents.send('desktop:system-resume')
  })
  powerMonitor.on('unlock-screen', () => {
    mainWindow?.webContents.send('desktop:system-resume')
  })
  powerMonitor.on('shutdown', () => {
    isQuitting = true
  })

  nativeTheme.on('updated', () => {
    mainWindow?.webContents.send(
      'desktop:native-theme-changed',
      nativeTheme.shouldUseDarkColors ? 'dark' : 'light',
    )
    if (isPremiumEdition && tray && process.platform === 'win32') {
      const iconPath = resolveTrayIconPath()
      if (iconPath) {
        const img = nativeImage.createFromPath(iconPath).resize({ width: 18, height: 18 })
        tray.setImage(img)
      }
    }
    if (isPremiumEdition && mainWindow && !mainWindow.isDestroyed() && process.platform !== 'darwin') {
      mainWindow.setTitleBarOverlay?.({
        color: '#00000000',
        symbolColor: nativeTheme.shouldUseDarkColors ? '#F4F3F0' : '#161513',
        height: 44,
      })
    }
  })

  if (process.platform === 'win32' && isPremiumEdition && typeof app.setUserTasks === 'function') {
    app.setUserTasks([
      {
        program: process.execPath,
        arguments: `${PROTOCOL_SCHEME}://action/new-reminder`,
        iconPath: process.execPath,
        iconIndex: 0,
        title: 'New Reminder',
        description: 'Create a reminder in Mugen Premium',
      },
      {
        program: process.execPath,
        arguments: `${PROTOCOL_SCHEME}://action/start-focus`,
        iconPath: process.execPath,
        iconIndex: 0,
        title: 'Start Focus',
        description: 'Start a focus session in Mugen Premium',
      },
      {
        program: process.execPath,
        arguments: `${PROTOCOL_SCHEME}://action/new-note`,
        iconPath: process.execPath,
        iconIndex: 0,
        title: 'New Note',
        description: 'Create a note in Mugen Premium',
      },
      {
        program: process.execPath,
        arguments: `${PROTOCOL_SCHEME}://tab/home`,
        iconPath: process.execPath,
        iconIndex: 0,
        title: 'Today',
        description: 'Open Today overview in Mugen Premium',
      },
    ])
  }

  app.on('activate', () => {
    showMainWindow()
  })
})

app.on('before-quit', () => {
  isQuitting = true
  globalShortcut.unregisterAll()
  if (psbId !== null) powerSaveBlocker.stop(psbId)
  if (scheduleCheckTimer) clearInterval(scheduleCheckTimer)
  if (localServer) {
    try {
      localServer.close()
    } catch {}
  }
})

app.on('window-all-closed', () => {
  // Keep app alive in tray unless Quit was chosen
  if (isQuitting && process.platform !== 'darwin') {
    app.quit()
  }
})
