/* 活動場景名單（scenes/index.html、跨年 OX 遊戲和戰鬥引擎共用）。
   ‧ 用法：await loadScene("maple")，之後 MAPS.maple、FLORA.maple 就有資料，戰鬥引擎和 flora.js 直接能用
   ‧ n 名稱、no 連線房號、w h 世界座標大小、size 小人大小、hd 圖比 FLORA 的座標大幾倍（沒寫是 1）、spawn [x, y, 散開半徑]、fx 氣氛（scenes/ambient.js）、bgm 音樂、txt 介紹、zones 分組遊戲用的區塊 [x, y, 寬, 高]；loadScene 回傳的 walk 是細格的走位（scenes/stage.js 用）
   ‧ 圖在 scenes/map/，走位和草木在 scenes/data/，不放 battle/map/ 是為了不讓副本多下載
   ‧ 加一個場景：放 sc_、fl_ 兩張圖、thumb 縮圖和 data 檔，再在這裡加一行。作法見 scenes/README.md */
import { FLORA } from "./flora.js";
import { MAPS } from "./foes.js";
export const SCENES = {
  snowtown: {"n": "雪國車站村", "no": 1, "w": 1152, "h": 528, "size": 1, "hd": 2, "spawn": [360, 270, 60], "fx": ["snow", "smoke"], "bgm": "scenes/bgm/island_sea_ice.m4a", "txt": "雪夜裡的小車站，蒸汽火車剛進站，往右走有松林小屋和結冰的小河。"},
  maple: {"n": "紅楓湯谷", "no": 2, "w": 1680, "h": 528, "size": 1, "hd": 2, "spawn": [312, 222, 60], "fx": ["maple", "steam"], "bgm": "scenes/bgm/island_volcano.m4a", "txt": "楓紅的溫泉街，從點燈的村子一路走到露天溫泉和石階神社。"},
  coral: {"n": "珊瑚海底", "no": 3, "w": 624, "h": 960, "size": 1, "hd": 2, "spawn": [312, 270, 60], "fx": ["bubble", "ray"], "bgm": "scenes/bgm/island_sea_deep.m4a", "txt": "四座巨蚌島和一大叢海藻，走在海底也不會濕。"},
  oasis: {"n": "沙漠綠洲市集", "no": 4, "w": 1152, "h": 528, "size": 1, "hd": 2, "spawn": [360, 222, 60], "fx": ["sand"], "bgm": "scenes/bgm/desert.m4a", "txt": "賣香料的攤子、獅身人面像和黑貓神像，中間有一池綠洲。"},
  garden: {"n": "玫瑰庭院", "no": 5, "w": 1152, "h": 528, "size": 1, "hd": 2, "spawn": [312, 414, 60], "fx": ["petal", "butterfly"], "bgm": "scenes/bgm/island_ruins.m4a", "txt": "噴泉、玫瑰拱門和護城河，過了石橋有一棵大柳樹。"},
  jungle: {"n": "雨林水寨", "no": 6, "w": 624, "h": 960, "size": 1, "hd": 2, "spawn": [312, 270, 60], "fx": ["firefly", "leaf"], "bgm": "scenes/bgm/island_sea_jungle.m4a", "txt": "木橋連起來的水上小島，往下走會遇到微笑的石面神像。"},
  teahill: {"n": "茶園山路", "no": 7, "w": 624, "h": 1392, "size": 1, "hd": 2, "spawn": [312, 702, 60], "fx": ["leaf", "butterfly"], "bgm": "scenes/bgm/adventure.m4a", "txt": "從土地公廟沿著山路往下，過了石橋就是一整片茶園。"},
  shroom: {"n": "夜光菇林", "no": 8, "w": 624, "h": 528, "size": 1, "hd": 2, "spawn": [312, 270, 60], "fx": ["spore", "firefly"], "bgm": "scenes/bgm/island_cave.m4a", "txt": "會發光的大菇洞窟，很適合說鬼故事。", "zones": {"O": [96, 144, 192, 144], "X": [336, 144, 192, 144], "card": [216, 24, 192, 84], "mc": [312, 132]}},
  apricot: {"n": "杏花草原", "no": 9, "w": 624, "h": 528, "size": 1, "hd": 2, "spawn": [312, 366, 60], "fx": ["petal"], "bgm": "scenes/bgm/adventure.m4a", "txt": "最空曠的一片草原，適合全公會集合、拍照、玩分組遊戲。", "zones": {"O": [48, 144, 240, 240], "X": [336, 144, 240, 240], "card": [216, 24, 192, 84], "mc": [312, 132]}},
  terrace: {"n": "石灰華池", "no": 10, "w": 624, "h": 528, "size": 1, "hd": 2, "spawn": [312, 270, 60], "fx": ["steam", "firefly"], "bgm": "scenes/bgm/island_cave.m4a", "txt": "一階一階的藍綠色水池，水聲潺潺。"},
  icepalace: {"n": "極光冰宮", "no": 11, "w": 624, "h": 528, "size": 1, "hd": 2, "spawn": [312, 414, 60], "fx": ["snow", "aurora"], "bgm": "scenes/bgm/island_sea_ice.m4a", "txt": "雪花圓臺可以走上去，抬頭看得到極光。"},
  skygarden: {"n": "玫瑰空中城", "no": 12, "w": 624, "h": 528, "size": 1, "hd": 2, "spawn": [264, 270, 60], "fx": ["petal", "cloud"], "bgm": "scenes/bgm/desert.m4a", "txt": "浮在雲上的沙漠花園，小心別走到邊邊。"},
};
export const sceneFile = (code, kind) => (Object.hasOwn(SCENES, code) ? `../scenes/map/${kind}_${code}.webp` : null);     // 相對於 battle/
const got = {};
export function loadScene(code) {
  return (got[code] ||= import(`../../scenes/data/${code}.js`).then((d) => { MAPS[code] = d.map; FLORA[code] = d.flora; return { code, ...SCENES[code], walk: d.walk, water: d.water || [], lights: d.lights || [], vents: d.vents || [] }; })
    .catch((e) => { delete got[code]; throw e; }));
}
