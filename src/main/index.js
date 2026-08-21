// src/main/index.js
const { app, BrowserWindow, screen, ipcMain, globalShortcut, Tray, Menu, nativeImage } = require('electron')
const path = require('path')
const { startSidecar, stopSidecar, captureWindow } = require('./sidecarManager')

let overlayWindow = null
let settingsWindow = null
let tray = null
let appState = 'idle'   // 'idle' | 'recording' | 'transcribing'
let capturedHwnd = null
let sidecarStatus = null  // stored so late-loading windows still get the status
let currentLanguage = 'auto'  // 'auto' | 'en' | 'id' | 'mixed'

// --- Window creation ---

function createOverlayWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  const W = 260, H = 56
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

  const url = process.env.NODE_ENV === 'development'
    ? 'http://localhost:5173/?window=overlay'
    : `file://${path.join(__dirname, '../renderer/index.html')}?window=overlay`
  overlayWindow.loadURL(url)

  // Race condition fix: send status after window has finished loading
  overlayWindow.webContents.on('did-finish-load', () => {
    if (sidecarStatus !== null) {
      overlayWindow.webContents.send('viberate:sidecar-status', sidecarStatus)
    }
  })
}

function createSettingsWindow() {
  settingsWindow = new BrowserWindow({
    width: 800, height: 500, minWidth: 600, minHeight: 400,
    show: false, backgroundColor: '#0e0e10',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true, nodeIntegration: false,
    }
  })
  settingsWindow.setMenuBarVisibility(false)

  const url = process.env.NODE_ENV === 'development'
    ? 'http://localhost:5173/?window=settings'
    : `file://${path.join(__dirname, '../renderer/index.html')}?window=settings`
  settingsWindow.loadURL(url)

  settingsWindow.on('close', (e) => { e.preventDefault(); settingsWindow.hide() })

  // Race condition fix: send status after window has finished loading
  settingsWindow.webContents.on('did-finish-load', () => {
    if (sidecarStatus !== null) {
      settingsWindow.webContents.send('viberate:sidecar-status', sidecarStatus)
    }
  })
}

// --- Tray ---

function iconPath(name) {
  return path.join(__dirname, '../../resources/icons', `${name}.png`)
}

function createTray() {
  tray = new Tray(iconPath('tray-idle'))
  tray.setToolTip('Viberate')
  rebuildTrayMenu()
  tray.on('double-click', () => {
    settingsWindow.show()
    settingsWindow.focus()
  })
}

function rebuildTrayMenu() {
  const menu = Menu.buildFromTemplate([
    { label: 'Settings', click: () => { settingsWindow.show(); settingsWindow.focus() } },
    { label: appState === 'idle' ? 'Viberate — Idle' : `Viberate — ${appState}`, enabled: false },
    { type: 'separator' },
    { label: 'Quit', click: () => app.exit(0) }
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
  tray.setImage(iconPath(map[state] || 'tray-idle'))
  rebuildTrayMenu()
}

// --- Hotkey state machine ---

function registerHotkey() {
  globalShortcut.register('Home', async () => {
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
      overlayWindow.webContents.send('viberate:stop-recording', { hwnd: capturedHwnd, language: currentLanguage })
      // Renderer POSTs to sidecar directly; notifies us when done via IPC
    }
    // If transcribing: ignore Home press
  })
}

// --- IPC from renderer ---

ipcMain.on('viberate:transcription-done', () => {
  appState = 'idle'
  setTrayIcon('idle')
  overlayWindow?.hide()
})

ipcMain.on('viberate:transcription-error', () => {
  appState = 'idle'
  setTrayIcon('idle')
  overlayWindow?.hide()
})

ipcMain.on('viberate:set-language', (_, lang) => {
  currentLanguage = lang
})

ipcMain.on('viberate:open-settings', () => {
  if (settingsWindow) {
    settingsWindow.show()
    settingsWindow.focus()
  }
})

// --- App lifecycle ---

app.whenReady().then(async () => {
  // Register for auto-launch on Windows login (packaged builds only)
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: true })
  }

  createOverlayWindow()
  createSettingsWindow()
  createTray()
  registerHotkey()

  try {
    await startSidecar()
    sidecarStatus = 'ready'
    // Windows receive status via did-finish-load; if already loaded, send now
    if (overlayWindow.webContents.getURL()) {
      overlayWindow.webContents.send('viberate:sidecar-status', sidecarStatus)
    }
    if (settingsWindow.webContents.getURL()) {
      settingsWindow.webContents.send('viberate:sidecar-status', sidecarStatus)
    }
  } catch (err) {
    console.error('[main] sidecar failed to start:', err.message)
    sidecarStatus = 'error'
    setTrayIcon('error')
    if (overlayWindow.webContents.getURL()) {
      overlayWindow.webContents.send('viberate:sidecar-status', sidecarStatus)
    }
    if (settingsWindow.webContents.getURL()) {
      settingsWindow.webContents.send('viberate:sidecar-status', sidecarStatus)
    }
  }
})

app.on('before-quit', () => {
  globalShortcut.unregisterAll()
  stopSidecar()
})

app.on('window-all-closed', () => { /* stay alive in tray */ })
