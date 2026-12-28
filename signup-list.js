/* 活動報名名單的算法：報名視窗（signup.js）和遊戲裡的預留位置（ox/app.js）共用。
   rows 是 calendarRsvp 同一個活動、同一天的資料。同一個遊戲 ID 用兩台裝置報過名時，以最後一次的選擇為準；
   照報名時間排，前 cap 位保留位置（in），之後是候補（wait），有人取消就自動遞補。 */
const time = (r) => r.at?.toMillis?.() ?? r.t ?? Infinity;      // 剛送出、伺服器還沒回時間的排最後
export function signupList(rows, ev, date, cap) {
  const last = new Map();
  for (const r of rows) if (r.ev === ev && r.date === date) { const o = last.get(r.name); if (!o || time(r) > time(o)) last.set(r.name, r); }
  const L = [...last.values()].filter((r) => r.s === "yes").sort((a, b) => time(a) - time(b) || (a.name < b.name ? -1 : 1));
  return { in: cap ? L.slice(0, cap) : L, wait: cap ? L.slice(cap) : [] };
}
