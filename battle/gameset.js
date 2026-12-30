/* 遊戲設定視窗：幻想副本挑戰、練功場、跨年問答、活動場景 PVP 共用，存在這台裝置的 localStorage（gameset）。
   GS.keep：完整詠唱唸滿後先維持著，放開按鍵才施展、扣 MP（使用者 2026-12-30，沒勾時唸滿就自動施展）
   openGameSet()：打開視窗；setButton(音效鈕, 打開前後要做的事)：在音效鈕旁邊加「設定」鈕，跟著它一起顯示或隱藏 */
const KEY = "gameset", el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export const GS = { keep: false, ...(() => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === "object" ? { keep: v.keep === true } : {}; } catch { return {}; } })() };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(GS)); } catch { /* 存不了就只有這次有效 */ } };

export function openGameSet(done = () => {}) {
  const d = el("dialog", "bt-dlg game-set"), h = el("h2", "", "遊戲設定"), x = el("button", "bt-x", "關閉"), box = el("input"); h.id = "gsT"; d.setAttribute("aria-labelledby", "gsT"); x.type = "button"; x.onclick = () => d.close();
  box.type = "checkbox"; box.checked = GS.keep; box.onchange = () => { GS.keep = box.checked; save(); };
  d.append(el("header", "", el("span"), h, x), el("label", "gs-row", box, el("span", "", el("b", "", "詠唱唸滿後，等我放開按鍵才施展"), el("small", "", "勾選後，唸滿會一直維持著，可以繼續移動目標圓圈，放開招式鍵才施展並消耗 MP。沒勾選時，唸滿就自動施展。"))), el("p", "bt-tip", "這個設定只記在這台裝置，副本挑戰、練功場、跨年問答和活動場景 PVP 都適用。"));
  d.onclick = (e) => { if (e.target === d) d.close(); }; d.addEventListener("keydown", (e) => e.stopPropagation()); d.addEventListener("close", () => { d.remove(); done(); }); document.body.append(d); d.showModal(); box.focus({ preventScroll: true }); return d;
}
export function setButton(snd, before = () => {}, after = () => {}) {
  const x = el("button", snd.className, "設定"), same = () => { x.hidden = snd.hidden; }; x.type = "button"; x.className = snd.className; x.title = "遊戲設定"; x.onclick = () => { x.blur(); before(); openGameSet(after); }; snd.after(x); same(); new MutationObserver(same).observe(snd, { attributes: true, attributeFilter: ["hidden"] }); return x;
}
