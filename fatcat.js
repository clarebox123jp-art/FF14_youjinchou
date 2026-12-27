/* ============================================================
   貓小胖  fatcat.js：每一頁左下角的貓小胖
   - 圖在 images/fatcat/<代號>.webp（動畫）與 <代號>-still.webp（系統設定「減少動態」時用的靜態圖）
   - 不擋操作：點擊會穿過貓小胖；點到牠、底下又沒有按鈕或連結時，牠會跳一下並說話
   - 螢幕較窄（左邊沒有空白）時，捲到頁面中段牠會縮下去只露出頭，回到頂端或底端再站起來，不擋內文
   - 管理模式的視窗（或登入鈕）在左下角時，牠坐到視窗上面；上面放不下就站到視窗右邊
   - 換圖後把 VER 加 1；大小改 CSS 的 --k（圖的像素 × --k ＝ 畫面上的大小）
   ============================================================ */
(() => {
  const VER = 1;
  // 代號：[圖寬, 圖高, 說的話]
  const CATS = {
    home:     [217, 221, "喵～歡迎回家！"],                 // 站
    about:    [321, 222, "這本友人帳，由我顧著。"],         // 趴
    members:  [300, 280, "是認識的人！喵！"],               // 跳
    gallery:  [251, 246, "肚子這面也要拍喔。"],             // 躺
    shop:     [246, 216, "店裡的糰子，我先試吃。"],         // 吃
    events:   [225, 261, "祭典開始了，喵嘿！"],             // 跳
    calendar: [258, 254, "活動開始再叫我……呼嚕。"],         // 趴
    votes:    [220, 222, "這一票，我投罐頭。"],             // 站
    quiz:     [210, 211, "答案是……喵？"],                   // 站
    lottery:  [304, 249, "滾一滾，手氣會變好！"],           // 翻滾
    draw:     [324, 243, "顏料不是我打翻的。"],             // 翻滾
  };
  const base = new URL(".", document.currentScript.src).href;
  const dir = location.pathname.match(/\/(quiz|lottery|draw)\//);
  const file = (location.pathname.split("/").pop() || "index").replace(/\.html$/, "");
  const key = dir ? dir[1] : CATS[file] ? file : "home";
  const [w, h, line] = CATS[key];

  const css = document.createElement("style");
  css.textContent = `
.fatcat{--k:.56;position:fixed;left:max(10px,env(safe-area-inset-left));bottom:max(6px,env(safe-area-inset-bottom));z-index:14;
  width:calc(${w}px*var(--k));height:calc(${h}px*var(--k));pointer-events:none;user-select:none;-webkit-user-select:none;
  opacity:0;transform:translateY(30%);transition:opacity .5s,transform .5s,left .3s,bottom .3s}
.fatcat.in{opacity:1;transform:none}
.fatcat.in.peek:not(.talk){transform:translateY(58%)}
.fatcat img{display:block;width:100%;height:100%;max-width:none;transform-origin:50% 100%}
.fatcat.hop img{animation:fatcat-hop .6s ease-out}
.fatcat p{position:absolute;left:8px;bottom:calc(100% + 4px);margin:0;padding:6px 13px;width:max-content;max-width:min(230px,70vw);
  border:1px solid #a0783c6b;border-radius:14px 14px 14px 3px;background:#fdf6ea;color:#2c2620;font-size:16px;line-height:1.45;
  box-shadow:0 6px 16px #2c262033;opacity:0;visibility:hidden;transition:opacity .2s,visibility .2s}
.fatcat.talk p{opacity:1;visibility:visible}
@keyframes fatcat-hop{0%{transform:scale(1.08,.88)}35%{transform:translateY(-22%) scale(.95,1.06)}70%{transform:scale(1.07,.92)}100%{transform:none}}
@media(max-width:820px),(max-height:520px){:where(html:not(.fixed-size)) .fatcat{--k:.36;left:max(4px,env(safe-area-inset-left));bottom:max(4px,env(safe-area-inset-bottom))}}
@media(max-width:820px){html:not(.locked) body:has(#gate) .fatcat{--k:.2;left:0}}  /* 手機抽獎中：縮小，避開下方按鈕 */
/* 答題中、作畫中、打字中把畫面讓出來 */
body:has(header.on) .fatcat,body:has(#room:not([hidden])) .fatcat{display:none}
@media(max-width:820px){body:has(input:focus,textarea:focus) .fatcat{display:none}}
@media(prefers-reduced-motion:reduce){.fatcat{transition:none}.fatcat.hop img{animation:none}}
@media print{.fatcat{display:none}}`;
  document.head.append(css);

  const box = document.createElement("div"), img = new Image(), say = document.createElement("p");
  box.className = "fatcat";
  img.alt = "";
  say.setAttribute("role", "status");
  box.append(img, say);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const load = () => { img.src = `${base}images/fatcat/${key}${still.matches ? "-still" : ""}.webp?v=${VER}`; };
  img.onload = () => box.classList.add("in");
  still.addEventListener("change", load);

  let timer;
  const BUSY = "a,button,input,select,textarea,label,summary,canvas,dialog,[role=button],[onclick],[contenteditable]";
  addEventListener("click", (e) => {
    const r = box.getBoundingClientRect();
    if (!r.width || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    if (e.target.closest?.(BUSY)) return;
    say.textContent = line;
    box.classList.remove("hop");
    void box.offsetWidth;                       // 讓跳躍動畫能重新開始
    box.classList.add("hop", "talk");
    clearTimeout(timer);
    timer = setTimeout(() => box.classList.remove("talk", "hop"), 2600);
  });

  // 管理模式的視窗佔了左下角：量它的實際大小再讓位，展開、收合、開群組時都會重算
  let panel = null;
  const place = () => {
    box.style.left = box.style.bottom = "";
    if (!panel) return;
    const zoom = window.pageZoom || 1, r = panel.getBoundingClientRect(), nav = document.querySelector(".nav");
    const top = Math.max(0, nav ? nav.getBoundingClientRect().bottom : 0);
    if (r.top - top >= (box.offsetHeight + 4) * zoom) {              // 坐在視窗上
      box.style.left = r.left / zoom + "px";
      box.style.bottom = (innerHeight - r.top) / zoom - 2 + "px";
      return;
    }
    box.style.left = r.right / zoom + 6 + "px";                    // 站在視窗右邊；碰到右下角音樂鈕就再往上
    const right = r.right + (6 + box.offsetWidth) * zoom;
    const audio = [...document.querySelectorAll(".audio-btn,.vol-wrap")].map((e) => e.getBoundingClientRect())
      .filter((a) => a.width && a.left < right);
    if (audio.length) box.style.bottom = (innerHeight - Math.min(...audio.map((a) => a.top))) / zoom + 6 + "px";
  };
  const size = new ResizeObserver(place);
  const findPanel = () => {
    const now = document.querySelector("#adminBar,#adminFab");
    if (now === panel) return;
    size.disconnect();
    panel = now;
    if (panel) size.observe(panel);
    place();
    peek();
  };
  addEventListener("resize", place);

  // 左邊空白不夠放牠時，閱讀途中縮下去
  const peek = () => {
    const zoom = window.pageZoom || 1, max = document.documentElement.scrollHeight * zoom - innerHeight;
    box.classList.toggle("peek", !panel && innerWidth / zoom < 1480 && scrollY > 80 && scrollY < max - 60);
  };
  addEventListener("scroll", peek, { passive: true });
  addEventListener("resize", peek);

  // 等頁面本身載完再放貓小胖，不拖慢開頁
  const start = () => { document.body.append(box); findPanel(); peek(); load();
    new MutationObserver(findPanel).observe(document.body, { childList: true });
  };
  if (document.readyState === "complete") start(); else addEventListener("load", start, { once: true });
})();
