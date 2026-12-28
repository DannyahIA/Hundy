#!/usr/bin/env python3
"""Generate src-tauri/windows/LICENSE.rtf for the NSIS/MSI license page.

The installer license page is the explicit terms-acceptance step:
the user must click "I Agree" (NSIS) before the install folder page.
Its text is docs/TERMS.md followed by docs/PRIVACY.md --
placeholders, draft notices and all -- so what is accepted at install
time is exactly what the repo publishes, never a paraphrase that can
drift. Re-run this after editing either document:

    python3 scripts/generate-installer-license.py

Output is a pure-ASCII RTF file (ansicpg1252, every non-ASCII
character as a \'xx escape), which is the one format both license
controls render identically: NSIS auto-detects RTF, WiX requires it.

Why not plain text: Tauri converts a .txt license to RTF itself, and
that conversion carried our UTF-8 BOM through as U+FEFF -- a character
outside code page 1252, which is the code page WiX builds the MSI
database in, so light.exe failed the release with LGHT0311 even after
every visible character was cp1252-clean (the "->" arrow U+2192 in
"Settings -> Privacy" was the first offender; the invisible BOM was
the second). Generating the RTF here removes the conversion, the BOM
and any raw UTF-8 from the path entirely. Generation still normalizes
typographic characters cp1252 cannot represent to their ASCII
equivalents -- wording and meaning untouched -- and refuses to write
output that still is not cp1252-encodable, so a future edit to the
documents fails here, loudly, instead of in the release workflow.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TERMS = ROOT / "docs" / "TERMS.md"
PRIVACY = ROOT / "docs" / "PRIVACY.md"
OUT = ROOT / "src-tauri" / "windows" / "LICENSE.rtf"

HEADER = """Savepoint — Terms of Use and Privacy Policy
Termos de Uso e Política de Privacidade

Please read the Terms of Use and the Privacy Policy below. Clicking
"I Agree" means you accept both. If you do not agree, cancel the
installation — nothing has been installed yet.

Leia os Termos de Uso e a Política de Privacidade abaixo. Clicar em
"I Agree" (concordo) significa aceitar os dois. Se não concordar,
cancele a instalação — nada foi instalado ainda.

Free · by Daniel Tavares. Account optional: without signing in, your
diary, shelf and clips stay only on this PC.

================================================================
TERMS OF USE / TERMOS DE USO (docs/TERMS.md)
================================================================

"""

SEPARATOR = """

================================================================
PRIVACY POLICY / POLÍTICA DE PRIVACIDADE (docs/PRIVACY.md)
================================================================

"""


# Typographic characters cp1252 cannot represent, mapped to the ASCII
# spelling with the same meaning. Everything else in the documents --
# PT-BR accents, em dashes, curly quotes, bullets, ellipses -- is in
# cp1252 and passes through untouched.
CP1252_NORMALIZATIONS = {
    "\u2192": ">",  # rightwards arrow, as in "Settings > Privacy"
    "\u2190": "<",
    "\u2194": "<->",
    "\u21d2": "=>",
    "\u2713": "OK",
    "\u2714": "OK",
    "\u2265": ">=",
    "\u2264": "<=",
    "\u2260": "!=",
    "\u2212": "-",  # minus sign
}


def normalize_for_cp1252(text: str) -> str:
    for char, replacement in CP1252_NORMALIZATIONS.items():
        text = text.replace(char, replacement)
    try:
        text.encode("cp1252")
    except UnicodeEncodeError as error:
        offenders = sorted({c for c in text if _outside_cp1252(c)})
        raise SystemExit(
            "installer license text contains characters outside code "
            "page 1252, which WiX cannot put in the MSI (LGHT0311): "
            + ", ".join(f"{c!r} U+{ord(c):04X}" for c in offenders)
            + ". Add a normalization to CP1252_NORMALIZATIONS in "
            "scripts/generate-installer-license.py."
        ) from error
    return text


def _outside_cp1252(char: str) -> bool:
    try:
        char.encode("cp1252")
    except UnicodeEncodeError:
        return True
    return False


def to_rtf(text: str) -> str:
    """Render plain text as pure-ASCII RTF in code page 1252.

    Every non-ASCII character becomes a \\'xx escape of its cp1252
    byte, so the file itself contains nothing but ASCII: no BOM, no
    raw UTF-8, nothing for WiX to reject with LGHT0311, and the
    accents still render in both license controls.
    """
    lines = []
    for line in text.split("\n"):
        out = []
        for char in line:
            if char in "\\{}":
                out.append("\\" + char)
            elif char == "\t":
                out.append("\\tab ")
            elif ord(char) < 128:
                out.append(char)
            else:
                out.append("\\'%02x" % char.encode("cp1252")[0])
        lines.append("".join(out) + "\\par")
    body = "\n".join(lines)
    return (
        "{\\rtf1\\ansi\\ansicpg1252\\deff0"
        "{\\fonttbl{\\f0\\fnil\\fcharset0 Segoe UI;}}"
        "\\viewkind4\\uc1\\pard\\f0\\fs18\n"
        + body
        + "\n}\n"
    )


def main() -> None:
    terms = TERMS.read_text(encoding="utf-8").rstrip("\n")
    privacy = PRIVACY.read_text(encoding="utf-8").rstrip("\n")
    text = normalize_for_cp1252(HEADER + terms + SEPARATOR + privacy + "\n")
    rtf = to_rtf(text)
    # The whole point: the file on disk is ASCII only. If this ever
    # trips, the generator -- not the release workflow -- is where
    # the failure belongs.
    rtf.encode("ascii")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_bytes(rtf.replace("\n", "\r\n").encode("ascii"))
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
