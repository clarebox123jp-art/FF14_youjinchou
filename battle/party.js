/* 把會員資料（職業、自創技能、六維）組成可以上場的單位 */
import { CFG, BASE, MIN_LV } from "./config.js";
import { derive } from "./stats.js";
import { JOBS } from "./data/jobs.js";
import { ASSIGN, CLASSES, defaultClass, moveSource } from "./data/classes.js";
import { MEN } from "./data/men.js";
import { soundOf } from "./data/sounds.js";
import { readArt, describe } from "./read.js";
import { cdOf, priceOf } from "./cost.js";
import { firstJobs, cleanJobs, fightJobs } from "../members-jobs.js";
import { readSkills } from "../members-skills.js";

export const SLOTS = ["passive", "active1", "active2", "burst"];
const DB = "https://firestore.googleapis.com/v1/projects/ff14-youjinchou/databases/(default)/documents/memberIntros?pageSize=300";

/* 讀會員自己填的職業和技能（公開資料）；讀不到就只用預設 */
export async function loadIntros() {
  const out = new Map();
  try {
    for (let page = ""; ;) {
      const r = await fetch(DB + page); if (!r.ok) break;
      const d = await r.json();
      const val = (v) => (v?.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, val(x)])) : v?.arrayValue ? (v.arrayValue.values || []).map(val) : v?.stringValue ?? null);
      for (const x of d.documents || []) out.set(decodeURIComponent(x.name.split("/").pop()), { jobs: val(x.fields?.jobs) || [], skills: val(x.fields?.skills) || {}, cover: val(x.fields?.cover) || "", order: val(x.fields?.order) || "", hide: val(x.fields?.hide) || [], line: val(x.fields?.line) || "", likes: val(x.fields?.likes) || "" });
      if (!d.nextPageToken) break;
      page = "&pageToken=" + encodeURIComponent(d.nextPageToken);
    }
  } catch { /* 沒有網路時照樣能玩 */ }
  return out;
}

/* 按住技能鍵可以完整詠唱的招式：1 小法術、2 中法術、3 終極法術。原作寫明的照原作，其他魔法招式看欄位；物理招式沒有詠唱 */
const CHANT = { 救贖神光: 1, 治癒之風: 2, 璀璨聖光: 3, 神之賜福: 1, 神樹恩澤: 3, 命運塔羅牌: 2, 星空祝福: 2, 火焰球: 1, 地獄之火: 2, 烈焰爆發: 3, 連鎖閃電: 2, 麻痺落雷: 1, 怒雷狂襲: 3, 死亡宣告: 1, 黑暗封印: 2, 毀滅禁咒: 3, 朱雀召喚: 2, 青龍召喚: 2, 四聖降臨: 3 };
const tier = (a, slot, n = a.n) => (a.magic && !a.p ? CHANT[n] || { active1: 1, active2: 2, burst: 3 }[slot] || 0 : 0);
export const chantText = (a, d) => (a.chant ? `按住唸 ${+(CFG.chantTime[a.chant] * d.cast).toFixed(1)} 秒，效果 ${CFG.chantMul[a.chant]} 倍` : "");

/* 技能圖示在 skills.webp 的第幾格（一列 12 格，每個職業三格）；原作的天賦沒有圖，用 -1 */
const iconOf = (c, slot) => (slot === "passive" ? -1 : c.at * 3 + { active1: 0, active2: 1, burst: 2 }[slot]);
/* 職業的招式：MP 和冷卻照效果強弱算（cost.js），另外指定 cd 的（陰陽師、時間暫停）照指定；p 是被動招式，不用按 */
export function classArt(c, slot) {
  const x = c.arts[slot], main = slot.startsWith("active") && !x.p, { mp, pct } = !main ? { mp: 0 } : x.mp ? { mp: x.mp } : priceOf(x.ops || [], Math.max(2, Math.min(6, x.c)));
  const a = { n: x.n, ops: x.ops || [], el: c.el, mp, ...(pct ? { pct } : {}), cd: main ? (x.cd ? x.cd * CFG.cdMul : x.cool ?? cdOf(mp, x.c * 3.5 * CFG.cdMul)) : 0, magic: slot !== "passive" && !x.p && c.kind === "magic", from: c.n, fx: slot === "passive" || x.p ? "" : `${c.n}|${x.n}`, ...(x.p ? { p: 1 } : {}), ...(x.replay ? { replay: x.replay } : {}), ...(x.mimic ? { mimic: x.mimic } : {}), ...(x.uses ? { uses: x.uses } : {}), ...(x.doll ? { doll: 1 } : {}), ...(x.solo ? { solo: x.solo, cdSolo: x.cdSolo * CFG.cdMul } : {}), icon: iconOf(c, slot) };
  a.text = describe(a, slot); a.chant = tier(a, slot); return a;
}
/* 這位會員最常玩的戰鬥職業（沒有就空白） */
export const mainJob = (name, jobs) => fightJobs(cleanJobs(jobs?.length ? jobs : firstJobs(name)))[0] || "";
export const firstClass = (name, jobs) => defaultClass(name, mainJob(name, jobs), MEN.findIndex((m) => m[0] === name));

/* pick：會員在轉職選單的選擇 { cls: 職業, passive／active1／active2／burst: "職業.招式欄位|自己取的名字" }（見 class.js）
   每一格的順位：套用的現成招式 → 自己寫的技能 → 職業的招式。by 是 move／own／class */
export function slotArt(slot, pick, own, c, job) {
  const [code, nick] = String(pick?.[slot] || "").split("|"), [id, src] = code.split("."), from = moveSource(id);
  if (from && src?.slice(0, 6) === slot.slice(0, 6) && from.arts[src]) { const a = classArt(from, src); return { ...a, n: nick || a.n, orig: a.n, by: "move" }; }
  if (own[slot]) { const a = readArt(own[slot].name, own[slot].effect, slot, job); return { ...a, text: describe(a, slot), chant: tier(a, slot, ""), icon: iconOf(c, slot), by: "own" }; }
  return { ...classArt(c, slot), by: "class" };
}
export function build(name, intro, stats = BASE, pick = {}) {
  const [, code, h] = MEN.find((m) => m[0] === name) || [name, "", 48], id = mainJob(name, intro?.jobs), chosen = CLASSES.has(pick.cls), settled = chosen || CLASSES.has(ASSIGN[name]), c = CLASSES.get(chosen ? pick.cls : firstClass(name, intro?.jobs)), job = settled ? c : { ...c, ...JOBS[id] }, own = readSkills(intro?.skills);
  const arts = Object.fromEntries(SLOTS.map((s) => [s, slotArt(s, pick, own, c, job)]));
  // 專屬玩法裡和數值有關的兩個：凡人用別人的招式少花 1 MP（強招少 10%）、魔法少女詠唱時間 +50%
  if (c.id === "mortal") for (const s of ["active1", "active2"]) { const a = arts[s]; if (a.mp > 1 && (a.by === "move" && a.from !== c.n || (a.orig || a.n) === "模仿")) arts[s] = a.pct ? { ...a, pct: a.pct - .1, mp: a.mp - 1 } : { ...a, mp: Math.max(1, a.mp - 1) }; }
  const d = derive(stats); if (c.id === "mgirl") d.cast *= 1.5;
  return { name, code, h, job: id, cls: c.id, chosen, kind: job.kind, el: job.el, healer: job.healer, tank: c.tags.includes("坦克") || SLOTS.some((s) => arts[s].ops.some(([k]) => k === "T")), heals: c.tags.includes("治療"), snd: soundOf(c.id, settled ? "" : id, job), stats, d, arts };
}
export { CFG, BASE, MIN_LV, MEN };
