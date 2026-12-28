/* 場景引擎：把一個場景、裡面的小人、草木遮擋和氣氛畫到畫布上，鏡頭跟著自己走。
   底圖、草木、遮擋沿用戰鬥的 battle/flora.js，走位用場景資料的 walk（一格 4，腳底站得住、從出生點走得到的地方才是 1），氣氛在 ambient.js。
   連線和按鈕在 app.js，這裡只管畫面和走路。 */
import * as MD from "../battle/data/men.js";
import { loadScene } from "../battle/data/scenes.js";
import { createFlora, floraFile } from "../battle/flora.js";
import { mapFile } from "../battle/dragondraw.js";
import { createAmbient } from "./ambient.js";
import { createWade, SLOW } from "./wade.js";
import { zoom, bindWheel } from "../battle/wheel.js";

const root = new URL("../", import.meta.url), WALK = 92, RUN = 168, JUMP = .52;
const STEP = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];
const pics = {}, pic = (src) => (pics[src] ||= Object.assign(new Image(), { src: new URL(src, root).href })), img = (f) => pic("battle/" + f);
const ok = (i) => i.complete && i.naturalWidth > 0;
const ready = (i) => ok(i) ? Promise.resolve() : new Promise((yes, no) => { i.addEventListener("load", yes, { once: true }); i.addEventListener("error", () => { for (const k in pics) if (pics[k] === i) delete pics[k]; no(Error("圖載不到：" + i.src)); }, { once: true }); });
const { MEN } = MD;
/* 坐下的圖：battle/men/<代號>_sit.webp（一格 192，由上到下是正面、背面、朝右）；men.js 有 sitTop（坐著的高度）才開放坐下 */
export const canSit = typeof MD.sitTop === "function"; const sitTop = (L) => MD.sitTop?.(L.code) || L.h * .65;
const splash = {}, wet = (big) => { const a = splash[big] ||= Object.assign(new Audio(new URL("sfx/wade.mp3", import.meta.url).href), { volume: big ? .5 : .22 }); a.currentTime = 0; a.play().catch(() => {}); };
export const lookOf = (name) => { const m = MEN.find((x) => x[0] === name); return m ? { code: m[1], h: m[2] } : { moogle: 1, h: 24 }; };

export class Stage {
  /* onmove(x, y, 停下來了嗎)：自己移動時呼叫；onup()：坐著的自己走動而站起來；layer 放名牌和說話泡泡 */
  constructor(cv, layer, { onmove = () => {}, onup = () => {} } = {}) {
    Object.assign(this, { cv, layer, onmove, onup, men: new Map(), me: null, keys: new Set(), path: null, hold: null, on: false, T: 0, cam: { x: 0, y: 0, w: 1, h: 1 } });
    this.c = cv.getContext("2d"); this.still = matchMedia("(prefers-reduced-motion: reduce)").matches; this.air = createAmbient(this.c, this.still); this.fit = new ResizeObserver(() => this.resize()); this.fit.observe(cv); bindWheel(cv.parentElement);
  }
  async open(code) {
    const my = this.want = code; const s = await loadScene(code); this.close(); this.want = my;
    const names = [mapFile(code), floraFile(code)], files = names.map(img); await Promise.all(files.map(ready)); await Promise.all(files.map((i) => i.decode().catch(() => {})));     // 先解開大圖，進場才不會卡一下
    if (this.want !== my) return null;
    this.s = s; this.setWalk(s.walk); this.wade = createWade(s.walk, this.still); this.bg = files[0]; this.files = names.map((n, i) => [n, files[i]]); this.flora = createFlora(this.c, img, this.still); this.box = { map: code, W: s.w, H: s.h, units: [] };
    this.on = true; this.resize(); this.was = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); return s;
  }
  close() { this.want = null; this.on = false; cancelAnimationFrame(this.raf); for (const m of this.men.values()) { clearTimeout(m.tt); m.el.remove(); } this.men.clear(); this.me = null; this.path = null; this.hold = null; this.keys.clear(); }
  /* 場景一定蓋滿畫面，再盡量看到 800×450 的範圍 */
  resize() {
    const d = Math.min(2, devicePixelRatio || 1), w = this.cv.clientWidth, h = this.cv.clientHeight; if (!w || !h) return; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); if (!this.s) return;
    this.z = Math.max(w / this.s.w, h / this.s.h, 1, Math.min(w / 800, h / 450)) * zoom.k; this.d = d; this.k = zoom.k;
    Object.assign(this.cam, { w: w / this.z, h: h / this.z }); this.look(1);
  }
  /* 滾輪拉近拉遠：從畫面中間縮放，再由 look 跟到自己 */
  scale() { const c = this.cam, r = this.k / zoom.k, w = c.w * r, h = c.h * r, lim = (v, a, b) => Math.max(0, Math.min(a - b, v)); this.z /= r; this.k = zoom.k; c.x = lim(c.x + (c.w - w) / 2, this.s.w, w); c.y = lim(c.y + (c.h - h) / 2, this.s.h, h); c.w = w; c.h = h; }
  look(k) { const c = this.cam, m = this.me, lim = (v, a, b) => Math.max(0, Math.min(a - b, v)); if (!m || !this.s) return; const x = lim(m.x - c.w / 2, this.s.w, c.w), y = lim(m.y - 24 - c.h / 2, this.s.h, c.h); c.x += (x - c.x) * k; c.y += (y - c.y) * k; }

  /* ---- 走位 ---- */
  setWalk({ cell, w, rows }) { const h = rows.length, g = new Uint8Array(w * h); rows.forEach((r, y) => { for (let x = 0; x < w; x++) g[y * w + x] = parseInt(r[x >> 2], 16) >> (3 - (x & 3)) & 1; }); this.walk = { cell, w, h, g }; }
  free(x, y) { const { cell, w, h, g } = this.walk, a = Math.floor(x / cell), b = Math.floor(y / cell); return a >= 0 && b >= 0 && a < w && b < h && g[b * w + a] === 1; }
  spawn(seed = Math.random()) { const [x, y, r] = this.s.spawn; for (let i = 0; i < 40; i++) { const a = (seed * 97 + i * .618) * 6.283, d = r * Math.sqrt((i * .37 + seed) % 1), p = [x + Math.cos(a) * d, y + Math.sin(a) * d * .7]; if (this.free(...p)) return p; } return [x, y]; }
  /* 直走不通就沿著邊滑：先試左右各偏 30、60 度，再只走一個方向 */
  move(m, dx, dy) {
    const go = (a, b) => this.free(m.x + a, m.y + b) && (m.x += a, m.y += b, true); if (go(dx, dy)) return;
    for (const t of [.52, -.52, 1.05, -1.05]) { const c = Math.cos(t), s = Math.sin(t); if (go((dx * c - dy * s) * c, (dx * s + dy * c) * c)) return; } if (dx && go(dx, 0)) return; if (dy) go(0, dy);
  }
  clear(ax, ay, bx, by) { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 2); for (let i = 1; i <= n; i++) if (!this.free(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; }
  /* 點哪裡走到哪裡：先找格子路線，再把可以直走的轉角拿掉；點到走不到的地方就走到最近的格子 */
  route(x, y) {
    const m = this.me, { cell: C, w: W, h: H, g } = this.walk, mid = (k) => [(k % W + .5) * C, (Math.floor(k / W) + .5) * C], at = (a, b) => Math.floor(b / C) * W + Math.floor(a / C);
    let from = at(m.x, m.y); if (this.free(x, y) && this.clear(m.x, m.y, x, y)) return [[x, y]];
    const prev = new Int32Array(W * H).fill(-1), dist = new Float32Array(W * H).fill(Infinity), q = [[from]]; prev[from] = from; dist[from] = 0; let best = from, bd = Infinity; const goal = this.free(x, y) ? at(x, y) : -1;
    for (let r = 0; r < q.length; r++) for (const k of q[r] || []) {     // 一圈一圈找：直走 2、斜走 3
      if (dist[k] < r) continue; const a = k % W, [px, py] = mid(k), d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = k; } if (k === goal) { r = q.length; break; }
      for (const [dx, dy, c] of STEP) { const e = a + dx, n = k + dx + dy * W; if (e < 0 || e >= W || n < 0 || n >= W * H || !g[n] || (dx && dy && (!g[k + dx] || !g[k + dy * W])) || dist[n] <= r + c) continue; dist[n] = r + c; prev[n] = k; (q[r + c] ||= []).push(n); }
    }
    const L = [best === goal ? [x, y] : mid(best)]; for (let k = best; k !== from; k = prev[k]) L.unshift(mid(k)); const out = []; let [cx, cy] = [m.x, m.y];
    for (let i = 0; i < L.length;) { let j = L.length - 1; if (j - i > 1 && !this.clear(cx, cy, ...L[j])) { let lo = i, hi = j; while (hi - lo > 1) { const v = (lo + hi) >> 1; if (this.clear(cx, cy, ...L[v])) lo = v; else hi = v; } j = lo; } out.push(L[j]); [cx, cy] = L[j]; i = j + 1; } return out;
  }
  at(e) { const r = this.cv.getBoundingClientRect(); return [this.cam.x + (e.clientX - r.left) / r.width * this.cam.w, this.cam.y + (e.clientY - r.top) / r.height * this.cam.h]; }
  go(x, y) { if (this.me) { this.path = this.route(x, y); this.mark = { x: this.path.at(-1)[0], y: this.path.at(-1)[1], t: 0 }; } }

  /* ---- 小人 ---- */
  add(id, name, x, y, mine) {
    let m = this.men.get(id); if (m) return m; const L = lookOf(name), el = document.createElement("div"), tag = document.createElement("span"); el.className = "sc-man" + (mine ? " me" : ""); tag.className = "sc-tag"; tag.textContent = name; el.append(tag); this.layer.append(el);
    m = { id, name, L, el, tag, x, y, tx: x, ty: y, z: 0, h: L.h, dir: 1, face: 0, walk: 0, moving: "", alive: true, man: true, jump: 0, act: null }; this.men.set(id, m); if (mine) { this.me = m; this.look(1); }
    if (L.code) for (const a of ["walk", "run", "jump", "win"]) img(`men/${L.code}_${a}.webp`); else pic("draw/art/moogle.webp"); return m;
  }
  drop(id) { const m = this.men.get(id); if (!m || m === this.me) return; clearTimeout(m.tt); m.el.remove(); this.men.delete(id); }
  put(id, x, y) { const m = this.men.get(id); if (!m || m === this.me) return; m.tx = x; m.ty = y; if (Math.hypot(x - m.x, y - m.y) > 420) { m.x = x; m.y = y; } }
  play(id, act) { const m = this.men.get(id); if (!m) return; const sit = /^sit([0-2])(l?)$/.exec(act); if (sit) { m.sit = true; m.face = +sit[1]; m.dir = sit[2] ? -1 : 1; m.act = null; if (m === this.me) { this.path = this.mark = this.hold = null; } if (m.L.code) img(`men/${m.L.code}_sit.webp`); return; }
    m.sit = false; if (act === "up") return; if (act === "jump") { if (!m.jump) m.jump = .001; } else m.act = { k: act, t: 0 }; }
  say(id, text, auto) { const m = this.men.get(id); if (!m) return; m.talk?.remove(); const all = this.layer.querySelectorAll(".sc-talk"); if (all.length > 9) all[0].remove(); const b = document.createElement("span"); b.className = auto ? "sc-talk auto" : "sc-talk"; b.textContent = text; m.el.append(b); m.talk = b; clearTimeout(m.tt); m.tt = setTimeout(() => { b.remove(); m.talk = null; }, 5000); }

  step(dt) {
    const m = this.me, k = this.keys;
    if (m && !this.quiet) {
      let dx = (k.has("right") ? 1 : 0) - (k.has("left") ? 1 : 0), dy = (k.has("down") ? 1 : 0) - (k.has("up") ? 1 : 0); const was = [m.x, m.y]; let v = (this.run ? RUN : WALK) * dt, run = this.run; const slow = !(m.z > 0) && this.wade.inWater(m.x, m.y) ? SLOW : 1; v *= slow;
      if (this.hold && (this.hold.t += dt) > .22) { const e = this.at(this.hold.e); if (Math.hypot(e[0] - m.x, e[1] - m.y) > 14) this.go(...e); this.hold.t = 0; }
      if (dx || dy) { this.path = null; this.mark = null; const n = Math.hypot(dx, dy); dx /= n; dy /= n; }
      else if (this.path?.length) { const [x, y] = this.path[0], d = Math.hypot(x - m.x, y - m.y); run ||= this.path.length > 2 || d > 150; if (run) v = RUN * dt * slow; if (d <= v) { m.x = x; m.y = y; this.path.shift(); } else { dx = (x - m.x) / d; dy = (y - m.y) / d; } }
      if ((dx || dy) && m.sit) { m.sit = false; this.onup(); }
      if (dx || dy) { this.move(m, dx * v, dy * v); m.act = null; if (this.path && Math.hypot(m.x - was[0], m.y - was[1]) < v * .1) this.path = null; }
      const go = Math.hypot(m.x - was[0], m.y - was[1]); this.pose(m, dx || dy ? [dx, dy] : null, go, run); if (go > .01) { this.sent = false; this.onmove(m.x, m.y, false); } else if (this.sent === false) { this.sent = true; this.onmove(m.x, m.y, true); }
    }
    for (const o of this.men.values()) {
      if (o.pvp) continue; if (o !== m) { const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy), v = Math.min(d, Math.max(d * 3.2, Math.min(d / dt, 70)) * dt); if (d > .8) { o.x += dx / d * v; o.y += dy / d * v; this.pose(o, [dx / d, dy / d], v, v / dt > 125); } else this.pose(o, null, 0); }
      if (o.jump) { o.jump += dt; o.z = Math.sin(Math.min(1, o.jump / JUMP) * Math.PI) * 30; if (o.jump >= JUMP) { o.jump = 0; o.z = 0; } }
      if (o.act && (o.act.t += dt) > 2.4) o.act = null;
    }
    if (!this.quiet) this.wade.step(dt, [...this.men.values()], (big, o) => { if (o === m) wet(big); });
    if (this.mark && (this.mark.t += dt) > .6) this.mark = null;
  }
  pose(m, way, dist, run) { m.moving = way ? (run ? "run" : "walk") : ""; if (!way) return; m.act = null; m.walk += dist; const [x, y] = way; if (Math.abs(x) > Math.abs(y) * .75) { m.face = 2; m.dir = x > 0 ? 1 : -1; } else m.face = y > 0 ? 0 : 1; }
  /* ---- 畫面 ---- */
  tick(t) {
    if (!this.on) return; const dt = Math.min(.05, (t - this.was) / 1000); this.was = t; this.T += dt; this.step(dt); if (!this.quiet) { zoom.step(dt); if (this.k !== zoom.k) this.scale(); this.look(1 - Math.exp(-dt * 7)); this.draw(dt); } this.raf = requestAnimationFrame((x) => this.tick(x));
  }
  /* quiet：PVP 開著時畫面交給 pvp.js 畫，這裡只管其他人走路；o.pvp 是正在 PVP 的人，位置由對戰決定 */
  seat(m) { const i = m.sit && !m.moving && !m.jump && !m.pvp && m.L.code && img(`men/${m.L.code}_sit.webp`); return i && ok(i) ? i : null; }
  tall(m) { return this.seat(m) ? sitTop(m.L) : m.h; }
  man(m, c = this.c) {
    const s = this.s.size, y = m.y - m.z;
    c.fillStyle = "rgba(20,14,20,.3)"; c.beginPath(); c.ellipse(m.x, m.y, 11 * s, 3.6 * s, 0, 0, 7); c.fill();
    let i, cell = [0, 0, 192, 192], box = [-48 * s, -91 * s, 96 * s, 96 * s], flip = false; const seat = this.seat(m);
    if (m.L.moogle) { i = pic("draw/art/moogle.webp"); if (!ok(i)) return; const w = i.naturalWidth / 4; flip = m.dir > 0; cell = [(m.moving ? Math.floor(m.walk / 13) % 4 : 1) * w, 0, w, w]; box = [-32, -62, 64, 64]; }
    else if (seat) { i = seat; flip = m.face === 2 && m.dir < 0; cell[1] = m.face * 192; }
    else {
      let a = "walk", row = m.face, col = 1; if (m.jump) { a = "jump"; col = Math.min(3, Math.floor(m.jump / JUMP * 4)); } else if (m.act?.k === "win") { a = "win"; row = 1; col = Math.floor(this.T * 6) % 4; } else if (m.moving) { a = m.moving; col = Math.floor(m.walk / (a === "run" ? 17 : 13)) % 4; }
      i = img(`men/${m.L.code}_${a}.webp`); if (!ok(i)) { a = "walk"; i = img(`men/${m.L.code}_walk.webp`); row = m.face; col = 1; } if (!ok(i)) return; flip = a !== "win" && row === 2 && m.dir < 0; cell[0] = col * 192; cell[1] = row * 192;
    }
    this.wade.body(c, { x: m.x, y: m.y, z: m.z, tall: m.h * s, size: s }, this.T, m.L.moogle ? null : [i, cell[0], cell[1], flip], (k = 1) => { c.save(); c.globalAlpha *= k; c.translate(m.x, y); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; if (flip) c.scale(-1, 1); c.drawImage(i, ...cell, ...box); c.restore(); });
  }
  draw(dt) {
    const { c, cam, s, d, T } = this, z = this.z * d, ox = Math.round(cam.x * z) / z, oy = Math.round(cam.y * z) / z, view = { ...cam, x: ox, y: oy }; this.box.units = [...this.men.values()];
    c.setTransform(z, 0, 0, z, -ox * z, -oy * z); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; const k = this.bg.naturalWidth / s.w; c.drawImage(this.bg, ox * k, oy * k, cam.w * k, cam.h * k, ox, oy, cam.w, cam.h);
    this.flora.ground(this.box, this.bg, view, T, dt); this.air.ground(s, view, T); this.wade.ground(c);
    if (this.mark) { const q = this.mark.t / .6; c.globalAlpha = 1 - q; c.strokeStyle = "#fff6c8"; c.lineWidth = 2; c.beginPath(); c.ellipse(this.mark.x, this.mark.y, 6 + q * 12, 3 + q * 6, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    const L = this.box.units.map((m) => ({ y: m.y, draw: () => this.man(m) })); L.push(...this.flora.things(this.box)); L.sort((a, b) => a.y - b.y); for (const x of L) x.draw(); this.air.over(s, view, T);
    this.names(ox, oy, this.cv.clientWidth / cam.w);
  }
  /* 名牌和說話泡泡，PVP 的人要讓開頭上的血條 */
  names(ox, oy, r) {
    this.layer.classList.toggle("crowd", this.men.size > 14); for (const m of this.men.values()) m.el.style.transform = `translate(${((m.x - ox) * r).toFixed(1)}px, ${((m.y - m.z - this.tall(m) * this.s.size - (m.pvp ? 30 : 6) - oy) * r).toFixed(1)}px)`;
    if (this.mini) this.drawMini();
  }
  /* 小地圖：只有比畫面大的場景才顯示 */
  drawMini() {
    const v = this.mini, s = this.s, big = s.w > this.cam.w * 1.25 || s.h > this.cam.h * 1.25; v.hidden = !big; if (!big) return; const k = Math.min(190 / s.w, 170 / s.h) * 2, w = Math.round(s.w * k), h = Math.round(s.h * k); if (v.width !== w || v.height !== h) { v.width = w; v.height = h; v.style.width = w / 2 + "px"; v.style.height = h / 2 + "px"; this.small = null; }
    if (!this.small || this.small.s !== s) { const b = document.createElement("canvas"); b.width = w; b.height = h; const g = b.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(this.bg, 0, 0, w, h); this.small = { s, b }; }
    const g = v.getContext("2d"); g.drawImage(this.small.b, 0, 0); g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(this.cam.x * k + 1, this.cam.y * k + 1, this.cam.w * k - 2, this.cam.h * k - 2); for (const m of this.men.values()) { g.fillStyle = m === this.me ? "#ffe14a" : "#fff"; g.strokeStyle = "#33201a"; g.beginPath(); g.arc(m.x * k, m.y * k, m === this.me ? 6 : 4.5, 0, 7); g.fill(); g.stroke(); }
  }
}
