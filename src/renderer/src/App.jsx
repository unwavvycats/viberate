// src/renderer/src/App.jsx
import React, { useState, useEffect, useCallback } from 'react'
import Overlay from './components/Overlay'
import Settings from './components/Settings'
import useRecorder from './hooks/useRecorder'

const SIDECAR_URL = 'http://127.0.0.1:7331'
const TRANSCRIBE_TIMEOUT_MS = 10_000

function getWindowType() {
  const params = new URLSearchParams(window.location.search)
  return params.get('window') || 'overlay'
}

function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  return fetch(url, { ...options, signal: controller.signal })
    .then((res) => { clearTimeout(timer); return res })
    .catch((err) => {
      clearTimeout(timer)
      if (err.name === 'AbortError') throw new Error('timeout')
      throw err
    })
}

export default function App() {
  const windowType = getWindowType()
  const [overlayState, setOverlayState] = useState('idle') // idle|listening|thinking|done
  const [sidecarStatus, setSidecarStatus] = useState('loading')
  const { startRecording, stopRecording } = useRecorder()

  const handleStartRecording = useCallback(async () => {
    try {
      await startRecording()
      setOverlayState('listening')
    } catch (err) {
      console.error('Mic access denied:', err)
      window.viberate?.notifyTranscriptionError('mic_denied')
    }
  }, [startRecording])

  const handleStopRecording = useCallback(async ({ hwnd, language } = {}) => {
    setOverlayState('thinking')
    const blob = await stopRecording()

    if (!blob) {
      // Clip too short — discard silently
      setOverlayState('idle')
      window.viberate?.notifyTranscriptionError('too_short')
      return
    }

    try {
      const form = new FormData()
      form.append('audio', blob, 'clip.wav')
      form.append('hwnd', String(hwnd ?? ''))
      form.append('language', language ?? 'auto')

      const res = await fetchWithTimeout(
        `${SIDECAR_URL}/transcribe`,
        { method: 'POST', body: form },
        TRANSCRIBE_TIMEOUT_MS
      )

      if (!res.ok) throw new Error(`Sidecar error: ${res.status}`)

      const result = await res.json()

      setOverlayState('done')
      setTimeout(() => {
        setOverlayState('idle')
        window.viberate?.notifyTranscriptionDone(result)
      }, 1000)
    } catch (err) {
      console.error('Transcription failed:', err)
      setOverlayState('idle')
      window.viberate?.notifyTranscriptionError(err.message)
    }
  }, [stopRecording])

  useEffect(() => {
    if (!window.viberate) return
    window.viberate.onStartRecording(handleStartRecording)
    window.viberate.onStopRecording(handleStopRecording)
    window.viberate.onSidecarStatus((status) => setSidecarStatus(status))
  }, [handleStartRecording, handleStopRecording])

  if (windowType === 'settings') {
    return <Settings sidecarStatus={sidecarStatus} />
  }

  return <Overlay state={overlayState} />
}
