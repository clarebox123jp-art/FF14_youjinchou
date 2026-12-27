/* 戰鬥數值設定：想調平衡只改這個檔案。
   六維、HP、MP 的升級公式在 growth/level.js；這裡是「六維 → 戰鬥能力」和招式、敵人的倍率。 */
export const CFG = {
  /* ---- 六維換算（s 是 { str, int, dex, mnd, vit, spd }）---- */
  melee:  (s) => 6 + 1.2 * s.str,                    // 近戰物理攻擊力
  ranged: (s) => 6 + 1.2 * s.dex,                    // 遠程物理攻擊力
  magic:  (s) => 8 + 1.4 * s.int,                    // 魔法攻擊力
  heal:   (s) => 8 + 1.4 * s.mnd,                    // 治療魔法威力
  crit:   (s) => 0.05 + 0.0035 * s.str,              // 物理暴擊率
  hit:    (s) => 0.92 + 0.003 * s.dex,               // 命中率（會再扣掉對方的迴避率）
  evade:  (s) => Math.min(0.3, 0.02 + 0.0028 * s.dex), // 迴避率
  pdef:   (s) => Math.min(0.42, 0.0042 * s.vit),     // 物理減傷
  mdef:   (s) => Math.min(0.42, 0.0042 * s.mnd),     // 魔法減傷
  cast:   (s) => 1 - Math.min(0.5, 0.005 * s.int),   // 詠唱時間倍率（越小越快）
  move:   (s) => 140 * (1 + Math.min(0.35, 0.0035 * s.spd)), // 每秒走幾格像素
  aspd:   (s) => 1 + Math.min(0.5, 0.005 * s.spd),   // 攻擊速度倍率
  cdr:    (s) => 1 - Math.min(0.3, 0.003 * s.spd),   // 冷卻時間倍率（越小越快）

  /* ---- 戰鬥共用 ---- */
  critMul: 1.5, backMul: 1.2, spread: 0.1,           // 暴擊倍率、背後攻擊倍率、傷害上下浮動
  skillMul: 2.5,                                     // 招式寫 100% 時，實際是攻擊力的幾倍
  healMul: 3, shieldMul: 2.5,                        // 治療、護盾（以威力計算時）的倍率
  round: 5,                                          // 小英雄招式的 1 回合＝幾秒
  control: 1.4, bossControl: 0.4,                    // 控場（暈眩等）每回合秒數；對 BOSS 的倍率
  castMagic: 0.7, castBurst: 1.1,                    // 魔法招式、魔法極限爆發的詠唱秒數
  /* 重擊和完整詠唱：倍率、秒數照小英雄迷宮原作。詠唱秒數會再乘上智力的詠唱時間倍率（上面的 cast） */
  heavyTime: 2, heavyMul: 2.5,       // 按住幾秒蓄滿、是連擊第三下的幾倍
  heavyArea: 130, heavyPush: 360, heavyReach: 620,       // 近戰重擊：掃到自己周圍多遠、擊退的力道；遠程和魔法重擊：貫穿多遠
  chantTime: { 1: 3, 2: 6, 3: 10 },                  // 小法術、中法術、終極法術要唸幾秒
  chantMul: { 1: 1.5, 2: 2, 3: 3 },                  // 唸完時傷害、治療、護盾、持續效果的倍率
  chantArea: { 1: 1.5, 2: 1.75, 3: 2.5 },            // 唸完時範圍的倍率
  chantCd: 1.5, chantEnergy: -5,                     // 唸完的技能冷卻變幾倍；唸完的極限爆發放完後能量從多少開始
  breakCast: 0.1,                                    // 一次受到最大 HP 的幾成會被打斷詠唱
  mpRegen: 0.045, mpRegenMin: 0.45,                  // 每秒回復的 MP（最大 MP 的比例；至少這麼多）
  energyMax: 10, energyHit: 0.35, energyHurt: 0.3, energySec: 0.2, // 極限爆發的能量
  guardCut: 0.7, perfect: 0.2, guardMove: 0.4,       // 防禦減傷、完美防禦的秒數、防禦時的移動倍率
  counterMul: 0.5,                                   // 完美防禦後反擊：擋下傷害的幾成（最多是自己一下攻擊力）
  dodgeTime: 0.2,                                    // 翻滾後幾秒內閃過攻擊算完美閃避
  /* 屬性相剋：左邊剋右邊。會員打敵人時，剋制和被剋的倍率 */
  beats: { water: "fire", fire: "grass", grass: "earth", earth: "wind", wind: "water", light: "dark", dark: "light", thunder: "water", ice: "wind" },
  elUp: 1.3, elDown: 0.75,
  /* 耐力（只有自己操作的人會消耗，隊友不會）：跑步和防禦是每秒，其他是每次。用完要回到 staBack 才能再跑跳翻滾 */
  sta: 100, staBack: 20, staWait: 1.5, staRun: 4, staGuard: 5, staBlock: 10, staRoll: 18, staJump: 10, staHeavy: 20,
  staGain: (s) => 12 * (1 + 0.005 * s.spd),          // 每秒回復
  tiredMove: 0.6,                                    // 沒力時的移動倍率
  rollCd: 0.9, rollTime: 0.38, rollDist: 118, rollSafe: 0.32,
  jumpV: 330, gravity: 900,
  standUp: 8, standHp: 0.4,                          // 練習關倒下幾秒後站起來、剩多少 HP
  mend: 5,                                           // 練功場的木樁剩 1 HP 後，無敵修復幾秒才補滿
  tough: 0.22, downTime: 3, downMul: 1.5,            // BOSS：累積受到幾成 HP 傷害會倒地、倒地秒數、倒地時傷害倍率

  /* ---- 敵人隨等級變強 ---- */
  foeHp:  (lv) => 1.15 + 0.084 * (lv - 1),
  foeAtk: (lv) => 1.35 + 0.042 * (lv - 1),
  bossHp: 3.6, partyHp: 0.45,                        // BOSS 血量倍率；每多一位隊友，敵人血量增加幾成

  /* ---- 會員自創招式：沒寫清楚時用的預設值與上限 ---- */
  art: {
    active: { mult: 2.4, area: 1.5, mp: 3, cd: 8 },
    active2: { mult: 2.8, area: 1.8, mp: 4, cd: 12 },
    burst: { mult: 6, area: 5 },
    maxMult: 6, maxBurst: 12, maxHits: 10, maxHeal: 1, maxBuff: 30, maxControl: 5, maxInv: 6,
    minCd: 2, maxCd: 90, maxMp: 99, maxChance: 1,
  },
};
/* LV.1 的基本能力（成長系統還沒讀到時使用） */
export const BASE = { lv: 1, hp: 100, mp: 10, str: 5, int: 5, dex: 5, mnd: 5, vit: 5, spd: 5 };
