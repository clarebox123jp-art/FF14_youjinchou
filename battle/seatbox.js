/* 觀戰的人用的「接手電腦角色」面板（下方中間）；由 play.js 每格呼叫 paint(list)，list 是 null（不用顯示）或 [{ s 座位, n 名字, job 職業, out 倒下了, want 已經按了 }]。
   按下去呼叫 take(s)，能不能接手由房主這台決定（online.js 的 compose） */
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export function createSeatBox(stage, take) {
  const list = el("ul"), box = el("div", "bt-tk", el("h2", "", "你在觀戰，可以直接接手電腦操作的角色"), list); let was = "";
  box.hidden = true; box.setAttribute("role", "group"); box.setAttribute("aria-label", "接手電腦角色"); stage.append(box);
  return {
    paint(L) {
      box.hidden = !L?.length; const key = JSON.stringify(L || []); if (box.hidden || key === was) return; was = key;
      const keep = document.activeElement?.dataset?.take; list.replaceChildren(...L.map((r) => { const x = el("button", r.want ? "want" : "", el("b", "", r.n), el("span", "", r.want ? "接手中…" : r.out ? `${r.job}（倒下）` : r.job)); x.type = "button"; x.dataset.take = r.s; x.disabled = L.some((q) => q.want); x.onclick = () => { x.blur(); take(r.s); }; return el("li", "", x); }));
      if (keep !== undefined) list.querySelector(`[data-take="${keep}"]`)?.focus({ preventScroll: true });
    },
  };
}
