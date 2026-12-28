/* 會員的等級和能力值（全公會共用，網頁和小遊戲都讀這一份）
   ‧ BASE 是起始等級和基本能力（所有會員從 LV.5 開始）；STATS 是六項能力和說明，順序就是六維圖從正上方（12 點鐘）開始順時針的順序，由會長指定
   ‧ paintStats(卡片, 數值) 畫出 LV、HP、MP 和六維圖，可以重複呼叫；沒給的數值用 BASE
   ‧ 會員的實際數值由外部帶入：useStats((遊戲 ID) => ({ lv, hp, mp, str, … }))，資料更新後再呼叫一次就會重畫 */
export const BASE = { lv: 5, hp: 100, mp: 20, str: 5, int: 5, dex: 5, mnd: 5, vit: 5, spd: 5 };
export const MAX = 99;                   // 單項能力的上限
export const STATS = [
  { id: "vit", name: "耐力", note: "影響物理防禦力、HP最大值、耐力條最大值和恢復速度" },
  { id: "str", name: "力量", note: "影響近戰物理攻擊力和物理暴擊率" },
  { id: "dex", name: "靈巧", note: "影響遠程物理攻擊力和命中率及迴避率" },
  { id: "spd", name: "速度", note: "影響移動速度、攻擊速度、冷卻時間" },
  { id: "int", name: "智力", note: "影響魔法攻擊力、詠唱速度" },
  { id: "mnd", name: "精神", note: "影響治療魔法威力、魔法防禦力、MP最大值" }
];

let source = () => BASE;
export const statsFor = (name) => source(name) || BASE;
export function useStats(fn) { source = fn; document.dispatchEvent(new Event("yjc-stats")); }

const make = (tag, className, ...kids) => { const e = document.createElement(tag); e.className = className; e.append(...kids); return e; };
/* 圖的半徑是 1。刻度用平方根：99 剛好到最外圈，初始的 5 點也看得出形狀 */
const far = (v) => Math.sqrt(Math.min(MAX, Math.max(0, v)) / MAX);
const ring = (values) => values.map((v, i) => { const a = (i * Math.PI) / 3; return `${(far(v) * Math.sin(a)).toFixed(3)},${(-far(v) * Math.cos(a)).toFixed(3)}`; }).join(" ");
const GRID = [10, 30, 60, MAX].map((v) => `<polygon class="stats-ring" points="${ring(STATS.map(() => v))}"/>`).join("") +
  STATS.map((_, i) => `<line class="stats-ring" x2="${Math.sin((i * Math.PI) / 3).toFixed(3)}" y2="${(-Math.cos((i * Math.PI) / 3)).toFixed(3)}"/>`).join("");

function build() {
  const map = make("div", "stats-map"), note = make("div", "stats-note", "點能力看說明");
  map.innerHTML = `<svg viewBox="-1.05 -1.05 2.1 2.1" aria-hidden="true">${GRID}<polygon class="stats-now"/></svg>`;
  note.setAttribute("role", "status");
  const keys = STATS.map(({ id, name, note: text }, i) => {
    const b = make("button", `stats-key stats-at${i}`, make("span", "", name), make("b", ""));
    const say = () => { note.replaceChildren(make("b", "", name), ` ${text}`); keys.forEach((k) => k.classList.toggle("on", k === b)); };
    b.type = "button"; b.dataset.stat = id;
    b.addEventListener("click", say); b.addEventListener("focus", say); b.addEventListener("pointerenter", say);
    return b;
  });
  map.append(...keys);
  return make("div", "stats", make("div", "stats-title", "友人帳幻想能力"), make("div", "stats-top", make("b", "stats-lv"), make("span", "stats-hp"), make("span", "stats-mp")), map, note, make("div", "stats-more"));
}
export function paintStats(card, values) {
  const v = { ...BASE, ...values };
  let box = card.querySelector(":scope > .stats");
  if (!box) { box = build(); card.querySelector(":scope > .info").after(box); }
  box.querySelector(".stats-lv").textContent = `LV.${v.lv}`;
  box.querySelector(".stats-hp").replaceChildren(make("i", "", "HP"), String(v.hp));
  box.querySelector(".stats-mp").replaceChildren(make("i", "", "MP"), String(v.mp));
  box.querySelector(".stats-now").setAttribute("points", ring(STATS.map((s) => v[s.id])));
  for (const b of box.querySelectorAll(".stats-key")) b.lastChild.textContent = v[b.dataset.stat];
}
