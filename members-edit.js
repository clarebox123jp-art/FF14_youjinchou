/* 會員自己編輯圖鑑：一句話、泡泡外框、照片和貼紙、外框底色背景、自我介紹、常玩職業、上線時間、遊戲取向、四招技能（members.html）
   ‧ 登記和裝置持有 ID 的規則沿用 calendar/member.js，行事曆、投票專區登記過的裝置不用再登記
   ‧ 資料在 Firestore：memberIntros/<完整 ID>（所有人可讀），每次修改另存一筆 memberIntroLog（只有管理者可讀）
   ‧ 自創技能要審核：送審的內容在 memberSkillReview/<完整 ID>（只有本人和管理者可讀），管理者通過後才寫進 memberIntros 的 skills。
     通過前個人頁和幻想副本挑戰用已通過的版本；沒有的話用套用的招式或職業招式（battle/class.js）
   ‧ 只有持有這個 ID 的裝置能改；換裝置在 calendar.html?gm 放行。locked 是 true 時只有管理者能改
   ‧ 欄位留空就顯示 members.html／members.js／後台原本的內容
   網址加 ?demo 是試玩版，資料只存在自己的瀏覽器。 */
import { openStore } from "./calendar/store.js";
import { waitText } from "./calendar/member.js";
import { GROUPS, MAX_JOBS, cleanJobs, firstJobs, jobIcon, jobName, jobNames } from "./members-jobs.js";
import { SHAPES, isShape, setShape, shapeName, shapeOf } from "./members-say.js";
import { BACKS, COLORS, FRAMES, backUrl, lookName, paintLook, readLook, writeLook } from "./members-look.js";
import { previewPage } from "./members-page.js";
import { applyLook } from "./members-apply.js";
import { MAX_PHOTOS, byOrder, cropPhoto, imagesOf, keepPicture, keyOf, loadPhotos, newKey, paintShown, picture, readPins, setPhotos, setPins, toUrl, writePins } from "./members-photos.js";
import { REASON, accepted, extras, reviewTools } from "./members-review.js";
import { EFFECT, NAME, OPEN, SLOTS, paintSkills, readSkills, skillText } from "./members-skills.js";
import { dragSwap } from "./members-sort.js";
import { GROUPS as STICKERS, MAX_SIZE, MAX_STICKERS, MIN_SIZE, freeSpot, placeSticker, readStickers, stickerIcon, stickerName, writeStickers } from "./members-stickers.js";

const V = "https://www.gstatic.com/firebasejs/10.12.2/";
const LINE = 30, INTRO = 120, TIME = 40, GOAL = 40;
const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k != null && k !== false)); return e; };
const btn = (text, onclick, className = "") => h("button", { type: "button", className: "me-b " + className, onclick }, text);
const clean = (s) => s.replace(/\s+/g, " ").trim();
const when = (ms) => new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(ms);
const fail = (text) => Object.assign(new Error(text), { show: text });
const denied = (e) => /permission/i.test(e?.code || "");

const sameLook = (a, b) => JSON.stringify(extras(a)) === JSON.stringify(extras(b));

/* ---------- 資料 ---------- */
let user = null, waited = false, ready = null, intros = new Map(), photos = new Map(), pending = 0, asking = 0, moves = null, kitView = null, member = null, asked = false;      // photos：會員上傳、已公開的照片；pending、asking：待審的照片張數、技能份數（管理者）；moves：battle/class.js，載入後才有；member：給轉職選單用的登入狀態；asked：登記完要接著開的是新造型申請，不是編輯

async function open() {
  const cal = await openStore(), db = cal.demo ? demoDb() : await fireDb();
  await new Promise((ok) => cal.onUser((u) => {
    if (u && waited) { dlg.close(); toast(`${u.name}，已經放行，可以編輯了。`); }
    user = u; waited = !!cal.wait; ok(); applyAll(); if (u) kitView?.syncKit(member);
    window.yjcSort?.allow("card", u?.admin ? db.saveOrder : null);
    if (u?.admin) db.queue().then((q) => { pending = q.length; marks(); }, () => {});
    if (u?.admin) db.asks().then((q) => { asking = q.length; marks(); }, () => {});
  }));
  return { cal, ...db };
}
const store = () => (ready ||= open().catch((e) => { ready = null; throw e; }));

async function fireDb() {
  const [A, F] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-firestore.js")]);
  const db = F.getFirestore(A.getApp("calendar"));
  member = { F, ref: (n, id) => F.doc(db, n, id), get user() { return user; } };
  return {
    ...reviewTools(F, db, () => user),      // 待審的技能和照片：asks、refuse、accept、queue、image、judge
    async get(name) { const s = await F.getDoc(F.doc(db, "memberIntros", name)); return s.exists() ? s.data() : null; },
    /* ask：要送審的技能；false＝撤回；沒給＝不動 */
    async put(name, d, ask) {
      const b = F.writeBatch(db), at = F.serverTimestamp(), wait = F.doc(db, "memberSkillReview", name);
      b.set(F.doc(db, "memberIntros", name), { ...d, at });
      b.set(F.doc(db, "memberIntroLog", `${name}_${d.rev}`), { name, line: d.line, intro: d.intro, ...extras(d), rev: d.rev, uid: user.uid, by: d.by, at });
      if (ask) b.set(wait, { skills: ask, state: "wait", reason: "", at }); else if (ask === false) b.delete(wait);
      await b.commit();
    },
    /* 送審中或被退回的技能 */
    async ask(name) { const s = await F.getDoc(F.doc(db, "memberSkillReview", name)); return s.exists() ? { name, ...s.data(), at: s.data().at.toMillis() } : null; },
    async log(name) {
      const s = await F.getDocs(F.query(F.collection(db, "memberIntroLog"), F.where("name", "==", name)));
      return s.docs.map((x) => ({ ...x.data(), at: x.data().at.toMillis() }));
    },
    saveOrder: (o) => F.setDoc(F.doc(db, "siteContent", "config-member-order"), { ...o, updated: Date.now() }),      // 會員列表的排列（members-sort.js）
    /* 照片：本人和管理者看得到全部狀態 */
    photos: async (name) => (await F.getDocs(F.query(F.collection(db, "memberPhotos"), F.where("name", "==", name)))).docs.map((x) => x.data()).sort((a, b) => a.slot - b.slot),
    async addPhoto({ name, slot, key, state }, blob) {
      const b = F.writeBatch(db), at = F.serverTimestamp(), id = `${name}_${slot}`;
      b.set(F.doc(db, "memberPhotos", id), { name, slot, key, state, reason: "", uid: user.uid, at });
      b.set(F.doc(db, "memberPhotoData", id), { name, key, type: blob.type, data: F.Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())), at });
      await b.commit();
    },
    async dropPhoto({ name, slot }) { const b = F.writeBatch(db), id = `${name}_${slot}`; b.delete(F.doc(db, "memberPhotos", id)); b.delete(F.doc(db, "memberPhotoData", id)); await b.commit(); }
  };
}
function demoDb() {
  const K = "yjcIntroDemo", tries = [], looks = {}, read = () => JSON.parse(localStorage.getItem(K) || '{"now":{},"log":[]}');
  return {
    get: async (name) => read().now[name] || null,
    async put(name, d, ask) { const s = read(); s.now[name] = d; s.log.push({ name, ...d, uid: user.uid, at: Date.now() }); s.ask ??= {}; if (ask) s.ask[name] = { name, skills: ask, state: "wait", reason: "", at: Date.now() }; else if (ask === false) delete s.ask[name]; localStorage.setItem(K, JSON.stringify(s)); },
    ask: async (name) => read().ask?.[name] || null, asks: async () => Object.values(read().ask || {}).filter((p) => p.state === "wait"),
    async refuse(p, reason) { const s = read(); Object.assign(s.ask[p.name], { state: "no", reason }); localStorage.setItem(K, JSON.stringify(s)); },
    async accept(p) { const s = read(), d = accepted(s.now[p.name], p, user.name); s.now[p.name] = d; delete s.ask[p.name]; localStorage.setItem(K, JSON.stringify(s)); return d; },
    log: async (name) => read().log.filter((r) => r.name === name),
    photos: async (name) => tries.filter((p) => p.name === name).sort((a, b) => a.slot - b.slot), queue: async () => tries.filter((p) => p.state === "wait"), image: async (p) => p.url,
    async addPhoto(p, blob) { tries.push({ ...p, reason: "", at: Date.now(), url: await toUrl(blob) }); },
    async dropPhoto(p) { tries.splice(tries.findIndex((x) => x.key === p.key), 1); },
    async judge(p, state, reason = "") { Object.assign(tries.find((x) => x.key === p.key), { state, reason }); },
    lookAsk: async (name) => looks[name] || null, async lookUndo(name) { delete looks[name]; },
    async lookSend(name, note, files) { looks[name] = { name, note, state: "wait", reason: "", at: Date.now(), urls: Object.fromEntries(await Promise.all(Object.entries(files).map(async ([k, b]) => [k, await toUrl(b)]))) }; }, lookImage: async (name, side) => looks[name].urls[side],
    saveOrder: async () => {}, all: () => Object.entries(read().now)
  };
}
/* REST 的欄位 → 一般物件（只有文字和清單，其他用不到） */
const plain = (v) => v?.mapValue ? Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, plain(x)])) : v?.arrayValue ? (v.arrayValue.values || []).map(plain) : v?.stringValue;
/* 顯示用的資料走 REST，不必等 Firebase 程式載入 */
async function loadAll() {
  if (new URLSearchParams(location.search).has("demo")) return new Map(demoDb().all());
  const host = window.CAL_EMU ? "http://127.0.0.1:8080" : "https://firestore.googleapis.com", out = new Map();
  let page = "";
  do {
    const r = await fetch(`${host}/v1/projects/ff14-youjinchou/databases/(default)/documents/memberIntros?pageSize=300${page && "&pageToken=" + encodeURIComponent(page)}`);
    if (!r.ok) break;
    const j = await r.json();
    for (const d of j.documents || []) out.set(decodeURIComponent(d.name.split("/").pop()), { line: "", intro: "", ...plain({ mapValue: d }) });
    page = j.nextPageToken || "";
  } while (page);
  return out;
}

/* ---------- 把內容套到卡片與名冊 ---------- */
const kept = new WeakMap();      // 卡片原本的內容，清空自訂內容時用來還原
const cards = () => [...document.querySelectorAll("article.member")].map((el) => ({ el, name: el.querySelector("h3")?.textContent.trim() })).filter((c) => c.name);
const roster = () => window.yjcRoster?.list || [];
const names = () => [...new Set([...cards().map((c) => c.name), ...roster().map((m) => m.name)])];
const descOf = (el) => el.querySelector(".info > p:not(.role):not(.joined)");

/* 標點後面可以換行 */
const broken = (s) => s.split(/(?<=[，。！？、～…,!?~ ])(?![，。！？、～…,!?~ ])/).flatMap((t, i) => i ? [h("wbr"), t] : [t]);
/* 標點和前一個字綁在一起，泡泡很窄時才不會單獨掉到下一行 */
function glue(span) {
  for (const t of [...span.childNodes].filter((n) => n.nodeType === 3))
    t.replaceWith(...t.data.split(/([^\s，。！？、～…!?~][，。！？、～…!?~]+)/).filter(Boolean).map((x) => /^[^，。！？、～…!?~][，。！？、～…!?~]+$/.test(x) ? h("span", { className: "me-glue" }, x) : x));
}
function applyCard({ el, name }, d = intros.get(name) || {}) {
  const say = el.querySelector(".say > span");
  if (!kept.has(el)) kept.set(el, { say: say ? [...say.childNodes].map((n) => n.cloneNode(true)) : [], desc: descOf(el)?.textContent || "", shape: say && shapeOf(say.parentElement) });
  const old = kept.get(el);
  if (say) {
    const shape = isShape(d.shape) ? d.shape : old.shape;
    say.replaceChildren(...(d.line ? broken(d.line) : old.say.map((n) => n.cloneNode(true))));
    glue(say);
    setShape(say.parentElement, shape);
    say.parentElement.classList.toggle("me-long", (d.line || shape !== old.shape ? say.textContent : "").length > 16);
  }
  let p = descOf(el);
  const text = d.intro || old.desc;
  if (!p && text) { p = h("p", { className: "me-intro" }); el.querySelector(".info").append(p); }
  if (p) { p.textContent = text; p.hidden = !text; }
  setPhotos(el, name, photos.get(name), d.hide, d.cover, d.order);
  setPins(el, readPins(d));
  paintLook(el, d.look);
  if (moves) el.dataset.cls = moves.classOf(name, d.jobs)?.id || "";      // 個人頁的小人照職業拿武器（members-fight.js）
  const pickAt = (tab) => moves.openPicker({ name, intro: d, member, onChange: applyAll, tab: typeof tab === "string" ? tab : undefined });
  paintSkills(el, d.skills, moves && { list: moves.movesOf(name, d), job: moves.classOf(name, d.jobs)?.n, icon: moves.skillIcon, role: moves.roleBox(name, d), change: user && (user.admin || user.name === name) && pickAt, kit: kitView && user?.name === name && kitView.kitBar({ name, intro: d, member, onChange: applyAll, open: () => pickAt("sets") }) });
  paintPlay(el, { ...playOf(name, d), intro: text, jobs: jobsOf(name, d) });
}
/* 個人頁的四個欄位：自我介紹在名字右邊，常玩職業、上線時間、遊戲取向在下面。會員沒改過的，用成員一覽表整理來的內容（members-roster.js） */
const LIKES = window.yjcRoster?.likes || [];
function playOf(name, d) {
  const m = roster().find((x) => x.name === name)?.sheet || {};
  return { time: d?.time || m.time || "", goal: d?.goal || m.goal || "", likes: d?.likes || m.likes || "" };
}
function paintPlay(el, { intro, jobs, time, likes, goal }) {
  const stars = [...likes].map((n, i) => +n ? h("span", { className: "mf-like" }, LIKES[i], h("b", { role: "img", ariaLabel: `${n} 顆星` }, "★".repeat(+n), h("i", {}, "★".repeat(5 - n)))) : null).filter(Boolean);
  const row = (title, ...v) => { const has = v.some((x) => x && (x.nodeType || String(x).length)); return [h("dt", {}, title), h("dd", { className: has ? "" : "mf-none" }, ...(has ? v.filter(Boolean) : ["還沒有填寫"]))]; };
  const dl = h("dl", { className: "mf" }, row("常玩職業", jobs.length > 0 && h("div", { className: "mf-jobs" }, jobs.map((id) => h("span", {}, jobIcon(id), jobName(id))))), row("上線時間", time), row("遊戲取向", stars.length > 0 && h("div", { className: "mf-likes" }, stars), goal && h("div", {}, `其他目標：${goal}`)));
  const old = el.querySelector(".info > .mf");
  old ? old.replaceWith(dl) : el.querySelector(".info").append(dl);
  let top = el.querySelector(".info > .id-row");
  if (!top) {
    top = h("div", { className: "id-row" }, h("div", { className: "id-name" }, el.querySelector(".info > h3"), el.querySelector(".info > .joined") || "", el.querySelector(".info > .role") || ""));
    el.querySelector(".info").prepend(top);
  }
  top.querySelector(".mf")?.remove(); top.append(h("dl", { className: "mf mf-about" }, row("自我介紹", intro)));
}
/* 沒有 jobs 欄＝還沒選過，用公會資料的職業；空的清單＝本人選擇不顯示 */
const jobsOf = (name, d) => d?.jobs ? cleanJobs(d.jobs) : firstJobs(name);
function applyRoster() {
  let changed = false;
  for (const m of roster()) {
    m.intro0 ??= m.intro || "";
    const v = intros.get(m.name)?.intro || m.intro0;
    if (v !== (m.intro || "")) { m.intro = v; changed = true; }
    m.sheet ??= { time: m.time || "", goal: m.goal || "", likes: m.like ? m.like.join("") : "" };
    const p = playOf(m.name, intros.get(m.name)), like = p.likes && [...p.likes].map(Number);
    if (p.time !== (m.time || "") || p.goal !== (m.goal || "") || String(like || "") !== String(m.like || "")) { Object.assign(m, { time: p.time, goal: p.goal, like: like || undefined }); changed = true; }
    const often = jobNames(cleanJobs(intros.get(m.name)?.jobs));
    if (often !== (m.often || "")) { m.often = often; changed = true; }
  }
  if (changed) window.yjcRoster.draw();
}
const original = (name) => {
  const c = cards().find((x) => x.name === name), o = c && kept.get(c.el);
  return { hasCard: !!c, shape: o?.shape || "talk", line: o ? o.say.map((n) => n.textContent).join("") : "", intro: o?.desc || roster().find((m) => m.name === name)?.intro0 || "" };
};
function marks() {               // 自己的卡片（管理者是全部卡片）才有編輯鈕
  for (const { el, name } of cards()) {
    const on = user && (user.admin || user.name === name), b = el.querySelector(".me-mark");
    if (on && !b) { const m = btn("✎ 編輯圖鑑", () => edit(name), "me-mark"); m.setAttribute("aria-label", `編輯 ${name} 的圖鑑`); el.querySelector(".info").append(m); }
    else if (!on && b) b.remove();
  }
  const q = document.getElementById("mePhotoQueue"), n = user?.admin ? pending : 0;
  if (user?.admin && !q) document.getElementById("memberEdit")?.append(h("button", { type: "button", id: "mePhotoQueue", className: "me-b", onclick: review }));
  else if (!user?.admin) q?.remove();
  const b = document.getElementById("mePhotoQueue"); if (b) b.textContent = `審核照片（${n} 張待審）`;
  const a = document.getElementById("meSkillQueue");
  if (user?.admin && !a) b.after(h("button", { type: "button", id: "meSkillQueue", className: "me-b", onclick: reviewSkills })); else if (!user?.admin) a?.remove();
  const c = document.getElementById("meSkillQueue"); if (c) c.textContent = `審核技能（${asking} 位待審）`;
}
const applyAll = () => { applyRoster(); cards().forEach((c) => applyCard(c)); marks(); };

/* ---------- 選職業的視窗（疊在編輯視窗上面） ---------- */
function pickJobs(now, done) {
  const box = h("dialog", { className: "me-dlg me-jobdlg" }), picked = [...now];
  const count = h("p", { className: "me-msg", role: "status" }), boxes = new Map();
  const up = () => {
    const full = picked.length >= MAX_JOBS;
    for (const [id, c] of boxes) { c.checked = picked.includes(id); c.disabled = full && !c.checked; }
    count.textContent = `已選 ${picked.length}／${MAX_JOBS}${full ? "，要換的話先取消一個。" : ""}`;
  };
  const option = (id) => {
    const c = h("input", { type: "checkbox", onchange: () => { c.checked ? picked.push(id) : picked.splice(picked.indexOf(id), 1); up(); } });
    boxes.set(id, c);
    return h("label", { className: "me-job" }, c, jobIcon(id), h("span", {}, jobName(id)));
  };
  const title = h("h2", { id: "meJobTitle" }, "常玩職業");
  box.setAttribute("aria-labelledby", "meJobTitle");
  box.append(h("div", { className: "me-box" },
    h("header", {}, title, btn("取消", () => box.close(), "me-x")),
    h("p", {}, `最多選 ${MAX_JOBS} 個，會照你勾選的順序顯示在個人頁的「常玩職業」。`),
    GROUPS.map((g) => h("fieldset", { className: "me-jobs-g" }, h("legend", {}, g.title), h("div", {}, g.jobs.map(option)))),
    h("div", { className: "me-jobbar" }, count, h("div", { className: "me-bs" },
      btn("全部取消", () => { picked.length = 0; up(); }), btn("選好了", () => { done(picked); box.close(); }, "main")))));
  box.addEventListener("close", () => box.remove());
  up(); document.body.append(box); box.showModal();
}
/* 編輯視窗裡的那一欄 */
function jobField(jobs) {
  const list = h("div", { className: "me-joblist" });
  const up = () => list.replaceChildren(...(jobs.length ? jobs.map((id) => h("span", {}, jobIcon(id), jobName(id))) : [h("small", {}, "還沒有選。")]));
  up();
  return {
    get value() { return jobs; },
    el: h("div", { className: "me-f" }, h("span", {}, "常玩職業"), list, btn("選擇職業", () => pickJobs(jobs, (v) => { jobs = [...v]; up(); })),
      h("small", {}, `最多 ${MAX_JOBS} 個，圖示和名稱顯示在個人頁。`))
  };
}

/* 對話泡泡的外框：上面是目前的樣子，下面點小圖挑選 */
function shapeField(now, line) {
  const text = h("span"), say = h("div", { className: "say say-talk" }, text);
  const up = () => { text.replaceChildren(...broken(clean(line.value) || "……")); glue(text); setShape(say, now); say.classList.toggle("me-long", text.textContent.length > 16); };
  const list = SHAPES.map(([id, name]) => {
    const mini = h("div", { className: "say say-talk" }, h("span", {}, name));
    setShape(mini, id);
    return h("label", { className: "me-shape" }, h("input", { type: "radio", name: "meShape", value: id, checked: id === now, onchange: () => { now = id; up(); } }), mini);
  });
  line.addEventListener("input", up); up();
  return {
    get value() { return now; },
    el: h("fieldset", { className: "me-f me-shapes" }, h("legend", {}, "對話泡泡外框"),
      h("div", { className: "me-bubble me-try", ariaHidden: "true" }, say), h("div", { className: "me-bubble me-shapelist" }, list))
  };
}

/* 照片和貼紙：上面選照片，拖曳可以交換順序，第一張是代表照。每張照片各有自己的貼紙。在照片上拖曳；拉控制點或用兩指可以旋轉、縮放，也可以用方向鍵、滑桿和按鈕微調 */
const STICKER = 56;                // 編輯視窗裡 100% 的邊長，和 members-edit.css 的 .stk 相同
function photoField(name, cur, db, mine) {
  const sets = Object.fromEntries(Object.entries(readPins(cur)).map(([k, v]) => [k, readStickers(v)])), hide = new Set(cur?.hide || []), all = [];
  let order = cur?.order || cur?.cover || "";                    // 排好的代號，用逗號隔開
  const el = cards().find((c) => c.name === name).el;
  let own = mine, on = null;                                    // own：這位會員上傳的照片（含審核中、退回）；on：正在看的照片
  const plain = () => [...imagesOf(el).filter((im) => !im.yjcPhoto).sort((a, b) => (a.yjcAt || 0) - (b.yjcAt || 0)).map((im) => ({ key: keyOf(im), src: im.src })), ...own.map((p) => ({ ...p, up: true }))];      // 沒排過的順序
  const shots = () => { const sort = byOrder(order); return plain().sort((a, b) => counts(b) - counts(a) || sort(a.key, b.key)); };      // 不顯示、沒通過的放後面
  const shownNow = (p) => (!p.up || p.state === "ok") && !hide.has(p.key), front = () => shots().find(shownNow)?.key;   // 代表照：大家看得到的第一張
  const counts = (p) => p.state !== "no" && !hide.has(p.key), used = () => shots().filter(counts).length;
  /* 兩張對調 */
  function trade(a, b) {
    const keys = shots().map((p) => p.key), i = keys.indexOf(a), j = keys.indexOf(b), was = front();
    if (i < 0 || j < 0 || i === j) return;
    [keys[i], keys[j]] = [keys[j], keys[i]]; order = keys.join(","); draw();
    say(front() !== was ? "代表照換好了，按最下面的「儲存」才會公開。" : "順序換好了，按最下面的「儲存」才會公開。", false);
  }
  const strip = h("div", { className: "me-strip" }), about = h("div", { className: "me-photo" }), msg = message(), pic = h("img", { alt: "", draggable: false });
  const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: () => { const f = file.files[0]; file.value = ""; if (f) upload(f); } });
  const grip = h("div", { className: "me-grip", hidden: true, ariaHidden: "true" }, "⟳"), layer = h("div", { className: "me-stage" }, grip);
  const note = h("small", { role: "status" }), tools = h("div", { className: "me-bs me-tools" }), sliders = h("div", { className: "me-sliders" });
  const board = h("div", { className: "me-board" }, pic, layer, h("div", { className: "me-keepout" }, "泡泡的位置"));
  const limit = (n, a = 0, z = 99) => Math.min(z, Math.max(a, Math.round(n)));
  const area = () => ({ w: layer.clientWidth, h: layer.clientHeight });
  let now = null, act = null, corner = 0, sync = () => {};

  /* 中心點（像素）和存檔用的 0～99 互換 */
  const center = (s) => { const { w, h: t } = area(); return { x: w * s.x / 99, y: t * s.y / 99 }; };
  function set(s, c, turn = s.turn, size = s.size) {
    s.turn = ((Math.round(turn) % 360) + 360) % 360; s.size = limit(size, MIN_SIZE, MAX_SIZE);
    const { w, h: t } = area();
    s.x = limit(c.x / w * 99); s.y = limit(c.y / t * 99);      // 中心點留在照片裡：可以超出邊框，不會整張離開
    placeSticker(s.el, s); if (s === now) { hold(); sync(); }
  }
  /* 控制點放在貼紙四個角裡離照片中央最近的一個，才不會被切掉 */
  function hold() {
    grip.hidden = !now; if (!now) return;
    const c = center(now), { w, h: t } = area(), r = now.size / 100 * STICKER * Math.SQRT1_2 + 6;
    const spots = [45, 135, 225, 315].map((d) => { const a = (d + now.turn) * Math.PI / 180; return [c.x + Math.cos(a) * r, c.y + Math.sin(a) * r]; });
    const far = (p) => Math.hypot(p[0] - w / 2, p[1] - t / 2);
    if (act?.kind !== "grip") corner = spots.reduce((m, p, i) => far(p) < far(spots[m]) ? i : m, 0);      // 正在拉的時候不換角
    const [x, y] = spots[corner];
    grip.style.left = x + "px"; grip.style.top = y + "px";
  }
  const choose = (s) => { if (s === now) return; now = s; for (const t of all) t.el.classList.toggle("on", t === s); layer.classList.toggle("live", !!s); hold(); panel(); };
  const nudge = (s, key) => {
    const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[key];
    if (d) { s.x = limit(s.x + d[0]); s.y = limit(s.y + d[1]); placeSticker(s.el, s); hold(); }
    return !!d;
  };

  /* 滑鼠與觸控：一指拖曳、拉控制點，或兩指旋轉縮放 */
  const fingers = new Map();
  const at = (e) => { const b = layer.getBoundingClientRect(), k = window.pageZoom || 1; return { x: (e.clientX - b.left) / k, y: (e.clientY - b.top) / k }; };
  const from = (a, b) => ({ d: Math.max(8, Math.hypot(b.x - a.x, b.y - a.y)), a: Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const snap = (turn) => { const near = Math.round(turn / 90) * 90; return Math.abs(turn - near) < 5 ? near : turn; };
  layer.onpointerdown = (e) => {
    if (e.button || fingers.size > 1) return;
    const p = at(e), s = all.find((x) => x.el.contains(e.target));
    if (!fingers.size && s) { s.el.focus({ preventScroll: true }); choose(s); }
    fingers.set(e.pointerId, p); layer.setPointerCapture(e.pointerId);
    if (!now) return;
    const base = { c: center(now), turn: now.turn, size: now.size };
    if (fingers.size === 2) act = { ...base, kind: "two", start: from(...fingers.values()) };
    else if (e.target === grip) act = { ...base, kind: "grip", start: from(base.c, p) };
    else act = s ? { ...base, kind: "drag", start: p } : { kind: "tap" };
  };
  layer.onpointermove = (e) => {
    if (!fingers.has(e.pointerId)) return;
    const p = at(e); fingers.set(e.pointerId, p);
    if (!now || !act) return;
    if (act.kind === "drag") set(now, { x: act.c.x + p.x - act.start.x, y: act.c.y + p.y - act.start.y });
    if (act.kind === "grip") { const v = from(act.c, p); set(now, act.c, snap(act.turn + v.a - act.start.a), act.size * v.d / act.start.d); }
    if (act.kind === "two" && fingers.size === 2) { const v = from(...fingers.values()); set(now, { x: act.c.x + v.x - act.start.x, y: act.c.y + v.y - act.start.y }, snap(act.turn + v.a - act.start.a), act.size * v.d / act.start.d); }
  };
  layer.onpointerup = layer.onpointercancel = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    if (act?.kind === "tap" && e.type === "pointerup") choose(null);      // 點照片空白處就取消選取
    act = null; hold();
  };

  const label = (s) => s.el.setAttribute("aria-label", `${stickerName(s.id)}，用方向鍵移動`);
  function add(s) {
    const e = s.el = h("button", { type: "button", className: "me-drag" }, stickerIcon(s.id));
    e.onfocus = () => choose(s);
    e.onkeydown = (k) => { if (nudge(s, k.key)) k.preventDefault(); else if (k.key === "Delete") drop(s); };
    label(s); placeSticker(e, s); grip.before(e);
  }
  function drop(s) { all.splice(all.indexOf(s), 1); s.el.remove(); choose(null); tools.querySelector("button")?.focus(); }
  function swap(s) { pickSticker(s.id, (id) => { s.id = id; s.el.replaceChildren(stickerIcon(id)); label(s); s.el.focus(); }); }
  function slider(text, min, max, get, put, unit) {
    const out = h("output"), input = h("input", { type: "range", min, max, oninput: () => put(+input.value) });
    return { el: h("label", {}, h("span", {}, text, out), input), up: () => { input.value = get(); out.textContent = `${get()}${unit}`; } };
  }
  function panel() {
    const arrow = (text, name, key) => { const b = btn(text, () => nudge(now, key), "me-arrow"); b.setAttribute("aria-label", name); return b; };
    const plus = btn("＋ 加貼紙", () => pickSticker("", (id) => { const [x, y] = freeSpot(all), s = { x, y, turn: 0, size: 100, id }; all.push(s); add(s); s.el.focus(); }));
    plus.disabled = all.length >= MAX_STICKERS;
    tools.replaceChildren(plus, ...(now ? [btn("換一張", () => swap(now)), btn("拿掉", () => drop(now)), h("span", { className: "me-arrows" }, arrow("←", "往左", "ArrowLeft"), arrow("↑", "往上", "ArrowUp"), arrow("↓", "往下", "ArrowDown"), arrow("→", "往右", "ArrowRight"))] : []));
    const rows = now ? [slider("角度", -180, 180, () => now.turn > 180 ? now.turn - 360 : now.turn, (v) => set(now, center(now), v), "°"), slider("大小", MIN_SIZE, MAX_SIZE, () => now.size, (v) => set(now, center(now), now.turn, v), "%")] : [];
    sliders.replaceChildren(...rows.map((r) => r.el), ...(now ? [btn("還原角度和大小", () => set(now, center(now), 0, 100))] : []));
    sync = () => rows.forEach((r) => r.up()); sync();
    note.textContent = `已貼 ${all.length}／${MAX_STICKERS}。${!all.length ? "" : now ? "拖曳貼紙換位置，可以超出照片邊框；拉圓形控制點，或用兩指，可以旋轉和縮放。" : "點一下貼紙就能移動、旋轉和縮放。"}`;
  }

  /* 換照片：目前這張的貼紙先收好，再擺上另一張的 */
  const stash = () => { sets[on?.key || "none"] = all.map((s) => ({ ...s })); };
  const srcOf = async (p) => p.src || (p.state === "ok" ? picture(name, p) : db.image(p).then((url) => { keepPicture(p.key, url); return url; }));
  function look(p) {
    if (on !== null || all.length) stash();
    choose(null); all.splice(0).forEach((s) => s.el.remove());
    on = p; pic.removeAttribute("src"); pic.hidden = !p;
    if (p) srcOf(p).then((url) => { if (on === p) pic.src = url; }, () => {});
    for (const s of sets[p?.key || "none"] || []) { const x = { ...s }; all.push(x); add(x); }
    panel(); draw();
  }
  const STATE = { wait: "審核中", no: "沒有通過", ok: "你上傳的" };
  function draw() {
    const list = shots(), n = used();
    strip.replaceChildren(...list.map((p, i) => {
      const im = h("img", { alt: "", loading: "lazy" }), b = h("button", { type: "button", className: `me-shot ${counts(p) ? "" : "off"} ${p.key === front() ? "first" : ""}`, onclick: () => look(p) }, im, h("span", {}, p.key === front() ? "★ 代表照" : hide.has(p.key) ? "不顯示" : p.up ? STATE[p.state] : `照片 ${i + 1}`));
      srcOf(p).then((url) => { im.src = url; }, () => {});
      b.dataset.shot = p.key; b.setAttribute("aria-pressed", p.key === on?.key); b.setAttribute("aria-label", `第 ${i + 1} 張照片，${b.textContent}`);
      return b;
    }), ...(n < MAX_PHOTOS && own.filter((p) => p.state !== "no").length < MAX_PHOTOS ? [h("button", { type: "button", className: "me-shot me-plus", onclick: () => file.click() }, h("b", {}, "＋"), h("span", {}, "加照片"))] : []));
    const p = on, left = list.filter((x) => counts(x) && x.state !== "wait").length;
    about.replaceChildren(...[
      p?.state === "wait" && h("p", {}, `這張正在等管理者審核，通過後大家才看得到${list[0].key === p.key && front() ? "，並且會變成代表照" : ""}。可以先把貼紙貼好。`),
      p?.state === "no" && h("p", {}, `這張沒有通過${p.reason ? `：${p.reason}` : ""}。刪除後可以換一張再送。`),
      p && h("div", { className: "me-bs" },
        shownNow(p) && p.key !== front() && btn("設為代表照", () => trade(p.key, list[0].key)),
        counts(p) && prev(p) && btn("往前移", () => { trade(p.key, prev(p)); again("往前移"); }), counts(p) && after(p) && btn("往後移", () => { trade(p.key, after(p)); again("往後移"); }),
        p.state !== "wait" && p.state !== "no" && (hide.has(p.key)
          ? btn("恢復顯示這張", () => { if (used() >= MAX_PHOTOS) return say(`最多顯示 ${MAX_PHOTOS} 張，先收起或刪除一張。`); hide.delete(p.key); draw(); })
          : left > 1 && btn("不要顯示這張", () => { hide.add(p.key); draw(); })),
        p.up && user.admin && p.state === "wait" && btn("通過", (e) => run(e, () => db.judge(p, "ok"), "已經公開。"), "main"),
        p.up && sure("刪除這張照片", () => db.dropPhoto(p)))].filter(Boolean));
    count.textContent = `${n}／${MAX_PHOTOS} 張`;
  }
  const near = (p, d) => { const l = shots().filter(counts), q = l[l.findIndex((x) => x.key === p.key) + d]; return q?.key; }, prev = (p) => near(p, -1), after = (p) => near(p, 1);
  const again = (text) => ([...about.querySelectorAll("button")].find((b) => b.textContent === text) || about.querySelector("button"))?.focus();      // 用鍵盤連續移動時，焦點留在同一個按鈕
  dragSwap(strip, { item: ".me-shot[data-shot]", can: (b) => !b.classList.contains("off"), done: (a, b) => trade(a.dataset.shot, b.dataset.shot) });
  const count = h("small"), say = (text, bad = true) => { msg.textContent = text; msg.classList.toggle("bad", bad); };
  function sure(text, job) {             // 按兩次才刪除
    const b = btn(text, (e) => { if (b.dataset.sure) return run(e, job, "已經刪除。"); b.dataset.sure = "1"; b.textContent = "確定刪除？再按一次"; setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 5000); });
    return b;
  }
  async function reload(key) {
    own = await db.photos(name); photos.set(name, own.filter((p) => p.state === "ok")); applyAll();
    const list = shots(); look(list.find((p) => p.key === key) || list[0] || null);
    el.dispatchEvent(new Event("yjc-edit"));
  }
  const run = (e, job, text) => work(e.currentTarget, msg, async () => { await job(); await reload(on?.key); say(text, false); });
  async function upload(f) {
    say("", false);
    let blob; try { blob = await cropPhoto(f); } catch { return say("這個檔案打不開，請改用 JPG、PNG 或 WebP 照片。"); }
    if (!blob) return;
    say("上傳中…", false);
    try {
      const taken = own.filter((p) => p.state !== "no").map((p) => p.slot), slot = [1, 2, 3, 4, 5].find((n) => !own.some((p) => p.slot === n)) || [1, 2, 3, 4, 5].find((n) => !taken.includes(n));
      const p = { name, slot, key: newKey(), state: user.admin ? "ok" : "wait" };
      await db.addPhoto(p, blob); keepPicture(p.key, await toUrl(blob)); await reload(p.key);
      say(user.admin ? "照片已經公開。" : "照片已送出，等管理者審核通過就會公開。", false);
    } catch (x) { say(denied(x) ? "沒有上傳成功：這台裝置沒有修改權限，請聯絡管理者。" : "沒有上傳成功，請檢查網路後再試一次。"); }
  }
  { const list = shots(); look(list.find((p) => p.key === front()) || list[0] || null); }
  return {
    get photo() { return on?.key; },
    get value() {
      stash();
      const keys = new Set([...shots().map((p) => p.key), "main", "none"]), keep = Object.fromEntries(Object.entries(sets).filter(([k, v]) => keys.has(k) && v.length).map(([k, v]) => [k, writeStickers(v)]));
      if (keep.none && !keep.main) keep.main = keep.none; delete keep.none;
      const seen = shots().filter(counts).map((p) => p.key).join(), moved = seen !== plain().filter(counts).map((p) => p.key).join();      // 和原本的順序一樣就不用存
      return { ...writePins(keep), hide: [...hide].filter((k) => keys.has(k)), order: moved ? shots().map((p) => p.key).join() : "", cover: moved ? front() || "" : "" };
    },
    el: h("div", { className: "me-f" }, h("span", {}, "照片和貼紙", count), strip, file, about, msg, h("div", { className: "me-room" }, board), note, tools, sliders,
      h("small", {}, `拖曳照片到另一張上面就會交換順序（手機先按住再拖）。第一張是代表照，會用在會員列表、個人頁的第一張；副本爆發的特寫也用它，看不清楚眼睛或自己上傳的照片會改用後面的照片。每張照片可以貼不同的貼紙。每人最多 ${MAX_PHOTOS} 張，審核中的也算；不顯示的不算。自己上傳的照片要等管理者審核通過，大家才看得到。上傳前請先裁掉遊戲介面、別人的名字和聊天內容。`))
  };
}
function pickSticker(now, done) {
  const box = h("dialog", { className: "me-dlg me-stkdlg" }), title = h("h2", { id: "meStkTitle" }, now ? "換一張貼紙" : "挑一張貼紙");
  const use = (v) => { box.close(); done(v); };
  box.setAttribute("aria-labelledby", "meStkTitle");
  box.append(h("div", { className: "me-box" },
    h("header", {}, title, h("div", { className: "me-bs" }, btn("取消", () => box.close(), "me-x"))),
    STICKERS.map((g) => h("section", {}, h("h3", {}, g.title), h("div", { className: "me-stks" }, g.items.map((s) => {
      const b = h("button", { type: "button", onclick: () => use(s.id) }, stickerIcon(s.id), h("span", {}, s.name));
      b.setAttribute("aria-pressed", s.id === now);
      return b;
    }))))));
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  box.addEventListener("close", () => box.remove());
  document.body.append(box); box.showModal();
}

/* 整張卡片的外框、底色、背景：旁邊是卡片的預覽，編輯視窗裡改的其他內容也會一起顯示 */
function lookField(name, list) {
  const look = readLook(list), source = cards().find((c) => c.name === name).el, card = h("div", { className: "member" }, [...source.cloneNode(true).childNodes]);
  card.querySelectorAll(".me-mark, .admin-actions").forEach((x) => x.remove());
  card.querySelectorAll("[tabindex]").forEach((x) => x.removeAttribute("tabindex"));
  kept.set(card, kept.get(source));
  const small = h("div", { className: "mp-view" }, card);
  const ups = [], group = (kind, title, none, items, sample) => {
    const now = h("b"), radio = (id, text) => h("label", { className: "me-shape me-look" }, h("input", { type: "radio", name: `meLook-${kind}`, value: id, checked: (look[kind] || "") === id, onchange: () => { look[kind] = id; up(); } }), sample(id), h("span", {}, text));
    const all = [radio("", none), ...items.map(([id, text]) => radio(id, text))], up = () => { now.textContent = items.find(([id]) => id === look[kind])?.[1] || none; };
    up(); ups.push(() => { look[kind] = ""; all[0].querySelector("input").checked = true; up(); });
    return h("details", {}, h("summary", {}, `${title}（${items.length} 種）`, now), h("div", { className: "me-looks", role: "radiogroup", ariaLabel: title }, all));
  };
  const swatch = (color) => { const e = h("i"); if (color) e.style.background = color; return e; };
  return {
    get value() { return writeLook(look); },
    preview(d) {
      applyCard({ el: card, name }, d);
      const pics = card.querySelector(":scope > .pics");      // 預覽停在正在貼貼紙的那張照片
      if (pics && d.photo) { imagesOf(card).forEach((im) => im.classList.toggle("on", keyOf(im) === d.photo)); paintShown(card); }
    },
    el: h("div", { className: "me-f" }, h("span", {}, "個人頁的外框、底色、背景"), h("div", { className: "me-lookbox" },
      h("div", { className: "me-card", ariaHidden: "true", inert: true }, small),
      h("div", { className: "me-bs" }, btn("看大頁預覽", () => previewPage(card, small))),
      h("div", {},
        group("frame", "外框", "原本的細框", FRAMES, (id) => { const e = swatch(); if (id) { const f = h("i", { className: "look-frame" }); f.dataset.frame = id; e.append(f); } return e; }),
        group("color", "底色", "原本的底色", COLORS, (id) => swatch(COLORS.find(([x]) => x === id)?.[2])),
        group("bg", "背景", "沒有背景", BACKS, (id) => id ? h("img", { loading: "lazy", src: backUrl(id), alt: "" }) : swatch()),
        btn("外框、底色、背景都還原", () => ups.forEach((f) => f())),
        h("small", {}, "用在點開後的個人頁，不會蓋到照片。深色底會自動換成淺色字。"))))
  };
}

/* 上線時間和遊戲取向：和成員一覽表的欄位相同 */
function playField(name, cur) {
  const base = playOf(name, {}), now = playOf(name, cur), stars = [...(now.likes || "00000000")].map(Number);
  const time = h("input", { type: "text", autocomplete: "off", value: now.time }), goal = h("input", { type: "text", autocomplete: "off", value: now.goal });
  const row = (title, i) => {
    const bs = [1, 2, 3, 4, 5].map((n) => { const b = h("button", { type: "button", onclick: () => { stars[i] = stars[i] === n ? 0 : n; up(); } }, "★"); b.setAttribute("aria-label", `${title} ${n} 顆星`); return b; });
    const up = () => bs.forEach((b, k) => { b.classList.toggle("on", k < stars[i]); b.setAttribute("aria-pressed", k + 1 === stars[i]); });
    up(); return h("div", { className: "me-stars", role: "group", ariaLabel: title }, h("span", {}, title), h("div", {}, bs));
  };
  return {
    get value() {
      const t = clean(time.value), g = clean(goal.value), l = stars.join("");
      return { time: t !== base.time ? t : "", goal: g !== base.goal ? g : "", likes: l !== (base.likes || "00000000") ? l : "" };
    },
    el: [counted("上線時間", time, TIME, "例如「平日 20:00–24:00、假日全天」。留空會恢復成員一覽表的內容。"),
      h("div", { className: "me-f" }, h("span", {}, "遊戲取向"), h("small", {}, "喜歡的程度，點星星選擇，再點一次同一顆就取消。"), h("div", { className: "me-starlist" }, LIKES.map(row))),
      counted("其他遊戲目標", goal, GOAL)]
  };
}

/* 四招技能：名稱和效果，都可以留空。have：已經公開的；ask：送審中或被退回的，有的話先顯示這一份 */
function skillField(have, ask) {
  have = readSkills(have);
  const asked = readSkills(ask?.skills), old = { ...have, ...asked }, same = (a, b) => a?.name === b?.name && a?.effect === b?.effect, rows = SLOTS.map(([id, kind, icon]) => {
    const title = id === "active1" ? "主動 1" : id === "active2" ? "主動 2" : kind;
    const name = h("input", { type: "text", autocomplete: "off", value: old[id]?.name || "" }), effect = h("textarea", { rows: 2, value: old[id]?.effect || "" });
    return { id, title, name, effect, el: h("fieldset", { className: `me-skill me-skill-${id}` }, h("legend", {}, `${icon} ${title}`), asked[id] && h("p", { className: `me-state ${ask.state === "no" ? "no" : ""}` }, ask.state === "no" ? "沒有通過" : "審核中，只有你和管理者看得到"), counted("名稱", name, NAME), counted("效果", effect, EFFECT)) };
  });
  const show = h("div", { className: "member me-skillcard", ariaHidden: "true" }, h("div", { className: "info" }));
  const read = () => Object.fromEntries(rows.map((r) => [r.id, { name: clean(r.name.value), effect: clean(r.effect.value) }]).filter(([, s]) => s.name));
  return {
    /* 存檔時分成兩份：keep 是已經公開、繼續留著的；ask 是要送審的（沒變就是 undefined，不用送審就是 false） */
    split() {
      const v = read(), keep = Object.fromEntries(Object.entries(have).filter(([id]) => v[id])), want = Object.fromEntries(Object.entries(v).filter(([id, s]) => !same(s, have[id]))), n = Object.keys(want).length;
      const still = n === Object.keys(asked).length && Object.entries(want).every(([id, s]) => same(s, asked[id]));
      return { keep, ask: still ? undefined : n ? want : false };
    },
    get value() { return read(); },
    preview: () => paintSkills(show, read()),
    check() { const r = rows.find((x) => !clean(x.name.value) && clean(x.effect.value)); if (r) { r.name.focus(); throw fail(`「${r.title}」寫了效果但沒有名稱，取個名字再儲存。`); } },
    el: h("div", { className: "me-f" }, h("span", {}, "四招技能"), h("small", {}, "自己寫的技能要等管理者審核通過，大家才看得到。通過之前，個人頁和幻想副本挑戰會先用現在的招式。只想換現成招式或改名字，按個人頁的「換職業和招式」，不用審核。"),
      ask?.state === "no" && h("p", { className: "me-state no" }, `上次送審沒有通過${ask.reason ? `：${ask.reason}` : ""}。改好再儲存就會重新送審。`), rows.map((r) => r.el), show)
  };
}

/* ---------- 對話框 ---------- */
const dlg = h("dialog", { className: "me-dlg" });
dlg.addEventListener("click", (e) => { if (e.target === dlg && !dlg.querySelector("form")) dlg.close(); });
function show(title, ...kids) {
  const t = h("h2", { id: "meTitle" }, title);
  dlg.setAttribute("aria-labelledby", "meTitle");
  dlg.replaceChildren(h("div", { className: "me-box" }, h("header", {}, t, btn("關閉", () => dlg.close(), "me-x")), ...kids));
  if (!dlg.isConnected) document.body.append(dlg);
  if (!dlg.open) dlg.showModal();
}
const message = () => h("p", { className: "me-msg", role: "status" });
async function work(b, msg, job) {
  if (b.disabled) return;
  b.disabled = true; msg.textContent = "處理中…"; msg.classList.remove("bad");
  try { await job(); if (msg.textContent === "處理中…") msg.textContent = ""; }
  catch (e) { msg.classList.add("bad"); msg.textContent = e.show || (denied(e) ? "沒有存成功：這台裝置沒有修改權限，請聯絡管理者。" : "連不上，請檢查網路後再試一次。"); }
  b.disabled = false;
}
const field = (label, input, hint) => h("label", { className: "me-f" }, h("span", {}, label), input, hint && h("small", {}, hint));
function counted(label, input, max, hint) {
  const n = h("small", { className: "me-n" }), up = () => { n.textContent = `${input.value.length}／${max}`; };
  input.maxLength = max; input.addEventListener("input", up); up();
  return h("label", { className: "me-f" }, h("span", {}, label, n), input, hint && h("small", {}, hint));
}
const idList = () => h("datalist", { id: "meIds" }, names().map((n) => h("option", { value: n })));

const same = (s) => s.normalize("NFKC").toLowerCase().replace(/[\s·・．.•‧]/g, "");
function guess(name) {
  const k = same(name), hit = names().find((n) => same(n) === k), near = k ? names().filter((n) => same(n).includes(k) || k.includes(same(n))) : [];
  return hit || (near.length === 1 ? near[0] : "");
}

const edit = (target) => { asked = false; return begin(target); };
document.addEventListener("yjc-look-ask", (e) => { asked = true; begin(e.detail); });      // 小人下方的「新造型申請」（members-fight.js）
const kit = { show, message, work, btn, h, counted, clean, fail, when, close: () => dlg.close(), toast };      // 申請視窗借用這裡的小工具
async function begin(target) {
  const msg = message();
  show(asked ? "新造型申請" : "編輯我的圖鑑", msg); msg.textContent = "讀取中…";
  try {
    const db = await store();
    if (!user) return db.cal.wait ? waiting(db.cal.wait, target) : joinForm(target);
    if (user.admin) return target ? await (asked ? applyLook(db, target, kit) : editor(db, target)) : pickAny();
    const name = user.name;
    if (!names().includes(name)) return fixName(db);
    await (asked ? applyLook(db, name, kit) : editor(db, name));
  } catch (e) { msg.classList.add("bad"); msg.textContent = "讀不到資料，請檢查網路後再試一次。"; }
}

const gmLink = (target, msg) => h("p", { className: "me-hint" }, "管理者可以改任何人的卡片：", btn("管理者登入", (e) => work(e.currentTarget, msg, async () => {
  const { cal } = await store();
  try { await cal.gmLogin(); } catch (x) { throw fail(x.code === "auth/popup-closed-by-user" ? "登入視窗已關閉。" : x.code ? "登入沒有成功，請再試一次。" : x.message); }
  await begin(target);
}), "link"));

function waiting(w, target) {
  const msg = message();
  show("等管理者放行", waitText(w).map((t) => h("p", {}, t)), msg, h("div", { className: "me-bs" }, btn("改用別的 ID 登記", () => joinForm(target))), gmLink(target, msg));
}

function joinForm(target) {
  const code = h("input", { type: "text", autocomplete: "off", maxLength: 40 }), name = h("input", { type: "text", autocomplete: "off", maxLength: 24 }), msg = message();
  name.setAttribute("list", "meIds");
  try { name.value = localStorage.getItem("yjcCalName") || ""; } catch {}
  const b = h("button", { type: "submit", className: "me-b main" }, "登記並繼續");
  show("會員登記", h("p", {}, `登記後就能${asked ? "申請新造型，也能" : ""}改自己卡片上的一句話和介紹。這台裝置登記一次就好，行事曆和投票專區也通用。通行碼請問管理者。`),
    h("form", { onsubmit: (e) => { e.preventDefault(); work(b, msg, async () => {
      const n = clean(name.value);
      if (!code.value.trim() || !n) throw fail("通行碼和遊戲 ID 都要填。");
      const full = guess(n);
      if (!full) throw fail(`會員列表裡找不到「${n}」。請填完整的遊戲 ID，可以從選單挑。剛加入、列表上還沒有名字的人，請先請管理者補上。`);
      if (full !== n) { name.value = full; throw fail(`列表上的完整 ID 是「${full}」，已幫你填好。確認是你本人後再按一次。`); }
      const { cal } = await store();
      try { await cal.join(code.value.trim(), n); } catch (x) { throw denied(x) ? fail("通行碼不正確，請再確認一次。") : x; }
      try { localStorage.setItem("yjcCalName", n); } catch {}
      await begin(n);
    }); } }, field("公會通行碼", code), field("遊戲 ID", name, "要和會員列表上的名字完全一樣。第一台登記的裝置會持有這個 ID，別人不能再用。"), idList(), msg, h("div", { className: "me-bs" }, b)),
    gmLink(target, msg));
}

function fixName(db) {
  const pick = h("select", {}, h("option", { value: "" }, "請選擇你的角色"), names().map((n) => h("option", { value: n }, n))), msg = message();
  pick.value = guess(user.name);
  let asked = "";
  const b = btn("改用這個 ID", () => work(b, msg, async () => {
    if (!pick.value) throw fail("請先選擇你的角色。");
    const n = pick.value;
    if (asked !== n && await db.cal.taken(n)) { asked = n; throw fail(`「${n}」已經由另一台裝置持有。再按一次會放掉現在的名字，並等管理者放行。`); }
    await db.cal.rename(n);
    try { localStorage.setItem("yjcCalName", n); } catch {}
    await begin(n);
  }), "main");
  show("找不到你的卡片", h("p", {}, `你登記的名字是「${user.name}」，和會員列表上的完整 ID 不一樣，所以對不到卡片。選好自己的角色，就會把登記的名字改成完整 ID。`),
    field("我的角色", pick, "行事曆和投票之後也會用這個名字，已經填過的紀錄不變。"), msg, h("div", { className: "me-bs" }, b),
    h("p", { className: "me-hint" }, "選單裡沒有你的名字，請管理者先把你加進會員列表。"), gmLink(undefined, msg));
}

function pickAny() {
  const pick = h("select", {}, names().map((n) => h("option", { value: n }, n))), msg = message();
  const b = btn("編輯", () => begin(pick.value), "main");
  show("管理者：選擇會員", field("會員", pick), msg, h("div", { className: "me-bs" }, b, h("a", { className: "me-b", href: "calendar.html?gm" }, "放行新裝置"), btn("登出管理者", async () => { const { cal } = await store(); await cal.signOut(); dlg.close(); })));
}

async function editor(db, name) {
  const msg = message();
  const cur = await db.get(name), o = original(name), mine = o.hasCard ? await db.photos(name) : [], asked = await db.ask(name).catch(() => null);
  if (cur) { intros.set(name, cur); applyAll(); }
  if (!user.admin && cur?.locked) return show(name, h("p", {}, "這張卡片目前由管理者代管，要修改請聯絡管理者。"), msg, gmLink(name, msg));
  const line = h("input", { type: "text", autocomplete: "off", value: cur?.line || o.line }), intro = h("textarea", { rows: 4, value: cur?.intro || o.intro }), jobs = jobField(jobsOf(name, cur));
  const shape = o.hasCard && shapeField(isShape(cur?.shape) ? cur.shape : o.shape, line), shots = o.hasCard && photoField(name, cur, db, mine), play = playField(name, cur), look = o.hasCard && lookField(name, cur?.look), skills = o.hasCard && OPEN && skillField(cur?.skills, asked);
  const lookNow = () => { skills && skills.preview(); look.preview({ line: clean(line.value), intro: clean(intro.value), jobs: jobs.value, shape: shape.value, ...shots.value, photo: shots.photo, ...play.value, look: look.value, skills: skills ? skills.value : cur?.skills }); };
  const talk = h("div", { className: "me-f" }, h("span", {}, "戰鬥對白"), h("p", { className: "me-hint" }, "幻想副本挑戰裡，你的角色在開戰、受傷、倒下、勝利等情境說的話。每個情境都有預設，可以自己改，借用你角色的人也會看到。"),
    btn("編輯戰鬥對白", (e) => work(e.currentTarget, msg, async () => {
      const [{ openLines }, { build }, { loadPicks, pickOf }] = await Promise.all([import("./battle/lines.js"), import("./battle/party.js"), import("./battle/class.js")]), info = { jobs: cur?.jobs, skills: cur?.skills, line: cur?.line || "", likes: cur?.likes || "" };
      if (!moves) await loadPicks(); openLines({ name, intro: info, unit: build(name, info, undefined, pickOf(name)), member: member || { user } });
    })));
  const save = async (d, ask) => {
    const next = { line: d.line, intro: d.intro, ...extras(d), locked: d.locked, by: user.admin && user.name !== name ? user.name.slice(0, 24) : name, rev: (cur?.rev || 0) + 1 };
    try { await db.put(name, next, ask); }
    catch (e) { const now = await db.get(name).catch(() => null); if ((now?.rev || 0) !== (cur?.rev || 0)) throw fail("這張卡片剛剛在別的地方改過了，請關閉後重新打開再改。"); throw e; }
    intros.set(name, next); applyAll();
  };
  const b = h("button", { type: "submit", className: "me-b main" }, "儲存");
  const done = (ask) => { dlg.close(); toast(!ask ? `${name} 的圖鑑已更新。` : user.admin ? "已存檔。技能在「審核技能」等你通過。" : "已存檔。技能送出審核了，通過後大家就看得到。"); };
  show(user.admin ? `編輯：${name}` : "編輯我的圖鑑",
    h("form", { onsubmit: (e) => { e.preventDefault(); work(b, msg, async () => {
      const a = clean(line.value), c = clean(intro.value);      // 和原本一樣就存成空白，之後原本的內容更新時會跟著變
      skills && skills.check(); const part = skills ? skills.split() : { keep: cur?.skills };
      await save({ line: o.hasCard && a !== clean(o.line) ? a : "", intro: c !== clean(o.intro) ? c : "", jobs: String(jobs.value) !== String(firstJobs(name)) ? jobs.value : undefined, shape: shape ? (shape.value !== o.shape ? shape.value : undefined) : cur?.shape, ...(shots ? shots.value : { stickers: cur?.stickers, pins: cur?.pins, hide: cur?.hide, cover: cur?.cover, order: cur?.order }), ...play.value, look: look ? look.value : cur?.look, skills: part.keep, locked: !!cur?.locked }, part.ask); if (part.ask && user.admin) { asking = (await db.asks()).length; marks(); } done(part.ask);
    }); } },
      o.hasCard ? counted("一句話", line, LINE, "顯示在列表，和個人頁照片下的對話泡泡。留空會恢復原本的句子。") : h("p", { className: "me-hint" }, "你還沒有照片卡片，可以先寫介紹，會顯示在下方的友人名冊。"),
      shape && shape.el, shots && shots.el, look && look.el,
      counted("自我介紹", intro, INTRO, "所有訪客都看得到，請不要寫電話、地址等個人資料。留空會恢復原本的內容。"),
      jobs.el, play.el,
      skills && skills.el, talk,
      msg, h("div", { className: "me-bs" }, b)),
    !user.admin && gmLink(name, msg),
    user.admin && await adminPart(db, name, cur, save, done));
  if (look) {                      // 視窗裡改了什麼，預覽就跟著變
    let next = 0;
    const soon = () => { cancelAnimationFrame(next); next = requestAnimationFrame(lookNow); };
    for (const type of ["input", "change", "click", "pointerup", "keyup"]) dlg.querySelector("form").addEventListener(type, soon);
    lookNow();
  }
}

async function adminPart(db, name, cur, save, done) {
  const msg = message(), now = { line: cur?.line || "", intro: cur?.intro || "", ...extras(cur || {}) }, locked = !!cur?.locked, log = await db.log(name);
  const b = btn(locked ? "解除鎖定，讓本人能改" : "鎖定，只有管理者能改", () => work(b, msg, async () => { await save({ ...now, locked: !locked }); done(); }));
  log.sort((x, y) => y.rev - x.rev);
  const list = log.filter((r, i) => { const p = log[i + 1]; return !p || p.line !== r.line || p.intro !== r.intro || !sameLook(p, r); });
  return h("section", { className: "me-admin" }, h("h3", {}, "誰能修改"),
    h("p", { className: "me-hint" }, locked ? "目前已鎖定，只有管理者能改。" : "持有這個 ID 的裝置能改。換裝置的會員，請到", !locked && h("a", { href: "calendar.html?gm" }, "放行清單"), !locked && "放行。"),
    h("div", { className: "me-bs" }, b), msg,
    h("h3", {}, "修改紀錄"),
    list.length ? h("ul", { className: "me-log" }, list.map((r, i) => h("li", {}, h("div", {}, h("b", {}, `${when(r.at)}　${r.by}（末四碼 ${r.uid.slice(-4)}）`), h("span", {}, `一句話：${r.line || "（原本的句子）"}`), h("span", {}, `泡泡外框：${shapeName(r.shape) || "（原本的外框）"}`), h("span", {}, `貼紙：${Object.values(readPins(r)).flatMap(readStickers).map((s) => stickerName(s.id)).join("、") || "（沒有）"}${r.hide?.length ? `；不顯示 ${r.hide.length} 張照片` : ""}${r.order || r.cover ? "；自己排過照片順序" : ""}`), h("span", {}, `上線時間：${r.time || "（原本的內容）"}`), h("span", {}, `遊戲取向：${[r.likes && [...r.likes].map((n, i) => +n ? LIKES[i] + n + "星" : "").filter(Boolean).join("、"), r.goal].filter(Boolean).join("；") || "（原本的內容）"}`), h("span", {}, `外框、底色、背景：${lookName(readLook(r.look)) || "（原本的樣子）"}`), h("span", {}, `介紹：${r.intro || "（原本的內容）"}`), h("span", {}, `技能：${skillText(r.skills) || "（沒有）"}`), h("span", {}, `職業：${r.jobs ? jobNames(cleanJobs(r.jobs)) || "（不顯示）" : "（原本的職業）"}`)),
      i ? restore("還原成這版", r) : h("i", {}, "目前")))) : h("p", {}, "還沒有人改過。"),
    (now.line || now.intro || Object.keys(extras(now)).length > 0) && restore("恢復成網站原本的內容", { line: "", intro: "" }));
  function restore(text, r) {
    const x = btn(text, () => work(x, msg, async () => { await save({ line: r.line, intro: r.intro, ...extras(r), locked }); done(); }));
    return x;
  }
}

function toast(text) {
  const t = h("div", { className: "me-toast", role: "status" }, text);
  ([...document.querySelectorAll("dialog[open]")].pop() || document.body).append(t); setTimeout(() => t.remove(), 4000);
}

/* 和管理選單的「待審核」（admin-review.js）互相通知：這裡審完，選單重算件數；選單審完，這裡更新卡片和件數 */
const judged = () => document.dispatchEvent(new Event("yjc-judged"));
const showPhoto = (p) => photos.set(p.name, [...(photos.get(p.name) || []).filter((x) => x.slot !== p.slot), { key: p.key, slot: p.slot, state: "ok" }].sort((a, b) => a.slot - b.slot));
document.addEventListener("yjc-admin-judged", async ({ detail: d }) => {
  if (d.photo) { keepPicture(d.photo.key, d.url); showPhoto(d.photo); }
  if (d.intro) { intros.set(d.name, d.intro); await moves?.loadPicks().catch(() => {}); }
  if (d.photo || d.intro) applyAll();
  if (user?.admin) { const db = await store(); [pending, asking] = (await Promise.all([db.queue(), db.asks()])).map((q) => q.length); marks(); }
});

/* 管理者：待審照片清單 */
async function review() {
  const msg = message(), list = h("div", { className: "me-queue" });
  show("審核照片", msg, list); msg.textContent = "讀取中…";
  try {
    const db = await store(), q = await db.queue();
    const left = () => { pending = list.children.length; marks(); msg.textContent = pending ? `還有 ${pending} 張待審，由舊到新。` : "沒有待審的照片。"; };
    list.replaceChildren(...q.map((p) => {
      const im = h("img", { alt: `${p.name} 送審的照片` }), m = message(), why = h("input", { type: "text", maxLength: REASON, placeholder: "退回的原因（本人看得到）" });
      const card = h("article", {}, im, h("div", {}, h("h3", {}, p.name), h("p", {}, `${when(p.at)} 送出`),
        h("div", { className: "me-bs" }, btn("通過，公開", (e) => done(e, "ok"), "main")), h("label", { className: "me-f" }, h("span", {}, "不適合時"), why), h("div", { className: "me-bs" }, btn("退回", (e) => done(e, "no"))), m));
      const done = (e, state) => work(e.currentTarget, m, async () => {
        await db.judge(p, state, state === "no" ? clean(why.value) : "");
        if (state === "ok") { showPhoto(p); applyAll(); }
        card.remove(); left(); judged();
      });
      db.image(p).then((url) => { keepPicture(p.key, url); im.src = url; }, () => { m.textContent = "圖片讀不到。"; });
      return card;
    }));
    left();
  } catch { msg.classList.add("bad"); msg.textContent = "讀不到資料，請檢查網路後再試一次。"; }
}

/* 管理者：待審技能清單。左邊是送審的內容，下面附上幻想副本挑戰會怎麼讀、目前公開的是什麼 */
async function reviewSkills() {
  const msg = message(), list = h("div", { className: "me-queue me-askqueue" });
  show("審核技能", msg, list); msg.textContent = "讀取中…";
  try {
    const db = await store(), q = await db.asks(), party = await import("./battle/party.js").catch(() => null);
    const left = () => { asking = list.children.length; marks(); msg.textContent = asking ? `還有 ${asking} 位待審，由舊到新。` : "沒有待審的技能。"; };
    list.replaceChildren(...q.map((p) => {
      const m = message(), why = h("input", { type: "text", maxLength: REASON, placeholder: "退回的原因（本人看得到）" }), now = intros.get(p.name), skills = readSkills(p.skills), old = readSkills(now?.skills);
      const arts = party?.build(p.name, { jobs: now?.jobs, skills }, undefined, {}).arts;
      const card = h("article", {}, h("div", {}, h("h3", {}, p.name), h("p", {}, `${when(p.at)} 送出`),
        SLOTS.filter(([id]) => skills[id]).map(([id, , icon]) => h("div", { className: `me-skill me-skill-${id}` }, h("b", {}, `${icon} ${{ passive: "被動", active1: "主動 1", active2: "主動 2", burst: "極限爆發" }[id]}　${skills[id].name}`), h("p", {}, skills[id].effect || "（沒有寫效果）"),
          arts?.[id]?.text && h("small", {}, `幻想副本挑戰讀成：${arts[id].text}`), old[id] && h("small", {}, `目前公開：${old[id].name}${old[id].effect && "：" + old[id].effect}`))),
        h("div", { className: "me-bs" }, btn("全部通過，公開", (e) => done(e, true), "main")), h("label", { className: "me-f" }, h("span", {}, "不適合時"), why), h("div", { className: "me-bs" }, btn("退回", (e) => done(e, false))), m));
      const done = (e, yes) => work(e.currentTarget, m, async () => {
        if (yes) { intros.set(p.name, await db.accept(p)); await moves?.loadPicks(); applyAll(); } else await db.refuse(p, clean(why.value));
        card.remove(); left(); judged();
      });
      return card;
    }));
    left();
  } catch { msg.classList.add("bad"); msg.textContent = "讀不到資料，請檢查網路後再試一次。"; }
}

/* ---------- 啟動 ---------- */
document.getElementById("memberEdit")?.append(btn("✎ 編輯我的圖鑑", () => edit(), "main"));
const grid = document.getElementById("officerGrid");
if (grid) new MutationObserver(applyAll).observe(grid, { childList: true });   // 幹部卡由後台資料重畫時再套用一次
loadPhotos().then((m) => { for (const [k, v] of m) if (!photos.has(k)) photos.set(k, v); applyAll(); }).catch(() => {});
loadAll().then((m) => { for (const [k, v] of m) if (!intros.has(k)) intros.set(k, v); }).catch(() => {}).finally(applyAll);
import("./battle/class.js").then(async (m) => { await m.loadPicks(); moves = m; applyAll(); kitView = await import("./battle/kitview.js"); applyAll(); if (user) kitView.syncKit(member); }).catch(() => {});      // 大家的職業和套用的招式
(window.requestIdleCallback || setTimeout)(() => store().catch(() => {}), { timeout: 4000 });
