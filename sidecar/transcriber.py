# sidecar/transcriber.py
import io
import re
import tempfile
import os
from faster_whisper import WhisperModel


class WhisperTranscriber:
    def __init__(self, model_size: str = "small", compute_type: str = "int8", cpu_threads: int = 0):
        # model_size is a model name ("medium") or a path to a local model directory.
        # cpu_threads=0 lets CTranslate2 pick its default (4 threads).
        self._model = WhisperModel(model_size, device="cpu", compute_type=compute_type, cpu_threads=cpu_threads)

    def transcribe(self, audio_bytes: bytes, language: str = "auto") -> dict:
        """Transcribe raw audio bytes (WAV/WebM). Returns {text, language, duration}.

        language values:
          'auto'  — Whisper auto-detects
          'en'    — force English
          'id'    — force Indonesian
          'mixed' — auto-detect with initial_prompt for EN+ID code-switching
        """
        lang_param = None if language in ("auto", "mixed") else language
        prompt = (
            "Halo, aku mau ngobrol soal ini. This is a conversation in Indonesian and English only. "
            "Tidak ada bahasa lain selain bahasa Indonesia dan bahasa Inggris. "
            "No Korean, no Japanese, no Chinese — only Indonesian and English."
            if language == "mixed"
            else None
        )

        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
            f.write(audio_bytes)
            tmp_path = f.name

        try:
            segments, info = self._model.transcribe(
                tmp_path,
                # Greedy decoding: ~10% faster than beam_size=5 on CPU with the
                # medium model, same text on our test clip.
                beam_size=1,
                language=lang_param,
                initial_prompt=prompt,
                condition_on_previous_text=False,
            )
            raw = "".join(seg.text for seg in segments).strip()
            # Ensure a space before any uppercase letter immediately following a lowercase letter
            # (fixes Whisper dropping spaces at language-switch boundaries, e.g. "EnglishAku")
            text = re.sub(r'([a-z])([A-Z])', r'\1 \2', raw)
            return {
                "text": text,
                "language": info.language,
                "duration": info.duration,
            }
        finally:
            os.unlink(tmp_path)
