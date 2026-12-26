/* 職業 → 戰鬥方式。kind：melee 近戰、ranged 遠程物理、magic 魔法；el 是預設屬性。
   順位：會員在會員頁選的第一個戰鬥職業。招式借用哪個 SR 職業見 classes.js。 */
const T = (kind, el, healer) => ({ kind, el, healer: !!healer });
export const JOBS = {
  pld: T("melee", "light"), war: T("melee", "earth"), drk: T("melee", "dark"), gnb: T("melee", "fire"),
  whm: T("magic", "light", 1), sch: T("magic", "grass", 1), ast: T("magic", "light", 1), sge: T("magic", "wind", 1),
  mnk: T("melee", "earth"), drg: T("melee", "wind"), nin: T("melee", "dark"), sam: T("melee", "wind"), rpr: T("melee", "dark"), vpr: T("melee", "grass"),
  brd: T("ranged", "wind"), mch: T("ranged", "fire"), dnc: T("ranged", "wind"),
  blm: T("magic", "fire"), smn: T("magic", "wind"), rdm: T("magic", "thunder"), pct: T("magic", "water"), blu: T("magic", "water"),
};
