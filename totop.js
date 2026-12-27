/* ============================================================
   回到頂端  totop.js：長內容的最底部放一顆「▲ 回到頂端」
   - 整頁：放在頁尾那排按鈕（最後一個 .back-home-wrap）的最前面
   - 視窗（dialog）和知識王的捲動區（.scr）：開始捲動時才放到內容最後面
   - 內容不到 LONG 個畫面高就不顯示；新增頁面只要加一行 script
   ============================================================ */
(() => {
  const LONG = 1.6;
  const css = document.createElement("style");
  css.textContent = `
button.to-top.to-top{display:inline-flex;align-items:center;gap:6px;margin:4px;padding:10px 26px;border:1px solid #a83a2c80;border-radius:999px;
  background:#f5eddf;color:#a83a2c;font:400 max(16px,.94rem)/1.6 "LXGW WenKai TC","Noto Serif TC",serif;letter-spacing:.06em;cursor:pointer;
  transition:background .25s,color .25s,box-shadow .25s}
button.to-top.to-top:hover{background:#a83a2c;color:#fdf6e9;box-shadow:0 6px 16px #a83a2c59}
.to-top:focus-visible{outline:3px solid #a83a2c;outline-offset:3px}
button.to-top.to-top[hidden]{display:none}
.to-top-row{grid-column:1/-1;flex:none;width:100%;box-sizing:border-box;margin:0;padding:14px 0 16px;text-align:center}
.back-home-wrap .back-home{margin:4px}
@media print{button.to-top.to-top{display:none}}`;
  document.head.append(css);

  const root = document.scrollingElement;
  const isLong = (el) => el.scrollHeight > el.clientHeight * LONG;
  const make = (el) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "to-top";
    b.textContent = "▲ 回到頂端";
    b.addEventListener("click", () => {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollTo({ top: 0, behavior: calm ? "instant" : "smooth" });
      // 鍵盤使用者：焦點也一起回到上面
      const first = (el === root ? document : el.closest("dialog") || el).querySelector("a[href],button:not([hidden])");
      if (first && first !== b) first.focus({ preventScroll: true });
      if (typeof playClick === "function") playClick();
    });
    return b;
  };

  // 整頁
  const wrap = [...document.querySelectorAll(".back-home-wrap")].pop();
  if (wrap) {
    const b = make(root), fit = () => { b.hidden = !isLong(root); };
    wrap.prepend(b);
    fit();
    new ResizeObserver(fit).observe(document.body);
    addEventListener("resize", fit);
  }

  // 視窗裡的捲動區：內容重畫後按鈕會不見，下次捲動再補上
  addEventListener("scroll", (e) => {
    const el = e.target;
    if (!(el instanceof Element) || !el.matches("dialog,dialog *,.scr") || el.matches("textarea") || el.clientHeight < innerHeight * 0.5) return;
    let row = el.querySelector(":scope > .to-top-row");
    if (!isLong(el)) return row?.remove();
    if (!row) {
      row = document.createElement("div");
      row.className = "to-top-row";
      row.append(make(el));
    }
    if (el.lastElementChild !== row) el.append(row);
  }, { passive: true, capture: true });
})();
