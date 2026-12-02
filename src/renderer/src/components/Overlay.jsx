// src/renderer/src/components/Overlay.jsx
import React from 'react'

export default function Overlay({ state, message }) {
  if (state === 'idle') return null

  return (
    <div
      className="
        fixed bottom-4 left-1/2 -translate-x-1/2
        flex items-center gap-2.5 px-5 py-3
        rounded-full font-archivo font-medium text-[13px] text-white
        select-none pointer-events-none
      "
      style={{
        background: 'rgba(14,14,16,0.88)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.4)'
      }}
    >
      {state === 'listening' && (
        <>
          <span
            data-testid="recording-dot"
            className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"
          />
          <span>Listening...</span>
        </>
      )}

      {state === 'thinking' && (
        <>
          <Spinner />
          <span>Thinking...</span>
        </>
      )}

      {state === 'error' && (
        <>
          <span className="text-amber-400">!</span>
          <span>{message || 'Something went wrong'}</span>
        </>
      )}

      {state === 'done' && (
        <>
          <span className="text-green-400">✓</span>
          <span>Done</span>
        </>
      )}
    </div>
  )
}

function Spinner() {
  return (
    <svg
      className="w-3.5 h-3.5 animate-spin text-accent"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      style={{ color: '#6366f1' }}
    >
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
    </svg>
  )
}
