/* 戰場光球的畫面（只有畫面縮小一半，碰到就吃的距離在 config.js 的 drop.r，沒變）：從天上降落、落地後浮著發光，外圈是剩下的時間，最後 3 秒閃爍。規則在 drops.js */
import { CFG } from "./config.js";
import { DROP } from "./drops.js";
/* 中間的像素圖案：愛心、水滴、閃電 */
const ICON = { hp: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."], mp: ["...#...", "..###..", ".#####.", "#######", "#######", ".#####."], sta: ["...###.", "..###..", ".#####.", "...##..", "..##...", ".##...."] };
const TONE = { hp: ["#7a1430", "#e8405c", "#ff8a9a"], mp: ["#143a80", "#3a86f0", "#8fd0ff"], sta: ["#7a4a08", "#f0a820", "#ffe68a"] }, made = {};
function ball(k) {
  if (made[k]) return made[k]; const n = document.createElement("canvas"), S = 15, x = n.getContext("2d"), [d, m, l] = TONE[k]; n.width = n.height = S;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const r = Math.hypot(i - 7, j - 7); if (r > 7.4) continue; x.fillStyle = r > 6.3 ? d : Math.hypot(i - 5, j - 4) < 4.4 ? l : m; x.fillRect(i, j, 1, 1); }
  x.fillStyle = "#fff"; ICON[k].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === "#") x.fillRect(i + 4, j + 5, 1, 1); })); return (made[k] = n);
}
export function createDropDraw(c, label) {
  const glow = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col + "00"); c.save(); c.globalAlpha *= a; c.globalCompositeOperation = "lighter"; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); };
  return (b, T) => (b.drops || []).map((o) => ({ y: o.y, draw() {
    const D = DROP[o.k], left = o.end - b.time, p = Math.min(1, Math.max(0, (b.time - o.t0) / CFG.drop.fall)), up = (1 - p * p) * 380, y = o.y - 13 - up - (p < 1 ? 0 : Math.sin(T * 3.4 + o.x) * 2), i = ball(o.k), s = 1.2;
    c.save(); c.globalAlpha = left < 3 ? .45 + .55 * Math.abs(Math.sin(T * 7)) : 1;
    c.fillStyle = "rgba(12,16,8,.36)"; c.beginPath(); c.ellipse(o.x, o.y, 7.5 * (.4 + p * .6), 3 * (.4 + p * .6), 0, 0, 7); c.fill();
    c.strokeStyle = D.col; c.lineWidth = 1.5; c.beginPath(); c.ellipse(o.x, o.y, 12, 5.5, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p < 1 ? p : Math.max(0, left / CFG.drop.last))); c.stroke();
    if (p < 1) { const g = c.createLinearGradient(0, y - 45, 0, y); g.addColorStop(0, D.col + "00"); g.addColorStop(1, D.col); c.fillStyle = g; c.fillRect(o.x - 2.5, y - 45, 5, 45); }
    glow(o.x, y, 20, D.col, .6); c.imageSmoothingEnabled = false; c.drawImage(i, Math.round(o.x - i.width * s / 2), Math.round(y - i.height * s / 2), i.width * s, i.height * s);
    if (p >= 1) label(b.me?.foe ? D.dk : D.n, o.x, y - 15, "#ffffff", 11);
    c.restore();
  } }));
}
