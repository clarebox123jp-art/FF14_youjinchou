/* 會員像素走路小人：在個人頁左下方、照片和對話泡泡下面（位置在 members-page.css）
   ‧ 加一位：把走路圖放進 images/walk/<檔名>.webp（512×128，4 格，面向左；遊戲點數的兩倍），再在 HEROES 加一行
   ‧ rows 是小人的高度（遊戲點數）、side 是圖格左右的留白，兩個都由製圖工具算好
   幹部卡會由 firebase-app.js 重新產生，所以用 MutationObserver 補放 */
(function () {
  const HEROES = {
    "九里斯蒂安": ["christian", 56, 18],
    "九尾焱狐": ["kitsune", 42, 20],
    "Yumu": ["yumu", 42, 21],
    "狂月巴": ["kyogetsuba", 42, 21],
    "Izumi澄": ["izumi", 42, 20],
    "拉可歐": ["rakopa", 44, 19],
    "骸梅十穗": ["shiho", 42, 19],
    "豐川奏": ["toyokawa", 42, 21],
    "珈納希亞": ["gaenasia", 45, 19],
    "榛果布朗尼": ["hazel", 57, 11],
    "水母·苦拉給": ["jellyfish", 49, 18],
    "卡爾": ["karl", 49, 17],
    "火烤就是美味": ["hoyaki", 49, 17],
    "菲亞梅塔": ["fiammetta", 44, 20],
    "涅維亞": ["nivia", 53, 14],
    "龍鬚糖": ["longxu", 45, 18],
    "小克瑞爾": ["clair", 32, 22],
    "宇治凜": ["ujirin", 28, 23],
    "小露貓": ["xiaolu", 30, 21],
    "太太郎": ["taitailang2", 31, 23],
    "摩摩喳喳": ["ernula", 36, 23],
    "埃米爾": ["emil2", 51, 16],
    "可遇不可達鴨": ["duck", 44, 18],
    "魯加大棒棒": ["rugada", 56, 14],
    "日曜": ["nichiyo", 44, 19],
    "星爆擊": ["starburst", 44, 18],
    "哈魯德": ["harud", 44, 19],
    "變色龍": ["chameleon", 53, 19],
    "小鬼鬼ouo": ["xiaogui", 42, 19],
    "申言": ["shenyan", 45, 17],
    "Bubu·n": ["bubu", 44, 19],
    "肚吉貳貳": ["dujier", 44, 18],
    "朔雪緋璃": ["shuoxue", 44, 16],
    "格子": ["kakuko", 44, 17],
    "卡比": ["kabi", 44, 17],
    "Nana·b": ["nana", 44, 18],
    "蒼響": ["cangxiang", 44, 17],
    "朝霧煦": ["asagiri", 44, 17],
    "吼希": ["hoshi", 49, 11],
  };
  const seen = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle("on", e.isIntersecting));
  });
  // 空白多寬就走多遠：依實際距離算來回時間，讓每個人走路的速度差不多
  const sized = new ResizeObserver((entries) => {
    entries.forEach(({ target: lane }) => {
      const u = parseFloat(getComputedStyle(lane).getPropertyValue("--u")) || 2;
      const far = lane.clientWidth - (64 - 2 * lane.style.getPropertyValue("--side")) * u;
      lane.style.setProperty("--trip", `${Math.max(6, (far * 2) / (u * 11)).toFixed(1)}s`);
    });
  });
  function place(root) {
    root.querySelectorAll(".member").forEach((card) => {
      const hero = HEROES[card.querySelector(".info h3")?.textContent.trim()];
      if (!hero || card.querySelector(".walk-lane")) return;
      const [file, rows, side] = hero;
      const lane = document.createElement("div");
      lane.className = "walk-lane";
      lane.setAttribute("aria-hidden", "true");
      lane.style.cssText = `--rows:${rows};--side:${side};--trip:8s;--delay:${(-Math.random() * 8).toFixed(1)}s`;
      lane.innerHTML = '<div class="walk-path"><div class="walk-turn"><div class="walk-hero"></div></div></div>';
      lane.querySelector(".walk-hero").style.backgroundImage = `url("images/walk/${file}.webp")`;
      card.append(lane);
      seen.observe(lane);
      sized.observe(lane);
    });
  }
  place(document);
  const officers = document.getElementById("officerGrid");
  if (officers) new MutationObserver(() => place(officers)).observe(officers, { childList: true });
})();
