import { openStore, tally } from "./store.js";
import { PAST } from "./past.js";
import { checkName, waitText } from "../calendar/member.js";

const $ = (id) => document.getElementById(id);
const CATS = { meet: "網聚", event: "線上活動", guild: "公會經營", party: "副本與藏寶團" };
const S = { user: null, polls: null, ballots: new Map(), subs: new Map(), draft: new Map(), edit: new Set(), cat: "", q: "", open: new Set(), failed: false };
let store;

const h = (tag, p = {}, ...kids) => {
  const { data, ...rest } = p, e = Object.assign(document.createElement(tag), rest);
  for (const k in data) e.setAttribute(k, data[k]);
  e.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return e;
};
const btn = (t, f, c = "") => h("button", { type: "button", className: "cal-b " + c, onclick: f }, t);
const toast = (t) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 3200); };
const fail = (t) => { const e = new Error(t); e.show = t; return e; };
async function work(b, msg, f) {
  b.disabled = true; msg.textContent = "";
  try { await f(); } catch (e) { if (!e.show) console.error(e); msg.textContent = e.show || "沒有存成功，請檢查網路後再試一次。"; } finally { b.disabled = false; }
}
const sure = (t, again, f) => { const b = btn(t, () => { if (b.dataset.y) return f(b); b.dataset.y = 1; b.textContent = again; setTimeout(() => { delete b.dataset.y; b.textContent = t; }, 4000); }, "warn"); return b; };
const dlg = $("dlg");
function openDlg(title, ...kids) {
  dlg.replaceChildren(h("div", { className: "cal-dlg-in" }, h("button", { type: "button", className: "cal-x", ariaLabel: "關閉", onclick: () => dlg.close() }, "×"), h("h2", {}, title), ...kids));
  if (!dlg.open) dlg.showModal();
}
const field = (label, el, hint) => h("label", { className: "cal-f" }, h("span", {}, label), el, hint && h("small", {}, hint));

/* 時間一律用台灣時間 */
const TW = { timeZone: "Asia/Taipei" };
const day = (ms) => new Date(ms).toLocaleDateString("sv-SE", TW);
const when = (ms) => new Date(ms).toLocaleString("zh-TW", { ...TW, month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function left(ms) {
  const m = Math.ceil((ms - Date.now()) / 6e4);
  return m >= 2880 ? `還有 ${Math.floor(m / 1440)} 天` : m >= 120 ? `還有 ${Math.floor(m / 60)} 小時` : `還有 ${m} 分鐘`;
}
const live = (p) => p.ends > Date.now() && !p.result;

/* ---- 長條 ---- */
function bars(opts, counts, { who, mine = [], all, part } = {}) {
  const sum = counts.reduce((a, b) => a + b, 0), top = Math.max(...counts);
  return h("ul", { className: "vo-bars" }, opts.map((o, i) => {
    const pct = sum ? Math.round(counts[i] / sum * 100) : 0;
    const li = h("li", { className: top && (all || counts[i] === top) ? "win" : "" },
      h("span", { className: "vo-lab" }, o, mine.includes(i) && h("em", {}, "你的選擇")), h("span", { className: "vo-num" }, h("b", {}, `${counts[i]} 票`), !part && ` ${pct}%`),
      h("span", { className: "vo-bar" }, h("i", { style: `width:${pct}%` })),
      who?.[i]?.length > 0 && h("span", { className: "vo-who" }, who[i].join("、")));
    return li;
  }));
}

/* ---- 進行中 ---- */
function pollCard(p) {
  const t = tally(p, S.ballots.get(p.id) || []), my = S.user && (t.last.get(S.user.name)?.picks || (S.ballots.get(p.id) || []).find((b) => b.uid === S.user.uid)?.picks);
  const showing = my && !S.edit.has(p.id), msg = h("p", { className: "cal-msg", role: "alert" });
  const head = [h("p", { className: "vo-end" }, h("b", {}, left(p.ends)), `，${when(p.ends)} 截止`), h("h3", {}, p.title), p.note && h("p", { className: "vo-note" }, p.note)];
  const admin = S.user?.admin && h("div", { className: "vo-adm" },
    sure("提前結束", "再按一次，結束投票", (b) => work(b, msg, async () => { await store.close(p.id); toast("投票已結束。"); })),
    sure("刪除", "再按一次，連選票一起刪除", (b) => work(b, msg, async () => { await store.remove(p.id); toast("投票已刪除。"); })));
  if (showing) return h("article", { className: "vo-card" }, head, bars(p.options, t.counts, { who: t.who, mine: my }),
    h("div", { className: "vo-act" }, h("span", {}, `${t.voters} 人已投`), btn("改投別的", () => { S.edit.add(p.id); S.draft.set(p.id, [...my]); draw(); })), msg, admin);
  const picks = S.draft.get(p.id) || [];
  const go = btn("投下這一票", () => {
    const cast = () => work(go, msg, async () => {
      const now = S.draft.get(p.id) || [];
      if (!now.length) throw fail("請先選一個選項。");
      if (!live(p)) throw fail("這個投票已經截止。");
      try { await store.vote(p.id, now); } catch (e) { if (/permission/i.test(e.code || "")) e.show = "沒有投成功：投票可能剛截止，或你的登記已被移除。"; throw e; }
      S.draft.delete(p.id); S.edit.delete(p.id); toast("已投下你的一票。"); draw();
    });
    S.user ? cast() : join();
  }, "main");
  return h("article", { className: "vo-card" }, head,
    h("fieldset", { className: "vo-opts" }, h("legend", {}, p.max > 1 ? `可複選，最多 ${p.max} 個` : "單選"), p.options.map((o, i) => {
      const box = h("input", { type: p.max > 1 ? "checkbox" : "radio", name: "p" + p.id, checked: picks.includes(i) });
      box.onchange = () => {
        let d = S.draft.get(p.id) || [];
        d = p.max === 1 ? [i] : box.checked ? [...d, i] : d.filter((x) => x !== i);
        if (d.length > p.max) { box.checked = false; return toast(`最多選 ${p.max} 個。`); }
        S.draft.set(p.id, d.sort((a, b) => a - b));
      };
      return h("label", {}, box, h("span", {}, o));
    })),
    h("div", { className: "vo-act" }, h("span", {}, S.user ? "投完就能看到目前票數" : store?.wait ? "等管理者放行後才能投票" : "會員登記後才能投票"), S.edit.has(p.id) && btn("取消", () => { S.edit.delete(p.id); S.draft.delete(p.id); draw(); }), go), msg, admin);
}

/* ---- 歷次結果：網站上結束的投票＋Discord 的舊投票 ---- */
function history() {
  const web = (S.polls || []).filter((p) => !live(p)).map((p) => {
    const t = !p.result && S.user ? tally(p, S.ballots.get(p.id) || []) : null;
    return { key: p.id, d: day(p.ends), c: p.cat || "event", t: p.title, q: p.note, opts: p.options, counts: p.result?.counts || t?.counts, voters: p.result?.voters ?? t?.voters, poll: p };
  });
  return [...web, ...PAST.map((p) => ({ key: p.d + p.t, d: p.d, c: p.c, t: p.t, q: p.q, opts: p.o.map((x) => x[0]), counts: p.o.map((x) => x[1]), r: p.r, n: p.n, w: p.w, p: p.p, part: p.part }))].sort((a, b) => b.d.localeCompare(a.d));
}
function winner(x) {
  if (x.w) return x.w;
  if (!x.counts) return "結果整理中";
  const top = Math.max(...x.counts);
  if (!top) return "沒有人投票";
  const w = x.opts.filter((_, i) => x.counts[i] === top);
  return w.length > 3 ? `${w.length} 項同票，各 ${top} 票` : `${w.join("、")}，${w.length > 1 ? "各 " : ""}${top} 票`;
}
function pastRow(x) {
  const sum = x.counts?.reduce((a, b) => a + b, 0), [y, m, d] = x.d.split("-"), msg = h("p", { className: "cal-msg", role: "alert" });
  const e = h("details", { className: "vo-row", open: S.open.has(x.key) },
    h("summary", {}, h("time", { dateTime: x.d }, h("b", {}, `${+m}/${+d}`), y), h("span", { className: "vo-t" }, h("b", {}, x.t), h("span", { className: "vo-win" }, winner(x))), h("span", { className: "vo-cat" }, CATS[x.c])),
    h("div", { className: "vo-in" },
      x.q && x.q !== x.t && h("p", { className: "vo-q" }, x.q),
      x.counts ? bars(x.opts, x.counts, { all: !!x.w, part: x.part }) : h("p", {}, "投票剛截止，總票數公布後會顯示在這裡。登記過的會員現在就看得到。"),
      x.counts && h("p", { className: "vo-sum" }, x.part ? x.n : [x.voters !== undefined ? `${x.voters} 人投票，共 ${sum} 票` : `共 ${sum} 票`, x.n && `。${x.n}`]),
      x.p && h("p", { className: "vo-res" }, h("b", {}, "獎金"), x.p),
      x.r && h("p", { className: "vo-res" }, h("b", {}, "後來"), x.r),
      x.poll && S.user?.admin && h("div", { className: "vo-adm" }, sure("刪除這筆", "再按一次，連選票一起刪除", (b) => work(b, msg, async () => { await store.remove(x.poll.id); toast("投票已刪除。"); }))), msg));
  e.ontoggle = () => e.open ? S.open.add(x.key) : S.open.delete(x.key);
  return e;
}
function drawPast() {
  const all = history(), q = S.q.trim().toLowerCase();
  const list = all.filter((x) => (!S.cat || x.c === S.cat) && (!q || [x.t, x.q, x.r, x.p, ...x.opts].join(" ").toLowerCase().includes(q)));
  $("cats").replaceChildren(...[["", "全部"], ...Object.entries(CATS)].map(([k, v]) => h("button", { type: "button", onclick: () => { S.cat = k; drawPast(); }, data: { "aria-pressed": S.cat === k } }, `${v} ${k ? all.filter((x) => x.c === k).length : all.length}`)));
  $("past").replaceChildren(...(list.length ? list.map(pastRow) : [h("p", { className: "vo-none" }, "找不到符合的投票。")]));
}
function draw() {
  $("whoBtn").textContent = S.user ? `${S.user.name}${S.user.admin ? "（管理者）" : ""}` : store?.wait ? `${store.wait.name}（等放行）` : "會員投票請先登記";
  $("addBtn").hidden = !S.user?.admin; $("admBtn").hidden = !!S.user?.admin;
  const on = (S.polls || []).filter(live).sort((a, b) => a.ends - b.ends);
  $("live").replaceChildren(...(on.length ? on.map(pollCard) : [h("p", { className: "vo-none" }, S.failed ? "投票資料讀不到，請檢查網路後重新整理。" : S.polls ? "目前沒有進行中的投票。" : "讀取中")]));
  drawPast();
}

/* ---- 登記 ---- */
function waiting() {
  openDlg("等管理者放行", waitText(store.wait).map((t) => h("p", {}, t)), h("div", { className: "cal-bs" }, btn("改用別的 ID 登記", () => join(true)), btn("我是管理者", adminIn)));
}
let warned = "";
function join(again) {
  if (store?.wait && again !== true) return waiting();
  const code = h("input", { type: "text", autocomplete: "off", maxLength: 40 }), name = h("input", { type: "text", maxLength: 24, value: localStorage.getItem("yjcCalName") || "" }), msg = h("p", { className: "cal-msg", role: "alert" }), b = h("button", { type: "submit", className: "cal-b main" }, "登記");
  openDlg("會員登記", h("p", {}, "輸入公會通行碼和你的角色名稱，這台裝置之後就能投票。在公會活動行事曆登記過的裝置不用再登記。通行碼請問管理者。"),
    h("form", { onsubmit: (e) => { e.preventDefault(); work(b, msg, async () => {
      const n = name.value.trim();
      if (!code.value.trim() || !n) throw fail("通行碼和角色名稱都要填。");
      const r = n !== warned && await checkName(n).catch(() => null);     // 和名冊對不上時提醒一次
      if (r) { warned = r.full ? "" : n; if (r.full) name.value = r.full; throw fail(r.text); }
      try { await store.join(code.value.trim(), n); } catch (x) { if (/permission/i.test(x.code || "")) x.show = "通行碼不正確，請再確認一次。"; throw x; }
      localStorage.setItem("yjcCalName", n); if (store.wait) return waiting(); dlg.close(); toast(`${n}，歡迎。選好後按「投下這一票」。`);
    }); } }, field("公會通行碼", code), field("角色名稱", name), msg, h("div", { className: "cal-bs" }, b)),
    h("p", { className: "cal-hint" }, "登記過的會員看得到誰投了什麼，和 Discord 的投票一樣。每個 ID 由第一台登記的裝置持有，換裝置要等管理者放行；同一個 ID 只算最後投的那張。"));
}
function me() {
  if (!S.user) return join();
  openDlg("我的登記", h("p", {}, `你在這台裝置的名字是「${S.user.name}」。`), h("p", { className: "cal-hint" }, "要改名字，請到公會活動行事曆點右上角自己的名字。"),
    h("div", { className: "cal-bs" }, h("a", { className: "cal-b", href: "calendar.html" }, "前往行事曆"), S.user.admin ? btn("登出管理者", async () => { await store.signOut(); dlg.close(); }) : sure("在這台裝置登出", "登出後要重新登記並等放行，再按一次", async () => { await store.signOut(); dlg.close(); })));
}
function adminIn() {
  const msg = h("p", { className: "cal-msg", role: "alert" });
  const b = btn("用管理者的 Google 帳號登入", () => work(b, msg, async () => { try { await store.gmLogin(); } catch (e) { e.show ||= e.code === "auth/popup-closed-by-user" ? "登入視窗已關閉。" : e.code ? "登入沒有成功，請再試一次。" : e.message; throw e; } dlg.close(); }), "main");
  openDlg("管理者登入", h("p", {}, "登入後可以開新投票、提前結束和刪除投票。"), msg, h("div", { className: "cal-bs" }, b));
}

/* ---- 開新投票 ---- */
function create() {
  const title = h("input", { type: "text", maxLength: 80 }), note = h("textarea", { rows: 3, maxLength: 500 }), cat = h("select", {}, Object.entries(CATS).map(([k, v]) => h("option", { value: k }, v)));
  const box = h("div", { className: "vo-new" }), max = h("select", {}), d = h("input", { type: "date", min: day(Date.now()), value: day(Date.now() + 3 * 864e5) }), t = h("input", { type: "time", value: "22:00" }), msg = h("p", { className: "cal-msg", role: "alert" });
  const rows = () => [...box.querySelectorAll("input")];
  const sync = () => { const n = rows().length, v = +max.value || 1; max.replaceChildren(...Array.from({ length: n }, (_, i) => h("option", { value: i + 1 }, i ? `可複選，最多 ${i + 1} 個` : "單選"))); max.value = Math.min(v, n); more.disabled = n >= 12; rows().forEach((r, i) => { r.ariaLabel = `選項 ${i + 1}`; r.placeholder = `選項 ${i + 1}`; }); };
  const add = () => { const r = h("div", {}, h("input", { type: "text", maxLength: 80 }), h("button", { type: "button", ariaLabel: "移除這個選項", onclick: () => { if (rows().length > 2) { r.remove(); sync(); } else toast("至少要兩個選項。"); } }, "×")); box.append(r); sync(); return r; };
  const more = btn("＋ 加選項", () => add().firstChild.focus());
  add(); add(); add();
  const b = h("button", { type: "submit", className: "cal-b main" }, "開始投票");
  openDlg("開新投票", h("form", { onsubmit: (e) => { e.preventDefault(); work(b, msg, async () => {
    const options = rows().map((r) => r.value.trim()).filter(Boolean), ends = Date.parse(`${d.value}T${t.value}:00+08:00`);
    if (!title.value.trim()) throw fail("請填題目。");
    if (options.length < 2) throw fail("至少要填兩個選項。");
    if (new Set(options).size !== options.length) throw fail("有重複的選項。");
    if (!(ends > Date.now() + 6e4)) throw fail("截止時間要晚於現在。");
    await store.addPoll({ title: title.value.trim(), note: note.value.trim(), cat: cat.value, options, max: Math.min(+max.value, options.length), ends });
    dlg.close(); toast("投票開始了。");
  }); } }, field("題目", title), field("補充說明（可不填）", note), h("div", { className: "cal-f" }, h("span", {}, "選項（最多 12 個）"), box, more), h("div", { className: "cal-2" }, field("選法", max), field("分類", cat), field("截止日期", d), field("截止時間（台灣）", t)), msg, h("div", { className: "cal-bs" }, b)),
    h("p", { className: "cal-hint" }, "開始後不能改題目和選項，寫錯請刪掉重開。"));
}

/* ---- 資料流 ---- */
const publishing = new Set();
function sync() {
  const need = new Set(S.user ? (S.polls || []).filter((p) => !p.result).map((p) => p.id) : []);
  for (const [id, off] of S.subs) if (!need.has(id)) { off(); S.subs.delete(id); S.ballots.delete(id); }
  for (const id of need) if (!S.subs.has(id)) S.subs.set(id, store.watchBallots(id, (l) => { S.ballots.set(id, l); redraw(); }, () => {}));
  if (S.user?.admin) for (const p of S.polls || []) if (!p.result && p.ends <= Date.now() && !publishing.has(p.id)) {
    publishing.add(p.id); store.publish(p).catch(console.error).finally(() => publishing.delete(p.id));
  }
}
/* 別人投票造成的重畫不要打斷正在用鍵盤選的人 */
function redraw() {
  const a = document.activeElement, i = a?.closest?.("#live") ? [...$("live").querySelectorAll("input,button")].indexOf(a) : -1;
  draw(); if (i >= 0) $("live").querySelectorAll("input,button")[i]?.focus();
}
$("whoBtn").onclick = me; $("addBtn").onclick = create; $("admBtn").onclick = adminIn;
$("q").oninput = (e) => { S.q = e.target.value; drawPast(); };
dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
draw();
try {
  store = await openStore();
  $("demoNote").hidden = !store.demo;
  let waited = false;
  store.onUser((u) => { S.user = u; if (waited && u) { dlg.close(); toast(`${u.name}，已經放行，可以投票了。`); } waited = !!store.wait; S.subs.forEach((off) => off()); S.subs.clear(); S.ballots.clear(); sync(); draw(); });
  store.watchPolls((l) => { S.polls = l; S.failed = false; sync(); redraw(); }, (e) => { console.error(e); S.failed = true; draw(); });
  let was = "";
  setInterval(() => { const k = (S.polls || []).filter(live).map((p) => p.id + left(p.ends)).join(); if (k !== was) { was = k; sync(); redraw(); } }, 15e3);
} catch (e) { console.error(e); S.failed = true; draw(); }
