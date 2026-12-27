/* 小英雄迷宮新版戰鬥特效的接頭：預警、戰鬥浮字、打擊、範圍、九尾貓和巨木靈的招式、狀態、說話泡泡。
   畫法在 fx20/（迷宮的 fx1220_*.js、fx1223_herofx.js、el9.js 原樣複製），這裡只換算座標並決定何時畫。
   迷宮的尺寸是這裡的兩倍，所以一律縮小一半、座標乘二再畫。沒載到檔案時各函式回傳 false，由 view.js 照舊畫。 */
import { LINES } from "./data/lines.js";

const GP = 1 / 1.15, MAX = [40, 26, 14];
/* 九尾貓、巨木靈每招演出的秒數（迷宮的 M20L） */
const LIFE = { nine: .5, pounce: .61, claw: .52, burst: .69, arrival: .9, nap: 2, roots: .5, strangle: .5, seed: .95, grow: 1.42, wither: 1.25, branch: .72 };
const BUFF = /提升|上升|強化|增益|加速|[+＋]\d+%/;

export function createFx20(c, { still }) {
  let q = matchMedia("(pointer: coarse)").matches ? 1 : 0, L = [], frame = [], slowT = 0, says = [];
  const W = window, C9 = (el) => W.EL9?.C[el], cards = new Map(), col = (el, or = "#ffe6ac") => C9(el)?.main || or;
  /* 連續一秒多都跑不到 30 格就降一級畫質（迷宮的省電畫法） */
  const pace = (dt) => { slowT = dt > .034 ? slowT + dt : Math.max(0, slowT - dt * 2); if (slowT > 1.6 && q < 2) { q++; slowT = 0; } };
  const half = (f) => { c.save(); c.scale(.5, .5); try { return f() !== false; } catch { return false; } finally { c.restore(); } };
  const add = (k, x, y, life, o = {}) => { if (L.length >= MAX[q]) L.shift(); L.push({ k, x, y, life, t: -(o.wait || 0), ...o }); return true; };

  /* ---------- 預警 ---------- */
  function tele(k, b) {
    if (!W.Warning1220 || k.side === "e" || k.shape === "none" || k.raid) return false;
    const o = { t: k.dur - Math.max(0, k.t), dur: k.dur + .001, col: k.jump ? "o" : "r", src: k.src, x: k.x * 2, y: k.y * 2 }, opt = { MZQ: q, still, labels: false };
    if (k.shape === "all") return half(() => W.Warning1220.draw(c, { ...o, sh: "all", x: 0, y: 0, w: b.W * 2, h: b.H * 2, safe: k.safe.map((s) => ({ x: s.x * 2, y: s.y * 2, r: s.r * 2 })) }, opt));
    /* 直線和扇形的底色在深色地板上太淡，墊一層會填滿的底色 */
    const p = o.t / k.dur, under = (path) => { c.fillStyle = k.jump ? "rgba(255,170,40,.15)" : "rgba(255,50,50,.17)"; for (const v of [1, p]) { c.beginPath(); path(v); c.fill(); } };
    if (k.shape === "r") return half(() => { c.save(); c.translate(o.x, o.y); c.rotate(k.a); under((v) => c.rect(0, -k.wid, k.len * 2 * v, k.wid * 2)); c.restore(); return W.Warning1220.draw(c, { ...o, sh: "r", a: k.a, len: k.len * 2, w: k.wid * 2 }, opt); });
    /* 地面上下壓扁 GP 倍，扇形的角度要先換算，畫出來的兩條邊才會和打得到的範圍一樣 */
    const flat = (a) => { const d = Math.atan2(Math.sin(a) / GP, Math.cos(a)) - a; return a + d - Math.round(d / 2 / Math.PI) * 2 * Math.PI; }, e = k.shape === "f" ? [flat(k.a - k.sp), flat(k.a + k.sp)] : [k.a, k.a], mid = (e[0] + e[1]) / 2, sp = (e[1] - e[0]) / 2;
    return half(() => { c.translate(o.x, o.y); c.scale(1, GP); if (k.shape === "f") under((v) => { c.moveTo(0, 0); c.arc(0, 0, k.r * 2 * v, ...e); c.closePath(); }); return W.Warning1220.draw(c, { ...o, sh: k.shape, x: 0, y: 0, r: k.r * 2, a: mid, sp, lock: !!k.follow }, opt); });
  }

  /* ---------- 戰鬥浮字：0 技能名、1 增益、2 屬性傷害、3 爆擊；整張字卡畫一次就存起來 ---------- */
  const SIZE = [11.5, 11, 14, 19];
  const kind = (d) => (!W.Text1220 || !W.EL9 ? null : d.name ? 0 : d.num ? (C9(d.el) ? (d.crit ? 3 : 2) : null) : BUFF.test(d.text) && !/[-−]\d/.test(d.text) ? 1 : null);
  function card(t, k) {
    const el = C9(t.el) ? t.el : "light", key = `${t.ty}|${t.text}|${el}|${k.toFixed(2)}|${q > 1}`; let e = cards.get(key); if (e) return e;
    const pic = W.EL9.img(el); if (t.ty !== 1 && !(pic?.complete && pic.naturalWidth)) return null;
    const sc = SIZE[t.ty] / W.Text1220.FS[t.ty], S = sc * k; c.save(); const m = W.Text1220.size(c, t.ty, t.text); c.restore();
    const cv = document.createElement("canvas"); cv.width = Math.ceil((m.x1 - m.x0) * S) + 2; cv.height = Math.ceil((m.y1 - m.y0) * S) + 2;
    const g = cv.getContext("2d"); g.setTransform(S, 0, 0, S, -m.x0 * S + 1, -m.y0 * S + 1); W.Text1220.paint(g, t.ty, t.text, C9(el), pic, q > 1);
    e = { cv, ox: -m.x0 * S + 1, oy: -m.y0 * S + 1, r: m.r, sc, w: cv.width / k, h: cv.height / k, p: C9(el) }; if (cards.size > 240) cards.delete(cards.keys().next().value); cards.set(key, e); return e;
  }
  function text(t, x, y, k) {
    if (t.ty === undefined) t.ty = kind(t); if (t.ty === null) return false;
    const e = (t.card ||= card(t, k)); if (!e) return false;
    const z = still || q > 1 ? 1 : 1 + (t.ty === 3 ? .25 : .09) * Math.max(0, 1 - t.t / .19) ** 2, cy = y - SIZE[t.ty] * .35;
    if (!q && !still) { frame.push({ x, y: cy, w: e.w, h: e.h }); try { W.Text1220.flecks(c, { type: t.ty, r: e.r, i: t.i || 0 }, Math.min(1, t.t), e.p, x, cy, z, e.sc, frame); } catch { /* 微光畫不出來就算了 */ } }
    c.imageSmoothingEnabled = true; c.drawImage(e.cv, x - e.ox * z / k, cy - e.oy * z / k, e.cv.width * z / k, e.cv.height * z / k); return true;
  }

  /* ---------- 打擊與範圍 ---------- */
  const pal = (color) => W.Area1220.pal(color);
  const hit = (el, x, y, o = {}) => !!(W.Hit1220 && W.EL9) && add(o.shot ? "shotImpact" : "hit", x, y, .5, { el: C9(el) ? el : null, a: o.shot ? o.a || 0 : 0, heavy: o.big });
  const swing = (x, y, a, r, el, heavy) => !!(W.Hit1220 && W.EL9) && (heavy ? add("chargeWave", x, y, .45, { r, el: C9(el) ? el : null, a: 0 }) : add("slash", x, y, .3, { a, r, el: C9(el) ? el : null }));
  const area = (k, x, y, o = {}) => !!W.Area1220 && add(k, x, y, o.life || .6, o);
  const boss = (id, x, y, o = {}) => !!(W.MZBoss1220 && W.MZDetail) && add(id, x, y, o.life || LIFE[id] || .8, { ...o, boss: 1 });
  let full = 0;
  function one(f) {
    const p = f.t / f.life, x = f.x * 2, y = f.y * 2;
    if (f.boss) { const o = { ...f, x, y, r: (f.r || 32) * 2, len: (f.len || 90) * 2 }; W.MZDetail.floor(c, f.k, o, p, q); W.MZBoss1220.draw(c, f.k, o, p, q); return W.MZDetail.bits(c, f.k, f.k === "pounce" ? x + Math.cos(f.a) * o.len : x, f.k === "pounce" ? y + Math.sin(f.a) * o.len : y - 10, p, q); }
    if (f.k === "guard") return W.Area1220.guard(c, x, y, p, f.big, q > 0);
    if (f.k === "dust") return W.Area1220.dust(c, x, y, p, f.col, f.small);
    if (["hit", "shotImpact", "slash", "chargeWave"].includes(f.k)) {
      if (f.k === "chargeWave" && f.el && W.MZHFX) return W.MZHFX.heavy(c, { k: f.k, x, y, r: f.r * 2, a: 0 }, p, f.el, q);
      const low = q > 0 || ++full > 5; c.translate(x, y); if (f.k === "slash") { const s = f.r / 23; c.scale(s, s); }
      return W.Hit1220.draw(c, { k: f.k, el: f.el || "none", pal: f.el ? null : pal("#ffffff"), x: 0, y: 0, t: f.t, life: f.life, a: f.a || 0, r: (f.r || 0) * 2, lift: 0, heavy: !!f.heavy }, { low, off: q > 1 });
    }
    const C = W.Area1220.hex(f.col || col(f.el)), R = (f.r || 30) * 2;
    if (f.k === "spark") return W.Area1220.spark(c, x, y, p, C, f.big, q > 0);
    if (q > 0 || still || ++full > 4 || f.k === "area") return W.Area1220.lite(c, f.k, p, { x, y, r: R, el: f.el, gp: GP, low: q > 0, fast: q > 1, C });
    c.translate(x - 320, y - 202); return W.Area1220.draw(c, f.k, p, { R, C, el: f.el });
  }
  const FLOOR = new Set(["area", "dust"]);
  function paint(floor) { for (const f of L) if (f.t >= 0 && f.t < f.life && FLOOR.has(f.k) === floor && !half(() => one(f))) f.t = f.life; }
  /* 每格先叫一次 */
  function step(dt) { pace(dt); full = 0; frame = []; for (const f of L) f.t += dt; L = L.filter((f) => f.t < f.life && !(f.on && !f.on())); }
  /* 光圈：預先畫好的柔光環 */
  const ring = (r, p) => !!W.Area1220 && half(() => W.Area1220.ringAt(c, r.x * 2, r.y * 2, r.r * 2 * (.25 + p * .75), r.ground ? .87 : 1, r.col, (1 - p) * 1.1));
  const bubble = (u, y, T) => !!W.Area1220 && half(() => W.Area1220.shield(c, u.x * 2, y * 2, u.h + 12, u.h * 1.2 + 8, "#8fd8ff", .8, T));
  const pool = (k, T) => !!W.Area1220 && half(() => W.Area1220.pool(c, k.x * 2, k.y * 2, k.r * 2, k.r * 2 * GP, "#a866dc", "#4f2580", .72 * Math.min(1, k.t * 3), T));
  /* 身上的狀態：回傳還要由 fx_elements.js 畫的那些 */
  function status(u, o, T) {
    if (!W.Area1220 || !W.MZBoss1220) return u.st; const { burn, poison, ...rest } = u.st;
    half(() => { W.Area1220.stx(c, u.st, { x: o.x * 2, y: o.y * 2, h: o.h * 2, w: o.w * 2, top: o.top * 2, nz: u.boss }, T, q); if (burn || poison) W.MZBoss1220.status(c, o.x * 2, o.y * 2, Math.min(o.top, o.h) * 2, { burn, poison }, T, q); }); return rest;
  }

  /* ---------- 說話泡泡（迷宮的開場白） ---------- */
  /* look：auto 會員自動發話（淡綠）、typed 玩家打的字（白）；不寫是敵人（粉紅） */
  const BUB = { auto: ["#c9f2c4", "#2e7d3a", "#143d1b"], typed: ["#ffffff", "#8a6a2a", "#2c2620"], foe: ["#fff0f4", "#b8496a", "#4a1c2c"] };
  function speak(u, s, sec = 3, look = "foe") { says = says.filter((x) => x.u !== u); says.push({ u, s, t: 0, sec, look }); }
  const opening = (L) => { const u = L[Math.floor(Math.random() * L.length)], l = u.foe.dragon ? [u.foe.dragon.say] : LINES[u.code] || LINES[u.boss ? "boss" : "any"]; speak(u, l[Math.floor(Math.random() * l.length)], u.boss ? 3.6 : 3); };
  function talk(dt, cam) {
    says = says.filter((s) => (s.t += dt) < s.sec && (s.u.alive || s.u.man) && !s.u.hidden); if (!says.length) return;
    c.save(); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round"; c.font = '700 11px "Noto Sans TC","Microsoft JhengHei",sans-serif';
    const K = Math.max(.5, Math.min(1, 1 / cam.z)), put = [];                    // 老師 12-28：泡泡縮小一半、離角色近一點（畫面縮小時不再縮，字才看得清楚）；                                                              // 已經畫的泡泡，後面的往上疊，不要互相蓋住
    for (const s of says) {
      const a = Math.min(1, s.t / .12, (s.sec - s.t) / .25), wide = Math.min(190, cam.w * .6 / K), rows = [""]; for (const ch of s.s) { if (c.measureText(rows.at(-1) + ch).width > wide && !"，。！？…～」".includes(ch)) rows.push(""); rows[rows.length - 1] += ch; }
      const W0 = Math.max(...rows.map((r) => c.measureText(r).width)) + 18, H0 = rows.length * 15 + 9, w = W0 * K, h = H0 * K, top = s.u.y - (s.u.z || 0) - s.u.h * (s.u.boss ? s.u.foe.head || 1 : 1) - (s.u.man ? 6 : 18), y0 = Math.max(cam.y + h / 2 + 78 / cam.z, top - h / 2 - 7 * K), near = y0 - h / 2 < cam.y + 160 / cam.z && cam.w * cam.z > 700, left = near ? 255 / cam.z : 0, right = near ? cam.w * .6 : cam.w, // 靠近上緣時避開左右上角的面板
        x = Math.max(cam.x + left + w / 2 + 6, Math.min(cam.x + right - w / 2 - 6, s.u.x)), k = still ? 1 : .8 + .2 * Math.min(1, s.t / .12), tip = Math.max(x - w / 2 + 12 * K, Math.min(x + w / 2 - 12 * K, s.u.x));
      const hits = (yy) => put.find((p) => Math.abs(x - p.x) < (w + p.w) / 2 + 3 && Math.abs(yy - p.y) < (h + p.h) / 2 + 3);
      let y = y0, p, n = 0; while ((p = hits(y)) && n++ < 6) y = p.y - (h + p.h) / 2 - 4;
      if (y - h / 2 < cam.y + 4) { y = y0; n = 0; while ((p = hits(y)) && n++ < 6) y = p.y + (h + p.h) / 2 + 10; }      // 上面放不下就改往下排
      put.push({ x, y, w, h }); const [fill, edge, ink] = BUB[s.look];
      c.save(); c.globalAlpha = Math.max(0, a); c.translate(x, y); c.scale(k * K, k * K); const tx = (tip - x) / K;
      c.beginPath(); c.roundRect(-W0 / 2, -H0 / 2, W0, H0, 8); c.moveTo(tx - 5, H0 / 2 - .5); c.lineTo(tx, H0 / 2 + 7); c.lineTo(tx + 5, H0 / 2 - .5); c.fillStyle = fill; c.strokeStyle = edge; c.lineWidth = 2.4; c.stroke(); c.fill();
      c.fillStyle = ink; rows.forEach((r, i) => c.fillText(r, 0, (i - (rows.length - 1) / 2) * 15 + .5)); c.restore();
    }
    c.restore();
  }
  return { tele, text, kind, hit, swing, area, boss, paint, step, ring, bubble, pool, status, speak, opening, talk, col, get q() { return q; }, clear() { L = []; says = []; } };
}
