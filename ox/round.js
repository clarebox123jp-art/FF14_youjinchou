/* OX 猜猜樂的一題（不碰資料庫和畫面，node 也能跑）。每台電腦用同樣的種子和按鍵各自算，結果一定一樣；每一題重新開始，就算哪台電腦算歪了，下一題也會自己對齊。
   流程 ph：read 看題目 → count 倒數 → wait 柵欄升起、等主持人那台公布答案 → show 答對的地板發亮 → fight 答錯的那邊打小怪和 BOSS → rest 收場 → done
   站在哪一邊只看 x 在中線的左邊（O）還是右邊（X），沒有模糊地帶。四選一（cfg.o 有四個選項）再用 y 分上下，成為 A、B、C、D 四區，柵欄是十字形，答錯的三區各打各的怪。這裡不可以用 Math.random 和內建的 sin、atan2（用 battle/dmath.js） */
import { createBattle } from "../battle/engine.js";
import { DMath as Math } from "../battle/dmath.js";
import { FOES } from "../battle/data/foes.js";
import { decode, seatNo, valid, ART } from "./wire.js";

export const PER = 4, DT = 1 / 60, MID = 696, FENCE = [672, 720], ZONE = { O: [96, 300, 564, 360], X: [732, 300, 564, 360] };
export const MIDY = 480, FENCEY = [470, 490], QUAD = { A: [96, 300, 564, 168], B: [732, 300, 564, 168], C: [96, 492, 564, 168], D: [732, 492, 564, 168] };
export const zonesOf = (cfg) => (cfg.o ? QUAD : ZONE), zoneAt = (cfg, x, y) => (cfg.o ? (y < MIDY ? (x < MID ? "A" : "B") : x < MID ? "C" : "D") : x < MID ? "O" : "X");
export const T = { count: 10, show: 2.6, fight: 45, party: 8, rest: 3, back: 10 };      // 倒數（使用者指定 10 秒）、公布、打鬥上限、全對時的福袋雨、收場、倒下多久自己站起來
/* 得分（使用者只指定答對加分，數字由 Claude 訂） */
export const PT = { right: 10, streak: 2, top: 10, clear: 3, bag: 1 };
export const points = (r, streak) => (r.ok ? PT.right + Math.min(PT.top, PT.streak * (streak - 1)) : r.clear ? PT.clear : 0) + r.bags * PT.bag;
/* 打怪的規則（使用者 2026-12-28 指定）：怪物每下固定扣 1 HP；小怪依強弱 20～50 HP；玩家被打到每下扣 20%，五下倒下；可以急救或用技能復活；
   每答對一題得到 1 層免倒下，快倒下時用掉 1 層。BOSS 的 HP、急救 3 秒恢復四成、10 秒沒人救就自己站起來由 Claude 訂 */
export const HP = { bat: 20, slime: 22, hornet: 25, fairy: 28, goblin: 30, mole: 34, shroom: 38, bamboo: 44, crab: 50 }, FLAT = .2, AID = { t: 3, hp: .4 };
/* BOSS 輪流：原本的兩隻，加上巨大版的小怪 */
const big = (code, n, h, x = {}) => ({ ...FOES[code], n, pic: code, hp: 460, h, rad: 34, boss: 1, heavy: 1, mv: Math.max(60, FOES[code].mv * .8), team: undefined, moves: [...FOES[code].moves, { k: "ring", w: 1, r: 110, wind: 1.1, mul: 1.3, jump: 1, cd: 2.6 }], ...x });
Object.assign(FOES, { ox_slime: big("slime", "鏡餅史萊姆王", 150), ox_stag: big("stag", "鍬形蟲大將軍", 165), ox_crab: big("crab", "鎧甲蟹大名", 150), ox_goblin: big("goblin", "討債哥布林王", 160), ox_shroom: big("shroom", "松茸蘑菇王", 160) });
export const BOSSES = ["ox_goblin", "ox_slime", "cat", "ox_crab", "ox_shroom", "tree", "ox_stag"], MOBS = ["goblin", "slime", "bat", "hornet", "mole", "bamboo", "shroom", "crab", "fairy"];
const random = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = globalThis.Math.imul(a ^ a >>> 15, 1 | a); t = t + globalThis.Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const readTime = (q, o) => (o ? globalThis.Math.min(12, 3.5 + (q.length + o.join("").length) / 14) : globalThis.Math.min(8, 2.5 + q.length / 14));

/* cfg：{ seed, no 第幾題（從 0）, map, q 題目文字, o 四選一的選項, lv, seats [{ bot, x, y, en 爆發能量, w 免倒下幾層 }], party 同順序的角色 } */
export function createRound(cfg, on = () => {}) {
  const rng = random(cfg.seed), own = random(cfg.seed ^ 0x5bd1e995), n0 = cfg.seats.length, read = readTime(cfg.q, cfg.o), Q = zonesOf(cfg), KEYS = Object.keys(Q);
  let mute = false, tick = 0, ph = "read", t = 0, ans = null, boss = null, packs = [], limit = 0, bagT = 0; let final = null; const marks = new Map(), want = {}, bags = [];
  const b = createBattle({ map: cfg.map, party: cfg.party, foeLv: cfg.lv || 5, rng, on: (k, d) => { if (!mute) on(k, d); }, crowd: { size: 1.15, foe: .62, at: cfg.seats.map((s) => [s.x, s.y]), flat: FLAT, aid: AID } });
  b.units = b.units.filter((u) => u.man); const men = b.units.slice(), say = (k, d = {}) => { if (!mute) on("ox", { k, ...d }); };
  b.waves = null; b.peace = true; b.skySaid = 1;
  men.forEach((u, i) => { const s = cfg.seats[i]; u.no = i; u.bot = !!s.bot; u.en = s.en || 0; u.ward = s.w || 0; b.drive(i, !u.bot); u.res = { ok: null, clear: false, bags: 0, falls: 0 }; u.was = true; u.face = 1; if (u.bot) plan(u); });
  /* 電腦隊友：選一邊，到最後幾秒有些人會改變主意 */
  function spotIn(z) { const [x, y, w, h] = Q[z]; return { x: x + 30 + own() * (w - 60), y: y + 30 + own() * (h - 60) }; }
  function plan(u) { u.pick = cfg.o ? KEYS[Math.floor(own() * 4)] : own() < .5 ? "O" : "X"; u.go = own() * 5; u.turn = own() < .22 ? T.count - 1.5 - own() * 3 : 99; u.goal = spotIn(u.pick); }
  const near = (p, q, r) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 < r * r;
  b.mind = (u) => {
    if (b.peace) {
      if (!u.bot || ph !== "read" && ph !== "count") return true;
      if (ph === "count" && t > u.turn) { u.turn = 99; u.pick = cfg.o ? KEYS[(KEYS.indexOf(u.pick) + 1 + Math.floor(own() * 3)) % 4] : u.pick === "O" ? "X" : "O"; u.goal = spotIn(u.pick); }
      return (ph === "read" ? t : t + read) < u.go || near(u, u.goal, 14) ? true : u.goal;
    }
    if (!u.safe) return null;
    let g = null; for (const o of bags) if (b.time >= o.land - .3 && (!g || (o.x - u.x) ** 2 + (o.y - u.y) ** 2 < (g.x - u.x) ** 2 + (g.y - u.y) ** 2)) g = o;
    return g || (u.kind === "melee" || !b.units.some((e) => e.side === "e" && e.alive) ? true : null);
  };

  const phase = (k) => { ph = k; t = 0; say("ph", { ph: k }); }, side = (u) => zoneAt(cfg, u.x, u.y);
  function shut() {      // 柵欄升起：站在中間的人往近的那邊推
    for (const u of men) { u.side1 = side(u); if (cfg.o) u.pen = u.side1; if (u.x > FENCE[0] - 8 && u.x < FENCE[1] + 8) u.x = u.x < MID ? FENCE[0] - 9 : FENCE[1] + 9; if (cfg.o && u.y > FENCEY[0] - 4 && u.y < FENCEY[1] + 4) u.y = u.y < MIDY ? FENCEY[0] - 5 : FENCEY[1] + 5; }
    b.fence = FENCE; if (cfg.o) b.fenceY = FENCEY; say("fence");
  }
  function show(a) {
    ans = a; for (const u of men) { u.res.ok = u.side1 === a; u.safe = u.res.ok; if (u.safe) u.ward++; }
    b.right = a; b.wrong = KEYS.filter((k) => k !== a); phase("show"); say("show", { a });
  }
  const foes = () => b.units.filter((u) => u.side === "e" && u.alive), bad = () => men.filter((u) => !u.res.ok);
  const inPen = (k) => foes().filter((u) => !cfg.o || u.pen === k.z);
  function put(k, c, x, y, hp) { const u = b.addFoe(c, x, y); if (cfg.o) u.pen = k.z; u.mh = u.hp = u.ox = hp; return u; }
  /* 小怪：一題用四種，從弱到強輪著出，總血量用到 hp 為止 */
  const kinds = [0, 1, 2, 3].map((i) => MOBS[(cfg.no * 2 + i) % MOBS.length]).sort((p, q) => HP[p] - HP[q]);
  function horde(k, hp) { k.wave++; k.t = t; for (let n = 0; n < 1 || n < k.most && hp > 10; n++) { const p = spotIn(k.z), c = k.n < 3 ? kinds[n % 2] : kinds[n % 4]; put(k, c, p.x, p.y, HP[c]).rest = 1 + own() * 1.5; hp -= HP[c]; } k.left = Math.ceil(inPen(k).length * .35); }
  function fight() {
    b.peace = false; const n = bad().length, safe = men.length - n; phase("fight"); limit = n ? T.fight : T.party;
    if (!n) { say("allok"); return; }
    /* 人越多，怪越多、也越耐打。四選一時有人的每一區各有一群 */
    packs = b.wrong.map((z) => ({ z, n: bad().filter((u) => u.side1 === z).length, wave: 0, t: 0, done: false })).filter((k) => k.n);
    for (const k of packs) { k.help = safe * k.n / n; k.most = packs.length > 1 ? 9 : 16; k.pow = HARD(k.n, k.help); horde(k, k.pow * 10); }
    say("wave", { wave: 1 });
  }
  function battle() {
    const n = bad().length;
    for (const [i, k] of packs.entries()) {
      if (k.done) continue; const F = inPen(k);
      if (k.wave === 1 && (F.length <= k.left || t > 13)) { if (k.pow * 6 < 20) k.wave = 2; else { horde(k, k.pow * 6); say("wave", { wave: 2, z: k.z }); } }
      else if (k.wave === 2 && (!F.length || t > 22)) { k.wave = 3; const z = Q[k.z], c = BOSSES[(cfg.no + i) % BOSSES.length]; k.boss = put(k, c, z[0] + z[2] / 2, z[1] + z[3] * (c === "tree" && !cfg.o ? .3 : .45), Math.max(12, Math.round(k.pow * 10))); k.boss.rest = 1.4; boss ||= k.boss; say("boss", { u: k.boss, z: k.z }); }
      else if (k.wave === 3 && !F.length) { k.done = true; for (const u of bad()) if (u.side1 === k.z) u.res.clear = true; say("clear", { z: k.z }); if (packs.every((q) => q.done)) return rest(); }
    }
    if (t >= limit) { if (n) say("timeup"); rest(); }
    /* 福袋落在答對的那一邊；全部答對時下得更多 */
    if (men.length > n && t < limit - 3 && (bagT -= DT) <= 0) { const k = men.length - n; bagT = Math.max(.35, (n ? 22 : 7) / (k + 2)); const p = spotIn(b.right); bags.push({ ...p, t0: b.time, land: b.time + .9, end: b.time + 7 }); }
    for (let i = bags.length; i--;) { const o = bags[i]; if (b.time >= o.end) { bags.splice(i, 1); continue; } if (b.time < o.land) continue; let w = null; for (const u of men) if (u.safe && u.alive && near(u, o, 26) && (!w || (u.x - o.x) ** 2 + (u.y - o.y) ** 2 < (w.x - o.x) ** 2 + (w.y - o.y) ** 2)) w = u; if (w) { w.res.bags++; bags.splice(i, 1); say("bag", { u: w, x: o.x, y: o.y }); } }
  }
  function rest() {
    b.units = b.units.filter((u) => u.man || !u.alive); b.tele = []; b.zones = []; b.proj = b.proj.filter((p) => p.src.man); bags.length = 0; b.peace = true;
    for (const u of men) { if (!u.alive) b.revive(u, .5); u.hp = u.mh; u.safe = true; u.chg = null; } phase("rest");
  }
  /* 誰都不能過柵欄（有些招式會瞬間移動） */
  function wall() {
    if (!b.fence) return;
    for (const u of b.units) {
      if (!u.man && !u.ox) u.mh = u.hp = u.ox = 20;
      if (cfg.o && !u.pen) { u.pen = zoneAt(cfg, u.x, u.y); if (!packs.some((k) => k.z === u.pen)) u.pen = packs[0]?.z || b.wrong?.[0] || u.pen; }      // 半路叫出來的怪
      const k = u.man ? u.side1 : cfg.o ? u.pen : b.wrong[0], L = k === "O" || k === "A" || k === "C"; if (L ? u.x > FENCE[0] : u.x < FENCE[1]) { u.x = L ? FENCE[0] - 1 : FENCE[1] + 1; u.dash = null; }
      if (cfg.o) { const up = k === "A" || k === "B"; if (up ? u.y > FENCEY[0] : u.y < FENCEY[1]) { u.y = up ? FENCEY[0] - 1 : FENCEY[1] + 1; u.dash = null; } }
    }
    for (const u of men) { if (u.alive !== u.was) { u.was = u.alive; if (!u.alive) u.res.falls++; } if (!u.alive && b.time - u.deadT > T.back) b.revive(u, .5); } }

  function press(u, key) { if (u.ai || b.act(u, key)) return; if (!ART.includes(key)) want[u.no] = { key, t: .25 }; else if (u.act || u.hurt > .1) want[u.no] = { key, t: .4 }; }
  function readFrame(f) {
    for (const s of f.split(";")) {
      const c = s[0]; if (c === "!") { if (ph === "wait" && KEYS.includes(s[1])) show(s[1]); continue; }
      if (c === "-" || c === "+") { const u = men[seatNo(s[1])]; if (u && !u.bot) { b.drive(u.no, c === "+"); delete want[u.no]; } continue; }
      const u = men[seatNo(c)], v = s.slice(1); if (!u || u.ai || !valid(v)) continue; const d = decode(v); Object.assign(u.input, { x: d.x, y: d.y, guard: d.guard, atk: d.atk, hold: d.hold, aim: d.aim }); for (const k of d.keys) press(u, k);
    }
  }
  function hash() { const f = new Float64Array(2), v = new Uint32Array(f.buffer); let h = 2166136261; for (const u of b.units) { f[0] = u.x + u.y * 1024; f[1] = u.hp + (u.mp || 0) * 4096; for (const x of v) h = globalThis.Math.imul(h ^ x, 16777619); } return (h >>> 0).toString(36); }
  return {
    b, men, bags, marks, get tick() { return tick; }, get ph() { return ph; }, get t() { return t; }, get ans() { return ans; }, get boss() { return boss; }, get packs() { return packs; }, Q, side, get mute() { return mute; }, set mute(v) { mute = v; },
    /* 這一段還剩幾秒 */
    get left() { return ph === "read" ? read - t : ph === "count" ? T.count - t : ph === "fight" ? limit - t : 0; }, read,
    step(f) {
      if (f) readFrame(f); t += DT; tick++;
      for (const k in want) { const w = want[k], u = men[k]; if (u.ai || b.act(u, w.key) || (w.t -= DT) <= 0) delete want[k]; }
      b.step(DT); wall();
      if (ph === "read" && t >= read) phase("count"); else if (ph === "count" && t >= T.count) { shut(); phase("wait"); } else if (ph === "show" && t >= T.show) fight(); else if (ph === "fight") battle(); else if (ph === "rest" && t >= T.rest) { b.fence = b.fenceY = null; for (const u of men) u.pen = null; final = result(); phase("done"); }     // 收場以後還能自由走動，等下一題
      if (tick % 240 === 0) { marks.set(tick, hash()); marks.delete(tick - 240 * 10); }
    },
    /* 每個人這一題的成績 */
    get final() { return final; }, result,
  };
  function result() { return men.map((u) => ({ ...u.res, dmg: Math.round(u.log.dmg), heal: Math.round(u.log.heal + u.log.hot + u.log.shield + u.log.rev), taken: Math.round(u.log.taken), ctl: Math.round(u.log.ctl * 10) / 10, x: Math.round(u.x), y: Math.round(u.y), en: Math.round(u.en * 10) / 10, w: u.ward })); }
}
/* 大家一秒大約打中幾下（人多時範圍招式打得到的怪也多；答對的人隔著柵欄也能幫忙），用 tests/sim.mjs 量的。第一波小怪是 10 秒份、第二波 6 秒份（不到一隻就不出）、BOSS 10 秒份 */
export const HARD = (n, safe) => n * (1 + .5 * Math.min(1, n / 12)) + Math.min(safe, n * 2) * .25;
