/* 專屬玩法的畫面：陣法、火地板、小樹、藥瓶、草稿、蛋糕、頭上的提示、入夜和下雨。規則在 sig.js */
import { draw as mark } from "./status.js";
import { CFG } from "./config.js";
import { MORE_ART, MORE_PAL, createMoreDraw } from "./sig2draw.js";
const PAL = { k: "#2a1c14", w: "#ffffff", c: "#e8dcc4", b: "#7a4a28", g: "#3f8f3a", G: "#7fd46a", r: "#e8344a", p: "#ff9ec4", y: "#f6d7a7", t: "#58d0b8", T: "#c8fff0", s: "#9aa4b0", d: "#5a5a66" };
/* 像素小圖：一個字母一格 */
const ART = {
  tree: ["....kkkkkk....", "..kkgGGggGkk..", ".kgGGggggGGgk.", ".kGGgggGGgggk.", "kgGggGGGGggGgk", "kggggGGgggGGgk", "kgGGgggggggggk", ".kggggkkggggk.", "..kkkkbbkkkk..", ".....kbbk.....", ".....kbbk.....", "....kbbbbk....", "...kbbbbbbk..."],
  item: ["...kkkk...", "...kbbk...", "...kTTk...", "..kkTTkk..", ".kTTttttk.", "kTwtttttTk", "kTwtttttTk", "kttttttttk", ".kttttttk.", "..kkkkkk.."],
  paper: ["kkkkkkkkkk..", "kwwwwwwwkck.", "kwddwwdwkcck", "kwddwwdwkkkk", "kwwwwwwwwwwk", "kwdddwdddwwk", "kwwwwwwwwwwk", "kwddwdddwdwk", "kwwwwwwwwwwk", "kkkkkkkkkkkk"],
  cake: [".....krk......", "....krrk......", "..kkkkkkkkkk..", ".kppppppppppk.", ".kpwppwppwppk.", ".kwwpwwpwwpwk.", ".kyyyyyyyyyyk.", ".kppppppppppk.", ".kyyyyyyyyyyk.", "kkkkkkkkkkkkkk", "kwwwwwwwwwwwwk", ".kkkkkkkkkkkk."],
};
/* 五種草藥：形狀和顏色都不同，頭上再加一個字 */
Object.assign(PAL, { R: "#ff5a6e", B: "#4a90ff", L: "#a8d8ff", V: "#9a4ad8", P: "#d8a0ff", O: "#ff7a1c", Y: "#ffe04a", E: "#4ed07a", F: "#c8ffd0" });
Object.assign(ART, {
  heal: ["...kk.kk...", "..kRRkRRk..", ".kRwRRRRRk.", ".kRRRRRRRk.", "..kRRRRRk..", "...kRRRk...", "....kRk....", ".kk..kg.kk.", "kGGk.kgkGGk", ".kGGkkgkGk.", "..kkGgGkk..", "....kgk....", "....kgk...."],
  mana: [".....k.....", "....kLk....", "...kLBBk...", "..kLBBBBk..", ".kLwBBBBBk.", ".kLBBBBBBk.", ".kBBBBBBBk.", "..kBBBBBk..", "...kkgkk...", ".kk.kgk.kk.", "kGGkkgkkGGk", ".kkGGgGGkk.", "....kgk...."],
  weak: ["k..k...k..k", "kVkkVkVkkVk", ".kVkVPVkVk.", "..kVPPPVk..", "kkVPPwPPVkk", ".kVPPPPPVk.", "..kVPPPVk..", ".kVkVVVkVk.", "kk.kkgkk.kk", "...k.g.k...", "..kGkgkGk..", "...kGgGk...", "....kgk...."],
  wind: ["......kkkk.", "....kkEEFk.", "...kEEFEk..", "..kEEFEk...", "..kEFEk.kk.", ".kkEFk.kEFk", "kFEkFkkEFk.", ".kFEkkEFk..", "..kFEEFk...", "...kEgk....", "....kgk....", "....kgk....", "....kgk...."],
  bomb: ["......kYk..", ".....kYOYk.", "......kYk..", ".....kbk...", "...kkbkk...", "..kOOYOOk..", ".kOYYOOOOk.", ".kOYOOOOOk.", ".kOOOOOROk.", ".kOOOOORRk.", "..kOORRRk..", "...kkkkk...", "..kGkgkGk.."],
});
Object.assign(ART, MORE_ART); Object.assign(PAL, MORE_PAL);
const NAME = { heal: ["療", "#ff8a9a"], mana: ["魔", "#8fc8ff"], weak: ["破", "#d8a0ff"], wind: ["風", "#a8f0b8"], bomb: ["爆", "#ffb060"] };
const made = {};
function sprite(k) {
  if (made[k]) return made[k];
  const A = ART[k], n = document.createElement("canvas"); n.width = A[0].length; n.height = A.length; const x = n.getContext("2d");
  A.forEach((row, j) => [...row].forEach((ch, i) => { if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i, j, 1, 1); } })); return (made[k] = n);
}
export function createSigDraw(c, label) {
  const put = (k, x, y, s, a = 1) => { const i = sprite(k); c.save(); c.globalAlpha = a; c.imageSmoothingEnabled = false; c.drawImage(i, Math.round(x - i.width * s / 2), Math.round(y - i.height * s), i.width * s, i.height * s); c.restore(); };
  const fade = (b, o, T) => (o.end - b.time < 1.2 ? .45 + .5 * Math.abs(Math.sin(T * 8)) : 1), top = (u) => u.y - (u.z || 0) - u.h * (u.foe?.head || 1) - (u.fly ? 14 : 0);
  let orbs = []; const more = createMoreDraw(c, put, label, fade, top);
  return {
    clear() { orbs = []; },
    /* 飛過去的光球：a、b 是單位 */
    orb({ a, b, col, flash, spr }) { if (!flash) orbs.push({ x: a.x, y: a.y - a.h * .5, to: b, col, spr, t: 0 }); },
    ground(b, T) {
      more.ground(b, T);
      const z = b.strat; if (z) {
        const a = Math.min(1, (z.end - b.time) / 2, 1); c.save(); c.translate(z.x, z.y); c.scale(1, .62); c.globalAlpha = a; c.fillStyle = "rgba(70,150,210,.2)"; c.strokeStyle = "rgba(127,220,255,.85)"; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, z.r, 0, 7); c.fill(); c.setLineDash([14, 9]); c.lineDashOffset = -T * 24; c.stroke(); c.setLineDash([]); c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, z.r * .82, 0, 7); c.stroke();
        c.rotate(T * .2); c.beginPath(); for (let i = 0; i < 8; i++) { const p = i * 3 * Math.PI / 4; c[i ? "lineTo" : "moveTo"](Math.cos(p) * z.r * .82, Math.sin(p) * z.r * .82); } c.closePath(); c.stroke(); c.restore();
      }
      for (const f of b.flames) { const a = Math.min(1, (f.end - b.time) * 2), n = Math.floor(T * 9 + f.x) % 3; c.globalAlpha = a; for (const [col, w, h] of [["#d8401c", 22, 15], ["#ff8a3c", 16, 12], ["#ffd84a", 8, 8]]) { c.fillStyle = col; c.fillRect(Math.round(f.x - w / 2), Math.round(f.y - h / 2), w, h * .6); c.fillRect(Math.round(f.x - w / 2 + n * 2), Math.round(f.y - h - n), w * .35, h); c.fillRect(Math.round(f.x + w * .12 - n), Math.round(f.y - h * .8), w * .3, h * .8); } c.globalAlpha = 1; }
    },
    /* 要和人物一起照遠近排的東西 */
    things(b, T) {
      const L = [], bob = (o) => Math.sin(T * 4 + o.x) * 2;
      for (const o of b.trees) L.push({ y: o.y, draw: () => { const g = Math.min(1, (b.time - o.t0) * 3); put("tree", o.x, o.y + 4, 4 * g, fade(b, o, T)); } });
      for (const o of b.items) L.push({ y: o.y, draw: () => put("item", o.x, o.y - 3 + bob(o), 2) });
      for (const o of b.herbs) L.push({ y: o.y, draw: () => {
        const g = Math.min(1, (b.time - o.t0) * 4), left = o.end - b.time, hot = o.k === "bomb" && left < 1.6 && Math.floor(T * 10) % 2, [n, col] = NAME[o.k];
        c.fillStyle = "rgba(12,16,8,.34)"; c.beginPath(); c.ellipse(o.x, o.y - 1, 12 * g, 4.5 * g, 0, 0, 7); c.fill();
        if (o.k === "bomb") { c.strokeStyle = `rgba(255,140,50,${.35 + .3 * Math.sin(T * 6)})`; c.lineWidth = 1.5; c.beginPath(); c.ellipse(o.x, o.y, CFG.herb.near, CFG.herb.near, 0, 0, 7); c.stroke(); }
        put(o.k, o.x, o.y + 1, 2.4 * g * (hot ? 1.2 : 1)); label(o.k === "bomb" ? `${n} ${Math.max(1, Math.ceil(left))}` : n, o.x, o.y - 35 * g, col, 12);
      } });
      for (const o of b.papers) L.push({ y: o.y, draw: () => put("paper", o.x, o.y - 3 + bob(o), 2) });
      for (const o of b.cakes) { const p = Math.min(1, (b.time - o.t0) / .45), y = o.y0 + (o.y - o.y0) * p; L.push({ y, draw: () => put("cake", o.x0 + (o.x - o.x0) * p, y - Math.sin(p * Math.PI) * 70, 2.5, fade(b, o, T)) }); }
      more.things(b, T, L);
      return L;
    },
    /* 天色：畫在人物上面、數字下面 */
    sky(b, cam, T, dt, still) {
      if (b.night && !b.crowd) { c.fillStyle = "rgba(12,14,74,.44)"; c.fillRect(cam.x - 20, cam.y - 20, cam.w + 40, cam.h + 40); }
      if (b.rain && !b.crowd) { c.fillStyle = "rgba(30,50,80,.22)"; c.fillRect(cam.x - 20, cam.y - 20, cam.w + 40, cam.h + 40); c.strokeStyle = "rgba(190,220,255,.5)"; c.lineWidth = 1.2; c.beginPath(); for (let i = 0; i < 170; i++) { const s = (i * 97.3) % 1000 / 1000, x = cam.x + ((i * 61.7) % 101) / 101 * (cam.w + 60), y = cam.y + ((s + (still ? 0 : T * 1.6)) % 1) * (cam.h + 30) - 15; c.moveTo(x, y); c.lineTo(x - 5, y + 15); } c.stroke(); }
      for (const o of orbs) { o.t += dt / .4; const q = Math.min(1, o.t), X = o.to.x, Y = o.to.y - o.to.h * .5, x = o.x + (X - o.x) * q, y = o.y + (Y - o.y) * q - Math.sin(Math.PI * q) * (o.spr ? 14 : 46); if (o.spr) { more.fling(o, x, y, X, Y, q); continue; } const g = c.createRadialGradient(x, y, 0, x, y, 14); g.addColorStop(0, "#fff"); g.addColorStop(.45, o.col || "#fff6b0"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); }
      orbs = orbs.filter((o) => o.t < 1);
    },
    /* 頭上的提示 */
    marks(b, T) {
      more.marks(b, T);
      const me = b.me, l = b.aimed || me.sig === "archer" && me.lock;
      if (l?.alive && !l.hidden) { const y = l.y - (l.z || 0) - (l.fly ? 14 : 0) - l.h * .5, r = 15 + Math.sin(T * 6) * 1.5; for (const [w, col] of [[4.5, "rgba(40,0,0,.6)"], [2.2, "#ff4a3a"]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(l.x, y, r, 0, 7); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.moveTo(l.x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5)); c.lineTo(l.x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); } c.stroke(); } }
      for (const q of b.dooms) if (q.t.alive && !q.t.hidden) mark(c, "doom", q.t.x, top(q.t) - 22, 30, Math.max(1, Math.ceil(q.end - b.time)));
      for (const u of b.units) if (u.seen > b.time && u.alive && !u.hidden) label("🔍", u.x + u.h * .3, top(u) - 14, "#fff", 13);
      const g = me.s4 ? b.time - me.s4 : 9; if (g < .8) { const y = me.y - me.h * .5; c.save(); c.globalAlpha = 1 - g * .6; c.fillStyle = "#fff"; c.shadowColor = "#bfe8ff"; c.shadowBlur = 12; c.beginPath(); c.moveTo(me.x - 29, y + 19); c.lineTo(me.x - 1.6, y - 2.4); c.lineTo(me.x + 29, y - 19); c.lineTo(me.x + 1.6, y + 2.4); c.closePath(); c.fill(); c.restore(); label("再按！", me.x, me.y - me.h - 26, "#ffffff", 17); }
      const k = me.cook; if (k) { const x = me.x, y = me.y - me.h - (me.z || 0) - 40, w = 84; c.fillStyle = "rgba(24,14,8,.86)"; c.strokeStyle = "#ffd27a"; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x - w / 2, y - 15, w, 25, 6); c.fill(); c.stroke(); c.fillStyle = "#ffd27a"; c.fillRect(x - w / 2 + 3, y + 6, (w - 6) * Math.max(0, (k.end - b.time) / 8), 2); k.seq.forEach((n, i) => { c.globalAlpha = i < k.i ? .3 : 1; label({ atk: "⚔", jump: "⬆", roll: "🌀" }[n], x + (i - 1) * 26, y + 1, i === k.i ? "#ffe27a" : "#fff", i === k.i ? 16 : 13); }); c.globalAlpha = 1; }
    },
  };
}
