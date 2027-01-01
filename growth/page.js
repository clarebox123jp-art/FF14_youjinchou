/* 會員成長頁：自己的等級與加點、進行中的會長主辦場、全會員等級；管理者在這裡開知識王主辦場、發放、補發和調整。
   網址加 ?demo 是試玩版（資料只存在自己的瀏覽器），加 ?gm 會出現管理者登入。 */
import { openStore } from "../calendar/store.js";
import { checkName, waitText } from "../calendar/member.js";
import { HP_PER_VIT, MAX_LV, MIN_LV, MP_PER_MND, POINTS, STATS, need, statsOf } from "./level.js";
import { DEMO, allGrowth, growthDb, openEvents } from "./data.js";
import { badge, bar, btn, fmt, h, openSpend, xpInput } from "./ui.js";
import { HOST, withHost } from "./host.js";

const $ = (id) => document.getElementById(id), GM = new URLSearchParams(location.search).has("gm");
const QUIZ = [["p1", "第1期"], ["p2", "第2期"]];      // 知識王新增一期時，這裡也加一行
const when = (ms) => new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);
const field = (t, el) => h("label", {}, t, el);
let cal = null, db = null, user = null, stop = null, roster = [], note = "";     // note：重畫管理區後要留在上面的結果
const seen = (e) => { console.error(e); return e.show || (/permission/i.test(e?.code || "") ? "沒有成功：這個帳號沒有權限。" : "沒有成功，請檢查網路後再試一次。"); };
async function work(b, msg, f) { b.disabled = true; msg.textContent = "處理中…"; try { msg.textContent = (await f()) || ""; } catch (e) { msg.textContent = seen(e); } finally { b.disabled = false; } }

$("rule").append(...[
  "只有會長主辦的場次有經驗值。每一場給多少由會長決定，畫面上會標示；同一場每個人拿到的都一樣多，和名次、分數無關。",
  "平常自由遊玩和練習關都不計經驗值，畫面上會標示這一場是哪一種。",
  `所有會員從 ${MIN_LV} 級開始，一開始就有 ${(MIN_LV - 1) * POINTS} 點能力點。每升 1 級再得到 ${POINTS} 點，自由分配到六項能力。最高 ${MAX_LV} 級，單項能力最高 99。`,
  `${MIN_LV} 級升 ${MIN_LV + 1} 級要 ${need(MIN_LV + 1)} 經驗值，之後每級多要 10。`,
  `耐力每多 1 點，HP 加 ${HP_PER_VIT}，對戰時的耐力條加 1，恢復也跟著變快；精神每多 1 點，MP 加 ${MP_PER_MND}。`,
  "能力點可以隨時免費重置、重新分配，沒有次數限制。"
].map((t) => h("li", {}, t)));

/* ---- 進行中的主辦場 ---- */
const GO = { quiz: () => "quiz/index.html", ...Object.fromEntries(["draw", "ox", "battle"].map((g) => [g, (room) => `${g}/index.html?room=${room}`])) };     // 參加的連結；場次的 key 是「遊戲_房號…」
async function drawOpen() {
  try {
    const list = await openEvents();
    $("open").replaceChildren(...(list.length ? list.map((e) => h("p", {}, badge(e), ` ${e.title}　`, GO[e.game] && h("a", { href: GO[e.game](e.key.split("_")[1]), className: "gw-b" }, "去參加"))) : [h("p", {}, "目前沒有。會長開場後會出現在這裡。")]));
  } catch (e) { console.error(e); $("open").replaceChildren(h("p", {}, "讀不到資料，請檢查網路後重新整理。")); }
}
/* ---- 全會員等級 ---- */
async function drawRank() {
  try {
    const list = [...await allGrowth()].map(([name, g]) => ({ name, xp: g.xp, lv: statsOf(g).lv })).filter((x) => x.xp > 0).sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name, "zh-Hant"));
    $("rank").replaceChildren(...(list.length ? list.map((x) => h("li", { className: x.name === user?.name ? "me" : "" }, h("span", {}, String(list.findIndex((y) => y.xp === x.xp) + 1)), h("b", {}, x.name), h("span", {}, `LV.${x.lv}　${fmt(x.xp)} 經驗值`))) : [h("p", {}, `大家都還是 LV.${MIN_LV}，等會長開第一場。`)]));
  } catch (e) { console.error(e); $("rank").replaceChildren(h("p", {}, "讀不到資料，請檢查網路後重新整理。")); }
}
/* ---- 自己 ---- */
function drawMe(g) {
  const s = statsOf(g);
  $("meT").textContent = `${user.name}的等級`;
  $("me").replaceChildren(bar(g), h("p", {}, `HP ${fmt(s.hp)}　MP ${s.mp}　總經驗值 ${fmt(s.xp)}`), h("ul", { className: "gw-six" }, STATS.map((x) => h("li", { title: x.note }, x.name, h("b", {}, String(s[x.id]))))),
    h("div", { className: "gw-bs" }, btn(s.points ? `分配能力點（${s.points} 點）` : "重新分配能力點", () => openSpend(db, user.name, drawRank), s.points ? "main" : "")));
}
let warned = "";
function drawJoin() {
  $("meT").textContent = "我的等級"; const msg = h("p", { className: "gw-msg", role: "status" });
  if (cal.wait) return $("me").replaceChildren(...waitText(cal.wait).map((t) => h("p", {}, t)));
  const code = h("input", { type: "text", autocomplete: "off", maxLength: 40, required: !DEMO }), name = h("input", { type: "text", maxLength: 24, required: true }), go = h("button", { type: "submit", className: "gw-b main" }, "登記");
  try { name.value = localStorage.getItem("yjcCalName") || ""; } catch {}
  $("me").replaceChildren(h("p", {}, "會員登記後可以看自己的等級和分配能力點。在行事曆、投票專區登記過的裝置不用再登記。通行碼請問管理者。"), h("form", { className: "gw-form", onsubmit: (e) => { e.preventDefault(); work(go, msg, async () => {
    const n = name.value.trim(), r = !DEMO && n !== warned && await checkName(n).catch(() => null);
    if (r) { warned = r.full ? "" : n; if (r.full) name.value = r.full; return r.text; }
    try { await cal.join(code.value.trim(), n); } catch (x) { if (/permission/i.test(x?.code || "")) x.show = "通行碼不正確，請再確認一次。"; throw x; }
    try { localStorage.setItem("yjcCalName", n); } catch {}
  }); } }, field("公會通行碼", code), field("角色名稱", name), go), msg);
}

/* ---- 會長管理 ---- */
const names = async (more = []) => { if (!roster.length) roster = [...(await fetch("members-roster.js").then((r) => r.text()).catch(() => "")).matchAll(/\{ name: "([^"]+)"/g)].map((m) => m[1]); return [...new Set([...more, ...roster])]; };
/* 名單：點一下選取；已經領過的不能再選 */
function picker(all, on, had = []) {
  const set = new Set(on), box = h("div", { className: "gw-names", role: "group" }), extra = h("input", { type: "text", maxLength: 24, placeholder: "名單裡沒有的完整 ID", ariaLabel: "名單裡沒有的完整 ID" });
  const draw = () => box.replaceChildren(...all.map((n) => { const got = had.includes(n), b = h("button", { type: "button", disabled: got, onclick: () => { set.has(n) ? set.delete(n) : set.add(n); draw(); } }, got ? `${n} 已領` : n); b.setAttribute("aria-pressed", String(!got && set.has(n))); return b; })); draw();
  const add = btn("加入名單", () => { const n = extra.value.trim(); if (!n || n.includes("/")) return; if (!all.includes(n)) all.unshift(n); if (!had.includes(n)) set.add(n); extra.value = ""; draw(); });
  return { get value() { return [...set].filter((n) => !had.includes(n)); }, el: h("div", {}, box, h("div", { className: "gw-form" }, h("label", {}, extra), add)) };
}
async function drawGm() {
  const box = $("gmBox"), admin = !!user?.admin; $("gm").hidden = !(admin || GM); if ($("gm").hidden) return;
  const msg = h("p", { className: "gw-msg", role: "status" }); if (!admin) return box.replaceChildren(btn("管理者登入", (e) => work(e.target, msg, () => cal.gmLogin()), "main"), msg);
  const again = async () => { await Promise.all([drawGm(), drawOpen(), drawRank()]); };
  let list; try { list = await db.events(30); } catch (e) { return box.replaceChildren(h("p", {}, seen(e))); }
  /* 開知識王 */
  const set = h("select", {}, QUIZ.map(([id, t]) => h("option", { value: id }, t))), hours = h("select", {}, [[1, "1 小時"], [2, "2 小時"], [3, "3 小時"], [24, "1 天"]].map(([v, t]) => h("option", { value: v }, t)));
  const xpQ = xpInput(), openQ = btn("開始主辦", () => work(openQ, msg, async () => { const t = QUIZ.find((q) => q[0] === set.value)[1]; if (list.some((e) => e.state === "open" && e.key === "quiz_" + set.value && e.ends > Date.now())) return `${t}已經在主辦中。`; const xp = xpQ.get(); await db.openEvent({ game: "quiz", key: "quiz_" + set.value, title: "友人帳知識王 " + t, xp, hours: +hours.value }); await again(); }), "main");
  /* 每一場：還沒發的展開，發過的收起來可以補發 */
  const card = (e) => {
    const m = h("p", { className: "gw-msg", role: "status" }), slot = h("div"), open = e.state === "open", xpE = xpInput(e.xp);
    const show = async () => {
      slot.textContent = "讀取中…"; let joined; try { joined = await db.joins(e.id); } catch (x) { slot.textContent = seen(x); return; }
      const first = open ? withHost(joined) : joined, p = picker(await names([...first, ...e.names]), first, e.names), give = btn(open ? "結束並發經驗值" : "補發給選取的人", () => work(give, m, async () => {
        if (!p.value.length) return "還沒有選人。"; const got = await db.award(e.id, p.value, open ? xpE.get() : 0); note = `「${e.title}」發給 ${got.length} 人：${got.join("、")}。`; await again();
      }), "main"), no = open && btn("取消這一場", () => { if (!no.dataset.sure) { no.dataset.sure = 1; no.textContent = "確定取消？"; return; } work(no, m, async () => { await db.cancel(e.id); await again(); }); });
      const keep = btn("儲存經驗值", () => work(keep, m, async () => { const v = xpE.get(); await db.setXp(e.id, v); drawOpen(); return `這一場改成每人 ${fmt(v)} 經驗值。`; }));
      slot.replaceChildren(open ? h("div", { className: "gw-form gw-xp" }, field("每人經驗值（發之前可以改）", xpE.el), keep) : "", h("p", {}, h("small", {}, `已選好簽到的 ${joined.filter((n) => !e.names.includes(n)).length} 人${open ? `和會長（${HOST}）` : ""}，發之前可以增減。`)), p.el, h("div", { className: "gw-bs" }, no, give), m);
    };
    if (open) show();
    const each = e.game === "adjust" ? "" : `每人 ${fmt(e.xp)} 經驗值，`;
    return h("div", { className: "gw-ev" }, h("p", {}, h("b", {}, e.title), " ", h("small", {}, `${when(e.at)}，${open ? e.ends > Date.now() ? "進行中" : "時間到，還沒發經驗值" : `${each}發給 ${e.names.length} 人`}`)), slot, !open && e.game !== "adjust" && h("div", {}, btn("看名單、補發", (x) => { x.target.hidden = true; show(); })));
  };
  /* 其他活動（不在網頁上玩的）：先設定經驗值再開始，結束後選人發 */
  const titleS = h("input", { type: "text", maxLength: 60, placeholder: "例：會長藏寶團" }), xpS = xpInput(), msgS = h("p", { className: "gw-msg", role: "status" }), go = btn("活動開始", () => work(go, msgS, async () => {
    const t = titleS.value.trim(); if (!t) return "請填活動名稱。"; const v = xpS.get(); await db.openEvent({ game: "other", key: "other", title: t, xp: v, hours: 12 }); note = `「${t}」開始了，每人 ${fmt(v)} 經驗值。活動結束後，在下面選參加的人再發。`; await again();
  }), "main");
  /* 已經結束的活動直接發 */
  const title = h("input", { type: "text", maxLength: 60, placeholder: "例：會長藏寶團" }), xpO = xpInput(), other = picker(await names([HOST]), [HOST]), sure = btn("發經驗值", () => work(sure, msg2, async () => {
    if (!title.value.trim()) return "請填活動名稱。"; if (!other.value.length) return "還沒有選人。";
    const xp = xpO.get(), id = await db.openEvent({ game: "other", key: "other", title: title.value.trim(), xp }), got = await db.award(id, other.value); note = `「${title.value.trim()}」發給 ${got.length} 人：${got.join("、")}。`; await again();
  }), "main"), msg2 = h("p", { className: "gw-msg", role: "status" });
  /* 調整一位 */
  const who = h("input", { type: "text", maxLength: 24 }), xp = h("input", { type: "number", min: 0, step: 1 }), why = h("input", { type: "text", maxLength: 30 }), reset = h("input", { type: "checkbox" }), msg3 = h("p", { className: "gw-msg", role: "status" });
  const read = btn("查目前數值", () => work(read, msg3, async () => { const g = await db.get(who.value.trim() || "-"), s = statsOf(g); xp.value = g.xp; return `${who.value.trim()}：LV.${s.lv}，總經驗值 ${fmt(g.xp)}，還沒分配 ${s.points} 點。`; }));
  const fix = btn("儲存調整", () => work(fix, msg3, async () => {
    const n = who.value.trim(), v = Math.floor(+xp.value); if (!n || n.includes("/") || xp.value === "" || !(v >= 0)) return "請填完整 ID 和總經驗值。";
    const g = await db.get(n), used = (statsOf(g).lv - 1) * POINTS - statsOf(g).points, can = (statsOf({ xp: v }).lv - 1) * POINTS;
    if (!reset.checked && used > can) return "調低後等級不夠支付已分配的點數，請一起勾選「能力點重置」。";
    await db.adjust(n, { xp: v, reset: reset.checked, why: why.value.trim() }); note = `${n}調整好了。`; await again();
  }), "main");
  const pending = list.filter((e) => e.state === "open"), past = list.filter((e) => e.state !== "open");
  box.replaceChildren(...[note && h("p", { className: "gw-note", role: "status" }, note), h("p", {}, h("a", { href: "draw/index.html" }, "你畫我猜"), "、", h("a", { href: "ox/index.html" }, "跨年問答"), "、", h("a", { href: "battle/index.html" }, "副本連線對戰"), "：用管理者帳號開房間，在開始按鈕旁邊填每人經驗值，再按開始。結束時會自動發給參加的人和會長，不用在這裡操作。"),
    h("h3", {}, "開知識王主辦場"), h("div", { className: "gw-form" }, field("題目", set), field("開放時間", hours), field("每人經驗值", xpQ.el), openQ), msg,
    h("h3", {}, "開其他活動"), h("div", { className: "gw-form" }, field("活動名稱", titleS), field("每人經驗值", xpS.el), go), msgS,
    pending.length > 0 && h("h3", {}, "等著發經驗值"), ...pending.map(card),
    h("details", {}, h("summary", {}, "已經結束的活動，直接發"), h("div", { className: "gw-form" }, field("活動名稱", title), field("每人經驗值", xpO.el)), other.el, h("div", { className: "gw-bs" }, sure), msg2),
    h("details", {}, h("summary", {}, "調整一位會員、能力點重置"), h("div", { className: "gw-form" }, field("完整 ID", who), read, field("總經驗值", xp), field("原因", why)), h("label", {}, reset, " 能力點重置（收回已分配的點數，讓本人重新分配）"), h("div", { className: "gw-bs" }, fix), msg3),
    h("details", {}, h("summary", {}, `最近的紀錄（${past.length} 筆）`), ...past.map(card))].filter(Boolean)); note = "";
}

drawOpen(); drawRank();
openStore().then((c) => {
  cal = c; c.onUser(async (u) => {
    user = u; stop?.(); stop = null; db ||= await growthDb(() => user);
    if (u) stop = db.watch(u.name, drawMe); else drawJoin();
    drawRank(); drawGm();
  });
}).catch((e) => { console.error(e); $("me").replaceChildren(h("p", {}, "連不上，請檢查網路後重新整理。")); });
