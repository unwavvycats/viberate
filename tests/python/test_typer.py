# tests/python/test_typer.py
import pytest
from unittest.mock import patch, MagicMock


def test_capture_foreground_returns_int(monkeypatch):
    monkeypatch.setattr("win32gui.GetForegroundWindow", lambda: 12345)
    from sidecar.typer import WindowTyper
    wt = WindowTyper()
    hwnd = wt.capture_foreground()
    assert hwnd == 12345
    assert isinstance(hwnd, int)


def test_type_text_saves_and_restores_clipboard(monkeypatch):
    mock_hwnd = 99999
    call_log = []

    monkeypatch.setattr("win32gui.SetForegroundWindow", lambda h: call_log.append(("focus", h)))
    monkeypatch.setattr("win32clipboard.OpenClipboard", lambda: None)
    monkeypatch.setattr("win32clipboard.GetClipboardData", lambda fmt: b"original")
    monkeypatch.setattr("win32clipboard.CloseClipboard", lambda: None)
    monkeypatch.setattr("win32clipboard.EmptyClipboard", lambda: None)
    monkeypatch.setattr("win32clipboard.SetClipboardData", lambda fmt, data: call_log.append(("set", data)))
    monkeypatch.setattr("pyautogui.hotkey", lambda *args: call_log.append(("hotkey", args)))
    monkeypatch.setattr("time.sleep", lambda s: None)

    from sidecar.typer import WindowTyper
    wt = WindowTyper()
    wt.type_text("hello world", mock_hwnd)

    assert ("focus", mock_hwnd) in call_log
    hotkey_calls = [c for c in call_log if c[0] == "hotkey"]
    assert len(hotkey_calls) == 1
    assert hotkey_calls[0][1] == ("ctrl", "v")
    # Clipboard should be restored to original
    set_calls = [c for c in call_log if c[0] == "set"]
    assert set_calls[-1][1] == b"original"
