/* 戰鬥引擎：由「小英雄大對抗」幻境迷宮的戰鬥系統改寫成獨立模組。
   ‧ 不碰畫面和聲音，只用 on(事件, 資料) 告訴外面發生什麼；其他活動遊戲可以直接 import createBattle() 使用。
   ‧ 雙方都是同一種「單位」，所以隊友、敵人、會員共用同一套傷害、狀態和招式。
   ‧ 數值在 config.js，敵人在 data/foes.js，招式的動作清單（ops）見最下面的 OPS。 */
import { CFG, hopZ } from "./config.js";
import { cdUse } from "./cost.js";
import { DMath as Math } from "./dmath.js";
import { AFFIX, FOES, MAPS, TILE } from "./data/foes.js";
import { createSig } from "./sig.js";
import { createDrops } from "./drops.js";
import { createPets } from "./pets.js";
import { BEAST, PETS } from "./data/pets.js";
import { createDragons } from "./dragon.js";
import { createAir } from "./air.js";
import { createOrig } from "./orig.js";
import { OPS as MORE } from "./data/orig.js";
import { createPath } from "./path.js";
import { DRAGON_KEYS, DRAGONS } from "./data/dragons.js";
import { ST } from "./read.js";

export const ELN = { fire: "火", water: "水", ice: "冰", wind: "風", thunder: "雷", light: "光", dark: "暗", grass: "草", earth: "土" };
export const GOOD = ["atkup", "haste", "dr", "evade", "regen", "invinc", "deathless", "thorn", "pure", "critup", "blood", "suzaku", "seiryu", "fortune", "quick", "ambush", "hide", "float", "tireless", "boost", "staup", "mpup", "idle", "shine", "cheap", "twin", "aegis", "nio", "guarded", "solid", "force", "atkmp", "tint", "armor"];
export const BAD = ["stun", "freeze", "sleep", "para", "charm", "confuse", "root", "magic", "blind", "slow", "weak", "vuln", "burn", "poison", "wet", "nobuff", "taunt", "bleed", "noheal", "mute", "crack", "fear", "seal", "venom", "sad"];
/* 統計「控場」算進去的異常狀態；燃燒、中毒算傷害，虛弱、易傷只是減益，都不算 */
export const CONTROL = { sleep: "睡眠", stun: "暈眩", freeze: "冰凍", charm: "魅惑", confuse: "混亂", blind: "失明", para: "麻痺", root: "定身", magic: "封印", slow: "緩速", taunt: "嘲諷", fear: "恐懼" };
const HARD = ["stun", "freeze", "sleep"];                       // 完全不能動
const SHORT = { stun: 1, freeze: 1, root: 1, para: 1, sleep: 2, charm: 1.6, confuse: 1.6, magic: 1.6, fear: 1 }; // 本站原本的控場秒數（old）：以 CFG.old.control 為一回合
const CTRL = ["stun", "para", "sleep", "root", "confuse", "freeze", "fear"];                                     // 迷宮算成控場的
export const secs = (ty, r) => r * (CTRL.includes(ty) ? CFG.control : ty === "invinc" || ty === "force" ? CFG.inv : CFG.round);
export const secsOld = (ty, r) => r * (SHORT[ty] ? SHORT[ty] * CFG.old.control : CFG.old.round);
export const rounds = (ty, s) => s / secs(ty, 1);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function createBattle({ map = "s07", party, foeLv = 1, on = () => {}, rng = Math.random, role = "man", humans = null, crowd = null }) {
  const emit = on, grid = MAPS[map], W = grid[0].length * TILE, H = grid.length * TILE;
  /* crowd：很多人同場的活動（ox/round.js）。{ size 小人大小, foe 小怪大小, hp 和 atk(敵人代號) 敵人 HP、攻擊力再乘多少, flat 固定傷害（敵人每下扣 1 × 招式倍率，四捨五入、最少 1；敵人打玩家每下以幾成 HP 起算，素質的防禦和敵人的爆擊、強化不影響，防禦、減傷、護盾、坦克代擋照平常的規則再往下減；u.ward 是免倒下的層數）, aid 急救的 { t 秒數, hp 幾成 }, at [[x, y]…] 每個人站哪裡 }
     和副本不同的地方：極限爆發各放各的不排隊、隊友效果只給最近的 8 個人、不會自己結束、沒有戰場光球。
     ffa：場景裡的 PVP（scenes/pvp.js），每個人自己一邊，其他人都是敵人；free(x, y) 站不站得住（沒給就用 48 一格的地圖）、dmg 會員打會員的傷害倍率。
       這時 side 是 f0、f1…；預告、飛行物、地上的範圍要打誰，寫成 !f0（f0 以外的人），判斷一律用 b.hits(side, u)
     外面可以設：b.peace 只能走跳翻滾；b.fence [左, 右]、b.fenceY [上, 下] 不能通過的柵欄；u.safe 敵人打不到；b.mind(u) 電腦要往哪走，{ guard: 1 } 是站著舉盾；u.deck [左, 上, 右, 下] 只能在這塊走動（舞台上的主辦人），他的極限爆發補得到、救得到全場 */
  const b = { map, W, H, role, crowd, size: DRAGONS[map] ? CFG.manSizeDk : CFG.manSize * CFG.fieldSize, zoom: DRAGONS[map] ? 1 : CFG.fieldSize, time: 0, units: [], tele: [], shots: [], proj: [], zones: [], sched: [], over: null, foeLv, input: { x: 0, y: 0, guard: false, atk: false, hold: null }, wave: 0, burstT: 0, line: [], dealt: 0, healed: 0 }; if (crowd) { b.size = crowd.size || 1; b.zoom = crowd.foe || .8; }
  /* 誰在操作：u.ai 是電腦；人操作的單位看自己的 u.input，沒有的話（自己這台電腦）看 b.input。role "dragon"：自己操作龍王，party 都是電腦 */
  const human = (u) => !(u.ai || b.auto), IDLE = { x: 0, y: 0 }, input = (u) => u.input || (u === b.me ? b.input : IDLE);
  const chance = (p) => rng() < p, mix = (L) => L.map((x) => [rng(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  /* 每位會員的統計（u.log）。dmg 傷害（dot 是其中的持續傷害）；heal 直接治療、hot 持續治療、over 溢出、shield 護盾、rev 復活補的血；
     taken 承傷（soak 是其中護盾擋掉的、cover 是代替隊友承受的）；ctl 控場秒數（by 是每種狀態各幾秒） */
  const newLog = () => ({ dmg: 0, dot: 0, heal: 0, hot: 0, over: 0, shield: 0, rev: 0, taken: 0, soak: 0, cover: 0, block: 0, ctl: 0, by: {} });
  b.resetLog = () => { b.from = undefined; b.dealt = b.healed = 0; b.units.forEach((u) => { if (u.log) u.log = newLog(); }); };
  const note = (u, k, v) => { if (u?.log && v > 0) u.log[k] += v; };
  /* 一次實際造成的傷害：soak 是護盾擋掉的部分 */
  /* 每次放主動技能記一筆（b.shots），這一招後續打出的傷害都加進去；漫畫家的「名場面重現」從裡面挑 */
  function record(src, u, v, { dot, soak, skill, slot } = {}) { b.from ??= b.time; if (skill && !dot && src?.shot?.[slot] && src.side !== u.side) src.shot[slot].dmg += v; if (src && src.side !== u.side) { note(src, "dmg", v); if (dot) note(src, "dot", v); } note(u, "taken", v); if (soak) note(u, "soak", v); }
  const after = (t, f) => (b.halt ? b.halt.q.push({ t: b.halt.t + t, f }) : b.sched.push({ t: b.time + t, f }));
  /* 被動真的發動時說一聲（技能教學用來判定過關）；luck 是照機率發動 */
  const tell = (u, k) => on("tal", { u, k }), luck = (u, t) => chance(t[1]) && (tell(u, t[0]), true);
  const say = (u, text, color = "#fff", big = 0) => on("text", { x: u.x, y: u.y - u.h - (u.z || 0) - 6, text, color, big });
  const ffa = !!crowd?.ffa, hits = b.hits = (side, u) => (side[0] === "!" ? u.side !== side.slice(1) : ffa && side.length === 1 ? side === "p" : u.side === side);     // 各打各的時沒有 e 邊，p 是全部的人
  const live = (side) => b.units.filter((u) => hits(side, u) && u.alive && !u.hidden);
  const other = (u) => (ffa ? "!" + u.side : u.side === "p" ? "e" : "p");
  const cut = (src, u) => (ffa ? src !== u && !!(src?.safe || u.safe) : src?.side === "e") && (u.safe || ffa || !!src.pen && src.pen !== u.pen);      // 敵人打不到的人：安全區、別的柵欄裡
  const foesOf = (u) => (u.st.charm || u.st.confuse ? live(u.side).filter((x) => x !== u) : live(other(u)).filter((x) => !x.st.hide && !cut(u, x)));   // 隱身的人找不到
  const nearby = (u) => { if (!(u.palT > b.time)) { u.palT = b.time + .5; u.pals = live(u.side).map((x) => [dist(x, u), x]).sort((p, q) => p[0] - q[0]).slice(0, 8).map((p) => p[1]); } return u.pals.filter((x) => x.alive && !x.hidden); };
  const alliesOf = (u) => crowd && u.side === "p" && !u.whole ? nearby(u) : live(u.side).filter((x) => !(x.mend > 0));   // 修復中的木樁不用補血
  const near = (x, y, r, list) => list.filter((u) => Math.hypot(u.x - x, u.y - y) <= r + u.rad);
  /* 用手把（或按 T）鎖定了對象，就先打他；對象用位置傳，連線時每台電腦算出來才會一樣 */
  const locked = (u, r, p = u.man && human(u) && input(u).aim) => { if (!p) return null; const t = foesOf(u).reduce((m, x) => { const d = Math.hypot(x.x - p.x, x.y - p.y); return d < 44 && !x.hidden && (!m || d < m[1]) ? [x, d] : m; }, null)?.[0]; return t && dist(u, t) - t.rad < r && can(u, t) ? t : null; };
  const can = (u, e) => !u.man || air.reach(u, e);      // 近戰會員打不到天上的敵人，挑目標時跳過
  /* 滑鼠指的位置（input.aim.free）：普攻和招式朝這裡、以這裡為中心。指到敵人就是那個敵人，超出射程就落在射程內最近的地方 */
  const pointer = (u) => { const p = u.man && human(u) && input(u).aim; return p && p.free ? { x: p.x, y: p.y } : null; };
  const angle = (u, p) => { const x = p.x - u.x, y = p.y - u.y; return Math.hypot(x, y) < 4 ? u.face === 2 ? (u.dir > 0 ? 0 : Math.PI) : u.face ? -Math.PI / 2 : Math.PI / 2 : Math.atan2(y, x); };
  const within = (u, p, r) => { const d = dist(u, p), k = d > r ? r / d : 1; return { x: u.x + (p.x - u.x) * k, y: u.y + (p.y - u.y) * k }; };
  const ahead = (u, p, r) => { const a = angle(u, p), x = Math.cos(a), y = Math.sin(a); return foesOf(u).reduce((m, e) => { const X = e.x - u.x, Y = e.y - u.y, d = X * x + Y * y; return !e.hidden && can(u, e) && d > 0 && d - e.rad < r && Math.abs(X * y - Y * x) < e.rad + 14 && (!m || d < m[1]) ? [e, d] : m; }, null)?.[0]; };
  const nearest = (u, r = 9999, list = null) => !list && locked(u, r) || (list || foesOf(u)).reduce((m, x) => { const d = dist(u, x) - x.rad; return d < r && (list || can(u, x)) && (!m || d < m[1]) ? [x, d] : m; }, null)?.[0];

  /* ---------- 地圖 ---------- */
  const open = crowd?.free || ((x, y) => { const c = grid[Math.floor(y / TILE)]?.[Math.floor(x / TILE)]; return c !== undefined && !"#~^".includes(c); });
  const fits = (u, x, y) => u.deck ? x > u.deck[0] && x < u.deck[2] && y > u.deck[1] && y < u.deck[3] : !(b.fence && x > b.fence[0] && x < b.fence[1]) && !(b.fenceY && y > b.fenceY[0] && y < b.fenceY[1]) && !(b.trees?.length && u.rad && sig.walled(u, x, y)) && x > 14 && y > 14 && x < W - 14 && y < H - 6 && (u.fly || u.sky || u.fly2 && air.over(x, y) || (crowd?.free ? open(x, y) : open(x - 9, y) && open(x + 9, y) && open(x, y - 8)));
  function move(u, dx, dy) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 10));
    for (let i = 0; i < n; i++) {
      if (fits(u, u.x + dx / n, u.y)) u.x += dx / n;
      if (fits(u, u.x, u.y + dy / n)) u.y += dy / n;
    }
  }
  function clear(a, c) {
    const n = Math.ceil(Math.hypot(a.x - c.x, a.y - c.y) / 14);
    for (let i = 1; i < n; i++) { const x = a.x + (c.x - a.x) * i / n, y = a.y + (c.y - a.y) * i / n; if (!open(x - 9, y) || !open(x + 9, y)) return false; }
    return true;
  }
  /* 從 p 走得到的格子 */
  function reachable(p) {
    const C = grid[0].length, got = new Set([Math.floor(p.y / TILE) * C + Math.floor(p.x / TILE)]);
    for (const c of got) { const cx = c % C, cy = (c - cx) / C; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = cx + ax, Y = cy + ay; if (X >= 0 && X < C && open(X * TILE + 24, Y * TILE + 24)) got.add(Y * C + X); } }
    return (x, y) => got.has(Math.floor(y / TILE) * C + Math.floor(x / TILE));
  }
  /* 找最近的可站位置，出場、跳躍落點用 */
  function spot(x, y) {
    for (let r = 0; r < 300; r += 12) for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, p = { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r }; if (fits({}, p.x, p.y)) return p; }
    return { x: W / 2, y: H / 2 };
  }
  /* 往目標走：看得到就直走，看不到就照格子找路 */
  const road = ffa && crowd.free ? createPath(open, W, H) : null;      // 場景 PVP：細格子找路（path.js）
  function towards(u, t) {
    if (road && !u.fly) return road.towards(u, t, b.time);
    if (u.fly || clear(u, t)) { const d = dist(u, t) || 1; return [(t.x - u.x) / d, (t.y - u.y) / d]; }
    if (!(u.pathT > b.time)) {
      u.pathT = b.time + 0.4;
      const C = grid[0].length, id = (p) => Math.floor(p.y / TILE) * C + Math.floor(p.x / TILE), goal = id(u), from = new Map([[id(t), -1]]), q = [id(t)];
      while (q.length && !from.has(goal)) {
        const c = q.shift(), cx = c % C, cy = (c - cx) / C;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = cx + ax, Y = cy + ay, k = Y * C + X; if (X >= 0 && X < C && !from.has(k) && open(X * TILE + 24, Y * TILE + 24)) { from.set(k, c); q.push(k); } }
      }
      const n = from.get(goal);
      u.path = n >= 0 ? { x: (n % C) * TILE + 24, y: Math.floor(n / C) * TILE + 26 } : t;
    }
    const d = dist(u, u.path) || 1;
    return [(u.path.x - u.x) / d, (u.path.y - u.y) / d];
  }

  /* ---------- 單位 ---------- */
  const VS = role === "dragon" ? CFG.dragon.play : null, TM = CFG.team, team = () => !ffa && b.party.length > 1, few = () => (b.party.length < 3 ? TM.duo : 1);
  function add(u) {
    Object.assign(u, { hp: u.mh, st: {}, sh: 0, z: 0, vz: 0, iv: 0, kx: 0, ky: 0, alive: true, cd: {}, dir: u.dir || 1, face: 0, act: null, hurt: 0, chill: 0, tough: 0, down: 0, tal: u.tal || [], stack: 0, tickT: rng(), walk: 0 });
    b.units.push(u);
    return u;
  }
  /* 被動＋寫成被動的主動招式（p:1）；同一個效果只算一次 */
  const talents = (A) => { const seen = new Set(); return [A.passive, A.active1, A.active2].flatMap((a, i) => (a && (!i || a.p) ? a.ops : [])).filter((t) => { const k = JSON.stringify(t); return !seen.has(k) && seen.add(k); }); };
  function addMan(p, i, n) {
    const at = crowd?.at?.[i] ? spot(...crowd.at[i]) : spot(W / 2 + (i - (n - 1) / 2) * 52, H * 0.76 + (i % 2) * 20);
    return add({ side: ffa ? "f" + i : "p", man: true, log: newLog(), id: p.name, name: p.name, code: p.code, sig: p.cls, kind: p.kind, healer: p.healer, tank: p.tank, heals: p.heals || p.healer, el: p.el || "", d: p.d, mh: Math.round(p.d.hp * (p.tank && team() ? TM.tankHp : 1)), mm: p.d.mp, mp: p.d.mp, en: 0, sta: p.d.staMax || CFG.sta, sm: p.d.staMax || CFG.sta, staT: 0, tired: false, snd: p.snd, h: (p.h || 52) * b.size, rad: 11, mv: p.d.move, arts: p.arts, tal: talents(p.arts), x: at.x, y: at.y, ai: i > 0 || role === "dragon", face: 1, think: rng() * .3 });
  }
  /* 當龍王和連線對戰：每隻龍王照「平均要對付幾個人」調整 HP、攻擊力；4 人對 1 龍和原本一樣，超過 4 人的每一位照 CFG.dragon.play.crowd 加重（範圍招式打得到的人有限，不加重會太弱） */
  const foesize = () => { const n = b.party.length / (b.lords || 1); return n > 4 ? 4 + (n - 4) * VS.crowd : Math.max(1, n); };
  /* code 後面加 *：兩人以上是菁英，帶一種隨機能力；**：三人以上才是 */
  function addFoe(name, x, y, small) {
    const code = name.replace(/\*/g, ""), afx = name !== code && b.party.length >= (name.endsWith("**") ? 3 : 2) ? Object.keys(AFFIX)[Math.floor(rng() * 5)] : "";
    const f = FOES[code], at = f.fly ? { x, y } : spot(x, y), size = VS ? foesize() : crowd ? 1 : b.party.length, more = f.dummy ? 1 : 1 + (size - 1) * TM.hp;
    const one = f.dragon && role === "dragon" ? { soloHp: VS.hp, soloAtk: VS.atk } : f.dragon ? (team() ? { soloHp: CFG.dragon.teamHp, soloAtk: CFG.dragon.teamAtk } : CFG.dragon) : { soloHp: 1, soloAtk: 1 };
    const xt = f.dragon && role !== "dragon" && CFG.dragon.more[code] || 1, hp = f.dummy ? f.hp : Math.round(f.hp * one.soloHp * xt * CFG.foeHp(foeLv) * more * (crowd?.hp?.(code) ?? 1) * (f.boss ? CFG.bossHp : 1) * (afx ? TM.eliteHp : 1) * (small ? TM.split * TM.eliteHp : 1)), atk = f.atk * (crowd?.atk?.(code) ?? 1) * one.soloAtk * xt * CFG.foeAtk(foeLv) * (1 + (size - 1) * TM.atk) * (team() && f.fierce || 1) * (afx ? TM.eliteAtk : 1), def = CFG.foeDef(foeLv);
    const zoom = DRAGONS[map] && !f.dragon ? CFG.foeSizeDk : b.zoom, u = add({ side: "e", foe: f, code, afx, zoom, name: afx ? `${AFFIX[afx]}的${f.n}` : f.n, el: f.el || "", mh: hp, h: f.h * zoom * (afx ? 1.15 : small ? .65 : .85), rad: f.rad || 14, mv: f.mv * (afx === "swift" ? TM.swift : 1), fly: f.fly, boss: f.boss, x: at.x, y: at.y, ai: true,
      d: { lv: foeLv, melee: atk, ranged: atk, magic: atk, heal: atk, crit: .04, hit: .95 + .002 * foeLv, evade: f.dummy || f.fix ? 0 : CFG.foeEvade(foeLv), pdef: (f.pdef || 0) + def, mdef: def, aspd: 1, cast: 1, cdr: 1 }, kind: f.magic ? "magic" : "melee", rest: .6 + rng() * 1.2, ults: [...(f.ult?.at || [])], big: team() && f.team && (f.boss || afx) ? TM.first + rng() * 2 : 0, bigN: 0 });
    if (afx === "shield") u.sh = Math.round(u.mh * TM.shield);
    on("spawn", { u });
    return u;
  }

  /* 練功場的木樁（foes.js 有 post 的）：HP 最低 1，接著無敵修復 CFG.mend 秒，再補滿。drain 是友方木樁每秒自己流失幾成 HP */
  function addPost(code, x, y, hp) {
    const u = addFoe(code, x, y), f = u.foe, d = b.me.d;
    Object.assign(u, { x, y, post: true, side: f.drain ? "p" : "e", mh: hp, hp, mend: 0, leak: 0 });
    if (f.like) Object.assign(u.d, { pdef: d.pdef, mdef: d.mdef, evade: d.evade });      // 玩家木樁：防禦和迴避跟上場的人一樣
    return u;
  }
  function lose(u, a) {
    u.hp = Math.max(1, u.hp - a);
    if (u.hp <= 1) { Object.assign(u, { hp: 1, mend: CFG.mend, st: {}, sh: 0, chill: 0, leak: 0 }); say(u, "修復中", "#ffe27a", 1); on("mend", { u }); }
  }
  function refill(u, hp = u.mh) { Object.assign(u, { mh: hp, hp, mend: 0, leak: 0, st: {}, sh: 0 }); }
  function post(u, dt) {
    if (u.mend > 0) { if ((u.mend -= dt) <= 0) { refill(u); say(u, "修好了！", "#fff3a8", 1); on("mended", { u }); } return; }
    if (!u.foe.drain || u.st.invinc || (u.leak += dt) < 1) return;
    u.leak -= 1;
    const a = Math.max(1, Math.round(u.mh * u.foe.drain * (u.st.dr ? 1 - (u.st.dr.v ?? .3) : 1) * (u.st.armor ? 1 - CFG.armor.dr : 1))), s = Math.min(u.sh, a);
    if (s) { u.sh -= s; say(u, "盾 -" + Math.round(s), "#9fd8ff"); }
    if (a > s) { say(u, "-" + Math.round(a - s), "#ff9a8a"); lose(u, a - s); suzaku(u); }
  }
  /* 朱雀：身上有朱雀的人受傷就補血，每人每 1.5 秒最多一次 */
  function suzaku(u) { const z = u.st.suzaku; if (z?.src && !(u.suzT > b.time)) { u.suzT = b.time + CFG.shiki.heal; pets.act(z.src, "suzaku", u, "heal"); after(.2, () => heal(u, z.src.d.heal * z.v * CFG.healMul, { quiet: 1, by: z.src })); } }

  /* ---------- 狀態 ---------- */
  /* 秒數：r 是回合。sec 直接給秒數；old 用本站原本的秒數；abs 表示 r 已經照秒數換算好（會員自己寫的招式） */
  const LOCK = [...HARD, "charm", "confuse", "root", "magic", "para", "fear"];
  function addSt(u, ty, r, { v, src, m = 1, old: was, sec, abs, cap, sure, wake, strong } = {}) {
    if (!u?.alive || u.mend > 0 || u.st.ghoul || u.foe?.dummy && HARD.includes(ty) === false && ["taunt", "charm", "confuse", "root"].includes(ty)) return false;
    if (src && BAD.includes(ty) && !air.reach(src, u)) return false;   // 近戰碰不到天上的人
    was ||= src?.side === "e" && !src.st.charm || u.boss && SHORT[ty] && !abs; let t = sec ?? (was ? secsOld : secs)(ty, r);
    if (u.act?.sig && u.boss && HARD.includes(ty)) return false;   // 龍王放招牌技時不會被控場打斷
    if (BAD.includes(ty)) {
      if (!sure && (u.st.pure || u.st.invinc)) return false;
      if (u.tal.some(([k]) => k === "noStun" && (ty === "stun" || ty === "sleep") || k === "grow" && ["weak", "slow", "vuln", "crack"].includes(ty))) return false;
      if ([...HARD, "root", "slow", "para"].includes(ty) && u.man && sprint(u)) return false;
      if (!sure) for (const x of u.tal) {
        if (x[0] === "pure" && luck(u, x)) { say(u, "擋掉不利", "#9fe8ff"); return false; }
        if (x[0] === "steady" && orig.pay(u, "stdT", x[1], 0)) { tell(u, "steady"); say(u, "不動如山！", "#ffe0a0"); return false; }
        if (x[0] === "ire" && luck(u, x)) { say(u, "怒炎！", "#ff8a4a", 1); addSt(u, "atkup", 1, { v: x[2], src: u }); return false; }
      }
      if (VS && ty === "taunt") t *= VS.taunt;
      if (u.boss && SHORT[ty]) { t *= CFG.bossControl; if (u.st[ty]) return false; }
      // 元素互動
      if (ty === "burn" && u.st.freeze) { delete u.st.freeze; say(u, "融化！", "#ffd0a0", 1); sig.react(); on("elem", { el: "water", u }); return false; }
      if (ty === "burn" && u.st.wet) { delete u.st.wet; say(u, "蒸發！", "#d8ecff"); sig.react(); on("elem", { el: "water", u }); return false; }
      if (ty === "wet" && u.st.burn) { delete u.st.burn; say(u, "澆熄！", "#9fd8ff"); sig.react(); on("elem", { el: "water", u }); }
      if (ty === "slow" && u.st.wet && !u.st.freeze) { delete u.st.wet; say(u, "濕身凍結！", "#bfeaff", 1); sig.react(); on("elem", { el: "ice", u }); return addSt(u, "freeze", 1, { src, old: 1 }); }
    } else if (u.st.nobuff) { say(u, "有利失效", "#c9a0ff"); return false; }
    if (ffa && src && src !== u && LOCK.includes(ty)) { if (u.lockT > b.time) { say(u, "抵抗控場", "#9fe8ff"); return false; } t = Math.min(t, crowd.hold || 2); u.lockT = b.time + t + (crowd.calm ?? 4); }     // 會員打會員：控場有上限，解開後有一段時間不會再中，才不會一直不能動
    const old = u.st[ty]; if (ty === "bleed" && old) return true;   // 出血中再中一次不會重算次數
    u.st[ty] = { t: Math.max(old?.t || 0, t), v: ty === "noheal" ? (old && !old.v ? null : v) : v ?? old?.v, m, src, len: Math.max(old?.len || 0, t), ...(cap ? { cap } : {}), ...(wake != null ? { wake } : {}), n: ty === "burn" ? Math.min(3, (old?.n || 0) + 1) : 1 };
    if (strong) { const s = u.st[ty]; s.up = 1; s.m *= ty === "burn" ? 2 : 1.5; }
    if (ty === "mute" && !u.man) addSt(u, "nobuff", r, { src, sec: u.st.mute.t, sure });
    if (HARD.includes(ty)) stopAct(u, true);
    on("status", { u, ty, fresh: !old });
    if (BAD.includes(ty) && src && src.side !== u.side) revenge(u, src, () => addSt(src, ty, r, { v, src: u, m, old: was, sec }));
    if (BAD.includes(ty) && src !== u) for (const x of alliesOf(u)) for (const t of x.tal) if (t[0] === "ward" && u.st[ty] && luck(x, t)) { delete u.st[ty]; say(u, "淨化", "#c8ffd8"); heal(u, x.d.heal * t[2] * CFG.healMul, { quiet: 1, by: x }); }
    return true;
  }
  const strip = (u, n) => { let c = 0; for (const k of GOOD) if (c < n && u.st[k]) { delete u.st[k]; c++; } if (c) say(u, "拆掉有利", "#9cf"); };
  /* 神偷：把敵人的一個有利狀態搶過來，時間從頭算。身上最多 CFG.loot.max 個偷來的，其中被動「順手」偷的只留一個（how 是 "tal"），超過就丟最舊的；同一種狀態只算一個。
     菁英的能力一直都在，算 2 回合：狂暴（發作後）、迅捷、再生、護盾；分裂和龍王的結界是招式，不能偷。BOSS 沒有東西可偷就偷攻擊力，同一隻不疊加。 */
  const NAB = { rage: ["atkup", () => TM.rage], swift: ["haste"], regen: ["regen", () => .025], shield: ["sh"] };
  const kept = (u, L) => (L.k === "sh" ? u.sh > 0 : u.st[L.k] === L.s);   // 過期了，或自己又放了一次，就不算偷來的
  function dropLoot(u, L) {
    u.loots = u.loots.filter((x) => x !== L);
    if (L.k === "sh") u.sh = Math.max(0, u.sh - L.v); else if (L.own && L.own.end > b.time) u.st[L.k] = { ...L.own.s, t: L.own.end - b.time }; else delete u.st[L.k];
  }
  function loot(src, u, how) {
    if (src.side === u.side || !u.alive || src.st.nobuff) return;
    src.loots = (src.loots || []).filter((L) => kept(src, L)); const mine = src.loots.find((L) => L.how === "tal"), B = CFG.loot;
    const k = GOOD.find((x) => u.st[x]), A = !k && !u.nabbed && (u.afx !== "rage" || u.raged) && (u.afx !== "shield" || u.sh > 0) && NAB[u.afx];
    const atk = !k && !A && u.boss && !(u.robT > b.time) && !(how === "tal" && mine); if (!k && !A && !atk) return;
    const s = k ? u.st[k] : null, ty = k || (atk ? "atkup" : A[0]), sec = s ? s.len || s.t : atk ? B.t : secs(ty, 2); if (how === "tal" && mine) dropLoot(src, mine);
    const same = src.loots.find((L) => L.k === ty); let L;
    if (ty === "sh") { const v = Math.min(u.sh, src.mh * TM.shield); u.sh = 0; L = { k: ty, how, v: shield(src, v, src) + (same?.v || 0) }; }
    else {
      const o = src.st[ty], own = same ? same.own : o && { s: o, end: b.time + o.t }, v = s ? s.v : atk ? B.boss : A[1]?.();
      if (!addSt(src, ty, 0, { sec, v: o?.v > v ? o.v : v, m: s?.m, src, cap: s?.cap })) return;
      L = { k: ty, how, s: src.st[ty], own };
    }
    src.loots = [...src.loots.filter((x) => x !== same), L]; while (src.loots.length > B.max) dropLoot(src, src.loots[0]);
    if (k) delete u.st[k]; else if (atk) u.robT = b.time + B.t; else { u.nabbed = 1; if (u.afx === "rage") u.raged = 0; if (u.afx === "swift") u.mv /= TM.swift; }
    say(src, `奪取「${atk ? "攻擊力" : ty === "sh" ? "護盾" : ST[ty] || ty}」！`, "#e0c0ff", 1); say(u, "被偷走了", "#b8a0d0"); on("orb", { a: u, b: src, col: "#e0c0ff" }); if (how === "tal") tell(src, "loot");
  }
  /* 回 MP：share 是施放的人精神值的幾成（最少 1 點）。自然回 MP 的加成＝被動 mpUp、巫女的 boon、狀態 mpup 加起來 */
  const gainMp = (x, v) => { if (x.mm) x.mp = Math.min(x.mm, x.mp + v); return v; }, share = (u, v) => Math.max(1, Math.round((u?.d.mnd || 0) * v));
  /* 機械師：機器人還在冷卻，這一招不會召喚，就不收那兩個有利狀態的 MP（剛剛才召喚的那一刻照收） */
  const plain = (u, A) => (u.armT > b.time && u.armT < b.time + CFG.armor.cd - .001 && A.ops?.some(([k]) => k === "armor") ? CFG.armor.mp : 0);
  const fee = (u, A) => (u.st.quick || u.free1 ? 0 : Math.ceil((A.mp - plain(u, A)) * (u.st.cheap ? .5 : 1)));   // 這一招現在要付幾點 MP
  const mpFast = (u) => u.tal.reduce((s, t) => s + (t[0] === "mpUp" || t[0] === "boon" ? t[1] : 0), (u.st.mpup?.v || 0) + (crowd ? 0 : alliesOf(u).reduce((s, x) => s + x.tal.reduce((n, t) => n + (t[0] === "teamMpUp" ? t[1] : 0), 0), 0)));
  /* 爆發能量：造成傷害、受到傷害各自每 energyGap 秒最多算一次 */
  const charge = (u, k, v) => { if (u[k] > b.time) return; u[k] = b.time + CFG.energyGap; u.en = Math.min(CFG.energyMax, u.en + v); };
  const pickpocket = (src, u) => { for (const t of src.tal) if (t[0] === "loot" && chance(t[1])) loot(src, u, "tal"); };
  const cleanse = (u, n) => { let c = 0; for (const k of BAD) if (c < n && u.st[k]) { delete u.st[k]; c++; } if (c) on("fx", { k: "T30", x: u.x, y: u.y - u.h / 2, w: 110 }); return c; };
  /* o 是招式的選項：sure 無法免疫、strong 強力版、wake 睡著時被打醒的機率、half 對 BOSS 機率減半 */
  function putSt(u, st, src, m, o = {}) { if (st && u.alive) for (const [ty, r, p, v, abs] of Array.isArray(st[0]) ? st : [st]) { const q = (p ?? 1) * (o.half && u.boss ? .5 : 1); if (q >= 1 || chance(q)) addSt(u, ty, r, { v, src, m, abs, sure: o.sure, wake: o.wake, strong: o.strong }); } }
  const stopped = (u) => u.down > 0 || u.man && (!!u.lifted || u.singT > b.time) || HARD.some((k) => u.st[k]);
  function stopAct(u, hard) {
    if (u.sig === "mgirl" && u.act?.k === "cast") { if (!(u.sureT > b.time)) { u.sureT = b.time + 1.2; say(u, "✨ 不會被打斷！", "#ffb0e8"); } return; }
    u.chg = null;
    if (u.act?.k === "cast") { say(u, "詠唱被打斷！", "#ff7a7a", 1); on("castEnd", { u, broken: 1 }); if (u.act.slot !== "burst") u.cd[u.act.slot] = Math.min(2, u.arts[u.act.slot].cd); }
    if (u.man) { if (u.act && u.act.k !== "roll") u.act = null; }
    else if (hard && u.act) { b.tele = b.tele.filter((t) => t.src !== u || t.free); u.act = null; u.rest = .8; u.hidden = false; }
  }

  /* ---------- 治療、護盾、復活 ---------- */
  /* by：誰補的（算進統計），hot：持續治療 */
  const flat = crowd?.flat || 0, same = (p, q) => p.safe === q.safe && p.side1 === q.side1;      // same：柵欄的同一邊，才會替對方承受傷害
  function heal(u, v, { over, quiet, by, hot } = {}) {
    if (flat && u.side === "e") v = Math.min(v, 1);
    if (!u.alive || u.mend > 0) return;
    if (u.st.ghoul) return; if (u.wall > 0 || orig.walled(u)) return;
    if (u.st.noheal) { if (!u.st.noheal.v) { if (!quiet) say(u, "無法恢復 HP", "#c9a0ff"); return; } v *= 1 - u.st.noheal.v; }      // 有數字的是減療，只少幾成
    for (const x of alliesOf(u)) for (const t of x.tal) if (t[0] === "teamHealAmp") v *= t[1];
    if (by?.st?.atkup?.h) v *= 1 + (by.st.atkup.v || 0); v = Math.round(v * (1 - frail(by)));
    const real = Math.min(v, u.mh - u.hp);
    if (v > 0) orig.mend(u, v); u.hp += real; if (u.post && u.side === "p") b.healed += real;
    if (real > 0 || !quiet) say(u, "+" + real, "#8dff8d");
    const got = over && v > real ? shield(u, v - real, by) : 0;
    if (by?.side === u.side) { note(by, hot ? "hot" : "heal", real); note(by, "over", v - real - got); }
  }
  function shield(u, v, by) { v = Math.round(v); if (v <= 0 || !u.alive || u.mend > 0) return 0; const was = Math.max(u.sh, 0); u.sh = Math.min(u.mh * 1.5, Math.max(u.sh, 0) + v); say(u, "護盾 " + v, "#9fd8ff"); on("shield", { u }); const got = Math.max(0, u.sh - was); note(by, "shield", got); return got; }
  function revive(u, v, by) { if (u.alive) return; if (u.noRev > b.time) { say(u, "時間被壓縮，還不能復活", "#cfe0ff"); return; } if (orig.walled(u)) return; Object.assign(u, { alive: true, hp: Math.max(1, Math.round(u.mh * v)), st: {}, act: null, iv: 1.5 }); orig.risen(u); note(by, "rev", u.hp); say(u, "站起來了！", "#fff3a8", 1); on("revive", { u }); }

  /* ---------- 急救倒下的隊友 ----------
     b.resc＝{ by 救的人, who 倒下的人, t 讀了幾秒, x, y, hp }，全隊一次只能一個人救；b.go＝電腦隊友正要走過去救。
     移動、出手、被打到、被控制就中斷，要從頭再來。救起來的人虛弱（st.frail），技能復活（revive）不會 */
  const RS = { ...CFG.rescue, ...crowd?.aid }, downed = (u) => b.units.filter((x) => x.man && !x.alive && (ffa || x.side === u.side) && !x.hidden && dist(x, u) < RS.r && (!crowd || x.safe === u.safe && x.pen === u.pen && !(x.saver?.resc?.who === x && x.saver !== u))).sort((p, q) => dist(p, u) - dist(q, u))[0];
  const frail = (u) => (u?.st?.frail ? RS.cut : 0);
  function rescue(u) {
    if (!u.man || !u.alive || b.over) return false; if (crowd && u.resc) return true; if (b.resc) { if (b.resc.by !== u) on("hint", { u, text: "一次只能一個人急救" }); return true; }
    const who = downed(u); if (!who || busy(u) || stopped(u) || u.z > 0) return false;
    const r = { by: u, who, t: 0, x: u.x, y: u.y, hp: u.hp }; u.chg = null; if (crowd) { u.resc = r; who.saver = u; } else b.resc = r; b.go = u.go2 = null; u.dir = Math.sign(who.x - u.x) || u.dir; u.face = 2; on("rescue", { u, who, k: "start" }); return true;
  }
  const saving = (u) => (crowd ? u.resc : b.resc?.by === u ? b.resc : null), saved = (x) => (crowd ? x.saver?.resc?.who === x && x.saver.resc : b.resc?.who === x && b.resc) || null;
  /* 很多人同場：每個人可以各救各的，電腦也各自去救 */
  function aidTick(dt) {
    for (const u of b.units) if (u.resc) { b.resc = u.resc; rescueTick(dt); if (!b.resc) u.resc = null; } b.resc = null;
    if (b.goT > b.time || b.peace) return; b.goT = b.time + .5; const free = b.units.filter((u) => u.man && u.ai && u.alive && !u.resc && !u.go2 && !stopped(u) && !foesOf(u).some((e) => dist(e, u) - e.rad < RS.safe[0]));
    for (const u of b.units) if (u.go2 && (u.go2.who.alive || !u.alive || b.time > u.go2.end)) u.go2 = null;
    for (const w of b.units) { if (!w.man || w.alive || saved(w) || b.units.some((u) => u.go2?.who === w)) continue; let by = null; for (const u of free) if (!u.go2 && u.safe === w.safe && u.pen === w.pen && (!by || dist(u, w) < dist(by, w))) by = u; if (by) by.go2 = { by, who: w, end: b.time + 8 }; }
  }
  function rescueTick(dt) {
    const r = b.resc; if (r) {
      const u = r.by, stop = (why) => { b.resc = null; b.goT = b.time + 1; say(u, "急救中斷：" + why, "#ffb0b0"); on("rescue", { u, who: r.who, k: "stop", why }); };
      if (r.who.alive) { b.resc = null; return; }
      if (!u.alive || u.hidden) return stop("倒下了"); if (Math.hypot(u.x - r.x, u.y - r.y) > RS.move) return stop("移動了"); if (u.hp < r.hp - .5) return stop("被打到了");
      r.hp = u.hp; if (stopped(u)) return stop("被控制了"); if (u.act || u.chg || u.guard || u.z > 0) return stop("出手了");
      if ((r.t += dt) < RS.t) return; const w = r.who; b.resc = null; revive(w, RS.hp, u); w.st.frail = { t: RS.weak }; say(w, "虛弱 " + RS.weak + " 秒", "#bfe6ff"); on("rescue", { u, who: w, k: "done" }); return;
    }
    /* 電腦隊友：身邊沒有敵人、離得最近的那個走過去救 */
    const safe = (u, r) => u.alive && u.ai && !u.hidden && !u.held && !stopped(u) && !foesOf(u).some((e) => dist(e, u) - e.rad < r), g = b.go;
    if (g) { if (g.who.alive || !safe(g.by, RS.safe[1]) || b.time > g.end) { b.go = null; b.goT = b.time + 2; } return; }
    if (b.goT > b.time || b.drill || b.over) return; b.goT = b.time + .5;
    const who = b.units.find((u) => u.man && !u.alive && !u.hidden); if (!who) return; const by = b.units.filter((u) => u.man && u.side === who.side && safe(u, RS.safe[0])).sort((p, q) => dist(p, who) - dist(q, who))[0]; if (by) b.go = { by, who, end: b.time + 8 };
  }

  /* 以牙還牙（revenge）：花 MP，把受到的傷害或不利狀態原樣還回去；同一下的傷害和狀態只花一次 */
  let paying = false;
  function revenge(u, src, f) {
    const t = u.tal.find((x) => x[0] === "revenge"); if (!t || paying || !u.alive || !src.alive || src === u) return;
    if (!(u.revT > b.time - .02 && u.revAt > b.time - .02)) { if (u.revT > b.time || u.mp < t[1]) return; u.mp -= t[1]; u.revT = b.time + t[2]; u.revAt = b.time; tell(u, "revenge"); say(u, "以牙還牙！", "#ffcf8a", 1); }
    after(.1, () => { if (src.alive && !b.over) { paying = true; f(); paying = false; } });
  }

  /* ---------- 傷害 ----------
     o: type p/m、skill、el、ig 無視護盾、fixed 不再加成、dot 持續傷害、sure 必中、crit、kb 擊退、foot 地面攻擊 */
  function hit(src, u, amt, o = {}) {
    if (!u?.alive || u.hidden || b.over || cut(src, u)) return 0;
    if (u.mend > 0 || u.st.ghoul) { if (!o.dot) say(u, "無敵", "#ffe27a"); return 0; }
    if (src?.st?.fear && !o.dot && src !== u) { if (!(src.missT > b.time)) { src.missT = b.time + .6; say(src, "嚇得使不上力", "#d8c0ff"); } return 0; }
    if (b.halt && src !== b.halt.u && !(src?.side === b.halt.u.side)) return 0;                    // 時間暫停中，敵人的攻擊不算
    if (!o.dot && !o.fixed && src && src !== u && !(o.shot && src.side === "e") && !air.reach(src, u)) { air.missed(src, u); return 0; }
    if (!o.dot && u.st.hide && src && src !== u && !(u.st.hide.v && chance(u.st.hide.v))) { if (!(u.missT > b.time)) { u.missT = b.time + .6; say(u, "撲空", "#cfd8ff"); } return 0; }
    if (!o.dot && (u.iv > 0 || u.st.invinc)) { if (u.st.force && u.st.invinc && src?.alive && src !== u) { delete u.st.force; delete u.st.invinc; say(u, "反應力場！", "#9fe8ff", 1); after(.05, () => { if (src.alive) hit(u, src, u.d.magic * CFG.skillMul, { type: "m", skill: 1, fixed: 1 }); }); } else if (u.st.invinc) say(u, "無敵", "#ffe27a"); else if (u.man && !u.dodged) { u.dodged = true; const fine = u.act?.k === "roll" && u.act.t < CFG.dodgeTime; say(u, fine ? "完美閃避！" : "閃過！", "#9fe8ff", fine ? 1 : 0); if (fine) on("dodge", { u }); } return 0; }
    if (u.trap && src && src !== u && !o.dot && !o.fixed && !o.sure) { u.trap = 0; say(u, "陷阱擋下", "#c8ffb0"); return 0; }
    if (!o.dot && src?.alive && src !== u && !o.fixed && sig.block(src, u, amt)) return 0;
    if (!o.dot && src?.alive && src !== u && !o.fixed) for (const t of u.tal) {
      if (t[0] === "strikeback" && luck(u, t)) after(.05, () => { if (u.alive && src.alive) { say(u, "反擊", "#e0f0ff"); hit(u, src, u.d.melee * t[2] * CFG.skillMul, { type: "p", skill: 1, fixed: 1, crit: chance(.5) }); } });
      if (t[0] === "echo" && !(u.echoT > b.time)) { u.echoT = b.time + CFG.every; tell(u, "echo"); amt *= .85; gainMp(u, share(u, CFG.mpBack.echo)); u.echo = Math.min(t[2], (u.echo || 0) + t[1]); say(u, `魔皇鬥氣 +${Math.round(u.echo * 100)}%`, "#ff9ab0"); }
      if (t[0] === "counter" && !o.sure && (!t[3] || orig.pay(u, "cntT", t[3], t[4])) && luck(u, t)) { say(u, "迴避反擊", "#e0f0ff"); after(.05, () => hit(u, src, u.d.melee * t[2], { type: "p", fixed: 1 })); return 0; }
      if (t[0] === "proxy" && (u.st.suzaku || u.st.seiryu) && luck(u, t)) { say(u, "🪶 式神代擋！", "#ffcf6a"); on("mark", { x: u.x, y: u.y, r: 40, col: "#ffcf6a" }); const s = u.st.suzaku || u.st.seiryu; pets.act(s.src, u.st.suzaku ? "suzaku" : "seiryu", u, "guard"); return 0; }
    }
    const base = flat && !o.dot && !o.just && src && src.side !== u.side && u.side === "p" ? u.mh * flat * (o.load || 1) : 0;      // 固定傷害：不管哪一招都從這個量起算；o.load 是死刑這種特別重的，算幾下
    let a = base || amt, crit = false, back = false, adv = 0;
    if (!o.dot && !o.fixed && src) {
      if (!o.sure && !o.skill && !chance(o.aim ? 1 - u.d.evade : clamp(src.d.hit - u.d.evade - (src.st.blind ? .5 : 0) + sharpEye(src), .1, 1))) { say(u, "MISS", "#c8c8c8"); on("miss", { u }); return 0; }
      const ev = Math.max(u.st.evade && !(u.st.evade.cap && src.mv >= u.mv) ? u.st.evade.v ?? .3 : 0, ...u.tal.filter((t) => t[0] === "evade").map((t) => t[1]),  ...alliesOf(u).flatMap((x) => x.tal).filter((t) => t[0] === "teamEvade").map((t) => t[1]), 0) + (u.paper || 0) * .05 - sharpEye(src);
      if (!o.sure && ev > 0 && chance(ev)) { for (const x of alliesOf(u)) for (const t of x.tal) if (t[0] === "teamEvade" || t[0] === "evade" && x === u) tell(x, t[0]); say(u, "閃避！", "#9fe8ff"); return 0; }
      if (src.st.atkup && !base) a *= 1 + (src.st.atkup.v ?? .3);
      if (src.st.armor && !base) a *= 1 + CFG.armor.up;
      if (!base) a *= (1 + (src.st.shine?.v || 0)) * (1 + (src.happy || 0) * .05) * (1 + (src.st.ghoul?.v || 0)) * (1 + (src.st.hackup ? src.st.hackup.v / Math.max(1, power(src)) : 0));
      a *= (1 - frail(src)) * (1 + frail(u));
      if (src.st.weak) a *= 1 - (src.st.weak.v ?? .3);
      for (const t of src.tal) if (t[0] === "out" && (!t[2] || (t[2] === "burn" && u.st.burn) || (t[2] === "low" && src.hp < src.mh * .5) || (t[2] === "boss" && u.boss))) a *= t[1];
      for (const x of alliesOf(src)) for (const t of x.tal) if (t[0] === "ampAll") a *= t[1];
      a *= 1 + src.stack + (src.echo || 0); const sharp = src.tal.find((t) => t[0] === "sharp");
      if (src.st.blood) a *= 1 + (1 - src.hp / src.mh);
      if (src.st.ambush) { o = { ...o, crit: true }; delete src.st.ambush; if (src.sig === "assn") { a *= CFG.sig.ambush; say(u, "暗殺！", "#c8a0ff", 1); } }
      crit = base ? false : o.crit ?? (o.type !== "m" || src.st.critup ? chance(src.d.crit + (src.st.critup?.v || 0) + (u.st.crack ? .25 : 0)) : false);
      if (sharp) { crit = true; a *= sharp[1]; }
      if (crit) a *= CFG.critMul;
      back = !u.boss && u.dir && Math.sign(u.x - src.x) === u.dir && u.face === 2 && u.act === null && (ffa || src.side === "p");
      if (back) a *= CFG.backMul;
      if (src.raged) a *= 1 + TM.rage;
      if (src.robT > b.time) a *= 1 - CFG.loot.boss;
      if (!base) { a *= 1 - CFG.spread + rng() * CFG.spread * 2; a *= 1 - (o.type === "m" ? u.d.mdef : u.d.pdef); }
      if (u.foe?.front && !stopped(u) && Math.sign(src.x - u.x) === u.dir && o.type !== "m") { a *= 1 - u.foe.front; say(u, "硬殼", "#cfd8e8"); }
    }
    if (ffa && src && src !== u) a *= crowd.dmg ?? 1;
    if (!o.dot) a *= sig.mul(src, u, o);
    a *= air.damage(src, u, o);
    if (VS && b.time > VS.late) a *= 1 + (b.time - VS.late) / 60;      // 打太久時雙方傷害一直提高，避免打不完
    if (u.st.vuln) a *= 1 + (u.st.vuln.v ?? .25);
    if (o.el === "thunder" && u.st.wet) { a *= 1.3; say(u, "導電！", "#ffe14a"); sig.react(); }
    if (u.foe && src?.side === "p" && o.el && !o.dot) { // 屬性相剋
      adv = CFG.beats[o.el] === u.el ? 1 : CFG.beats[u.el] === o.el ? -1 : 0;
      if (adv) { a *= adv > 0 ? CFG.elUp : CFG.elDown; if (!(u.advT > b.time)) { u.advT = b.time + 1.2; say(u, adv > 0 ? `${ELN[o.el]}剋${ELN[u.el]}！` : `被${ELN[u.el]}剋`, adv > 0 ? "#ffd54a" : "#aab2c0", adv > 0 ? 1 : 0); } }
    }
    if (u.st.sad) a *= 1 + .05 * (u.st.sad.n || 1);
    for (const t of u.tal) if (t[0] === "inEl" && o.el === t[2]) a *= t[1];
    if (u.down > 0) a *= CFG.downMul;
    if (!o.dot) {
      if (u.st.dr) a *= 1 - (u.st.dr.v ?? .3); if (u.st.armor) a *= 1 - CFG.armor.dr;
      for (const x of alliesOf(u)) for (const t of x.tal) if (t[0] === "teamDr") a *= t[1];
      for (const t of u.tal) { if (t[0] === "in" && !(t[2] === "low" && u.hp >= u.mh * .5)) a *= t[1]; if (t[0] === "blk" && luck(u, t)) { a *= 1 - t[2]; say(u, "格擋", "#9cf"); } }
      for (const x of alliesOf(u)) for (const t of x.tal) if (t[0] === "share" && !(flat && (o.ig || !same(x, u))) && x !== u && x.hp > x.mh * .15) { const v = a * t[1]; a -= v; const h = x.hp; x.hp = Math.max(1, Math.round(x.hp - v)); note(x, "taken", h - x.hp); note(x, "cover", h - x.hp); tell(x, "share"); say(x, "分擔 " + Math.round(v), "#ffe680"); }
      if (u.tank && team()) a *= (VS ? VS.tankIn : TM.tankIn) * (o.smash ? TM.smashTank : 1); else if (VS && u.man && !b.party.some((p) => p.tank)) a *= VS.bare;
      if (o.big && alliesOf(u).some((x) => x !== u && x.tank && x.guard && dist(x, u) < TM.wallR)) { a *= TM.wall; say(u, "盾牆保護", "#9eeaff"); }
      if (!(flat && o.ig) && u.man && team() && src && src.side !== u.side && u.hp < u.mh * TM.coverAt && !(u.guard && u.guardT < CFG.perfect)) {   // 坦克隊友代擋（迷宮的 aidIntercept）
        const t = alliesOf(u).filter((x) => x !== u && x.tank && x.ai && (!flat || same(x, u)) && !stopped(x) && x.hp > x.mh * TM.coverMin).sort((x, y) => y.hp - x.hp)[0];
        const v = t ? Math.min(Math.round(a * (VS ? VS.cover : TM.cover)), Math.floor(t.hp - t.mh * TM.coverMin)) : 0;
        if (v >= 1) { a -= v; t.hp -= v; note(t, "taken", v); note(t, "cover", v); if (!(t.sayT > b.time)) { t.sayT = b.time + 1.5; say(t, "代擋 " + v, "#9eeaff"); } }
      }
      if (u.guard && src) {
        if (u.guardT < CFG.perfect) { say(u, "完美防禦！", "#ffe27a", 1); on("guard", { u, perfect: 1 }); if (base) note(u, "block", a); u.en = Math.min(CFG.energyMax, (u.en || 0) + 1); if (!src.boss && dist(u, src) < 90) addSt(src, "stun", .5, { src: u, old: 1 });
          if (!u.parried && src !== u) { u.parried = true; const v = Math.min(power(u), a * CFG.counterMul); after(.05, () => { if (u.alive && src.alive) { on("counter", { u, t: src }); hit(u, src, v, { type: "p", fixed: 1 }); say(src, "反擊", "#9bfbff"); } }); } // 舉一次盾只反擊一次
          return 0; }
        if (base) note(u, "block", a * CFG.guardCut); a *= 1 - CFG.guardCut; on("guard", { u }); drain(u, CFG.staBlock);
      }
      if (src && src !== u && src.side !== u.side) { a = orig.guard(src, u, a, o); if (a <= 0) return 0; }   // 先算自己的防禦，剩下的才由操偶、城牆、代擋的人承受
      if (src?.alive && src !== u && !o.fixed) {
        if (u.st.thorn) { const T = u.st.thorn; let v = a * (T.v ?? .5); if (T.cap && src.boss) { v = Math.min(v, src.mh * T.cap - (T.paid || 0)); T.paid = (T.paid || 0) + v; } if (v >= 1) after(.05, () => hit(u, src, v, { fixed: 1 })); }
        for (const t of u.tal) { if (t[0] === "thorn" && luck(u, t)) putSt(src, t[2], u); if (t[0] === "ref" && luck(u, t)) { const v = a * t[2]; say(u, "彈回去！", "#ffe08a"); after(.05, () => hit(u, src, v, { fixed: 1 })); } }
        for (const x of alliesOf(u)) for (const t of x.tal) if (t[0] === "teamThorn" && luck(x, t)) putSt(src, t[2], u);
      }
    }
    const real = flat ? Math.max(1, Math.round(a)) : 0;      // 吸血照原本的傷害算，治療量才不會變少
    if (flat && u.side === "e") a = o.dot || !src?.d || !o.skill && !o.heavy ? 1 : Math.max(1, Math.round(amt / power(src) / (o.skill ? CFG.skillMul : 1))); else if (base) a = Math.max(1, Math.ceil(Math.min(a, base * (1 + (u.st.vuln ? u.st.vuln.v ?? .25 : 0))) - 1e-6)); else      // 易傷可以超過起算值
    a = Math.max(1, Math.round(o.exact || o.just ? amt : a));   // exact：固定傷害，不受任何加減成；just 也是，連固定傷害模式（flat）的起算值都不套，跨年問答的鋼鐵、月環用
    if (!o.dot) u.sit = false;      // 被打到就站起來；持續傷害不算
    if (u.sh > 0 && !o.ig && !o.dot) { const s = Math.min(u.sh, a); u.sh -= s; record(src, u, s, { ...o, soak: 1 }); const left = a - s; say(u, "盾 -" + s, "#9fd8ff"); if (u.sh <= 0) on("shieldBreak", { u }); if (left <= 0) { if (src?.alive && !o.skill && !o.fixed) pickpocket(src, u); return s; } a = left; }
    if (a >= u.hp && !u.post) {
      if (b.drill && (u.man || u === b.me)) { a = Math.max(0, Math.ceil(u.hp) - 1); if (!u.fix) { u.fix = 1; after(1.2, () => { u.fix = 0; if (u.alive) heal(u, u.mh, { quiet: 1 }); }); } }   // 練習關不會倒下
      else if (orig.undying(u)) a = Math.max(0, Math.ceil(u.hp) - 1);
      else if (u.st.deathless) a = Math.max(0, Math.ceil(u.hp) - 1);
      else {
        const g = [...u.tal.filter((t) => t[0] === "guts").map((t) => [u, t[1], t[2], t[3] || 9999, t[4]]), ...alliesOf(u).flatMap((x) => x.tal.filter((t) => t[0] === "teamGuts").map((t) => [x, t[1], t[3] || 0, t[2] || 10]))].find(([x, p]) => !(x.gutsT > b.time) && chance(p));
        if (g) { g[0].gutsT = b.time + g[3]; a = Math.max(0, Math.ceil(u.hp) - 1); u.iv = Math.max(u.iv, .6); if (g[4]) u.stack += g[4]; const v = g[2]; if (v) after(.05, () => heal(u, u.mh * v, { by: g[0] })); say(u, "撐住了！", "#ffd54a", 1); on("fx", { k: "T26", x: u.x, y: u.y - u.h / 2, w: 120 }); }
        else if (u.ward > 0) { u.ward--; a = Math.max(0, Math.ceil(u.hp) - 1); u.iv = Math.max(u.iv, 1.5); say(u, `免倒下！剩 ${u.ward} 層`, "#ffd54a", 1); on("ward", { u }); on("fx", { k: "T26", x: u.x, y: u.y - u.h / 2, w: 120 }); }
      }
    }
    record(src, u, u.post ? a : Math.min(a, u.hp), o);   // 打倒時多出來的傷害不算
    if (u.post) lose(u, a); else u.hp -= a;
    if (b.halt && u.boss && (b.halt.dealt += a) >= u.mh * CFG.stop.boss) b.halt.t = 1e9;   // BOSS 掙脫時間暫停
    if (src?.side === "p") { b.dealt += a; src.dealt = (src.dealt || 0) + a; }
    on("hit", { u, src, a, crit, back, adv, o, dir: src ? Math.sign(u.x - src.x) || 1 : 1 });
    if (u.st.sleep && !o.dot && !src?.tal?.some(([k]) => k === "softSong") && chance(u.st.sleep.wake ?? .5)) delete u.st.sleep;
    if (air.weak(src, u, o)) air.landed(u);
    if (!o.dot && u.st.bleed && u.hp > 0) { const s = u.st.bleed, [v, big, most] = CFG.bleed; if ((s.cut = (s.cut || 0) + 1) <= most) after(.06, () => { if (u.alive) hit(s.src, u, u.mh * (u.boss ? big : v) * (s.up ? 1.5 : 1), { dot: 1, exact: 1, el: "" }); }); }
    sig.hurt(src, u, a, o);
    if (u.foe?.dragon && u.hp > 0) dragons.hurt(src, u, a);
    if (!o.dot && src && src.side !== u.side) revenge(u, src, () => hit(u, src, a, { fixed: 1 }));
    if (src?.man && !o.dot && !o.fixed && o.slot !== "burst") charge(src, "enHitT", CFG.energyHit);
    if (u.man) charge(u, "enHurtT", CFG.energyHurt);
    if (u.act?.k === "cast" && a >= u.mh * CFG.breakCast) stopAct(u);
    if (!o.dot && !u.boss) {
      const rock = u.foe?.fix || u.foe?.dummy || u.foe?.heavy && !o.heavy;      // 重擊推得動大塊頭，但只有四成
      u.hurt = Math.max(u.hurt, .16);
      if (!rock && src) { const k = (o.kb ?? (o.skill ? 90 : 50)) * (u.guard ? .3 : 1) * (u.foe?.heavy ? .4 : 1), d = dist(u, src) || 1; u.kx += (u.x - src.x) / d * k * 3; u.ky += (u.y - src.y) / d * k * 3; }
      if (u.man && !u.guard && u.act?.k !== "cast" && a > u.mh * .06) { u.act = u.act?.k === "roll" ? u.act : null; u.hurt = .25; }
    }
    if (u.boss && !u.post && !o.dot && u.down <= 0 && u.act?.k !== "ult" && !u.act?.sig) { u.tough += a; if (u.tough > u.mh * CFG.tough) { u.tough = 0; stopAct(u, true); u.down = CFG.downTime; say(u, "倒地！", "#ffd54a", 1); on("down", { u }); } }
    if (o.lif && src?.alive) heal(src, (real || a) * o.lif, { quiet: 1, by: src });
    if (src?.st.blood && src.alive && !o.dot) heal(src, (real || a) * src.st.blood.v, { quiet: 1, by: src.st.blood.src || src });
    if (src && src !== u && !o.dot && u.hp > 0) {
      if (u.st.fortune && !(u.forT > b.time)) { u.forT = b.time + CFG.mpBack.fortuneGap; say(u, "MP +" + gainMp(u, share(u.st.fortune.src || u, CFG.mpBack.fortune)), "#8fc8ff"); }
      suzaku(u);
    }
    /* 四聖降臨：玄武擋在被打的人前面、白虎跟著一起撲（減傷、加攻已經算在傷害裡） */
    if (src && !o.dot && !o.fixed) { const g = u.st.dr, w = src.st.atkup; if (g?.pet && !(u.genT > b.time)) { u.genT = b.time + 1.5; pets.act(g.src, "genbu", u, "guard"); } if (w?.pet && !(src.byaT > b.time)) { src.byaT = b.time + 1.5; pets.act(w.src, "byakko", u, "hit"); } }
    u.lastA = a; if (!o.dot) orig.hurt(src, u, a, o);
    if (u.hp <= 0) kill(u, src);
    else if (!o.dot && !o.chain && src && o.el) element(src, u, o, a);
    if (!o.dot && src?.alive && src !== u) orig.dealt(src, u, real || a, { ...o, raw: amt });
    if (!o.dot && !o.fixed && src?.alive) {
      for (const t of src.tal) {
        if (t[0] === "splash") near(u.x, u.y, 110, foesOf(src)).filter((x) => x !== u).forEach((x) => hit(src, x, a * t[1], { fixed: 1 }));
        if (t[0] === "quickcd" && (o.skill || o.fin) && !(src.qcT > b.time) && luck(src, t)) { src.qcT = b.time + t[3]; for (const k in src.cd) src.cd[k] -= t[2]; say(src, "冷卻縮短", "#8fd6ff"); }
        if (o.skill) continue;
        if (t[0] === "drain" && !t[2]) tell(src, "drain"), heal(src, (real || a) * t[1], { quiet: 1, by: src });
        if (t[0] === "hitStrip" && luck(src, t)) strip(u, 1);
        if (t[0] === "trap" && !src.trap && !(src.trapT > b.time) && luck(src, t)) { src.trap = 1; src.trapT = b.time + t[2]; say(src, "佈陷阱", "#c8ffb0"); }
        if (t[0] === "nova" && luck(src, t)) { on("area", { x: u.x, y: u.y, r: 130, el: src.el, side: src.side }); near(u.x, u.y, 130, foesOf(src)).forEach((x) => hit(src, x, power(src) * t[2], { type: o.type, fixed: 1 })); }
        if (t[0] === "lowHeal" && !(src.lhT > b.time) && luck(src, t)) { src.lhT = b.time + t[3]; const l = low(src)[0]; if (l) { if (src.sig === "priest") { on("orb", { a: u, b: l, col: "#fff6b0" }); after(.4, () => heal(l, l.mh * t[2], { by: src })); } else heal(l, l.mh * t[2], { by: src }); } }
        if (t[0] === "onHit" && luck(src, t)) putSt(u, t[2], src);
        if (t[0] === "poisonOut" && luck(src, t)) addSt(u, "bleed", 2, { src });
        if (t[0] === "double" && luck(src, t)) after(.18, () => hit(src, u, amt * .8, { type: o.type, fixed: 1 }));
        if (t[0] === "hitHeal" && luck(src, t)) alliesOf(src).forEach((x) => heal(x, x.mh * t[2], { by: src }));
      }
      if (!o.skill) {
        pickpocket(src, u);
        const z = src.st.seiryu; if (z?.src && !(src.seiT > b.time)) src.seiT = b.time + CFG.shiki.hit, pets.act(z.src, "seiryu", u, "hit"), after(.2, () => hit(z.src, u, z.src.d.magic * z.v, { type: "m", fixed: 1 }));
        for (const x of alliesOf(src)) for (const t of x.tal) if (t[0] === "pursue" && x !== src && luck(x, t)) after(.12, () => { if (u.alive) { say(x, "追擊", "#e0f0ff"); hit(x, u, x.d.melee * t[2], { type: "p", fixed: 1 }); } });
      }
    }
    return a;
  }
  /* 屬性打中時的連鎖反應 */
  function element(src, u, o, a) {
    const el = o.el, p = o.skill ? 1 : .35;
    if (el === "thunder" && chance(o.skill ? .35 : .2)) {
      const t = near(u.x, u.y, 170, foesOf(src)).find((x) => x !== u);
      if (t) { sig.react(); on("chain", { a: u, b: t }); after(.08, () => hit(src, t, a * .7, { type: "m", el, chain: 1, skill: 1 })); }
    }
    if (el === "fire" && chance(.35 * p + (o.skill ? .15 : 0))) addSt(u, "burn", 1, { src, old: 1 });
    if (el === "water" && chance(.5 * p)) addSt(u, "wet", 1, { src, old: 1 });
    if (el === "ice" && chance(p)) { u.chill++; if (u.chill >= 3) { u.chill = 0; if (addSt(u, "freeze", 1, { src, old: 1 })) say(u, "冰凍！", "#bfeaff", 1); } else addSt(u, "slow", .4, { src, old: 1 }); }
    if (el === "wind" && o.skill) { if (!u.boss && !u.foe?.fix) { const d = dist(u, src) || 1; u.kx += (u.x - src.x) / d * 240; u.ky += (u.y - src.y) / d * 240; } if (u.st.burn) near(u.x, u.y, 110, foesOf(src)).filter((x) => x !== u && !x.st.burn).slice(0, 2).forEach((x) => addSt(x, "burn", 1, { src, old: 1 })); }
    if (el === "grass" && o.skill && chance(.25)) addSt(u, "root", .8, { src, old: 1 });
    if (el === "earth" && o.skill && chance(.2)) addSt(u, "stun", .5, { src, old: 1 });
    if (el === "light" && o.skill && chance(.25)) addSt(u, "blind", 1, { src, old: 1 });
    if (el === "dark" && o.skill && chance(.25)) addSt(u, "weak", 1, { v: .2, src, old: 1 });
  }
  function kill(u, src) {
    if (u.afx === "split" && !u.st.mute) for (const d of [-26, 26]) after(.3, () => addFoe(u.code, u.x + d, u.y + 8, 1));
    u.hp = 0; u.alive = false; u.act = null; u.deadT = b.time; u.st = {}; u.sh = 0; u.guard = false; u.hidden = false; u.sky = u.fly2 = u.lob = null; u.gale = 0; u.lifted = null;
    orig.fell(u); sig.killed(u);
    b.tele = b.tele.filter((t) => t.src !== u || t.free);
    if (src?.man) src.en = Math.min(CFG.energyMax, src.en + 1);
    for (const t of u.tal) if (t[0] === "legacy") after(.1, () => {
      on("area", { x: u.x, y: u.y, r: 200, el: u.el, side: u.side }); near(u.x, u.y, 200, live(other(u))).forEach((x) => hit(u, x, u.mh * t[1], { fixed: 1 }));
      if (t[2] && src?.alive && src !== u && u.lastA) hit(u, src, u.lastA, { fixed: 1 });
      const l = b.units.filter((x) => x.side === u.side && x.man && x !== u).sort((x, y) => x.hp / x.mh - y.hp / y.mh)[0]; if (l) { if (l.alive) heal(l, u.mh * t[1], { by: u }); else revive(l, .5, u); say(l, "獻祭的餘暉", "#c8ff9f", 1); }
    });
    on("kill", { u, src });
  }

  /* ---------- 招式：把 ops 清單變成動作 ---------- */
  const power = (u, o = {}) => (o.as ? (u.d.magic + Math.max(u.d.melee, u.d.ranged)) * .75 : o.s ? u.d.magic : u.kind === "ranged" ? u.d.ranged : u.kind === "magic" && !o.p ? u.d.magic : u.d.melee);
  const typeOf = (u, o = {}) => (o.s || o.as || (u.kind === "magic" && !o.p) ? "m" : "p");
  const low = (u, n = 1) => alliesOf(u).sort((x, y) => x.hp / x.mh - y.hp / y.mh).slice(0, n);
  const dead = (u) => b.units.filter((x) => x.side === u.side && x.man && !x.alive && (!flat || u.deck || x.pen === u.pen));      // 主辦人在舞台上，兩邊都救得到
  /* pick：選一位隊友；沒有用滑鼠指就給自己，電腦操作的人給由人操作的隊友 */
  const whom = (u, t) => (t === "pick" ? [human(u) ? u : live(u.side).find((x) => x.man && human(x) && x !== u) || u] : t === "rand" ? mix(alliesOf(u)).slice(0, 1) : t === "self" ? [u] : t === "others" ? alliesOf(u).filter((x) => x !== u) : t === "low" ? low(u) : t === "low2" ? low(u, 2) : t === "selflow" ? [u, ...low(u, 2).filter((x) => x !== u).slice(0, 1)] : alliesOf(u));
  function strike(u, t, mult, o, slot, m = 1) {
    if (!t?.alive) return;
    if (o.vs && t.el === o.vs[0]) mult *= o.vs[1]; if (o.kinds) mult *= Math.max(1, new Set(b.units.filter((x) => x.alive && x.el).map((x) => x.el)).size); if (o.glow && u.st.shine) o = { ...o, st: o.glow }; if (o.lucky && chance(o.lucky)) { mult *= 1.5; o = { ...o, st: o.more, lucky: 0 }; say(t, "要害！", "#c8a0ff", 1); }
    const el = o.plain ? "" : u.st.tint?.el || o.el || u.artEl || u.el, amt = power(u, o) * mult * m * CFG.skillMul * ((t.boss || o.elite && t.afx) && o.boss ? o.boss : 1);
    if (o.exec && !t.boss && !t.foe?.dummy && t.hp < t.mh * o.exec) { say(t, "收割", "#ff7a90", 1); hit(u, t, t.hp + 1, { skill: 1, fixed: 1, ig: 1, slot }); return; }
    const was = t.hp, a = hit(u, t, amt, { type: typeOf(u, o), skill: 1, el, ig: o.ig, kb: o.kb, slot, single: o.one, ...(o.sure ? { sure: 1 } : {}), ...(o.crit ? { crit: true } : {}) });
    if (!a) return;
    if (o.spill && !t.alive && a > was) { const e = near(u.x, u.y, 460, foesOf(u)).sort((p, q) => p.hp - q.hp)[0]; if (e) after(.2, () => { if (e.alive) { on("strike", { u, t: e, el, wide: 0 }); hit(u, e, a - was, { skill: 1, fixed: 1, ig: 1, slot }); } }); }
    if (o.strip) strip(t, o.strip); if (o.loot) loot(u, t, "art");
    if (o.echo) u.echo = 0;
    if (o.lag && !t.boss && !t.act) t.rest = Math.max(t.rest || 0, o.lag);
    if (o.norev && !t.alive) t.noRev = b.time + o.norev * CFG.round;
    putSt(t, !(o.elite && (t.boss || t.afx)) && o.st, u, m, o.all1 ? { ...o, sure: 1 } : o);
    if (o.lif) { const l = o.own ? u : low(u)[0]; if (l) heal(l, a * o.lif, { quiet: 1, by: u }); }
    if (o.steal) gainMp(u, u.mm * o.steal);
  }
  /* 這一招打得到多遠：far 敵方全體不管多遠，rng 是迷宮原本的距離（近戰 300、其他 460），沒寫的是 330 */
  const reach = (ops) => (ops.some(([, , o]) => o?.far) ? 9999 : ops.reduce((r, [, , o]) => Math.max(r, o?.rng || 0), 0) || 330);
  function run(u, ops, { slot, target, at, quiet, el, m = 1, wide = 1, fx, pet } = {}) {
    const on = fx ? (k, d) => emit(k, { ...d, fx }) : emit; // fx：這招有自己的特效，畫面就不播通用的
    if (el !== undefined) u.artEl = el;
    const E = el || u.el;
    const R = reach(ops), P = at && (target?.alive ? target : within(u, at, Math.min(R, 460)));       // P：滑鼠指的中心；沒有用滑鼠就沒有
    const pal = at && alliesOf(u).filter((x) => dist(x, at) < 40).sort((x, y) => dist(x, at) - dist(y, at))[0], who = (u, t) => !pal ? whom(u, t) : t === "low" || t === "pick" ? [pal] : t === "low2" ? [pal, ...low(u, 2).filter((x) => x !== pal).slice(0, 1)] : t === "selflow" ? [...new Set([u, pal])] : whom(u, t);
    const fallen = () => { const L = dead(u); return at ? L.sort((x, y) => (dist(y, at) < 50) - (dist(x, at) < 50)) : L; };
    let t = target?.alive ? target : at ? ahead(u, at, R) : nearest(u, R);
    if (ops.some(([k]) => MORE[k]?.foe === 1 || MORE[k]?.foe === 2) && !t && !(P && ops.some(([k]) => "hxaG".includes(k)))) { if (!quiet) on("hint", { u, text: nobody(u) }); return false; }
    if (P && !t && ops.some(([k, , o]) => "hxaG".includes(k) || k === "D" && (o?.all || o?.rand || o?.far))) ops = ops.filter(([k, , o]) => k !== "W" && MORE[k]?.foe !== 1 && !("DE".includes(k) && !o?.all && !o?.rand && !o?.far)); else
    if (ops.some(([k, , o]) => "hWLF".includes(k) || ("DE".includes(k) && !o?.all && !o?.rand)) && !t) { if (!quiet) on("hint", { u, text: nobody(u) }); return false; }
    if (ops.some(([k, v, o]) => k === "K" && o?.of && u.hp <= u.mh * v)) { if (!quiet) on("hint", { u, text: "HP 不夠" }); return false; }
    if (!P && ops.every(([k]) => "axDETGVX".includes(k)) && !t) { if (!quiet) on("hint", { u, text: "附近沒有敵人" }); return false; }
    /* 以誰為中心：me 是自己（用滑鼠指就用指的地方）。畫出來的圈和實際判定一樣大 */
    const zone = (o, d) => { const c = o.self ? u : o.me ? P || u : P || t || u, r = (o.rad || d) * wide; if (o.rad) on("mark", { x: c.x, y: c.y, r, el: E, dur: .55 }); return near(c.x, c.y, r, foesOf(u)); };
    const four = ops.some((x) => x[1] === "suzaku") && ops.some((x) => x[1] === "seiryu"), flock = ops.find((x) => x[0] === "V")?.[1], beast = (v) => v === "suzaku" || v === "seiryu" || four && BEAST[v]; // 朱雀、青龍一起來就是四聖
    ops.forEach(([k, v, o = {}]) => {
      if (MORE[k]) return orig.op(u, k, v, o, { t, P, at, pal, slot, el: E, m, wide, ctx: { slot, el, m, wide, fx } });
      if (flock && (k === "h" || k === "a") && t) pets.act(u, flock, t, "hit");
      const el2 = o.el || E, n = Math.min(CFG.art.maxHits, (o.n || 1) + (o.upto ? Math.floor(rng() * (o.upto - o.n + 1)) : 0) + (o.hop && o.jumps ? [0, 0].filter(() => chance(o.jumps)).length : 0));
      if (k === "h" && !t) { // 滑鼠指的方向沒有人：照樣往那邊揮出去
        const g = { x: P.x, y: P.y, h: 50, rad: 10, z: 0 }; if (u.kind === "melee" && !o.s) { const d = Math.min(110, dist(u, P)); if (d > 8) u.dash = { x: (P.x - u.x) / dist(u, P) * d / .14, y: (P.y - u.y) / dist(u, P) * d / .14, t: .14 }; }
        for (let i = 0; i < n; i++) after(.14 + i * .15, () => on("strike", { u, t: g, el: el2, wide: 0 }));
      } else if (k === "h") {
        if (u.kind === "melee" && !o.s) { const d = Math.max(0, dist(u, t) - t.rad - 26); if (d > 8) { u.dash = { x: (t.x - u.x) / dist(u, t) * d / .14, y: (t.y - u.y) / dist(u, t) * d / .14, t: .14 }; u.iv = Math.max(u.iv, .35); } }
        for (let i = 0; i < n; i++) after(.14 + i * .15, () => { const p = { ...o, one: 1, ...(o.last && i < n - 1 ? { st: null } : {}) }; let e = t; if (!e.alive) e = nearest(u, Math.max(330, R)); if (!e) return; if (u.kind === "melee" && !o.s) { on("strike", { u, t: e, el: el2, wide: 0, melee: 1 }); strike(u, e, v, p, slot, m); } else shoot(u, e, 0, { big: 1, el: el2, go: () => { on("strike", { u, t: e, el: el2, wide: 0 }); strike(u, e, v, p, slot, m); } }); });
      } else if (k === "a") {
        const c = o.self ? u : o.me ? P || u : P || t || u, r = (o.rad ? clamp(o.rad, 60, 480) : 150) * wide, x = c.x, y = c.y;
        on("area", { x, y, r, el: el2, slot, side: u.side });
        after(.22, () => { const L = near(x, y, r, foesOf(u)), part = o.split && L.length > 1 ? Math.max(.35, 1.6 / L.length) : 1; for (let i = 0; i < n; i++) after(i * .18, () => L.forEach((e) => strike(u, e, v * part, o.els || o.last ? { ...o, el: o.els?.[i] || o.el, st: o.last && i < n - 1 ? null : o.st } : o, slot, m))); });
      } else if (k === "x") {
        let was = null; // hop：在敵人之間彈跳，下一下優先跳到別的敵人
        for (let i = 0; i < n; i++) after(.1 + i * .16, () => { const L = (P ? near(P.x, P.y, (o.rng ? 260 : 200) * wide, foesOf(u)) : near(u.x, u.y, (o.rng || 300) * wide, foesOf(u))).filter((e) => can(u, e)); if (!L.length) return; let e = L[Math.floor(rng() * L.length)]; if (o.asc) e = L.sort((x, y) => x.hp - y.hp)[Math.min(i, L.length - 1)]; if (o.hop) { e = was ? L.filter((x) => x !== was && (!o.jump || dist(x, was) < o.jump * wide)).sort((x, y) => dist(x, was) - dist(y, was))[0] || was : t?.alive ? t : e; if (was && was !== e) on("chain", { a: was, b: e }); was = e; if (!e.alive) return; } const p = pet || flock; if (p) pets.act(u, p, e, "hit"); on("strike", { u, t: e, el: el2, wide: 0, small: 1 }); strike(u, e, v, o, slot, m); });
      } else if (k === "H") {
        if (o.rev) fallen().slice(0, o.t === "low" || o.one ? 1 : o.t === "low2" ? 2 : u.whole ? 99 : 9).forEach((x) => { emit("aid", { L: [x], u }); revive(x, o.rv ?? clamp(o.of === "m" ? v : .3, .1, 1), u); });
        const L = who(u, o.t); on("buff", { L, k: o.rev ? "revive" : "heal", all: L.length > 1, u });
        L.forEach((x) => heal(x, (o.of === "m" ? x.mh * v : o.of === "u" ? u.mh * v : (o.of === "a" ? Math.max(u.d.melee, u.d.ranged) : u.d.heal) * v * CFG.healMul) * m, { over: o.over, by: u }));
        if (slot && slot !== "burst" && u.st.duet) L.forEach((x) => orig.sing(u, (s) => heal(x, (o.of === "m" ? x.mh : u.d.heal * CFG.healMul) * v * m * .5, { by: s })));
      } else if (k === "M") { const L = who(u, o.t); on("buff", { L, k: "buff", all: L.length > 1, u }); L.forEach((x) => { if (x.mm) { const g = Math.min(x.mm - x.mp, o.of === "m" ? x.mm * v : o.of === "s" ? share(u, v) : v); x.mp += g; say(x, "MP +" + Math.round(g), "#8fc8ff"); } }); }
      else if (k === "B") { const L = who(u, o.t); on("buff", { L, k: v === "dr" || v === "invinc" ? "shield" : "buff", all: L.length > 1, u, st: v }); L.forEach((x) => { if (addSt(x, v, o.r || 2, { v: o.v, src: u, m, abs: 1, cap: o.cap })) { if (o.int) x.st[v].flat = u.d.magic * o.v * m / 5; if (o.h) x.st[v].h = 1; } if (beast(v) && x.st[v]) { x.st[v].pet = 1; if (x !== u) say(x, `${PETS[BEAST[v]].n}護身`, PETS[BEAST[v]].col); } }); if (beast(v)) pets.call(u, BEAST[v], secs(v, o.r)); }
      else if (k === "Y") sig.grow(v);
      else if (k === "A") { const L = who(u, o.t); on("buff", { L, k: "buff", all: L.length > 1, u, st: "atkup" }); L.forEach((x) => sig.boon(u, x, v, o.r, o.strong, m, o.k)); }
      else if (k === "X") sig.dart(u, v, { slot, m: m * (o.k || 1), last: o.k, wide, P });
      else if (k === "S") { const L = who(u, o.t); on("buff", { L, k: "shield", all: L.length > 1, u }); L.forEach((x) => shield(x, (o.of === "n" ? v : o.of === "m" ? x.mh * v : (o.s ? u.d.heal : u.d.melee) * v * CFG.shieldMul) * m, u)); }
      else if (k === "C") { const L = who(u, o.t); emit("aid", { L, u }); L.forEach((x) => cleanse(x, v)); }
      else if (k === "R") { const L = dead(u); if (L.length) { on("buff", { L, k: "revive", all: L.length > 1, u }); L.forEach((x) => revive(x, v, u)); } else { const L = who(u, "low"); on("buff", { L, k: "shield", u }); L.forEach((x) => addSt(x, "deathless", 1, { src: u })); } }
      else if (k === "D") { const L = o.far ? foesOf(u) : o.all ? zone(o, 200) : o.rand ? mix(near(u.x, u.y, 330, foesOf(u))).slice(0, o.rand) : [t]; L.forEach((e) => { on("debuff", { u: e, st: Array.isArray(v[0]) ? v[0][0] : v[0], el: el2 }); putSt(e, v, u, m, o); }); }
      else if (k === "E") (o.all ? o.rad ? zone(o, 330) : near(u.x, u.y, 330, foesOf(u)) : [t]).forEach((e) => strip(e, v));
      else if (k === "K") u.hp = Math.max(1, Math.round(o.of ? u.hp - u.mh * v : u.hp * (1 - v)));
      else if (k === "nab") foesOf(u).filter((e) => !e.hidden).forEach((e) => loot(u, e, "art"));
      else if (k === "Q") { const L = alliesOf(u); on("buff", { L, k: "buff", all: L.length > 1, u }); L.forEach((x) => { for (const k in x.cd) if (x.cd[k] < 9999) x.cd[k] = 0; }); say(u, "冷卻歸零", "#c9a2ff", 1); }
      else if (k === "Z") { const L = v.filter(([, x]) => t || !"hax".includes(x[0])), z = L[Math.floor(rng() * L.length)]; say(u, "抽到「" + z[0] + "」", "#c9a2ff", 1); run(u, z.slice(1), { slot, target: t, at, quiet: 1, el: E, m, wide, fx }); }
      else if (k === "U") who(u, o.t).forEach((x) => { if (!x.grown && !x.post) { x.grown = 1; x.mh = Math.round(x.mh * (1 + v)); say(x, "HP 上限提高", "#8fe07a"); } });
      else if (k === "W") { say(t, "死亡宣告 " + v, "#b09aff", 1); on("debuff", { u: t, st: "magic", el: el2 }); b.dooms.push({ u, t, end: b.time + v, go: (t) => { if (t.hidden) return; if (t.boss || t.man || t.foe?.dummy || t.afx) { hit(u, t, Math.min(t.hp * o.boss, (u.d.lv || b.foeLv) * o.lv) * m, { skill: 1, fixed: 1, ig: 1, slot, ...(flat ? {} : { exact: 1 }) }); addSt(t, "noheal", 2, { src: u }); } else if (flat) hit(u, t, 1, { skill: 1, fixed: 1, slot }); else { const cut = Math.round(t.hp - 1); record(u, t, cut, { skill: 1, slot }); t.hp -= cut; say(t, "宣告成真", "#b09aff", 1); } } }); }
      else if (k === "T") { near(u.x, u.y, o.rad || 330, foesOf(u)).forEach((e) => { addSt(e, "taunt", o.r || 1, { src: u, abs: 1, sure: o.sure }); if (o.only) addSt(e, "magic", 0, { sec: secs("taunt", o.r || 1), src: u, sure: 1 }); }); on("taunt", { u, r: o.rad || 330 }); }
      else if (k === "O") who(u, o.t).forEach((x) => { if (x.man) { x.sta = Math.min(x.sm, x.sta + v); x.tired = false; if (human(x)) say(x, "耐力 +" + Math.min(v, x.sm), "#ffe08a"); } });
      else if (k === "I") hurtBy(u, t, v, o, slot);                                                      // 最大 HP 的幾成，固定傷害
      else if (k === "J") crowd ? foesOf(u).forEach((e) => addSt(e, "stun", 0, { sec: v })) : halt(u, v);
      else if (k === "L") { if (!sig.raise(u, t, power(u) * CFG.skillMul * m, v, o)) run(u, o.alt, { slot, target: t, at, quiet: 1, el: E, m, wide, fx }); }
      else if (k === "F") air.well(u, v, { rad: o.rad * wide, go: (e, v) => strike(u, e, v, o, slot, m) });
      else if (k === "G") { const c = P || t || u, x = o.self ? u.x : c.x, y = o.self ? u.y : c.y; near(x, y, 220 * wide, foesOf(u)).forEach((e) => { if (!e.boss && !e.foe?.fix) { e.kx += (x - e.x) * 4; e.ky += (y - e.y) * 4; } }); }
      else if (k === "P") { for (let i = 1; i <= Math.min(20, o.n); i++) after(o.every * i, () => { if (u.alive && !b.over) { on("pet", { u, el: el2 }); run(u, v, { slot, quiet: 1, el: E, m, wide, pet: o.pet }); } }); if (o.pet) { on("summon", { u }); pets.call(u, o.pet, o.every * o.n + .6); } }
      else if (k === "V") pets.call(u, v, o.sec); // 只出現、陪在旁邊；同一招的攻擊由牠去打
    });
    return true;
  }

  const sharpEye = (u) => u.tal?.find((t) => t[0] === "sureHit")?.[1] || 0;
  const nobody = (u) => (foesOf(u).some((e) => !can(u, e) && dist(u, e) < 460) ? "敵人在空中，近戰打不到" : "附近沒有敵人");
  function hurtBy(u, e, v, o, slot) { if (e?.alive) hit(u, e, Math.min(e.mh * v, u.d.magic * o.cap * CFG.skillMul), { skill: 1, fixed: 1, slot }); }

  /* ---------- 時間暫停 ----------
     b.halt＝{ u 施放的人, t 停了幾秒, q 這段時間排的事, dealt BOSS 被打掉多少 }。b.time 不走，只有施放的人和他的飛行物會動 */
  const CLOCK = ["rollT", "forT", "atkT", "staT", "comboT", "flyCd", "galeCd", "missT", "revT", "s4cd", "s4", "qcT", "lhT", "trapT", "condT"];
  function halt(u, sec) { b.halt = { u, t: 0, len: sec, q: [], dealt: 0 }; say(u, "時間暫停！", "#cfe0ff", 1); on("halt", { u, sec }); }
  function haltStep(dt) {
    const h = b.halt, u = h.u; h.t += dt; b.burstT -= dt; for (const k of CLOCK) if (u[k]) u[k] -= dt; if (u.fly2) u.fly2.end -= dt;
    const due = h.q.filter((s) => s.t <= h.t); if (due.length) { h.q = h.q.filter((s) => s.t > h.t); due.forEach((s) => { if (!b.over) s.f(); }); }
    if (u.alive) { status(u, dt); body(u, dt); } man(u, dt); fly(dt, u);
    if (h.t < h.len && u.alive && !b.over && live(other(u)).length) return;
    h.q.forEach((s) => b.sched.push({ t: b.time + Math.max(0, s.t - h.t), f: s.f })); if (h.t > 1e8) say(live(other(u))[0] || u, "掙脫了！", "#cfe0ff", 1); b.halt = null; on("halt", { u, end: 1 });
  }

  /* 飛行物 */
  function shoot(u, t, amt, o = {}) {
    const s = o.from || u, y = s.y - (u.fly ? u.h : 0), d = dist(s, t) || 1, a = o.a ?? Math.atan2(t.y - s.y, t.x - s.x), sp = o.sp || 430;
    b.proj.push({ x: s.x + Math.cos(a) * 14, y: s.y + Math.sin(a) * 8, z: u.h * .45, a, sp, src: u, t: o.a === undefined ? t : null, side: u.st.charm ? u.side : other(u), life: o.a === undefined ? 1.4 : o.life || 1.3, amt, o, el: o.el || u.el, big: o.big, img: o.img, r: o.big ? 14 : 9, d, y0: y, z0: u.h * .45, arc: u.sig === "archer" && !!t && u.lock === t });
  }

  /* ---------- 會員操作（隊友的 AI 也走這裡） ---------- */
  /* 耐力：drain 直接扣；spend 不夠就不能做 */
  const free = (u) => u.ai || b.auto;
  function drain(u, v, wait = CFG.staWait) { if (free(u) || u.st.tireless) return; if (sprint(u)) return; if (u.st.boost) v *= .5; v *= pace(u, 2) * (u.tal.find((t) => t[0] === "light")?.[1] || 1); u.sta = Math.max(0, u.sta - v); u.staT = b.time + wait; if (u.sta <= .5 && !u.tired) { u.sta = 0; u.tired = true; u.guard = false; say(u, "沒力了…", "#ff9a7a", 1); on("tired", { u }); } }
  const able = (u, v) => { if (free(u) || !u.tired && u.sta >= v) return true; on("hint", { u, text: u.tired ? "喘口氣，等耐力回來" : "耐力不夠" }); return false; };
  /* 起跑衝刺：每場戰鬥前 t[1] 秒速度 +t[2]、不怕停止和緩速、不耗耐力 */
  const sprint = (u) => { const t = u.tal.find((t) => t[0] === "sprint"); return t && b.time - (b.waveT || 0) < t[1] ? t[2] : 0; };
  /* 天狗的步伐：每 10 秒快一點、少耗一點耐力。pace[1] 每次幾成、[2] 上限、[3] 耐力 */
  const pace = (u, k) => { const t = u.tal.find((t) => t[0] === "pace"); return !t ? 1 : k === 2 ? t[3] : 1 + Math.min(t[2], t[1] * Math.floor(b.time / CFG.every)); };
  const busy = (u) => stopped(u) || u.st.idle || u.act || u.dash || u.hurt > .1;
  /* 機械師的血紅戰甲在場：普攻、重擊、招式都由戰甲出手，機械師自己照樣走動（使用者 2027-01-01）。回傳戰甲，沒有就是 null */
  const mate = (u) => b.pets.find((p) => p.u === u && p.k === "redmech" && b.time < p.end) || null;
  const RANGE = { melee: 34, ranged: 270, magic: 250 };
  function look(u, p) { const x = p.x - u.x, y = p.y - u.y; u.dir = Math.sign(x) || u.dir; u.face = Math.abs(y) > Math.abs(x) * 1.4 ? (y < 0 ? 1 : 0) : 2; }
  function aim(u, r) { const p = pointer(u); if (p) { look(u, p); return locked(u, r); } const t = nearest(u, r); if (t) { u.dir = Math.sign(t.x - u.x) || u.dir; u.face = Math.abs(t.y - u.y) > Math.abs(t.x - u.x) * 1.4 ? (t.y < u.y ? 1 : 0) : 2; } return t; }
  const range = (u) => RANGE[u.kind] + sig.reach(u);
  function attack(u, heavy) {
    if (busy(u) || !heavy && u.atkT > b.time || heavy && u.z > 0 && !u.fly2 || !u.alive) return false;   // 跳起來也能普攻，重擊要在地上或飛著
    if (sig.throwNow(u) || air.dive(u)) return true;
    reveal(u); if (!heavy && sig.dartAtk(u)) return true;
    const P = pointer(u), pa = P && angle(u, P), locked = sig.lockOn(u, RANGE[u.kind] + 14); if (locked) { u.dir = Math.sign(locked.x - u.x) || u.dir; u.face = Math.abs(locked.y - u.y) > Math.abs(locked.x - u.x) * 1.4 ? (locked.y < u.y ? 1 : 0) : 2; }
    const t = locked || aim(u, heavy && u.kind === "melee" ? CFG.heavyArea : range(u) + (heavy ? 60 : 14)), i = heavy ? 3 : u.comboT > b.time ? u.combo % 3 : 0, dur = (heavy ? .52 : (i === 2 ? .42 : .3) * CFG.atkGap) / u.d.aspd * (u.st.haste ? .75 : 1) * (u.st.slow ? 1.3 : 1) * (orig.wraith(u) ? .5 : 1);
    u.guard = false; u.combo = i + 1; u.act = { k: "atk", i, t: 0, dur, at: dur * (heavy ? .45 : .35), free: heavy ? 1e9 : dur * CFG.atkFree, toss: !!CFG.toss[u.sig], bot: mate(u), to: t || P || { x: u.x + u.dir * 99, y: u.y } };
    if (!heavy) { u.atkT = b.time + dur; u.comboT = u.atkT + .55; }   // 揮完可以先走動、防禦，下一下要等 atkT
    if (heavy) { u.chg = null; on("heavy", { u }); }
    u.act.go = () => {
      const m = heavy ? .9 * CFG.heavyMul : [.5, .5, .9][i], type = u.kind === "magic" ? "m" : "p", amt = power(u) * m * (CFG.basic[u.sig] || 1), el = u.st.tint?.el || (heavy || i === 2 ? u.el : "");
      if (heavy) { air.heavy(u); if (sig.heavy(u, amt)) return; } else if (i === 2) sig.third(u);
      if (u.kind === "melee") {
        const L = foesOf(u).filter((e) => { const dx = e.x - u.x, dy = e.y - u.y, d = Math.hypot(dx, dy) - e.rad; return heavy ? d < CFG.heavyArea : d < 46 + sig.reach(u) && (e === t || (pa !== null ? d < 0 || dx * Math.cos(pa) + dy * Math.sin(pa) > 0 : d < 10 || (u.face === 2 ? dx * u.dir > 0 : u.face === 1 ? dy < 0 : dy > 0))); });
        on("swing", { u, i, hit: L.length, heavy, a: pa });
        L.forEach((e) => hit(u, e, amt, { type, el, heavy, fin: heavy || i === 2, kb: heavy ? (u.spin > b.time ? 0 : CFG.heavyPush) : sig.spear(u, e, i) || (i === 2 ? 110 : 40) }));
      } else {
        const e = t?.alive ? t : null, bot = mate(u), a = e ? heavy ? Math.atan2(e.y - (bot || u).y, e.x - (bot || u).x) : undefined : pa !== null ? pa : u.face === 2 ? (u.dir > 0 ? 0 : Math.PI) : u.face ? -Math.PI / 2 : Math.PI / 2;
        on("shoot", { u, i, heavy });
        const toss = CFG.toss[u.sig], far = !heavy && !e && toss?.aim && P ? clamp(dist(u, P), 40, 300) : 300;      // 拋的東西落在滑鼠點的地方
        shoot(u, e || { x: u.x, y: u.y }, amt * 1.05, { from: bot, img: bot && "fire", toss: toss && u.sig, len: far, a, type, el, fin: heavy || i === 2, heavy, big: heavy, pierce: heavy, sp: heavy ? 640 : 0, kb: heavy ? 60 : 30, life: heavy ? CFG.heavyReach / 640 : far / 430 });
      }
    };
    return true;
  }
  /* 隱身的人出手就現形 */
  function reveal(u) { if (u.st.hide) { delete u.st.hide; say(u, "現形！", "#cfd8ff"); } }
  /* 重現類的招式（漫畫家）：我方最近幾秒內傷害最高的那一次主動技能，一樣高就用比較新的。重現出來的不再記錄，所以不會重現自己 */
  function scene(u, A = u.arts.active2) {
    if (!A?.replay) return null; let best = null;
    for (const x of b.shots) if (x.side === u.side && b.time - x.t <= A.replay && x.dmg > 0 && (!best || x.dmg >= best.dmg)) best = x;
    return best;
  }
  /* 實際要放的招式：重現的換成那一招的效果、屬性和特效；MP、冷卻、詠唱仍是自己的 */
  const played = (u, A) => { const c = A?.mimic && copied(u, A.mimic); if (c) return { ...A, ops: c.solo && !human(u) ? c.solo : c.ops, solo: null, el: c.el, fx: c.fx, mp: c.mp, cd: c.solo && !human(u) ? c.cdSolo : c.cd, show: c.n, how: "模仿", ...(u.sig === "mortal" && c.mp > 1 ? { mp: c.mp - 1 } : {}) }; const x = scene(u, A)?.A; return x ? { ...A, ops: x.ops, el: x.el, fx: x.fx, show: x.n } : A; };
  /* 模仿（凡人）：滑鼠指的隊友的招式；沒有指就是隊友最近放過的，再沒有就是第一位有招可學的隊友。k 是 "active" 或 "burst" */
  function copied(u, k) {
    const good = (a) => a?.ops?.length && !a.p && !a.mimic && !a.replay && !a.uses, of = (x) => (k === "burst" ? [x.arts.burst] : [x.arts.active1, x.arts.active2]).find(good), L = alliesOf(u).filter((x) => x !== u && x.man && of(x)), P = pointer(u), p = P && L.filter((x) => dist(x, P) < 40).sort((x, y) => dist(x, P) - dist(y, P))[0]; if (p) return of(p);
    if (k !== "burst") for (let i = b.shots.length - 1; i >= 0; i--) { const x = b.shots[i]; if (x.side === u.side && x.by !== u && good(x.A)) return x.A; }
    return L[0] ? of(L[0]) : null;
  }
  b.now = (u, slot) => { const A = played(u, u.arts[slot]); return A && { A, mp: fee(u, A), calls: A.ops?.some(([k]) => k === "armor") && !(u.armT > b.time), left: u.arts[slot].uses ? u.arts[slot].uses - (u.used?.[slot] || 0) : null }; };   // 按鈕顯示：現在會放哪一招、花多少、剩幾次
  function art(u, slot) {
    const A = played(u, u.arts[slot] || {});
    if (!A.ops || !u.alive || stopped(u) || (u.act && u.act.k !== "atk")) return false;
    if (u.st.idle) { on("hint", { u, text: "休眠中，暫時不能出手" }); return false; }
    if (A.p) { on("hint", { u, text: "這招是被動，會自動生效" }); return false; }
    if (A.uses && (u.used?.[slot] || 0) >= A.uses) { on("hint", { u, text: `這招一場只能用 ${A.uses} 次` }); return false; }
    if (A.doll && (u.tal0 || u.tal).some(([k]) => k === "doll") && !(u.pup > 0 || u.wall > 0)) { on("hint", { u, text: "操偶壞了，先補血或放極限爆發修好" }); return false; }
    if (slot === "burst" && u.st.seal) { on("hint", { u, text: "極限爆發被封印" }); return false; }
    if (sig.noDart(u, A.ops)) { on("hint", { u, text: "星鏢不夠，先普攻撿鏢" }); return false; }
    if (u.st.magic) { on("hint", { u, text: "被封印，暫時不能放招式" }); return false; }
    if (slot === "burst") { if (u.en < CFG.energyMax) { on("hint", { u, text: "能量還沒滿" }); return false; }
      if (!crowd && (b.time < b.burstT || b.line.length && b.line[0] !== u)) { if ((human(u) || b.auto && u === b.me) && !b.line.includes(u)) { b.line.push(u); on("hint", { u, text: "爆發排隊中" }); } return false; }
    } else {
      if (u.cd[slot] > 0) { on("hint", { u, text: "冷卻中" }); return false; }
      if (b.halt && A.ops.some(([k]) => k === "J")) return false;
      if (u.mp < fee(u, A)) { on("hint", { u, text: A.mp > u.mm ? `MP 上限不夠（要 ${A.mp}）` : "MP 不足" }); return false; }
    }
    const no = orig.ready(u, A.ops, pointer(u)); if (no) { on("hint", { u, text: no }); return false; }
    const offensive = A.ops.every(([k]) => k === "armor" || "haxDETGWLFX".includes(k) || MORE[k]?.foe), t = aim(u, reach(A.ops)), at = pointer(u);
    if (offensive && !t && !(at && nearest(u, reach(A.ops)))) { on("hint", { u, text: nobody(u) }); return false; }
    u.guard = false; u.chg = null;
    const T = A.chant || 0, cast = (A.cast ?? (A.magic ? (slot === "burst" ? CFG.castBurst : CFG.castMagic) : .18)) * u.d.cast * (u.st.haste ? .8 : 1);
    u.act = { k: A.magic || T ? "cast" : "ready", bot: mate(u), to: t || at, slot, t: 0, dur: Math.max(.1, cast), target: t, at, T, n: A.n, el: A.el || u.el, hold: T > 0 && (!(u.ai || b.auto) || calm(u, T)), need: T ? CFG.chantTime[T] * Math.max(CFG.chantLeast * (u.sig === "mgirl" ? 1.5 : 1), u.d.cast * (u.st.haste ? .7 : 1)) : 0 };
    if (slot === "burst" && !crowd) b.burstT = b.time + CFG.burstGap;
    on("cast", { u, slot, art: A, dur: u.act.dur, magic: A.magic, T });
    return true;
  }
  /* 隊友要不要把招式唸完：只唸終極法術、一次一個人唸，有人快倒下時先放出去（原作的判斷） */
  const calm = (u, T) => T === 3 && !live(u.side).some((x) => x !== u && x.act?.T === 3 && x.act.hold) && alliesOf(u).every((x) => x.hp > x.mh * .45) && !dead(u).length;
  /* 一定要指著一個敵人才放得出來的招：滑鼠指著空地時改打開始唸時的目標，不讓整段詠唱白費 */
  const lone = (ops) => !ops.some(([k, , o]) => "hxaG".includes(k) || MORE[k]?.foe === 2 || o?.all) && ops.some(([k]) => "WLFDE".includes(k) || MORE[k]?.foe === 1);
  /* 詠唱中可以一直改目標（使用者 2026-12-30）：看滑鼠、搖桿、鎖定現在指哪裡，都沒有就用開始唸時選的 */
  const steer = (u, A, c, p = u.man && human(u) ? input(u).aim : null) => { if (!p) return { at: c.at, target: c.target }; const at = p.free ? { x: p.x, y: p.y } : null, e = locked(u, reach(A.ops), p); return { at, target: e || (at && !lone(A.ops) ? null : c.target) }; };
  /* 正在唸的招式現在放開會打在哪裡：{ x, y, r 一般施放的半徑, wide 唸滿放大幾倍, far 離自己最遠多遠, full 唸滿了, el }；不是能指定位置的範圍招式就是 null。中心和半徑要跟 run、orig.js 的算法一樣。p 是畫面這一刻的瞄準（連線時比 u.input 新） */
  function casting(u, p) {
    const c = u.act, A = u.alive && c?.k === "cast" && c.T && c.hold && played(u, u.arts[c.slot]); if (!A?.ops) return null;
    const { at, target } = steer(u, A, c, p), R = reach(A.ops), far = Math.min(R, 460), good = target?.alive ? target : null, t = good || (at ? ahead(u, at, R) : nearest(u, R)), P = at && (good || within(u, at, far)); let best = null;
    const put = (m, r) => { if (!best || r > best.r) best = { x: m.x, y: m.y, r }; };
    const scan = (ops) => { for (const [k, v, o = {}] of ops) {
      if (o.self) continue; const mid = o.me ? P || u : P || t || u;
      if (k === "later") scan(v); else if (k === "a") put(mid, o.rad ? clamp(o.rad, 60, 480) : 150); else if (k === "D" && o.all && !o.far) put(mid, o.rad || 200); else if (k === "E" && o.all && o.rad) put(mid, o.rad); else if (k === "G") put(mid, 220);
      else if (k === "x") P ? put(P, o.rng ? 260 : 200) : put(u, o.rng || 300); else if (k === "worsen") put(P || u, 320); else if (k === "grudge" || MORE[k]?.foe && o.all) put(P || t || u, o.rad || 260);
    } }; scan(human(u) || !A.solo ? A.ops : A.solo);
    return best && { ...best, wide: CFG.chantArea[c.T] || 1, far, full: c.t >= c.need, el: A.el || u.el, act: c };
  }
  /* full：唸完的等級，0 是一般施放 */
  function release(u, slot, target, full = 0, at = null) {
    const A = played(u, u.arts[slot]); if (!A) { u.act = null; return; }
    const S = sig.cast(u, slot, A); reveal(u);
    if (A.solo && !human(u)) S.ops = A.solo;       // 時間暫停會把大家定住，電腦隊友用原本的暈眩
    u.act = { k: "skill", slot, t: 0, dur: slot === "burst" ? .6 : .38 };
    if (full) on("chantDone", { u, T: full, el: A.el || u.el, n: A.n }); else on("castEnd", { u });
    u.whole = !!u.deck && slot === "burst"; const done = run(u, S.ops, { slot, target, at, el: A.el || "", m: CFG.chantMul[full] || 1, wide: CFG.chantArea[full] || 1, fx: A.fx }); u.whole = false; if (!done) { u.act = null; return; } if (u.act) { u.act.bot = mate(u); u.act.to = target || at; }
    if (A.show) say(u, `${A.how || "重現"}「${A.show}」！`, "#ffe27a", 1);
    if (slot !== "burst") { b.shots = b.shots.filter((x) => b.time - x.t <= 60); (u.shot ||= {})[slot] = null; if (!A.replay) b.shots.push(u.shot[slot] = { side: u.side, by: u, t: b.time, dmg: 0, A: A.mimic ? { ...A, mimic: null } : u.arts[slot] }); }
    (u.used ||= {})[slot] = (u.used[slot] || 0) + 1; orig.spark(); if (slot === "burst") orig.mend(u, 1e9);
    if (slot === "burst") { u.en = full ? CFG.chantEnergy : 0; u.iv = Math.max(u.iv, .9); } else { if (!S.free && !u.tal.some((t) => t[0] === "save" && luck(u, t) && (say(u, "節省！", "#8fc8ff"), 1))) u.mp -= Math.min(u.mp, Math.round(fee(u, A) * (u.tal.find((t) => t[0] === "thrift")?.[1] || 1))); u.cd[slot] = S.now ? 0 : (A.solo && human(u) ? A.cd : cdUse((A.solo ? A.cdSolo : A.cd) - plain(u, A) * CFG.cost.cd, u.d)) * (full ? CFG.chantCd : 1); u.free1 = 0; }
    on("art", { u, slot, art: A, full, t: target?.alive ? target : nearest(u, 330), at: at && (target?.alive ? target : within(u, at, 330)) });
    for (const x of alliesOf(u)) for (const t of x.tal) if (t[0] === "castHeal" && !(t[3] && x.chT > b.time) && luck(x, t)) x.chT = b.time + (t[3] || 0), heal(low(u)[0], x.d.heal * t[2] * CFG.healMul, { by: x });
    for (const t of u.tal) if (t[0] === "again" && slot !== "active1" && luck(u, t)) after(.5, () => { const e = nearest(u, 330); if (e) { say(u, "追加一擊", "#b08cff"); strike(u, e, 1.5, {}, slot); } });
  }
  function roll(u, x, y) {
    if (!u.alive || stopped(u) || u.st.root || u.rollT > b.time && !sig.flash(u) || u.z > 0 || u.act?.k === "roll" || !able(u, CFG.staRoll)) return false;
    drain(u, CFG.staRoll);
    if (u.act?.k === "cast") { say(u, "取消詠唱", "#cccccc"); on("castEnd", { u }); u.act = null; }
    if (!x && !y) { x = u.face === 2 ? u.dir : 0; y = u.face === 2 ? 0 : u.face ? -1 : 1; }
    const d = Math.hypot(x, y) || 1; u.act = { k: "roll", t: 0, dur: CFG.rollTime, x: x / d, y: y / d }; u.iv = Math.max(u.iv, CFG.rollSafe); u.dodged = false; u.rollT = b.time + CFG.rollCd; u.guard = false; if (x) u.dir = Math.sign(x); u.face = 2;
    on("roll", { u }); sig.rolled(u); return true;
  }
  const float = (u) => (u.sig === "astron" ? CFG.sig.float : 1);   // 太空人：跳原本的高度，時間變長
  function jump(u) { if (u.z > 0) return air.jump(u) || sig.blink(u); if (!u.alive || busy(u) || u.st.root || u.z > 0 || !able(u, CFG.staJump)) return false; drain(u, CFG.staJump); u.low = u.man && u.sig !== "astron"; u.vz = CFG.jumpV / float(u) * (u.low ? CFG.jumpLow : 1); u.z = .1; on("jump", { u }); sig.cook(u, "jump"); return true; }

  /* 現在能走多快（每秒），不能走是 0。stride 也給連線的預先移動用（lead.js），所以只能讀、不能改狀態 */
  const pace1 = (u) => u.mv * (u.guard ? CFG.guardMove : u.chg?.t >= CFG.heavyShow ? CFG.heavyMove : u.tired ? CFG.tiredMove : 1) * (u.st.haste ? 1.25 : 1) * (u.st.boost ? 2 : 1) * pace(u, 1) * (1 + sprint(u)) * (u.st.slow ? .6 : 1) * (1 - frail(u)) * (u.hurt > .1 ? .3 : 1) * sig.speed(u) * (crowd?.wet && !(u.z > 0) && crowd.wet(u.x, u.y) ? .55 : 1) * (u.swift || 1) * (u.grown2 || 1) * (orig.wraith(u) ? 2 : 1);      // swift：頁面自己加的移動倍率（ox/war.js 的加速球）
  const walks = (u) => !stopped(u) && !u.st.root && (!u.act || u.act.k === "skill" || u.act.k === "atk" && u.z > 0 || u.act.bot) && !u.dash;
  const stride = (u) => (!u.alive || u.hidden || u.held || b.over || b.halt && b.halt.u !== u ? 0 : u.foe?.dragon ? (u.act || stopped(u) || u.st.root ? 0 : dragons.pace(u)) : walks(u) ? pace1(u) : 0);
  function man(u, dt) {
    if (!u.alive) { u.sit = false; return; }
    if (u.lifted) { u.vz = 0; u.moving = false; u.guard = false; return; }     // 被舉起來、漂浮中
    for (const k in u.cd) if (u.cd[k] > 0) u.cd[k] -= dt * (u.st.haste ? 1.25 : 1) * (u.st.quick ? 3 : 1);
    u.restT = (u.restT || 0) + (u.sit ? dt / CFG.regen.sit : dt); if (u.restT >= CFG.regen.every) { u.restT -= CFG.regen.every; const f = mpFast(u); if (f && u.mp < u.mm) tell(u, "mpUp"); gainMp(u, u.mm * CFG.regen.mp * (1 + f)); if (u.hp < u.mh) heal(u, u.mh * CFG.regen.hp, { quiet: 1 }); }
    u.en = Math.min(CFG.energyMax, u.en + CFG.energySec * dt);
    if (u.soon && (u.soon < b.time || !(u.atkT > b.time) && attack(u) && (sig.cook(u, "atk"), true))) u.soon = 0;   // 還沒輪到下一下就先按了：記住半秒，輪到就揮
    const self = human(u), I = input(u);
    let [x, y, guard, atk] = self ? [I.x, I.y, I.guard, I.atk] : think(u, dt);
    if (u.st.confuse) { x = -x; y = -y; }
    if (b.peace) atk = guard = false;
    if (u.sit && (Math.hypot(x, y) > .15 || atk || guard || u.act || u.dash || u.z > 0 || stopped(u))) u.sit = false;      // 走動、出手、被控制就站起來
    // 按住攻擊：先打一下，接著蓄力，蓄滿後放開就是重擊；蓄力時可以走動，速度減半
    if (atk) {
      u.chg ||= { t: 0, need: CFG.heavyTime };
      if (guard || stopped(u) || u.act && u.act.k !== "atk") u.chg = null; // 做別的動作就重新蓄
      else { u.chg.t += dt; if (!u.chg.full && u.chg.t >= u.chg.need) { u.chg.full = 1; on("charged", { u }); } }
    } else if (u.chg && (!u.chg.full || (u.chg.late = (u.chg.late || 0) + dt) > .5 || !able(u, CFG.staHeavy) || attack(u, true) && (drain(u, CFG.staHeavy), true))) u.chg = null;
    if (u.sta < u.sm && b.time >= u.staT) u.sta = Math.min(u.sm, u.sta + u.d.staGain * (u.st.staup ? 2 : 1) * dt);
    if (u.tired && u.sta >= CFG.staBack) u.tired = false;
    u.guard = guard && !u.tired && !u.act && !stopped(u) && u.z <= 0; if (u.guard && !u.guardT) on("guardUp", { u }); u.guardT = u.guard ? (u.guardT || 0) + dt : 0; if (u.guard) drain(u, CFG.staGuard * dt); else u.parried = false;
    if (!air.height(u, dt) && (u.z > 0 || u.vz > 0)) { u.z += u.vz * dt; u.vz -= CFG.gravity / (float(u) * float(u)) * (u.low ? CFG.jumpLow : 1) * dt; if (u.z <= 0) { u.z = 0; u.vz = 0; } }
    if (u.act?.done && u.act.t >= u.act.free && (guard || Math.hypot(x, y) > .15)) u.act = null;
    const A = u.act;
    if (A) {
      A.t += dt;
      if (A.k === "roll") move(u, A.x * CFG.rollDist / A.dur * dt, A.y * CFG.rollDist / A.dur * dt);
      if (A.k === "atk" && !A.done && A.t >= A.at) { A.done = 1; A.go(); }
      if (A.k === "cast" && A.T && self && I.hold !== A.slot) { if (A.hold && A.t >= A.need) A.let = 1; else A.hold = false; }
      const wait = A.k === "cast" && A.T && A.hold && self && I.keep && !A.let;      // 設定「唱滿後等放開」：唸滿先維持著，放開按鍵才施展、扣 MP
      if (wait && !A.full && A.t >= A.need) { A.full = 1; on("chantReady", { u }); }
      if (!wait && A.t >= (A.hold ? A.need : A.dur) && u.act === A) { u.act = null; if (A.k === "atk") u.comboT = Math.max(u.comboT || 0, b.time + .55); if (A.k === "cast" || A.k === "ready") { const q = played(u, u.arts[A.slot]), c = A.T && q?.ops ? steer(u, q, A) : A; if (A.T && c.at) look(u, c.at); release(u, A.slot, c.target, A.hold ? A.T : 0, c.at); } }
    }
    if (road && self !== true && u.ai) [x, y] = road.slip(u, x, y, b.time);
    const len = Math.hypot(x, y), X0 = u.x, Y0 = u.y; u.moving = false;
    if (len > .15 && walks(u)) {
      const m = Math.min(1, len) * pace1(u);
      move(u, x / len * m * dt, y / len * m * dt); sig.push(u, x / len * m * dt, y / len * m * dt); if (road && u.ai) road.step(u, x, y, m * dt, Math.hypot(u.x - X0, u.y - Y0), dt, b.time);
      u.moving = m > 100 * (u.swift || 1) && !u.tired ? "run" : "walk"; if (u.moving === "run") drain(u, CFG.staRun * dt, .4); u.walk += m * dt;
      if (!u.act || u.act.bot) { if (Math.abs(x) > Math.abs(y) * .7) { u.face = 2; u.dir = Math.sign(x); } else u.face = y < 0 ? 1 : 0; }
    }
  }

  /* 重擊和衝擊：隊友要不要舉盾。坦克一定舉，其他人看機率，每次預告只決定一次 */
  const brace = (u) => { const k = b.tele.find((k) => hits(k.side, u) && (k.raid || k.follow && inside(k, u)) && k.t < .7); if (!k) return false; if (u.brace?.k !== k) u.brace = { k, ok: u.tank || chance(TM.guard) }; return u.brace.ok; };
  /* 隊友的判斷：先躲預告、再補血、再放招、最後普攻 */
  function think(u, dt) {
    const mind = b.mind?.(u); if (mind) return mind === true ? [0, 0] : mind.guard ? [0, 0, true] : towards(u, mind);
    if (b.drill?.still) return [0, 0];   // 龍王練習、技能教學：對手或隊友站著不動
    const lead = b.units.find((x) => x.man && !x.ai), mine = u.pen && foesOf(u).filter((x) => x.pen === u.pen && can(u, x)), t = mine?.length ? nearest(u, 9999, mine) : nearest(u);
    u.think -= dt;
    if ((!u.act || u.act.k === "atk") && brace(u)) return [0, 0, true];
    const raid = b.tele.some((k) => k.raid && hits(k.side, u)), wall = raid && !u.act && !u.tank && alliesOf(u).filter((x) => x.tank).sort((x, y) => dist(x, u) - dist(y, u))[0];
    if (wall && dist(wall, u) > TM.wallR * .6) return towards(u, wall);   // 衝擊來之前靠到坦克身邊
    const danger = b.tele.find((k) => hits(k.side, u) && !k.raid && k.follow !== u && k.t > 0 && k.t < .75 && inside(k, u, 6) && !(k.jump && u.z > 0));
    if (u.act?.k === "cast") { // 站著唸：快被打到或有人危險就提早放
      if (u.act.hold && (danger && danger.t < .5 || alliesOf(u).some((x) => x.hp < x.mh * .3) || b.tele.some((k) => k.safe && !k.raid && hits(k.side, u)))) u.act.hold = false;
      return [0, 0];
    }
    if (danger && !u.act) {
      if (!u.sense || u.sense.k !== danger) u.sense = { k: danger, ok: chance(.72) };
      if (u.sense.ok) {
        if (danger.jump && danger.t < .22) { jump(u); return [0, 0]; }
        const g = danger.safe?.length ? danger.safe.reduce((m, s) => (dist(s, u) < dist(m, u) ? s : m)) : null;
        let dx, dy;
        if (g) { dx = g.x - u.x; dy = g.y - u.y; } else if (danger.shape === "r") { const s = Math.sin(danger.a), c = Math.cos(danger.a), side = (u.x - danger.x) * -s + (u.y - danger.y) * c >= 0 ? 1 : -1; dx = -s * side; dy = c * side; } else { dx = u.x - danger.x || .1; dy = u.y - danger.y || .1; }
        if (danger.t < .3 && !g) roll(u, dx, dy);
        return [dx, dy];
      }
    }
    if (saving(u)) return [0, 0];                 // 急救中：站著不動，只有快被範圍打到才放棄
    const togo = crowd ? u.go2 : b.go; if (togo?.by === u && !busy(u)) { if (dist(u, togo.who) < RS.r * .7) { rescue(u); return [0, 0]; } return towards(u, togo.who); }
    const ult = b.tele.find((k) => k.safe && !k.raid && hits(k.side, u));
    if (ult) { const g = ult.safe.reduce((m, s) => (dist(s, u) < dist(m, u) ? s : m)); if (dist(g, u) > g.r * .5) return towards(u, g); return [0, 0]; }
    if (u.think <= 0 && !busy(u)) {
      u.think = .25 + rng() * .25;
      const worst = Math.min(...alliesOf(u).map((x) => x.hp / x.mh)), down = dead(u).length;
      for (const s of ["burst", "active1", "active2"]) {
        const A = u.arts[s] && played(u, u.arts[s]); if (!A || A.p || (s === "burst" ? u.en < CFG.energyMax : u.cd[s] > 0 || u.mp < fee(u, A))) continue;
        if (A.ops.some(([k]) => k === "invent")) { if (orig.wantMake(u) && t && dist(u, t) < 400 && art(u, s)) return [0, 0]; continue; }
        if (A.ops.some(([k]) => k === "raise") && !down || A.ops.some(([k]) => k === "rewind") && !down && worst > .3) continue;
        const helps = A.ops.some(([k]) => "HRC".includes(k) || k === "rewind" || k === "raise"), hurts = A.ops.some(([k]) => "haxDPWX".includes(k) || MORE[k]?.foe);
        if (A.ops.some(([k]) => k === "gift") && down) { if (art(u, s)) return [0, 0]; continue; }      // 六種發明裡有救人的
        if (helps && !hurts ? worst < (u.heals ? TM.healAt : .6) || down : t && dist(u, t) < 300) { if (art(u, s)) return [0, 0]; }
      }
    }
    if (!t) return lead && lead !== u && dist(u, lead) > 80 ? towards(u, lead) : [0, 0];
    const d = dist(u, t) - t.rad, want = range(u) * (u.kind === "melee" ? .8 : .7);
    // 走過去的路上有時會蓄力；蓄滿而且打得到才放開
    const drop = !u.chg && !busy(u) && (drops.want(u) || orig.wantGear(u)); if (drop) return towards(u, drop);
    const go = d > want ? towards(u, t) : u.kind !== "melee" && d < 90 ? [u.x - t.x, u.y - t.y] : [0, 0];
    if (u.chg) return [...go, false, !u.chg.full || d > want + 20];
    const herb = sig.herb(u); if (herb && !busy(u)) return towards(u, herb);
    if (d > want + 70 && chance(dt * .5)) return [...go, false, true];
    if (d > want) return go;
    const g = sig.want(u); if (g && !busy(u)) return towards(u, g);
    if (!busy(u) && u.think < .2) attack(u);
    return go;
  }

  /* ---------- 敵人 ---------- */
  function tele(u, o) { const t = { src: u, side: u.st.charm || u.st.confuse ? u.side : other(u), t: o.wind, dur: o.wind, x: u.x, y: u.y, ...o }; b.tele.push(t); on("tele", t); return t; }
  function inside(k, u, pad = 0) {
    if (k.shape === "all") return !k.safe.some((s) => dist(s, u) < s.r);
    if (k.shape === "f") { const X = u.x - k.x, Y = (u.y - k.y) * 1.15, d = Math.hypot(X, Y); return d < k.r + pad + 4 && (d < 30 || Math.abs((Math.atan2(u.y - k.y, X) - k.a + Math.PI * 3) % (Math.PI * 2) - Math.PI) < k.sp + pad * .02); }
    if (k.shape === "c") return Math.hypot(u.x - k.x, (u.y - k.y) * 1.15) < k.r + pad + 4;
    const dx = u.x - k.x, dy = u.y - k.y, f = dx * Math.cos(k.a) + dy * Math.sin(k.a), s = -dx * Math.sin(k.a) + dy * Math.cos(k.a);
    return f > -10 - pad && f < k.len + 8 + pad && Math.abs(s) < k.wid / 2 + 6 + pad;
  }
  const mans = (k) => b.units.filter((x) => hits(k.side, x) && x.alive && x !== k.src && !x.hidden && !cut(k.src, x) && inside(k, x) && !(k.jump && hopZ(x) > 12));
  /* 預告結束時打中範圍內的人 */
  function land(u, m, k) {
    on("land", { k, m, u });
    const L = mans(k); L.forEach((x) => { const a = hit(u, x, u.d.melee * (m.mul || 1) * 1.15, { type: m.magic || u.foe.magic ? "m" : "p", el: m.el || "", single: L.length === 1, smash: m.k === "smash", big: m.k === "smash" || m.k === "raid", sure: k.shape === "all", aim: 1, kb: m.kb ?? 80 }); if (a && x.alive) putSt(x, m.st, u); if (a && m.lif) heal(u, a * m.lif, { quiet: 1 }); });
  }
  const MOVES = {
    bite(u, m, t) { const a = Math.atan2(t.y - u.y, t.x - u.x), r = m.r + (u.boss ? 0 : 0), d = Math.min(dist(u, t), u.rad + r * .75); tele(u, { shape: "c", x: u.x + Math.cos(a) * d, y: u.y + Math.sin(a) * d, r, wind: m.wind, go: (k) => land(u, m, k) }); },
    ring(u, m) { tele(u, { shape: "c", r: m.r, wind: m.wind, jump: m.jump, go: (k) => land(u, m, k) }); },
    dash(u, m, t) { const a = Math.atan2(t.y - u.y, t.x - u.x); tele(u, { shape: "r", a, len: m.len, wid: m.wid, wind: m.wind, go: (k) => { u.dash = { x: Math.cos(a) * m.len / .22, y: Math.sin(a) * m.len / .22, t: .22 }; land(u, m, k); } }); },
    shot(u, m, t) { const a0 = Math.atan2(t.y - u.y, t.x - u.x), n = m.n || 1; u.aimA = a0; tele(u, { shape: "none", wind: m.wind, go: () => { for (let i = 0; i < n; i++) shoot(u, t, u.d.magic * (m.mul || 1), { a: a0 + (n > 1 ? (i / (n - 1) - .5) * m.fan : 0), sp: u.boss ? 210 : 190, life: 2.4, type: m.magic || u.foe.magic ? "m" : "p", img: m.img, st: m.st, kb: 40, el: "" }); on("shoot", { u, foe: 1 }); } }); },
    rain(u, m, t) { const L = foesOf(u); for (let i = 0; i < m.n; i++) { const c = i < L.length ? L[i] : t, s = i < L.length ? 0 : 90; tele(u, { shape: "c", x: clamp(c.x + (rng() - .5) * 2 * s, 30, W - 30), y: clamp(c.y + (rng() - .5) * 2 * s, 40, H - 20), r: m.r, wind: m.wind + i * .12, el: m.el, go: (k) => land(u, m, k) }); } },
    leap(u, m, t) { const p = spot(t.x, t.y); u.leap = { x0: u.x, y0: u.y, x: p.x, y: p.y, t: 0, dur: m.wind }; tele(u, { shape: "c", x: p.x, y: p.y, r: m.r, wind: m.wind, go: (k) => land(u, m, k) }); },
    cloud(u, m, t) { const x = t.x, y = t.y; tele(u, { shape: "c", x, y, r: m.r, wind: m.wind, go: () => { b.zones.push({ x, y, r: m.r, t: m.time, dur: m.time, tick: 0, src: u, side: other(u), m }); on("zone", { x, y, r: m.r }); } }); },
    heal(u, m) { tele(u, { shape: "none", wind: m.wind, go: () => { const L = live(u.side); on("buff", { L, k: "heal", all: 0, u }); L.forEach((x) => heal(x, x.mh * (x.boss && x !== u ? Math.min(.02, m.v) : m.v))); } }); }, // 手下補 BOSS 只補 2%（迷宮的規則）
    nap(u, m) { on("nap", { u }); tele(u, { shape: "none", wind: m.wind, nap: 1, go: () => heal(u, u.mh * m.v) }); },
    burrow(u, m, t) { u.hidden = true; on("burrow", { u }); after(.55, () => { if (!u.alive || b.over) return; const p = spot(t.x, t.y); u.x = p.x; u.y = p.y; tele(u, { shape: "c", r: m.r, wind: m.wind, go: (k) => { u.hidden = false; land(u, m, k); } }); }); },
    roots(u, m, t) { const a0 = Math.atan2(t.y - u.y, t.x - u.x), L = foesOf(u); for (let i = 0; i < m.n; i++) { const a = i === 0 ? a0 : L[i] ? Math.atan2(L[i].y - u.y, L[i].x - u.x) : a0 + (i % 2 ? .5 : -.5); tele(u, { shape: "r", a, len: m.len, wid: m.wid, wind: m.wind + i * .15, jump: m.jump, roots: 1, go: (k) => land(u, m, k) }); } },
    summon(u, m) { tele(u, { shape: "none", wind: m.wind, go: () => { const have = live("e").filter((x) => x.code === m.who).length; for (let i = 0; i < Math.min(m.n, m.max - have); i++) addFoe(m.who, 90 + rng() * (W - 180), H * .5 + rng() * H * .32); } }); },
    ult(u, m) { const safe = Array.from({ length: m.safe }, (_, i) => ({ ...spot(W * (.22 + .28 * i) + (rng() - .5) * 60, H * (.52 + rng() * .3)), r: m.r })); on("ult", { u, name: m.n }); tele(u, { shape: "all", wind: m.wind, safe, el: m.el, go: (k) => { land(u, m, k); } }); },
  };
  Object.assign(MOVES, {
    smash(u, m, t) { on("big", { u, m, t }); tele(u, { shape: "c", x: t.x, y: t.y, follow: t, r: TM.smashR, wind: TM.smashWind, go: (k) => land(u, { ...m, mul: TM.smash * few(), kb: 160 }, k) }); },
    raid(u, m) { on("big", { u, m }); tele(u, { shape: "all", raid: 1, safe: [], wind: TM.raidWind, el: m.el, go: (k) => land(u, { ...m, mul: TM.raid * few(), kb: 0 }, k) }); },
  });
  const REACH = { bite: (m, u) => m.r + u.rad + 10, dash: (m) => m.len * .9, ring: (m) => m.r, leap: () => 260, roots: (m) => m.len, cloud: () => 200, burrow: () => 260, shot: () => 300, rain: () => 900, ult: () => 9999, heal: () => 9999, nap: () => 9999, summon: () => 9999 };

  /* 敵人挑目標：有坦克就八成打坦克，不然打最近的，近戰比較容易被盯上（迷宮的 aiTarget、eTarget） */
  function pick(u) {
    const L = foesOf(u); if (!team() || !L.length) return nearest(u);
    const T = L.filter((x) => x.tank); if (T.length && chance(TM.pick)) return nearest(u, 9999, T);
    return L.reduce((m, x) => { const d = dist(u, x) - (x.kind === "melee" ? TM.melee : 0); return !m || d < m[1] ? [x, d] : m; }, null)[0];
  }
  const pep = (u) => (u.foe?.dragon && u.st.haste ? 1 + (u.st.haste.v ?? .25) : 1);   // 龍王吃了耐力光球：移動、出招、預告都變快（抓著人的時間不變）
  function foe(u, dt) {
    if (u.down > 0) { u.down -= dt; return; }
    if (u.leap) { const l = u.leap; l.t += dt; const p = clamp((l.t / l.dur - .35) / .65, 0, 1); u.x = l.x0 + (l.x - l.x0) * p; u.y = l.y0 + (l.y - l.y0) * p; u.z = Math.sin(p * Math.PI) * 90; if (l.t >= l.dur) { u.leap = null; if (!u.sky) u.z = 0; } }
    if (u.foe.grow) { u.age = (u.age || 0) + dt; if (u.age > u.foe.grow[1]) { const c = u.foe.grow[0]; b.units = b.units.filter((x) => x !== u); const n = addFoe(c, u.x, u.y); say(n, "長成藤蔓了！", "#c8ff9f", 1); return; } }
    u.moving = false;
    if (stopped(u) || !u.foe.moves.length || sig.foe(u, dt)) return;
    const lag = sig.slow(u);
    if (u.act) { u.act.t += dt * (u.act.ph === "hold" ? 1 : pep(u)); if (u.act.t >= u.act.dur) { u.act = null; u.leap = null; } return; }
    if (u.hurt > .1 && !u.boss) return;
    if (u.afx === "regen" && !u.nabbed && !u.st.mute) u.hp = Math.min(u.mh, u.hp + u.mh * TM.regen * dt);
    if (u.afx === "rage" && !u.raged && !u.nabbed && !u.st.mute && u.hp < u.mh * .3) { u.raged = 1; say(u, "狂暴！攻擊 +50%", "#ff5a4a", 1); }
    u.big -= dt;
    u.rest -= dt * (u.foe.dragon ? pep(u) : u.st.haste ? 1.3 : 1) * lag;
    if (u.foe.dragon && human(u)) return dragons.drive(u, dt);
    const tau = u.st.taunt?.src, t = tau?.alive ? tau : u.keep?.alive && !u.keep.hidden && b.time < u.keepT && foesOf(u).includes(u.keep) ? u.keep : (u.keepT = b.time + (team() ? 1.5 + rng() : 3), u.keep = pick(u));
    if (!t) return;
    const d = dist(u, t) - t.rad;
    if (!u.foe.fix) u.dir = Math.sign(t.x - u.x) || u.dir;
    u.face = 2;
    if (u.rest <= 0 && !u.st.magic && air.turn(u)) return;
    const go = (m) => { if (orig.scared(u)) { u.rest = m.cd || 2; return; } if (m.k !== "bite") orig.spark(); u.last = m; u.rest = (m.cd || 2) * (.85 + rng() * .4) * (u.boss && u.hp < u.mh * .5 ? .8 : 1); const wind = m.wind || (m.k === "smash" ? TM.smashWind : TM.raidWind), dur = wind + (m.k === "rain" ? (m.n - 1) * .12 : 0) + (m.k === "roots" ? (m.n - 1) * .15 : 0) + (m.k === "burrow" ? .55 : 0) + .3; u.act = { k: m.k, t: 0, wind: wind + (m.k === "burrow" ? .55 : 0), dur }; MOVES[m.k](u, m, t); };
    if (u.ults.length && u.hp <= u.mh * u.ults[0] && b.time >= b.burstT && !b.line.length && !u.st.seal) { b.burstT = b.time + CFG.burstGap; u.ults.shift(); u.st = {}; return go(u.foe.ult); }
    if (u.foe.team && u.big <= 0 && team() && (u.boss || u.afx) && !u.st.magic) { u.big = u.boss ? TM.every : TM.eliteEvery; return go(u.foe.team[u.bigN++ % u.foe.team.length]); }
    if (u.foe.dragon) { if (dragons.ai(u, dt, t, d)) return; const o = !u.st.root && drops.want(u); if (o) { const [x, y] = towards(u, o), v = u.mv * lag * pep(u) * (u.st.slow ? .55 : 1); move(u, x * v * dt, y * v * dt); if (Math.abs(x) > .2) u.dir = Math.sign(x); u.moving = "walk"; u.walk += v * dt; return; } } else if (u.rest <= 0) {
      let L = u.foe.moves.filter((m) => d <= REACH[m.k](m, u) && !(m.k === "heal" && !live(u.side).some((x) => x.hp < x.mh * .7)) && !(m.k === "nap" && u.hp > u.mh * .8) && !(u.st.magic && m.k !== "bite") && !(m.k === "summon" && live("e").filter((x) => x.code === m.who).length >= m.max));
      // 察覺蛛絲馬跡（noRepeat）：敵人不能連續用同一招，沒有別招可用就停一輪
      if (L.includes(u.last) && live(other(u)).some((x) => x.tal.some((t) => t[0] === "noRepeat"))) { L = L.filter((m) => m !== u.last); if (!L.length) { u.last = null; u.rest = CFG.sig.seen; say(u, "被看穿了", "#ffe9a8"); } }
      if (L.length) { let r = rng() * L.reduce((s, m) => s + m.w, 0); return go(L.find((m) => (r -= m.w) <= 0) || L[0]); }
    }
    if (!u.mv || u.st.root) return;
    const want = u.foe.rng || u.rad + 22, v = u.mv * lag * pep(u) * (u.st.slow ? .55 : 1) * (u.rest > 0 && d < want + 60 ? .55 : 1);
    let x = 0, y = 0;
    if (d > want) [x, y] = towards(u, t); else if (u.foe.rng && d < want * .55) { [x, y] = towards(u, t); x = -x; y = -y; }
    if (x || y) { move(u, x * v * dt, y * v * dt); u.moving = "walk"; u.walk += v * dt; }
  }

  /* ---------- 每一格 ---------- */
  function status(u, dt) {
    for (const k in u.st) { const s = u.st[k]; if (CONTROL[k] && s.src?.man && s.src.side !== u.side) { const v = Math.min(dt, s.t); note(s.src, "ctl", v); s.src.log.by[k] = (s.src.log.by[k] || 0) + v; } s.t -= dt; if (s.t <= 0) { delete u.st[k]; orig.expired(u, k, s); if (!u.alive) return; } }
    if (u.st.mute && !u.tal0) { u.tal0 = u.tal; u.tal = []; } else if (u.tal0 && !u.st.mute) { u.tal = u.tal0; u.tal0 = null; }
    u.tickT += dt;
    if (u.tickT >= 1) {
      u.tickT -= 1; const s = u.st, cap = u.boss ? .012 : .05;
      if (s.burn) hit(s.burn.src, u, Math.min((s.burn.src?.d.magic || 10) * .22 * s.burn.m * (1 + (s.burn.n - 1) * .5), u.mh * cap), { dot: 1, el: "fire" });
      if (s.poison && u.alive) hit(s.poison.src, u, Math.min((s.poison.src?.d.magic || 10) * .3 * s.poison.m, u.mh * cap), { dot: 1, el: "grass" });
      if (s.venom && u.alive) hit(s.venom.src, u, u.mh * (u.boss ? .04 : .15) / CFG.round * s.venom.m, { dot: 1, exact: 1, el: "" });
      if (s.regen && u.alive) heal(u, s.regen.flat ?? u.mh * (s.regen.v ?? .03) * s.regen.m, { quiet: 1, by: s.regen.src, hot: 1 });
      if (s.para && u.alive && chance(.35)) { u.hurt = .4; stopAct(u, !u.boss); on("elem", { el: "thunder", u }); }
    }
    u.talT = (u.talT || 0) + dt;
    if (u.talT >= CFG.every && live(other(u)).length) {
      u.talT = 0;
      for (const [k, v, w] of u.tal) {
        tell(u, k + "@");   // 定時的被動，名稱後面加 @
        if (k === "teamHealTick") alliesOf(u).forEach((x) => heal(x, u.d.heal * v * CFG.healMul, { quiet: 1, by: u, hot: 1 }));
        if (k === "teamRegen") alliesOf(u).forEach((x) => heal(x, x.mh * v, { quiet: 1, by: u, hot: 1 }));
        if (k === "teamCleanse") alliesOf(u).forEach((x) => cleanse(x, v));
        if (k === "startShield") { const l = low(u)[0]; if (l) shield(l, l.mh * v, u); }
        if (k === "lowShield") alliesOf(u).filter((x) => x.hp < x.mh * .3).forEach((x) => shield(x, x.mh * v, u));
        if (k === "regen") heal(u, u.mh * v, { quiet: 1, by: u, hot: 1 });
        if (k === "grow") { u.stack = Math.min(w, u.stack + v); u.grown2 = 1 + u.stack / 3; }
        if (k === "tick" && (w == null || chance(w))) run(u, v, { quiet: 1, el: u.arts?.passive?.el || "" });
        if (k === "boon") sig.pray(u, v);
        if (k === "selfCleanse") cleanse(u, v);
        if (k === "stack") u.stack = Math.min(w, u.stack + v);
      }
    }
  }
  /* 位移：衝刺、擊退 */
  function body(u, dt) {
    u.iv = Math.max(0, u.iv - dt); u.hurt = Math.max(0, u.hurt - dt);
    if (u.dash) { move(u, u.dash.x * dt, u.dash.y * dt); if ((u.dash.t -= dt) <= 0) u.dash = null; }
    if (Math.abs(u.kx) + Math.abs(u.ky) > 4) { if (!u.foe?.fix && !u.boss && !(u.gale > b.time)) move(u, u.kx * dt, u.ky * dt); const f = Math.exp(-9 * dt); u.kx *= f; u.ky *= f; }
  }
  function step(dt) {
    if (b.halt && !b.over) return haltStep(dt);
    b.time += dt; if (VS && !b.late && b.time > VS.late && !b.drill && !b.over) { b.late = 1; on("late", {}); }
    const Q = b.line[0]; if (Q && b.time >= b.burstT) { // 玩家排隊的爆發先放
      const D = Q.foe?.dragon; if (D ? !dragons.ready(Q) : !Q.alive || Q.en < CFG.energyMax) b.line.shift(); else if (!busy(Q)) { D ? dragons.press(Q, "sig") : art(Q, "burst"); b.line.shift(); }
    }
    const due = b.sched.filter((s) => s.t <= b.time); if (due.length) { b.sched = b.sched.filter((s) => s.t > b.time); due.forEach((s) => { if (!b.over) s.f(); }); }
    if (b.over) return;
    for (const u of [...b.units]) {
      if (u.alive) {
        status(u, dt); if (!u.alive) continue;
        if (u.post) post(u, dt);
        body(u, dt);
      }
      if (u.man) man(u, dt); else if (u.alive) foe(u, dt);
    }
    // 敵人互相讓開
    const E = live("e"); for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const p = E[i], q = E[j], d = dist(p, q) || 1, m = p.rad + q.rad + 6; if (d < m && !p.leap && !q.leap) { const k = (m - d) * .1, x = (p.x - q.x) / d * k, y = (p.y - q.y) / d * k; if (!p.foe.fix) move(p, x, y); if (!q.foe.fix) move(q, -x, -y); } }
    // 隊友不要疊在一起
    const A = live("p"); for (const p of A) for (const q of A) { const d = dist(p, q); if (p !== q && p.ai && !ffa && d < 24 && !saving(p)) move(p, ((p.x - q.x) / (d || 1) || .5) * 40 * dt, ((p.y - q.y) / (d || 1) || .3) * 40 * dt); }
    for (const k of [...b.tele]) { if (!b.tele.includes(k)) continue; if (k.src.st.freeze || k.src.st.stun) continue; k.t -= dt * pep(k.src); if (k.follow?.alive) { k.x = k.follow.x; k.y = k.follow.y; } if (k.t <= 0) { b.tele = b.tele.filter((x) => x !== k); k.go(k); } }
    fly(dt); air.tick(dt);
    sig.tick(dt); orig.tick(dt); pets.tick(dt); dragons.tick(dt); drops.tick(dt); (crowd ? aidTick : rescueTick)(dt);
    for (const z of b.zones) { z.t -= dt; z.tick -= dt; if (z.tick <= 0) { z.tick = 1; live(z.side).filter((u) => hopZ(u) < 10 && Math.hypot(u.x - z.x, u.y - z.y) < z.r).forEach((u) => { hit(z.src, u, z.src.d.magic * z.m.mul, { type: "m", sure: 1, kb: 0 }); putSt(u, z.m.st, z.src); }); } }
    b.zones = b.zones.filter((z) => z.t > 0);
    if (crowd) return;
    if (!live("p").length && !b.units.some((u) => u.man && u.alive)) end("lose");
    else if (!b.units.some((u) => u.side === "e" && u.alive) && !b.nextT && b.waves) { sig.done(); b.nextT = b.time + 1.4; if (b.wave >= b.waves.length) end("win"); }
    if (b.nextT && b.time >= b.nextT && !b.over) { b.nextT = 0; spawnWave(); }
  }
  /* 丟出去的炸彈爆炸、藥瓶摔破：直接打中的 c 已經算過，這裡算旁邊的人 */
  function burst(p, c) {
    const S = CFG.toss[p.o.toss]; if (!S.pop) return; const x = c ? c.x : p.x, y = c ? c.y : p.y; on("splash", { u: p.src, x, y, t: c, k: S.pop, r: S.boom?.[0] || 30, el: p.el });
    if (S.boom && !crowd) near(x, y, S.boom[0], b.units).filter((e) => e !== c && e !== p.src && hits(p.side, e) && e.alive && !e.hidden && !cut(p.src, e)).forEach((e) => hit(p.src, e, p.amt * S.boom[1], { type: p.o.type, el: p.o.el, kb: 20, shot: 1, chain: 1 }));
  }
  /* 飛行物往前飛；only：時間暫停時只動這個人的 */
  function fly(dt, only) {
    for (const p of b.proj) {
      if (only && p.src !== only) continue;
      p.life -= dt; if (p.t?.alive) p.a = Math.atan2(p.t.y - p.y, p.t.x - p.x);
      sig.proj(p);
      p.x += Math.cos(p.a) * p.sp * dt; p.y += Math.sin(p.a) * p.sp * dt;
      const c = p.t ? (p.t.alive && Math.hypot(p.t.x - p.x, p.t.y - p.y) < p.t.rad + 12 ? p.t : null) : b.units.find((u) => hits(p.side, u) && u.alive && !u.hidden && u !== p.src && !cut(p.src, u) && !p.had?.has(u) && (hopZ(u) < 30 || air.up(u)) && Math.hypot(u.x - p.x, u.y - p.y) < u.rad + p.r);
      if (c && p.o.pierce) { // 遠程和魔法的重擊直線飛，貫穿路徑上的敵人，每個只打中一次
        (p.had ||= new Set()).add(c); hit(p.src, c, p.amt, { type: p.o.type, el: p.o.el, kb: p.o.kb, fin: 1, heavy: 1, shot: 1 }); on("pop", { x: p.x, y: p.y - p.z, el: p.el, big: 1 });
      } else if (c) { p.life = 0; if (p.o.go) p.o.go(); else { const a = hit(p.src, c, p.amt, { type: p.o.type, el: p.o.el, kb: p.o.kb, fin: p.o.fin, aim: p.src.side === "e", shot: 1, single: 1 }); if (a) putSt(c, p.o.st, p.src); } if (!CFG.toss[p.o.toss]?.pop) on("pop", { x: p.x, y: p.y - p.z, el: p.el, big: p.big }); }
      else if (p.t && !p.t.alive) p.life = Math.min(p.life, .2);
      if (p.x < 0 || p.y < 0 || p.x > W || p.y > H) p.life = 0;
      if (p.life <= 0 && p.o.toss && !p.o.pierce) burst(p, c);
    }
    b.proj = b.proj.filter((p) => p.life > 0);
  }
  function end(r) { b.over = r; b.halt = null; b.wells = []; b.springs = []; b.drops = []; b.tele = []; b.proj = []; b.zones = []; b.units.forEach((u) => { u.act = null; u.moving = false; u.guard = false; }); on("over", { r, time: b.time }); }
  function spawnWave() {
    const w = b.waves[b.wave++]; b.units = b.units.filter((u) => u.man || u.alive);
    b.lords = w.filter((c) => FOES[c.replace(/\*/g, "")].dragon).length;
    w.forEach((c, i) => { const f = FOES[c.replace(/\*/g, "")]; if (f.boss || f.dummy) addFoe(c, W / 2 + (b.lords > 1 ? (i - (b.lords - 1) / 2) * 220 : 0), H * (c === "tree" ? .43 : f.dummy ? .52 : .42)); else addFoe(c, W * (.2 + .6 * (w.length > 1 ? i / (w.length - 1) : .5)), H * (.46 + (i % 2) * .1)); });
    if (role === "dragon") { const L = lords(), d = L[0]; if (d && b.me !== d) { b.me = d; d.ai = false; for (const x of L) Object.assign(x, { dk: null, rest: 0, log: newLog() }); } if (humans) { for (const k of ["d", "e", ...party.keys()]) drive(k, humans.includes(k)); humans = null; } }
    on("wave", { n: b.wave, of: b.waves.length }); b.waveT = b.time; sig.begin(); orig.begin();
  }

  const pets = createPets(b, { on, open });
  const orig = createOrig(b, { pets, reachable, fits, W, H, ring: (u) => sig.ring(u), rng, chance, say, tell, luck, live, other, foesOf, alliesOf, low, dead, dist, near, nearest, hit, heal, shield, revive, addSt, putSt, strip, cleanse, kill, after, on, power, run, strike, gainMp, share, secs, note, loot, BAD, GOOD, stopped });
  const held = (e) => !!e.lifted;   // 被舉起、丟出去、無重力漂浮
  const air = createAir(b, { say, live, foesOf, alliesOf, dist, hit, heal, addSt, on, power, open, spot, stopAct, stopped, near, tele, inside, point: (u) => sig.point(u), able, drain, human, held, land, nearest, near1st: (e) => nearest(e, 9999, foesOf(e)), stand: (x, y) => fits({}, x, y), typeOf });
  const sig = createSig(b, { gainMp, share, shield, pets, input, rng, chance, say, live, foesOf, alliesOf, nearest, dist, hit, heal, addSt, rounds, after, on, power, open, spot, fits, stopAct, stopped, inside, reachable, aim, pointer, angle, locked, near, move, towards, typeOf, water: (x, y) => grid[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] === "~" });
  const dragons = createDragons(b, { rng, chance, say, live, hit, on, tele, land, inside, putSt, addFoe, spot, stopAct, move, team, few, fits, busy, input, W, H }); b.hop = jump; b.dragons = dragons;
  const drops = createDrops(b, { rng, on, say, live, heal, addSt, spot, stand: (x, y) => fits({}, x, y), reachable, dragons, W, H });
  b.party = party; party.forEach((p, i) => addMan(p, i, party.length));
  b.me = b.units[0];
  /* 坐下、站起來：坐著自然恢復比較快（CFG.regen.sit）；要站定、沒在做別的事才坐得下 */
  function sit(u) {
    if (u.sit) { u.sit = false; return true; } const I = input(u);
    if (!u.man || !u.alive || u.deck || busy(u) || u.z > 0 || u.chg || u.st.confuse || I.guard || I.atk || Math.hypot(I.x, I.y) > .15) return false; u.sit = true; u.moving = false; return true;
  }
  /* 按一下：b.press.xxx() 是自己，b.act(單位, 按鍵) 是任何一個人操作的單位 */
  const PRESS = {
    atk: (u) => { if (dragons.struggle(u)) return true; if (sig.fourth(u)) return true; if (u.atkT > b.time) { u.soon = b.time + .5; return true; } const ok = attack(u); if (ok) sig.cook(u, "atk"); return ok; }, jump, roll: (u) => roll(u, input(u).x, input(u).y),
    active1: (u) => art(u, "active1"), active2: (u) => art(u, "active2"), burst: (u) => art(u, "burst"), rescue, sit,
  };
  const act = (u, k) => (b.peace && k !== "jump" && k !== "roll" && k !== "sit" ? false : u.foe?.dragon ? dragons.press(u, k) : PRESS[k]?.(u) && (k === "sit" || !(u.sit = false)));
  /* 連線對戰：humans 是由人操作的單位編號（龍王是 "d"，第二隻是 "e"），其他由電腦操作；b.me 由外面指定，只影響畫面 */
  const lords = () => b.units.filter((u) => u.foe?.dragon), seat = (k) => (k === "d" ? lords()[0] : k === "e" ? lords()[1] : b.units[k]?.man ? b.units[k] : undefined);
  const drive = (k, on) => { const u = seat(k); if (!u) return; u.ai = !on; if (!on) u.sit = false; u.input = on ? { x: 0, y: 0, aim: null, guard: false, atk: false, hold: null } : null; if (!on) b.line = b.line.filter((x) => x !== u); };
  Object.assign(b, { scene, casting, saving, saved, revive, end, seat, drive, stride, slide: move, dropNow: drops.fall, step, hit, heal, addSt, run, addFoe, addPost, refill, downed, fresh: () => { sig.begin(); orig.begin(); }, finish: sig.done, start(waves) { b.waves = waves; b.wave = 0; spawnWave(); }, inside, act, press: Object.fromEntries([...Object.keys(PRESS), ...DRAGON_KEYS.map((x) => x.k)].map((k) => [k, () => act(b.me, k)])) });
  return b;
}
