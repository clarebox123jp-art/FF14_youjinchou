/* 個人頁的小人：站在原地輪播走、跑、跳、翻滾、攻擊、詠唱、受傷、勝利（節奏和「小英雄大對抗」幻境迷宮首頁相同）
   ‧ 圖和幻想副本挑戰共用 battle/men/<代號>_<動作>.webp（768×576，4×3 格，每格 192、腳底第 181 列），名單在 battle/data/men.js
   ‧ 手上的武器跟著幻想副本挑戰的職業（卡片的 data-cls，由 members-edit.js 寫入），畫法在 battle/arms.js；職業還沒讀到就先空手
   ‧ 只有打開個人頁時才下載和播放；系統設定「減少動態效果」時只站著；沒有戰鬥圖的會員維持走路小人 */
import { MEN, looksOf, lookAt, nextLook } from "./battle/data/men.js";
import { armFile, armedUrl } from "./battle/arms.js";

const TICK = 120, LONG = 12;             // 每格 120 毫秒，一個動作 12 格
/* [動作圖, 第幾列, 12 格各用第幾張]。列：走跑跳滾詠唱是 0 正面、2 側面；攻擊 0 直拳、1 飛踢、2 大招；勝利 0 揮手、1 歡呼、2 舉拳 */
const POSES = [
  ["walk", 0, "012301230123"], ["run", 0, "012301230123"], ["jump", 0, "000112223333"],
  ["walk", 2, "012301230123"], ["run", 2, "012301230123"], ["jump", 2, "000112223333"], ["roll", 2, "012301230123"],
  ["atk", 0, "001122330123"], ["atk", 1, "000111223333"], ["chant", 2, "001122330011"], ["atk", 2, "000111223333"],
  ["hit", 0, "000111222333"], ["win", 0, "001122330011"], ["win", 1, "001122330011"], ["win", 2, "001122333333"],
];
const LIFT = [0, 0, 0, 5, 10, 13, 13, 12, 9, 4, 0, 0];      // 跳起來的高度（一格的百分比）
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const sheets = new Map();
function sheet(code, act, cls) {
  const arm = act === "atk" && cls && armFile(code, cls), key = arm ? arm.slice(4, -5) : `${code}_${act}`;
  if (!sheets.has(key)) { const im = new Image(); im.src = `battle/men/${key}.webp`; sheets.set(key, im); }
  return sheets.get(key);
}
let now = null, timer = 0;               // 正在播的 { hero, code, tick }
function draw() {
  const { hero, code, tick } = now, cls = hero.closest("article.member")?.dataset.cls || "", still = calm.matches, at = Math.floor(tick / LONG) % POSES.length, t = still ? 1 : tick % LONG;
  let [act, row, frames] = POSES[still ? 3 : at], frame = +frames[t];
  if (!still && t === 4) sheet(code, POSES[(at + 1) % POSES.length][0], cls);      // 先準備下一個動作的圖
  let im = sheet(code, act, cls);
  if (!im.naturalWidth) { act = "walk"; frame = 1; im = sheet(code, act, cls); if (row > 2) row = 0; }
  if (!im.naturalWidth) return;
  hero.style.backgroundImage = `url("${cls && armedUrl(im, code, act, cls) || im.src}")`;
  hero.style.backgroundPosition = `${frame * 100 / 3}% ${row * 50}%`;
  hero.style.transform = act === "jump" ? `translateY(-${LIFT[t]}%)` : "";
  hero.dataset.pose = `${act}${row}`;
}
function run() {
  clearInterval(timer); timer = 0;
  if (!now || document.hidden) return;
  draw();
  if (calm.matches) sheet(now.code, "walk").addEventListener("load", () => now && draw(), { once: true });
  else timer = setInterval(() => { now.tick++; draw(); }, TICK);
}
export function playFight(card, name) {
  stopFight();
  const lane = card.querySelector(".walk-lane"), [, code] = MEN.find((m) => m[0] === name) || [], rows = Math.max(...looksOf(name).map((m) => m[2]));
  if (!lane || !code) return;
  let hero = lane.querySelector(".walk-fight");
  if (!hero) { hero = document.createElement("div"); hero.className = "walk-fight"; lane.append(hero); }
  lane.classList.add("fight"); lane.style.setProperty("--rows", rows);
  now = { hero, code, tick: 0 }; run();
}
/* 小人下方的兩個按鈕
   ‧ 更換造型：按一次換下一套，最後一套再按回到第一套（造型名單在 battle/data/men.js）；只有一套時按了會說明
   ‧ 新造型申請：交給 members-edit.js 開申請視窗（members-apply.js）。還沒有小人的會員只放這一個，排在對話泡泡下面 */
export function placeLook(card, name) {
  if (card.querySelector(".look-bar")) return;
  const lane = card.querySelector(":scope > .walk-lane"), n = looksOf(name).length, bar = document.createElement("div");
  const button = (text) => { const b = document.createElement("button"); b.type = "button"; b.className = "look-go"; b.append(text); bar.append(b); return b; };
  bar.className = lane ? "look-bar" : "look-bar alone";
  if (lane && n) {
    const b = button("更換造型"), at = document.createElement("small"); b.append(at);
    const show = (i) => { at.textContent = `${i + 1}／${n}`; b.setAttribute("aria-label", `更換造型，現在是第 ${i + 1} 套，共 ${n} 套`); };
    show(lookAt(name));
    let back = 0;
    b.onclick = () => {
      if (n < 2) { at.textContent = "目前只有 1 套"; clearTimeout(back); back = setTimeout(() => show(0), 2500); return; }
      const i = nextLook(name), tick = now?.tick || 0; show(i); playFight(card, name); if (now) { now.tick = tick; draw(); }
    };
  }
  const ask = button("新造型申請"); ask.classList.add("look-ask");
  ask.onclick = () => document.dispatchEvent(new CustomEvent("yjc-look-ask", { detail: name }));
  if (lane) { lane.removeAttribute("aria-hidden"); lane.append(bar); } else card.append(bar);
}
export function stopFight() { now = null; run(); }
document.addEventListener("visibilitychange", run);
calm.addEventListener("change", run);
