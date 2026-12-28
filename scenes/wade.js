/* 走進水裡（比照小英雄迷宮的水域）：走路變慢、身體泡在水裡、水面晃動、走過留下漣漪、下水濺起水花。
   水的範圍是場景資料 walk.wet（和 walk.rows 一樣一格 4），離岸越遠越深；跳起來、飛起來不算在水裡。數字都照迷宮原本的 */
export const SLOW = .55;
const LIFE = .85, STEP = 256 / 624, R = Math.SQRT2;
const buf = Object.assign(document.createElement("canvas"), { width: 192, height: 1 }).getContext("2d", { willReadFrequently: true }), spans = new Map();
let ids = 0;

/* 圖上這一列有顏色的左右兩端（從格子中間算，圖的點數） */
function span(i, sx, sy, row) {
  const id = i.wid ||= ++ids, k = `${id},${sx},${sy + row}`; let s = spans.get(k); if (s) return s; s = [-26, 26];
  try { buf.clearRect(0, 0, 192, 1); buf.drawImage(i, sx, sy + row, 192, 1, 0, 0, 192, 1); const d = buf.getImageData(0, 0, 192, 1).data; let a = 0, b = 191; while (a < 192 && d[a * 4 + 3] < 90) a++; while (b > a && d[b * 4 + 3] < 90) b--; s = a < b ? [a - 96, b - 95] : [-6, 6]; } catch { /* 讀不到就用平均寬度 */ }
  if (spans.size > 3000) spans.clear(); spans.set(k, s); return s;
}

export function createWade({ cell, w, rows, wet }, still) {
  const h = rows.length, g = new Uint8Array(w * h), far = new Float32Array(w * h), was = new WeakMap(); let wakes = [];
  if (wet) wet.forEach((r, y) => { for (let x = 0; x < w; x++) g[y * w + x] = parseInt(r[x >> 2], 16) >> (3 - (x & 3)) & 1; });
  /* 每一格離岸多遠：從左上、右下各掃一次 */
  const near = (k, x, y, a, b, d) => { const e = x + a, f = y + b; if (e >= 0 && f >= 0 && e < w && f < h) far[k] = Math.min(far[k], far[f * w + e] + d); };
  for (let k = 0; k < g.length; k++) far[k] = g[k] ? 99 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; if (!g[k]) continue; near(k, x, y, -1, 0, 1); near(k, x, y, 0, -1, 1); near(k, x, y, -1, -1, R); near(k, x, y, 1, -1, R); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const k = y * w + x; if (!g[k]) continue; near(k, x, y, 1, 0, 1); near(k, x, y, 0, 1, 1); near(k, x, y, 1, 1, R); near(k, x, y, -1, 1, R); }
  const cellAt = (x, y) => { const a = Math.floor(x / cell), b = Math.floor(y / cell); return a >= 0 && b >= 0 && a < w && b < h ? b * w + a : -1; };
  const inWater = (x, y) => { const k = cellAt(x, y); return k >= 0 && g[k] === 1; };
  /* 泡到身高的幾成：岸邊 .04，最深 .24 */
  function depth(x, y) {
    if (!inWater(x, y)) return 0; const u = x / cell - .5, v = y / cell - .5, a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, at = (i, j) => far[Math.max(0, Math.min(h - 1, j)) * w + Math.max(0, Math.min(w - 1, i))];
    const d = ((at(a, b) * (1 - p) + at(a + 1, b) * p) * (1 - q) + (at(a, b + 1) * (1 - p) + at(a + 1, b + 1) * p) * q) * cell * STEP; return Math.min(.24, .04 + Math.min(12, d) * .027);
  }
  function line(c, x, y, r, phase, amp) { for (let i = 0; i < 14; i++) { const u = i * 2 / 13 - 1, up = amp * ((1 - u * u) * 1.35 + Math.sin(u * 5 + phase) * .7 + Math.sin(u * 9 - phase * 1.4) * .35); i ? c.lineTo(x + u * r, y + up) : c.moveTo(x + u * r, y + up); } }
  /* 把小人畫成泡在水裡。m：{ x, y, z, tall 站著的身高, size 大小, low 躺著 }；pic：[圖, 格子左, 格子上, 有沒有左右翻]；paint() 照平常畫 */
  function body(c, m, T, pic, paint) {
    let deep = m.z > 0 ? 0 : depth(m.x, m.y); if (!deep) return paint(); if (m.low) deep *= .4; if (still) T = 0;
    const top = m.y - m.tall * deep, amp = .13 + Math.min(1, deep * 2), phase = T * 3 + m.x * .03, unit = m.size / 2;
    let [a, b] = pic ? span(pic[0], pic[1], pic[2], Math.max(0, Math.min(191, Math.round(181 - m.tall * deep / unit)))) : [-12 / unit, 12 / unit]; if (pic?.[3]) [a, b] = [-b, -a];
    const x = m.x + (a + b) / 2 * unit, r = Math.max(3, (b - a) / 2 * unit + 1), big = 140;
    const half = (down) => { c.beginPath(); line(c, m.x, top, big, phase, amp); const e = top + (down ? big : -big); c.lineTo(m.x + big, e); c.lineTo(m.x - big, e); c.closePath(); c.clip(); };
    c.save(); half(false); paint(1); c.restore();
    c.save(); half(true); c.translate(Math.sin(phase) * amp * .85, 0); paint(Math.max(.68, .9 - deep * .3)); c.restore();
    c.save(); c.lineCap = "round"; c.beginPath(); line(c, x, top, r, phase, amp); c.strokeStyle = "rgba(94,209,236,.44)"; c.lineWidth = 1.3; c.stroke(); c.strokeStyle = "rgba(235,255,255,.95)"; c.lineWidth = .55; c.stroke();
    for (const i of [-1, 1]) { const p = phase * 1.3 + i * 2; c.globalAlpha = .54 + .26 * Math.sin(p); c.beginPath(); line(c, x + i * r * .67 + Math.sin(p) * 1.4, top + amp * (3 + Math.cos(p)), r * .36, p, amp * .48); c.stroke(); } c.restore();
  }
  /* 每一格畫面叫一次：list 是場上所有人（要有 x、y、z），有人下水或在水裡走就加漣漪；sound(大不大, 誰) */
  function step(dt, list, sound = () => {}) {
    if (!wet) return; for (const k of wakes) k.t += dt; wakes = wakes.filter((k) => k.t < LIFE);
    for (const m of list) {
      const on = !(m.z > 0) && inWater(m.x, m.y), p = was.get(m), go = p ? Math.hypot(m.x - p.x, m.y - p.y) : 0; if (!p) { was.set(m, { x: m.x, y: m.y, on, t: 0 }); continue; }
      p.t -= dt; const into = on && !p.on; if (into || on && go > .2 && p.t <= 0) { p.t = go / Math.max(dt, .001) > 75 ? .16 : .24; wakes.push({ x: m.x, y: m.y, t: 0, big: into }); if (wakes.length > 24) wakes.shift(); sound(into, m); }
      p.x = m.x; p.y = m.y; p.on = on;
    }
  }
  function ground(c) {
    if (still || !wakes.length) return; c.save();
    for (const k of wakes) {
      const t = k.t, q = 1 - t / LIFE, r = 6 + t * (k.big ? 38 : 25); c.globalAlpha = q * .5; c.fillStyle = "rgba(181,246,255,.28)"; c.beginPath(); c.ellipse(k.x, k.y - 3, r, r * .34, 0, 0, 7); c.fill(); c.globalAlpha = q * .8; c.strokeStyle = "#c9f8ff"; c.lineWidth = k.big ? 1.8 : 1.2; c.stroke();
      c.globalAlpha = q * .9; c.fillStyle = "#e8fdff"; for (let i = 0; i < (k.big ? 13 : 6); i++) { const p = i * 2.4, up = (k.big ? 150 : 88) * (.75 + .25 * Math.sin(i)) * t - 235 * t * t; if (up <= 0) continue; c.beginPath(); c.arc(k.x + Math.cos(p) * r * .8, k.y - 3 + Math.sin(p) * r * .27 - up * .55, k.big ? 1.5 : 1.1, 0, 7); c.fill(); }
    }
    c.restore();
  }
  return { any: !!wet, inWater, depth, body, step, ground };
}
