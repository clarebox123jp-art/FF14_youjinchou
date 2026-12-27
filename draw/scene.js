/* 教室場景：小人走路、入座、上台。背景是 art/wide.webp（512×320）或 art/tall.webp（256×342），
   小人沿用會員頁的走路圖 images/walk/（名單直接讀 members-walk.js，那邊加人這裡就會有）；沒有小人的會員用莫古利。
   只有東西在動的時候才重畫。 */
/* rows：依人數換座位表 [最多幾人, 一排幾人, 間距, 每一排桌子的位置]。超過 CROWD 人時桌子連成長桌，名牌只掛自己、畫家和滑鼠指到的人 */
export const CROWD = 12, LAY = {
  wide: { w: 512, h: 320, board: [120, 20, 272, 170], rows: [[12, 6, 64, [231, 284]], [24, 12, 40, [231, 280]], [36, 12, 40, [226, 256, 286]], [52, 13, 38, [222, 246, 270, 294]]], stand: [98, 217], area: [18, 494, 222, 314] },
  tall: { w: 256, h: 342, board: [10, 12, 236, 147.5], rows: [[12, 4, 64, [216, 264, 312]], [28, 7, 36, [212, 244, 276, 308]], [54, 9, 28, [208, 230, 252, 274, 296, 318]]], stand: [34, 203], area: [16, 240, 214, 336] }
};
const root = new URL("../", import.meta.url), pic = (u) => { const i = new Image(); i.src = u; return i; };
let heroes = null;
const loadHeroes = () => heroes ||= fetch(new URL("members-walk.js", root)).then((r) => r.ok ? r.text() : "").then((t) => Object.fromEntries([...t.matchAll(/"([^"]+)":\s*\["([\w-]+)",\s*(\d+),\s*(\d+)\]/g)].map((m) => [m[1], { file: `images/walk/${m[2]}.webp`, rows: +m[3], side: +m[4] }]))).catch(() => ({}));
export async function lookOf(name) { return (await loadHeroes())[name] || { file: "draw/art/moogle.webp", rows: 22, side: 10 }; }

export class Scene {
  constructor(cv, layer) {
    this.cv = cv; this.layer = layer; this.g = cv.getContext("2d"); this.men = new Map(); this.desk = pic(new URL("draw/art/desk.webp", root)); this.desk.onload = () => this.wake();
    this.sit = false; this.still = matchMedia("(prefers-reduced-motion: reduce)"); this.layout("wide");
  }
  layout(k) { if (this.k === k) return; this.k = k; this.L = LAY[k]; this.cv.width = this.L.w * 2; this.cv.height = this.L.h * 2; this.men.forEach((m) => { m.x = m.y = null; }); this.place(); }
  /* 0～1 的位置換成場景座標，讓電腦版和手機版看到的相對位置一樣 */
  spot(x, y) { const [a, b, c, d] = this.L.area; return [a + x * (b - a), c + y * (d - c)]; }
  unspot(x, y) { const [a, b, c, d] = this.L.area, f = (v, p, q) => Math.max(0, Math.min(1, (v - p) / (q - p))); return [f(x, a, b), f(y, c, d)]; }
  plan() { const R = this.L.rows, [, cols, dx, y] = R.find((r) => this.men.size <= r[0]) || R.at(-1); return { cols, dx, y }; }
  seat(i) { const { cols, dx, y } = this.plan(), r = Math.floor(i / cols), n = Math.max(1, Math.min(cols, this.men.size - r * cols)); return [this.L.w / 2 + (i % cols - (n - 1) / 2) * dx, y[r] ?? y.at(-1)]; }     // 每一排都置中
  /* 指到誰：畫面座標（0～1）附近最近的小人，掛出他的名牌 */
  point(x, y) {
    let hit = null, best = 20; if (x !== null) for (const m of this.men.values()) { const d = Math.hypot(m.x - x * this.L.w, m.y - 26 - y * this.L.h); if (d < best) { best = d; hit = m; } }
    for (const m of this.men.values()) m.el.classList.toggle("hot", m.hot = m === hit);
  }
  /* list：[{uid,name,seat,on,pos,stage}] */
  set(list, sit) {
    this.sit = sit; const keep = new Set(list.map((p) => p.uid));
    for (const [u, m] of this.men) if (!keep.has(u)) { m.el.remove(); this.men.delete(u); }
    for (const p of list) {
      let m = this.men.get(p.uid);
      if (!m) {
        m = { uid: p.uid, x: null, y: null, face: 1, t: Math.random() * 4, hop: 0, el: document.createElement("div"), tag: document.createElement("span"), talk: null }; m.el.className = "dg-man"; m.tag.className = "dg-tag"; m.el.append(m.tag); this.layer.append(m.el); this.men.set(p.uid, m);
        lookOf(p.name).then((l) => { m.look = l; m.img = pic(new URL(l.file, root)); m.img.onload = () => this.wake(); this.place(); });
      }
      Object.assign(m, { name: p.name, seat: p.seat, on: p.on, pos: p.pos, stage: p.stage, label: p.label, cls: p.cls });
    }
    this.place();
  }
  place() {
    for (const m of this.men.values()) {
      const L = this.L;
      if (m.stage) [m.tx, m.ty, m.end] = [...L.stand, 1];
      else if (this.sit) { const [x, y] = this.seat(m.seat); m.tx = x; m.ty = y + Math.max(0, Math.min(23, (m.look?.rows || 42) - 30)); m.end = x < L.w / 2 ? 1 : -1; }
      else { const p = m.pos || { x: .05 + (m.seat * .7549 + .3) % 1 * .9, y: .1 + (m.seat * .5698 + .3) % 1 * .75 };     // 還沒走動的人平均散開
        [m.tx, m.ty] = this.spot(p.x, p.y); m.end = 0; }
      if (m.x === null || this.still.matches) { m.x = m.tx; m.y = m.ty; if (m.end) m.face = m.end; }
      m.tag.textContent = m.label ?? m.name; m.el.className = "dg-man " + (m.cls || "") + (m.on ? "" : " off") + (m.hot ? " hot" : "");
    }
    this.layer.classList.toggle("crowd", this.men.size > CROWD);
    this.wake();
  }
  hop(uid) { const m = this.men.get(uid); if (m && !this.still.matches) { m.hop = 1; this.wake(); } }
  say(uid, text, cls = "") {
    const m = this.men.get(uid); if (!m) return; m.talk?.remove();
    if (this.men.size > CROWD) { const on = this.layer.querySelectorAll(".dg-talk"); if (on.length > 7) on[0].remove(); }     // 人多時同時最多八個泡泡
    const b = document.createElement("span"); b.className = "dg-talk " + cls; b.textContent = text; m.el.append(b); m.talk = b;
    clearTimeout(m.tt); m.tt = setTimeout(() => { b.remove(); if (m.talk === b) m.talk = null; }, 3200); this.wake();
  }
  wake() { if (!this.on) { this.on = true; this.was = 0; requestAnimationFrame((t) => this.tick(t)); } }
  tick(t) {
    if (this.was && t - this.was < 40) return requestAnimationFrame((x) => this.tick(x));
    const dt = this.was ? Math.min(.1, (t - this.was) / 1000) : .04; this.was = t; let busy = false;
    for (const m of this.men.values()) {
      const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy), v = 105 * dt; m.walk = d > .6;
      if (m.walk) { const s = Math.min(1, v / d); m.x += dx * s; m.y += dy * s; if (Math.abs(dx) > 1) m.face = dx > 0 ? 1 : -1; m.t += dt * 8; busy = true; }
      else { m.x = m.tx; m.y = m.ty; if (m.end) m.face = m.end; }
      if (m.hop > 0) { m.hop = Math.max(0, m.hop - dt * 1.7); busy = true; }
    }
    this.draw(); if (busy) requestAnimationFrame((x) => this.tick(x)); else this.on = false;
  }
  draw() {
    const g = this.g, L = this.L, w = this.plan().dx; g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, L.w, L.h);     // 畫布是場景的兩倍，小人的圖也是
    const seated = (m) => this.sit && !m.stage && !m.walk, items = [...this.men.values()].map((m) => ({ y: seated(m) ? this.seat(m.seat)[1] - 1 : m.y, m }));
    if (this.sit) for (const m of this.men.values()) { const [x, y] = this.seat(m.seat); items.push({ y, desk: x }); }
    items.sort((a, b) => a.y - b.y);
    for (const { y: at, m, desk } of items) {
      if (desk) { if (this.desk.complete) g.drawImage(this.desk, 32 - w / 2, 0, w, 24, Math.round(desk - w / 2), at, w, 24); continue; }
      const up = Math.sin(m.hop * Math.PI) * 13, x = Math.round(m.x), y = Math.round(m.y - up), f = m.walk ? Math.floor(m.t) % 4 : 1;
      if (!seated(m)) { g.fillStyle = "rgba(30,14,8,.28)"; g.beginPath(); g.ellipse(x, Math.round(m.y), 11, 3, 0, 0, 7); g.fill(); }
      if (m.img?.complete && m.img.naturalWidth) { g.save(); g.globalAlpha = m.on ? 1 : .45; g.translate(x, y - 62); if (m.face > 0) g.scale(-1, 1); const s = m.img.naturalWidth / 4; g.drawImage(m.img, f * s, 0, s, s, -32, 0, 64, 64); g.restore(); }
      const top = y - (m.look?.rows || 42); m.el.style.left = x / L.w * 100 + "%"; m.el.style.top = Math.max(16, top) / L.h * 100 + "%";
      const low = this.sit && !m.stage ? this.seat(m.seat) : null; m.tag.style.top = `calc(${((low ? low[1] + 7 : y + 3) - Math.max(16, top)) / L.h} * var(--sh))`; m.tag.style.left = low ? `calc(${(low[0] - x) / L.w} * var(--sw))` : "0";
    }
  }
}
