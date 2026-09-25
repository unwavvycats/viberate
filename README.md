# VibeRate

A fully offline push to talk dictation app for Windows.

Press the hotkey (**Ctrl + Alt + D** by default) to start recording, press it again to stop. The audio is transcribed locally using faster-whisper and the resulting text is pasted straight into whatever window was focused when you started recording. No cloud calls, no account, no subscription.

## Installing (for the team)

1. Download `Viberate-Setup-<version>.exe` from wherever it was shared with you (about 1.6 GB, it includes the speech model).
2. Double-click it. Windows SmartScreen will say **"Windows protected your PC"** because the installer isn't code-signed yet. Click **More info → Run anyway**.
3. It installs for your user only (no admin rights needed) and opens straight away. The Settings window appears on first launch and a microphone icon appears in the system tray (you may need to click the **^** arrow next to the clock to see it).
4. Wait until the Engine badge in Settings says **Ready** (5–30 seconds).
5. Click into any text box, press **Ctrl + Alt + D**, speak, press **Ctrl + Alt + D** again. After a few seconds the text is pasted in. (If another app already uses Ctrl + Alt + D, Viberate picks Ctrl + Alt + R or F9 instead — Settings shows which.)

### Tips

- Transcription takes roughly 10–20 seconds per clip on a typical laptop, however short the clip is. The overlay at the bottom of the screen shows *Thinking…* while it works.
- Change the hotkey, language (English, Indonesian, or Mixed EN+ID) and whether it starts with Windows in **Settings** — double-click the tray icon, or right-click it → Settings.
- The app keeps running in the tray when you close the Settings window. To exit, right-click the tray icon → **Quit**.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| Overlay says *Microphone blocked* | Windows Settings → Privacy & security → Microphone → turn on **Microphone access** and **Let desktop apps access your microphone**. |
| Settings shows *This shortcut is being used by another app* | Click **Change** and pick another combination. |
| Engine badge says *Offline* | Quit from the tray and reopen Viberate from the Start menu. If it persists, send the files from **Settings → About → Open log folder**. |
| Nothing is pasted | Make sure the text box was focused *before* you pressed the hotkey. Some apps running as administrator won't accept pasted text from normal apps. |

To uninstall: Windows Settings → Apps → Installed apps → Viberate → Uninstall.

## Features

- Offline speech to text, transcription runs locally via faster-whisper (medium model, int8 quantised), model bundled in the installer
- Single configurable hotkey to start and stop recording, no push to hold required
- Mixed English and Indonesian language mode
- Runs as a Windows tray app with an on screen recording overlay
- Optional start with Windows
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

In development the sidecar uses `models/faster-whisper-medium` if present (run `npm run fetch:model`), otherwise faster-whisper downloads the model to the HuggingFace cache on first run.

Settings are stored in `%APPDATA%\Viberate\settings.json`, logs in `%APPDATA%\Viberate\logs`.

## Tests

```
npm test
npm run test:python
```

## Building a release installer

```
npm run dist
```

This copies the Whisper model into `models/` (from the local HuggingFace cache, or downloads ~1.5 GB), runs the PyInstaller build for the sidecar, builds the Electron app, then packages everything with electron-builder into `release/`.

## Status

Early stage project. Expect rough edges.

## Licence

MIT, see LICENSE.
