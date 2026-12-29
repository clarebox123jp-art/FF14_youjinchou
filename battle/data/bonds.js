/* 要一起用才有完整效果的招式：套用或換掉其中一招時，整組一起處理（使用者 2026-12-27）。畫面在 class.js。
   做法：data/classes.js 的 51 個職業和 13 位浮空英雄逐招查過，只有下面五組的招式互相用到；加職業或改招式時要一起檢查。 */
import { moveSource } from "./classes.js";

export const BONDS = {
  onmyo: { slots: ["passive", "active1", "active2"], why: "「替身」要有朱雀或青龍在場才會代擋，朱雀和青龍也是輪流召喚" },
  dartman: { slots: ["passive", "active1", "active2", "burst"], why: "四招共用「七星鏢匣」的星鏢：閃射和朝天會用掉，雷射會補滿，還會讓星鏢導電" },
  alchboy: { slots: ["passive", "burst"], why: "「神農百寶囊」長出來的草藥，要有「藥童巧手」才採得到" },
  inventor: { slots: ["passive", "active1", "active2"], why: "「即刻發明」和「發明家的靈感」做出新發明，「發明家的堅持」在發明被撿起來時補血" },
  mjj: { slots: ["active1", "active2"], why: "「魔皇鬥氣」累積的加成，由「神魔滅殺」一次用掉" },
};
const parse = (v) => String(v || "").split("|")[0].split("."), ACT = ["active1", "active2"];
/* 一招所在的組：{ id, slots, why }，沒有就是 null */
export const bondOf = (id, slot) => (BONDS[id]?.slots.includes(slot) ? { id, ...BONDS[id] } : null);
export const bondNames = (id) => BONDS[id].slots.map((s) => moveSource(id).arts[s].n);

/* 每一格現在是誰的哪一招 { by, id, src }；own 是有自己寫技能的格子 */
export const using = (P, own, cls) => (t) => { const [id, src] = parse(P[t]); return moveSource(id)?.arts[src] ? { by: "move", id, src } : own[t] ? { by: "own" } : { by: "class", id: cls, src: t }; };

/* 把 id 的 src 這一招放進 t 格，回傳新的選擇；同組的一起放，被拆散的舊組整組換掉 */
export function putMove(P, own, cls, t, id, src) {
  const now = { ...P }, was = using(P, own, cls), G = BONDS[id]?.slots.includes(src) ? BONDS[id].slots : [src], swap = t !== src && ACT.includes(t), done = new Set();
  const to = (s) => (swap && ACT.includes(s) ? ACT[1 - ACT.indexOf(s)] : s);
  for (const s of G) { const x = to(s), old = parse(P[x]); if (!(old[0] === id && old[1] === s)) now[x] = `${id}.${s}|`; done.add(x); }
  /* 舊的一組少了一招：借來的改回自己的，職業原本就有的跟著換成同一位的 */
  for (let again = true; again;) {
    again = false;
    for (const x of ["passive", ...ACT, "burst"]) {
      if (done.has(x)) continue; const u = using(now, own, cls)(x), g = u.id && BONDS[u.id]?.slots.includes(u.src) && BONDS[u.id].slots; if (!g) continue;
      if (g.every((s) => ["passive", ...ACT, "burst"].some((y) => { const v = using(now, own, cls)(y); return v.id === u.id && v.src === s || v.by === "own" && was(y).by === "own" && u.id === cls && s === y; }))) continue;
      if (u.by === "move") delete now[x]; else for (const s of bondOf(id, to(x))?.slots || [to(x)]) { now[to(s)] = `${id}.${s}|`; done.add(to(s)); }
      again = true;
    }
  }
  return now;
}
/* 把 t 格改回自己的：同一組借來的招式一起改回；職業 cls 原本就是一組的也整組改回 */
export function dropMove(P, t, cls) {
  const now = { ...P }, drop = (x) => {
    if (!now[x]) return; const [id, src] = parse(now[x]), g = bondOf(id, src), mine = bondOf(cls, x); delete now[x];
    if (g) for (const y of ["passive", ...ACT, "burst"]) { const [i, s] = parse(now[y]); if (i === id && g.slots.includes(s)) drop(y); }
    if (mine) mine.slots.forEach(drop);
  };
  drop(t); return now;
}
/* 只套用了一半的組：[{ id, why, miss: [缺的招式欄位], at: 已經有的那一格, src }]。缺的那格放自己寫的技能就不算 */
export function halves(P, own, cls) {
  const all = ["passive", ...ACT, "burst"].map((t) => ({ t, ...using(P, own, cls)(t) })), out = [];
  for (const [id, g] of Object.entries(BONDS)) {
    const have = all.filter((u) => u.id === id && g.slots.includes(u.src)); if (!have.length) continue;
    const miss = g.slots.filter((s) => !have.some((u) => u.src === s) && !(id === cls && all.find((u) => u.t === s).by === "own"));
    if (miss.length) out.push({ id, why: g.why, miss, at: have[0].t, src: have[0].src });
  }
  return out;
}

/* 專屬玩法要靠哪些招式才會發動：[是不是這種效果, 說明, 職業原本的哪幾格有]。換掉後只提醒，不強制 */
const B = (...k) => ([op, v]) => op === "B" && k.includes(v);
const NEED = {
  monk: [([k]) => k === "bell", "「金鐘罩」", ["active1"]], assn: [B("ambush"), "「隱身療傷」", ["active2"]], dmage: [([k]) => k === "W", "「死亡宣告」", ["active1"]], priest: [([k]) => k === "lowHeal", "「聖癒」", ["passive"]],
  alchboy: [([k]) => k === "herbs", "「藥童巧手」", ["passive"]], onmyo: [B("suzaku", "seiryu"), "朱雀或青龍", ["active1", "active2"]], smith: [B("atkup", "dr"), "強化攻擊或減傷的招式", ["active1", "active2"]], chef: [([k]) => k === "H", "補血的招式", ["active2", "burst"]],
};
/* arts：上場的四招（party.js 的 build）。專屬玩法發動不了時回傳 { text, slots } */
export function sigLost(cls, arts) { const n = NEED[cls]; return n && !Object.values(arts).some((a) => a.ops.some(n[0])) ? { text: n[1], slots: n[2] } : null; }
