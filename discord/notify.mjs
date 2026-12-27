/* 活動開始前 12 小時，到對應的 Discord 討論區通知。設定在 notify-config.json，發送記錄在 notify-sent.json。
   分兩步執行，兩步之間把記錄推回 repo：plan 先登記要發的場次，send 才真的發。
   這樣就算中途出錯，也只會少發，不會重複 @here。 */
import { readFile, writeFile } from "node:fs/promises";
import { today, add, expand, stamp, nice, safeEvent } from "../calendar/dates.js";

const PAGE = "https://clarebox123jp-art.github.io/FF14_youjinchou/calendar.html";
const DB = "https://firestore.googleapis.com/v1/projects/ff14-youjinchou/databases/(default)/documents:runQuery";
const dayOf = (t) => new Date(t + 8 * 36e5).toISOString().slice(0, 10);          // 台灣日期
const RUN = `${process.env.GITHUB_RUN_ID || "local"}-${process.env.GITHUB_RUN_ATTEMPT || 1}`;
const file = (n) => new URL(n, import.meta.url), H = 36e5;
const plain = (v) => "integerValue" in v ? Number(v.integerValue) : "arrayValue" in v ? (v.arrayValue.values || []).map(plain) : "mapValue" in v ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)])) : Object.values(v)[0];
const safe = (s, n) => { const t = [...String(s || "").replace(/\s+/g, " ").trim()]; return (t.length > n ? t.slice(0, n - 1).join("") + "…" : t.join("")).replace(/[\\*_~`|>#[\]()<@:-]/g, "\\$&"); };

/* 整天的活動當作當天 00:00 開始，所以前一天中午通知 */
export const startOf = (ev, d) => stamp(d, ev.allDay ? "00:00" : ev.time);

/* 通知時間：開始前 hours 小時；落在晚上 21:00 之後到早上 08:00 之前，就提前到那一晚 21:00 */
export function noticeAt(ev, d, cfg) {
  const t = startOf(ev, d) - cfg.hours * H, min = Math.floor(t / 6e4 + 480) % 1440, [q, w] = [cfg.quietFrom * 60, cfg.quietTo * 60];   // min：台灣時間當天第幾分鐘
  return min > q ? t - (min - q) * 6e4 : min < w ? t - (min + 1440 - q) * 6e4 : t;
}

/* 找出現在該通知的場次；sent 的 key 是「活動編號_日期」，每場只會有一筆 */
export function due(list, sent, cfg, now) {
  const day = dayOf(now), out = [], hour = Math.floor(now / H + 8) % 24;
  if (hour >= cfg.holdFrom || hour < cfg.quietTo) return out;          // 半夜不發；晚到的等早上 08:00 再補
  let pings = Object.values(sent).filter((r) => r.ping && now - r.at < 24 * H).length;
  for (const { ev, s } of list.filter((e) => !cfg.skipCats.includes(e.cat)).flatMap((e) => expand(e, add(day, -1), add(day, 2)))) {
    const key = `${ev.id}_${s}`, left = startOf(ev, s) - now;
    if (sent[key] || noticeAt(ev, s, cfg) > now || left < cfg.lateLimitHours * H) continue;
    const to = cfg.routes.find((r) => r.event === ev.id), ping = cfg.pingUids.includes(ev.uid) && pings < cfg.maxPingsPerDay;
    if (ping) pings++;
    out.push({ key, ev, s, ping, channel: to?.channel || cfg.defaultChannel, thread: to?.thread || "" });
  }
  return out;
}

export function message(ev, s, ping, state = "") {
  const lines = [`🕘 ${nice(s)} ${ev.allDay ? "整天" : ev.time}${ev.endTime ? "–" + ev.endTime : ""}`,
    ev.place ? `📍 ${safe(ev.place, 60)}` : null, ev.host ? `👤 主辦：${safe(ev.host, 30)}` : null, ev.note ? `📝 ${safe(ev.note, 200)}` : null,
    "", ev.roster?.length ? "要請假或補位，請點上面的標題到行事曆填寫。" : "點上面的標題可以看詳情和報名。"].filter((x) => x !== null);
  return {
    content: state || (ping ? "@here 活動快開始囉！" : "活動快開始囉！"),          // 會員填的字只放在 embed，裡面的 @ 不會提醒任何人
    embeds: [{ title: safe(ev.title, 80), url: `${PAGE}?e=${ev.id}&d=${s}`, color: 0xc9a45c, description: lines.join("\n") }],
    allowed_mentions: { parse: ping && !state ? ["everyone"] : [] }                 // everyone 這一類同時管 @here
  };
}

async function events(from) {
  const r = await fetch(DB, { method: "POST", body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "calendarEvents" }], where: { fieldFilter: { field: { fieldPath: "last" }, op: "GREATER_THAN_OR_EQUAL", value: { stringValue: from } } }, limit: 500 } }) });
  if (!r.ok) throw new Error("讀不到行事曆資料：HTTP " + r.status);
  return (await r.json()).filter((x) => x.document).map((x) => safeEvent({ ...Object.fromEntries(Object.entries(x.document.fields).map(([k, v]) => [k, plain(v)])), id: x.document.name.split("/").pop() })).filter(Boolean);
}

/* Secret 裡每行一個 webhook 網址，順序不限：問 Discord 每個網址屬於哪個頻道 */
async function hooks() {
  const map = {}, urls = [process.env.DISCORD_CALENDAR_WEBHOOK, process.env.DISCORD_NOTIFY_WEBHOOKS].join("\n").split(/\s+/).filter(Boolean);
  for (const u of urls) {
    const r = await fetch(u).catch(() => null);
    if (r?.ok) map[(await r.json()).channel_id] = u; else console.log("::warning::有一個 webhook 網址不能用，請檢查 Secret。");
  }
  return map;
}

async function main(step) {
  if (!(process.env.DISCORD_NOTIFY_WEBHOOKS || "").trim()) { console.log("::notice::還沒有設定 DISCORD_NOTIFY_WEBHOOKS，這次略過。"); return; }
  const read = async (n, d) => JSON.parse(await readFile(file(n), "utf8").catch(() => d));
  const cfg = await read("notify-config.json"), sent = await read("notify-sent.json", "{}"), now = Date.now();
  const list = await events(add(today(), -2)), save = () => writeFile(file("notify-sent.json"), JSON.stringify(sent, null, 1) + "\n");
  if (step === "plan") {
    for (const [k, r] of Object.entries(sent)) if (now - r.at > 7 * 24 * H) delete sent[k];
    for (const o of due(list, sent, cfg, now)) sent[o.key] = { at: now, ping: o.ping, channel: o.channel, thread: o.thread, time: o.ev.allDay ? "整天" : o.ev.time, run: RUN };
    if (Object.keys(sent).length || Object.keys(await read("notify-sent.json", "{}")).length) await save();
    return;
  }
  const hook = await hooks();
  const call = (r, method, path, body) => fetch(`${hook[r.channel]}${path}${path.includes("?") ? "&" : "?"}${r.thread ? "thread_id=" + r.thread : ""}`, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => ({ ok: false, status: "連線失敗" }));
  for (const [key, r] of Object.entries(sent)) {
    const i = key.lastIndexOf("_"), s = key.slice(i + 1), ev = list.find((e) => e.id === key.slice(0, i)), on = ev && expand(ev, s, s).some((o) => o.s === s);
    const time = on ? (ev.allDay ? "整天" : ev.time) : "";
    if (!hook[r.channel]) { if (!r.msg && r.run === RUN) { delete sent[key]; console.log("::warning::缺少頻道 " + r.channel + " 的 webhook，補上後會再試。"); } continue; }
    if (!r.msg) {
      if (r.run !== RUN || !on || startOf(ev, s) <= now) continue;
      const x = await call(r, "POST", "?wait=true", message(ev, s, r.ping));
      if (x.ok) { r.msg = (await x.json()).id; console.log("已通知：" + key); }
      else { console.log("::error::通知失敗：HTTP " + x.status); process.exitCode = 1; }
    } else if (!r.gone && startOf({ allDay: r.time === "整天", time: r.time }, s) > now && time !== r.time) {
      /* 通知後才改時間、改期或取消：改寫原本那則，不再提醒 */
      const x = await call(r, "PATCH", "/messages/" + r.msg, on ? message(ev, s, false, "時間有更動，請看下面的新時間。") : { content: "這一場已取消或改期，請以行事曆為準：" + PAGE, embeds: [], allowed_mentions: { parse: [] } });
      if (x.ok) { if (on) r.time = time; else r.gone = true; }
    }
  }
  await save();
}
if (process.argv[2]) main(process.argv[2]).catch((e) => { console.error("::error::" + e.message); process.exitCode = 1; });
