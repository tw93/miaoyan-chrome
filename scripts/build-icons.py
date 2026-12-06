#!/usr/bin/env python3
"""Generate crisp Chrome extension icons from MiaoYan's official cardinal art
on the Mac family warm-paper ground (#F7F2EC) with rounded corners."""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SRC = Path("/Users/tw93/www/MiaoYan/Resources/app.icon/Assets/43.png")
OUT = ROOT / "icons"
BG = (0xF7, 0xF2, 0xEC, 255)
BORDER = (0xE2, 0xDB, 0xD0, 255)


def make_icon(size: int) -> Image.Image:
    # Render at 4x supersampling for clean antialiasing on small toolbar sizes.
    scale = 4
    hi = size * scale
    canvas = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    radius = int(hi * 0.225)
    mask = Image.new("L", (hi, hi), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, hi - 1, hi - 1], radius=radius, fill=255)

    bg = Image.new("RGBA", (hi, hi), BG)
    canvas.paste(bg, (0, 0), mask)

    art = Image.open(SRC).convert("RGBA")
    # Crop transparent outer margin slightly so the cardinal fills small toolbar icons cleanly.
    bbox = art.getbbox()
    if bbox:
        art = art.crop(bbox)
    pad = int(hi * 0.10)
    avail = hi - pad * 2
    ratio = min(avail / art.width, avail / art.height)
    nw = max(1, int(round(art.width * ratio)))
    nh = max(1, int(round(art.height * ratio)))
    art = art.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (hi - nw) // 2
    oy = (hi - nh) // 2
    fg = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    fg.paste(art, (ox, oy), art)
    canvas = Image.alpha_composite(canvas, fg)

    # Subtle 1px hairline border so warm paper separates cleanly on light Chrome toolbars.
    border_layer = Image.new("RGBA", (hi, hi), (0, 0, 0, 0))
    stroke = max(scale, int(hi * 0.015))
    ImageDraw.Draw(border_layer).rounded_rectangle(
        [stroke // 2, stroke // 2, hi - 1 - stroke // 2, hi - 1 - stroke // 2],
        radius=radius,
        outline=BORDER,
        width=stroke,
    )
    canvas = Image.alpha_composite(canvas, border_layer)
    canvas.putalpha(mask)
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for size in (16, 32, 48, 128):
        img = make_icon(size)
        path = OUT / f"icon-{size}.png"
        img.save(path, "PNG", optimize=True)
        print(f"wrote {path.relative_to(ROOT)} ({size}x{size})")


if __name__ == "__main__":
    main()
