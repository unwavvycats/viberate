# sidecar/main.py
import os
import sys

# PyInstaller windowed builds (console=False) can start with no stdout/stderr.
# uvicorn's logging setup touches them, so point them somewhere harmless first.
if sys.stdout is None or sys.stderr is None:
    _log_path = os.environ.get("VIBERATE_SIDECAR_LOG") or os.devnull
    _stream = open(_log_path, "a", encoding="utf-8", buffering=1)
    sys.stdout = sys.stdout or _stream
    sys.stderr = sys.stderr or _stream

from fastapi import FastAPI, File, Form, UploadFile
from sidecar.transcriber import WhisperTranscriber
from sidecar.typer import WindowTyper

app = FastAPI()

MODEL_SIZE = "medium"
PORT = int(os.environ.get("VIBERATE_PORT", "7331"))


def resolve_model_source() -> str:
    """Bundled model directory when shipped with the installer, otherwise the
    model name (faster-whisper downloads it to the HuggingFace cache)."""
    model_dir = os.environ.get("VIBERATE_MODEL_DIR")
    if model_dir and os.path.isfile(os.path.join(model_dir, "model.bin")):
        return model_dir
    return MODEL_SIZE


# One thread per physical core is ~20% faster than CTranslate2's default of 4.
CPU_THREADS = max(4, (os.cpu_count() or 8) // 2)

transcriber = WhisperTranscriber(
    model_size=resolve_model_source(), compute_type="int8", cpu_threads=CPU_THREADS
)
window_typer = WindowTyper()


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_SIZE}


@app.get("/capture-window")
def capture_window():
    hwnd = window_typer.capture_foreground()
    return {"hwnd": hwnd}


@app.post("/transcribe")
async def transcribe(
    audio: UploadFile = File(...),
    hwnd: int = Form(...),
    language: str = Form("auto"),
):
    audio_bytes = await audio.read()
    result = transcriber.transcribe(audio_bytes, language=language)
    if result["text"] and hwnd:
        window_typer.type_text(result["text"], hwnd)
    return result


if __name__ == "__main__":
    import uvicorn
    # Pass the app object, not "sidecar.main:app" — the import string makes
    # uvicorn import this module a second time (loading the model twice), and
    # fails outright in the PyInstaller build.
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
