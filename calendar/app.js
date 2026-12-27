import { WD, add, dow, diff, ymd, parts, today, stamp, nice, expand, every, dayInfo } from "./dates.js";
import { openStore } from "./store.js";
import { checkName, waitText } from "./member.js";
import { createFx } from "./fx.js";
import { openGuide } from "./guide.js";
import { ANNALS, KINDS } from "./annals.js";
import { cd, ct, endOf, rrule, icsText } from "./ics.js";

const $ = (id) => document.getElementById(id);
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k.startsWith("aria-") && typeof v === "boolean") { el.setAttribute(k, v); continue; }   // aria-pressed 要寫成 true／false，按下的樣式才會出現
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== "list" && k !== "style") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}

/* ★ 活動類型：想改名稱、字印、顏色改這裡（key 不要改，資料庫規則會檢查） */
const CATS = {
  raid:  { n: "團本",   s: "戰", c: "#a8322a" },
  map:   { n: "藏寶團", s: "寶", c: "#9a6a12" },
  rp:    { n: "RP 店",  s: "茶", c: "#6c4a94" },
  meet:  { n: "聚會",   s: "宴", c: "#b4506e" },
  game:  { n: "競賽",   s: "祭", c: "#2f5f8f" },
  help:  { n: "互助",   s: "助", c: "#3c6e4d" },
  wed:   { n: "婚禮",   s: "囍", c: "#c2185b" },
  birth: { n: "生日",   s: "壽", c: "#b85c1e" },
  other: { n: "其他",   s: "記", c: "#5c5347" }
};
const ANN = { n: "大事記", s: "憶", c: "#7a5410" };        // 內容在 annals.js
/* ★ 每月：絹布邊的顏色、小妖怪的招呼 */
const MONTHS = [
  ["#8e2f2b", "鏡餅還熱著，新年快樂。"], ["#6b3550", "福豆是我的，鬼在外面！…咦？"], ["#a4506a", "小船載著願望，漂走囉。"], ["#b0607a", "糰子分你一串，花下坐。"],
  ["#4d4a86", "鯉魚飛起來了，抓好！"], ["#3f5f7f", "下雨天，最適合打團本。"], ["#26375f", "短冊寫好了嗎？"], ["#2b2f5c", "煙火要開始了！"],
  ["#5a4a2a", "麻糬搗好，月亮也圓了。"], ["#8a3a1e", "我提燈，你跟緊。"], ["#8a6414", "番薯燙手，等一下。"], ["#274058", "除夕鐘響前，回公會吧。"]
];
const REPEAT = { none: "不重複", daily: "每＿日", weekly: "每＿週", monthly: "每＿月", yearly: "每＿年" };
const UNIT = { daily: "日", weekly: "週", biweekly: "週", monthly: "月", yearly: "年" };
const repText = (ev) => every(ev) === 1 ? "每" + UNIT[ev.repeat] : `每 ${every(ev)} ${ev.repeat === "monthly" ? "個月" : UNIT[ev.repeat]}`;
const JOBS = { T: "坦克", H: "治療", D: "輸出", A: "都可以" };
/* 固定團：八個位置；T 是「坦克，MT／ST 還沒選」 */
const SLOTS = ["MT", "ST", "H1", "H2", "D1", "D2", "D3", "D4"];
const jobText = (j) => JOBS[j] || j;
const STD = "0000-00-00";  // 固定成員自己選的位置存在這個日期，之後每一次都沿用
const SAY = { yes: "參加", maybe: "看情況", no: "不克參加" };

const S = {
  view: "month",   // ★ 每次打開都先顯示整月；想改預設：month 整月、week 本週、day 本日、list 清單
  day: today(), events: null, error: false, rsvp: [], user: null, off: new Set(), q: "", min: "", near: localStorage.getItem("yjcCalNear") !== "0", nearOpen: localStorage.getItem("yjcCalNearOpen") !== "0", last: Number(localStorage.getItem("yjcCalLast")) || 0, fxOn: localStorage.getItem("yjcCalFx") !== "0" && !matchMedia("(prefers-reduced-motion: reduce)").matches
};
let store, stopEv = null, stopRs = null, rsRange = "", fx, shown = -1, busy = false;

const catOf = (ev) => ev.annal ? ANN : CATS[ev.cat] || CATS.other;
const canEdit = (ev) => S.user && (S.user.admin || S.user.uid === ev.uid);
const timeText = (ev) => ev.allDay ? "整天" : ev.time + (ev.endTime ? "–" + ev.endTime : "");
const toast = (t) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 3200); };
const errText = (e) => /permission|PERMISSION/.test(e?.code || e?.message || "") ? "資料庫沒有接受這次變更，請確認通行碼或權限。" : "連不上資料庫，請檢查網路後再試一次。";

/* ---------- 資料 ---------- */
/* 大事記和活動用同一種格式排進月曆；同一件事的活動由大事記代表，不重複顯示 */
const PAGES = ANNALS.map((a, i) => ({ s: a.d, e: a.e || a.d, ev: { id: "annal" + i, annal: a, i, title: a.t, cat: "annal", allDay: true, time: "" } }));
const TOLD = new Set(ANNALS.map((a) => a.ev).filter(Boolean));
const match = (ev) => !S.off.has(ev.cat) && (S.off.has("annal") || !TOLD.has(ev.id)) && (!S.q || `${ev.title} ${ev.place} ${ev.host} ${ev.note}`.toLowerCase().includes(S.q));
const between = (a, b, all) => (S.events || []).filter((e) => all || match(e)).flatMap((e) => expand(e, a, b))
  .concat(all || S.off.has("annal") ? [] : PAGES.filter((o) => o.s <= b && o.e >= a && (!S.q || `${o.ev.title} ${o.ev.annal.x}`.toLowerCase().includes(S.q))))
  .sort((x, y) => (x.s < y.s ? -1 : x.s > y.s ? 1 : 0) || (y.ev.allDay - x.ev.allDay) || String(x.ev.time).localeCompare(String(y.ev.time)));
function range() {
  const [y, m] = parts(S.day);
  if (S.view === "week") { const a = add(S.day, -dow(S.day)); return [a, add(a, 6)]; }
  if (S.view === "day") return [S.day, S.day];
  const f = ymd(y, m, 1), l = add(ymd(y, m + 1, 1), -1);
  return S.view === "list" ? [f, l] : [add(f, -dow(f)), add(l, 6 - dow(l))];
}
function subscribe() {
  const [a, b] = range(), min = add(a < today() ? a : today(), -31);
  if (!stopEv || min < S.min) {
    stopEv?.(); S.min = min;
    stopEv = store.watchEvents(min, (l) => { S.events = l; S.error = false; render(); openLinked(); if (detail) showDetail(detail.id, detail.d); }, () => { S.error = true; S.events ||= []; render(); });
  }
  const key = S.user ? a + b + S.user.uid : "";
  if (key !== rsRange) {
    stopRs?.(); stopRs = null; rsRange = key; S.rsvp = [];
    if (S.user) stopRs = store.watchRsvp(a < today() ? a : today(), b > add(today(), 31) ? b : add(today(), 31), (l) => { S.rsvp = l; render(); if (detail) showDetail(detail.id, detail.d); });
  }
}
const rsOf = (id, d) => S.rsvp.filter((r) => r.ev === id && r.date === d);

const when = (r) => r.at?.toMillis?.() ?? Infinity;             // 剛送出、伺服器還沒回時間的算最新
/* 固定團某一次的出席：預設都參加；有幾人請假就開放幾個補位，先補先得 */
function team(ev, d) {
  if (!ev.roster?.length) return null;
  const rs = rsOf(ev.id, d).sort((x, y) => when(x) - when(y)), std = rsOf(ev.id, STD).sort((x, y) => when(x) - when(y));
  const mem = ev.roster.map((m) => ({ n: String(m.n), j: std.findLast((r) => r.name === m.n)?.job || String(m.j || ""), off: rs.findLast((r) => r.name === m.n && r.s !== "sub")?.s === "no" }));
  const names = new Set(mem.map((m) => m.n)), subs = rs.filter((r, i) => r.s === "sub" && !names.has(r.name) && rs.findIndex((x) => x.s === "sub" && x.name === r.name) === i);
  const open = mem.filter((m) => m.off).length, seat = subs.slice(0, open), wait = subs.slice(open), here = mem.filter((m) => !m.off);
  const taken = new Set([...here.map((m) => m.j), ...seat.map((r) => r.job)].filter((j) => SLOTS.includes(j)));
  const me = S.user && mem.find((m) => m.n === S.user.name), sub = S.user && subs.find((r) => r.name === S.user.name);
  return { mem, open, seat, wait, need: open - seat.length, now: here.length + seat.length, taken, free: mem.filter((m) => m.off && m.j && !taken.has(m.j)).map((m) => m.j), me, sub, mine: !!(me ? !me.off : sub && seat.includes(sub)), more: rs.filter((r) => r.s === "yes" && !names.has(r.name)) };
}
const lack = (t) => t?.need ? `缺 ${t.need} 人，可補位` : "";

/* ---------- 畫面 ---------- */
function chip(o, day, compact) {
  const c = catOf(o.ev), multi = o.s !== o.e, first = o.s === day || dow(day) === 0;
  if (o.ev.annal) return h("button", { type: "button", className: "cal-chip annal" + (multi ? " multi" + (o.s === day ? " s" : "") + (o.e === day ? " e" : "") : ""), title: "大事記：" + o.ev.title, "aria-label": `大事記 ${o.ev.title}`, onclick: (e) => { e.stopPropagation(); showPage(o.ev.i); } }, (!multi || first) && h("i", {}, c.s), h("span", {}, !multi || first ? o.ev.title : "\u00a0"));
  const tm = team(o.ev, o.s), mine = S.user && (tm ? tm.mine : rsOf(o.ev.id, o.s).some((r) => r.uid === S.user.uid && r.s === "yes"));
  return h("button", {
    type: "button", className: "cal-chip" + (multi ? " multi" + (o.s === day ? " s" : "") + (o.e === day ? " e" : "") : "") + (mine ? " mine" : ""), style: `--c:${c.c}`,
    title: `${timeText(o.ev)} ${o.ev.title}`, "aria-label": `${c.n} ${o.ev.title} ${timeText(o.ev)}`, onclick: (e) => { e.stopPropagation(); showDetail(o.ev.id, o.s); }
  }, (!multi || first) && h("i", {}, c.s), (!multi || first) && !compact && !o.ev.allDay && h("small", {}, o.ev.time), h("span", {}, !multi || first ? o.ev.title : "\u00a0"), tm?.need > 0 && (!multi || first) && h("em", {}, "缺" + tm.need));
}
function row(o) {
  const c = catOf(o.ev), tm = team(o.ev, o.s);
  if (o.ev.annal) return h("button", { type: "button", className: "cal-row annal", style: `--c:${c.c}`, onclick: () => showPage(o.ev.i) }, h("i", {}, c.s), h("b", {}, o.ev.title), h("span", {}, "公會大事記，點開看回憶"));
  const go = rsOf(o.ev.id, o.s).filter((r) => r.s === "yes").length;
  return h("button", { type: "button", className: "cal-row", style: `--c:${c.c}`, onclick: () => showDetail(o.ev.id, o.s) },
    h("i", {}, c.s), h("b", {}, o.ev.title), h("span", {}, [timeText(o.ev), o.ev.place, tm ? `固定團 ${S.user ? tm.now + "/" : ""}${tm.mem.length} 人` : S.user && go ? `${go} 人參加` : "", lack(tm), o.ev.host && "主辦 " + o.ev.host].filter(Boolean).join("　")));
}
function monthView(a, b) {
  const [, m] = parts(S.day), t = today(), all = between(a, b), LANES = innerWidth < 700 ? 2 : 3;
  const grid = h("div", { className: "cal-grid" }, WD.map((w, i) => h("div", { className: "cal-wd" + (i % 6 ? "" : " we") }, w)));
  let n = 0;
  for (let w = a; w <= b; w = add(w, 7)) {
    const we = add(w, 6), lanes = [];                      // 同一週內，跨日活動固定在同一列
    const items = all.filter((o) => o.s <= we && o.e >= w).sort((x, y) => (diff(y.s, y.e) > 0) - (diff(x.s, x.e) > 0));
    for (const o of items) {
      const from = Math.max(0, diff(w, o.s)), to = Math.min(6, diff(w, o.e));
      let L = lanes.findIndex((l) => l.slice(from, to + 1).every((x) => !x));
      if (L < 0) { lanes.push(Array(7).fill(null)); L = lanes.length - 1; }
      for (let i = from; i <= to; i++) lanes[L][i] = o;
    }
    for (let i = 0; i < 7; i++) {
      const d = add(w, i), info = dayInfo(d), here = lanes.map((l) => l[i]), count = here.filter(Boolean).length;
      const show = here.length > LANES && here.slice(LANES).some(Boolean) ? LANES - 1 : LANES, rest = here.slice(show).filter(Boolean).length;
      grid.append(h("div", {
        className: "cal-cell" + (d < t ? " past" : "") + (parts(d)[1] !== m ? " out" : "") + (d === t ? " now" : "") + (i % 6 ? "" : " we") + (info.fest.length ? " fest" : ""),
        style: `--n:${n++}`, "data-d": d, onclick: () => showDay(d)
      }, h("button", { type: "button", className: "cal-num", "aria-label": `${nice(d)}，${count} 個活動` }, h("b", {}, String(parts(d)[2])), h("small", {}, info.fest[0] || info.lunar)),
        here.slice(0, show).map((o) => o ? chip(o, d) : h("span", { className: "cal-gap" })), rest > 0 && h("span", { className: "cal-more" }, `還有 ${rest} 個`)));
    }
  }
  return grid;
}
const empty = (t) => h("p", { className: "cal-empty" }, t);
function dayBlock(d, list) {
  const info = dayInfo(d), t = today();
  return h("div", { className: "cal-day" + (d < t ? " past" : "") + (d === t ? " now" : "") + (dow(d) % 6 ? "" : " we"), "data-d": d },
    h("button", { type: "button", className: "cal-date", onclick: () => showDay(d), "aria-label": nice(d) }, h("b", {}, String(parts(d)[2])), h("span", {}, "週" + WD[dow(d)]), h("small", {}, info.fest[0] || info.lunar)),
    h("div", { className: "cal-rows" }, list.map(row)));
}
/* 本日：大字日期＋當天每個活動的內容 */
function dayView(d) {
  const info = dayInfo(d), l = between(d, d), rel = { "-1": "昨天", 0: "今天", 1: "明天" }[diff(today(), d)];
  return h("div", { className: "cal-one", "data-d": d },
    h("div", { className: "cal-one-h" + (dow(d) % 6 ? "" : " we") }, h("b", {}, String(parts(d)[2])),
      h("div", {}, h("strong", {}, h("i", {}, `${parts(d)[0]} 年 ${parts(d)[1]} 月`), h("i", {}, `星期${WD[dow(d)]}${rel ? "　" + rel : ""}`)), h("span", {}, [info.lunar && "農曆 " + info.lunar, ...info.fest].filter(Boolean).join("　")))),
    l.length ? h("div", { className: "cal-rows" }, l.map((o) => { const e = row(o); const n = o.ev.annal?.x || o.ev.note; if (n) e.append(h("span", { className: "cal-one-n" }, n)); return e; }))
      : S.events && empty(S.q || S.off.size ? "這天沒有符合篩選的活動。" : "這天還沒有活動。"),
    h("div", { className: "cal-bs" }, btn("在這天新增活動", () => edit(null, d), "main")));
}
function render() {
  if (!store) return;
  const [y, m] = parts(S.day), [a, b] = range();
  document.querySelectorAll("[data-view]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.view === S.view));
  $("title").replaceChildren(...(S.view === "day" ? [h("b", {}, String(m)), " 月 ", h("b", {}, String(parts(S.day)[2])), " 日"] : [h("b", {}, String(y)), " 年 ", h("b", {}, String(m)), " 月"]));
  const unit = { week: "週", day: "天" }[S.view] || "個月"; $("prev").setAttribute("aria-label", "前一" + unit); $("next").setAttribute("aria-label", "後一" + unit);
  let v;
  if (S.view === "month") v = monthView(a, b);
  else if (S.view === "day") v = dayView(S.day);
  else {
    const list = between(a, b), days = [];
    for (let d = a; d <= b; d = add(d, 1)) { const l = list.filter((o) => o.s <= d && o.e >= d); if (S.view === "week" || l.length || d === today()) days.push(dayBlock(d, l)); }
    v = h("div", { className: "cal-days " + S.view }, days, S.events && !list.length && empty(S.q || S.off.size ? "沒有符合篩選的活動。" : "這段時間還沒有活動，按「新增活動」寫下第一筆。"));
  }
  $("view").replaceChildren(S.error ? empty("行事曆資料讀不到，請稍後重新整理。") : "", v);
  $("whoBtn").textContent = S.user ? `${S.user.name}${S.user.admin ? "（GM）" : ""}` : store?.wait ? `${store.wait.name}（等放行）` : "會員填寫請先登記";
  nextUp();
}
function upcoming() {
  const now = Date.now(), t = today();
  return between(t, add(t, 60)).filter((o) => o.ev.allDay ? o.s >= t : stamp(o.s, o.ev.time) > now)
    .sort((x, y) => stamp(x.s, x.ev.allDay ? "" : x.ev.time) - stamp(y.s, y.ev.allDay ? "" : y.ev.time))[0];
}
function until(o) {
  const ms = stamp(o.s, o.ev.allDay ? "00:00" : o.ev.time) - Date.now(), dd = diff(today(), o.s);
  if (ms <= 0 || (o.ev.allDay && dd === 0)) return "就是今天";
  if (dd > 1) return `還有 ${dd} 天`;
  const hr = Math.floor(ms / 36e5), mi = Math.floor(ms / 6e4) % 60;
  return dd === 1 && hr >= 12 ? "就在明天" : hr ? `還有 ${hr} 小時 ${mi} 分` : `還有 ${mi} 分鐘`;
}
function nextUp() {
  const o = S.events && upcoming();
  const box = $("near"); box.hidden = !S.near || !S.events || S.error; $("nearBtn").textContent = S.near ? "近期通知：開" : "近期通知：關";
  if (box.hidden) return;
  /* 跟著整月／本週／本日，列出那段時間裡還沒結束的活動；篩選和搜尋也會套用，重複活動只列最近一次 */
  const t = today(), now = Date.now(), seen = new Set(), [y, m] = parts(S.day);
  let [a, b] = S.view === "month" ? [ymd(y, m, 1), add(ymd(y, m + 1, 1), -1)] : range();
  const cur = a <= t && t <= b, name = S.view === "day" ? (cur ? "本日活動" : `${m}/${parts(S.day)[2]} 活動`) : S.view === "week" ? (cur ? "本週活動" : `${parts(a)[1]}/${parts(a)[2]}–${parts(b)[1]}/${parts(b)[2]} 活動`) : cur ? "本月活動" : `${m} 月活動`;
  const l = b < t ? [] : between(a < t ? t : a, b).filter((x) => {
    if (x.ev.annal || seen.has(x.ev.id) || !(x.ev.allDay || x.s > t || x.e > t || stamp(x.s, x.ev.time) > now - 36e5)) return false;
    x.fresh = !!S.last && (x.ev.createdAt?.toMillis?.() || 0) > S.last;
    return seen.add(x.ev.id);
  });
  const top = innerWidth < 700 ? 4 : 8, open = (x) => { goto(x.s); showDetail(x.ev.id, x.s); };
  box.replaceChildren(
    h("button", { type: "button", className: "cal-near-h", "aria-expanded": S.nearOpen, "aria-controls": "nearList", onclick: () => { S.nearOpen = !S.nearOpen; localStorage.setItem("yjcCalNearOpen", S.nearOpen ? "1" : "0"); nextUp(); $("near").firstChild.focus(); } },
      h("b", {}, name), l.length > 0 && h("em", {}, String(l.length)), h("span", {}, o ? `下一場：${o.ev.title}，${until(o)}` : "目前沒有即將開始的活動"), h("i", {}, S.nearOpen ? "收合" : "展開")),
    ...!S.nearOpen ? [] : [h("ul", { id: "nearList" }, l.slice(0, top).map((x) => h("li", { style: `--c:${catOf(x.ev).c}` },
      h("button", { type: "button", className: "cal-near-e", onclick: () => open(x) }, h("i", {}, catOf(x.ev).s), h("b", {}, x.ev.title, x.fresh && h("mark", {}, "新")), h("span", {}, `${nice(x.s)} ${timeText(x.ev)}${x.ev.repeat !== "none" ? "，" + repText(x.ev) : ""}　${x.s < t ? "進行中" : until(x)}${team(x.ev, x.s)?.need ? "　" + lack(team(x.ev, x.s)) : ""}`)),
      x.ev.host && h("span", { className: "cal-near-id" }, h("span", { className: "cal-id" }, x.ev.host), copyId(x.ev.host)))),
      !l.length && h("li", { className: "cal-near-0" }, b < t ? "這段時間的活動都結束了。" : S.q || S.off.size ? "這段時間沒有符合篩選的活動。" : "這段時間還沒有活動。"), l.length > top && h("li", { className: "cal-near-0" }, `還有 ${l.length - top} 個，請看下面的月曆。`))]);
}

/* ---------- 換月：捲軸捲起、換畫、再展開 ---------- */
const ART_V = "20261226"; // 換月份圖 bg-XX 時改這個版本號，大家才不會看到瀏覽器暫存的舊圖
const imgs = new Map();
function art(i) {
  if (!imgs.has(i)) imgs.set(i, new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => { imgs.delete(i); ok(null); }; im.src = `calendar/img/bg-${String(i + 1).padStart(2, "0")}.webp?v=${ART_V}`; }));
  return imgs.get(i);
}
async function roll(open) {
  const p = $("silk"), r = $("rodB"), H = p.offsetHeight - 6, o = { duration: open ? 900 : 380, easing: open ? "cubic-bezier(.2,.8,.25,1)" : "cubic-bezier(.6,0,.8,.4)", fill: "both" };
  const c = [{ clipPath: "inset(0 -40px 100% -40px)" }, { clipPath: "inset(0 -40px 0% -40px)" }], m = [{ transform: `translateY(${-H}px)` }, { transform: "none" }];
  if (!open) { c.reverse(); m.reverse(); }
  const an = [p.animate(c, o), r.animate(m, o)];
  await Promise.all(an.map((x) => x.finished)).catch(() => {});
  if (open) an.forEach((x) => x.cancel());
  return an;
}
const MX = [20, 15, 15, 12, 8, 9, 7, 14, 6, 44, 5, 20]; // 手機版各月取景：圖的左緣往左移幾 %（0～47），讓會長和會員都在畫面裡
async function setArt(i) {
  const im = await art(i), n = String(i + 1).padStart(2, "0"), u = im ? `url("${im.src}")` : "none";
  document.documentElement.style.setProperty("--silk", MONTHS[i][0]);
  $("art").style.setProperty("--mx", MX[i]);
  $("art").style.backgroundImage = u; $("foot").style.backgroundImage = u;
  $("pet").firstChild.src = `calendar/img/pet-${n}.webp`;
  fx.setMonth(i, im); shown = i;
  art((i + 1) % 12); art((i + 11) % 12);
}
async function goto(d) {
  if (busy) return;
  S.day = d; subscribe();
  const i = parts(d)[1] - 1;
  if (i === shown) return render();
  if (!S.fxOn || shown < 0) { render(); return setArt(i); }
  busy = true;
  const old = await roll(false);
  render(); await setArt(i);
  const p = roll(true); old.forEach((x) => x.cancel());
  await p; busy = false;
}
const step = (n) => { const [y, m] = parts(S.day); goto(S.view === "week" ? add(S.day, n * 7) : S.view === "day" ? add(S.day, n) : ymd(y, m + n, 1)); };

/* ---------- 對話框 ---------- */
let detail = null;
const closeDlg = () => { detail = null; $("dlg").close(); };
function openDlg(title, ...body) {
  const d = $("dlg"); d.classList.toggle("wide", title === "會員填寫教學"); d.classList.remove("book");
  d.replaceChildren(h("div", { className: "cal-dlg-in" }, h("button", { type: "button", className: "cal-x", "aria-label": "關閉", onclick: closeDlg }, "×"), h("h2", {}, title), ...body));
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
$("dlg").addEventListener("close", () => { detail = null; });
$("dlg").addEventListener("click", (e) => { if (e.target === $("dlg")) closeDlg(); });
const btn = (t, onclick, cls = "") => h("button", { type: "button", className: "cal-b " + cls, onclick }, t);
const field = (label, input, hint) => h("label", { className: "cal-f" }, h("span", {}, label), input, hint && h("small", {}, hint));
/* 送出時鎖按鈕、顯示錯誤 */
async function work(b, msg, fn) {
  b.disabled = true; msg.textContent = "";
  try { await fn(); } catch (e) { msg.textContent = e.show || errText(e); }
  b.disabled = false;
}
const sure = (label, ask, fn) => { const b = btn(label, () => { if (b.dataset.a) return fn(b); b.dataset.a = 1; b.textContent = ask; setTimeout(() => { delete b.dataset.a; b.textContent = label; }, 4000); }, "warn"); return b; };

function showDay(d) {
  detail = null;
  const info = dayInfo(d), l = between(d, d);
  openDlg(nice(d), h("p", { className: "cal-sub" }, [info.lunar && "農曆" + info.lunar, ...info.fest].filter(Boolean).join("　")),
    l.length ? h("div", { className: "cal-rows" }, l.map(row)) : empty("這天還沒有活動。"), h("div", { className: "cal-bs" }, btn("在這天新增活動", () => edit(null, d), "main")));
}

/* 大事記：攤開的回憶書頁，左頁照片（沒有照片就放專屬圖案）、右頁說明，可以前後翻頁 */
function showPage(i, turn) {
  detail = null;
  const a = ANNALS[i], d = $("dlg"), pic = (big) => h("span", { className: "cal-mon" + (big ? " big" : ""), style: `--k:${KINDS.indexOf(a.k)}`, "aria-hidden": "true" });
  const go = (n) => () => { goto(ANNALS[n].d); showPage(n, n > i ? "next" : "prev"); };
  d.classList.remove("wide"); d.classList.add("book");
  d.replaceChildren(h("div", { className: "cal-book" + (turn ? " " + turn : "") },
    h("button", { type: "button", className: "cal-x", "aria-label": "關閉", onclick: closeDlg }, "×"),
    h("div", { className: "cal-leaf l" }, a.p ? h("div", { className: "cal-photos n" + a.p.length }, a.p.map(([f, cap]) => h("figure", {}, h("a", { href: "images/" + f, target: "_blank", rel: "noopener", "aria-label": `看大圖：${cap}` }, h("img", { src: "images/" + f, alt: cap })), h("figcaption", {}, cap)))) : pic(true)),
    h("div", { className: "cal-leaf r" },
      h("p", { className: "cal-pg-d" }, nice(a.d) + (a.e ? " 到 " + nice(a.e) : "")), h("h2", {}, a.t), h("p", { className: "cal-pg-x" }, a.x),
      (a.u || a.ev) && h("p", { className: "cal-pg-u" }, a.u && h("a", { href: a.u[1] }, a.u[0]), a.ev && (S.events || []).some((e) => e.id === a.ev) && h("button", { type: "button", onclick: () => showDetail(a.ev, a.d) }, "查看當時的活動資料")),
      a.p && pic()),
    h("div", { className: "cal-turn" }, h("button", { type: "button", disabled: !i, onclick: go(i - 1) }, "‹ 前一頁"), h("span", {}, `${i + 1} / ${ANNALS.length}`), h("button", { type: "button", disabled: i === ANNALS.length - 1, onclick: go(i + 1) }, "後一頁 ›"))));
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}

function announce(ev, d) {
  const t = ev.allDay ? `${nice(d)} 整天` : `<t:${stamp(d, ev.time) / 1000}:F>（<t:${stamp(d, ev.time) / 1000}:R>）`;
  return [`📜 **【${catOf(ev).n}】${ev.title}**`, `🕗 ${t}`, ev.place && `📍 ${ev.place}`, ev.host && `🏮 主辦：${ev.host}`, ev.cap && `👥 名額 ${ev.cap} 人`, team(ev, d)?.need > 0 && `🙋 徵補位 ${team(ev, d).need} 人${team(ev, d).free.length ? `（${team(ev, d).free.map(jobText).join("、")}）` : ""}`, ev.note && `\n${ev.note}`, `\n報名：<${link(ev, d)}>`].filter(Boolean).join("\n");
}
const link = (ev, d) => `${location.origin}${location.pathname}?e=${ev.id}&d=${d}`;
/* 會員完整 ID：直接讀活躍會員列表的名冊（members-roster.js），只維護那一份 */
let roster = null;
const loadRoster = () => (roster ||= fetch("members-roster.js").then((r) => r.ok ? r.text() : "").then((t) => [...t.matchAll(/\{ name: "([^"]+)"/g)].map((m) => m[1])).catch(() => { roster = null; return []; }));
/* 複製的一律是主辦人 ID（不一定是登記的人）；沒填主辦人就不顯示按鈕 */
const copyId = (id) => h("button", { type: "button", className: "cal-cp", "aria-label": `複製主辦人 ID ${id}`, onclick: () => copy(id, `已複製「${id}」，貼到遊戲或 Discord 就能聯絡。`) }, "複製 ID");
async function copy(t, ok) { try { await navigator.clipboard.writeText(t); toast(ok); } catch (_) { openDlg("請手動複製", h("textarea", { className: "cal-copy", value: t, rows: 9, readOnly: true })); } }

function gcal(ev, d) {
  const [ed, et] = endOf(ev, d), p = new URLSearchParams({ action: "TEMPLATE", text: ev.title, dates: ev.allDay ? `${cd(d)}/${cd(ed)}` : `${cd(d)}T${ct(ev.time)}/${cd(ed)}T${ct(et)}`, ctz: "Asia/Taipei", details: ev.note || "", location: ev.place || "" });
  if (rrule(ev)) p.set("recur", rrule(ev));
  return "https://calendar.google.com/calendar/render?" + p;
}
function ics(list) {
  const u = URL.createObjectURL(new Blob([icsText(list)], { type: "text/calendar" }));
  h("a", { href: u, download: "幻想友人帳_公會活動.ics" }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
/* 訂閱：events.ics 由 .github/workflows/calendar-ics.yml 定時產生 */
function subscribeBox() {
  detail = null;
  const web = new URL("calendar/events.ics", location.href).href.replace(/[?#].*$/, ""), cal = web.replace(/^https?:/, "webcal:");
  openDlg("訂閱公會行事曆",
    h("p", {}, "訂閱一次，之後公會新增、改期或取消活動，都會自動更新到你的日曆。"),
    h("div", { className: "cal-bs" }, h("a", { className: "cal-b main", href: "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(cal), target: "_blank", rel: "noopener" }, "訂閱到 Google 日曆"), h("a", { className: "cal-b", href: cal }, "訂閱到 iPhone／Mac"), btn("複製訂閱網址", () => copy(web, "訂閱網址已複製。"))),
    h("p", { className: "cal-hint" }, "Google 日曆要用電腦的瀏覽器訂閱，手機 App 不能新增訂閱。其他日曆軟體請用「複製訂閱網址」，貼到「從網址新增」。"),
    h("p", { className: "cal-hint" }, "更新會有延遲：網站大約每小時整理一次，Google 日曆多久抓一次由 Google 決定。臨時異動請以這個網頁為準。"),
    h("p", { className: "cal-hint" }, "訂閱內容只有公開的活動資料，看不到請假和報名名單。"));
}

function showDetail(id, d) {
  const ev = (S.events || []).find((e) => e.id === id);
  if (!ev) { closeDlg(); return; }
  detail = { id, d };
  const c = catOf(ev), rs = rsOf(id, d), me = S.user && rs.find((r) => r.uid === S.user.uid), msg = h("p", { className: "cal-msg", role: "alert" }), yes = rs.filter((r) => r.s === "yes"), end = add(d, diff(ev.start, ev.end));
  const raid = ev.cat === "raid" || ev.cat === "map", full = ev.cap && yes.length >= ev.cap && me?.s !== "yes";
  const answer = (s, job) => async (e) => { if (!S.user) return join(() => showDetail(id, d)); await work(e.currentTarget, msg, () => store.rsvp(id, d, s, job ?? me?.job ?? "")); };
  const info = [["時間", `${nice(d)}${end !== d ? " 到 " + nice(end) : ""}　${timeText(ev)}`], ["重複", ev.repeat !== "none" && repText(ev) + (ev.until ? `，到 ${nice(ev.until)}` : "")], ["地點", ev.place], ["主辦人", ev.host && [h("span", { className: "cal-id" }, ev.host), copyId(ev.host)]], ["名額", ev.cap && `${ev.cap} 人`], ["登記者", ev.by]].filter((x) => x[1]);
  const tm = team(ev, d);
  openDlg(ev.title,
    h("p", { className: "cal-tag", style: `--c:${c.c}` }, h("i", {}, c.s), c.n),
    h("dl", {}, info.flatMap(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
    ev.note && h("p", { className: "cal-note" }, ev.note),
    tm ? teamBox(ev, d, tm, msg) : h("div", { className: "cal-rsvp" },
      h("div", { className: "cal-seg", role: "group", "aria-label": "報名" }, Object.entries(SAY).map(([s, t]) => h("button", { type: "button", disabled: s === "yes" && full, "aria-pressed": me?.s === s, onclick: answer(me?.s === s ? "" : s) }, s === "yes" && full ? "已額滿" : t))),
      raid && me && me.s !== "no" && h("div", { className: "cal-seg sm" + (ev.cat === "raid" ? " slots" : ""), role: "group", "aria-label": "職能" }, (ev.cat === "raid" ? [...SLOTS.map((j) => [j, j]), ["A", JOBS.A]] : Object.entries(JOBS)).map(([j, t]) => h("button", { type: "button", "aria-pressed": me.job === j, onclick: answer(me.s, j) }, t))),
      S.user ? Object.entries(SAY).map(([s, t]) => { const l = rs.filter((r) => r.s === s); return l.length > 0 && h("p", { className: "cal-names" }, h("b", {}, `${t} ${l.length}`), l.map((r) => h("span", {}, r.name + (r.job && raid ? `・${jobText(r.job)}` : "")))); })
        : h("p", { className: "cal-hint" }, "登記後可以報名，也看得到參加名單。")),
    msg,
    h("div", { className: "cal-bs" }, btn("複製 Discord 公告", () => copy(announce(ev, d), "公告已複製，貼到 Discord 即可。")), h("a", { className: "cal-b", href: gcal(ev, d), target: "_blank", rel: "noopener" }, "加到 Google 日曆"), btn("複製連結", () => copy(link(ev, d), "連結已複製。")),
      S.user && btn("複製成新活動", () => edit(null, d, ev))),
    canEdit(ev) && h("div", { className: "cal-bs" }, btn("編輯", () => edit(ev), "main"),
      ev.repeat !== "none" && sure("只取消這一次", "再按一次，取消這天", (b) => work(b, msg, async () => { await store.skip(id, d); closeDlg(); toast("這一次已取消。"); })),
      sure(ev.repeat !== "none" ? "刪除整個系列" : "刪除", "再按一次確定刪除", (b) => work(b, msg, async () => { await store.remove(id); closeDlg(); toast("活動已刪除。"); }))));
}

/* 固定團的出席：參加／請假／補位 */
function teamBox(ev, d, t, msg) {
  const past = d < today(), send = (date, s, job, ok) => async (e) => { if (!S.user) return join(() => showDetail(ev.id, d)); await work(e.currentTarget, msg, async () => { await store.rsvp(ev.id, date, s, job); toast(ok); }); };
  const { me, sub } = t, filled = me?.off && t.need < 1, full = !me && !sub && t.need < 1;
  const one = (label, on, off, act) => h("button", { type: "button", "aria-pressed": !!on, disabled: past || off, onclick: act }, label);
  const slot = me ? (me.off ? null : me.j) : sub ? sub.job : null, first = t.free.length === 1 && t.need === 1 && SLOTS.includes(t.free[0]) ? t.free[0] : "";
  const line = (cls, j, n, note) => h("li", { className: cls }, h("i", {}, cls === "need" ? "空位" : jobText(j) || "未填"), h("span", {}, n), note && h("small", {}, note));
  return h("div", { className: "cal-rsvp" },
    h("div", { className: "cal-seg", role: "group", "aria-label": "這一次的出席" },
      one("參加", me && !me.off, S.user && (!me || filled), send(d, "yes", "", "已改回參加。")),
      one("請假", me?.off, S.user && !me, send(d, "no", "", "已請假，開放一個補位。")),
      one(sub ? "取消補位" : t.need > 0 ? `補位（缺${t.need}）` : "補位", sub, S.user && !sub && (me || full), sub ? send(d, "", "", "已取消補位。") : send(d, "sub", first, "已補位，記得選位置。"))),
    h("p", { className: "cal-hint" }, past ? "這一場已經結束，不能再更改。" : !S.user ? "這是固定團，成員預設參加。登記後可以請假或補位，也看得到出席狀況。"
      : filled ? "已經有人補你的位置。想回來的話，請先和補位的人商量，對方取消後就能按「參加」。"
        : me?.off ? "你這次請假，已經開放一個補位。沒人補走之前，按「參加」就能回來。"
        : me ? "你是固定成員，預設參加。不能來的時候按「請假」，只影響這一次。"
          : sub ? (t.seat.includes(sub) ? "你已經補上位置，按「取消補位」可以退出。" : "目前是候補，有人請假時會依順序補上。")
            : t.need > 0 ? "有固定成員請假，歡迎補位。" : t.open ? "請假的位置都有人補了。" : "這次沒有人請假，目前不需要補位。"),
    slot != null && !past && h("div", { className: "cal-seg sm slots", role: "group", "aria-label": "我的位置" }, SLOTS.map((j) => h("button", { type: "button", "aria-pressed": slot === j, disabled: slot !== j && t.taken.has(j), onclick: me ? send(STD, "yes", slot === j ? "" : j, slot === j ? "已清掉位置。" : `位置已改成 ${j}，之後每一次都沿用。`) : send(d, "sub", slot === j ? "" : j, slot === j ? "已清掉位置。" : `補位位置：${j}`) }, j))),
    h("ul", { className: "cal-team" }, [...t.mem].sort((x, y) => rank(x.j) - rank(y.j)).map((m) => line(m.off ? "off" : "", m.j, m.n, m.off && "請假")),
      t.seat.map((r) => line("sub", r.job, r.name, "補位")), S.user && Array.from({ length: t.need }, () => line("need", "", "等人補位", t.free.length && "空出 " + t.free.map(jobText).join("、"))), t.wait.map((r) => line("off", r.job, r.name, "候補"))),
    t.more.length > 0 && h("p", { className: "cal-names" }, h("b", {}, "也想參加"), t.more.map((r) => h("span", {}, r.name))));
}
const rank = (j) => { const i = ["MT", "ST", "T", "H1", "H2", "H", "D1", "D2", "D3", "D4", "D"].indexOf(j); return i < 0 ? 99 : i; };

function edit(ev, day, from) {
  if (!S.user) return join(() => edit(ev, day, from));
  detail = null;
  const b = ev || from || {}, st = ev ? ev.start : day || S.day, len = b.start ? diff(b.start, b.end) : 0;
  const I = (p) => h("input", p), sel = (o, v) => h("select", {}, Object.entries(o).map(([k, t]) => h("option", { value: k, selected: k === v }, t)));
  let cat = b.cat || "raid";
  const title = I({ type: "text", value: b.title || "", maxLength: 60, required: true, placeholder: "例：週六團本" }), start = I({ type: "date", value: st, required: true, min: "2020-01-01", max: "2099-12-31" }), end = I({ type: "date", value: add(st, len), required: true, max: "2099-12-31" });
  const all = I({ type: "checkbox", checked: !!b.allDay }), t1 = I({ type: "time", value: b.time || "21:00" }), t2 = I({ type: "time", value: b.endTime || "" });
  const place = I({ type: "text", value: b.place || "", maxLength: 60, placeholder: "例：公會房溫泉區" }), host = I({ type: "text", value: b.host ?? S.user.name, maxLength: 30 }), cap = I({ type: "number", value: b.cap || "", min: 1, max: 200, inputMode: "numeric", placeholder: "不限" });
  const rep = sel(REPEAT, b.repeat === "biweekly" ? "weekly" : b.repeat || "none"), nth = I({ type: "number", value: every(b), min: 1, max: 99, inputMode: "numeric" }), unit = h("span", {}), till = I({ type: "date", value: b.until || "", max: "2099-12-31" }), note = h("textarea", { rows: 4, maxLength: 1000, value: b.note || "" });
  /* 主辦人只打一部分時，列出名冊裡的完整 ID 讓人點選 */
  const pick = h("div", { className: "cal-sug" }), hint = async () => {
    const all = await loadRoster(), q = host.value.trim().toLowerCase();
    const l = !q || all.includes(host.value.trim()) ? [] : all.filter((n) => n.toLowerCase().includes(q)).slice(0, 5);
    pick.replaceChildren(...l.map((n) => h("button", { type: "button", className: "cal-cp", "aria-label": `主辦人填入 ${n}`, onclick: () => { host.value = n; hint(); host.focus(); } }, n)));
  };
  host.oninput = hint; hint();
  /* 固定成員：從名冊挑人，位置可先留空讓本人自己選 */
  const crew = (b.roster || []).map((m) => ({ ...m })), crewUl = h("ul", { className: "cal-crew" }), crewIn = I({ type: "text", maxLength: 30, placeholder: "打幾個字找會員" }), crewPick = h("div", { className: "cal-sug" });
  const crewAdd = (n) => { n = n.trim(); if (!n) return; if (crew.length >= 24) return toast("固定成員最多 24 位。"); if (!crew.some((m) => m.n === n)) crew.push({ n, j: "" }); crewIn.value = ""; crewDraw(); crewHint(); crewIn.focus(); };
  const crewDraw = () => crewUl.replaceChildren(...crew.map((m) => { const s = sel({ "": "位置未填", T: "坦（MT／ST 未定）", ...Object.fromEntries(SLOTS.map((x) => [x, x])) }, m.j); s.setAttribute("aria-label", `${m.n} 的位置`); s.onchange = () => (m.j = s.value); return h("li", {}, h("span", {}, m.n), s, h("button", { type: "button", className: "cal-cp", "aria-label": `移除 ${m.n}`, onclick: () => { crew.splice(crew.indexOf(m), 1); crewDraw(); } }, "移除")); }));
  const crewHint = async () => { const q = crewIn.value.trim().toLowerCase(), all = q ? await loadRoster() : []; crewPick.replaceChildren(...all.filter((n) => n.toLowerCase().includes(q) && !crew.some((m) => m.n === n)).slice(0, 5).map((n) => h("button", { type: "button", className: "cal-cp", "aria-label": `加入 ${n}`, onclick: () => crewAdd(n) }, n))); };
  crewIn.oninput = crewHint; crewIn.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); crewAdd(crewIn.value); } }; crewDraw();
  const crewBox = h("details", { className: "cal-f", open: crew.length > 0 }, h("summary", {}, "固定成員（固定團才要填）"), h("small", {}, "填了之後，成員預設參加、可以按請假，有人請假才開放補位。"), crewUl, h("div", { className: "cal-nth" }, crewIn, btn("加入", () => crewAdd(crewIn.value))), crewPick);
  const msg = h("p", { className: "cal-msg", role: "alert" }), tf = h("div", { className: "cal-2" }, field("開始時間", t1), field("結束時間", t2, "可不填")), nf = h("label", { className: "cal-f" }, h("span", {}, "多久一次"), h("div", { className: "cal-nth" }, "每", nth, unit)), uf = field("重複到哪一天", till, "不填就一直重複");
  const cats = h("div", { className: "cal-pick", role: "group", "aria-label": "活動類型" }, Object.entries(CATS).map(([k, c]) => h("button", { type: "button", style: `--c:${c.c}`, "aria-pressed": k === cat, onclick: (e) => { cat = k; cats.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === e.currentTarget)); if (k === "birth" && !ev) { all.checked = true; rep.value = "yearly"; vis(); } } }, h("i", {}, c.s), c.n)));
  const vis = () => { tf.hidden = all.checked; uf.hidden = nf.hidden = rep.value === "none"; unit.textContent = rep.value === "monthly" ? "個月" : UNIT[rep.value] || ""; };
  let gap = len; start.onchange = () => { if (start.value) end.value = add(start.value, gap); }; end.onchange = () => { if (start.value && end.value) gap = Math.max(0, diff(start.value, end.value)); };
  all.onchange = rep.onchange = vis; vis();
  const save = h("button", { type: "submit", className: "cal-b main" }, ev ? "儲存變更" : "寫上行事曆");
  const stop = (m, f) => { f?.focus(); const e = new Error(m); e.show = m; throw e; };
  const form = h("form", { noValidate: true, onsubmit: (e) => {
    e.preventDefault();
    work(save, msg, async () => {
      if (!title.value.trim()) stop("請填活動名稱。", title);
      if (!start.value || !end.value) stop("請填日期。", start);
      if (end.value < start.value) stop("結束日期不能早於開始日期。", end);
      if (!all.checked && !t1.value) stop("請填開始時間，或勾選整天。", t1);
      if (rep.value !== "none" && till.value && till.value < start.value) stop("重複的截止日不能早於開始日期。", till);
      const nn = Number(nth.value);
      if (rep.value !== "none" && !(Number.isInteger(nn) && nn >= 1 && nn <= 99)) stop("「多久一次」請填 1 到 99 的整數。", nth);
      const n = Math.floor(Number(cap.value) || 0);
      if (n < 0 || n > 200) stop("名額請填 1 到 200。", cap);
      const id = await store.save({ title: title.value.trim(), cat, start: start.value, end: end.value, allDay: all.checked, time: all.checked ? "" : t1.value, endTime: all.checked ? "" : t2.value, place: place.value.trim(), host: host.value.trim(), cap: n, note: note.value.trim(), repeat: rep.value, every: rep.value === "none" ? 1 : nn, until: rep.value === "none" ? "" : till.value, ...(crew.length || ev?.roster ? { roster: crew.map(({ n, j }) => ({ n, j })) } : {}) }, ev?.id);
      closeDlg(); await goto(start.value); stampOn(start.value, id); toast(ev ? "已更新。" : "已寫上行事曆。");
    });
  } }, cats, field("活動名稱", title), h("div", { className: "cal-2" }, field("開始日期", start), field("結束日期", end)), h("label", { className: "cal-ck" }, all, "整天"), tf, h("div", { className: "cal-2" }, field("重複", rep), nf), uf, field("地點", place),
    h("div", { className: "cal-2" }, h("div", {}, field("主辦人 ID", host, "請填完整遊戲 ID，打幾個字可從名冊點選"), pick), field("名額", cap)), crewBox, field("說明", note, ev && ev.repeat !== "none" ? "變更會套用到整個系列。" : ""), msg, h("div", { className: "cal-bs" }, save));
  openDlg(ev ? "編輯活動" : "新增活動", form);
  if (innerWidth > 700) title.focus();
}
function stampOn(d) {
  const c = document.querySelector(`#view [data-d="${d}"]`); if (!c || !S.fxOn) return;
  const s = h("span", { className: "cal-hanko" }, "約"); c.append(s); setTimeout(() => s.remove(), 1700);
  const r = c.getBoundingClientRect(), p = $("paper").getBoundingClientRect(); fx.burst(r.left - p.left + r.width / 2, r.top - p.top + r.height / 2);
}

/* 這台裝置登記的 ID 已由別台持有，等管理者放行 */
function waiting() {
  detail = null;
  openDlg("等管理者放行", waitText(store.wait).map((t) => h("p", {}, t)), h("div", { className: "cal-bs" }, btn("改用別的 ID 登記", () => join(null, true)), btn("我是管理者", gm)));
}
/* 名字和名冊對不上時先提醒一次，同一個名字再按一次就照填 */
let warned = "";
async function nameOk(input) {
  const n = input.value.trim(), r = n !== warned && await checkName(n).catch(() => null);
  if (!r) return n;
  warned = r.full ? "" : n; if (r.full) input.value = r.full;
  const x = new Error(); x.show = r.text; throw x;
}
function join(then, again) {
  if (store?.wait && !again) return waiting();
  detail = null;
  const code = h("input", { type: "text", autocomplete: "off", maxLength: 40 }), name = h("input", { type: "text", maxLength: 24, value: localStorage.getItem("yjcCalName") || "" }), msg = h("p", { className: "cal-msg", role: "alert" }), b = h("button", { type: "submit", className: "cal-b main" }, "登記");
  openDlg("會員登記", h("p", {}, "輸入公會通行碼和你的遊戲 ID，這台裝置之後就能直接填寫。通行碼請問 GM。"),
    h("form", { onsubmit: (e) => { e.preventDefault(); work(b, msg, async () => {
      if (!code.value.trim() || !name.value.trim()) { const x = new Error(); x.show = "通行碼和遊戲 ID 都要填。"; throw x; }
      const n = await nameOk(name);
      try { await store.join(code.value.trim(), n); } catch (x) { if (/permission/i.test(x.code || "")) x.show = "通行碼不正確，請再確認一次。"; throw x; }
      localStorage.setItem("yjcCalName", n);
      if (store.wait) return waiting();
      toast(`${n}，歡迎。`); then ? then() : closeDlg();
    }); } }, field("公會通行碼", code), field("遊戲 ID（角色名稱）", name, "請填自己的完整遊戲 ID。第一台登記的裝置會持有這個 ID，別人不能再用。"), msg, h("div", { className: "cal-bs" }, b)),
    h("p", { className: "cal-hint" }, "換手機、換瀏覽器或清除瀏覽資料後要重新登記，並等 GM 放行。之前填的活動也要請 GM 協助修改。"));
}
function me() {
  if (!S.user) return join();
  const name = h("input", { type: "text", maxLength: 24, value: S.user.name }), msg = h("p", { className: "cal-msg", role: "alert" });
  let asked = "";
  const b = btn("改名字", () => work(b, msg, async () => {
    if (!name.value.trim() || name.value.trim() === S.user.name) return;
    const n = await nameOk(name);
    if (!S.user.admin && asked !== n && await store.taken(n)) { asked = n; const x = new Error(); x.show = `「${n}」已經由另一台裝置持有。再按一次會放掉現在的 ID，並等 GM 放行。`; throw x; }
    await store.rename(n); localStorage.setItem("yjcCalName", n);
    if (store.wait) return waiting();
    closeDlg(); toast("名字已更新，之後填寫都用新名字。");
  }), "main");
  openDlg("我的登記", field("遊戲 ID（角色名稱）", name, "改名後，之前登記的活動仍顯示舊的 ID。"), msg, h("div", { className: "cal-bs" }, b, S.user.admin ? sure("登出 GM", "登出後這台要重新登記並等放行，再按一次", async () => { await store.signOut(); closeDlg(); }) : sure("在這台裝置登出", "登出後要重新登記並等 GM 放行，再按一次", async () => { await store.signOut(); closeDlg(); })));
}
const devWhen = (ms) => ms ? new Date(ms).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "";
async function gm() {
  const msg = h("p", { className: "cal-msg", role: "alert" });
  if (!S.user?.admin) {
    const b = btn("用 GM 的 Google 帳號登入", () => work(b, msg, async () => { try { await store.gmLogin(); } catch (e) { e.show ||= e.code === "auth/popup-closed-by-user" ? "登入視窗已關閉。" : "登入沒有成功，請再試一次。"; throw e; } gm(); }), "main");
    return openDlg("GM 管理", h("p", {}, "GM 可以放行新裝置、設定公會通行碼、編輯任何活動，也能移除登記。"), msg, h("div", { className: "cal-bs" }, b));
  }
  detail = null;
  const code = h("input", { type: "text", maxLength: 40, value: "讀取中" }), queue = h("ul", { className: "cal-mem" }, h("li", {}, "讀取中")), list = h("ul", { className: "cal-mem" });
  const b = btn("儲存通行碼", () => work(b, msg, async () => { if (code.value.trim().length < 10) { const e = new Error(); e.show = "通行碼至少要 10 個字，中文、英文、數字混用最安全，不要用公會名稱或生日。"; throw e; } await store.setCode(code.value.trim()); toast("通行碼已更新。"); }), "main");
  const qh = h("h3", {}, "等你放行");
  openDlg("GM 管理", qh, queue, h("p", { className: "cal-hint" }, "先在 Discord 向本人確認末四碼，再按「放行」。如果持有的是冒用的人，按「換成這台」，原本的裝置會失效並回到這個清單，再按「拒絕」移除。"), msg,
    h("h3", {}, "已持有 ID 的裝置"), list, h("p", { className: "cal-hint" }, "移除某個 ID 唯一的裝置後，下一台用這個 ID 登記的裝置會直接持有。"),
    field("公會通行碼", code, "至少 10 個字。換掉後，已登記的裝置不受影響。移除過人之後請順便換一組，對方才不能再用舊的登記。"), h("div", { className: "cal-bs" }, b));
  const act = (label, f, ok, cls) => { const x = btn(label, () => work(x, msg, async () => { await f(); toast(ok); await load(); }), cls); return x; };
  const act2 = (label, again, f, ok) => sure(label, again, (x) => work(x, msg, async () => { await f(); toast(ok); await load(); }));
  const who = (m, note) => h("span", {}, h("b", {}, m.name), h("small", {}, `末四碼 ${m.id.slice(-4)}　${devWhen(m.at)} 登記`), note && h("small", {}, note));
  async function load() {
    const ds = (await store.devices()).sort((x, y) => x.name.localeCompare(y.name, "zh-Hant") || x.at - y.at), q = ds.filter((m) => !m.held).sort((x, y) => x.at - y.at), own = ds.filter((m) => m.held);
    qh.textContent = q.length ? `等你放行（${q.length}）` : "等你放行"; gmLabel(q.length);
    queue.replaceChildren(...(q.length ? q.map((m) => h("li", {}, who(m, m.others > 0 && `這個 ID 已由另外 ${m.others} 台裝置持有`), h("div", { className: "cal-bs" }, act("放行", () => store.admit(m), `已放行 ${m.name}。`, "main"),
      m.others > 0 && act2("換成這台", "再按一次，原本的裝置會失效", () => store.admit(m, true), `${m.name} 已換成這台裝置。`), act2("拒絕", "再按一次，移除這筆登記", () => store.kick(m), "已移除。")))) : [h("li", {}, "目前沒有人在等。")]));
    list.replaceChildren(...(own.length ? own.map((m) => h("li", {}, who(m), m.id !== S.user.uid && act2("移除", "再按一次移除", () => store.kick(m), "已移除。"))) : [h("li", {}, "還沒有人登記。")]));
  }
  try { [code.value] = await Promise.all([store.getCode(), load()]); } catch (e) { code.value = ""; msg.textContent = errText(e); }
}
const gmLabel = (n) => { $("gmBtn").textContent = n ? `GM 管理（${n} 台等放行）` : "GM 管理"; };

/* ---------- 小妖怪 ---------- */
function petWalk() {
  const w = $("walk"), p = $("pet"), im = p.firstChild; let x = 0.1, dir = 1, wait = 0, last = 0;
  const go = (t) => {
    requestAnimationFrame(go);
    if (t - last < 40) return; const dt = Math.min(100, t - last); last = t;
    const W = w.clientWidth - p.offsetWidth; let hop = 0, tilt = 0;
    if (S.fxOn && !document.hidden && !busy && !p.matches(":hover,:focus-visible")) {
      if (wait > 0) wait -= dt; else { x += dir * dt * 0.028 / Math.max(200, W); hop = Math.abs(Math.sin(t / 170)) * 5; tilt = Math.sin(t / 170) * 4; if (x > 1 || x < 0) { x = Math.max(0, Math.min(1, x)); dir *= -1; wait = 1500; } else if (Math.random() < 0.0022) wait = 2500; }
    }
    p.style.transform = `translate(${x * W}px,${-hop}px)`; im.style.transform = `scaleX(${dir}) rotate(${tilt}deg)`;
    const sw = $("say").offsetWidth / 2; $("say").style.left = Math.min(Math.max(x * W + p.offsetWidth / 2, sw), w.clientWidth - sw) + "px";
  };
  requestAnimationFrame(go);
  let n = 0;
  p.onclick = () => {
    const o = upcoming(), s = $("say"); s.textContent = n++ % 2 === 0 && o ? `「${o.ev.title}」${until(o)}。` : MONTHS[shown < 0 ? 0 : shown][1];
    s.classList.add("on"); clearTimeout(petWalk.t); petWalk.t = setTimeout(() => s.classList.remove("on"), 3600);
    im.parentNode.classList.remove("jump"); void p.offsetWidth; p.classList.add("jump");
    const r = p.getBoundingClientRect(), q = $("paper").getBoundingClientRect(); fx.burst(r.left - q.left + r.width / 2, r.top - q.top);
  };
}

/* ---------- 啟動 ---------- */
let linked = false;
function openLinked() {
  if (linked) return; linked = true;
  const p = new URLSearchParams(location.search), id = p.get("e"), d = p.get("d");
  if (id && /^\d{4}-\d{2}-\d{2}$/.test(d || "")) (S.events || []).some((e) => e.id === id) ? showDetail(id, d) : toast("這個活動已經不在行事曆上。");
}
function pickMonth() {
  let [y, m] = parts(S.day);
  const g = h("div", { className: "cal-months" }), yy = h("b", {});
  const draw = () => { yy.textContent = `${y} 年`; g.replaceChildren(...MONTHS.map((_, i) => h("button", { type: "button", "aria-pressed": i + 1 === m && y === parts(S.day)[0], style: `--bg:url("img/bg-${String(i + 1).padStart(2, "0")}.webp?v=${ART_V}")`, onclick: () => { closeDlg(); goto(ymd(y, i + 1, 1)); } }, `${i + 1} 月`))); };
  draw();
  openDlg("選擇年月", h("div", { className: "cal-yr" }, btn("‹", () => { y--; draw(); }), yy, btn("›", () => { y++; draw(); })), g);
}
function drawCats() {
  $("cats").replaceChildren(...Object.entries({ ...CATS, annal: ANN }).map(([k, c]) => h("button", { type: "button", style: `--c:${c.c}`, "aria-pressed": !S.off.has(k), onclick: () => { S.off.has(k) ? S.off.delete(k) : S.off.add(k); drawCats(); render(); } }, h("i", {}, c.s), c.n)));
}
function fxLabel() { $("fxBtn").textContent = S.fxOn ? "特效：開" : "特效：關"; document.body.classList.toggle("cal-still", !S.fxOn); fx.setOn(S.fxOn); }

(async function () {
  fx = createFx({ paper: $("paper"), art: $("art"), gl: $("gl"), fx: $("fx") });
  drawCats(); fxLabel();
  $("prev").onclick = () => step(-1); $("next").onclick = () => step(1); $("today").onclick = () => goto(today()); $("title").onclick = pickMonth;
  $("addBtn").onclick = () => edit(null, S.day); $("whoBtn").onclick = me; $("gmBtn").onclick = gm;
  const guide = () => { detail = null; openGuide({ h, openDlg, btn, user: S.user, join: () => join(), add: () => edit(null, S.day) }); };
  $("guideBtn").onclick = guide;
  $("fxBtn").onclick = () => { S.fxOn = !S.fxOn; localStorage.setItem("yjcCalFx", S.fxOn ? "1" : "0"); fxLabel(); };
  $("nearBtn").onclick = () => { S.near = !S.near; localStorage.setItem("yjcCalNear", S.near ? "1" : "0"); nextUp(); };
  localStorage.setItem("yjcCalLast", Date.now());
  $("subBtn").onclick = subscribeBox;
  $("icsBtn").onclick = () => S.events?.length ? ics(S.events) : toast("目前沒有活動可以下載。");
  $("calSearch").oninput = (e) => { S.q = e.target.value.trim().toLowerCase(); render(); };
  document.querySelectorAll("[data-view]").forEach((b) => (b.onclick = () => { const v = b.dataset.view;
    if (busy) return;
    S.view = v; goto(v === "week" || v === "day" ? today() : S.day);      // 「本週」「本日」一律回到今天
  }));
  addEventListener("keydown", (e) => { const tb = $("dlg").open && /^Arrow(Left|Right)$/.test(e.key) && $("dlg").querySelectorAll(".cal-turn button")[e.key === "ArrowLeft" ? 0 : 1]; if (tb) return tb.click(); if ($("dlg").open || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === "ArrowLeft") step(-1); else if (e.key === "ArrowRight") step(1); else if (e.key === "t") goto(today()); else if (e.key === "n") edit(null, S.day); });
  let tx = null, ty = 0;
  $("paper").addEventListener("touchstart", (e) => { tx = e.touches.length === 1 ? e.touches[0].clientX : null; ty = e.touches[0].clientY; }, { passive: true });
  $("paper").addEventListener("touchend", (e) => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null; if (Math.abs(dx) > 70 && Math.abs(dy) < 45) step(dx < 0 ? 1 : -1); }, { passive: true });
  let iw = innerWidth; addEventListener("resize", () => { if ((iw < 700) !== (innerWidth < 700)) render(); iw = innerWidth; });
  const d = new URLSearchParams(location.search).get("d"); if (/^\d{4}-\d{2}-\d{2}$/.test(d || "")) S.day = d;
  const im = art(parts(S.day)[1] - 1);
  try { store = await openStore(); } catch (e) { store = null; $("view").replaceChildren(empty("連不上資料庫，請檢查網路後重新整理。")); await im; setArt(parts(S.day)[1] - 1); return; }
  if (store.demo) { $("demoNote").hidden = false; store.seed(sample()); }
  let waited = false, first = true;
  store.onUser((u) => {
    S.user = u; subscribe(); render();
    if (waited && u) { closeDlg(); toast(`${u.name}，已經放行，可以填寫了。`); }
    waited = !!store.wait;
    if (u?.admin) store.devices().then((l) => gmLabel(l.filter((m) => !m.held).length)).catch(() => {}); else gmLabel(0);
    if (first && new URLSearchParams(location.search).has("gm")) gm();     // calendar.html?gm：直接打開放行清單
    first = false;
  });
  render(); await im; await setArt(parts(S.day)[1] - 1); subscribe();
  if (S.fxOn) roll(true);
  petWalk(); setInterval(nextUp, 30000);
  if (new URLSearchParams(location.search).has("guide")) guide();
})();

function sample() {
  const t = today(), sat = add(t, (6 - dow(t) + 7) % 7), b = { allDay: false, endTime: "", place: "", host: "會長", cap: 0, note: "", repeat: "none", until: "" };
  const [y, m] = parts(t);
  return [
    { ...b, title: "週六固定團本", cat: "raid", start: sat, end: sat, time: "21:00", endTime: "23:30", cap: 8, place: "副本區集合", repeat: "weekly", note: "新手可，開打前 10 分鐘集合分配職能。", roster: [["會長", "H1"], ["小坦", "T"], ["阿盾", "T"], ["月月", "H2"], ["小劍", "D1"], ["小弓", ""], ["小法", ""], ["小槍", ""]].map(([n, j]) => ({ n, j })) },
    { ...b, title: "藏寶圖挖挖團", cat: "map", start: add(sat, 4), end: add(sat, 4), time: "20:30", cap: 8, repeat: "weekly", every: 2, note: "請自備一張地圖。" },
    { ...b, title: "RP 店營業", cat: "rp", start: add(sat, 1), end: add(sat, 1), time: "20:00", endTime: "22:00", place: "白銀鄉 9 區 30 號", repeat: "weekly" },
    { ...b, title: "房屋布置週", cat: "game", start: ymd(y, m, 8), end: ymd(y, m, 12), allDay: true, time: "", note: "拍照投稿，票選最溫馨的房間。" },
    { ...b, title: "溫泉聚會", cat: "meet", start: add(t, 1), end: add(t, 1), time: "21:30", place: "公會房溫泉區" }
  ];
}
