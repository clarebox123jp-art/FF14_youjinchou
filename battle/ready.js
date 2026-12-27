/* 開戰前的準備確認（像 FF14 的團確）：全員確認 → 倒數 5 秒 → 開打。這裡只有規則，不碰畫面，連線時每台電腦照同樣的格子算，結果一樣；畫面在 readybox.js。
   ‧ pending()：還有幾位沒確認（電腦操作的不算）；ok：確認過的人
   ‧ 不會卡住：連線時最多等 limit 秒就直接倒數；斷線或離開的人改由電腦操作，就不用等他。單人玩沒有時限
   ‧ step(秒) 回傳 true 才可以讓戰鬥往前走 */
export const WAIT = 30, COUNT = 5;
export function createGate(pending, limit = WAIT) {
  let ph = "check", t = limit;
  return {
    ok: new Set(), get ph() { return ph; }, get left() { return t; }, get moved() { return ph !== "check" || t < limit; },
    step(dt) { if (ph === "go") return true; t -= dt; if (ph === "check") { if (t <= 0 || !pending()) { ph = "count"; t = COUNT; } } else if (t <= 0) ph = "go"; return ph === "go"; },
  };
}
