/* 搖桿設定視窗：操作說明、自訂按鍵、恢復預設。勇者和龍王各一頁 */
import { ACTS, D, KINDS, capture, codeOf, longName, nameOf, resetKeys } from "./pad.js";
import { onHow } from "./keyname.js";

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const btn = (cls, n, f) => { const b = el("button", cls, n); b.type = "button"; b.onclick = f; return b; };
export function openPadSet(set = "man") {
  const d = el("dialog", "bt-dlg pad-set"), h = el("h2", "", "搖桿設定"), say = el("p", "pad-say"), box = el("div"), tabs = el("div", "pad-tabs"); h.id = "padT"; d.setAttribute("aria-labelledby", "padT"); say.setAttribute("role", "status"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "角色");
  const row = (k, t, x) => { const th = el("th", "", el("kbd", "", k)); th.scope = "row"; return el("tr", "", th, el("td", "", el("b", "", t)), el("td", "", x)); };
  function paint(focus) {
    const cf = D.kind === "xb" ? 0 : 1, dr = set === "dragon";
    tabs.replaceChildren(...[["man", "當勇者"], ["dragon", "當龍王"]].map(([k, n]) => { const b = btn("", n, () => { set = k; say.textContent = ""; paint(k); }); b.dataset.s = k; b.setAttribute("aria-pressed", k === set); return b; }));
    const keys = el("ul", "pad-keys", ...ACTS[set].map(([id, n]) => { const b = btn("", longName(codeOf(set, id)), () => { if (!capture(set, id, (t) => { say.textContent = t; paint(id); })) { say.textContent = "還沒偵測到手把。接上後先按一下手把上的任一顆鍵。"; return; } b.textContent = "請按新的按鍵…"; b.classList.add("wait"); say.textContent = `可以按一顆，或先按住一顆再按另一顆。按 ${nameOf(9)} 取消。`; }); b.dataset.s = id; b.setAttribute("aria-label", `${n}，現在是 ${b.textContent}，按一下更改`); return el("li", "", el("span", "", n), b); }));
    const t = el("table", "", el("tbody", "", row("左類比", "移動", dr ? "出招時不能移動。" : "推到底 1 秒開始跑。"), row("右類比", dr ? "瞄準" : "換鎖定的對象", dr ? "推住就瞄準那個方向，放開就鎖定那邊的人。沒有鎖定時自動瞄準最近的人。" : "往敵人的方向撥一下。沒有鎖定時自動打最近的。按住招式詠唱時，改成推著目標圓圈走。"), row(nameOf(9), "開始、暫停、繼續", "這顆鍵不能改。"), row(`${nameOf(cf)}／${nameOf(1 - cf)}`, "選單的確定／返回", "十字鍵或左類比移動框框，右類比捲動。"), row(`${nameOf(4)}／${nameOf(5)}`, "切換分頁", "選單上方有分頁時可以用。"), row("十字←／十字→", "教學的上一步／下一步", "只在技能教學和龍王練習時。")));
    box.replaceChildren(el("p", "", D.has ? `目前接的是 ${KINDS[D.kind]} 手把。點按鍵可以更改，跟別的動作重複時會互換。` : "還沒偵測到手把。接上後先按一下手把上的任一顆鍵，這裡會換成你那支手把的按鍵名稱。"), keys, btn("cal-b", "恢復預設", () => { resetKeys(set); say.textContent = "已恢復預設。"; paint("reset"); }), el("h3", "", "其他操作"), el("div", "bt-how", t));
    box.querySelector(":scope > .cal-b").dataset.s = "reset"; if (focus) d.querySelector(`[data-s="${focus}"]`)?.focus({ preventScroll: true });
  }
  const x = btn("bt-x", "關閉", () => d.close()), off = onHow(() => { if (!D.cap) paint(document.activeElement?.dataset?.s); });
  d.append(el("header", "", el("span"), h, x), tabs, say, box); paint(); d.onclick = (e) => { if (e.target === d) d.close(); }; d.addEventListener("keydown", (e) => e.stopPropagation());
  d.addEventListener("close", () => { off(); D.cap = null; d.remove(); }); document.body.append(d); d.showModal(); return d;
}
