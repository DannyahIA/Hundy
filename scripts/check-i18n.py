#!/usr/bin/env python3
"""Fail if a static HTML string has no pt-BR entry in src/i18n.js.

Dynamic strings are covered by the dictionary/templates in the same
file; this guards the static surface against silent English leaks
when new HTML copy lands.
"""
import html
import json
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
i18n = (root / "src/i18n.js").read_text(encoding="utf-8")
match = re.search(r"const PT = (\{.*?\});\n  const LOCALES", i18n, re.S)
if not match:
    sys.exit("check-i18n: PT dictionary not found in src/i18n.js")
dictionary = json.loads(match.group(1))

missing = []
AUTONYMS = {"English", "Português (Brasil)"}  # language names stay native
for name in ("src/index.html", "src/toast.html"):
    text = (root / name).read_text(encoding="utf-8")
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    text = re.sub(r"<script.*?</script>", "", text, flags=re.S)
    found = set()
    for m in re.finditer(r">([^<]+)<", text):
        value = " ".join(html.unescape(m.group(1)).split())
        if value and re.search(r"[A-Za-z]", value):
            found.add(value)
    for m in re.finditer(r'(?:placeholder|title|aria-label|alt)="([^"]+)"', text):
        value = " ".join(html.unescape(m.group(1)).split())
        if re.search(r"[A-Za-z]", value):
            found.add(value)
    for value in sorted(found):
        if value not in dictionary and value not in AUTONYMS:
            missing.append(f"{name}: {value!r}")

if missing:
    print("check-i18n: missing pt-BR entries:")
    print("\n".join(missing))
    sys.exit(1)
print(f"check-i18n: ok ({len(dictionary)} pt-BR entries)")
