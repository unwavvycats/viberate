# resources/icons/generate_icons.py
"""Run once to generate tray icon PNGs."""
from PIL import Image, ImageDraw
import os

OUT = os.path.dirname(__file__)

ICONS = {
    "tray-idle":         "#6b7280",  # gray-500
    "tray-recording":    "#ef4444",  # red-500
    "tray-transcribing": "#6366f1",  # indigo-500
    "tray-error":        "#f59e0b",  # amber-500
}

def draw_mic_icon(color: str, size: int = 32) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = size // 2
    # Mic body (rounded rect)
    d.rounded_rectangle([cx - 5, 4, cx + 5, 18], radius=5, fill=color)
    # Mic stand arc
    d.arc([cx - 9, 10, cx + 9, 26], start=0, end=180, fill=color, width=2)
    # Stand line
    d.line([cx, 25, cx, 29], fill=color, width=2)
    # Base
    d.line([cx - 5, 29, cx + 5, 29], fill=color, width=2)
    return img

for name, color in ICONS.items():
    img = draw_mic_icon(color)
    img.save(os.path.join(OUT, f"{name}.png"))
    print(f"  [OK] {name}.png")

print("Done. Place a 256×256 icon.ico in this folder for the app icon.")
