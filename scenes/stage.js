/* 場景引擎：把一個場景、裡面的小人、草木遮擋和氣氛畫到畫布上，鏡頭跟著自己走。
   底圖、草木、遮擋沿用戰鬥的 battle/flora.js，走位沿用 MAPS（一格 48，「.」可以走），氣氛在 ambient.js。
   連線和按鈕在 app.js，這裡只管畫面和走路。 */
import { MEN } from "../battle/data/men.js";
import { loadScene } from "../battle/data/scenes.js";
import { MAPS } from "../battle/data/foes.js";
import { createFlora, floraFile } from "../battle/flora.js";
import { mapFile } from "../battle/dragondraw.js";
import { createAmbient } from "./ambient.js";

const root = new URL("../", import.meta.url), T48 = 48, WALK = 92, RUN = 168, R = 8, JUMP = .52;
const pics = {}, pic = (src) => (pics[src] ||= Object.assign(new Image(), { src: new URL(src, root).href })), img = (f) => pic("battle/" + f);
const ok = (i) => i.complete && i.naturalWidth > 0;
const ready = (i) => ok(i) ? Promise.resolve() : new Promise((yes, no) => { i.addEventListener("load", yes, { once: true }); i.addEventListener("error", () => { for (const k in pics) if (pics[k] === i) delete pics[k]; no(Error("圖載不到：" + i.src)); }, { once: true }); });
export const lookOf = (name) => { const m = MEN.find((x) => x[0] === name); return m ? { code: m[1], h: m[2] } : { moogle: 1, h: 24 }; };

export class Stage {
  /* onmove(x, y, 停下來了嗎)：自己移動時呼叫；layer 放名牌和說話泡泡 */
  constructor(cv, layer, { onmove = () => {} } = {}) {
    Object.assign(this, { cv, layer, onmove, men: new Map(), me: null, keys: new Set(), path: null, hold: null, on: false, T: 0, cam: { x: 0, y: 0, w: 1, h: 1 } });
    this.c = cv.getContext("2d"); this.still = matchMedia("(prefers-reduced-motion: reduce)").matches; this.air = createAmbient(this.c, this.still); this.fit = new ResizeObserver(() => this.resize()); this.fit.observe(cv);
  }
  async open(code) {
    const my = this.want = code; const s = await loadScene(code); this.close(); this.want = my;
    const files = [mapFile(code), floraFile(code)].map(img); await Promise.all(files.map(ready)); if (this.want !== my) return null;
    this.s = s; this.map = MAPS[code]; this.bg = files[0]; this.flora = createFlora(this.c, img, this.still); this.box = { map: code, W: s.w, H: s.h, units: [] };
    this.on = true; this.resize(); this.was = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); return s;
  }
  close() { this.want = null; this.on = false; cancelAnimationFrame(this.raf); for (const m of this.men.values()) { clearTimeout(m.tt); m.el.remove(); } this.men.clear(); this.me = null; this.path = null; this.hold = null; this.keys.clear(); }
  /* 場景一定蓋滿畫面；一個像素格（1.5 世界單位）剛好是整數個螢幕點，像素才不會粗細不一 */
  resize() {
    const d = Math.min(2, devicePixelRatio || 1), w = this.cv.clientWidth, h = this.cv.clientHeight; if (!w || !h) return; this.cv.width = Math.round(w * d); this.cv.height = Math.round(h * d); if (!this.s) return;
    const px = d * 1.5, cover = Math.ceil(Math.max(w / this.s.w, h / this.s.h) * px - .02), near = Math.round(Math.max(1, Math.min(w / 800, h / 450)) * px); this.z = Math.max(cover, near) / px; this.d = d;
    Object.assign(this.cam, { w: w / this.z, h: h / this.z }); this.look(1);
  }
  look(k) { const c = this.cam, m = this.me, lim = (v, a, b) => Math.max(0, Math.min(a - b, v)); if (!m || !this.s) return; const x = lim(m.x - c.w / 2, this.s.w, c.w), y = lim(m.y - 24 - c.h / 2, this.s.h, c.h); c.x += (x - c.x) * k; c.y += (y - c.y) * k; }

  /* ---- 走位 ---- */
  open1(x, y) { return this.map[Math.floor(y / T48)]?.[Math.floor(x / T48)] === "."; }
  free(x, y) { return x > R && y > 14 && x < this.s.w - R && y < this.s.h - 3 && this.open1(x - R, y - 3) && this.open1(x + R, y - 3) && this.open1(x - R, y + 3) && this.open1(x + R, y + 3); }
  spawn(seed = Math.random()) { const [x, y, r] = this.s.spawn; for (let i = 0; i < 40; i++) { const a = (seed * 97 + i * .618) * 6.283, d = r * Math.sqrt((i * .37 + seed) % 1), p = [x + Math.cos(a) * d, y + Math.sin(a) * d * .7]; if (this.free(...p)) return p; } return [x, y]; }
  move(m, dx, dy) { if (this.free(m.x + dx, m.y)) m.x += dx; if (this.free(m.x, m.y + dy)) m.y += dy; }
  clear(ax, ay, bx, by) { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 6); for (let i = 1; i <= n; i++) if (!this.free(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false; return true; }
  /* 點哪裡走到哪裡：先找格子路線，再把可以直走的轉角拿掉；點到走不到的地方就走到最近的格子 */
  route(x, y) {
    const m = this.me, W = this.map[0].length, H = this.map.length, id = (a, b) => b * W + a, sx = Math.floor(m.x / T48), sy = Math.floor(m.y / T48), from = new Map([[id(sx, sy), -1]]), q = [[sx, sy]]; let best = [sx, sy], bd = Infinity;
    const mid = (a, b) => [a * T48 + 24, b * T48 + 24];
    for (let i = 0; i < q.length; i++) { const [a, b] = q[i], [px, py] = mid(a, b), d = Math.hypot(Math.max(0, Math.abs(px - x) - 24), Math.max(0, Math.abs(py - y) - 24)); if (d < bd) { bd = d; best = [a, b]; } for (const [e, f] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (this.map[f]?.[e] === "." && !from.has(id(e, f))) { from.set(id(e, f), id(a, b)); q.push([e, f]); } }
    const [ex, ey] = best, end = [Math.max(ex * T48 + R + 1, Math.min(ex * T48 + 47 - R, x)), Math.max(ey * T48 + 5, Math.min(ey * T48 + 43, y))], L = [this.free(...end) ? end : mid(ex, ey)]; for (let k = from.get(id(ex, ey)); k >= 0 && from.get(k) >= 0; k = from.get(k)) L.unshift(mid(k % W, Math.floor(k / W)));
    const out = []; let [cx, cy] = [m.x, m.y]; for (let i = 0; i < L.length;) { let j = L.length - 1; while (j > i && !this.clear(cx, cy, ...L[j])) j--; out.push(L[j]); [cx, cy] = L[j]; i = j + 1; } return out;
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
  play(id, act) { const m = this.men.get(id); if (!m) return; if (act === "jump") { if (!m.jump) m.jump = .001; } else m.act = { k: act, t: 0 }; }
  say(id, text) { const m = this.men.get(id); if (!m) return; m.talk?.remove(); const all = this.layer.querySelectorAll(".sc-talk"); if (all.length > 9) all[0].remove(); const b = document.createElement("span"); b.className = "sc-talk"; b.textContent = text; m.el.append(b); m.talk = b; clearTimeout(m.tt); m.tt = setTimeout(() => { b.remove(); m.talk = null; }, 5000); }

  step(dt) {
    const m = this.me, k = this.keys;
    if (m) {
      let dx = (k.has("right") ? 1 : 0) - (k.has("left") ? 1 : 0), dy = (k.has("down") ? 1 : 0) - (k.has("up") ? 1 : 0); const was = [m.x, m.y]; let v = (this.run ? RUN : WALK) * dt, run = this.run;
      if (this.hold && (this.hold.t += dt) > .22) { const e = this.at(this.hold.e); if (Math.hypot(e[0] - m.x, e[1] - m.y) > 14) this.go(...e); this.hold.t = 0; }
      if (dx || dy) { this.path = null; this.mark = null; const n = Math.hypot(dx, dy); dx /= n; dy /= n; }
      else if (this.path?.length) { const [x, y] = this.path[0], d = Math.hypot(x - m.x, y - m.y); run ||= this.path.length > 2 || d > 150; if (run) v = RUN * dt; if (d <= v) { m.x = x; m.y = y; this.path.shift(); } else { dx = (x - m.x) / d; dy = (y - m.y) / d; } }
      if (dx || dy) { this.move(m, dx * v, dy * v); m.act = null; if (this.path && Math.hypot(m.x - was[0], m.y - was[1]) < v * .1) this.path = null; }
      const go = Math.hypot(m.x - was[0], m.y - was[1]); this.pose(m, dx || dy ? [dx, dy] : null, go, run); if (go > .01) { this.sent = false; this.onmove(m.x, m.y, false); } else if (this.sent === false) { this.sent = true; this.onmove(m.x, m.y, true); }
    }
    for (const o of this.men.values()) {
      if (o !== m) { const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy), v = Math.min(d, Math.max(d * 3.2, Math.min(d / dt, 70)) * dt); if (d > .8) { o.x += dx / d * v; o.y += dy / d * v; this.pose(o, [dx / d, dy / d], v, v / dt > 125); } else this.pose(o, null, 0); }
      if (o.jump) { o.jump += dt; o.z = Math.sin(Math.min(1, o.jump / JUMP) * Math.PI) * 30; if (o.jump >= JUMP) { o.jump = 0; o.z = 0; } }
      if (o.act && (o.act.t += dt) > 2.4) o.act = null;
    }
    if (this.mark && (this.mark.t += dt) > .6) this.mark = null;
  }
  pose(m, way, dist, run) { m.moving = way ? (run ? "run" : "walk") : ""; if (!way) return; m.act = null; m.walk += dist; const [x, y] = way; if (Math.abs(x) > Math.abs(y) * .75) { m.face = 2; m.dir = x > 0 ? 1 : -1; } else m.face = y > 0 ? 0 : 1; }
  /* ---- 畫面 ---- */
  tick(t) {
    if (!this.on) return; const dt = Math.min(.05, (t - this.was) / 1000); this.was = t; this.T += dt; this.step(dt); this.look(1 - Math.exp(-dt * 7)); this.draw(dt); this.raf = requestAnimationFrame((x) => this.tick(x));
  }
  man(m) {
    const c = this.c, s = this.s.size, y = m.y - m.z;
    c.fillStyle = "rgba(20,14,20,.3)"; c.beginPath(); c.ellipse(m.x, m.y, 11 * s, 3.6 * s, 0, 0, 7); c.fill(); c.save(); c.translate(m.x, y); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    if (m.L.moogle) { const i = pic("draw/art/moogle.webp"), w = i.naturalWidth / 4; if (ok(i)) { if (m.dir > 0) c.scale(-1, 1); c.drawImage(i, (m.moving ? Math.floor(m.walk / 13) % 4 : 1) * w, 0, w, w, -32, -62, 64, 64); } return c.restore(); }
    let a = "walk", row = m.face, col = 1; if (m.jump) { a = "jump"; col = Math.min(3, Math.floor(m.jump / JUMP * 4)); } else if (m.act?.k === "win") { a = "win"; row = 1; col = Math.floor(this.T * 6) % 4; } else if (m.moving) { a = m.moving; col = Math.floor(m.walk / (a === "run" ? 17 : 13)) % 4; }
    let i = img(`men/${m.L.code}_${a}.webp`); if (!ok(i)) { i = img(`men/${m.L.code}_walk.webp`); row = m.face; col = 1; } if (ok(i)) { if (a !== "win" && row === 2 && m.dir < 0) c.scale(-1, 1); c.drawImage(i, col * 192, row * 192, 192, 192, -48 * s, -91 * s, 96 * s, 96 * s); } c.restore();
  }
  draw(dt) {
    const { c, cam, s, d, T } = this, z = this.z * d, ox = Math.round(cam.x * z) / z, oy = Math.round(cam.y * z) / z, view = { ...cam, x: ox, y: oy }; this.box.units = [...this.men.values()];
    c.setTransform(z, 0, 0, z, -ox * z, -oy * z); c.imageSmoothingEnabled = false; const k = this.bg.naturalWidth / s.w; c.drawImage(this.bg, ox * k, oy * k, cam.w * k, cam.h * k, ox, oy, cam.w, cam.h);
    this.flora.ground(this.box, this.bg, view, T, dt); this.air.ground(s, view, T);
    if (this.mark) { const q = this.mark.t / .6; c.globalAlpha = 1 - q; c.strokeStyle = "#fff6c8"; c.lineWidth = 2; c.beginPath(); c.ellipse(this.mark.x, this.mark.y, 6 + q * 12, 3 + q * 6, 0, 0, 7); c.stroke(); c.globalAlpha = 1; }
    const L = this.box.units.map((m) => ({ y: m.y, draw: () => this.man(m) })); L.push(...this.flora.things(this.box)); L.sort((a, b) => a.y - b.y); for (const x of L) x.draw(); c.imageSmoothingEnabled = false; this.air.over(s, view, T);
    this.layer.classList.toggle("crowd", this.men.size > 14); const r = this.cv.clientWidth / cam.w; for (const m of this.men.values()) m.el.style.transform = `translate(${((m.x - ox) * r).toFixed(1)}px, ${((m.y - m.z - m.h * s.size - 6 - oy) * r).toFixed(1)}px)`;
    if (this.mini) this.drawMini();
  }
  /* 小地圖：只有比畫面大的場景才顯示 */
  drawMini() {
    const v = this.mini, s = this.s, big = s.w > this.cam.w * 1.25 || s.h > this.cam.h * 1.25; v.hidden = !big; if (!big) return; const k = Math.min(190 / s.w, 170 / s.h) * 2, w = Math.round(s.w * k), h = Math.round(s.h * k); if (v.width !== w || v.height !== h) { v.width = w; v.height = h; v.style.width = w / 2 + "px"; v.style.height = h / 2 + "px"; this.small = null; }
    if (!this.small || this.small.s !== s) { const b = document.createElement("canvas"); b.width = w; b.height = h; const g = b.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(this.bg, 0, 0, w, h); this.small = { s, b }; }
    const g = v.getContext("2d"); g.drawImage(this.small.b, 0, 0); g.strokeStyle = "#fff"; g.lineWidth = 2; g.strokeRect(this.cam.x * k + 1, this.cam.y * k + 1, this.cam.w * k - 2, this.cam.h * k - 2); for (const m of this.men.values()) { g.fillStyle = m === this.me ? "#ffe14a" : "#fff"; g.strokeStyle = "#33201a"; g.beginPath(); g.arc(m.x * k, m.y * k, m === this.me ? 6 : 4.5, 0, 7); g.fill(); g.stroke(); }
  }
}
