import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { it, expect, beforeEach, vi } from 'vitest'
import Settings from '../../src/renderer/src/components/Settings'

function mockBridge(overrides = {}) {
  window.viberate = {
    getSettings: vi.fn().mockResolvedValue({
      hotkey: 'Control+Alt+Space', language: 'auto', openAtLogin: true,
      hotkeyRegistered: true, version: '0.2.0', canOpenAtLogin: true,
      ...overrides,
    }),
    setLanguage: vi.fn(),
    setHotkey: vi.fn(),
    pauseHotkey: vi.fn(),
    resumeHotkey: vi.fn(),
    setOpenAtLogin: vi.fn(),
    openLogs: vi.fn(),
  }
}

beforeEach(() => {
  localStorage.clear()
  mockBridge()
})

it('renders Viberate wordmark', () => {
  render(<Settings sidecarStatus="ready" />)
  expect(screen.getByRole('heading', { name: /viberate/i })).toBeInTheDocument()
})

it('shows the saved hotkey', async () => {
  render(<Settings sidecarStatus="ready" />)
  expect(await screen.findByText('Ctrl')).toBeInTheDocument()
  expect(screen.getByText('Alt')).toBeInTheDocument()
  expect(screen.getByText('Space')).toBeInTheDocument()
})

it('shows engine ready badge when sidecarStatus is ready', () => {
  render(<Settings sidecarStatus="ready" />)
  expect(screen.getByText(/^ready$/i)).toBeInTheDocument()
})

it('shows engine error badge when sidecarStatus is error', () => {
  render(<Settings sidecarStatus="error" />)
  expect(screen.getByText(/offline/i)).toBeInTheDocument()
})

it('shows language options', () => {
  render(<Settings sidecarStatus="ready" />)
  expect(screen.getByText(/auto-detect/i)).toBeInTheDocument()
  expect(screen.getByText('English')).toBeInTheDocument()
  expect(screen.getByText('Indonesian')).toBeInTheDocument()
  expect(screen.getByText(/mixed \(en\+id\)/i)).toBeInTheDocument()
})

it('checks the language saved by the main process', async () => {
  mockBridge({ language: 'mixed' })
  render(<Settings sidecarStatus="ready" />)
  await waitFor(() => expect(screen.getByDisplayValue('mixed')).toBeChecked())
})

it('migrates a language saved in localStorage by older versions', async () => {
  localStorage.setItem('viberate:language', 'id')
  render(<Settings sidecarStatus="ready" />)
  await waitFor(() => expect(window.viberate.setLanguage).toHaveBeenCalledWith('id'))
  expect(localStorage.getItem('viberate:language')).toBeNull()
})

it('records a new hotkey', async () => {
  window.viberate.setHotkey.mockResolvedValue({ ok: true, hotkey: 'Control+Shift+D' })
  render(<Settings sidecarStatus="ready" />)
  await screen.findByText('Ctrl')
  fireEvent.click(screen.getByRole('button', { name: /change/i }))
  expect(window.viberate.pauseHotkey).toHaveBeenCalled()
  fireEvent.keyDown(window, { key: 'D', code: 'KeyD', ctrlKey: true, shiftKey: true })
  await waitFor(() => expect(window.viberate.setHotkey).toHaveBeenCalledWith('Control+Shift+D'))
  expect(await screen.findByText('Shift')).toBeInTheDocument()
  expect(window.viberate.resumeHotkey).toHaveBeenCalled()
})

it('warns when the hotkey could not be registered', async () => {
  mockBridge({ hotkeyRegistered: false })
  render(<Settings sidecarStatus="ready" />)
  expect(await screen.findByText(/being used by another app/i)).toBeInTheDocument()
})

it('toggles start with Windows', async () => {
  render(<Settings sidecarStatus="ready" />)
  const box = await screen.findByRole('checkbox')
  fireEvent.click(box)
  expect(window.viberate.setOpenAtLogin).toHaveBeenCalledWith(false)
})
