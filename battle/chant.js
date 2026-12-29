/* 詠唱特效：頭頂符文光環、腳下魔法陣、屬性粒子、唸完時的光束和衝擊波，還有蓄力圈。
   由小英雄迷宮的詠唱系統改寫：符文改用小圖，發光先畫好再重複使用，手機才不會變慢。
   三個等級：1 小法術、2 中法術、3 終極法術（多一圈符文、大五芒星、畫面變暗）。 */
import { chantBeat, drone, chantDone, chantBreak, spark, play } from "./sound.js";

export const CHANT_COL = { fire: ["255,120,40", "255,215,90"], water: ["70,160,255", "190,235,255"], ice: ["150,220,255", "235,250,255"], wind: ["90,220,160", "225,255,240"], thunder: ["255,225,60", "255,255,210"], earth: ["200,140,70", "240,210,150"], grass: ["90,200,80", "210,255,160"], light: ["255,215,110", "255,250,225"], dark: ["160,80,240", "235,200,255"] };
const colOf = (el) => CHANT_COL[el] || CHANT_COL.light;
const FONT = '"Noto Sans TC","Microsoft JhengHei",sans-serif', TAU = Math.PI * 2, RUNES = 24, G = 48;
const rand = Math.random;

const runes = new Image(); runes.src = "battle/fx/runes.webp";
/* 符文圖上色：第 0 列暗、第 1 列亮（含光暈）、第 2 列白，每種屬性只畫一次 */
const inks = {};
function ink(el) {
  if (inks[el]) return inks[el];
  if (!runes.naturalWidth) return null;
  const C = colOf(el), cv = document.createElement("canvas"); cv.width = G * RUNES; cv.height = G * 3;
  const tint = (col, blur) => { const t = document.createElement("canvas"); t.width = cv.width; t.height = G; const x = t.getContext("2d"); x.drawImage(runes, 0, -4); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, t.width, G); return [t, blur]; };
  const x = cv.getContext("2d"), put = ([t, blur], row) => { for (let i = 0; i < RUNES; i++) { x.save(); x.beginPath(); x.rect(i * G, row * G, G, G); x.clip(); if (blur) { x.shadowColor = `rgba(${C[0]},1)`; x.shadowBlur = blur; x.drawImage(t, i * G, 0, G, G, i * G + 6, row * G + 6, G - 12, G - 12); x.shadowBlur = 0; } x.drawImage(t, i * G, 0, G, G, i * G + 6, row * G + 6, G - 12, G - 12); x.restore(); } };
  put(tint("rgba(40,30,64,.95)"), 0); put(tint(`rgb(${C[1]})`, 12), 1); put(tint("#fff", 14), 2);
  return (inks[el] = cv);
}
/* 發光的小圓點，同一種顏色只畫一次 */
const dots = {};
function dot(col) {
  return (dots[col] ||= (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 32; const x = cv.getContext("2d"), g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, `rgba(${col},.9)`); g.addColorStop(.3, `rgba(${col},.4)`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(0, 0, 32, 32); return cv; })());
}

export function createChant(c) {
  let P = [], done = [], T = 0, dim = 0, white = 0; const held = new WeakSet();   // held：按住唸過的，提早放開時讀條才不會跳一下
  const size = (u) => u.h / 78 * (u.man ? .72 : 1), top = (u) => (u.man ? u.h * 1.02 : u.h), prog = (A) => Math.min(1, A.t / (A.need || 1)), inner = (t, p) => (t === 3 ? Math.min(1, p * 2) : p);
  const of = (u) => (u.act?.k === "cast" && u.act.T && u.act.hold && u.act.t > .18 ? u.act : null);
  const geo = (t, u, s) => { const R = 58 * s * [0, 1, 1.3, 1.55][t]; return { R, ry: R * .3, cx: u.x, cy: u.y - (u.z || 0) - top(u) - (16 + 14 * (t - 1)) * s - 3 * s * Math.sin(T * 2), spin: T * .55 * (t === 3 ? .7 : 1) }; };
  const COUNT = [0, 18, 24, 24];

  /* 正在填滿的那個符文的位置 */
  function head(t, g, p) {
    if (t === 3 && p > .5) { const a = Math.min(15, Math.floor((p * 2 - 1) * 16)) / 16 * TAU - T * .35; return { x: g.cx + Math.cos(a) * g.R * 1.3, y: g.cy + Math.sin(a) * g.ry * 1.3 }; }
    const N = COUNT[t], a = (Math.min(N - 1, Math.floor(inner(t, p) * N)) + .5) / N * TAU + g.spin; return { x: g.cx + Math.cos(a) * g.R, y: g.cy + Math.sin(a) * g.ry };
  }
  function circle(cv, g, k, N, fill, spin, px, s, back, step) {
    for (let i = 0; i < N; i++) {
      const a = (i + .5) / N * TAU + spin, sn = Math.sin(a); if (back ? sn > 0 : sn <= 0) continue;
      const f = Math.max(0, Math.min(1, fill - i)), just = f > 0 && fill - i < 1.6, d = (.65 + .35 * (sn + 1) / 2) * (just ? 1 + .45 * Math.sin(Math.min(1, (fill - i) / 1.6) * Math.PI) : 1) * px * s * 2, x = g.cx + Math.cos(a) * g.R * step - d / 2, y = g.cy + sn * g.ry * step - d / 2, r = i % RUNES * G;
      c.globalAlpha = (f ? .95 : .75) * k; for (const o of f ? [[-1, -1], [1, 1], [1, -1], [-1, 1]] : [[0, 0]]) c.drawImage(cv, r, 0, G, G, x + o[0], y + o[1], d, d); // 亮起的字墊一層深色邊，草地上才看得清楚
      if (f > 0) { c.globalAlpha = f * k * (.78 + .22 * Math.sin(T * 7 + i)); c.drawImage(cv, r, G, G, G, x, y, d, d); }
      if (just) { c.globalAlpha = .85 * k * (1 - (fill - i) / 1.6); c.drawImage(cv, r, G * 2, G, G, x, y, d, d); }
    }
    c.globalAlpha = 1;
  }
  function halo(u, A, back) {
    const cv = ink(A.el || "light"), t = A.T, s = size(u), g = geo(t, u, s), p = prog(A), k = Math.min(1, (A.t - .18) / .25), C = colOf(A.el), a0 = back ? Math.PI : 0;
    c.save(); c.strokeStyle = `rgba(${C[0]},${.3 * k})`; c.lineWidth = 1.2 * s; c.beginPath(); c.ellipse(g.cx, g.cy, g.R, g.ry, 0, a0, a0 + Math.PI); c.stroke();
    if (t === 3) { const o = Math.max(0, p * 2 - 1); c.lineWidth = 2 * s; c.setLineDash([10 * s, 8 * s]); c.strokeStyle = `rgba(${C[o > .99 ? 1 : 0]},${(.25 + .6 * o) * k})`; c.beginPath(); c.ellipse(g.cx, g.cy, g.R * 1.46, g.ry * 1.46, 0, a0, a0 + Math.PI); c.stroke(); c.setLineDash([]); if (cv) circle(cv, g, k, 16, o * 16, -T * .35, 22, s, back, 1.3); }
    if (cv) circle(cv, g, k, COUNT[t], inner(t, p) * COUNT[t], g.spin, 17, s, back, 1);
    c.restore();
  }
  function headGlow(u, A) {
    const p = prog(A); if (p < .003) return;
    const s = size(u), h = head(A.T, geo(A.T, u, s), p), C = colOf(A.el), r = (7 + 2 * A.T) * s * (1 + .18 * Math.sin(T * 14));
    c.save(); c.globalCompositeOperation = "lighter"; c.drawImage(dot(C[0]), h.x - r * 2.2, h.y - r * 2.2, r * 4.4, r * 4.4); c.drawImage(dot("255,255,255"), h.x - r, h.y - r, r * 2, r * 2);
    c.translate(h.x, h.y); c.rotate(T * 2.5); c.strokeStyle = `rgba(${C[1]},.8)`; c.lineWidth = 1.2 * s; c.beginPath(); for (let i = 0; i < 4; i++) { const L = r * (i % 2 ? .7 : 1.2), a = i * Math.PI / 4; const x = Math.cos(a), y = Math.sin(a), w = s * 1.1; c.moveTo(-x * L, -y * L); c.lineTo(-y * w, x * w); c.lineTo(x * L, y * L); c.lineTo(y * w, -x * w); c.closePath(); } c.fillStyle = c.strokeStyle; c.fill(); c.restore();
  }
  /* 腳下的魔法陣 */
  function ground(u, A) {
    const s = size(u), C = colOf(A.el), p = prog(A), k = Math.min(1, (A.t - .18) / .25), o = A.T === 3 ? Math.max(0, p * 2 - 1) : 0, z = s * 1.15, pu = .5 + .5 * Math.sin(T * 2.2);
    c.save(); c.translate(u.x, u.y); c.scale(z, z * .5); c.globalAlpha = k; c.drawImage(dot(C[0]), -74, -74, 148, 148);
    c.rotate(T * 1.5); c.strokeStyle = `rgba(${C[0]},${.6 + .4 * Math.sin(T * 8)})`; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 56, 0, TAU); c.stroke(); c.setLineDash([8, 8]); c.beginPath(); c.arc(0, 0, 44, 0, TAU); c.stroke(); c.setLineDash([]);
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.moveTo(Math.cos(a) * 44, Math.sin(a) * 44); c.lineTo(Math.cos(a + 2.094) * 44, Math.sin(a + 2.094) * 44); } c.stroke();
    c.globalCompositeOperation = "lighter"; c.strokeStyle = `rgba(255,255,255,${(.25 + .3 * pu) * (.5 + .5 * p)})`; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 56, 0, TAU); c.stroke(); c.restore();
    if (A.T < 3) return;
    c.save(); c.translate(u.x, u.y); c.scale(z, z * .42); c.rotate(-T * .5); c.globalCompositeOperation = "lighter"; c.globalAlpha = k * Math.min(1, .3 + .25 * pu + .4 * p); c.strokeStyle = o ? `rgba(255,255,255,${.6 + .4 * o})` : `rgba(${C[1]},.9)`; c.lineWidth = 2 + 1.6 * o;
    for (const r of [104, 130]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    c.beginPath(); for (let i = 0; i <= 5; i++) { const a = i * 4 * Math.PI / 5 - Math.PI / 2; c.lineTo(Math.cos(a) * 104, Math.sin(a) * 104); } c.stroke();
    const cv = ink(A.el || "light"); if (cv) for (let i = 0; i < 20; i++) { c.save(); c.rotate(i / 20 * TAU); c.drawImage(cv, i * G, G, G, G, -12, -129, 24, 24); c.restore(); }
    c.restore();
  }
  /* 蓄力圈：滿了變金色並閃 */
  function charge(u) {
    const q = u.chg; if (!q || q.t < .25) return; const p = Math.min(1, q.t / q.need);
    c.save(); c.translate(u.x, u.y); c.scale(1, .5); c.lineWidth = 7; c.strokeStyle = "rgba(20,12,8,.5)"; c.beginPath(); c.arc(0, 0, 27, 0, TAU); c.stroke(); c.lineWidth = 4.5; c.strokeStyle = p >= 1 ? "#ffe066" : "rgba(255,180,80,.95)"; c.beginPath(); c.arc(0, 0, 27, -Math.PI / 2, -Math.PI / 2 + p * TAU); c.stroke();
    if (p >= 1) { c.globalAlpha = .35 + .3 * Math.sin(T * 20); c.fillStyle = "#ffe066"; c.beginPath(); c.arc(0, 0, 27, 0, TAU); c.fill(); } c.restore();
  }

  /* 屬性粒子：kind 是 amb 身邊漂流、head 跟著填色的符文、burst 唸完爆開 */
  function add(el, x, y, s, kind, ox) {
    if (P.length > 240) P.shift(); const r = rand, o = { x, y, t: 0, el, kind, ph: r() * 7, r: (1 + r() * 1.6) * s, l: 1, vx: 0, vy: 0, s };
    if (el === "fire") { o.vx = (r() - .5) * 30 * s; o.vy = -(40 + r() * 60) * s; o.l = .8 + r() * .7; }
    else if (el === "water" || el === "ice") { o.vx = (r() - .5) * 16 * s; o.vy = -(18 + r() * 30) * s; o.l = 1.4 + r(); o.r *= 1.3; }
    else if (el === "thunder") { o.vx = (r() - .5) * 90 * s; o.vy = -(20 + r() * 70) * s; o.l = .25 + r() * .35; }
    else if (el === "dark") { o.ang = r() * 7; o.rad = (40 + r() * 50) * s; o.ox = ox; o.oy = y; o.l = 1.2 + r() * .8; o.r *= 1.3; }
    else if (el === "wind") { o.vx = (r() - .5) * 70 * s; o.vy = -(25 + r() * 40) * s; o.l = .9 + r() * .6; }
    else { o.vx = (r() - .5) * 20 * s; o.vy = -(14 + r() * 26) * s; o.l = 1.2 + r() * 1.2; }
    if (kind === "head") { o.vx = o.vx * .4 + (r() - .5) * 40 * s; o.vy = o.vy * .4 - (10 + r() * 25) * s; o.l *= .6; o.r *= .9; o.ang = undefined; }
    if (kind === "burst") { const a = r() * 7, v = (140 + r() * 300) * s; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v * .6 - 50 * s; o.l = .9 + r() * .8; o.r *= 1.3; o.ang = undefined; }
    P.push(o);
  }
  function drift(q, dt) {
    q.t += dt; const s = q.s;
    if (q.ang !== undefined) { q.ang += dt * (2.2 + q.t); q.rad *= 1 - dt * .9; q.oy -= dt * 22 * s; q.x = q.ox + Math.cos(q.ang) * q.rad; q.y = q.oy + Math.sin(q.ang) * q.rad * .4; return; }
    q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.el === "fire") { q.vy -= 40 * dt * s; q.vx += Math.sin(T * 9 + q.ph) * 30 * dt * s; } else if (q.el === "water" || q.el === "ice") q.x += Math.sin(T * 3 + q.ph) * 18 * dt * s;
    else if (q.el === "thunder") { if (rand() < .25) { q.x += (rand() - .5) * 14 * s; q.y += (rand() - .5) * 10 * s; } } else if (q.el === "wind") q.vx += Math.cos(T * 4 + q.ph) * 80 * dt * s; else q.x += Math.sin(T * 1.7 + q.ph) * 10 * dt * s;
    if (q.kind === "burst") { q.vx *= 1 - dt * 2.2; q.vy *= 1 - dt * 2.2; }
  }
  function particles() {
    if (!P.length) return; c.save(); c.globalCompositeOperation = "lighter";
    for (const q of P) {
      const a = Math.sin(Math.min(1, q.t / q.l) * Math.PI), r = q.r, C = colOf(q.el); if (a <= 0) continue;
      c.globalAlpha = a * .7; c.drawImage(dot(C[0]), q.x - r * 4, q.y - r * 4, r * 8, r * 8); c.globalAlpha = a; c.fillStyle = c.strokeStyle = `rgb(${C[1]})`; c.lineWidth = Math.max(1, 1.4 * q.s); c.beginPath();
      if (q.el === "fire") { const f = 1 + .25 * Math.sin(T * 20 + q.ph); c.moveTo(q.x, q.y - r * 2.4 * f); c.quadraticCurveTo(q.x + r * 1.1, q.y, q.x, q.y + r); c.quadraticCurveTo(q.x - r * 1.1, q.y, q.x, q.y - r * 2.4 * f); c.fill(); }
      else if (q.el === "water") { c.arc(q.x, q.y, r * 1.2, 0, TAU); c.stroke(); }
      else if (q.el === "ice") { c.moveTo(q.x, q.y - r * 1.8); c.lineTo(q.x + r * .8, q.y); c.lineTo(q.x, q.y + r * 1.8); c.lineTo(q.x - r * .8, q.y); c.fill(); }
      else if (q.el === "thunder") { window.FXE?.spark ? c.fill(window.FXE.spark(q.x - r * 2, q.y - r * 2, .8, r * 6, r * 1.3, q.ph)) : 0; }
      else if (q.el === "wind") { c.arc(q.x, q.y, r * 2.2, q.ph, q.ph + 2); c.arc(q.x + Math.cos(q.ph + 1) * r * .5, q.y + Math.sin(q.ph + 1) * r * .5, r * 1.95, q.ph + 2.02, q.ph - .02, true); c.fill(); }
      else if (q.el === "grass") { c.ellipse(q.x, q.y, r * 1.6, r * .7, q.ph + T * 2, 0, TAU); c.fill(); }
      else if (q.el === "earth") c.fillRect(q.x - r * .8, q.y - r * .8, r * 1.6, r * 1.6);
      else if (q.el === "dark") { c.arc(q.x, q.y, r * .9, 0, TAU); c.fill(); }
      else { const L = r * 2.8 * (.6 + .4 * Math.sin(T * 11 + q.ph * 3)); const w = L * .13; c.moveTo(q.x - L, q.y); c.lineTo(q.x - w, q.y - w); c.lineTo(q.x, q.y - L); c.lineTo(q.x + w, q.y - w); c.lineTo(q.x + L, q.y); c.lineTo(q.x + w, q.y + w); c.lineTo(q.x, q.y + L); c.lineTo(q.x - w, q.y + w); c.closePath(); c.fill(); }
    }
    c.restore();
  }
  /* 唸完：光環收起、光束、地上的衝擊波、放射線 */
  function finish(d) {
    const u = d.u, s = size(u), t = d.t, C = colOf(d.el), cy = d.y - 94 * s; c.save(); c.globalCompositeOperation = "lighter";
    if (t < .18) { const r = 58 * s * (1 - t / .18); c.strokeStyle = `rgba(${C[1]},1)`; c.lineWidth = 6 * s; c.beginPath(); c.ellipse(d.x, cy, r * 1.18 + 2, r * .35 + 2, 0, 0, TAU); c.stroke(); }
    else {
      const p = Math.min(1, (t - .18) / .6), w = [0, 1, 1.4, 2.6][d.T], H = [0, 300, 380, 560][d.T] * s, W = [0, 24, 30, 44][d.T] * s * (1 - p * .55);
      c.globalAlpha = 1 - p; c.strokeStyle = `rgb(${C[1]})`; c.lineWidth = 8 * s * (1 - p) + 1; c.beginPath(); c.ellipse(d.x, d.y, 160 * s * p * w + 10 * s, 70 * s * p * w + 5 * s, 0, 0, TAU); c.stroke(); c.drawImage(dot(C[0]), d.x - 120 * s, cy - 120 * s, 240 * s, 240 * s);
      c.globalAlpha = Math.min(1, (1 - p) * 1.3);
      for (const [x, col, a] of [[W * 2.2, C[0], .45], [W, C[1], .95], [W * .38, "255,255,255", 1]]) { const g = c.createLinearGradient(0, d.y - H, 0, d.y); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.45, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},${a})`); c.fillStyle = g; c.fillRect(d.x - x / 2, d.y - H, x, H); }
      c.lineWidth = 3 * s; c.strokeStyle = `rgba(${C[1]},${.5 * (1 - p)})`; c.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * 1.5, L = (90 + 50 * d.T) * s * (.6 + p); const x = Math.cos(a), y = Math.sin(a) * .6, w = 3.2 * s, m = L * .3; c.moveTo(d.x, cy); c.lineTo(d.x + x * m - y * w, cy + y * m + x * w); c.lineTo(d.x + x * L, cy + y * L); c.lineTo(d.x + x * m + y * w, cy + y * m - x * w); c.closePath(); } c.fillStyle = c.strokeStyle; c.fill();
    }
    c.restore();
  }
  function word(text, x, y, px, C, a, k = 1) { c.save(); c.translate(x, y); c.scale(k, k); c.globalAlpha = a; c.font = `700 ${px}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.lineWidth = 4; c.strokeStyle = "rgba(0,0,0,.8)"; c.strokeText(text, 0, 0); c.fillStyle = `rgb(${C[1]})`; c.fillText(text, 0, 0); c.restore(); }

  return {
    active: of,
    busy: (u) => of(u) || done.some((d) => d.u === u && d.t < .6),
    /* 畫在角色後面 */
    back(u) { charge(u); const A = of(u); if (A) { ground(u, A); halo(u, A, true); } for (const d of done) if (d.u === u) finish(d); },
    /* 畫在角色前面 */
    front(u) { const A = of(u); if (!A) return; halo(u, A, false); headGlow(u, A); const g = geo(A.T, u, size(u)); word(A.n, g.cx, g.cy, 9 + 1.2 * A.T, colOf(A.el), Math.min(1, (A.t - .18) / .25)); },
    /* 腳底下的讀條（使用者 2026-12-27）：一開始唸就出現，按住時照完整詠唱的時間走，唱滿亮一下才消失；提早放開或被打斷就收掉。回傳條的下緣，給狀態小圖排位置 */
    bar(u) {
      const A = u.act?.k === "cast" && u.alive && !u.hidden ? u.act : null, d = A ? null : done.find((x) => x.u === u && x.t < .4); if (!A && !d) return 0;
      if (A?.hold && A.T) held.add(A); const long = A ? held.has(A) : 1, p = d ? 1 : Math.min(1, long ? A.t / A.need : A.t / A.dur), C = colOf(A ? A.el : d.el), w = u.man ? 76 : 60, h = 8, x = u.x - w / 2, y = u.y + 13;
      c.save(); if (d) c.globalAlpha = 1 - d.t / .4; c.fillStyle = "rgba(20,12,8,.88)"; c.beginPath(); c.roundRect(x - 2, y - 2, w + 4, h + 4, 5); c.fill(); c.strokeStyle = `rgba(${C[1]},.75)`; c.lineWidth = 1.2; c.stroke();
      if (p > 0) { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, `rgb(${C[0]})`); g.addColorStop(1, `rgb(${C[1]})`); c.save(); c.beginPath(); c.roundRect(x, y, w, h, 3.5); c.clip(); c.fillStyle = d ? "#fff" : g; c.fillRect(x, y, w * p, h); c.restore(); }
      if (A && long) word((Math.max(0, A.need - A.t)).toFixed(1), u.x, y + h / 2 + .5, 9.5, ["", "255,255,255"], 1);
      c.restore(); return y + h + 2;
    },
    top() { particles(); for (const d of done) { const s = size(d.u), g = geo(d.T, { x: d.x, y: d.y, z: 0 }, s), p = d.t / .8; if (p < 1) word(d.n, g.cx, g.cy, 9 + 1.2 * d.T, colOf(d.el), 1 - p, 1 + (1 - (1 - p) ** 2)); } },
    /* 整個畫面：終極法術唸的時候變暗，唸完閃一下 */
    screen(w, h, still) { if (dim > .01) { c.fillStyle = `rgba(5,0,25,${dim})`; c.fillRect(0, 0, w, h); } if (white > 0 && !still) { c.fillStyle = `rgba(255,255,255,${white})`; c.fillRect(0, 0, w, h); } },
    step(dt, units, me) {
      T += dt; let deep = 0, mine = null;
      for (const u of units) {
        const A = of(u); if (!A) continue; const p = prog(A), s = size(u), el = A.el || "light", y = u.y;
        if (u === me) mine = A; if (A.T === 3 && p > .3) deep = Math.max(deep, Math.min(.35, (p - .3) * .5));
        A.pa = (A.pa || 0) + dt * (4 + 12 * p) * [0, 1, 1.3, 1.7][A.T]; while (A.pa > 1) { A.pa--; const a = rand() * 7, r = (20 + rand() * 50) * s * [0, 1, 1.2, 1.6][A.T]; add(el, u.x + Math.cos(a) * r, y - 4 + Math.sin(a) * r * .4 - rand() * 40 * s, s, "amb", u.x); }
        A.pb = (A.pb || 0) + dt * (8 + 8 * p); const h = head(A.T, geo(A.T, u, s), p); while (A.pb > 1) { A.pb--; add(el, h.x + (rand() - .5) * 6 * s, h.y + (rand() - .5) * 6 * s, s, "head", u.x); }
        if (u === me || A.T === 3) { A.beat = (A.beat ?? 0) - dt; if (A.beat <= 0) { A.beat = A.T === 3 ? .5 : .42; chantBeat(A.T, A.bn = (A.bn ?? -1) + 1, p * (u === me ? 1 : .5)); } }
        if (A.T === 3 && p > .6 && u === me) { A.sh = (A.sh || 0) - dt; if (A.sh <= 0) { A.sh = .12 + .25 * (1 - p); spark(p); } }
      }
      drone(mine && mine.T >= 2 ? mine.T : 0, mine ? prog(mine) : 0);
      dim += (deep - dim) * Math.min(1, dt * 5); white = Math.max(0, white - dt * 1.1);
      P.forEach((q) => drift(q, dt)); P = P.filter((q) => q.t < q.l); done.forEach((d) => (d.t += dt)); done = done.filter((d) => d.t < .8);
    },
    done({ u, T: t, el, n }) { const s = size(u); done.push({ u, T: t, el: el || "light", n, x: u.x, y: u.y, t: 0 }); for (let i = 0; i < [0, 16, 24, 40][t]; i++) add(el || "light", u.x, u.y - top(u) - 16 * s, s * [0, 1, 1.05, 1.15][t], "burst", u.x); if (t === 3) white = .55; chantDone(t); },
    broken() { chantBreak(); },
    full() { play("charge", 1); },
    clear() { P = []; done = []; dim = white = 0; drone(0, 0); },
  };
}
