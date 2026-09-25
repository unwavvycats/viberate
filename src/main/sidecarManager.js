// src/main/sidecarManager.js
// Electron main-process sidecar manager.
// Spawns the Python FastAPI sidecar, restarts it if it crashes, and exposes HTTP helpers.
// Node 20 (Electron 29) provides native fetch — no extra deps.

const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const { log, logFile } = require('./logger')

const SIDECAR_PORT = Number(process.env.VIBERATE_PORT) || 7331
const SIDECAR_URL = `http://127.0.0.1:${SIDECAR_PORT}`
const HEALTH_TIMEOUT_S = 180   // loading the medium model from a slow disk can take a while
const MAX_RESTARTS = 3

let proc = null
let stopping = false
let restarts = 0
let statusListener = () => {}

/**
 * Returns the spawn config for the sidecar.
 * Production: uses the PyInstaller-bundled exe and model in resources/.
 * Development: uses system Python (model comes from the HuggingFace cache or models/).
 */
function getSidecarSpawn() {
  const resources = process.resourcesPath || ''
  const bundledExe = path.join(resources, 'sidecar', 'viberate-sidecar.exe')
  const env = {
    ...process.env,
    VIBERATE_PORT: String(SIDECAR_PORT),
    VIBERATE_SIDECAR_LOG: logFile('sidecar-internal'),
  }
  const opts = { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env }

  if (fs.existsSync(bundledExe)) {
    env.VIBERATE_MODEL_DIR = path.join(resources, 'models', 'faster-whisper-medium')
    return { cmd: bundledExe, args: [], opts }
  }
  const root = path.join(__dirname, '../..')
  env.VIBERATE_MODEL_DIR = path.join(root, 'models', 'faster-whisper-medium')
  return { cmd: 'python', args: ['-m', 'sidecar.main'], opts: { ...opts, cwd: root } }
}

/**
 * Registers a callback for sidecar status changes ('ready' | 'error').
 * @param {(status: string) => void} cb
 */
function onSidecarStatus(cb) {
  statusListener = cb
}

async function isHealthy() {
  try {
    const res = await fetch(`${SIDECAR_URL}/health`)
    return res.ok
  } catch {
    return false
  }
}

function spawnSidecar() {
  const { cmd, args, opts } = getSidecarSpawn()
  log('sidecar', `starting ${cmd} ${args.join(' ')}`)
  const child = spawn(cmd, args, opts)
  proc = child

  child.stdout.on('data', (d) => log('sidecar', d.toString().trimEnd()))
  child.stderr.on('data', (d) => log('sidecar', d.toString().trimEnd()))
  child.on('error', (err) => log('sidecar', 'spawn error:', err.message))

  child.on('exit', async (code) => {
    log('sidecar', 'exited with code', code)
    if (proc === child) proc = null
    if (stopping) return

    // Another sidecar (e.g. one orphaned by a crash) is still serving the port — reuse it.
    if (await isHealthy()) {
      log('sidecar', 'port already served by a running sidecar, reusing it')
      statusListener('ready')
      return
    }

    statusListener('error')
    if (restarts < MAX_RESTARTS) {
      restarts++
      log('sidecar', `restarting (attempt ${restarts}/${MAX_RESTARTS})`)
      setTimeout(() => { startSidecar() }, 2000)
    }
  })

  return child
}

/**
 * Spawns the sidecar and waits for /health. Reports the outcome via onSidecarStatus.
 * @returns {Promise<boolean>} true when the sidecar is ready
 */
async function startSidecar() {
  const child = spawnSidecar()
  for (let i = 0; i < HEALTH_TIMEOUT_S; i++) {
    if (child.exitCode !== null) return false   // exit handler reports and restarts
    if (await isHealthy()) {
      log('sidecar', 'ready')
      statusListener('ready')
      return true
    }
    await new Promise((r) => setTimeout(r, 1000))
  }
  log('sidecar', `not ready after ${HEALTH_TIMEOUT_S}s`)
  statusListener('error')
  return false
}

/**
 * Kills the sidecar process.
 * @returns {void}
 */
function stopSidecar() {
  stopping = true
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

module.exports = { startSidecar, stopSidecar, captureWindow, onSidecarStatus, SIDECAR_PORT }
