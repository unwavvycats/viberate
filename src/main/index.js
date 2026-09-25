// src/main/index.js
const { app, BrowserWindow, screen, ipcMain, globalShortcut, Tray, Menu, shell } = require('electron')
const path = require('path')
const { startSidecar, stopSidecar, captureWindow, onSidecarStatus, SIDECAR_PORT } = require('./sidecarManager')
const { loadSettings, saveSettings, DEFAULT_HOTKEYS } = require('./settings')
const { log, logDir } = require('./logger')

const APP_ID = 'com.viberate.app'
const LOGIN_ITEM_NAME = 'Viberate'   // must match the value removed by build/installer.nsh

let overlayWindow = null
let settingsWindow = null
let tray = null
let appState = 'idle'   // 'idle' | 'recording' | 'transcribing'
let capturedHwnd = null
let sidecarStatus = null  // stored so late-loading windows still get the status
let hotkeyRegistered = false
let isQuitting = false

// --- Single instance ---

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  // Another Viberate is already running — it opens its settings window instead.
  app.quit()
} else {
  app.on('second-instance', () => showSettings())
}

// --- Window creation ---

function rendererUrl(windowType) {
  const query = `?window=${windowType}&port=${SIDECAR_PORT}`
  return process.env.NODE_ENV === 'development'
    ? `http://localhost:5173/${query}`
    : `file://${path.join(__dirname, '../renderer/index.html')}${query}`
}

function createOverlayWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  const W = 380, H = 56   // wide enough for the error messages
  overlayWindow = new BrowserWindow({
    width: W, height: H,
    x: Math.floor((width - W) / 2),
    y: height - H - 16,
    frame: false, transparent: true, alwaysOnTop: true,
    skipTaskbar: true, resizable: false, focusable: false, show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true, nodeIntegration: false,
    }
  })

  overlayWindow.loadURL(rendererUrl('overlay'))

  // Race condition fix: send status after window has finished loading
  overlayWindow.webContents.on('did-finish-load', () => {
    if (sidecarStatus !== null) {
      overlayWindow.webContents.send('viberate:sidecar-status', sidecarStatus)
    }
  })
}

function createSettingsWindow() {
  settingsWindow = new BrowserWindow({
    width: 800, height: 640, minWidth: 600, minHeight: 400,
    show: false, backgroundColor: '#0e0e10',
    icon: iconPath('icon', 'ico'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true, nodeIntegration: false,
    }
  })
  settingsWindow.setMenuBarVisibility(false)

  settingsWindow.loadURL(rendererUrl('settings'))

  // Closing the window just hides it; the app lives in the tray until Quit
  settingsWindow.on('close', (e) => {
    if (isQuitting) return
    e.preventDefault()
    settingsWindow.hide()
  })

  // Race condition fix: send status after window has finished loading
  settingsWindow.webContents.on('did-finish-load', () => {
    if (sidecarStatus !== null) {
      settingsWindow.webContents.send('viberate:sidecar-status', sidecarStatus)
    }
  })
}

function showSettings() {
  if (settingsWindow) {
    settingsWindow.show()
    settingsWindow.focus()
  }
}

// --- Tray ---

function iconPath(name, ext = 'png') {
  // Packaged: electron-builder copies resources/icons to resources/icons (extraResources)
  const dir = app.isPackaged
    ? path.join(process.resourcesPath, 'icons')
    : path.join(__dirname, '../../resources/icons')
  return path.join(dir, `${name}.${ext}`)
}

function prettyHotkey(accel) {
  return accel.replace('Control', 'Ctrl').split('+').join(' + ')
}

function createTray() {
  tray = new Tray(iconPath('tray-idle'))
  rebuildTrayMenu()
  tray.on('double-click', showSettings)
}

function rebuildTrayMenu() {
  const { hotkey } = loadSettings()
  const status = sidecarStatus === 'error'
    ? 'Engine offline — see Settings'
    : !hotkeyRegistered
      ? 'Hotkey unavailable — see Settings'
      : appState === 'idle' ? `Press ${prettyHotkey(hotkey)} to dictate` : `Viberate — ${appState}`
  tray.setToolTip(`Viberate — ${status}`)
  const menu = Menu.buildFromTemplate([
    { label: 'Settings', click: showSettings },
    { label: status, enabled: false },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ])
  tray.setContextMenu(menu)
}

function setTrayIcon(state) {
  const map = {
    idle: 'tray-idle',
    recording: 'tray-recording',
    transcribing: 'tray-transcribing',
    error: 'tray-error'
  }
  // Keep showing the error icon while the engine or hotkey is broken
  const broken = sidecarStatus === 'error' || !hotkeyRegistered
  tray.setImage(iconPath(map[state === 'idle' && broken ? 'error' : state] || 'tray-idle'))
  rebuildTrayMenu()
}

// --- Hotkey state machine ---

async function onHotkey() {
  if (appState === 'idle') {
    // Capture foreground window BEFORE showing overlay
    try {
      const { hwnd } = await captureWindow()
      capturedHwnd = hwnd
    } catch {
      capturedHwnd = 0
    }
    appState = 'recording'
    setTrayIcon('recording')
    overlayWindow.showInactive()
    overlayWindow.webContents.send('viberate:start-recording')

  } else if (appState === 'recording') {
    appState = 'transcribing'
    setTrayIcon('transcribing')
    // Pass hwnd so renderer can send it directly to the sidecar
    overlayWindow.webContents.send('viberate:stop-recording', {
      hwnd: capturedHwnd,
      language: loadSettings().language,
    })
    // Renderer POSTs to sidecar directly; notifies us when done via IPC
  }
  // If transcribing: ignore hotkey press
}

/**
 * Registers the global hotkey. Returns false if the accelerator is invalid or
 * another app already owns it.
 */
function registerHotkey(accel) {
  globalShortcut.unregisterAll()
  let ok = false
  try {
    ok = globalShortcut.register(accel, onHotkey)
  } catch (err) {
    log('main', `invalid hotkey "${accel}":`, err.message)
  }
  hotkeyRegistered = ok
  if (!ok) log('main', `could not register hotkey "${accel}"`)
  return ok
}

/**
 * Registers the saved hotkey. If the user never chose one and the default is
 * taken by another app, falls back to the next default that is free.
 */
function registerStartupHotkey() {
  const { hotkey, hotkeyChosen } = loadSettings()
  if (registerHotkey(hotkey) || hotkeyChosen) return
  for (const candidate of DEFAULT_HOTKEYS) {
    if (candidate !== hotkey && registerHotkey(candidate)) {
      log('main', `default hotkey taken, using ${candidate} instead`)
      saveSettings({ hotkey: candidate })
      return
    }
  }
}

// --- Start with Windows ---

function applyOpenAtLogin(openAtLogin) {
  // Only packaged builds — a dev build would register electron.exe
  if (!app.isPackaged) return
  app.setLoginItemSettings({ openAtLogin, name: LOGIN_ITEM_NAME })
}

// --- IPC from renderer ---

ipcMain.on('viberate:transcription-done', (_, result) => {
  // Log metadata only — never the dictated text
  log('main', `transcribed ${Number(result?.duration ?? 0).toFixed(1)}s of audio, language=${result?.language}, ${result?.text?.length ?? 0} chars`)
  appState = 'idle'
  setTrayIcon('idle')
  overlayWindow?.hide()
})

ipcMain.on('viberate:transcription-error', (_, reason) => {
  log('main', 'transcription error:', reason)
  appState = 'idle'
  setTrayIcon('idle')
  overlayWindow?.hide()
})

ipcMain.handle('viberate:get-settings', () => ({
  ...loadSettings(),
  hotkeyRegistered,
  version: app.getVersion(),
  canOpenAtLogin: app.isPackaged,
}))

ipcMain.on('viberate:set-language', (_, lang) => {
  saveSettings({ language: lang })
})

ipcMain.handle('viberate:set-hotkey', (_, accel) => {
  const previous = loadSettings().hotkey
  if (registerHotkey(accel)) {
    saveSettings({ hotkey: accel, hotkeyChosen: true })
    setTrayIcon(appState)
    return { ok: true, hotkey: accel }
  }
  // Put the old hotkey back so the app keeps working
  registerHotkey(previous)
  setTrayIcon(appState)
  return { ok: false, hotkey: previous, error: 'That shortcut is taken by another app or not supported. Try a different one.' }
})

// While the settings window records a new shortcut, pause the global one so
// pressing it doesn't start a recording.
ipcMain.on('viberate:pause-hotkey', () => {
  globalShortcut.unregisterAll()
})

ipcMain.on('viberate:resume-hotkey', () => {
  registerHotkey(loadSettings().hotkey)
  setTrayIcon(appState)
})

ipcMain.on('viberate:set-open-at-login', (_, openAtLogin) => {
  saveSettings({ openAtLogin: Boolean(openAtLogin) })
  applyOpenAtLogin(Boolean(openAtLogin))
})

ipcMain.on('viberate:open-logs', () => {
  shell.openPath(logDir())
})

ipcMain.on('viberate:open-settings', showSettings)

// --- App lifecycle ---

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return
  app.setAppUserModelId(APP_ID)
  log('main', `Viberate ${app.getVersion()} starting`)

  const settings = loadSettings()
  applyOpenAtLogin(settings.openAtLogin)

  createOverlayWindow()
  createSettingsWindow()
  createTray()
  registerStartupHotkey()
  setTrayIcon('idle')

  onSidecarStatus((status) => {
    sidecarStatus = status
    if (appState === 'idle') setTrayIcon('idle')
    for (const win of [overlayWindow, settingsWindow]) {
      // Windows receive status via did-finish-load; if already loaded, send now
      if (win && win.webContents.getURL()) {
        win.webContents.send('viberate:sidecar-status', status)
      }
    }
  })

  await startSidecar()

  // Open settings on the very first run so new users see the hotkey
  if (!settings.seenWelcome) {
    saveSettings({ seenWelcome: true })
    showSettings()
  }
})

app.on('before-quit', () => {
  isQuitting = true
  globalShortcut.unregisterAll()
  stopSidecar()
})

app.on('window-all-closed', () => { /* stay alive in tray */ })
