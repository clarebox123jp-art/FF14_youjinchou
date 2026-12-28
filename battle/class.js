/* 轉職與套用招式：每位會員用哪一個職業、哪幾格套用現成招式。幻想副本挑戰和會員圖鑑共用。
   ‧ await loadPicks()                讀大家的選擇（不用登入）
   ‧ pickOf(名字)                     { cls, passive, active1, active2, burst }，沒選的欄位不存在。每格寫成「職業.招式欄位|自己取的名字」，例如 "priest.active1|天使的撫慰"
   ‧ classOf(名字, jobs)              實際使用的職業（沒選就用預設分配的職業），內容見 data/classes.js
   ‧ movesOf(名字, intro)             實際上場的四招 [{ slot, kind, n, text, by, p, from, orig }]。by：own 自己寫、move 套用現成招式、class 職業預設；own 時 text 是會員自己寫的原文
   ‧ roleOf(名字, intro)              目前四招的職能分數，用 role.js 的 roleTags() 畫成圖示；classRoles(職業) 是職業原本四招的
   ‧ skillIcon(招式)                技能圖示的元素，大小用 --sk 調
   ‧ sigOf(職業代號)、sigBox(職業代號) 專屬玩法的說明、畫好的元素
   ‧ fromText(招式)                   「效果來自祭司「救贖神光」」
   ‧ openPicker({ name, intro, member, onChange, tab })  打開選單；tab 可指定 "class"、"mine"、"fav"（最愛）、"sets"（技能組）；intro 是 { jobs, skills }，member 是 openMember() 的結果，沒給就自己載入
   最愛和技能組的資料在 kit.js，技能組的畫面和一鍵切換在 kitview.js（用到時才載入）。
   選單最後一類「浮空招式」（data/classes.js 的 FLYERS）是會飛、二段跳、機關彈簧的 13 位英雄：只能一招一招套用，不能轉職。
   存放：登記過的本人存 Firestore memberClass/<完整 ID>（換裝置也在），其他情況只存在這台裝置。會員自己寫的技能文字不會被改動。 */
import { mpFull, mpText } from "./cost.js";
import { sayKeys } from "./keyname.js";
import { bondNames, bondOf, dropMove, halves, putMove, sigLost } from "./data/bonds.js";
import { CLASSES, FILTERS, FLYERS, GROUPS, moveSource } from "./data/classes.js";
import { classArt, firstClass, build, SLOTS } from "./party.js";
import { rolesOf, roleTags } from "./role.js";
import { SIG } from "./data/sig.js";
import { SETS, flipFav, isFav, kit, saveKit, syncKit } from "./kit.js";
import { readSkills } from "../members-skills.js";

export const NAME = 12;     // 招式名稱字數上限；改了，資料庫規則 memberClass 要一起改
const KEY = "classPick", FIELDS = ["cls", ...SLOTS], REST = () => `${window.CAL_EMU ? "http://127.0.0.1:8080" : "https://firestore.googleapis.com"}/v1/projects/ff14-youjinchou/databases/(default)/documents/memberClass?pageSize=300`;
const local = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })(), cloud = new Map();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(local)); } catch { /* 無痕模式存不了就算了 */ } };

export async function loadPicks() {
  try {
    for (let page = ""; ;) {
      const r = await fetch(REST() + page); if (!r.ok) return false;
      const d = await r.json();
      for (const x of d.documents || []) { const name = decodeURIComponent(x.name.split("/").pop()), t = Date.parse(x.fields?.at?.timestampValue) || 0; cloud.set(name, { ...Object.fromEntries(FIELDS.map((k) => [k, x.fields?.[k]?.stringValue || ""])), t }); if (local[name]?.t < t) delete local[name]; }
      if (!d.nextPageToken) break;
      page = "&pageToken=" + encodeURIComponent(d.nextPageToken);
    }
    keep(); return true;
  } catch { return false; }
}
export const pickOf = (name) => { const d = local[name] || cloud.get(name) || {}; return Object.fromEntries(FIELDS.filter((k) => d[k]).map((k) => [k, d[k]])); };
export const classOf = (name, jobs) => CLASSES.get(pickOf(name).cls) || CLASSES.get(firstClass(name, jobs));
/* 這個職業的專屬玩法：{ how, ctl }，沒有就是 null。跟著職業走，換招式不影響 */
export const sigOf = (id) => SIG[id] || null;
export function sigBox(id) { const s = sigOf(id); css(); return s ? el("div", "cls-sig", el("b", "", "🌟 專屬玩法"), el("p", "", s.how), el("p", "", el("i", "", "操作"), ` ${sayKeys(s.ctl)}`)) : ""; }
export const fromText = (a) => `效果來自${a.from}${a.n === a.orig ? "" : `「${a.orig}」`}`;
export const KIND = { passive: "被動", active1: "主動一", active2: "主動二", burst: "極限爆發" };
export const movesOf = (name, intro) => movesWith(name, intro, pickOf(name));
export function movesWith(name, intro, pick) {
  const u = build(name, intro, undefined, pick), own = readSkills(intro?.skills);
  return SLOTS.map((slot) => { const a = u.arts[slot]; return { slot, kind: KIND[slot], n: a.n, text: a.by === "own" ? own[slot].effect : a.text, by: a.by, p: !!a.p, from: a.from, orig: a.orig, icon: a.icon }; });
}

export const roleOf = (name, intro) => rolesOf(build(name, intro, undefined, pickOf(name)).arts);
export const classRoles = (c) => rolesOf(Object.fromEntries(SLOTS.map((s) => [s, classArt(c, s)])));
export const roleBox = (name, intro) => roleTags(roleOf(name, intro));

/* 給技能組用：目前的選擇（職業寫明白）、兩份選擇實際上場的是不是一樣、整份換掉 */
export { SLOTS };
export const fullPick = (name, intro) => ({ cls: classOf(name, intro?.jobs).id, ...Object.fromEntries(SLOTS.map((s) => [s, pickOf(name)[s] || ""])) });
export function samePick(a, name, intro) {
  if (!a) return false; const own = readSkills(intro?.skills), now = fullPick(name, intro), at = (p, s) => p[s] || (own[s] ? "own" : `${p.cls}.${s}|`);
  return (a.cls || now.cls) === now.cls && SLOTS.every((s) => at({ ...a, cls: now.cls }, s) === at(now, s));
}
export const usePick = (name, set, M) => savePick(name, Object.fromEntries(FIELDS.map((k) => [k, set[k] || ""])), M);

/* 存檔：回傳 true 表示存進資料庫，false 表示只存在這台裝置 */
async function savePick(name, pick, M) {
  const d = Object.fromEntries(FIELDS.map((k) => [k, pick[k] || ""]));
  local[name] = { ...d, t: Date.now() }; keep();
  if (!mine(M, name)) return false;
  try { await M.F.setDoc(M.ref("memberClass", name), { ...d, at: M.F.serverTimestamp() }); cloud.set(name, { ...d, t: Date.now() }); delete local[name]; keep(); return true; }
  catch (e) { console.warn("memberClass", e.code || e); return false; }
}
const mine = (M, name) => !!M?.user && (M.user.admin || M.user.name === name);
let opening = null;
export const signIn = () => (opening ||= import("../calendar/member.js").then(({ openMember }) => openMember()).then((M) => new Promise((ok) => { M.api.onUser(() => ok(M)); setTimeout(() => ok(M), 6000); })).catch(() => (opening = null)));

/* ---------- 畫面 ---------- */
export const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export const btn = (cls, ...kids) => { const b = el("button", cls, ...kids); b.type = "button"; return b; };
/* 浮空招式的英雄沒有職業小圖，用他的爆發技圖示 */
export function classIcon(c) { if (c.air) { const i = skillIcon({ icon: c.at * 3 + 2 }); i.classList.add("cls-air"); return i; } const i = el("i", "cls-i"); i.style.backgroundImage = `url(${new URL("classes.webp?51", import.meta.url)})`; i.style.backgroundPosition = `${(c.at % 10) * 100 / 9}% ${Math.floor(c.at / 10) * 100 / 5}%`; i.setAttribute("aria-hidden", "true"); return i; }
/* 技能圖示（迷宮原圖，skills.webp 每格 96、一列 12 格）。被動天賦在原作沒有圖，畫成 ✨。大小由 --sk 決定，自己寫的招式用職業同一格的圖 */
export function skillIcon(a) {
  const i = el("span", "sk-i", ...(a.icon >= 0 ? [] : [el("span", "", "✨")])); i.setAttribute("aria-hidden", "true");
  i.style.cssText = "display:inline-flex;align-items:center;justify-content:center;flex:none;width:var(--sk,48px);height:var(--sk,48px);border-radius:50%;";
  if (a.icon >= 0) { i.style.background = `url(${new URL("skills.webp?51", import.meta.url)}) ${(a.icon % 12) * 100 / 11}% ${Math.floor(a.icon / 12) * 100 / 15}% / 1200% 1600%`; } else { i.style.cssText += "background:#e2f8f1;box-shadow:inset 0 0 0 2px #1f9c86;"; i.firstChild.style.cssText = "font-size:calc(var(--sk,48px)*.5);line-height:1;"; }
  return i;
}
export function css() { if (document.getElementById("clsCss")) return; const l = el("link"); l.id = "clsCss"; l.rel = "stylesheet"; l.href = new URL("class.css", import.meta.url); document.head.append(l); }

/* 不屬於 51 個職業的招式先不開放選（使用者 2026-12-27）；已經套用的人照常能用。要開放時改成 true，並把 index.html 註解掉的「浮空招式」說明放回來 */
const AIR_OPEN = false;
const AIRS = { id: "air", name: "浮空招式", ids: [...FLYERS.keys()] };
const AIR_TIP = { 飛行: "想要飛，請套用「被動」那一招：跳起來在空中再按一次空白鍵就會飛。", 二段跳: "想要二段跳，請套用「被動」那一招：跳起來在空中再按一次空白鍵。", 機關彈簧: "想要放彈簧，請套用「被動」那一招：重擊時放在前面，踩上去就彈飛。" };
export function openPicker({ name, intro = {}, member, onChange = () => {}, tab: first = "class" }) {
  css();
  const jobs = intro?.jobs, hasOwn = Object.keys(readSkills(intro?.skills)).length;
  let M = member || null, tag = "all", see = classOf(name, jobs).id, tab = first, busy = false, want = "", growth = null, view = null, open = true;
  const d = el("dialog", "cls"), chips = el("div", "cls-chips"), list = el("div", "cls-list"), info = el("section", "cls-info"), say = el("p", "cls-say"), sel = el("select"), tabs = el("div", "cls-tabs"), body = el("div", "cls-pane");
  d.setAttribute("aria-labelledby", "clsT"); say.setAttribute("role", "status"); for (const [x, t] of [[chips, "類型"], [tabs, "顯示內容"]]) { x.setAttribute("role", "group"); x.setAttribute("aria-label", t); }
  const h = el("h2", "", `${name}的職業與招式`); h.id = "clsT"; const x = btn("cls-x", "關閉");
  sel.append(new Option("全部職業", ""), ...GROUPS.map((g) => { const o = el("optgroup"); o.label = g.title; o.append(...g.ids.map((id) => new Option(CLASSES.get(id).n, id))); return o; }), ...(AIR_OPEN ? [(() => { const o = el("optgroup"); o.label = "浮空招式"; o.append(...[...FLYERS.values()].map((c) => new Option(c.n, c.id))); return o; })()] : []));
  info.append(tabs, body); d.append(el("header", "", h, x), el("div", "cls-find", chips, el("label", "", "職業 ", sel)), el("div", "cls-body", info, list), say);

  const where = () => (mine(M, name) ? "" : "這裡選的只存在這台裝置。用本人的遊戲 ID 登記過的裝置，才會存到會員資料。");
  const pressed = (b, on) => { b.setAttribute("aria-pressed", on); return b; };
  function paintChips() {
    chips.replaceChildren(...[{ id: "all", name: "全部", ids: [...CLASSES.keys()] }, ...FILTERS, ...(AIR_OPEN ? [AIRS] : [])].map((f) => { const b = pressed(btn("", f.name, el("small", "", String(f.ids.length))), f.id === tag); b.onclick = () => { tag = f.id; sel.value = ""; paintChips(); paintList(); chips.querySelector("[aria-pressed=true]").focus(); }; return b; }));
  }
  function paintList() {
    const ids = sel.value ? [sel.value] : tag === "all" ? GROUPS.flatMap((g) => g.ids) : [...FILTERS, AIRS].find((f) => f.id === tag).ids, now = classOf(name, jobs).id;
    if (!ids.includes(see)) see = ids[0];
    list.replaceChildren(...ids.map((id) => { const c = moveSource(id), b = pressed(btn("", classIcon(c), el("b", "", c.n), el("span", "", c.tags.join("、"))), id === see); if (id === now) b.append(el("em", "", "使用中")); const hearts = SLOTS.filter((s) => isFav(`${id}.${s}`)).length; if (hearts) { const h = el("i", "cls-hn", `♥${hearts}`); h.setAttribute("aria-label", `最愛 ${hearts} 招`); b.append(h); } b.dataset.id = id; return b; }));
    paintInfo();
  }
  const row = (slot, kind, ...kids) => el("li", slot, el("i", "", kind), el("div", "", ...kids));
  function paintInfo() {
    tabs.replaceChildren(...[["class", "職業招式"], ["mine", "目前的四招"], ["fav", `♥ 最愛 ${favs().length}`], ["sets", `技能組 ${kit.sets.length}/${SETS}`]].map(([k, t]) => { const b = pressed(btn("", t), k === tab); b.onclick = () => { tab = k; want = ""; paintInfo(); info.scrollTop = 0; tabs.querySelector("[aria-pressed=true]").focus(); }; return b; }));
    ({ class: paintClass, mine: paintMine, fav: paintFav, sets: paintSets })[tab]();
  }
  /* 最愛：招式旁的愛心、「最愛」分頁。暫不開放的浮空招式不列出來 */
  const favs = () => kit.favs.map((x) => x.split(".")).filter(([id, s]) => (CLASSES.has(id) || AIR_OPEN) && moveSource(id)?.arts[s]);
  const tell = async (t) => { say.textContent = t; const ok = await saveKit(M); if (say.textContent === t) say.textContent = t + (ok ? "已存到會員資料，換裝置也看得到。" : "目前只存在這台裝置。"); };
  function heart(id, s) {
    if (!CLASSES.has(id) && !AIR_OPEN) return ""; const code = `${id}.${s}`, on = isFav(code), n = moveSource(id).arts[s].n, b = pressed(btn("cls-heart", on ? "♥ 最愛" : "♡ 加到最愛"), on); b.dataset.fav = code; b.setAttribute("aria-label", on ? `把「${n}」從最愛拿掉` : `把「${n}」加到最愛`);
    b.onclick = () => { flipFav(code); const top = info.scrollTop; paintList(); info.scrollTop = top; (info.querySelector(`[data-fav="${code}"]`) || tabs.querySelector("[aria-pressed=true]")).focus({ preventScroll: true }); tell(on ? `「${n}」從最愛拿掉了。` : `「${n}」加到最愛了。`); }; return b;
  }
  /* 一招的說明和「套用到」按鈕，職業招式和最愛共用；to 是可以放的格子 */
  function moveRow(id, s, to, from) {
    const a = classArt(moveSource(id), s), P = pickOf(name), use = to.map((t) => { const on = P[t]?.split("|")[0] === `${id}.${s}`, b = btn("cls-use", on ? `${KIND[t]}已套用` : `套用到${KIND[t]}`); b.disabled = on; b.onclick = () => put(t, id, s); if (bondOf(id, s) && !on) b.prepend("整組"); return b; });
    return row(s, s.startsWith("active") ? "主動" : KIND[s], skillIcon(a), el("b", "", a.n), ...(a.p ? [el("small", "", "自動生效")] : a.cd ? [el("small", "", `MP ${mpText(a)}，冷卻 ${+a.cd.toFixed(1)} 秒${a.pct ? `。MP 上限不到 ${mpFull(a)} 時效果打折` : ""}`)] : []), el("p", "", a.text), ...(from ? [el("p", "cls-from", `${moveSource(id).n}的招式`)] : []), ...bondTag(id, s), el("div", "cls-uses", ...use, heart(id, s)));
  }
  const fits = (s) => (s.startsWith("active") ? ["active1", "active2"] : [s]);
  function paintFav() {
    const L = favs(), all = btn("cls-use", "看全部最愛"); all.onclick = () => { want = ""; paintFav(); };
    const group = (k, t) => { const l = L.filter(([, s]) => s.slice(0, 6) === k); return l.length ? [el("h3", "cls-fh", t), el("ul", "", ...l.map(([id, s]) => moveRow(id, s, want ? [want] : fits(s), true)))] : []; };
    const parts = [["passiv", "被動"], ["active", "主動"], ["burst", "極限爆發"]].filter(([k]) => !want || want.slice(0, 6) === k).flatMap(([k, t]) => group(k, t));
    body.replaceChildren(...(want ? [el("div", "cls-want", el("p", "cls-tip", `挑一招換掉${KIND[want]}。`), all)] : []), ...(parts.length ? parts : [el("p", "cls-tip", L.length ? "這一格還沒有最愛的招式。" : "還沒有最愛的招式。到「職業招式」按招式下面的「♡ 加到最愛」，之後在這裡就能直接套用。")]));
  }
  async function paintSets() {
    if (!view) { body.replaceChildren(el("p", "cls-tip", "讀取中…")); try { view = await import("./kitview.js"); } catch (e) { console.error(e); body.replaceChildren(el("p", "cls-tip", "讀不到技能組，請檢查網路後重新打開。")); return; } readGrowth(); }
    if (tab === "sets") view.paintSets(body, { name, intro, M: () => M, growth: () => growth, setGrowth: (g) => { growth = g; }, say: (t) => { say.textContent = t; }, repaint: () => { if (open) paintList(); }, onChange });
  }
  /* 自己的等級和目前的配點；讀到後重畫 */
  async function readGrowth() { if (growth || !view?.own(M, name)) return; growth = await view.growthOf(name).catch(() => null); if (growth && open && tab === "sets") paintInfo(); }
  /* 同一組的招式：標出來，並說明為什麼 */
  const bondTag = (id, s) => { const g = bondOf(id, s); return g ? [el("p", "cls-bond", el("b", "", "🔗 一組："), bondNames(id).join("、"), el("span", "", g.why + "。"))] : []; };
  /* 套用一招：同組的一起套用，拆散的舊組整組換掉；名稱不同的招式都列出來 */
  const put = (t, id, s) => {
    const P = pickOf(name), own = readSkills(intro?.skills), next = putMove(P, own, classOf(name, jobs).id, t, id, s), n = SLOTS.filter((k) => (next[k] || "") !== (P[k] || ""));
    const said = n.map((k) => { const [i, x] = (next[k] || "").split("|")[0].split("."); return `${KIND[k]}${i ? `「${moveSource(i).arts[x].n}」` : "改回原本的"}`; }), over = n.filter((k) => own[k] && next[k] && !P[k]);
    set(next, n.length > 1 ? `有關聯的招式一起換了：${said.join("、")}。${over.length ? "自己寫的內容會留著，隨時可以改回來。" : ""}` : `${n[0] && n[0] !== t ? said[0].replace("「", "補上「") : `${KIND[t]}換成「${moveSource(id).arts[s].n}」`}了，名稱可以自己取。`, n[0] || t);
  };
  function paintClass() {
    const c = moveSource(see), P = pickOf(name), now = classOf(name, jobs).id, allSet = SLOTS.every((s) => P[s]?.split("|")[0] === `${see}.${s}`);
    const go = btn("cal-b main", see === now ? "目前的職業" : `轉職成${c.n}`), all = btn("cal-b", allSet ? "四招都套用了" : "四招都換成這個職業的");
    go.disabled = see === now; go.hidden = !!c.air; all.disabled = allSet; if (c.air && !allSet) all.textContent = "四招都套用"; all.hidden = !c.air && !hasOwn && !SLOTS.some((s) => P[s]);
    const full = kit.sets.length >= SETS, keepSet = btn("cal-b", full ? `技能組已經滿 ${SETS} 套` : "存成技能組"); keepSet.disabled = full; keepSet.title = "不切換，只把這個職業的四招存成一套";
    keepSet.onclick = async () => { const id = see, g = growth; keepSet.disabled = true; view ||= await import("./kitview.js"); await readGrowth(); view.addSet({ cls: id, ...Object.fromEntries(SLOTS.map((s) => [s, hasOwn ? `${id}.${s}|` : ""])), add: view.own(M, name) && (growth || g) ? { ...(growth || g).add } : {} }, (t) => { tab = "sets"; const p = tell(t); paintList(); info.scrollTop = info.scrollHeight; tabs.querySelector("[aria-pressed=true]").focus({ preventScroll: true }); return p; }, name, intro); };
    go.onclick = () => { const p = { ...P, cls: see }; for (const s of SLOTS) if (p[s]?.startsWith(now + ".")) delete p[s]; set(p, `已轉職成${c.n}。`); };
    all.onclick = () => set({ ...(c.air ? P.cls && { cls: P.cls } : { cls: see }), ...Object.fromEntries(SLOTS.map((s) => [s, `${see}.${s}|`])) }, `四招都換成${c.n}的了。`);
    body.replaceChildren(el("div", "cls-top", classIcon(c), el("div", "", el("h3", "", c.n), el("p", "", c.tags.join("、")), roleTags(classRoles(c)))), sigBox(see),
      ...(c.air ? [el("p", "cls-tip", `浮空招式只能套用，不會改變職業。${AIR_TIP[c.tags[0]]}`)] : hasOwn ? [el("p", "cls-tip", "轉職只會換掉沒有自己寫的那幾招。想連自己寫的也換，按「四招都換成這個職業的」，自己寫的內容會留著，隨時可以改回來。")] : []),
      el("ul", "", ...SLOTS.map((s) => moveRow(see, s, fits(s)))), el("div", "cls-act", go, all, ...(c.air ? [] : [keepSet])));
  }
  function paintMine() {
    const P = pickOf(name), own = readSkills(intro?.skills), c = classOf(name, jobs);
    const pickFav = (slot) => { const n = favs().filter(([, s]) => s.slice(0, 6) === slot.slice(0, 6)).length, b = btn("cls-use", `♥ 從最愛換（${n}）`); b.hidden = !n; b.onclick = () => { want = slot; tab = "fav"; paintInfo(); info.scrollTop = 0; tabs.querySelector("[aria-pressed=true]").focus({ preventScroll: true }); }; return b; };
    const items = movesOf(name, intro).map((m) => {
      if (m.by === "own") return row(m.slot, m.kind, skillIcon(m), el("b", "", m.n), el("small", "", "自己寫的"), el("p", "", m.text || "沒有寫效果"), el("p", "cls-from", "要修改就到會員頁按「編輯我的圖鑑」，改完要再審核。"), el("div", "cls-uses", pickFav(m.slot)));
      const src = (P[m.slot] || `${c.id}.${m.slot}|`).split("|")[0], box = el("input"), save = btn("cls-use", "儲存名稱"), form = el("form", "cls-name", box, save);
      box.value = m.n; box.maxLength = NAME; box.setAttribute("aria-label", `${m.kind}的名稱`); box.id = "clsN-" + m.slot; save.type = "submit"; save.hidden = true; box.oninput = () => { save.hidden = box.value.trim() === m.n; };
      form.onsubmit = (e) => { e.preventDefault(); const v = [...box.value.replace(/[|\n]/g, "").trim()].slice(0, NAME).join(""); set({ ...P, [m.slot]: `${src}|${v === (m.orig || m.n) && m.by === "move" ? "" : v}` }, v ? `名稱改成「${v}」了。` : "名稱改回原本的了。", m.slot); };
      const undo = btn("cls-use", own[m.slot] ? `改回自己寫的「${own[m.slot].name}」` : `改回${c.n}的招式`); undo.hidden = m.by !== "move"; undo.onclick = () => { const p = dropMove(P, m.slot, c.id), n = SLOTS.filter((k) => P[k] && !p[k]).map((k) => KIND[k]); set(p, `${n.join("、")}改回來了。`); };
      const [mi, ms] = src.split("."); if (m.by === "move" && bondOf(mi, ms)) undo.append("（整組）");
      return row(m.slot, m.kind, skillIcon(m), form, el("p", "", m.text), el("p", "cls-from", m.by === "move" ? fromText(m) : `${m.from}的職業招式${m.p ? "，自動生效" : ""}`), ...bondTag(mi, ms), el("div", "cls-uses", undo, pickFav(m.slot), heart(mi, ms)));
    });
    const back = btn("cal-b", "全部改回預設"); back.hidden = !Object.keys(P).length; back.onclick = () => set({}, "已改回預設。");
    const miss = halves(P, own, c.id).map((g) => { const b = btn("cls-use", "補齊整組"); b.onclick = () => put(g.at, g.id, g.src); return el("div", "cls-half", el("p", "", `⚠ ${moveSource(g.id).n}的招式只裝了一部分，還缺${g.miss.map((s) => `「${moveSource(g.id).arts[s].n}」`).join("、")}。${g.why}。`), b); });
    const lost = sigLost(c.id, build(name, intro, undefined, P).arts), back1 = btn("cls-use", "換回來"); back1.onclick = () => { let p = { ...P }; for (const s of lost.slots) p[s] = `${c.id}.${s}|`; set(p, "換回來了，專屬玩法可以用了。"); };
    if (lost) miss.push(el("div", "cls-half", el("p", "", `⚠ ${c.n}的專屬玩法要靠${lost.text}才會發動，目前的四招裡沒有。`), back1));
    const at = kit.sets[kit.on]; if (at && !samePick(at, name, intro)) { const b = btn("cls-use", `存進「${at.n}」`); b.onclick = () => { Object.assign(at, fullPick(name, intro)); tell(`目前的四招存進「${at.n}」了。`); paintInfo(); }; miss.push(el("div", "cls-half", el("p", "", `技能組「${at.n}」改過了，還沒存。`), b)); }
    body.replaceChildren(...miss, el("p", "cls-tip", `職業：${c.n}。招式名稱可以自己取，最多 ${NAME} 個字，效果和特效不變。`), el("p", "cls-role", "目前四招的職能：", roleTags(roleOf(name, intro))), sigBox(c.id), el("ul", "", ...items), el("div", "cls-act", back));
  }
  async function set(pick, text, focus) {
    if (busy) return; busy = true;
    const saving = savePick(name, pick, M); see = pick.cls && pick.cls !== see && tab === "mine" ? pick.cls : see; tab = "mine"; want = ""; paintList(); onChange(); say.textContent = text + "儲存中…";
    const box = focus && document.getElementById("clsN-" + focus); if (box) { box.focus({ preventScroll: true }); box.select(); box.closest("li").scrollIntoView({ block: "nearest" }); } else tabs.querySelector("[aria-pressed=true]").focus({ preventScroll: true });
    const ok = await saving; busy = false; say.textContent = text + (ok ? "已存到會員資料，換裝置也一樣。" : mine(M, name) ? "暫時只存在這台裝置，下次打開這個視窗會再試著存到會員資料。" : where());
  }
  list.onclick = (e) => { const id = e.target.closest("button")?.dataset.id; if (!id) return; see = id; tab = "class"; for (const b of list.children) pressed(b, b.dataset.id === id); paintInfo(); info.scrollTop = 0; };
  sel.onchange = () => { tag = "all"; tab = "class"; if (sel.value) see = sel.value; paintChips(); paintList(); };
  x.onclick = () => d.close(); d.onclick = (e) => { if (e.target === d) d.close(); }; d.addEventListener("close", () => { open = false; d.remove(); }); d.addEventListener("keydown", (e) => e.stopPropagation());
  paintChips(); paintList(); document.body.append(d); d.showModal(); x.focus({ preventScroll: true }); list.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "center" }); d.scrollTop = 0;
  (async () => {
    if (!M) M = await signIn(); if (!d.isConnected || busy) return;
    syncKit(M).then(() => { if (open && !busy && !info.contains(document.activeElement)) paintList(); }); readGrowth();
    // 本人之前只存在這台裝置的選擇，補存到會員資料
    if (M?.user?.name === name && local[name]) await savePick(name, pickOf(name), M);
    if (!say.textContent) say.textContent = where();
  })();
  return d;
}
