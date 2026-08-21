// tests/react/Settings.test.jsx
import { render, screen } from '@testing-library/react'
import { it, expect } from 'vitest'
import Settings from '../../src/renderer/src/components/Settings'

it('renders Viberate wordmark', () => {
  render(<Settings sidecarStatus="ready" />)
  expect(screen.getByText(/viberate/i)).toBeInTheDocument()
})

it('shows hotkey as Home', () => {
  render(<Settings sidecarStatus="ready" />)
  expect(screen.getByText(/home/i)).toBeInTheDocument()
})

it('shows engine ready badge when sidecarStatus is ready', () => {
  render(<Settings sidecarStatus="ready" />)
  expect(screen.getByText(/ready/i)).toBeInTheDocument()
})

it('shows engine error badge when sidecarStatus is error', () => {
  render(<Settings sidecarStatus="error" />)
  expect(screen.getByText(/offline/i)).toBeInTheDocument()
})

it('shows language options', () => {
  render(<Settings sidecarStatus="ready" />)
  expect(screen.getByText(/auto-detect/i)).toBeInTheDocument()
  expect(screen.getByText(/english/i)).toBeInTheDocument()
  expect(screen.getByText(/indonesian/i)).toBeInTheDocument()
})
