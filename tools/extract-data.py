# -*- coding: utf-8 -*-
"""Extract CHAPTERS_DATA and JP_RADICAL_CLUES from belajar.html into js/data.js."""
import os
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(HERE, "belajar.html")
TARGET = os.path.join(HERE, "js", "data.js")


def match_literal(text, marker, open_char, close_char):
    start = text.find(marker)
    if start == -1:
        raise SystemExit(f"marker not found: {marker}")
    i = text.find(open_char, start + len(marker))
    if i == -1:
        raise SystemExit(f"opening {open_char} not found after {marker}")
    depth = 0
    quote = None
    escaped = False
    while i < len(text):
        ch = text[i]
        if quote:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == quote:
                quote = None
        else:
            if ch in ("'", '"', "`"):
                quote = ch
            elif ch == open_char:
                depth += 1
            elif ch == close_char:
                depth -= 1
                if depth == 0:
                    return text[start:i + 1]
        i += 1
    raise SystemExit(f"unterminated literal after {marker}")


def main():
    with open(SOURCE, encoding="utf-8") as fh:
        html = fh.read()

    chapters = match_literal(html, "const CHAPTERS_DATA =", "[", "]")
    clues = match_literal(html, "const JP_RADICAL_CLUES =", "{", "}")

    out = f"""// Dibangkitkan dari belajar.html pada 2026-12-10. Sumber kebenaran ada di file ini.
(function (root) {{
  {chapters};
  {clues};
  const api = {{ chapters: CHAPTERS_DATA, radicalClues: JP_RADICAL_CLUES }};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.KURIKULUM = api;
}})(typeof globalThis !== 'undefined' ? globalThis : this);
"""
    os.makedirs(os.path.dirname(TARGET), exist_ok=True)
    with open(TARGET, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(out)
    print(f"wrote {TARGET}")


if __name__ == "__main__":
    main()
