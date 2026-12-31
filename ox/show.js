/* 舞台上另外畫的東西（battle/view.js 的 b.show）：O、X 地板的光、人數、竹柵欄、福袋、頭上的話和加分。座標是世界座標 */
import { FENCE, FENCEY, QUAD } from "./round.js";
import { MECH, SHARE } from "./mech.js";
import { floorFx, overFx } from "./mechfx.js";
import { addWar, clearWar, drawOrb, shake, shakeAt, warFloor, warOver } from "./warfx.js";
const TINT = { O: ["255,120,100", "#ffc8bc"], X: ["110,170,255", "#c4dcff"], A: ["255,120,100", "#ffc8bc"], B: ["110,170,255", "#c4dcff"], C: ["110,230,150", "#c4f4d4"], D: ["220,140,255", "#ecd0ff"] };
const FONT = '"Noto Sans TC","Microsoft JhengHei",sans-serif', still = matchMedia("(prefers-reduced-motion: reduce)").matches;
/* 像素圖：一個字一格 */
const art = (rows, col, k = 2) => { const cv = document.createElement("canvas"); cv.width = rows[0].length * k; cv.height = rows.length * k; const c = cv.getContext("2d"); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (col[ch]) { c.fillStyle = col[ch]; c.fillRect(x * k, y * k, k, k); } })); return cv; };
let BAG = null, POLE = null, GOLD = null;
const gold = () => GOLD ||= art(["......kk......", ".....kYYk.....", "....kYWWYk....", "k...kYWYYk...k", "kk.kYYYYYYk.kk", "kYkkYYYYYYkkYk", "kYYYkkkkkkYYYk", ".kYWWYYYYYYyk.", "..kYYYYYYYyk..", "...kyyyyyyk...", "....kkkkkk...."], { k: "#7a4a08", Y: "#ffd23a", W: "#fff6c0", y: "#d8941a" });
const bag = () => BAG ||= art(["....yy.yy....", "...yYYyYYy...", "....yYYYy....", ".....rrr.....", "....RRRRR....", "...rRRRRRr...", "..rRRwwwRRr..", ".rRRwRRRwRRr.", ".rRRRwwwRRRr.", ".rRRwRRRwRRr.", ".rRRRwwwRRRd.", "..rRRRRRRRd..", "...ddddddd..."], { y: "#8a5a10", Y: "#ffd45a", r: "#8c1c1c", R: "#d8362e", d: "#6a1214", w: "#ffe9a8" });
const pole = () => POLE ||= art(["..kkkk..", ".kLGGgk.", ".kLGGgk.", ".kLGGgk.", ".kLGGgk.", ".kDDDDk.", ".kLGGgk.", ".kLGGgk.", ".kRRRrk.", ".kRRRrk.", ".kLGGgk.", ".kLGGgk.", ".kLGGgk.", ".kDDDDk.", ".kLGGgk.", ".kLGGgk.", ".kRRRrk.", ".kRRRrk.", ".kLGGgk.", ".kLGGgk.", ".kDDDDk.", ".kLGGgk.", ".kLGGgk.", ".kLGGgk.", "..kkkk.."], { k: "#1c2410", L: "#d8e88a", G: "#9cbc4a", g: "#6a8a30", D: "#55702a", R: "#d83a30", r: "#8a1c1c" });

export function createShow(names) {
  let R = null, trial = false, veil = 0, my = "", talk = new Map(), pops = [], up = 0, T = 0, sparks = [];
  const label = (c, t, x, y, col, size, line = "rgba(20,12,8,.88)") => { c.font = `900 ${size}px ${FONT}`; c.textAlign = "center"; c.lineJoin = "round"; c.lineWidth = Math.max(3, size * .2); c.strokeStyle = line; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); };
  const count = (z) => R.men.filter((u) => !u.deck && R.side(u) === z).length;
  function glow(c, z, k) {
    const [x, y, w, h] = R.Q[z], p = still ? .7 : .5 + .5 * Math.sin(T * 4), cx = x + w / 2, cy = y + h / 2; c.save(); c.globalCompositeOperation = "lighter";
    const g = c.createRadialGradient(cx, cy, 10, cx, cy, w * .62); g.addColorStop(0, `rgba(255,232,120,${(.34 + .2 * p) * k})`); g.addColorStop(1, `rgba(255,190,60,${.1 * k})`); c.fillStyle = g; c.fillRect(x, y, w, h);
    c.beginPath(); c.rect(x, y, w, h); c.clip(); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + (still ? 0 : T * .25); c.fillStyle = `rgba(255,240,170,${.09 * k})`; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 700, cy + Math.sin(a) * 700); c.lineTo(cx + Math.cos(a + .2) * 700, cy + Math.sin(a + .2) * 700); c.fill(); }
    c.restore(); c.strokeStyle = `rgba(255,226,120,${.6 + .4 * p})`; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, w - 6, h - 6);
  }
  return {
    wide: true, bars: false, floor: "stone", all: true, bind(r, cfg) { R = r; trial = !!cfg?.trial; this.wide = true; this.bars = false; up = 0; sparks = []; clearWar(); }, war(k, d) { addWar(k, d, T); if (k === "ram") d.u.ramT = T; }, quake: shake, shake: shakeAt,
    /* 爭奪戰：記下小人這一格的圖，留殘影用 */
    wade(c, u, t, [i, x, y, flip], paint) { if (R?.war) u.shot = { i, x, y, flip }; paint(); },
    /* 使用者 2026-12-29：「所有的答對或答錯時，畫面視野都以自己所在區域為中心，不用看其它區域」。公布答案 1.2 秒後放大到自己那一區，其他區用布幕蓋住；下一題恢復看全場。主辦人和觀戰的人看全場。
       傳回倍數和畫面中心（世界座標）；右邊留給排行和按鈕，上面留給題卡 */
    frame(vw, vh) { const z0 = home(); if (!z0) return null; const [x, y, w, h] = R.Q[z0], tall = vh > vw, top = tall ? vh * .2 : Math.min(100, vh * .13), side = tall ? 0 : Math.min(300, vw * .2), low = tall ? vh * .3 : 14, z = Math.min((vw - side) / (w + 40), (vh - top - low) / (h + 84), 2.6); return { z, x: x + w / 2 + side / 2 / z, y: y - 70 + (h + 84) / 2 - (top - low) / 2 / z }; },
    /* 放大時，別區的人放的招式、頭上的字都不畫 */
    away(u) { return veil > .5 && !!my && !!u && u !== R?.b.me && !u.deck && ((u.man ? u.side1 : u.pen) || my) !== my; },
    /* 四選一：上下相鄰那一區的人和龍王不畫 */
    veil(u) { return veil > .5 && R?.Q === QUAD && my && (u.man ? !u.deck && u.side1 !== my : u.pen && u.pen !== my); },
    hush() { talk.clear(); pops = []; },
    name(u) { return u === R?.b.me || this.all || u.talking > T; },
    say(u, text, auto = 0) { if (u) { const k = u.name + u.no, o = talk.get(k); if (auto && o && !o.auto && T - o.t < 5) return; u.talking = T + 5; talk.set(k, { no: u.no, text, auto, t: auto ? T - 2 : T }); } }, pop(u, text, col = "#ffe27a", size = 22) { pops.push({ u, text, col, size, t: T }); },
    ground(c, t, dt) {
      CTX = c; T += dt; if (!R) return; { const z = home(); if (z) my = z; veil += ((z ? 1 : 0) - veil) * (1 - Math.exp(-6 * dt)); } const ph = R.ph, a = R.ans; up += ((R.b.fence ? 1 : 0) - up) * Math.min(1, dt * 9);
      if (a && ph !== "done") { glow(c, a, ph === "show" ? Math.min(1, R.t * 3) : ph === "fight" ? .55 : .8); for (const z of Object.keys(R.Q)) { if (z === a) continue; const [x, y, w, h] = R.Q[z]; c.fillStyle = ph === "fight" ? "rgba(120,10,20,.16)" : "rgba(20,8,20,.34)"; c.fillRect(x, y, w, h); c.strokeStyle = "rgba(230,60,50,.8)"; c.lineWidth = 4; c.strokeRect(x + 2, y + 2, w - 4, h - 4); } }
      const host = R.men.find((u) => u.deck); if (host) { const g = c.createRadialGradient(host.x, host.y, 4, host.x, host.y, 66); g.addColorStop(0, "rgba(255,240,170,.6)"); g.addColorStop(1, "rgba(255,220,120,0)"); c.save(); c.translate(0, host.y * .62); c.scale(1, .38); c.fillStyle = g; c.fillRect(host.x - 70, host.y - 70, 140, 140); c.restore(); }      // 主辦人腳下的聚光燈
      if (ph === "fight") for (const k of R.packs) if (k.mech?.cur && !far(k)) floorFx(c, R.Q[k.z], k.mech.cur, R.men, T);
      if (veil > .01) drape(c, 0);
      if (R.war) warFloor(c, R, T);
      if (!a && (ph === "count" || ph === "read" || ph === "wait")) { const me = R.b.watch || R.b.me.deck ? null : R.side(R.b.me); for (const z of Object.keys(R.Q)) { const [x, y, w, h] = R.Q[z]; if (z === me) { c.fillStyle = `rgba(${TINT[z][0]},.15)`; c.fillRect(x, y, w, h); } label(c, `${count(z)} 人`, x + w / 2, y + h - 10, TINT[z][1], 24); } }
    },
    things() {
      if (!R) return []; const L = [];
      if (up > .02) for (let y = 290; y <= 676; y += 15) L.push({ y: y - 2, draw: null, k: y }); if (up > .02 && R.Q === QUAD) L.push({ y: FENCEY[1], bar: 1 });
      for (const o of R.bags) L.push({ y: o.y, o }); if (R.war) for (const o of R.war.orbs) L.push({ y: o.y, orb: o });
      return L.map((q) => ({ y: q.y, draw: q.orb ? () => drawOrb(CTX, q.orb, R.b.time, T) : q.o ? () => drawBag(q.o) : q.bar ? drawBar : () => { const c = CTX, i = pole(), h = i.height * up; for (const x of [FENCE[0] + 10, FENCE[1] - 10]) { c.fillStyle = "rgba(10,14,6,.3)"; c.fillRect(x - 8, q.k - 3, 18, 5); c.drawImage(i, 0, 0, i.width, h, x - i.width / 2, q.k - h, i.width, h); } } }));
    },
    top(c, t, dt) {
      if (!R) return;
      const host = R.men.find((u) => u.deck); if (host && !talk.has(host.name + host.no)) { const y = host.y - (host.z || 0) - host.h - 34; c.fillStyle = "#7a1f1a"; c.strokeStyle = "#ffd98a"; c.lineWidth = 2; c.beginPath(); c.roundRect(host.x - 27, y - 14, 54, 19, 4); c.fill(); c.stroke(); label(c, "主辦人", host.x, y, "#ffe9b0", 13); }
      for (const [k, s] of talk) { const u = R.men[s.no], d = T - s.t; if (d > 5 || !u) { talk.delete(k); continue; } if (this.away(u)) continue; bubble(c, s.text, u.x, u.y - (u.z || 0) - u.h - (u.war?.bomb ? 66 : 22), Math.min(1, (5 - d) * 3, d * 8), s.auto); }
      if (R.war) warOver(c, R, T, label); if (veil > .01) drape(c, 1);
      for (const p of pops) { if (this.away(p.u)) continue; const d = T - p.t; c.globalAlpha = Math.max(0, Math.min(1, (1.8 - d) * 2)); label(c, p.text, p.u.x, p.u.y - p.u.h - 20 - 34 * Math.min(1, d * 2), p.col, p.size * (d < .12 ? 1.4 : 1)); } c.globalAlpha = 1; pops = pops.filter((p) => T - p.t < 1.8);
      if (R.ans && R.ph === "show" && !still) for (let i = 0; i < 2; i++) { const [x, y, w, h] = R.Q[R.ans]; sparks.push({ x: x + Math.random() * w, y: y + h * Math.random(), v: 40 + Math.random() * 70, t: 0, c: ["#ffe27a", "#fff6cf", "#ffb84a"][i % 3] }); }
      if (R.ph === "fight") for (const k of R.packs) if (k.mech?.cur && !far(k)) marks(c, k, k.mech.cur);
      for (const s of sparks) { s.t += dt; c.globalAlpha = Math.max(0, 1 - s.t / 1.2); c.fillStyle = s.c; c.fillRect(s.x, s.y - s.v * s.t, 4, 4); } c.globalAlpha = 1; sparks = sparks.filter((s) => s.t < 1.2);
    },
  };
  /* 現在要放大到哪一區；不用放大就傳回空字串 */
  function far(k) { return veil > .5 && !!my && k.z !== my; }      // 布幕後面那一區的機制不畫，不然會透到布幕上
  function home() { const m = R?.b.me; return trial ? "O" : R && R.ans && !R.b.watch && m && !m.deck && m.side1 && R.Q[m.side1] && (R.ph !== "show" || R.t > 1.2) ? m.side1 : ""; }
  /* 布幕：把別的區蓋住。over=0 鋪在地上（自己這區的人站在前面的部分），1 蓋在最上面 */
  function cloth(c, x, y, w, h) {
    if (w <= 0 || h <= 0) return; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = "#3f1418"; c.fillRect(x, y, w, h); for (let X = Math.floor(x / 46) * 46; X < x + w; X += 46) { const q = c.createLinearGradient(X, 0, X + 46, 0); q.addColorStop(0, "rgba(0,0,0,.34)"); q.addColorStop(.45, "rgba(255,140,110,.12)"); q.addColorStop(1, "rgba(0,0,0,.34)"); c.fillStyle = q; c.fillRect(X, y, 46, h); } c.restore();
  }
  function drape(c, over) {
    if (!my) return; const F = 2600, left = my === "O" || my === "A" || my === "C", four = R.Q === QUAD, head = 150; c.save(); c.globalAlpha = Math.min(1, veil);
    if (four) { const upper = my === "A" || my === "B"; if (upper) cloth(c, -F, FENCEY[1] + 6, F * 2, F); else { if (over) cloth(c, -F, -F, F * 2, F + FENCEY[1] - head); else cloth(c, -F, FENCEY[1] - head, F * 2, head - 12); } }
    if (over) { const { W, H } = R.b; if (left) cloth(c, -F, -F, F + 2, F * 2); else cloth(c, W - 2, -F, F, F * 2); cloth(c, -F, H - 1, F * 2, F); cloth(c, -F, -F, F * 2, F + 1); }      // 地圖外面
    if (over) { const x = left ? FENCE[1] + 4 : FENCE[0] - 4; if (left) cloth(c, x, -F, F, F * 2); else cloth(c, x - F, -F, F, F * 2); c.fillStyle = "#c99a3c"; c.fillRect(left ? x : x - 5, -F, 5, F * 2); } c.restore();
  }
  /* ---- 副本機制 ---- 圖形在 mechfx.js，這裡加人數、讀條和名字 */
  function marks(c, k, m) {
    const [x, y, w] = R.Q[k.z], p = Math.min(1, m.t / m.end); overFx(c, m, R.men, T); if (m.over) return;
    if (m.k === "stack" && m.on.alive) { const n = R.men.filter((u) => u.alive && !u.safe && (u.x - m.on.x) ** 2 + (u.y - m.on.y) ** 2 <= SHARE ** 2).length; label(c, `${n} / ${m.need} 人`, m.on.x, m.on.y + 26, n >= m.need ? "#a8ffb0" : "#fff", 16); }
    if (R.men.length < 1) return; const X = x + w / 2, Y = y + 24, W = 190; c.fillStyle = "rgba(20,10,8,.82)"; c.fillRect(X - W / 2 - 3, Y - 3, W + 6, 13); c.fillStyle = "#4a1c14"; c.fillRect(X - W / 2, Y, W, 7); c.fillStyle = p > .75 ? "#ff6a4a" : "#ffb84a"; c.fillRect(X - W / 2, Y, W * p, 7); label(c, MECH[m.k].n, X, Y - 7, "#fff0c0", 19);
  }
  /* 四選一的橫柵欄：矮一點，才不會擋住上面兩區的人 */
  function drawBar() { const c = CTX, i = pole(), h = Math.round(i.height * .62 * up); c.fillStyle = "rgba(10,14,6,.3)"; for (const [a, b] of [[96, FENCE[0]], [FENCE[1], 1296]]) { c.fillRect(a, FENCEY[1] - 4, b - a, 5); for (let x = a + 6; x < b; x += 15) c.drawImage(i, 0, 0, i.width, h, x - i.width / 2, FENCEY[1] - h, i.width, h); } }
  function drawBag(o) { const c = CTX, i = o.gold ? gold() : bag(), t = R.b.time, f = t < o.land ? ((o.land - t) / .9) ** 1.5 * 300 : 0, hop = f || still ? 0 : Math.abs(Math.sin(t * 5 + o.x)) * 4; c.fillStyle = "rgba(20,10,0,.3)"; c.beginPath(); c.ellipse(o.x, o.y, 11, 4.5, 0, 0, 7); c.fill(); c.imageSmoothingEnabled = false; c.drawImage(i, o.x - i.width / 2, o.y - i.height - f - hop); }
  function bubble(c, text, x, y, a, auto = 0) {      // auto：自動對白是綠色，左上角標「自動」，和本人打的字分開
    const s = 12; c.font = `700 ${s}px ${FONT}`; const max = 11, rows = []; for (let i = 0; i < text.length && rows.length < 3; i += max) rows.push(text.slice(i, i + max)); const w = Math.max(...rows.map((r) => c.measureText(r).width)) + 14, h = rows.length * 16 + 8, X = x - w / 2, Y = y - h;
    const paper = auto ? "#e4f8dc" : "#fffaf0"; c.globalAlpha = a; c.fillStyle = paper; c.strokeStyle = auto ? "#3f7a3a" : "#4a3420"; c.lineWidth = 2; c.beginPath(); c.roundRect(X, Y, w, h, 6); c.moveTo(x - 5, Y + h); c.lineTo(x, Y + h + 7); c.lineTo(x + 5, Y + h); c.fill(); c.stroke(); c.fillStyle = paper; c.fillRect(x - 4, Y + h - 2, 8, 3); if (auto) { c.fillStyle = "#3f7a3a"; c.beginPath(); c.roundRect(X - 4, Y - 9, 26, 13, 4); c.fill(); c.fillStyle = "#fff"; c.font = `700 9.5px ${FONT}`; c.textAlign = "center"; c.fillText("自動", X + 9, Y + 1); c.font = `700 ${s}px ${FONT}`; } c.fillStyle = "#2c2017"; c.textAlign = "center"; rows.forEach((r, i) => c.fillText(r, x, Y + 17 + i * 16)); c.globalAlpha = 1;
  }
}
let CTX = null;
