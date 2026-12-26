/* 把會員資料（職業、自創技能、六維）組成可以上場的單位 */
import { CFG, BASE } from "./config.js";
import { derive } from "./stats.js";
import { JOBS } from "./data/jobs.js";
import { CLASSES, defaultClass } from "./data/classes.js";
import { MEN } from "./data/men.js";
import { readArt, describe } from "./read.js";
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
      for (const x of d.documents || []) out.set(decodeURIComponent(x.name.split("/").pop()), { jobs: val(x.fields?.jobs) || [], skills: val(x.fields?.skills) || {} });
      if (!d.nextPageToken) break;
      page = "&pageToken=" + encodeURIComponent(d.nextPageToken);
    }
  } catch { /* 沒有網路時照樣能玩 */ }
  return out;
}

/* SR 職業的招式：冷卻回合換成秒，MP 依冷卻長短給；p 是被動招式，不用按 */
export function classArt(c, slot) {
  const x = c.arts[slot], main = slot.startsWith("active") && !x.p;
  const a = { n: x.n, ops: x.ops || [], el: c.el, mp: main ? Math.max(2, Math.min(6, x.c)) : 0, cd: main ? x.c * 3.5 : 0, magic: slot !== "passive" && !x.p && c.kind === "magic", from: c.n, ...(x.p ? { p: 1 } : {}) };
  a.text = describe(a, slot); return a;
}
/* 這位會員最常玩的戰鬥職業（沒有就空白） */
export const mainJob = (name, jobs) => fightJobs(cleanJobs(jobs?.length ? jobs : firstJobs(name)))[0] || "";
export const firstClass = (name, jobs) => defaultClass(name, mainJob(name, jobs), MEN.findIndex((m) => m[0] === name));

/* pick：會員在轉職選單的選擇 { cls: 職業, passive／active1／active2／burst: "職業.招式欄位|自己取的名字" }（見 class.js）
   每一格的順位：套用的現成招式 → 自己寫的技能 → SR 職業的招式。by 是 move／own／class */
export function slotArt(slot, pick, own, c, job) {
  const [code, nick] = String(pick?.[slot] || "").split("|"), [id, src] = code.split("."), from = CLASSES.get(id);
  if (from && src?.slice(0, 6) === slot.slice(0, 6) && from.arts[src]) { const a = classArt(from, src); return { ...a, n: nick || a.n, orig: a.n, by: "move" }; }
  if (own[slot]) { const a = readArt(own[slot].name, own[slot].effect, slot, job); return { ...a, text: describe(a, slot), by: "own" }; }
  return { ...classArt(c, slot), by: "class" };
}
export function build(name, intro, stats = BASE, pick = {}) {
  const [, code, h] = MEN.find((m) => m[0] === name) || [name, "", 48], id = mainJob(name, intro?.jobs), chosen = CLASSES.has(pick.cls), c = CLASSES.get(chosen ? pick.cls : firstClass(name, intro?.jobs)), job = chosen ? c : { ...c, ...JOBS[id] }, own = readSkills(intro?.skills);
  const arts = Object.fromEntries(SLOTS.map((s) => [s, slotArt(s, pick, own, c, job)]));
  return { name, code, h, job: id, cls: c.id, chosen, kind: job.kind, el: job.el, healer: job.healer, stats, d: derive(stats), arts };
}
export { CFG, BASE, MEN };
