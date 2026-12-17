#!/usr/bin/env python3
"""Descarga subconjuntos woff2 de Google Fonts para las 117 frases de la rosa.

Cada familia (Noto Serif, Noto Sans, Noto Sans Devanagari, ...) se pide con
`text=` limitado a los caracteres que aparecen en sus frases. Los archivos se
guardan en `src/rose/fonts/` y se genera `src/rose/fonts.css` con @font-face
locales: la experiencia nunca pide fuentes a un servidor externo.

Uso: python3 scripts/fetch-fonts.py
"""

from __future__ import annotations

import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LANGUAGES_TS = ROOT / "src" / "rose" / "data" / "languages.ts"
FONTS_DIR = ROOT / "src" / "rose" / "fonts"
CSS_PATH = ROOT / "src" / "rose" / "fonts.css"

UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)


def parse_languages() -> list[tuple[str, str]]:
    """Devuelve (frase, familia primaria) de cada entrada de languages.ts."""
    source = LANGUAGES_TS.read_text(encoding="utf-8")
    serif = re.search(r"const SERIF = '([^']+)'", source)
    sans = re.search(r"const SANS = '([^']+)'", source)
    if not serif or not sans:
        raise RuntimeError("No se encontraron las constantes SERIF/SANS")
    constants = {"SERIF": serif.group(1), "SANS": sans.group(1)}

    rows: list[tuple[str, str]] = []
    pattern = re.compile(
        r"\{\s*id:\s*\d+,\s*name:\s*'(?:[^'\\]|\\.)*',\s*phrase:\s*"
        r"(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"),\s*fontFamily:\s*"
        r"(?:(SERIF|SANS)|'((?:[^'\\]|\\.)*)')"
    )
    for match in pattern.finditer(source):
        phrase = match.group(1) if match.group(1) is not None else match.group(2)
        phrase = bytes(phrase, "utf-8").decode("unicode_escape") if "\\" in phrase else phrase
        family = constants[match.group(3)] if match.group(3) else match.group(4)
        primary = family.split(",")[0].strip().strip("\"'")
        rows.append((phrase, primary))

    if len(rows) != 117:
        raise RuntimeError(f"Se esperaban 117 idiomas, se encontraron {len(rows)}")
    return rows


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=45) as response:
        return response.read().decode("utf-8")


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as response:
        return response.read()


def main() -> int:
    rows = parse_languages()
    families: dict[str, set[str]] = {}
    for phrase, primary in rows:
        families.setdefault(primary, set()).update(phrase)

    FONTS_DIR.mkdir(parents=True, exist_ok=True)
    rules: list[str] = []
    failures: list[str] = []

    for primary in sorted(families):
        chars = "".join(sorted(families[primary]))
        encoded_family = urllib.parse.quote(primary, safe="+")
        encoded_text = urllib.parse.quote(chars, safe="")
        slug = slugify(primary)

        css = None
        for weight in ("wght@500", None):
            axis = f":{weight}" if weight else ""
            url = (
                f"https://fonts.googleapis.com/css2?family={encoded_family}{axis}"
                f"&text={encoded_text}&display=block"
            )
            try:
                candidate = fetch(url)
                if "@font-face" in candidate and "url(" in candidate:
                    css = candidate
                    break
            except Exception as error:  # noqa: BLE001
                print(f"  aviso {primary} ({weight or 'regular'}): {error}", file=sys.stderr)

        if not css:
            failures.append(primary)
            print(f"✗ {primary}: sin CSS", file=sys.stderr)
            continue

        urls = re.findall(r"url\((https://[^)]+)\)\s*format\('woff2'\)", css)
        if not urls:
            failures.append(primary)
            print(f"✗ {primary}: sin woff2", file=sys.stderr)
            continue

        # Usamos el primer subconjunto (el que cubre todos los caracteres pedidos).
        data = fetch_bytes(urls[0])
        filename = f"{slug}.woff2"
        (FONTS_DIR / filename).write_bytes(data)

        # Todas las fuentes se piden en peso 500; los nombres de familia deben
        # coincidir exactamente con los de languages.ts.
        rules.append(
            "@font-face {\n"
            f"  font-family: '{primary}';\n"
            "  font-style: normal;\n"
            "  font-weight: 500;\n"
            "  font-display: block;\n"
            f"  src: url('./fonts/{filename}') format('woff2');\n"
            "}"
        )
        print(f"✓ {primary}: {filename} ({len(data) / 1024:.1f} KB, {len(chars)} glifos)")

    CSS_PATH.write_text(
        "/* Generado por scripts/fetch-fonts.py — no editar a mano. */\n\n"
        + "\n\n".join(rules)
        + "\n",
        encoding="utf-8",
    )
    total = sum(p.stat().st_size for p in FONTS_DIR.glob("*.woff2"))
    print(f"\n{len(rules)} familias, {total / 1024:.0f} KB en {FONTS_DIR}")
    if failures:
        print("Familias fallidas: " + ", ".join(failures), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
