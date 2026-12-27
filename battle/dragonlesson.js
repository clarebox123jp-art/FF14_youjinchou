/* 龍王練習關：一步一步學龍王的操作和機制。對手站著不動也不會倒下，冷卻變短；最後一步對手才開始反擊。
   只有步驟的內容，面板在 lesson.js */
import { createLesson as panel } from "./lesson.js";
import { DRAGON_KEYS, SIG_HOW } from "./data/dragons.js";

const TIP = {
  claw: "滑鼠指著對手，走近後按左鍵。", breath: "站遠一點也打得到。滑鼠指向人多的方向再按右鍵。", tail: "站到對手旁邊再按 Q。", ripple: "站到人群附近按 E，震波會往外擴散三次。",
  roar: "按 {roar} 吼一聲。對手正在詠唱時吼最有用。", homing: "{aim}指著一個人再按 {homing}，水彈會全部追那個人。", grab: "{aim}指著一個人按 {grab}，抓到後按{claw}摔出去。太久沒摔，隊友會打你救人。",
  dash: "{aim}指著遠處的人，按 {dash} 衝過去。", flight: "按 {flight} 飛上天，用{aim}選落點，再按{claw}砸下來。在天上時誰都打不到你。",
};
/* 說明裡的滑鼠、左鍵、右鍵，照現在的操控方式換字 */
const say = (t) => t.replace(/滑鼠/g, "{aim}").replace(/左鍵/g, "{claw}").replace(/右鍵/g, "{breath}");
const steps = (b) => {
  const u = b.me, K = u.foe.dragon, S = () => u.dk, part = (k) => S().parts.find((p) => p.k === k); let last = "", x0 = u.x, y0 = u.y, far = 0;
  const hits = (m) => (t, d) => { if (t === "move") last = d.m; return t === "hit" && d.src === u && last === m && !d.o.dot; };
  const moves = DRAGON_KEYS.filter((x) => x.k !== "sig").map(({ k, n, how }) => ({ t: n, key: k, x: say(TIP[k] + ("grab flight".includes(k) ? "" : how)), need: k === "claw" ? 3 : 1,
    on: k === "roar" ? (t, d) => t === "dragon" && d.k === "roar" : k === "flight" ? (t, d) => t === "dragon" && d.k === "fall" : k === "grab" ? (t, d) => t === "dragon" && d.k === "throw" : hits(k) }));
  return [
    { t: "移動", key: "move", x: "先走走看。龍王出招的時候不能移動，要先站好位置再出招。地上的黃圈是你瞄準的人，{aim}指到誰附近就瞄準誰。", need: 1, on: (t) => { if (t !== "tick") return false; far += Math.hypot(u.x - x0, u.y - y0); x0 = u.x; y0 = u.y; return far > 160; } },
    ...moves,
    { n: "招牌技", t: `招牌技　${K.title}`, key: "sig", x: `能量已經幫你加滿了。${say(SIG_HOW[u.code])}`, need: 1, go: () => { S().en = 10; }, on: (t, d) => { if (t === "tick" && S().en < 10 && !u.act?.sig && !u.act) S().en = 10; return t === "move" && d.sig; } },
    { t: "部位破壞", x: "剛剛你的左腕被打壞了，看右下角，爪擊變成不能用。你有七個部位，對手從哪一邊打，那一邊的部位就會先壞，壞了就封住一招。不要一直用同一面對著敵人。", go: () => { const p = part("larm"); p.br = true; p.hp = 0; p.hitT = b.time; }, off: () => { const p = part("larm"); p.br = false; p.hp = p.mh; } },
    { t: "倒地", x: "一口氣受到太多傷害（最大 HP 的 22%）會倒地 3 秒，這時傷害是 1.5 倍。血條掉得快的時候，先飛上天或開招牌技。放招牌技的時候不會倒地。" },
    { t: "對手的打法", x: "坦克受到的傷害比較少，還會嘲諷，被嘲諷時你只能打他。治療會一直補血，用抓人、衝撞、追蹤彈先處理治療。對手倒下後不會自己站起來，但有些職業能復活隊友。" },
    { t: "你的機會", x: "HP 剩 75% 時會有手下來幫忙。HP 剩一半時能量馬上全滿。打超過 2 分鐘，雙方的傷害會越來越高。" },
    { t: "實戰練習", x: "對手開始反擊了。練習關裡大家都不會真的倒下，想練多久都可以。準備好就開始正式對戰。", last: 1, go: () => { b.drill.still = false; }, off: () => { b.drill.still = true; } },
  ];
};

export function createLesson(host, { onFight }) {
  const L = panel(host, { label: "龍王練習", steps, done: onFight, doneText: "開始正式對戰" });
  const start = L.start; L.start = (b) => { b.drill = { still: true }; start(b); }; return L;
}
