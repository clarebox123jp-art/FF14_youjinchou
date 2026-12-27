/* 產生 iCalendar（.ics）：網頁的下載按鈕和 GitHub Actions 的訂閱檔共用 */
import { add, diff, stamp, every } from "./dates.js";
const RR = { daily: "FREQ=DAILY", weekly: "FREQ=WEEKLY", biweekly: "FREQ=WEEKLY", monthly: "FREQ=MONTHLY", yearly: "FREQ=YEARLY" };
export const cd = (s) => s.replaceAll("-", ""), ct = (t) => t.replace(":", "") + "00";
export const endOf = (ev, d) => {                                // 沒填結束時間就當一小時；跨午夜順延一天
  const e = add(d, diff(ev.start, ev.end));
  if (ev.allDay) return [add(e, 1), ""];
  if (ev.endTime) return [e === d && ev.endTime <= ev.time ? add(e, 1) : e, ev.endTime];
  const [hh, mm] = ev.time.split(":").map(Number);
  return [hh === 23 ? add(e, 1) : e, `${String((hh + 1) % 24).padStart(2, "0")}:${String(mm).padStart(2, "0")}`];
};
export const rrule = (ev) => RR[ev.repeat] ? "RRULE:" + RR[ev.repeat] + (every(ev) > 1 ? ";INTERVAL=" + every(ev) : "") + (ev.until ? ";UNTIL=" + cd(ev.until) + (ev.allDay ? "" : "T155959Z") : "") : "";
/* updatedAt：網頁拿到的是 Firestore Timestamp，訂閱檔拿到的是 ISO 字串。用它當時間戳，內容沒變時檔案就完全一樣 */
const when = (ev) => new Date(ev.updatedAt?.toMillis?.() ?? (typeof ev.updatedAt === "string" ? ev.updatedAt : stamp(ev.start))).toISOString().replace(/[-:]|\.\d+/g, "");
export function icsText(list) {
  const q = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n").replace(/([,;])/g, "\\$1");
  const body = list.flatMap((ev) => {
    const [ed, et] = endOf(ev, ev.start), z = ev.allDay ? ";VALUE=DATE:" : ";TZID=Asia/Taipei:", at = (d, t) => cd(d) + (ev.allDay ? "" : "T" + ct(t));
    return ["BEGIN:VEVENT", `UID:${ev.id}@youjinchou`, "DTSTAMP:" + when(ev), "LAST-MODIFIED:" + when(ev), "DTSTART" + z + at(ev.start, ev.time), "DTEND" + z + at(ed, et), rrule(ev),
      ev.ex?.length && "EXDATE" + z + ev.ex.map((d) => at(d, ev.time)).join(","), "SUMMARY:" + q(ev.title), ev.place && "LOCATION:" + q(ev.place),
      "DESCRIPTION:" + q([ev.host && "主辦：" + ev.host, ev.note, "https://clarebox123jp-art.github.io/FF14_youjinchou/calendar.html"].filter(Boolean).join("\n")), "END:VEVENT"].filter(Boolean);
  });
  const tz = ["BEGIN:VTIMEZONE", "TZID:Asia/Taipei", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0800", "TZOFFSETTO:+0800", "END:STANDARD", "END:VTIMEZONE"];
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Youjinchou//Guild Calendar//ZH", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:幻想友人帳 公會活動", "X-WR-TIMEZONE:Asia/Taipei", "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H", ...tz, ...body, "END:VCALENDAR"];
  const fold = (l) => { const o = []; let c = "", n = 0; for (const x of l) { const w = new TextEncoder().encode(x).length; if (n + w > 73) { o.push(c); c = " "; n = 1; } c += x; n += w; } return [...o, c].join("\r\n"); };
  return lines.map(fold).join("\r\n") + "\r\n";
}
