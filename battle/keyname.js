/* 按鍵的叫法：照玩家最後一次用的操控方式（鍵盤滑鼠、觸控、手把）回傳，畫面上所有按鍵提示都從這裡拿。
     how()：現在用的是 key、touch 還是 pad；setHow(值)：換了就通知 onHow 登記的畫面重畫
     keyOf(動作)：動作代號見 NAMES；手把的由 pad.js 用 padNames 接進來 */
const NAMES = {
  key: { move: "W A S D", atk: "左鍵 或 J", heavy: "按住左鍵 2 秒", guard: "按住右鍵 或 K", roll: "Shift", jump: "空白鍵", active1: "1", active2: "2", burst: "3", rescue: "F", next: "T", aim: "滑鼠", claw: "左鍵", breath: "右鍵", tail: "Q", ripple: "E", roar: "R", homing: "1", grab: "2", sig: "3", dash: "Shift", flight: "空白鍵" },
  touch: { move: "左半邊拖曳", atk: "攻擊", heavy: "按住攻擊 2 秒", guard: "按住防禦", roll: "翻滾", jump: "跳", active1: "技能一", active2: "技能二", burst: "爆發", rescue: "急救", aim: "自動瞄準", claw: "爪擊", breath: "龍息", tail: "甩尾", ripple: "震波", roar: "咆哮", homing: "追蹤彈", grab: "抓人", sig: "招牌技", dash: "衝撞", flight: "飛天" },
};
let now = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches ? "touch" : "key", pad = null;
const subs = new Set();
export const how = () => now;
export function setHow(v, force) { if (v === now && !force) return; now = v; subs.forEach((f) => f(v)); }
export function onHow(f) { subs.add(f); return () => subs.delete(f); }
export const padNames = (f) => { pad = f; };
/* 說明文字裡寫死的鍵盤按鍵，用手把時換成手把的；只換資料檔裡固定的那幾種寫法 */
export const sayKeys = (t, dragon) => (now !== "pad" || !pad ? t : dragon ? t.replace(/滑鼠/g, () => pad("aim")).replace(/左鍵/g, () => pad("claw")).replace(/右鍵/g, () => pad("breath")) : t.replace(/按住左鍵(?: 2 秒)?/g, () => pad("heavy").replace(/ 2 秒$/, "")).replace(/左鍵/g, () => pad("atk")).replace(/按住右鍵/g, () => pad("guard")).replace(/右鍵/g, () => pad("guard").replace("按住 ", "")).replace(/空白鍵/g, () => pad("jump")).replace(/Shift/g, () => pad("roll")));
export const keyOf = (id) => (now === "pad" && pad ? pad(id) : NAMES[now === "touch" ? "touch" : "key"][id]) || "";
