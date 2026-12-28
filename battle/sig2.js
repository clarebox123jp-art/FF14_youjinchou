/* 後來加的 13 位職業的專屬玩法、隨機強化（A）和飛鏢（X）的規則，照小英雄幻境迷宮的 SG 和 N4C 改寫；數值在 config.js 的 sig2，說明文字在 data/sig.js，畫面在 sig2draw.js。
   由 sig.js 建立並轉呼叫。放在 b 給畫面用的：ghosts 亡魂、bombs 定時炸彈、boxes 驚喜盒、cars 發明小車、wards 結界符、booms 回力星鏢、tail 順風；
   單位身上：bunny 變成兔子到什麼時候、darts 手上幾枚星鏢（有「七星鏢匣」的人才有）、dartSky 丟上天的星鏢。 */
import { CFG } from "./config.js";
import { DMath as Math } from "./dmath.js";

export function createMore(b, api) {
  const { rng, chance, say, foesOf, alliesOf, dist, hit, heal, shield, addSt, after, on, power, typeOf, open, spot, stopped, near, men, foes, mark, over, faster, small, hold, point, fighting } = api, C = CFG.sig2, D = C.dart;
  Object.assign(b, { ghosts: [], bombs: [], boxes: [], cars: [], wards: [], booms: [], tail: null });
  /* 專屬玩法的冷卻，和招式分開算 */
  const ready = (u, k) => !((u.sg ||= {})[k] > b.time), wait = (u, k, sec) => { u.sg[k] = b.time + sec; };
  /* 普通攻擊的幾倍：不會再觸發普攻天賦 */
  const blow = (u, e, na, o = {}) => hit(u, e, power(u) * na, { type: typeOf(u), skill: 1, chain: 1, kb: 30, ...o });
  const by = (u, r) => foesOf(u).filter((e) => dist(e, u) - e.rad < r).sort((p, q) => dist(p, u) - dist(q, u));
  const ahead = (u, d) => { const a = point(u), x = u.x + Math.cos(a) * d, y = u.y + Math.sin(a) * d; return open(x, y) ? { x, y } : { x: u.x, y: u.y }; };
  /* 遠程攻擊：射出來的東西、會魔法或遠遠打的小怪、不是近戰的會員。BOSS 只有射出來的才算，龍王的爪子、龍息、大招不算 */
  const far = (src, o) => !!src && (o.shot || (src.man ? src.kind !== "melee" : !src.boss && !!(src.foe?.magic || src.foe?.rng)));

  /* ---------- 重擊（原本的重擊照樣打出去） ---------- */
  /* 讓最近的敵人停住或混亂；BOSS 只停 1 秒 */
  function trick(u, k, ty, name, col) {
    const c = C[k]; if (!ready(u, k)) return null; const e = by(u, c.r)[0]; if (!e) return null; wait(u, k, c.cd); on("orb", { a: u, b: e, col });
    if (e.boss) { if (hold(e, "stun", c.boss * 2, u)) say(e, `停住 ${c.boss} 秒`, col, 1); return null; }
    if (e.foe?.dummy && ty === "confuse") { over(e, name + "（木樁不受影響）", col); return null; }
    if (!hold(e, ty, c.t, u)) return null; over(e, name, col); mark(e.x, e.y, 46, col, "magic"); return e;
  }
  const HEAVY = {
    windmage(u) { const c = C.wind; if (!ready(u, "wind")) return; wait(u, "wind", c.cd); b.tail = { side: u.side, end: b.time + c.t }; over(u, "🍃 順風！", "#bff0c0"); mark(u.x, u.y, 160, "#bff0c0", "wind", { dur: .7 }); },
    magician(u) { const e = trick(u, "bunny", "stun", "🐰 大變活人！", "#ffffff"); if (e) e.bunny = b.time + C.bunny.t; },
    puppet: (u) => trick(u, "doll", "confuse", "🎎 被操控了！", "#e8d0ff"),
    hacker: (u) => trick(u, "hack", "confuse", "💻 駭入！", "#6cff9c"),
    blade(u) {
      const c = C.spin; if (!(b.time - u.bladeT >= c.wait) || !ready(u, "spin")) return; wait(u, "spin", c.cd); u.spin = b.time + .1; over(u, "🌀 大刀迴旋斬！", "#ffd08a");
      for (let i = 0; i < c.n; i++) after(.05 + i * c.gap, () => { if (!u.alive) return; on("swing", { u, i: 2, heavy: 1 }); mark(u.x, u.y, c.r, "#ffd08a", "blade", { dur: .25 }); near(u.x, u.y, c.r, foesOf(u)).forEach((e) => blow(u, e, c.na, { el: u.el, kb: 0 })); });
    },
    viking(u) {
      const c = C.anchor; if (!ready(u, "anchor")) return; const L = by(u, c.r), e = L.filter((x) => !x.boss).pop() || L[0]; if (!e) return; wait(u, "anchor", c.cd);
      on("orb", { a: u, b: e, spr: "anchor" }); over(e, "⚓ 船錨！", "#c8d8ff");
      after(.35, () => {
        if (!e.alive || !u.alive) return; blow(u, e, c.na, { kb: 0, el: u.el }); if (!e.alive || !small(e) || e.lifted || e.leap || e.sky) return;
        const p = ahead(u, c.at), q = e.fly ? p : spot(p.x, p.y); Object.assign(e, { x: q.x, y: q.y, kx: 0, ky: 0 }); hold(e, "stun", c.t, u); mark(q.x, q.y, 36, "#c8d8ff", "iron");
      });
    },
    bomber(u) { const c = C.bomb; if (!ready(u, "bomb")) return; wait(u, "bomb", c.cd); b.bombs.push({ ...ahead(u, c.ahead), u, t0: b.time, end: b.time + c.t }); over(u, "💣 定時炸彈！", "#ffb060"); },
    clown(u) {
      const c = C.box; if (!ready(u, "box")) return; wait(u, "box", c.cd); const p = ahead(u, c.ahead), k = Math.floor(rng() * 3), shout = (t, col) => on("text", { x: p.x, y: p.y - 70, text: t, color: col, big: 1 });
      b.boxes.push({ ...p, k, t0: b.time, end: b.time + 1.3 });
      if (k === 0) { shout("🥊 彈簧拳！", "#ff8ad0"); mark(p.x, p.y, c.punch, "#ff8ad0", "blunt"); near(p.x, p.y, c.punch, foesOf(u)).forEach((e) => blow(u, e, c.na, { kb: c.kb, heavy: 1, el: u.el })); }
      if (k === 1) { shout("🎊 彩帶！敵人看呆了", "#ffd84a"); mark(p.x, p.y, c.r, "#ffd84a", "mz_note"); near(p.x, p.y, c.r, foesOf(u)).forEach((e) => hold(e, "stun", c.stun, u)); }
      if (k === 2) { shout("🎈 氣球！全隊無敵", "#8ad8ff"); mark(u.x, u.y, 160, "#8ad8ff", "light"); alliesOf(u).forEach((x) => addSt(x, "invinc", 0, { sec: c.inv, src: u })); }
    },
    miko(u) { const c = C.ward; if (!ready(u, "ward")) return; wait(u, "ward", c.cd); b.wards.push({ x: u.x, y: u.y, r: c.r, side: u.side, t0: b.time, end: b.time + c.t }); over(u, "⛩ 結界符！", "#ff8ab0"); mark(u.x, u.y, c.r, "#ffb0c8", "light", { dur: .6 }); },
    dartman(u) {
      if (!ready(u, "boom")) return; const own = box(u); if (own && u.darts < 1) { say(u, "沒有星鏢了", "#cccccc"); return; } wait(u, "boom", D.cd); if (own) u.darts--;
      const a = point(u); b.booms.push({ u, x: u.x, y: u.y - 2, vx: Math.cos(a), vy: Math.sin(a), go: D.len, own, had: new Set(), end: b.time + 4 }); over(u, "★ 回力星鏢！", "#ffe27a");
    },
  };

  /* ---------- 飛鏢客的星鏢 ---------- */
  const box = (u) => u.tal.some((t) => t[0] === "darts") && ((u.darts ??= D.max), true), refill = (u, n) => { if (box(u)) u.darts = Math.min(D.max, (u.darts || 0) + n); };
  const fling = (u, e, mul, o) => { if (e.alive) hit(u, e, power(u) * mul * CFG.skillMul * (o.m || 1), { type: typeOf(u), skill: 1, el: "thunder", kb: 20, dart: 1, slot: o.slot, ig: o.ig, chain: o.chain, cond: o.cond }); };
  /* 普通攻擊：有鏢就用掉一枚照打，沒有鏢就撿鏢（回傳 true，這一下不攻擊） */
  function dartAtk(u) {
    if (!box(u)) return false; if (u.darts >= 1) { u.darts--; return false; }
    refill(u, D.pick); addSt(u, "evade", 0, { sec: D.evT, v: D.ev, src: u }); u.guard = false; u.combo = 0; u.act = { k: "atk", i: 0, t: 0, dur: .6 / u.d.aspd, at: .2, go() {} }; u.atkT = b.time + .6 * CFG.atkGap / u.d.aspd;
    say(u, `★ 撿鏢 +${D.pick}，${Math.round(D.ev * 100)}% 閃避`, "#ffe27a", 1); mark(u.x, u.y, 34, "#ffe27a", "ready"); return true;
  }
  /* 有鏢匣的人鏢不夠就不能放；從別的職業套用來的人沒有鏢匣，不看數量 */
  const noDart = (u, ops) => box(u) && ops.some(([k, v]) => k === "X" && (v === "throw" && u.darts < 1 || v === "sky" && u.darts < 2));
  function dart(u, v, { slot, m = 1, last = 1, wide = 1, P }) {
    const own = box(u), all = (r) => (P ? near(P.x, P.y, 260 * wide, foesOf(u)) : near(u.x, u.y, r * wide, foesOf(u))), any = (L) => L[Math.floor(rng() * L.length)];
    if (v === "laser") { refill(u, D.max); after(.4, () => near(u.x, u.y, 420 * wide, foesOf(u)).forEach((e) => { if (addSt(e, "wet", D.wet, { src: u, m })) e.wetT = b.time + D.wet * CFG.round; })); if (own) say(u, `星鏢補滿 ★×${D.max}`, "#9fe8ff", 1); return; }
    if (v === "sky") {
      const n = own ? Math.floor(u.darts) : D.max; if (own) u.darts -= n; u.dartSky = { n, t0: b.time, end: b.time + D.sky }; addSt(u, "evade", 0, { sec: D.evT * last, v: D.ev, src: u }); say(u, `星鏢朝天！${n} 枚`, "#ffe27a", 1);
      after(D.sky, () => { u.dartSky = null; if (!u.alive) return; refill(u, n); const L = near(u.x, u.y, 480 * wide, foesOf(u)); if (!L.length) return; say(u, "鏢雨落下！", "#ffe27a", 1); for (let i = 0; i < n; i++) { const e = any(L); after(i * .07, () => { if (!e.alive) return; on("orb", { a: { x: e.x, y: e.y - 150, h: 0 }, b: e, spr: "dart" }); fling(u, e, D.skyHit, { slot, m, ig: 1 }); }); } });
      return;
    }
    const n = own && u.darts < 3 ? Math.floor(u.darts) : 3 + Math.floor(rng() * ((own ? Math.min(5, Math.floor(u.darts)) : 5) - 2)), seen = new Map(); if (own) u.darts -= n; say(u, `飛鏢閃射 ×${n}`, "#ffe27a", 1);
    for (let i = 0; i < n; i++) after(.05 + i * .11, () => {
      const L = all(460); if (!L.length || !u.alive) return; const e = any(L); on("orb", { a: u, b: e, spr: "dart" }); fling(u, e, D.hit, { slot, m }); const c = (seen.get(e) || 0) + 1; seen.set(e, c); if (c < 2) return;
      const t = near(e.x, e.y, D.ricR, foesOf(u)).filter((x) => x !== e).sort((p, q) => dist(p, e) - dist(q, e))[0]; if (t) { on("orb", { a: e, b: t, spr: "dart" }); after(.1, () => fling(u, t, D.ric, { slot, m })); }
    });
  }
  function boomerang(dt) {
    for (const z of b.booms) {
      const u = z.u, step = D.sp * dt;
      if (z.back) { const d = Math.hypot(u.x - z.x, u.y - z.y) || 1; if (d < D.take) { z.end = 0; if (u.alive && z.own) { refill(u, 1); say(u, "★ 接住了", "#ffe27a"); } continue; } z.x += (u.x - z.x) / d * Math.min(d, step); z.y += (u.y - z.y) / d * Math.min(d, step); }
      else {
        const x = z.x + z.vx * step, y = z.y + z.vy * step; // 碰到牆彈一次，再碰到就回頭；每次轉向可以再打中同一隻
        if (!open(x, y) || x < 14 || y < 14 || x > b.W - 14 || y > b.H - 6) { z.had.clear(); if (z.bounced) z.back = 1; else { z.bounced = 1; if (!open(x, z.y) || x < 14 || x > b.W - 14) z.vx = -z.vx; else z.vy = -z.vy; } } else { z.x = x; z.y = y; }
        if ((z.go -= step) <= 0 && !z.back) { z.back = 1; z.had.clear(); }
      }
      for (const e of near(z.x, z.y, D.r, foesOf(u))) if (!z.had.has(e)) { z.had.add(e); blow(u, e, D.na, { el: "thunder", dart: 1 }); }
    }
  }

  /* ---------- 隨機強化：攻擊、加速、持續恢復、減傷、護盾，同一次不重複 ---------- */
  function boon(u, x, n, r = 2, strong = 0, m = 1, k2 = 1) {
    const L = ["atkup", "haste", "regen", "dr", "shield"], k = strong ? C.boon.strong : 1, got = [];
    for (let i = 0; i < n; i++) { const ty = L.splice(Math.floor(rng() * L.length), 1)[0]; if (ty === "shield") shield(x, u.d.heal * C.boon.sh[strong ? 1 : 0] * CFG.shieldMul * m * k2, u); else addSt(x, ty, r, { src: u, m, ...(ty === "atkup" ? { v: C.boon.atk * k } : ty === "dr" ? { v: C.boon.dr * k } : {}) }); got.push({ atkup: "攻擊", haste: "加速", regen: "恢復", dr: "減傷", shield: "護盾" }[ty]); }
    say(x, "籤：" + got.join("、"), "#ffd0e0", 1);
  }
  const GOODS = ["atkup", "haste", "dr", "evade", "regen", "invinc"];
  function pray(u) { const x = alliesOf(u).map((t) => [GOODS.filter((k) => t.st[k]).length + (t.sh > 0 ? 1 : 0), t]).sort((s, t) => s[0] - t[0])[0]?.[1]; if (x) { boon(u, x, 1); on("orb", { a: u, b: x, col: "#ffb0c8" }); } }

  /* ---------- 傷害、倒下 ---------- */
  function mul(src, u, o) {
    let k = 1; if (!far(src, o)) return k;
    if (b.tail && b.tail.end > b.time && b.tail.side === u.side) k *= C.wind.cut;
    if (b.wards.some((w) => w.side === u.side && Math.hypot(u.x - w.x, u.y - w.y) <= w.r)) k *= C.ward.cut;
    return k;
  }
  /* 星鏢打到濕身（雷射弄的）的敵人：旁邊也這樣濕身的敵人被電到，導電不會再導電 */
  function hurt(src, u, o) {
    if (!src?.man || o.cond || !(u.wetT > b.time) || !u.st.wet || !(o.dart || box(src) && !o.skill && !o.fixed)) return;
    near(u.x, u.y, D.condR, foesOf(src)).filter((x) => x !== u && x.wetT > b.time && x.st.wet).forEach((x) => { on("chain", { a: u, b: x }); after(.06, () => fling(src, x, D.cond, { chain: 1, cond: 1 })); });
  }
  function killed(u) {
    if (u.side !== "e" && !b.crowd?.ffa || u.boss || u.foe?.dummy) return;
    for (const m of men("necro")) if (m !== u && b.ghosts.filter((g) => g.u === m).length < C.ghost.max && chance(C.ghost.p)) { b.ghosts.push({ u: m, x: u.x, y: u.y, t0: b.time, next: b.time + C.ghost.every, end: b.time + C.ghost.t }); on("text", { x: u.x, y: u.y - 60, text: "👻 亡魂加入我方！", color: "#a8b8ff", big: 1 }); }
    for (const m of men("viking")) if (m !== u) { faster(m, CFG.mpBack.viking); say(m, "🏴‍☠️ 掠奪，MP 恢復加快", "#ffe27a"); }
  }

  /* ---------- 開打、每一格 ---------- */
  function begin() {
    b.cars = men("inventor").map((u) => ({ u, x: u.x, y: u.y + 14, next: b.time + C.car.every, dir: 1 })); for (const c of b.cars) say(c.u, "🚗 發明小車出動！", "#9fe8ff", 1);
    for (const u of men("blade")) u.bladeT = b.time;
    for (const u of men("gunner")) u.coverT = b.time + C.cover.every;
  }
  function tick(dt) {
    for (const u of b.units) if (u.man && u.alive && box(u)) {
      if (u.darts < D.max) { if ((u.dartT = (u.dartT || 0) + dt) >= D.regen) { u.dartT = 0; u.darts++; } } else u.dartT = 0;
    }
    if (b.tail && b.time >= b.tail.end) b.tail = null;
    for (const k of ["boxes", "wards", "ghosts"]) if (b[k].length) b[k] = b[k].filter((w) => b.time < w.end && (!w.u || w.u.alive));
    b.ghosts.forEach((g, i) => { // 亡魂跟著主人，每秒撲向最近的敵人
      const x = g.u.x + [-34, 34, -52, 52][i % 4], y = g.u.y + [-10, -10, 14, 14][i % 4], v = 1 - Math.exp(-5 * dt); g.x += (x - g.x) * v; g.y += (y - g.y) * v; if (b.time < g.next) return; g.next += C.ghost.every;
      const e = foesOf(g.u).filter((t) => Math.hypot(t.x - g.x, t.y - g.y) - t.rad < C.ghost.r).sort((p, q) => dist(p, g) - dist(q, g))[0]; if (!e) return; g.dir = e.x < g.x ? -1 : 1; on("orb", { a: { x: g.x, y: g.y, h: 40 }, b: e, col: "#a8b8ff" }); blow(g.u, e, C.ghost.na, { el: "dark", kb: 10 });
    });
    if (b.bombs.length) { const due = b.bombs.filter((z) => b.time >= z.end); if (due.length) { b.bombs = b.bombs.filter((z) => b.time < z.end); for (const z of due) { mark(z.x, z.y, C.bomb.r, "#ff6a2a", "explode", { dur: .5 }); on("elem", { el: "fire", u: { x: z.x, y: z.y, h: 30 } }); near(z.x, z.y, C.bomb.r, foesOf(z.u)).forEach((e) => blow(z.u, e, C.bomb.na, { el: "fire", kb: 90 })); } } }
    if (b.booms.length) { boomerang(dt); b.booms = b.booms.filter((z) => b.time < z.end); }
    if (!fighting()) return;
    for (const c of b.cars) if (c.u.alive) { // 小車跟著血最少的隊友
      const t = alliesOf(c.u).sort((p, q) => p.hp / p.mh - q.hp / q.mh)[0], v = Math.min(1, dt * 4), x = c.x; if (!t) continue; c.x += (t.x - 26 - c.x) * v; c.y += (t.y + 14 - c.y) * v; if (Math.abs(c.x - x) > .05) c.dir = c.x < x ? -1 : 1;
      if (b.time >= c.next) { c.next = b.time + C.car.every; heal(t, t.mh * C.car.v, { quiet: 1, by: c.u }); }
    }
    for (const u of men("gunner")) if (!(u.coverT > b.time) && !stopped(u)) { // 優先打正要出手的敵人
      const L = by(u, C.cover.r), e = L.find((x) => b.tele.some((k) => k.src === x && k.t > 0)) || L[0]; if (!e) continue; u.coverT = b.time + C.cover.every;
      on("orb", { a: u, b: e, col: "#ffe08a" }); mark(e.x, e.y, 28, "#ffe08a", "gun"); say(e, "🔫 掩護射擊！", "#ffe08a"); blow(u, e, C.cover.na, { shot: 1 });
    }
  }
  const speed = (u) => (b.tail && b.tail.side === u.side ? C.wind.mv : 1) * (u.darts >= D.max ? D.haste : 1);
  return { begin, heavy: (u) => HEAVY[u.sig]?.(u), mul, hurt, killed, speed, tick, dartAtk, noDart, dart, boon, pray };
}
