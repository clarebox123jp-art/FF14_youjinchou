/* 職能分數：看四招的實際效果（ops），算出坦克、治療、輸出、輔助各幾分，最高的當職能，第二高的夠接近就並列（最多兩種）。
   ‧ rolesOf(arts)       arts 是 build(...).arts；回傳 { all: { tank, heal, dps, support }, top: [{ id, n, score }] }，分數 0～99
   ‧ roleTags(roles)     畫好的圖示加分數（role.css）；第二個參數 1 是小型的，只有圖示和分數
   class.js 的 roleOf(名字, intro) 直接用會員目前的四招算。只看招式，不看六維和等級；不影響戰鬥，選單的職業篩選也不受影響。
   算法：一招有「一整招的份量」就是 1 點（例如 2.5 倍的單體攻擊、全隊補一次）。冷卻長的主動招式打折，爆發、被動也各有折扣，四招加起來再換成分數 */
export const ROLES = { tank: "坦克", heal: "治療", dps: "輸出", support: "輔助" };
import { OPS as MORE, TAL as GIFT } from "./data/orig.js";
/* 每種招式的比重；FULL 是滿分的點數；NEAR：第二名要有第一名的幾成才並列，而且至少 MIN 分 */
const SLOT = { passive: .8, active1: 1, active2: 1, burst: 1 }, FULL = 4, NEAR = .6, MIN = 25;
const D = "dps", H = "heal", T = "tank", S = "support";
/* 讓敵人不能動或變弱：一回合算幾點輔助；burn 等持續傷害算輸出 */
const BAD = { stun: .5, freeze: .5, sleep: .45, para: .4, charm: .45, confuse: .4, root: .35, magic: .35, blind: .3, slow: .25, nobuff: .25, noheal: .2, wet: .1, mute: .3, crack: .2, fear: .5, seal: .4 }, HURT = { venom: .5, burn: .2, poison: .15, bleed: .2 };
/* 一整招的傷害倍率、補血倍率（攻擊力、治療力的倍數）；補最大 HP 幾成的另外算 */
const HIT = (burst) => (burst ? 7 : 2.5), ALLY = (t) => !["self", "selflow"].includes(t);
const wide = (t) => (["low", "pick", "rand"].includes(t) ? .6 : t === "low2" ? .8 : 1);

/* 狀態寫成 [名稱, 回合, 機率, 數值]，也可以是一串 */
function bad(add, st, k) {
  if (!st) return; if (Array.isArray(st[0])) return st.forEach((x) => bad(add, x, k));
  const [n, r = 1, p, v] = st, m = k * Math.min(3, r) * (p ?? 1);
  if (n === "vuln") add(S, m * (v ?? .3) * 1.2); else if (n === "weak") add(S, m * (v ?? .3) * 1.2); else if (HURT[n]) add(D, m * HURT[n]); else add(S, m * (BAD[n] ?? .2));
}
/* 有利狀態：給自己的算自己的本事，給隊友的多半算輔助 */
function good(add, n, o) {
  const r = Math.min(5, o.r || 2), v = o.v, ally = ALLY(o.t), w = wide(o.t), long = Math.min(1.5, r / 2);
  if (n === "atkup") return ally ? add(S, Math.min(1.2, r * (v ?? .2) * 1.6) * w) : add(D, Math.min(.5, r * (v ?? .3) * .3));
  if (n === "dr") return ally ? (add(T, Math.min(1, r * v * .7) * w), add(S, Math.min(1, r * v * .7) * w)) : add(T, Math.min(1, .25 + r * v));
  if (n === "invinc") return ally ? (add(T, .5 * r * w), add(S, .4 * r * w)) : add(T, .15 * r);
  if (n === "regen") return ally ? add(H, .5 * long * w) : (add(H, .1), add(T, .1));
  if (n === "suzaku") return add(H, 1.6 * long * w), add(S, .1 * long * w);
  if (n === "seiryu") return add(D, long), add(S, .3 * long * w);
  if (n === "fortune") return add(S, .8 * w);
  if (n === "deathless") return ally ? (add(H, .5 * w), add(S, .4 * w)) : add(T, .5);
  if (n === "thorn") return add(T, ally ? .3 * w : .5), add(ally ? S : D, .2);
  if (n === "evade") return ally ? add(S, .8 * long * w) : add(T, .2);
  if (n === "pure") return ally ? add(S, .25 * w) : add(T, .5);
  if (n === "blood") return add(D, .8);
  if (n === "ambush" || n === "critup") return add(ally ? S : D, .3);
  if (n === "nio" || n === "solid") return add(T, 1); if (n === "overload") return add(H, .7), add(T, .5), add(D, .4); if (n === "aegis") return add(H, .9);
  if (n === "hide") return add(D, .1);
  const V = { haste: .5, boost: .9, quick: .8, staup: .2, tireless: .2, float: .5, shine: .4, cheap: .6, twin: .8, aegis: .9, nio: 1, solid: .8, atkmp: .5, overload: 1.2 }[n] ?? .2;
  return ally ? add(S, V * long * w) : add(D, V * .3);
}
/* 被動招式 */
function gift(add, [k, v, p, ...x]) {
  if (GIFT[k]) return GIFT[k].role(add, [k, v, p, ...x], act);
  if (k === "tick") return v.forEach((o) => act(add, o, 0, 2 * (p ?? 1)));
  const G = {
    out: () => add(D, p === "low" ? .5 : (v - 1) * 4), ampAll: () => (add(D, .2), add(S, .2)), sharp: () => add(D, .4), quickcd: () => add(D, .5), pursue: () => add(D, .6), stack: () => add(D, .7), poisonOut: () => add(D, .6), nova: () => add(D, .5), double: () => add(D, .6), echo: () => add(D, .4), darts: () => add(D, .8),
    drain: () => (add(D, .3), add(T, .2)), loot: () => (add(D, .3), add(S, .2)), trap: () => (add(D, .3), add(S, .2)), hitStrip: () => (add(D, .2), add(S, .2)), dive: () => add(D, .4),
    counter: () => (add(D, .5), add(T, .3)), revenge: () => (add(D, .5), add(T, .3)), strikeback: () => (add(D, .4), add(T, .4)), thorn: () => (add(T, .4), bad(add, p, .5 * v)), ref: () => add(T, .5),
    blk: () => add(T, v * (typeof p === "number" ? p : .5) * 3), in: () => add(T, (1 - v) * (p === "low" ? 1.5 : 2.5)), share: () => add(T, 1), guts: () => add(T, .3 + .2 * v), evade: () => add(T, v * 2), pure: () => add(T, .2), startShield: () => (add(T, Math.min(.8, v * 2.5)), add(S, Math.min(.3, v))), proxy: () => add(S, .4),
    lowHeal: () => add(H, 1), hitHeal: () => add(H, .5), castHeal: () => add(H, .6), teamHealAmp: () => add(H, .7), regen: () => (add(H, .2), add(T, .3)), herbs: () => (add(H, .7), add(S, .3), add(D, .2)), halo: () => (add(H, .4), add(S, .3)),
    ward: () => (add(H, .4), add(S, .4)), legacy: () => (add(H, .3), add(S, .5)), teamGuts: () => (add(H, .3), add(S, .5)), boon: () => add(S, .7), mpUp: () => add(S, .3), teamEvade: () => add(S, .6), teamDr: () => (add(T, .4), add(S, .4)), teamThorn: () => (add(S, .3), bad(add, p, v)),
    noRepeat: () => (add(D, .3), add(S, .2)), onHit: () => bad(add, p, v * 2), tick: () => v.forEach((o) => act(add, o, 0, 2)),
  }[k]; if (G) G();
}
/* 按下去才有的招式 */
function act(add, [k, v, o = {}], burst, m = 1) {
  if (MORE[k]) return MORE[k].role(add, v, o, m, (a, x, b, n) => act(a, x, b ?? burst, n));
  const n = Math.min(10, o.n || 1), t = o.t, w = wide(t), ally = ALLY(t);
  const dmg = (x) => { add(D, Math.min(1.6, x / HIT(burst)) * m); if (o.lif) add(o.own ? T : H, .25 * m); };
  if ("hxaFL".includes(k)) {
    dmg(v * n * (k === "a" && !o.split ? 1.35 : 1) * (o.as || o.ig ? 1.15 : 1)); if (k === "F") add(S, .4 * m); if (o.strip) add(S, .15 * m);
    bad(add, o.st, (k === "a" ? .8 : .5) * m);
  } else if (k === "W" || k === "I" || k === "X") add(D, m);
  else if (k === "P") v.forEach((x) => act(add, x, burst, m * Math.min(3, o.n || 1) * .8));
  else if (k === "Z") v.forEach((x) => x.slice(1).forEach((y) => act(add, y, burst, m * 1.2 / v.length)));
  else if (k === "D") bad(add, v, (o.all || o.far ? 1.2 : 1) * m);
  else if (k === "E") add(S, (o.all ? .7 : .3) * m);
  else if (k === "G") add(S, .4 * m);
  else if (k === "T") add(T, .7 * m);
  else if (k === "H") { const x = o.of === "m" || o.of === "u" ? v / .35 : v / (["low", "low2"].includes(t) ? 2 : 1); ally ? add(H, (Math.min(1.5, x) * (t === "low" ? .8 : 1) + (o.rev ? .3 : 0)) * m) : (add(T, .15 * m), add(H, .15 * m)); }
  else if (k === "R") add(H, .8 * m);
  else if (k === "U") add(H, .2 * m), add(S, .2 * m);
  else if (k === "C") ally && add(H, .25 * w * m);
  else if (k === "S") { const x = Math.min(1.1, o.of === "n" ? v / 60 : o.of === "m" ? v / .5 : v / (o.s ? 1 : 2)); ally ? (o.s ? add(H, .6 * x * m) : (add(T, .8 * x * m), add(S, .5 * x * m))) : add(T, .7 * x * m); }
  else if (k === "B") good((r, x) => add(r, x * m), v, o);
  else if (k === "A") add(S, .4 * v * w * m);
  else if (k === "M") add(S, (ally ? .8 * w : .2) * m);
  else if (k === "O") add(S, (ally ? .2 : 0) * m);
  else if (k === "Q") add(S, 1 * m);
  else if (k === "J") add(S, 2.2 * m);
  else if (k === "Y") add(H, .6 * m), add(S, .4 * m), add(D, .3 * m);
  else if (k === "nab") add(D, .1 * m), add(S, .3 * m);
}
export function rolesOf(arts) {
  const sum = { tank: 0, heal: 0, dps: 0, support: 0 };
  for (const slot of Object.keys(SLOT)) {
    const a = arts[slot]; if (!a?.ops) continue; const still = slot === "passive" || a.p;
    /* 冷卻 5 秒上下是標準，10 秒打八折左右；時間暫停這種特別久的最低六折 */
    const m = still ? SLOT.passive : SLOT[slot] * (slot === "burst" ? 1 : Math.max(.6, Math.min(1.1, (6 / Math.max(1, a.cd)) ** .35))), add = (r, x) => { sum[r] += x * m; };
    for (const op of a.ops) still ? gift(add, op) : act(add, op, slot === "burst");
  }
  const all = Object.fromEntries(Object.entries(sum).map(([k, x]) => [k, Math.min(99, Math.round(x / FULL * 100))])), L = ["dps", "tank", "heal", "support"].sort((a, b) => sum[b] - sum[a]).map((id) => ({ id, n: ROLES[id], score: all[id] }));
  return { all, top: L.slice(0, 2).filter((x, i) => !i || x.score >= MIN && sum[x.id] >= sum[L[0].id] * NEAR) };
}

/* ---------- 畫面 ---------- */
/* 家紋風的圖式：坦克＝兜、治療＝櫻、輸出＝交叉的刀、輔助＝扇 */
const petal = [0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a} 12 12)" d="M12 11.2C9.2 9.2 8.8 5.6 10.8 3.4L12 4.8L13.2 3.4C15.2 5.6 14.8 9.2 12 11.2Z"/>`).join("");
const blade = (a) => `<g transform="rotate(${a} 12 12)"><path d="M11.1 15V3.6Q11.4 2.2 12.9 1.6V15Z"/><path d="M9 15.4H15V16.9H9Z"/><path d="M11 17.4H13V22H11Z"/></g>`;
const ART = {
  tank: '<path d="M4.6 14.6C4.6 9.6 7.8 7.4 12 7.4S19.4 9.6 19.4 14.6Z"/><path d="M2.6 15.6H21.4L20 18.4H4Z"/><path d="M5.6 19.4H18.4L17.2 21.6H6.8Z"/><path d="M11 8.4C7.6 8 5 5.6 4.6 1.8C6.6 4.6 9 5.6 12 5.6S17.4 4.6 19.4 1.8C19 5.6 16.4 8 13 8.4Z"/>',
  heal: petal, dps: blade(45) + blade(-45),
  support: '<path d="M12 20.4L1.8 9.8A14.4 14.4 0 0 1 6.2 6.2L11.4 18.6ZM7.2 5.7A14.4 14.4 0 0 1 11.5 4.6V17.8ZM12.5 4.6A14.4 14.4 0 0 1 16.8 5.7L12.5 17.8ZM17.8 6.2A14.4 14.4 0 0 1 22.2 9.8L12 20.4L12.6 18.6Z"/><circle cx="12" cy="20.6" r="1.7"/>',
};
function css() { if (document.getElementById("roleCss")) return; const l = document.createElement("link"); l.id = "roleCss"; l.rel = "stylesheet"; l.href = new URL("role.css", import.meta.url); document.head.append(l); }
export function roleTags(roles, mini = 0) {
  css(); const box = document.createElement("span"); box.className = "role-tags" + (mini ? " mini" : ""); const said = roles.top.map((x) => `${x.n} ${x.score} 分`).join("、");
  box.setAttribute("role", "img"); box.setAttribute("aria-label", `職能：${said}`); box.title = `職能：${said}（照目前的四招算）`;
  for (const x of roles.top) { const t = document.createElement("span"); t.className = `role-tag role-${x.id}`; t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ART[x.id]}</svg>${mini ? "" : `<b>${x.n}</b>`}<i>${x.score}</i>`; box.append(t); }
  return box;
}
