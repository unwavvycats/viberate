# tests/python/test_transcriber.py
import pytest
from unittest.mock import MagicMock, patch

# Patch faster_whisper before importing so no model download happens in tests
@pytest.fixture(autouse=True)
def mock_whisper(monkeypatch):
    mock_model = MagicMock()
    mock_segment = MagicMock()
    mock_segment.text = " Hello world"
    mock_info = MagicMock()
    mock_info.language = "en"
    mock_info.duration = 2.5
    mock_model.transcribe.return_value = ([mock_segment], mock_info)
    monkeypatch.setattr(
        "faster_whisper.WhisperModel",
        MagicMock(return_value=mock_model)
    )
    return mock_model

def test_transcribe_returns_text():
    from sidecar.transcriber import WhisperTranscriber
    t = WhisperTranscriber()
    result = t.transcribe(b"fake_wav_bytes")
    assert result["text"] == "Hello world"

def test_transcribe_returns_language():
    from sidecar.transcriber import WhisperTranscriber
    t = WhisperTranscriber()
    result = t.transcribe(b"fake_wav_bytes")
    assert result["language"] == "en"

def test_transcribe_returns_duration():
    from sidecar.transcriber import WhisperTranscriber
    t = WhisperTranscriber()
    result = t.transcribe(b"fake_wav_bytes")
    assert result["duration"] == 2.5

def test_transcribe_strips_leading_whitespace():
    from sidecar.transcriber import WhisperTranscriber
    t = WhisperTranscriber()
    result = t.transcribe(b"fake_wav_bytes")
    assert not result["text"].startswith(" ")
