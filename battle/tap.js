/* 連按兩次方向鍵＝奔跑，做法照小英雄迷宮（game.html 的 lastMK、runK）：同一顆鍵 0.3 秒內按兩次就跑，換方向不會停，方向鍵全部放開才停。
   戰鬥（play.js）和活動場景（scenes/app.js）共用。n 是事件自己的時間（e.timeStamp），畫面卡住時也不會算錯；按住不放的重複事件不要傳進來 */
export function createTap(gap = 300) {
  let code = "", at = 0, on = false; const T = { down(c, n) { if (code === c && n - at < gap) on = true; code = c; at = n; }, up(left) { if (!left) on = false; }, clear() { on = false; code = ""; }, get run() { return on; } };
  return T;
}
