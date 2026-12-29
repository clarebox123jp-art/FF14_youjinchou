/* 福袋爭奪戰的畫面：道具球、頭上的炸彈和倒數、無敵光罩、加速和衝撞的殘影、衝撞的電光、招風、爆炸、撞牆。只畫圖，不影響判定；座標是世界座標
   使用者 2026-12-29：「爆炸特效、使用衝擊的玩家要有電光和殘影特效、撞擊牆壁要有畫面震動」 */
import { WAR } from "./war.js";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, TAU = Math.PI * 2;
const LOOK = { fast: ["#fff3a0", "#f0a818", "#8a5200"], shell: ["#e6f6ff", "#3f9be8", "#17477e"], bomb: ["#8a8a98", "#2c2c38", "#0c0c14"] };
const LIFE = { ram: .75, wind: .9, boom: 3.2, crash: .8, block: .4, bag: .45, pass: .4 };
let FX = [], GH = [], quake = 0, qt = 0;
export const clearWar = () => { FX = []; GH = []; quake = 0; };
export const addWar = (k, d, t) => { FX.push({ ...d, k, t, s: Math.random() * 1e3 }); if (FX.length > 70) FX.shift(); };
/* 畫面震動：a 是最大幾個像素，同時好幾次取最大的那次，不會越疊越晃 */
export const shake = (a) => { if (!calm) quake = Math.max(quake, a); };
export function shakeAt(dt) { if (quake < .3) return null; qt += dt; const a = quake; quake *= Math.exp(-7.5 * dt); return [Math.sin(qt * 83) * a, Math.cos(qt * 67) * a * .8]; }
const rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
/* 小人的殘影：畫小人時記下這一格的圖（show.js 的 wade），染成單色的影子留在原地慢慢淡掉 */
const TINT = new Map();
function dyed(s, col) {
  const k = `${s.i.src || s.i.id || (s.i.wid ||= ++wid)}|${s.x}|${s.y}|${col}`; let v = TINT.get(k); if (v) return v; if (TINT.size > 260) TINT.clear();
  v = document.createElement("canvas"); v.width = v.height = 96; const c = v.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(s.i, s.x, s.y, 192, 192, 0, 0, 96, 96); c.globalCompositeOperation = "source-atop"; c.globalAlpha = .72; c.fillStyle = col; c.fillRect(0, 0, 96, 96); TINT.set(k, v); return v;
}
let wid = 0; const BLUE = "#1c8cff";
function ghosts(c, S, T) {
  for (const u of S.men) {
    const W = u.war; if (!W || !u.shot || !S.war.on(u)) continue; const m = u.moving || W.dash || W.fly, col = W.dash || T - (u.ramT ?? -9) < .3 ? BLUE : W.fly ? "#ff4a1c" : W.fast > S.b.time && m ? "#ffae00" : ""; if (!col) continue;
    const g = u.gh, d = g ? Math.abs(g[0] - u.x) + Math.abs(g[1] - u.y) : 99; if (d < 13) continue; u.gh = [u.x, u.y]; GH.push({ s: u.shot, x: u.x, y: u.y - (u.z || 0), col, t: T, len: col === BLUE ? .55 : .32 }); if (GH.length > 150) GH.shift();
  }
  const m = S.b.size; GH = GH.filter((g) => T - g.t < g.len); c.save(); for (const g of GH) { const q = 1 - (T - g.t) / g.len; c.save(); c.globalAlpha = .75 * q; c.translate(g.x, g.y); if (g.s.flip) c.scale(-1, 1); c.drawImage(dyed(g.s, g.col), -48 * m, -91 * m, 96 * m, 96 * m); c.restore(); } c.restore();
}
function star(c, x, y, r, r2, n = 5, a0 = -Math.PI / 2) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, q = i % 2 ? r2 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
function bolt(c, x, y, s) { c.beginPath(); [[2, -8], [-6, 1], [-1, 1], [-3, 8], [6, -2], [1, -2]].forEach(([a, b]) => c.lineTo(x + a * s, y + b * s)); c.closePath(); }
/* 線條的末端都收尖（使用者 2026-12-29）：把折線變成中間粗、兩端尖的多邊形。one：只有尾巴尖 */
function taper(c, P, w, one = 0) {
  const n = P.length - 1, L = [], Q = []; for (let i = 0; i <= n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1, k = i / n, h = w / 2 * (one ? 1 - k : Math.min(1, k * 4, (1 - k) * 4)); L.push([P[i][0] - y / l * h, P[i][1] + x / l * h]); Q.push([P[i][0] + y / l * h, P[i][1] - x / l * h]); }
  c.beginPath(); for (const [x, y] of [...L, ...Q.reverse()]) c.lineTo(x, y); c.closePath(); c.fill();
}
/* 一道閃電：折線加一條細的白芯，每秒換 20 次形狀，旁邊多岔出一兩條短的 */
function zap(c, x1, y1, x2, y2, amp, seed, w, a) {
  const n = Math.max(4, Math.round(Math.hypot(x2 - x1, y2 - y1) / 26)), px = -(y2 - y1), py = x2 - x1, l = Math.hypot(px, py) || 1, P = [[x1, y1]];
  for (let i = 1; i < n; i++) { const k = i / n, j = (rnd(seed + i * 3.7) - .5) * 2 * amp; P.push([x1 + (x2 - x1) * k + px / l * j, y1 + (y2 - y1) * k + py / l * j]); } P.push([x2, y2]);
  const B = []; for (let i = 2; i < n - 1; i += 4) { const [x, y] = P[i], v = rnd(seed + i * 8) < .5 ? -1 : 1, r = amp * (1.4 + rnd(seed + i)); B.push([[x, y], [x + (x2 - x1) / l * r * .7 + px / l * v * r * .7, y + (y2 - y1) / l * r * .7 + py / l * v * r * .7], [x + (x2 - x1) / l * r * 1.7 + px / l * v * r, y + (y2 - y1) / l * r * 1.7 + py / l * v * r]]); }
  c.globalCompositeOperation = "source-over"; for (const [m, col] of [[4.6, `rgba(16,84,235,${.5 * a})`], [2.4, `rgba(64,180,255,${.95 * a})`], [1.1, `rgba(255,255,255,${a})`]]) { c.fillStyle = col; taper(c, P, w * m); for (const b of B) taper(c, b, w * m * .6, 1); }
}
/* 裂痕：主幹越往外越細，每一節都可能再岔開 */
function crack(c, x, y, a, r, w, seed, flat = 1, deep = 0) {
  const P = [[x, y]]; let q = a; for (let i = 1; i <= 4; i++) { q += (rnd(seed + i * 3) - .5) * .9; const [X, Y] = P[i - 1]; P.push([X + Math.cos(q) * r / 4, Y + Math.sin(q) * r / 4 * flat]); if (deep < 2 && i < 4 && rnd(seed + i * 7) < .75) crack(c, P[i][0], P[i][1], q + (rnd(seed + i * 11) < .5 ? -1 : 1) * (.5 + rnd(seed + i * 13) * .6), r * (.62 - i * .09), w * .6, seed + i * 17 + 5, flat, deep + 1); } taper(c, P, w, 1);
}
function bomb(c, x, y, r, T, hot) {
  c.fillStyle = hot ? "#c02418" : "#23232e"; c.strokeStyle = "#0a0a10"; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.ellipse(x - r * .38, y - r * .42, r * .26, r * .17, -.6, 0, TAU); c.fill();
  c.strokeStyle = "#d8b070"; c.lineWidth = 3; c.beginPath(); c.moveTo(x + r * .5, y - r * .85); c.quadraticCurveTo(x + r * .8, y - r * 1.5, x + r * 1.25, y - r * 1.35); c.stroke(); const p = calm ? 1 : .8 + .4 * Math.sin(T * 26); c.fillStyle = "#ffd23a"; star(c, x + r * 1.3, y - r * 1.38, r * .55 * p, r * .2, 6, T * 5); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x + r * 1.3, y - r * 1.38, r * .16, 0, TAU); c.fill();
}
/* 地上的球 */
export function drawOrb(c, o, t, T) {
  const f = t < o.land ? ((o.land - t) / .9) ** 1.5 * 300 : 0, hop = f || calm ? 0 : Math.sin(T * 3 + o.x) * 3, y = o.y - 15 - f - hop, [a, b, d] = LOOK[o.k]; c.fillStyle = "rgba(20,10,0,.35)"; c.beginPath(); c.ellipse(o.x, o.y, 14, 5.5, 0, 0, TAU); c.fill();
  if (!f) { c.save(); c.globalCompositeOperation = "lighter"; const g = c.createRadialGradient(o.x, y, 6, o.x, y, 30); g.addColorStop(0, o.k === "bomb" ? "rgba(255,80,40,.5)" : o.k === "fast" ? "rgba(255,210,70,.55)" : "rgba(110,190,255,.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(o.x - 30, y - 30, 60, 60); c.restore(); }
  if (o.k === "bomb") return bomb(c, o.x, y, 13, T, !calm && Math.sin(T * 9) > .4);
  const g = c.createRadialGradient(o.x - 5, y - 6, 2, o.x, y, 15); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.strokeStyle = d; c.lineWidth = 2.5; c.beginPath(); c.arc(o.x, y, 14, 0, TAU); c.fill(); c.stroke(); c.fillStyle = "#fff"; c.lineWidth = 2; if (o.k === "fast") bolt(c, o.x, y, 1.1); else star(c, o.x, y, 9, 4); c.stroke(); c.fill();
}
/* 火球和煙：先畫好四種顏色的雲團，爆炸時一團一團疊上去 */
let PUFF = null;
const puffs = () => PUFF ||= [["255,255,225", "255,226,110"], ["255,206,70", "255,130,24"], ["240,96,24", "150,30,12"], ["96,84,82", "44,38,42"]].map(([a, b], n) => { const v = document.createElement("canvas"); v.width = v.height = 96; const c = v.getContext("2d"); for (let i = 0; i < 11; i++) { const t = i * 2.4 + n, d = i ? 21 : 0, r = i ? 15 + rnd(i + n * 9) * 10 : 30, x = 48 + Math.cos(t) * d, y = 48 + Math.sin(t) * d, g = c.createRadialGradient(x - r * .25, y - r * .3, 1, x, y, r); g.addColorStop(0, `rgba(${a},.95)`); g.addColorStop(.6, `rgba(${b},.75)`); g.addColorStop(1, `rgba(${b},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } return v; });
/* 爆炸：閃光、火球往上翻、衝擊波貼著地面推到 WAR.range、碎石拋出去、煙散掉、地上留焦痕。衝擊波的最外圈就是真正的範圍 */
function boomFloor(c, e, k) {
  const R = WAR.range, a = Math.min(1, (3.2 - k) / 1.4) * Math.min(1, k * 8); c.save(); const g = c.createRadialGradient(e.x, e.y, 6, e.x, e.y, R * .62); g.addColorStop(0, `rgba(18,10,8,${.72 * a})`); g.addColorStop(.55, `rgba(40,20,12,${.42 * a})`); g.addColorStop(1, "rgba(40,20,12,0)"); c.fillStyle = g; c.beginPath(); c.arc(e.x, e.y, R * .62, 0, TAU); c.fill();
  c.fillStyle = `rgba(20,8,4,${.66 * a})`; for (let i = 0; i < 9; i++) crack(c, e.x, e.y, i / 9 * TAU + rnd(e.s + i) * .5, R * (.42 + rnd(e.s + i * 7) * .3), 8, e.s + i * 29, .85);
  if (k < 1.3) { c.globalCompositeOperation = "lighter"; const q = 1 - k / 1.3, h = c.createRadialGradient(e.x, e.y, 4, e.x, e.y, R * 1.15); h.addColorStop(0, `rgba(255,170,60,${.7 * q})`); h.addColorStop(1, "rgba(255,90,20,0)"); c.fillStyle = h; c.beginPath(); c.arc(e.x, e.y, R * 1.15, 0, TAU); c.fill(); } c.restore();
}
function boomOver(c, e, k) {
  const R = WAR.range, P = puffs(), out = (x) => 1 - (1 - Math.min(1, x)) ** 3; c.save();
  if (k < .55) { const q = out(k / .4), a = 1 - k / .55; c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = `rgba(255,236,190,${a})`; c.lineWidth = 16 * a + 2; c.beginPath(); c.arc(e.x, e.y, R * q, 0, TAU); c.stroke(); c.strokeStyle = `rgba(255,140,50,${.7 * a})`; c.lineWidth = 30 * a; c.beginPath(); c.arc(e.x, e.y, R * q * .86, 0, TAU); c.stroke(); c.restore(); }
  for (let i = 0; i < 34; i++) {      // 外圈先噴、裡面往上翻
    const r0 = rnd(e.s + i), t = i * 2.399, late = rnd(e.s + i * 3) * .16, z = k - late, len = .75 + rnd(e.s + i * 5) * .75; if (z < 0 || z > len) continue; const q = z / len, d = (i < 18 ? .28 + r0 * .5 : r0 * .24) * R * out(z / .42), up = (i < 18 ? 16 : 80 + r0 * 60) * out(z / 1.1), s = (46 + rnd(e.s + i * 11) * 54) * (.45 + .8 * out(z / .5)), n = q < .16 ? 0 : q < .36 ? 1 : q < .56 ? 2 : 3;
    c.globalAlpha = (n === 3 ? .62 : .95) * Math.min(1, (1 - q) * 2.2); c.save(); c.translate(e.x + Math.cos(t) * d, e.y + Math.sin(t) * d * .72 - up); c.rotate(t + z * .8); c.drawImage(P[n], -s / 2, -s / 2, s, s); c.restore();
  }
  c.globalAlpha = 1; for (let i = 0; i < 22; i++) {      // 碎石和火星，拋物線
    const t = rnd(e.s + i * 13) * TAU, v = R * (.5 + rnd(e.s + i * 17) * .95), len = .55 + rnd(e.s + i * 19) * .5; if (k > len) continue; const q = k / len, x = e.x + Math.cos(t) * v * q, y = e.y + Math.sin(t) * v * q * .75 - (90 + 90 * rnd(e.s + i)) * 4 * q * (1 - q) * .55; if (i % 2) { c.fillStyle = "#33241e"; c.save(); c.translate(x, y); c.rotate(q * 9 + i); const w = 5 + rnd(i) * 7; c.fillRect(-w / 2, -w / 2, w, w * .8); c.restore(); } else { c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = `rgba(255,190,70,${1 - q})`; taper(c, [[x, y], [x - Math.cos(t) * 13 * (1 - q), y - Math.sin(t) * 10 * (1 - q) + 3], [x - Math.cos(t) * 26 * (1 - q), y - Math.sin(t) * 19 * (1 - q) + 6]], 6, 1); c.restore(); }
  }
  if (k < .16) { const a = 1 - k / .16; c.globalCompositeOperation = "lighter"; const g = c.createRadialGradient(e.x, e.y - 10, 2, e.x, e.y - 10, R * .95); g.addColorStop(0, `rgba(255,255,240,${a * (calm ? .4 : 1)})`); g.addColorStop(1, "rgba(255,220,140,0)"); c.fillStyle = g; c.beginPath(); c.arc(e.x, e.y - 10, R * .95, 0, TAU); c.fill(); } c.restore();
}
/* 腳下：殘影、加速的光圈、炸彈的爆炸範圍、衝撞的電軌、焦痕 */
export function warFloor(c, S, T) {
  const t = S.b.time; FX = FX.filter((e) => T - e.t < LIFE[e.k]);
  for (const e of FX) if (e.k === "boom") boomFloor(c, e, T - e.t);
  for (const u of S.men) {
    const W = u.war; if (!W || !S.war.on(u)) continue;
    if (W.bomb && W.bomb - t < 4) { const k = 1 - (W.bomb - t) / 4, p = calm ? .5 : .5 + .5 * Math.sin(T * (6 + k * 16)); c.save(); c.fillStyle = `rgba(255,60,30,${.1 + .12 * p})`; c.strokeStyle = `rgba(255,90,50,${.5 + .4 * p})`; c.lineWidth = 3; c.setLineDash([14, 9]); c.lineDashOffset = -T * 30; c.beginPath(); c.arc(u.x, u.y, WAR.range, 0, TAU); c.fill(); c.stroke(); c.restore(); }
    if (W.fast > t) { c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = "rgba(255,220,90,.85)"; c.lineWidth = 3; for (let i = 0; i < 3; i++) { const q = calm ? .5 : (T * 2.6 + i / 3) % 1; c.globalAlpha = 1 - q; c.beginPath(); c.ellipse(u.x, u.y, 12 + q * 20, 5 + q * 8, 0, 0, TAU); c.stroke(); } c.restore(); }
  }
  for (const e of FX) if (e.k === "ram") {      // 電軌：到場邊為止
    const k = (T - e.t) / .55; if (k >= 1) continue; const Q = S.Q[e.u.side1], end = !Q ? 500 : e.x ? (e.x > 0 ? Q[0] + Q[2] - e.x0 : e.x0 - Q[0]) : e.y > 0 ? Q[1] + Q[3] - e.y0 : e.y0 - Q[1], L = Math.max(30, end) * Math.min(1, k * 3.4), a = 1 - k, seed = calm ? e.s : e.s + Math.floor(T * 20) * 31;
    c.save(); c.translate(e.x0, e.y0 - (e.x ? 14 : 0)); c.rotate(Math.atan2(e.y, e.x)); const g = c.createLinearGradient(0, -WAR.lane, 0, WAR.lane); g.addColorStop(0, "rgba(40,130,255,0)"); g.addColorStop(.5, `rgba(40,140,255,${.4 * a})`); g.addColorStop(1, "rgba(40,130,255,0)"); c.fillStyle = g; c.fillRect(0, -WAR.lane, L, WAR.lane * 2);
    for (let i = 0; i < 3; i++) zap(c, 0, 0, L, (i - 1) * WAR.lane * .5, 17, seed + i * 50, 3 - i * .5, a); c.fillStyle = `rgba(86,190,255,${a})`; for (let i = 0; i < 3; i++) { const x = L - i * 34; if (x < 20) break; taper(c, Array.from({ length: 13 }, (_, n) => { const v = n / 6 - 1; return [x + 8 - 32 * v * v, WAR.lane * v]; }), 9); } c.restore();
  }
  ghosts(c, S, T);
}
/* 身上和頭上：無敵光罩、炸彈和倒數、電光、招風、爆炸、撞牆 */
export function warOver(c, S, T, label) {
  const t = S.b.time;
  for (const u of S.men) {
    const W = u.war; if (!W || !S.war.on(u)) continue; const y = u.y - (u.z || 0);
    if (W.safe > t) { const p = calm ? 1 : 1 + .04 * Math.sin(T * 9), end = W.safe - t < 1.2 && Math.sin(T * 24) > 0; if (!end) { c.save(); const R = u.h * .62 * p, g = c.createRadialGradient(u.x, y - u.h * .45, R * .4, u.x, y - u.h * .45, R); g.addColorStop(0, "rgba(140,210,255,0)"); g.addColorStop(1, "rgba(110,190,255,.5)"); c.fillStyle = g; c.strokeStyle = "#d8f2ff"; c.lineWidth = 2.5; c.beginPath(); c.arc(u.x, y - u.h * .45, R, 0, TAU); c.fill(); c.stroke(); c.restore(); } }
    if (W.bomb) { const n = Math.max(0, W.bomb - t), hot = n < 3 && !calm && Math.sin(T * 20) > 0, Y = y - u.h - 40 - (calm ? 0 : Math.abs(Math.sin(T * 6)) * 4); bomb(c, u.x - 9, Y, 14, T, hot); label(c, String(Math.ceil(n)), u.x + 22, Y + 9, n < 3 ? "#ff6a4a" : "#ffe27a", 24); }
  }
  for (const e of FX) {
    const k = T - e.t;
    if (e.k === "ram") {      // 身上的電光：貼著身體亂竄，最前面一圈衝擊的白光
      const u = e.u, a = 1 - k / .75, seed = calm ? e.s : e.s + Math.floor(T * 20) * 17, Y = u.y - (u.z || 0) - u.h * .45; c.save(); const g = c.createRadialGradient(u.x, Y, 4, u.x, Y, u.h * .95); g.addColorStop(0, `rgba(70,170,255,${.6 * a})`); g.addColorStop(1, "rgba(60,150,255,0)"); c.fillStyle = g; c.beginPath(); c.arc(u.x, Y, u.h * .95, 0, TAU); c.fill();
      for (let i = 0; i < 6; i++) { const q = rnd(seed + i) * TAU, q2 = q + 1 + rnd(seed + i * 5) * 1.4, r = u.h * (.4 + rnd(seed + i * 9) * .4); zap(c, u.x + Math.cos(q) * r * .7, Y + Math.sin(q) * r, u.x + Math.cos(q2) * r * .8, Y + Math.sin(q2) * r, 9, seed + i * 40, 1.7, a); } if (k < .3) { const b = 1 - k / .3, x = u.x + e.x * 26, y = Y + e.y * 26; c.strokeStyle = `rgba(230,248,255,${b})`; c.lineWidth = 6 * b + 1; c.beginPath(); c.ellipse(x, y, e.x ? 9 + k * 40 : 30 + k * 60, e.x ? 34 + k * 60 : 9 + k * 40, 0, 0, TAU); c.stroke(); } c.restore();
    }
    if (e.k === "wind") { const q = k / .9, u = e.u; c.save(); c.globalCompositeOperation = "lighter"; c.lineWidth = 4; for (let i = 0; i < 5; i++) { const r = (1 - (q + i / 5) % 1) * 230 + 14, a = T * 7 + i * 1.3; c.fillStyle = `rgba(150,255,215,${.8 * (1 - q)})`; taper(c, Array.from({ length: 15 }, (_, n) => { const v = a + n * .16; return [u.x + Math.cos(v) * r, u.y - 16 + Math.sin(v) * r * .5]; }), 8); } c.restore(); }
    if (e.k === "boom" && k < 1.7) boomOver(c, e, k);
    if (e.k === "crash") {      // 撞牆：撞擊星芒、牆上裂痕、灰塵往回彈
      const q = k / .8, u = e.u, X = e.X + e.x * 14, Y = e.Y - (e.x ? u.h * .45 : e.y > 0 ? 0 : u.h * .6), a = 1 - q; c.save(); c.fillStyle = `rgba(30,16,10,${.85 * a})`; for (let i = 0; i < 6; i++) crack(c, X, Y, i / 6 * TAU + rnd(e.s + i), 26 + rnd(e.s + i * 3) * 24, 5, e.s + i * 23);
      if (k < .28) { const b = 1 - k / .28; c.globalAlpha = b; c.fillStyle = "#fff6c0"; c.strokeStyle = "#e0521c"; c.lineWidth = 4; star(c, X, Y, 26 + k * 130, 10 + k * 40, 9, e.s); c.fill(); c.stroke(); } const P = puffs()[3]; for (let i = 0; i < 7; i++) { const s = 16 + 26 * q + rnd(e.s + i) * 10; c.globalAlpha = .5 * a; c.drawImage(P, X - e.x * (10 + 44 * q * rnd(e.s + i * 7)) + (rnd(e.s + i * 2) - .5) * (e.x ? 20 : 80 * q + 20) - s / 2, Y - e.y * (8 + 40 * q * rnd(i)) + (rnd(e.s + i * 5) - .5) * (e.x ? 70 * q + 30 : 16) - s / 2, s, s); } c.restore();
    }
    if (e.k === "block") { const q = k / .4, u = e.u; c.save(); c.globalAlpha = 1 - q; c.strokeStyle = "#e8faff"; c.lineWidth = 6; c.beginPath(); c.arc(u.x, u.y - u.h * .45, u.h * (.6 + q * .5), 0, TAU); c.stroke(); c.restore(); }
    if (e.k === "pass") { const q = k / .4, a = e.u, b = e.w; c.save(); c.globalCompositeOperation = "lighter"; zap(c, a.x, a.y - a.h * .8, b.x, b.y - b.h * .8, 10, e.s + Math.floor(T * 20), 2.5, 1 - q); c.restore(); }
    if (e.k === "bag") { const q = k / .45; c.save(); c.globalAlpha = 1 - q; c.fillStyle = e.gold ? "#fff3a0" : "#ffd45a"; for (let i = 0; i < 7; i++) { const t = i / 7 * TAU, r = 8 + 24 * q; star(c, e.x + Math.cos(t) * r, e.y - 14 + Math.sin(t) * r * .8 - 12 * q, 4.5 * (1 - q) + 1, 1.6, 4, 0); c.fill(); } c.restore(); }
  }
}
