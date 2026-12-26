/* 會員的等級和六維：由 growth/ 資料夾（成長系統）提供。
   LIVE 改成 true 就會讀線上資料；還沒開放前，大家都用 LV.1 的基本能力。 */
const LIVE = false;
export async function memberStats() {
  if (!LIVE) return new Map();
  try {
    const [{ statsOf }, { allGrowth }] = await Promise.all([import("../growth/level.js"), import("../growth/data.js")]);
    return new Map([...(await allGrowth())].map(([name, g]) => [name, statsOf(g)]));
  } catch { return new Map(); }
}
