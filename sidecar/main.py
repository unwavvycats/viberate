# sidecar/main.py
from fastapi import FastAPI, File, Form, UploadFile
from sidecar.transcriber import WhisperTranscriber
from sidecar.typer import WindowTyper

app = FastAPI()

MODEL_SIZE = "medium"
transcriber = WhisperTranscriber(model_size=MODEL_SIZE, compute_type="int8")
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
    uvicorn.run("sidecar.main:app", host="127.0.0.1", port=7331, log_level="warning")
