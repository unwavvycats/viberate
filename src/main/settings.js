// src/main/settings.js
// Persists user settings as JSON in the app's userData folder.

const { app } = require('electron')
const path = require('path')
const fs = require('fs')

// Tried in order on startup until one registers, as long as the user hasn't
// picked their own hotkey. Ctrl+Alt+Space is avoided (often taken by launcher apps)
// and so is Ctrl+Alt+V (Paste Special in Office).
const DEFAULT_HOTKEYS = ['Control+Alt+D', 'Control+Alt+R', 'F9']

const DEFAULTS = {
  hotkey: DEFAULT_HOTKEYS[0],
  hotkeyChosen: false,     // true once the user sets a hotkey in Settings
  language: 'auto',        // 'auto' | 'en' | 'id' | 'mixed'
  openAtLogin: true,
}

let cache = null

function settingsPath() {
  return path.join(app.getPath('userData'), 'settings.json')
}

/**
 * @returns {{ hotkey: string, language: string, openAtLogin: boolean }}
 */
function loadSettings() {
  if (cache) return cache
  let stored = {}
  try {
    stored = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'))
  } catch {
    /* first run or unreadable file — use defaults */
  }
  cache = { ...DEFAULTS, ...stored }
  return cache
}

/**
 * Merges a partial update into the settings and writes them to disk.
 * @param {object} patch
 */
function saveSettings(patch) {
  cache = { ...loadSettings(), ...patch }
  try {
    fs.mkdirSync(path.dirname(settingsPath()), { recursive: true })
    fs.writeFileSync(settingsPath(), JSON.stringify(cache, null, 2))
  } catch (err) {
    console.error('[settings] failed to save:', err.message)
  }
  return cache
}

module.exports = { loadSettings, saveSettings, DEFAULTS, DEFAULT_HOTKEYS }
