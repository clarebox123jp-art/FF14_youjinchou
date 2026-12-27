/* 活躍會員列表：照片輪播，以及幹部卡的漫畫對白、加入日期與新照片
   幹部卡由 firebase-app.js 從資料庫重新產生，所以在這裡依名字補上對白。
   ‧ 改對白：改 text（| 是可以換行的位置）；款式 type 為 talk（說話）、shout（大喊）、think（心裡話）
   ‧ photo 只在資料庫仍是舊照片（was）時替換；之後在管理列換照片，會以管理列的為準
   ‧ shiho 是十穗拍的特寫照（images/members/<名字>-shiho.webp），會和原照片輪播；多張寫成 ["a", "b"]
   ‧ cards 是其他銘牌照（images/members/<檔名>.webp），接在後面一起輪播
   ‧ joined 是加入公會日期
   ‧ last: true 會排到幹部最後面
   一般會員的卡片直接寫在 members.html。 */
(function () {
  const OFFICERS = {
    "小克瑞爾": { joined: "2025.11.27", text: "這個溫度|我們繼續|珍惜維持～", shiho: "clair", cards: ["clair-card1", "clair-card2"] },
    "Izumi澄": { joined: "2025.11.27", text: "畢竟是|開服元老，不可能放手。", photo: "izumi", was: "images/officer-izumi.webp" },
    "九里斯蒂安": { joined: "2025.11.27", text: "拜託房屋的家具位|快點提升吧！", type: "shout", photo: "christian", was: "images/officer-christian.webp", wasLength: 43975, shiho: "christian", cards: ["christian-card1", "christian-card2"] },
    "拉可歐": { joined: "2026.04.10", text: "我還沒看到|小克破完 9.x。", photo: "rakopa", was: "images/officer-rakopa.webp", shiho: "rakopa" },
    "骸梅十穗": { joined: "2025.12.02", text: "這裡有|最純粹的友誼。", cards: ["shiho-card1", "shiho-card2"] },
    "九尾焱狐": { joined: "2025.12.08", text: "俯衝這一下，保證命中。", type: "shout", photo: "kitsune", was: "images/officer-kitsune.webp", cards: ["kitsune-card1"] },
    "豐川奏": { joined: "2025.11.27", text: "AFK", last: true },
    "狂月巴": { joined: "2025.11.29", text: "希望大家能|快樂的打高難！", type: "shout", photo: "kyogetsuba", was: "images/officer-kyogetsuba.webp" },
    "Yumu": { joined: "2025.11.27", text: "你要與我們|龍騎玩家|為敵嗎！", type: "shout", shiho: "yumu" },
    "珈納希亞": { joined: "2026.07.14", text: "那我會直接|黑化成無影喔。" },
  };
  OFFICERS["拉可帕萩琴"] = OFFICERS["拉可歐"]; // 改名前的舊名，後台資料還沒更新時也對得到
  const BURST = "M50.0 2.3L58.2 11.4L70.7 3.5L75.0 15.6L88.7 15.2L86.9 28.7L99.0 34.1L90.5 45.7L99.3 55.2L88.5 62.5L95.3 76.2L82.1 78.9L80.5 92.0L66.7 87.4L60.1 97.4L50.0 90.8L39.5 99.3L32.6 89.1L18.2 93.7L18.0 78.8L5.3 75.8L10.5 62.8L0.8 55.2L9.4 45.7L1.1 34.1L13.9 29.1L10.0 14.0L24.2 14.5L24.0 -16.0L41.8 11.2Z";

  function addBurst(say) {
    if (say.querySelector("svg")) return;
    say.insertAdjacentHTML("afterbegin",
      `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="${BURST}"/></svg>`);
  }

  window.yjcBurst = addBurst; // members-say.js 換外框時也用

  /* 照片輪播：在個人頁自動換張，點擊（或 Enter／空白鍵）看下一張 */
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function startCarousel(pics) {
    if (pics.dataset.ready) return;
    pics.dataset.ready = "1";
    const dots = document.createElement("div");
    dots.className = "pics-dots";
    dots.setAttribute("aria-hidden", "true");
    pics.append(dots);
    pics.setAttribute("role", "button");

    let imgs = [], now = null, timer = null, visible = false;
    const show = (im) => {
      now = im;
      pics.querySelectorAll("img").forEach((x) => x.classList.toggle("on", x === im));
      [...dots.children].forEach((d, i) => d.classList.toggle("on", imgs[i] === im));
      pics.dispatchEvent(new CustomEvent("yjc-photo", { bubbles: true }));   // members-photos.js 換上這張照片的貼紙
    };
    const schedule = () => {
      clearTimeout(timer);
      if (visible && !calm && imgs.length > 1 && pics.closest(".mp")) timer = setTimeout(next, 4500 + Math.random() * 2500);
    };
    const next = () => { if (imgs.length > 1) show(imgs[(imgs.indexOf(now) + 1) % imgs.length]); schedule(); };
    const refresh = () => {                  // 照片有增減、有的改成不顯示時重算
      imgs = [...pics.querySelectorAll("img:not([hidden])")];
      dots.replaceChildren(...imgs.map(() => document.createElement("i")));
      dots.hidden = imgs.length < 2;
      if (imgs.length) { pics.setAttribute("aria-label", `${imgs[0].alt}${imgs.length > 1 ? "，看下一張照片" : ""}`); show(imgs.includes(now) ? now : imgs[0]); }
    };
    pics.addEventListener("click", () => { if (!document.body.classList.contains("yjc-editing")) next(); });
    pics.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); next(); }
    });
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(pics);
    pics.addEventListener("yjc-open", (e) => { if (imgs.length) show(imgs.includes(e.detail) ? e.detail : imgs[0]); schedule(); });   // members-page.js 打開個人頁時，從列表上那張開始
    pics.addEventListener("yjc-pics", refresh);
    refresh();
  }
  window.yjcCarousel = startCarousel;

  function dressOfficers(grid) {
    grid.querySelectorAll(".member").forEach((card) => {
      const o = OFFICERS[card.querySelector("h3")?.textContent.trim()];
      if (!o || card.querySelector(".say")) return;
      if (o.last) card.style.order = 1;
      const img = card.querySelector("img");
      const src = img?.getAttribute("src") || "";
      if (o.photo && (src === o.was || (o.wasLength && src.length === o.wasLength))) {
        img.src = `images/members/${o.photo}.webp`;
      }
      const extras = [];
      [].concat(o.shiho || []).forEach((name) => extras.push([`${name}-shiho`, "十穗攝影"]));
      (o.cards || []).forEach((name) => extras.push([name, "銘牌照"]));
      if (extras.length) {
        const pics = document.createElement("div");
        pics.className = "pics";
        const blank = card.querySelector(".noimg");   // 後台沒有放照片的人，直接用這裡的照片
        (img || blank).before(pics);
        if (!img) blank.hidden = true;
        pics.append(...(img ? [img] : []), ...extras.map(([name, note]) => {
          const extra = document.createElement("img");
          extra.loading = "lazy";
          extra.src = `images/members/${name}.webp`;
          extra.alt = `${card.querySelector("h3").textContent.trim()}（${note}）`;
          return extra;
        }));
        startCarousel(pics);
      }
      const say = document.createElement("div");
      say.className = `say say-${o.type || "talk"}`;
      const text = document.createElement("span");
      o.text.split("|").forEach((part, i) => {
        if (i) text.appendChild(document.createElement("wbr"));
        text.append(part);
      });
      say.appendChild(text);
      if (o.type === "shout") addBurst(say);
      const info = card.querySelector(".info");
      info.before(say);
      const joined = document.createElement("p");
      joined.className = "joined";
      joined.textContent = `加入公會 ${o.joined}`;
      info.querySelector("h3").after(joined);
    });
  }

  document.querySelectorAll(".say-shout").forEach(addBurst);
  document.querySelectorAll(".pics").forEach(startCarousel);
  const grid = document.getElementById("officerGrid");
  if (!grid) return;
  /* 寫在 members.html、帶 data-stay 的幹部卡：後台資料重畫幹部卡時接回後面；後台已有同名的就不用 */
  const stay = [...grid.querySelectorAll("[data-stay]")], nameOf = (c) => c.querySelector("h3")?.textContent.trim();
  const dress = () => {
    const others = [...grid.querySelectorAll(".member:not([data-stay])")].map(nameOf);
    for (const c of stay) {
      if (others.includes(nameOf(c))) c.remove();
      else if (!c.isConnected) grid.append(c);
    }
    dressOfficers(grid);
  };
  dress();
  new MutationObserver(dress).observe(grid, { childList: true });
})();
