#!/usr/bin/env python3
"""
Hornea el atlas de palabras de SOLAZ.

Cada frase se dibuja una sola vez, en blanco sobre transparente, con la
tipografía de su escritura. El runtime solo carga el PNG y un JSON con las
coordenadas: no hay fuentes que descargar ni texto que reacomodar en vivo.

Uso:
  python3 scripts/bake-words.py \
    --fonts /tmp/opencode/solaz-fonts \
    --out public/textures/bloom

Las fuentes de sistema se buscan en /usr/share/fonts.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

TILE_H = 256
TEXT_MAX_H = 168
PAD_X = 22
PAD_Y = 34
GAP = 6
ATLAS_W = 4096
MIN_TILE_W = 240

SYSTEM_FONTS = {
    "noto_serif_italic": "/usr/share/fonts/google-noto/NotoSerif-Italic.ttf",
    "noto_serif": "/usr/share/fonts/google-noto/NotoSerif-Regular.ttf",
    "cjk": "/usr/share/fonts/google-noto-sans-cjk-fonts/NotoSansCJK-Regular.ttc",
}

# (id, texto, fuente, dirección, idioma)
WORDS = [
    ("es", "te amo", "instrument", "ltr", "es"),
    ("en", "i love you", "instrument", "ltr", "en"),
    ("pt", "eu te amo", "instrument", "ltr", "pt"),
    ("it", "ti amo", "instrument", "ltr", "it"),
    ("fr", "je t'aime", "instrument", "ltr", "fr"),
    ("de", "ich liebe dich", "instrument", "ltr", "de"),
    ("nl", "ik hou van je", "instrument", "ltr", "nl"),
    ("sv", "jag älskar dig", "instrument", "ltr", "sv"),
    ("pl", "kocham cię", "instrument", "ltr", "pl"),
    ("cs", "miluji tě", "instrument", "ltr", "cs"),
    ("ro", "te iubesc", "instrument", "ltr", "ro"),
    ("tr", "seni seviyorum", "instrument", "ltr", "tr"),
    ("vi", "anh yêu em", "instrument", "ltr", "vi"),
    ("sw", "nakupenda", "instrument", "ltr", "sw"),
    ("el", "σ' αγαπώ", "noto_serif_italic", "ltr", "el"),
    ("ru", "я тебя люблю", "noto_serif_italic", "ltr", "ru"),
    ("uk", "я тебе кохаю", "noto_serif_italic", "ltr", "uk"),
    ("ar", "أحبك", "amiri", "rtl", "ar"),
    ("he", "אני אוהב אותך", "noto_hebrew", "rtl", "he"),
    ("hi", "मैं तुमसे प्यार करता हूँ", "noto_devanagari", "ltr", "hi"),
    ("ja", "愛してる", "cjk_jp", "ltr", "ja"),
    ("zh", "我爱你", "cjk_sc", "ltr", "zh"),
    ("ko", "사랑해요", "cjk_kr", "ltr", "ko"),
    ("th", "ผมรักคุณ", "noto_thai", "ltr", "th"),
]


def load_font(name: str, size: int, fonts_dir: Path, cjk_index: int = 0) -> ImageFont.FreeTypeFont:
    if name == "instrument":
        # La fuente completa (no el subset latin-ext de Fontsource, que no
        # incluye ASCII). Se descarga una vez; no se publica.
        return ImageFont.truetype(str(fonts_dir / "InstrumentSerif-Italic.ttf"), size)
    if name == "noto_serif_italic":
        return ImageFont.truetype(SYSTEM_FONTS["noto_serif_italic"], size)
    if name == "amiri":
        return ImageFont.truetype(str(fonts_dir / "Amiri-Regular.ttf"), size)
    if name == "noto_hebrew":
        return ImageFont.truetype(str(fonts_dir / "NotoSerifHebrew.ttf"), size)
    if name == "noto_devanagari":
        return ImageFont.truetype(str(fonts_dir / "NotoSerifDevanagari.ttf"), size)
    if name == "noto_thai":
        return ImageFont.truetype(str(fonts_dir / "NotoSerifThai.ttf"), size)
    if name in ("cjk_jp", "cjk_sc", "cjk_kr"):
        index = {"cjk_jp": 0, "cjk_kr": 1, "cjk_sc": 2}[name]
        return ImageFont.truetype(SYSTEM_FONTS["cjk"], size, index=index)
    raise ValueError(f"Fuente desconocida: {name}")


def measure(
    text: str,
    font: ImageFont.FreeTypeFont,
    direction: str,
    language: str,
) -> tuple[int, int, int, int]:
    probe = Image.new("L", (8, 8))
    draw = ImageDraw.Draw(probe)
    return draw.textbbox(
        (0, 0),
        text,
        font=font,
        direction=direction,
        language=language,
        features=["kern", "liga", "calt"],
    )


def fit_size(
    text: str,
    font_name: str,
    direction: str,
    language: str,
    fonts_dir: Path,
    max_w: int,
) -> tuple[ImageFont.FreeTypeFont, tuple[int, int, int, int]]:
    size = 190
    for _ in range(8):
        font = load_font(font_name, size, fonts_dir)
        bbox = measure(text, font, direction, language)
        width = bbox[2] - bbox[0]
        height = bbox[3] - bbox[1]
        if width <= max_w and height <= TEXT_MAX_H:
            return font, bbox
        scale = min(max_w / max(1, width), TEXT_MAX_H / max(1, height))
        size = max(24, int(size * scale * 0.985))
    font = load_font(font_name, size, fonts_dir)
    return font, measure(text, font, direction, language)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--fonts", type=Path, default=Path("/tmp/opencode/solaz-fonts"))
    parser.add_argument(
        "--out",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "public/textures/bloom",
    )
    parser.add_argument("--preview", type=Path, default=None)
    args = parser.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)

    # 1. Medir y ajustar cada frase.
    fitted = []
    for word_id, text, font_name, direction, language in WORDS:
        max_w = ATLAS_W - MIN_TILE_W
        font, bbox = fit_size(text, font_name, direction, language, args.fonts, max_w)
        text_w = bbox[2] - bbox[0]
        text_h = bbox[3] - bbox[1]
        tile_w = max(MIN_TILE_W, math.ceil(text_w + PAD_X * 2))
        fitted.append(
            {
                "id": word_id,
                "text": text,
                "font": font,
                "bbox": bbox,
                "direction": direction,
                "language": language,
                "w": tile_w,
                "h": TILE_H,
                "tw": text_w,
                "th": text_h,
            }
        )

    # 2. Empaquetar en filas (todas las fichas miden lo mismo de alto).
    x = 0
    y = 0
    for item in fitted:
        if x + item["w"] > ATLAS_W:
            x = 0
            y += TILE_H + GAP
        item["x"] = x
        item["y"] = y
        x += item["w"] + GAP

    atlas_h = y + TILE_H
    atlas = Image.new("RGBA", (ATLAS_W, atlas_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(atlas)

    for item in fitted:
        tile = Image.new("RGBA", (item["w"], TILE_H), (0, 0, 0, 0))
        tile_draw = ImageDraw.Draw(tile)
        bbox = item["bbox"]
        # Centrar la tinta real, no la caja de la fuente.
        offset_x = (item["w"] - (bbox[2] - bbox[0])) / 2 - bbox[0]
        offset_y = (TILE_H - (bbox[3] - bbox[1])) / 2 - bbox[1]
        tile_draw.text(
            (offset_x, offset_y),
            item["text"],
            font=item["font"],
            fill=(255, 255, 255, 255),
            direction=item["direction"],
            language=item["language"],
            features=["kern", "liga", "calt"],
        )
        atlas.alpha_composite(tile, (item["x"], item["y"]))

    atlas_path = args.out / "words-atlas.png"
    atlas.save(atlas_path, optimize=True)

    manifest = {
        "atlas": {"width": ATLAS_W, "height": atlas_h},
        "words": [
            {
                "id": item["id"],
                "text": item["text"],
                "x": item["x"],
                "y": item["y"],
                "w": item["w"],
                "h": item["h"],
                "aspect": round(item["w"] / item["h"], 4),
            }
            for item in fitted
        ],
    }
    (args.out / "words.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    print(f"atlas {ATLAS_W}x{atlas_h} -> {atlas_path} ({atlas_path.stat().st_size // 1024} KB)")
    for item in fitted:
        print(f"  {item['id']:>2} {item['w']:>4}x{item['h']}  {item['text']}")

    # 3. Preview de control de calidad.
    preview_path = args.preview or (args.out / "words-preview.png")
    scale = 0.62
    pw = int(ATLAS_W * scale)
    ph = int(atlas_h * scale)
    preview = Image.new("RGB", (pw, ph + 40), (5, 7, 12))
    dark = Image.new("RGBA", atlas.size, (5, 7, 12, 255))
    dark.alpha_composite(atlas)
    preview.paste(dark.convert("RGB").resize((pw, ph), Image.LANCZOS), (0, 0))
    pdraw = ImageDraw.Draw(preview)
    small = ImageFont.truetype(SYSTEM_FONTS["cjk"], 18)
    pdraw.text((12, ph + 10), f"SOLAZ words — {len(fitted)} phrases — atlas {ATLAS_W}x{atlas_h}", font=small, fill=(240, 230, 210))
    preview.save(preview_path)
    print(f"preview -> {preview_path}")


if __name__ == "__main__":
    main()
