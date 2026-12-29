/* 正式賽結束後的發獎清單（使用者 2026-12-29：「活動結束要抽獎和發參加獎時列出所有玩家的總答題數，gm勾選是否發獎」），只有小克瑞爾和管理者看得到。
   一份清單 S：{ at, id 房間.第幾場, join 參加獎要答滿幾題, head 名次獎和鬥士獎的文字, base 這兩種獎合計多少, rows [{ n 名字, done 總答題數, right 答對, wrong 答錯, top 名次獎的文字, off 1 是結束時不在線上, luck 福袋獎金, c 名次獎和鬥士獎合計, d [參加獎, 抽獎] 程式的預設 }], j { 名字: [參加獎, 抽獎] } 管理者改過的 }
   j 優先於 d。清單存在這個瀏覽器三天；主持人勾的另外記在這一場的成績裡（app.js 的 saveGift），換一台電腦進同一個房間也看得到 */
import { GIFT } from "./rank.js";
import { DEMO } from "../draw/net.js";
const KEY = DEMO ? "oxGiftDemo" : "oxGift", KEEP = 3 * 864e5;
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((x) => x || x === 0)); return e; };
export const wan = (g) => (g % 10000 ? g.toLocaleString("en-US") : g / 10000 + " 萬") + " gil";
export const picked = (S, r, i) => !!(S.j[r.n]?.[i] ?? r.d[i]), chosen = (S, i) => S.rows.filter((r) => picked(S, r, i)).map((r) => r.n);
export function keep(S) { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 不能存就算了 */ } }
export function kept() { try { const S = JSON.parse(localStorage.getItem(KEY)); return S?.rows && Date.now() - S.at < KEEP ? S : null; } catch { return null; } }
/* 可以貼到 DC 的文字 */
export const joinText = (S) => { const L = chosen(S, 0); return [`參加獎每人 ${wan(GIFT)}，共 ${L.length} 人：`, ...L].join("\n"); };
/* 每個人該拿多少（不含福引） */
export const dueOf = (S, r) => (r.c || 0) + (r.luck || 0) + (picked(S, r, 0) ? GIFT : 0), gil = (n) => n.toLocaleString("en-US");
export const eachText = (S) => ["每人合計（名次獎、鬥士獎、參加獎、福袋獎金，不含福引）：", ...S.rows.map((r) => [r, dueOf(S, r)]).filter(([, n]) => n).sort((p, q) => q[1] - p[1]).map(([r, n]) => `${r.n}　${gil(n)} gil`)].join("\n");
export function cashText(S) {
  const no = S.rows.filter((r) => !r.top && !picked(S, r, 0)), n = chosen(S, 0).length, K = S.rows.filter((r) => r.luck).sort((p, q) => q.luck - p.luck), lucky = K.reduce((s, r) => s + r.luck, 0);
  return [`🎍 知識就是力量之福袋與龍王爭奪戰　得獎名單${DEMO ? "（試玩）" : ""}`, ...S.head, ...(n ? ["", joinText(S)] : []), ...(no.length ? ["", `沒有參加獎：${no.map((r) => `${r.n}（答 ${r.done} 題）`).join("、")}`] : []), ...(K.length ? ["", `福袋獎金（另外加發），共 ${K.length} 人：`, ...K.map((r) => `${r.n}　${gil(r.luck)} gil`)] : []), "", `總共 ${wan(S.base + n * GIFT + lucky)}（不含福引）`].join("\n");
}

/* save(S) 每次勾選後呼叫；buttons(S) 是下面的按鈕 */
export function giftBox(S, { save, buttons, tip = "" }) {
  const sum = el("p", "ox-gift-n"), body = el("tbody"), heads = [], boxes = [], dues = []; sum.setAttribute("role", "status");
  const count = () => { const a = chosen(S, 0).length, b = chosen(S, 1).length; sum.textContent = `共 ${S.rows.length} 人玩過。參加獎 ${a} 人，共 ${wan(a * GIFT)}；抽獎 ${b} 人；福袋獎金共 ${wan(S.rows.reduce((s, r) => s + (r.luck || 0), 0))}。`; dues.forEach(([x, r]) => { x.textContent = gil(dueOf(S, r)); }); heads.forEach((h, i) => { h.checked = S.rows.length > 0 && S.rows.every((r) => picked(S, r, i)); h.indeterminate = !h.checked && S.rows.some((r) => picked(S, r, i)); }); boxes.forEach(([x, r, i]) => { x.checked = picked(S, r, i); }); };
  const mark = (r, i, v) => { const now = [picked(S, r, 0), picked(S, r, 1)]; now[i] = v; S.j[r.n] = now.map(Number); };
  const tick = (label, f) => { const x = el("input"); x.type = "checkbox"; x.setAttribute("aria-label", label); x.onchange = () => { f(x.checked); count(); save(S); }; return x; };
  const head = ["參加獎", "抽獎資格"].map((t, i) => { const x = tick(`${t}全選`, (v) => S.rows.forEach((r) => mark(r, i, v))); heads.push(x); return el("th", "ck", el("label", "", x, t)); });
  body.append(...S.rows.map((r) => el("tr", "", el("th", "", r.n, r.off ? el("small", "", "結束時不在線上") : ""), el("td", "", String(r.done)), el("td", "", String(r.right)), el("td", "top", r.top || ""), el("td", "", gil(r.luck || 0)), ...[0, 1].map((i) => { const x = tick(`${r.n}${i ? "抽獎資格" : "參加獎"}`, (v) => mark(r, i, v)); boxes.push([x, r, i]); return el("td", "ck", el("label", "", x)); }), (() => { const x = el("td", "due"); dues.push([x, r]); return x; })())));
  const back = el("button", "cal-b", "全部改回預設"); back.type = "button"; back.onclick = () => { S.j = {}; count(); save(S); }; count(); Object.defineProperty(S, "redraw", { value: count, configurable: true, writable: true });      // 不會存進去
  return el("section", "ox-gift", el("h3", "", "發獎清單（只有管理者看得到）"), el("p", "", `答滿 ${S.join} 題的先勾好了，要不要發由你決定。勾選會自動存起來。合計包含名次獎、鬥士獎、參加獎和福袋獎金，不含福引。${tip}`), sum, el("div", "ox-tw", el("table", "ox-table", el("thead", "", el("tr", "", el("th", "", "友人"), el("th", "", "總答題數"), el("th", "", "答對"), el("th", "", "名次獎"), el("th", "", "福袋獎金"), ...head, el("th", "", "合計 gil"))), body)), el("div", "ox-end-b", ...buttons(S), back));
}
