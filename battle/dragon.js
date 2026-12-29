/* 八隻龍王的戰鬥規則（照小英雄迷宮的 muzha-test/dragon8.js，範圍和時間改成這裡的場地大小）。資料在 data/dragons.js，數值在 config.js 的 dragon。
   engine.js 開打時建立一份：D.ai 挑招、D.tick 每格、D.hurt 被打（部位破壞、救人）、D.struggle 被抓的人掙脫。
   玩家也能操作龍王（u.ai 是 false）：D.press 按鍵出招、D.drive 每格移動，用的是同一套招式；對象改由 aimAt 照滑鼠決定。
   狀態放在龍的 u.dk：en 能量 0～10、cd 每招什麼時候能再用、parts 七個部位、half 用過半血招牌技
   u.act 是 { k:"dk", anim, t, dur, … }：anim 對應動作表的列（ROWS），f 指定第幾格，fx [開始, 結束] 是光影的時間 */
import { CFG, hopZ } from "./config.js";
import { DMath as Math } from "./dmath.js";
import { PARTS, BODY } from "./data/dragons.js";

export function createDragons(b, { rng, chance, say, live, hit, on, tele, land, inside, putSt, addFoe, spot, stopAct, move, team, few, fits, stopped, busy, input, W, H }) {
  const C = CFG.dragon, TAU = Math.PI * 2, clamp = (v, a, z) => Math.max(a, Math.min(z, v)), dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const men = (d) => live("p").filter((u) => !u.held && !(b.crowd && d && (u.safe || d.pen && u.pen !== d.pen))), any = (d) => { const L = men(d); return L[Math.floor(rng() * L.length)]; };
  const group = (d) => (b.crowd ? Math.max(1, men(d).length) : b.party.length);      // 這隻龍王對付幾個人
  const pow = (u, mul) => u.d.magic * mul * 1.15, scale = (u) => u.h / BODY;
  b.rings = []; b.orbs = []; b.hole = null;

  /* 玩家瞄哪裡：滑鼠附近有人就鎖定那個人，沒有人就是那個位置；沒用滑鼠時是最近的人。被嘲諷時只能打嘲諷的人 */
  function aimAt(u) {
    const L = men(u), tau = u.st.taunt?.src, near = (p) => L.reduce((m, x) => (!m || dist(x, p) < dist(m, p) ? x : m), null); if (tau?.alive && !tau.hidden) return tau;
    const p = input(u).aim, t = near(p || u); if (!p) return t || { x: u.x + u.dir * 120, y: u.y };
    return t && Math.hypot(t.x - p.x, t.y - 24 - p.y) < 46 ? t : { x: clamp(p.x, 20, W - 20), y: clamp(p.y, 30, H - 10) };
  }
  const pick = (u) => (u.ai ? any(u) : aimAt(u));
  const setup = (u) => (u.dk ||= { en: 0, half: false, cd: !u.ai ? {} : { roar: b.time + 5, grab: b.time + 12, flight: b.time + 20, homing: b.time + 6, dash: b.time + 5, ripple: b.time + 8 }, parts: PARTS.map(([k, n, x, y, seal, sn]) => ({ k, n, x, y, seal, sn, mh: u.mh * C.part, hp: u.mh * C.part, br: false })) });
  const act = (u, anim, dur, o = {}) => (u.act = { k: "dk", anim, t: 0, dur, wind: o.wind || dur, ...o });
  /* 這一招還在做的時候才執行；中途倒地、被打斷就不做了 */
  const during = (u, k, f) => (x) => { if (u.alive && u.act === k) f(x); };
  const toward = (u, t) => { if (Math.abs(t.x - u.x) > 8) u.dir = Math.sign(t.x - u.x); return Math.atan2(t.y - u.y, t.x - u.x); };
  /* 扇形和直線招式朝哪裡：玩家用滑鼠時就是滑鼠的方向，不會被旁邊的人吸過去；鎖定、手把、鍵盤和電腦照舊朝對象。
     蓄力時跟著滑鼠轉，命中前 C.lock 秒定住，對手才來得及躲。turn 是方向變了要重算的東西 */
  const mouse = (u) => { const p = !u.ai && input(u).aim, tau = u.st.taunt?.src; return p?.free && !(tau?.alive && !tau.hidden) ? p : null; };
  const heading = (u, t) => { const p = mouse(u) || t; return dist(u, p) < 6 ? (u.dir > 0 ? 0 : Math.PI) : toward(u, p); };
  const steer = (u, A, k, turn = () => {}) => { A.step = () => { if (mouse(u) && k.t > C.lock) { k.a = A.way = heading(u); turn(k); } }; };
  const firm = (x) => !x.st.ghoul && !x.tal.some(([k]) => k === "noStun");   // 太空人不會暈眩
  const dizzy = (x, t = .5) => { if (x.alive && firm(x) && !x.st.pure && !x.st.invinc) { x.st.stun = { t, m: 1, n: 1 }; stopAct(x, true); say(x, "失衡！", "#ffb347"); } };
  const strike = (u, mul, o = {}) => (k) => { on("land", { k, m: { ...o, el: u.el }, u }); const L = men(u).filter((x) => inside(k, x) && !(k.jump && hopZ(x) > 12)); for (const x of L) { const a = hit(u, x, pow(u, mul), { single: L.length === 1, type: o.phys ? "p" : "m", el: u.el, aim: 1, sure: k.shape === "all", kb: o.kb ?? 80 }); if (a && x.alive) { putSt(x, o.st, u); if (o.dizzy) dizzy(x); } } };
  const deb = (u, p = .6) => [u.foe.dragon.deb, 1, p];

  /* ---------- 招式 ---------- */
  const MOVES = {
    roar(u) { const A = act(u, "roar", 1.5, { wind: .6 }); tele(u, { shape: "none", wind: .6, go: during(u, A, () => { on("dragon", { u, k: "roar" }); men(u).forEach((x) => { if (chance(.5) && !(x.guard || x.iv > 0)) { say(x, "嚇得腿軟！", "#ffd54a"); if (firm(x) && !x.st.pure && !x.st.invinc) { x.st.stun = { t: .4, m: 1, n: 1 }; stopAct(x, true); } } }); }) }); },
    breath(u, t) { const a = heading(u, t), A = act(u, "breath", 2, { wind: .9, fx: [.85, 2], way: a, far: 230 }), k = tele(u, { shape: "f", a, r: 230, sp: .55, wind: .9, go: during(u, A, (k) => { on("dragon", { u, k: "breath" }); strike(u, 1.2, { st: deb(u), kb: 40, hush: 1 })(k); }) }); steer(u, A, k); },
    claw(u, t) { const a = heading(u, t), A = act(u, "claw", 1.15, { wind: .6, fx: [.5, 1.15], way: a, far: 125 }), k = tele(u, { shape: "f", a, r: 125, sp: 1, wind: .6, go: during(u, A, strike(u, 1.25, { phys: 1 })) }); steer(u, A, k); },
    tail(u) { const A = act(u, "tail", 1.35, { wind: .75, fx: [.7, 1.35] }); tele(u, { shape: "c", r: 128, wind: .75, go: during(u, A, strike(u, 1.15, { phys: 1, kb: 260 })) }); },
    homing(u, t, sig) { const n = sig ? 10 : 5 + Math.floor(rng() * 4), A = act(u, "homing", sig ? 3 : 2.3, { wind: .6, sig, n, k2: 0, f: null }); A.step = () => { while (A.k2 < n && A.t >= .6 + A.k2 * .16) { A.k2++; const T = !u.ai && t.alive && !t.hidden ? t : any(u), s = scale(u); if (T) { b.orbs.push({ u, t: T, x: u.x + 50 * s * u.dir, y: u.y - 110 * s, vx: (rng() - .5) * 160, vy: -120 - rng() * 80, life: 5, sig, col: u.foe.dragon.col }); on("dragon", { u, k: "orb" }); } } }; },
    ripple(u, t, sig) { const n = sig ? 5 : 3, gap = sig ? .5 : .6, A = act(u, "ripple", .6 + n * gap + .5, { wind: .6, sig, k2: 0 }); tele(u, { shape: "c", r: 62, wind: .6, jump: 1, go: () => {} }); A.step = () => { while (A.k2 < n && A.t >= .6 + A.k2 * gap) { A.k2++; b.rings.push({ u, x: u.x, y: u.y, r: 0, sp: sig ? 230 : 190, max: 330, mul: sig ? .75 : .6, col: u.foe.dragon.col, had: new Set() }); on("dragon", { u, k: "ripple" }); } }; },
    dash(u, t, sig, left = 2) {
      const a = heading(u, t), wind = sig ? .7 : .95, room = (a) => { let len = 0; while (len < 360 && fits(u, u.x + Math.cos(a) * (len + 10), u.y + Math.sin(a) * (len + 10))) len += 10; return Math.max(60, len); };
      const A = act(u, "dash", wind + .8, { wind, sig, fx: [wind, wind + .4], way: a, far: 200 });
      const line = tele(u, { shape: "r", a, len: room(a), wid: 74, wind, go: during(u, A, (k) => { u.dash = { x: Math.cos(k.a) * k.len / .32, y: Math.sin(k.a) * k.len / .32, t: .32 }; on("dragon", { u, k: "dash" }); strike(u, 1.35, { phys: 1, dizzy: 1, st: sig ? ["burn", 1, .6] : null, kb: 200 })(k); }) });
      steer(u, A, line, (k) => { k.len = room(k.a); });
      if (sig && left) A.end = () => { const T = pick(u); if (T) MOVES.dash(u, T, 1, left - 1); };
    },
    flight(u, t, sig) {
      const A = act(u, "flight", 99, { sig, ph: "up", n: 0, wind: 99 });
      const fall = () => { const T = u.ai ? any(u) || u : input(u).aim ? aimAt(u) : A.at || u, p = spot(T.x, T.y); A.wait = 0; A.ph = "gone"; tele(u, { shape: "c", x: p.x, y: p.y, r: 92, wind: sig ? 1.3 : 1.9, go: during(u, A, (k) => { u.x = p.x; u.y = p.y; u.hidden = false; A.ph = "land"; A.t0 = A.t; on("dragon", { u, k: "fall" }); strike(u, sig ? 1.35 : 1.7, { dizzy: 1, phys: 1, kb: 160, st: sig ? deb(u, .5) : null })(k); }) }); };
      A.step = () => {
        if (A.ph === "up" && A.t > .8) { A.ph = "gone"; A.t0 = A.t; A.wait = sig ? 1.5 : C.away; u.hidden = true; on("dragon", { u, k: "gone" }); }
        else if (A.ph === "gone" && A.wait) {
          if (!u.ai) { const i = input(u), at = (A.at ||= { x: u.x, y: u.y }); at.x = clamp(at.x + i.x * 300 * b.dt, 30, W - 30); at.y = clamp(at.y + i.y * 300 * b.dt, 60, H - 20); }   // 在天上選落點
          if (A.t - A.t0 > A.wait || A.now && A.t - A.t0 > .5) fall();
        }
        else if (A.ph === "land" && A.t - A.t0 > .5) { if (sig && ++A.n < 3) { u.hidden = true; fall(); } else A.dur = A.t; }
      };
    },
    grab(u, t, sig) {
      if (!u.ai && !t.alive) { const d = dist(u, t); if (d > 250) t = { x: u.x + (t.x - u.x) / d * 250, y: u.y + (t.y - u.y) / d * 250 }; }
      const a = toward(u, t), A = act(u, "grab", 99, { sig, ph: "reach", wind: .8, f: 0 }), d = Math.max(0, dist(u, t) - 70);
      if (d > 10) u.dash = { x: Math.cos(a) * d / .5, y: Math.sin(a) * d / .5, t: .5 };
      tele(u, { shape: "c", x: t.x, y: t.y, r: 46, wind: .8, go: during(u, A, (k) => {
        const T = [t, ...men(u)].find((x) => x.alive && !x.hidden && !x.held && !(x.iv > 0) && !x.st.invinc && hopZ(x) < 12 && inside(k, x));
        if (!T) { A.dur = A.t + .7; A.f = 5; return; }
        A.ph = "hold"; A.t0 = A.t; A.T = T; A.hits = 0; A.need = C.free[Math.min(3, group(u) - 1)]; T.held = u; T.act = null; T.guard = false; on("dragon", { u, k: "grab", t: T, need: A.need });
      }) });
      A.step = () => {
        if (A.ph !== "hold") { A.f = Math.min(2, Math.floor(A.t / .8 * 3)); return; }
        A.f = 3; const T = A.T; if (!T.alive) return release(u);
        const s = scale(u); T.x = clamp(u.x + 80 * s * u.dir, 20, W - 20); T.y = u.y + 3; T.z = 46; T.low = false; T.vz = 0; T.st.stun = { t: .15, m: 1, n: 1, held: 1 };
        if (T.ai && (A.wig = (A.wig || 0) + b.dt) > .6) { A.wig = 0; pull(u); }
        if (u.act === A && (A.now && A.t - A.t0 > .6 || A.t - A.t0 > (group(u) > 1 ? C.hold : C.hold1))) { // 時間到：摔出去
          release(u); const w = Math.atan2(T.y - u.y, T.x - u.x) + (rng() - .5); T.kx = Math.cos(w) * 900; T.ky = Math.sin(w) * 900; hit(u, T, pow(u, sig ? 2.6 : 2) * few(), { type: "p", el: u.el, sure: 1, kb: 0 }); if (T.alive) { dizzy(T); if (sig) putSt(T, deb(u, .8), u); } on("dragon", { u, k: "throw", t: T });
        }
      };
    },
    /* ---- 招牌技 ---- */
    shield(u) { const A = act(u, "shield", 1.4, { sig: 1, wind: .6 }); A.step = () => { if (!A.done && A.t > .6) { A.done = 1; u.sh = Math.round(u.mh * C.shield); u.dk.sh = b.time + 12; on("dragon", { u, k: "shield" }); } }; },
    cast(u) { const A = act(u, "cast", 5.8, { sig: 1, wind: 5, bar: 1, fx: [0, 5.8] }); tele(u, { shape: "all", raid: 1, safe: [], wind: 5, el: u.el, go: during(u, A, (k) => { strike(u, C.cast * few(), { st: deb(u, .4), kb: 0 })(k); on("dragon", { u, k: "cast" }); }) }); },
    portal(u) { const A = act(u, "portal", 1.7, { sig: 1, wind: .8 }); A.step = () => { if (A.done || A.t < .8) return; A.done = 1; const L = men(u), x = L.reduce((s, m) => s + m.x, 0) / (L.length || 1) || u.x, y = L.reduce((s, m) => s + m.y, 0) / (L.length || 1) || u.y + 60, r = rng() * TAU, to = u.ai ? { x: x + Math.cos(r) * 90, y: y + Math.sin(r) * 60 } : aimAt(u), p = spot(to.x, to.y); b.hole = { u, x: p.x, y: p.y, end: b.time + C.hole, col: u.foe.dragon.col }; on("dragon", { u, k: "portal" }); }; },
  };
  MOVES.stomp = MOVES.ripple;

  function release(u, saved) {
    const A = u.act?.k === "dk" ? u.act : null; for (const x of b.units) if (x.held === u) { x.held = null; x.z = Math.max(x.z, 1); if (x.st.stun?.held) delete x.st.stun; }
    if (A?.T) { A.T = null; A.ph = "done"; A.f = 5; A.dur = A.t + .6; if (saved) { u.down = Math.max(u.down, 1.5); stopAct(u, true); say(u, "鬆手了！", "#ffe27a", 1); on("dragon", { u, k: "freed" }); } }
  }
  /* 打龍一下、或被抓的人掙扎一下 */
  function pull(u) { const A = u.act; if (A?.ph !== "hold") return; A.hits++; if (A.hits >= A.need) release(u, true); }

  function hurt(src, u, a) {
    const S = setup(u); S.en = Math.min(10, S.en + a / u.mh * 12);
    if (!src?.man) return; pull(u);
    const cy = u.y - u.h * .45, s = scale(u), way = Math.atan2(src.y - cy, src.x - u.x); let P = null, m = 9;
    for (const p of S.parts) if (!p.br) { const d = Math.abs(((way - Math.atan2(u.y + p.y * s - cy, -p.x * s * u.dir * 1) + Math.PI * 3) % TAU) - Math.PI); if (d < m) { m = d; P = p; } }
    if (!P) return; P.hp -= a; P.hitT = b.time; if (P.hp > 0) return;
    P.br = true; P.hp = 0; say(u, `${P.n}破壞！封住${P.sn}`, "#ffb020", 1); on("dragon", { u, k: "part", p: P });
    if (!u.act?.sig) { u.hidden = false; release(u); stopAct(u, true); u.down = Math.max(u.down, 1.4); }
  }

  /* 光球：放招牌技會清掉身上的狀態，吃到的減傷和加速留著；hurry 讓所有招式剩下的冷卻乘以 k */
  const keep = (u) => Object.fromEntries(["dr", "haste"].filter((k) => u.st[k]).map((k) => [k, u.st[k]]));
  function hurry(u, k) { const S = setup(u); for (const m in S.cd) if (S.cd[m] > b.time) S.cd[m] = b.time + (S.cd[m] - b.time) * k; }

  /* ---------- 挑招 ---------- */
  function ai(u, dt, t, d) {
    const S = setup(u), K = u.foe.dragon, go = (m, ...o) => { if (!o[1] && b.orig?.scared(u)) { u.rest = 1.5; return true; } if (m !== "claw") b.orig?.spark(); u.last = MOVES[m]; u.rest = (o[1] ? 1.4 : C.rest) * (u.hp < u.mh * .5 ? .85 : 1); MOVES[m](u, ...o); return true; };
    if (u.rest > 0) return false;
    if ((S.en >= 10 || !S.half && u.hp <= u.mh * .5) && b.time >= b.burstT && !b.line.length && !u.st.seal) { b.burstT = b.time + CFG.burstGap; S.en = 0; S.half = true; u.st = keep(u); on("ult", { u, name: K.title, note: K.how }); return go(K.sig, t, 1); }
    const L = [], ok = (m) => !S.parts.some((p) => p.br && p.seal === m) && (S.cd[m] || 0) <= b.time, mute = u.st.magic, add = (m, w, yes = true) => { if (yes && ok(m)) L.push([m, w]); };
    add("claw", 5, d < 110); add("tail", 3, d < 110); add("breath", 3, d < 210 && !mute); add("roar", 1, !mute); add("homing", 2, !mute); add("grab", 2, d < 170); add("flight", 1.6, u.hp < u.mh * .92); add("ripple", 2, d < 230); add("dash", 2, d > 90);
    if (!L.length) return false;
    let r = rng() * L.reduce((s, m) => s + m[1], 0); const m = (L.find((x) => (r -= x[1]) <= 0) || L[0])[0]; S.cd[m] = b.time + C.cd[m] * (.85 + rng() * .3); return go(m, t, 0);
  }

  /* ---------- 玩家操作 ---------- */
  const O = C.play, sealed = (u, m) => setup(u).parts.find((p) => p.br && p.seal === m), hint = (u, text) => { on("hint", { u, text }); return false; };
  /* 按一下招式鍵。m 是招式代號，sig 是招牌技；回傳有沒有放出去 */
  function press(u, m) {
    const S = setup(u), K = u.foe.dragon, A = u.act; if (!u.alive) return false;
    if (m === "claw" && (A?.ph === "gone" && A.wait || A?.ph === "hold")) { A.now = 1; return true; }   // 飛在天上：落下；抓著人：摔出去
    if (m === "sig") {
      if (S.en < 10) return hint(u, "能量還沒滿"); if (u.st.seal) return hint(u, "招牌技被封印");
      if (b.time < b.burstT || b.line.length && b.line[0] !== u) { if (!b.line.includes(u)) { b.line.push(u); on("hint", { u, text: "招牌技排隊中" }); } return false; }
      if (busy(u)) return false;
      b.burstT = b.time + CFG.burstGap; S.en = 0; u.st = keep(u); u.rest = O.rest; on("ult", { u, name: K.title, note: "招牌技發動！" }); on("move", { u, m, sig: 1 }); b.orig?.spark(); MOVES[K.sig](u, aimAt(u), 1); return true;
    }
    if (!MOVES[m]) return false;
    const br = sealed(u, m); if (br) return hint(u, `${br.n}被打壞，${br.sn}不能用了`);
    if ((S.cd[m] || 0) > b.time) return hint(u, "冷卻中");
    if (u.st.magic && ["roar", "breath", "homing"].includes(m)) return hint(u, "被封印，暫時不能用");
    if (busy(u) || u.rest > 0) return false;
    S.cd[m] = b.time + C.cd[m] * O.cd * (b.drill ? .4 : 1); (S.len ||= {})[m] = S.cd[m] - b.time; u.rest = O.rest; on("move", { u, m }); if (m !== "claw") b.orig?.spark(); MOVES[m](u, aimAt(u), 0); return true;
  }
  /* 每格：移動；按住攻擊、防禦鍵會連續爪擊、吐息 */
  const pace = (u) => u.mv * O.mv * (u.st.haste ? 1 + (u.st.haste.v ?? .25) : 1) * (u.st.slow ? .6 : 1);   // 操作龍王時的移動速度
  function drive(u, dt) {
    const i = input(u); let { x, y } = i; if (u.st.confuse) { x = -x; y = -y; }
    if (u.rest <= 0) { const S = setup(u), can = (m) => (S.cd[m] || 0) <= b.time && !sealed(u, m); if (i.atk && can("claw") && press(u, "claw") || i.guard && can("breath") && !u.st.magic && press(u, "breath")) return; }
    const l = Math.hypot(x, y); if (l < .15 || u.st.root) return;
    const v = Math.min(1, l) * pace(u); move(u, x / l * v * dt, y / l * v * dt); if (Math.abs(x) > .2) u.dir = Math.sign(x); u.moving = "walk"; u.walk += v * dt;
  }

  /* ---------- 每格 ---------- */
  function tick(dt) {
    b.dt = dt;
    for (const u of b.units) {
      if (!u.foe?.dragon) continue;
      if (!u.alive) { if (!u.gone) { u.gone = 1; release(u); u.hidden = false; b.orbs = b.orbs.filter((o) => o.u !== u); b.rings = b.rings.filter((r) => r.u !== u); if (b.hole?.u === u) b.hole = null; for (const x of b.units) { if (x.lostBy === u) back(x); if (x.dkAdd === u && x.alive) { x.alive = false; x.deadT = b.time; } } } continue; }
      const S = setup(u), A = u.act; S.en = Math.min(10, S.en + dt * C.energy); if (!u.ai && !S.half && u.hp <= u.mh * .5) { S.half = true; S.en = 10; say(u, "怒氣爆發！能量全滿", "#ffd54a", 1); }
      if (A?.k === "dk") { A.step?.(); if (u.act === A && A.end && A.t + dt >= A.dur) { const f = A.end; A.end = null; u.act = null; f(); } } else if (b.units.some((x) => x.held === u)) release(u);
      if (!u.act && u.hidden) u.hidden = false;
      if (S.sh) { if (u.sh <= 0) { S.sh = 0; release(u); stopAct(u, true); u.down = Math.max(u.down, 3); say(u, "結界破了！", "#ffd54a", 1); on("down", { u }); } else if (b.time > S.sh) { S.sh = 0; u.sh = 0; } else u.hp = Math.min(u.mh, u.hp + u.mh * .004 * dt); }
      if (!S.adds && u.hp < u.mh * .75) { S.adds = 1; on("dragon", { u, k: "adds" }); u.foe.adds.slice(0, b.party.length > 1 ? 2 : 1).forEach((c, i) => { const p = spot(W / 2 + (i ? 110 : -110), H * .5), x = addFoe(c, p.x, p.y); x.dkAdd = u; on("spawn", { u: x }); }); }
    }
    for (const r of b.rings) { r.r += r.sp * dt; for (const x of men(r.u)) if (!r.had.has(x) && Math.abs(Math.hypot(x.x - r.x, (x.y - r.y) * 1.15) - r.r) < 12) { r.had.add(x); if (hopZ(x) > 12) say(x, "跳過！", "#9ff0ff"); else if (r.u.alive) hit(r.u, x, pow(r.u, r.mul), { type: "p", el: r.u.el, aim: 1, kb: 60 }); } else if (x.ai && !r.had.has(x) && !x.act && x.z <= 0) { const gap = Math.hypot(x.x - r.x, (x.y - r.y) * 1.15) - r.r; if (gap > 0 && gap < r.sp * .22 && x.leapt !== r) { x.leapt = r; if (chance(.7)) b.hop(x); } } }
    b.rings = b.rings.filter((r) => r.r < r.max);
    for (const o of b.orbs) {
      o.life -= dt; if (!o.t.alive || o.t.hidden) o.t = any(o.u); if (!o.t) { o.life = 0; continue; }
      const a = Math.atan2(o.t.y - 26 - o.y, o.t.x - o.x), v = Math.min(1, dt * 2.4); o.vx += (Math.cos(a) * 215 - o.vx) * v; o.vy += (Math.sin(a) * 215 - o.vy) * v; o.x += o.vx * dt; o.y += o.vy * dt;
      if (Math.hypot(o.t.x - o.x, o.t.y - 26 - o.y) < 20) { o.life = 0; const h = hit(o.u, o.t, pow(o.u, o.sig ? .5 : .42), { type: "m", el: o.u.el, aim: 1, kb: 30, single: 1 }); if (h && o.sig) putSt(o.t, ["wet", 1, .5], o.u); on("pop", { x: o.x, y: o.y, el: o.u.el }); }
    }
    b.orbs = b.orbs.filter((o) => o.life > 0);
    const P = b.hole;
    if (P) {
      if (b.time > P.end || !P.u.alive) b.hole = null;
      else for (const x of men(P.u)) { const d = dist(x, P); if (d < 24) { x.hidden = true; x.lostBy = P.u; x.lost = b.time + (b.party.length > 1 ? C.lost : C.lost1); x.act = null; say(x, "被吸進異空間！", "#e9a0ff", 1); on("dragon", { u: P.u, k: "lost", t: x }); } else if (d < 190) { const v = 88 * dt * (1.3 - d / 190) * (x.ai ? -.55 : 1), a = Math.atan2(P.y - x.y, P.x - x.x); move(x, Math.cos(a) * v, Math.sin(a) * v); } }
    }
    for (const x of b.units) if (x.lost) { if (b.time >= x.lost) back(x); else { x.st.stun = { t: .2, m: 1, n: 1, held: 1 }; x.iv = Math.max(x.iv, .2); } }
  }
  function back(x) { if (!x.lost) return; x.lost = 0; x.hidden = false; delete x.st.stun; x.iv = 1; on("dragon", { u: x, k: "back", t: x }); }
  return { ai, tick, hurt, hurry, press, drive, pace, aimAt, ready: (u) => u.alive && setup(u).en >= 10, busy: (u) => busy(u) || u.rest > 0, /* 測試用：指定出哪一招 */ force: (u, m, sig) => MOVES[m](u, any() || b.me, sig), struggle: (u) => { if (!u.held) return false; pull(u.held); on("dragon", { u: u.held, k: "wiggle", t: u }); return true; } };
}
