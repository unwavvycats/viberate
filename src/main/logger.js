// src/main/logger.js
// Appends main-process and sidecar output to log files in %APPDATA%\Viberate\logs
// so teammates can send them over when something goes wrong.

const { app } = require('electron')
const path = require('path')
const fs = require('fs')

const MAX_BYTES = 5 * 1024 * 1024
const streams = {}

function logDir() {
  return app.getPath('logs')
}

function logFile(name) {
  return path.join(logDir(), `${name}.log`)
}

function getStream(name) {
  if (streams[name]) return streams[name]
  const file = logFile(name)
  try {
    fs.mkdirSync(logDir(), { recursive: true })
    // Start fresh once a log grows past MAX_BYTES
    if (fs.existsSync(file) && fs.statSync(file).size > MAX_BYTES) fs.truncateSync(file, 0)
    streams[name] = fs.createWriteStream(file, { flags: 'a' })
  } catch {
    streams[name] = null
  }
  return streams[name]
}

/**
 * Writes a timestamped line to logs/<name>.log (and the console).
 * @param {string} name  log file name without extension, e.g. 'main' or 'sidecar'
 * @param {...any} parts
 */
function log(name, ...parts) {
  const line = `[${new Date().toISOString()}] ${parts.map(String).join(' ')}`
  if (!app.isPackaged) console.log(`[${name}]`, ...parts)
  getStream(name)?.write(line + '\n')
}

module.exports = { log, logDir, logFile }
