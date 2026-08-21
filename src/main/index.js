// src/main/index.js
// Task 7: Overlay + Settings window creation and sidecar startup.
// NOTE: This file will be fully replaced in Task 8 (hotkey + recording logic).
const { app, BrowserWindow, screen, ipcMain } = require('electron')
const path = require('path')
const { startSidecar, stopSidecar } = require('./sidecarManager')

let overlayWindow = null
let settingsWindow = null

// ---------------------------------------------------------------------------
// Window factories
// ---------------------------------------------------------------------------

function createOverlayWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  const W = 260
  const H = 56
  const x = Math.floor((width - W) / 2)
  const y = height - H - 16

  overlayWindow = new BrowserWindow({
    width: W,
    height: H,
    x,
    y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    focusable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env.NODE_ENV === 'development') {
    overlayWindow.loadURL('http://localhost:5173/?window=overlay')
  } else {
    overlayWindow.loadFile(
      path.join(__dirname, '../renderer/index.html'),
      { query: { window: 'overlay' } }
    )
  }
}

function createSettingsWindow() {
  settingsWindow = new BrowserWindow({
    width: 800,
    height: 500,
    show: false,
    backgroundColor: '#0e0e10',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  settingsWindow.setMenuBarVisibility(false)

  if (process.env.NODE_ENV === 'development') {
    settingsWindow.loadURL('http://localhost:5173/?window=settings')
  } else {
    settingsWindow.loadFile(
      path.join(__dirname, '../renderer/index.html'),
      { query: { window: 'settings' } }
    )
  }

  // Hide instead of closing — keeps the window alive for quick re-open
  settingsWindow.on('close', (e) => {
    e.preventDefault()
    settingsWindow.hide()
  })
}

// ---------------------------------------------------------------------------
// IPC handlers
// ---------------------------------------------------------------------------

ipcMain.on('viberate:open-settings', () => {
  if (settingsWindow) {
    settingsWindow.show()
    settingsWindow.focus()
  }
})

// ---------------------------------------------------------------------------
// App lifecycle
// ---------------------------------------------------------------------------

app.whenReady().then(async () => {
  createOverlayWindow()
  createSettingsWindow()

  try {
    await startSidecar()
    overlayWindow.webContents.send('viberate:sidecar-status', 'ready')
    settingsWindow.webContents.send('viberate:sidecar-status', 'ready')
  } catch (err) {
    console.error('[main] sidecar failed to start:', err.message)
    overlayWindow.webContents.send('viberate:sidecar-status', 'error')
    settingsWindow.webContents.send('viberate:sidecar-status', 'error')
  }
})

app.on('before-quit', () => stopSidecar())

// Keep app alive even when all windows are hidden (overlay + settings both hidden at start)
app.on('window-all-closed', () => { /* intentional no-op — stay resident */ })

// ---------------------------------------------------------------------------
// Exports for Task 8 to access window references
// ---------------------------------------------------------------------------

module.exports = {
  getOverlayWindow: () => overlayWindow,
  getSettingsWindow: () => settingsWindow,
}
