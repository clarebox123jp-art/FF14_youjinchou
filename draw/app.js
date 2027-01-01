/* 你畫我猜的畫面與流程。規則計算在 game.js、畫板在 board.js、小人場景在 scene.js、連線在 net.js、題庫在 words.js。 */
import { openNet, DEMO, TS, denied } from "./net.js";
import { BANKS } from "./words.js";
import { REF, GUILD_PICS } from "./ref.js";
import * as G from "./game.js";
import { Board, pen } from "./board.js";
import { Scene, LAY, CROWD } from "./scene.js";
import { checkName, waitText } from "../calendar/member.js";
import { growthDb } from "../growth/data.js";
import { badge, resultBox, xpInput } from "../growth/ui.js";
import { withHost, xpSetup } from "../growth/host.js";

const $ = (id) => document.getElementById(id);
const h = (tag, p = {}, ...kids) => { const { data, ...rest } = p, e = Object.assign(document.createElement(tag), rest); for (const k in data) e.setAttribute(k, data[k]); e.append(...kids.flat(9).filter((k) => k !== null && k !== undefined && k !== false)); return e; };
const btn = (t, f, c = "") => h("button", { type: "button", className: "cal-b " + c, onclick: f }, t);
const toast = (t) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 3200); };
const fail = (t) => Object.assign(new Error(t), { show: t });
const work = async (b, msg, f) => { b.disabled = true; msg.textContent = ""; try { await f(); } catch (e) { if (!e.show) console.error(e); msg.textContent = e.show || "沒有成功，請檢查網路後再試一次。"; } finally { b.disabled = false; } };
const refImg = h("img", { alt: "作畫參考圖", decoding: "async" }), refBox = h("figure", { className: "dg-ref" }, refImg, h("figcaption", {}));
refImg.onerror = () => { refImg.hidden = true; };
const field = (label, el, hint) => h("label", { className: "cal-f" }, h("span", {}, label), el, hint && h("small", {}, hint));
const dlg = $("dlg");
function openDlg(title, ...kids) { dlg.replaceChildren(h("div", { className: "cal-dlg-in" }, h("button", { type: "button", className: "cal-x", ariaLabel: "關閉", onclick: () => dlg.close() }, "×"), h("h2", {}, title), ...kids)); dlg.classList.remove("dg-set", "dg-wl", "dg-all"); if (!dlg.open) dlg.showModal(); }
const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

let net, user = null, netErr = null, lobby = null, R = null;     // R：目前所在的房間
const want = () => (new URLSearchParams(location.search).get("room") || "").toUpperCase();
const url = (rid) => { const u = new URL(location.href); rid ? u.searchParams.set("room", rid) : u.searchParams.delete("room"); u.hash = ""; return u; };

/* ---- 音效：用瀏覽器合成，不載檔案 ---- */
let ac = null, sound = store("yjcDrawSnd") !== "0";
function beep(...notes) {
  if (!sound) return; try { ac ||= new AudioContext(); if (ac.state === "suspended") ac.resume(); } catch { return; }
  notes.forEach(([f, t, d = .12, v = .07, type = "triangle"]) => { const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0008, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d); });
}
const SND = { ok: () => beep([784, 0], [1047, .09], [1319, .18, .22]), other: () => beep([660, 0, .1, .05], [880, .08, .14, .05]), tick: () => beep([990, 0, .05, .04, "square"]), start: () => beep([523, 0], [659, .1], [784, .2, .2]), show: () => beep([587, 0, .16], [440, .14, .24]), end: () => beep([523, 0], [659, .12], [784, .24], [1047, .36, .5]) };
const sndLabel = () => { $("sndBtn").textContent = sound ? "音效：開" : "音效：關"; };
$("sndBtn").onclick = () => { sound = !sound; store("yjcDrawSnd", sound ? "1" : "0"); sndLabel(); if (sound) SND.other(); }; sndLabel();

/* ---- 會員登記（和行事曆共用） ---- */
let warned = "";
const waiting = () => openDlg("等管理者放行", waitText(net.wait).map((t) => h("p", {}, t)), h("div", { className: "cal-bs" }, btn("改用別的 ID 登記", () => join(null, true))));
function join(then, again) {
  if (net?.wait && !again) return waiting();
  const code = h("input", { type: "text", autocomplete: "off", maxLength: 40 }), name = h("input", { type: "text", maxLength: 24, value: store("yjcCalName") || "" }), msg = h("p", { className: "cal-msg", role: "alert" }), b = h("button", { type: "submit", className: "cal-b main" }, "登記");
  openDlg("會員登記", h("p", {}, DEMO ? "試玩版：填一個角色名稱就能玩，通行碼隨便打。填會員的遊戲 ID 會出現他的小人。" : "輸入公會通行碼和你的角色名稱，就能帶著自己的小人進教室。在行事曆或投票專區登記過的裝置不用再登記。通行碼請問管理者。"),
    h("form", { onsubmit: (e) => { e.preventDefault(); work(b, msg, async () => {
      const n = name.value.trim(); if ((!DEMO && !code.value.trim()) || !n) throw fail("通行碼和角色名稱都要填。");
      const r = !DEMO && n !== warned && await checkName(n).catch(() => null); if (r) { warned = r.full ? "" : n; if (r.full) name.value = r.full; throw fail(r.text); }
      try { await net.join(code.value.trim(), n); } catch (x) { if (denied(x)) x.show = "通行碼不正確，請再確認一次。"; throw x; }
      if (!DEMO) store("yjcCalName", n); if (net.wait) return waiting(); dlg.close(); then?.();
    }); } }, !DEMO && field("公會通行碼", code), field("角色名稱", name), msg, h("div", { className: "cal-bs" }, b)));
}
const ready = (f) => user ? f() : netErr ? toast(netErr.gate ? "遊戲室還沒開通，請管理者先登入一次。" : "連不上遊戲室，請稍後再試。") : join(() => { let n = 0; const t = setInterval(() => { if (user || ++n > 40) { clearInterval(t); user ? f() : toast("連不上遊戲室，請稍後再試。"); } }, 150); });

/* ---- 大廳 ---- */
const PH = { wait: "等人中", pick: "遊戲中", draw: "遊戲中", show: "遊戲中", end: "結算中" };
let offLobby = null;
function watchLobby() {
  offLobby?.(); offLobby = null; if (!user) return;
  offLobby = net.on("lobby", (v) => { lobby = v || {}; for (const [id, r] of Object.entries(lobby)) if (net.now() - r.at > 11 * 6e4) net.update({ [`rooms/${id}`]: null }).then(() => net.set(`lobby/${id}`, null)).catch(() => {}); drawLobby(); }, () => { lobby = {}; drawLobby(); });
}
function drawLobby() {
  $("whoBtn").textContent = user ? `${user.name}` : net?.wait ? `${net.wait.name}（等放行）` : "會員登記";
  const list = Object.entries(lobby || {}).filter(([, r]) => net.now() - r.at < 15e4 && r.n > 0).sort((a, b) => b[1].at - a[1].at);
  if (net && !DEMO && !user?.admin && (netErr?.gate || new URLSearchParams(location.search).has("gm"))) return $("rooms").replaceChildren(h("div", { className: "dg-none" }, h("p", {}, netErr?.gate ? "遊戲室還沒開通，請管理者登入一次就能開始玩。" : "管理者登入一次，遊戲室就會開通。"), btn("管理者登入", (e) => { e.target.disabled = true; net.gmLogin().then(() => toast("遊戲室開通了。")).catch((x) => { console.error(x); e.target.disabled = false; toast(x.show || "沒有登入成功，請再試一次。"); }); }, "main")));
  $("rooms").replaceChildren(...(list.length ? list.map(([id, r]) => h("button", { type: "button", className: "dg-room", disabled: r.n >= r.max, onclick: () => ready(() => enter(id)) },
    h("b", {}, r.title), h("span", {}, `${r.host} 開的教室`), !DEMO && badge(evOf(id)), h("span", { className: "dg-n" }, `${r.n}／${r.max} 人`), h("em", { className: r.ph === "wait" ? "" : "on" }, r.n >= r.max ? "客滿" : r.ph === "wait" || r.ph === "end" ? PH[r.ph] : `第 ${r.q}／${r.total} 題，可以中途加入`), h("small", {}, `每題 ${r.secs} 秒，共 ${r.total} 題。題庫：${r.banks}`)))
    : [h("p", { className: "dg-none" }, !net ? "連線中…" : !user ? "登記後就能看到正在玩的教室。" : lobby ? "現在沒有人開教室。開一間，把連結貼到 Discord 約大家來玩。" : "讀取中…")]));
}
$("whoBtn").onclick = () => user ? openDlg("我的登記", h("p", {}, `你在這台裝置的名字是「${user.name}」。`), h("p", { className: "cal-hint" }, DEMO ? "試玩版換名字：關掉分頁重開就可以。" : "要改名字，請到公會活動行事曆點右上角自己的名字。")) : join();
$("newBtn").onclick = () => ready(() => settings(null));

/* ---- 開房與房間設定（同一張表單） ---- */
function settings(cur, own) {
  let saved = {}; try { saved = JSON.parse(store("yjcDrawSet")) || {}; } catch { }
  const s = { ...G.DEFAULTS, ...(cur || saved) }; if (!cur) { s.title = `${user.name}的繪畫課`.slice(0, 24); if (saved.max === 12) s.max = G.SEATS; }     // 12 是以前的上限
  let list = G.openList(own);     // 新增和刪除的題目只跟著這間房，不會帶到下一間
  const title = h("input", { type: "text", maxLength: 24, value: s.title }), msg = h("p", { className: "cal-msg", role: "alert" }), b = h("button", { type: "submit", className: "cal-b main" }, cur ? "儲存設定" : "開房間");
  const range = (min, max, step, v, unit) => { const o = h("output", {}, `${v} ${unit}`), i = h("input", { type: "range", min, max, step, value: v, oninput: () => { o.textContent = `${i.value} ${unit}`; note(); } }); return { i, el: h("span", { className: "dg-range" }, i, o) }; };
  const about = h("small", {}), note = () => { const m = total.i.value * (+secs.i.value + 14) / 60; about.textContent = `全部畫滿時間大約 ${Math.round(m)} 分鐘；大家都猜中就提早換下一題。`; };
  const secs = range(...G.SECS, 5, s.secs, "秒"), total = range(...G.TOTAL, 1, s.total, "題"), max = range(2, G.SEATS, 1, s.max, "人"); note();
  const hint = h("input", { type: "checkbox", checked: s.hint }), refOn = h("input", { type: "checkbox", checked: G.hasRef(s) });
  const gmOn = h("input", { type: "checkbox", checked: cur ? !!evOf(R?.id) : true }), gmXp = xpInput(cur && evOf(R?.id)?.xp || undefined);     // 只有管理者看得到
  const xpF = field("每人經驗值（主辦場）", gmXp.el); gmOn.onchange = () => { xpF.hidden = !gmOn.checked; }; if (!cur) { const v = xpForm().get(); gmOn.checked = !!v; if (v) gmXp.el.value = v; } gmOn.onchange();
  const picks = BANKS.map((x) => { const i = h("input", { type: "checkbox", value: x.id, checked: s.banks.includes(x.id), onchange: () => count() }); return { i, el: h("label", { title: x.note, className: x.when ? "wide" : "" }, i, h("b", {}, x.name), h("small", {}, `${x.words.length} 題${x.when ? `・${x.when}` : ""}`)) }; });
  const chosen = () => picks.filter((p) => p.i.checked).map((p) => p.i.value), few = h("small", { className: "dg-few" }), listBtn = btn("", () => { const kids = [...dlg.childNodes], back = () => { dlg.replaceChildren(...kids); dlg.classList.replace("dg-wl", "dg-set"); count(); }; wordsDlg({ list, banks: chosen(), total: +total.i.value, back, done: (v) => { list = v; back(); } }); });
  const count = () => { const n = G.wordPool({ banks: chosen() }, list).length; listBtn.textContent = `題目清單：${n} 題（可新增、刪除）`; few.textContent = fewText(n, +total.i.value); };
  total.i.addEventListener("input", count); count();
  openDlg(cur ? "房間設定" : "開房間", h("form", { onsubmit: (e) => { e.preventDefault(); work(b, msg, async () => {
    const banks = chosen(), v = { title: title.value.trim() || s.title, secs: +secs.i.value, total: +total.i.value, max: +max.i.value, hint: hint.checked, banks };
    if (!banks.length && !list.own.length) throw fail("至少選一個題庫，或在題目清單新增題目。");
    if (G.wordPool(v, list).length < 3) throw fail("題目至少要有三題，請新增幾題或加選其他題庫。");
    if (cur && G.order(R?.players).length > v.max) throw fail("人數上限不能比房裡的人少。");
    const xp = user.admin && gmOn.checked ? gmXp.get() : 0;     // 0：練習場
    if (user.admin) { xpForm().set(xp); xpForm().get(); }
    if (list.own.length) banks.push("own"); if (!refOn.checked) banks.push(G.NOREF);
    store("yjcDrawSet", JSON.stringify({ ...v, banks: banks.filter((x) => x !== "own") })); const o = G.packList(list);
    if (cur) { await net.update({ [`rooms/${R.id}/set`]: v, [`rooms/${R.id}/own`]: o }); if (user.admin) await host(R.id, v.title, xp); } else await create(v, o, xp);
    dlg.close();
  }); } }, field("房間名稱", title), h("div", { className: "cal-2" }, field("每題作畫時間", secs.el), field("題數", total.el), field("人數上限", max.el)), about,
    h("fieldset", { className: "dg-banks" }, h("legend", {}, "題庫（可以選好幾個）"), picks.map((p) => p.el)), h("div", { className: "dg-lists" }, listBtn, few), h("div", { className: "dg-chks" }, user.admin && h("label", { className: "dg-chk" }, gmOn, "會長主辦場：每場結束時自動發經驗值給參加的人和會長"), user.admin && xpF, h("label", { className: "dg-chk" }, hint, "時間過半後提示一到兩個字"), h("label", { className: "dg-chk" }, refOn, "作畫參考：畫家的左邊會出現參考圖（只有遊戲內容的題目有）")), h("small", {}, "參考圖取自 ", h("a", { href: "https://ff14.huijiwiki.com/", target: "_blank", rel: "noopener" }, "FF14 灰機 wiki"), "（CC BY-NC-SA 3.0）和公會相簿，© SQUARE ENIX。"), msg, h("div", { className: "cal-bs" }, b)));
  dlg.classList.add("dg-set");
}
/* ---- 題目清單：房主增刪這間房的題目（只有房主打得開） ---- */
const fewText = (n, total) => n < 3 ? "題目不到三題，不能開始，請新增或恢復幾題。" : n < total ? `只有 ${n} 題，比這場的 ${total} 題少，後面會出現重複的題目。` : "";
function wordsDlg({ list, banks, total, back, done }) {
  const cut = new Set(list.cut); let own = [...list.own];
  const msg = h("p", { className: "cal-msg", role: "status" }), sum = h("b", {}), few = h("span", { className: "dg-few" }), ownEl = h("div", { className: "dg-words" }), add = h("input", { type: "text", maxLength: 400, placeholder: "例：會長的翅膀、公會溫泉" }), find = h("input", { type: "search", maxLength: 20, placeholder: "找題目" });
  const groups = BANKS.filter((b) => banks.includes(b.id)).map((b) => {
    const n = h("small", {}), words = b.words.map((raw) => { const w = raw.split("|")[0], k = G.norm(w); return { w, k, el: h("button", { type: "button", onclick: () => { cut.has(k) ? cut.delete(k) : cut.add(k); count(); } }, w) }; });
    return { n, words, el: h("details", {}, h("summary", {}, h("b", {}, b.name), n), h("div", { className: "dg-words" }, words.map((x) => x.el))) };
  });
  const count = () => {
    for (const g of groups) { let left = 0; for (const x of g.words) { const off = cut.has(x.k); if (!off) left++; x.el.classList.toggle("off", off); x.el.ariaLabel = off ? `恢復${x.w}` : `刪除${x.w}`; } g.n.textContent = left < g.words.length ? `${left} 題，刪掉 ${g.words.length - left} 題` : `${left} 題`; }
    ownEl.replaceChildren(...own.map((w) => h("button", { type: "button", className: "own", ariaLabel: `刪除${w}`, onclick: () => { own = own.filter((x) => x !== w); count(); } }, w))); ownEl.hidden = !own.length;
    const n = G.wordPool({ banks }, { cut, own }).length; sum.textContent = `共 ${n} 題`; few.textContent = fewText(n, total); return n;
  };
  const put = () => {
    const all = new Map(groups.flatMap((g) => g.words.map((x) => [x.k, x.w]))), mine = new Set(own.map(G.norm)), dup = [], back = [], more = [];
    for (const w of G.ownWords(add.value)) { const k = G.norm(w); if (mine.has(k) || (all.has(k) && !cut.has(k))) dup.push(w); else if (all.has(k)) { cut.delete(k); back.push(w); } else { mine.add(k); more.push(w); } }
    const next = [...own, ...more]; if (next.length > 200 || next.join(" ").length > 2500) return void (msg.textContent = "新增的題目太多了，最多 200 題。");
    own = next; add.value = ""; count(); msg.textContent = [more.length && `新增 ${more.length} 題。`, back.length && `恢復：${back.join("、")}。`, dup.length && `已經有了：${dup.join("、")}。`].filter(Boolean).join(""); add.focus();
  };
  add.onkeydown = (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); put(); } };
  find.oninput = () => { const q = G.norm(find.value); for (const g of groups) { let hit = 0; for (const x of g.words) { x.el.hidden = !!q && !x.k.includes(q); hit += !x.el.hidden; } g.el.hidden = !hit; g.el.open = !!q && hit > 0; } };
  const save = h("button", { type: "button", className: "cal-b main", onclick: () => work(save, msg, async () => { if (add.value.trim()) put(); if (count() < 3) throw fail("題目至少要有三題。"); await done({ cut, own }); }) }, "完成");
  openDlg("題目清單", h("p", { className: "dg-warn" }, "這裡就是答案，只有房主打得開。你也要一起猜的話，展開題庫會先看到題目。"),
    h("div", { className: "dg-two" }, h("div", { className: "cal-f" }, h("span", {}, "新增題目（用空白、逗號分開，每題最多 20 字）"), h("div", { className: "dg-add" }, add, btn("加入", put))),
      groups.length > 0 && h("div", { className: "cal-f" }, h("span", {}, "內建題目：展開後點一下刪除，再點一下恢復"), find)), ownEl, h("div", { className: "dg-groups" }, groups.map((g) => g.el)),
    h("div", { className: "dg-foot" }, h("p", {}, sum, few), h("div", { className: "cal-bs" }, btn("取消", back), save), h("div", {}, h("small", {}, "只改這間房，不影響內建題庫和其他房間。"), msg)));
  dlg.classList.add("dg-wl"); dlg.querySelector(".cal-x").onclick = back; count(); if (matchMedia("(pointer: fine)").matches) add.focus();
}
$("wordBtn").onclick = async () => {
  const r = R; if (!isHost()) return; let own; try { own = await net.get(`rooms/${r.id}/own`); } catch (e) { console.error(e); return toast("讀不到題目清單，請再試一次。"); }
  if (R === r) wordsDlg({ list: G.openList(own), banks: r.set.banks, total: r.set.total, back: () => dlg.close(), done: async (v) => { await net.set(`rooms/${r.id}/own`, G.packList(v)); dlg.close(); toast(["wait", "end"].includes(r.state.ph) ? "題目清單存好了。" : "存好了，從下一題開始照新的清單出題。"); } });
};
const lobbyRow = (r) => { const p = G.order(r.players).filter((x) => x.on); return { title: r.set.title, host: r.players[r.host]?.name || "", n: p.length, max: r.set.max, ph: r.state.ph, q: r.state.n || 0, total: r.set.total, secs: r.set.secs, banks: `${G.bankNames(r.set)}。作畫參考：${G.hasRef(r.set) ? "開" : "關"}`.slice(0, 120), at: TS }; };
async function create(set, own, xp) {
  const id = Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join(""), me = { name: user.name, at: net.now(), on: true };
  const r = { host: user.uid, set, players: { [user.uid]: me }, state: { ph: "wait", n: 0 } }; if (own) r.own = own;
  await net.set(`rooms/${id}`, r); await net.set(`lobby/${id}`, lobbyRow(r));
  if (xp) await host(id, set.title, xp).catch((e) => { console.error(e); toast("房間開好了，但沒有標成會長主辦場，請到「改設定」再勾一次。"); });
  await enter(id);
}

/* ---- 會長主辦場：只有管理者開的主辦場給經驗值。每場一筆 growthEvents，網頁上的標示照資料庫，別人不能冒用 ---- */
let grow = null, hosted = [], offGrow = null;
const evOf = (rid) => hosted.find((e) => e.key === "draw_" + rid);
async function watchHosted() {
  offGrow?.(); offGrow = null; if (DEMO || !user) return;
  try { grow ||= await growthDb(() => user); offGrow?.(); offGrow = grow.watchOpen((v) => { hosted = v; drawLobby(); if (R) { keepEv(); draw(); } }); } catch (e) { console.error(e); }
}
/* 開始按鈕旁邊的經驗值設定：管理者當房主時才有，按開始時照這裡的數字。資料庫的數字有變才蓋掉欄位，免得下一場自動開好時，把正在改的設定洗掉 */
let form = null, formEv = 0, making = null; function xpForm() {
  if (form) return form; form = xpSetup();
  form.el.addEventListener("change", () => { const r = R, e = r && evOf(r.id); if (!e || !isHost()) return; let v; try { v = form.get(); } catch { return; } if (v && v !== e.xp) grow.setXp(e.id, v).catch((x) => console.error(x)); });     // 改了數字，大家看到的標示馬上跟著變
  return form;
}
function xpRow() { if (DEMO || !user?.admin || !isHost()) return null; const e = evOf(R.id), k = e ? e.xp : formEv; if (k !== formEv) { formEv = k; xpForm().set(e.xp); } return xpForm().el; }
let spare = null;     // 開好但還沒開始玩的那一場，離開時要收掉
async function host(rid, title, xp) {
  const ev = evOf(rid); if (xp && !ev) { spare = await grow.openEvent({ game: "draw", key: "draw_" + rid, title: `你畫我猜「${title}」`, xp }); } else if (xp) { if (xp !== ev.xp) await grow.setXp(ev.id, xp); } else if (ev) { await grow.cancel(ev.id); spare = null; }
}
/* 記住目前這一場是哪一筆：開始作畫後就固定（第一題還在選題目時，會長按開始前取消的那一筆可能晚一點才消失），結束時才不會認成下一場 */
function keepEv() { const r = R, p = r.state.ph; if (["pick", "draw", "show"].includes(p)) { r.played ||= p !== "pick"; r.ev = r.played ? hosted.find((e) => e.id === r.ev?.id) || r.ev || evOf(r.id) : evOf(r.id) || null; if (r.ev && spare === r.ev.id) spare = null; } else if (p === "wait") { r.ev = null; r.played = false; r.xpBox = null; } }
function finishXp() {
  const r = R, ev = r.ev; if (r.xpBox || !r.played) return; r.played = false; r.ev = null;
  if (!ev) return void (r.xpBox = DEMO ? null : badge(null));
  r.xpBox = resultBox(grow, user.name, ev.id); if (!user.admin) return;
  const did = new Set((r.state.log || []).concat(Object.values(r.turns).flatMap((t) => Object.keys(t.ok || {})))), seats = G.order(r.players).filter((p) => p.on || did.has(p.uid));
  /* 房間裡的名字是各自的瀏覽器寫的，發之前先核對那台裝置真的持有這個 ID */
  making = net.holders(seats).then((real) => { if (real.length < seats.length && R === r) toast(`有 ${seats.length - real.length} 人的名字和登記的裝置不符，沒有發經驗值。`); return grow.award(ev.id, withHost(real.map((p) => p.name))); }).then((got) => { if (R === r) toast(`經驗值發給 ${got.length} 人了（含會長）。`); }, (e) => { console.error(e); toast("經驗值沒有發成功，請到「會員成長」頁補發。"); })
    .then(() => R === r && grow.openEvent({ game: "draw", key: "draw_" + r.id, title: ev.title, xp: ev.xp }).then((id) => { spare = id; })).catch((e) => console.error(e));     // 同一間房的下一場也是主辦場
}

/* ---- 進出房間 ---- */
const scene = new Scene($("men"), $("tags")), board = new Board($("cv"));
const tool = { k: "l", c: "2c2620", w: 5, on: () => drawing() };
let mine = new Set();
const hand = pen(board, $("over"), tool, (op) => { const k = net.id(), r = R; mine.add(k); net.set(`rooms/${r.id}/ink/${r.state.n}/${k}`, op).catch((e) => { console.error(e); }); });
async function enter(id) {
  const p = `rooms/${id}`; let set, players, kicked;
  try { [set, players, kicked] = await Promise.all([net.get(p + "/set"), net.get(p + "/players"), net.get(`${p}/kicked/${user.uid}`)]); } catch (e) { console.error(e); return toast("進不了這間教室，請再試一次。"); }
  if (!set || !players) { history.replaceState(null, "", url()); return toast("這間教室已經關了。"); }
  if (kicked) return toast("房主把你請出這間教室了。");
  if (!players[user.uid] && G.order(players).filter((x) => x.on).length >= set.max) return toast("這間教室客滿了。");
  const mePath = `${p}/players/${user.uid}`, me = { name: user.name, at: players[user.uid]?.at || net.now(), on: true };
  R = { id, set, players, state: { ph: "wait", n: 0 }, host: null, turns: {}, words: {}, chat: [], pos: {}, offs: [], said: new Set(), ink: {}, t0: net.now(), inN: 0 }; const r = R;
  const on = (k, f) => r.offs.push(net.on(`${p}/${k}`, (v) => { if (R === r) f(v); }, (e) => { console.error(k, e); }));
  await net.set(mePath, me);
  offLobby?.(); offLobby = null; $("lobby").hidden = true; $("room").hidden = false; document.body.classList.add("in-room"); $("aud").append(...document.querySelectorAll(".vol-wrap, #audioBtn")); history.replaceState(null, "", url(id)); $("chat").replaceChildren(); scrollTo(0, 0); fit();
  r.offs.push(net.onLink((up) => { if (R !== r) return; if (!up) return $("room").classList.add("cut"); $("room").classList.remove("cut"); net.bye(mePath + "/on", false); if (r.linked) net.set(mePath, me).catch(() => {}); r.linked = true; }));
  on("set", (v) => { if (v) { r.set = { ...G.DEFAULTS, ...v }; draw(); } });
  on("host", (v) => { if (r.host && v && v !== r.host) line("sys", v === user.uid ? "你現在是房主。" : `${r.players[v]?.name || ""}現在是房主。`); r.host = v; draw(); });
  on("players", (v) => {
    if (!v || !v[user.uid]) return out(v ? "房主把你請出教室了。" : "教室已經關閉。");
    const was = r.players; r.players = v; if (r.seen) for (const u in v) { if (v[u].on && !was[u]?.on && u !== user.uid) line("sys", `${v[u].name}走進教室。`); if (!v[u].on && was[u]?.on) line("sys", `${v[u].name}離開了。`); }
    r.seen = true; draw(); shareRow();
  });
  on("state", (v) => { if (v) phase(v); });
  on("turns", (v) => { const was = r.turns; r.turns = v || {}; if (r.got) solved(was); r.got = true; draw(); });     // 剛進門時收到的是之前的結果，不用一一播報
  on("pos", (v) => { r.pos = v || {}; men(); });
  on("fx", (v) => { for (const [u, x] of Object.entries(v || {})) { const k = u + x.at; if (x.at > r.t0 && !r.said.has(k)) { r.said.add(k); if (u !== user.uid || r.echo !== x.e) act(u, x.e); r.echo = null; } } });
  on("near/" + user.uid, (v) => { if (v > r.t0 - 2000 && r.near !== v) { r.near = v; if (r.state.ph === "draw" && !iGot()) { line("hot", "很接近了，再想想看！"); scene.say(user.uid, "差一點！", "hot"); } } });
  r.offs.push(net.onAdd(p + "/chat", 40, (k, v) => { if (R === r) heard(v); }));
  for (const t of [sweep, row60]) r.offs.push(((i) => () => clearInterval(i))(setInterval(() => R === r && t(), t === sweep ? 250 : 6e4)));
  if (DEMO) import("./bots.js").then((m) => R === r && r.offs.push(m.bots(net, r, G)));
}
function out(why) {
  const r = R; if (!r) return; R = null; if (spare) { grow.cancel(spare).catch((e) => console.error(e)); spare = null; } r.offs.forEach((f) => f?.()); net.stay(`rooms/${r.id}/players/${user.uid}/on`); hand.stop(); if (dlg.open) dlg.close();
  $("room").hidden = true; $("lobby").hidden = false; document.body.classList.remove("in-room"); document.body.append(...$("aud").children); history.replaceState(null, "", url()); scene.set([], false); watchLobby(); if (why) toast(why);
}
async function leave() {
  const r = R, p = `rooms/${r.id}`, others = G.order(r.players).filter((x) => x.on && x.uid !== user.uid && !x.bot), host = r.host === user.uid; out();
  try {
    if (host && !others.length) { await net.set(`lobby/${r.id}`, null); await net.set(p, null); return; }
    if (r.state.ph !== "wait" && r.state.by === user.uid && ["pick", "draw"].includes(r.state.ph)) await net.set(p + "/state", { ...r.state, ph: "show", ends: net.now() + 4000 }).catch(() => {});
    if (host) await net.set(p + "/host", others[0].uid);
    await (r.state.ph === "wait" ? net.set(`${p}/players/${user.uid}`, null) : net.set(`${p}/players/${user.uid}/on`, false));
  } catch (e) { console.error(e); }
}
let sureLeave = 0;
$("leaveBtn").onclick = () => { if (R && !["wait", "end"].includes(R.state.ph) && Date.now() - sureLeave > 4000) { sureLeave = Date.now(); return toast("遊戲還在進行，再按一次就離開。"); } leave(); };
$("inviteBtn").onclick = async () => { const t = `來玩你畫我猜！教室「${R.set.title}」：${url(R.id)}`; try { await navigator.clipboard.writeText(t); toast("邀請連結已複製，可以貼到 Discord。"); } catch { openDlg("邀請連結", h("input", { className: "cal-copy", readOnly: true, value: t, onfocus: (e) => e.target.select() })); } };

/* ---- 狀態推進：房主負責，畫家可以提早；都沒動作時其他人接手 ---- */
const isHost = () => R?.host === user.uid, isBy = () => R?.state.by === user.uid, drawing = () => R?.state.ph === "draw" && isBy() && left() > 0;
const left = () => (R.state.ends || 0) - net.now(), iGot = () => !!R.turns[R.state.n]?.ok?.[user.uid];
const guessers = () => G.order(R.players).filter((p) => p.on && p.uid !== R.state.by);
let moving = 0;
async function move(f) {     // 用交易推進，同一個階段只會成功一次
  if (Date.now() - moving < 900) return; moving = Date.now(); const { ph, n } = R.state;
  try { await net.swap(`rooms/${R.id}/state`, (s) => s.ph === ph && (s.n || 0) === (n || 0) ? f(s) : undefined); } catch (e) { if (!denied(e)) console.error(e); }
}
const nextTurn = (s) => {
  const log = [...(s.log || [])], total = s.total || R.set.total, by = G.nextBy(R.players, log), on = G.order(R.players).filter((p) => p.on);
  if ((s.n || 0) >= total || on.length < 2 || !by) return { ...s, ph: "end", ends: net.now() };
  return { ph: "pick", n: (s.n || 0) + 1, by, total, log: [...log, by], ends: net.now() + G.PICK * 1000 };
};
const toShow = (s) => ({ ...s, ph: "show", ends: net.now() + G.SHOW * 1000 });
function sweep() {
  const s = R.state, now = net.now(), l = left(); clock();
  if (!R.players[R.host]?.on && R.host) {     // 房主斷線 8 秒後，由最早進來的人接手
    R.lost ||= now; if (now - R.lost > 8000 && G.order(R.players).find((p) => p.on)?.uid === user.uid) { R.lost = now; net.set(`rooms/${R.id}/host`, user.uid).catch(() => {}); }
  } else R.lost = 0;
  if (isHost() && s.ph === "wait") for (const p of G.order(R.players)) if (!p.on) { R.gone ||= {}; R.gone[p.uid] ||= now; if (now - R.gone[p.uid] > 20000) net.set(`rooms/${R.id}/players/${p.uid}`, null).catch(() => {}); } else if (R.gone) delete R.gone[p.uid];
  const lead = isHost(), late = lead ? 0 : 3000 + (G.order(R.players).filter((p) => p.on).findIndex((p) => p.uid === user.uid) + 1) * 500;
  if (s.ph === "pick") {
    if (isBy() && l < 300 && R.opts && !R.chosen) choose(R.opts[0]);
    else if (l < -(late || 2500) || (lead && !R.players[s.by]?.on && l < G.PICK * 1000 - 3000)) move((x) => ({ ...x, ph: "show", ends: net.now() + 3000 }));
  }
  if (s.ph === "draw") {
    const all = guessers().length && guessers().every((p) => R.turns[s.n]?.ok?.[p.uid]);
    if (l < -late || ((lead || isBy()) && all)) move(toShow); else if (lead && !R.players[s.by]?.on) { R.byGone ||= now; if (now - R.byGone > 6000) move(toShow); } else R.byGone = 0;
    if (isBy() && R.hints) for (const x of R.hints) if (!x.done && now > s.start + (s.ends - s.start) * x.at) { x.done = true; net.set(`rooms/${R.id}/turns/${s.n}/hint/i${x.i}`, [...R.words[s.n].w][x.i]).catch(() => {}); }
  }
  if (s.ph === "show" && l < -late) move(nextTurn);
}
const shareRow = () => { if (R && isHost() && R.state && R.players[user.uid]) { clearTimeout(shareRow.t); const r = R; shareRow.t = setTimeout(() => R === r && net.set(`lobby/${r.id}`, lobbyRow(r)).catch((e) => console.error(e)), 250); } };
const row60 = () => shareRow();

async function start() {
  if (G.order(R.players).filter((p) => p.on).length < 2) return toast("至少要兩個人才能開始。");
  const r = R, p = `rooms/${r.id}`;
  if (xpRow()) {     // 會長主持：照設定欄的經驗值開場；上一場還在發的話先等它發完
    if (start.busy) return; start.busy = true;
    try { await making; if (R !== r) return; await host(r.id, r.set.title, xpForm().get()); } catch (e) { if (!e.show) console.error(e); return toast(e.show || "經驗值沒有設定成功，所以還沒開始。請檢查網路後再按一次。"); } finally { start.busy = false; }
    if (R !== r) return;
  }
  if (R.state.ph === "end") await again();
  await net.set(p + "/state", nextTurn({ ph: "wait", n: 0, total: R.set.total })).catch((e) => { console.error(e); toast("沒有開始成功，請再按一次。"); });
}
async function again() {
  const p = `rooms/${R.id}`; await net.update({ [p + "/turns"]: null, [p + "/ink"]: null, [p + "/secret"]: null, [p + "/proof"]: null, [p + "/state"]: { ph: "wait", n: 0 } });
}
/* 畫家選好題目：答案寫進只有畫家讀得到的地方，其他人只拿到字數和類別 */
async function choose(x) {
  if (R.chosen) return; R.chosen = true; const p = `rooms/${R.id}`, s = R.state, now = net.now(), n = s.n; R.words[n] = { w: x.w, c: x.c }; R.hints = R.set.hint ? G.hintPlan(x.w) : [];
  try { await net.update({ [`${p}/secret/${n}`]: { w: x.w, c: x.c, a: G.answers(x) }, [`${p}/turns/${n}/info`]: { mask: G.mask(x.w), cat: x.c, by: user.uid }, [`${p}/state`]: { ...s, ph: "draw", start: now, ends: now + R.set.secs * 1000 } }); }
  catch (e) { console.error(e); R.chosen = false; if (R?.state.ph === "pick") toast("沒有選成功，請再按一次。"); }
}

/* ---- 階段切換 ---- */
function phase(s) {
  const r = R, was = r.state, fresh = s.ph !== was.ph || s.n !== was.n; r.state = s; if (!fresh && r.drawn) return draw(); r.drawn = true; r.warn = 11;
  if (s.n !== was.n || !r.inkOf) {
    r.inkOf?.(); hand.stop(); board.reset(); mine = new Set(); r.opts = null; r.chosen = false; r.hints = null; $("gIn").value = "";
    let q = [], all = [];     // 一次收到很多筆（中途加入）時一起畫，比較快
    r.inkOf = s.n ? net.onAdd(`rooms/${r.id}/ink/${s.n}`, 0, (k, op) => { all.push(op); r.ink[s.n] = all; if (mine.has(k)) return; if (!q.length) setTimeout(() => { if (R === r && r.state.n === s.n) { if (q.length > 40) board.load(all.slice()); else q.forEach((o) => board.add(o)); } q = []; }, 0); q.push(op); }) : () => {};
    if (r.offs.ink === undefined) { r.offs.push(() => r.inkOf?.()); r.offs.ink = 1; }
  }
  if (s.ph === "pick" && was.ph === "end") { r.ev = null; r.xpBox = null; } keepEv(); if (s.ph === "end") finishXp();
  if (s.ph === "wait" && was.ph !== "wait") { r.turns = {}; r.words = {}; r.ink = {}; }
  if (s.ph === "pick") { r.used = Object.values(r.words).map((x) => x.w); if (isBy()) { offer(); SND.start(); } line("sys", `第 ${s.n} 題，輪到${r.players[s.by]?.name || "？"}作畫。`); }
  if (s.ph === "draw") { if (isBy() && !r.words[s.n]) net.get(`rooms/${r.id}/secret/${s.n}`).then((v) => { if (v) { r.words[s.n] = v; draw(); } }).catch(() => {}); if (!isBy()) { SND.start(); if (matchMedia("(pointer: fine)").matches) $("gIn").focus({ preventScroll: true }); } }
  if (["show", "end"].includes(s.ph)) reveal(s);
  if (s.ph === "end") SND.end();
  draw(); shareRow();
}
async function offer() {
  const r = R, n = r.state.n; for (let i = 1; i < n; i++) if (!r.words[i]) await net.get(`rooms/${r.id}/secret/${i}`).then((v) => { if (v) r.words[i] = v; }).catch(() => {});
  const own = await net.get(`rooms/${r.id}/own`).catch(() => null); if (R !== r || r.state.n !== n || r.state.ph !== "pick") return;
  r.opts = G.pickWords(r.set, G.openList(own), Object.values(r.words).map((x) => x.w)); draw();
}
async function reveal(s) {
  const r = R, all = s.ph === "end" ? Array.from({ length: s.n }, (_, i) => i + 1) : [s.n];
  for (const n of all) if (!r.words[n]) { const v = await net.get(`rooms/${r.id}/secret/${n}`).catch(() => null); if (v) r.words[n] = v; }
  if (s.ph === "end") for (const n of all) if (!r.ink[n]) r.ink[n] = Object.entries(await net.get(`rooms/${r.id}/ink/${n}`).catch(() => null) || {}).sort((a, b) => a[0] < b[0] ? -1 : 1).map((x) => x[1]);
  if (R !== r) return; if (s.ph === "show") { SND.show(); line("sys", r.words[s.n] ? `答案是「${r.words[s.n].w}」。` : "畫家沒有選題目，這題跳過。"); } draw();
}
function solved(was) {
  const n = R.state.n, a = was[n]?.ok || {}, b = R.turns[n]?.ok || {}; if (R.state.ph !== "draw") return;
  for (const u in b) if (!a[u]) { const nm = R.players[u]?.name || ""; line("ok", u === user.uid ? `你猜中了，得 ${G.turnScore(R.turns[n], "-")[u]} 分！` : `${nm}猜中了！`); scene.hop(u); if (u === user.uid || scene.men.size <= CROWD) scene.say(u, "猜中了！", "ok"); u === user.uid ? SND.ok() : SND.other(); }
}

/* ---- 聊天與猜題 ---- */
function line(cls, text, who) { const c = $("chat"), end = c.scrollHeight - c.scrollTop - c.clientHeight < 60; c.append(h("p", { className: cls }, who && h("b", {}, who), text)); while (c.children.length > 120) c.firstChild.remove(); if (end) c.scrollTop = c.scrollHeight; }
function heard(m) {
  const who = R.players[m.u]?.name || "已離開的人", s = R.state;
  if (m.k === "a" && s.ph === "draw" && !iGot() && !isBy()) return;     // 已猜中的人聊天，還在猜的人看不到
  line(m.k === "a" ? "aside" : "", m.t, who); if (m.at > R.t0) scene.say(m.u, m.t);
  if (m.k === "g" && s.ph === "draw" && isBy() && R.words[s.n] && m.at > (s.start || 0) && G.near(m.t, R.words[s.n].w)) net.set(`rooms/${R.id}/near/${m.u}`, TS).catch(() => {});
}
let sending = false;
$("guess").onsubmit = async (e) => {
  e.preventDefault(); const t = $("gIn").value.trim(); if (!t || sending || !R) return; const r = R, s = r.state, p = `rooms/${r.id}`, k = G.norm(t);
  if (s.ph === "draw" && isBy()) return; sending = true; $("gIn").value = "";
  try {
    if (s.ph === "draw" && !iGot() && k && await net.solve(r.id, s.n, user.uid, k)) return;
    const kind = R?.state.ph !== "draw" ? "s" : iGot() ? "a" : "g";
    await net.push(p + "/chat", { u: user.uid, t: t.slice(0, 60), k: kind, at: TS });
  } catch (x) { if (denied(x) && r.state.ph === "draw") toast("答案就藏在你這句話裡，只打答案就好。"); else { console.error(x); $("gIn").value = t; toast("沒有送出，請再試一次。"); } }
  finally { sending = false; }
};
const EMO = ["哈哈哈", "好像喔！", "看不懂…", "神作！", "？？？", "快一點", "拍拍手", "跳一下"];
const act = (u, e) => { if (e === "跳一下") scene.hop(u); else { scene.say(u, e, "emo"); if (e === "神作！" || e === "拍拍手") scene.hop(u); } };
let lastEmo = 0;
$("emos").append(...EMO.map((e) => h("button", { type: "button", onclick: () => { if (!R || Date.now() - lastEmo < 700) return; lastEmo = Date.now(); R.echo = e; act(user.uid, e); net.set(`rooms/${R.id}/fx/${user.uid}`, { e, at: TS }).catch(() => {}); } }, e)));

/* ---- 走路：開課前和下課後可以在教室裡走動（點地板、方向鍵或 WASD） ---- */
const roam = () => R && ["wait", "end"].includes(R.state.ph);
let sentPos = 0, posT = 0;
function walkTo(x, y) {
  const m = scene.men.get(user.uid); if (!m || !roam()) return; const v = { x: +x.toFixed(3), y: +y.toFixed(3) }; R.pos = { ...R.pos, [user.uid]: v }; men(); clearTimeout(posT);
  const r = R, go = () => { sentPos = Date.now(); if (R === r) net.set(`rooms/${r.id}/pos/${user.uid}`, r.pos[user.uid]).catch(() => {}); }; posT = setTimeout(go, Math.max(0, 260 + scene.men.size * 15 - (Date.now() - sentPos)));
}
$("stage").onclick = (e) => { if (!roam() || e.target.closest("#paper")) return; const b = $("stage").getBoundingClientRect(); walkTo(...scene.unspot((e.clientX - b.left) / b.width * scene.L.w, (e.clientY - b.top) / b.height * scene.L.h)); };
$("stage").onpointermove = (e) => { const b = $("stage").getBoundingClientRect(); scene.point((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); }; $("stage").onpointerleave = () => scene.point(null);
const held = new Set(), KEY = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r", ArrowUp: "u", w: "u", ArrowDown: "d", s: "d" }; let stepT = 0;
addEventListener("keydown", (e) => {
  const k = KEY[e.key] || KEY[e.key.toLowerCase?.()]; if (!R || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || dlg.open) return;
  if (e.key.toLowerCase() === "z" && drawing()) return hand.undo(); if (!roam()) return; if (e.key === " " && e.target === document.body) { e.preventDefault(); $("emos").lastChild.click(); }
  if (!k) return; e.preventDefault(); held.add(k); stepT ||= setInterval(step, 60); step();
});
addEventListener("keyup", (e) => { const k = KEY[e.key] || KEY[e.key.toLowerCase?.()]; if (k) held.delete(k); if (!held.size) { clearInterval(stepT); stepT = 0; } });
addEventListener("blur", () => { held.clear(); clearInterval(stepT); stepT = 0; });
function step() { const m = R && scene.men.get(user.uid); if (!m || !roam()) return; const v = 14; walkTo(...scene.unspot(m.x + (held.has("r") - held.has("l")) * v, m.y + (held.has("d") - held.has("u")) * v)); }

/* ---- 畫面 ---- */
function fit() { const tall = matchMedia("(max-width: 720px)").matches; scene.layout(tall ? "tall" : "wide"); const s = $("stage"), L = LAY[tall ? "tall" : "wide"], [x, y, w, hh] = L.board; s.className = "dg-stage " + (tall ? "tall" : "wide"); Object.assign($("paper").style, { left: x / L.w * 100 + "%", top: y / L.h * 100 + "%", width: w / L.w * 100 + "%", height: hh / L.h * 100 + "%" }); const b = s.getBoundingClientRect(); s.style.setProperty("--sw", b.width + "px"); s.style.setProperty("--sh", b.height + "px"); if (R) men(); }
new ResizeObserver(fit).observe($("stage")); addEventListener("resize", fit);
function men() {
  const s = R.state, sit = !roam(), ok = R.turns[s.n]?.ok || {}, list = G.order(R.players).filter((p) => p.on || !["wait"].includes(s.ph)).slice(0, G.SEATS), sum = G.scores(R.turns, s.log);
  scene.set(list.map((p, i) => ({ uid: p.uid, name: p.name, seat: i, on: p.on, pos: R.pos[p.uid], stage: sit && p.uid === s.by && s.ph !== "show", label: sit || s.ph === "end" ? `${p.name} ${sum[p.uid] || 0}` : p.name, cls: (p.uid === user.uid ? "me " : "") + (sit && ok[p.uid] ? "got " : "") + (sit && p.uid === s.by ? "by" : "") })), sit);
}
function clock() {
  const s = R.state, run = s.ph === "draw" || s.ph === "pick", l = Math.max(0, Math.ceil(left() / 1000)), all = s.ph === "draw" ? s.ends - s.start : G.PICK * 1000;
  $("rSec").textContent = run ? `${l} 秒` : ""; $("rSec").classList.toggle("hot", run && l <= 10); $("rBar").firstChild.style.transform = `scaleX(${run ? Math.max(0, Math.min(1, left() / all)) : 0})`;
  if (s.ph === "draw" && l <= 10 && l > 0 && l < R.warn) { R.warn = l; if (!iGot()) SND.tick(); }
}
function maskEl() {
  const s = R.state, t = R.turns[s.n]; if (!["draw", "show"].includes(s.ph) || !t?.info) return [];
  const know = s.ph === "show" || isBy() || iGot(), w = R.words[s.n]?.w; if (iGot() && !w && s.ph === "draw") return [h("span", {}, "你猜中了，看大家怎麼猜")];
  const cs = know && w ? [...w] : [...t.info.mask].map((c, i) => t.hint?.["i" + i] || c), n = [...t.info.mask].filter((c) => c === "○").length;
  return [h("small", {}, G.bankName(t.info.cat)), h("span", { className: "dg-cs", data: { "aria-label": know && w ? w : `${n} 個字` } }, cs.map((c) => h("i", { className: c === "○" ? "un" : "" }, c === "○" ? "" : c))), !know && h("small", {}, `${n} 個字`)];
}
/* 作畫參考圖：作畫時只放在畫家自己的畫具上方，公布答案後大家都看得到。別人的瀏覽器在公布前不會載入，也不知道檔名。 */
function refer() {
  const s = R.state, on = G.hasRef(R.set), mine = s.ph === "draw" && isBy(), x = on && (mine || s.ph === "show") ? R.words[s.n] : null, f = x && REF[x.c]?.[x.w];
  $("refNote").textContent = `作畫參考：${on ? "開" : "關"}`;
  if (!x || (!f && !mine)) return refBox.remove();
  const src = f ? new URL(`ref/${f}.webp`, import.meta.url).href : ""; if (f && refImg.src !== src) { refImg.hidden = false; refImg.src = src; }
  if (!f) refImg.hidden = true; refBox.classList.toggle("none", !f); refBox.lastChild.replaceChildren(...(GUILD_PICS.includes(f) ? ["圖：公會相簿"] : f ? [h("a", { href: "https://ff14.huijiwiki.com/", target: "_blank", rel: "noopener" }, "圖：FF14 灰機 wiki")] : ["這題沒有參考圖"]));
  const to = mine ? $("tools") : $("tip"); if (refBox.parentNode !== to) to.prepend(refBox);
}
function draw() {
  if (!R) return; const s = R.state, r = R; men(); clock();
  $("rTitle").textContent = r.set.title; $("rXp").replaceChildren(...(DEMO ? [] : [badge(r.ev || evOf(r.id))])); $("rTurn").textContent = s.n ? `第 ${s.n}／${s.total || r.set.total} 題` : ""; $("rMask").replaceChildren(...maskEl().filter(Boolean));
  const me = drawing() || (s.ph === "draw" && isBy()); $("tools").hidden = !me; $("guess").hidden = me; $("over").style.pointerEvents = me ? "auto" : "none";
  $("gIn").placeholder = s.ph !== "draw" ? "和大家聊天" : iGot() ? "猜中了，這裡的話只有猜中的人和畫家看得到" : "輸入你的答案"; $("paper").classList.toggle("mine", me);
  $("wordBtn").hidden = !isHost(); sheet(); answer(); rank(); works(); refer(); $("room").dataset.ph = me ? "mine" : s.ph;
}
/* 畫板上的說明紙：等人、選題、結算 */
let sheetKey = "";
function sheet() {
  const s = R.state, r = R, on = G.order(r.players).filter((p) => p.on), key = JSON.stringify([s.ph, s.n, on.length, r.host, r.set, r.opts, r.chosen, s.ph === "end" && [r.turns, Object.keys(r.words).length, !!r.xpBox], evOf(r.id)?.id, evOf(r.id)?.xp, user?.admin]); if (key === sheetKey) return; sheetKey = key;
  const box = $("sheet"), put = (...k) => { box.hidden = false; const f = () => box.replaceChildren(...k.filter(Boolean)); form ? form.keep(f) : f(); }, by = r.players[s.by]?.name || "";
  if (s.ph === "wait") return put(h("h2", {}, r.set.title), !DEMO && !xpRow() && badge(evOf(r.id)), h("p", {}, `每題 ${r.set.secs} 秒，共 ${r.set.total} 題`), h("p", { className: "dg-sm" }, `題庫：${G.bankNames(r.set)}。作畫參考：${G.hasRef(r.set) ? "開" : "關"}`), h("p", {}, on.length < 2 ? "再等一個人就能開始。按「邀請」把連結傳給大家。" : `${on.length} 個人到了。`), xpRow(),
    isHost() ? h("div", { className: "cal-bs" }, btn("開始上課", start, "main"), btn("改設定", async () => settings(r.set, await net.get(`rooms/${r.id}/own`)))) : h("p", { className: "dg-sm" }, `等${r.players[r.host]?.name || "房主"}按開始。`), h("p", { className: "dg-sm" }, "點地板或用方向鍵可以走動。"));
  if (s.ph === "pick") return isBy() ? put(h("h2", {}, "選一個來畫"), h("div", { className: "dg-opts" }, (r.opts || []).map((x) => h("button", { type: "button", disabled: r.chosen, onclick: () => choose(x) }, x.w, h("small", {}, G.bankName(x.c)))))) : put(h("h2", {}, `${by}正在選題目`), h("p", {}, "準備好你的靈感。"));
  if (s.ph === "end") {
    const l = G.ranking(r.players, G.scores(r.turns, s.log)).filter((p) => p.pts || p.on), best = G.bestTurns(r.turns, s.log);
    return put(h("h2", {}, l[0]?.pts ? `${some(l.filter((p) => p.rank === 1).map((p) => p.name), 3)}第一名！` : "下課了"), h("ol", { className: "dg-pod" }, l.slice(0, 5).map((p) => h("li", {}, h("i", {}, p.rank), h("b", {}, p.name), h("span", {}, `${p.pts} 分`)))), r.xpBox,
      best.length > 0 && h("p", { className: "dg-sm" }, "最受歡迎的畫：" + best.slice(0, 2).map((b) => `${r.players[b.by]?.name || "已離開的人"}的「${r.words[b.n]?.w || "？"}」（${b.like} 個讚）`).join("、")), xpRow(), isHost() ? h("div", { className: "cal-bs" }, btn("再來一場", start, "main"), btn("回到等候", () => again().catch(() => toast("沒有成功，請再按一次。")))) : h("p", { className: "dg-sm" }, "等房主開下一場，也可以往下看大家的作品。"));
  }
  box.hidden = true; box.replaceChildren();
}
const some = (l, n) => l.length > n + 1 ? `${l.slice(0, n).join("、")}…等 ${l.length} 人` : l.join("、");
function answer() {
  const s = R.state, r = R, box = $("ans"), t = r.turns[s.n], w = r.words[s.n]; box.hidden = !(s.ph === "show" && w); if (box.hidden) return;
  const pts = G.turnScore(t, s.by), got = Object.entries(t?.ok || {}).sort((a, b) => a[1] - b[1]).map(([u]) => `${r.players[u]?.name || "已離開的人"} +${pts[u]}`), like = t?.like || {}, n = Object.keys(like).length;
  box.replaceChildren(h("div", {}, h("b", {}, w.w), h("span", {}, got.length ? `${some(got, 6)}　畫家 +${pts[s.by] || 0}` : "這題沒有人猜中。")), isBy() ? h("span", {}, `${n} 個讚`) : h("button", { type: "button", className: "cal-b", disabled: !!like[user.uid], onclick: () => { net.set(`rooms/${r.id}/turns/${s.n}/like/${user.uid}`, true).catch(() => {}); } }, `讚 ${n || ""}`));
}
const all = h("ol", { className: "dg-rank dg-roll" });
function rank() {
  const s = R.state, r = R, ok = r.turns[s.n]?.ok || {}, live = s.ph === "draw", l = G.ranking(r.players, G.scores(r.turns, s.log)).filter((p) => p.on || p.pts);
  const row = (p) => h("li", { className: (p.on ? "" : "off ") + (p.uid === user.uid ? "me" : "") }, h("i", {}, p.rank), h("b", {}, p.name), h("small", {}, !p.on ? "離線" : s.by === p.uid && ["pick", "draw"].includes(s.ph) ? "作畫中" : live && ok[p.uid] ? "猜中" : p.uid === r.host ? "房主" : ""), h("span", {}, p.pts),
    isHost() && p.uid !== user.uid && h("button", { type: "button", className: "dg-kick", ariaLabel: `請${p.name}離開`, title: "請出教室", onclick: () => openDlg(`請${p.name}離開？`, h("p", {}, "他會被請出教室，而且這間教室不能再進來。"), h("div", { className: "cal-bs" }, btn("請他離開", () => { dlg.close(); net.update({ [`rooms/${r.id}/kicked/${p.uid}`]: true, [`rooms/${r.id}/players/${p.uid}`]: null }).catch(() => toast("沒有成功，請再試一次。")); }, "warn"), btn("取消", () => dlg.close()))) }, "×"));
  /* 人多時只列前幾名、畫家和自己，其他人在「全部名單」裡一次看完 */
  const many = l.length > CROWD, top = many ? l.filter((p, i) => i < 8 || p.uid === user.uid || p.uid === s.by) : l;
  $("rank").replaceChildren(...top.map(row)); $("allBtn").hidden = !many; $("allBtn").textContent = `全部名單（${l.length} 人）`; if (all.isConnected && dlg.open) all.replaceChildren(...l.map(row));
  $("allBtn").onclick = () => { openDlg("全部名單", all); dlg.classList.add("dg-all"); rank(); };
}
/* 作品集：結算後列出每一題的畫，可以存成圖片 */
let worksKey = "";
function works() {
  const s = R.state, r = R, ns = s.ph === "end" ? Array.from({ length: s.n || 0 }, (_, i) => i + 1).filter((n) => r.ink[n]?.length && r.words[n]) : [], key = ns.join() + JSON.stringify(ns.map((n) => r.turns[n]?.like)); if (key === worksKey) return; worksKey = key;
  $("works").replaceChildren(...(ns.length ? [h("h2", {}, "這堂課的作品"), h("div", { className: "dg-works" }, ns.map((n) => {
    const b = new Board(h("canvas", {})); b.load(r.ink[n]); const by = r.players[s.log[n - 1]]?.name || "已離開的人", w = r.words[n].w, k = Object.keys(r.turns[n]?.like || {}).length;
    b.cv.setAttribute("role", "img"); b.cv.setAttribute("aria-label", `${by}畫的${w}`);
    b.cv.onclick = () => { const big = h("canvas", { width: b.cv.width, height: b.cv.height, className: "dg-big" }); big.getContext("2d").drawImage(b.cv, 0, 0); openDlg(`${by}畫的「${w}」`, big, h("div", { className: "cal-bs" }, btn("存圖", () => save(b.cv, w, by), "main"))); };
    return h("figure", {}, b.cv, h("figcaption", {}, h("b", {}, w), h("span", {}, `${by}　${k} 個讚`), btn("存圖", () => save(b.cv, w, by))));
  }))] : []));
}
function save(cv, w, by) {
  const c = h("canvas", { width: cv.width, height: cv.height + 90 }), g = c.getContext("2d"); g.fillStyle = "#faf4e8"; g.fillRect(0, 0, c.width, c.height); g.drawImage(cv, 0, 0); g.fillStyle = "#2c2620"; g.font = "700 40px 'LXGW WenKai TC', serif"; g.textBaseline = "middle"; g.fillText(`${w}　${by} 畫`, 30, cv.height + 46); g.textAlign = "right"; g.font = "28px 'LXGW WenKai TC', serif"; g.fillText("幻想友人帳 你畫我猜", c.width - 30, cv.height + 46);
  c.toBlob((b) => { const a = h("a", { href: URL.createObjectURL(b), download: `你畫我猜_${w}_${by}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); });
}
/* 畫具 */
const COL = ["2c2620", "7a7a7a", "c4c4c4", "ffffff", "c0392b", "f07c3e", "f6c945", "fff3b0", "3f8f4f", "9fd36a", "2f7f86", "8fd8e0", "2f5fb3", "8db8f0", "6b3fa0", "c79be8", "d9568a", "f7b8cc", "7a4a26", "f2cfa8"], TOOL = [["l", "畫筆"], ["z", "橡皮擦"], ["f", "倒顏料"], ["i", "直線"], ["r", "方框"], ["e", "圓圈"]], WID = [3, 6, 12, 24];
(function () {
  const pick = (sel, v) => $("tools").querySelectorAll(sel).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === String(v)))), any = h("input", { type: "color", value: "#e0a030", title: "自己調色", ariaLabel: "自己調色", oninput: () => { tool.c = any.value.slice(1); pick("[data-c]", ""); if (tool.k === "z") use("l"); } });
  const use = (k) => { tool.k = k; pick("[data-t]", k); };
  const mk = (attr, v, p, f, ...kids) => { const b = h("button", { type: "button", onclick: f, ...p }, ...kids); b.dataset.v = v; b.dataset[attr] = ""; return b; };
  $("tools").append(h("div", { className: "dg-cols", role: "group", ariaLabel: "顏色" }, COL.map((c, i) => { const b = mk("c", c, { ariaLabel: `顏色 ${i + 1}` }, () => { tool.c = c; pick("[data-c]", c); if (tool.k === "z") use("l"); }); b.style.background = "#" + c; return b; }), any),
    h("div", { className: "dg-row" }, TOOL.map(([k, t]) => mk("t", k, {}, () => use(k), t))),
    h("div", { className: "dg-row" }, WID.map((w) => { const d = h("i", {}); d.style.width = d.style.height = Math.max(4, w * .9) + "px"; return mk("w", w, { ariaLabel: `粗細 ${w}`, className: "dg-w" }, () => { tool.w = w; pick("[data-w]", w); }, d); }), h("button", { type: "button", onclick: () => hand.undo() }, "復原"), h("button", { type: "button", onclick: () => hand.clear() }, "清空"), h("button", { type: "button", className: "dg-skip", onclick: () => move(toShow) }, "放棄這題")));
  tool.w = 6; pick("[data-c]", tool.c); pick("[data-t]", tool.k); pick("[data-w]", tool.w);
})();

/* ---- 開始 ---- */
$("demoNote").hidden = !DEMO; $("tryBtn").hidden = DEMO; drawLobby();
openNet().then((n) => {
  net = n; let tried = false;
  net.onUser((u, err) => {
    netErr = err || null; if (R && u?.uid === user?.uid) return; if (R) out(); user = u; watchHosted(); if (net.wait === null || u) { if (dlg.open && u && dlg.querySelector("h2")?.textContent === "等管理者放行") dlg.close(); }
    watchLobby(); drawLobby(); if (err && !err.gate) toast("連不上遊戲室，請稍後再試。");
    const id = want(); if (id && !tried && !err) { tried = true; u ? enter(id) : join(() => { const t = setInterval(() => { if (user) { clearInterval(t); enter(id); } }, 150); setTimeout(() => clearInterval(t), 8000); }); }
  });
}).catch((e) => { console.error(e); $("rooms").replaceChildren(h("p", { className: "dg-none" }, "連不上遊戲室，請檢查網路後重新整理。")); });
