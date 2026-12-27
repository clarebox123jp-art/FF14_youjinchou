/* 拖曳交換位置
   ‧ dragSwap：把一張拖到另一張上面，兩張對調。滑鼠直接拖；觸控先按住 0.35 秒再拖，輕輕滑動仍是捲動畫面；Esc 取消。
     會員編輯視窗的照片（members-edit.js）和下面的會員列表共用
   ‧ 會員列表的排列：管理者在列表上拖曳會員卡就能對調，幹部和友人各排各的。
     存在 Firestore siteContent/config-member-order { officers: [ID…], friends: [ID…] }，所有人看到同一個順序；沒存過就照 members.html 和後台的順序。
     清單裡沒有的人（新加入的）排在最後面
   ‧ 管理者有兩種登入：會員頁的「管理者登入」（members-edit.js）和管理選單（firebase-app.js），都會呼叫 window.yjcSort.allow */
const HOLD = 350, EDGE = 70;

/* root 裡符合 item 的元素可以互換；can(元素, 事件) 決定能不能拖、能不能放；done(拖的, 放上去的) */
export function dragSwap(root, { item, can = () => true, done }) {
  let from = null, to = null, ghost = null, at = null, wait = 0, frame = 0;
  const find = (n) => { const e = n?.closest?.(item); return e && root.contains(e) ? e : null; };
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight) return p; return document.scrollingElement; };
  function aim() {
    const zoom = window.pageZoom || 1;
    ghost.style.transform = `translate(${at.x / zoom}px, ${at.y / zoom}px) translate(-50%, -50%) rotate(3deg)`;
    const e = find(document.elementFromPoint(at.x, at.y)), next = e && e !== from && can(e) ? e : null;
    if (next !== to) { to?.classList.remove("swap-to"); (to = next)?.classList.add("swap-to"); }
  }
  function begin() {
    clearTimeout(wait);
    const im = [...from.querySelectorAll("img")].find((x) => x.classList.contains("face")) || from.querySelector("img");
    ghost = document.createElement("div"); ghost.className = "swap-ghost"; ghost.setAttribute("aria-hidden", "true");
    if (im?.src) { const c = new Image(); c.src = im.src; ghost.append(c); } else ghost.textContent = from.querySelector("h3")?.textContent || "照片";
    document.body.append(ghost);
    if (ghost.showPopover) { ghost.popover = "manual"; ghost.showPopover(); }      // 疊在編輯視窗上面
    from.classList.add("swap-from"); getSelection()?.removeAllRanges(); aim();
    const box = scroller(from), roll = () => {      // 拖到畫面上下緣時自動捲動
      const r = box === document.scrollingElement ? { top: 0, bottom: innerHeight } : box.getBoundingClientRect(), up = r.top + EDGE - at.y, down = at.y - (r.bottom - EDGE);
      if (up > 0 || down > 0) { box.scrollTop += up > 0 ? -Math.min(up, EDGE) / 5 : Math.min(down, EDGE) / 5; aim(); }
      frame = requestAnimationFrame(roll);
    };
    frame = requestAnimationFrame(roll);
  }
  function end(drop) {
    clearTimeout(wait); cancelAnimationFrame(frame);
    for (const [t, f] of Object.entries(on)) removeEventListener(t, f, true);
    const a = from, b = to, moved = !!ghost;
    ghost?.remove(); a?.classList.remove("swap-from"); b?.classList.remove("swap-to"); from = to = ghost = null;
    if (!moved) return;
    const eat = (e) => { e.preventDefault(); e.stopPropagation(); };      // 放開時的點擊不算點開
    addEventListener("click", eat, true); setTimeout(() => removeEventListener("click", eat, true));
    if (drop && b) done(a, b);
  }
  const on = {
    pointermove(e) {
      if (e.pointerId !== at.id) return;
      const far = Math.hypot(e.clientX - at.x0, e.clientY - at.y0); at.x = e.clientX; at.y = e.clientY;
      if (ghost) aim(); else if (at.touch ? far > 10 : far > 6) at.touch ? end() : begin();
    },
    pointerup(e) { if (e.pointerId === at.id) end(true); },
    pointercancel(e) { if (e.pointerId === at.id) end(); },
    keydown(e) { if (e.key === "Escape" && ghost) { e.preventDefault(); e.stopPropagation(); end(); } }
  };
  root.addEventListener("pointerdown", (e) => {
    const a = find(e.target); if (e.button || !e.isPrimary || !a || !can(a, e)) return;
    if (from) end();
    from = a; at = { id: e.pointerId, touch: e.pointerType === "touch", x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
    for (const [t, f] of Object.entries(on)) addEventListener(t, f, true);
    if (at.touch) wait = setTimeout(begin, HOLD);
  });
  root.addEventListener("dragstart", (e) => { if (from) e.preventDefault(); });      // 不要變成瀏覽器的拖圖片
  root.addEventListener("contextmenu", (e) => { if (from && at.touch) e.preventDefault(); });
  root.addEventListener("touchmove", (e) => { if (ghost) e.preventDefault(); }, { passive: false });
}

/* ---------- 會員列表的排列 ---------- */
const GRIDS = { officers: document.getElementById("officerGrid"), friends: document.querySelector(".grid-roster") };
const URL_ = `${window.CAL_EMU ? "http://127.0.0.1:8080" : "https://firestore.googleapis.com"}/v1/projects/ff14-youjinchou/databases/(default)/documents/siteContent/config-member-order`;
const KEEP = "yjcMemberOrder", DEMO = new URLSearchParams(location.search).has("demo");
const nameOf = (c) => c.querySelector("h3")?.textContent.trim() || "";
const cardsIn = (g) => [...g.children].filter((c) => c.matches("article.member")).sort((a, b) => (a.style.order || 0) - (b.style.order || 0));
const saves = new Map();      // 哪一種登入 → 存檔的函式
let order = {}, known = false, ready = false;
try { if (!DEMO) order = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch {}      // 先用上次看到的順序，畫面才不會跳一下

function arrange() {
  for (const [id, grid] of Object.entries(GRIDS)) {
    const list = order[id]; if (!grid || !list?.length) continue;
    const open = document.querySelector(".mp-view > .member"), seat = grid.querySelector(":scope > .mp-seat"), put = (e, name) => { const i = list.indexOf(name); e.style.order = i < 0 ? 1000 : i; };
    for (const c of grid.children) if (c.matches("article.member")) put(c, nameOf(c));
    if (open && seat) { put(open, nameOf(open)); seat.style.order = open.style.order; }      // 正打開個人頁的那位，和列表上的空位
  }
}
async function load() {
  if (!DEMO) {
    const r = await fetch(URL_);
    if (!r.ok && r.status !== 404) throw new Error(r.status);
    const f = r.ok ? (await r.json()).fields || {} : {}, read = (k) => (f[k]?.arrayValue?.values || []).map((v) => v.stringValue || "");
    order = { officers: read("officers"), friends: read("friends") };
    try { localStorage.setItem(KEEP, JSON.stringify(order)); } catch {}
  }
  known = true; arrange(); hint();
}

const note = document.createElement("div"); note.className = "sort-toast"; note.setAttribute("role", "status");
let gone = 0;
function tell(text, undo) {
  note.replaceChildren(text);
  if (undo) { const b = document.createElement("button"); b.type = "button"; b.textContent = "復原"; b.onclick = undo; note.append(b); }
  if (!note.isConnected) document.body.append(note);
  clearTimeout(gone); gone = setTimeout(() => note.remove(), undo ? 10000 : 5000);
}
let turn = Promise.resolve();      // 一次存一筆，連續拖曳時順序才不會錯
const now = () => ({ officers: cardsIn(GRIDS.officers).map(nameOf), friends: cardsIn(GRIDS.friends).map(nameOf) });
function put(next, text, undo) {
  const old = now(); order = next; arrange(); tell("儲存中…");
  turn = turn.then(async () => {
    const save = [...saves.values()][0];
    try {
      if (!save) throw new Error("signed out");
      await save(next);
      try { if (!DEMO) localStorage.setItem(KEEP, JSON.stringify(next)); } catch {}
      if (order === next) tell(text, undo);
    } catch (e) { console.error(e); if (order === next) { order = old; arrange(); } tell("沒有存成功，已放回原來的位置。請檢查網路，或重新登入管理者再試。"); }
  });
}
function swap(a, b) {
  const [id, grid] = Object.entries(GRIDS).find(([, g]) => g === a.parentElement), list = cardsIn(grid).map(nameOf), i = list.indexOf(nameOf(a)), j = list.indexOf(nameOf(b));
  const before = now();
  [list[i], list[j]] = [list[j], list[i]];
  put({ ...before, [id]: list }, `已交換「${nameOf(a)}」和「${nameOf(b)}」的位置。`, () => put(before, "已復原。"));
}
const free = () => known && saves.size > 0 && !document.body.classList.contains("yjc-editing");
function hint() {
  const on = known && saves.size > 0;
  document.body.classList.toggle("yjc-sorting", on);
  let p = document.getElementById("sortHint");
  if (on && !p) { p = document.createElement("p"); p.id = "sortHint"; p.textContent = "管理者：把會員卡拖到另一位上面，就會交換位置，馬上存檔。幹部和友人各排各的。"; GRIDS.officers.before(p); }
  if (p) p.hidden = !on;
}
/* who：哪一種登入；save：存檔的函式，登出時給 null */
function allow(who, save) {
  save ? saves.set(who, save) : saves.delete(who);
  if (saves.size && !ready) {
    ready = true;
    for (const g of Object.values(GRIDS)) if (g) dragSwap(g, { item: "article.member", can: (c, e) => free() && c.parentElement === g && !e?.target.closest(".admin-actions, button, a, input, [contenteditable=true]"), done: swap });
  }
  hint();
}
if (GRIDS.officers && GRIDS.friends) {
  window.yjcSort = { allow };
  for (const [who, save] of Object.entries(window.yjcSortWait || {})) allow(who, save);      // 管理選單比這支早登入好
  arrange();
  new MutationObserver(arrange).observe(GRIDS.officers, { childList: true });      // 幹部卡由後台資料重畫後再排一次
  load().catch((e) => console.warn("會員排列讀取失敗：", e));
}
