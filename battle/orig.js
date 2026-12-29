/* 照小英雄大對抗（主遊戲）補回來的規則；名稱、說明、MP、職能分數在 data/orig.js。engine.js 開打時建立一份，在各個時機呼叫。
   op 主動招式的動作（代號三個字以上）、ready 放之前的檢查、guard 受傷前（代擋、仁王、操偶……）、dealt 打中之後、hurt 受傷之後、begin 每場開始、tick 每格。
   放在場上：b.gears 地上的新發明 { id 種類, m 倍率, by 做的人, x, y, x0, y0 從哪裡丟出來, t0, end }。放在單位身上：pup 操偶的 HP、wall 傀儡城牆的 HP、hard 傀儡守護、happy 快樂面具、load 負荷超載累積的傷害、used 每招用過幾次。
   一回合＝10 秒；連線時每台電腦算出來要一樣，所以只能用傳進來的 rng、dmath。 */
import { CFG, hopZ } from "./config.js";
import { DMath as Math } from "./dmath.js";
import { INVENT, OPS } from "./data/orig.js";

export function createOrig(b, api) {
  const { rng, chance, say, tell, luck, live, foesOf, alliesOf, low, dead, dist, near, nearest, hit, heal, shield, revive, addSt, putSt, strip, cleanse, kill, after, on, power, run, strike, gainMp, share, secs, BAD, GOOD, stopped, pets, reachable, fits, W, H } = api, G = CFG.gear; b.gears = [];
  const flat = b.crowd?.flat || 0, R = CFG.round, pickOne = (L) => L[Math.floor(rng() * L.length)], lvOf = (u) => u.d.lv || b.foeLv;
  const yard = (x, u) => !flat || x.pen === u.pen && !x.safe === !u.safe;      // 跨年問答：同一道柵欄裡的人才互相影響
  const pay = (u, k, mp, gap) => { if (u[k] > b.time || u.mp < mp) return false; u.mp -= mp; u[k] = b.time + gap; return true; };
  const best = (L) => L.reduce((m, x) => (!m || Math.max(x.d.melee, x.d.ranged, x.d.magic) > Math.max(m.d.melee, m.d.ranged, m.d.magic) ? x : m), null);
  /* 其他一位隊友：滑鼠指的人，沒有就是攻擊最高的（lo：HP 最少的） */
  const mate = (u, at, lo) => { const L = alliesOf(u).filter((x) => x !== u && x.man); return at && L.filter((x) => dist(x, at) < 40).sort((x, y) => dist(x, at) - dist(y, at))[0] || (lo ? L.sort((x, y) => x.hp / x.mh - y.hp / y.mh)[0] : best(L)); };
  const cutOf = (u, e, v, o, m) => Math.min((o.now ? e.hp : e.mh) * (e.boss && o.boss || v) + (o.add || 0), o.lv ? lvOf(u) * o.lv : 1e9) * m;
  const exact = (u, e, v, slot) => hit(u, e, v, { skill: 1, fixed: 1, ig: 1, slot, ...(flat ? {} : { exact: 1 }) });

  /* ---------- 新發明 ---------- */
  function score(u, id) {
    const L = alliesOf(u), worst = Math.min(...L.map((x) => x.hp / x.mh)), avg = L.reduce((s, x) => s + x.hp / x.mh, 0) / L.length, e = nearest(u, 460), bads = L.reduce((s, x) => s + BAD.filter((k) => x.st[k]).length, 0);
    if (id === "heal") return dead(u).length ? 5 : (1 - worst) * 4; if (id === "purify") return (1 - avg) * 4.5 + bads * .7;
    if (id === "field") return b.tele.some((k) => (k.raid || k.safe) && k.src?.side !== u.side) ? 4 : worst < .5 ? 2.2 : .6;
    if (!e) return 0; return id === "boost" ? (u.st.atkup ? .2 : 1.6) : id === "smoke" ? (e.st.venom ? .3 : 1.4) : 1.5;
  }
  /* 發明掉在做的人附近的地上（使用者 2026-12-29：「召喚出的物品會出現在附近地板，任何隊友都可以撿來用」）。同一個人最多 G.max 件，多的把最舊的換掉 */
  const mine = (u) => b.gears.filter((g) => g.by === u);
  function drop(u, id, m = 1) {
    const L = mine(u); if (L.length >= G.max) b.gears.splice(b.gears.indexOf(L[0]), 1);
    const ok = b.crowd ? () => true : reachable(u), near1 = (f, k, v) => !f || v < f[0] - 12 === u[k] < f[0] && (v < f[0] - 12 || v > f[1] + 12); let at = null;
    for (let i = 0; i < 40 && !at; i++) { const a = rng() * Math.PI * 2, d = G.near + rng() * (G.far - G.near), x = u.x + Math.cos(a) * d, y = u.y + Math.sin(a) * d * .7; if (x > 24 && x < W - 24 && y > 40 && y < H - 14 && near1(b.fence, "x", x) && near1(b.fenceY, "y", y) && fits({}, x, y) && ok(x, y) && (i > 25 || b.gears.every((g) => Math.hypot(g.x - x, g.y - y) > 44))) at = { x, y }; }
    b.gears.push({ ...(at || { x: u.x, y: u.y }), x0: u.x, y0: u.y - u.h * .5, id, m, by: u, t0: b.time, end: b.time + G.last });
  }
  /* 誰撿得到：做的人那一隊、同一道柵欄裡的會員（龍王和敵人不行） */
  const may = (x, g) => x.man && x.alive && !x.hidden && (x === g.by || x.side === g.by.side && !b.crowd?.ffa && yard(x, g.by));
  /* 撿起來立刻發揮效果：效果從撿的人身上發出，攻擊用撿的人的攻擊力，治療和護盾的量看做的人的特技 */
  function take(u, g) {
    const I = INVENT[g.id], by = g.by; say(u, `${I.i} ${I.n}！`, "#9fe8ff", 1); on("gear", { u, g });
    run(u, I.ops, { quiet: 1, el: by.el, m: g.m * (1 + by.d.magic * .01) / (1 + 18 * .01) });
    if (by.alive) for (const t of by.tal) if (t[0] === "keen") { tell(by, "keen"); const l = low(by)[0]; if (l) heal(l, by.d.heal * t[1] * CFG.healMul, { by }); }
  }
  function gears() {
    if (!b.gears.length) return; const got = [];
    b.gears = b.gears.filter((g) => { if (b.time >= g.end || !b.units.includes(g.by)) return false; if (b.time < g.t0 + G.wait) return true; const u = b.units.find((x) => may(x, g) && hopZ(x) < 20 && Math.hypot(x.x - g.x, x.y - g.y) < G.pick); if (!u) return true; got.push([u, g]); return false; });
    for (const [u, g] of got) if (u.alive) take(u, g);
  }
  /* 電腦隊友要不要去撿：現在用得到，而且沒有別的電腦隊友更近；快消失了就算用處不大也撿 */
  function wantGear(u) {
    if (!b.gears.length || u.st.root) return null; const L = b.gears.filter((g) => may(u, g) && dist(u, g) < G.go && score(u, g.id) > (g.end - b.time < 6 ? .5 : 1.1) && !b.units.some((x) => x !== u && x.ai && may(x, g) && !stopped(x) && dist(x, g) < dist(u, g)));
    return L.sort((p, q) => dist(p, u) - dist(q, u))[0] || null;
  }
  /* 任何人放技能、爆發：有「靈感」的人有機率做出一件 */
  function spark() { for (const u of b.units) if (u.man && u.alive) for (const t of u.tal) if (t[0] === "spark" && mine(u).length < G.max && luck(u, t)) { const id = pickOne(Object.keys(INVENT)); drop(u, id); say(u, `💡 靈感：${INVENT[id].i}${INVENT[id].n}`, "#ffe27a", 1); } }
  /* 電腦操作的發明家：地上剩不到 2 件才再做 */
  const wantMake = (u) => mine(u).length < 2;

  /* ---------- 主動招式 ---------- */
  const fallen = () => b.units.filter((x) => !x.alive && !x.post).length;
  /* 放之前檢查：不能放時回傳提示 */
  function ready(u, ops, at) {
    const has = (k) => ops.some(([x]) => x === k);
    if (has("rewind") && !old) return "還沒有上一回合可以倒轉"; if (has("raise") && !dead(u).length) return "沒有倒下的隊友";
    if (has("reap") && !prey(u, ops.find(([x]) => x === "reap"), at)) return "沒有 HP 夠低的敵人"; return "";
  }
  const prey = (u, [, v, o], at) => { const L = foesOf(u).filter((e) => !e.hidden && dist(u, e) - e.rad < (o.rng || 300)), big = (e) => e.boss || e.afx || e.man || e.foe?.dummy; return L.filter((e) => !big(e) && e.hp < e.mh * v).sort((p, q) => p.hp - q.hp)[0] || L.filter(big).sort((p, q) => dist(p, at || u) - dist(q, at || u))[0]; };
  const OP = {
    hpcut(u, v, o, c) {
      const go = (e) => { if (e?.alive) { on("strike", { u, t: e, el: c.el, wide: 0 }); exact(u, e, cutOf(u, e, v, o, c.m), c.slot); } };
      if (o.all) { const p = o.self ? u : c.P || c.t || u, r = (o.rad || 260) * c.wide; on("area", { x: p.x, y: p.y, r, el: c.el, slot: c.slot, side: u.side }); after(.22, () => near(p.x, p.y, r, foesOf(u)).forEach(go)); return; }
      for (let i = 0; i < (o.n || 1); i++) after(.14 + i * .2, () => go(o.n > 1 ? pickOne(near((c.P || u).x, (c.P || u).y, o.rng || 460, foesOf(u))) : c.t));
    },
    bomb(u, v, o, c) { const e = c.t; say(e, `💣 ${o.at} 秒後爆炸`, "#ffb060", 1); after(o.at, () => { if (!e.alive) return; on("mark", { x: e.x, y: e.y, r: 120, col: "#ff6a2a", snd: "explode", dur: .5 }); const a = (e.mh * v + o.add) * c.m; near(e.x, e.y, 120, foesOf(u)).forEach((x) => exact(u, x, x === e ? a : a / 2, c.slot)); }); },
    later(u, v, o, c) { after(o.at, () => { if (!u.alive) return; if (o.n) say(u, o.n, "#ffe0a0", 1); run(u, v, { ...c.ctx, target: c.t, at: null, quiet: 1 }); }); },
    reap(u, v, o, c) { const e = prey(u, ["reap", v, o], c.at); if (!e) return; on("strike", { u, t: e, el: c.el, wide: 0 }); const big = e.boss || e.afx || e.man || e.foe?.dummy, a = big ? cutOf(u, e, o.boss, { now: 1, lv: o.lv }, c.m) : e.hp + 1; if (!big) say(e, "靈魂收割", "#ff7a90", 1); if (exact(u, e, a, c.slot)) heal(u, a, { by: u }); },
    lull(u, v, o, c) { for (let i = 1; i <= o.n; i++) after(CFG.control * i - .1, () => { if (foesOf(u).some((e) => e.st.sleep)) alliesOf(u).forEach((x) => heal(x, x.mh * v * c.m, { by: u })); }); },
    rewind(u) {
      for (const [x, s] of old) { if (!b.units.includes(x) || !x.man && !x.alive || !u.deck && !yard(x, u)) continue; const was = x.alive; Object.assign(x, { hp: s.hp, mp: s.mp, sh: s.sh, alive: s.alive, st: Object.fromEntries(Object.entries(s.st).map(([k, y]) => [k, { ...y }])) }); if (!s.alive && was) Object.assign(x, { alive: true, hp: Math.max(1, x.hp) }); if (!was && x.alive) { x.act = null; x.iv = 1.5; on("revive", { u: x }); } say(x, "⏳", "#cfe0ff"); }
      say(u, "時間倒轉！", "#cfe0ff", 1); old = cur = null; snapT = 0;
    },
    lesson(u, v, o, c) { const e = c.t, n = v - strip(e, v); on("strike", { u, t: e, el: c.el, wide: 0 }); if (n > 0) after(.15, () => strike(u, e, n, { s: 1 }, c.slot, c.m)); },
    wish(u, v, o, c) {
      const L = alliesOf(u), worst = Math.min(...L.map((x) => x.hp / x.mh)), k = worst < .6 ? 0 : worst < .85 ? 1 : 2, n0 = falls[u.side] || 0; say(u, ["💗 治癒之願", "🛡 守護之願", "⚔️ 勇氣之願"][k], "#ffb0e8", 1);
      after(R, () => { const ok = (falls[u.side] || 0) === n0; if (!alliesOf(u).length) return; say(u, ok ? "✨ 奇蹟加倍！" : "✨ 願望實現", "#ffe27a", 1);
        run(u, k === 0 ? [["H", .8 * (ok ? 1.5 : 1), { s: 1, t: "all" }], ["C", 99, { t: "all" }]] : k === 1 ? [["B", "dr", { r: ok ? 2 : 1, v: .8 }]] : [["B", "atkup", { r: ok ? 3 : 2, v: .5, h: 1 }], ["M", 1, { of: "s", t: "rand" }]], { quiet: 1, el: c.el, m: c.m }); });
    },
    grudge(u, v, o, c) {
      const p = c.P || c.t || u, r = (o.rad || 260) * c.wide, k = v * Math.max(3, fallen()); on("area", { x: p.x, y: p.y, r, el: c.el, slot: c.slot, side: u.side });
      after(.22, () => { const L = near(p.x, p.y, r, foesOf(u)), part = L.length > 1 ? Math.max(.35, 1.6 / L.length) : 1, was = L.map((e) => e.hp); L.forEach((e) => strike(u, e, k * part, { s: 1 }, c.slot, c.m)); const all = L.reduce((s, e, i) => s + Math.max(0, was[i] - Math.max(0, e.hp)), 0), T = [...alliesOf(u), ...dead(u)]; if (all > 0) T.forEach((x) => { const a = all / T.length; if (x.alive) heal(x, a, { by: u }); else revive(x, Math.min(1, a / x.mh), u); }); });
    },
    raise(u, v, o, c) { const L = dead(u), x = c.at ? L.sort((p, q) => dist(p, c.at) - dist(q, c.at))[0] : best(L); if (!x) return; revive(x, .01, u); x.hp = 1; x.st.ghoul = { t: v * R * c.m, len: v * R, v: o.up, m: 1, n: 1, src: u }; say(x, "👻 死者轉生", "#aaccff", 1); },
    act(u, v, o, c) { (o.t === "all" ? alliesOf(u) : [mate(u, c.at) || u]).forEach((x) => { for (const k in x.cd) if (x.cd[k] < 9999) x.cd[k] = 0; x.free1 = 1; x.atkT = 0; say(x, "再行動！", "#ffe27a", 1); on("orb", { a: u, b: x, col: "#ffe27a" }); }); },
    pass(u, v, o, c) { const F = near(u.x, u.y, 460, foesOf(u)); alliesOf(u).forEach((x) => { for (const k of BAD) if (x.st[k] && !x.st[k].held) { const s = x.st[k]; delete x.st[k]; if (F.length) addSt(pickOne(F), k, 0, { sec: s.t, v: s.v, src: u }); } }); },
    extend(u, v) { alliesOf(u).forEach((x) => { let n = 0; for (const k of GOOD) if (x.st[k]) { x.st[k].t += secs(k, v); x.st[k].len = Math.max(x.st[k].len || 0, x.st[k].t); n++; } if (n) say(x, "有利狀態延長", "#c8ffd8"); }); },
    cage(u, v, o, c) {
      const e = c.t, set = (k, sec) => addSt(e, k, 0, { sec: sec * c.m, src: u, sure: 1 }); set("stun", v * CFG.control); for (const k of ["noheal", "mute", "nobuff"]) set(k, v * R / 2); say(e, "🔒 禁錮牢籠", "#c9a0ff", 1);
      if ((e.boss || e.man) && chance(.5)) after(v * CFG.control * (e.boss ? CFG.bossControl : 1) / 2, () => { if (!e.alive || !e.st.stun) return; for (const k of ["stun", "noheal", "mute", "nobuff"]) delete e.st[k]; say(e, "掙脫了！反噬", "#ff9a7a", 1); strike(u, e, o.hit, { s: 1 }, c.slot, c.m); });
    },
    worsen(u, v, o, c) { const p = c.P || u; near(p.x, p.y, 320 * c.wide, foesOf(u)).forEach((e) => { const L = BAD.filter((k) => e.st[k] && k !== "sad"); for (let i = 0; i < v && L.length; i++) { const k = L.splice(Math.floor(rng() * L.length), 1)[0], s = e.st[k]; if (!s.up) { s.up = 1; s.m = (s.m || 1) * 1.5; if (s.v != null) s.v *= 1.5; } s.t += secs(k, 2) * (e.boss && ["stun", "freeze", "para", "sleep", "charm", "confuse", "root", "magic", "fear"].includes(k) ? CFG.bossControl : 1) * c.m; say(e, "BUG 強化", "#6cff9c"); } }); },
    crack(u, v, o, c) { const n = strip(c.t, v); if (n) shield(u, Math.min(5, n) * o.sh * c.m, u); },
    boom(u, v, o, c) { for (const e of foesOf(u)) if (e.st.sad) { const n = e.st.sad.n || 1; delete e.st.sad; on("mark", { x: e.x, y: e.y, r: 60, col: "#ffd84a", snd: "explode", dur: .4 }); after(.3, () => { if (exact(u, e, v * n * c.m, c.slot) && e.alive) addSt(e, "stun", 1, { src: u, sure: 1 }); }); } },
    accuse(u, v, o, c) { const e = c.t; strip(e, 99); on("strike", { u, t: e, el: c.el, wide: 0 }); after(.3, () => { exact(u, e, alliesOf(u).reduce((s, x) => s + x.hp, 0) * c.m, c.slot); if (e.alive) { addSt(e, "stun", 1, { src: u, sure: 1 }); addSt(e, "vuln", 1, { src: u, v: 1, sure: 1 }); say(e, "認罪！", "#ffe9a8", 1); } }); },
    tint(u, v, o, c) { const x = o.t === "ace" ? best(alliesOf(u).filter((y) => y.man)) : o.t === "low" ? c.pal || low(u)[0] : u, n = {}; if (!x) return; for (const e of foesOf(u)) if (e.el) n[e.el] = (n[e.el] || 0) + 1; const el = Object.keys(n).sort((p, q) => n[q] - n[p])[0], k = el && Object.keys(CFG.beats).find((y) => CFG.beats[y] === el); if (k && addSt(x, "tint", v, { src: u, m: c.m })) x.st.tint.el = k; },
    copybest(u, v) { const L = foesOf(u); if (L.length) u.st.hackup = { t: v * R, len: v * R, m: 1, n: 1, v: Math.min(5 + lvOf(u), Math.max(...L.map((e) => Math.max(e.d.melee, e.d.magic)))) }; say(u, "BUG 疊加！", "#6cff9c", 1); },
    mask(u) { u.happy = Math.min(5, (u.happy || 0) + 1); const e = pickOne(near(u.x, u.y, 460, foesOf(u))); if (e) { const n = e.st.sad?.n || 0; if (addSt(e, "sad", 0, { sec: 9000, src: u })) e.st.sad.n = Math.min(5, n + 1); } },
    badluck(u) { const e = pickOne(near(u.x, u.y, 460, foesOf(u))); if (e) addSt(e, pickOne(["slow", "blind", "weak", "vuln", "burn", "poison", "magic", "stun"]), 1, { src: u }); },
    trick(u) { const L = near(u.x, u.y, 460, foesOf(u)), T = L.filter((e) => e.tal?.length), e = pickOne(T.length ? T : L); if (e) addSt(e, T.length ? "mute" : "stun", 1, { src: u }); },
    delay(u) { const e = near(u.x, u.y, 460, foesOf(u)).reduce((m, x) => (!m || x.mv > m.mv ? x : m), null); if (e) lag(e); },
    wall(u) { u.wall = u.mh * dollOf(u) * 10; say(u, "🏰 傀儡城牆！", "#aaccff", 1); },
    hard(u, v, o, c) { const L = alliesOf(u); on("buff", { L, k: "shield", all: 1, u }); L.forEach((x) => { x.hard = Math.max(x.hard || 0, v * c.m); }); },
    save1(u, v, o, c) { const x = o.t === "self" ? u : c.pal || low(u)[0]; if (x) { x.ward = Math.max(x.ward || 0, v); say(x, "賢者之石：免倒下 1 次", "#ffd54a", 1); } },
    gaze(u, v, o, c) { const e = c.t; on("debuff", { u: e, st: "magic", el: c.el }); if (chance(v)) { addSt(e, "seal", o.r, { src: u, m: c.m }); say(e, "🔍 爆發被封印", "#ffe9a8", 1); } else after(.05, () => { const g = Math.round((u.arts?.[c.slot]?.mp || 4) / 2); say(u, `沒看穿，MP +${gainMp(u, g)}`, "#8fc8ff"); }); },
    rob(u, v, o, c) { api.loot(u, c.t, "art"); },
    top(u, v) { const x = low(u)[0]; if (x && x.sh < v) shield(x, v - Math.max(0, x.sh), u); },
    nimble(u, v) { alliesOf(u).forEach((x) => { if (x.man && !x.nim) { x.nim = 1; x.mv *= 1 + v; } }); },
    invent(u, v, o, c) { const L = Object.keys(INVENT).sort((p, q) => score(u, q) - score(u, p)).slice(0, v); for (const id of L) drop(u, id, c.m); say(u, "🔧 " + L.map((id) => INVENT[id].i).join(""), "#9fe8ff", 1); },
    /* 極限爆發：六種發明各做一件，輪流分給隊友（自己以外），不用撿，直接生效；身邊沒有隊友就全部自己用。攻擊類先給攻擊最高的人 */
    gift(u, v, o, c) {
      const pow = (x) => Math.max(x.d.melee, x.d.ranged, x.d.magic), near1 = (x) => x.man && !x.hidden && (u.deck || yard(x, u)), L = alliesOf(u).filter((x) => x !== u && near1(x)).sort((x, y) => pow(y) - pow(x) || b.units.indexOf(x) - b.units.indexOf(y)), T = L.length ? L : [u];
      ["beam", "boost", "smoke", "field", "purify", "heal"].forEach((id, i) => { const x = T[i % T.length]; if (x !== u) on("orb", { a: u, b: x, spr: "g_" + id }); after(.4 + i * .12, () => { const y = x.alive ? x : alliesOf(u).find((z) => near1(z) && z.alive); if (y) take(y, { id, m: c.m, by: u, x: y.x, y: y.y }); }); });
    },
    /* 機械師：召喚血紅戰甲機器人，自己也穿上戰甲；冷卻中放招不會再召喚，也不會重新計時 */
    armor(u, v) { if (u.armT > b.time) return; const sec = v * R; u.armT = b.time + CFG.armor.cd; if (addSt(u, "armor", v, { src: u })) pets.call(u, "redmech", sec); },
    mate(u, v, o, c) { const x = mate(u, c.at, o.low); if (x) { on("buff", { L: [x], k: v === "guarded" ? "shield" : "buff", u, st: v }); addSt(x, v, o.r, { v: o.v, src: u, m: c.m }); } },
  };
  const op = (u, k, v, o, c) => { const { m } = c; OP[k]?.(u, v, o, { ...c, m, ctx: { ...c.ctx, m } }); };
  function lag(e) { if (e.man) { addSt(e, "slow", .3, { src: null }); return; } if (!e.act) e.rest = Math.max(e.rest || 0, 0) + CFG.control * (e.boss ? CFG.bossControl : 1); say(e, "慢了一步", "#a8d8f0"); }

  /* ---------- 受傷前 ---------- */
  /* x 替別人承受 v；自己的減傷照算，不會因此倒下 */
  function soak(x, v, less = 0, block) {
    for (const t of x.tal) { if (t[0] === "in" && !t[2]) v *= t[1]; if (block && t[0] === "blk" && luck(x, t)) { v *= 1 - t[2]; say(x, "格擋", "#9cf"); } }
    if (x.st.dr) v *= 1 - (x.st.dr.v ?? .3); if (x.st.armor) v *= 1 - CFG.armor.dr; if (x.st.solid) less += x.d.magic * x.st.solid.v; if (x.st.invinc || x.st.ghoul) v = 0; v = Math.max(0, v - less);
    if (x.pup > 0) { const s = Math.min(x.pup, v); x.pup -= s; v -= s; } if (x.sh > 0) { const s = Math.min(x.sh, v); x.sh -= s; v -= s; }
    const h = x.hp; x.hp = Math.max(1, Math.round(x.hp - v)); api.note(x, "taken", h - x.hp); api.note(x, "cover", h - x.hp); if (!(x.sayT > b.time)) { x.sayT = b.time + .6; say(x, "代擋 " + Math.round(h - x.hp), "#9eeaff"); }
  }
  /* 回傳剩下要由 u 承受的傷害，0 就是完全擋掉 */
  function guard(src, u, a, o) {
    if (!src || src === u || src.side === u.side) return a; const full = a;
    const far = (x) => flat && (o.ig || x.safe !== u.safe || x.side1 !== u.side1), L = alliesOf(u);
    if (!o.fixed) for (const t of u.tal) if (t[0] === "bell" && pay(u, "bellT", t[2], t[3])) { const v = a; tell(u, "bell"); api.ring(u); say(u, "金鐘罩", "#ffd54a"); after(.05, () => { if (src.alive) hit(u, src, v, { fixed: 1 }); }); a = Math.max(0, a - u.d.magic * t[1]); }
    if (u.st.solid) a = Math.max(0, a - u.d.magic * u.st.solid.v);
    const w = L.find((x) => x.wall > 0 && !far(x)); if (w) { w.wall -= a; say(w, "城牆 -" + Math.round(a), "#aaccff"); api.note(w, "cover", a); if (w.wall <= 0) { w.wall = 0; w.pup = w.mh * dollOf(w) * .5; say(w, "城牆碎了，變回操偶", "#aaccff", 1); } return 0; }
    const g = u.st.guarded?.src; if (g?.alive && g !== u && !far(g) && g.hp > 1) { soak(g, a); return 0; }
    const n = !u.st.nio && L.find((x) => x !== u && x.st.nio && x.hp > 1 && !far(x)); if (n) { soak(n, a); return 0; }
    if (o.single) for (const x of L) if (x !== u && !stopped(x) && !x.st.magic && x.hp > x.mh * .15 && !far(x)) for (const t of x.tal) if (t[0] === "cover" && a > 0 && luck(x, t)) { soak(x, a * t[2], t[3] ? x.d.magic * t[3] : 0, t[4]); a *= 1 - t[2]; }
    if (u.hard > 0 && a > 0) { const s = Math.min(u.hard, a); u.hard -= s; a -= s; say(u, "傀儡 -" + Math.round(s), "#c8b8ff"); }
    if (u.pup > 0 && a > 0) { const s = Math.min(u.pup, a); u.pup -= s; a -= s; say(u, "操偶 -" + Math.round(s), "#c8b8ff"); if (u.pup <= 0) { u.pup = 0; say(u, "操偶壞掉了！", "#ff9a7a", 1); } }
    return a < full && a < .5 ? 0 : a;
  }
  const hasDoll = (u) => (u.tal0 || u.tal).some(([k]) => k === "doll");
  const dollOf = (u) => u.tal.find((t) => t[0] === "doll")?.[1] || (u.tal0 || []).find((t) => t[0] === "doll")?.[1] || 1.5;
  /* 被治療、放爆發：操偶修好 */
  function mend(u, v) { if (u.pup === 0 && hasDoll(u)) { u.pup = Math.min(u.mh * dollOf(u), Math.max(1, v)); say(u, "操偶修好了", "#c8b8ff", 1); } }

  /* ---------- 受傷後、打中後 ---------- */
  function hurt(src, u, a, o) {
    if (o.dot || !u.alive) return;
    if (u.happy && chance(.3)) u.happy--; if (u.st.sad && chance(.3) && --u.st.sad.n <= 0) delete u.st.sad;
    const V = u.st.overload; if (V?.src) { V.src.load = (V.src.load || 0) + a; heal(u, a * .5, { quiet: 1, by: V.src }); }
    const G = u.st.aegis; if (G?.src && !(u.aegT > b.time) && u.hp > 0) { u.aegT = b.time + 1.5; after(.2, () => heal(u, G.src.d.heal * G.v * CFG.healMul, { by: G.src })); }
    if (u.hp > 0) for (const t of u.tal) if (t[0] === "breeze" && !(u.breT > b.time)) { u.breT = b.time + R; tell(u, "breeze"); after(.1, () => heal(u, u.mh * t[1], { by: u })); }
    if (src?.alive && src.side !== u.side && !o.fixed) for (const x of alliesOf(u)) for (const t of x.tal) if (t[0] === "avenge" && !stopped(x) && pay(x, "aveT", t[2], t[3])) { tell(x, "avenge"); say(x, "鑑往知來", "#ffe9a8", 1); after(.15, () => { if (src.alive && x.alive) { on("strike", { u: x, t: src, el: x.el, wide: 0 }); hit(x, src, x.d.magic * t[1] * CFG.skillMul, { type: "m", skill: 1, fixed: 1, el: x.el }); } }); }
  }
  const once = (u, k, gap = 1) => (u[k] > b.time ? false : (u[k] = b.time + gap, true));
  function dealt(src, u, a, o) {
    if (o.dot || src.side === u.side) return;
    if (src.st.ghoul && !src.st.ghoul.src) { const l = low(src).filter((x) => x !== src)[0] || null; if (l) heal(l, a, { quiet: 1, by: src }); }
    for (const t of src.tal) {
      if (t[0] === "drain" && t[2] && src.alive) tell(src, "drain"), heal(src, a * t[1], { quiet: 1, by: src });
      if (t[0] === "sip" && luck(src, t) && once(src, "sipT")) gainMp(src, share(src, CFG.mpBack.astro));
      if (t[0] === "skillHit" && o.skill && u.alive && luck(src, t)) putSt(u, t[2], src);
      if (o.fixed) continue;
      if (t[0] === "extra" && !(src.exT > b.time)) { src.exT = b.time + .3; if (src.exOff) src.exOff = 0; else if (luck(src, t)) { src.exOff = 1; say(src, "連斬！再行動", "#8fd6ff", 1); if (o.skill) for (const k of o.slot === "burst" ? ["active1", "active2"] : [o.slot]) { if (src.cd[k] < 9999) src.cd[k] = 0; } else src.atkT = 0; } }
      if (t[0] === "onLag" && !o.skill && u.alive && luck(src, t)) lag(u);
    }
    if (!o.skill && !o.fixed) {
      if (src.st.atkmp && once(src, "amT")) say(src, "MP +" + gainMp(src, share(src.st.atkmp.src || src, CFG.mpBack.astro)), "#8fc8ff");
      if (src.st.twin) { const e = pickOne(near(src.x, src.y, src.kind === "melee" ? 150 : 460, foesOf(src))); if (e) after(.18, () => hit(src, e, o.raw, { type: o.type, fixed: 1 })); }
    }
    if (o.skill && !o.duo && o.slot !== "burst") sing(src, () => { if (u.alive) hit(src.st.duet?.src || src, u, a * .5, { skill: 1, fixed: 1, duo: 1, el: "" }); });
  }
  /* 同台演出：跟唱，每 10 秒最多 6 下 */
  function sing(u, f) { const D = u?.st.duet; if (!D?.src?.alive) return; if (!(D.t0 > b.time - R)) { D.t0 = b.time; D.c = 0; } if (D.c >= 6) return; D.c++; after(.12, () => { if (u.st.duet) { say(D.src, "🎵", "#ff9ad8"); f(D.src); } }); }

  /* ---------- 時機 ---------- */
  const falls = {}; let cur = null, old = null, snapT = 0;
  function fell(u) { if (u.man) falls[u.side] = (falls[u.side] || 0) + 1; u.pup = u.wall = u.hard = u.happy = u.load = 0; if ((u.tal0 || u.tal).some(([k]) => k === "grow")) u.stack = u.grown2 = 0; }
  /* 站起來時：崛起鬥志（一場一次） */
  function risen(u) { for (const t of u.tal0 || u.tal) if (t[0] === "rise" && !u.risen) { u.risen = 1; tell(u, "rise"); const v = t[1], d = u.d; u.d = { ...d, melee: d.melee + v, ranged: d.ranged + v, magic: d.magic + v, heal: d.heal + v }; u.mh += v; u.hp += v; u.mv *= 1 + v / 100; say(u, "崛起鬥志！", "#ffd54a", 1); } }
  /* 死靈（死靈法師的天賦）：致命傷時化身，一場一次 */
  function undying(u) { for (const t of u.tal) if (t[0] === "ghoul" && !u.ghosted) { u.ghosted = 1; tell(u, "ghoul"); u.st = { ghoul: { t: t[1] * R, len: t[1] * R, v: 1, m: 1, n: 1 } }; say(u, "👻 化身死靈！", "#aaccff", 1); on("revive", { u }); return true; } return false; }
  const wraith = (u) => !!u.st.ghoul && !u.st.ghoul.src, walled = (u) => b.units.some((x) => x.wall > 0 && x.side === u.side && yard(x, u));
  function begin() {
    old = cur = null; snapT = 0;
    for (const u of b.units) if (u.man && u.alive) { for (const t of u.tal) { if (t[0] === "open" && live(api.other(u)).length) run(u, t[1], { quiet: 1, el: u.el }), tell(u, "open"); if (t[0] === "doll") u.pup = u.mh * t[1]; } }
  }
  /* 警長：敵人要出招前鳴槍；回傳 true 表示他放棄這一招 */
  function scared(e) { for (const x of live(e.side === "p" ? "e" : "p")) if (x.man && !stopped(x) && yard(x, e)) for (const t of x.tal) if (t[0] === "warn" && pay(x, "warnT", t[2], t[3])) { tell(x, "warn"); on("mark", { x: e.x, y: e.y, r: 50, col: "#ffe27a", snd: "gun" }); if (chance(t[1])) { say(e, "🔫 嚇得放棄了", "#ffe27a", 1); return true; } say(e, "🔫 沒嚇到", "#cccccc"); } return false; }
  function tick() {
    gears();
    if (b.time >= snapT) { snapT = b.time + R; old = cur; cur = b.crowd && !flat ? null : new Map(b.units.filter((x) => x.man || x.alive).map((x) => [x, { hp: x.hp, mp: x.mp, sh: x.sh, alive: x.alive, st: Object.fromEntries(Object.entries(x.st).map(([k, s]) => [k, { ...s }])) }])); }
    for (const u of b.units) {
      if (u.pup === undefined && u.man) u.pup = hasDoll(u) ? u.mh * dollOf(u) : null;   // 練功場沒有開場，直接給操偶
      if (u.load && !b.units.some((x) => x.st.overload?.src === u)) { const L = u.alive ? near(u.x, u.y, 460, foesOf(u)) : [], v = u.load; u.load = 0; if (L.length) { say(u, "⚙️ 負荷釋放！", "#aaaaff", 1); on("area", { x: u.x, y: u.y, r: 300, el: u.el, side: u.side }); L.forEach((e) => exact(u, e, v / L.length, "burst")); } }
    }
  }
  /* 狀態時間到：死靈倒下 */
  const expired = (u, k, s) => { if (k === "ghoul" && b.drill) u.hp = u.mh; else if (k === "ghoul") { say(u, "👻 散去…", "#aaaacc", 1); kill(u, null); } };
  return b.orig = { risen, undying, wraith, walled, op, ready, guard, hurt, dealt, begin, tick, expired, fell, spark, wantMake, wantGear, scared, mend, sing, pay, OPS };
}
