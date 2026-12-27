"""把全體招式「四個並排」的特效圖拆成單一個，讓 fxplay.js 對準每個目標各放一個。
用法：python3 battle/tools/split.py <原圖資料夾>（原圖在 commit c262f46 的 battle/fx/）
原圖每格 448×224，四個複製的中心在 x = 62、169、276、383。同一個位置比對四份，留下至少三份都有的部分：
橫跨全圖的地面光圈、中間的主圖（蛋糕、天秤…）和飛過的光就會去掉。CORE 列的是有主圖的，主圖另存一張 <名稱>_c，只在目標中間放一次。"""
import json, os, sys
import numpy as np
from PIL import Image

SRC = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fx")
W, STEP, X0, CW = 448, 107, 62, 112
ROW = """B01_enemy_all B02_ally_all B03_ally_all B04_ally_all B04_enemy_all B05_enemy_all_dark B06_enemy_all B07_enemy_all B08_enemy_all B10_ally_all B11_ally_all
B12_ally_all B12_enemy_all B15_ally_all B15_enemy_all B16_ally_all B16_enemy_all B17_ally_all B17_enemy_all B20_ally_all B22_ally_all B23_enemy_all B24_ally_all B27_enemy_all
B28_ally_all B28_enemy_all B29_ally_all B30_enemy_all B31_ally_all B31_enemy_all B32_enemy_all B34_enemy_all B35_enemy_all B36_enemy_all B37_ally_all""".split()
CORE = "B06_enemy_all B15_enemy_all B20_ally_all B22_ally_all B27_enemy_all B28_ally_all B31_enemy_all B34_enemy_all".split()
KEEP = "B07_enemy_all B10_ally_all B24_ally_all".split()             # 地上本來就有東西，不清光圈
meta = json.load(open(f"{SRC}/meta.json"))


def feather(w, h, side):
    x = np.minimum(np.arange(w), np.arange(w)[::-1]) / side
    return np.clip(x, 0, 1)[None, :, None] * np.ones((h, 1, 1))


def save(name, cells, w, h):
    rows = -(-len(cells) // 4); im = np.zeros((rows * h, 4 * w, 4), np.uint8)
    for k, c in enumerate(cells): im[k // 4 * h:(k // 4 + 1) * h, k % 4 * w:(k % 4 + 1) * w] = c.round().clip(0, 255)
    Image.fromarray(im).save(f"{OUT}/{name}.webp", quality=86, method=6)


def noring(c, y0=140):
    """去掉地上橫跨左右的光圈殘影：同一列最左、最右有多亮，整列就減多少"""
    e = np.maximum(np.median(c[y0:, :10, 3], 1), np.median(c[y0:, -10:, 3], 1))[:, None]; c[y0:, :, 3] = np.clip(c[y0:, :, 3] - e * 1.6, 0, 255); return c


def cut(n):
    made = {}
    fw, fh, ms, *r = meta[n]; N = r[0] if r else 16; a = np.asarray(Image.open(f"{SRC}/{n}.webp").convert("RGBA")).astype(np.float32); one, core = [], []
    for k in range(N):
        f = a[k // 4 * fh:(k // 4 + 1) * fh, k % 4 * fw:(k % 4 + 1) * fw]; f = np.pad(f, ((0, 0), (40, 40), (0, 0)))
        cols = np.stack([f[:, 40 + X0 + i * STEP - CW // 2:40 + X0 + i * STEP + CW // 2] for i in range(4)])
        rank = np.argsort(cols[..., 3], axis=0)[1]                       # 第二淡的那一份：三份以上都有才留下
        c = np.take_along_axis(cols, rank[None, ..., None], 0)[0].copy(); c = c if n in KEEP else noring(c); c[..., 3:] *= feather(CW, fh, 14); one.append(c)
        if n in CORE: m = f[:, 40 + 224 - 100:40 + 224 + 100].copy(); m = noring(m, 150); m[..., 3:] *= feather(200, fh, 55) * min(1, max(0, (.62 - k / N) / .14)); core.append(m)  # 後段只剩兩側的複製，淡掉
    save(n + "_1", one, CW, fh); made[n + "_1"] = [CW, fh, ms, N]
    if core: save(n + "_c", core, 200, fh); made[n + "_c"] = [200, fh, ms, N]
    return made


if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool() as p: made = {k: v for m in p.map(cut, ROW, 1) for k, v in m.items()}
    old = json.load(open(f"{OUT}/meta.json")); json.dump({**{k: v for k, v in old.items() if k not in ROW}, **made}, open(f"{OUT}/meta.json", "w"), separators=(",", ":"))
