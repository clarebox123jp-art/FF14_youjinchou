/* 成績：累計的寫法、即時排行、頒獎 */
export const COLS = [["right", "答對", "題"], ["pts", "活動分", "分"], ["wrong", "答錯", "題"], ["dmg", "造成傷害", ""], ["heal", "造成治療", ""], ["taken", "受到傷害", ""], ["ctl", "控場時間", "秒"], ["bags", "福袋獎金", " gil"], ["falls", "倒地", "次"]];
const F = ["pts", "right", "wrong", "dmg", "heal", "taken", "ctl", "bags", "falls", "streak", "best", "fn", "fo", "fg", "fr"];      // fn 打過幾場龍王，fo、fg、fr 是輸出、守護、救援的指數加總（norm.js）
import { points } from "./round.js";
export const zero = () => Object.fromEntries(F.map((k) => [k, 0]));
export const pack = (s) => F.map((k) => Math.round((s[k] || 0) * 100) / 100).concat(s.tb || []), open = (a) => ({ ...Object.fromEntries(F.map((k, i) => [k, a?.[i] || 0])), ...(a?.[F.length] ? { tb: a[F.length] } : {}) });      // tb：加賽每題的對錯，例如 "10"
export const nextStreak = (s, r) => (r.ok ? (s?.streak || 0) + 1 : 0);
/* 把這一題的成績加上去 */
export function add(s, r) { s = { ...zero(), ...s }; const k = nextStreak(s, r); return { pts: s.pts + points(r), right: s.right + r.ok, wrong: s.wrong + !r.ok, dmg: s.dmg + r.dmg, heal: s.heal + r.heal, taken: s.taken + r.taken, ctl: s.ctl + r.ctl, bags: s.bags + r.bags, falls: s.falls + r.falls, streak: k, best: Math.max(s.best, k), fn: s.fn + !!r.ix, fo: s.fo + (r.ix?.[0] || 0), fg: s.fg + (r.ix?.[1] || 0), fr: s.fr + (r.ix?.[2] || 0), ...(s.tb ? { tb: s.tb } : {}) }; }
const tb = (x) => x.tb || "", ahead = (p, q, k) => p[k] > q[k] || k === "right" && p.right === q.right && tb(p) > tb(q);
export const sorted = (list, k = "right") => list.slice().sort((p, q) => q[k] - p[k] || (k === "right" && tb(p) !== tb(q) ? (tb(p) > tb(q) ? -1 : 1) : 0) || q.pts - p.pts || q.right - p.right || q.dmg - p.dmg || (p.key < q.key ? -1 : 1));
/* 名次：一樣多就同名次 */
export const rankOf = (L, x, k = "right") => 1 + L.filter((p) => ahead(p, x, k)).length;

/* 獎金名次（使用者 2026-12-28 指定）：只看答對題數；前三名同分就加賽，最多 TIES 題，還同分就並列，平分那幾個名次的獎金。
   前三名 100、80、60 萬 gil，其他答滿 JOIN 題的人各 20 萬；第四名以後的名次就算 20 萬，所以並列第三的人不會分得比參加獎少。
   主辦人不列名次；同一個遊戲 ID 只算成績最好的那一份 */
export const PRIZE = [1000000, 800000, 600000], GIFT = 200000, JOIN = 10, TIES = 3;
export function contest(L) { const by = new Map(); for (const x of sorted(L)) if (!by.has(x.name)) by.set(x.name, x); return [...by.values()]; }
/* 還要加賽的人：同名次不只一人，而且碰到前三名。L 要先過 contest */
export const tied = (L) => { const n = new Map(); for (const x of L) { const r = rankOf(L, x); n.set(r, (n.get(r) || 0) + 1); } return L.filter((x) => { const r = rankOf(L, x); return x.right > 0 && r <= 3 && n.get(r) > 1; }); };
/* 門檻照實際算分的題數調整：參加獎要答滿一半（最多 JOIN 題），鬥士獎要打過五分之一（最多 FIGHTS 場、最少 1 場）。30 題就是 10 題和 4 場，提早結束時才會變少 */
export const joinAt = (n) => Math.max(1, Math.min(JOIN, Math.ceil(n / 2))), fightAt = (n) => Math.max(1, Math.min(FIGHTS, Math.ceil(n / 5)));
export function prizes(L, join = JOIN) {
  return L.map((x) => { const r = rankOf(L, x), n = L.filter((p) => rankOf(L, p) === r).length, done = x.right + x.wrong; let gil = 0; if (r <= 3 && x.right > 0) { for (let i = r; i < r + n; i++) gil += PRIZE[i - 1] ?? GIFT; gil = Math.floor(gil / n); } else if (done >= join) gil = GIFT; return { x, r, n, done, gil, top: r <= 3 && x.right > 0 }; });
}
/* 鬥士獎（使用者 2026-12-28 選定）：最強輸出、最佳守護、最佳救援各一名，各 30 萬。看每場平均，至少打過 FIGHTS 場龍王；
   知識榜前三名不重複領，一個人最多拿一項。和同職業的平均比，所以選哪個職業都有機會 */
export const FIGHT = 300000, FIGHTS = 4, FIGHTERS = [["fo", "最強輸出"], ["fg", "最佳守護"], ["fr", "最佳救援"]];
export function fighters(W, least = FIGHTS) {
  const used = new Set(W.filter((w) => w.top).map((w) => w.x.key)); return FIGHTERS.map(([k, n]) => { const avg = (x) => x[k] / x.fn, w = W.filter((w) => !used.has(w.x.key) && w.x.fn >= least && w.x[k] > 0).sort((a, b) => avg(b.x) - avg(a.x) || b.x.right - a.x.right || (a.x.key < b.x.key ? -1 : 1))[0]; if (!w) return { n, x: null }; used.add(w.x.key); return { n, x: w.x, v: Math.round(avg(w.x) * 100) / 100, gil: FIGHT }; });
}
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((x) => x || x === 0)); return e; };
export const num = (v) => (Math.round(v * 10) / 10).toLocaleString("en-US");

/* 右邊的即時排行；data() 回傳 [{ key, name, me, ...成績 }] */
/* money()：現在是不是有福袋獎金的比賽；有的話，看哪一項排行都在最右邊加上每人撿到的福袋獎金（使用者 2026-12-29） */
export function createBoard(data, money) {
  let k = "right", shut = innerWidth < 760, next = 0; const ol = el("ol"), sel = el("select"), fold = el("button", ""), box = el("section", "ox-rank", el("div", "ox-rank-h", sel, fold), ol); fold.type = "button"; box.setAttribute("aria-label", "即時排行"); sel.setAttribute("aria-label", "看哪一項");
  sel.append(...COLS.map(([v, n]) => new Option(v === "right" ? "答對排行（獎金）" : n + "排行", v))); sel.onchange = () => { k = sel.value; sel.blur(); next = 0; paint(); }; fold.onclick = () => { shut = !shut; next = 0; paint(); fold.blur(); };
  function paint(now = performance.now()) {
    if (now < next) return; next = now + 300; fold.textContent = shut ? "排行" : "收起"; box.classList.toggle("shut", shut); ol.hidden = sel.hidden = shut; if (shut) return;
    const L = sorted(data(), k), top = L.slice(0, 10), i = L.findIndex((x) => x.me); if (i > 9) top[9] = L[i]; const cash = k !== "bags" && (!!money?.() || L.some((x) => x.bags > 0)); const max = Math.max(1, L[0]?.[k] || 0), unit = COLS.find((c) => c[0] === k)[2];
    while (ol.children.length > top.length) ol.lastChild.remove(); while (ol.children.length < top.length) ol.append(el("li", "", el("i"), el("em"), el("span"), el("b"), el("small")));
    top.forEach((x, j) => { const li = ol.children[j], [bar, em, name, v, gil] = li.children, r = rankOf(L, x, k); li.className = x.me ? "me" : ""; bar.style.transform = `scaleX(${x[k] / max})`; em.textContent = r; name.textContent = x.name; v.textContent = num(x[k]) + unit; gil.hidden = !cash; if (cash) gil.textContent = num(x.bags || 0) + " gil"; }); box.classList.toggle("cash", cash);
  }
  return { box, paint, now() { next = 0; paint(); }, see(v) { k = sel.value = v; next = 0; } };
}

/* 頒獎：每項第一名的稱號，數字是 0 就不發；一個人可以拿好幾個 */
const TITLE = [["pts", "全能王", "活動分"], ["dmg", "傷害王", "造成傷害"], ["heal", "治療王", "造成治療"], ["taken", "銅牆鐵壁", "受到傷害"], ["ctl", "控場大師", "控場時間"], ["best", "連勝王", "最長連續答對"], ["bags", "撿寶王", "福袋獎金"], ["wrong", "烏鴉嘴", "答錯題數"], ["falls", "最愛躺地板", "倒地次數"]];
export const titles = (L) => TITLE.map(([k, n, d]) => { const x = sorted(L, k)[0]; return x && x[k] > 0 ? { k, n, d, x, v: num(x[k]) + ({ ctl: " 秒", best: " 題", bags: " gil", pts: " 分", wrong: " 題", falls: " 次" }[k] || "") } : null; }).filter(Boolean);
export function table(L) {
  let k = "right"; const t = el("table", "ox-table"), draw = () => { t.replaceChildren(el("thead", "", el("tr", "", el("th", "", "名次"), el("th", "", "友人"), ...COLS.map(([c, n]) => { const b = el("button", "", n), th = el("th", c === k ? "on" : "", b); b.type = "button"; b.onclick = () => { k = c; draw(); t.querySelectorAll("th button")[COLS.findIndex((x) => x[0] === c)].focus(); }; th.setAttribute("aria-sort", c === k ? "descending" : "none"); return th; }))), el("tbody", "", ...sorted(L, k).map((x) => el("tr", x.me ? "me" : "", el("td", "", String(rankOf(L, x, k))), el("th", "", x.name), ...COLS.map(([c]) => el("td", c === k ? "on" : "", num(x[c]))))))); }; draw(); return t;
}
