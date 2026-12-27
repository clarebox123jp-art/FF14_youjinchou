"""重做八隻龍王的走路列（battle/dk8/<龍>.webp 的 move 列）。小英雄原圖的走路六格只抬同一隻腳，另一隻腳一直釘在地上，
所以拿原圖站定的那一格，拆成身體、兩條腿、靠鏡頭的手，照步伐重新擺：左右腳各抬一次，踩地的腳跟著地面往後退。
用法：python3 battle/tools/dragonwalk.py <原圖資料夾>        原圖唯讀；只換 move 列，其他 15 列不動。
第 0 格左腳（畫面左邊）落地、第 3 格右腳落地，腳步聲對這兩格（dragondraw.js 的 steps）。"""
import os, sys
import cv2
import numpy as np
from PIL import Image

SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dk8"); C = 224
IDS = {"grass": "cuiyu_grass", "light": "shensheng_light", "thunder": "taifeng_wind", "dark": "bushi_dark", "fire": "vesuvius_fire", "water": "shenhai_water", "earth": "shanyue_earth", "star": "xingchen_omni"}
# 在原圖一格 224 裡的範圍：L 左腿、R 右腿、H 靠鏡頭的手（蓋在右腿前面）、F 右腿後面要補的身體；lh、rh 是左手、右手的中心
RIG = {
    "grass": dict(L=[(80, 141), (64, 143), (58, 152), (50, 158), (52, 174), (36, 184), (36, 200), (88, 200), (90, 176), (86, 171), (81, 164)], R=[(112, 158), (143, 148), (144, 180), (156, 186), (156, 204), (110, 204), (112, 186), (119, 182), (115, 172)], H=[(98, 136), (112, 133), (142, 122), (147, 140), (138, 154), (126, 162), (112, 160), (98, 148)], F=[(110, 156), (146, 146), (150, 183), (128, 186), (116, 182)], lh=(42, 146), rh=(116, 146)),
    "light": dict(L=[(75, 146), (60, 150), (52, 158), (50, 172), (58, 180), (36, 184), (36, 200), (80, 200), (82, 178), (79, 170), (77, 160)], R=[(92, 154), (118, 150), (120, 162), (127, 170), (126, 182), (136, 188), (136, 204), (94, 204), (95, 184), (104, 182), (98, 174), (93, 164)], H=[(88, 138), (100, 132), (134, 128), (140, 140), (134, 150), (112, 158), (98, 156), (88, 148)], F=[(92, 154), (120, 150), (132, 172), (132, 188), (112, 186), (96, 172)], lh=(40, 146), rh=(108, 146)),
    "thunder": dict(L=[(80, 136), (66, 142), (54, 156), (54, 168), (64, 178), (38, 186), (38, 202), (86, 202), (86, 178), (87, 166), (82, 158)], R=[(104, 138), (118, 140), (136, 154), (143, 168), (144, 182), (162, 190), (162, 204), (116, 204), (118, 190), (128, 182), (122, 172), (108, 160)], H=[(118, 138), (124, 124), (138, 112), (154, 116), (152, 136), (144, 152), (122, 148)], F=[(104, 140), (136, 152), (148, 176), (150, 190), (126, 188), (110, 164)], lh=(40, 134), rh=(134, 138)),
    "dark": dict(L=[(82, 138), (70, 146), (58, 160), (60, 172), (70, 180), (40, 188), (40, 202), (88, 202), (90, 180), (96, 172), (92, 162), (86, 156)], R=[(104, 160), (134, 158), (142, 168), (144, 184), (160, 190), (160, 204), (116, 204), (118, 188), (129, 182), (124, 176), (106, 172)], H=[(100, 146), (112, 140), (128, 132), (142, 126), (142, 152), (132, 166), (112, 166), (100, 158)], F=[(104, 160), (138, 158), (148, 182), (146, 190), (128, 188), (108, 174)], lh=(42, 158), rh=(118, 152)),
    "fire": dict(L=[(80, 138), (66, 146), (58, 156), (60, 170), (68, 180), (38, 184), (38, 200), (94, 200), (94, 182), (92, 170), (94, 164), (84, 158)], R=[(112, 158), (138, 146), (146, 160), (150, 178), (160, 186), (162, 204), (118, 204), (120, 186), (128, 182), (118, 172)], H=[(102, 142), (112, 134), (136, 128), (142, 140), (134, 154), (124, 160), (106, 154)], F=[(112, 158), (142, 146), (154, 180), (150, 190), (128, 186), (114, 174)], lh=(48, 148), rh=(120, 146)),
    "water": dict(L=[(72, 148), (58, 156), (56, 166), (62, 178), (42, 186), (42, 202), (90, 202), (88, 184), (90, 174), (88, 165), (78, 158)], R=[(104, 160), (130, 148), (136, 166), (138, 182), (146, 190), (146, 204), (104, 204), (106, 186), (116, 182), (108, 172)], H=[(96, 154), (104, 142), (120, 128), (132, 130), (132, 152), (122, 168), (100, 164)], F=[(104, 160), (134, 150), (142, 180), (140, 190), (116, 186), (106, 172)], lh=(44, 156), rh=(116, 152)),
    "earth": dict(L=[(80, 140), (68, 148), (61, 158), (62, 170), (70, 178), (42, 184), (42, 200), (94, 200), (94, 180), (97, 170), (94, 163), (86, 154)], R=[(124, 172), (146, 156), (152, 168), (154, 182), (163, 190), (163, 204), (114, 204), (116, 186), (126, 180)], H=[(102, 146), (108, 134), (122, 116), (160, 116), (161, 142), (150, 160), (134, 173), (110, 168), (103, 156)], F=[(112, 160), (150, 152), (160, 184), (146, 190), (126, 184), (114, 172)], lh=(46, 150), rh=(126, 148)),
    "star": dict(L=[(80, 138), (66, 144), (56, 158), (58, 172), (68, 180), (38, 188), (38, 202), (86, 202), (88, 182), (94, 176), (92, 164), (84, 156)], R=[(108, 154), (122, 154), (138, 152), (142, 164), (143, 182), (156, 190), (156, 204), (108, 204), (112, 186), (128, 182), (124, 176), (110, 168)], H=[(110, 138), (120, 124), (140, 122), (142, 142), (136, 154), (118, 152), (110, 146)], F=[(108, 154), (140, 150), (146, 182), (142, 192), (126, 186), (112, 172)], lh=(44, 138), rh=(126, 142)),
}
# 一隻腳的六格：往前(-)往後(+)、離地、腳尖上翹的角度；另一隻腳晚三格
STEP = [(-15, 0, 0), (0, 0, 0), (15, 0, 0), (9, 9, -16), (-5, 16, 4), (-16, 10, 14)]
BOB = [3, 0, -2]                                          # 身體：落地往下沉，換腳時抬高
Y, X = np.mgrid[0:C, 0:C].astype(np.float32)
smooth = lambda v: (lambda t: t * t * (3 - 2 * t))(np.clip(v, 0, 1))
blob = lambda x, y, p, r: np.exp(-(((x - p[0]) ** 2 + (y - p[1]) ** 2) / r ** 2))


def area(poly):
    m = np.zeros((C, C), np.uint8); cv2.fillPoly(m, [np.array(poly, np.int32)], 1); return m > 0


def warp(layer, D):
    """D(sx, sy) 是原圖每一點要移動多少；反過來找每個畫面點的來源"""
    sx, sy = X.copy(), Y.copy()
    for _ in range(14): dx, dy = D(sx, sy); sx, sy = X - dx, Y - dy
    return cv2.remap(layer, sx.astype(np.float32), sy.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def over(a, b): return b + a * (1 - b[..., 3:] / 255)


def frames(k, cell):
    G = RIG[k]; im = cell.astype(np.float32); im[..., :3] *= im[..., 3:] / 255
    mL, mR, mH = area(G["L"]), area(G["R"]), area(G["H"]); mR &= ~mH; mL &= ~mR
    cut = lambda m: (im * m[..., None]).astype(np.float32)
    # 身體：挖掉兩條腿和手，被腿擋住的肚子、尾巴根部用周圍顏色補，壓暗一點
    body = im * (~(mL | mR | mH))[..., None]; deep = cv2.distanceTransform((cell[..., 3] > 0).astype(np.uint8), cv2.DIST_L2, 5) > 7
    hole = (area(G["F"]) & (mR | mH) | mH & deep) & (cell[..., 3] > 0)                    # 手的外緣後面是空的，不補
    keep = (~(mL | mR | mH)) & (cell[..., 3] > 0); rgb = cell[..., :3].copy(); rgb[~keep] = 0
    fill = cv2.inpaint(rgb, ((~keep) & (area(G["F"]) | mH | mL | mR)).astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
    body[hole, :3] = fill[hole] * .72; body[hole, 3] = 255; body = body.astype(np.float32)
    out = []
    for i in range(6):
        half, bob = i % 3, BOB[i % 3]; sway = np.cos(np.pi * i / 3)                         # 左腳落地 1，右腳落地 -1
        late = BOB[(i - 1) % 3]

        def torso(x, y):
            up = smooth((150 - y) / 110); tail = smooth((x - 150) / 40) * smooth((y - 118) / 20); wing = smooth((x - 125) / 50) * smooth((130 - y) / 30); hand = blob(x, y, G["lh"], 26)
            return -sway * 1.5 * up + 4 * sway * hand - 2 * sway * tail, bob + (late - bob) * .5 * up + 2.5 * sway * tail * smooth((x - 160) / 30) - (late) * .9 * wing * smooth((x - 140) / 50) - 1.5 * sway * hand

        def leg(poly, n):
            fx, lift, deg = STEP[n]; top = min(p[1] for p in poly) + 6; foot = max(p[1] for p in poly); ank = foot - 19
            xs = [p[0] for p in poly if p[1] > ank]; cx = (min(xs) + max(xs)) / 2 + 4; a = np.radians(deg)

            def D(x, y):
                t = smooth((y - top) / (ank - top)); bx, by = torso(x, np.minimum(y, top)); r = t ** 3
                rx, ry = x - cx, y - ank; tx, ty = rx * np.cos(a) - ry * np.sin(a) - rx, rx * np.sin(a) + ry * np.cos(a) - ry
                knee = np.sin(np.pi * t) * lift * .35
                return bx * (1 - t) + fx * t - knee + tx * r, by * (1 - t) - lift * t + ty * r
            return D

        def arm(x, y):
            bx, by = torso(x, y); w = smooth((y - (G["rh"][1] - 24)) / 26); return bx - 5 * sway * w, by + 1.5 * sway * w
        a = warp(body, torso); a = over(a, warp(cut(mL), leg(G["L"], i))); a = over(a, warp(cut(mR), leg(G["R"], (i + 3) % 6))); a = over(a, warp(cut(mH), arm))
        a[..., :3] = a[..., :3] / np.maximum(a[..., 3:], 1) * 255; out.append(np.clip(a, 0, 255).astype(np.uint8))
    return np.concatenate(out, 1)


def shrink(a, pal):
    """和 dragonpx.py 一樣縮成一半、硬邊、同樣調色；顏色只用這隻龍原本動作表裡有的"""
    h, w = a.shape[0] // 2, a.shape[1] // 2; a = a.astype(np.float32).reshape(h, 2, w, 2, 4); al = a[..., 3].mean((1, 3)) / 255
    rgb = (a[..., :3] * a[..., 3:]).sum((1, 3)) / np.maximum(1, a[..., 3:].sum((1, 3))); on = al >= .5
    lum = rgb.mean(-1, keepdims=True); rgb = np.clip(lum + (rgb - lum) * 1.08, 0, 255); rgb = np.clip((rgb - 118) * 1.08 + 118, 0, 255)
    o = np.zeros((h, w, 4), np.uint8); p = rgb[on]; o[on, :3] = pal[((p[:, None] - pal[None]) ** 2).sum(-1).argmin(1)]; o[on, 3] = 255
    for i in range(6):                                                                     # 拆開時留下的碎點清掉
        c = o[:, i * 112:i * 112 + 112]; n, lab, st, _ = cv2.connectedComponentsWithStats((c[..., 3] > 0).astype(np.uint8), connectivity=8)
        for j in range(1, n):
            if st[j, 4] < 40: c[lab == j] = 0
    return o


if __name__ == "__main__":
    for k, d in IDS.items():
        cell = np.asarray(Image.open(f"{SRC}/bm_{d}_dragon.webp").convert("RGBA"))[C:C * 2, :C]
        f = f"{OUT}/{k}.webp"; sheet = np.asarray(Image.open(f).convert("RGBA")).copy(); pal = np.unique(sheet[sheet[..., 3] > 0][:, :3], axis=0).astype(np.float32)
        sheet[112:224] = shrink(frames(k, cell), pal); Image.fromarray(sheet).save(f, lossless=True, quality=100, method=6, exact=True); print(k, len(pal))
