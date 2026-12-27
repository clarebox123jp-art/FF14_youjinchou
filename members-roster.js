/* 友人名冊（members.html 的 #roster）：依加入公會日期排列，可搜尋、依職能或喜好篩選
   資料整理自公會成員一覽表（2026-12-26）。只放遊戲相關資訊，不放 DC 名稱、LINE、地區與捐獻。
   ‧ 新增會員：在 ROSTER 加一行即可，順序不拘，畫面會自動依 joined 排列
   ‧ main 主職、sub 次職、craft 採集與製作、goal 遊戲目標、time 上線時間、intro 自我介紹，沒有就省略
   ‧ like 是八項喜好的星數，順序同 LIKES；0 代表沒填 */
(function () {
  const LIKES = ["多人副本", "解任務", "採集", "製作", "PvP", "裝潢", "金碟", "幻卡"]; // 順序也用在會員存檔的 likes，不能調換
  const ROLES = {
    "坦克": ["騎士", "戰士", "暗黑騎士", "絕槍戰士"],
    "治療": ["白魔道士", "學者", "占星術士", "賢者"],
    "近戰": ["龍騎士", "武士", "忍者", "奪魂者", "毒蛇劍士"],
    "遠程物理": ["吟遊詩人", "機工士", "舞者"],
    "遠程魔法": ["黑魔道士", "召喚師", "赤魔道士", "繪靈法師"],
  };
  const ROSTER = [
    { name: "小克瑞爾", joined: "2025-11-27", rank: "帳簿主", main: "白魔道士、占星術士、學者、賢者", sub: "召喚師、繪靈法師", craft: "全職（專精園藝、採掘、鍊金），製作 90／採集 100", like: [5, 4, 5, 2, 2, 5, 2, 2], goal: "公會經營、外觀與家具蒐集", time: "平日 20:00–24:00、假日 09:00–24:00", intro: "玩過國際服2.0~5.0，繁中服7.0通關。熱愛擔任補職，希望公會是讓人感到溫暖的家" },
    { name: "九里斯蒂安", joined: "2025-11-27", rank: "鏡花司", main: "召喚師", sub: "繪靈法師", like: [3, 5, 0, 0, 0, 5, 0, 0], time: "平日 19:00–24:00、假日 11:00–24:00", intro: "只玩過國際服2.0而且都忘記了" },
    { name: "Izumi澄", joined: "2025-11-27", rank: "左侍帳－陽", main: "絕槍戰士、暗黑騎士、黑魔道士", sub: "占星術士、學者、賢者", like: [5, 5, 1, 1, 1, 1, 0, 0] },
    { name: "豐川奏", joined: "2025-11-27", rank: "右侍帳－陰", main: "黑魔道士", sub: "毒蛇劍士", craft: "全採集", like: [5, 5, 5, 3, 1, 5, 0, 0], intro: "玩過國際服到6.0" },
    { name: "Yumu", joined: "2025-11-27", rank: "拓界司" },
    { name: "克里斯灼", joined: "2025-11-27", rank: "拓界司" },
    { name: "格子", joined: "2025-11-27", rank: "右侍帳－陰", main: "暗黑騎士", sub: "吟遊詩人", like: [5, 5, 0, 0, 1, 2, 0, 0], time: "晚上下班後", intro: "現役國際服休閒玩家，除了高難攻略外有問題都可以問我('-'*" },
    { name: "狂月巴", joined: "2025-11-29", rank: "拓界司", main: "白魔道士、占星術士、學者、賢者、黑魔道士", sub: "遠程物理、坦克", craft: "全職，90 級", like: [5, 5, 2, 2, 3, 2, 3, 2], goal: "有什麼玩什麼", intro: "職業都有練可隨時替換, 討厭打身位/有高難局找我" },
    { name: "二月九", joined: "2025-11-30", rank: "友緣人", like: [5, 5, 2, 2, 2, 1, 1, 1], time: "20:00–24:00", intro: "國際服長草，高難都歡迎問我，但不保證對(欸)" },
    { name: "榛果布朗尼", joined: "2025-11-30", rank: "友緣人" },
    { name: "朝霧煦", joined: "2025-11-30", rank: "左侍帳－陽", main: "騎士", sub: "龍騎士", like: [5, 3, 5, 5, 1, 3, 0, 0], goal: "拍拍美照", time: "上班日晚上看到、假日有空會全天", intro: "國際服、陸服都玩過最遠到6.0，喜歡活絡的公會，歡迎大家找我打本唱歌" },
    { name: "糖果小漂亮", joined: "2025-12-02", rank: "友緣人" },
    { name: "骸梅十穗", joined: "2025-12-02", rank: "留影司", like: [4, 5, 0, 0, 1, 3, 0, 0], time: "日班晚上出沒／夜班早上出沒", intro: "第一次玩 慢慢體驗中" },
    { name: "鮑里隆", joined: "2025-12-02", rank: "友緣人" },
    { name: "水母·苦拉給", joined: "2025-12-03", rank: "友緣人", main: "占星術士", craft: "採掘＋園藝、全製作，80 級", like: [5, 3, 5, 5, 2, 1, 3, 1], time: "放假約 10–24 點、上班日約 17–24 點", intro: "FF新手，請多指教" },
    { name: "蒼響", joined: "2025-12-07", rank: "友緣人", main: "遠程物理", like: [3, 3, 0, 0, 3, 1, 0, 0], time: "有空就上", intro: "工作忙" },
    { name: "九尾焱狐", joined: "2025-12-08", rank: "左侍帳－陽", main: "龍騎士", sub: "賢者", craft: "全職，100 級", like: [5, 1, 4, 5, 1, 1, 0, 0], goal: "蒐集裝備坐騎", time: "每天早上到晚上", intro: "全萌新請多多指教" },
    { name: "卡爾", joined: "2025-12-09", rank: "友緣人", main: "戰士", sub: "暗黑騎士、絕槍戰士、騎士", craft: "全生產", like: [5, 5, 5, 5, 5, 3, 0, 0], goal: "努力成為真正的光之戰士", time: "16:00–23:00", intro: "主玩近戰DPS跟絕槍後期想挑戰看看高難 也想休閒的在遊戲裡聊天" },
    { name: "火烤就是美味", joined: "2025-12-09", rank: "友緣人" },
    { name: "宇治凜", joined: "2025-12-10", rank: "友緣人" },
    { name: "菲亞梅塔", joined: "2025-12-11", rank: "友緣人", main: "學者、舞者", sub: "機工士、吟遊詩人、召喚師", craft: "全職，100 級", like: [5, 5, 5, 5, 1, 2, 0, 0] },
    { name: "涅維亞", joined: "2025-12-11", rank: "友緣人", main: "戰士", like: [3, 5, 4, 4, 1, 1, 0, 0] },
    { name: "Rhoe", joined: "2025-12-13", rank: "友緣人", main: "黑魔道士", sub: "騎士、占星術士", craft: "全職", like: [3, 3, 3, 3, 1, 3, 0, 0], time: "固定 18:00 後出沒" },
    { name: "龍鬚糖", joined: "2025-12-14", rank: "友緣人" },
    { name: "九喵睏睏", joined: "2025-12-14", rank: "友緣人" },
    { name: "埃米爾", joined: "2025-12-14", rank: "花魁" },
    { name: "可遇不可達鴨", joined: "2025-12-27", rank: "友緣人", main: "白魔道士", craft: "漁師", like: [3, 3, 2, 3, 1, 1, 0, 0], time: "有時間就玩XD" },
    { name: "太太郎", joined: "2026-02-20", rank: "友緣人" },
    { name: "魯加大棒棒", joined: "2026-02-23", rank: "友緣人" },
    { name: "摩摩喳喳", joined: "2026-03-17", rank: "友緣人" },
    { name: "日曜", joined: "2026-03-19", rank: "友緣人", main: "黑魔道士", sub: "占星術士", like: [5, 0, 0, 0, 0, 0, 4, 0], time: "有空就會上線((?", intro: "熱愛24人本每天一定會去打團隊任務、我愛大運動會w" },
    { name: "星爆擊", joined: "2026-04-03", rank: "友緣人" },
    { name: "拉可歐", joined: "2026-04-10", rank: "鏡花司", main: "武士、毒蛇劍士", sub: "絕槍戰士、暗黑騎士、召喚師、賢者", craft: "全職，100 級", like: [5, 5, 4, 5, 3, 5, 2, 4], goal: "收集所有漂亮的武士刀", time: "有時間就會玩", intro: "繁中服入坑玩家, 請多指教" },
    { name: "Shana", joined: "2026-05-05", rank: "友緣人" },
    { name: "買醬油打的", joined: "2026-05-06", rank: "友緣人" },
    { name: "哈魯德", joined: "2026-07-01", rank: "友緣人" },
    { name: "小露貓", joined: "2026-07-05", rank: "友緣人", main: "奪魂者", sub: "暗黑騎士", like: [5, 1, 1, 1, 5, 3, 2, 1], goal: "戰鬥爽", time: "平日晚上、假日全天（全天掛網）", intro: "大家好，我是新手，請多指教❤️" },
    { name: "變色龍", joined: "2026-07-12", rank: "友緣人" },
    { name: "珈納希亞", joined: "2026-07-14", rank: "拓界司" },
    { name: "長鼻子醫生", joined: "2026-07-22", rank: "友緣人" },
    { name: "小鬼鬼ouo", joined: "2026-07-22", rank: "拓界司", main: "騎士、機工士、毒蛇劍士、白魔道士", sub: "戰士、賢者、武士", like: [5, 5, 1, 1, 2, 1, 4, 3], goal: "挖藏寶圖", time: "平日 18:30–23:00、假日沒事全天都在", intro: "想挖寶的可以找我，也可以找我打副本ww 不保證技術多好就是" },
    { name: "申言", joined: "2026-07-22", rank: "友緣人", main: "學者、占星術士、黑魔道士、忍者", sub: "騎士、舞者、武士", like: [5, 2, 1, 1, 3, 3, 1, 1], goal: "六翼" },
    { name: "麓柒", joined: "2026-07-24", rank: "友緣人" },
    { name: "雲水禪心", joined: "2026-07-25", rank: "友緣人" },
    { name: "凌雪映塵顏", joined: "2026-07-25", rank: "友緣人" },
    { name: "玥光", joined: "2026-09-06", rank: "友緣人" },
    { name: "Nana·b", joined: "2026-10-20", rank: "友緣人", intro: "卡比的媽媽。在公會裡很輕鬆自在，唯一放不下的事：卡比的作業寫了沒？" },
    { name: "Bubu·n", joined: "2026-10-20", rank: "友緣人" },
    { name: "卡比", joined: "2026-10-20", rank: "友緣人", intro: "Nana·b 的女兒。最喜歡跟大家一起玩，作業嘛……打完這一場就寫！" },
    { name: "肚吉貳貳", joined: "2026-10-25", rank: "友緣人" },
    { name: "朔雪緋璃", joined: "2026-11-07", rank: "友緣人" },
    { name: "利露帕爾", joined: "2026-11-08", rank: "友緣人" },
    { name: "茉怜", joined: "2026-11-22", rank: "友緣人", main: "白魔道士", sub: "賢者", like: [5, 4, 3, 2, 1, 0, 1, 0], time: "放假的時候" },
  ].sort((a, b) => a.joined.localeCompare(b.joined));

  const root = document.getElementById("roster");
  if (!root) return;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  };
  const jobsOf = (m) => [m.main, m.sub].filter(Boolean).join("、").split("、");
  const hasRole = (m, role) => jobsOf(m).some((j) => j === role || ROLES[role].includes(j));

  function details(m) {
    const dl = el("dl", "ros-more");
    const add = (label, value) => { if (value) dl.append(el("dt", "", label), el("dd", "", value)); };
    add("最常玩", m.often); // 會員自己選的，由 members-edit.js 填入
    add("次職", m.sub);
    add("採集製作", m.craft);
    add("上線時間", m.time);
    add("遊戲目標", m.goal);
    add("自我介紹", m.intro);
    if (m.like) {
      const dd = el("dd", "ros-likes");
      m.like.forEach((n, i) => {
        if (!n) return;
        const s = el("span", "", LIKES[i]);
        const stars = el("b", "", "★".repeat(n));
        stars.setAttribute("aria-label", `${n} 顆星`);
        s.append(stars);
        dd.append(s);
      });
      dl.append(el("dt", "", "喜好"), dd);
    }
    return dl;
  }

  function row(m) {
    const more = m.often || m.main || m.sub || m.craft || m.time || m.goal || m.intro || m.like;
    const box = el(more ? "details" : "div", "ros-row");
    const head = el(more ? "summary" : "div", "ros-head");
    head.append(
      el("span", "ros-date", m.joined.replaceAll("-", ".")),
      el("span", "ros-name", m.name),
      el("span", "ros-rank", m.rank),
      el("span", "ros-job", m.main || ""),
    );
    box.append(head);
    if (more) box.append(details(m));
    return box;
  }

  const search = el("input");
  search.type = "search";
  search.placeholder = "找名字或職業";
  search.setAttribute("aria-label", "搜尋名冊");
  const select = (label, options) => {
    const s = el("select");
    s.setAttribute("aria-label", label);
    s.append(new Option(label, ""), ...options.map((o) => new Option(o, o)));
    return s;
  };
  const role = select("所有職能", Object.keys(ROLES));
  const like = select("所有喜好", LIKES);
  const count = el("span", "ros-count");
  count.setAttribute("role", "status");
  const tools = el("div", "ros-tools");
  tools.append(search, role, like, count);
  const list = el("div", "ros-list");

  function draw() {
    const q = search.value.trim().toLowerCase();
    const likeIndex = LIKES.indexOf(like.value);
    const found = ROSTER.filter((m) =>
      (!q || [m.name, m.rank, ...jobsOf(m), m.often || ""].join(" ").toLowerCase().includes(q)) &&
      (!role.value || hasRole(m, role.value)) &&
      (likeIndex < 0 || (m.like && m.like[likeIndex] >= 4)));
    count.textContent = `${found.length} 位`;
    list.replaceChildren(...(found.length ? found.map(row) : [el("div", "ros-empty", "沒有符合的友人，換個條件試試。")]));
  }
  [search, role, like].forEach((c) => c.addEventListener("input", draw));
  root.append(tools, list);
  draw();
  window.yjcRoster = { list: ROSTER, likes: LIKES, draw }; // members-edit.js 用來更新自我介紹
})();
