const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('viberate', {
  // Main → Renderer listeners

  // cb receives no data
  onStartRecording: (cb) => {
    ipcRenderer.removeAllListeners('viberate:start-recording')
    ipcRenderer.on('viberate:start-recording', () => cb())
  },

  // cb receives { hwnd: number, language: string } so the renderer can pass
  // them straight to /transcribe, avoiding a second /capture-window call.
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
  openLogs: () => ipcRenderer.send('viberate:open-logs'),

  // Settings — persisted by the main process
  getSettings: () => ipcRenderer.invoke('viberate:get-settings'),
  setLanguage: (lang) => ipcRenderer.send('viberate:set-language', lang),
  setHotkey: (accel) => ipcRenderer.invoke('viberate:set-hotkey', accel),
  pauseHotkey: () => ipcRenderer.send('viberate:pause-hotkey'),
  resumeHotkey: () => ipcRenderer.send('viberate:resume-hotkey'),
  setOpenAtLogin: (on) => ipcRenderer.send('viberate:set-open-at-login', on),
})
