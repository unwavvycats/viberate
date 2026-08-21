# sidecar/typer.py
import time
import win32gui
import win32clipboard
import win32con
import pyautogui


class WindowTyper:
    def capture_foreground(self) -> int:
        """Return the HWND of the currently active window."""
        return win32gui.GetForegroundWindow()

    def type_text(self, text: str, hwnd: int) -> None:
        """Paste text into window identified by hwnd using clipboard."""
        # Save current clipboard
        original = self._get_clipboard()

        try:
            # Copy transcribed text to clipboard
            self._set_clipboard(text.encode("utf-8"))

            # Restore focus to target window
            win32gui.SetForegroundWindow(hwnd)
            time.sleep(0.1)  # Let focus settle

            # Paste
            pyautogui.hotkey("ctrl", "v")
            time.sleep(0.5)  # Let paste complete before restoring clipboard
        finally:
            # Restore original clipboard
            if original is not None:
                self._set_clipboard(original)

    def _get_clipboard(self):
        try:
            win32clipboard.OpenClipboard()
            try:
                return win32clipboard.GetClipboardData(win32con.CF_TEXT)
            except Exception:
                return None
            finally:
                win32clipboard.CloseClipboard()
        except Exception:
            return None

    def _set_clipboard(self, data: bytes) -> None:
        win32clipboard.OpenClipboard()
        win32clipboard.EmptyClipboard()
        win32clipboard.SetClipboardData(win32con.CF_TEXT, data)
        win32clipboard.CloseClipboard()
