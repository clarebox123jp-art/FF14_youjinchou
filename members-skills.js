/* 會員自創的四招技能，顯示在個人頁：上面一排是被動和極限爆發，下面一排是兩個主動技能
   ‧ 會員在「編輯我的圖鑑」填寫，存在 Firestore memberIntros 的 skills 欄：{ passive: { name, effect }, active1: …, active2: …, burst: … }
     沒填的那一招不存，也不顯示；字數上限改了，資料庫規則 introSkills() 要一起改 */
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
export function paintSkills(card, d) {
  const s = readSkills(d), old = card.querySelector(":scope > .skills"), list = SLOTS.filter(([id]) => s[id]);
  if (!list.length) return old?.remove();
  const box = node("ul", "skills", ...list.map(([id, kind]) =>
    node("li", `skill skill-${id}`, node("div", "skill-top", node("span", "skill-kind", node("span", "", kind)), node("b", "", s[id].name)), ...(s[id].effect ? [node("div", "skill-fx", s[id].effect)] : []))));
  if (old) old.replaceWith(box); else card.querySelector(".info").after(box);
}
