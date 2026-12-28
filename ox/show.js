/* 舞台上另外畫的東西（battle/view.js 的 b.show）：O、X 地板的光、人數、竹柵欄、福袋、頭上的話和加分。座標是世界座標 */
import { FENCE, FENCEY, QUAD } from "./round.js";
import { APART, MECH, SHARE, SPIKE, TOWER } from "./mech.js";
const TINT = { O: ["255,120,100", "#ffc8bc"], X: ["110,170,255", "#c4dcff"], A: ["255,120,100", "#ffc8bc"], B: ["110,170,255", "#c4dcff"], C: ["110,230,150", "#c4f4d4"], D: ["220,140,255", "#ecd0ff"] };
const FONT = '"Noto Sans TC","Microsoft JhengHei",sans-serif', still = matchMedia("(prefers-reduced-motion: reduce)").matches;
/* 像素圖：一個字一格 */
const art = (rows, col, k = 2) => { const cv = document.createElement("canvas"); cv.width = rows[0].length * k; cv.height = rows.length * k; const c = cv.getContext("2d"); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (col[ch]) { c.fillStyle = col[ch]; c.fillRect(x * k, y * k, k, k); } })); return cv; };
let BAG = null, POLE = null, GOLD = null;
const gold = () => GOLD ||= art(["......kk......", ".....kYYk.....", "....kYWWYk....", "k...kYWYYk...k", "kk.kYYYYYYk.kk", "kYkkYYYYYYkkYk", "kYYYkkkkkkYYYk", ".kYWWYYYYYYyk.", "..kYYYYYYYyk..", "...kyyyyyyk...", "....kkkkkk...."], { k: "#7a4a08", Y: "#ffd23a", W: "#fff6c0", y: "#d8941a" });
const bag = () => BAG ||= art(["....yy.yy....", "...yYYyYYy...", "....yYYYy....", ".....rrr.....", "....RRRRR....", "...rRRRRRr...", "..rRRwwwRRr..", ".rRRwRRRwRRr.", ".rRRRwwwRRRr.", ".rRRwRRRwRRr.", ".rRRRwwwRRRd.", "..rRRRRRRRd..", "...ddddddd..."], { y: "#8a5a10", Y: "#ffd45a", r: "#8c1c1c", R: "#d8362e", d: "#6a1214", w: "#ffe9a8" });
const pole = () => POLE ||= art(["..kkkk..", ".kLGGgk.", ".kLGGgk.", ".kLGGgk.", ".kLGGgk.", ".kDDDDk.", ".kLGGgk.", ".kLGGgk.", ".kRRRrk.", ".kRRRrk.", ".kLGGgk.", ".kLGGgk.", ".kLGGgk.", ".kDDDDk.", ".kLGGgk.", ".kLGGgk.", ".kRRRrk.", ".kRRRrk.", ".kLGGgk.", ".kLGGgk.", ".kDDDDk.", ".kLGGgk.", ".kLGGgk.", ".kLGGgk.", "..kkkk.."], { k: "#1c2410", L: "#d8e88a", G: "#9cbc4a", g: "#6a8a30", D: "#55702a", R: "#d83a30", r: "#8a1c1c" });

export function createShow(names) {
  let R = null, talk = new Map(), pops = [], up = 0, T = 0, sparks = [];
  const label = (c, t, x, y, col, size, line = "rgba(20,12,8,.88)") => { c.font = `900 ${size}px ${FONT}`; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = Math.max(3, size * .2); c.strokeStyle = line; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
  const count = (z) => R.men.filter((u) => !u.deck && R.side(u) === z).length;
  function glow(c, z, k) {
    const [x, y, w, h] = R.Q[z], p = still ? .7 : .5 + .5 * Math.sin(T * 4), cx = x + w / 2, cy = y + h / 2; c.save(); c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(cx, cy, 10, cx, cy, w * .62); g.addColorStop(0, `rgba(255,232,120,${(.34 + .2 * p) * k})`); g.addColorStop(1, `rgba(255,190,60,${.1 * k})`); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.beginPath(); c.rect(x, y, w, h); c.clip(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + (still ? 0 : T * .25); c.fillStyle = `rgba(255,240,170,${.09 * k})`; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 700, cy + Math.sin(a) * 700); c.lineTo(cx + Math.cos(a + .2) * 700, cy + Math.sin(a + .2) * 700); c.fill(); }
    c.restore(); c.strokeStyle = `rgba(255,226,120,${.6 + .4 * p})`; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, w - 6, h - 6);
  }
  return {
    wide: true, bars: false, floor: "stone", all: true, bind(r) { R = r; this.wide = true; this.bars = false; up = 0; sparks = []; }, hush() { talk.clear(); pops = []; },
    name(u) { return u === R?.b.me || this.all || u.talking > T; },
    say(u, text) { if (u) { u.talking = T + 5; talk.set(u.name + u.no, { no: u.no, text, t: T }); } }, pop(u, text, col = "#ffe27a", size = 22) { pops.push({ u, text, col, size, t: T }); },
    ground(c, t, dt) {
      CTX = c; T += dt; if (!R) return; const ph = R.ph, a = R.ans; up += ((R.b.fence ? 1 : 0) - up) * Math.min(1, dt * 9);
      if (a && ph !== "done") { glow(c, a, ph === "show" ? Math.min(1, R.t * 3) : ph === "fight" ? .55 : .8); for (const z of Object.keys(R.Q)) { if (z === a) continue; const [x, y, w, h] = R.Q[z]; c.fillStyle = ph === "fight" ? "rgba(120,10,20,.16)" : "rgba(20,8,20,.34)"; c.fillRect(x, y, w, h); c.strokeStyle = "rgba(230,60,50,.8)"; c.lineWidth = 4; c.strokeRect(x + 2, y + 2, w - 4, h - 4); } }
      const host = R.men.find((u) => u.deck); if (host) { const g = c.createRadialGradient(host.x, host.y, 4, host.x, host.y, 66); g.addColorStop(0, "rgba(255,240,170,.6)"); g.addColorStop(1, "rgba(255,220,120,0)"); c.save(); c.translate(0, host.y * .62); c.scale(1, .38); c.fillStyle = g; c.fillRect(host.x - 70, host.y - 70, 140, 140); c.restore(); }      // 主辦人腳下的聚光燈
      if (ph === "fight") for (const k of R.packs) if (k.mech?.cur) mech(c, k, k.mech.cur);
      if (!a && (ph === "count" || ph === "read" || ph === "wait")) { const me = R.b.watch || R.b.me.deck ? null : R.side(R.b.me); for (const z of Object.keys(R.Q)) { const [x, y, w, h] = R.Q[z]; if (z === me) { c.fillStyle = `rgba(${TINT[z][0]},.15)`; c.fillRect(x, y, w, h); } label(c, `${count(z)} 人`, x + w / 2, y + h - 10, TINT[z][1], 24); } }
    },
    things() {
      if (!R) return []; const L = [];
      if (up > .02) for (let y = 290; y <= 676; y += 15) L.push({ y: y - 2, draw: null, k: y }); if (up > .02 && R.Q === QUAD) L.push({ y: FENCEY[1], bar: 1 });
      for (const o of R.bags) L.push({ y: o.y, o });
      return L.map((q) => ({ y: q.y, draw: q.o ? () => drawBag(q.o) : q.bar ? drawBar : () => { const c = CTX, i = pole(), h = i.height * up; for (const x of [FENCE[0] + 10, FENCE[1] - 10]) { c.fillStyle = "rgba(10,14,6,.3)"; c.fillRect(x - 8, q.k - 3, 18, 5); c.drawImage(i, 0, 0, i.width, h, x - i.width / 2, q.k - h, i.width, h); } } }));
    },
    top(c, t, dt) {
      if (!R) return;
      const host = R.men.find((u) => u.deck); if (host && !talk.has(host.name + host.no)) { const y = host.y - (host.z || 0) - host.h - 34; c.fillStyle = "#7a1f1a"; c.strokeStyle = "#ffd98a"; c.lineWidth = 2; c.beginPath(); c.roundRect(host.x - 27, y - 14, 54, 19, 4); c.fill(); c.stroke(); label(c, "主辦人", host.x, y, "#ffe9b0", 13); }
      for (const [k, s] of talk) { const u = R.men[s.no], d = T - s.t; if (d > 5 || !u) { talk.delete(k); continue; } bubble(c, s.text, u.x, u.y - (u.z || 0) - u.h - 22, Math.min(1, (5 - d) * 3, d * 8)); }
      for (const p of pops) { const d = T - p.t; c.globalAlpha = Math.max(0, Math.min(1, (1.8 - d) * 2)); label(c, p.text, p.u.x, p.u.y - p.u.h - 20 - 34 * Math.min(1, d * 2), p.col, p.size * (d < .12 ? 1.4 : 1)); } c.globalAlpha = 1; pops = pops.filter((p) => T - p.t < 1.8);
      if (R.ans && R.ph === "show" && !still) for (let i = 0; i < 2; i++) { const [x, y, w, h] = R.Q[R.ans]; sparks.push({ x: x + Math.random() * w, y: y + h * Math.random(), v: 40 + Math.random() * 70, t: 0, c: ["#ffe27a", "#fff6cf", "#ffb84a"][i % 3] }); }
      if (R.ph === "fight") for (const k of R.packs) if (k.mech?.cur) marks(c, k, k.mech.cur);
      for (const s of sparks) { s.t += dt; c.globalAlpha = Math.max(0, 1 - s.t / 1.2); c.fillStyle = s.c; c.fillRect(s.x, s.y - s.v * s.t, 4, 4); } c.globalAlpha = 1; sparks = sparks.filter((s) => s.t < 1.2);
    },
  };
  /* ---- 副本機制 ---- 橘色是會打到的地方，藍綠色是要去的地方；越接近發動，顏色越深 */
  function mech(c, k, m) {
    const [x, y, w, h] = R.Q[k.z], p = m.over ? 1 : m.t / m.end, a = m.over ? Math.max(0, .6 - m.t * .7) : .16 + .26 * p, blink = still || m.over ? 1 : p > .75 ? .65 + .35 * Math.sin(T * 22) : 1; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    const bad = `rgba(255,${m.over ? 80 : 130},40,${a * blink})`, edge = "rgba(255,196,90,.95)", ring = (X, Y, r, col, lw = 3) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(X, Y, r, 0, 7); c.stroke(); }, disc = (X, Y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); };
    if (m.k === "iron") { disc(m.x, m.y, m.r, bad); ring(m.x, m.y, m.r, edge, 4); if (!m.over) ring(m.x, m.y, m.r * p, "rgba(255,230,160,.6)", 2); }
    if (m.k === "donut") { c.fillStyle = bad; c.beginPath(); c.rect(x, y, w, h); c.arc(m.x, m.y, m.r, 0, 7, true); c.fill("evenodd"); disc(m.x, m.y, m.r, "rgba(80,230,210,.2)"); ring(m.x, m.y, m.r, "rgba(140,255,235,.95)", 4); }
    if (m.k === "stack") { disc(m.on.x, m.on.y, SHARE, m.over ? bad : `rgba(80,230,210,${.18 + .2 * p})`); ring(m.on.x, m.on.y, SHARE, "rgba(140,255,235,.95)", 4); }
    if (m.k === "spread") for (const u of m.on) if (u.alive) { disc(u.x, u.y, APART, bad); ring(u.x, u.y, APART, edge, 2.5); }
    if (m.k === "knock") {
      const X = m.dir < 0 ? x : x + w - SPIKE; c.fillStyle = `rgba(230,40,40,${.35 + .3 * p})`; c.fillRect(X, y, SPIKE, h); c.fillStyle = "#ffd0c0"; for (let i = y; i < y + h; i += 18) { c.beginPath(); if (m.dir < 0) { c.moveTo(X, i); c.lineTo(X + SPIKE - 4, i + 9); c.lineTo(X, i + 18); } else { c.moveTo(X + SPIKE, i); c.lineTo(X + 4, i + 9); c.lineTo(X + SPIKE, i + 18); } c.fill(); }
      const go = still ? 0 : T * 90 % 80; c.strokeStyle = `rgba(150,220,255,${.35 + .45 * p})`; c.lineWidth = 7; c.lineJoin = "round"; for (let i = -1; i < w / 80 + 1; i++) for (const q of h > 250 ? [.2, .5, .8] : [.3, .7]) { const X0 = m.dir > 0 ? x + i * 80 + go : x + w - i * 80 - go, Y0 = y + h * q; c.beginPath(); c.moveTo(X0 - 10 * m.dir, Y0 - 13); c.lineTo(X0 + 4 * m.dir, Y0); c.lineTo(X0 - 10 * m.dir, Y0 + 13); c.stroke(); }
    }
    if (m.k === "tower") for (const q of m.towers) { const on = m.over ? q.ok : R.men.some((u) => u.alive && !u.safe && (u.x - q.x) ** 2 + (u.y - q.y) ** 2 <= TOWER ** 2), col = on ? "120,255,160" : m.over ? "255,80,60" : "110,190,255"; const g = c.createLinearGradient(0, q.y - 120, 0, q.y); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${.25 + .3 * p})`); c.fillStyle = g; c.fillRect(q.x - TOWER * .8, q.y - 120, TOWER * 1.6, 120); disc(q.x, q.y, TOWER, `rgba(${col},.28)`); ring(q.x, q.y, TOWER, `rgba(${col},.95)`, 4); }
    c.restore();
  }
  function marks(c, k, m) {
    const [x, y, w] = R.Q[k.z], p = Math.min(1, m.t / m.end), bob = still ? 0 : Math.sin(T * 7) * 3;
    if (m.k === "tether") for (const q of m.pairs) if (q.a.alive && q.b.alive && !(q.cut && m.over)) { c.save(); c.globalAlpha = q.cut ? .25 : 1; c.lineCap = "round"; for (const [lw, col] of [[7, "rgba(40,10,60,.6)"], [4, q.cut ? "#9fe8a0" : "#e07aff"], [1.5, "#fff"]]) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.moveTo(q.a.x, q.a.y - q.a.h * .5); c.lineTo(q.b.x, q.b.y - q.b.h * .5); c.stroke(); } c.restore(); }
    if (m.over) return;
    const arrow = (X, Y, col, n) => { c.fillStyle = col; c.strokeStyle = "rgba(20,12,8,.9)"; c.lineWidth = 2; for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(X - 10, Y - 12 - i * 9); c.lineTo(X + 10, Y - 12 - i * 9); c.lineTo(X, Y - 1 - i * 9); c.closePath(); c.stroke(); c.fill(); } };
    if (m.k === "stack" && m.on.alive) { const Y = m.on.y - m.on.h - 16 + bob, n = R.men.filter((u) => u.alive && !u.safe && (u.x - m.on.x) ** 2 + (u.y - m.on.y) ** 2 <= SHARE ** 2).length; arrow(m.on.x, Y, "#7affe0", 3); label(c, `${n} / ${m.need} 人`, m.on.x, m.on.y + 24, n >= m.need ? "#a8ffb0" : "#fff", 15); }
    if (m.k === "spread") for (const u of m.on) if (u.alive) arrow(u.x, u.y - u.h - 14 + bob, "#ffb04a", 1);
    if (R.men.length < 1) return; const X = x + w / 2, Y = y + 24, W = 190; c.fillStyle = "rgba(20,10,8,.82)"; c.fillRect(X - W / 2 - 3, Y - 3, W + 6, 13); c.fillStyle = "#4a1c14"; c.fillRect(X - W / 2, Y, W, 7); c.fillStyle = p > .75 ? "#ff6a4a" : "#ffb84a"; c.fillRect(X - W / 2, Y, W * p, 7); label(c, MECH[m.k].n, X, Y - 7, "#fff0c0", 19);
  }
  /* 四選一的橫柵欄：矮一點，才不會擋住上面兩區的人 */
  function drawBar() { const c = CTX, i = pole(), h = Math.round(i.height * .62 * up); c.fillStyle = "rgba(10,14,6,.3)"; for (const [a, b] of [[96, FENCE[0]], [FENCE[1], 1296]]) { c.fillRect(a, FENCEY[1] - 4, b - a, 5); for (let x = a + 6; x < b; x += 15) c.drawImage(i, 0, 0, i.width, h, x - i.width / 2, FENCEY[1] - h, i.width, h); } }
  function drawBag(o) { const c = CTX, i = o.gold ? gold() : bag(), t = R.b.time, f = t < o.land ? ((o.land - t) / .9) ** 1.5 * 300 : 0, hop = f || still ? 0 : Math.abs(Math.sin(t * 5 + o.x)) * 4; if (o.end - t < 2 && Math.floor(t * 8) % 2) return; c.fillStyle = "rgba(20,10,0,.3)"; c.beginPath(); c.ellipse(o.x, o.y, 11, 4.5, 0, 0, 7); c.fill(); c.imageSmoothingEnabled = false; c.drawImage(i, o.x - i.width / 2, o.y - i.height - f - hop); }
  function bubble(c, text, x, y, a) {
    const s = 12; c.font = `700 ${s}px ${FONT}`; const max = 11, rows = []; for (let i = 0; i < text.length && rows.length < 3; i += max) rows.push(text.slice(i, i + max)); const w = Math.max(...rows.map((r) => c.measureText(r).width)) + 14, h = rows.length * 16 + 8, X = x - w / 2, Y = y - h;
    c.globalAlpha = a; c.fillStyle = "#fffaf0"; c.strokeStyle = "#4a3420"; c.lineWidth = 2; c.beginPath(); c.roundRect(X, Y, w, h, 6); c.moveTo(x - 5, Y + h); c.lineTo(x, Y + h + 7); c.lineTo(x + 5, Y + h); c.fill(); c.stroke(); c.fillStyle = "#fffaf0"; c.fillRect(x - 4, Y + h - 2, 8, 3); c.fillStyle = "#2c2017"; c.textAlign = "center"; rows.forEach((r, i) => c.fillText(r, x, Y + 17 + i * 16)); c.globalAlpha = 1;
  }
}
let CTX = null;
