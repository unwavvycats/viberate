# tests/python/conftest.py
# Stub out native/heavy modules so sidecar packages can be imported
# during test collection without installing GPU drivers or win32 libs.
# This conftest runs before any test module is imported.
import sys
from unittest.mock import MagicMock

# ---------------------------------------------------------------------------
# Stub win32 modules (needed by sidecar.typer)
# ---------------------------------------------------------------------------
for _mod in ("win32gui", "win32clipboard", "win32con", "pyautogui"):
    sys.modules.setdefault(_mod, MagicMock())

# ---------------------------------------------------------------------------
# Stub faster_whisper so sidecar.transcriber can be imported.
# We use a real module-like object whose WhisperModel attribute is a class
# that returns a MagicMock instance — this matches what test_transcriber.py's
# autouse fixture later overrides via monkeypatch.setattr("faster_whisper.WhisperModel", …).
# ---------------------------------------------------------------------------
if "faster_whisper" not in sys.modules:
    _fw_stub = MagicMock(name="faster_whisper")
    # Make WhisperModel a callable that returns a MagicMock instance
    _fw_stub.WhisperModel = MagicMock(name="WhisperModel")
    sys.modules["faster_whisper"] = _fw_stub

# ---------------------------------------------------------------------------
# Now import sidecar.transcriber so that sidecar.transcriber.WhisperModel
# is bound.  When test_transcriber.py's autouse fixture later does
#   monkeypatch.setattr("faster_whisper.WhisperModel", new_cls)
# it sets sys.modules["faster_whisper"].WhisperModel = new_cls, but
# sidecar.transcriber.WhisperModel is already bound to the OLD value.
#
# To fix this we also make sidecar.transcriber.WhisperModel a live alias by
# pre-importing the module HERE (before any test runs) and then patching
# sidecar.transcriber.WhisperModel whenever faster_whisper.WhisperModel changes.
#
# The cleanest solution that doesn't touch test_transcriber.py:
# import sidecar.transcriber here so its WhisperModel name is bound to
# faster_whisper_stub.WhisperModel, and then ensure that when the autouse
# fixture patches "faster_whisper.WhisperModel" it also re-binds
# sidecar.transcriber.WhisperModel.
#
# We accomplish this by making the WhisperModel stub a descriptor-like
# forwarding object. The simplest implementation: make faster_whisper_stub
# a custom object whose __setattr__ propagates to sidecar.transcriber.
# ---------------------------------------------------------------------------

import types as _types

class _ForwardingModule(_types.ModuleType):
    """A fake module that forwards WhisperModel attribute writes to
    sidecar.transcriber so that monkeypatch.setattr("faster_whisper.WhisperModel", …)
    also updates the already-imported sidecar.transcriber namespace."""

    def __setattr__(self, name, value):
        super().__setattr__(name, value)
        if name == "WhisperModel":
            try:
                import sidecar.transcriber as _tr
                _tr.WhisperModel = value
            except Exception:
                pass


# Replace the stub with our forwarding module
_fw = _ForwardingModule("faster_whisper")
_fw.WhisperModel = MagicMock(name="WhisperModel")
sys.modules["faster_whisper"] = _fw
