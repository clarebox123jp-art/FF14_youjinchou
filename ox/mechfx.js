/* 副本機制的提示和特效（使用者 2026-12-28 23:14：「踩塔、分攤 等特效再做得像一點」）。外觀比照 FF14 通用的標記，圖都是自己畫的：
   橘色地板＝會打到（邊緣有一圈亮光）；四組黃色大箭頭往中間擠＝分攤；粉紅圈加頭上的紫紅水晶＝散開；光柱裡一根石柱慢慢掉下來＝塔，落地前要有人站（沒人是橘紅色、有人變藍色）；
   淡黃細框裡一排排箭頭＝往那邊擊退；橘色方環細鎖鏈＝拉遠扯斷，離太近會冒紅霧；頭上紅黑條紋圈加白色往下箭頭＝死刑，四組紅箭頭和三顆紅球＝可以平分的死刑。
   只有畫面，判定範圍和秒數在 mech.js。固定的圖先畫好一張再重複貼，50 人同場也不會慢 */
import { APART, BUST, CUT, SHARE, SPIKE, TOWER } from "./mech.js";
const PI = Math.PI, still = matchMedia("(prefers-reduced-motion: reduce)").matches, sheet = new Map();
const cache = (key, w, h, paint) => { let cv = sheet.get(key); if (!cv) { cv = document.createElement("canvas"); cv.width = w; cv.height = h; const c = cv.getContext("2d"); c.translate(w / 2, h / 2); paint(c); sheet.set(key, cv); } return cv; };
const put = (c, cv, x, y, a = 1, k = 1, rot = 0) => { c.save(); c.globalAlpha *= Math.max(0, Math.min(1, a)); c.translate(x, y); if (rot) c.rotate(rot); c.drawImage(cv, -cv.width / 2 * k, -cv.height / 2 * k, cv.width * k, cv.height * k); c.restore(); };
const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); }, ring = (c, x, y, r, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; circle(c, x, y, r); c.stroke(); };
const ease = (v) => 1 - (1 - v) ** 3, sin = (t) => (still ? 0 : Math.sin(t));

/* 橘色地板：底色均勻，外緣一圈濃橘、最外面一條亮黃 */
const omen = (r) => cache("omen" + r, r * 2 + 16, r * 2 + 16, (c) => {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, "rgba(255,140,70,.4)"); g.addColorStop(.84, "rgba(255,130,60,.44)"); g.addColorStop(.88, "rgba(255,112,30,.86)"); g.addColorStop(1, "rgba(255,140,40,.95)");
  c.fillStyle = g; circle(c, 0, 0, r); c.fill(); c.shadowColor = "#ffb030"; c.shadowBlur = 6; ring(c, 0, 0, r - 1, "#ffd25a", 3.5); c.shadowBlur = 0; ring(c, 0, 0, r - .5, "#fffbd0", 1.4);
});
/* 沿著邊緣往上竄的光 */
const flare = (key, col) => cache("flare" + key, 16, 130, (c) => { const g = c.createLinearGradient(0, 65, 0, -65); g.addColorStop(0, `rgba(${col},.8)`); g.addColorStop(.5, `rgba(${col},.32)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.moveTo(-4, 65); c.lineTo(-7, -65); c.lineTo(7, -65); c.lineTo(4, 65); c.fill(); });
/* 散開：粉紅圈，光往裡面暈 */
const pink = () => cache("pink", APART * 2 + 16, APART * 2 + 16, (c) => { const g = c.createRadialGradient(0, 0, APART * .5, 0, 0, APART); g.addColorStop(0, "rgba(255,90,210,0)"); g.addColorStop(.45, "rgba(255,100,215,.08)"); g.addColorStop(.8, "rgba(255,100,215,.42)"); g.addColorStop(1, "rgba(255,110,222,.95)"); c.fillStyle = g; circle(c, 0, 0, APART); c.fill(); c.shadowColor = "#ff4ac8"; c.shadowBlur = 7; ring(c, 0, 0, APART - 1, "#ff62d2", 4); c.shadowBlur = 0; ring(c, 0, 0, APART - 1, "#fff0fc", 1.6); });
const gem = () => cache("gem", 34, 46, (c) => { const tri = (L, col) => { c.fillStyle = col; c.beginPath(); L.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fill(); }; c.shadowColor = "#ff50c0"; c.shadowBlur = 8; tri([[0, -18], [9, -6], [0, 20], [-9, -6]], "#e0247a"); c.shadowBlur = 0; tri([[0, -18], [9, -6], [0, -2]], "#ff8ad0"); tri([[0, -18], [-9, -6], [0, -2]], "#ffc4ea"); tri([[-9, -6], [0, -2], [0, 20]], "#f0489c"); tri([[9, -6], [0, -2], [0, 20]], "#9c1050"); for (const k of [-1, 1]) tri([[k * 9, -14], [k * 15, -8], [k * 11, 2]], "#ff6ab8"); });
/* 往外擴散的一圈光（鋼鐵、散開）；月環反過來從洞口往外掃 */
const wave = (r) => cache("wave" + r, r * 2 + 4, r * 2 + 4, (c) => { const g = c.createRadialGradient(0, 0, r * .55, 0, 0, r); g.addColorStop(0, "rgba(255,220,130,0)"); g.addColorStop(.9, "rgba(255,226,140,.6)"); g.addColorStop(1, "rgba(255,250,220,.9)"); c.fillStyle = g; circle(c, 0, 0, r); c.fill(); });
/* 箭頭：一個人字形，尖端朝右 */
const arm = (c, x, w, H, L) => { c.beginPath(); c.moveTo(x - L, -H); c.lineTo(x - L + w, -H); c.lineTo(x + w, 0); c.lineTo(x - L + w, H); c.lineTo(x - L, H); c.lineTo(x, 0); c.closePath(); };
/* 分攤的一組箭頭：最前面亮黃白，後面兩層拖成橘紅 */
const crowd = () => cache("crowd", 124, 100, (c) => { for (const [x, a, col] of [[-42, .28, "#ff3c1e"], [-27, .5, "#ff5a28"], [-11, .75, "#ff8a34"]]) { c.globalAlpha = a; c.shadowColor = "#ff5a18"; c.shadowBlur = 10; arm(c, x, 15, 30, 26); c.fillStyle = col; c.fill(); }
  c.globalAlpha = 1; c.shadowColor = "#ffc818"; c.shadowBlur = 12; arm(c, 10, 19, 36, 30); c.fillStyle = "#ffe95a"; c.fill(); c.fill(); c.shadowBlur = 0; arm(c, 17, 10, 33, 28); c.fillStyle = "#fffff0"; c.fill(); });      // 最前面是黃白色的大直角，後面三層拖成橘紅
const drop = () => cache("drop", 60, 60, (c) => { c.rotate(PI / 2); for (const [x, a, col] of [[-16, .5, "#ff4a28"], [2, 1, "#ff7a30"]]) { c.globalAlpha = a; c.shadowColor = "#ff3a10"; c.shadowBlur = 9; arm(c, x, 15, 17, 12); c.fillStyle = col; c.fill(); c.shadowBlur = 0; } arm(c, 6, 6, 14, 10); c.fillStyle = "#fff0b0"; c.fill(); });
const push = () => cache("push", 34, 44, (c) => { c.lineJoin = "miter"; const v = () => { c.beginPath(); c.moveTo(-5, -13); c.lineTo(5, 0); c.lineTo(-5, 13); c.stroke(); }; c.shadowColor = "#ffd040"; c.shadowBlur = 7; c.strokeStyle = "#ffe58a"; c.lineWidth = 5; v(); v(); c.shadowBlur = 0; c.strokeStyle = "#fffff2"; c.lineWidth = 2.4; v(); });
const step = () => cache("step", 30, 30, (c) => { arm(c, 0, 7, 10, 9); c.strokeStyle = "#5a1608"; c.lineWidth = 3; c.stroke(); c.fillStyle = "#fff"; c.fill(); });
/* 塔的底：外緣一圈碎裂的火痕，中間亮，慢慢轉。有人站的時候換成藍白色 */
const glyph = (on) => cache("glyph" + on, TOWER * 2 + 16, TOWER * 2 + 16, (c) => {
  const [a, b, d] = on ? ["70,180,255", "#dcf6ff", "20,90,190"] : ["255,96,30", "#ffd890", "170,24,8"], g = c.createRadialGradient(0, 0, 2, 0, 0, TOWER); g.addColorStop(0, on ? "rgba(230,250,255,.95)" : "rgba(255,246,190,.95)"); g.addColorStop(.3, `rgba(${a},.6)`); g.addColorStop(.6, `rgba(${a},.2)`); g.addColorStop(.85, `rgba(${d},.4)`); g.addColorStop(1, `rgba(${d},.75)`); c.fillStyle = g; circle(c, 0, 0, TOWER); c.fill();
  c.shadowColor = `rgb(${a})`; c.shadowBlur = 8; ring(c, 0, 0, TOWER, `rgba(${a},1)`, 3.5); c.shadowBlur = 0; ring(c, 0, 0, TOWER, b, 1.3);
  for (let i = 0; i < 26; i++) { const q = i * 2.39996, r = TOWER * (.5 + (i * .618 % 1) * .42), l = 5 + i % 4 * 3; c.save(); c.rotate(q); c.translate(r, 0); c.fillStyle = i % 3 ? `rgba(${a},.95)` : b; const X = window.FXE, k = i % 2 ? 1 : -1, w = i % 3 ? 3.4 : 2.2; if (X?.taper) c.fill(X.taper([[k * 3, -l / 4], [k * 7, -l * .1], [k * 9, l * .35]], w * .7, 0, X.taper([[0, -l * 1.15], [k * 3, -l / 4], [-k, l / 3], [1, l * 1.15]], w, 1))); c.restore(); }
});
/* 掉下來的石柱：深色金屬，亮邊，下端尖 */
const slab = (on) => cache("slab" + on, 36, 116, (c) => { const a = on ? "#7fd4ff" : "#ff9a4a", e = on ? "#e8faff" : "#ffe6c0", P = [[-10, -52], [10, -52], [11, 36], [0, 54], [-11, 36]], path = () => { c.beginPath(); P.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); }; c.shadowColor = a; c.shadowBlur = 10; const g = c.createLinearGradient(-11, 0, 11, 0); g.addColorStop(0, "#8c93ad"); g.addColorStop(.28, "#3a3d55"); g.addColorStop(.7, "#23243a"); g.addColorStop(1, "#6d7390"); c.fillStyle = g; path(); c.fill(); c.shadowBlur = 0; c.strokeStyle = e; c.lineWidth = 1.6; path(); c.stroke(); c.strokeStyle = a; c.lineWidth = 2; c.beginPath(); c.moveTo(-4, -46); c.lineTo(-4, 30); c.moveTo(4, -46); c.lineTo(4, 30); for (const y of [-30, -4, 22]) { c.moveTo(-10, y); c.lineTo(10, y - 5); } c.stroke(); });
const TALL = 190, beam = (on) => cache("beam" + on, TOWER * 2, TALL, (c) => {
  const a = on ? "110,205,255" : "255,150,60", w = TOWER * 2, h = TALL; c.translate(-w / 2, -h / 2); let g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, `rgba(${a},.5)`); g.addColorStop(.1, `rgba(${a},.12)`); g.addColorStop(.9, `rgba(${a},.12)`); g.addColorStop(1, `rgba(${a},.5)`); c.fillStyle = g; c.fillRect(0, h * .35, w, h * .65);
  for (const x of [w / 2 - 6, w / 2 + 6]) { g = c.createLinearGradient(x - 9, 0, x + 9, 0); g.addColorStop(0, `rgba(${a},0)`); g.addColorStop(.38, `rgba(${a},.9)`); g.addColorStop(.5, "#fff"); g.addColorStop(.62, `rgba(${a},.9)`); g.addColorStop(1, `rgba(${a},0)`); c.fillStyle = g; c.fillRect(x - 9, 0, 18, h); }
  c.globalCompositeOperation = "destination-in"; const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(.45, "rgba(0,0,0,.6)"); f.addColorStop(1, "#000"); c.fillStyle = f; c.fillRect(0, 0, w, h);
});
const orb = (on) => cache("orb" + on, 64, 64, (c) => { const a = on ? "90,190,255" : "255,150,50", g = c.createRadialGradient(0, 0, 2, 0, 0, 31); g.addColorStop(0, "#fff"); g.addColorStop(.28, "#fff"); g.addColorStop(.42, `rgba(${a},.95)`); g.addColorStop(1, `rgba(${a},0)`); c.fillStyle = g; c.fillRect(-32, -32, 64, 64); });
const link = (n, a, b, dark) => cache("link" + n, 18, 12, (c) => { for (const [lw, col] of [[5, dark], [3, a], [1, b]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.roundRect(-5, -2.6, 10, 5.2, 1.4); c.stroke(); } });      // 方形的鏈環
/* 死刑：紅黑斜條紋。帶子（頭上那一圈）用橢圓畫出前後，地上三段弧會轉 */
const stripe = (() => { let p; return (c) => (p ||= c.createPattern(cache("stripe", 12, 12, (k) => { k.translate(-6, -6); k.fillStyle = "#e8181c"; k.fillRect(0, 0, 12, 12); k.fillStyle = "#2a0408"; for (const x of [-12, 0, 12]) { k.beginPath(); k.moveTo(x, 12); k.lineTo(x + 5, 12); k.lineTo(x + 17, 0); k.lineTo(x + 12, 0); k.fill(); } }), "repeat")); })();
const band = (front) => cache("band" + front, 84, 44, (c) => { const R = 36, r = 11, h = 9, [a, b] = front ? [0, PI] : [PI, PI * 2]; c.shadowColor = "#ff2020"; c.shadowBlur = 6; c.beginPath(); c.ellipse(0, -h / 2, R, r, 0, a, b); c.ellipse(0, h / 2, R, r, 0, b, a, true); c.closePath(); c.fillStyle = stripe(c); c.fill(); c.shadowBlur = 0; if (!front) { c.fillStyle = "rgba(20,0,4,.35)"; c.fill(); } c.strokeStyle = "#ff6a5a"; c.lineWidth = 1.2; for (const y of [-h / 2, h / 2]) { c.beginPath(); c.ellipse(0, y, R, r, 0, a, b); c.stroke(); } });
const arcs = () => cache("arcs", 110, 110, (c) => { c.shadowColor = "#ff1818"; c.shadowBlur = 5; for (let i = 0; i < 3; i++) { const q = i * PI * 2 / 3; c.beginPath(); c.arc(0, 0, 46, q, q + 1.25); c.arc(0, 0, 37, q + 1.25, q, true); c.closePath(); c.fillStyle = stripe(c); c.fill(); } });
const doom = () => cache("doom", BUST * 2 + 16, BUST * 2 + 16, (c) => { const g = c.createRadialGradient(0, 0, 0, 0, 0, BUST); g.addColorStop(0, "rgba(255,40,40,.12)"); g.addColorStop(.8, "rgba(255,40,40,.24)"); g.addColorStop(.88, "rgba(240,20,24,.6)"); g.addColorStop(1, "rgba(255,30,30,.95)"); c.fillStyle = g; circle(c, 0, 0, BUST); c.fill(); c.shadowColor = "#ff1010"; c.shadowBlur = 6; ring(c, 0, 0, BUST - 1, "#ff3a30", 3); c.shadowBlur = 0; ring(c, 0, 0, BUST - .5, "#ffb8a8", 1.1); });
const fall = () => cache("fall", 90, 100, (c) => { const g = c.createRadialGradient(0, 6, 4, 0, 6, 44); g.addColorStop(0, "rgba(255,30,30,.75)"); g.addColorStop(1, "rgba(255,20,20,0)"); c.fillStyle = g; c.fillRect(-45, -50, 90, 100); c.rotate(PI / 2); for (const [x, a] of [[-26, .25], [-10, .6], [8, 1]]) { c.globalAlpha = a; c.shadowColor = "#ff2a2a"; c.shadowBlur = 8; arm(c, x, 11, 19, 16); c.fillStyle = "#fff"; c.fill(); } });
const gather = () => cache("gather", 112, 92, (c) => { for (const [x, a] of [[-34, .3], [-18, .5], [-2, .75]]) { c.globalAlpha = a; c.shadowColor = "#ff2020"; c.shadowBlur = 9; arm(c, x, 13, 27, 20); c.fillStyle = "#ff4a48"; c.fill(); } c.globalAlpha = 1; arm(c, 14, 12, 32, 23); c.fillStyle = "#ff5a55"; c.fill(); c.fill(); c.shadowBlur = 0; arm(c, 21, 6, 32, 23); c.fillStyle = "#fff"; c.fill(); });
const ball = () => cache("ball", 24, 24, (c) => { c.shadowColor = "#ff2020"; c.shadowBlur = 7; const g = c.createRadialGradient(-2.5, -3, .5, 0, 0, 7.5); g.addColorStop(0, "#ffd0c8"); g.addColorStop(.35, "#e8242c"); g.addColorStop(1, "#5a0410"); c.fillStyle = g; circle(c, 0, 0, 7); c.fill(); });
const spikes = (dir, h) => cache("spike" + dir + h, SPIKE + 4, h, (c) => {
  c.scale(-dir, 1); const w = SPIKE, y0 = -h / 2; c.translate(-w / 2, 0); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "rgba(150,10,20,.95)"); g.addColorStop(1, "rgba(255,50,30,.25)"); c.fillStyle = g; c.fillRect(-2, y0, w + 4, h);
  for (let y = y0; y < h / 2; y += 20) { for (const [d, col] of [[0, "#f4f6ff"], [10, "#8a90ae"]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, y + d); c.lineTo(w - 3, y + 10); c.lineTo(0, y + (d ? 20 : 10)); c.fill(); } c.strokeStyle = "#2a1020"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y); c.lineTo(w - 3, y + 10); c.lineTo(0, y + 20); c.stroke(); }
});

/* 打下去的瞬間：閃光、衝擊波、往外噴的光條。t 是發動後幾秒 */
function burst(c, x, y, r, t, col = "255,140,40", hot = "255,250,220") {
  const d = Math.min(1, t / .75); if (d >= 1) return; c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = `rgba(${d < .18 ? hot : col},${.75 * (1 - d) ** 2})`; circle(c, x, y, r); c.fill(); c.restore();
  const R = r * (.35 + .75 * ease(d)); ring(c, x, y, R, `rgba(${hot},${1 - d})`, 9 * (1 - d) + 1); ring(c, x, y, R * .82, `rgba(${col},${.8 * (1 - d)})`, 5 * (1 - d) + 1);
  c.fillStyle = `rgba(${hot},${.9 * (1 - d)})`; const n = r > 100 ? 18 : 10; for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + r, p = r * (.2 + .8 * ease(d)), q = p + r * .22 * (1 - d), X = Math.cos(a), Y = Math.sin(a), w = 3 * (1 - d) + .3, m = p + (q - p) * .3; c.beginPath(); c.moveTo(x + X * p, y + Y * p); c.lineTo(x + X * m - Y * w, y + Y * m + X * w); c.lineTo(x + X * (q + 4), y + Y * (q + 4)); c.lineTo(x + X * m + Y * w, y + Y * m - X * w); c.closePath(); c.fill(); }
}

function rim(c, x, y, r, T, n) { c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < n; i++) { const q = i / n * PI * 2, f = still ? .4 : (T * 1.4 + i * .618) % 1; put(c, flare("o", "255,190,90"), x + Math.cos(q) * r, y + Math.sin(q) * r - 65 * (.45 + .55 * f), 1 - f, .45 + .55 * f); } c.restore(); }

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
      c.fillStyle = "rgba(255,226,110,.13)"; circle(c, X, Y, SHARE); c.fill(); ring(c, X, Y, SHARE, "rgba(255,214,90,.75)", 2); const q = 1 - beat; ring(c, X, Y, SHARE * (.25 + .75 * q), `rgba(255,244,160,${.8 * q})`, 3);
      for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) { const s = (still ? 0 : -T * 2.6) + k * PI + i * .13; c.strokeStyle = `rgba(255,255,${170 + i * 4},${1 - i / 12})`; c.lineWidth = 7 - i * .5; c.beginPath(); c.arc(X, Y, SHARE, s, s + .16); c.stroke(); }      // 沿著圓圈跑的兩道光
    }
  }
  if (m.k === "spread") for (const u of m.on) { if (!u.alive && !m.over) continue; if (m.over) { burst(c, u.x, u.y, APART, m.t, "255,80,200", "255,230,250"); continue; } put(c, pink(), u.x, u.y, a, 1 + .03 * sin(T * 8)); ring(c, u.x, u.y, APART * (1 - p) + 2, "rgba(255,225,248,.95)", 2); }
  if (m.k === "knock") {
    put(c, spikes(m.dir, Math.round(h)), m.dir < 0 ? x + SPIKE / 2 : x + w - SPIKE / 2, y + h / 2, .75 + .25 * p);
    const rush = m.over ? 640 : 46 + 50 * p, gap = 46, off = still ? 0 : T * rush % gap, A = push(), fade = m.over ? Math.max(0, 1 - m.t / .6) : .6 + .4 * p; c.fillStyle = `rgba(60,40,10,${.2 * fade})`; c.fillRect(x, y, w, h);
    c.strokeStyle = `rgba(255,214,90,${.5 * fade})`; c.lineWidth = 7; c.strokeRect(x + 7, y + 7, w - 14, h - 14); c.strokeStyle = `rgba(255,252,206,${fade})`; c.lineWidth = 2; c.strokeRect(x + 7, y + 7, w - 14, h - 14);
    const n = h > 250 ? 7 : 4; for (let v = 0; v < n; v++) for (let i = -1; i < w / gap + 1; i++) { const X = i * gap + off, s = still ? 1 : .5 + .5 * Math.sin((X / w * 1.5 - T * 1.3) * PI * 2); put(c, A, m.dir > 0 ? x + X : x + w - X, y + h * (v + .5) / n, fade * (.35 + .65 * s), .9, m.dir > 0 ? 0 : PI); }
    if (m.over && m.t < .5) { c.fillStyle = `rgba(230,250,255,${.75 * (1 - m.t / .5)})`; for (let i = 0; i < 16; i++) { const Y = y + h * ((i * .618) % 1), X = x + (w + 200) * ((i * .37 + m.t * 3 * m.dir + 9) % 1) - 100; c.beginPath(); c.moveTo(X, Y); c.lineTo(X - 30 * m.dir, Y - 2.4); c.lineTo(X - 130 * m.dir, Y); c.lineTo(X - 30 * m.dir, Y + 2.4); c.closePath(); c.fill(); } }
  }
  if (m.k === "tower") for (const q of m.towers) {
    const on = inside(m, q, men); if (m.over) { burst(c, q.x, q.y, q.ok ? TOWER * 1.1 : TOWER * 2.6, m.t, q.ok ? "90,200,255" : "255,70,30"); continue; }
    put(c, glyph(on), q.x, q.y, .75 + .25 * p, 1, still ? 0 : T * (on ? 1.3 : .5)); ring(c, q.x, q.y, TOWER * (1 - p) + 3, on ? "rgba(230,248,255,.95)" : "rgba(255,246,210,.95)", 2.5);
  }
  if (m.k === "bust") for (const u of m.on) {
    if (m.over) { burst(c, u.x, u.y, m.share ? SHARE : BUST, m.t, "255,30,30", "255,226,214"); continue; } if (!u.alive) continue;
    if (m.share) { c.fillStyle = "rgba(255,50,50,.14)"; circle(c, u.x, u.y, SHARE); c.fill(); ring(c, u.x, u.y, SHARE, "rgba(255,70,60,.8)", 2); ring(c, u.x, u.y, SHARE * (1 - beat * .7), `rgba(255,190,180,${.8 * (1 - beat)})`, 2.5); }
    else { put(c, doom(), u.x, u.y, a); ring(c, u.x, u.y, BUST * (1 - p) + 2, "rgba(255,226,220,.95)", 2); }
    if (!m.share) { put(c, band(false), u.x, u.y - u.h * .72, 1, 1 + .04 * sin(T * 9)); c.save(); c.translate(u.x, u.y); c.scale(1, .62); put(c, arcs(), 0, 0, 1, 1, still ? 0 : T * 2.2); c.restore(); }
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
  if (m.k === "bust") for (const u of m.on) {
    if (m.over) { const d = Math.min(1, m.t / .4); if (d < 1) { c.save(); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(u.x - 26, 0, u.x + 26, 0); g.addColorStop(0, "rgba(255,30,20,0)"); g.addColorStop(.5, `rgba(255,190,170,${1 - d})`); g.addColorStop(1, "rgba(255,30,20,0)"); c.fillStyle = g; c.fillRect(u.x - 26, u.y - 230, 52, 230); c.restore(); } continue; } if (!u.alive) continue;
    if (m.share) { const A = gather(), d = SHARE + 44 - 26 * ease(beat), f = beat < .15 ? beat / .15 : beat > .85 ? (1 - beat) / .15 : 1; for (let i = 0; i < 4; i++) { const q = i * PI / 2 + PI / 4; put(c, A, u.x + Math.cos(q) * d, u.y + Math.sin(q) * d, still ? 1 : .5 + .5 * f, .8, q + PI); } for (let i = 0; i < 3; i++) { const q = i * PI * 2 / 3 + (still ? 0 : T * 3); put(c, ball(), u.x + Math.cos(q) * 20, u.y - u.h - 24 + Math.sin(q) * 8, 1, 1.05); } }
    else { const Y = u.y - u.h * .72; put(c, band(true), u.x, Y, 1, 1 + .04 * sin(T * 9)); put(c, fall(), u.x, u.y - u.h - 66 + 26 * ease(beat), 1 - beat * .45, 1); }
  }
  if (m.k === "spread" && !m.over) for (const u of m.on) if (u.alive) { put(c, gem(), u.x, u.y - u.h - 26 + 4 * sin(T * 5), 1, 1.1); }
  if (m.k === "tower") for (const q of m.towers) {
    const on = inside(m, q, men); if (m.over) { const d = Math.min(1, m.t / .7); if (q.ok) put(c, beam(true), q.x, q.y - TALL * .75, 1 - d, 1.5); continue; }
    c.save(); c.globalCompositeOperation = "lighter"; put(c, beam(on), q.x, q.y - TALL / 2, .55 + .4 * p + .05 * sin(T * 9)); c.restore();
    const H = 210 * (1 - p) ** .85, S = slab(on), o = orb(on); put(c, o, q.x, q.y - 4, .45 + .5 * p, 1 + .25 * p + .08 * sin(T * 12)); for (let i = 2; i > 0; i--) put(c, S, q.x, q.y - 52 - H - i * 16, .22 - i * .07); put(c, S, q.x, q.y - 52 - H, .96);      // 石柱落地就是發動的時候
  }
  if (m.k === "tether") for (const q of m.pairs) {
    if (!q.a.alive || !q.b.alive) continue; const ax = q.a.x, ay = q.a.y - q.a.h * .5, bx = q.b.x, by = q.b.y - q.b.h * .5, L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L;
    if (q.cut) { q.cutT ??= T; const d = (T - q.cutT) / .6; if (d < 1) for (let i = 0; i < 12; i++) { const s = (i + .5) / 12, side = i % 2 ? 1 : -1; put(c, link("off", "#a8ffd0", "#fff", "#1a4a34"), ax + ux * L * s - uy * side * 34 * d, ay + uy * L * s + ux * side * 34 * d + 50 * d * d, 1 - d, 1, i + d * 7); } continue; }
    if (m.over) { const d = m.t / .5; if (d < 1) { c.strokeStyle = `rgba(255,120,230,${1 - d})`; c.lineWidth = 14 * (1 - d); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); } continue; }
    const far = Math.min(1, Math.hypot(q.a.x - q.b.x, q.a.y - q.b.y) / CUT), hot = far > .8, sag = 8 * (1 - far), shake = hot ? 1.6 * sin(T * 50) : 0;      // 離得近會垂下來冒紅霧，快斷時繃直發白
    c.strokeStyle = far > .62 ? "rgba(200,70,255,.32)" : `rgba(255,40,80,${.62 - .5 * far})`; c.lineWidth = 20 - 14 * far; c.lineCap = "round"; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag * 2, bx, by); c.stroke();
    const n = Math.max(2, Math.round(L / 10)), cv = hot ? link("hot", "#ffe9a0", "#fff", "#7a3a08") : link("on", "#ff8a34", "#ffe0b0", "#6a2008"); for (let i = 0; i <= n; i++) { const s = i / n; put(c, cv, ax + ux * L * s, ay + uy * L * s + sag * 4 * s * (1 - s) + (i % 2 ? shake : -shake), 1, 1 - .18 * far, Math.atan2(uy, ux) + (i % 2 ? .16 : -.16)); }
    for (const [X, s] of [[q.a, -1], [q.b, 1]]) put(c, step(), X.x + ux * s * (30 + 8 * beat), X.y - X.h * .5 + uy * s * (30 + 8 * beat), 1 - beat * .6, .9, Math.atan2(uy * s, ux * s));      // 兩個人各往外走
  }
}
