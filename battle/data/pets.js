/* 召喚獸：pet/<代號>.webp 是 4×4 動作圖（每格 96，四列：正面、背面、朝左、朝右），從小英雄迷宮 muzha-test/img/summons 搬來。
   col 光的顏色、base 腳底在格子裡的高度、h 畫多高、fly 會飛的離地多高。用到才下載，不在開場的下載包裡 */
const P = (n, col, base, h, fly = 0) => ({ n, col, base, h, fly });
export const PETS = {
  suzaku: P("朱雀", "#ff8a4a", 91, 56, 20), seiryu: P("青龍", "#4fd6b8", 89, 58, 16), genbu: P("玄武", "#7fa6ff", 88, 54), byakko: P("白虎", "#f4f4ff", 88, 54),
  sky_dragon: P("天青龍", "#7cc8ff", 89, 62, 16), supreme_sky_dragon: P("至尊天青龍", "#ffe08a", 89, 78, 18), bats: P("蝙蝠群", "#d07aff", 90, 48, 24),
  fire_fairy: P("火精靈", "#ff8a3c", 90, 46, 16), water_fairy: P("水精靈", "#5cb8ff", 90, 46, 16), ice_fairy: P("冰精靈", "#bfeaff", 90, 46, 16), thunder_fairy: P("雷精靈", "#ffe14a", 90, 46, 16),
  light_fairy: { ...P("光精靈", "#fff3a8", 90, 46, 16), file: "thunder_fairy" }, wind_fairy: { ...P("風精靈", "#7fe0b0", 90, 46, 16), file: "ice_fairy" },
  /* 機械師的戰甲：小英雄幻境迷宮「血紅戰甲」的動作圖（4×3 格，和會員小人同一種格式）。man：大小跟著會員小人（其他召喚獸跟著場地） */
  redmech: { ...P("血紅戰甲", "#ff5a4a", 91, 78), file: "crimson", man: ["walk", "run", "atk", "chant"] },
  wraith: P("亡靈", "#b08cff", 90, 48, 12), skeleton: P("骸骨兵", "#e8dcc0", 90, 50), shadow_clone: P("影分身", "#9a7cff", 90, 48), slime_clone: P("史萊姆", "#7ee06a", 88, 42), dog: P("忠犬", "#ffcf8a", 90, 42), lion: P("小獅子", "#ffc24a", 88, 46),
};
/* 會員自己寫的召喚技能：照名稱和說明挑一隻，都沒寫到就用屬性 */
const WORD = [["suzaku", /朱雀|鳳凰|不死鳥|鳥|鷹|雀/], ["seiryu", /青龍/], ["genbu", /玄武|龜|蛇/], ["byakko", /白虎|虎|貓|豹/], ["bats", /蝙蝠/], ["lion", /獅/], ["dog", /狗|犬|狼|狐/], ["sky_dragon", /龍/], ["slime_clone", /史萊姆/], ["skeleton", /骷髏|骸骨|亡靈兵|士兵|騎士/], ["wraith", /靈魂|亡靈|鬼|幽/], ["shadow_clone", /分身|影/]];
const EL = { fire: "fire_fairy", water: "water_fairy", ice: "ice_fairy", thunder: "thunder_fairy", dark: "wraith", light: "light_fairy", wind: "wind_fairy", grass: "slime_clone", earth: "lion" };
export const petOf = (text, el) => WORD.find(([, re]) => re.test(text))?.[0] || EL[el] || "fire_fairy";
/* 四聖降臨的減傷、加攻是玄武、白虎給的 */
export const BEAST = { suzaku: "suzaku", seiryu: "seiryu", dr: "genbu", atkup: "byakko" };
