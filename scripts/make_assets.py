#!/usr/bin/env python3
"""Generate raster icons and the Open Graph cover from a consistent brand."""
from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
PUBLIC.mkdir(exist_ok=True)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def gradient(size, c1=(14, 26, 62), c2=(9, 124, 155)):
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x / size * 0.55 + y / size * 0.45)
            px[x, y] = lerp(c1, c2, t)
    return img


def icon(size: int, maskable=False):
    scale = 3
    S = size * scale
    base = gradient(S)
    # soft light orb
    orb = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(orb)
    r = int(S * .55)
    d.ellipse((int(S * .55), -r // 2, int(S * .55) + 2 * r, int(S * 1.45)), fill=(60, 195, 255, 75))
    orb = orb.filter(ImageFilter.GaussianBlur(int(S * .08)))
    base = Image.alpha_composite(base.convert("RGBA"), orb)
    d = ImageDraw.Draw(base)
    if maskable:
        pad = S * .17
    else:
        pad = S * .10
    # Rounded corner mask for non-maskable
    def line(points, fill, width, alpha=255):
        d.line([(int(x), int(y)) for x, y in points], fill=fill + (alpha,), width=int(width), joint="curve")
        for x, y in (points[0], points[-1]):
            rr = width / 2
            d.ellipse((int(x - rr), int(y - rr), int(x + rr), int(y + rr)), fill=fill + (alpha,))
    line([(S * .12 + pad * .4, S * .80), (S * .55, S * .28)], (255, 255, 255), S * .045, 135)
    line([(S * .17 + pad * .4, S * .78), (S * .67, S * .14)], (255, 255, 255), S * .05, 255)
    line([(S * .24 + pad * .4, S * .89), (S * .82, S * .32)], (124, 231, 255), S * .045, 240)
    # nodes
    cx, cy, rr = S * .68, S * .22, S * .07
    d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(255, 141, 180, 255))
    cx, cy, rr = S * .21, S * .82, S * .045
    d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(124, 231, 255, 255))
    base = base.resize((size, size), Image.LANCZOS).convert("RGB")
    if maskable:
        return base
    # rounded mask
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * .22), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(base, (0, 0), mask)
    return out


def cover():
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), (13, 23, 50))
    px = img.load()
    for y in range(H):
        for x in range(W):
            t = x / W * .62 + y / H * .38
            px[x, y] = lerp((11, 20, 46), (9, 105, 132), t)
    # grid
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for x in range(0, W, 54):
        d.line((x, 0, x, H), fill=(255, 255, 255, 15), width=1)
    for y in range(0, H, 54):
        d.line((0, y, W, y), fill=(255, 255, 255, 15), width=1)
    # beam arcs
    d.line([(500, 420), (900, 210), (1230, 120)], fill=(124, 231, 255, 160), width=4)
    d.line([(560, 480), (930, 310), (1230, 245)], fill=(255, 141, 180, 170), width=3)
    d.ellipse((880, 180, 900, 200), fill=(255, 141, 180, 255))
    d.ellipse((1080, 128, 1096, 144), fill=(124, 231, 255, 255))
    img = Image.alpha_composite(img.convert("RGBA"), ov)
    d = ImageDraw.Draw(img)
    # fonts
    def font(name, size):
        for p in [Path(r"C:\Windows\Fonts\msyhbd.ttc"), Path(r"C:\Windows\Fonts\msyh.ttc"), Path(r"C:\Windows\Fonts\simhei.ttf")]:
            if p.exists():
                try:
                    return ImageFont.truetype(str(p), size)
                except Exception:
                    pass
        return ImageFont.load_default()
    # top label
    d.rounded_rectangle((72, 70, 470, 118), radius=24, fill=(255, 255, 255, 24))
    d.text((94, 78), "2026 · 激光原理 × 激光技术", font=font("bold", 24), fill=(168, 232, 255))
    d.text((72, 162), "把两本书，", font=font("bold", 82), fill=(255, 255, 255))
    d.text((72, 262), "读成一条线。", font=font("bold", 92), fill=(151, 232, 255))
    d.text((76, 396), "零基础也能跟上的 3 天冲刺复习站", font=font("normal", 34), fill=(222, 238, 255))
    d.text((76, 454), "37 节精讲  ·  互动实验  ·  240 道填空  ·  2 套综合卷", font=font("normal", 26), fill=(177, 203, 235))
    d.text((76, 550), "先懂物理图像，再拿公式做题。", font=font("normal", 26), fill=(140, 193, 228))
    img.convert("RGB").save(PUBLIC / "og-cover.png", optimize=True)


if __name__ == "__main__":
    icon(192).save(PUBLIC / "icon-192.png")
    icon(512).save(PUBLIC / "icon-512.png")
    icon(512, maskable=True).save(PUBLIC / "icon-512-maskable.png")
    icon(180).save(PUBLIC / "apple-touch-icon.png")
    icon(32).save(PUBLIC / "favicon-32.png")
    cover()
    print("assets generated")
