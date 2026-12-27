/* 龍王練習關：一步一步學龍王的操作和機制。對手站著不動也不會倒下，冷卻變短；最後一步對手才開始反擊。
     const L = createLesson(放面板的元素, { onFight })；開打後 L.start(b)，事件 L.on(t, d)，每格 L.tick()，離開 L.stop()
   每一步：t 標題、key 按鍵、x 說明、need 要做幾次、on(事件, 資料) 回傳 true 算做到一次、go 進到這一步時、off 離開這一步時；沒有 need 的是說明，按「下一步」 */
import { DRAGON_KEYS, SIG_HOW } from "./data/dragons.js";

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const btn = (n, f) => { const x = el("button", "", n); x.type = "button"; x.onclick = () => { f(); x.blur(); }; return x; };
const TIP = {
  claw: "滑鼠指著對手，走近後按左鍵。", breath: "站遠一點也打得到。滑鼠指向人多的方向再按右鍵。", tail: "站到對手旁邊再按 Q。", ripple: "站到人群附近按 E，震波會往外擴散三次。",
  roar: "按 R 吼一聲。對手正在詠唱時吼最有用。", homing: "滑鼠指著一個人再按 1，水彈會全部追那個人。", grab: "滑鼠指著一個人按 2，抓到後按左鍵摔出去。太久沒摔，隊友會打你救人。",
  dash: "滑鼠指著遠處的人，按 Shift 衝過去。", flight: "按空白鍵飛上天，用滑鼠選落點，再按左鍵砸下來。在天上時誰都打不到你。",
};
const steps = (b) => {
  const u = b.me, K = u.foe.dragon, S = () => u.dk, part = (k) => S().parts.find((p) => p.k === k); let last = "", x0 = u.x, y0 = u.y, far = 0;
  const hits = (m) => (t, d) => { if (t === "move") last = d.m; return t === "hit" && d.src === u && last === m && !d.o.dot; };
  const moves = DRAGON_KEYS.filter((x) => x.k !== "sig").map(({ k, n, key, how }) => ({ t: n, key, x: TIP[k] + ("grab flight".includes(k) ? "" : how), need: k === "claw" ? 3 : 1,
    on: k === "roar" ? (t, d) => t === "dragon" && d.k === "roar" : k === "flight" ? (t, d) => t === "dragon" && d.k === "fall" : k === "grab" ? (t, d) => t === "dragon" && d.k === "throw" : hits(k) }));
  return [
    { t: "移動", key: "W A S D", x: "先走走看。龍王出招的時候不能移動，要先站好位置再出招。地上的黃圈是你瞄準的人，滑鼠移到誰附近就瞄準誰。", need: 1, on: (t) => { if (t !== "tick") return false; far += Math.hypot(u.x - x0, u.y - y0); x0 = u.x; y0 = u.y; return far > 160; } },
    ...moves,
    { t: `招牌技　${K.title}`, key: "3", x: `能量已經幫你加滿了。${SIG_HOW[u.code]}`, need: 1, go: () => { S().en = 10; }, on: (t, d) => { if (t === "tick" && S().en < 10 && !u.act?.sig && !u.act) S().en = 10; return t === "move" && d.sig; } },
    { t: "部位破壞", x: "剛剛你的左腕被打壞了，看右下角，爪擊變成不能用。你有七個部位，對手從哪一邊打，那一邊的部位就會先壞，壞了就封住一招。不要一直用同一面對著敵人。", go: () => { const p = part("larm"); p.br = true; p.hp = 0; p.hitT = b.time; }, off: () => { const p = part("larm"); p.br = false; p.hp = p.mh; } },
    { t: "倒地", x: "一口氣受到太多傷害（最大 HP 的 22%）會倒地 3 秒，這時傷害是 1.5 倍。血條掉得快的時候，先飛上天或開招牌技。放招牌技的時候不會倒地。" },
    { t: "對手的打法", x: "坦克受到的傷害比較少，還會嘲諷，被嘲諷時你只能打他。治療會一直補血，用抓人、衝撞、追蹤彈先處理治療。對手倒下後不會自己站起來，但有些職業能復活隊友。" },
    { t: "你的機會", x: "HP 剩 75% 時會有手下來幫忙。HP 剩一半時能量馬上全滿。打超過 2 分鐘，雙方的傷害會越來越高。" },
    { t: "實戰練習", x: "對手開始反擊了。練習關裡大家都不會真的倒下，想練多久都可以。準備好就開始正式對戰。", last: 1, go: () => { b.drill.still = false; }, off: () => { b.drill.still = true; } },
  ];
};

export function createLesson(host, { onFight }) {
  const no = el("small"), t = el("b"), key = el("kbd"), x = el("p"), bar = el("div", "ls-n"), prev = btn("上一步", () => go(i - 1)), next = btn("下一步", () => (L[i].last ? onFight() : go(i + 1)));
  const box = el("section", "bt-ls", el("header", "", no, t, key), x, el("footer", "", bar, prev, next)); box.hidden = true; box.setAttribute("aria-label", "龍王練習"); box.setAttribute("aria-live", "polite"); host.insertBefore(box, host.querySelector(".bt-over"));
  let b = null, L = [], i = 0, n = 0, wait = 0;
  function paint() { const s = L[i]; bar.textContent = !s.need ? "" : n >= s.need ? "✓ 做到了！" : s.need > 1 ? `${n}／${s.need}` : "試試看"; bar.classList.toggle("ok", !!s.need && n >= s.need); }
  function go(k) {
    if (L[i]?.off && k !== i) L[i].off(); i = Math.max(0, Math.min(L.length - 1, k)); n = 0; wait = 0; const s = L[i]; s.go?.();
    no.textContent = `${i + 1}／${L.length}`; t.textContent = s.t; key.textContent = s.key || ""; key.hidden = !s.key; x.textContent = s.x; prev.disabled = !i; next.textContent = s.last ? "開始正式對戰" : s.need ? "跳過" : "下一步"; next.className = s.need ? "" : "main"; paint();
  }
  function on(type, d) { const s = L[i]; if (!b || !s?.need || n >= s.need || !s.on(type, d)) return; if (++n >= s.need) { wait = b.time + 1.5; next.textContent = "下一步"; next.className = "main"; } paint(); }
  return {
    start(x) { b = x; b.drill = { still: true }; L = steps(b); i = 0; box.hidden = false; host.classList.add("drill"); go(0); }, on,
    tick() { if (!b) return; on("tick", {}); if (wait && b.time > wait) go(i + 1); },
    stop() { b = null; L = []; box.hidden = true; host.classList.remove("drill"); },
  };
}
