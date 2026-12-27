/* 小人手上的武器：武器用形狀記錄，照每格的角度直接畫成像素，再套進小人的動作圖。
   ‧ 武器一律拿右手，盾、弓、書拿左手。面向左的圖是鏡像，所以左右各做一套：面向右時右手是近的那隻手（畫在身體前面），面向左時是遠的那隻（畫在身體後面）。
   ‧ 手的位置在 data/hands.js；每個動作的角度在下面的 HOLD、FAM。角度：0 向前、90 向上、-90 向下。
   ‧ 拿武器的攻擊圖是 men/<代號>_w_<招式>.webp（左半面向右、右半面向左，都畫成朝右）；武鬥家用原本的拳腳圖。
   armFile(代號, 職業) 要多載入的攻擊圖；dress(圖, 代號, 動作, 職業, 面向左) 回傳畫好武器的 384×288 畫布（有快取）；
   armedUrl(…) 同一張圖的網址，給用背景圖顯示小人的地方；wear(元素, 代號, 動作, 職業) 直接幫元素換上。
   加新職業：ARMS 加一筆。改形狀或角度後用專案檔 site/pixel-weapons/tools/ 的 sheet.mjs 看圖、audit.mjs 檢查全部。 */
import { HANDS } from "./data/hands.js";

const N = 96, FOOT = 90, SMALL = new Set(["clair", "ujirin", "xiaolu", "taitailang", "ernula"]);     // 拉拉菲爾的武器按身高縮小
const l = (c, a, b, x, y, w = .8) => ["l", c, a, b, x, y, w], p = (c, ...v) => ["p", c, v], o = (c, x, y, r) => ["c", c, x, y, r], r = (c, x, y, R, w = .7) => ["r", c, x, y, R, w];
const W = "#f6fbff", S = "#c9d6e4", D = "#8496ac", G = "#f4c84a", g = "#b9822a", B = "#8a5a34", b = "#5f3b22";
const pole = (c, d, top = 17, end = -12) => [l(c, end, -.3, top, -.3, .9), l(d, end, .7, top, .7, .5)];
const handle = (c = B, end = -3) => l(c, end, 0, 3, 0, .9);

/* 座標 [沿著武器的方向, 刀刃那一側]，握的地方是 0,0；後面的蓋在前面的上面 */
export const ARMS = {
  sword: { hold: "blade", fam: "slash", s: [p(S, 4, -1.7, 20, -1.7, 24, 0, 20, 1.7, 4, 1.7), l(W, 5, -.6, 22, -.6, .6), l(D, 5, 1.1, 20, 1.1, .5), handle("#3f63b8"), l(G, 3.5, -3.4, 3.5, 3.4, .9), o("#58b8ff", -3.6, 0, 1.2)] },
  samurai: { hold: "blade", fam: "slash", s: [p(S, 4, -1.2, 14, -1.6, 22, -3.4, 27, -5.6, 23, -1.4, 14, .9, 4, 1.2), l(W, 6, .3, 15, 0, .5), l(W, 15, 0, 25, -3.9, .5), handle("#2c3350", -5), l("#e8e2d0", -4, 0, -3, 0, .5), l("#e8e2d0", -1, 0, 0, 0, .5), l(G, 3.4, -2.2, 3.4, 2.2, .8)] },
  monk: { hold: "fist", s: [o("#c8402c", .6, 0, 2.7), l("#ffb04a", 2.2, -1.6, 2.2, 1.6, .7), l("#7a2018", -1.7, -1.4, -1.7, 1.4, .6)] },
  strong: { hold: "pole", fam: "slash", s: [...pole(B, b, 19, -9), p(D, 11, 1, 9, 7.5, 14, 9, 19, 7.5, 17, 1), p(D, 11, -1, 9, -7.5, 14, -9, 19, -7.5, 17, -1), l(W, 9.5, 7.2, 18.5, 7.2, .7), l(W, 9.5, -7.2, 18.5, -7.2, .7), l("#5cc8d8", 11, 0, 17, 0, 1.4), l(G, 20, 0, 21, 0, .9)] },
  paladin: { hold: "blade", fam: "slash", off: "shieldG", s: [l(B, -4, 0, 12, 0, .9), p(G, 11, -6, 19, -6, 19, 6, 11, 6), l("#fff0a8", 18, -5.4, 18, 5.4, .7), l(g, 11.5, -5.4, 11.5, 5.4, .7), l(W, 15, -3, 15, 3, 1.1), o(G, -4.2, 0, 1.1)] },
  guard: { hold: "pole", fam: "thrust", off: "shieldS", s: [...pole("#7c8794", "#4c5664", 25, -17), p(S, 25, -2.8, 28, -2.8, 36, 0, 28, 2.8, 25, 2.8), l(W, 26, -.4, 34, -.4, .6), l("#d64a3a", 23.5, -2, 23.5, 2, .9)] },
  vamp: { hold: "pole", fam: "slash", s: [...pole("#4a2436", "#2c1420", 20, -10), p("#c22a44", 21, -2, 22, 6, 18, 13, 11, 17, 16, 10, 17, 4, 17, -2), l("#ff8a98", 21, 2, 19.6, 8.5, .6), l("#ff8a98", 19.6, 8.5, 13, 15, .5), o(G, 19, 0, 1.6)] },
  thief: { hold: "blade", fam: "slash", s: [p(S, 3, -1.6, 11, -1.8, 15, .6, 11, 1.6, 3, 1.6), l(W, 4, -.7, 12, -.7, .5), handle("#4f7a3a", -3), l(g, 2.8, -2.6, 2.8, 2.6, .7), r(g, -4.4, 0, 1.4, .6)] },
  assn: { hold: "blade", fam: "slash", dual: 1, s: [p("#b48cff", 3, -1.7, 10, -2.4, 17, 0, 10, 1.8, 3, 1.7), l("#efe2ff", 4, -.6, 14, -.5, .5), l("#6a3fc0", 4, 1.2, 11, 1.2, .5), handle("#33264e"), l("#7f62c8", 2.8, -2.6, 2.8, 2.6, .8)] },
  smith: { hold: "blade", fam: "slash", s: [l(B, -4, 0, 13, 0, .9), l(b, -4, .8, 11, .8, .4), p("#8a94a2", 11, -5, 18, -5, 18, 6, 11, 6), l("#d4dde6", 17, -4.4, 17, 5.4, .7), l("#525c6a", 11.6, -4.4, 11.6, 5.4, .6), l("#ff9a3c", 14.4, 5.2, 14.4, 5.6, 1.6)] },
  chef: { hold: "blade", fam: "slash", s: [l(B, -4, 0, 5, 0, 1), l("#4a5058", 5, 0, 8, 0, 1), o("#3a4048", 14, 0, 7), o("#6d7682", 14, 0, 5.2), o("#8c97a4", 13, -1, 3.4), l("#ffb04a", 15, 1.6, 17, 1.6, .7)] },
  mortal: { hold: "blade", fam: "slash", s: [l("#a87442", -5, 0, 20, 0, 1.2), l("#d6a468", -3, -.7, 18, -.7, .5), l(b, 7, .9, 9, .9, .5), l("#e8dcc0", -2, 0, 2, 0, 1.1), l("#8fd06a", 16, -1.8, 18, -3.4, .9)] },
  alchboy: { hold: "blade", fam: "slash", s: [l("#a87442", -5, 0, 16, 0, .9), l("#d6a468", -3, -.6, 14, -.6, .4), p("#8e9aa8", 14, -1.5, 18, -1.5, 18, 3, 14, 10, 12.5, 9.4, 14.6, 3), l(W, 17, 2.4, 13.6, 9, .5), o("#7ac95a", 13, -2.4, 1.7), o("#ff7a8a", 11, -2.6, 1)] },
  archer: { hold: "bow", fam: "bow", col: ["#5fa845", "#3c7430", "#f4c84a"] },
  mech: { hold: "gun", fam: "aim", s: [l("#6a4a30", -3, 3.4, 0, .6, 1.4), l("#a86f38", -5, 1, 2, .2, 1.5), l("#5b6674", 0, -.6, 17, -.6, 1.5), l("#aab6c4", 2, -1.4, 16, -1.4, .5), l(G, 7, -.6, 8, -.6, 1.8), l("#ffcf5a", 15.6, -.6, 17, -.6, 2), l("#62e0ff", 3, -3, 7, -3, .9), l("#5b6674", 5, 1, 5, 3, .8)] },
  bard: { hold: "lute", fam: "play", col: ["#d08a3c", "#8a4f20", "#f2c070"] },
  dancer: { hold: "ring", fam: "cast", dual: 1, s: [r(G, 5.4, 0, 5, 1.1), r("#fff0a8", 5.4, 0, 5.5, .4), l("#ff6a9a", 0, 0, 0, 0, 1.2), l("#ff8fc0", -.6, 1, -3, 3, .8), l("#ffb8d8", -3, 3, -5, 2.4, .7), o("#3cd0c0", 10.4, 0, 1.1)] },
  sheriff: { hold: "gun", fam: "aim", s: [l("#7a4a2a", -1, 3.6, .4, .4, 1.3), l("#aab6c4", 0, -.8, 11, -.8, 1.1), l(W, 2, -1.4, 10, -1.4, .4), l("#69758a", 2.6, 0, 5, 0, 1.6), l("#69758a", 10.6, -2, 10.6, -1.4, .5), l(G, 0, -1.6, .6, -1.6, .6)] },
  priest: { hold: "pole", fam: "cast", s: [...pole("#f0dca8", g), l(G, 15, 0, 25, 0, 1.2), l(G, 20.5, -4.4, 20.5, 4.4, 1.2), o("#6fe0d8", 20.5, 0, 1.6), l("#fff6c8", 24, -.5, 25, -.5, .5), o(G, 14.6, 0, 1.6)] },
  lmage: { hold: "wand", fam: "cast", off: "bookG", s: [l("#fff4d0", -2, 0, 9, 0, .8), l(G, 8, 0, 10, 0, 1), o("#fff0a0", 13, 0, 2.6), o(W, 12.6, -.5, 1.2), l(G, 13, -4.6, 13, 4.6, .5), l(G, 9, 0, 17.4, 0, .5), o("#fff0a0", 13, 0, 2.1), o(W, 12.6, -.4, 1)] },
  alchem: { hold: "cup", fam: "cast", s: [p("#d8f0f4", 0, -5, 3, -5, 7, -1.6, 7, 1.6, 3, 5, 0, 5), l("#d8f0f4", 6, 0, 11, 0, 1.3), l("#a8703c", 12, 0, 13, 0, 1.4), p("#4fc464", .8, -4.2, 2.8, -4.2, 5, -2, 5, 2, 2.8, 4.2, .8, 4.2), l("#b8ffa8", 1.6, -2.6, 3.6, -1.6, .6), o("#ffe27a", 2.6, 1.6, .9), l(W, 7, -.8, 10, -.8, .4)] },
  wood: { hold: "pole", fam: "cast", s: [...pole("#8a6238", "#5c3d20"), l("#8a6238", 16, 0, 21, -3.4, .9), l("#8a6238", 16, 0, 21, 3.4, .9), o("#7ed66a", 21, 0, 2.6), o("#d8ffb0", 20.6, -.6, 1), p("#5cb04a", 20, -4, 25, -7, 24, -3), p("#5cb04a", 20, 4, 25, 7, 24, 3), l("#5cb04a", 13, 1.4, 11, 3.8, .9)] },
  astro: { hold: "pole", fam: "cast", off: "orb", s: [...pole("#e6ecf6", "#7a8cb8"), l(G, 16, -2.6, 16, 2.6, .7), o("#3f8ce8", 20.5, 0, 3.2), o("#a8dcff", 21.4, -1, 1.2), r(G, 20.5, 0, 4.6, .45), l(G, 17.4, -4.6, 23.6, 4.6, .6)] },
  pastry: { hold: "wand", fam: "cast", s: [l("#ff9ab8", -4, 0, 3, 0, 1.1), l(D, 3, 0, 5, 0, .9), r(S, 10, 0, 4.4, .55), l(S, 5, 0, 14.6, 0, .5), r(W, 10.4, 0, 2.3, .45), o("#fff0d8", 14.4, 0, 1.6)] },
  beauty: { hold: "wand", fam: "cast", off: "mirror", s: [l("#e88ab8", -4, 0, 5, 0, .9), l(G, 5, 0, 7, 0, 1.2), p("#ffd8e8", 7, -1.6, 11, -3, 15, 0, 11, 3, 7, 1.6), p("#ff7aa8", 11.4, -2.6, 15.4, 0, 11.4, 2.6)] },
  idol: { hold: "wand", fam: "cast", s: [l("#5a9cf0", -4, 0, 5, 0, 1.1), l("#b8dcff", -3, -.6, 4, -.6, .4), l(G, 5.4, -1.4, 5.4, 1.4, .7), o("#aab6c4", 8.6, 0, 2.9), o(W, 9.2, -.9, 1.1), l("#ff8fc0", -4.4, .4, -7, 2.4, .7)] },
  strat: { hold: "wand", fam: "cast", s: [l(B, -4, 0, 4, 0, .8), p("#eef4f0", 4, -1, 8, -6.4, 15, -7, 17, 0, 15, 7, 8, 6.4, 4, 1), l("#9cc4b4", 5, 0, 15.6, 0, .4), l("#9cc4b4", 6, -1, 13.4, -5, .4), l("#9cc4b4", 6, 1, 13.4, 5, .4), o("#2f8a72", 5, 0, 1.6), l("#c8402c", -4.4, 0, -7, 1, .6)] },
  fmage: { hold: "pole", fam: "cast", s: [...pole("#8a3a24", "#54201a"), l(G, 15.6, -2.6, 15.6, 2.6, .8), p("#ff6a28", 16, -3.4, 20, -5, 23, -3, 28, .4, 24, 3, 20, 5, 16, 3.4), p("#ffc83c", 17, -1.8, 21, -2.4, 25, .4, 21, 2.6, 17, 2), o("#fff6c0", 19, 0, 1.3)] },
  image: { hold: "pole", fam: "cast", s: [...pole("#cfe8f8", "#6fa4d0"), l("#8fdcff", 15, 0, 27, 0, .7), l("#8fdcff", 18, -5, 24, 5, .7), l("#8fdcff", 18, 5, 24, -5, .7), o("#e8fbff", 21, 0, 2), l("#e8fbff", 26, -1.6, 26, 1.6, .5), l("#5cb8f0", 15, -1.8, 15, 1.8, .7)] },
  tmage: { hold: "pole", fam: "cast", s: [...pole("#4a4468", "#2a2644"), l(G, 15.4, -2.4, 15.4, 2.4, .8), p("#5cd8ff", 16, -1, 21, -4.4, 20.4, -.6, 28, -1.6, 21, 4.6, 22, 1, 16, 1.6), l(W, 18, -.8, 21, -2.4, .5), l(W, 21.4, 1.8, 25, -.6, .5)] },
  dmage: { hold: "pole", fam: "cast", s: [...pole("#5a3a7a", "#33204c"), p("#7a4ab0", 14, -2, 19, -6, 17.6, -2), p("#7a4ab0", 14, 2, 19, 6, 17.6, 2), o("#f0eaf6", 20.6, 0, 3.4), l("#f0eaf6", 17, -1, 17, 1, .9), o("#7a2ad0", 20.6, -1.4, .9), o("#7a2ad0", 20.6, 1.4, .9)] },
  onmyo: { hold: "wand", fam: "cast", off: "talisman", s: [p("#2c2a44", 1, -.8, 9, -8, 13, -5, 14.4, 0, 13, 5, 9, 8, 1, .8), l(G, 9.4, -7.6, 13.2, -4.6, .6), l(G, 13.2, -4.6, 14.4, 0, .6), l(G, 14.4, 0, 13.2, 4.6, .6), l(G, 13.2, 4.6, 9.4, 7.6, .6), l("#8a7040", 2, -1, 9, -4.4, .3), l("#8a7040", 2, 1, 9, 4.4, .3), o("#ff5a3c", 9.6, 0, 1.7), l("#ff5a3c", -1, 0, -4, 1.4, .7)] },
  timemage: { hold: "cup", fam: "cast", s: [l(G, .6, -4, .6, 4, 1), l(G, 13, -4, 13, 4, 1), l(g, 1, -3.6, 12, -3.6, .4), l(g, 1, 3.6, 12, 3.6, .4), p("#d8f4ff", 1.6, -3, 6.8, -.6, 12, -3, 12, 3, 6.8, .6, 1.6, 3), p("#ffb83c", 1.6, -2.6, 4.6, 0, 1.6, 2.6), p("#ffb83c", 9.6, -1.6, 6.8, 0, 9.6, 1.6)] },
  scholar: { hold: "wand", fam: "cast", off: "bookB", s: [l("#e8dcc0", -3, 0, 5, 0, .6), p("#fff8e8", 4, -1, 9, -3.4, 16, -2.4, 17, 0, 12, 2, 5, 1.4), l("#b8a888", 4, 0, 15, -1, .4), l("#3a3040", -4, 0, -3, 0, .5)] },
  mgirl: { hold: "wand", fam: "cast", s: [l("#ff8fc0", -4, 0, 8, 0, .9), l("#ffd8ec", -3, -.5, 7, -.5, .4), p("#ff8fc0", 7, -1, 6, -4, 9, -2), p("#ff8fc0", 7, 1, 6, 4, 9, 2), p("#ffd84a", 18.6, 0, 14.4, 1.6, 14.4, 6, 11.6, 2.7, 7.6, 3.8, 10, 0, 7.6, -3.8, 11.6, -2.7, 14.4, -6, 14.4, -1.6), o("#fff6c0", 12.8, -.4, 1.4)] },
  manga: { hold: "pole", fam: "cast", s: [...pole("#8a4a34", "#54281c", 15, -10), l(G, 14, -1.2, 14, 1.2, 1.1), p("#dfe6ee", 15, -2.6, 20, -2.8, 26, 0, 20, 2.8, 15, 2.6), l("#5a6472", 19, 0, 24, 0, .4), o("#5a6472", 18.4, 0, .8), p("#201c2c", 23, -1.4, 27.4, 0, 23, 1.4)] },
  detect: { hold: "wand", fam: "cast", s: [l("#6a4024", -4, 0, 4, 0, 1.1), l(G, 4, 0, 5.4, 0, .9), o("#bfe6f4", 10.4, 0, 4.2), r(G, 10.4, 0, 4.9, .8), l(W, 9.4, -2.2, 12, -1.6, .6)] },
  /* ---- 後來加的 13 位 ---- */
  blade: { hold: "blade", fam: "slash", s: [p("#aab4c2", 4, -3, 22, -4.6, 28, -.6, 24, 3.6, 4, 2.6), l(W, 5, -2.4, 22, -3.8, .8), l(W, 22, -4, 27, -.8, .7), l("#6a7484", 6, .4, 21, .4, .8), l("#d64a3a", 9, 1.9, 18, 1.9, .5), handle("#7a2a22", -6), l(G, 3.4, -4, 3.4, 4, 1.1), o("#d64a3a", -6.4, 0, 1.4)] },
  viking: { hold: "blade", fam: "slash", s: [p(S, 4, -2, 13, -3.2, 20, -5.4, 24, -5, 22, -.6, 15, 1.8, 4, 1.6), l(W, 5, -1.2, 14, -2.2, .6), l(W, 14, -2.4, 22, -4.8, .6), handle("#5f3b22", -3), l(G, 3.2, -3, 3.2, 3, 1), r(G, 0, 2.2, 3.2, .6), o("#ff8a3c", 3.4, 0, .9)] },
  puppet: { hold: "wand", fam: "cast", s: [l(B, -4, 0, 12, 0, 1), l(B, 9, -6, 9, 6, 1), l("#d6a468", -3, -.5, 11, -.5, .4), l("#e8d0ff", 9, -6, 15, -7, .4), l("#e8d0ff", 9, 6, 15, 7, .4), l("#e8d0ff", 12, 0, 17, 0, .4), o("#c88a50", 19, 0, 2.4), o("#f0c890", 18.6, -.6, 1), l("#8a3cc8", 15, -7, 15, -7, 1.3), l("#8a3cc8", 15, 7, 15, 7, 1.3)] },
  gunner: { hold: "gun", fam: "aim", s: [l("#5f2b1c", -5, 2.2, 1, .4, 1.7), l("#a04a2c", -4, 1.4, 1, 0, .6), l("#8a5a34", 1, .6, 10, .6, 1), l("#5b6674", 0, -.8, 21, -.8, 1.1), l("#c9d6e4", 2, -1.4, 20, -1.4, .4), l(G, 5, -.6, 6, -.6, 1.7), l(G, 13, -.4, 14, -.4, 1.4), l("#ff7a2c", 21, -.8, 22, -.8, 1.4), l("#3a424e", 4, 1.6, 4, 3, .7)] },
  bomber: { hold: "cup", fam: "cast", s: [o("#23232e", 5.6, 0, 5), o("#4a4a5e", 6.8, -1.6, 2.4), l("#9a9ab4", 7.6, -2.4, 7.8, -2.4, .8), l("#6a6a7c", 10.4, 0, 11.8, 0, 1.3), l("#d6a468", 12, 0, 15, 1.4, .6), o("#ffd84a", 15.6, 1.8, 1.7), o("#ff7a2c", 16.6, 2.4, 1), l("#d64a3a", 2.4, 3, 8.6, 3, .5)] },
  dartman: { hold: "ring", fam: "cast", dual: 1, s: [p("#ffd84a", 5, -7, 6.6, -1.6, 12, 0, 6.6, 1.6, 5, 7, 3.4, 1.6, -2, 0, 3.4, -1.6), l("#fff6c0", 5, -5, 5, 5, .5), l("#fff6c0", 0, 0, 10, 0, .5), o("#3a7ce8", 5, 0, 1.7), o("#bfe8ff", 5.4, -.5, .7)] },
  miko: { hold: "wand", fam: "cast", s: [l("#c0392b", -4, 0, 9, 0, .9), l(G, 8, 0, 10, 0, 1.2), o(G, 11, -3, 1.7), o(G, 11, 3, 1.7), o(G, 13.6, 0, 1.9), o("#fff0a8", 10.6, -3.4, .7), o("#fff0a8", 13.2, -.5, .8), o("#fff0a8", 10.6, 2.6, .7), l("#ff5a6e", -4, .4, -8, 2.6, .8), l("#ffffff", -4, -.4, -8, -1.4, .7)] },
  inventor: { hold: "wand", fam: "cast", s: [l("#7d8896", -4, 0, 11, 0, 1.2), l("#dfe6ee", -3, -.6, 10, -.6, .4), p("#7d8896", 10, -3.6, 17, -4.6, 17, -2, 13.6, -1.2, 13.6, 1.2, 17, 2, 17, 4.6, 10, 3.6), l(W, 11, -3, 16, -3.6, .5), o("#6cffb0", 11.6, 0, 1.3), l("#ff9a3c", -4, 0, -2, 0, 1.3)] },
  necro: { hold: "pole", fam: "cast", s: [...pole("#4a4658", "#28253a"), o("#f0eaf6", 20.6, 0, 3.6), l("#f0eaf6", 17, -1.2, 17, 1.2, .9), o("#2a2440", 20.8, -1.5, 1), o("#2a2440", 20.8, 1.5, 1), l("#2a2440", 17.6, 0, 17.6, 0, .5), p("#8a7cff", 24, -2.4, 29, -1, 26, 0, 30, 1.6, 24, 2.6), l("#d8d0ff", 24.6, 0, 27, .4, .6), l("#b0a4c8", 14, -3, 14, 3, .8)] },
  windmage: { hold: "pole", fam: "cast", s: [...pole("#7a9a4a", "#4d6a2c"), r("#8ff0c0", 20.6, 0, 4.4, .9), r("#e0fff0", 20.6, 0, 2.2, .6), o("#3cc890", 20.6, 0, 1.2), p("#7ed66a", 16, -2, 20, -8, 21, -4), p("#7ed66a", 16, 2, 20, 8, 21, 4), l("#e0fff0", 25, 0, 28, -2, .6)] },
  magician: { hold: "wand", fam: "cast", s: [l("#1e1c2a", -4, 0, 14, 0, .9), l("#5a5670", -3, -.5, 13, -.5, .3), l("#ffffff", -4, 0, -2, 0, 1), l("#ffffff", 13, 0, 15, 0, 1), p("#ffe27a", 19, -4, 20, -1, 23, 0, 20, 1, 19, 4, 18, 1, 15.4, 0, 18, -1), o("#fffbe0", 19, 0, 1)] },
  hacker: { hold: "gun", fam: "aim", s: [p("#23262e", -2, -4, 9, -4, 9, 3.6, -2, 3.6), p("#0f3a24", -1, -3, 8, -3, 8, 2.6, -1, 2.6), l("#6cff9c", 0, -2, 5, -2, .5), l("#6cff9c", 0, -.4, 7, -.4, .5), l("#6cff9c", 0, 1.2, 3, 1.2, .5), l("#8a92a0", 9, -3, 13, -5, .5), o("#6cff9c", 13.4, -5.2, 1.1)] },
  clown: { hold: "blade", fam: "slash", s: [l("#d0b070", -5, 0, 12, 0, .9), l("#8a3cc8", -2, 0, 0, 0, 1), l("#8a3cc8", 4, 0, 6, 0, 1), p("#d63a5a", 10, -7, 19, -7, 19, 7, 10, 7), l("#ff8aa0", 18, -6.4, 18, 6.4, .7), l(G, 10.4, -7, 19, -7, .8), l(G, 10.4, 7, 19, 7, .8), p("#ffe27a", 14.4, -2.8, 15.2, -.8, 17.2, 0, 15.2, .8, 14.4, 2.8, 13.6, .8, 11.8, 0, 13.6, -.8)] },
  astron: { hold: "gun", fam: "aim", s: [l("#e4ebf2", -1, 3.4, .4, .4, 1.3), p("#e4ebf2", 0, -2.6, 8, -2.2, 8, 1.2, 0, 1), l("#ff8a3c", 1, -2.2, 7, -1.9, .5), l("#5cb8ff", 8.6, -2.4, 8.6, 1.4, .6), l("#5cb8ff", 10.6, -1.8, 10.6, .8, .6), l("#aab6c4", 8, -.5, 13, -.5, .7), o("#8ffcff", 13.8, -.5, 1.4)] },
};
/* 左手的東西：不跟著轉，[形狀座標＝畫面的右、上] */
const shield = (a, c, d, e) => [p(a, -5, 6, 5, 6, 5, -2, 0, -8, -5, -2), p(c, -3.6, 4.8, 3.6, 4.8, 3.6, -1.6, 0, -6, -3.6, -1.6), l(d, 0, 4, 0, -4.4, .7), l(d, -2.8, 1, 2.8, 1, .7), o(e, 0, 1, 1.4)];
const book = (a, c) => [p(a, -6, 3, 0, 1.6, 6, 3, 6, -4.4, 0, -5.8, -6, -4.4), p("#fff8e8", -5, 3.6, 0, 2.2, 0, -4, -5, -2.8), p("#efe4cc", 5, 3.6, 0, 2.2, 0, -4, 5, -2.8), l(c, 0, 2.4, 0, -5, .4), l("#b8a888", -3.8, 1.4, -1.4, .8, .35), l("#b8a888", 3.8, 1.4, 1.4, .8, .35), l("#b8a888", -3.8, -.8, -1.4, -1.4, .35), l("#b8a888", 3.8, -.8, 1.4, -1.4, .35)];
const OFF = {
  shieldG: shield(G, "#fff0b8", G, "#e8963c"), shieldS: shield("#7c8794", "#c9d6e4", "#7c8794", "#d64a3a"),
  bookG: book(G, g).map((s) => s), bookB: book("#8a4a2c", "#5c2c18"),
  orb: [r(G, 0, 3, 4.2, .6), r(G, 0, 3, 1.8, .5), l(G, -4, 1, 4, 5, .5), o("#6fd0ff", 0, 3, 1.5), l(g, 0, -1.6, 0, -.6, .8)],
  mirror: [l("#e88ab8", 0, -3, 0, 2, .8), o("#ff9ac8", 0, 5.6, 4.2), o("#dff4ff", 0, 5.6, 2.8), l(W, -1, 6, .6, 7.2, .5)],
  talisman: [p("#fff4c8", -2, 0, 2, 0, 2, 9, -2, 9), l("#d83a2c", 0, 1.6, 0, 7.6, .6), l("#d83a2c", -1, 6, 1, 6, .5), l("#d83a2c", -1, 3, 1, 3, .5)],
};

/* 平常動作的角度。側面＝朝右；正面的右手在畫面左邊，所以大於 90 是往外；背面自動左右相反。
   walk、run、jump：s 側面、f 正面；hit 受傷；dizzy 頭暈；down 跪下、倒地；chant；wave、cheer、fist 是勝利三種 */
const HOLD = {
  blade: { walk: { s: [30, 35, 40, 35], f: [125, 122, 118, 122] }, run: { s: [15, 20, 30, 20], f: [130, 125, 120, 125] }, jump: { s: [20, 55, 45, 25], f: [135, 108, 118, 130] }, hit: [50, 88, 15, 38], dizzy: [165, 170, 165, 160], down: [50, 10, 0, 180], chant: { s: 48, f: 138 }, wave: [122, 122, 135, 122], cheer: [130, 105, 102, 122], fist: [62, 38, 62, 35] },
  wand: { walk: { s: [45, 48, 52, 48], f: [122, 118, 115, 118] }, run: { s: [35, 40, 48, 40], f: [125, 120, 115, 120] }, jump: { s: [40, 60, 52, 42], f: [128, 106, 115, 125] }, hit: [50, 80, 30, 45], dizzy: [160, 165, 160, 155], down: [50, 20, 0, 180], chant: { s: 52, f: 132 }, wave: [118, 118, 130, 118], cheer: [125, 104, 102, 118], fist: [66, 45, 66, 50] },
  pole: { walk: { s: [114, 118, 122, 118], f: [106, 104, 102, 104] }, run: { s: [30, 35, 42, 35], f: [116, 112, 108, 112] }, jump: { s: [50, 50, 42, 45], f: [112, 105, 108, 110] }, hit: [135, 86, 40, 42], dizzy: [108, 106, 108, 110], down: [135, 48, 0, 180], chant: { s: 46, f: 116 }, wave: [104, 104, 112, 104], cheer: [108, 102, 101, 104], fist: [56, 42, 58, 118] },
  gun: { walk: { s: [-25, -30, -25, -30], f: [222, 225, 222, 225] }, run: { s: [15, 10, 20, 10], f: [212, 216, 220, 216] }, jump: { s: [0, 45, 20, 0], f: [210, 115, 130, 210] }, hit: [40, 60, -15, 30], dizzy: [215, 220, 215, 212], down: [40, -10, 0, 180], chant: { s: 45, f: 140 }, wave: [225, 225, 200, 222], cheer: [215, 106, 103, 225], fist: [60, 30, 62, -30] },
};
/* 面向左時右手在身體後面：往後扛會整枝被擋住，改成往前斜 */
HOLD.pole.far = { walk: [52, 45, 22, 45], hit: [45, 72, 40, 42], down: [45, 48, 0, 180], fist: [56, 42, 58, 52] };
/* 托在手上的瓶子、沙漏：盡量直立 */
HOLD.cup = { walk: { s: [80, 80, 80, 80], f: [100, 100, 100, 100] }, run: { s: [70, 75, 70, 75], f: [100, 95, 100, 95] }, jump: { s: [75, 75, 80, 75], f: [105, 95, 95, 105] }, hit: [100, 85, 60, 75], dizzy: [110, 100, 110, 120], down: [100, 60, 0, 180], chant: { s: 80, f: 100 }, wave: [100, 100, 95, 100], cheer: [100, 90, 90, 100], fist: [80, 75, 85, 80] };
HOLD.cup.far = { walk: [60, 60, 60, 60], hit: [60, 80, 50, 60], down: [60, 50, 0, 180], fist: [60, 60, 65, 60] };
HOLD.blade.far = { walk: [35, 38, 10, 38], hit: [45, 62, 15, 38] }; HOLD.wand.far = { walk: [45, 42, 10, 42], hit: [48, 60, 30, 42], fist: [58, 45, 58, 45] };
HOLD.gun.far = { jump: [25, 45, 20, 25], hit: [30, 45, 5, 30], fist: [35, 30, 40, 10] }; HOLD.cup.far.jump = [45, 60, 55, 45];
HOLD.ring = HOLD.blade; HOLD.fist = HOLD.blade;
HOLD.bow = { walk: { s: [0, 0, 0, 0], f: [180, 180, 180, 180] }, run: { s: [-10, -10, -10, -10], f: [180, 180, 180, 180] }, jump: { s: [40, 25, 25, 40], f: [180, 180, 180, 180] }, hit: [15, 0, -10, 0], dizzy: [200, 200, 200, 200], down: [10, -10, 90, 90], chant: { s: 10, f: 180 }, wave: [180, 180, 180, 180], cheer: [190, 170, 170, 180], fist: [40, 10, 40, 40] };   // 數字＝弓背朝的方向
HOLD.lute = { ...HOLD.blade, walk: { s: [100, 105, 110, 105], f: [104, 100, 96, 100] }, run: { s: [105, 110, 118, 110], f: [110, 106, 100, 106] }, chant: { s: 28, f: 28 }, fist: [80, 28, 85, 105], far: { walk: [58, 55, 52, 55], run: [50, 50, 46, 50], hit: [50, 62, 40, 45], down: [50, 40, 0, 180], fist: [60, 28, 62, 50] } };
/* 拿武器攻擊圖的角度，三列四格，照 data/hands.js 的招式；null＝那格不畫 */
const FAM = {
  slash: { a: [[140, 112, -5, 38], [165, 118, -18, 38], [190, 42, 105, 38]] },
  thrust: { a: [[12, 4, 0, 38], [16, 6, -4, 38], [14, 4, 102, 38]] },
  aim: { a: [[30, 0, 16, 30], [45, -6, 14, 30], [40, 0, 104, 40]] },
  bow: { a: [[-8, 0, 0, -12], [-8, -4, 2, -12], [22, 42, 46, -6]], pull: [[1, 2, 0, 0], [1, 2, 0, 0], [1, 2, 0, 0]] },
  cast: { a: [[45, 112, 24, 45], [50, 115, 18, 45], [50, 115, 104, 45]], pole: [[44, 116, 34, 44], [48, 118, 28, 44], [48, 118, 104, 44]] },
  cup: { a: [[75, 100, 50, 75], [80, 100, 45, 75], [80, 100, 95, 75]] },
  play: { a: [[28, 34, 22, 28], [28, 38, 20, 28], [28, 40, 18, 28]] },
};
const rad = Math.PI / 180, hex = {}, rgb = (c) => (hex[c] ||= [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));

/* 一把武器 → 像素點 Map("x,y" → 顏色)，中心是握的地方；加一圈黑框 */
function raster(shapes, cos, sin, k, side = 1) {
  const R = Math.ceil(34 * k) + 2, out = new Map();
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const u = (x * cos - y * sin) / k, v = side * (x * sin + y * cos) / k;
    for (let i = shapes.length - 1; i >= 0; i--) {
      const [t, c, a, b2, d, e, w] = shapes[i]; let hit;
      if (t === "l") { const X = d - a, Y = e - b2, q = Math.max(0, Math.min(1, ((u - a) * X + (v - b2) * Y) / (X * X + Y * Y || 1))); hit = Math.hypot(u - a - X * q, v - b2 - Y * q) <= Math.max(w, .52 / k); }
      else if (t === "c") hit = Math.hypot(u - a, v - b2) <= d;
      else if (t === "r") hit = Math.abs(Math.hypot(u - a, v - b2) - d) <= Math.max(e, .5 / k);
      else { hit = false; for (let m = 0, n = a.length - 2; m < a.length; n = m, m += 2) if ((a[m + 1] > v) !== (a[n + 1] > v) && u < (a[n] - a[m]) * (v - a[m + 1]) / (a[n + 1] - a[m + 1]) + a[m]) hit = !hit; }
      if (hit) { out.set(x + y * 256, c); break; }
    }
  }
  return out;
}
const cache = new Map();
function weapon(key, shapes, deg, k, side) {
  const id = `${key}|${deg}|${k}|${side}`;
  if (!cache.has(id)) cache.set(id, raster(shapes, Math.cos(deg * rad), Math.sin(deg * rad), k, side));
  return cache.get(id);
}
/* 琴：握點是琴身中間（彈的時候）；背著走時握琴頸 */
const lute = ([c, d, e]) => [o(d, 0, 0, 5.2), o(c, 0, 0, 4.4), o(c, 4, 0, 3.2), o(e, 1.4, -1.6, 1.4), o("#3a2010", 1.6, .4, 1.5), l(d, 5, 0, 15, 0, 1), l("#3a2010", 14.6, -1, 17, -1.8, 1.1), l("#fff0c8", -2.6, .3, 13, .3, .3)];
const bow = ([c, d, e], pull) => { const w = 10.5, x = pull ? -4.6 : -3.4, q = pull ? 9 : w; return [l(c, 1.4, 0, .6, -5, 1), l(c, .6, -5, x, -q, .8), l(c, 1.4, 0, .6, 5, 1), l(c, .6, 5, x, q, .8), l(d, 1.8, -3, 1.8, 3, .7), l(e, x, -q, x - .6, -q - 1, .7), l(e, x, q, x - .6, q + 1, .7)]; };

/* 純像素運算：src 是 384×288 的 RGBA，回傳新的一份。測試也用這個函式 */
export function dressPixels(src, code, act, cls, left, note) {
  const H = HANDS[code], A = ARMS[cls]; if (!H || !A) return null;
  const fam = act === "atk" && A.fam, str = H[fam || act], k = SMALL.has(code) ? .72 : 1, half = (H.w - 1) / 2, fist = rgb("#" + H.col), out = new Uint8ClampedArray(src), T = HOLD[A.hold];
  for (let i = 0; i < 12; i++) {
    const row = i >> 2, col = i & 3, at = (i + (fam && left ? 12 : 0)) * 8, n = (j) => parseInt(str.slice(at + j * 2, at + j * 2 + 2), 36);
    // 正面、背面的格子不分左右；其他是側面
    const front = fam ? ["slash", "thrust", "aim", "cast"].includes(fam) && row === 2 && col === 2 : act === "atk" ? row === 2 && col === 2 : act === "hit" ? row === 1 : act === "win" ? row < 2 : row < 2;
    const back = !fam && row === 1 && !["atk", "hit", "win"].includes(act), turn = front && fam && left;         // turn：這格先左右翻好，遊戲鏡像後右手才是右手
    let RH = [n(0) + half, n(1) + half], LH = [n(2) + half, n(3) + half]; if (!front && !fam && left) [RH, LH] = [LH, RH];
    let deg, spin = 0;
    if (fam) deg = !front && left && col === 1 && row < 2 + (fam === "cast") && (fam === "slash" || fam === "cast") ? 68 : A.hold === "cup" && left && !front && col !== 2 ? 48 : (A.hold === "cup" ? FAM.cup.a : A.hold === "pole" && FAM[fam].pole || FAM[fam].a)[row][col];
    else if (act === "roll") { if (front) { const f = T.jump.f; deg = col === 1 || col === 2 ? -T.walk.f[1] : f[col ? 3 : 0]; } else { spin = [0, 270, 180, 90][col]; deg = 60 + spin; } }
    else if (!front && left && act === "chant" && A.hold === "cup") deg = 55;
    else if (!front && left && T.far?.[act === "win" ? "fist" : act]) deg = (act === "hit" && row === 2 ? T.far.down || T.down : T.far[act === "win" ? "fist" : act])[col];
    else if (act === "hit") deg = row === 0 ? T.hit[col] : row === 1 ? T.dizzy[col] : T.down[col];
    else if (act === "win") deg = [T.wave, T.cheer, T.fist][row][col];
    else if (act === "chant") deg = front ? T.chant.f : T.chant.s + (col & 1 ? 3 : 0);
    else if (act === "atk") deg = 0;
    else deg = T[act][front ? "f" : "s"][col];
    if (back) deg = 180 - deg; if (turn) deg = 180 - deg;
    // 角度取 5 度一格，正面的刀刃朝外
    deg = Math.round(deg / 5) * 5; const edge = Math.cos(deg * rad) < -.05 && front ? -1 : 1;
    const X0 = col * N, Y0 = row * N;
    const paint = (map, x, y, over, hand) => {
      const px = Math.round(x), py = Math.round(y), set = (a, b2, c) => { if (a < 0 || a >= N || b2 < 0 || b2 > FOOT) { if (note) note.clip = (note.clip || 0) + 1; return; } const q = ((Y0 + b2) * 384 + X0 + a) * 4; if (!over && src[q + 3]) return; out[q] = c[0]; out[q + 1] = c[1]; out[q + 2] = c[2]; out[q + 3] = 255; if (note) (note.seen ||= {})[i] = (note.seen[i] || 0) + 1; };
      const edgePx = new Set(); for (const q of map.keys()) for (const d of [1, -1, 256, -256]) if (!map.has(q + d)) edgePx.add(q + d);
      const xy = (q) => { const yy = Math.round(q / 256), xx = q - yy * 256; return [px + xx, py + yy]; };
      for (const q of edgePx) { const [a, b2] = xy(q); if (b2 <= FOOT) set(a, b2, [6, 6, 8]); }
      for (const [q, c] of map) set(...xy(q), rgb(c));
      if (over && hand) for (let a = 0; a < H.w; a++) for (let b2 = 0; b2 < H.w; b2++) set(Math.round(hand[0] - half) + a, Math.round(hand[1] - half) + b2, fist);
      if (note) (note.at ||= []).push({ act, i, x: px, y: py, hand, deg, over });
    };
    const near = (h) => front ? !back : act === "hit" && row === 2 && col > 1 || (h === "R" ? !left : left);                                                 // 這隻手在身體前面還是後面
    /* 武器不能插進地面：倒地時刀刃朝上；長柄直著拿就往下握一點，其他的稍微抬高角度 */
    const lay = act === "hit" && row === 2 && col > 1, low = (map) => { let v = 0; for (const q of map.keys()) v = Math.max(v, Math.round(q / 256)); return v; };
    const far = (map) => { let v = 0; for (const q of map.keys()) v = Math.max(v, q - Math.round(q / 256) * 256); return v; };
    const fit = (key, shapes, dg, side, h, grow = k) => {
      let best = null;
      for (const t of [0, 5, -5, 10, -10, 15, -15, 20, -20, 25, -25, 30, -30, 40, -40, 50, -50, 60, -60, 75, -75]) for (const e of lay ? [side, -side] : [side]) {
        const a = dg + t, map = weapon(key, shapes, a, grow, e), up = Math.max(0, Math.round(h[1]) + low(map) + 1 - FOOT); if (!up) return [map, h[0] - (A.hold === "pole" ? Math.max(0, Math.round(h[0]) + far(map) + 1 - 95) : 0), h[1], a];   // 長槍刺太遠會超出格子：手往前握一點
        const sin = Math.sin(a * rad), d = up / sin; if (A.hold === "pole" && !lay && sin > .45 && d <= 8) return [map, h[0] + d * Math.cos(a * rad), h[1] - up, a];
        if (up <= (lay ? 2 : 1)) return [map, h[0], h[1] - up, a];
        if (!best || up < best[4]) best = [map, h[0], h[1] - up, a, up];
      }
      return best;
    };
    const drawR = () => {
      if (A.hold === "bow") return;
      if (A.hold === "fist") { for (const [h, s] of left ? [[RH, "R"], [LH, "L"]] : [[LH, "L"], [RH, "R"]]) paint(weapon(cls, A.s, front ? 90 : deg, k, 1), ...h, near(s)); return; }
      if (A.hold === "lute") {
        const play = fam || act === "chant", S2 = lute(A.col), dg = play ? (back || turn ? 180 - (back ? T.chant.f : 28) : deg) : deg;
        if (play) { const c = front ? [(RH[0] + LH[0]) / 2 - 2, (RH[1] + LH[1]) / 2] : [(RH[0] * 2 + LH[0]) / 3, (RH[1] * 2 + LH[1]) / 3 + 1]; paint(weapon("lute", S2, dg, k, 1), ...c, !back); if (!back) for (const h of front ? [RH, LH] : [left ? LH : RH]) grip(h); if (note) note.at.at(-1).hand = c; }
        else { const [map, x, y] = fit("lute-", S2.map((s) => s[0] === "l" ? [s[0], s[1], 13 - s[2], s[3], 13 - s[4], s[5], s[6]] : [s[0], s[1], 13 - s[2], ...s.slice(3)]), dg, 1, RH); paint(map, x, y, near("R"), RH); }
        return;
      }
      if (A.dual) { const [map, x, y] = fit(cls, A.s, front ? 180 - deg : fam ? [140, 112, 20, 60][col] : deg, 1, LH); paint(map, x, y, near("L"), LH); }
      const [map, x, y] = fit(cls, A.s, deg, edge, RH); paint(map, x, y, near("R"), RH);
    };
    const grip = (h) => { for (let a = 0; a < H.w; a++) for (let b2 = 0; b2 < H.w; b2++) { const q = ((Y0 + Math.round(h[1] - half) + b2) * 384 + X0 + Math.round(h[0] - half) + a) * 4; out[q] = fist[0]; out[q + 1] = fist[1]; out[q + 2] = fist[2]; out[q + 3] = 255; } };
    const drawL = () => {
      if (A.hold === "bow") {
        const pull = fam ? FAM.bow.pull[row][col] : 0, K = k < 1 ? .78 : k, S0 = bow(A.col, pull === 2), at0 = fit("bow" + (pull === 2), S0, front ? 180 - deg : deg, 1, LH, K), a = at0[3] * rad, cos = Math.cos(a), sin = Math.sin(a), S2 = [...S0], C = [at0[1], at0[2]];
        // 弦：沒拉時是直的，拉的時候接到右手；箭從右手指到弓外面
        const inv = (h) => { const x = h[0] - C[0], y = h[1] - C[1]; return [(x * cos - y * sin) / K, (x * sin + y * cos) / K]; }, [tx, ty] = pull === 2 ? [-4.6, 9] : [-3.4, 10.5], str = "#f0ead8";
        if (pull) { const [hu, hv] = inv(RH); S2.unshift(l(str, tx, -ty, hu, hv, .3), l(str, tx, ty, hu, hv, .3)); S2.push(l("#e8d0a0", hu, hv, 9, 0, .5), p("#dfe8f2", 9, -1.6, 13, 0, 9, 1.6)); } else S2.unshift(l(str, tx, -ty, tx, ty, .3));
        const map = raster(S2, cos, sin, K); paint(map, ...C, near("L"), LH); if (pull && near("R")) grip(RH); return;
      }
      if (A.off) { const map = weapon(A.off, OFF[A.off], 0, k, -1); paint(map, LH[0], LH[1] - Math.max(0, Math.round(LH[1]) + low(map) + 1 - FOOT), near("L"), A.off[0] === "s" ? null : LH); }
    };
    if (near("R") && !front) { drawL(); drawR(); } else { drawR(); drawL(); }
  }
  return out;
}

/* ---------- 給畫面用 ---------- */
export const armFile = (code, cls) => HANDS[code] && ARMS[cls]?.fam ? `men/${code}_w_${ARMS[cls].fam}.webp` : null;
const done = new Map();
/* 蓄力時停在攻擊圖第一列的哪一格：弓拉滿、槍瞄準是第 2 格；刀劍往後舉、長槍端平、法杖舉向前是第 1 格 */
export const windup = (cls) => +["bow", "aim"].includes(ARMS[cls]?.fam);

/* im：要套武器的圖（act 是 atk 而且職業有自己的攻擊圖時，傳 armFile 那張）；圖還沒載入或沒有這個職業就回傳 null */
export function dress(im, code, act, cls, left = false) {
  if (!im?.complete || !im.naturalWidth || !HANDS[code] || !ARMS[cls]) return null;
  const id = `${code}|${act}|${cls}|${left ? 1 : 0}`; if (done.has(id)) return done.get(id);
  const cv = document.createElement("canvas"); cv.width = 384; cv.height = 288; const c = cv.getContext("2d", { willReadFrequently: true });
  c.drawImage(im, act === "atk" && ARMS[cls].fam && left ? -384 : 0, 0); const d = c.getImageData(0, 0, 384, 288);
  c.putImageData(new ImageData(dressPixels(d.data, code, act, cls, left), 384, 288), 0, 0);
  if (done.size > 90) done.delete(done.keys().next().value);
  done.set(id, cv); return cv;
}
const urls = new Map();
export function armedUrl(im, code, act, cls) {
  const id = `${code}|${act}|${cls}`; if (urls.has(id)) return urls.get(id);
  const cv = dress(im, code, act, cls); if (!cv) return null;
  done.delete(id + "|0"); const u = cv.toDataURL(); urls.set(id, u); return u;
}
export function wear(box, code, act, cls) {
  const src = new URL(`men/${code}_${act}.webp`, import.meta.url).href, put = (u) => { box.style.backgroundImage = `url("${u}")`; }, have = urls.get(`${code}|${act}|${cls}`); put(have || src); if (have) return;
  const im = new Image(); im.onload = () => { const u = armedUrl(im, code, act, cls); if (u) put(u); }; im.src = src;
}
