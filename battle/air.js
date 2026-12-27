/* 浮空：敵人升空、擊落，會員飛行、二段跳、漂浮，還有把敵人弄到半空中的招式。規則和數值照小英雄幻境迷宮（數值在 config.js 的 air）。
   engine.js 開打時建立一份：air.tick 每格、air.jump 按跳、air.turn 敵人要不要升空、air.damage 對空加成、air.landed 打中之後。
   狀態：u.sky 敵人在天上 { end, casts, x, y }；u.fly2 會員在飛 { end, x, y }（x、y 是起飛的地方）；u.lob 二段跳和彈簧的拋物線；u.gale 被吹上天到什麼時候；
   b.wells 無重力漂浮、b.springs 機關彈簧。高度一律放在 u.z，畫面不用另外算 */
import { CFG } from "./config.js";
import { DMath as Math } from "./dmath.js";

export function createAir(b, api) {
  const { say, live, foesOf, alliesOf, dist, hit, heal, addSt, on, power, open, spot, stopAct, stopped, near, tele, inside, point, able, drain, human, held } = api, C = CFG.air, T = 48;
  Object.assign(b, { wells: [], springs: [] });
  const tal = (u, k) => u.tal.find((t) => t[0] === k), size = (e) => (e.boss ? 0 : e.afx ? 1 : 2);
  /* 在天上（跳起來、被吹起來不算）。sky 是敵人，fly 是會員 */
  const up = (u) => !!(u.sky || u.fly2);
  const mark = (x, y, r, col, snd, more) => on("mark", { x, y, r, col, snd, ...more });

  /* ---------- 打不打得到 ---------- */
  /* 會員的近戰職業打不到天上的敵人；近戰的敵人打不到在飛的會員 */
  const near1 = (u) => (u.man ? u.kind === "melee" : !!u.foe && !u.foe.magic && !u.foe.dragon && !u.foe.boss);
  const reach = (src, u) => !(up(u) && src && src !== u && near1(src));
  function missed(src, u) { if (!(u.missT > b.time)) { u.missT = b.time + 1; say(u, u.man ? "飛在空中！" : "在空中，近戰打不到", "#ccffee"); } }
  /* 弓箭、槍砲、雷屬性打天上的對手有加成，也只有這些會累積「對空」 */
  const weak = (src, u, o) => up(u) && !!src && !o.dot && (o.el === "thunder" || C.shots.includes(src.sig) || !o.el && src.el === "thunder");
  function landed(u) {
    if (!u.alive || !up(u)) return;
    u.air10 = (u.air10 || 0) + 1; if (u.air10 < C.need) { say(u, `對空 ${u.air10}/${C.need}`, "#ffe98c"); return; }
    u.air10 = 0; delete u.st.float; if (u.sky) land(u); else fall(u); stopAct(u, true); u.act = null; u.guard = false; u.chg = null; u.z = 0; u.vz = 0;
    addSt(u, "stun", 0, { sec: C.stun / (u.boss ? CFG.bossControl : 1), src: u }); mark(u.x, u.y, 50, "#ffdc78", "explode"); say(u, "擊落！暈眩 2 秒", "#ffe28a", 1); on("shotdown", { u });
  }

  /* ---------- 敵人升空 ---------- */
  const flyer = (e) => e.foe.fly || e.afx && e.code === "stag", boss = (e) => e.code === "cat";
  function land(e) {
    if (!e.sky) return; const p = e.sky; e.sky = null; e.skyCd = b.time + C.rest[size(e)]; e.air10 = 0;
    if (e.act?.k === "sky") { e.act = null; b.tele = b.tele.filter((k) => k.src !== e || !k.sky); }
    if (!open(e.x, e.y)) Object.assign(e, { x: p.x, y: p.y });
  }
  /* 回傳 true：這一格在升空、放空戰法術或降落，不做別的事 */
  function turn(e) {
    if (b.drill && !b.airDrill || e.post || e.foe.dummy || e.st.confuse || e.st.invinc || held(e) || !boss(e) && !flyer(e)) return false;
    if (!e.sky) {
      if (e.skyCd > b.time) return false;
      if (boss(e)) { const n = e.skyPhase || 0; if (n >= 2 || e.hp / e.mh > C.phase[n] || e.ults.length && e.hp <= e.mh * e.ults[0]) return false; e.skyPhase = n + 1; }
      e.sky = { end: b.time + C.stay[size(e)], casts: [2, 1, 0][size(e)], x: e.x, y: e.y }; e.air10 = 0; say(e, "升空", "#bfefff"); mark(e.x, e.y, 50, "#bfefff", "wind");
      if (!b.skySaid) { b.skySaid = 1; on("notice", { text: "空戰！中遠程打得到，弓箭、槍砲和雷傷 +50%，累積 10 擊可以擊落", sec: 3.8 }); }
      return true;
    }
    const s = e.sky; if (!s.casts || s.end - b.time < 1.85) { if (size(e) < 2) { land(e); e.rest = Math.max(e.rest, .7); return true; } return false; }
    s.casts--; e.rest = .5; const L = foesOf(e); if (!L.length) return false;
    const pal = (size(e) === 1 || s.casts === 0) && live(e.side).find((a) => a !== e && !a.sky && a.hp < a.mh * .8 && dist(a, e) < 480), t = pal || api.near1st(e), r = pal ? 74 : e.boss ? 88 : 62;
    e.act = { k: "sky", t: 0, wind: C.wind, dur: C.wind + .2 }; if (Math.abs(t.x - e.x) > 4) e.dir = Math.sign(t.x - e.x); say(e, pal ? "雲露回春" : "落雷", pal ? "#9affbc" : "#d8ccff", 1);
    tele(e, { shape: "c", x: t.x, y: t.y, r, wind: C.wind, el: pal ? "grass" : "thunder", sky: 1, good: !!pal, go: (k) => {
      if (!e.sky || !e.alive) return;
      if (pal) { if (pal.alive && !pal.sky && dist(pal, k) <= r) heal(pal, pal.mh * (pal.boss ? .02 : .1), { by: e }); mark(k.x, k.y, r, "#82f6bd", "light"); return; }
      on("bolt", { a: e, x: k.x, y: k.y, r }); api.land(e, { k: "sky", mul: 1, magic: 1, el: "thunder" }, k);
    } });
    return true;
  }

  /* ---------- 會員飛行、二段跳 ---------- */
  /* 飛在空中可以越過房間裡的障礙物；最外面一圈牆不行（那格的上下或左右兩邊都有路，才算房間裡的障礙物） */
  const inner = (() => { const memo = new Map(), any = (x, y, dx, dy) => { for (let i = 1; i < 24; i++) { const X = x + dx * i * T, Y = y + dy * i * T; if (X < 0 || Y < 0 || X > b.W || Y > b.H) return false; if (open(X, Y)) return true; } return false; };
    return (x, y) => { const k = Math.floor(y / T) * 64 + Math.floor(x / T); if (!memo.has(k)) { const X = Math.floor(x / T) * T + T / 2, Y = Math.floor(y / T) * T + T / 2; memo.set(k, any(X, Y, 1, 0) && any(X, Y, -1, 0) || any(X, Y, 0, 1) && any(X, Y, 0, -1)); } return memo.get(k); }; })();
  const over = (x, y) => [[x - 9, y], [x + 9, y], [x, y - 8]].every(([X, Y]) => open(X, Y) || inner(X, Y));
  function fly(u) {
    const t = tal(u, "fly"); if (!t || u.fly2) return false;
    if (u.flyCd > b.time) { on("hint", { u, text: `翅膀還要休息 ${Math.ceil(u.flyCd - b.time)} 秒` }); return false; }
    if (!able(u, C.flySta)) return false; drain(u, C.flySta);
    u.fly2 = { end: b.time + (t[1] || C.fly), x: u.x, y: u.y }; u.flyCd = b.time + (t[2] || C.flyCd); u.air10 = 0; u.vz = 0; u.lob = null; u.low = false;
    say(u, t[3] === "moon" ? "召喚月球，飛起來！" : "展開翅膀，飛起來！", "#ddaaff", 1); mark(u.x, u.y - 40, 50, t[3] === "moon" ? "#d9d2ff" : "#fff2a8", "ready"); return true;
  }
  /* 不飛了：落在障礙物上就回到起飛的地方 */
  function fall(u) {
    const p = u.fly2; if (!p) return; u.fly2 = null; u.vz = Math.min(0, u.vz); u.lob = null; u.air10 = 0; say(u, "降落", "#ccffee");
    if (!api.stand(u.x, u.y)) { const q = api.stand(p.x, p.y) ? p : spot(p.x, p.y); u.x = q.x; u.y = q.y; u.z = 0; mark(u.x, u.y, 40, "#ccffee", "evade"); }
  }
  const lob = (u, h, t, z0 = 0) => { u.lob = { t: 0, T: t, h: u.low ? h + z0 / 2 : h, z0 }; u.low = false; u.z = Math.max(u.z, .1); u.vz = 1; };
  /* 在空中再按一次跳 */
  function jump(u) {
    if (!(u.z > 0) || u.fly2 || !u.alive || stopped(u) || u.st.root || u.act?.k === "roll" || u.held) return false;
    if (tal(u, "j2") && !u.j2) { if (!able(u, C.j2Sta)) return false; drain(u, C.j2Sta); u.j2 = 1; lob(u, C.high * 1.5, C.j2, u.z); mark(u.x, u.y - u.z, 26, "#cceeff", "jump"); say(u, "二段跳！", "#cceeff"); on("flip", { u }); return true; }
    return fly(u);
  }
  /* 會員每格的高度；回傳 true 表示這裡已經算好，不用再套重力 */
  function height(u, dt) {
    const f = u.st.float, F = u.fly2;
    if (f && !F && u.alive && !stopped(u) && u.act?.k !== "roll" && !u.held) { u.fly2 = { end: b.time + f.t, x: u.x, y: u.y, free: 1 }; u.vz = 0; u.lob = null; u.low = false; mark(u.x, u.y - 40, 50, "#d9d2ff"); }
    if (u.fly2) {
      if (u.fly2.free && f) u.fly2.end = b.time + f.t;
      if (!u.alive || stopped(u) || u.held || b.time >= u.fly2.end || !u.fly2.free && !(u.ai || b.auto) && u.tired) fall(u);
      else { if (!u.fly2.free) drain(u, C.flyDrain * dt, .4); if (api.stand(u.x, u.y)) { u.fly2.x = u.x; u.fly2.y = u.y; } u.z = u.z < C.top - 6 ? Math.min(C.top, u.z + C.rise * dt) : C.top + Math.sin(b.time * 3.1) * 4.5; u.vz = 0; return true; }
    }
    if (u.lob) { const q = (u.lob.t += dt) / u.lob.T; if (q >= 1) { u.lob = null; u.j2 = 0; u.z = u.vz = 0; return true; } const z = u.lob.z0 * (1 - q) + u.lob.h * 4 * q * (1 - q); u.vz = (z - u.z) / dt; u.z = Math.max(.1, z); return true; }
    if (u.z <= 0) u.j2 = 0;
    return false;
  }

  /* 俯衝斬：飛行中普攻，斬向最近的敵人，周圍的敵人都受傷，一定暴擊；用完就降落 */
  function dive(u) {
    if (!u.fly2 || !tal(u, "dive")) return false; const t = api.nearest(u, 320), a = point(u), p = t || { x: u.x + Math.cos(a) * 80, y: u.y + Math.sin(a) * 80 }, back = u.dir;
    let x = p.x - back * 20, y = p.y + 4; if (!api.stand(x, y)) { const q = api.stand(p.x, p.y) ? p : spot(p.x, p.y); x = q.x; y = q.y; }
    Object.assign(u, { fly2: null, x, y, z: 0, vz: 0, lob: null, act: { k: "atk", i: 2, t: 0, dur: .5, at: .05, go: () => { on("swing", { u, i: 2, heavy: 1 }); near(x, y, C.dive, foesOf(u)).forEach((e) => hit(u, e, power(u) * 2.2, { type: "p", el: u.el, crit: true, fin: 1, kb: 120 })); } } });
    mark(x, y, C.dive, "#ff3355", "explode", { dur: .5 }); say(u, "魔翼俯衝斬！", "#ff5070", 1); return true;
  }

  /* ---------- 重擊：天狗風、機關彈簧 ---------- */
  function heavy(u) {
    if (tal(u, "gale") && !(u.galeCd > b.time)) {
      u.galeCd = b.time + C.galeCd; const a = point(u), x = u.x + Math.cos(a) * C.galeAhead, y = u.y + Math.sin(a) * C.galeAhead;
      say(u, "天狗風！", "#bff0ff", 1); mark(x, y, C.galeR, "#bff0ff", "wind", { dur: .6 }); on("gale", { x, y, r: C.galeR }); blow(u, x, y, C.galeR, power(u) * 1.2, C.gale);
    }
    if (tal(u, "spring")) { const a = point(u); let x = u.x + Math.cos(a) * 46, y = u.y + Math.sin(a) * 46 + 6; if (!api.stand(x, y)) { x = u.x; y = u.y + 6; } if (b.springs.length >= 3) b.springs.shift(); b.springs.push({ x, y, end: b.time + C.spring, hit: -9 }); on("text", { x, y: y - 60, text: "機關彈簧！踩上去會彈飛", color: "#ffd27a", big: 1 }); mark(x, y, 26, "#ffd27a", "iron"); }
  }
  /* 把 r 裡的敵人吹上天 sec 秒：不能動，受到的傷害 +30%。BOSS、固定的敵人只受傷 */
  function blow(u, x, y, r, amt, sec, o = {}) { near(x, y, r, foesOf(u)).forEach((e) => { if (amt) hit(u, e, amt, { type: api.typeOf(u, o), el: o.el || u.el, heavy: !o.skill, skill: o.skill, slot: o.slot, kb: 0 }); toss(u, e, sec); }); }
  function toss(u, e, sec) { if (!e.alive || e.boss || e.foe?.fix || e.foe?.dummy || held(e) || !reach(u, e)) return false; land(e); if (!addSt(e, "stun", 0, { sec, src: u })) return false; e.gale = b.time + sec; e.leap = null; e.kx = e.ky = 0; return true; }

  /* ---------- 無重力漂浮：圈裡的敵人飄 3 秒，再吸到同一點互撞 ---------- */
  function well(u, v, o) {
    const all = near(u.x, u.y, o.rad, foesOf(u)).filter((e) => !held(e) && reach(u, e)), heavyOne = (e) => e.boss || e.foe?.fix || e.foe?.dummy; if (!all.length) return false;
    const es = all.filter((e) => !heavyOne(e)), big = all.filter(heavyOne), src = es.length ? es : big; let x = src.reduce((s, e) => s + e.x, 0) / src.length, y = src.reduce((s, e) => s + e.y, 0) / src.length;
    if (!api.stand(x, y)) { const n = src.slice().sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0]; x = n.x; y = n.y; }
    es.forEach((e) => { land(e); stopAct(e, true); Object.assign(e, { act: null, leap: null, lifted: u, dash: null, kx: 0, ky: 0 }); });
    b.wells.push({ u, t: 0, x, y, big, go: o.go, v, es: es.map((e, i) => ({ e, x: e.x, y: e.y, i })) }); mark(u.x, u.y, o.rad, "#b9a8ff", "magic", { dur: .7 }); say(u, `無重力！${C.grav} 秒後撞在一起`, "#d8c8ff", 1); return true;
  }
  function wells(dt) {
    for (const g of b.wells) {
      g.t += dt; const q = Math.max(0, Math.min(1, (g.t - C.grav) / .35));
      for (const { e, x, y, i } of g.es) if (e.alive) { if (q <= 0) { e.z = Math.min(34 + Math.sin(b.time * 4 + i * 1.7) * 8, g.t * 160); e.x = x + Math.sin(b.time * 2.2 + i) * 6; } else { e.x = x + (g.x - x) * q; e.y = y + (g.y - y) * q; e.z = 34 * (1 - q) + 10; } }
      if (q < 1) continue; g.over = 1; const L = g.es.filter((s) => s.e.alive), n = L.length, mul = 1 + Math.min(1, .2 * Math.max(0, n - 1));
      L.forEach(({ e }, i) => { const a = i / Math.max(1, n) * 6.283; e.x = g.x + Math.cos(a) * (n > 1 ? 20 : 0); e.y = g.y + Math.sin(a) * (n > 1 ? 12 : 0); e.z = 0; e.lifted = null; if (!e.fly && !open(e.x, e.y)) Object.assign(e, spot(e.x, e.y)); });
      mark(g.x, g.y, 110, "#b9a8ff", "explode"); mark(g.x, g.y, 60, "#ffffff"); on("crash", g);
      [...L.map((s) => s.e), ...g.big.filter((e) => e.alive && Math.hypot(e.x - g.x, e.y - g.y) < 260)].forEach((e) => g.go(e, g.v * mul)); if (n > 1) on("text", { x: g.x, y: g.y - 100, text: `${n} 隻撞在一起！傷害 +${Math.round((mul - 1) * 100)}%`, color: "#d8c8ff", big: 1 });
    }
    b.wells = b.wells.filter((g) => !g.over);
  }

  /* ---------- 每一格 ---------- */
  function tick(dt) {
    for (const e of b.units) {
      if (e.man) continue;
      if (e.sky) {
        if (!e.alive || b.time >= e.sky.end || e.down > 0 || e.act?.k === "nap" || e.st.sleep || e.st.stun || held(e)) land(e);
        else { if (open(e.x, e.y)) { e.sky.x = e.x; e.sky.y = e.y; } const h = C.height[size(e)]; e.z = Math.min(h + Math.sin(b.time * 4 + e.x * .02) * 3, (e.z || 0) + C.rise * dt); continue; }
      }
      if (e.gale > b.time && e.alive) { e.z = Math.min(C.lift + Math.sin(b.time * 6) * 2, (e.z || 0) + 260 * dt); e.airy = 1; continue; }
      if (!e.leap && !held(e) && e.z > 0 && !e.foe?.dragon) { e.z = Math.max(0, e.z - 260 * dt); }
    }
    wells(dt);
    if (b.springs.length) {
      b.springs = b.springs.filter((s) => b.time < s.end);
      for (const u of b.units) if (u.man && u.alive && u.z <= 0 && !u.act && !(u.sprT > b.time) && !u.held && !stopped(u)) { const s = b.springs.find((p) => Math.hypot(p.x - u.x, p.y - u.y) < 22); if (s) { u.sprT = b.time + .8; s.hit = b.time; lob(u, C.high * 1.8, 1.3); u.chg = null; say(u, "彈飛！用方向鍵控制落點", "#ffd27a", 1); on("jump", { u }); } }
    }
    /* 藝天使：飛著的時候，身邊的隊友少受傷，每秒回一點血 */
    for (const u of b.units) { const h = u.fly2 && u.alive && tal(u, "halo"); if (h && !(u.haloT > b.time)) { u.haloT = b.time + 1; alliesOf(u).filter((x) => x !== u && dist(x, u) <= h[1]).forEach((x) => heal(x, x.mh * h[3], { quiet: 1, by: u })); } }
  }
  /* 傷害倍率：對空加成、被吹上天的人、光環裡的隊友 */
  function damage(src, u, o) {
    let k = weak(src, u, o) ? C.weak : 1; if (u.gale > b.time && !o.dot) k *= C.galeUp;
    if (!o.dot) for (const x of alliesOf(u)) if (x !== u && x.fly2) { const h = tal(x, "halo"); if (h && dist(x, u) <= h[1]) { k *= h[2]; break; } }
    return k;
  }
  return { up, reach, missed, weak, landed, land, turn, over, fall, jump, dive, height, heavy, blow, toss, well, tick, damage };
}
