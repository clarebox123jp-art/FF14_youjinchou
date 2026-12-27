/* 知識王排行榜：資料在 Firestore 的 quizScores（一人一期一筆，只留最高分；所有人可看，登記過的會員才能寫）。
   會員登記直接沿用 ../calendar/store.js（公會通行碼＋名字），在行事曆或投票專區登記過的裝置不用再登記。
   網址加 ?demo 是試玩版，資料只存在自己的瀏覽器。 */
import { openStore } from "../calendar/store.js";
import { checkName, waitText } from "../calendar/member.js";
import { growthDb, openEvents } from "../growth/data.js";
import { badge, resultBox } from "../growth/ui.js";
import { MEN } from "../battle/data/men.js";

const V = "https://www.gstatic.com/firebasejs/10.12.2/";
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null && k !== false)); return e; };
const btn = (text, onclick, className = "b") => h("button", { type: "button", className, onclick }, text);
const fmt = (n) => n.toLocaleString("en-US");
const day = (ms) => new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);

/* ---- 資料 ---- */
let user = null, ready = null;
const listeners = new Set();

async function open() {
  const cal = await openStore();
  const scores = cal.demo ? demoScores() : await fireScores();
  await new Promise((ok) => cal.onUser((u) => { user = u; ok(); listeners.forEach((f) => f()); }));
  return { ...scores, join: cal.join, wait: () => cal.wait };
}
const store = () => (ready ||= open().catch((e) => { ready = null; throw e; }));

async function fireScores() {
  const [A, F] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-firestore.js")]);
  const db = F.getFirestore(A.getApp("calendar")), ref = (id) => F.doc(db, "quizScores", id);
  return {
    async list(set) {
      const s = await F.getDocs(F.query(F.collection(db, "quizScores"), F.where("set", "==", set)));
      return s.docs.map((d) => ({ ...d.data(), id: d.id, at: d.data().at.toMillis() }));
    },
    save: (r) => F.setDoc(ref(`${r.set}_${user.uid}`), { ...r, uid: user.uid, name: user.name, at: F.serverTimestamp() }),
    remove: (id) => F.deleteDoc(ref(id))
  };
}

function demoScores() {
  const K = "yjcQuizDemo", d = 864e5, now = Date.now();
  let db = JSON.parse(localStorage.getItem(K) || "null") || [["p1", "小克瑞爾", 27480, 28, 14, 1], ["p1", "骸梅十穗", 25310, 26, 11, 2], ["p1", "狂月巴", 19875, 21, 7, 3], ["p2", "變色龍", 18260, 20, 9, 1]]
    .map(([set, name, score, ok, streak, ago]) => ({ id: set + "_" + name, set, uid: name, name, score, ok, streak, n: set === "p1" ? 30 : 25, at: now - ago * d }));
  const put = () => localStorage.setItem(K, JSON.stringify(db));
  return {
    list: async (set) => structuredClone(db.filter((r) => r.set === set)),
    async save(r) { const id = `${r.set}_${user.uid}`; db = db.filter((x) => x.id !== id); db.push({ ...r, id, uid: user.uid, name: user.name, at: Date.now() }); put(); },
    async remove(id) { db = db.filter((x) => x.id !== id); put(); }
  };
}

/* 排名：同名只留最高分（同一人用手機和電腦各玩一次時不會佔兩格）；同分同名次，先達成的排前面 */
export function ranking(rows) {
  const best = new Map();
  for (const r of rows) { const o = best.get(r.name); if (!o || r.score > o.score || (r.score === o.score && r.at < o.at)) best.set(r.name, r); }
  const list = [...best.values()].sort((a, b) => b.score - a.score || a.at - b.at);
  list.forEach((r, i) => { r.rank = i && list[i - 1].score === r.score ? list[i - 1].rank : i + 1; });
  return list;
}
const why = (e) => /permission/i.test(e?.code || "") ? "沒有存成功：你的登記可能已被移除，請重新登記後再試。" : "連不上排行榜，請檢查網路後再試一次。";

/* 前三名旁邊放會員自己的像素小人，做勝利動作（圖借修練場的；沒有小人的會員就不放） */
const cheer = (r) => { const m = r.rank <= 3 && MEN.find((x) => x[0] === r.name); if (!m) return null; const e = h("span", { className: "rk-man", ariaHidden: "true" }); e.style.backgroundImage = `url("../battle/men/${m[1]}_win.webp")`; return e; };

/* ---- 排行榜頁 ---- */
export function board(root, sets, current) {
  let set = current || sets[0].id, turn = 0;
  const tabs = h("div", { className: "rk-tabs" }), body = h("div", { className: "rk-body" });
  root.replaceChildren(tabs, body);
  async function draw() {
    const my = ++turn;
    tabs.replaceChildren(...sets.map((s) => { const b = btn(s.name, () => { set = s.id; draw(); }); b.setAttribute("aria-pressed", String(s.id === set)); return b; }));
    body.replaceChildren(h("p", { className: "rk-note" }, "讀取中…"));
    try {
      const db = await store(), list = ranking(await db.list(set));
      if (my !== turn) return;
      if (!list.length) return body.replaceChildren(h("p", { className: "rk-note" }, "這一期還沒有人上榜，第一名的位子正空著。"));
      body.replaceChildren(h("table", {},
        h("thead", {}, h("tr", {}, ...["名次", "會員", "分數", "答對", "日期"].map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", {}, ...list.map((r) => h("tr", { className: (r.rank <= 3 ? "top t" + r.rank : "") + (user && r.name === user.name ? " me" : "") },
          h("td", {}, h("i", {}, String(r.rank))), h("td", {}, cheer(r), r.name, user && (user.admin || r.uid === user.uid) && remove(db, r)),
          h("td", {}, fmt(r.score)), h("td", {}, `${r.ok}／${r.n}`), h("td", {}, day(r.at)))))));
    } catch (e) { if (my === turn) body.replaceChildren(h("p", { className: "rk-note" }, "讀不到排行榜，請檢查網路。"), btn("再試一次", draw)); }
  }
  function remove(db, r) {     // 本人可移除自己的紀錄，管理者可移除任何一筆；按兩次才會刪
    const b = btn("移除", async () => {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "確定移除？"; setTimeout(() => { delete b.dataset.sure; b.textContent = "移除"; }, 4000); return; }
      b.disabled = true;
      try { await db.remove(r.id); draw(); } catch (e) { b.disabled = false; b.textContent = "移除失敗"; }
    }, "rk-del");
    return b;
  }
  draw();
}

/* ---- 會長主辦場：只有會長開放的那段時間，答完這一期才有經驗值（在「會員成長」頁開場和發放） ---- */
const hostedSet = async (set) => (await openEvents()).find((e) => e.key === "quiz_" + set);
/* 首頁每一期的標示；進頁面時和回到首頁時更新 */
export async function marks(put) { const list = await openEvents(); put((set) => badge(list.find((e) => e.key === "quiz_" + set))); }

/* ---- 結算頁：留下排名 ---- */
export function finish(root, run, openBoard) {
  const msg = h("p", { className: "rk-msg", role: "status" }), xp = h("div", { className: "rk-xp" }), show = (...k) => root.replaceChildren(xp, ...k, msg), say = (t) => { msg.textContent = t; };
  const see = () => btn("看排行榜", openBoard);
  let db, busy = false, done = false;
  async function save() {
    if (busy) return; busy = true; say("儲存中…");
    try {
      const mine = (await db.list(run.set)).find((r) => r.uid === user.uid);
      if (!mine || run.score > mine.score) await db.save(run);
      const list = ranking(await db.list(run.set)), me = list.find((r) => r.name === user.name);
      done = true; show(see());
      say(mine && run.score <= mine.score ? `你在榜上的最高分是 ${fmt(mine.score)} 分，目前第 ${me.rank} 名，這次沒有超過。` : `已留下紀錄：第 ${me.rank} 名，${fmt(run.score)} 分，${day(Date.now())}。`);
    } catch (e) { say(why(e)); }
    busy = false;
  }
  let warned = "";
  const waiting = () => { show(...waitText(db.wait()).map((t) => h("p", {}, t)), btn("改用別的 ID 登記", form), see()); say("放行後會自動出現「留下排名」，請先不要關掉這一頁。"); };
  function form() {
    const code = h("input", { type: "text", autocomplete: "off", maxLength: 40, required: true }), name = h("input", { type: "text", maxLength: 24, required: true });
    try { name.value = localStorage.getItem("yjcCalName") || ""; } catch {}
    const go = h("button", { type: "submit", className: "b main" }, "登記並留下排名");
    const f = h("form", { className: "rk-form", onsubmit: async (e) => {
      e.preventDefault(); const n = name.value.trim(); if (!n || !code.value.trim()) return say("通行碼和名字都要填。");
      go.disabled = true; say("登記中…");
      const r = n !== warned && await checkName(n).catch(() => null);
      if (r) { warned = r.full ? "" : n; if (r.full) name.value = r.full; go.disabled = false; return say(r.text); }
      try { await db.join(code.value.trim(), n); try { localStorage.setItem("yjcCalName", n); } catch {} if (db.wait()) waiting(); else if (run.score) await save(); else { done = true; show(see()); say("登記好了。"); } }
      catch (x) { say(/permission/i.test(x?.code || "") ? "通行碼不正確，請再確認一次。" : "連不上，請檢查網路後再試一次。"); }
      go.disabled = false;
    } }, h("label", {}, "公會通行碼", code), h("label", {}, "角色名稱", name), go);
    show(h("p", {}, "公會會員登記後可以留下排名。這台裝置登記一次就好，行事曆和投票專區也通用。通行碼請問管理者。"), f);
  }
  function draw() {
    if (done || busy || !root.isConnected) return;
    if (user) { say(""); show(btn(`用「${user.name}」留下排名`, save, "b main"), see()); }
    else if (db.wait()) waiting();
    else show(btn("會員登記，留下排名", form, "b main"), see());
  }
  let ev = null;     // 這一場的會長主辦場。沒有登記的人登記後才領得到
  const claim = async () => { if (!ev || !user) return; const e = ev; ev = null; try { xp.replaceChildren(resultBox(await growthDb(() => user), user.name, e.id)); } catch (x) { console.error(x); xp.textContent = "經驗值簽到沒有成功，請告訴會長補發。"; } };
  show(see());
  const hosted = hostedSet(run.set).then((e) => { ev = e || null; xp.replaceChildren(badge(ev), ...(ev ? [h("p", {}, "登記過的會員會自動簽到，等會長發經驗值。")] : [])); return !!e; }, () => false);
  if (run.score) say("正在連線到排行榜…");
  hosted.then((on) => { if (on || run.score) store().then((s) => { db = s; listeners.add(claim); claim(); if (!run.score) { if (!user) draw(); return; } say(""); draw(); listeners.add(draw); }, () => say("連不上排行榜，這次的分數只存在這台裝置。")); });
}
