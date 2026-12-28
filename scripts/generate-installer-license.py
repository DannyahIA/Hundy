#!/usr/bin/env python3
"""Generate src-tauri/windows/LICENSE.txt for the NSIS/MSI license page.

The installer license page is the explicit terms-acceptance step:
the user must click "I Agree" (NSIS) before the install folder page.
Its text is docs/TERMS.md followed by docs/PRIVACY.md, verbatim --
placeholders, draft notices and all -- so what is accepted at install
time is exactly what the repo publishes, never a paraphrase that can
drift. Re-run this after editing either document:

    python3 scripts/generate-installer-license.py

Output is UTF-8 with BOM and CRLF line endings, which is what the
Windows license text control renders reliably (PT-BR accents included).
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
TERMS OF USE / TERMOS DE USO (docs/TERMS.md, verbatim)
================================================================

"""

SEPARATOR = """

================================================================
PRIVACY POLICY / POLÍTICA DE PRIVACIDADE (docs/PRIVACY.md, verbatim)
================================================================

"""


def main() -> None:
    terms = TERMS.read_text(encoding="utf-8").rstrip("\n")
    privacy = PRIVACY.read_text(encoding="utf-8").rstrip("\n")
    text = HEADER + terms + SEPARATOR + privacy + "\n"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    # utf-8-sig writes the BOM; newline="" + explicit CRLF conversion
    # keeps the file identical on every platform it is generated on.
    OUT.write_bytes(text.replace("\n", "\r\n").encode("utf-8-sig"))
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
