// tests/react/Overlay.test.jsx
import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import Overlay from '../../src/renderer/src/components/Overlay'

it('renders nothing when state is idle', () => {
  const { container } = render(<Overlay state="idle" />)
  expect(container.firstChild).toBeNull()
})

it('shows "Listening" text when state is listening', () => {
  render(<Overlay state="listening" />)
  expect(screen.getByText(/listening/i)).toBeInTheDocument()
})

it('shows "Thinking" text when state is thinking', () => {
  render(<Overlay state="thinking" />)
  expect(screen.getByText(/thinking/i)).toBeInTheDocument()
})

it('shows "Done" text when state is done', () => {
  render(<Overlay state="done" />)
  expect(screen.getByText(/done/i)).toBeInTheDocument()
})

it('listening state has red indicator element', () => {
  const { container } = render(<Overlay state="listening" />)
  const dot = container.querySelector('[data-testid="recording-dot"]')
  expect(dot).toBeInTheDocument()
})

it('shows the error message in error state', () => {
  render(<Overlay state="error" message="Transcription timed out" />)
  expect(screen.getByText('Transcription timed out')).toBeInTheDocument()
})
