// src/renderer/src/App.jsx
import React, { useState, useEffect, useCallback } from 'react'
import Overlay from './components/Overlay'
import Settings from './components/Settings'
import useRecorder from './hooks/useRecorder'

const params = new URLSearchParams(window.location.search)
const SIDECAR_URL = `http://127.0.0.1:${params.get('port') || 7331}`
// The medium model on CPU takes ~10-15s per clip on a fast laptop; leave headroom for slower ones.
const TRANSCRIBE_TIMEOUT_MS = 120_000

function getWindowType() {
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
  const [overlayState, setOverlayState] = useState('idle') // idle|listening|thinking|done|error
  const [sidecarStatus, setSidecarStatus] = useState('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const { startRecording, stopRecording } = useRecorder()

  // Show a short error in the overlay, then tell main we're back to idle
  const showError = useCallback((message, reason) => {
    setErrorMessage(message)
    setOverlayState('error')
    setTimeout(() => {
      setOverlayState('idle')
      window.viberate?.notifyTranscriptionError(reason)
    }, 2500)
  }, [])

  const handleStartRecording = useCallback(async () => {
    try {
      await startRecording()
      setOverlayState('listening')
    } catch (err) {
      console.error('Mic access denied:', err)
      showError('Microphone blocked — check Windows privacy settings', 'mic_denied')
    }
  }, [startRecording, showError])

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
      const msg = err.message === 'timeout' ? 'Transcription timed out' : 'Engine not ready — try again shortly'
      showError(msg, err.message)
    }
  }, [stopRecording, showError])

  useEffect(() => {
    if (!window.viberate) return
    window.viberate.onStartRecording(handleStartRecording)
    window.viberate.onStopRecording(handleStopRecording)
    window.viberate.onSidecarStatus((status) => setSidecarStatus(status))
  }, [handleStartRecording, handleStopRecording])

  if (windowType === 'settings') {
    return <Settings sidecarStatus={sidecarStatus} />
  }

  return <Overlay state={overlayState} message={errorMessage} />
}
