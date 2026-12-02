// src/renderer/src/components/Settings.jsx
import React, { useState, useEffect } from 'react'
import { eventToAccelerator, acceleratorLabel } from '../lib/hotkey'

const LANGUAGE_OPTIONS = [
  { value: 'auto',  label: 'Auto-detect' },
  { value: 'en',    label: 'English' },
  { value: 'id',    label: 'Indonesian' },
  { value: 'mixed', label: 'Mixed (EN+ID)', hint: 'For sentences that switch between both languages' },
]

const LEGACY_LANGUAGE_KEY = 'viberate:language'

export default function Settings({ sidecarStatus }) {
  const [settings, setSettings] = useState(null)
  const [capturing, setCapturing] = useState(false)
  const [hotkeyError, setHotkeyError] = useState('')

  useEffect(() => {
    let cancelled = false
    window.viberate?.getSettings().then((s) => {
      if (cancelled) return
      // One-time migration: language used to live in localStorage
      const legacy = localStorage.getItem(LEGACY_LANGUAGE_KEY)
      if (legacy && s.language === 'auto' && legacy !== 'auto') {
        s = { ...s, language: legacy }
        window.viberate.setLanguage(legacy)
      }
      localStorage.removeItem(LEGACY_LANGUAGE_KEY)
      setSettings(s)
    })
    return () => { cancelled = true }
  }, [])

  // Record a new shortcut while capturing
  useEffect(() => {
    if (!capturing) return
    window.viberate?.pauseHotkey()

    async function onKeyDown(e) {
      e.preventDefault()
      if (e.key === 'Escape') {
        setCapturing(false)
        return
      }
      const { accelerator, pending, error } = eventToAccelerator(e)
      if (pending) return
      if (error) {
        setHotkeyError(error)
        return
      }
      setCapturing(false)
      const res = await window.viberate?.setHotkey(accelerator)
      if (!res) return
      setHotkeyError(res.ok ? '' : res.error)
      setSettings((s) => ({ ...s, hotkey: res.hotkey, hotkeyRegistered: true }))
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.viberate?.resumeHotkey()
    }
  }, [capturing])

  function handleLanguageChange(value) {
    setSettings((s) => ({ ...s, language: value }))
    window.viberate?.setLanguage(value)
  }

  function handleOpenAtLoginChange(on) {
    setSettings((s) => ({ ...s, openAtLogin: on }))
    window.viberate?.setOpenAtLogin(on)
  }

  const hotkey = settings?.hotkey
  const language = settings?.language ?? 'auto'

  return (
    <div className="min-h-screen bg-[#0e0e10] text-white font-archivo p-8">
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Viberate</h1>
        <p className="text-sm text-zinc-500 mt-1">
          Press your hotkey to start dictating, press it again to paste the text into the app you were using.
        </p>
      </div>

      <div className="space-y-8 max-w-lg">
        {/* Hotkey */}
        <Section title="Hotkey">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm text-zinc-400">Start / stop dictation</span>
            <div className="flex items-center gap-3">
              {capturing ? (
                <span className="text-xs text-indigo-300">Press new shortcut… (Esc to cancel)</span>
              ) : (
                <span className="flex gap-1">
                  {acceleratorLabel(hotkey).map((k) => (
                    <kbd key={k} className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-zinc-800 text-zinc-200 border border-zinc-700">
                      {k}
                    </kbd>
                  ))}
                </span>
              )}
              <button
                type="button"
                onClick={() => { setHotkeyError(''); setCapturing((c) => !c) }}
                className="text-xs px-3 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
              >
                {capturing ? 'Cancel' : 'Change'}
              </button>
            </div>
          </div>
          {settings && !settings.hotkeyRegistered && !hotkeyError && (
            <p className="text-xs text-amber-400 mt-3">
              This shortcut is being used by another app. Click Change to pick a different one.
            </p>
          )}
          {hotkeyError && <p className="text-xs text-amber-400 mt-3">{hotkeyError}</p>}
        </Section>

        {/* Language */}
        <Section title="Language">
          <div className="space-y-3">
            {LANGUAGE_OPTIONS.map(({ value, label, hint }) => (
              <label key={value} className="flex items-start gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="language"
                  value={value}
                  checked={language === value}
                  onChange={() => handleLanguageChange(value)}
                  className="accent-indigo-500 mt-0.5 shrink-0"
                />
                <span>
                  <span className="text-sm text-zinc-300">{label}</span>
                  {hint && <span className="block text-xs text-zinc-600 mt-0.5">{hint}</span>}
                </span>
              </label>
            ))}
          </div>
        </Section>

        {/* Startup */}
        {settings?.canOpenAtLogin && (
          <Section title="Startup">
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-sm text-zinc-300">Start Viberate when I sign in to Windows</span>
              <input
                type="checkbox"
                checked={Boolean(settings.openAtLogin)}
                onChange={(e) => handleOpenAtLoginChange(e.target.checked)}
                className="accent-indigo-500 w-4 h-4"
              />
            </label>
          </Section>
        )}

        {/* Engine */}
        <Section title="Engine">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-300">Whisper medium · int8 · CPU</p>
              <p className="text-xs text-zinc-600 mt-0.5">faster-whisper · runs locally, nothing leaves your PC</p>
            </div>
            <StatusBadge status={sidecarStatus} />
          </div>
        </Section>

        {/* About */}
        <Section title="About">
          <div className="flex items-center justify-between">
            <p className="text-xs text-zinc-600">v{settings?.version ?? '—'}</p>
            <button
              type="button"
              onClick={() => window.viberate?.openLogs()}
              className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-2"
            >
              Open log folder
            </button>
          </div>
        </Section>
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div>
      <h2 className="text-xs font-semibold uppercase tracking-widest text-zinc-600 mb-3">{title}</h2>
      <div className="bg-zinc-900 rounded-xl px-5 py-4 border border-zinc-800">
        {children}
      </div>
    </div>
  )
}

function StatusBadge({ status }) {
  const map = {
    loading: { label: 'Loading...', cls: 'bg-zinc-700 text-zinc-300' },
    ready:   { label: 'Ready',      cls: 'bg-indigo-500/20 text-indigo-300' },
    error:   { label: 'Offline',    cls: 'bg-amber-500/20 text-amber-400' },
  }
  const { label, cls } = map[status] || map.loading
  return (
    <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cls}`}>{label}</span>
  )
}
