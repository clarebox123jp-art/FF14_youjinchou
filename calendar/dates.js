/* 日期工具：日期一律用 "YYYY-MM-DD" 字串，時間為台灣時間 */
export const TZ = "Asia/Taipei";
export const WD = ["日", "一", "二", "三", "四", "五", "六"];
const toD = (s) => new Date(s + "T12:00:00Z");
export const fmt = (d) => d.toISOString().slice(0, 10);
export const add = (s, n) => { const d = toD(s); d.setUTCDate(d.getUTCDate() + n); return fmt(d); };
export const dow = (s) => toD(s).getUTCDay();
export const diff = (a, b) => Math.round((toD(b) - toD(a)) / 864e5);
export const ymd = (y, m, d) => fmt(new Date(Date.UTC(y, m - 1, d, 12)));
export const parts = (s) => s.split("-").map(Number);
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const stamp = (d, t) => Date.parse(`${d}T${t || "00:00"}:00+08:00`);
export const nice = (s) => { const [y, m, d] = parts(s); return `${y}/${m}/${d}（${WD[dow(s)]}）`; };

/* 資料庫讀來的活動先過這一關：日期不存在、欄位型別不對的整筆略過，免得有人塞一筆壞資料就讓所有人的行事曆打不開。
   網頁、訂閱檔、Discord 更新和通知都用這一份 */
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, HM = /^([01]\d|2[0-3]):[0-5]\d$/, isDay = (s) => typeof s === "string" && DAY.test(s) && !isNaN(toD(s));
export function safeEvent(ev) {
  if (!ev || !/^[\w-]{1,40}$/.test(ev.id) || typeof ev.title !== "string" || !isDay(ev.start) || !isDay(ev.end) || ev.end < ev.start) return null;
  if (!ev.allDay && !HM.test(ev.time) || ev.endTime && !HM.test(ev.endTime) || ev.until && !isDay(ev.until)) return null;
  return { ...ev, ex: Array.isArray(ev.ex) ? ev.ex.filter(isDay) : [], roster: Array.isArray(ev.roster) ? ev.roster.filter((m) => m && typeof m.n === "string" && m.n.length <= 30).map((m) => ({ n: m.n, j: String(m.j || "").slice(0, 2) })) : [] };
}

/* 每幾日／週／月／年一次；舊資料的 biweekly 等於每 2 週 */
export const every = (ev) => ev.repeat === "biweekly" ? 2 : Math.max(1, ev.every || 1);
/* 展開重複活動：回傳 from～to 之間每一次的 {ev, s, e} */
export function expand(ev, from, to) {
  const out = [], span = Math.max(0, diff(ev.start, ev.end || ev.start));
  const stop = ev.repeat !== "none" && ev.until && ev.until < to ? ev.until : to;
  const put = (s) => {
    const e = add(s, span);
    if (s <= stop && e >= from && s >= ev.start && !(ev.ex || []).includes(s)) out.push({ ev, s, e });
  };
  const n = every(ev);
  if (ev.repeat === "daily" || ev.repeat === "weekly" || ev.repeat === "biweekly") {
    const step = (ev.repeat === "daily" ? 1 : 7) * n;
    const skip = Math.max(0, Math.floor((diff(ev.start, from) - span) / step));
    for (let s = add(ev.start, skip * step); s <= stop; s = add(s, step)) put(s);
  } else if (ev.repeat === "monthly" || ev.repeat === "yearly") {
    const [y0, m0, d0] = parts(ev.start), step = (ev.repeat === "monthly" ? 1 : 12) * n;
    const [fy, fm] = parts(add(from, -span));
    let k = Math.max(0, Math.floor(((fy - y0) * 12 + fm - m0) / step) - 1);
    for (;; k++) {
      const i = m0 - 1 + k * step, y = y0 + Math.floor(i / 12), m = i % 12 + 1;
      if (ymd(y, m, 1) > stop) break;
      const s = ymd(y, m, d0);
      if (parts(s)[1] === m) put(s);           // 沒有 31 號的月份就跳過
    }
  } else put(ev.start);
  return out;
}

/* 節日：國曆固定日＋農曆 */
const SOLAR = { "01-01": "元旦", "02-14": "情人節", "02-28": "和平紀念日", "04-04": "兒童節", "05-01": "勞動節", "08-08": "父親節", "10-10": "國慶日", "10-31": "萬聖夜", "12-24": "平安夜", "12-25": "聖誕節", "12-31": "跨年夜" };
const LUNAR = { "1-1": "春節", "1-15": "元宵", "5-5": "端午", "7-7": "七夕", "7-15": "中元", "8-15": "中秋", "9-9": "重陽" };
const LM = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "臘"];
const L1 = ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"];
let lf = null;
try { lf = new Intl.DateTimeFormat("en-u-ca-chinese", { timeZone: "UTC", month: "numeric", day: "numeric" }); } catch (_) {}
const cache = new Map();
function lunarRaw(s) {
  if (!lf) return null;
  const p = lf.formatToParts(toD(s)), m = p.find((x) => x.type === "month")?.value, d = Number(p.find((x) => x.type === "day")?.value);
  const n = parseInt(m, 10);
  return n && d ? { m: n, d, leap: /\D/.test(m) } : null;
}
export function dayInfo(s) {
  if (cache.has(s)) return cache.get(s);
  const [y, m, d] = parts(s), l = lunarRaw(s), f = [];
  if (SOLAR[s.slice(5)]) f.push(SOLAR[s.slice(5)]);
  if (m === 4 && d === Math.floor((y % 100) * 0.2422 + 4.81) - Math.floor((y % 100) / 4)) f.push("清明");
  if (m === 5 && dow(s) === 0 && d > 7 && d < 15) f.push("母親節");
  if (m === 11 && d === 27 && y >= 2025) f.unshift(y === 2025 ? "公會成立" : `公會 ${y - 2025} 週年`);
  let lunar = "";
  if (l) {
    if (!l.leap && LUNAR[`${l.m}-${l.d}`]) f.push(LUNAR[`${l.m}-${l.d}`]);
    const t = lunarRaw(add(s, 1));
    if (l.m === 12 && t && t.m === 1 && t.d === 1) f.push("除夕");
    lunar = l.d === 1 ? (l.leap ? "閏" : "") + LM[l.m - 1] + "月"
      : l.d <= 10 ? "初" + L1[l.d - 1] : l.d < 20 ? "十" + L1[l.d - 11] : l.d === 20 ? "二十" : l.d < 30 ? "廿" + L1[l.d - 21] : "三十";
  }
  const r = { lunar, fest: f };
  cache.set(s, r);
  return r;
}
