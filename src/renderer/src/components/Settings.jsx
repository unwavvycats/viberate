// src/renderer/src/components/Settings.jsx
import React, { useState } from 'react'

const LANGUAGE_OPTIONS = [
  { value: 'auto',  label: 'Auto-detect' },
  { value: 'en',    label: 'English' },
  { value: 'id',    label: 'Indonesian' },
  { value: 'mixed', label: 'Mixed (EN+ID)', hint: 'For sentences that switch between English and Indonesian' },
]

export default function Settings({ sidecarStatus }) {
  const [language, setLanguage] = useState(
    () => localStorage.getItem('viberate:language') ?? 'auto'
  )

  function handleLanguageChange(value) {
    setLanguage(value)
    localStorage.setItem('viberate:language', value)
    window.viberate?.setLanguage(value)
  }

  return (
    <div className="min-h-screen bg-[#0e0e10] text-white font-archivo p-8">
      {/* Header */}
      <div className="mb-10">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Viberate</h1>
        <p className="text-sm text-zinc-500 mt-1">Push-to-talk dictation</p>
      </div>

      <div className="space-y-8 max-w-lg">
        {/* Hotkey */}
        <Section title="Hotkey">
          <div className="flex items-center justify-between">
            <span className="text-sm text-zinc-400">Push-to-talk</span>
            <kbd className="px-3 py-1.5 text-xs font-medium rounded-md bg-zinc-800 text-zinc-200 border border-zinc-700">
              Home
            </kbd>
          </div>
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

        {/* Output */}
        <Section title="Output Mode">
          <div className="space-y-2">
            {['Clipboard paste (recommended)', 'Type character by character'].map((mode) => (
              <label key={mode} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="output"
                  defaultChecked={mode.startsWith('Clipboard')}
                  className="accent-indigo-500"
                />
                <span className="text-sm text-zinc-300">{mode}</span>
              </label>
            ))}
          </div>
        </Section>

        {/* Engine */}
        <Section title="Engine">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-zinc-300">Whisper small · int8 · CPU</p>
              <p className="text-xs text-zinc-600 mt-0.5">faster-whisper · local</p>
            </div>
            <StatusBadge status={sidecarStatus} />
          </div>
        </Section>

        {/* About */}
        <Section title="About">
          <p className="text-xs text-zinc-600">v0.1.0 — runs entirely on your machine</p>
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
