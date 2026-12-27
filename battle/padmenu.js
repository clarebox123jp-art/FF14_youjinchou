/* 用手把操作選單：找出現在最上面的畫面、移動框框、確定、返回、切分頁、捲動，和按鈕旁邊的手把提示。由 pad.js 每格呼叫 */
import { play } from "./sound.js";
import { how } from "./keyname.js";
import { D, short } from "./pad.js";

const SEL = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), summary, [tabindex='0']";
const $ = (q) => document.querySelector(q), seen = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; };
/* 最上面的畫面；正在對戰回傳 null */
export function layerOf(stage) {
  const d = [...document.querySelectorAll("dialog[open]")].at(-1); if (d) return d;
  const ld = $(".ld-b")?.parentElement; if (seen(ld)) return ld;
  if (stage.hidden) return document.body;
  const over = $("#over"); if (over && !over.hidden) return over;
  const help = $("#help"); if (help && !help.hidden) return $(".dj-head").parentElement;   // 練功場：說明和上面那排按鈕一起
  return null;
}
const list = (L, stage) => [...L.querySelectorAll(SEL)].filter((e) => seen(e) && !e.closest("[inert]") && !(L === stage.parentElement && !stage.hidden && !e.closest(".dj-head, #help")));
const main = (L, B) => B.find((x) => x.id === "helpX" || x.id === "go") || B.find((x) => x.matches(".main:not([aria-pressed])")) || B.find((x) => x.id === "ov1") || B[0];
const put = (e) => { document.documentElement.classList.add("pad-nav"); e.focus({ preventScroll: true }); e.scrollIntoView({ block: "nearest", inline: "nearest" }); };
/* 先找同一排（或同一欄）裡最近的，沒有才找那個方向上斜的 */
function step(B, cur, dx, dy) {
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bd = 1e9;
  for (const same of [true, false]) {
    for (const b of B) { if (b === cur) continue; const q = b.getBoundingClientRect(), gap = dx > 0 ? q.left - r.right : dx < 0 ? r.left - q.right : dy > 0 ? q.top - r.bottom : r.top - q.bottom; if (gap < -6) continue;
      const ov = dx ? Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) : Math.min(r.right, q.right) - Math.max(r.left, q.left); if (same ? ov <= 4 : ov > 4) continue; if (!same && dx) continue;   // 左右不跳到別排
      const x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, d = Math.max(0, gap) + Math.abs(dx ? y : x) * (same ? .3 : .6); if (d < bd) { bd = d; best = b; } }
    if (best) return best;
  }
  return null;
}
const fire = (e) => { for (const t of ["input", "change"]) e.dispatchEvent(new Event(t, { bubbles: true })); };
const can = (e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY);
function scroller(L) { for (let n = document.activeElement; n && n !== document.body; n = n.parentElement) if (L.contains(n) && can(n)) return n; return can(L) ? L : [...L.querySelectorAll("*")].find(can) || document.scrollingElement; }
const TABS = "#roles, .cls-tabs, .pad-tabs", on = (b) => ["aria-checked", "aria-pressed", "aria-selected"].some((a) => b.getAttribute(a) === "true");
const tabsOf = (L) => [...L.querySelectorAll(TABS)].find(seen);
function back(L) {
  if (L.matches("dialog")) { const x = L.querySelector(".bt-x, .cls-x"); if (x) x.click(); else if (L.dispatchEvent(new Event("cancel", { cancelable: true }))) L.close(); return; }
  if (L.id === "over") { if ($("#ov1").textContent === "繼續") $("#ov1").click(); return; }
  if ($("#help") && !$("#help").hidden) return $("#helpX").click();
  const ld = L.querySelector(".ld-b button:not([hidden])"); if (ld) ld.click();
}
let nav = 0, navT = 0, was = null;
export function menuTick(L, { B, edge, ax, ay, rx, ry, ok, no, stage }) {
  if (how() !== "pad") return; const now = performance.now(), E = list(L, stage); let cur = E.includes(document.activeElement) ? document.activeElement : null;
  if (L !== was || !cur) { if (L !== was || document.documentElement.classList.contains("pad-nav")) { const t = L !== was && cur || E.length && main(L, E); if (t) put(cur = t); } was = L; }
  const dx = (B[15] ? 1 : B[14] ? -1 : 0) || (Math.abs(ax) > .6 ? Math.sign(ax) : 0), dy = (B[13] ? 1 : B[12] ? -1 : 0) || (Math.abs(ay) > .6 ? Math.sign(ay) : 0);
  if (!dx && !dy) nav = 0; else if (!nav || now - navT > (nav === 1 ? 380 : 160)) {
    nav++; navT = now; const a = cur;
    if (!a) { if (E.length) put(main(L, E)); }
    else if (dx && a.type === "number") { a.value = Math.max(+a.min || 0, Math.min(+a.max || 999, (+a.value || 0) + dx * (nav > 6 ? 5 : 1))); fire(a); }
    else if (dx && a.type === "range") { a.value = +a.value + dx * (+a.step || 1); fire(a); }
    else if (dx && a.tagName === "SELECT") { let j = a.selectedIndex; do j += dx; while (a.options[j]?.disabled); if (a.options[j]) { a.selectedIndex = j; fire(a); } }
    else { const t = step(E, a, dx && !dy ? dx : 0, dy); if (t) { put(t); play("sel"); } }
  }
  if (Math.abs(ry) > .25) { const s = scroller(L); s.scrollTop += Math.sign(ry) * (Math.abs(ry) - .2) * 28; }
  if (edge(4) || edge(5)) { const T = tabsOf(L); if (T) { const b = [...T.querySelectorAll("button")].filter(seen), i = b.findIndex(on); b[(Math.max(0, i) + (edge(5) ? 1 : -1) + b.length) % b.length].click(); play("sel"); } }
  if (edge(9)) { if (L === document.body && $("#go")) { if (!$("#go").hidden) $("#go").click(); } else if (L.id === "over") $("#ov1").click(); else back(L); return; }
  if (edge(no)) return back(L);
  if (edge(ok)) { if (!cur) { if (E.length) put(main(L, E)); } else if (cur.tagName !== "SELECT") { play("sel"); cur.click(); } }
}
/* 手把提示貼在按鈕角落，不是用手把時拿掉 */
export function hints(stage) {
  const pad = how() === "pad" && D.has, ok = D.kind === "xb" ? 0 : 1, L = pad ? layerOf(stage) : null, set = (e, t) => { if (!e) return; if (t) { if (e.dataset.pad !== t) e.dataset.pad = t; } else delete e.dataset.pad; };
  set($("#go"), pad && short(9)); set($("#pause"), pad && short(9)); set($(".dj-head #how"), pad && short(9));
  set(stage.querySelector(".bt-rd button"), pad && !L && short(ok));
  const ls = [...stage.querySelectorAll(".bt-ls:not([hidden]) footer button")]; set(ls[0], pad && !L && short(14)); if (ls[1]) set(ls[1], pad && !L && (ls[1].classList.contains("main") ? short(ok) : short(15)));
  for (const T of document.querySelectorAll(TABS)) { const b = T.querySelectorAll("button"); set(b[0], pad && short(4)); set(b[b.length - 1], pad && short(5)); }
}
