/* 職業英雄：還沒寫自創技能的會員，先用這裡的職業招式，可以自由轉職。
   名單＝小英雄的 51 位（最後四行是使用者 2026-12-27 加的 13 位，和其他職業一視同仁，不分稀有度，選單上併進同名的分組）；這裡的順序就是 classes.webp 小圖的順序（每格 96，一列 10 個），新職業加在最後。
   kind：melee 近戰、ranged 遠程物理、magic 魔法；healer＝自創招式沒寫對象時，補血給隊友。 */
import { ARTS } from "./arts.js";
import { AIR, PASSIVE, SR, WINGS } from "./sr.js";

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
/* arts.js 是工具產生的，浮空等照迷宮補回來的寫在這裡（說明見 sr.js 最上面和 read.js） */
const FIX = {
  monk: { s1: [["B", "thorn", { r: 2, v: 1, t: "pick", cap: .03 }], ["B", "dr", { r: 2, v: .3, t: "pick" }]] },
  strong: { s1: [["L", 3, { rng: 300, fall: 2, way: 1.5, st: ["stun", 1], alt: [["h", 2, { st: ["stun", 1] }]] }]] },
  astron: { s1: [["F", 1.8, { s: 1, rad: 330 }]], s2: [["B", "float", { r: 1, t: "pick" }]] },
  strat: { s2: [["B", "boost", { r: 2, t: "pick" }]] },
  chef: { s2: [["H", .6, { s: 1, t: "all" }], ["B", "atkup", { r: 2, v: .2 }], ["B", "tireless", { r: 2, t: "pick" }]] },
  timemage: { s1: [["J", 10]] },
  astro: { bu: [["Q", 1, {}], ["B", "quick", { r: 2 }]] },
  bard: { bu: [["D", ["sleep", 3], { all: 1 }], ["B", "regen", { r: 3, v: .015 }]] },
  magician: { bu: [["D", ["stun", 3], {}], ["D", ["nobuff", 3], {}], ["D", ["noheal", 3], {}], ["h", 3, { s: 1 }]] },
  bomber: { bu: [["a", 8, { ig: 1, rad: 300, self: 1 }], ["K", .9]] },
  inventor: { tal: [["castHeal", .2, .75, 5]] },
  pastry: { s2: [["H", .8, { s: 1, t: "all" }], ["B", "regen", { r: 2, v: .015 }]], bu: [["H", 1.5, { s: 1, t: "all", rev: 1 }], ["B", "regen", { r: 3, v: .015 }], ["B", "atkup", { r: 2, v: .2 }]] },
};
/* 時間暫停：電腦隊友改用原本的範圍暈眩，才不會把玩家定住；冷卻也照原本的 */
const SOLO = { timemage: { s1: { cd: 120, cdSolo: 21, solo: [["D", ["stun", 1], { all: 1, me: 1, rad: 320 }]] } } };
/* 沒有特別寫範圍的招式，補上迷宮的共通範圍：範圍攻擊 260、全體弱化和拆有利 320（自己周圍）、隨機連打 460、單體近戰 300 遠程 460 */
const near = (kind) => (kind === "melee" ? 300 : 460);
const area = (ops, kind) => ops.map((op) => {
  const [k, v, o] = op; if (o?.far) return op;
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
const tidy = (x, kind, id, k) => (x.p || !x.ops ? x : { ...x, ...(SOLO[id]?.[k] || {}), ...(REPLAY[id]?.[k] || {}), ops: burn(area(FIX[id]?.[k] || x.ops, kind)) });
export const CLASSES = new Map();
const ALL = LIST.map(([title, kind, ids, healer]) => ({ title, ids: ids.split(" ").map((id) => {
  const h = SR[id] || ARTS[id], a = { passive: { n: h.tal.d.split("：")[0], ops: FIX[id]?.tal || h.tal.ops }, active1: tidy(h.s1, kind, id, "s1"), active2: tidy(h.s2, kind, id, "s2"), burst: tidy(h.bu, kind, id, "bu") };
  for (const [s, k] of [["active1", "s1"], ["active2", "s2"]]) if (PASSIVE[id]?.[k]) a[s] = { ...a[s], p: 1, ops: PASSIVE[id][k] };
  CLASSES.set(id, { id, n: h.n, title, kind, el: h.el || "", healer: !!healer, arts: a, at: CLASSES.size });
  return id;
}) }));
export const GROUPS = [...new Set(ALL.map((g) => g.title))].map((title) => ({ title, ids: ALL.filter((g) => g.title === title).flatMap((g) => g.ids) }));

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
  ["summon", "召喚", "onmyo vamp necro"],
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
