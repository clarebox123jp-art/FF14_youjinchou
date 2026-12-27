"""小英雄迷宮的龍王動作表和房間圖 → 幻想副本挑戰的像素風（battle/dk8/）。原圖唯讀，只複製出來轉。
用法：python3 battle/tools/dragonpx.py <原圖資料夾> <dragon8.js>
動作表：每格 224 縮成 112、固定色盤、硬邊；6 欄 16 列、腳底 (56,101)、朝左。房間：1248×1056 縮成 416×352，前景同色盤。
走位格子由 dragon8.js 的可走多邊形換算，印出來貼進 data/dragons.js。"""
import json, os, re, sys
import numpy as np
from PIL import Image, ImageDraw

SRC, JS = sys.argv[1:3]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dk8"); os.makedirs(OUT, exist_ok=True)
IDS = {"grass": "cuiyu_grass", "light": "shensheng_light", "thunder": "taifeng_wind", "dark": "bushi_dark", "fire": "vesuvius_fire", "water": "shenhai_water", "earth": "shanyue_earth", "star": "xingchen_omni"}
RD = json.loads(re.search(r"const RD=(\{.*?\});?\s*\n", open(JS, encoding="utf8").read()).group(1))


def shrink(im, w, h, colors):
    a = np.asarray(im.convert("RGBA")).astype(np.float32); k = im.width // w
    a = a[:h * k, :w * k].reshape(h, k, w, k, 4); al = a[..., 3].mean((1, 3)) / 255
    rgb = (a[..., :3] * a[..., 3:]).sum((1, 3)) / np.maximum(1, a[..., 3:].sum((1, 3))); on = al >= .5
    lum = rgb.mean(-1, keepdims=True); rgb = np.clip(lum + (rgb - lum) * 1.08, 0, 255); rgb = np.clip((rgb - 118) * 1.08 + 118, 0, 255).astype(np.uint8)
    out = np.zeros((h, w, 4), np.uint8); out[on, :3] = np.asarray(Image.fromarray(rgb[on][None]).quantize(colors, kmeans=2, dither=0).convert("RGB"))[0]; out[on, 3] = 255
    return Image.fromarray(out)


for k, d in IDS.items():
    d += "_dragon"
    shrink(Image.open(f"{SRC}/bm_{d}.webp"), 672, 1792, 64).save(f"{OUT}/{k}.webp", lossless=True, quality=100, method=6)
    shrink(Image.open(f"{SRC}/sc_{d}.webp"), 416, 352, 128).save(f"{OUT}/room_{k}.webp", lossless=True, quality=100, method=6)
    shrink(Image.open(f"{SRC}/sc_{d}_fg.webp"), 416, 352, 96).save(f"{OUT}/fg_{k}.webp", lossless=True, quality=100, method=6)
    m = Image.new("1", (1248, 1056)); ImageDraw.Draw(m).polygon([tuple(p) for p in RD[d]["poly"]], fill=1); g = np.asarray(m).reshape(11, 96, 13, 96).mean((1, 3))
    print(f"  dk_{k}: {json.dumps([''.join('.' if v > .5 else '#' for v in r) for r in g])},")
