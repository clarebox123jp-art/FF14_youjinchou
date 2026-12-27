/* 把「近 7 天公會活動」寫進 Discord：第一次發新訊息，之後每次改寫同一則。
   資料來源和網站行事曆相同（Firestore calendarEvents，公開可讀）。 */
import { readFile, writeFile } from "node:fs/promises";
import { today, add, expand, nice, safeEvent } from "../calendar/dates.js";

const PAGE = "https://clarebox123jp-art.github.io/FF14_youjinchou/calendar.html";
const DB = "https://firestore.googleapis.com/v1/projects/ff14-youjinchou/databases/(default)/documents:runQuery";
const ID_FILE = new URL("message-id.txt", import.meta.url);
const DAYS = 7;
const ICON = { raid: "⚔️", map: "🗺️", rp: "🍵", meet: "🍻", game: "🏆", help: "🤝", wed: "💒", birth: "🎂", other: "📌" };

const plain = (v) => "integerValue" in v ? Number(v.integerValue) : "arrayValue" in v ? (v.arrayValue.values || []).map(plain) : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)])) : Object.values(v)[0];
/* 會員填的文字：去掉換行、跳脫 Markdown 符號、限制長度 */
const safe = (s, n) => { const t = [...String(s || "").replace(/\s+/g, " ").trim()]; return (t.length > n ? t.slice(0, n - 1).join("") + "…" : t.join("")).replace(/[\\*_~`|>#[\]()<@:-]/g, "\\$&"); };

async function events(from) {
  const r = await fetch(DB, { method: "POST", body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "calendarEvents" }], where: { fieldFilter: { field: { fieldPath: "last" }, op: "GREATER_THAN_OR_EQUAL", value: { stringValue: from } } }, limit: 500 } }) });
  if (!r.ok) throw new Error("讀不到行事曆資料：HTTP " + r.status);
  return (await r.json()).filter((x) => x.document).map((x) => safeEvent({ ...Object.fromEntries(Object.entries(x.document.fields).map(([k, v]) => [k, plain(v)])), id: x.document.name.split("/").pop() })).filter(Boolean);
}

export function build(list, from) {
  const to = add(from, DAYS - 1), days = new Map();
  for (const o of list.flatMap((e) => expand(e, from, to))) {
    const d = o.s < from ? from : o.s;             // 已經開始的多日活動列在今天
    days.set(d, [...(days.get(d) || []), o]);
  }
  const order = (o) => (o.ev.allDay ? "" : o.ev.time);
  const text = [...days.keys()].sort().map((d) => {
    const rows = days.get(d).sort((a, b) => order(a).localeCompare(order(b))).map(({ ev, s, e }) =>
      `${ICON[ev.cat] || ICON.other} ${ev.allDay ? "整天" : ev.time}　${safe(ev.title, 60)}${ev.place ? `（${safe(ev.place, 40)}）` : ""}${e > s ? `，到 ${nice(e)}` : ""}`);
    return `**${nice(d)}${d === from ? " 今天" : ""}**\n${rows.join("\n")}`;
  });
  let body = "";
  for (const t of text) {
    if (body.length + t.length > 3800) { body += "\n\n還有更多活動，請看網站行事曆。"; break; }
    body += (body ? "\n\n" : "") + t;
  }
  return {
    embeds: [{
      title: "近 7 天公會活動", url: PAGE, color: 0xc9a45c,
      description: body || "這 7 天還沒有活動，想揪團就到行事曆新增一場吧！",
      footer: { text: "每天凌晨自動更新，時間為台灣時間" }, timestamp: new Date().toISOString()
    }],
    allowed_mentions: { parse: [] }                 // 不通知任何人
  };
}

async function main() {
  const hook = (process.env.DISCORD_CALENDAR_WEBHOOK || "").trim().replace(/\/+$/, "");
  if (!hook) { console.log("::notice::還沒有設定 DISCORD_CALENDAR_WEBHOOK，這次略過。"); return; }
  const from = today(), body = JSON.stringify(build(await events(from), from));
  const call = async (method, path) => {
    try { return await fetch(hook + path, { method, headers: { "Content-Type": "application/json" }, body }); }
    catch { throw new Error("連不上 Discord，請確認 webhook 網址是否完整。"); }   // 不印出網址
  };
  const id = (await readFile(ID_FILE, "utf8").catch(() => "")).trim();
  if (id) {
    const r = await call("PATCH", "/messages/" + id);
    if (r.ok) { console.log("已更新訊息。"); return; }
    const code = (await r.json().catch(() => ({}))).code;
    if (code !== 10008) throw new Error(`更新失敗：HTTP ${r.status}，代碼 ${code}`);   // 10008＝訊息已被刪除，才重新發一則
  }
  const r = await call("POST", "?wait=true");
  if (!r.ok) throw new Error("發文失敗：HTTP " + r.status);
  await writeFile(ID_FILE, (await r.json()).id + "\n");
  console.log("已發出新訊息。");
}
if (process.argv[1] === new URL(import.meta.url).pathname) main().catch((e) => { console.error("::error::" + e.message); process.exitCode = 1; });
