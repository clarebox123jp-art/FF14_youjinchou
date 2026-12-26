/* 會員卡的像素貼紙（樣式在 members-edit.css 的 .stk…，圖在 images/stickers.webp，一格 28×28、一排 8 格）
   ‧ 會員在「編輯我的介紹」挑選，存在 Firestore memberIntros 的 stickers 欄，每張寫成「左右-上下.代號」，例如 "0-99.cat"，最多 3 張
     位置是 0～99：0 是可貼範圍的最左（最上），99 是最右（最下），所以電腦和手機看起來一致，也不會超出照片或蓋到泡泡
     轉過或縮放過的寫成「左右-上下-角度-大小.代號」，例如 "20-35-345-150.cat"（角度 0～359 順時針，大小 50～200 是百分比）；
     後面還可以再加一段「-英數 6 字內」，資料庫規則已經允許，留給以後的左右翻轉等功能；前後順序就是清單的順序
     早期的資料只有四個角落，寫成 tl、tr、bl、br，一樣讀得到
   ‧ 加新貼紙：圖接在 stickers.webp 最後面，PICS 的最後面也加一組「分類、代號 名稱」（分類可以和前面重複）；
     圖格位置照這裡的順序，所以不能插在中間。Firestore 規則不用改（代號限小寫英數和 -，20 字以內） */
const PICS = [
  ["動物", "cat 胖貓, tanuki 狸貓, fox 小狐狸, bunny 白兔, chick 圓滾雞, dragon 小龍, frog 青蛙, ghost 小幽靈, umbrella 傘妖怪"],
  ["冒險", "crystal 水晶, sword 寶劍, shield 盾牌, staff 法杖, book 魔法書, chest 寶箱, potion 藥水, map 藏寶圖, dice 骰子, campfire 營火, key 金鑰匙"],
  ["食物", "onigiri 飯糰, dango 三色糰子, taiyaki 鯛魚燒, ramen 拉麵, cake 草莓蛋糕, pudding 布丁, melon 西瓜, boba 珍珠奶茶, icecream 霜淇淋, beer 乾杯"],
  ["節慶", "lantern 紅燈籠, torii 鳥居, firework 煙火, pumpkin 南瓜燈, xmastree 聖誕樹, gift 禮物, snowman 雪人, koi 鯉魚旗, mochi 鏡餅, witch 魔女帽"],
  ["心情", "heart 愛心, angry 生氣, sweat 冷汗, bang 驚嘆號, question 問號, note 音符, sleep 想睡, sparkle 閃亮亮, smile 笑臉, cry 大哭, broken 心碎"],
  ["自然", "sakura 櫻花, maple 楓葉, star 星星, moon 月亮, sun 太陽, rainbow 彩虹, clover 幸運草, mushroom 香菇"],
  ["小道具", "camera 相機, crown 皇冠, ribbon 蝴蝶結, trophy 獎盃, mic 麥克風, rod 釣魚竿, gamepad 遊戲手把, flag 應援旗"],
  ["動物", "strider 旅行鳥, cloudling 雲朵精靈, potbuddy 盆栽仔"]
];
export const MAX_STICKERS = 3, MIN_SIZE = 50, MAX_SIZE = 200;
const CORNERS = { tl: [0, 0], tr: [99, 0], bl: [0, 99], br: [99, 99] };
const COLS = 8, ALL = PICS.flatMap(([group, text]) => text.split(", ").map((s) => ({ group, id: s.split(" ")[0], name: s.split(" ")[1] })));
const AT = new Map(ALL.map((s, i) => [s.id, i])), ROWS = Math.ceil(ALL.length / COLS);
export const GROUPS = [...new Set(ALL.map((s) => s.group))].map((title) => ({ title, items: ALL.filter((s) => s.group === title) }));
export const stickerName = (id) => ALL[AT.get(id)]?.name || "";

/* 資料庫的清單 → [{ x, y, id }]；不認得的略過 */
export function readStickers(list) {
  return (Array.isArray(list) ? list : []).flatMap((s) => {
    const [at, id] = String(s).split("."), m = at.match(/^(\d{1,2})-(\d{1,2})(?:-(\d{1,3})-(\d{2,3})(?:-([a-z0-9]{1,6}))?)?$/), p = m ? [+m[1], +m[2]] : CORNERS[at];
    return p && AT.has(id) ? [{ x: p[0], y: p[1], turn: (+m?.[3] || 0) % 360, size: Math.min(MAX_SIZE, Math.max(MIN_SIZE, +m?.[4] || 100)), more: m?.[5] || "", id }] : [];
  }).slice(0, MAX_STICKERS);
}
export const writeStickers = (list) => list.map((s) => `${s.x}-${s.y}${s.turn || s.size !== 100 || s.more ? `-${s.turn}-${s.size}${s.more && "-" + s.more}` : ""}.${s.id}`);
/* 新貼的先放在還空著的角落 */
export const freeSpot = (list) => Object.values(CORNERS).find(([x, y]) => !list.some((s) => Math.abs(s.x - x) < 30 && Math.abs(s.y - y) < 25)) || [50, 50];
/* 轉過以後外圍的正方形邊長，是原尺寸的幾倍；位置用它來算，轉了、放大了也不會超出範圍 */
export const spanOf = ({ turn, size }) => { const a = turn * Math.PI / 180; return size / 100 * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))); };
export function placeSticker(el, s) {
  for (const [k, v] of Object.entries({ x: s.x / 99, y: s.y / 99, size: s.size / 100, span: spanOf(s), turn: s.turn + "deg" })) el.style.setProperty("--" + k, v);
}

export function stickerIcon(id) {
  const e = document.createElement("span"), i = AT.get(id);
  e.className = "stk";
  e.style.backgroundPosition = `${(i % COLS) / (COLS - 1) * 100}% ${Math.floor(i / COLS) / (ROWS - 1) * 100}%`;
  e.style.backgroundSize = `${COLS * 100}% ${ROWS * 100}%`;
  return e;
}
/* 貼在會員卡的照片上 */
export function paintStickers(card, list) {
  const all = readStickers(list), old = card.querySelector(":scope > .stk-layer");
  if (!all.length) return old?.remove();
  const layer = old || document.createElement("div");
  layer.className = "stk-layer"; layer.setAttribute("aria-hidden", "true");
  layer.replaceChildren(...all.map((s) => { const e = stickerIcon(s.id); placeSticker(e, s); return e; }));
  if (!old) card.append(layer);
}
