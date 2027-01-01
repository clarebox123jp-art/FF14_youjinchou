/* 照小英雄大對抗（主遊戲）補回來的效果（使用者 2026-12-29：「列出所有技能跟小英雄版不一樣的技能，自己更新改好讓我看」）。
   這裡只有「名稱、MP 怎麼算、怎麼用白話寫、職能分數」；真正的規則在 orig.js。加新效果時兩邊都要寫。
   OPS：主動招式的動作代號（三個字以上，和 engine.js 的單一字母分開）。TAL：被動代號。
     mp(數值, 選項, M=CFG.cost, 算子招式的函式) 照 cost.js 的原則回傳點數；say(數值, 選項, 工具) 說明文字；role(add, 數值, 選項, m, act) 職能分數；
     foe 1＝要有一個敵人當對象、2＝打身邊的敵人（沒有敵人就不能放）
   固定傷害、固定護盾照原文的數字，「等級×50」的上限也照原文；照 HP 幾成算的傷害、做三件新發明，MP 和死亡宣告同一級（16 點，炸彈丟兩次 20 點）。 */
import { CFG } from "../config.js";

/* 科學發明家的六種新發明（原文 _INVENT_POOL），掉在地上讓隊友撿（使用者 2026-12-29）。need 是電腦挑選時看的情況，見 orig.js */
export const INVENT = {
  heal: { n: "全效治療劑", i: "🧪", ops: [["H", .3, { of: "m", t: "all", rev: 1 }], ["S", 50, { of: "n", t: "all" }]] },
  purify: { n: "淨化血清", i: "🧫", ops: [["H", .5, { of: "m", t: "all" }], ["C", 2, { t: "all" }]] },
  boost: { n: "戰術強化劑", i: "⚙️", ops: [["B", "atkup", { r: 2, v: .5, h: 1 }], ["B", "atkmp", { r: 2 }]] },
  smoke: { n: "劇毒煙霧彈", i: "☣️", ops: [["D", ["venom", 2], { all: 1, far: 1 }], ["E", 2, { all: 1, far: 1 }]] },
  beam: { n: "高能光束槍", i: "💥", ops: [["h", 3, { s: 1, ig: 1, sure: 1, rng: 460, st: ["para", 1] }]] },
  field: { n: "反應力場", i: "🛡️", ops: [["B", "invinc", { r: 1 }], ["B", "force", { r: 1 }]] },
};
const D = "dps", H = "heal", T = "tank", S = "support", pct = (v) => +(v * 100).toFixed(1) + "%";
const capped = (o) => (o.lv ? `，最多 等級×${o.lv}` : ""), sum = (L, f) => L.reduce((s, x) => s + f(x), 0);

export const OPS = {
  /* 目標 HP 的幾成＋固定值，不看屬性、不會暴擊。boss BOSS 改成幾成、add 固定值、lv 上限是等級×幾、now 照目前 HP 算、n 次數（隨機挑）、all 打一片 */
  hpcut: { foe: 1, mp: (v, o, M) => M.doom + (o.n > 1 ? M.power : 0), say: (v, o) => `${o.all ? "打範圍內敵人" : o.n > 1 ? `隨機打附近敵人 ${o.n} 下，每下` : "打 1 名敵人"} ${o.add ? o.add + "＋" : ""}${o.now ? "目前" : "最大"} HP ${pct(v)} 的傷害${o.boss ? `（BOSS ${pct(o.boss)}）` : ""}${capped(o)}（無視護盾，不會暴擊）`, role: (add, v, o, m) => add(D, 1.1 * m) },
  bomb: { foe: 1, mp: (v, o, M) => M.doom, say: (v, o) => `在 1 名敵人身上裝炸彈，${o.at} 秒後爆炸，造成 ${o.add}＋最大 HP ${pct(v)} 的傷害（無視護盾，不會暴擊），旁邊的敵人受到一半`, role: (add, v, o, m) => add(D, 1.1 * m) },
  /* 幾秒後再做一段。放招的人倒下就取消 */
  later: { mp: (v, o, M, op) => sum(v, op), say: (v, o, h) => `${o.at} 秒後${o.n ? `（${o.n}）` : ""}${v.map(h.one).join("、")}`, role: (add, v, o, m, act) => v.forEach((x) => act(add, x, 0, m)) },
  /* 收割：小怪 HP 低於幾成直接倒下；BOSS、菁英扣目前 HP 的兩成；自己都恢復同樣的 HP */
  reap: { foe: 1, mp: (v, o, M) => M.doom, say: (v, o) => `收割 1 名 HP 低於 ${pct(v)} 的敵人，直接打倒，自己恢復他剩下的 HP。BOSS 和菁英改成扣掉目前 HP 的 ${pct(o.boss)}${capped(o)}，自己恢復同樣的量`, role: (add, v, o, m) => (add(D, 1 * m), add(T, .3 * m)) },
  lull: { mp: (v, o, M) => v * o.n * M.hp * M.power * M.wide, say: (v, o) => `之後每 ${CFG.control} 秒，只要還有敵人睡著，全隊恢復 ${pct(v)} HP，共 ${o.n} 次`, role: (add, v, o, m) => add(H, .8 * m) },
  /* 時間倒轉：回到上一回合（10 秒為一回合）剛開始的樣子 */
  rewind: { mp: (v, o, M) => M.stop, say: () => "時間倒轉：場上所有人的 HP、MP 和狀態回到上一回合剛開始的樣子（一回合 10 秒），倒下的隊友也會站起來；已經打倒的敵人不會回來", role: (add, v, o, m) => (add(H, 1.2 * m), add(S, .8 * m)) },
  lesson: { foe: 1, mp: (v, o, M) => v * M.power / 2 + M.misc, say: (v) => `拆掉 1 名敵人最多 ${v} 個有利狀態，不夠的每個變成 100% 傷害`, role: (add, v, o, m) => (add(D, .8 * m), add(S, .3 * m)) },
  wish: { mp: (v, o, M) => 2 * M.power, say: () => "向星星許願，10 秒後實現（有人 HP 低於六成許「治癒」，有人低於八五成許「守護」，其他時候許「勇氣」）。治癒：全隊恢復 HP（治療威力 80%）並解除不利狀態；勇氣：全隊攻擊和治療提高 50% 20 秒，隨機 1 位隊友恢復 MP；守護：全隊減傷 80% 10 秒。這段時間沒有隊友倒下，治癒量變 1.5 倍，勇氣、守護多 10 秒", role: (add, v, o, m) => (add(H, .8 * m), add(S, .8 * m)) },
  /* 怨念：倒下的人越多越痛，傷害總和平均補給全隊 */
  grudge: { foe: 2, mp: (v, o, M) => 0, say: (v, o) => `打範圍內敵人 ${pct(v)}×倒下人數的傷害（敵我都算，至少算 3 人，人多會分攤），傷害總和平均變成全隊的 HP，倒下的也能站起來`, role: (add, v, o, m) => (add(D, 1.2 * m), add(H, 1 * m)) },
  raise: { mp: (v, o, M) => M.revive + M.invinc, say: (v, o) => `讓 1 位倒下的隊友變成死靈站起來 ${v * CFG.round} 秒：HP 固定 1、任何傷害和不利狀態都無效、造成傷害 +${pct(o.up)}，時間到會再倒下。沒有人倒下時不能用`, role: (add, v, o, m) => (add(H, .8 * m), add(S, .5 * m)) },
  act: { mp: (v, o, M) => 2 * M.state * (o.t === "all" ? M.wide : 1), say: (v, o) => `讓${o.t === "all" ? "全隊" : " 1 位隊友（攻擊最高的，或滑鼠指的人）"}立刻再行動：招式冷卻歸零，下一招不用 MP`, role: (add, v, o, m) => add(S, (o.t === "all" ? 1.2 : .8) * m) },
  pass: { mp: (v, o, M) => M.state * M.wide, say: () => "把全隊身上的不利狀態轉給附近的敵人", role: (add, v, o, m) => add(S, .6 * m) },
  extend: { mp: (v, o, M) => M.state * M.wide, say: (v) => `全隊身上的有利狀態延長 ${v * CFG.round} 秒`, role: (add, v, o, m) => add(S, .6 * m) },
  cage: { foe: 1, mp: (v, o, M) => 0, say: (v, o) => `把 1 名敵人關進牢籠 ${v * CFG.control} 秒：不能動、不能恢復 HP，有利狀態和被動失效。BOSS 和玩家有 50% 機率提早掙脫，掙脫時受到 ${pct(o.hit)} 傷害`, role: (add, v, o, m) => (add(S, 1.4 * m), add(D, .4 * m)) },
  worsen: { foe: 2, mp: (v, o, M) => v * M.state, say: (v, o) => `範圍內敵人身上隨機 ${v} 個不利狀態變成強力版（效果 1.5 倍），並延長 2 回合`, role: (add, v, o, m) => add(S, 1 * m) },
  crack: { foe: 1, mp: (v, o, M) => M.misc + 3 * M.state, say: (v, o) => `拆掉 1 名敵人最多 ${v} 個有利狀態，每拆 1 個自己得到 ${o.sh} 護盾（最多 ${o.sh * 5}）`, role: (add, v, o, m) => (add(S, .5 * m), add(T, .3 * m)) },
  boom: { mp: () => 0, say: (v) => `引爆場上所有悲傷面具：每層 ${v} 傷害，被炸到的敵人暈眩 ${CFG.control} 秒`, role: (add, v, o, m) => (add(D, .4 * m), add(S, .3 * m)) },
  accuse: { foe: 1, mp: () => 0, say: () => "拆掉 1 名敵人的全部有利狀態，造成「全隊目前 HP 加起來」的傷害（必中、無視護盾、不會暴擊），並讓他認罪：不能動 1.5 秒，受傷加重 100% 10 秒", role: (add, v, o, m) => (add(D, 1 * m), add(S, .6 * m)) },
  tint: { mp: (v, o, M) => M.state, say: (v, o) => `${o.t === "ace" ? "攻擊最高的隊友" : "那位隊友"}的攻擊換成剋制最多敵人的屬性，${v * CFG.round} 秒`, role: (add, v, o, m) => add(S, .4 * m) },
  copybest: { mp: (v, o, M) => M.state, say: (v) => `把敵人之中最高的攻擊力加到自己身上（最多 5＋等級），${v * CFG.round} 秒`, role: (add) => add(D, .5) },
  mask: { mp: () => 0, say: () => "自己戴 1 層快樂面具（造成傷害 +5%），隨機 1 名敵人戴 1 層悲傷面具（受傷 +5%），各最多 5 層；受傷時 30% 機率掉 1 層", role: (add) => (add(D, .6), add(S, .3)) },
  badluck: { mp: (v, o, M) => M.state, say: () => "隨機 1 名敵人得到 1 個隨機不利狀態", role: (add) => add(S, .4) },
  trick: { mp: (v, o, M) => M.ctl, say: () => `隨機 1 名敵人的被動失效 10 秒；敵人沒有被動時，改成暈眩 ${CFG.control} 秒`, role: (add) => add(S, .4) },
  delay: { mp: (v, o, M) => M.state, say: () => `動作最快的敵人晚 ${CFG.control} 秒才出手`, role: (add) => add(S, .3) },
  /* 科學發明家 */
  wall: { mp: () => 0, say: () => "操偶變成傀儡城牆（操偶最大 HP×10），代替全隊承受所有傷害；城牆還在時全隊不能恢復 HP、不能復活，碎掉後變回操偶（一半 HP）", role: (add, v, o, m) => (add(T, 1.6 * m), add(S, .8 * m)) },
  hard: { mp: (v, o, M) => 2 * M.power, say: (v) => `全隊各得到「傀儡守護」，可以擋 ${v} 傷害，不會被無視、拆掉或搶走（重複施放取比較多的）`, role: (add, v, o, m) => (add(T, .8 * m), add(S, .6 * m)) },
  save1: { mp: (v, o, M) => M.deathless, say: () => "他下一次受到致命傷時不會倒下（到戰鬥結束都有效）", role: (add, v, o, m) => (add(H, .4 * m), add(S, .4 * m)) },
  gaze: { foe: 1, mp: (v, o, M) => M.ctl, say: (v, o) => `${pct(v)} 機率封印 1 名敵人的極限爆發（大招）${o.r * CFG.round} 秒，沒成功就拿回一半 MP`, role: (add, v, o, m) => add(S, .8 * m) },
  rob: { foe: 1, mp: (v, o, M) => M.state, say: () => "先奪取敵人 1 個有利狀態", role: (add, v, o, m) => add(S, .2 * m) },
  top: { mp: () => 0, say: (v) => `把 HP 最少的隊友的護盾補到 ${v}`, role: (add) => (add(T, .3), add(S, .3)) },
  nimble: { mp: () => 0, say: (v) => `全隊移動速度 +${pct(v)}`, role: (add) => add(S, .1) },
  invent: { mp: (v, o, M) => M.doom, say: (v, o, h) => `召喚 ${v} 件新發明（自動挑現在最需要的），掉在自己附近的地板上。任何隊友（包括自己）走過去就會撿起來，立刻發揮效果；敵人不能撿。每件留 ${CFG.gear.last} 秒，地上最多 ${CFG.gear.max} 件，再做就換掉最舊的。${Object.values(INVENT).map((x) => `${x.i}${x.n}：${x.ops.map(h.one).join("、")}`).join("。")}`, role: (add, v, o, m) => (add(H, .9 * m), add(S, .9 * m), add(D, .4 * m)) },
  gift: { mp: () => 0, say: (v, o, h) => `一次召喚六種新發明各 1 件，平均分給隊友（自己以外），不用撿，馬上生效；沒有隊友時全部自己用。${Object.values(INVENT).map((x) => `${x.i}${x.n}：${x.ops.map(h.one).join("、")}`).join("。")}`, role: (add, v, o, m) => (add(H, 1.4 * m), add(S, 1.4 * m), add(D, .6 * m)) },
  /* 機械師：召喚血紅戰甲來施展這一招，在場時普攻也由牠打（引擎的 mate）；數字在 config.js 的 armor。攻擊、減傷是兩個有利狀態 */
  armor: { mp: (v, o, M) => 2 * M.state, say: (v) => `召喚血紅戰甲來施展這一招，在場 ${v * CFG.round} 秒：普攻、重擊、招式都由戰甲出手，自己只要走位；這段時間造成傷害 +${pct(CFG.armor.up)}、受到傷害 -${pct(CFG.armor.dr)}。戰甲每 ${CFG.armor.cd} 秒才能召喚一次，冷卻中照樣能放招，只是改由自己出手、沒有加成，MP 少 ${CFG.armor.mp}`, role: (add, v, o, m) => (add(D, .3 * m), add(T, .3 * m)) },
  /* 給其他 1 位隊友（攻擊最高的，或滑鼠指的人）的狀態 */
  mate: { mp: (v, o, M) => M.state * (o.x || 1), say: (v, o, h) => `${o.low ? "HP 最少的隊友" : "攻擊最高的隊友（或滑鼠指的人）"}${h.buff(v, o)}，${o.r * CFG.round} 秒`, role: (add, v, o, m) => add(v === "guarded" ? T : S, .8 * m) },
};

/* 新的狀態：[說明用的名稱, 有利時接在後面的說明]。規則在 orig.js 和 engine.js */
const M = (v) => pct(v);
export const STATES = {
  mute: ["天賦失效"], crack: ["破防"], fear: ["恐懼"], seal: ["爆發封印"], venom: ["猛毒（每 10 秒扣最大 HP 15%，BOSS 4%）"], sad: ["悲傷面具"],
  shine: ["變身", (v) => `，造成傷害 +${M(v)}`], cheap: ["技能的 MP 減半", () => ""], twin: ["普通攻擊變成兩下", () => "，第二下隨機打附近的敵人"], aegis: ["冥佑", (v) => `，受傷時恢復 HP（治療威力 ${M(v)}，每 1.5 秒最多一次）`],
  nio: ["仁王", () => "，全隊受到的傷害都由自己承受"], guarded: ["有人代擋", () => "，受到的傷害由主廚承受"], solid: ["鐵壁", (v) => `，每次受傷減少自己攻擊力 ${M(v)} 的量`], force: ["反應力場", () => "，被打到時無敵消失，並反擊特技 100% 的傷害 1 次"],
  overload: ["負荷超載", () => "，每次受傷立刻恢復一半，並把受到的傷害累積起來，結束時由附近敵人平均承受"], duet: ["同台演出", () => "，他用技能造成傷害或治療時，偶像歌手跟唱，追加 50%（每 10 秒最多 6 下，極限爆發除外）"],
  atkmp: ["普通攻擊恢復 MP", () => `（精神值的 ${M(CFG.mpBack.astro)}，每秒最多一次）`], ghoul: ["死靈"], hackup: ["複製攻擊力"], tint: ["屬性轉換"], armor: ["血紅戰甲", () => `，造成傷害 +${M(CFG.armor.up)}、受到傷害 -${M(CFG.armor.dr)}`],
};

const paid = (mp, c) => `花 ${mp} MP，每 ${c} 秒最多一次`;
export const TAL = {
  extra: { say: ([, p]) => `攻擊或招式打中後 ${pct(p)} 機率立刻再行動 1 次：下一下普通攻擊不用等，或剛才那招的冷卻歸零（再行動的那次不會再觸發）`, role: (add) => add(D, .6) },
  rise: { say: ([, v]) => `倒下後第一次站起來時，HP、攻擊、特技、速度各 +${v}`, role: (add) => add(T, .3) },
  bell: { say: ([, v, mp, c]) => `被打時（${paid(mp, c)}），對方受到同樣的傷害，自己受到的傷害減少特技的 ${pct(v)}`, role: (add) => (add(T, .8), add(D, .3)) },
  ire: { say: ([, p, v]) => `中了不利狀態時 ${pct(p)} 機率把它變成怒火：攻擊 +${pct(v)}，10 秒`, role: (add) => (add(D, .3), add(T, .2)) },
  steady: { say: ([, mp]) => `中了不利狀態時，花 ${mp} MP 直接免疫`, role: (add) => add(T, .5) },
  cover: { say: ([, p, f, flat, x]) => `隊友被單體攻擊打中時，${p < 1 ? pct(p) + " 機率" : ""}上前替他承受${f < 1 ? " " + pct(f) : "全部"}傷害${flat ? `，並用特技的 ${pct(flat)} 減輕` : ""}（自己 HP 剩 15% 以下時不會）${x ? "，承受時同樣可以格擋" : ""}`, role: (add, [, p, f]) => (add(T, .4 + .6 * p * f), add(S, .2)) },
  save: { say: ([, p]) => `用技能時 ${pct(p)} 機率不消耗 MP`, role: (add) => add(S, .3) },
  keen: { say: ([, v]) => `每有 1 件自己做的新發明被撿起來，就幫 HP 最少的隊友補血（治療威力 ${pct(v)}）`, role: (add) => add(H, .6) },
  spark: { say: ([, p]) => `場上任何人（敵人也算）用技能或極限爆發時，${pct(p)} 機率召喚 1 件隨機新發明，掉在自己附近的地板上，任何隊友走過去就能撿來用（地上最多 ${CFG.gear.max} 件，滿了就不會再出現）`, role: (add) => (add(S, .4), add(H, .4)) },
  sip: { say: ([, p]) => `造成傷害後 ${pct(p)} 機率恢復 MP（精神值的 ${pct(CFG.mpBack.astro)}，每秒最多一次）`, role: (add) => add(S, .3) },
  avenge: { say: ([, v, mp, c]) => `隊友或自己受傷時（${paid(mp, c)}），立刻用 ${pct(v)} 傷害反擊`, role: (add) => (add(D, .9), add(S, .2)) },
  skillHit: { say: ([, p, s], h) => `招式造成傷害時 ${pct(p)} 機率讓敵人${h.stText(s)}（被打到的暴擊率 +25%）`, role: (add) => (add(D, .3), add(S, .3)) },
  warn: { say: ([, p, mp, c]) => `敵人要出招前鳴槍警告（${paid(mp, c)}），${pct(p)} 機率嚇得他放棄這一招`, role: (add) => add(S, 1.1) },
  onLag: { say: ([, p]) => `普通攻擊 ${pct(p)} 機率讓敵人晚 ${CFG.control} 秒才出手（BOSS ${+(CFG.control * CFG.bossControl).toFixed(1)} 秒）`, role: (add) => add(S, .6) },
  open: { say: ([, L], h) => `每場戰鬥開始時${L.map(h.one).join("、")}`, role: (add, [, L], act) => L.forEach((x) => act(add, x, 0, .5)) },
  inEl: { say: ([, m, el], h) => `受到${h.EL[el]}屬性傷害 -${pct(1 - m)}`, role: (add) => add(T, .1) },
  noStun: { say: () => "不會暈眩和睡著", role: (add) => add(T, .3) },
  grow: { say: ([, v, m]) => `每 10 秒攻擊 +${pct(v)}（最多 +${pct(m)}）、移動速度也跟著變快，倒下後重新累積；會降低能力的狀態都無效`, role: (add) => add(D, 1) },
  sureHit: { say: ([, p]) => `命中率 +${pct(p)}，可以抵銷對手的閃避`, role: (add) => add(D, .1) },
  teamMpUp: { say: ([, v]) => `全隊自然回 MP 加快 ${pct(v)}`, role: (add) => add(S, .5) },
  softSong: { say: () => "自己打出的傷害不會吵醒睡著的敵人", role: (add) => add(S, .1) },
  ghoul: { say: ([, r]) => `受到致命傷時變成死靈 ${r * CFG.round} 秒（一場一次）：HP 固定 1、任何傷害和不利狀態都無效、攻擊和速度變 2 倍，造成的傷害變成治療 HP 最少的隊友；時間到就倒下`, role: (add) => (add(D, .5), add(H, .3)) },
  breeze: { say: ([, v]) => `自己受傷時恢復 ${pct(v)} HP（每 10 秒最多一次）`, role: (add) => (add(H, .2), add(T, .3)) },
  doll: { say: ([, v]) => `操偶有自己的 HP（最大 HP 的 ${pct(v)}），先替自己擋傷害。操偶壞掉時不能用傀儡守護和火箭拳，被治療或放極限爆發就會修好`, role: (add) => add(T, 1) },
};
export const ORIG = new Set(Object.keys(OPS));
