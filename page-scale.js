/* 電腦看公會網站時，每個人看到的排版和比例都一樣（使用者 2026-12-27 指定，照使用者截圖量出來的大小）
   ‧ 頁面一律用寬 1755 點排版，再整頁等比縮放到視窗寬度；瀏覽器縮放幾 %、螢幕多大都一樣，上下照常捲動
   ‧ 放在 <head> 最後面，有放的頁面才會固定（首頁、公會緣起、友人圖鑑、光影相簿、祭典活動、茶屋小舖）
   ‧ 手機、平板，或視窗太小（字會看不清楚）時不固定，維持原本會換行的版面
   ‧ 寫樣式：用到視窗大小時寫 calc(50 * var(--vw, 1vw))，不要直接寫 50vw；@media 的寬高是縮放前的，固定時要另外寫 .fixed-size
   ‧ 寫程式：滑鼠座標、getBoundingClientRect、innerWidth 是縮放後的，style、offsetWidth、scrollLeft 是縮放前的，互換時乘除 window.pageZoom */
(function () {
  const WIDE = 1755, LOWEST = 600;      // 視窗特別扁長時，至少看得到 600 點高的內容
  const root = document.documentElement, mouse = matchMedia("(pointer: fine)");
  const able = "currentCSSZoom" in Element.prototype;      // 舊瀏覽器的縮放座標算法不同，不固定
  function fit() {
    const on = able && mouse.matches && innerWidth > 820 && innerWidth * devicePixelRatio >= 1180;
    const zoom = on ? Math.min(innerWidth / WIDE, innerHeight / LOWEST) : 1;
    window.pageZoom = zoom;
    root.classList.toggle("fixed-size", on);
    root.style.zoom = on ? zoom : "";
    root.style.setProperty("--page-zoom", zoom);      // 練功場視窗用它抵銷縮放，維持原本大小
    for (const [name, size] of [["--vw", innerWidth], ["--vh", innerHeight]]) on ? root.style.setProperty(name, size / zoom / 100 + "px") : root.style.removeProperty(name);
    /* <style data-fixed-media="all" media="…">：固定時改用 data-fixed-media 的條件 */
    for (const s of document.querySelectorAll("style[data-fixed-media]")) { s.dataset.media ??= s.media; s.media = on ? s.dataset.fixedMedia : s.dataset.media; }
  }
  fit(); addEventListener("resize", fit); mouse.addEventListener("change", fit);
})();
