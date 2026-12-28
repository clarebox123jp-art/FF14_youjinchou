/* 活動專區：右邊的卡片橫列左右捲（左邊 .ev-pin 三張固定不動）。滑鼠滾輪、按住拖曳、左右箭頭按鈕、鍵盤 ← →；手機用手指滑（瀏覽器內建）。
   卡片數量每次都重新數，新增卡片只要改 events.html。要放在 main.js 前面，拖曳時才擋得住點擊音效。 */
(function () {
  const list = document.getElementById("evList");
  if (!list) return;
  const prev = document.querySelector(".ev-prev"), next = document.querySelector(".ev-nextbtn");
  const more = document.getElementById("evMore"), tip = document.getElementById("evTip");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const max = () => list.scrollWidth - list.clientWidth;
  const cards = () => [...list.querySelectorAll(".ev-card")].filter((c) => c.offsetWidth);

  // 平滑捲到 goal；連續滾動時目標會累加
  let goal = null, pos = 0, last = 0;
  function step(now) {
    if (goal === null) return;
    const k = 1 - Math.exp(-Math.min(120, now - last) / 90);
    last = now;
    pos += (goal - pos) * k;
    if (Math.abs(goal - pos) < 0.7) { list.scrollLeft = goal; goal = null; return; }
    list.scrollLeft = pos;
    requestAnimationFrame(step);
  }
  function go(x) {
    x = Math.max(0, Math.min(max(), x));
    if (calm.matches) { list.scrollLeft = x; return; }
    const idle = goal === null;
    goal = x;
    if (idle) { pos = list.scrollLeft; last = performance.now(); requestAnimationFrame(step); }
  }
  const at = () => (goal === null ? list.scrollLeft : goal);

  // 一次移一張：往右讓下一張靠到左邊，往左反過來
  function move(dir) {
    const side = parseFloat(getComputedStyle(list).paddingLeft), zoom = window.pageZoom || 1, base = list.getBoundingClientRect().left;
    const stops = cards().map((c) => (c.getBoundingClientRect().left - base) / zoom + list.scrollLeft - side).sort((a, b) => a - b);
    const x = at();
    go(dir > 0 ? stops.find((s) => s > x + 8) ?? max() : stops.reverse().find((s) => s < x - 8) ?? 0);
  }
  prev.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));

  function update() {
    const x = list.scrollLeft, m = max(), box = list.getBoundingClientRect();
    list.closest(".ev-row").style.setProperty("--bar", list.offsetHeight - list.clientHeight + "px");   // 固定欄的底邊對齊卡片，不含捲軸
    prev.disabled = x < 4;
    next.disabled = x > m - 4;
    const n = cards().filter((c) => { const r = c.getBoundingClientRect(); return r.left + r.width / 2 > box.right; }).length;
    tip.hidden = more.hidden = m < 4;
    more.textContent = n ? `後面還有 ${n} 個活動 →` : "已經是最後一個活動";
  }
  list.addEventListener("scroll", update, { passive: true });
  new ResizeObserver(update).observe(list);
  new MutationObserver(update).observe(list, { childList: true });
  document.addEventListener("yjc-overrides", update);
  update();

  // 滾輪：整頁剛好一個畫面時，滑鼠在哪裡滾都算；頁面還能往下捲時，只有滑鼠在卡片上才左右捲
  addEventListener("wheel", (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const root = document.documentElement;
    if (!e.target.closest(".ev-list") && (!e.target.closest(".nav, .section, .back-home-wrap, .footer") || root.scrollHeight > root.clientHeight + 2)) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? list.clientWidth : 1);
    if (max() < 4 || (d > 0 ? at() >= max() - 1 : at() <= 1)) return;   // 到底了就交還給頁面
    e.preventDefault();
    go(at() + d * 1.6);
  }, { passive: false });

  // 鍵盤：正在打字、開著視窗或看大圖時不搶
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.target.closest?.("input, textarea, select, [contenteditable=true]") || document.querySelector("dialog[open], .lightbox.open")) return;
    e.preventDefault();
    move(e.key === "ArrowRight" ? 1 : -1);
  });

  // 滑鼠拖曳：移動超過 6px 才算拖，放開時不會誤開卡片；線上編輯模式不拖
  let from = null, dragged = false;
  list.addEventListener("dragstart", (e) => e.preventDefault());
  list.addEventListener("pointerdown", (e) => {
    dragged = false;
    if (e.pointerType !== "mouse" || e.button || document.body.classList.contains("yjc-editmode")) return;
    if (e.clientY > list.getBoundingClientRect().top + list.clientHeight * (window.pageZoom || 1)) return;   // 按在捲軸上
    goal = null;
    from = { x: e.clientX, left: list.scrollLeft, v: 0, px: e.clientX, t: e.timeStamp };
  });
  addEventListener("pointermove", (e) => {
    if (!from) return;
    const dx = e.clientX - from.x;
    if (!dragged && Math.abs(dx) < 6) return;
    if (!dragged) document.activeElement?.blur();   // 按下時卡片會被選取，拖曳就取消選取框
    dragged = true;
    list.classList.add("is-drag");
    list.scrollLeft = from.left - dx / (window.pageZoom || 1);
    const dt = e.timeStamp - from.t;
    if (dt > 0) { from.v = from.v * 0.4 + ((from.px - e.clientX) / dt) * 0.6; from.px = e.clientX; from.t = e.timeStamp; }
  });
  function drop(e) {
    if (!from) return;
    if (dragged && e.timeStamp - from.t < 60) go(list.scrollLeft + from.v * 220 / (window.pageZoom || 1));   // 甩出去再滑一小段
    from = null;
    list.classList.remove("is-drag");
  }
  addEventListener("pointerup", drop);
  addEventListener("pointercancel", drop);
  addEventListener("click", (e) => {
    if (!dragged) return;
    dragged = false;
    if (e.target.closest(".ev-list")) { e.preventDefault(); e.stopPropagation(); }
  }, true);
})();
