// src/main/sidecarManager.js
// Electron main-process sidecar manager.
// Spawns the Python FastAPI sidecar and exposes HTTP helpers.
// Node 20 (Electron 29) provides native fetch and FormData — no extra deps.

const { spawn } = require('child_process')
const path = require('path')

const SIDECAR_PORT = 7331
const SIDECAR_URL = `http://127.0.0.1:${SIDECAR_PORT}`

let proc = null

/**
 * Spawns the Python sidecar and waits until /health responds OK.
 * @returns {Promise<void>}
 */
async function startSidecar() {
  proc = spawn('python', ['-m', 'sidecar.main'], {
    cwd: path.join(__dirname, '../..'),
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  })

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
async function waitForHealth(retries = 40, delayMs = 500) {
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
