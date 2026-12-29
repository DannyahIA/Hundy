#!/usr/bin/env python3
"""Generate the shipped app icons in src-tauri/icons/.

Neutral cream/night variant of the final mark (docs/brand):
cream rounded ground, night trophy, negative diamond -- the
same geometry and 0.72 inset as the kit app icon, without its
fixed Imperial Red ground. In the app the colour is the user's
accent (src/accent.js) and a raster icon cannot recolour at
runtime, so the shipped icon stays neutral; the red kit icon
lives in docs/brand for marketing/avatar use. The tray icon
inherits this icon via app.default_window_icon() in lib.rs.

Source mark: docs/brand/png/hundy-mark-night.png (1024px).
Requires Pillow:

    python3 scripts/generate-app-icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src-tauri" / "icons"
MARK = ROOT / "docs" / "brand" / "png" / "hundy-mark-night.png"

CREAM = (0xF4, 0xF1, 0xEA, 0xFF)
# Kit app-icon geometry on a 96 grid: rounded rect rx 21.6,
# mark translated 13.4 and scaled 0.72.
RADIUS_RATIO = 21.6 / 96
MARK_RATIO = 0.72


def render(size: int) -> Image.Image:
    """One icon at `size`, supersampled 4x for clean edges."""
    scale = 4
    canvas = size * scale
    img = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle(
        [0, 0, canvas - 1, canvas - 1],
        radius=canvas * RADIUS_RATIO,
        fill=CREAM,
    )
    mark_size = round(canvas * MARK_RATIO)
    mark = Image.open(MARK).convert("RGBA").resize(
        (mark_size, mark_size), Image.LANCZOS
    )
    offset = (canvas - mark_size) // 2
    img.paste(mark, (offset, offset), mark)
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, size in [
        ("32x32.png", 32),
        ("128x128.png", 128),
        ("128x128@2x.png", 256),
        ("icon.png", 512),
    ]:
        path = OUT_DIR / name
        render(size).save(path, format="PNG")
        print(f"wrote {path.relative_to(ROOT)} {size}x{size}")
    ico_path = OUT_DIR / "icon.ico"
    render(256).save(
        ico_path,
        format="ICO",
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48),
               (64, 64), (128, 128), (256, 256)],
    )
    print(f"wrote {ico_path.relative_to(ROOT)} 16-256")


if __name__ == "__main__":
    main()
