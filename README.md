# VibeRate

A fully offline push-to-talk dictation app for Windows.

Press the hotkey (**Ctrl + Alt + D** by default) to start recording, press it again to stop. The audio is transcribed locally using faster-whisper and the text is pasted straight into whatever window was focused when you started recording. No cloud calls, no account, no subscription.

There are three ways to get it running. Pick one:

| Option | Who it's for | What you need |
| --- | --- | --- |
| [A. Download the installer](#option-a-download-the-installer) | Just want to use it | Windows 10/11, ~3 GB free disk |
| [B. Let Claude Code set it up](#option-b-let-claude-code-set-it-up) | Want to build it yourself without reading docs | Windows, [Claude Code](https://claude.com/claude-code), Git |
| [C. Build it yourself](#option-c-build-it-yourself) | Developers | Everything in [Prerequisites](#prerequisites) |

---

## Option A: Download the installer

1. Go to the [Releases page](https://github.com/unwavvycats/viberate/releases) and download `Viberate-Setup-<version>.exe` (about 1.5 GB, the speech model is inside it).
2. Double-click it. Windows SmartScreen will say **"Windows protected your PC"** because the installer isn't code-signed yet. Click **More info → Run anyway**.
3. It installs for your user only (no admin rights needed) and opens straight away. The Settings window appears on first launch and a microphone icon appears in the system tray (you may need to click the **^** arrow next to the clock to see it).
4. Wait until the Engine badge in Settings says **Ready** (5–30 seconds).
5. Click into any text box, press **Ctrl + Alt + D**, speak, press **Ctrl + Alt + D** again. After a few seconds the text is pasted in. (If another app already uses Ctrl + Alt + D, VibeRate picks Ctrl + Alt + R or F9 instead. Settings shows which.)

You don't need Python, Node or anything else installed for this option.

## Option B: Let Claude Code set it up

The repo includes a [`CLAUDE.md`](CLAUDE.md) that tells Claude Code how to check your machine, install what's missing, and build or run the app.

1. Install [Git for Windows](https://git-scm.com/download/win) and [Claude Code](https://claude.com/claude-code) if you don't have them.
2. Clone the repo and open Claude Code in it:

   ```powershell
   git clone https://github.com/unwavvycats/viberate.git
   cd viberate
   claude
   ```

   (Or open the `viberate` folder in the Claude desktop app's Code tab.)
3. Paste one of these prompts:

   - **Build me an installer:** `Set up VibeRate on this PC and build the installer for me. Check prerequisites first and tell me what's missing before installing anything.`
   - **Just run it from source:** `Set up VibeRate on this PC and run it in dev mode.`

Claude will run `scripts/setup.ps1` to check prerequisites, ask before installing anything, then build or launch the app.

## Option C: Build it yourself

### Prerequisites

| Dependency | Version | Why | Get it |
| --- | --- | --- | --- |
| Windows | 10 or 11, 64-bit | The app is Windows-only (tray, global hotkey, pywin32 text injection, NSIS installer) | — |
| Git | any recent | Clone the repo | `winget install Git.Git` |
| Node.js | 20 or newer (built with 24 LTS) | Electron, React UI, build tooling | `winget install OpenJS.NodeJS.LTS` |
| Python | 3.12 or newer, **64-bit** (built with 3.14) | The transcription sidecar (faster-whisper + FastAPI) | `winget install Python.Python.3.14` |
| Disk space | ~6 GB free | Whisper model (1.5 GB), `node_modules`, PyInstaller build, installer output | — |
| Internet | first run only | npm/pip packages and the one-time model download from Hugging Face | — |

No GPU, CUDA, or C++ build tools are needed: every Python package installs from prebuilt wheels, and transcription runs on the CPU.

> **Python gotcha:** the app (and the build scripts) call `python`. After installing Python, open a **new** terminal and check `python --version` prints 3.12+. If it opens the Microsoft Store instead, turn off the `python.exe` / `python3.exe` aliases in *Windows Settings → Apps → Advanced app settings → App execution aliases*, or reinstall Python with "Add python.exe to PATH" ticked.

You can check all of this in one go:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1 -CheckOnly
```

### Install dependencies

```powershell
npm install
python -m pip install -r requirements.txt
```

Or run `scripts\setup.ps1` without `-CheckOnly` to check prerequisites *and* install both.

### Run in development

```powershell
npm run dev
```

The sidecar uses `models/faster-whisper-medium` if present (run `npm run fetch:model` to put it there), otherwise faster-whisper downloads the model to the Hugging Face cache on first run, so the first launch can take a few minutes.

### Build the installer

```powershell
npm run dist
```

This:

1. copies the Whisper model into `models/` (from the local Hugging Face cache, or downloads ~1.5 GB),
2. builds the Python sidecar into a standalone exe with PyInstaller (`sidecar/dist/`),
3. builds the Electron app (`out/`),
4. packages everything with electron-builder into `release/Viberate Setup <version>.exe`.

The whole thing takes 5–15 minutes the first time. Install the result by double-clicking it (see [Option A](#option-a-download-the-installer)).

### Tests

```powershell
npm test
npm run test:python
```

The Python tests stub out faster-whisper and pywin32, so they don't need the model.

---

## Using VibeRate

- Transcription takes roughly 10–20 seconds per clip on a typical laptop, however short the clip. The overlay at the bottom of the screen shows *Thinking…* while it works.
- Change the hotkey, language (English, Indonesian, or Mixed EN+ID) and whether it starts with Windows in **Settings**: double-click the tray icon, or right-click it → Settings.
- The app keeps running in the tray when you close the Settings window. To exit, right-click the tray icon → **Quit**.
- Settings are stored in `%APPDATA%\Viberate\settings.json`, logs in `%APPDATA%\Viberate\logs`.

### Troubleshooting

| Problem | Fix |
| --- | --- |
| Overlay says *Microphone blocked* | Windows Settings → Privacy & security → Microphone → turn on **Microphone access** and **Let desktop apps access your microphone**. |
| Settings shows *This shortcut is being used by another app* | Click **Change** and pick another combination. |
| Engine badge says *Offline* | Quit from the tray and reopen VibeRate from the Start menu. If it persists, send the files from **Settings → About → Open log folder**. |
| Nothing is pasted | Make sure the text box was focused *before* you pressed the hotkey. Some apps running as administrator won't accept pasted text from normal apps. |
| `npm run dev` says the engine is offline | `python` isn't on PATH or the pip install failed. Run `scripts\setup.ps1 -CheckOnly`. |
| `npm run dist` fails at `build:sidecar` | Run `python -m pip install -r requirements.txt` again, then retry. Check you're on 64-bit Python. |

To uninstall: Windows Settings → Apps → Installed apps → Viberate → Uninstall.

## How it works

- **Electron + React + Tailwind** for the tray app, settings window and recording overlay (`src/`).
- **Python sidecar** (FastAPI + faster-whisper, medium model, int8) does transcription on `127.0.0.1:7331` (`sidecar/`). In the installer it's a PyInstaller exe; in dev it runs with your system Python.
- **pywin32** pastes the text into the window that was focused when recording started.
- **electron-builder (NSIS)** packages the app, sidecar and model into one per-user installer.

## Status

Early stage project. Expect rough edges. The installer is not code-signed yet.

## Licence

MIT, see [LICENSE](LICENSE).
