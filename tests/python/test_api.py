# tests/python/test_api.py
import pytest
from httpx import AsyncClient, ASGITransport
from unittest.mock import MagicMock, AsyncMock, patch


@pytest.fixture
def mock_transcriber(monkeypatch):
    t = MagicMock()
    t.transcribe.return_value = {"text": "Hello Indonesia", "language": "id", "duration": 3.1}
    monkeypatch.setattr("sidecar.main.transcriber", t)
    return t


@pytest.fixture
def mock_typer(monkeypatch):
    wt = MagicMock()
    wt.capture_foreground.return_value = 77777
    monkeypatch.setattr("sidecar.main.window_typer", wt)
    return wt


@pytest.fixture
def app(mock_transcriber, mock_typer):
    from sidecar.main import app
    return app


@pytest.mark.asyncio
async def test_health(app):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"
    assert r.json()["model"] == "medium"


@pytest.mark.asyncio
async def test_capture_window(app, mock_typer):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.get("/capture-window")
    assert r.status_code == 200
    assert r.json()["hwnd"] == 77777


@pytest.mark.asyncio
async def test_transcribe_returns_text(app, mock_transcriber, mock_typer):
    audio_bytes = b"RIFF" + b"\x00" * 36  # minimal fake WAV header
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r = await client.post(
            "/transcribe",
            files={"audio": ("clip.wav", audio_bytes, "audio/wav")},
            data={"hwnd": "77777"},
        )
    assert r.status_code == 200
    body = r.json()
    assert body["text"] == "Hello Indonesia"
    assert body["language"] == "id"
    assert body["duration"] == pytest.approx(3.1)


@pytest.mark.asyncio
async def test_transcribe_calls_type_text(app, mock_transcriber, mock_typer):
    audio_bytes = b"fake"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        await client.post(
            "/transcribe",
            files={"audio": ("clip.wav", audio_bytes, "audio/wav")},
            data={"hwnd": "77777"},
        )
    mock_typer.type_text.assert_called_once_with("Hello Indonesia", 77777)


def test_model_source_uses_bundled_dir(monkeypatch, tmp_path):
    from sidecar.main import resolve_model_source
    (tmp_path / "model.bin").write_bytes(b"x")
    monkeypatch.setenv("VIBERATE_MODEL_DIR", str(tmp_path))
    assert resolve_model_source() == str(tmp_path)


def test_model_source_falls_back_to_model_name(monkeypatch, tmp_path):
    from sidecar.main import resolve_model_source
    monkeypatch.setenv("VIBERATE_MODEL_DIR", str(tmp_path))  # empty dir, no model.bin
    assert resolve_model_source() == "medium"
    monkeypatch.delenv("VIBERATE_MODEL_DIR")
    assert resolve_model_source() == "medium"
