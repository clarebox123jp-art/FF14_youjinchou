/* 把公會活動寫成訂閱檔 calendar/events.ics（GitHub Actions 執行，見 .github/workflows/calendar-ics.yml）。
   資料是網站本來就公開的 calendarEvents，不含請假、補位、報名名單。 */
import { writeFile } from "node:fs/promises";
import { icsText } from "./ics.js";
import { safeEvent, expand, today, add } from "./dates.js";
const DB = "https://firestore.googleapis.com/v1/projects/ff14-youjinchou/databases/(default)/documents/calendarEvents?pageSize=300";
const plain = (v) => "integerValue" in v ? Number(v.integerValue) : "arrayValue" in v ? (v.arrayValue.values || []).map(plain) : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)])) : Object.values(v)[0];
const list = [];
for (let page = ""; ;) {
  const r = await fetch(DB + (page && "&pageToken=" + encodeURIComponent(page)));
  if (!r.ok) throw new Error("讀不到行事曆資料：HTTP " + r.status);
  const j = await r.json();
  for (const d of j.documents || []) { const ev = safeEvent({ ...Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, plain(v)])), id: d.name.split("/").pop() }); if (ev) list.push(ev); }
  if (!(page = j.nextPageToken)) break;
}
list.sort((a, b) => (a.id < b.id ? -1 : 1));      // 順序固定，內容沒變就不會產生新的 commit
await writeFile(new URL("events.ics", import.meta.url), icsText(list));
/* 網頁遊戲的團康活動另外寫一份 calendar/party.json：未來 30 天、名稱對得上的才放，party.js 用它在書籤和祭典活動頁提示。
   ★ 新的網頁遊戲要在這裡加一行：活動名稱裡的字 → 祭典活動頁那張卡片的連結 */
const GAMES = [[/龍王爭奪戰|站錯就開打|猜猜樂/, "ox/index.html"], [/你畫我猜/, "draw/index.html"], [/知識王/, "quiz/index.html"], [/副本挑戰/, "battle/index.html"]];
/* 沒填結束時間的留空（party.js 當作三小時）；結束比開始早，就是跨過午夜 */
const endAt = (o, ev) => (ev.endTime ? `${o.e === o.s && ev.endTime <= ev.time ? add(o.s, 1) : o.e}T${ev.endTime}` : "");
const t = today(), party = list.flatMap((ev) => { const g = GAMES.find(([re]) => re.test(ev.title)); return g ? expand(ev, add(t, -1), add(t, 30)).map((o) => ({ id: ev.id, page: g[1], title: ev.title, date: o.s, time: ev.allDay ? "" : ev.time, end: ev.allDay ? "" : endAt(o, ev), cap: ev.cap || 0, signup: true })) : []; })
  .sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
await writeFile(new URL("party.json", import.meta.url), JSON.stringify(party, null, 1) + "\n");
console.log(`已寫入 ${list.length} 個活動，其中 ${party.length} 場網頁團康。`);
