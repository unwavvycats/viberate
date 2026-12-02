# VibeRate: notes for Claude Code

VibeRate is an offline push-to-talk dictation app for **Windows only**. Electron + React tray app (`src/`) talks to a Python FastAPI + faster-whisper sidecar (`sidecar/`) on `127.0.0.1:7331`. The sidecar transcribes and pastes the text into the focused window with pywin32.

Most people opening this repo with Claude Code are teammates who want VibeRate running on their own PC. They may not be developers. Keep explanations plain and short.

## Setting VibeRate up for someone

When asked to "set up", "install", "build" or "run" VibeRate:

1. **Check prerequisites first, install nothing yet:**

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\setup.ps1 -CheckOnly
   ```

   It checks 64-bit Windows, Git, Node.js 20+, Python 3.12+ (64-bit, callable as `python`) and ~6 GB free disk, and prints the exact fix for anything missing. Tell the user what's missing in one short list.

2. **Ask before installing any prerequisite.** Offer the `winget` command the script printed (e.g. `winget install OpenJS.NodeJS.LTS`, `winget install Python.Python.3.14`). After a winget install, the current shell won't see the new PATH: tell the user to restart Claude Code (or open a new terminal) and re-run the check, rather than guessing paths.

3. **The Microsoft Store `python` alias** is the most common blocker. If the check says the Store alias hides a real Python, the user must switch off `python.exe` and `python3.exe` under *Windows Settings → Apps → Advanced app settings → App execution aliases*. You can't change that setting for them; walk them through it.

4. **Install project dependencies** once the check passes:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\setup.ps1
   ```

   (Same as `npm install` + `python -m pip install -r requirements.txt`.)

5. Then do what they asked:
   - **Build an installer** (most teammates want this): `npm run dist`. It downloads the 1.5 GB Whisper model on first run and takes 5–15 minutes, so run it in the background. Output: `release\Viberate Setup <version>.exe`. Tell the user the full path and that they double-click it themselves; Windows SmartScreen will warn because it's unsigned (More info → Run anyway). Don't run the installer for them.
   - **Run from source**: `npm run dev`. First launch downloads the model into the Hugging Face cache if `models/faster-whisper-medium` isn't there (`npm run fetch:model` puts it there up front).

6. If someone only wants to *use* the app and a prebuilt installer exists on https://github.com/unwavvycats/viberate/releases, point them there; building isn't necessary.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the app from source (spawns `python -m sidecar.main`) |
| `npm test` | React/JS tests (vitest) |
| `npm run test:python` | Python tests (pytest). They stub faster-whisper and pywin32, so no model needed |
| `npm run fetch:model` | Copy/download the Whisper medium model into `models/` |
| `npm run build:sidecar` | PyInstaller build of the sidecar into `sidecar/dist/` |
| `npm run dist` | fetch:model → build:sidecar → electron-vite build → electron-builder → `release/` |

## Layout

- `src/main/`: Electron main process: tray, global hotkey, settings (`%APPDATA%\Viberate\settings.json`), sidecar lifecycle (`sidecarManager.js`), logs (`%APPDATA%\Viberate\logs`).
- `src/renderer/`: React UI: settings window and recording overlay.
- `sidecar/`: FastAPI app (`main.py`), Whisper wrapper (`transcriber.py`), text injection (`typer.py`).
- `sidecar.spec`: PyInstaller spec. `build/installer.nsh`: NSIS uninstall hook.
- `scripts/fetch_model.py`: model fetcher. `scripts/setup.ps1`: prerequisite check + dependency install.
- `tests/python/`, `tests/react/`: test suites.

## Rules

- Never commit `models/`, `release/`, `out/`, `sidecar/dist/`, `sidecar/build/` or `node_modules/`. They're gitignored and huge.
- The default hotkey is Ctrl+Alt+D, with Ctrl+Alt+R and F9 as fallbacks (`src/main/settings.js`). Keep README in sync if that changes.
- Bump `version` in `package.json` before building an installer you'll share, so the file name changes.
- Run both test suites before committing code changes.
