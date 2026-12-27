/* 敵人資料庫：改數值、加敵人都在這裡。
   圖在 foe/<代號>.webp（4×4 格，每格 128：走 4、攻擊 4、受傷 2、暈 2、倒下 4）。
   moves 是招式清單，依 w（權重）抽；招式種類 k 的行為寫在 engine.js 的 MOVES：
     bite 前方圓形｜dash 直線衝撞｜ring 以自己為中心｜shot 射彈｜rain 對準腳下落下｜leap 跳過去壓
     cloud 留下一片區域｜heal 補同伴｜burrow 鑽地突襲｜roots 地面直線｜summon 召喚｜ult 全場大招（有安全區）
   smash 重擊點名（跟著目標走，坦克挨得住）｜raid 全隊衝擊（躲不掉，靠防禦、護盾和補血）：這兩種寫在 team，組隊時才會照順序放
   fierce 組隊時攻擊力再乘多少
   wind 預告秒數、r 半徑、mul 傷害倍率、st [狀態, 回合, 機率]、jump:1＝跳起來可以躲過 */
import { DRAGONS, DRAGON_MAPS } from "./dragons.js";
export const FOES = {
  ...DRAGONS,
  goblin:  { n: "哥布林", hp: 74, atk: 10, mv: 92, h: 62, el: "earth", moves: [{ k: "bite", w: 3, r: 40, wind: .55, cd: 1.6 }, { k: "dash", w: 1, len: 150, wid: 34, wind: .75, mul: 1.3, cd: 2.6 }] },
  bamboo:  { n: "竹筍怪", team: [{ k: "smash", n: "竹筍炸裂" }], hp: 120, atk: 10, mv: 58, h: 66, el: "grass", pdef: .1, moves: [{ k: "bite", w: 2, r: 44, wind: .7, mul: 1.2, cd: 2 }, { k: "ring", w: 1, r: 84, wind: 1, mul: 1.2, jump: 1, cd: 3 }] },
  slime:   { n: "史萊姆", hp: 52, atk: 7, mv: 56, h: 54, el: "water", moves: [{ k: "leap", w: 2, r: 42, wind: .8, cd: 2.2, st: ["wet", 1, .6] }, { k: "bite", w: 1, r: 36, wind: .5, cd: 1.6 }] },
  fairy:   { n: "小妖精", hp: 62, atk: 10, magic: 1, mv: 100, h: 56, el: "wind", fly: 1, rng: 190, moves: [{ k: "shot", w: 3, n: 1, wind: .6, img: "wind", cd: 2 }, { k: "heal", w: 1, v: .25, wind: .9, cd: 7 }] },
  shroom:  { n: "蘑菇怪", team: [{ k: "raid", n: "孢子爆發", el: "grass", magic: 1, st: ["poison", 1, .8] }], hp: 96, atk: 9, magic: 1, mv: 46, h: 62, el: "grass", moves: [{ k: "cloud", w: 1, r: 72, wind: .9, time: 4, mul: .35, st: ["poison", 1, .5], cd: 5 }, { k: "bite", w: 2, r: 42, wind: .6, cd: 2 }] },
  mole:    { n: "鑽地鼠", hp: 78, atk: 11, mv: 96, h: 54, el: "earth", moves: [{ k: "burrow", w: 2, r: 48, wind: .8, mul: 1.4, cd: 3.6 }, { k: "bite", w: 2, r: 38, wind: .5, cd: 1.7 }] },
  bat:     { n: "洞窟蝙蝠", hp: 42, atk: 8, mv: 140, h: 46, el: "dark", fly: 1, moves: [{ k: "dash", w: 2, len: 170, wid: 30, wind: .55, cd: 2, lif: .5 }, { k: "bite", w: 1, r: 34, wind: .4, cd: 1.4 }] },
  vine:    { n: "藤蔓怪", hp: 100, atk: 10, mv: 0, h: 64, el: "grass", fix: 1, rng: 400, moves: [{ k: "roots", w: 2, n: 1, len: 260, wid: 34, wind: .9, st: ["root", 1, .5], jump: 1, cd: 2.6 }, { k: "bite", w: 1, r: 62, wind: .6, cd: 1.8 }] },
  hornet:  { n: "毒刺蜂", hp: 56, atk: 9, mv: 116, h: 54, el: "wind", fly: 1, rng: 170, moves: [{ k: "shot", w: 2, n: 3, fan: .5, wind: .65, img: "leaf", st: ["poison", 1, .35], cd: 2.4, mul: .7 }, { k: "dash", w: 1, len: 180, wid: 28, wind: .6, st: ["poison", 1, .5], cd: 2.6 }] },
  crab:    { n: "鎧甲蟹", hp: 128, atk: 10, mv: 66, h: 58, el: "water", pdef: .15, front: .6, moves: [{ k: "bite", w: 2, r: 46, wind: .65, mul: 1.2, cd: 2 }, { k: "shot", w: 1, n: 3, fan: .7, wind: .8, img: "water", mul: .7, magic: 1, st: ["wet", 1, .7], cd: 3 }] },
  stag:    { n: "鍬形蟲武士", team: [{ k: "smash", n: "大顎斷頭台" }], hp: 110, atk: 12, mv: 90, h: 70, el: "earth", heavy: 1, moves: [{ k: "dash", w: 2, len: 210, wid: 42, wind: .85, mul: 1.5, cd: 2.8 }, { k: "bite", w: 2, r: 46, wind: .55, cd: 1.7 }] },
  sapling: { n: "樹苗", hp: 40, atk: 0, mv: 0, h: 42, el: "grass", fix: 1, grow: ["vine", 10], moves: [] },
  dummy:   { n: "木樁", hp: 99999, atk: 0, mv: 0, h: 74, fix: 1, dummy: 1, moves: [] },
  /* 練功場（dojo.html）的木樁：post 不會壞，like 防禦和迴避跟上場的人一樣，drain 每秒流失幾成 HP（友方，測治療用） */
  post_boss: { n: "BOSS 木樁", hp: 100, atk: 0, mv: 0, h: 96, rad: 30, fix: 1, dummy: 1, post: 1, boss: 1, moves: [] },
  post_man:  { n: "玩家木樁", hp: 100, atk: 0, mv: 0, h: 66, fix: 1, dummy: 1, post: 1, like: 1, moves: [] },
  post_mob:  { n: "小怪木樁", hp: 100, atk: 0, mv: 0, h: 44, fix: 1, dummy: 1, post: 1, moves: [] },
  post_slow: { n: "慢速失血", hp: 100, atk: 0, mv: 0, h: 60, fix: 1, dummy: 1, post: 1, drain: .02, moves: [] },
  post_mid:  { n: "中速失血", hp: 100, atk: 0, mv: 0, h: 60, fix: 1, dummy: 1, post: 1, drain: .05, moves: [] },
  post_fast: { n: "快速失血", hp: 100, atk: 0, mv: 0, h: 60, fix: 1, dummy: 1, post: 1, drain: .1, moves: [] },
  cat: { n: "九尾空貓怪", fierce: 1.3, hp: 500, atk: 12, mv: 120, h: 176, head: .66, el: "dark", boss: 1, left: 1, heavy: 1, rad: 44, moves: [
    { k: "bite", w: 3, r: 74, wind: .7, mul: 1.1, cd: 1.5 },
    { k: "leap", w: 3, r: 84, wind: 1, mul: 1.5, cd: 2.2, st: ["slow", 1, .4] },
    { k: "shot", w: 2, n: 7, fan: 2.1, wind: .8, img: "plasma", mul: .8, magic: 1, cd: 2 },
    { k: "rain", w: 2, n: 4, r: 46, wind: 1.05, mul: 1, magic: 1, el: "dark", cd: 2.2 },
    { k: "nap", w: 1, v: .04, wind: 2.4, cd: 2 }],
    ult: { at: [.5, .2], k: "ult", n: "九尾夢境", wind: 3, mul: 4.2, magic: 1, el: "dark", safe: 3, r: 62 },
    team: [{ k: "smash", n: "九尾重拍" }, { k: "raid", n: "妖火波動", el: "fire", magic: 1, st: ["burn", 1, .8] }] },
  tree: { n: "絞殺巨木靈", hp: 560, atk: 12, mv: 0, h: 200, el: "grass", boss: 1, fix: 1, heavy: 1, rad: 52, rng: 900, moves: [
    { k: "roots", w: 3, n: 3, len: 520, wid: 36, wind: 1, mul: 1.1, jump: 1, st: ["root", 1, .4], cd: 1.8 },
    { k: "rain", w: 3, n: 5, r: 44, wind: 1, mul: 1, el: "grass", cd: 2 },
    { k: "ring", w: 2, r: 150, wind: 1.1, mul: 1.4, jump: 1, cd: 2, st: ["stun", 1, .3] },
    { k: "summon", w: 1, who: "sapling", n: 2, max: 4, wind: 1, cd: 3 },
    { k: "shot", w: 2, n: 9, fan: 2.6, wind: .8, img: "leaf", mul: .7, cd: 2 }],
    ult: { at: [.5, .2], k: "ult", n: "萬木絞殺", wind: 3, mul: 4.2, el: "grass", safe: 3, r: 62, st: ["root", 1, .8] },
    team: [{ k: "raid", n: "毒花粉", el: "grass", magic: 1, st: ["poison", 1, .8] }, { k: "smash", n: "巨木重壓" }] },
};
/* 菁英的能力（照小英雄迷宮的五種詞綴），效果的數值在 config.js 的 team */
export const AFFIX = { rage: "狂暴", shield: "護盾", swift: "迅捷", regen: "再生", split: "分裂" };

/* 練習關。代號後面加 * 的，兩人以上會變成菁英；** 是三人以上 */
export const STAGES = {
  dummy: { n: "木樁", d: "不會還手，用來試招式和看傷害。", map: "s05", waves: [["dummy"]] },
  waves: { n: "竹林小怪", d: "三波小怪，一波比一波多。", map: "s01", waves: [["goblin", "goblin", "slime"], ["bamboo*", "bat", "hornet", "mole"], ["stag*", "shroom**", "fairy", "crab", "vine"]] },
  cat:   { n: "九尾空貓怪", d: "BOSS。會撲擊、放紫火；血剩一半和兩成時放大招，要站進光圈。", map: "s07", waves: [["cat"]] },
  ...Object.fromEntries(Object.entries(DRAGONS).map(([k, x]) => [k, { n: x.n, d: `龍王。${x.dragon.title}：${x.dragon.how}`, map: k, dragon: 1, waves: [[k]] }])),
  tree:  { n: "絞殺巨木靈", d: "BOSS。樹根貼著地面來，跳起來可以躲；樹苗不管它會長成藤蔓。", map: "s07", waves: [["tree"]] },
};

/* 練功場的木樁站哪裡：[代號, x, y]。左邊三個補血，右邊三個打 */
export const POSTS = [["post_slow", 170, 340], ["post_mid", 285, 295], ["post_fast", 400, 340], ["post_man", 560, 340], ["post_boss", 690, 300], ["post_mob", 815, 340]];

/* 地圖：圖在 map/sc_<代號>.webp；一格 48，# ~ ^ 不能走 */
export const TILE = 48;
export const MAPS = {
  ...DRAGON_MAPS,
  s01: ["######.######", "#####.p######", "###.fpf.#####", "#..f#p#.ff..#", ".pppppp.#f...", "pp....ffppfpp", "..ffff.#ppp..", "#.###fppp.pp.", "#f..#.p....f#", "##ff..p.ffff#", "#####.p.#####"],
  dojo: ["#".repeat(20), "#".repeat(20), "#".repeat(20), ...Array(8).fill("##................##"), "#".repeat(20), "#".repeat(20)],
  s05: ["#####.pp#####", "#####pp######", "###ppp#^##^##", "###ppp###.###", "pppppp..pppp.", "p.fffpppppppp", ".##f##.p.###.", "####..p.#^^^#", "#..#.pp.##+##", "#....pp...+.#", "#####pp######"],
  s07: ["######p######", "######p######", "##ff##p.#^^^#", "##f.##p.#+###", "###.pppp..###", "ppppppppppppp", "ffppppppp...f", "##...ppp..###", "###f.ppp..~~#", "#####ppp.~~~#", "#####.p.#####"],
};
