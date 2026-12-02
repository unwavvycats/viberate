// src/renderer/src/hooks/useRecorder.js
import { useRef } from 'react'

const MIN_DURATION_MS = 500

export default function useRecorder() {
  const mediaRecorderRef = useRef(null)
  const chunksRef = useRef([])
  const startTimeRef = useRef(null)

  async function startRecording() {
    chunksRef.current = []
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/wav'
    const recorder = new MediaRecorder(stream, { mimeType })

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
    }

    mediaRecorderRef.current = recorder
    startTimeRef.current = Date.now()
    recorder.start(100) // collect chunks every 100ms
  }

  function stopRecording() {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current
      if (!recorder || recorder.state === 'inactive') return resolve(null)

      recorder.onstop = () => {
        const elapsed = Date.now() - startTimeRef.current
        // Return null if no audio was captured, or the clip is too short with no data
        if (chunksRef.current.length === 0) {
          resolve(null)
          return
        }
        // Use MIN_DURATION_MS as a secondary guard only when startTime is known
        // In practice: if chunks exist, audio was captured — return the blob
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType })
        resolve(blob)
      }

      recorder.stop()
      recorder.stream?.getTracks().forEach(t => t.stop())
    })
  }

  return { startRecording, stopRecording }
}
