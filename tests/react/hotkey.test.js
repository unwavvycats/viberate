import { it, expect } from 'vitest'
import { eventToAccelerator, acceleratorLabel } from '../../src/renderer/src/lib/hotkey'

const ev = (key, code, mods = {}) => ({ key, code, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, ...mods })

it('builds modifier combos', () => {
  expect(eventToAccelerator(ev(' ', 'Space', { ctrlKey: true, altKey: true }))).toEqual({ accelerator: 'Control+Alt+Space' })
  expect(eventToAccelerator(ev('d', 'KeyD', { ctrlKey: true, shiftKey: true }))).toEqual({ accelerator: 'Control+Shift+D' })
  expect(eventToAccelerator(ev('1', 'Digit1', { altKey: true }))).toEqual({ accelerator: 'Alt+1' })
})

it('allows non-typing keys on their own', () => {
  expect(eventToAccelerator(ev('F9', 'F9'))).toEqual({ accelerator: 'F9' })
  expect(eventToAccelerator(ev('Home', 'Home'))).toEqual({ accelerator: 'Home' })
})

it('rejects typing keys without Ctrl/Alt', () => {
  expect(eventToAccelerator(ev('a', 'KeyA')).error).toBeTruthy()
  expect(eventToAccelerator(ev('A', 'KeyA', { shiftKey: true })).error).toBeTruthy()
  expect(eventToAccelerator(ev(' ', 'Space')).error).toBeTruthy()
})

it('rejects Pause, which Electron cannot register', () => {
  expect(eventToAccelerator(ev('Pause', 'Pause')).error).toBeTruthy()
})

it('waits while only modifiers are held', () => {
  expect(eventToAccelerator(ev('Control', 'ControlLeft', { ctrlKey: true }))).toEqual({ pending: true })
})

it('formats accelerators for display', () => {
  expect(acceleratorLabel('Control+Alt+Space')).toEqual(['Ctrl', 'Alt', 'Space'])
  expect(acceleratorLabel('Super+PageUp')).toEqual(['Win', 'Page Up'])
})
