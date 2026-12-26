/* 會員頁對話泡泡的外框形狀（樣式在 members.css 的 .say-<代號>）
   ‧ 會員在「編輯我的介紹」挑選，存在 Firestore memberIntros 的 shape 欄；沒選過就用網站原本的款式
   ‧ 加新形狀：這裡加一筆、members.css 加樣式，並在 Firestore 規則 introShape() 的清單加上代號 */
export const SHAPES = [
  ["talk", "圓角"], ["box", "方框"], ["sketch", "手寫"],
  ["cloud", "雲朵"], ["think", "心裡話"], ["whisper", "小聲說"],
  ["shout", "大喊"], ["heart", "愛心"], ["pixel", "像素"]
];
const IDS = SHAPES.map(([id]) => id);
const PATHS = {
  cloud: ["M13 22A13 12 0 0 1 31 10A13 12 0 0 1 51 7A13 12 0 0 1 71 9A13 12 0 0 1 88 21A10 15 0 0 1 95 47A10 16 0 0 1 90 75A13 13 0 0 1 72 90A14 12 0 0 1 51 94A14 12 0 0 1 30 91A13 13 0 0 1 11 77A10 16 0 0 1 5 49A10 15 0 0 1 13 22Z"],
  heart: ["M50 12C45 3 34 -1 20 1C5 3 -2 15 0 40C2 72 22 86 50 101C78 86 98 72 100 40C102 15 95 3 80 1C66 -1 55 3 50 12Z"],
  sketch: ["M3 7C10 4 17 6 23 4L20 -15L33 5C55 1 78 7 97 3C100 32 96 62 99 95C70 99 32 93 2 97C-1 68 5 38 3 7Z", "M1 12C3 40 0 70 4 93C36 90 68 101 96 92"]
};
export const isShape = (id) => IDS.includes(id);
export const shapeOf = (say) => IDS.find((id) => say.classList.contains("say-" + id)) || "talk";
export const shapeName = (id) => SHAPES.find(([x]) => x === id)?.[1] || "";

export function setShape(say, id) {
  if (shapeOf(say) === id && (say.querySelector("svg") || !(PATHS[id] || id === "shout"))) return;
  say.classList.remove(...IDS.map((x) => "say-" + x));
  say.classList.add("say-" + id);
  say.querySelector("svg")?.remove();
  if (id === "shout") window.yjcBurst?.(say);          // 爆炸外框由 members.js 畫
  else if (PATHS[id]) say.insertAdjacentHTML("afterbegin",
    `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${PATHS[id].map((d) => `<path d="${d}"/>`).join("")}</svg>`);
}
