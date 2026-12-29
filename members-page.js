/* 會員圖鑑：列表只放封面照（個人頁的第一張）、ID、一句話；點一位打開接近全螢幕的個人頁（版面參考「小英雄大對抗」幻境迷宮的英雄圖鑑）
   ‧ 個人頁就是同一張 <article class="member">，打開時移進視窗、關閉時放回列表，所以貼紙、外框、小人、編輯鈕都不用另外做
   ‧ 列表和個人頁各顯示哪些東西由 members-page.css 決定
   ‧ 網址 #member=ID 會直接打開那一位；返回鍵、Esc、「← 返回」都會回到列表原來的位置 */
import { playFight, stopFight, placeLook } from "./members-fight.js";
import { placeDojo } from "./members-dojo.js";
import { paintShown } from "./members-photos.js";
import { paintStats, statsFor } from "./members-stats.js";

const TILE = ":is(#officerGrid, .grid-roster) > article.member";
const nameOf = (card) => card.querySelector("h3")?.textContent.trim() || "";
const face = (card) => card.querySelector(".pics img:not([hidden])");      // 封面：列表和個人頁都是第一張
const editing = () => document.body.classList.contains("yjc-editing");   // 網站管理模式：點列表是改字，不打開個人頁

const make = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text) e.textContent = text; return e; };
const button = (text, className, label, onclick) => { const b = make("button", className, text); b.type = "button"; b.onclick = onclick; if (label) b.setAttribute("aria-label", label); return b; };

/* 電腦的個人頁固定比例（使用者指定，照截圖量出 2340×1012）：排版永遠用同樣的寬度，再整張等比縮放到放得進視窗
   ‧ 視窗比較高時，紙跟著加高（最多 tall），只多出下面的空白，左右的排版不變
   ‧ 要不要固定由 page-scale.js 決定（手機、平板、小視窗不固定） */
const PAPER = { wide: 2340, high: 1012, tall: 1300 };
function scalePage() {
  const root = document.documentElement, s = Math.min(innerWidth / PAPER.wide, innerHeight / PAPER.high);
  root.style.setProperty("--mp-s", (s / (window.pageZoom || 1)).toFixed(4));
  root.style.setProperty("--mp-h", `${Math.floor(Math.min(PAPER.tall, innerHeight / s))}px`);
}
scalePage(); addEventListener("resize", scalePage);

/* 左右並排時，內容比畫面高就把介紹和技能的字縮小一點，盡量不用捲動；縮到 72% 還放不下就維持原本大小 */
function fitText(room) {
  fitWalk(room);
  const set = (n) => room.style.setProperty("--fit", n);
  set(1);
  if (room.clientWidth <= 760) return;
  const over = () => room.scrollHeight > room.clientHeight + 1;
  for (let n = 1; n > 0.72 && over(); ) set((n -= 0.04).toFixed(2));
  if (over()) set(1);
}

/* 小人站在照片和對話泡泡下面，空白越高放得越大；倍率大家相同（只有特別高的會小一點），身高比例才會對。高度至少留 44 格，旁邊的木樁人才不會被泡泡蓋住 */
function fitWalk(room) {
  const c = room.querySelector(":scope > .member"), say = c?.querySelector(":scope > .say"), lane = c?.querySelector(":scope > .walk-lane");
  if (!say || !lane) return;
  const top = say.offsetTop + say.offsetHeight, look = lane.querySelector(".look-bar"), bar = look ? look.offsetHeight + 8 : 0, floor = room.clientWidth > 760 ? room.clientHeight - 20 - bar : 0;      // bar：留給「更換造型」「新造型申請」按鈕
  const rows = Math.max(+lane.style.getPropertyValue("--rows"), 44) + 5, u = Math.min(4.5, Math.max(2.5, Math.floor((floor - top) / Math.max(rows, 53) * 4) / 4)), tall = Math.round(rows * u);
  c.style.setProperty("--u", u); c.style.setProperty("--stand", tall + bar + "px");
  c.style.setProperty("--foot", Math.max(top + tall, floor) - lane.offsetHeight + "px");
}

/* ---------- 個人頁 ---------- */
const box = make("dialog", "mp"), view = make("div", "mp-view"), count = make("span", "mp-count"), copy = button("複製連結", "mp-b", "", share);
const head = make("header", "mp-head"), side = [button("‹", "mp-nav mp-prev", "上一位", () => step(-1)), button("›", "mp-nav mp-next", "下一位", () => step(1))];
head.append(button("← 返回", "mp-b", "返回會員列表", leave), count, copy);
view.tabIndex = -1;
box.append(head, view, ...side);
document.querySelector("#officerGrid").parentElement.append(box);
let asked = 0;
const refit = () => { cancelAnimationFrame(asked); asked = requestAnimationFrame(() => fitText(view)); };
new ResizeObserver(refit).observe(view);
new MutationObserver(refit).observe(view, { childList: true, subtree: true });   // 換人、編輯存檔後重算
document.fonts?.ready.then(refit);

let card = null, seat = null;            // 目前打開的卡片，和它在列表上的空位
const title = document.title;
/* 列表順序：照畫面上的先後（style.order 會把人排到後面） */
const list = () => ["#officerGrid", ".grid-roster"].flatMap((s) => [...document.querySelector(s).children].map((e) => e === seat ? card : e).filter((e) => e.matches("article.member")).sort((a, b) => (a.style.order || 0) - (b.style.order || 0)));

function putBack() {
  if (!card) return;
  stopFight();
  if (seat.isConnected) seat.replaceWith(card); else card.remove();   // 幹部卡已被後台資料重畫，舊的不用放回去
  asTile(card); card = seat = null;
}
function open(name, dir = 0) {
  const next = list().find((c) => nameOf(c) === name);
  if (!next) return false;
  if (next !== card) {
    const photo = face(next);
    putBack();
    card = next; seat = make("div", "mp-seat"); seat.style.height = `${card.offsetHeight}px`; seat.style.order = card.style.order;
    card.replaceWith(seat);
    for (const a of ["role", "tabindex", "aria-label"]) card.removeAttribute(a);
    const pics = card.querySelector(".pics"); if (pics) pics.tabIndex = 0;
    paintStats(card, statsFor(name));
    view.replaceChildren(card); view.scrollTop = 0; paintShown(card); playFight(card, name); placeDojo(card, name); placeLook(card, name);
    pics?.dispatchEvent(new CustomEvent("yjc-open", { detail: photo }));
    view.classList.remove("from-left", "from-right"); void view.offsetWidth;
    if (dir) view.classList.add(dir < 0 ? "from-left" : "from-right");
  }
  const all = list();
  count.textContent = `${all.indexOf(card) + 1}／${all.length}`;
  box.setAttribute("aria-label", `${name} 的個人頁`); document.title = `${name} | 幻想友人帳`;
  if (!box.open) { document.documentElement.classList.add("mp-on"); box.showModal(); view.focus({ preventScroll: true }); }
  return true;
}
function shut() {
  const back = card;
  putBack(); box.close(); document.documentElement.classList.remove("mp-on"); document.title = title;
  if (back?.isConnected) back.focus({ preventScroll: true });
}

/* 網址決定開著誰，所以上一頁、分享連結和按鈕走同一條路 */
const wanted = () => { try { return decodeURIComponent(location.hash.match(/^#member=(.+)$/)?.[1] || ""); } catch { return ""; } };
const link = (name) => `#member=${encodeURIComponent(name)}`;
function sync() { const name = wanted(); if (!(name && open(name)) && box.open) shut(); }
function visit(c) { history.pushState({ mp: 1 }, "", link(nameOf(c))); sync(); }
function leave() { if (history.state?.mp) history.back(); else { history.replaceState(null, "", location.pathname + location.search); sync(); } }
function step(n) {
  const all = list(), next = all[(all.indexOf(card) + n + all.length) % all.length];
  history.replaceState(history.state, "", link(nameOf(next))); open(nameOf(next), n);
}
async function share() {
  try { await navigator.clipboard.writeText(location.href); copy.textContent = "已複製"; } catch { copy.textContent = "請複製上方網址"; }
  setTimeout(() => { copy.textContent = "複製連結"; }, 2000);
}
addEventListener("popstate", sync); addEventListener("hashchange", sync);
box.addEventListener("cancel", (e) => { if (e.target === box) { e.preventDefault(); leave(); } });
box.addEventListener("click", (e) => { if (e.target === box) leave(); });
box.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); step(e.key === "ArrowLeft" ? -1 : 1); }
});
/* 手機左右滑換人 */
let from = null;
view.addEventListener("touchstart", (e) => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
view.addEventListener("touchend", (e) => {
  if (!from) return;
  const dx = e.changedTouches[0].clientX - from.clientX, dy = e.changedTouches[0].clientY - from.clientY; from = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
}, { passive: true });

/* 編輯視窗的「看大頁預覽」：借用預覽卡片，看完放回去 */
export function previewPage(sample, home) {
  const big = make("dialog", "mp"), top = make("header", "mp-head"), room = make("div", "mp-view");
  top.append(button("← 回到編輯", "mp-b", "", () => big.close()), make("span", "mp-count", "預覽，還沒儲存"));
  paintStats(sample, statsFor(nameOf(sample))); room.append(sample); big.append(top, room);
  big.addEventListener("close", () => { home.append(sample); big.remove(); });
  document.body.append(big); big.showModal(); fitText(room);
}

/* ---------- 列表 ---------- */
function asTile(c) {
  c.tabIndex = 0; c.setAttribute("role", "link"); c.setAttribute("aria-label", `${nameOf(c)} 的個人頁`);
  const pics = c.querySelector(".pics"), first = face(c);
  if (pics) pics.tabIndex = -1;
  c.querySelectorAll(".pics img").forEach((im) => im.classList.toggle("face", im === first));
  paintShown(c);
}
function tileOf(e) { return !editing() && !e.target.closest(".admin-actions, dialog") && e.target.closest(TILE); }
document.addEventListener("click", (e) => {
  const c = tileOf(e);
  if (c) { e.preventDefault(); e.stopPropagation(); visit(c); }
}, true);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || !e.target.matches?.(TILE) || editing()) return;
  e.preventDefault(); visit(e.target);
});
function refresh() {
  document.querySelectorAll(TILE).forEach(asTile);
  if (card?.isConnected && "stay" in card.dataset && !seat.isConnected) document.getElementById("officerGrid").append(seat);   // data-stay 的卡不會重畫，只要補回空位
  if (card && !seat.isConnected) { const name = nameOf(card); open(name) || leave(); }   // 開著的時候幹部卡被重畫，換成新的那張
}
refresh();
document.addEventListener("yjc-pics", (e) => { const c = e.target.closest(TILE); if (c) asTile(c); }, true);   // 照片有增減，列表的那張重新挑
document.addEventListener("yjc-stats", () => { if (card) paintStats(card, statsFor(nameOf(card))); });
new MutationObserver(refresh).observe(document.getElementById("officerGrid"), { childList: true });
sync();
