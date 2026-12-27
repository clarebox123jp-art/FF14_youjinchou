/* 會員等級與能力的計算。只算數字，不碰畫面和資料庫；會員頁、小遊戲、戰鬥系統都讀這一份。
   ★ 想調整升級速度或公式，改「設定」這一段就好。改了 need() 或 POINTS，要同時改 Firestore 規則的 growNeed()。 */
import { BASE, MAX, STATS } from "../members-stats.js";     // 起始等級和基本能力、單項上限、六項名稱和說明
export { BASE, MAX, STATS };

/* ---------- 設定 ---------- */
export const XP_DEFAULT = 100, XP_MAX = 10000;   // 會長主辦場：每一場的經驗值由會長填，沒改就用預設值。同一場每個人都一樣多
export const xpOk = (v) => Number.isInteger(v) && v >= 1 && v <= XP_MAX;
export const MIN_LV = BASE.lv, MAX_LV = 99;   // 所有會員從 5 級開始，沒有經驗值紀錄也是 5 級
export const POINTS = 3;               // 每一級的點數；5 級一開始就有 4 級份，共 12 點
/* 從 5 級升到 lv 級，總共需要的經驗值：5→6 級 80，之後每級多 10，滿級 51,230 */
export const need = (lv) => { const k = lv - MIN_LV; return 5 * k * k + 75 * k; };
export const HP_PER_VIT = 5, MP_PER_MND = 1; // 耐力、精神每多 1 點，HP、MP 最大值加多少；耐力條的上限在 battle/config.js 的 staVit

/* ---------- 計算 ---------- */
export const levelOf = (xp) => { let lv = MIN_LV; while (lv < MAX_LV && xp >= need(lv + 1)) lv++; return lv; };
export const noAdd = () => Object.fromEntries(STATS.map((s) => [s.id, 0]));
export const spent = (add) => STATS.reduce((n, s) => n + (add?.[s.id] || 0), 0);
/* growth 是資料庫的一筆 { xp, add }；沒有資料就是 5 級、12 點還沒分配。
   回傳 lv、hp、mp、六項能力、xp（總經驗值）、have／next（這一級已有／升級需要，滿級 next 是 0）、points（還沒分配的點數） */
export function statsOf(growth) {
  const xp = growth?.xp || 0, add = { ...noAdd(), ...growth?.add }, lv = levelOf(xp), v = { lv };
  for (const s of STATS) v[s.id] = Math.min(MAX, BASE[s.id] + add[s.id]);
  v.hp = BASE.hp + (v.vit - BASE.vit) * HP_PER_VIT;
  v.mp = BASE.mp + (v.mnd - BASE.mnd) * MP_PER_MND;
  return { ...v, xp, have: xp - need(lv), next: lv < MAX_LV ? need(lv + 1) - need(lv) : 0, points: Math.max(0, (lv - 1) * POINTS - spent(add)) };
}
