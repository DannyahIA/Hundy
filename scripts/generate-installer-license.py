#!/usr/bin/env python3
"""Generate src-tauri/windows/LICENSE.txt for the NSIS/MSI license page.

The installer license page is the explicit terms-acceptance step:
the user must click "I Agree" (NSIS) before the install folder page.
Its text is docs/TERMS.md followed by docs/PRIVACY.md --
placeholders, draft notices and all -- so what is accepted at install
time is exactly what the repo publishes, never a paraphrase that can
drift. Re-run this after editing either document:

    python3 scripts/generate-installer-license.py

Output is UTF-8 with BOM and CRLF line endings, which is what the
Windows license text control renders reliably (PT-BR accents included).

One constraint shapes the output: the same file feeds the MSI license
dialog, and WiX builds the MSI database in code page 1252. Any
character outside cp1252 (the "->" arrow U+2192 in "Settings ->
Privacy", for one) fails the whole release at light.exe with
LGHT0311. So generation normalizes the few typographic characters
cp1252 cannot represent to their ASCII equivalents -- wording and
meaning untouched -- and then refuses to write output that still is
not cp1252-encodable, so a future edit to the documents fails here,
loudly, instead of in the release workflow. NSIS reads the same
UTF-8 file and renders the normalized text identically.
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TERMS = ROOT / "docs" / "TERMS.md"
PRIVACY = ROOT / "docs" / "PRIVACY.md"
OUT = ROOT / "src-tauri" / "windows" / "LICENSE.txt"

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


def main() -> None:
    terms = TERMS.read_text(encoding="utf-8").rstrip("\n")
    privacy = PRIVACY.read_text(encoding="utf-8").rstrip("\n")
    text = normalize_for_cp1252(HEADER + terms + SEPARATOR + privacy + "\n")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    # utf-8-sig writes the BOM; newline="" + explicit CRLF conversion
    # keeps the file identical on every platform it is generated on.
    OUT.write_bytes(text.replace("\n", "\r\n").encode("utf-8-sig"))
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
