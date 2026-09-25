"""Copy the Whisper model into models/ so the installer can bundle it.

Reuses the local HuggingFace cache when the model is already there,
otherwise downloads it (~1.5 GB). Run from the project root:
    python scripts/fetch_model.py
"""
import os
import shutil
import sys

from huggingface_hub import snapshot_download

REPO_ID = "Systran/faster-whisper-medium"
FILES = ["config.json", "model.bin", "tokenizer.json", "vocabulary.txt"]
DEST = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "models", "faster-whisper-medium")


def main() -> int:
    if all(os.path.isfile(os.path.join(DEST, f)) for f in FILES):
        print(f"Model already present in {DEST}")
        return 0

    try:
        src = snapshot_download(REPO_ID, allow_patterns=FILES, local_files_only=True)
        print(f"Using cached model from {src}")
    except Exception:
        print(f"Downloading {REPO_ID} (~1.5 GB)...")
        src = snapshot_download(REPO_ID, allow_patterns=FILES)

    os.makedirs(DEST, exist_ok=True)
    for f in FILES:
        shutil.copyfile(os.path.join(src, f), os.path.join(DEST, f))
    print(f"Model copied to {DEST}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
