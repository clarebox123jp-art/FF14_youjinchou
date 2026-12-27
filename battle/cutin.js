/* 極限爆發的左上角眼部特寫（照小英雄迷宮 game.html 的 cutIn／cutFaceCv）
   照片用會員圖鑑的第一張（照會員自己排的順序，intro.order；舊資料只有 cover），眼睛位置在 data/eyes.js；開場前先畫好，爆發時直接貼上 */
import { EYES } from "./data/eyes.js";

const D = 105, X = 147, Y = 145, S = 440;       // 畫布 440 見方，兩眼中心和兩眼距離固定，每個人的特寫大小一致
const ready = new Map(), pic = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = no; i.src = src; });

/* 會員的第一張照片；那張沒有標眼睛（看不到眼睛、或會員剛上傳）就用下一張；會員收起來的照片不用，都沒有就回傳 null */
export function faceOf(name, intro) {
  const all = EYES[name] || [], hide = intro?.hide || [], list = all.filter((p) => !hide.includes(p[0]));
  const order = (intro?.order || intro?.cover || "").split(","), at = (p) => { const i = order.indexOf(p[0]); return i < 0 ? order.length : i; };
  return [...list].sort((a, b) => at(a) - at(b)).find((p) => p.length > 2) || null;
}
/* 照片要填滿左上角的三角形（畫布上 y 29～375 這一段看得到）：不夠寬的照片先把眼睛挪一點點，再放大到剛好蓋滿，才不會露出直直的切邊 */
function place(W, H, ex, ey, s0) {
  let best = [1e9, X, Y];
  for (let x = 130; x <= 215; x += 5) for (let y = 110; y <= 165; y += 5) {
    const s = Math.max(s0, x / (ex * W), (S - x) / ((1 - ex) * W), (y - 29) / (ey * H), (375 - y) / ((1 - ey) * H)), cost = s / s0 + (Math.abs(x - X) + Math.abs(y - Y)) / 400;
    if (cost < best[0]) best = [cost, x, y, s];
  }
  return [best[3], best[1], best[2]];
}
async function paint(u, intro) {
  const cv = document.createElement("canvas"), g = cv.getContext("2d"), f = faceOf(u.name, intro); cv.width = cv.height = S;
  if (f) {
    const [, src, ex, ey, dr] = f, im = await pic("images/" + src), W = im.naturalWidth, H = im.naturalHeight, [s, x0, y0] = place(W, H, ex, ey, D / (dr * H)), k = Math.max(S / W, S / H) * 1.1;
    if ("filter" in g) { g.filter = "blur(18px)"; g.drawImage(im, (S - W * k) / 2, (S - H * k) / 2, W * k, H * k); g.filter = "none"; }   // 照片邊緣以外：同一張照片放大模糊墊底
    g.drawImage(im, x0 - ex * W * s, y0 - ey * H * s, W * s, H * s);
  } else {                                      // 沒有照片：用自己的小人正面放大
    const im = await pic(`battle/men/${u.code}_walk.webp`), q = im.naturalWidth / 4, r = im.naturalHeight / 3, box = document.createElement("canvas"); box.width = q; box.height = r;
    const b = box.getContext("2d", { willReadFrequently: true }); b.drawImage(im, q, 0, q, r, 0, 0, q, r);
    const a = b.getImageData(0, 0, q, r).data; let top = r, l = q, R = 0; for (let y = 0; y < r; y++) for (let x = 0; x < q; x++) if (a[(y * q + x) * 4 + 3] > 40) { top = Math.min(top, y); l = Math.min(l, x); R = Math.max(R, x); }
    const s = 270 / Math.max(1, R - l); g.imageSmoothingEnabled = false; g.drawImage(box, X - (l + R) / 2 * s, 16 - top * s, q * s, r * s);
  }
  return cv;
}
/* 開場前呼叫：party＝build() 的結果，intros＝loadIntros() 的結果 */
export function prepare(party, intros) { for (const u of party) { const f = faceOf(u.name, intros.get(u.name)), key = f ? f[1] : u.code; if (ready.get(u.name)?.key !== key) { const r = { key }; ready.set(u.name, r); paint(u, intros.get(u.name)).then((cv) => { r.cv = cv; }, () => {}); } } }
/* BOSS 放大招：同一個位置，紅底，用動作表第一格的臉（迷宮的 bCut）。[格寬數, 格高數, 第幾列, 臉中心 x, y, 臉寬] 都是一格的比例 */
const FACE = { cat: [4, 4, 0, .2, .54, .32], tree: [4, 4, 0, .55, .46, .3], dragon: [6, 16, 2, .3, .36, .32] };
export function cutBoss(host, im, code, title) {
  host.querySelectorAll(".bt-cut").forEach((x) => x.remove()); if (!im.complete || !im.naturalWidth) return false;
  const [w, h, row, x, y, f] = FACE[code] || FACE.dragon, cw = im.naturalWidth / w, ch = im.naturalHeight / h, s = 235 / (f * cw), cv = document.createElement("canvas"), g = cv.getContext("2d"); cv.width = cv.height = S;
  g.imageSmoothingEnabled = false; g.drawImage(im, 0, row * ch, cw, ch, X + 10 - x * cw * s, Y - y * ch * s, cw * s, ch * s); show(host, cv, "BOSS ULTIMATE BURST", title, "bt-cut boss"); return true;
}
export function cutIn(host, name, title) {
  const cv = ready.get(name)?.cv; host.querySelectorAll(".bt-cut").forEach((x) => x.remove()); if (!cv) return false;
  show(host, cv, `${name}　極限爆發`, title, "bt-cut"); return true;
}
function show(host, cv, small, title, cls) {
  const mk = (tag, c, ...k) => { const e = document.createElement(tag); e.className = c; e.append(...k); return e; };
  const box = mk("div", cls, mk("div", "ct", cv), mk("div", "cc", mk("small", "", small), mk("b", "", title))); box.setAttribute("aria-hidden", "true");
  host.append(box); setTimeout(() => box.remove(), 2000);
}
