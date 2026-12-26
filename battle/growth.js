/* 會員的等級和六維：由 growth/ 資料夾（成長系統）提供。會員可以隨時重新分配能力點，所以每次開打前都重讀。
   讀不到時回傳 null，由呼叫的人沿用上一次的數值。 */
import { statsOf } from "../growth/level.js";
import { allGrowth } from "../growth/data.js";

export async function memberStats() {
  try { return new Map([...(await allGrowth())].map(([name, g]) => [name, statsOf(g)])); } catch { return null; }
}
