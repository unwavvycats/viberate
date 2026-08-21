// src/preload/index.js
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('viberate', {
  // Main → Renderer listeners

  // cb receives no data
  onStartRecording: (cb) => {
    ipcRenderer.removeAllListeners('viberate:start-recording')
    ipcRenderer.on('viberate:start-recording', () => cb())
  },

  // cb receives { hwnd: number } — Task 8 sends hwnd in this event so Task 12
  // can pass it directly to /transcribe, eliminating a second /capture-window call.
  onStopRecording: (cb) => {
    ipcRenderer.removeAllListeners('viberate:stop-recording')
    ipcRenderer.on('viberate:stop-recording', (_, data) => cb(data))
  },

  // cb receives status string ('ready' | 'error')
  onSidecarStatus: (cb) => {
    ipcRenderer.removeAllListeners('viberate:sidecar-status')
    ipcRenderer.on('viberate:sidecar-status', (_, status) => cb(status))
  },

  // Renderer → Main senders
  notifyTranscriptionDone: (result) => ipcRenderer.send('viberate:transcription-done', result),
  notifyTranscriptionError: (msg) => ipcRenderer.send('viberate:transcription-error', msg),
  openSettings: () => ipcRenderer.send('viberate:open-settings'),
  setLanguage: (lang) => ipcRenderer.send('viberate:set-language', lang),
})
