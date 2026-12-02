// src/renderer/src/lib/hotkey.js
// Converts keydown events into Electron accelerator strings and back into labels.

const MODIFIER_KEYS = ['Control', 'Alt', 'Shift', 'Meta']

// Keys that are safe to use on their own (they don't type characters)
const STANDALONE_OK = /^(F\d{1,2}|Home|End|Insert|PageUp|PageDown|Scrolllock)$/

const CODE_MAP = {
  Space: 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Delete: 'Delete',
  Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  ScrollLock: 'Scrolllock',   // Electron has no accelerator for Pause
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
  NumpadAdd: 'numadd', NumpadSubtract: 'numsub', NumpadMultiply: 'nummult',
  NumpadDivide: 'numdiv', NumpadDecimal: 'numdec',
}

function keyFromCode(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3)
  if (/^Digit\d$/.test(code)) return code.slice(5)
  if (/^Numpad\d$/.test(code)) return `num${code.slice(6)}`
  if (/^F\d{1,2}$/.test(code)) return code
  return CODE_MAP[code] ?? null
}

/**
 * Turns a keydown event into an Electron accelerator.
 * @param {KeyboardEvent} e
 * @returns {{ accelerator?: string, pending?: boolean, error?: string }}
 *   pending: only modifiers held so far — keep listening
 */
export function eventToAccelerator(e) {
  if (MODIFIER_KEYS.includes(e.key)) return { pending: true }

  const key = keyFromCode(e.code)
  if (!key) return { error: 'That key can’t be used as a shortcut.' }

  const mods = []
  if (e.ctrlKey) mods.push('Control')
  if (e.altKey) mods.push('Alt')
  if (e.shiftKey) mods.push('Shift')
  if (e.metaKey) mods.push('Super')

  const hasRealModifier = mods.some((m) => m !== 'Shift')
  if (!hasRealModifier && !STANDALONE_OK.test(key)) {
    return { error: 'Add Ctrl or Alt — on its own that key would stop typing normally.' }
  }
  return { accelerator: [...mods, key].join('+') }
}

/**
 * 'Control+Alt+Space' → ['Ctrl', 'Alt', 'Space']
 * @param {string} accel
 * @returns {string[]}
 */
export function acceleratorLabel(accel) {
  const names = { Control: 'Ctrl', Super: 'Win', Scrolllock: 'Scroll Lock', PageUp: 'Page Up', PageDown: 'Page Down' }
  return (accel || '').split('+').filter(Boolean).map((p) => names[p] ?? p)
}
