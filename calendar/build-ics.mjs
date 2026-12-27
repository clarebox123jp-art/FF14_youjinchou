/* 把公會活動寫成訂閱檔 calendar/events.ics（GitHub Actions 執行，見 .github/workflows/calendar-ics.yml）。
   資料是網站本來就公開的 calendarEvents，不含請假、補位、報名名單。 */
import { writeFile } from "node:fs/promises";
import { icsText } from "./ics.js";
import { safeEvent } from "./dates.js";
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
console.log(`已寫入 ${list.length} 個活動。`);
