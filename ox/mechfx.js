/* 副本機制的提示和特效（使用者 2026-12-28 23:14：「踩塔、分攤 等特效再做得像一點」）。外觀比照 FF14 通用的標記，圖都是自己畫的：
   橘色地板＝會打到（邊緣有一圈亮光）；四組黃色大箭頭往中間擠＝分攤；粉紅圈加頭上的紫紅水晶＝散開；光柱從天上打下來的圓陣＝塔，光球落地前要有人站（沒人是橘色、有人變藍色）；
   亮框裡一排排箭頭＝往那邊擊退；橘色鎖鏈＝拉遠扯斷，離太近會冒紅霧。
   只有畫面，判定範圍和秒數在 mech.js。固定的圖先畫好一張再重複貼，50 人同場也不會慢 */
import { APART, CUT, SHARE, SPIKE, TOWER } from "./mech.js";
const PI = Math.PI, still = matchMedia("(prefers-reduced-motion: reduce)").matches, sheet = new Map();
const cache = (key, w, h, paint) => { let cv = sheet.get(key); if (!cv) { cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d"); c.translate(w / 2, h / 2); paint(c); sheet.set(key, cv); } return cv; };
const put = (c, cv, x, y, a = 1, k = 1, rot = 0) => { c.save(); c.globalAlpha *= Math.max(0, Math.min(1, a)); c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(cv, -cv.width / 2 * k, -cv.height / 2 * k, cv.width * k, cv.height * k); c.restore(); };
const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); }, ring = (c, x, y, r, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; circle(c, x, y, r); c.stroke(); };
const ease = (v) => 1 - (1 - v) ** 3, sin = (t) => (still ? 0 : Math.sin(t));

/* 橘色地板：底色均勻，外緣一圈濃橘、最外面一條亮黃 */
const omen = (r) => cache("omen" + r, r * 2 + 16, r * 2 + 16, (c) => {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, "rgba(255,140,50,.42)"); g.addColorStop(.82, "rgba(255,125,35,.5)"); g.addColorStop(.93, "rgba(255,110,20,.85)"); g.addColorStop(1, "rgba(255,150,40,.95)");
  c.fillStyle = g; circle(c, 0, 0, r); c.fill(); c.shadowColor = "#ffb030"; c.shadowBlur = 6; ring(c, 0, 0, r - 1, "#ffd25a", 3.5); c.shadowBlur = 0; ring(c, 0, 0, r - .5, "#fffbd0", 1.4);
});
/* 沿著邊緣往上竄的光 */
const flare = (key, col) => cache("flare" + key, 14, 70, (c) => { const g = c.createLinearGradient(0, 35, 0, -35); g.addColorStop(0, `rgba(${col},.75)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(-5, 35); c.lineTo(-2, -35); c.lineTo(2, -35); c.lineTo(5, 35); c.fill(); });
/* 散開：粉紅圈，光往裡面暈 */
const pink = () => cache("pink", APART * 2 + 16, APART * 2 + 16, (c) => { const g = c.createRadialGradient(0, 0, APART * .5, 0, 0, APART); g.addColorStop(0, "rgba(255,90,210,.1)"); g.addColorStop(.6, "rgba(255,100,215,.3)"); g.addColorStop(1, "rgba(255,120,225,.85)"); c.fillStyle = g; circle(c, 0, 0, APART); c.fill(); c.shadowColor = "#ff4ac8"; c.shadowBlur = 7; ring(c, 0, 0, APART - 1, "#ff62d2", 4); c.shadowBlur = 0; ring(c, 0, 0, APART - 1, "#fff0fc", 1.6); });
const gem = () => cache("gem", 34, 46, (c) => { const tri = (L, col) => { c.fillStyle = col; c.beginPath(); L.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); }; c.shadowColor = "#ff50c0"; c.shadowBlur = 8; tri([[0, -18], [9, -6], [0, 20], [-9, -6]], "#e0247a"); c.shadowBlur = 0; tri([[0, -18], [9, -6], [0, -2]], "#ff8ad0"); tri([[0, -18], [-9, -6], [0, -2]], "#ffc4ea"); tri([[-9, -6], [0, -2], [0, 20]], "#f0489c"); tri([[9, -6], [0, -2], [0, 20]], "#9c1050"); for (const k of [-1, 1]) tri([[k * 9, -14], [k * 15, -8], [k * 11, 2]], "#ff6ab8"); });
/* 往外擴散的一圈光（鋼鐵、散開）；月環反過來從洞口往外掃 */
const wave = (r) => cache("wave" + r, r * 2 + 4, r * 2 + 4, (c) => { const g = c.createRadialGradient(0, 0, r * .55, 0, 0, r); g.addColorStop(0, "rgba(255,220,130,0)"); g.addColorStop(.9, "rgba(255,226,140,.6)"); g.addColorStop(1, "rgba(255,250,220,.9)"); c.fillStyle = g; circle(c, 0, 0, r); c.fill(); });
/* 箭頭：一個人字形，尖端朝右 */
const arm = (c, x, w, H, L) => { c.beginPath(); c.moveTo(x - L, -H); c.lineTo(x - L + w, -H); c.lineTo(x + w, 0); c.lineTo(x - L + w, H); c.lineTo(x - L, H); c.lineTo(x, 0); c.closePath(); };
/* 分攤的一組箭頭：最前面亮黃白，後面兩層拖成橘紅 */
const crowd = () => cache("crowd", 104, 84, (c) => { for (const [x, a, col, glow] of [[-34, .5, "#ff5a28", "#ff4010"], [-13, .8, "#ffa03a", "#ff7a10"], [12, 1, "#fff48a", "#ffd000"]]) { c.globalAlpha = a; c.shadowColor = glow; c.shadowBlur = 12; arm(c, x, 21, 27, 17); c.fillStyle = col; c.fill(); c.fill(); c.shadowBlur = 0; if (a === 1) { arm(c, x + 6, 9, 24, 15); c.fillStyle = "#fffef0"; c.fill(); arm(c, x, 21, 27, 17); c.strokeStyle = "rgba(150,90,0,.75)"; c.lineWidth = 1.2; c.stroke(); } } });
const drop = () => cache("drop", 60, 60, (c) => { c.rotate(PI / 2); for (const [x, a, col] of [[-16, .5, "#ff4a28"], [2, 1, "#ff7a30"]]) { c.globalAlpha = a; c.shadowColor = "#ff3a10"; c.shadowBlur = 9; arm(c, x, 15, 17, 12); c.fillStyle = col; c.fill(); c.shadowBlur = 0; } arm(c, 6, 6, 14, 10); c.fillStyle = "#fff0b0"; c.fill(); });
const push = () => cache("push", 40, 44, (c) => { c.shadowColor = "#ff9a20"; c.shadowBlur = 7; arm(c, 0, 8, 15, 13); c.fillStyle = "#ffe884"; c.fill(); c.fill(); c.shadowBlur = 0; arm(c, 2, 4, 13, 11); c.fillStyle = "#fffef0"; c.fill(); });
const step = () => cache("step", 30, 30, (c) => { arm(c, 0, 7, 10, 9); c.strokeStyle = "#5a1608"; c.lineWidth = 3; c.stroke(); c.fillStyle = "#fff"; c.fill(); });
/* 塔的底：外圈、內圈、一圈刻度，慢慢轉 */
const glyph = (on) => cache("glyph" + on, TOWER * 2 + 12, TOWER * 2 + 12, (c) => {
  const [a, b] = on ? ["80,190,255", "#e4f8ff"] : ["255,140,50", "#fff0c0"], g = c.createRadialGradient(0, 0, 4, 0, 0, TOWER); g.addColorStop(0, `rgba(${a},.62)`); g.addColorStop(.55, `rgba(${a},.22)`); g.addColorStop(1, `rgba(${a},.5)`); c.fillStyle = g; circle(c, 0, 0, TOWER); c.fill();
  ring(c, 0, 0, TOWER - 1, `rgba(${a},1)`, 5); ring(c, 0, 0, TOWER - 1, b, 1.6); ring(c, 0, 0, TOWER * .62, `rgba(${a},.95)`, 2); c.strokeStyle = b; c.lineWidth = 2;
  for (let i = 0; i < 12; i++) { const q = i / 12 * PI * 2; c.beginPath(); c.moveTo(Math.cos(q) * TOWER * .68, Math.sin(q) * TOWER * .68); c.lineTo(Math.cos(q) * TOWER * (i % 3 ? .78 : .92), Math.sin(q) * TOWER * (i % 3 ? .78 : .92)); c.stroke(); }
  for (let k = 0; k < 2; k++) { c.beginPath(); for (let i = 0; i < 4; i++) { const q = i / 3 * PI * 2 + k * PI / 3; c.lineTo(Math.cos(q) * TOWER * .6, Math.sin(q) * TOWER * .6); } c.globalAlpha = .7; c.stroke(); c.globalAlpha = 1; }
});
const TALL = 190, beam = (on) => cache("beam" + on, TOWER * 2, TALL, (c) => {
  const a = on ? "110,205,255" : "255,150,60", w = TOWER * 2, h = TALL; c.translate(-w / 2, -h / 2); let g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, `rgba(${a},.5)`); g.addColorStop(.1, `rgba(${a},.12)`); g.addColorStop(.9, `rgba(${a},.12)`); g.addColorStop(1, `rgba(${a},.5)`); c.fillStyle = g; c.fillRect(0, h * .35, w, h * .65);
  for (const x of [w / 2 - 6, w / 2 + 6]) { g = c.createLinearGradient(x - 9, 0, x + 9, 0); g.addColorStop(0, `rgba(${a},0)`); g.addColorStop(.38, `rgba(${a},.9)`); g.addColorStop(.5, "#fff"); g.addColorStop(.62, `rgba(${a},.9)`); g.addColorStop(1, `rgba(${a},0)`); c.fillStyle = g; c.fillRect(x - 9, 0, 18, h); }
  c.globalCompositeOperation = "destination-in"; const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(.45, "rgba(0,0,0,.6)"); f.addColorStop(1, "#000"); c.fillStyle = f; c.fillRect(0, 0, w, h);
});
const orb = (on) => cache("orb" + on, 64, 64, (c) => { const a = on ? "90,190,255" : "255,150,50", g = c.createRadialGradient(0, 0, 2, 0, 0, 31); g.addColorStop(0, "#fff"); g.addColorStop(.28, "#fff"); g.addColorStop(.42, `rgba(${a},.95)`); g.addColorStop(1, `rgba(${a},0)`); c.fillStyle = g; c.fillRect(-32, -32, 64, 64); });
const link = (n, a, b, dark) => cache("link" + n, 20, 14, (c) => { for (const [lw, col] of [[7, dark], [4, a], [1.6, b]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.ellipse(0, 0, 6, 3.2, 0, 0, 7); c.stroke(); } });
const spikes = (dir, h) => cache("spike" + dir + h, SPIKE + 4, h, (c) => {
  c.scale(-dir, 1); const w = SPIKE, y0 = -h / 2; c.translate(-w / 2, 0); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "rgba(150,10,20,.95)"); g.addColorStop(1, "rgba(255,50,30,.25)"); c.fillStyle = g; c.fillRect(-2, y0, w + 4, h);
  for (let y = y0; y < h / 2; y += 20) { for (const [d, col] of [[0, "#f4f6ff"], [10, "#8a90ae"]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, y + d); c.lineTo(w - 3, y + 10); c.lineTo(0, y + (d ? 20 : 10)); c.fill(); } c.strokeStyle = "#2a1020"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y); c.lineTo(w - 3, y + 10); c.lineTo(0, y + 20); c.stroke(); }
});

/* 打下去的瞬間：閃光、衝擊波、往外噴的光條。t 是發動後幾秒 */
function burst(c, x, y, r, t, col = "255,140,40", hot = "255,250,220") {
  const d = Math.min(1, t / .75); if (d >= 1) return; c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = `rgba(${d < .18 ? hot : col},${.75 * (1 - d) ** 2})`; circle(c, x, y, r); c.fill(); c.restore();
  const R = r * (.35 + .75 * ease(d)); ring(c, x, y, R, `rgba(${hot},${1 - d})`, 9 * (1 - d) + 1); ring(c, x, y, R * .82, `rgba(${col},${.8 * (1 - d)})`, 5 * (1 - d) + 1);
  c.strokeStyle = `rgba(${hot},${.9 * (1 - d)})`; c.lineWidth = 4 * (1 - d) + .5; const n = r > 100 ? 18 : 10; for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + r, p = r * (.2 + .8 * ease(d)), q = p + r * .22 * (1 - d); c.beginPath(); c.moveTo(x + Math.cos(a) * p, y + Math.sin(a) * p); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); c.stroke(); }
}

function rim(c, x, y, r, T, n) { c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < n; i++) { const q = i / n * PI * 2, f = still ? .4 : (T * 1.4 + i * .618) % 1; put(c, flare("o", "255,190,90"), x + Math.cos(q) * r, y + Math.sin(q) * r - 24, .8 * (1 - f), .5 + .5 * f); } c.restore(); }

/* 人腳下的一層。zone 是那一區 [x, y, w, h]，men 是場上所有人，T 是畫面時間 */
export function floorFx(c, [x, y, w, h], m, men, T) {
  const p = m.over ? 1 : m.t / m.end, late = p > .72 ? .82 + .18 * sin(T * 24) : 1, a = (.62 + .38 * p) * late, beat = still ? .7 : T * .95 % 1; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (m.k === "iron") {
    if (m.over) burst(c, m.x, m.y, m.r, m.t);
    else { put(c, omen(m.r), m.x, m.y, a); put(c, wave(m.r), m.x, m.y, (1 - beat) * .7, .12 + .88 * ease(beat)); rim(c, m.x, m.y, m.r, T, 22); }
  }
  if (m.k === "donut") {
    const far = Math.max(m.x - x, x + w - m.x, m.y - y, y + h - m.y) + 40, hole = () => { c.beginPath(); c.rect(x, y, w, h); c.moveTo(m.x + m.r, m.y); c.arc(m.x, m.y, m.r, 0, 7, true); };      // 先移到圓上再畫，不然會從左上角拉一條線過來，地板缺一塊三角形
    if (m.over) { const d = Math.min(1, m.t / .75); c.save(); hole(); c.clip("evenodd"); c.fillStyle = `rgba(255,${d < .2 ? 240 : 130},${d < .2 ? 190 : 40},${.72 * (1 - d) ** 2})`; c.fillRect(x, y, w, h); for (let i = 0; i < 3; i++) ring(c, m.x, m.y, m.r + (far - m.r) * Math.max(0, ease(d) - i * .13), `rgba(255,246,206,${1 - d})`, 10 * (1 - d) + 1); c.restore(); }
    else {
      const g = c.createRadialGradient(m.x, m.y, m.r, m.x, m.y, far); g.addColorStop(0, "rgba(255,120,20,1)"); g.addColorStop(.07, "rgba(255,130,40,.78)"); g.addColorStop(.3, "rgba(255,160,70,.5)"); g.addColorStop(1, "rgba(255,170,80,.44)"); c.save(); hole(); c.clip("evenodd"); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x, y, w, h);
      for (const q of still ? [.4] : [beat, (beat + .5) % 1]) ring(c, m.x, m.y, m.r + (far - m.r) * q, `rgba(255,232,150,${.75 * (1 - q)})`, 16 * (1 - q) + 2); c.restore();
      const s = c.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.r); s.addColorStop(0, "rgba(255,255,255,.3)"); s.addColorStop(1, "rgba(255,255,255,.02)"); c.fillStyle = s; circle(c, m.x, m.y, m.r); c.fill();
    }
    if (!m.over) { ring(c, m.x, m.y, m.r + 2, "#ffb03a", 6); ring(c, m.x, m.y, m.r, "#fffbd0", 2.4); }
  }
  if (m.k === "stack") {
    const { x: X, y: Y } = m.on; if (m.over) burst(c, X, Y, SHARE, m.t, "255,190,50");
    else {
      c.fillStyle = "rgba(255,220,90,.2)"; circle(c, X, Y, SHARE); c.fill(); ring(c, X, Y, SHARE, "rgba(255,214,90,.75)", 2); const q = 1 - beat; ring(c, X, Y, SHARE * (.25 + .75 * q), `rgba(255,244,160,${.8 * q})`, 3);
      for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) { const s = (still ? 0 : -T * 2.6) + k * PI + i * .13; c.strokeStyle = `rgba(255,255,${170 + i * 4},${1 - i / 12})`; c.lineWidth = 7 - i * .5; c.beginPath(); c.arc(X, Y, SHARE, s, s + .16); c.stroke(); }      // 沿著圓圈跑的兩道光
    }
  }
  if (m.k === "spread") for (const u of m.on) { if (!u.alive && !m.over) continue; if (m.over) { burst(c, u.x, u.y, APART, m.t, "255,80,200", "255,230,250"); continue; } put(c, pink(), u.x, u.y, a, 1 + .03 * sin(T * 8)); ring(c, u.x, u.y, APART * (1 - p) + 2, "rgba(255,225,248,.95)", 2); }
  if (m.k === "knock") {
    put(c, spikes(m.dir, Math.round(h)), m.dir < 0 ? x + SPIKE / 2 : x + w - SPIKE / 2, y + h / 2, .75 + .25 * p);
    const rush = m.over ? 640 : 46 + 50 * p, gap = 58, off = still ? 0 : T * rush % gap, A = push(), fade = m.over ? Math.max(0, 1 - m.t / .6) : .6 + .4 * p; c.fillStyle = `rgba(90,30,10,${.3 * fade})`; c.fillRect(x, y, w, h);
    c.strokeStyle = `rgba(255,170,50,${.7 * fade})`; c.lineWidth = 9; c.strokeRect(x + 7, y + 7, w - 14, h - 14); c.strokeStyle = `rgba(255,250,200,${fade})`; c.lineWidth = 3; c.strokeRect(x + 7, y + 7, w - 14, h - 14);
    const n = h > 250 ? 6 : 4; for (let v = 0; v < n; v++) for (let i = -1; i < w / gap + 1; i++) { const X = i * gap + off, s = still ? 1 : .5 + .5 * Math.sin((X / w * 1.5 - T * 1.3) * PI * 2); put(c, A, m.dir > 0 ? x + X : x + w - X, y + h * (v + .5) / n, fade * (.35 + .65 * s), .9, m.dir > 0 ? 0 : PI); }
    if (m.over && m.t < .5) { c.strokeStyle = `rgba(230,250,255,${.7 * (1 - m.t / .5)})`; c.lineWidth = 3; for (let i = 0; i < 16; i++) { const Y = y + h * ((i * .618) % 1), X = x + (w + 200) * ((i * .37 + m.t * 3 * m.dir + 9) % 1) - 100; c.beginPath(); c.moveTo(X, Y); c.lineTo(X - 110 * m.dir, Y); c.stroke(); } }
  }
  if (m.k === "tower") for (const q of m.towers) {
    const on = inside(m, q, men); if (m.over) { burst(c, q.x, q.y, q.ok ? TOWER * 1.1 : TOWER * 2.6, m.t, q.ok ? "90,200,255" : "255,70,30"); continue; }
    put(c, glyph(on), q.x, q.y, .75 + .25 * p, 1, still ? 0 : T * (on ? 1.3 : .5)); ring(c, q.x, q.y, TOWER * (1 - p) + 3, on ? "rgba(230,248,255,.95)" : "rgba(255,246,210,.95)", 2.5);
  }
  if (m.k === "tether" && !m.over) for (const q of m.pairs) if (!q.cut) for (const u of [q.a, q.b]) if (u.alive) { c.setLineDash([9, 6]); c.lineDashOffset = still ? 0 : -T * 30; ring(c, u.x, u.y, 20, "rgba(255,150,70,.95)", 3); c.setLineDash([]); }
  c.restore();
}
const inside = (m, q, men) => (m.over ? q.ok : men.some((u) => u.alive && !u.safe && (u.x - q.x) ** 2 + (u.y - q.y) ** 2 <= TOWER ** 2));

/* 人前面的一層：箭頭、光柱、鎖鏈 */
export function overFx(c, m, men, T) {
  const p = Math.min(1, m.t / m.end), beat = still ? .5 : T * 1.15 % 1;
  if (m.k === "stack" && !m.over && m.on.alive) {
    const { x: X, y: Y } = m.on, A = crowd(), d = SHARE + 46 - 30 * ease(beat), f = beat < .15 ? beat / .15 : beat > .85 ? (1 - beat) / .15 : 1;
    for (let i = 0; i < 4; i++) { const q = i * PI / 2 + PI / 4; put(c, A, X + Math.cos(q) * d, Y + Math.sin(q) * d, still ? 1 : .5 + .5 * f, .86, q + PI); }      // 四個方向往中間擠
    put(c, drop(), X, Y - m.on.h - 34 + 7 * sin(T * 7), 1, 1.1);                  // 頭上再一個往下指
  }
  if (m.k === "spread" && !m.over) for (const u of m.on) if (u.alive) { put(c, gem(), u.x, u.y - u.h - 26 + 4 * sin(T * 5), 1, 1.1); }
  if (m.k === "tower") for (const q of m.towers) {
    const on = inside(m, q, men); if (m.over) { const d = Math.min(1, m.t / .7); if (q.ok) put(c, beam(true), q.x, q.y - TALL * .75, 1 - d, 1.5); continue; }
    c.save(); c.globalCompositeOperation = "lighter"; put(c, beam(on), q.x, q.y - TALL / 2, .55 + .4 * p + .05 * sin(T * 9)); c.restore();
    const H = 186 * (1 - p) ** .8, o = orb(on); for (let i = 3; i > 0; i--) put(c, o, q.x, q.y - 8 - H - i * 13, .3 - i * .07, .8 - i * .13); put(c, o, q.x, q.y - 8 - H, 1, .95 + .1 * sin(T * 12)); put(c, o, q.x, q.y - 4, .55 + .3 * p, .9);      // 光球落地就是發動的時候
  }
  if (m.k === "tether") for (const q of m.pairs) {
    if (!q.a.alive || !q.b.alive) continue; const ax = q.a.x, ay = q.a.y - q.a.h * .5, bx = q.b.x, by = q.b.y - q.b.h * .5, L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L;
    if (q.cut) { q.cutT ??= T; const d = (T - q.cutT) / .6; if (d < 1) for (let i = 0; i < 12; i++) { const s = (i + .5) / 12, side = i % 2 ? 1 : -1; put(c, link("off", "#a8ffd0", "#fff", "#1a4a34"), ax + ux * L * s - uy * side * 34 * d, ay + uy * L * s + ux * side * 34 * d + 50 * d * d, 1 - d, 1, i + d * 7); } continue; }
    if (m.over) { const d = m.t / .5; if (d < 1) { c.strokeStyle = `rgba(255,120,230,${1 - d})`; c.lineWidth = 14 * (1 - d); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); } continue; }
    const far = Math.min(1, Math.hypot(q.a.x - q.b.x, q.a.y - q.b.y) / CUT), hot = far > .8, sag = 16 * (1 - far), shake = hot ? 1.6 * sin(T * 50) : 0;      // 離得近會垂下來冒紅霧，快斷時繃直發白
    c.strokeStyle = far > .62 ? "rgba(200,70,255,.32)" : `rgba(255,40,80,${.62 - .5 * far})`; c.lineWidth = 24 - 17 * far; c.lineCap = "round"; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by); c.stroke();
    const n = Math.max(2, Math.round(L / 11)), cv = hot ? link("hot", "#ffe9a0", "#fff", "#7a3a08") : link("on", "#ff8a34", "#ffe0b0", "#6a2008"); for (let i = 0; i <= n; i++) { const s = i / n; put(c, cv, ax + ux * L * s, ay + uy * L * s + sag * 4 * s * (1 - s) + (i % 2 ? shake : -shake), 1, 1 - .18 * far, Math.atan2(uy, ux) + (i % 2 ? .35 : -.35)); }
    for (const [X, s] of [[q.a, -1], [q.b, 1]]) put(c, step(), X.x + ux * s * (30 + 8 * beat), X.y - X.h * .5 + uy * s * (30 + 8 * beat), 1 - beat * .6, .9, Math.atan2(uy * s, ux * s));      // 兩個人各往外走
  }
}
