/* 開戰前的準備確認視窗（左邊、透明背景）和畫面中間的倒數大數字。規則在 ready.js，由 play.js 每格呼叫 paint
   paint(gate, rows, me)：rows 是 [{ n 名字, by 誰在操作, s: ok 好了、wait 還沒、load 載入中、ai 電腦 }]；me：ask 要按確認、done 按過了、watch 觀戰 */
import { countBeep } from "./sound.js";
import { COUNT } from "./ready.js";

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const SAY = { ok: "準備好了", wait: "確認中", load: "載入中", ai: "電腦" }, MARK = { ok: "✓", wait: "…", load: "…", ai: "✓" };
export function createReadyBox(stage, confirm) {
  const go = el("button", "", el("b", "", "準備完成"), el("kbd", "", "F")), list = el("ul"), note = el("p"), title = el("h2", "", "準備確認"), box = el("div", "bt-rd", title, list, go, note), num = el("div", "bt-cd"); let was = "", shown = 0;
  go.type = "button"; box.hidden = num.hidden = true; box.setAttribute("role", "group"); box.setAttribute("aria-label", "準備確認"); num.setAttribute("role", "timer"); go.onclick = () => { confirm(); go.blur(); }; stage.append(box, num);
  return {
    paint(gate, rows, me) {
      const ph = gate?.ph || "go"; box.hidden = ph !== "check"; num.hidden = ph !== "count"; stage.classList.toggle("ready", ph === "check"); stage.classList.toggle("count", ph === "count");
      if (ph === "count") { const n = Math.max(1, Math.min(COUNT, Math.ceil(gate.left))); if (n !== shown) { shown = n; num.replaceChildren(el("b", "", String(n))); countBeep(n); } return; }
      if (ph === "go") { if (shown) { shown = 0; countBeep(0); } was = ""; return; }
      shown = 0; const L = rows(), need = L.filter((r) => r.s === "wait" || r.s === "load").length, left = Number.isFinite(gate.left) ? Math.ceil(gate.left) : 0;
      const text = L.some((r) => r.s === "load") && !gate.moved ? "等大家載入好" : `${me === "ask" ? "" : me === "watch" ? "你在觀戰，不用確認。" : `等其他 ${need} 位確認。`}${left ? `${left} 秒後自動開始` : ""}`, key = JSON.stringify([L, me, text]); if (key === was) return; was = key;
      list.replaceChildren(...L.map((r) => el("li", r.s, el("i", "", MARK[r.s]), el("span", "", r.n, ...(r.by && r.by !== r.n ? [el("small", "", r.by)] : [])), el("em", "", SAY[r.s])))); go.hidden = me !== "ask"; note.textContent = text; note.hidden = !text;
    },
  };
}
