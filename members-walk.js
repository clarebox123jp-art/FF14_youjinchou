/* 會員像素走路小人：在會員 ID 右邊的空白處來回散步
   ‧ 加一位：把走路圖放進 images/walk/<檔名>.webp（256×64，4 格，面向左），再在 HEROES 加一行
   ‧ rows 是小人的高度（像素格）、side 是圖格左右的留白，兩個都由製圖工具算好
   幹部卡會由 firebase-app.js 重新產生，所以用 MutationObserver 補放 */
(function () {
  const HEROES = {
    "九里斯蒂安": ["christian", 55, 15],
    "九尾焱狐": ["kitsune", 43, 18],
    "Yumu": ["yumu", 43, 17],
    "狂月巴": ["kyogetsuba", 43, 20],
    "Izumi澄": ["izumi", 45, 18],
    "拉可歐": ["rakopa", 46, 14],
    "骸梅十穗": ["shiho", 44, 17],
    "豐川奏": ["toyokawa", 43, 19],
    "珈納希亞": ["gaenasia", 48, 17],
    "榛果布朗尼": ["hazel", 56, 9],
    "水母·苦拉給": ["jellyfish", 48, 14],
    "卡爾": ["karl", 49, 15],
    "火烤就是美味": ["hoyaki", 49, 16],
    "菲亞梅塔": ["fiammetta", 46, 20],
    "涅維亞": ["nivia", 52, 13],
    "龍鬚糖": ["longxu", 46, 17],
    "小克瑞爾": ["clair", 32, 20],
    "宇治凜": ["ujirin", 28, 22],
    "小露貓": ["xiaolu", 28, 18],
    "太太郎": ["taitailang", 32, 22],
    "摩摩喳喳": ["ernula", 34, 21],
    "埃米爾": ["emil", 49, 12],
    "可遇不可達鴨": ["duck", 48, 19],
    "魯加大棒棒": ["rugada", 56, 15],
    "日曜": ["nichiyo", 46, 18],
    "星爆擊": ["starburst", 44, 17],
    "哈魯德": ["harud", 46, 15],
    "變色龍": ["chameleon", 56, 17],
    "小鬼鬼ouo": ["xiaogui", 43, 18],
    "申言": ["shenyan", 47, 17],
    "Bubu·n": ["bubu", 46, 19],
    "肚吉貳貳": ["dujier", 45, 15],
    "朔雪緋璃": ["shuoxue", 47, 18],
    "格子": ["kakuko", 50, 14],
    "吼希": ["hoshi", 49, 14],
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
      const name = card.querySelector(".info h3");
      const hero = HEROES[name?.textContent.trim()];
      if (!hero || card.querySelector(".walk-lane")) return;
      const [file, rows, side] = hero;
      const lane = document.createElement("div");
      lane.className = "walk-lane";
      lane.setAttribute("aria-hidden", "true");
      lane.style.cssText = `--rows:${rows};--side:${side};--trip:8s;--delay:${(-Math.random() * 8).toFixed(1)}s`;
      lane.innerHTML = '<div class="walk-path"><div class="walk-turn"><div class="walk-hero"></div></div></div>';
      lane.querySelector(".walk-hero").style.backgroundImage = `url("images/walk/${file}.webp")`;
      const row = document.createElement("div");
      const id = document.createElement("div");
      row.className = "walk-row";
      id.className = "walk-id";
      const joined = card.querySelector(".info .joined");
      name.before(row);
      id.append(name);
      if (joined) id.append(joined);
      row.append(id, lane);
      seen.observe(lane);
      sized.observe(lane);
    });
  }
  place(document);
  const officers = document.getElementById("officerGrid");
  if (officers) new MutationObserver(() => place(officers)).observe(officers, { childList: true });
})();
