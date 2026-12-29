/* 一步一步的教學面板，做法照小英雄幻境迷宮的「試玩訓練」（muzha-test/panel.js）：小天使說明、任務清單，真的做到才過關。
   龍王練習（dragonlesson.js）和技能教學（skilllesson.js）共用。
     const L = createLesson(放面板的元素, { label, steps, done, doneText })
       steps(b) 回傳步驟；done() 是最後一步按下按鈕，doneText 是那顆按鈕的字
     開打後 L.start(b)，事件 L.on(t, d)，每格 L.tick()，離開 L.stop()；L.live 是不是正在教學
   每一步：n 清單上的短名（沒寫就用 t）、t 標題、key 按鍵（動作代號，可以用空白隔開幾個，見 keyname.js；其他字照寫）、hold 要按住、x 說明（{動作代號} 會換成按鍵）、need 要做幾次、pic 示範動圖的代號（howto/img）、on(事件, 資料) 回傳 true 算做到一次、go 進到這一步時、off 離開這一步時、
     stay 做到後不自動跳下一步；沒有 need 的是說明，按「下一步」。事件 "tick" 每格一次 */
import { keyOf, onHow } from "./keyname.js";
import { pic } from "../howto/howto.js";

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const btn = (n, f) => { const x = el("button", "", n); x.type = "button"; x.onclick = () => { f(); x.blur(); }; return x; };

export function createLesson(host, { label, steps, done, doneText }) {
  const no = el("small"), t = el("b"), key = el("kbd"), x = el("p"), bar = el("div", "ls-n"), list = el("ol", "ls-l"), prev = btn("上一步", () => go(i - 1)), next = btn("下一步", () => (L[i].last ? done() : go(i + 1))), angel = el("i", "ls-a"), show9 = el("div", "ls-p"), say = el("div", "ls-s", el("header", "", no, t, key), show9, x);
  angel.setAttribute("aria-hidden", "true"); list.setAttribute("aria-label", "全部步驟"); say.setAttribute("aria-live", "polite");
  const box = el("section", "bt-ls", list, el("div", "ls-m", angel, say), el("footer", "", bar, prev, next)); box.hidden = true; box.setAttribute("aria-label", label); host.insertBefore(box, host.querySelector(".bt-over"));
  let b = null, L = [], i = 0, n = 0, wait = 0, did = new Set();
  function paint() {
    const s = L[i], ok = !!s.need && n >= s.need; bar.textContent = !s.need ? "" : ok ? "✓ 做到了！" : s.need > 1 ? `${n}／${s.need}` : "試試看"; bar.classList.toggle("ok", ok);
    [...list.children].forEach((c, k) => { const y = c.firstChild; c.className = did.has(k) ? "ok" : ""; if (k === i) y.setAttribute("aria-current", "step"); else y.removeAttribute("aria-current"); });
  }
  const keys = () => { const s = L[i]; if (!s) return; x.textContent = s.x.replace(/\{(\w+)\}/g, (m, k) => keyOf(k) || m); key.hidden = !s.key; key.textContent = !s.key ? "" : (s.hold ? "按住 " : "") + (s.key.split(" ").every((k) => keyOf(k)) ? s.key.split(" ").map(keyOf).join("，再按 ") : s.key); };
  onHow(keys);
  const show = () => { const c = list.children[i]; if (c) { list.scrollLeft = c.offsetLeft - list.clientWidth / 2 + c.offsetWidth / 2; list.scrollTop = c.offsetTop - list.clientHeight / 2; } };
  function go(k) {
    if (L[i]?.off && k !== i) L[i].off(); if (k > i && !L[i].need) did.add(i); i = Math.max(0, Math.min(L.length - 1, k)); n = 0; wait = 0; const s = L[i]; s.go?.();
    no.textContent = `${i + 1}／${L.length}`; t.textContent = s.t; show9.replaceChildren(...(s.pic ? [pic(s.pic)] : [])); keys(); prev.disabled = !i; next.textContent = s.last ? doneText : s.need ? "跳過" : "下一步"; next.className = s.need ? "" : "main"; paint(); show();
  }
  function on(type, d) {
    const s = L[i]; if (!b || !s?.need || n >= s.need || !s.on(type, d)) return;
    if (++n >= s.need) { did.add(i); if (!s.stay) wait = b.time + 1.6; next.textContent = "下一步"; next.className = "main"; } paint();
  }
  return {
    get live() { return !!b; },
    start(v) { b = v; did = new Set(); L = steps(b); i = 0; list.replaceChildren(...L.map((s, k) => el("li", "", btn(s.n || s.t, () => go(k))))); box.hidden = false; host.classList.add("drill"); go(0); }, on,
    tick() { if (!b) return; on("tick", {}); if (wait && b.time > wait) go(i + 1); },
    stop() { b = null; L = []; box.hidden = true; host.classList.remove("drill"); },
  };
}
