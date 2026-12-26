/* 畫板：把一串筆畫資料畫到 canvas，也負責收集自己的筆畫。座標固定 800×500，和螢幕大小無關。 */
export const W = 800, H = 500, K = 1.5;
const b36 = (n) => Math.max(0, Math.min(1295, Math.round(n))).toString(36).padStart(2, "0");
export const enc = (pts) => pts.map(([x, y]) => b36(x) + b36(y)).join("");
export const dec = (s) => { const o = []; for (let i = 0; i + 4 <= (s || "").length; i += 4) o.push([parseInt(s.slice(i, i + 2), 36), parseInt(s.slice(i + 2, i + 4), 36)]); return o; };

export class Board {
  constructor(cv) { this.cv = cv; cv.width = W * K; cv.height = H * K; this.g = cv.getContext("2d", { willReadFrequently: true }); this.ops = []; this.clear(); }
  clear() { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#fff"; g.fillRect(0, 0, this.cv.width, this.cv.height); this.last = {}; }
  reset() { this.ops = []; this.clear(); }
  add(op) {     // op.k：l 筆、i 直線、r 方框、e 圓、f 倒顏料、x 清空、u 復原；op.s 是同一筆的編號
    if (op.k === "u") {
      const s = this.ops.at(-1)?.s; if (s === undefined) return;
      this.ops = this.ops.filter((o) => o.s !== s); this.clear(); this.ops.forEach((o) => this.draw(o));
    } else { this.ops.push(op); this.draw(op); }
  }
  load(ops) { this.reset(); for (const o of ops) if (o.k === "u") { const s = this.ops.at(-1)?.s; this.ops = this.ops.filter((x) => x.s !== s); } else this.ops.push(o); this.ops.forEach((o) => this.draw(o)); }
  draw(op, g = this.g) {
    const p = dec(op.p); g.setTransform(K, 0, 0, K, 0, 0); g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = "#" + (op.c || "000000"); g.lineWidth = op.w || 4;
    if (op.k === "x") return this.clear();
    if (!p.length) return;
    if (op.k === "f") return this.fill(p[0], op.c);
    g.beginPath();
    if (op.k === "l") {
      const from = this.last[op.s];
      if (!from) { g.arc(...p[0], g.lineWidth / 2, 0, 7); g.fill(); }
      { let q = from || p[0]; for (const t of from ? p : p.slice(1)) { g.beginPath(); g.moveTo(...q); g.lineTo(...t); g.stroke(); q = t; } }     // 一小段一小段畫，每個人看到的像素才會一模一樣，倒顏料也不會有人漏色
      this.last[op.s] = p.at(-1);
    } else shape(g, op.k, p[0], p.at(-1));
  }
  fill([x, y], hex) {     // 掃描線填色；容許線條邊緣的半透明像素
    const w = this.cv.width, h = this.cv.height, im = this.g.getImageData(0, 0, w, h), d = new Uint32Array(im.data.buffer), b = im.data;
    x = Math.min(w - 1, Math.round(x * K)); y = Math.min(h - 1, Math.round(y * K));
    const s = (y * w + x) * 4, r0 = b[s], g0 = b[s + 1], b0 = b[s + 2], n = parseInt(hex, 16), c = (255 << 24 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0, seen = new Uint8Array(w * h);
    const ok = (i) => !seen[i] && Math.abs(b[i * 4] - r0) + Math.abs(b[i * 4 + 1] - g0) + Math.abs(b[i * 4 + 2] - b0) < 130, st = [y * w + x];
    while (st.length) {
      let i = st.pop(); if (!ok(i)) continue;
      const row = i - i % w; while (i > row && ok(i - 1)) i--;
      let up = false, dn = false;
      for (; i < row + w && ok(i); i++) {
        seen[i] = 1;
        if (i >= w) { const u = ok(i - w); if (u && !up) st.push(i - w); up = u; }
        if (i < w * (h - 1)) { const u = ok(i + w); if (u && !dn) st.push(i + w); dn = u; }
      }
    }
    for (let i = 0; i < seen.length; i++) if (seen[i]) { d[i] = c; const e = i % w; if (e && !seen[i - 1]) d[i - 1] = mix(d[i - 1], c); if (e < w - 1 && !seen[i + 1]) d[i + 1] = mix(d[i + 1], c); }
    this.g.putImageData(im, 0, 0);
  }
}
const mix = (a, b) => (((a >>> 1) & 0x7f7f7f7f) + ((b >>> 1) & 0x7f7f7f7f) | 0xff000000) >>> 0;     // 填色與線條交界補半格，避免留白邊
export function shape(g, k, a, b) {
  g.beginPath();
  if (k === "i") { g.moveTo(...a); g.lineTo(...b); }
  if (k === "r") g.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
  if (k === "e") g.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, 7);
  g.stroke();
}
/* 收集滑鼠、手指、觸控筆的筆畫。send(op) 每 0.18 秒送一段 */
export function pen(board, over, tool, send) {
  const cv = over, og = cv.getContext("2d"); cv.width = W * K; cv.height = H * K; og.setTransform(K, 0, 0, K, 0, 0); og.lineCap = og.lineJoin = "round";
  let id = null, pts = [], start = null, n = Date.now(), timer = 0, first = true, live = null;
  const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const wipe = () => og.clearRect(0, 0, W, H), put = (op) => { board.add(op); send(op); };
  const flush = () => { if (!pts.length || !live) return; send({ ...live, p: enc(pts) }); pts = []; first = false; };
  const line = (p) => { board.add({ ...live, p: enc([p]) }); pts.push(p); };
  const color = () => tool.k === "z" ? "ffffff" : tool.c, width = () => tool.k === "z" ? Math.max(18, tool.w * 2) : tool.w;
  cv.onpointerdown = (e) => {
    if (!tool.on() || id !== null || e.button > 0) return; e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch { } start = at(e); n++;
    if (tool.k === "f") { put({ k: "f", s: n, c: tool.c, p: enc([start]) }); id = null; return; }
    live = { k: tool.k === "z" ? "l" : tool.k, s: n, c: color(), w: width() };
    if (live.k === "l") { first = true; line(start); clearInterval(timer); timer = setInterval(flush, 180); }
  };
  cv.onpointermove = (e) => {
    if (e.pointerId !== id) return; const all = e.getCoalescedEvents?.() || [], ev = all.length ? all : [e];
    if (live.k === "l") for (const x of ev) { const p = at(x), q = pts.at(-1) || start; if (Math.hypot(p[0] - q[0], p[1] - q[1]) >= 2.5) { line(p); start = p; } }
    else { wipe(); og.strokeStyle = "#" + live.c; og.lineWidth = live.w; shape(og, live.k, start, at(e)); }
  };
  const end = (e) => {
    if (e && e.pointerId !== id) return; if (id === null) return; id = null; clearInterval(timer);
    if (live.k === "l") flush(); else { wipe(); const b = e && at(e); if (b && Math.hypot(b[0] - start[0], b[1] - start[1]) > 3) put({ ...live, p: enc([start, b]) }); }
    live = null;
  };
  cv.onpointerup = end; cv.onpointercancel = end; cv.oncontextmenu = (e) => e.preventDefault();
  return { undo: () => { end(); if (board.ops.length) put({ k: "u" }); }, clear: () => { end(); if (board.ops.length) put({ k: "x", s: ++n }); }, stop: () => { end(); wipe(); } };
}
