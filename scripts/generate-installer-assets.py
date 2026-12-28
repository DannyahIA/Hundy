#!/usr/bin/env python3
"""Generate the NSIS installer bitmaps in the Savepoint design language.

Outputs (24-bit BMP, the sizes MUI2 expects):
  src-tauri/windows/sidebar.bmp  164x314  welcome/finish poster
  src-tauri/windows/header.bmp   150x57   inner-page header strip
                                          (also the uninstaller header)

Art direction is the approved installer prototype (design system,
"3 · Installer"): Night ground, Anton poster type ("Every ending,
kept."), one Ultraviolet accent, squares that light up, mono
annotation, ghost "SP". The inner NSIS pages are native Win32 and
cannot be restyled; these bitmaps plus the page texts in
src-tauri/windows/hooks.nsh are what carry the brand there.

Anton ships in the repo only as woff2 (src/fonts/anton-latin.woff2),
so it is decompressed to a temp TTF with fontTools for rendering;
no font file is added to the repo. Requires Pillow + fontTools:

    python3 scripts/generate-installer-assets.py
"""

import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src-tauri" / "windows"

# Tokens from src/tokens.css (Ultraviolet brand default).
NIGHT = (0x05, 0x08, 0x07)
SURFACE2 = (0x14, 0x1A, 0x16)
BONE = (0xF4, 0xF2, 0xEC)
MUTED = (0xA8, 0xB0, 0xA9)
FAINT = (0x7E, 0x87, 0x7F)
ACCENT = (0xB8, 0x4B, 0xF0)
ACCENT_BRIGHT = (0xCE, 0x7B, 0xFF)

MONO_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
]


def anton_ttf() -> str:
    """Decompress the repo's Anton woff2 to a temp TTF for Pillow."""
    from fontTools.ttLib import TTFont

    font = TTFont(ROOT / "src" / "fonts" / "anton-latin.woff2")
    font.flavor = None
    tmp = Path(tempfile.mkdtemp()) / "Anton.ttf"
    font.save(tmp)
    return str(tmp)


def mono(size: int) -> ImageFont.FreeTypeFont:
    for candidate in MONO_CANDIDATES:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def squares(draw: ImageDraw.ImageDraw, x: int, y: int, cell: int, gap: int,
            cols: int, lit: int) -> None:
    """The installing-squares motif: lit accent, one bone 'now', rest slab."""
    for i in range(cols * 2):
        cx = x + (i % cols) * (cell + gap)
        cy = y + (i // cols) * (cell + gap)
        colour = ACCENT if i < lit else BONE if i == lit else SURFACE2
        draw.rectangle([cx, cy, cx + cell - 1, cy + cell - 1], fill=colour)


def sidebar(anton: str) -> Image.Image:
    img = Image.new("RGB", (164, 314), NIGHT)
    d = ImageDraw.Draw(img)

    # Ghost SP, clipped by the right/bottom edges like the prototype.
    ghost = ImageFont.truetype(anton, 150)
    d.text((78, 196), "SP", font=ghost, fill=NIGHT,
           stroke_width=1, stroke_fill=(52, 58, 54))

    # Kicker + poster title. "Every ending," hollow, "kept." accent.
    d.text((14, 16), "SAVEPOINT SETUP", font=mono(9), fill=ACCENT_BRIGHT)
    title = ImageFont.truetype(anton, 34)
    d.text((13, 34), "EVERY", font=title, fill=NIGHT,
           stroke_width=1, stroke_fill=BONE)
    d.text((13, 70), "ENDING,", font=title, fill=NIGHT,
           stroke_width=1, stroke_fill=BONE)
    d.text((13, 106), "KEPT.", font=title, fill=ACCENT)

    # Squares lighting up, mid-install.
    squares(d, 14, 162, cell=13, gap=4, cols=7, lit=8)

    # Meta, mono annotation voice.
    d.text((14, 214), "ACCOUNT", font=mono(8), fill=FAINT)
    d.text((14, 225), "OPTIONAL", font=ImageFont.truetype(anton, 17), fill=BONE)
    d.text((14, 252), "HOTKEY", font=mono(8), fill=FAINT)
    d.text((14, 263), "CTRL+ALT+F9", font=ImageFont.truetype(anton, 17), fill=BONE)

    # Footer rule + credit.
    d.rectangle([14, 292, 149, 293], fill=BONE)
    d.text((14, 298), "FREE · BY DANIEL TAVARES", font=mono(7), fill=MUTED)
    return img


def header(anton: str) -> Image.Image:
    img = Image.new("RGB", (150, 57), NIGHT)
    d = ImageDraw.Draw(img)
    # Accent slab with the notch square, then the wordmark.
    d.rectangle([0, 0, 9, 56], fill=ACCENT)
    d.text((18, 10), "SAVEPOINT", font=ImageFont.truetype(anton, 21), fill=BONE)
    d.text((19, 38), "EVERY ENDING, KEPT.", font=mono(7), fill=ACCENT_BRIGHT)
    squares(d, 122, 12, cell=7, gap=3, cols=2, lit=2)
    return img


def main() -> None:
    anton = anton_ttf()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, img in [("sidebar.bmp", sidebar(anton)),
                      ("header.bmp", header(anton))]:
        path = OUT_DIR / name
        img.save(path, format="BMP")
        print(f"wrote {path.relative_to(ROOT)} {img.size[0]}x{img.size[1]}")


if __name__ == "__main__":
    main()
