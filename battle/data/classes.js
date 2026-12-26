/* SR 職業英雄：還沒寫自創技能的會員，先用這裡的職業招式，可以自由轉職。
   名單＝小英雄的 SR 稀有度（全部英雄扣掉 SSR、R、UR），共 38 位；這裡的順序就是 classes.webp 小圖的順序（每格 96，一列 10 個），新職業加在最後。
   kind：melee 近戰、ranged 遠程物理、magic 魔法；healer＝自創招式沒寫對象時，補血給隊友。 */
import { ARTS } from "./arts.js";
import { SR, PASSIVE } from "./sr.js";

const LIST = [
  ["近戰", "melee", "sword samurai monk strong paladin guard vamp thief assn smith chef mortal alchboy"],
  ["遠程物理", "ranged", "archer mech bard dancer sheriff"],
  ["治療輔助", "magic", "priest lmage alchem wood astro pastry beauty idol strat", 1],
  ["魔法", "magic", "fmage image tmage dmage onmyo timemage scholar mgirl manga detect astron"],
];
export const CLASSES = new Map();
export const GROUPS = LIST.map(([title, kind, ids, healer]) => ({ title, ids: ids.split(" ").map((id) => {
  const h = SR[id] || ARTS[id], a = { passive: { n: h.tal.d.split("：")[0], ops: h.tal.ops }, active1: h.s1, active2: h.s2, burst: h.bu };
  for (const [s, k] of [["active1", "s1"], ["active2", "s2"]]) if (PASSIVE[id]?.[k]) a[s] = { ...a[s], p: 1, ops: PASSIVE[id][k] };
  CLASSES.set(id, { id, n: h.n, title, kind, el: h.el || "", healer: !!healer, arts: a, at: CLASSES.size });
  return id;
}) }));

/* 類型標籤：坦克、治療、輔助、召喚先照小英雄的 HROLE，原本沒標的再依招式內容補上；一個職業可以有好幾個 */
const TAGS = [
  ["melee", "近戰", (c) => c.kind === "melee"], ["ranged", "遠程", (c) => c.kind === "ranged"],
  ["magic", "魔攻", "lmage astro fmage image tmage dmage onmyo timemage scholar mgirl manga detect astron"],
  ["heal", "治療", "priest lmage alchem wood astro pastry beauty idol bard onmyo mgirl paladin vamp alchboy mech"],
  ["tank", "坦克", "guard paladin strong mech chef"],
  ["summon", "召喚", "onmyo vamp"],
  ["support", "輔助", "wood astro onmyo archer dmage strat dancer idol pastry beauty alchem bard smith timemage scholar mgirl paladin chef astron mech"],
  ["control", "控場", "bard sheriff timemage image lmage dmage tmage manga detect archer dancer"],
].map(([id, name, who]) => ({ id, name, has: typeof who === "string" ? ((set) => (c) => set.has(c.id))(new Set(who.split(" "))) : who }));
export const FILTERS = TAGS.map((t) => ({ id: t.id, name: t.name, ids: [...CLASSES.values()].filter(t.has).map((c) => c.id) })).filter((t) => t.ids.length);
for (const c of CLASSES.values()) c.tags = TAGS.filter((t) => t.has(c)).map((t) => t.name);

/* FF14 最常玩的職業 → 預設的 SR 職業（攻擊方式相同） */
const FROM = {
  pld: "paladin", war: "strong", drk: "guard", gnb: "smith", whm: "priest", sch: "alchem", ast: "astro", sge: "wood",
  mnk: "monk", drg: "sword", nin: "thief", sam: "samurai", rpr: "vamp", vpr: "assn", brd: "bard", mch: "mech", dnc: "dancer",
  blm: "fmage", smn: "onmyo", rdm: "tmage", pct: "manga", blu: "image",
};
/* 沒填戰鬥職業的會員：照名字固定分到一種，大家不會都一樣 */
const REST = "monk lmage archer image priest sword idol dmage chef sheriff mgirl timemage thief pastry astron strat dancer beauty".split(" ");
export function defaultClass(name, job, order = -1) {
  if (FROM[job]) return FROM[job];
  const k = order >= 0 ? order : [...String(name)].reduce((s, c) => (s * 31 + c.codePointAt(0)) >>> 0, 7);
  return REST[k % REST.length];
}
