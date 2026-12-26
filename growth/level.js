/* 會員等級與能力的計算。只算數字，不碰畫面和資料庫；會員頁、小遊戲、戰鬥系統都讀這一份。
   ★ 想調整升級速度或公式，改「設定」這一段就好。改了 need() 或 POINTS，要同時改 Firestore 規則的 growNeed()。 */
import { BASE, MAX, STATS } from "../members-stats.js";     // 1 級的基本能力、單項上限、六項名稱和說明
export { BASE, MAX, STATS };

/* ---------- 設定 ---------- */
export const XP_PER_GAME = 100;        // 會長主辦場：每一場、每個人都一樣多
export const MAX_LV = 99, POINTS = 3;  // 每升一級得到的點數
/* 從 1 級升到 lv 級，總共需要的經驗值：1→2 級 80，之後每級多 2，滿級 17,346。前 20 級大約一場升一級 */
export const need = (lv) => { const k = lv - 1; return k * k + 79 * k; };
export const HP_PER_VIT = 5, MP_PER_MND = 1; // 耐力、精神每多 1 點，HP、MP 最大值加多少

/* ---------- 計算 ---------- */
export const levelOf = (xp) => { let lv = 1; while (lv < MAX_LV && xp >= need(lv + 1)) lv++; return lv; };
export const noAdd = () => Object.fromEntries(STATS.map((s) => [s.id, 0]));
export const spent = (add) => STATS.reduce((n, s) => n + (add?.[s.id] || 0), 0);
/* growth 是資料庫的一筆 { xp, add }；沒有資料就是 1 級。
   回傳 lv、hp、mp、六項能力、xp（總經驗值）、have／next（這一級已有／升級需要，滿級 next 是 0）、points（還沒分配的點數） */
export function statsOf(growth) {
  const xp = growth?.xp || 0, add = { ...noAdd(), ...growth?.add }, lv = levelOf(xp), v = { lv };
  for (const s of STATS) v[s.id] = Math.min(MAX, BASE[s.id] + add[s.id]);
  v.hp = BASE.hp + (v.vit - BASE.vit) * HP_PER_VIT;
  v.mp = BASE.mp + (v.mnd - BASE.mnd) * MP_PER_MND;
  return { ...v, xp, have: xp - need(lv), next: lv < MAX_LV ? need(lv + 1) - need(lv) : 0, points: Math.max(0, (lv - 1) * POINTS - spent(add)) };
}
