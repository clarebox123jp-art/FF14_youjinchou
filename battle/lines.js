/* 會員的戰鬥對白：幻想副本挑戰自動發話用的台詞。沒改過的情境用 data/talk.js 的預設；會員改過的那一格，只說自己寫的
   ‧ await loadLines()                 讀大家最新的對白（不用登入）。每次開打前都要重讀，借用角色的人才會看到最新的
   ‧ linesOf(u, 情境, intro)           這個人在這個情境可以說的話
   ‧ defaultsOf(u, 情境, intro)        沒有自己改過時的預設台詞
   ‧ openLines({ name, intro, unit, member })  打開對白視窗；unit 是 build() 的結果，member 是 openMember() 的結果或 Promise。只有本人和管理者能改，其他人只能看
   存放：Firestore memberTalk/<完整 ID> 的 lines，一個情境一段文字，一行一句；每次修改另存一筆 memberTalkLog（只有管理者可讀）。
   加新情境要改三個地方：data/talk.js 的 ROLE.any、這裡的 SCENES、資料庫規則 memberTalk 的清單。 */
import { TALK, ROLE, DRAGON, LIKES, DUOS } from "./data/talk.js";

export const MAX = 40, ROWS = 12, TOTAL = 4000;      // 一句最多幾字、一個情境最多幾句、全部加起來最多幾字（TOTAL 和資料庫規則相同）
/* 去掉換行、控制字元、看不見和改變方向的字、疊太多層的符號，再截到 40 字 */
const tidy = (t) => String(t ?? "").normalize("NFC").replace(/\s+/gu, " ").replace(/\p{C}/gu, "").replace(/(\p{M}{2})\p{M}+/gu, "$1").trim();
export const clean = (t) => [...tidy(t)].slice(0, MAX).join("").trim();

/* 會中的控制：預設台詞每種不同，會員的預設台詞共用 ctrl 那一句 */
export const CTRL = ["stun", "freeze", "sleep", "para", "charm", "confuse", "root", "magic"];
export const SCENES = [
  { title: "開戰", list: [["start", "開戰"], ["wave", "下一波敵人來了"], ["boss", "遇到 BOSS"]] },
  { title: "HP 和 MP", list: [["half", "HP 低於 50%"], ["low", "HP 低於 10%"], ["nomp", "MP 不足"], ["heal", "幫隊友補血"], ["thank", "被隊友補血"]] },
  { title: "倒下與復活", list: [["down", "自己倒下"], ["back", "被復活成功"], ["save", "隊友倒下"]] },
  { title: "中了控制", list: [["stun", "暈眩"], ["freeze", "冰凍"], ["sleep", "睡眠"], ["para", "麻痺"], ["charm", "魅惑"], ["confuse", "混亂"], ["root", "定身"], ["magic", "封印"], ["grab", "被龍王抓住"]] },
  { title: "出招與防守", list: [["burst", "放極限爆發"], ["kill", "打倒敵人"], ["fell", "BOSS 倒地"], ["part", "打壞龍王部位"], ["dodge", "完美閃避"], ["guard", "完美防禦"], ["aim", "被重擊瞄準"], ["raid", "全隊都會被打到"], ["ult", "BOSS 放大招"]] },
  { title: "其他", list: [["idle", "沒事閒聊"], ["win", "戰鬥勝利"], ["lose", "全員倒下"]] },
];
const KEYS = SCENES.flatMap((g) => g.list.map(([k]) => k));

const split = (s) => (s ? s.split("|") : []);
export const roleOf = (u) => (u.tank ? "tank" : u.healer || u.heals ? "heal" : u.kind);
/* intro 是會員在網頁上填的資料 */
export function defaultsOf(u, ev, intro) {
  const me = TALK[u.name] || {}, own = split(me[ev] || CTRL.includes(ev) && me.ctrl), role = split(ROLE[roleOf(u)]?.[ev]), any = split(ROLE.any[ev]);
  if (ev === "idle") { const mine = String(intro?.line || "").trim(), said = mine && [...mine].length <= MAX && clean(mine) || me.q, like = /^[0-5]{8}$/.test(intro?.likes) ? intro.likes : me.like || ""; if (said) own.push(said); LIKES.forEach((l, i) => { if (+like[i] >= 4) own.push(l); }); }
  if (ev === "heal") return [...own, ...role, ...any];
  if (CTRL.includes(ev)) return [...own, ...own, ...any];
  return own.length ? [...own, ...own, ...role] : role.length ? role : any;   // 自己的台詞機會加倍
}
export function linesOf(u, ev, intro) {
  if (!u.man) return ev === "start" && u.foe?.dragon?.say ? [u.foe.dragon.say] : split(DRAGON[ev]);
  return cloud.get(u.name)?.lines[ev] || defaultsOf(u, ev, intro);
}

/* 特別搭檔（data/talk.js 的 DUOS）：duoOf 是搭檔的名字；duo 是搭檔在場時，這個情境的 [他說的話, 對方的回話]。自己改過那個情境的就沒有 */
export const duoOf = (name) => { const d = DUOS.find((x) => x.who.includes(name)); return d ? d.who.find((n) => n !== name) : ""; };
export const duo = (name, ev) => (cloud.get(name)?.lines[ev] ? [] : DUOS.find((x) => x.who.includes(name))?.lines[name]?.[ev] || []);

/* ---------- 資料 ---------- */
const cloud = new Map(), rows = (t) => String(t ?? "").split("\n").map(clean).filter(Boolean).slice(0, ROWS);
const parse = (d) => ({ rev: +d?.rev || 0, lines: Object.fromEntries(KEYS.map((k) => [k, typeof d?.lines?.[k] === "string" ? rows(d.lines[k]) : []]).filter(([, L]) => L.length)) });
const demo = () => typeof location !== "undefined" && new URLSearchParams(location.search).has("demo"), DEMO = "yjcTalkDemo", local = () => { try { return JSON.parse(localStorage.getItem(DEMO)) || {}; } catch { return {}; } };
export async function loadLines() {
  if (demo()) { for (const [n, d] of Object.entries(local())) cloud.set(n, parse(d)); return true; }
  const url = `${globalThis.window?.CAL_EMU ? "http://127.0.0.1:8080" : "https://firestore.googleapis.com"}/v1/projects/ff14-youjinchou/databases/(default)/documents/memberTalk?pageSize=300`;
  try {
    for (let page = ""; ;) {
      const r = await fetch(url + page, { cache: "no-store" }); if (!r.ok) return false;
      const d = await r.json();
      for (const x of d.documents || []) cloud.set(decodeURIComponent(x.name.split("/").pop()), parse({ rev: x.fields?.rev?.integerValue, lines: Object.fromEntries(Object.entries(x.fields?.lines?.mapValue?.fields || {}).map(([k, v]) => [k, v.stringValue])) }));
      if (!d.nextPageToken) return true;
      page = "&pageToken=" + encodeURIComponent(d.nextPageToken);
    }
  } catch { return false; }       // 沒有網路時用上次讀到的或預設台詞
}
async function saveLines(name, lines, M) {
  const d = { lines: Object.fromEntries(Object.entries(lines).map(([k, L]) => [k, L.join("\n")])), by: (M.user.admin && M.user.name !== name ? M.user.name : name).slice(0, 24), rev: (cloud.get(name)?.rev || 0) + 1 };
  if (demo()) { localStorage.setItem(DEMO, JSON.stringify({ ...local(), [name]: d })); cloud.set(name, parse(d)); return; }
  const { F } = M, b = F.writeBatch(M.db || M.ref("memberTalk", name).firestore), at = F.serverTimestamp();
  b.set(M.ref("memberTalk", name), { ...d, at }); b.set(M.ref("memberTalkLog", `${name}_${d.rev}`), { name, ...d, uid: M.user.uid, at });
  await b.commit(); cloud.set(name, parse(d));
}
const mine = (M, name) => !!M?.user && (M.user.admin || M.user.name === name);

/* ---------- 視窗 ---------- */
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const btn = (cls, text, on) => { const b = el("button", cls, text); b.type = "button"; b.onclick = on; return b; };
function css() { if (document.getElementById("blCss")) return; const l = el("link"); l.id = "blCss"; l.rel = "stylesheet"; l.href = new URL("lines.css", import.meta.url); document.head.append(l); }
const same = (a, b) => a.join("\n") === b.join("\n");

export function openLines({ name, intro = {}, unit, member }) {
  css();
  let M = null, can = false, busy = false, warned = false;
  const d = el("dialog", "bl"), title = el("h2", "", `${name}的戰鬥對白`), tip = el("p", "bl-tip"), body = el("div", "bl-body"), say = el("p", "bl-say"), log = el("div", "bl-log"), items = new Map();
  title.id = "blT"; d.setAttribute("aria-labelledby", "blT"); say.setAttribute("role", "status");
  const tell = (t, bad) => { say.textContent = t; say.classList.toggle("bad", !!bad); };
  const base = (k) => [...new Set(defaultsOf(unit, k, intro))], saved = (k) => cloud.get(name)?.lines[k] || base(k);
  for (const g of SCENES) {
    const box = el("div", "bl-grid");
    for (const [k, label] of g.list) {
      const t = el("textarea"), tag = el("em"), err = el("p", "bl-err"), id = "bl-" + k, lab = el("label", "", label), back = btn("bl-back", "改回預設", () => { set(k, base(k)); t.focus(); }), row = el("div", "bl-row", el("div", "bl-head", lab, tag, back), t, err);
      t.id = lab.htmlFor = id; err.id = id + "E"; t.setAttribute("aria-describedby", err.id); t.readOnly = true; t.spellcheck = false; back.setAttribute("aria-label", `${label}改回預設`);
      t.oninput = () => { warned = false; paint(k); }; items.set(k, { t, tag, err, back, row, label }); box.append(row);
    }
    body.append(el("section", "", el("h3", "", g.title), box));
  }
  const value = (k) => { const L = items.get(k).t.value.split("\n").map(tidy).filter(Boolean); return L.length ? L : base(k); };       // 留空就是預設
  const set = (k, L) => { items.get(k).t.value = L.join("\n"); paint(k); };
  const wrong = (L) => (L.length > ROWS ? `最多 ${ROWS} 句，現在 ${L.length} 句。` : L.map((x, i) => ([...x].length > MAX ? `第 ${i + 1} 句有 ${[...x].length} 字，最多 ${MAX} 字。` : "")).find(Boolean) || "");
  function paint(k) {
    const x = items.get(k), L = value(k), own = !same(L, base(k)), bad = wrong(L);
    x.t.rows = Math.max(2, x.t.value.split("\n").length); x.tag.textContent = own ? "自己寫的" : "預設"; x.row.classList.toggle("own", own); x.back.hidden = !can || !own && !!x.t.value.trim(); x.err.textContent = bad; x.t.setAttribute("aria-invalid", !!bad); foot();
  }
  const dirty = () => KEYS.some((k) => !same(value(k), saved(k)));
  const all = btn("bl-b", "全部改回預設", () => { for (const k of KEYS) set(k, base(k)); tell("全部改回預設了，按「儲存」才會生效。"); }), save = btn("bl-b main", "儲存", store), bar = el("div", "bl-bar", say, el("div", "", all, save));
  const foot = () => { all.hidden = save.hidden = !can; save.disabled = busy || !dirty(); all.disabled = busy || KEYS.every((k) => same(value(k), base(k))); };
  const fill = () => KEYS.forEach((k) => set(k, saved(k)));
  async function store() {
    const bad = KEYS.find((k) => wrong(value(k))); if (bad) { items.get(bad).t.focus(); return tell(`「${items.get(bad).label}」還不能存：${wrong(value(bad))}`, 1); }
    const L = Object.fromEntries(KEYS.map((k) => [k, value(k)]).filter(([k, v]) => !same(v, base(k)))), n = Object.values(L).flat().join("\n").length; if (n > TOTAL) return tell(`全部加起來最多 ${TOTAL} 字，現在 ${n} 字，請刪掉一些。`, 1);
    busy = true; foot(); tell("儲存中…");
    try { await saveLines(name, L, M); tell("已儲存。下一場開打時，大家看到的就是新的對白。"); fill(); logs(); }
    catch (e) { console.warn("memberTalk", e.code || e); const rev = cloud.get(name)?.rev || 0; await loadLines(); tell((cloud.get(name)?.rev || 0) !== rev ? "對白剛剛在別的裝置改過了。你現在寫的還在畫面上，再按一次「儲存」會蓋過去。" : "沒有存成功，你寫的內容還在畫面上。請檢查網路後再按一次「儲存」。", 1); }
    busy = false; foot();
  }
  /* 管理者：修改紀錄，可以帶回舊的內容 */
  async function logs() {
    if (!M?.user?.admin || demo()) return;
    try {
      const s = await M.F.getDocs(M.F.query(M.F.collection(M.ref("memberTalkLog", "x").firestore, "memberTalkLog"), M.F.where("name", "==", name))), L = s.docs.map((x) => x.data()).sort((a, b) => b.rev - a.rev);
      log.replaceChildren(...(L.length ? [el("details", "", el("summary", "", `修改紀錄（只有管理者看得到），共 ${L.length} 次`), el("ul", "", ...L.map((r, i) => { const v = parse(r).lines, n = Object.keys(v); return el("li", "", el("b", "", `${r.at.toDate().toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false })}　${r.by}`), el("span", "", n.length ? n.map((k) => `${items.get(k).label}：${v[k].join("／")}`).join("；") : "全部用預設"), ...(i ? [btn("bl-back", "帶回這一版", () => { for (const k of KEYS) set(k, v[k] || base(k)); tell("已帶回舊的內容，按「儲存」才會生效。"); })] : [])); })))] : []));
    } catch (e) { console.warn("memberTalkLog", e.code || e); }
  }
  const close = () => { if (busy) return; if (can && dirty() && !warned) { warned = true; return tell("還有沒儲存的修改。要放棄的話，再按一次「關閉」。", 1); } d.close(); };
  function role() {
    can = mine(M, name); for (const x of items.values()) x.t.readOnly = !can;
    tip.replaceChildren(...(can ? [`一行寫一句，寫好幾句時每次隨機說一句。每句最多 ${MAX} 字，留空就是用預設。儲存後不用審核，所有玩家馬上看得到，請不要寫電話、地址等個人資料。`] : ["這裡列出目前的對白。只有本人和管理者能改：到", Object.assign(el("a", "", "會員列表"), { href: new URL("../members.html", import.meta.url).href }), "打開自己的圖鑑，按「✎ 編輯圖鑑」裡的「編輯戰鬥對白」。"]));
    if (duoOf(name)) tip.append(`和${duoOf(name)}一起出戰時還會互相喊話，自己改過的情境除外。`);
    KEYS.forEach(paint); logs();
  }
  d.append(el("header", "", title, btn("bl-x", "關閉", close)), tip, body, bar); body.append(log);
  d.addEventListener("cancel", (e) => { e.preventDefault(); close(); }); d.addEventListener("close", () => d.remove()); d.addEventListener("keydown", (e) => e.stopPropagation());
  tip.textContent = "讀取中…"; document.body.append(d); d.showModal(); fill();
  Promise.all([loadLines(), Promise.resolve(member).catch(() => null)]).then(([ok, m]) => { if (!d.open) return; M = m; fill(); role(); if (!ok) tell("讀不到最新的對白，畫面上是上次讀到的或預設的內容。", 1); });
  return d;
}
