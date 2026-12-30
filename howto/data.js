/* 圖文玩法教學的內容。一張卡片：img 圖的代號、t 名稱、key 鍵盤按鍵、k 動作代號（keyname.js）、x 一句話（盡量 20 字以內）、tx 觸控和手把時的說法。
   ★ 改操作或數值時，這裡、battle/play.js 的 KEYS 和各頁「詳細規則」要一起改 */
const C = {
  walk: { img: "walk", t: "走路", key: "W A S D|方向鍵", k: "move", x: "按住就會走。" },
  run: { img: "run", t: "奔跑", key: "方向鍵 ×2", x: "同方向快按兩次，全部放開才停。會用耐力。", tx: "推到底 1 秒就會跑。會用耐力。" },
  atk: { img: "atk", t: "攻擊", key: "左鍵|J", k: "atk", x: "連按三下，第三下最重。" },
  aim: { img: "aim", t: "瞄準", key: "滑鼠", k: "aim", x: "指哪裡就打哪裡，指著敵人就打他。", tx: "自動打最近的敵人。" },
  heavy: { img: "heavy", t: "重擊", key: "左鍵按住 2 秒", k: "heavy", x: "蓄滿再放開，震開或貫穿敵人。會用耐力。" },
  skill: { img: "skill", t: "主動技能", key: "1|2", k: "active1 active2", x: "往滑鼠指的地方放。會用 MP。", tx: "自動選該打、該補的人。會用 MP。" },
  chant: { img: "chant", t: "完整詠唱", key: "按住 1、2、3", x: "魔法按住唸完，效果 1.5～3 倍。" },
  castaim: { img: "castaim", t: "移動目標圓圈", key: "詠唱中移動滑鼠", x: "一邊唸，一邊把範圍招式移到想打的地方。", tx: "按著招式鈕拖曳，或推手把右類比。" },
  keep: { img: "keep", t: "唸滿等放開", key: "遊戲設定", x: "勾選後唸滿會維持著，放開才施展扣 MP。" },
  burst: { img: "burst", t: "極限爆發", key: "3", k: "burst", x: "能量滿了才能放。" },
  jump: { img: "jump", t: "跳", key: "空白鍵", k: "jump", x: "躲橘黃色的地面攻擊。" },
  roll: { img: "roll", t: "翻滾", key: "Shift|L", k: "roll", x: "有 0.3 秒無敵，快被打到時翻。" },
  guard: { img: "guard", t: "防禦", key: "右鍵|K", k: "guard", x: "被打到的瞬間按下，不受傷還會反擊。" },
  rescue: { img: "rescue", t: "急救", key: "F", k: "rescue", x: "站在倒下的隊友旁，不動 5 秒救起來。" },
  sit: { img: "sit", t: "坐下", key: "X", x: "HP 和 MP 恢復加快一倍。" },
};
const MOVE = [C.walk, C.run, C.jump, C.roll, C.guard, C.sit], HIT = [C.atk, C.aim, C.heavy, C.skill, C.chant, C.castaim, C.keep, C.burst];
const KEYS = [["T", "換鎖定"], ["滾輪", "拉近拉遠"], ["Enter", "說話"], ["Esc", "暫停"]];
/* 屬性相剋：水→火→草→土→風→水 */
const EL = [["水", "#3f86d8"], ["火", "#d8502c"], ["草", "#4c9a3c"], ["土", "#a57a36"], ["風", "#37a392"]], at = (i, r) => { const a = (i / 5) * 2 * Math.PI - Math.PI / 2; return [80 + r * Math.cos(a), 52 + r * .92 * Math.sin(a)]; };
const WHEEL = `<svg viewBox="0 0 160 106" font-family="sans-serif" font-weight="700" text-anchor="middle"><defs><marker id="htA" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0 0 8 4 0 8z" fill="#5a4630"/></marker></defs>${EL.map((_, i) => { const p = at(i, 41), q = at((i + 1) % 5, 41), f = (a, b, t) => a + (b - a) * t; return `<path d="M${f(p[0], q[0], .3)} ${f(p[1], q[1], .3)}L${f(p[0], q[0], .72)} ${f(p[1], q[1], .72)}" stroke="#5a4630" stroke-width="2.6" marker-end="url(#htA)"/>`; }).join("")}${EL.map(([n, c], i) => { const [x, y] = at(i, 41); return `<circle cx="${x}" cy="${y}" r="11" fill="${c}"/><text x="${x}" y="${y + 4}" font-size="11" fill="#fff">${n}</text>`; }).join("")}</svg>`;

const DK = [["claw", "爪擊", "左鍵|J", "近距離扇形，按住會一直抓。"], ["breath", "龍息", "右鍵|K", "噴一大片，附加異常狀態。"], ["tail", "甩尾", "Q", "掃開身邊一圈。"], ["ripple", "震波", "E", "三圈往外擴散，逼人跳起來。"], ["roar", "咆哮", "R", "打斷詠唱，沒舉盾的人可能腿軟。"], ["homing", "追蹤彈", "1", "全部追滑鼠指的那個人。"], ["grab", "抓人", "2", "抓到後按左鍵摔出去。"], ["dash", "衝撞", "Shift", "往滑鼠的方向直線衝。"], ["flight", "飛天", "空白鍵", "選好落點，按左鍵砸下來。"]].map(([k, t, key, x]) => ({ img: k, k, t, key, x }));

export const GUIDES = {
  battle: { tabs: [
    { n: "基本操作", groups: [{ t: "移動和閃避", cards: MOVE }, { t: "攻擊和救人", cards: [...HIT, C.rescue], keys: KEYS }] },
    { n: "看懂戰場", groups: [{ t: "地上的顏色", cards: [
      { img: "red", t: "紅色", x: "填滿就會打中，快離開或翻滾。" }, { img: "orange", t: "橘黃色", x: "跳起來就能躲。" }, { img: "green", t: "綠色亮圈", x: "BOSS 放大招時，快站進去。" }] },
    { t: "戰鬥中", cards: [
      { img: "orbs", t: "光球", x: "每 30 秒落下，走過去吃。紅補 HP、藍補 MP、黃補耐力。" }, { img: "stamina", t: "耐力", x: "角色旁的黃色弧線，停下來就會恢復。" }, { img: "air", t: "空戰", x: "飛起來的敵人要用遠程或魔法打，打中 10 下會掉下來。" }, { svg: WHEEL, t: "屬性相剋", x: "順著箭頭打，傷害 1.3 倍；反過來 0.75 倍。" }] }] },
    { n: "當龍王", groups: [{ t: "用滑鼠瞄準，出招時不能移動", cards: [...DK, { pic: "battle/dk8/icon_fire.webp", t: "招牌技", key: "3", k: "sig", x: "能量滿了才能放，八隻龍王都不一樣。" }] },
    { t: "輸贏", cards: [{ icon: "🏆", t: "打倒四個人就贏", x: "他們會互相急救，打他就能中斷。" }, { icon: "💥", t: "部位會壞", x: "壞掉的部位會封住一招，別一直用同一面對人。" }, { icon: "⚡", t: "HP 剩一半", x: "能量馬上全滿，是反擊的好機會。" }] }] },
    { n: "連線對戰", groups: [{ cards: [{ img: "n_invite", t: "1　開房間", x: "把邀請訊息貼到 DC，朋友點連結就進房。" }, { img: "n_seat", t: "2　選位子", x: "按「坐這裡」。空位由電腦補，沒坐下就是觀戰候補。" }, { img: "n_ready", t: "3　按 F 準備", x: "房主開始後，全部人準備好就倒數 5 秒開打。" }] }] },
  ] },
  dojo: { tabs: [{ n: "操作", groups: [{ cards: [{ img: "posts", t: "六個木樁", x: "右邊三個測傷害，左邊三個會扣血，測治療。" }, ...HIT, ...MOVE], keys: [["滾輪", "拉近拉遠"]] }] }] },
  ox: { tabs: [
    { n: "怎麼玩", groups: [{ cards: [
      { img: "ox_side", t: "1　前 15 題選 ○ ✕", x: "10 秒內走到你的答案那一邊。" }, { img: "ox_four", t: "2　後 15 題四選一", x: "走到 A、B、C、D 其中一區。" }, { img: "ox_bag", t: "3　答對撿福袋", x: "走過去就撿。福袋 1,000、元寶 3,000 gil。" }, { img: "claw", t: "4　答錯打龍王", x: "60 秒內和同區的人一起打倒牠。" }] },
    { t: "操作（和幻想副本挑戰一樣）", cards: [C.walk, C.run, C.roll, C.jump, C.guard, C.atk, { ...C.skill, key: "1|2|3", k: "active1 active2 burst", t: "放招式", x: "3 是極限爆發，能量滿了才能放。", tx: "爆發要能量滿了才能放。" }, C.castaim, C.keep, C.rescue], keys: [["X", "坐下"], ["滾輪", "拉近拉遠"], ["Enter", "說話"]] }] },
    { n: "龍王機制", groups: [{ t: "龍王讀條時照著站，站錯就倒下（鋼鐵、月環是扣血加易傷）", cards: [
      { img: "m_iron", t: "鋼鐵", x: "橘色大圓：離開。站錯扣 50% HP 加易傷。" }, { img: "m_donut", t: "月環", x: "中間有洞：躲進去。站錯扣 50% HP 加易傷。" }, { img: "m_stack", t: "分攤", x: "黃色箭頭往中間擠：到那個人身邊集合。" }, { img: "m_spread", t: "散開", x: "粉紅圈：和別人拉開，圈不要疊到人。" }, { img: "m_knock", t: "擊退", x: "滿地箭頭：先往反方向站，別撞到尖刺。" }, { img: "m_tether", t: "連線", x: "橘色鎖鏈：和連著的人拉遠，扯斷它。" }, { img: "m_tower", t: "踩塔", x: "光柱：每座塔都要有人站，變藍色就對了。" }, { img: "m_bust", t: "死刑", x: "被點名的人舉盾。只有坦克能靠近分攤，別人靠近即死。" }] }] },
    { n: "福袋爭奪戰", groups: [{ t: "主辦人開啟時，撿福袋的人改用這三招", cards: [
      { img: "w_ram", t: "衝撞", key: "1", k: "active1", x: "把前面的人撞去牆邊，暈 1 秒。" }, { img: "w_safe", t: "無敵", key: "2", k: "active2", x: "5 秒內推不動、炸不暈。" }, { img: "w_wind", t: "招風", key: "3", k: "burst", x: "把場上的福袋都吸過來。" }] },
    { t: "每 10 秒掉下三種球", cards: [{ img: "w_orbs", t: "加速球、無敵球", key: "4|5", x: "⚡ 加速按 4，★ 無敵按 5。撿到先存著，各存一個。" }, { img: "w_bomb", t: "炸彈球", x: "碰到別人就傳出去，10 秒到會炸飛附近的人。" }] }] },
    { n: "獎金", groups: [{ cards: [
      { icon: "🥇", t: "知識榜", x: "只看答對題數，前三名同分就加賽。" }, { icon: "⚔️", t: "鬥士獎", x: "輸出、守護、救援各一名，至少打 4 場龍王。" }, { pic: "lottery/assets/coin.webp", t: "福袋獎金", x: "撿多少領多少，可以和其他獎一起領。" }, { icon: "🎁", t: "參加獎", x: "答滿 10 題就有。" }, { pic: "lottery/assets/drum.webp", t: "福引抽獎", x: "答滿 10 題的人，賽後每人轉一次。" }] }] },
  ] },
  draw: { tabs: [{ n: "怎麼玩", groups: [{ cards: [
    { img: "dr_pick", t: "1　選一個來畫", x: "輪到你時三選一，不能寫字。" }, { img: "dr_guess", t: "2　其他人搶答", x: "第一個猜中得 10 分，之後少 1 分，最少 5 分。" }, { img: "dr_score", t: "3　畫家也得分", x: "每有一人猜中得 2 分，最多 10 分。" }] }] }] },
  scenes: { tabs: [{ n: "怎麼玩", groups: [{ cards: [
    { img: "sc_walk", t: "散步", key: "W A S D|滑鼠點地面", x: "連按兩次方向鍵奔跑。" }, { img: "sc_sit", t: "坐下", key: "X", x: "走動就會站起來。" }, { img: "sc_say", t: "說話", key: "Enter", x: "打字後再按一次送出。" }, { img: "sc_pvp", t: "PVP", x: "按「打開 PVP」和朋友切磋。" }] }] }] },
};
/* 只有靜止圖的 */
export const STILL = new Set(["posts", "n_invite", "n_seat", "n_ready", "dr_pick", "dr_guess", "dr_score", "sc_sit", "sc_say", "sc_pvp"]);
