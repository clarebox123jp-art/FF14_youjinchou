/* 福袋爭奪戰的畫面：道具球、頭上的炸彈和倒數、無敵光罩、加速殘影、衝撞、招風、爆炸。只畫圖，不影響判定；座標是世界座標 */
import { WAR } from "./war.js";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, TAU = Math.PI * 2;
const LOOK = { fast: ["#fff3a0", "#f0a818", "#8a5200"], shell: ["#e6f6ff", "#3f9be8", "#17477e"], bomb: ["#8a8a98", "#2c2c38", "#0c0c14"] };
let FX = [];
export const clearWar = () => { FX = []; };
export const addWar = (k, d, t) => { FX.push({ k, ...d, t }); if (FX.length > 60) FX.shift(); };
function star(c, x, y, r, r2, n = 5, a0 = -Math.PI / 2) { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, q = i % 2 ? r2 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }
function bolt(c, x, y, s) { c.beginPath(); [[2, -8], [-6, 1], [-1, 1], [-3, 8], [6, -2], [1, -2]].forEach(([a, b]) => c.lineTo(x + a * s, y + b * s)); c.closePath(); }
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
/* 腳下：加速的殘影、炸彈的爆炸範圍 */
export function warFloor(c, S, T) {
  const t = S.b.time;
  for (const u of S.men) {
    const W = u.war; if (!W || !S.war.on(u)) continue;
    if (W.bomb && W.bomb - t < 4) { const k = 1 - (W.bomb - t) / 4, p = calm ? .5 : .5 + .5 * Math.sin(T * (6 + k * 16)); c.save(); c.fillStyle = `rgba(255,60,30,${.1 + .12 * p})`; c.strokeStyle = `rgba(255,90,50,${.5 + .4 * p})`; c.lineWidth = 3; c.setLineDash([14, 9]); c.lineDashOffset = -T * 30; c.beginPath(); c.arc(u.x, u.y, WAR.range, 0, TAU); c.fill(); c.stroke(); c.restore(); }
    if (W.fast > t) { c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = "rgba(255,220,90,.85)"; c.lineWidth = 3; for (let i = 0; i < 3; i++) { const q = calm ? .5 : (T * 2.6 + i / 3) % 1; c.globalAlpha = 1 - q; c.beginPath(); c.ellipse(u.x, u.y, 12 + q * 20, 5 + q * 8, 0, 0, TAU); c.stroke(); } c.restore(); }
  }
  for (const e of FX) if (e.k === "ram") { const k = Math.min(1, (T - e.t) / .45); if (k >= 1) continue; const L = 620 * Math.min(1, k * 2.2); c.save(); c.translate(e.x0, e.y0 - (e.x ? 14 : 0)); c.rotate(Math.atan2(e.y, e.x)); c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, "rgba(255,150,50,0)"); g.addColorStop(1, `rgba(255,190,90,${.55 * (1 - k)})`); c.fillStyle = g; c.fillRect(0, -WAR.lane, L, WAR.lane * 2); c.strokeStyle = `rgba(255,245,200,${1 - k})`; c.lineWidth = 5; for (let i = 0; i < 3; i++) { const x = L - i * 34; if (x < 20) break; c.beginPath(); c.moveTo(x - 24, -WAR.lane); c.quadraticCurveTo(x + 16, 0, x - 24, WAR.lane); c.stroke(); } c.restore(); }
}
/* 身上和頭上：無敵光罩、炸彈和倒數、招風、爆炸 */
export function warOver(c, S, T, label) {
  const t = S.b.time; FX = FX.filter((e) => T - e.t < 1.1);
  for (const u of S.men) {
    const W = u.war; if (!W || !S.war.on(u)) continue; const y = u.y - (u.z || 0);
    if (W.safe > t) { const p = calm ? 1 : 1 + .04 * Math.sin(T * 9), end = W.safe - t < 1.2 && Math.sin(T * 24) > 0; if (!end) { c.save(); const R = u.h * .62 * p, g = c.createRadialGradient(u.x, y - u.h * .45, R * .4, u.x, y - u.h * .45, R); g.addColorStop(0, "rgba(140,210,255,0)"); g.addColorStop(1, "rgba(110,190,255,.5)"); c.fillStyle = g; c.strokeStyle = "#d8f2ff"; c.lineWidth = 2.5; c.beginPath(); c.arc(u.x, y - u.h * .45, R, 0, TAU); c.fill(); c.stroke(); c.restore(); } }
    if (W.bomb) { const n = Math.max(0, W.bomb - t), hot = n < 3 && !calm && Math.sin(T * 20) > 0, Y = y - u.h - 40 - (calm ? 0 : Math.abs(Math.sin(T * 6)) * 4); bomb(c, u.x - 9, Y, 14, T, hot); label(c, String(Math.ceil(n)), u.x + 22, Y + 9, n < 3 ? "#ff6a4a" : "#ffe27a", 24); }
  }
  for (const e of FX) {
    const k = T - e.t;
    if (e.k === "wind") { const q = k / .9; if (q >= 1) continue; const u = e.u; c.save(); c.globalCompositeOperation = "lighter"; c.lineWidth = 4; for (let i = 0; i < 5; i++) { const r = (1 - (q + i / 5) % 1) * 230 + 14, a = T * 7 + i * 1.3; c.strokeStyle = `rgba(150,255,215,${.75 * (1 - q)})`; c.beginPath(); c.ellipse(u.x, u.y - 16, r, r * .5, 0, a, a + 2.1); c.stroke(); } c.restore(); }
    if (e.k === "boom") { const q = k / .7; if (q >= 1) continue; const r = WAR.range * Math.min(1, .25 + q * 1.5); c.save(); c.globalAlpha = 1 - q; const g = c.createRadialGradient(e.x, e.y, 4, e.x, e.y, r); g.addColorStop(0, "#fffbe0"); g.addColorStop(.35, "#ffc23a"); g.addColorStop(.75, "rgba(232,70,20,.8)"); g.addColorStop(1, "rgba(90,20,10,0)"); c.fillStyle = g; c.beginPath(); c.arc(e.x, e.y, r, 0, TAU); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 7 * (1 - q) + 1; c.beginPath(); c.arc(e.x, e.y, r, 0, TAU); c.stroke(); for (let i = 0; i < 14; i++) { const a = i * 2.4, d = r * (.4 + (i * 37 % 60) / 100); c.fillStyle = i % 2 ? "#3a2a24" : "#ff9a3a"; c.beginPath(); c.arc(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d - 60 * q, 9 * (1 - q) + 2, 0, TAU); c.fill(); } c.restore(); }
    if (e.k === "crash") { const q = k / .35; if (q >= 1) continue; const u = e.u; c.save(); c.globalAlpha = 1 - q; c.fillStyle = "#fff2a8"; c.strokeStyle = "#d8481c"; c.lineWidth = 3; star(c, u.x, u.y - u.h * .5, 18 + q * 26, 8 + q * 10, 8); c.fill(); c.stroke(); c.restore(); }
    if (e.k === "block") { const q = k / .4; if (q >= 1) continue; const u = e.u; c.save(); c.globalAlpha = 1 - q; c.strokeStyle = "#e8faff"; c.lineWidth = 6; c.beginPath(); c.arc(u.x, u.y - u.h * .45, u.h * (.6 + q * .5), 0, TAU); c.stroke(); c.restore(); }
  }
}
