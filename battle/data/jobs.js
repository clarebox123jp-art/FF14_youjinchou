/* 職業 → 戰鬥方式。kind：melee 近戰、ranged 遠程物理、magic 魔法；el 是預設屬性；
   hero 是「還沒寫自創技能」時借用的小英雄招式（data/arts.js 的代號）。
   順位：會員在會員頁選的第一個戰鬥職業。 */
const T = (kind, el, hero, healer) => ({ kind, el, hero, healer: !!healer });
export const JOBS = {
  pld: T("melee", "light", "paladin"), war: T("melee", "earth", "strong"), drk: T("melee", "dark", "reaper"), gnb: T("melee", "fire", "viking"),
  whm: T("magic", "light", "lmage", 1), sch: T("magic", "grass", "alchem", 1), ast: T("magic", "light", "timemage", 1), sge: T("magic", "wind", "cancer", 1),
  mnk: T("melee", "earth", "monk"), drg: T("melee", "wind", "wspirit"), nin: T("melee", "dark", "thief"), sam: T("melee", "wind", "blade"), rpr: T("melee", "dark", "ghostfox"), vpr: T("melee", "grass", "scorpio"),
  brd: T("ranged", "wind", "bard"), mch: T("ranged", "fire", "gunner"), dnc: T("ranged", "wind", "dancer"),
  blm: T("magic", "fire", "phoenix"), smn: T("magic", "wind", "dragcall"), rdm: T("magic", "thunder", "zeus"), pct: T("magic", "water", "mermaid"), blu: T("magic", "water", "mermaid"),
};
export const NO_JOB = T("melee", "", "monk");
