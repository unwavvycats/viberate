// src/main/sidecarManager.js
// Electron main-process sidecar manager.
// Spawns the Python FastAPI sidecar and exposes HTTP helpers.
// Node 20 (Electron 29) provides native fetch and FormData — no extra deps.

const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')

const SIDECAR_PORT = 7331
const SIDECAR_URL = `http://127.0.0.1:${SIDECAR_PORT}`

let proc = null

/**
 * Returns the spawn config for the sidecar.
 * Production: uses the PyInstaller-bundled exe in resources/sidecar/.
 * Development: uses system Python.
 */
function getSidecarSpawn() {
  const bundledExe = path.join(
    process.resourcesPath || '',
    'sidecar',
    'viberate-sidecar.exe'
  )
  if (fs.existsSync(bundledExe)) {
    return { cmd: bundledExe, args: [], opts: { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true } }
  }
  return {
    cmd: 'python',
    args: ['-m', 'sidecar.main'],
    opts: { cwd: path.join(__dirname, '../..'), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }
  }
}

/**
 * Spawns the Python sidecar and waits until /health responds OK.
 * @returns {Promise<void>}
 */
async function startSidecar() {
  const { cmd, args, opts } = getSidecarSpawn()
  proc = spawn(cmd, args, opts)

  proc.stdout.on('data', (d) => {
    if (process.env.NODE_ENV === 'development') {
      console.log('[sidecar]', d.toString().trimEnd())
    }
  })

  proc.stderr.on('data', (d) => {
    if (process.env.NODE_ENV === 'development') {
      console.error('[sidecar]', d.toString().trimEnd())
    }
  })

  proc.on('exit', (code) => {
    console.warn('[sidecar] exited with code', code)
    proc = null
  })

  await waitForHealth()
}

/**
 * Polls GET /health until the sidecar is ready.
 * 40 retries × 500 ms = 20 s timeout.
 * @param {number} retries
 * @param {number} delayMs
 * @returns {Promise<void>}
 */
async function waitForHealth(retries = 120, delayMs = 1000) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`${SIDECAR_URL}/health`)
      if (res.ok) return
    } catch {
      /* not ready yet */
    }
    await new Promise((r) => setTimeout(r, delayMs))
  }
  throw new Error('Viberate sidecar failed to start within 20s')
}

/**
 * Kills the sidecar process.
 * @returns {void}
 */
function stopSidecar() {
  if (proc) {
    proc.kill()
    proc = null
  }
}

/**
 * Calls GET /capture-window on the sidecar.
 * @returns {Promise<{ hwnd: number }>}
 */
async function captureWindow() {
  const res = await fetch(`${SIDECAR_URL}/capture-window`)
  if (!res.ok) {
    throw new Error(`/capture-window failed: ${res.status}`)
  }
  return res.json()
}

/**
 * Posts audio to the sidecar for transcription.
 * Uses native FormData + Blob (Node 20 / Electron 29).
 * @param {Buffer} audioBuffer  Raw WAV audio bytes
 * @param {number} hwnd         Window handle returned by captureWindow()
 * @returns {Promise<{ text: string, language: string, duration: number }>}
 */
async function transcribe(audioBuffer, hwnd) {
  const form = new FormData()
  form.append('audio', new Blob([audioBuffer], { type: 'audio/wav' }), 'clip.wav')
  form.append('hwnd', String(hwnd))

  // Do NOT set Content-Type manually — fetch fills in the multipart boundary.
  const res = await fetch(`${SIDECAR_URL}/transcribe`, {
    method: 'POST',
    body: form
  })

  if (!res.ok) {
    throw new Error(`/transcribe failed: ${res.status}`)
  }
  return res.json()
}

module.exports = { startSidecar, stopSidecar, captureWindow, transcribe }
