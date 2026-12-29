#!/usr/bin/env python3
"""Generate the NSIS installer bitmaps in the Hundy design language.

Outputs (24-bit BMP, the sizes MUI2 expects):
  src-tauri/windows/sidebar.bmp  164x314  welcome/finish poster
  src-tauri/windows/header.bmp   150x57   inner-page header strip
                                          (also the uninstaller header)

Art direction is the approved installer prototype (design system,
"3 · Installer") with the final logo (docs/brand): Night ground,
cream trophy mark with its negative diamond, Anton poster type
("Every ending, kept."), squares that light up, mono annotation,
ghost mark clipped by the edge. Neutral cream/night on purpose:
the installer runs before any accent is chosen, and in the app
the colour is the user's accent, never a fixed brand colour.
The inner NSIS pages are native Win32 and cannot be restyled;
these bitmaps plus the page texts in src-tauri/windows/hooks.nsh
are what carry the brand there.

The mark is pasted from docs/brand/png/hundy-mark-cream.png.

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

# Tokens from src/tokens.css; cream is the logo colour
# (docs/brand). No accent colour here: neutral by design.
NIGHT = (0x05, 0x08, 0x07)
SURFACE2 = (0x14, 0x1A, 0x16)
BONE = (0xF4, 0xF2, 0xEC)
CREAM = (0xF4, 0xF1, 0xEA)
MUTED = (0xA8, 0xB0, 0xA9)
FAINT = (0x7E, 0x87, 0x7F)
GHOST = (28, 34, 30)

MARK_PNG = ROOT / "docs" / "brand" / "png" / "hundy-mark-cream.png"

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
    """The installing-squares motif: lit cream, one muted 'now', rest slab."""
    for i in range(cols * 2):
        cx = x + (i % cols) * (cell + gap)
        cy = y + (i // cols) * (cell + gap)
        colour = CREAM if i < lit else MUTED if i == lit else SURFACE2
        draw.rectangle([cx, cy, cx + cell - 1, cy + cell - 1], fill=colour)


def paste_mark(img: Image.Image, x: int, y: int, size: int,
               colour: tuple | None = None) -> None:
    """Paste the final mark at (x, y); `colour` recolours it (ghost)."""
    mark = Image.open(MARK_PNG).convert("RGBA").resize(
        (size, size), Image.LANCZOS
    )
    if colour is not None:
        solid = Image.new("RGBA", mark.size, colour + (255,))
        solid.putalpha(mark.getchannel("A"))
        mark = solid
    img.paste(mark, (x, y), mark)


def sidebar(anton: str) -> Image.Image:
    img = Image.new("RGB", (164, 314), NIGHT)
    d = ImageDraw.Draw(img)

    # Ghost mark, clipped by the right/bottom edges.
    paste_mark(img, 92, 208, 140, colour=GHOST)

    # Final mark + kicker, then the poster title. "Every
    # ending," hollow, "kept." cream.
    paste_mark(img, 14, 12, 34)
    d.text((56, 24), "HUNDY SETUP", font=mono(9), fill=MUTED)
    title = ImageFont.truetype(anton, 34)
    d.text((13, 56), "EVERY", font=title, fill=NIGHT,
           stroke_width=1, stroke_fill=BONE)
    d.text((13, 92), "ENDING,", font=title, fill=NIGHT,
           stroke_width=1, stroke_fill=BONE)
    d.text((13, 128), "KEPT.", font=title, fill=CREAM)

    # Squares lighting up, mid-install.
    squares(d, 14, 182, cell=13, gap=4, cols=7, lit=8)

    # Meta, mono annotation voice.
    d.text((14, 222), "ACCOUNT", font=mono(8), fill=FAINT)
    d.text((14, 233), "OPTIONAL", font=ImageFont.truetype(anton, 17), fill=BONE)
    d.text((14, 258), "HOTKEY", font=mono(8), fill=FAINT)
    d.text((14, 269), "CTRL+ALT+F9", font=ImageFont.truetype(anton, 17), fill=BONE)

    # Footer rule + credit.
    d.rectangle([14, 296, 149, 297], fill=BONE)
    d.text((14, 302), "FREE · BY DANIEL TAVARES", font=mono(7), fill=MUTED)
    return img


def header(anton: str) -> Image.Image:
    img = Image.new("RGB", (150, 57), NIGHT)
    d = ImageDraw.Draw(img)
    # Final mark, then the wordmark. Neutral cream/night.
    paste_mark(img, 10, 9, 38)
    d.text((58, 8), "HUNDY", font=ImageFont.truetype(anton, 21), fill=BONE)
    d.text((59, 36), "EVERY ENDING, KEPT.", font=mono(7), fill=MUTED)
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
