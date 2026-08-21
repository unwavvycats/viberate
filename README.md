# VibeRate

A fully offline push to talk dictation app for Windows.

Press Home to start recording, press Home again to stop. The audio is transcribed locally using faster-whisper and the resulting text is typed straight into whatever window was focused when you started recording. No cloud calls, no account, no subscription.

## Features

- Offline speech to text, transcription runs locally via faster-whisper (medium model, int8 quantised)
- Single Home key toggle to start and stop recording, no push to hold required
- Mixed English and Indonesian language mode
- Runs as a Windows tray app with an on screen recording overlay
- Packaged as a single installer, no Python or Node install required for end users

## Tech stack

- Electron, React and Tailwind CSS for the desktop app and UI
- A Python sidecar (FastAPI plus faster-whisper) handles transcription, packaged with PyInstaller
- Windows text injection via pywin32
- Installer built with electron-builder (NSIS)

## Requirements for development

- Node.js
- Python 3
- Windows, the app currently targets Windows only (NSIS installer, pywin32 for text injection)

## Setup

```
npm install
pip install -r requirements.txt
npm run dev
```

## Building a release installer

```
npm run dist
```

This runs the PyInstaller build for the sidecar, builds the Electron app, then packages everything with electron-builder into `release/`.

## Status

Early stage personal project, built for my own daily use. Expect rough edges.

## Licence

MIT, see LICENSE.
