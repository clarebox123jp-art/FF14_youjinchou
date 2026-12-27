/* 活動專區：在行事曆卡片顯示下一場活動（用 REST 讀公開資料，不必載入整套 Firebase） */
import { today, add, expand, stamp, nice, safeEvent } from "./dates.js";
const el = document.getElementById("calNext");
const plain = (v) => "integerValue" in v ? Number(v.integerValue) : "arrayValue" in v ? (v.arrayValue.values || []).map(plain) : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)])) : Object.values(v)[0];
try {
  const t = today();
  const r = await fetch("https://firestore.googleapis.com/v1/projects/ff14-youjinchou/databases/(default)/documents:runQuery", {
    method: "POST", body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "calendarEvents" }], where: { fieldFilter: { field: { fieldPath: "last" }, op: "GREATER_THAN_OR_EQUAL", value: { stringValue: t } } }, limit: 200 } })
  });
  if (r.ok) {
    const when = (o) => stamp(o.s, o.ev.allDay ? "23:59" : o.ev.time);
    const o = (await r.json()).filter((x) => x.document).map((x) => ({ ...Object.fromEntries(Object.entries(x.document.fields).map(([k, v]) => [k, plain(v)])), id: x.document.name.split("/").pop() })).map(safeEvent).filter(Boolean)
      .flatMap((e) => expand(e, t, add(t, 60))).filter((x) => when(x) > Date.now()).sort((a, b) => when(a) - when(b))[0];
    if (o) { el.textContent = `下一場：${o.ev.title}，${nice(o.s)}${o.ev.allDay ? "" : " " + o.ev.time}`; el.hidden = false; }
  }
} catch (_) {}
