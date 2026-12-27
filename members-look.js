/* 會員卡的外框、底色、背景（樣式在 members-look.css，背景圖在 images/cards/<代號>.webp，同主題的橫式圖是 <代號>-wide.webp）
   ‧ 會員在「編輯我的介紹」挑選，存在 Firestore memberIntros 的 look 欄，每項寫成「種類.代號」，
     例如 ["frame.gold", "color.mint", "bg.sakura"]；沒選的項目就是原本的樣子
   ‧ 加新款式：下面的清單加一筆；外框要在 members-look.css 加 .look-frame[data-frame=…]，背景要放方形和橫式兩張圖。資料庫規則不用改
   ‧ 底色的 veil 是疊在背景圖上的濃度，用專案檔 card-look/make.py 檢查過，每種組合的文字對比都在 4.5 以上 */
export const FRAMES = [["gold", "金邊"], ["ink", "墨線"], ["shu", "朱紅"], ["double", "雙線"], ["stitch", "縫線"], ["dots", "圓點"], ["pixel", "像素"], ["corner", "金角"], ["neon", "霓光"], ["rainbow", "彩虹"]];
export const COLORS = [
  ["matcha", "抹茶", "#e6edcb"], ["sakura", "櫻粉", "#fbe3e8"], ["peach", "蜜桃", "#fde5d2"], ["lemon", "檸檬", "#fbf3c4"],
  ["mint", "薄荷", "#dcf3e4"], ["sky", "天藍", "#dcecf9"], ["lavender", "薰衣草", "#eae3f8"], ["silver", "銀灰", "#e8eaee"],
  ["ink", "墨黑", "#24211f", 1], ["navy", "夜藍", "#1b2740", 1], ["wine", "酒紅", "#47202b", 1], ["forest", "森綠", "#1d3529", 1]
];
export const BACKS = [
  ["sakura", "和紙櫻花"], ["sumi", "水墨山水"], ["wave", "青海波"], ["watercolor", "彩虹水彩"], ["map", "航海羊皮紙"],
  ["glass", "彩繪花窗"], ["galaxy", "星空銀河"], ["steam", "蒸氣龐克"], ["deco", "裝飾藝術"], ["meadow", "像素草原"],
  ["snow", "冬夜雪花"], ["sea", "海底珊瑚"], ["maple", "秋楓銀杏"], ["forest", "童話森林"], ["city", "霓虹城市"],
  ["lace", "粉彩蕾絲"], ["crystal", "水晶洞窟"], ["festival", "夏日祭典"], ["cat", "貓掌毛線球"], ["tech", "未來科技"]
];
const LISTS = { frame: FRAMES, color: COLORS, bg: BACKS };

/* 資料庫的清單 → { frame, color, bg }；不認得的略過 */
export function readLook(list) {
  const out = {};
  for (const s of Array.isArray(list) ? list : []) {
    const [kind, id] = String(s).split(".");
    if (LISTS[kind]?.some(([x]) => x === id)) out[kind] = id;
  }
  return out;
}
export const writeLook = (look) => Object.keys(LISTS).filter((k) => look[k]).map((k) => `${k}.${look[k]}`);
export const lookName = (look) => Object.keys(LISTS).filter((k) => look[k]).map((k) => LISTS[k].find(([x]) => x === look[k])[1]).join("、");
export const backUrl = (id) => `images/cards/${id}.webp`;
/* 方形給列表小卡和手機，橫式給電腦的個人頁；用哪一張由 members-look.css 決定，只會下載用到的 */
const asUrl = (path) => `url("${new URL(path, location.href.split(/[?#]/)[0])}")`;

/* 背景圖捲到附近才載入 */
const seen = new IntersectionObserver((all) => {
  for (const { isIntersecting, target } of all) if (isIntersecting) { const { id } = target.dataset; target.style.setProperty("--square", asUrl(backUrl(id))); target.style.setProperty("--wide", asUrl(`images/cards/${id}-wide.webp`)); seen.unobserve(target); }
}, { rootMargin: "300px" });

const layer = (card, name, on) => {
  let e = card.querySelector(`:scope > .${name}`);
  if (!on) { e?.remove(); return null; }
  if (!e) { e = document.createElement("div"); e.className = name; e.setAttribute("aria-hidden", "true"); card.append(e); }
  return e;
};
export function paintLook(card, list) {
  const look = readLook(list), color = COLORS.find(([id]) => id === look.color);
  card.classList.toggle("look", !!(color || look.bg)); card.classList.toggle("look-dark", !!color?.[3]);
  if (color) card.style.setProperty("--card", color[2]); else card.style.removeProperty("--card");
  const frame = layer(card, "look-frame", look.frame); if (frame) frame.dataset.frame = look.frame;
  const back = layer(card, "look-back", look.bg);
  if (back && back.dataset.bg !== look.bg) {
    const area = document.createElement("div"), pic = document.createElement("i"); pic.dataset.id = look.bg; area.append(pic);
    back.dataset.bg = look.bg; back.replaceChildren(area); seen.observe(pic);
  }
}
