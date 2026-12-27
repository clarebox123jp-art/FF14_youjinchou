/* 個人頁左下角、小人旁邊的木樁人：點「練功場」用視窗打開 battle/dojo.html，由這位會員上場打木樁
   視窗開著時換成酒吞童子的音樂，關掉換回圖鑑的音樂（同一個播放器，不會兩首一起播） */
import { MEN } from "./battle/data/men.js";

const TUNE = "audio/練功場BGM.mp3";
let win = null, before = null;           // before：圖鑑原本的音樂和播到哪裡
const site = () => (typeof bgm === "undefined" ? null : bgm);      // main.js 的播放器
function tune(src, at = 0) {
  const p = site(); if (!p) return;
  const go = !p.paused; p.src = src; if (at) p.currentTime = at;
  if (go) p.play().catch(() => {});
}
function open(name) {
  if (win) return;
  const from = document.activeElement, frame = document.createElement("iframe");
  win = document.createElement("dialog"); win.className = "dojo-win"; win.setAttribute("aria-label", `${name} 的練功場`);
  frame.title = "練功場"; frame.src = `battle/dojo.html?m=${encodeURIComponent(name)}`;
  frame.addEventListener("load", () => frame.contentWindow.focus());
  win.append(frame);
  win.addEventListener("cancel", (e) => { e.preventDefault(); e.stopPropagation(); win.close(); });
  win.addEventListener("close", (e) => { e.stopPropagation(); win.remove(); win = null; if (before) tune(...before); before = null; from?.focus({ preventScroll: true }); });
  document.body.append(win); win.showModal();
  const p = site(); if (p) { before = [p.src, p.currentTime]; tune(TUNE); }
}
/* 給 dojo.js 用：關視窗、開關音樂（flip 是真的才切換），回傳現在有沒有開 */
window.dojoHost = {
  close: () => win?.close(),
  music(flip) { if (flip) document.getElementById("audioBtn")?.click(); return localStorage.getItem("musicOn") === "true"; },
};

export function placeDojo(card, name) {
  const lane = card.querySelector(":scope > .walk-lane");
  if (!lane || lane.querySelector(".dojo-go") || !MEN.some(([n]) => n === name)) return;
  const b = document.createElement("button"), sign = document.createElement("span");
  b.type = "button"; b.className = "dojo-go"; b.setAttribute("aria-label", `練功場：讓 ${name} 打木樁`);
  sign.textContent = "練功場"; b.append(sign); b.onclick = () => open(name);
  lane.classList.add("has-dojo"); lane.append(b);
}
