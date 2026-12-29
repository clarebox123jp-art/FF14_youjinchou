/* 後來加的 13 位職業專屬玩法的畫面：亡魂、炸彈、驚喜盒、小車、結界符、星鏢、兔耳朵、順風。規則在 sig2.js，由 sigdraw.js 呼叫 */
import { CFG } from "./config.js";
import { INVENT } from "./data/orig.js";

export const MORE_PAL = { a: "#a8b8ff", A: "#e6ecff", n: "#33334a", N: "#5a5a78", o: "#ff8a2c", i: "#3fa9f5", I: "#a8dcff", q: "#f4c84a", Q: "#fff0a8", u: "#c0283c", U: "#ff6a7a", v: "#8a3cc8" };
/* 像素小圖：一個字母一格，顏色在 sigdraw.js 的 PAL 和上面 */
export const MORE_ART = {
  ghost: ["....kkkkk....", "...kAAAAAk...", "..kAAAAAAAk..", ".kAAnAAAnAAk.", ".kAAnAAAnAAk.", ".kAAAAAAAAAk.", ".kAaAAnAAaAk.", "kAAAAAAAAAAAk", "kaAAAAAAAAAak", ".kkaAAAAAakk.", "..kaaaaaaak..", "..kak.kak.k..", "...k...k....."],
  timebomb: ["........oY..", ".......bYo..", "......bk....", "...kkkkk....", "..knnnnnk...", ".knNNnnnnk..", ".knNwnnnnk..", ".knNnnnnnk..", ".knnnnnnnk..", "..knnnnnk...", "...kkkkk...."],
  box: ["kkkkkkkkkkkk", "kUuuuqquuuUk", "kkkkkkkkkkkk", ".kvvvqqvvvk.", ".kvqvqqvqvk.", ".kvvvqqvvvk.", ".kvqvqqvqvk.", ".kvvvqqvvvk.", ".kkkkkkkkkk."],
  glove: ["..kkkkkk..", ".kUUUUUuk.", "kUUUUUUuuk", "kUUwUUUuuk", "kUUUUUUuuk", ".kUUUUuuk.", "..kwwwwk..", "...ksdk...", "...kdsk...", "...ksdk...", "...kdsk..."],
  balloon: ["..kkkk..", ".kIIiik.", "kIwIiiik", "kIIiiiik", "kIiiiiik", ".kiiiik.", "..kiik..", "...kk...", "...d....", "....d...", "...d...."],
  popper: ["r..y..E..p", ".E..r..y..", "y..p..E..r", "..r..y..p.", ".p..E..r..", "...y..p..."],
  car: ["......kkkkk.....", ".....kIIwIIk....", "....kIIwIIIIk...", ".kkkkkkkkkkkkkk.", "kiiiiiiiiiiiiiqk", "kiiwwiiiiiiiiiqk", "kiwrwwiiiiiiiiik", "kkkkkkkkkkkkkkkk", "..knsnk...knsnk.", "...kkk.....kkk.."],
  dart: ["....kqk....", "....kQk....", "....kQk....", "kkkkQQqkkkk", "kqQQQiqqqqk", ".kqQiIiqqk.", "..kqqiqqk..", "..kqQkqqk..", ".kqqk.kqqk.", ".kqk...kqk.", ".kk.....kk."],
  anchor: ["....kkk....", "...ks.sk...", "....ksk....", "..kkksdkk..", "..kssssdk..", "....ksk....", "....ksk....", "kk..ksk..kk", "ksk.ksk.kdk", ".kssksksdk.", "..kksssdk..", "....kkk...."],
  ofuda: [".rrrrrr.", "rccccccr", "rcrrrrcr", "rccrrccr", "rcrrrrcr", "rcrccrcr", "rccrrccr", "rcrccrcr", "rccccccr", ".rrrrrr."],
  /* 科學發明家掉在地上的六種發明 */
  g_heal: ["...kkkk...", "...kbbk...", "...kIwk...", "..kkIIkk..", ".kIIIIIIk.", "kIwUUUUUIk", "kUwUUUUuUk", "kUUUUUUuUk", ".kUUUUuuk.", "..kkkkkk.."],
  g_purify: ["..kkkkkk..", "..kwwwwk..", "...kIIk...", "...kIwk...", "...kIIk...", "...kTTk...", "...kTwk...", "...kTtk...", "...kttk...", "....kk...."],
  g_boost: ["...kkkk...", ".kkkqqkkk.", ".kqqQQqqk.", "kkqkkkkqkk", "kqQkoYkQqk", "kqQkYokQqk", "kkqkkkkqkk", ".kqqQQqqk.", ".kkkqqkkk.", "...kkkk..."],
  g_smoke: ["....kkkk..", "...kssdk..", "..kkkkkkk.", ".kVVVVVVVk", ".kVkkVkkVk", ".kVkkVkkVk", ".kVVkVVVVk", ".kVkVkVkVk", ".kVVVVVVvk", "..kkkkkkk."],
  g_beam: ["............", ".kkkkkkkkkk.", "kssssssskYYk", "kswUUUwskYwk", "kssssssskYYk", ".kkkdskkkkk.", "...kdsk.....", "...kddsk....", "....kddk....", "....kkkk...."],
  g_field: [".kkkkkkkkk.", "kIIIwIIIIIk", "kIiiiiiiiIk", "kIiiwwwiiIk", "kIiiwwwiiIk", "kIiiiiiiiIk", ".kIiiiiiIk.", ".kIiiiiiIk.", "..kIiiiIk..", "...kIiIk...", "....kkk...."],
  ears: ["..kk....kk..", ".kwwk..kwwk.", ".kwpk..kpwk.", ".kwpk..kpwk.", ".kwpk..kpwk.", ".kwpk..kpwk.", "..kwk..kwk..", "...kkkkkk..."],
};
const GLOW = { heal: "#ff8a9a", purify: "#8ff0dc", boost: "#ffd35a", smoke: "#c98aff", beam: "#ffe04a", field: "#8fd0ff" };
export function createMoreDraw(c, put, label, fade, top) {
  const C = CFG.sig2;
  const turn = (k, x, y, s, a, r) => { c.save(); c.translate(x, y); c.rotate(r); put(k, 0, s * 5.5, s, a); c.restore(); };
  const flip = (k, x, y, s, a, d) => { c.save(); c.translate(x, y); c.scale(d < 0 ? 1 : -1, 1); put(k, 0, 0, s, a); c.restore(); };
  const ring = (x, y, r, fill, line, dash = 0) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); c.strokeStyle = line; c.lineWidth = 2; c.setLineDash([9, 7]); c.lineDashOffset = dash; c.stroke(); c.setLineDash([]); };
  return {
    ground(b, T) {
      for (const w of b.wards) { c.globalAlpha = Math.min(1, (w.end - b.time) * 2); ring(w.x, w.y, w.r, "rgba(255,190,214,.2)", "rgba(255,110,150,.9)", -T * 26); c.globalAlpha = 1; }
      for (const z of b.bombs) { const left = z.end - b.time, p = Math.abs(Math.sin(T * (14 - left * 3))); ring(z.x, z.y, C.bomb.r, `rgba(255,74,42,${.08 + .1 * p})`, `rgba(255,120,60,${.45 + .4 * p})`); }
    },
    things(b, T, L) {
      for (const w of b.wards) for (let i = 0; i < 4; i++) { const a = T * .6 + i * Math.PI / 2, x = w.x + Math.cos(a) * w.r, y = w.y + Math.sin(a) * w.r; L.push({ y, draw: () => put("ofuda", x, y - 8 + Math.sin(T * 3 + i) * 3, 2.4, Math.min(1, (w.end - b.time) * 2)) }); }
      for (const g of b.ghosts) L.push({ y: g.y, draw: () => flip("ghost", g.x, g.y - 12 + Math.sin(T * 4 + g.t0 * 9) * 4, 2.6, .82 * fade(b, g, T), g.dir || 1) });
      for (const z of b.bombs) L.push({ y: z.y, draw: () => { const left = z.end - b.time; put("timebomb", z.x, z.y + 6, 3 + (left < 1 ? .4 * Math.abs(Math.sin(T * 16)) : 0)); label(String(Math.max(1, Math.ceil(left))), z.x, z.y - 38, "#ffd27a", 15); } });
      for (const o of b.boxes) L.push({ y: o.y, draw: () => { const t = b.time - o.t0, q = Math.min(1, t * 6), a = Math.min(1, (o.end - b.time) * 3); if (o.k === 0) put("glove", o.x, o.y - 18 * q, 3.2 * q, a); if (o.k === 1) put("popper", o.x, o.y - 30 - 14 * q, 5 * q, a); if (o.k === 2) for (const i of [-1, 0, 1]) put("balloon", o.x + i * 22, o.y - 26 - t * 34 - (i ? 0 : 10), 2.8 * q, a); put("box", o.x, o.y + 4, 3, a); } });
      /* 地上的發明：從做的人身上拋出來，落地後有光圈和名字，快消失時閃爍 */
      for (const o of b.gears || []) { const p = Math.min(1, (b.time - o.t0) / .5), y = o.y0 + (o.y - o.y0) * p, I = INVENT[o.id], col = GLOW[o.id]; if (b.show?.veil?.(o.by)) continue; L.push({ y: o.y, draw: () => {
        const x = o.x0 + (o.x - o.x0) * p, a = o.end - b.time < 4 ? fade(b, { end: Math.min(o.end, b.time + 1) }, T) : 1, up = p < 1 ? Math.sin(p * Math.PI) * 54 : 5 + Math.sin(T * 4 + o.x) * 2.5;
        if (p === 1) { const r = 17 + Math.sin(T * 5 + o.x) * 1.5; c.save(); c.globalAlpha = .85 * a; c.fillStyle = col + "44"; c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.ellipse(o.x, o.y, r, r * .45, 0, 0, 7); c.fill(); c.stroke(); c.restore(); }
        put("g_" + o.id, x, y - up, 2.3, a); if (p === 1 && !b.crowd) label(I.n, o.x, o.y + 17, col, 11);
      } }); }
      for (const k of b.cars) if (k.u.alive) L.push({ y: k.y, draw: () => flip("car", k.x, k.y + 2 + (Math.floor(T * 8) % 2), 2.2, 1, -k.dir) });
      for (const z of b.booms) L.push({ y: z.y, draw: () => { const g = c.createRadialGradient(z.x, z.y - 24, 0, z.x, z.y - 24, 24); g.addColorStop(0, "rgba(255,226,122,.7)"); g.addColorStop(1, "rgba(255,226,122,0)"); c.fillStyle = g; c.fillRect(z.x - 24, z.y - 48, 48, 48); turn("dart", z.x, z.y - 24, 3, 1, T * 18); } });
    },
    /* 丟出去的星鏢、船錨 */
    fling(o, x, y, X, Y, q) {
      if (o.spr === "anchor") { c.strokeStyle = "#8d98a8"; c.lineWidth = 3; c.setLineDash([5, 3]); c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(x, y); c.stroke(); c.setLineDash([]); put("anchor", x, y + 16, 2.8); return; }
      if (o.spr.startsWith("g_")) return put(o.spr, x, y + 12, 2.6);
      turn("dart", x, y, 2.4, 1, q * 14);
    },
    marks(b, T) {
      for (const u of b.units) {
        if (!u.alive || u.hidden) continue;
        if (u.bunny > b.time && u.st.stun) put("ears", u.x, top(u) + 10, 3);
        if (u.dartSky) { const s = u.dartSky, q = Math.min(1, (b.time - s.t0) / (s.end - s.t0)); for (let i = 0; i < Math.min(5, s.n); i++) turn("dart", u.x + (i - 2) * 22, u.y - u.h - 34 - 90 * Math.sin(q * Math.PI) + i % 2 * 8, 2, .85, T * 10 + i); }
        for (const [v, m, col] of [[u.pup, u.mh, "#c8b8ff"], [u.wall, u.mh * 10, "#aaccff"]]) if (v > 0) { const y = top(u) - (col === "#aaccff" ? 16 : 11); c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(u.x - 19, y, 38, 4); c.fillStyle = col; c.fillRect(u.x - 18, y + 1, 36 * Math.min(1, v / m), 2); }
        if (u.darts != null && u === b.me) for (let i = 0; i < C.dart.max; i++) put("dart", u.x + (i - 3) * 13, u.y - u.h - (u.z || 0) - 28, 1.1, i < u.darts ? 1 : .22);
      }
      if (b.tail) { c.fillStyle = "rgba(190,250,210,.8)"; for (const u of b.units) if (u.alive && u.side === b.tail.side) { c.beginPath(); for (let i = 0; i < 3; i++) { const x = u.x - 26 + ((T * 90 + i * 19) % 52), y = u.y - 12 - i * 18; c.moveTo(x - 11, y); c.quadraticCurveTo(x, y - 6.5, x + 11, y); c.quadraticCurveTo(x, y - 2.5, x - 11, y); } c.fill(); } }
    },
  };
}
