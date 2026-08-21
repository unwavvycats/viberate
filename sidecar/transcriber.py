# sidecar/transcriber.py
import io
import tempfile
import os
from faster_whisper import WhisperModel


class WhisperTranscriber:
    def __init__(self, model_size: str = "small", compute_type: str = "int8"):
        self._model = WhisperModel(model_size, device="cpu", compute_type=compute_type)

    def transcribe(self, audio_bytes: bytes) -> dict:
        """Transcribe raw audio bytes (WAV/WebM). Returns {text, language, duration}."""
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
            f.write(audio_bytes)
            tmp_path = f.name

        try:
            segments, info = self._model.transcribe(
                tmp_path,
                beam_size=5,
                language=None,  # auto-detect
                condition_on_previous_text=False,
            )
            text = "".join(seg.text for seg in segments).strip()
            return {
                "text": text,
                "language": info.language,
                "duration": info.duration,
            }
        finally:
            os.unlink(tmp_path)
