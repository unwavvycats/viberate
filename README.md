# VibeRate

A fully offline push-to-talk dictation app for Windows.

Press the hotkey (**Ctrl + Alt + D** by default) to start recording, press it again to stop. The audio is transcribed locally using faster-whisper and the text is pasted straight into whatever window was focused when you started recording. No cloud calls, no account, no subscription.

There are three ways to get it running. Pick one:

| Option | Who it's for | What you need |
| --- | --- | --- |
| [A. Download the installer](#option-a-download-the-installer) | Just want to use it | Windows 10/11, ~3 GB free disk |
| [B. Let Claude Code set it up](#option-b-let-claude-code-set-it-up) | Want Claude to do it for you: copy, paste, done | Windows, [Claude Code](https://claude.com/claude-code) |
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

Open **Claude Code** (the **Code** tab in the Claude desktop app, or run `claude` in a terminal) in any folder and paste one of the prompts below. It has to be Claude Code, not a regular Claude chat, because Claude needs to run commands on your PC. You don't need to clone anything first.

The prompts are in Bahasa Indonesia; Claude will answer in Bahasa Indonesia too. You can write them in English if you prefer.

### Prompt 1: just want to use it (recommended, ~5 minutes)

Downloads the ready-made installer. Nothing else needs to be installed.

```text
Tolong bantu saya install VibeRate, aplikasi dikte suara offline untuk Windows, dari https://github.com/unwavvycats/viberate.

1. Download file installer dari rilis terbaru (https://github.com/unwavvycats/viberate/releases/latest, file Viberate-Setup-<versi>.exe, ukurannya sekitar 1.5 GB) ke folder Downloads saya, lalu buka folder Downloads di File Explorer.
2. Jangan jalankan installernya. Saya double-click sendiri.
3. Setelah itu jelaskan singkat dalam bahasa Indonesia: cara lewati peringatan SmartScreen (More info → Run anyway), tunggu badge Engine "Ready" di Settings, lalu pakai Ctrl + Alt + D untuk mulai dan stop rekam.
```

### Prompt 2: build it yourself from source (~15–30 minutes)

Clones the repo, checks and installs the [prerequisites](#prerequisites) (asking you first), then builds the installer. Needs about 6 GB free disk.

```text
Tolong bantu saya build VibeRate dari source di PC ini. Repo: https://github.com/unwavvycats/viberate

1. Clone repo itu ke folder viberate di home folder saya (kalau sudah ada, git pull saja). Kalau Git belum terinstall, minta izin saya dulu untuk install lewat winget.
2. Baca CLAUDE.md di repo itu dan ikuti instruksinya.
3. Jalankan cek prasyarat dulu (scripts\setup.ps1 -CheckOnly). Kasih tahu saya apa yang kurang, dan minta izin sebelum install apa pun.
4. Kalau semua sudah siap, install dependensinya dan build installer-nya (npm run dist). Prosesnya lama dan download model 1.5 GB, jadi jalankan di background.
5. Kasih tahu lokasi lengkap file .exe hasilnya. Jangan jalankan installernya, saya double-click sendiri.

Jelaskan semuanya dalam bahasa Indonesia yang simpel, saya bukan developer.
```

If Claude says `python` opens the **Microsoft Store alias**, switch off `python.exe` and `python3.exe` under *Windows Settings → Apps → Advanced app settings → App execution aliases*, restart Claude Code, and tell it to continue. Claude will walk you through it.

Behind the scenes, Claude follows [`CLAUDE.md`](CLAUDE.md) and uses `scripts/setup.ps1` to check your machine.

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
