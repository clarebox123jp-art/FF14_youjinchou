/* 職業英雄：還沒寫自創技能的會員，先用這裡的職業招式，可以自由轉職。
   名單＝小英雄的 51 位（最後四行是使用者 2026-12-27 加的 13 位，和其他職業一視同仁，不分稀有度，選單上併進同名的分組）；這裡的順序就是 classes.webp 小圖的順序（每格 96，一列 10 個），新職業加在最後。
   kind：melee 近戰、ranged 遠程物理、magic 魔法；healer＝自創招式沒寫對象時，補血給隊友。 */
import { ARTS } from "./arts.js";
import { AIR, PASSIVE, SR, WINGS } from "./sr.js";
import { OPS } from "./orig.js";

const LIST = [
  ["近戰", "melee", "sword samurai monk strong paladin guard vamp thief assn smith chef mortal alchboy"],
  ["遠程物理", "ranged", "archer mech bard dancer sheriff"],
  ["治療輔助", "magic", "priest lmage alchem wood astro pastry beauty idol strat", 1],
  ["魔法", "magic", "fmage image tmage dmage onmyo timemage scholar mgirl manga detect astron"],
  ["近戰", "melee", "blade viking puppet"],
  ["遠程物理", "ranged", "gunner bomber dartman"],
  ["治療輔助", "magic", "miko inventor necro windmage", 1],
  ["魔法", "magic", "magician hacker clown"],
];
/* 選單分組改成召喚系的職業（使用者 2026-12-29）；上面的順序是小圖的順序，不能動，所以另外寫在這裡 */
const SUMMON = "召喚系", CALLERS = ["mech", "inventor"];
/* arts.js 是工具產生的迷宮版；使用者 2026-12-29 要「跟小英雄版不一樣的技能都更新改好」，所以這裡照主遊戲的效果蓋過去，規則在 orig.js（說明見 data/orig.js、sr.js 最上面和 read.js）。
   換算：物理職業的「特技」用自己的主要攻擊力；固定數字和「等級×50」照原文；攻擊強化是傷害和治療 +50%（主遊戲的數字） */
const UP = (r, t, h = 1) => ["B", "atkup", { r, v: .5, ...(h ? { h: 1 } : {}), ...(t ? { t } : {}) }], me = { t: "self" }, all = { t: "all" }, wide = { all: 1, me: 1, rad: 320 };
const FIX = {
  monk: {},
  strong: { tal: [["ire", .4, .25]], s1: [["L", 3, { rng: 300, fall: 2, way: 1.5, st: ["stun", 1], alt: [["h", 2, { st: ["stun", 1] }]] }]], bu: [["h", 7, { ig: 1, sure: 1, st: ["stun", 2] }]] },
  paladin: { tal: [["blk", .6, .5], ["cover", .3, 1, 0, 1]], s1: [["hpcut", .2, { boss: .05, lv: 50 }], ["H", .2, { of: "m", t: "low" }]] },
  thief: { s2: [["B", "evade", { r: 2, v: .7, cap: 1, t: "self" }]], bu: [["h", 4.9, {}], ["B", "haste", { r: 2, t: "self" }], ["nab", 1]] },
  chef: { tal: [["in", .8, "low"], ["inEl", .5, "fire"]], s1: [["S", 1.5, { of: "a", t: "self" }], ["mate", "guarded", { r: 2 }], ["B", "dr", { r: 2, v: .3, t: "self" }]], s2: [["H", 1.2, { of: "a", t: "all" }], ["later", [UP(2)], { at: 10, n: "主菜" }], ["later", [["C", 1, all], ["S", 1, { of: "a", t: "all" }]], { at: 20, n: "甜點" }], ["B", "tireless", { r: 2, t: "pick" }]], bu: [["S", 3, { of: "a", t: "self" }], ["T", 1, { r: 2, rad: 480 }], ["S", 1.5, { of: "a", t: "others" }], ["H", .5, { of: "u", t: "all" }]] },
  mortal: { tal: [["save", .4]] },
  mech: { tal: [["thorn", .2, ["para", 1]]], s1: [["armor", 2, {}], ["bomb", .05, { at: 10, add: 30 }]], s2: [["armor", 2, {}], ["x", 1, { n: 4, upto: 6 }]], bu: [["armor", 2, {}], ["B", "overload", { r: 2 }]] },
  bard: { tal: [["hitHeal", .6, .1], ["softSong"]], s1: [["D", ["sleep", 2, .6], { all: 1 }]], s2: [["H", .75, { s: 1, t: "all", rev: 1, one: 1 }], ["S", 20, { of: "n", t: "all" }]], bu: [["D", ["sleep", 3], { all: 1, sure: 1, wake: .25 }], ["lull", .1, { n: 3 }]] },
  dancer: { tal: [["onHit", .6, ["weak", 1, null, .25]]], s1: [UP(1), ["B", "cheap", { r: 1 }]], s2: [["D", ["charm", 2], { sure: 1 }]], bu: [UP(2), ["B", "cheap", { r: 2 }], ["E", 99, { all: 1 }], ["D", ["nobuff", 2], { all: 1 }]] },
  sheriff: { tal: [["onLag", .6]], s1: [["D", ["magic", 1, .7], { all: 1 }]], bu: [["D", ["magic", 2], { all: 1, sure: 1 }], ["B", "thorn", { r: 2, v: 1 }]] },
  lmage: { tal: [["onHit", .6, ["blind", 1]]], s1: [["a", .5, { s: 1, el: "light" }], ["H", .5, { s: 1, t: "all" }]], s2: [["D", ["blind", 1], { rand: 3 }]], bu: [["a", 6, { s: 1, split: 1, el: "light", sure: 1, st: ["blind", 1, .75] }], ["H", 1, { s: 1, t: "all" }]] },
  alchem: { s2: [["H", 1, { of: "m", t: "low", rev: 1 }], ["save1", 1, { t: "low" }]] },
  pastry: { tal: [["teamHealAmp", 1.15], ["teamMpUp", .3]], s1: [["H", 1.8, { s: 1, t: "low" }], ["C", 1, { t: "low" }], ["A", 1, { r: 2, t: "low" }]], s2: [["H", .8, { s: 1, t: "all" }], ["B", "regen", { r: 2, v: .015 }]], bu: [["H", 1.5, { s: 1, t: "all", rev: 1, rv: .25 }], ["B", "regen", { r: 3, v: .15, int: 1 }], ["A", 1, { r: 2, t: "all" }]] },
  beauty: { tal: [["open", [["S", .08, { of: "m", t: "all" }], ["A", 1, { r: 2, t: "all" }]]]], s1: [["C", 99, { t: "low" }], ["H", 1, { of: "m", t: "low" }]], s2: [["H", .6, { s: 1, t: "low" }], ["tint", 3, { t: "low" }]], bu: [["H", 1.2, { s: 1, t: "all" }], ["C", 99, all], ["B", "pure", { r: 2 }], ["tint", 3, { t: "ace" }]] },
  idol: { tal: [["tick", [["M", .6, { of: "s", t: "all" }]], .25]], s1: [["H", .4, { s: 1, t: "all" }], UP(2)], s2: [["mate", "duet", { r: 2 }]], bu: [["H", 1, { s: 1, t: "all" }], ["B", "haste", { r: 3 }], UP(3), ["D", ["charm", 1], { all: 1, half: 1 }]] },
  strat: { tal: [["onHit", .6, ["mute", 1]]], s2: [["act", 1, {}]], bu: [["nab", 1], ["pass", 1, {}], ["act", 1, { t: "all" }], ["M", .8, { of: "s", t: "all" }], ["B", "atkup", { r: 3, v: .25 }]] },
  image: { tal: [["onHit", .6, ["slow", 1]]], s1: [["h", 1, { s: 1, el: "ice", st: ["freeze", 1] }]], bu: [["a", 8, { s: 1, split: 1, el: "ice", sure: 1, st: ["freeze", 1, .85] }]] },
  timemage: { tal: [["onHit", .6, [["nobuff", 1], ["noheal", 1]]]], s1: [["J", 10]], s2: [["rewind", 1, {}]], bu: [["h", 8, { s: 1, ig: 1, norev: 3 }]] },
  scholar: { tal: [["sip", .6]], s2: [["lesson", 3, {}]], bu: [["h", 1, { s: 1, ig: 1, sure: 1, kinds: 1, lif: .5, steal: .5 }]] },
  mgirl: { tal: [["open", [["B", "shine", { r: 3, v: .2, t: "self" }], ["S", .1, { of: "m", t: "self" }]]]], s1: [["h", 2.6, { s: 1, glow: ["blind", 1] }]], s2: [["wish", 1, {}]], bu: [["h", 6.5, { s: 1, st: ["blind", 2] }], ["B", "shine", { r: 3, v: .2, t: "self" }], ["wish", 1, {}]] },
  manga: { tal: [["tick", [["delay", 1, {}]], .3]], s1: [["h", 2.2, { s: 1, half: 1, st: ["stun", 1, .8] }]], bu: [["a", 8, { s: 1, split: 1, half: 1, st: ["magic", 2] }]] },
  detect: { tal: [["teamThorn", .3, ["mute", 1]]], s2: [["gaze", .5, { r: 2 }]], bu: [["accuse", 1, {}]] },
  astron: { tal: [["evade", .15], ["noStun"]], s1: [["F", 1.8, { s: 1, rad: 330 }]], s2: [["B", "invinc", { r: 2, t: "pick" }], ["B", "float", { r: 1, t: "pick" }]] },
  blade: { tal: [["grow", .08, 1.2]] },
  viking: { s2: [["D", [["vuln", 1, null, 1], ["mute", 1]], { sure: 1 }]], bu: [["D", ["magic", 2], { all: 1, sure: 1 }], ["B", "atkup", { r: 2, v: .4, t: "self" }], ["B", "critup", { r: 2, v: .4, t: "self" }], ["B", "twin", { r: 2, t: "self" }]] },
  puppet: { tal: [["doll", 1.5]], s1: [["hard", 100, {}]], bu: [["wall", 1, {}]] },
  gunner: { tal: [["open", [["S", 30, { of: "n", t: "all" }], ["nimble", .03, {}]]], ["tick", [["top", 30, {}]]], ["cover", .3, .5]], bu: [["x", 2.2, { n: 4, ig: 1, el: "fire", sure: 1, st: [["blind", 2], ["burn", 1]] }]] },
  bomber: { tal: [["skillHit", .3, ["crack", 1]]], s1: [["hpcut", .15, { add: 20, lv: 50 }]], s2: [["hpcut", .15, { add: 20, lv: 50, n: 2 }]], bu: [["hpcut", .3, { add: 200, lv: 50, all: 1, self: 1, rad: 300 }], ["K", .9]] },
  inventor: { tal: [["keen", .75]], s1: [["invent", 3, {}]], bu: [["sell", 1, {}], ["H", 1, { of: "m", t: "all", rev: 1, rv: 1 }], ["B", "invinc", { r: 1 }], ["mate", "atkup", { r: 1, v: .2 }]] },
  necro: { tal: [["ghoul", 2]], s1: [["B", "hide", { r: 2, t: "self" }], ["H", 1.5, { s: 1, t: "self" }], ["B", "aegis", { r: 2, v: 1.5 }]], s2: [["raise", 2, { up: .5 }]], bu: [["grudge", 3, {}]] },
  windmage: { tal: [["teamEvade", .06], ["breeze", .15]], s1: [["B", "regen", { r: 3, v: .3, int: 1 }], ["H", 1, { s: 1, t: "low" }]], s2: [["extend", 1, {}], ["B", "evade", { r: 2, v: .3 }]], bu: [["x", 1, { n: 4, s: 1 }], ["H", 2, { s: 1, t: "low", rev: 1 }], ["B", "regen", { r: 2, v: .25, int: 1 }], ["B", "evade", { r: 2, v: .4 }], ["extend", 2, {}]] },
  magician: { tal: [["tick", [["trick", 1, {}]], .6]], s1: [["hpcut", .2, { now: 1, lv: 50 }], ["B", "invinc", { r: 1, t: "self" }], ["B", "idle", { r: .3, t: "self" }], ["H", .2, { of: "m", t: "self" }]], s2: [["D", ["stun", 1], { all: 1, half: 1 }]], bu: [["cage", 3, { hit: 5 }]] },
  hacker: { tal: [["open", [["copybest", 4, {}]]], ["tick", [["badluck", 1, {}]]]], s1: [["crack", 3, { sh: 20 }]], s2: [["worsen", 3, {}]], bu: [["rob", 1, {}], ["x", 1.5, { n: 3, s: 1, lif: 1, asc: 1 }]] },
  clown: { tal: [["tick", [["mask", 1, {}]]]], s1: [["h", 1.8, { s: 1, st: [["burn", 1], ["fear", 2, .6]] }]], bu: [["h", 5.5, { s: 1, ig: 1, sure: 1, boss: 1.5 }], ["boom", 40, {}]] },
};
/* 一場只能用幾次（uses）、學別人的招式（mimic）、操偶壞掉就不能用（doll） */
const EXTRA = { alchem: { s2: { uses: 1 } }, timemage: { s2: { uses: 1 } }, astron: { s2: { uses: 2 } }, mortal: { s2: { mimic: "active" }, bu: { mimic: "burst" } }, puppet: { s1: { doll: 1 }, s2: { doll: 1 } } };
/* 時間暫停：電腦隊友改用原本的範圍暈眩，才不會把玩家定住；冷卻也照原本的 */
const SOLO = { timemage: { s1: { cd: 120, cdSolo: 21, solo: [["D", ["stun", 1], { all: 1, me: 1, rad: 320 }]] } } };
/* 沒有特別寫範圍的招式，補上迷宮的共通範圍：範圍攻擊 260、全體弱化和拆有利 320（自己周圍）、隨機連打 460、單體近戰 300 遠程 460 */
const near = (kind) => (kind === "melee" ? 300 : 460);
const area = (ops, kind) => ops.map((op) => {
  const [k, v, o] = op; if (o?.far) return op;
  if (OPS[k]) return OPS[k].foe && !o.rng && !o.all ? [k, v, { ...o, rng: near(kind) }] : op;
  if (k === "a" && !o?.rad) return [k, v, { ...o, rad: 260 }];
  if ("DE".includes(k) && o?.all && !o.rad) return [k, v, { ...o, me: 1, rad: 320 }];
  if (k === "x" && !o?.rng) return [k, v, { ...o, rng: 460 }];
  if ((k === "h" || k === "W" || "DE".includes(k) && !o?.all && !o?.rand) && !o?.rng) return [k, v, { ...o, rng: o?.s ? 460 : near(kind) }];
  if (k === "Z") return [k, v.map(([n, ...x]) => [n, ...area(x, kind)])];
  if (k === "P") return [k, area(v, kind), o];
  if (k === "L") return [k, v, { ...o, alt: area(o.alt, kind) }];
  return op;
});
/* 燃燒固定燒 10 秒（迷宮） */
const burn = (ops) => ops.map((op) => { const [k, v, o] = op, f = (s) => (s && Array.isArray(s[0]) ? s.map(f) : s && s[0] === "burn" && s[1] > 1 ? ["burn", 1, ...s.slice(2)] : s); return k === "D" ? [k, f(v), o || {}] : o?.st ? [k, v, { ...o, st: f(o.st) }] : op; });
/* 重現：放出這幾秒內我方傷害最高的主動技能（規則在 engine.js 的 scene）；原本的 ops 是沒有可重現的招式時用的 */
const REPLAY = { manga: { s2: { replay: 30 } } };
const tidy = (x, kind, id, k) => (x.p || !x.ops ? x : { ...x, ...(SOLO[id]?.[k] || {}), ...(REPLAY[id]?.[k] || {}), ...(EXTRA[id]?.[k] || {}), ops: burn(area(FIX[id]?.[k] || x.ops, kind)) });
export const CLASSES = new Map();
const ALL = LIST.map(([title, kind, ids, healer]) => ({ title, ids: ids.split(" ").map((id) => {
  const h = SR[id] || ARTS[id], a = { passive: { n: h.tal.d.split("：")[0], ops: FIX[id]?.tal || h.tal.ops }, active1: tidy(h.s1, kind, id, "s1"), active2: tidy(h.s2, kind, id, "s2"), burst: tidy(h.bu, kind, id, "bu") };
  for (const [s, k] of [["active1", "s1"], ["active2", "s2"]]) if (PASSIVE[id]?.[k]) a[s] = { ...a[s], p: 1, ops: PASSIVE[id][k] };
  CLASSES.set(id, { id, n: h.n, title: CALLERS.includes(id) ? SUMMON : title, kind, el: h.el || "", healer: !!healer, arts: a, at: CLASSES.size });
  return id;
}) }));
export const GROUPS = [...new Set(ALL.map((g) => g.title)), SUMMON].map((title) => ({ title, ids: [...CLASSES.values()].filter((c) => c.title === title).map((c) => c.id) }));

/* 浮空招式：會飛、二段跳、機關彈簧的 13 位英雄。只能套用招式，不能轉職；at 接在職業後面，圖示在 skills.webp 同樣的位置 */
export const FLYERS = new Map([...Object.entries(AIR), ...Object.keys(WINGS).map((id) => [id, ARTS[id]])].map(([id, h], i) => {
  const kind = h.kind || { m: "melee", c: "melee", r: "magic" }[h.cls] || "magic", ops = [...h.tal.ops, ...(WINGS[id] || [])], a = { passive: { n: h.tal.d.split("：")[0], ops }, active1: tidy(h.s1, kind, id, "s1"), active2: tidy(h.s2, kind, id, "s2"), burst: tidy(h.bu, kind, id, "bu") };
  return [id, { id, n: h.n, title: "浮空招式", kind, el: h.el || "", healer: false, arts: a, at: CLASSES.size + i, air: 1, tags: [ops.some((t) => t[0] === "fly") ? "飛行" : ops.some((t) => t[0] === "j2") ? "二段跳" : "機關彈簧"] }];
}));
/* 招式的來源：職業或浮空招式 */
export const moveSource = (id) => CLASSES.get(id) || FLYERS.get(id);

/* 類型標籤：坦克、治療、輔助、召喚先照小英雄的 HROLE，原本沒標的再依招式內容補上；一個職業可以有好幾個 */
const TAGS = [
  ["melee", "近戰", (c) => c.kind === "melee"], ["ranged", "遠程", (c) => c.kind === "ranged"],
  ["magic", "魔攻", "lmage astro fmage image tmage dmage onmyo timemage scholar mgirl manga detect astron miko necro windmage magician hacker clown"],
  ["heal", "治療", "priest lmage alchem wood astro pastry beauty idol bard onmyo mgirl paladin vamp alchboy mech miko inventor necro windmage"],
  ["tank", "坦克", "guard paladin strong mech chef puppet"],
  ["summon", "召喚", "onmyo vamp necro mech inventor"],
  ["support", "輔助", "wood astro onmyo archer dmage strat dancer idol pastry beauty alchem bard smith timemage scholar mgirl paladin chef astron mech miko inventor necro windmage puppet viking gunner"],
  ["control", "控場", "bard sheriff timemage image lmage dmage tmage manga detect archer dancer magician puppet hacker clown viking gunner"],
].map(([id, name, who]) => ({ id, name, has: typeof who === "string" ? ((set) => (c) => set.has(c.id))(new Set(who.split(" "))) : who }));
export const FILTERS = TAGS.map((t) => ({ id: t.id, name: t.name, ids: [...CLASSES.values()].filter(t.has).map((c) => c.id) })).filter((t) => t.ids.length);
for (const c of CLASSES.values()) c.tags = TAGS.filter((t) => t.has(c)).map((t) => t.name);

/* FF14 最常玩的職業 → 預設的職業（攻擊方式相同） */
const FROM = {
  pld: "paladin", war: "strong", drk: "guard", gnb: "smith", whm: "priest", sch: "alchem", ast: "astro", sge: "wood",
  mnk: "monk", drg: "sword", nin: "thief", sam: "samurai", rpr: "vamp", vpr: "assn", brd: "bard", mch: "mech", dnc: "dancer",
  blm: "fmage", smn: "onmyo", rdm: "tmage", pct: "manga", blu: "image",
};
/* 沒填戰鬥職業的會員：照名字固定分到一種，大家不會都一樣 */
const REST = "monk lmage archer image priest sword idol dmage chef sheriff mgirl timemage thief pastry astron strat dancer beauty".split(" ");
/* 2026-12-27 使用者要求：還沒自訂過技能的會員重新分配職業，盡量不重複。每人一種，也避開已經自己轉職的人用的（祭司、太空人、舞者）。
   先看最常玩的 FF14 職業挑相近的，沒填的再分剩下的。會員自己轉職或套用招式後，以自己選的為準；加新會員可以在這裡補一個沒人用的 */
export const ASSIGN = {
  "九里斯蒂安": "necro", "Izumi澄": "guard", "豐川奏": "magician", "狂月巴": "miko", "水母·苦拉給": "windmage", "九尾焱狐": "viking", "Yumu": "timemage",
  "拉可歐": "blade", "骸梅十穗": "gunner", "珈納希亞": "alchem", "榛果布朗尼": "pastry", "卡爾": "paladin", "火烤就是美味": "chef", "菲亞梅塔": "inventor",
  "涅維亞": "puppet", "龍鬚糖": "lmage", "宇治凜": "idol", "小露貓": "assn", "太太郎": "clown", "摩摩喳喳": "dartman", "可遇不可達鴨": "wood",
  "魯加大棒棒": "monk", "日曜": "tmage", "星爆擊": "bomber", "哈魯德": "smith", "變色龍": "thief", "小鬼鬼ouo": "mech", "申言": "strat",
  "Bubu·n": "hacker", "肚吉貳貳": "bard", "朔雪緋璃": "image", "格子": "strong", "Nana·b": "sword", "蒼響": "sheriff",
};
export function defaultClass(name, job, order = -1) {
  if (CLASSES.has(ASSIGN[name])) return ASSIGN[name];
  if (FROM[job]) return FROM[job];
  const k = order >= 0 ? order : [...String(name)].reduce((s, c) => (s * 31 + c.codePointAt(0)) >>> 0, 7);
  return REST[k % REST.length];
}
