/* 地圖的草木和遮擋（照小英雄迷宮 scene9/grove.js、dzsway.js 和草葉互動的做法）
   ‧ 樹葉、小株植物隨風搖；有人走過，小株植物往兩邊撥開，腳邊長出同色的草葉蓋住腳
   ‧ 站在樹、石頭、牆後面時，用 62% 的濃度蓋上去，看得出被擋住，也看得到自己
   ‧ 每片的位置在 data/flora.js，圖在 map/fl_<地圖>.webp，都由 tools/flora.py 產生；座標是地圖原圖像素，K 是原圖和世界座標的倍數（副本 2、練功場 1.6）
   ‧ 活動場景的圖比座標再大一倍（scenes.js 的 hd），用 S 換算，畫的時候要平滑；k 是 t 的是會搖的樹冠，站在底下會被蓋住；p 是矮樹叢，不會動，人走進去時蓋住腳 */
import { FLORA } from "./data/flora.js";
import { SCENES, sceneFile } from "./data/scenes.js";

const HIDE = .62, CELL = 3;
export const floraFile = (map) => sceneFile(map, "fl") || (FLORA[map] ? `map/fl_${map}.webp` : null);

export function createFlora(c, img, still) {
  let K = 2, S = 1, lag = 0, calm = still;                              // 電腦太慢（平均每格超過 1/25 秒）就讓草木停下來，只留遮擋和草葉
  let map = "", items = [], st = [], colors = null, cw = 0, field = null, last = -1, acts = [], blades = [], px = new Map();
  const ok = (i) => i?.complete && i.naturalWidth;
  function use(b) {
    if (map === b.map) return; map = b.map; S = SCENES[map]?.hd || 1; items = (FLORA[map] || []).map((p) => { const [k, u, v, w, h, x, y, base] = p; return { k, u, v, w, h, x, y, base, X: x + w / 2, Y: y + h }; });
    st = items.map(() => ({ rot: 0, dv: 0 })); colors = null; last = -1; px = new Map(); field = window.GrassStep ? GrassStep.create(sample) : null;
  }
  /* 地圖每 3 個像素取一個顏色，草地才長草葉；樹叢、石頭、小株植物的位置不長 */
  function read(m, W, H) {
    const w = Math.ceil(W * K / CELL), h = Math.ceil(H * K / CELL), cv = document.createElement("canvas"); cv.width = w; cv.height = h; const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(m, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data; g.clearRect(0, 0, w, h); const a = img(floraFile(map) || ""); if (floraFile(map) && ok(a)) for (const p of items) if (p.k === "o" || p.k === "g") g.drawImage(a, p.u * S, p.v * S, p.w * S, p.h * S, p.x / CELL, p.y / CELL, p.w / CELL, p.h / CELL);
    const f = g.getImageData(0, 0, w, h).data; cw = w; colors = new Array(w * h); for (let i = 0; i < w * h; i++) { const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2]; colors[i] = f[i * 4 + 3] < 90 && G > 74 && G >= R * 1.03 && G > B * 1.5 ? [R, G, B] : null; }
  }
  function sample(x, y) { return colors?.[Math.floor(y * K / CELL) * cw + Math.floor(x * K / CELL)] || null; }

  function step(b, T, dt) {
    if (last === T) return; last = T; lag += (dt - lag) * .01; if (lag > .04) calm = true; dt = Math.min(.05, dt);
    acts = b.units.filter((u) => !u.hidden && !u.post && (u.alive || u.man)).map((u) => { const o = px.get(u), vx = o === undefined ? 0 : Math.sign(Math.round((u.x - o) * 10)); px.set(u, u.x); return { x: u.x * K, y: u.y * K, h: u.h * K, vx, u, up: (u.z || 0) > 0 || u.fly || !u.alive }; });
    const gust = .8 + .35 * Math.sin(T * .37) + .15 * Math.sin(T * .83 + 1);          // 風一陣一陣
    items.forEach((p, j) => {
      if (calm || p.k !== "c" && p.k !== "t" && p.k !== "g") return; const s = st[j], seed = p.X * .011 + p.Y * .004;
      let to = (Math.sin(T * 1.7 + seed) + .34 * Math.sin(T * 3.15 + seed * 1.4)) * (p.k === "g" ? .085 : .026) * gust;
      if (p.k === "g") for (const a of acts) { if (a.up) continue; const d = p.X - a.x, m = Math.hypot(d / (p.w * .5 + 24), (p.base - a.y) / (p.h * .5 + 14)); if (m < 1) to += .55 * Math.sign(d + a.vx * 3 || 1) * (1 - m * m); }
      s.dv = (s.dv + (to - s.rot) * 123 * dt) * Math.exp(-10 * dt); s.rot += s.dv * dt;
    });
    blades = field && colors ? field.update(T, acts.filter((a) => !a.up).map((a) => ({ x: a.u.x, y: a.u.y, feet: a.u.boss ? [{ x: a.u.x - a.u.rad * .7, y: a.u.y }, { x: a.u.x + a.u.rad * .7, y: a.u.y }] : undefined, height: a.u.h })), { still, low: acts.length > 9 }) : [];
  }
  /* 一片：下緣不動，越高歪越多 */
  function piece(a, p, rot) { const u = p.u * S, v = p.v * S, w = p.w * S, h = p.h * S; if (!rot) return c.drawImage(a, u, v, w, h, p.x, p.y, p.w, p.h); c.save(); c.translate(p.X, p.Y); c.transform(1, 0, -rot, 1, 0, 0); c.drawImage(a, u, v, w, h, -p.w / 2, -p.h, p.w, p.h); c.restore(); }
  const world = (f) => { c.save(); c.scale(1 / K, 1 / K); c.imageSmoothingEnabled = S > 1; f(); c.restore(); };

  return {
    /* 底圖畫好後呼叫：先補小株植物底下的地面，再畫會動的草木 */
    ground(b, m, cam, T, dt) {
      use(b); if (ok(m)) K = m.naturalWidth / b.W / S; if (!colors && ok(m) && (!floraFile(map) || ok(img(floraFile(map))))) read(m, b.W, b.H); step(b, T, dt);
      const a = floraFile(map) && img(floraFile(map)); if (!a || !ok(a)) return; const l = cam.x * K - 40, t = cam.y * K - 40, r = l + cam.w * K + 80, d = t + cam.h * K + 80;
      const seen = (p) => p.x < r && p.x + p.w > l && p.y < d && p.y + p.h > t;
      if (!calm) world(() => { for (const p of items) if (p.k === "b" && seen(p)) piece(a, p, 0); items.forEach((p, j) => { if ((p.k === "c" || p.k === "t" || p.k === "g") && seen(p)) piece(a, p, st[j].rot); }); });
    },
    /* 和人物一起照前後排序的東西：{ y, draw } */
    things(b) {
      const out = [], a = floraFile(map) && img(floraFile(map));
      if (a && ok(a)) items.forEach((p, j) => { if (p.k === "b" || p.k === "c") return; const x = p.x, r = p.x + p.w; if (!acts.some((u) => u.y < p.base - 2 && u.y > p.y - 6 && u.x > x - 24 && u.x < r + 24)) return;
        out.push({ y: p.base / K, draw: () => world(() => { c.globalAlpha = p.k === "o" || p.k === "t" ? HIDE : .9; piece(a, p, calm ? 0 : st[j].rot); }) }); });
      const rows = new Map(); for (const p of blades) { const k = Math.floor(p.x / 24) + "," + Math.floor(p.y); (rows.get(k) || rows.set(k, []).get(k)).push(p); }
      const D = { sx: .72, sy: .72, smooth: false }; for (const L of rows.values()) out.push({ y: L[0].y + .01, draw: () => field.draw(c, L, D) });
      return out;
    },
    count: () => ({ items: items.length, blades: blades.length, st }),
  };
}
