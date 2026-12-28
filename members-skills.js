/* 會員自創的四招技能，顯示在個人頁：上面一排是被動和極限爆發，下面一排是兩個主動技能
   ‧ 會員在「編輯我的圖鑑」填寫，存在 Firestore memberIntros 的 skills 欄：{ passive: { name, effect }, active1: …, active2: …, burst: … }
     沒填的那一招不存；字數上限改了，資料庫規則 introSkills() 要一起改
   ‧ 會員寫的要先審核（members-edit.js），個人頁顯示的是實際上場的四招：通過的自創技能、套用的現成招式，或職業招式 */
export const SLOTS = [["passive", "被動", "✦"], ["burst", "極限爆發", "⚡"], ["active1", "主動", "◆"], ["active2", "主動", "◆"]];
export const NAME = 12, EFFECT = 60;
export const OPEN = true;   // false＝編輯視窗先不開放填寫技能（資料庫規則還沒放行時用）

export function readSkills(d) {
  const out = {};
  for (const [id] of SLOTS) if (typeof d?.[id]?.name === "string" && d[id].name) out[id] = { name: d[id].name, effect: String(d[id].effect ?? "") };
  return out;
}
export const skillText = (d) => { const s = readSkills(d); return SLOTS.filter(([id]) => s[id]).map(([id, kind]) => `［${kind}］${s[id].name}${s[id].effect && "：" + s[id].effect}`).join("　"); };

const node = (tag, className, ...kids) => { const e = document.createElement(tag); e.className = className; e.append(...kids); return e; };
/* use：{ list: battle/class.js 的 movesOf()、job: 職業名稱、icon: 畫技能圖示的函式、role: 畫好的職能圖示、change: 按下「換職業和招式」要做的事、kit: 切換技能組的按鈕列（只有本人） }；沒給就只畫自創的 */
export function paintSkills(card, d, use) {
  const s = use ? Object.fromEntries(use.list.map((m) => [m.slot, { name: m.n, effect: m.text, icon: use.icon?.(m), note: m.by !== "move" || m.n === m.orig && m.from === use.job ? "" : m.n === m.orig ? `${m.from}的招式` : `${m.from}「${m.orig}」的效果` }])) : readSkills(d);
  const old = card.querySelector(":scope > .skills"), list = SLOTS.filter(([id]) => s[id]);
  if (!list.length) return old?.remove();
  const box = node("ul", "skills", ...list.map(([id, kind]) =>
    node("li", `skill skill-${id}${s[id].icon ? " has-icon" : ""}`, ...(s[id].icon ? [s[id].icon] : []), node("div", "skill-top", node("span", "skill-kind", node("span", "", kind)), node("b", "", s[id].name)), ...(s[id].effect ? [node("div", "skill-fx", s[id].effect)] : []), ...(s[id].note ? [node("small", "skill-from", s[id].note)] : []))));
  if (use?.job) {
    const b = use.change && node("button", "me-b", "換職業和招式"); if (b) { b.type = "button"; b.onclick = use.change; }
    box.prepend(node("li", "skill-job", node("span", "", "幻想副本挑戰的職業：", node("b", "", use.job)), ...(use.role ? [use.role] : []), ...(b ? [b] : [])));
  }
  if (use?.kit) box.append(node("li", "skill-kit", use.kit));
  if (old) old.replaceWith(box); else card.querySelector(".info").after(box);
}
