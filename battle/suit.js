/* 血紅戰甲（機械師用招式時的變身，使用者 2026-12-29）：把會員小人的動作圖就地改成穿戰甲的樣子。
   不用另外畫圖，37 位會員、每個動作、每套造型都能穿：衣服和頭髮變成血紅鋼板，皮膚變成深色鋼架，臉換成面罩和發光的眼縫，胸口有動力核心，頭上有天線。
   規則（攻擊、減傷、秒數）在 orig.js 的 armor；這裡只有畫面。view.js 先呼叫 suit 再套武器。 */
import { HANDS } from "./data/hands.js";

const CELL = 192, RED = [[26, 4, 8], [92, 8, 19], [163, 18, 31], [224, 44, 52], [255, 138, 112]], STEEL = [[18, 20, 28], [38, 42, 54], [66, 72, 88], [112, 120, 140], [170, 180, 198]], GOLD = [[90, 50, 8], [176, 108, 24], [240, 184, 72], [255, 226, 140], [255, 246, 200]];
const ramp = (R, v) => { const x = Math.max(0, Math.min(.999, v)) * (R.length - 1), i = Math.floor(x), f = x - i; return R[i].map((a, k) => a + (R[i + 1][k] - a) * f); };
const lum = (r, g, b) => (r * .3 + g * .59 + b * .11) / 255;

/* d：RGBA，W×H 是整張圖；坐姿圖是直的三格，其他是 4×3 格 */
export function suitPixels(d, W, H, code, act) {
  const out = new Uint8ClampedArray(d), hex = parseInt(HANDS[code]?.col || "fcdfc7", 16), skin = [hex >> 16, hex >> 8 & 255, hex & 255], cols = W / CELL, rows = H / CELL;
  const isSkin = (r, g, b) => { const L = Math.max(.35, Math.min(1.12, lum(r, g, b) / lum(...skin))); return L > .62 && Math.abs(r - skin[0] * L) + Math.abs(g - skin[1] * L) + Math.abs(b - skin[2] * L) < 46; };
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const X0 = col * CELL, Y0 = row * CELL, at = (x, y) => ((Y0 + y) * W + X0 + x) * 4, solid = (x, y) => x >= 0 && y >= 0 && x < CELL && y < CELL && d[at(x, y) + 3] > 90;
    let top = CELL, bot = -1, L0 = 0, R0 = CELL; const put = (x, y, c) => { if (x < 0 || y < 0 || x >= CELL || y >= CELL) return; const i = at(x, y); out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]; out[i + 3] = 255; };
    for (let y = 0; y < CELL; y++) { let n = 0; for (let x = 0; x < CELL; x++) if (solid(x, y)) n++; if (n > 12) { top = Math.min(top, y); bot = y; } }
    if (bot < 0) continue; const tall = bot - top, tumble = act === "roll", back = row === 1 && ["walk", "run", "jump", "chant", "sit"].includes(act), neck = top + tall * .5, vals = [[], []];
    for (let y = top; y <= bot; y++) for (let x = 0; x < CELL; x++) if (solid(x, y)) { const i = at(x, y), L = lum(d[i], d[i + 1], d[i + 2]); vals[+(y > neck)].push(L); }
    const span = vals.map((v) => { v.sort((a, b) => a - b); return [v[Math.floor(v.length * .2)] || 0, v[Math.floor(v.length * .95)] || 1]; });
    let sx = 0, sn = 0; for (let y = top; y < top + tall * .3; y++) for (let x = 0; x < CELL; x++) if (solid(x, y)) { sx += x; sn++; } const mid = Math.round(sx / (sn || 1));
    /* 臉的上下範圍：膚色夠多的那幾列；頭髮和膚色太像、太蒼白時用身高比例 */
    const side = !back && (row === 2 || act === "atk"), lines = []; for (let y = top; y < neck; y++) { let n = 0; for (let x = mid - 14; x < mid + 18; x++) if (solid(x, y)) { const i = at(x, y); if (isSkin(d[i], d[i + 1], d[i + 2])) n++; } lines.push(n > 9 ? y : 0); }
    const Y = lines.filter(Boolean), sure = Y.length > 8 && Y[0] > top + tall * .14, chin = Math.round(sure ? Y[Y.length - 1] : top + tall * .44), brow = Math.round(Math.max(sure ? Y[0] : 0, chin - 24, top + tall * .16));
    let hl = CELL, hr = 0; for (let x = 0; x < CELL; x++) if (solid(x, brow + 4)) { if (Math.abs(x - mid) < 40) { hl = Math.min(hl, x); hr = Math.max(hr, x); } } const hw = Math.max(20, hr - hl), fx0 = side ? mid - 2 : Math.round(mid - hw * .3), fx1 = side ? hr - 1 : Math.round(mid + hw * .3), dome = [mid - hw * .2, top + (chin - top) * .3, Math.max(hw * .75, chin - top)];
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (solid(x, y)) {
      const i = at(x, y), r = d[i], g = d[i + 1], b = d[i + 2], L = lum(r, g, b), [a, z] = span[+(y > neck)], v = (L - a) / Math.max(.12, z - a), rel = (y - top) / tall;
      if (!solid(x - 2, y) || !solid(x + 2, y) || !solid(x, y - 2) || !solid(x, y + 2)) { put(x, y, RED[0]); continue; }
      const belt0 = Math.round(chin + (bot - chin) * .52), helm = !tumble && y <= chin && Math.abs(x - mid) <= hw * .62, steel = !helm && isSkin(r, g, b) || !tumble && rel > .93, belt = !tumble && (y > belt0 && y < belt0 + 4 || rel > .895 && rel < .92);
      if (helm) { put(x, y, ramp(RED, 1.02 - .85 * Math.hypot(x - dome[0], y - dome[1]) / dome[2] + (v - .5) * .12)); continue; }
      put(x, y, ramp(belt ? GOLD : steel ? STEEL : RED, belt ? .45 + v * .3 : steel ? .25 + v * .4 : .3 + Math.max(0, Math.min(1, v)) * .62));
    }
    if (tumble) continue;
    /* 面罩和眼縫：背面沒有 */
    if (!back) {
      const cy = Math.round(brow + (chin - brow) * .42) & ~1, inside = (x, y) => solid(x, y) && solid(x + 2, y) && solid(x - 2, y) && solid(x, y + 2);
      for (let y = cy - 6; y <= chin; y++) for (let x = fx0; x <= fx1; x++) { const cut = y > chin - 6 ? (y - chin + 6) * (side ? 0 : 1) : 0; if (inside(x, y) && x >= fx0 + cut && x <= fx1 - cut) put(x, y, x < fx0 + cut + 2 || x > fx1 - cut - 2 && !side || y < cy - 4 ? RED[0] : ramp(STEEL, .22 + .3 * Math.sin((x - fx0) / (fx1 - fx0) * Math.PI))); }
      for (let y = cy - 2; y < cy + 4; y++) for (let x = fx0 + 3; x <= fx1 - (side ? 0 : 3); x++) if (inside(x, y)) put(x, y, y < cy || y > cy + 1 ? [255, 150, 40] : [255, 244, 170]);
    }
    /* 肩甲：一塊血紅圓板，下緣鑲金 */
    const sy = Math.round(chin + (bot - chin) * .15), pad = (cx) => { const rx = Math.max(8, hw * .17), ry = rx * .72; for (let y = -Math.ceil(ry); y <= ry; y++) for (let x = -Math.ceil(rx); x <= rx; x++) { const q = Math.hypot(x / rx, y / ry); if (q <= 1) put(Math.round(cx + x), sy + y, q > .8 ? RED[0] : y > ry * .35 ? ramp(GOLD, .62 - .3 * q) : ramp(RED, .95 - .5 * Math.hypot(x / rx + .35, y / ry + .45))); } };
    let bl = mid, br = mid; while (bl > mid - 34 && solid(bl - 1, sy + 4)) bl--; while (br < mid + 34 && solid(br + 1, sy + 4)) br++;
    if (side) pad(mid - 3); else { pad(Math.max(bl, mid - hw * .55) + 1); pad(Math.min(br, mid + hw * .55) - 1); }
    /* 天線和兩側的角 */
    const peak = (x0) => { for (let y = 0; y < CELL; y++) if (solid(x0, y)) return y; return top; }, fin = (cx, base, hgt, wide, lean, C) => { for (let k = 0; k < hgt; k++) { const n = Math.max(1, Math.round(wide * (1 - k / hgt))), X = Math.round(cx + lean * k); for (let x = -n - 2; x < n + 2; x++) put(X + x, base - k, Math.abs(x + .5) > n ? RED[0] : ramp(C, .75 - .35 * (x + n) / (2 * n))); } };
    const lean = side ? -.35 : 0; for (const s of side ? [-1] : [-1, 1]) fin(Math.round(mid + s * hw * .36), peak(Math.round(mid + s * hw * .36)) + 7, 13, 4, s * .5, RED); fin(mid, peak(mid) + 7, 16, 3, lean, GOLD);
    /* 胸口的動力核心 */
    if (!back) { const cx = mid + (side ? 9 : 0), cy = Math.round(chin + (bot - chin) * .3); for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const r = Math.hypot(x, y); if (r < 7 && solid(cx + x, cy + y)) put(cx + x, cy + y, r > 5 ? RED[0] : r > 3 ? [255, 150, 40] : [255, 250, 210]); } }
  }
  return out;
}
const done = new Map();
/* 穿上戰甲的圖；im 還沒載好就回傳 null。寬高照原圖 */
export function suit(im, code, act) {
  if (!im?.complete || !im.naturalWidth) return null; const id = `${code}|${act}|${im.src}`; if (done.has(id)) return done.get(id);
  const W = im.naturalWidth, H = im.naturalHeight, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const c = cv.getContext("2d", { willReadFrequently: true }); c.drawImage(im, 0, 0);
  c.putImageData(new ImageData(suitPixels(c.getImageData(0, 0, W, H).data, W, H, code, act), W, H), 0, 0); cv.complete = cv.suited = true; cv.naturalWidth = W; cv.naturalHeight = H;
  if (done.size > 40) done.delete(done.keys().next().value); done.set(id, cv); return cv;
}
