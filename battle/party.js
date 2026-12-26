/* 把會員資料（職業、自創技能、六維）組成可以上場的單位 */
import { CFG, BASE } from "./config.js";
import { derive } from "./stats.js";
import { ARTS } from "./data/arts.js";
import { JOBS, NO_JOB } from "./data/jobs.js";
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

/* 借用小英雄招式：冷卻回合換成秒，MP 依冷卻長短給 */
function borrow(slot, job) {
  const h = ARTS[job.hero], x = { passive: { n: "", ops: h.tal.ops }, active1: h.s1, active2: h.s2, burst: h.bu }[slot], main = slot === "active1" || slot === "active2";
  return { n: slot === "passive" ? h.tal.d.split("：")[0] : x.n, ops: x.ops || [], el: h.el, mp: main ? Math.max(2, Math.min(6, x.c)) : 0, cd: main ? x.c * 3.5 : 0, magic: slot !== "passive" && job.kind === "magic", from: h.n };
}

export function build(name, intro, stats = BASE) {
  const [, code, h] = MEN.find((m) => m[0] === name), ids = fightJobs(cleanJobs(intro?.jobs?.length ? intro.jobs : firstJobs(name))), id = ids[0] || "", job = JOBS[id] || NO_JOB, own = readSkills(intro?.skills), arts = {};
  for (const s of SLOTS) { arts[s] = own[s] ? readArt(own[s].name, own[s].effect, s, job) : borrow(s, job); arts[s].text = describe(arts[s], s); arts[s].own = !!own[s]; }
  return { name, code, h, job: id, kind: job.kind, el: job.el, healer: job.healer, stats, d: derive(stats), arts };
}
export { CFG, BASE, MEN };
