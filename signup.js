/* 活動報名視窗：祭典活動頁的「報名參加」。
   ‧ 活動清單在 party.js；登記、換裝置放行和行事曆共用（calendar/member.js），登記過的裝置不用再登記
   ‧ 名單存 calendarRsvp（和行事曆的報名同一份），只有登記過的會員讀得到；報名、取消只能改自己的
   ‧ 祭典活動頁網址加 ?join=活動代號 會直接打開這個視窗；加 ?demo 是試玩，不寫入資料庫 */
import { openStore } from "./calendar/store.js";
import { checkName, waitText } from "./calendar/member.js";
import { signupList } from "./signup-list.js";

const P = window.yjcParty, evOf = (id) => P.list.find((e) => e.id === id && e.signup), card = (id) => document.querySelector(`.pt-card[data-ev="${id}"]`);
const h = (tag, cls, ...kids) => { const x = document.createElement(tag); if (cls) x.className = cls; x.append(...kids.filter((k) => k || k === 0)); return x; };
const btn = (t, f, cls = "") => { const b = h("button", "cal-b " + cls, t); b.type = "button"; b.onclick = f; return b; };
const titleOf = (e) => card(e.id)?.querySelector(".ev-txt b")?.textContent.trim() || e.title || "公會活動";

let store = null, user = null, ready = false, broken = false, opening = null, dlg = null, cur = null, stops = [], rows = new Map(), busy = false, msg = "", good = "";
const boot = () => (opening ||= openStore().then((s) => { store = s; s.onUser((u) => { user = u; ready = true; watch(); paint(); }); }).catch((e) => { console.error(e); opening = null; broken = true; paint(); }));
function watch() {
  stops.forEach((f) => f()); stops = []; rows = new Map(); if (!user) return;
  for (const e of P.list) if (e.signup && P.state(e) !== "over") stops.push(store.watchRsvp(e.date, e.date, (l) => { rows.set(e.id, l); paint(); }));
}
const info = (e) => { const L = signupList(rows.get(e.id) || [], e.id, e.date, e.cap), all = [...L.in, ...L.wait], me = user ? all.findIndex((r) => r.uid === user.uid || r.name === user.name) : -1; return { ...L, all, me, mine: all[me] }; };

/* ---------- 送出 ---------- */
const why = (e) => e.show || (/permission/i.test(e.code || "") ? "資料庫不接受這個動作，請重新整理再試。" : "沒有成功，請檢查網路後再試一次。");
async function run(f) { if (busy) return; busy = true; msg = good = ""; paint(); try { await f(); } catch (e) { if (!e.show) console.error(e); msg = why(e); } busy = false; paint(); }
const sign = (e) => run(async () => { if (P.state(e) === "over") throw { show: "這個活動已經結束了。" }; if (info(e).mine) return; await store.rsvp(e.id, e.date, "yes", ""); good = "報名完成！"; });
/* 用別台裝置報的名，這台刪不到那一筆，改寫一筆「不參加」蓋過去 */
const cancel = (e) => run(async () => { const other = (rows.get(e.id) || []).some((r) => r.ev === e.id && r.date === e.date && r.uid !== user.uid && r.name === user.name && r.s === "yes"); await store.rsvp(e.id, e.date, other ? "no" : "", ""); good = "已取消報名，位置讓給下一位。"; });
async function copy(t, ok) { try { await navigator.clipboard.writeText(t); good = ok; msg = ""; } catch { msg = "瀏覽器不讓網頁複製，請手動選取名單。"; } paint(); }

/* ---------- 畫面 ---------- */
function joinForm(e) {
  const code = h("input"), name = h("input"), form = h("form"), go = h("button", "cal-b main", "登記並報名"); let warned = ""; code.type = name.type = "text"; code.autocomplete = "off"; name.maxLength = 30; go.type = "submit";
  try { name.value = localStorage.getItem("yjcCalName") || ""; } catch { /* 讀不到就空白 */ }
  const field = (t, i) => h("label", "cal-f", h("span", "", t), i), err = h("p", "cal-msg"); err.setAttribute("role", "alert");
  form.noValidate = true; form.append(h("p", "", "第一次在這台裝置報名，要先登記一次。之後行事曆、投票和遊戲都不用再登記。"), field("公會通行碼", code), field("遊戲 ID（完整名稱）", name), h("p", "cal-hint", "不知道通行碼，請到公會 Discord 問幹部。"), err, h("div", "cal-bs", go));
  form.onsubmit = async (x) => {
    x.preventDefault(); if (busy) return; const n = name.value.trim(), c = code.value.trim(); err.textContent = ""; busy = go.disabled = true;
    try {
      if (!c || !n) throw { show: "通行碼和遊戲 ID 都要填。" };
      const near = n !== warned && !store.demo && await checkName(n); if (near) { warned = near.full || n; if (near.full) name.value = near.full; throw { show: near.text }; }
      try { await store.join(c, n); } catch (y) { throw /permission/i.test(y?.code || "") ? { show: "通行碼不正確，請再確認一次。" } : y; }
      if (!store.demo) try { localStorage.setItem("yjcCalName", n); } catch { /* 不能存就算了 */ }
      busy = false; if (user) await sign(e); else paint();
    } catch (y) { if (!y.show) console.error(y); err.textContent = why(y); }
    busy = go.disabled = false;
  };
  return form;
}
const people = (L, first) => { const o = h("ol", "su-list"); o.start = first; for (const r of L) { const li = h("li", user && (r.uid === user.uid || r.name === user.name) ? "me" : "", r.name); o.append(li); } return o; };
function body(e) {
  if (broken) return [h("p", "cal-msg", "連不到資料庫，請檢查網路後重新整理。")];
  if (!ready) return [h("p", "", "正在讀取名單…")];
  if (store.wait) return waitText(store.wait).map((t) => h("p", "", t));
  if (!user) return [joinForm(e)];
  if (!rows.has(e.id)) return [h("p", "", "正在讀取名單…")];
  const I = info(e), n = I.all.length, over = P.state(e) === "over", held = I.me >= 0 && I.me < I.in.length;
  const m = h("p", msg ? "cal-msg" : "su-ok", msg || good); m.setAttribute("role", "status");
  const mine = I.me < 0 ? h("p", "su-mine", over ? "活動已經結束。" : e.cap && n >= e.cap ? `目前額滿，報名後是候補第 ${n - e.cap + 1} 位，有人取消會自動遞補。` : `${user.name}，要一起來嗎？${e.cap ? `還有 ${e.cap - n} 個位置。` : ""}`)
    : h("p", "su-mine on", held ? `${user.name}，你的位置已經保留（第 ${I.me + 1} 位）。` : `${user.name}，你是候補第 ${I.me - I.in.length + 1} 位，有人取消會自動遞補。`);
  const act = over ? null : I.me < 0 ? btn(e.cap && n >= e.cap ? "報名候補" : "報名參加", () => sign(e), "main") : btn("取消報名", () => cancel(e)); if (act) act.disabled = busy;
  const text = `${titleOf(e)}　${P.date(e)}\n報名 ${n} 人${e.cap ? `／名額 ${e.cap} 人` : ""}\n${I.in.map((r, i) => `${i + 1}. ${r.name}`).join("\n")}${I.wait.length ? `\n候補：\n${I.wait.map((r, i) => `${i + 1}. ${r.name}`).join("\n")}` : ""}`;
  const open = h("a", "cal-b", "進入活動頁"); open.href = e.page;
  return [mine, h("div", "cal-bs", act, open, n > 0 && btn("複製名單", () => copy(text, "名單已複製。"))), m,
    h("h3", "", `已報名 ${n} 人${e.cap ? `（名額 ${e.cap}）` : ""}`), n ? people(I.in, 1) : h("p", "cal-hint", "還沒有人報名，來當第一位吧。"), I.wait.length > 0 && h("h3", "", `候補 ${I.wait.length} 人`), I.wait.length > 0 && people(I.wait, 1)].filter(Boolean);
}
let shape = "";
function paint() {
  for (const e of P.list) {
    const c = e.signup && card(e.id); if (!c || !user || !rows.has(e.id)) continue; const I = info(e), b = c.querySelector(".pt-join");
    c.querySelector(".pt-count").textContent = `${P.date(e)}　已報名 ${I.all.length} 人`; b.textContent = I.me < 0 ? "報名參加" : I.me < I.in.length ? "✓ 已報名" : "✓ 候補中"; b.classList.toggle("on", I.me >= 0);
  }
  if (!dlg?.open || !cur) return;
  const form = ready && !broken && !store.wait && !user, now = form ? "form" : ""; if (form && shape === "form") return; shape = now;      // 正在填登記表時不要重畫，免得打到一半的字不見
  dlg.querySelector(".su-body").replaceChildren(...body(cur));
}
const css = () => new Promise((ok) => {
  if (document.getElementById("suCss")) return ok(); const s = h("style"); s.id = "suCss";
  s.textContent = `.su-mine{margin:.6rem 0 0;font-size:1.1rem}.su-mine.on{padding:.5rem .8rem;border-radius:.45rem;background:#dcebdc;color:#234f35;font-weight:700}.su-prize{margin:.4rem 0;padding:.5rem .8rem;border-radius:.45rem;background:#fbe6b0;color:#6b3a06;font-weight:700}.su-ok{color:#2f6546;font-weight:700}.su-ok:not(:empty){margin-top:.6rem}
.su-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(9.5rem,1fr));gap:.3rem .6rem;margin:0;padding:0 0 0 2.2em}.su-list li{overflow-wrap:anywhere}.su-list li::marker{color:var(--muted)}.su-list .me{color:var(--shu);font-weight:700}
.cal-dlg.su-dlg{width:min(36rem,calc(94*var(--vw,1vw)));max-height:calc(92*var(--vh,1dvh));color:var(--ink)}`;
  const l = h("link"); l.rel = "stylesheet"; l.href = new URL("calendar/cal.css", P.root).href; l.onload = l.onerror = ok; document.head.append(l, s);
});
export async function openSignup(id) {
  const e = evOf(id); if (!e) return; await css();
  if (!dlg) { dlg = h("dialog", "cal-dlg su-dlg"); dlg.onclick = (x) => { if (x.target === dlg) dlg.close(); }; dlg.onclose = () => { cur = null; }; document.body.append(dlg); }
  cur = e; msg = good = shape = ""; const x = h("button", "cal-x", "×"); x.type = "button"; x.setAttribute("aria-label", "關閉"); x.onclick = () => dlg.close();
  dlg.setAttribute("aria-label", "活動報名"); dlg.replaceChildren(h("div", "cal-dlg-in", x, h("h2", "", titleOf(e)), h("p", "cal-sub", `${P.date(e)}${e.time ? "" : "　時間請看 Discord 公告"}${e.cap ? `　名額 ${e.cap} 人` : ""}`), e.plan && h("p", "", h("b", "", e.plan)), e.prize && h("p", "su-prize", `獎品：${e.prize}`), e.rule && h("p", "cal-hint", e.rule), h("div", "su-body")));
  if (!dlg.open) dlg.showModal(); broken = false; paint(); await boot();
}
export const watchSignups = boot;
