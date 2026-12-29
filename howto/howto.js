/* 圖文玩法教學：一張實際遊戲畫面＋按鍵＋一句話（使用者 2026-12-29：「都改成圖文並茂解說版，現在字太多了」）。
     <div data-howto="battle"></div>   內容在 data.js；網頁引用 howto.css 和這個檔案就好
   ‧ 每張圖有 img/<代號>.webp（會動）和 img/<代號>_s.webp（靜止）；系統設定「減少動態效果」的人看到靜止的
   ‧ 按鍵名稱照玩家現在用的鍵盤、觸控或手把換（battle/keyname.js）
   ‧ 卡片寫不下的細節放在網頁裡的 [data-howto-more]，會變成最後一個分頁 */
import { GUIDES, STILL } from "./data.js";
import { how, keyOf, onHow } from "../battle/keyname.js";

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const src = (k) => new URL(`img/${k}.webp`, import.meta.url).href;
export function pic(k, alt = "") {
  const i = el("img"), p = el("picture"); i.alt = alt; i.width = 360; i.height = 225; i.loading = "lazy"; i.decoding = "async"; i.src = src(STILL.has(k) ? k + "_s" : k);
  if (!STILL.has(k)) { const s = el("source"); s.media = "(prefers-reduced-motion: reduce)"; s.srcset = src(k + "_s"); p.append(s); } p.append(i); return p;
}
/* key：鍵盤的寫法（| 隔開幾顆）；k：動作代號，觸控和手把時改用那邊的叫法 */
const caps = (c) => { const pad = how() !== "key", t = pad ? (c.k || "").split(" ").map(keyOf).filter(Boolean) : (c.key || "").split("|").filter(Boolean); return t.map((x) => el("kbd", "", x)); };
function card(c) {
  const top = c.img ? pic(c.img, c.alt || `${c.t}的示範畫面`) : el("div", "ht-b"); if (!c.img) { top.setAttribute("aria-hidden", "true"); if (c.pic) { const i = el("img"); i.src = new URL(c.pic, new URL("../", import.meta.url)).href; i.alt = ""; i.loading = "lazy"; top.append(i); } else if (c.svg) top.innerHTML = c.svg; else top.textContent = c.icon; }
  const k = el("span"), x = el("p"), paint = () => { k.replaceChildren(...caps(c)); x.textContent = how() !== "key" && c.tx || c.x; }; paint(); if (c.k || c.tx) onHow(paint);
  return el("li", "ht-c", top, el("div", "ht-t", el("b", "", c.t), k, x));
}
const strip = (L) => el("ul", "ht-k", ...L.map(([k, t]) => el("li", "", ...k.split("|").map((x) => el("kbd", "", x)), t)));
const block = (g) => [...(g.t ? [el("h3", "", g.t)] : []), ...(g.cards ? [el("ul", "ht-g", ...g.cards.map(card))] : []), ...(g.keys ? [strip(g.keys)] : [])];
let no = 0;
export function mount(root) {
  const G = GUIDES[root.dataset.howto], more = root.parentElement.querySelector("[data-howto-more]"), T = [...G.tabs, ...(more ? [{ n: more.dataset.howtoMore, el: more }] : [])], id = `ht${++no}`; root.classList.add("ht");
  const P = T.map((t, i) => { const p = el("div", "ht-p"); p.id = `${id}p${i}`; if (t.el) p.append(t.el); else p.append(...t.groups.flatMap(block)); return p; });
  if (more) more.hidden = false; if (T.length < 2) return root.replaceChildren(...P);
  const B = T.map((t, i) => { const b = el("button", "", t.n); b.type = "button"; b.id = `${id}t${i}`; b.setAttribute("role", "tab"); b.setAttribute("aria-controls", P[i].id); P[i].setAttribute("role", "tabpanel"); P[i].setAttribute("aria-labelledby", b.id); return b; });
  const open = (n) => B.forEach((b, i) => { b.setAttribute("aria-selected", i === n); b.tabIndex = i === n ? 0 : -1; P[i].hidden = i !== n; }), bar = el("div", "ht-tabs", ...B); bar.setAttribute("role", "tablist"); bar.setAttribute("aria-label", "玩法教學");
  bar.onclick = (e) => { const i = B.indexOf(e.target.closest("button")); if (i >= 0) open(i); };
  bar.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (B.indexOf(document.activeElement) + d + B.length) % B.length; open(i); B[i].focus(); };
  open(0); root.replaceChildren(bar, ...P);
}
document.querySelectorAll("[data-howto]").forEach(mount);
