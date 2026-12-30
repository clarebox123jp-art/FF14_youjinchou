/* OX 猜猜樂的一題（不碰資料庫和畫面，node 也能跑）。每台電腦用同樣的種子和按鍵各自算，結果一定一樣；每一題重新開始，就算哪台電腦算歪了，下一題也會自己對齊。
   流程 ph：read 看題目 → count 倒數 → wait 柵欄升起、等主持人那台公布答案 → show 答對的地板發亮 → fight 答錯的那邊打小怪和 BOSS → rest 收場 → done
   站在哪一邊只看 x 在中線的左邊（O）還是右邊（X），沒有模糊地帶。四選一（cfg.o 有四個選項）再用 y 分上下，成為 A、B、C、D 四區，柵欄是十字形，答錯的三區各打各的怪。這裡不可以用 Math.random 和內建的 sin、atan2（用 battle/dmath.js） */
import { createBattle } from "../battle/engine.js";
import { DMath as Math } from "../battle/dmath.js";
import { CFG } from "../battle/config.js";
import { FOES } from "../battle/data/foes.js";
import { index, perf } from "./norm.js";
import { createMech } from "./mech.js";
import { PARTS } from "../battle/data/dragons.js";
import { decode, seatNo, valid, ART } from "./wire.js";
import { createWar } from "./war.js";

export const PER = 4, DT = 1 / 60, MID = 696, FENCE = [672, 720], ZONE = { O: [96, 300, 564, 360], X: [732, 300, 564, 360] };
export const MIDY = 480, FENCEY = [470, 490], QUAD = { A: [96, 300, 564, 168], B: [732, 300, 564, 168], C: [96, 492, 564, 168], D: [732, 492, 564, 168] };
export const zonesOf = (cfg) => (cfg.o ? QUAD : ZONE), zoneAt = (cfg, x, y) => (cfg.o ? (y < MIDY ? (x < MID ? "A" : "B") : x < MID ? "C" : "D") : x < MID ? "O" : "X");
export const T = { count: 10, show: 2.6, fight: 60, party: 8, rest: 3, back: 10 };      // 倒數（使用者指定 10 秒）、公布、打鬥上限、全對時的福袋雨、收場、倒下多久自己站起來
/* 活動分（使用者 2026-12-28 選定的表）：答對 10、撿寶一題最多 5、打倒龍王全區 4、個人表現 0～3。答錯最多 7 分，一定比答對少 */
export const PT = { right: 10, clear: 4 };
/* ★ 福袋怎麼掉（使用者 2026-12-29：「每3秒掉3個(在地上不會消失直到下一題開始沒撿的會消失)，掉落最多持續60秒，或對面龍王戰提早打完就提早停止掉落」）：全場合計，every 秒掉 n 個，最多 max 個。
   全部答對的那一題沒有龍王戰，改成 T.party 秒內下完 rain 個（Claude 訂） */
export const DROP = { every: 3, n: 3, max: 60, rain: 30 };
/* ★ 福袋獎金（使用者 2026-12-29：「福袋改成額外獎金 而非加分」）：一個福袋、一個元寶各多少 gil（使用者選定 1,000 和 3,000，不設每人上限）。改金額改這一行和 ox/index.html 的說明；暖身場不計（cfg.luck） */
export const LUCK = { bag: 1000, gold: 3000 };
export const points = (r) => (r.ok ? PT.right : (r.clear ? PT.clear : 0) + (r.perf || 0));
/* 打龍王的規則（使用者 2026-12-28 指定）：答錯區只出龍王，HP＝那一區的人數 × 50；玩家打中一下是 1 × 招式倍率，四捨五入（最少 1）；
   龍王打到玩家每下扣 50%（使用者 2026-12-28 21:29 從 20% 改），站錯機制即死（鋼鐵、月環是扣 50% HP 加一層易傷）；可以急救或用技能復活；每答對一題得到 1 層免倒下，快倒下時用掉 1 層。
   防禦、迴避、耐力、自動恢復、減傷、代擋、急救、光球都和幻想副本挑戰一樣（使用者 2026-12-28 21:29）。倒下太久自己站起來由 Claude 訂，效果和被急救一樣（HP 10%、虛弱） */
/* 主辦人（seats 的 mc）：站在舞台上，不答題、不計分、龍王打不到；能量永遠是滿的，極限爆發補到全場、救起所有人（使用者指定，只有登記過的小克瑞爾） */
export const DECK = [396, 216, 996, 256];
export const PER_MAN = 50, FLAT = .5;
/* ★ 易傷：每層受傷多幾成、幾秒、最多幾層（每層 25% 是使用者指定，秒數和上限 Claude 訂） */
export const VULN = { v: .25, t: 20, most: 4 };
/* ★ 龍王身形放大幾倍（使用者 2026-12-29 19:03：「龍王尺寸放大至150%」）。打得到牠的範圍（rad）跟著身體變大，牠的招式範圍和傷害不變 */
/* 試玩練習生的遲鈍程度：反應 lag～lag+more 秒、看得到多遠、發呆和走錯方向的機率 */
export const DULL = { lag: .5, more: 1, see: 420, idle: .12, stray: .12 };
export const BIG = 1.5;
export const LORDS = ["dk_fire", "dk_water", "dk_grass", "dk_thunder", "dk_earth", "dk_light", "dk_dark", "dk_star"].filter((k) => FOES[k]);
const random = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = globalThis.Math.imul(a ^ a >>> 15, 1 | a); t = t + globalThis.Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const readTime = (q, o) => (o ? globalThis.Math.min(12, 3.5 + (q.length + o.join("").length) / 14) : globalThis.Math.min(8, 2.5 + q.length / 14));

/* 加賽（cfg.tie 是同分的人的代號）只比答對答錯，公布答案後直接收場，不打龍王也不掉福袋。
   cfg：{ seed, no 第幾題（從 0）, map, q 題目文字, o 四選一的選項, lv, seats [{ bot, x, y, en 爆發能量, w 免倒下幾層 }], party 同順序的角色 } */
export function createRound(cfg, on = () => {}) {
  if (cfg.trial) cfg = { ...cfg, seats: cfg.seats.map((s, i) => ({ ...s, x: 150 + i % 8 * 62, y: 350 + (i >> 3) * 60 % 270 })) };      // 爭奪戰試玩：不答題，大家都站在 ○ 這邊
  const rng = random(cfg.seed), own = random(cfg.seed ^ 0x5bd1e995), n0 = cfg.seats.length, read = cfg.trial ? 4 : readTime(cfg.q, cfg.o), Q = zonesOf(cfg), KEYS = Object.keys(Q);
  let mute = false, tick = 0, ph = "read", t = 0, ans = null, boss = null, packs = [], limit = 0, bagT = 0, fell = 0; let final = null; const marks = new Map(), want = {}, bags = [];
  const b = createBattle({ map: cfg.map, party: cfg.party, foeLv: cfg.lv || 5, rng, on: (k, d) => { if (!mute) on(k, d); }, crowd: { size: 1.15, foe: .62, at: cfg.seats.map((s) => [s.x, s.y]), flat: FLAT } });
  b.units = b.units.filter((u) => u.man); const men = b.units.slice(), say = (k, d = {}) => { if (!mute) on("ox", { k, ...d }); };
  b.waves = null; b.peace = true; b.skySaid = 1;
  men.forEach((u, i) => { const s = cfg.seats[i]; u.no = i; u.bot = !!s.bot; u.en = s.en || 0; u.ward = s.w || 0; b.drive(i, !u.bot); u.res = { ok: null, clear: false, bags: 0, falls: 0, slain: 0 }; u.was = true; u.face = 1; if (s.mc) { u.deck = DECK; u.safe = true; u.side1 = u.pen = "M"; u.face = 0; u.x = Math.max(DECK[0] + 8, Math.min(DECK[2] - 8, s.x)); u.y = Math.max(DECK[1] + 4, Math.min(DECK[3] - 4, s.y)); } if (u.bot) plan(u); });
  const play = men.filter((u) => !u.deck), mc = men.find((u) => u.deck);
  /* 電腦隊友：選一邊，到最後幾秒有些人會改變主意 */
  function spotIn(z) { const [x, y, w, h] = Q[z]; return { x: x + 30 + own() * (w - 60), y: y + 30 + own() * (h - 60) }; }
  function plan(u) { u.pick = cfg.o ? KEYS[Math.floor(own() * 4)] : own() < .5 ? "O" : "X"; u.go = own() * 5; u.turn = own() < .22 ? T.count - 1.5 - own() * 3 : 99; u.goal = spotIn(u.pick); }
  const near = (p, q, r) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 < r * r;
  const goodies = (u) => u.res.ok && !u.deck && u.alive && ["fight", "rest", "done"].includes(ph), war = cfg.war && !cfg.tie ? createWar({ b, men: play, spot: () => spotIn(ans), own, bags, slow: !!cfg.slow, on: goodies, say: (e, d) => say("war", { e, ...d }) }) : null;
  /* 接福袋：一個福袋最多兩個電腦去搶，其他的在自己那一區散開走動 */
  function grab(u) {
    if (cfg.slow) return dawdle(u);
    const w = war?.goal(u); if (w) return w;
    let g = null, gd = 1e9; for (const o of bags) { if (b.time < o.land - .6) continue; const d = (o.x - u.x) ** 2 + (o.y - u.y) ** 2; if (d >= gd) continue; let n = 0; for (const p of play) if (p !== u && p.safe && p.alive && (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < d && ++n > 1) break; if (n < 2) { g = o; gd = d; } }
    return g;
  }
  /* 試玩的練習生像真人一樣遲鈍（使用者 2026-12-29）：福袋落地後才看到，每人反應快慢不同；從附近幾個裡隨便挑，不一定挑最近的；
     被別人撿走會愣一下，有時發呆、有時走錯方向。傳回 true 是站著不動。正式賽不會走這裡 */
  function dawdle(u) {
    const S = u.dull || (u.dull = { lag: DULL.lag + own() * DULL.more, at: b.time + own() * 2.5, go: null, end: 0 }), w = u.war;
    if (w?.bomb) return b.time < w.got + S.lag ? true : war.goal(u) || true;
    if (S.go) { if (b.time < S.at) return true; if (b.time < S.end && !near(u, S.go, 14) && (S.go.idle || bags.includes(S.go) || war?.orbs.includes(S.go))) return S.go; S.go = null; S.at = b.time + S.lag * (.4 + own() * .8); }
    if (b.time < S.at) return true;
    const r = own(); if (r < DULL.idle) { S.at = b.time + 1 + own() * 2; return true; }
    if (r < DULL.idle + DULL.stray) { S.go = { ...spotIn(ans), idle: 1 }; S.end = b.time + .8 + own() * 1.2; return S.go; }
    const L = [...bags, ...(war?.orbs || []).filter((o) => o.k !== "bomb" && !w.have[o.k])].filter((o) => b.time > o.land + S.lag * .5 && near(u, o, DULL.see)).map((o) => ({ o, d: (o.x - u.x) ** 2 + (o.y - u.y) ** 2 })).sort((p, q) => p.d - q.d).slice(0, 4);
    if (!L.length) { S.go = { ...spotIn(ans), idle: 1 }; S.end = b.time + .6 + own(); return S.go; }
    S.go = L[Math.floor(own() * L.length)].o; S.at = b.time + S.lag * (.3 + own() * .5); S.end = S.at + 4; return true;
  }
  b.mind = (u) => {
    if (u.deck) return true;
    if (b.peace) {
      if (ph === "rest" || ph === "done") return u.bot && u.res.ok && grab(u) || true;
      if (!u.bot || ph !== "read" && ph !== "count") return true;
      if (ph === "count" && t > u.turn) { u.turn = 99; u.pick = cfg.o ? KEYS[(KEYS.indexOf(u.pick) + 1 + Math.floor(own() * 3)) % 4] : u.pick === "O" ? "X" : "O"; u.goal = spotIn(u.pick); }
      return (ph === "read" ? t : t + read) < u.go || near(u, u.goal, 14) ? true : u.goal;
    }
    if (!u.safe) return packs.find((k) => k.z === u.side1)?.mech?.goal(u) || null;
    const g = grab(u); if (g) return g;
    if (side(u) !== side(u.goal || (u.goal = spotIn(ans))) || near(u, u.goal, 14) && own() < .02) u.goal = spotIn(ans);
    return near(u, u.goal, 14) ? true : u.goal;
  };

  const phase = (k) => { ph = k; t = 0; say("ph", { ph: k }); }, side = (u) => zoneAt(cfg, u.x, u.y);
  function shut() {      // 柵欄升起：站在中間的人往近的那邊推
    for (const u of play) { u.side1 = side(u); if (cfg.o) u.pen = u.side1; if (u.x > FENCE[0] - 8 && u.x < FENCE[1] + 8) u.x = u.x < MID ? FENCE[0] - 9 : FENCE[1] + 9; if (cfg.o && u.y > FENCEY[0] - 4 && u.y < FENCEY[1] + 4) u.y = u.y < MIDY ? FENCEY[0] - 5 : FENCEY[1] + 5; }
    b.fence = FENCE; if (cfg.o) b.fenceY = FENCEY; say("fence");
  }
  function show(a) {
    ans = a; for (const u of play) { u.res.ok = u.side1 === a; u.safe = u.res.ok; if (u.safe) u.ward++; }
    b.right = a; b.wrong = KEYS.filter((k) => k !== a); phase("show"); say("show", { a });
  }
  const foes = () => b.units.filter((u) => u.side === "e" && u.alive), bad = () => play.filter((u) => !u.res.ok);
  const inPen = (k) => foes().filter((u) => !cfg.o || u.pen === k.z);
  /* 每個有人的答錯區各來一隻龍王，照題號輪流 */
  function call(k, i) {
    const [x, y, w, h] = Q[k.z], c = LORDS[(cfg.no + i) % LORDS.length], u = b.addFoe(c, x + w / 2, y + h * .5); if (cfg.o) u.pen = k.z; u.h *= BIG; u.rad *= BIG; u.mh = u.hp = u.ox = k.n * PER_MAN; u.rest = 1.6; k.boss = u; boss ||= u;
    u.dk = { en: 0, half: false, adds: 1, cd: { flight: b.time + 14, grab: b.time + 8 }, parts: PARTS.map(([p, n, px, py, seal, sn]) => ({ k: p, n, x: px, y: py, seal, sn, mh: u.mh * .12, hp: u.mh * .12, br: false })) };      // adds：不叫小怪
    k.mech = createMech({ zone: Q[k.z], own, men: () => men.filter((u) => u.alive && !u.hidden && !u.held && u.side1 === k.z && !u.safe), boss: u, hit: (m) => slay(u, m), sear: (m) => sear(u, m), slap: (m) => b.hit(u, m, 1, { type: "m", skill: 1, fixed: 1, sure: 1, aim: 1 }), bust: (m, load) => bust(u, m, load), slide: (m, dx) => b.slide(m, dx, 0), say: (e, d) => say(e, { ...d, z: k.z }) }); say("boss", { u, z: k.z });
  }
  /* 站錯機制：即死。舉盾和翻滾擋不掉，免倒下、無敵和「不會倒下」的招式可以 */
  function slay(u, m) { if (!m.alive || m.st.invinc) return 0; m.guard = false; m.iv = 0; m.sh = 0; m.hp = Math.min(m.hp, 1); m.res.slain++; b.hit(u, m, 1, { type: "m", skill: 1, fixed: 1, sure: 1, aim: 1, ig: 1 }); return 1; }
  /* 鋼鐵、月環站錯：扣最大 HP 的 50%（易傷照乘），舉盾和翻滾擋不掉；再加一層易傷，每層受到的傷害 +25%，20 秒內沒再中就全部消失，最多 4 層，倒下或換題就清掉（使用者 2026-12-29 18:20，秒數和上限 Claude 訂） */
  function sear(u, m) { if (!m.alive || m.st.invinc) return 0; m.guard = false; m.iv = 0; const w = m.st.vuln, n = Math.min(VULN.most, (w ? w.n || 1 : 0) + 1); b.hit(u, m, m.mh * .5 * (1 + (w ? w.v ?? .25 : 0)), { type: "m", skill: 1, fixed: 1, sure: 1, aim: 1, ig: 1, just: 1 }); if (m.alive && !m.st.pure) m.st.vuln = { t: VULN.t, v: VULN.v * n, n, src: u }; return 1; }
  /* 死刑：很重的一下。翻滾躲不掉，坦克、防禦、減傷、護盾、無敵都有效。傳回有沒有撐住（倒下或用掉免倒下就是沒撐住） */
  function bust(u, m, load) { const w = m.ward; m.iv = 0; b.hit(u, m, 1, { type: "m", skill: 1, fixed: 1, sure: 1, aim: 1, load }); return m.alive && m.ward === w; }
  function fight() {
    b.peace = false; const n = bad().length; phase("fight"); limit = n || cfg.trial ? T.fight : T.party;
    if (!n) { if (!cfg.trial) say("allok"); return; }
    packs = b.wrong.map((z) => ({ z, n: bad().filter((u) => u.side1 === z).length, done: false })).filter((k) => k.n); packs.forEach(call); b.dropIn = packs.map((k) => ({ z: k.z, r: Q[k.z] }));
  }
  function battle() {
    const n = bad().length || +!!cfg.trial;
    for (const k of packs) {
      if (k.done) continue; k.mech.step(DT, limit - t);
      if (!k.boss.alive) { k.done = true; k.mech.stop(); for (const u of bad()) if (u.side1 === k.z) u.res.clear = true; say("clear", { z: k.z }); if (packs.every((q) => q.done)) return rest(); }
    }
    if (t >= limit) { if (n && !cfg.trial) say("timeup"); rest(); }
    /* 福袋落在答對的那一邊 */
    const most = n ? DROP.max : DROP.rain; if (play.length > bad().length && fell < most && ph === "fight" && (bagT -= DT) <= 0) { bagT += n ? DROP.every : (T.party - 1) / (most / DROP.n); for (let i = 0; i < DROP.n; i++, fell++) bags.push({ ...spotIn(b.right), gold: own() < .3 ? 1 : 0, land: b.time + .9 + i * .15 }); }
  }
  /* 撿福袋：答對的人才能撿。打完以後到下一題開始前，地上剩的還可以撿 */
  function gather() {
    for (let i = bags.length; i--;) { const o = bags[i]; if (b.time < o.land) continue; let w = null; for (const u of play) if (u.res.ok && u.alive && near(u, o, 26) && (!w || (u.x - o.x) ** 2 + (u.y - o.y) ** 2 < (w.x - o.x) ** 2 + (w.y - o.y) ** 2)) w = u; if (w) { if (cfg.luck) w.res.bags += o.gold ? LUCK.gold : LUCK.bag; bags.splice(i, 1); say("bag", { u: w, gold: o.gold, x: o.x, y: o.y }); } }
  }
  function rest() {
    for (const k of packs) k.mech?.stop();
    b.units = b.units.filter((u) => u.man || !u.alive); b.tele = []; b.zones = []; b.proj = b.proj.filter((p) => p.src.man); b.drops.length = 0; b.dropIn = []; b.peace = true;
    for (const u of men) u.wall = 0;      // 傀儡城牆還在就站不起來，打完先收掉
    for (const u of men) { if (!u.alive) b.revive(u, .5); u.hp = u.mh; u.safe = true; u.chg = null; } phase("rest");
  }
  /* 誰都不能過柵欄（有些招式會瞬間移動） */
  function wall() {
    if (!b.fence) return;
    for (const u of b.units) {
      if (u.deck) continue;
      if (cfg.o && !u.pen) { u.pen = zoneAt(cfg, u.x, u.y); if (!packs.some((k) => k.z === u.pen)) u.pen = packs[0]?.z || b.wrong?.[0] || u.pen; }      // 半路叫出來的怪
      const k = u.man ? u.side1 : cfg.o ? u.pen : b.wrong[0], L = k === "O" || k === "A" || k === "C"; if (L ? u.x > FENCE[0] : u.x < FENCE[1]) { u.x = L ? FENCE[0] - 1 : FENCE[1] + 1; u.dash = null; }
      if (cfg.o) { const up = k === "A" || k === "B"; if (up ? u.y > FENCEY[0] : u.y < FENCEY[1]) { u.y = up ? FENCEY[0] - 1 : FENCEY[1] + 1; u.dash = null; } }
    }
    for (const u of men) { if (u.alive !== u.was) { u.was = u.alive; if (!u.alive) u.res.falls++; } if (!u.alive && b.time - u.deadT > T.back) { b.revive(u, CFG.rescue.hp); if (u.alive) u.st.frail = { t: CFG.rescue.weak }; } } }

  const act = (u, k) => (war?.on(u) && (ART.includes(k) || k === "fast" || k === "shell") ? war.use(u, k) : b.act(u, k));      // 爭奪戰：撿福袋的人換成三招和道具
  function press(u, key) { if (u.ai || act(u, key)) return; if (!ART.includes(key)) want[u.no] = { key, t: .25 }; else if (u.act || u.hurt > .1) want[u.no] = { key, t: .4 }; }
  function readFrame(f) {
    for (const s of f.split(";")) {
      const c = s[0]; if (c === "!") { if (ph === "wait" && KEYS.includes(s[1])) show(s[1]); continue; }
      if (c === "-" || c === "+") { const u = men[seatNo(s[1])]; if (u && !u.bot) { b.drive(u.no, c === "+"); delete want[u.no]; } continue; }
      const u = men[seatNo(c)], v = s.slice(1); if (!u || u.ai || !valid(v)) continue; const d = decode(v); Object.assign(u.input, { x: d.x, y: d.y, guard: d.guard, atk: d.atk, hold: war?.on(u) ? null : d.hold, keep: d.keep, aim: d.aim }); for (const k of d.keys) press(u, k);
    }
  }
  function hash() { const f = new Float64Array(2), v = new Uint32Array(f.buffer); let h = 2166136261; for (const u of b.units) { f[0] = u.x + u.y * 1024; f[1] = u.hp + (u.mp || 0) * 4096; for (const x of v) h = globalThis.Math.imul(h ^ x, 16777619); } return (h >>> 0).toString(36); }
  return {
    sear,      // 給測試用
    b, men, bags, war, marks, get tick() { return tick; }, get ph() { return ph; }, get t() { return t; }, get ans() { return ans; }, get boss() { return boss; }, get packs() { return packs; }, Q, side, get mute() { return mute; }, set mute(v) { mute = v; },
    /* 這一段還剩幾秒 */
    get left() { return ph === "read" ? read - t : ph === "count" ? T.count - t : ph === "fight" ? limit - t : 0; }, read,
    step(f) {
      if (f) readFrame(f); t += DT; tick++;
      for (const k in want) { const w = want[k], u = men[k]; if (u.ai || act(u, w.key) || (w.t -= DT) <= 0) delete want[k]; }
      if (mc) mc.en = mc.ai ? 0 : CFG.energyMax;      // 斷線由電腦代管時，不放極限爆發
      b.step(DT); if (war && ["fight", "rest", "done"].includes(ph)) war.step(DT, ph !== "fight" || play.length === bad().length ? 0 : packs.length || cfg.trial ? 1 : 2); wall(); if (bags.length) gather();
      if (ph === "read" && t >= read) phase(cfg.trial ? "wait" : "count"); else if (cfg.trial && ph === "wait") { shut(); for (const u of play) u.side1 = "O"; show("O"); } else if (ph === "count" && t >= T.count) { shut(); phase("wait"); } else if (ph === "show" && t >= T.show) cfg.tie ? rest() : fight(); else if (ph === "fight") battle(); else if (ph === "rest" && t >= T.rest) { b.fence = b.fenceY = null; for (const u of play) u.pen = null; final = result(); phase("done"); }     // 收場以後還能自由走動，等下一題
      if (tick % 240 === 0) { marks.set(tick, hash()); marks.delete(tick - 240 * 10); }
    },
    /* 每個人這一題的成績 */
    get final() { return final; }, result,
  };
  function result() { return men.map((u, i) => { const o = one(u); if (u.res.ok === false && !cfg.tie) { o.ix = index(cfg.party[i].cls, o); o.perf = perf(o.ix); } return o; }); }
  function one(u) { return { ...u.res, block: Math.round(u.log.block), rev: Math.round(u.log.rev), dmg: Math.round(u.log.dmg), heal: Math.round(u.log.heal + u.log.hot + u.log.shield + u.log.rev), taken: Math.round(u.log.taken), ctl: Math.round(u.log.ctl * 10) / 10, x: Math.round(u.x), y: Math.round(u.y), en: Math.round(u.en * 10) / 10, w: u.ward }; }
}
