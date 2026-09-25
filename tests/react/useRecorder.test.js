// tests/react/useRecorder.test.js
import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import useRecorder from '../../src/renderer/src/hooks/useRecorder'

const mockStop = vi.fn()
const mockStart = vi.fn()
let dataAvailableCallback = null
let stopCallback = null

beforeEach(() => {
  vi.clearAllMocks()

  const mockMediaRecorder = {
    start: mockStart,
    stop: mockStop,
    ondataavailable: null,
    onstop: null,
    state: 'inactive',
  }

  global.MediaRecorder = vi.fn(() => {
    dataAvailableCallback = null
    stopCallback = null
    const recorder = {
      ...mockMediaRecorder,
      // Like a real MediaRecorder, report 'recording' once started
      start(...args) { this.state = 'recording'; return mockStart(...args) },
      set ondataavailable(cb) { dataAvailableCallback = cb },
      set onstop(cb) { stopCallback = cb },
    }
    return recorder
  })
  MediaRecorder.isTypeSupported = vi.fn(() => true)

  global.navigator.mediaDevices = {
    getUserMedia: vi.fn().mockResolvedValue({
      getTracks: () => []
    })
  }
})

it('startRecording calls getUserMedia', async () => {
  const { result } = renderHook(() => useRecorder())
  await act(async () => { await result.current.startRecording() })
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({ audio: true })
})

it('stopRecording returns null for short clips', async () => {
  const { result } = renderHook(() => useRecorder())
  await act(async () => { await result.current.startRecording() })

  // Simulate immediate stop (< 0.5s — no data chunks)
  let blob = null
  await act(async () => {
    const promise = result.current.stopRecording()
    // Fire onstop with no data
    if (stopCallback) stopCallback()
    blob = await promise
  })
  expect(blob).toBeNull()
})

it('stopRecording returns blob when audio data exists', async () => {
  const { result } = renderHook(() => useRecorder())
  await act(async () => { await result.current.startRecording() })

  let blob = null
  await act(async () => {
    const promise = result.current.stopRecording()
    // Simulate 600ms of data
    if (dataAvailableCallback) {
      dataAvailableCallback({ data: new Blob(['audio'], { type: 'audio/wav' }) })
    }
    if (stopCallback) stopCallback()
    blob = await promise
  })
  expect(blob).not.toBeNull()
  expect(blob).toBeInstanceOf(Blob)
})
