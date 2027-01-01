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
  /* 招式的 1 回合＝幾秒，照小英雄迷宮：一般 10 秒、控場 1.5 秒、無敵 3 秒。
     敵人放的狀態、元素反應、BOSS 中的控場照本站原本調好的秒數（old），龍王的強弱才不會變 */
  round: 10, control: 1.5, inv: 3, old: { round: 5, control: 1.4 },
  bossControl: 0.4,                                  // 控場對 BOSS 的倍率
  every: 10,                                         // 「每 10 秒」發動的被動
  atkGap: 2, atkFree: 0.5,                          // 普通攻擊的間隔倍率（使用者 2026-12-27：基礎攻擊速度減少 50%，所以是 2 倍）、揮到幾成就可以走動或防禦
  castMagic: 0.7, castBurst: 1.1,                    // 魔法招式、魔法極限爆發的詠唱秒數
  /* 重擊和完整詠唱：倍率、秒數照小英雄迷宮原作。詠唱秒數會再乘上智力的詠唱時間倍率（上面的 cast） */
  heavyTime: 2, heavyMul: 2.5,       // 按住幾秒蓄滿、是連擊第三下的幾倍
  heavyShow: 0.25, heavyMove: 0.5,   // 按住幾秒後擺出蓄力姿勢（同時出現蓄力圈）；蓄力時的移動倍率
  heavyArea: 130, heavyPush: 360, heavyReach: 620,       // 近戰重擊：掃到自己周圍多遠、擊退的力道；遠程和魔法重擊：貫穿多遠
  chantTime: { 1: 2, 2: 4, 3: 6 }, chantLeast: 0.5,  // 小法術、中法術、終極法術要唸幾秒（會長訂的）；智力和加速合起來最多縮短到幾成
  chantMul: { 1: 1.5, 2: 2, 3: 3 },                  // 唸完時傷害、治療、護盾、持續效果的倍率
  chantArea: { 1: 1.5, 2: 1.75, 3: 2.5 },            // 唸完時範圍的倍率
  chantCd: 1.5, chantEnergy: -5,                     // 唸完的技能冷卻變幾倍；唸完的極限爆發放完後能量從多少開始
  breakCast: 0.1,                                    // 一次受到最大 HP 的幾成會被打斷詠唱
  regen: { every: 5, hp: 0.05, mp: 0.1, sit: 0.5 },           // 會員的自動恢復：每幾秒回最大 HP、最大 MP 的幾成（使用者 2026-12-27）；sit：坐著時間隔乘這個數（使用者 2026-12-28「坐下都可以縮短自然回HP/MP的時間50%」）；怪物和龍王沒有
  /* 回 MP（使用者 2026-12-27：回能量的技能都改成回 MP）。數字是 Claude 訂的，招式本身的倍率寫在 data/sr.js。
     精神值的幾成：fortune 轉禍為福每次受傷（每 fortuneGap 秒最多一次）、astro 占星師重擊、alchem 每瓶藥、echo 魔皇鬥氣；
     最大 MP 的幾成：beauty 補妝；自然回 MP 加快幾成、幾秒：thief 偷到回魔香、viking 每打倒一隻小怪 */
  mpBack: { fortune: 0.1, fortuneGap: 1, astro: 0.2, alchem: 0.4, echo: 0.4, beauty: 0.3, thief: { v: 1, t: 15 }, viking: { v: 0.5, t: 10 } },
  /* 主動招式的 MP 和冷卻（cost.js）。使用者 2026-12-28 訂的：power 威力每 100% 對 1 個目標、state 每個有利或不利狀態、minCd 冷卻最短幾秒，「復活、無敵、控制效果追加 MP，越強的技能冷卻時間要越長」。
     其他是 Claude 訂的：wide 打一片或給全隊算幾個目標；hp 補（或護盾）100% 最大 HP 算幾倍威力；ctl 控制（control 那幾種）、revive、invinc、deathless 各加多少；misc 解除狀態、恢復耐力或 MP 等；
     darts 飛鏢平均算幾枚；max 一招最多扣幾點（＝初始 MP 上限）；doom 死亡宣告、stop 時間暫停；cd 每 1 MP 冷卻幾秒 */
  cost: { power: 4, state: 2, minCd: 3, max: 20, wide: 2, hp: 2, ctl: 4, revive: 4, invinc: 6, deathless: 4, misc: 1, darts: 4, doom: 16, stop: 20, cd: 0.75,
    control: ["stun", "freeze", "sleep", "para", "charm", "confuse"] },
  /* 機械師的血紅戰甲（使用者 2026-12-29：「攻擊+50%、受傷減少50%持續20秒」）；秒數寫在 data/classes.js 的 armor（2 回合＝20 秒） */
  armor: { up: 0.5, dr: 0.5, cd: 40, mp: 4 },      // cd：從召喚那一刻起幾秒內不會再召喚（使用者 2026-12-29）；mp：沒有召喚時這一招少扣幾點（造成傷害、受到傷害兩個有利狀態）
  /* 科學發明家掉在地上的發明（數字是 Claude 訂的）：max 一個人最多幾件、near 到 far 掉在多遠、last 留幾秒、wait 落地後幾秒才能撿、pick 走多近算撿到、go 電腦隊友從多遠會去撿 */
  gear: { max: 6, near: 48, far: 100, last: 20, wait: 0.6, pick: 30, go: 260 },
  burstZoom: 0.3,                                  // 極限爆發時鏡頭拉近幾成（以施放的人為中心，之後歸位）
  burstHold: 1, burstGap: 2.2,                     // 爆發一次一個：全場停 1 秒，再等 2.2 秒才輪到下一個（小英雄迷宮的規則）
  energyMax: 10, energyHit: 0.05, energyHurt: 0.05, energyGap: 1, energySec: 0.1, // 極限爆發的能量（滿 10 是 100%）：造成傷害、受到傷害各 +0.5%，各自每秒最多一次；每秒自動回 1%（使用者 2026-12-27）
  cdMul: 0.5,                                        // 所有技能（職業的、自己寫的）的基礎冷卻倍率（使用者 2026-12-27 縮短 50%）；龍王的在 dragon.cd
  guardCut: 0.7, perfect: 0.2, guardMove: 0.4,       // 防禦減傷、完美防禦的秒數、防禦時的移動倍率
  counterMul: 0.5,                                   // 完美防禦後反擊：擋下傷害的幾成（最多是自己一下攻擊力）
  dodgeTime: 0.2,                                    // 翻滾後幾秒內閃過攻擊算完美閃避
  /* 屬性相剋：左邊剋右邊。會員打敵人時，剋制和被剋的倍率 */
  beats: { water: "fire", fire: "grass", grass: "earth", earth: "wind", wind: "water", light: "dark", dark: "light", thunder: "water", ice: "wind" },
  elUp: 1.3, elDown: 0.75,
  /* 耐力（只有自己操作的人會消耗，隊友不會）：跑步和防禦是每秒，其他是每次。用完要回到 staBack 才能再跑跳翻滾 */
  sta: 100, staBack: 20, staWait: 1.5, staRun: 4, staGuard: 5, staBlock: 10, staRoll: 18, staJump: 10, staHeavy: 20,
  staMax: (s) => CFG.sta + Math.max(0, s.vit - 5) * CFG.staVit, staVit: 1, // 耐力條最大值：耐力 5 是 sta，每多 1 點加 staVit（99 點是 194）
  staGain: (s) => 12 * (1 + 0.005 * s.spd) * CFG.staMax(s) / CFG.sta, // 每秒回復：跟著耐力條最大值一起變快，點多少耐力補滿的時間都一樣（使用者 2026-12-27）
  tiredMove: 0.6,                                    // 沒力時的移動倍率
  rollCd: 0.9, rollTime: 0.38, rollDist: 118, rollSafe: 0.32,
  jumpV: 330, gravity: 900, jumpLow: 0.5,   // 一般跳躍的高度倍率（太空人不套用），停在空中的時間不變
  manSize: 2, manSizeDk: 1, foeSizeDk: 0.5, // 場上會員小人的大小（1 是原圖 96 格）；只影響畫面，射程和判定不變。manSizeDk 是打龍王的場地（使用者 2026-12-27：龍王戰的玩家角色縮小 50%）；foeSizeDk 是龍王戰的小怪（使用者 2026-12-28：「龍王戰的小怪也縮小50%」），龍王不縮
  fieldSize: 0.7, // 龍王以外的場地（竹林、森林、練功場）：會員、召喚獸、小怪、BOSS、木樁全部再乘這個（使用者 2026-12-28：「所有角色(包含小怪)在森林和訓練道場的尺寸都縮小30%」）；龍王場地不乘
  /* 急救倒下的隊友（小英雄迷宮的緊急救援 RS）：讀條幾秒、救起來剩幾成 HP、虛弱幾秒、虛弱時傷害治療速度少幾成（受傷多幾成）、
     多近才能救、走動多少就中斷、電腦隊友身邊多遠沒有敵人才會去救（決定要去時、已經在路上時；場地比迷宮小，所以比迷宮的 100 近）。技能復活不會虛弱 */
  rescue: { t: 5, hp: 0.1, weak: 30, cut: 0.3, r: 62, move: 10, safe: [40, 15] },
  mend: 5,                                           // 練功場的木樁剩 1 HP 後，無敵修復幾秒才補滿
  tough: 0.22, downTime: 3, downMul: 1.5,            // BOSS：累積受到幾成 HP 傷害會倒地、倒地秒數、倒地時傷害倍率

  /* ---- 浮空（air.js），數值照小英雄迷宮。敵人的三個數字依序是 BOSS、菁英、小怪；沒註明的是秒數 ---- */
  air: {
    stay: [5.6, 4.6, 3.5], rest: [6, 5, 4], height: [54, 42, 32], phase: [0.72, 0.32], wind: 1.25, // 升空多久、落地後隔多久再升空、多高、BOSS 剩幾成 HP 升空、空中法術的預告
    weak: 1.5, shots: ["archer", "sheriff"], need: 10, stun: 2,       // 弓箭、槍砲、雷傷對空的倍率；累積幾下擊落、擊落暈多久
    rise: 160, top: 56, fly: 5, flyCd: 20, flySta: 20, flyDrain: 8,   // 會員飛行：每秒升多高、多高、飛多久、冷卻、起飛和每秒花多少耐力
    high: 60, j2: 0.62, j2Sta: 15,                                    // 二段跳
    galeCd: 8, galeAhead: 63, galeR: 84, gale: 2, galeUp: 1.3, lift: 34, // 天狗風：冷卻、放在前面多遠、半徑、吹上天多久、這時受到傷害的倍率、多高
    spring: 10, grav: 3, dive: 126,                                   // 機關彈簧、無重力漂浮、俯衝斬的半徑
  },
  stop: { t: 10, cd: 120, boss: 0.15 },                 // 時間暫停：幾秒、冷卻、BOSS 被打掉幾成 HP 就掙脫（迷宮）
  bleed: [0.015, 0.003, 20],                           // 出血每次受傷多扣最大 HP 的幾成（BOSS）、最多幾次（迷宮）

  /* ---- 專屬玩法（sig.js、data/sig.js）；沒註明的是秒數，機率寫 0～1。有「迷宮」的照小英雄迷宮原作 ---- */
  loot: { boss: 0.1, t: 20, max: 3 }, // 神偷身上最多幾個偷來的；BOSS 沒有有利狀態時，偷走幾成攻擊力、幾秒（使用者 2026-12-27 選的）
  /* 投擲武器：普通攻擊把手上的武器丟出去（使用者 2026-12-29）。spin 每秒轉幾弧度、up 拋多高、aim 落在滑鼠點的地方、
     boom [爆炸半徑, 旁邊的敵人受到幾成傷害]（很多人同場的活動只有畫面，旁邊不扣血）、pop 落地的樣子 */
  toss: {
    bomber: { spin: 9, up: 34, aim: 1, boom: [60, 0.5], pop: "bomb" }, alchem: { spin: 11, up: 30, aim: 1, pop: "flask" },
    dartman: { spin: 24 }, dancer: { spin: 20 },
  },
  shiki: { heal: 1.5, hit: 3 }, // 朱雀補血、青龍追擊：每位隊友幾秒最多一次。幻境迷宮是 1.5、1；青龍在官網放寬到 3 秒，因為官網陰陽師要壓強度（使用者 2026-12-27）
  basic: { onmyo: 0.3 }, // 普通攻擊的倍率。陰陽師是全能型，每秒傷害壓到純輸出職業的一半左右（使用者 2026-12-27）
  sig: {
    rest: 8,                                         // 打木樁：停手幾秒算打完一場
    skyFirst: 8, skyEvery: 30, skyLast: 12, nightUp: 0.3, // 入夜、下雨：開戰後第幾秒開始、多久一次、每次多久；夜裡傷害和速度加成（迷宮）
    fourthCd: 3, ambush: 2, float: 1.7, blink: 5, lock: 430,  // 第 4 斬、暗殺倍率、飄浮時間倍率、瞬移、鎖定最遠距離
    suck: 0.2, backR: 150, backCd: 0.8,              // 吸血鬼吸血、武士反擊（多近、隔幾秒）（迷宮）
    lift: 5, toss: 880, bell: 160, tree: 10,         // 舉起、丟出的速度、金鐘震波半徑、小樹（迷宮）
    holy: 0.4, lull: 0.75, lullTime: 10, charm: 20, sing: 0.4, singTime: 3, freeze: 0.4, shot: 10, // 重擊效果和鳴槍（迷宮）
    cake: 5, cakeP: 0.4, flame: 3, flameMul: 0.3, paper: 0.4, zone: 30, zoneR: 200, charmR: 210,   // 蛋糕、火地板、草稿、陣法、詠唱緩速範圍
    weak: 0.2, weakTime: 10, item: 12, craft: 0.3, cookFree: 0.5, cook: 8, dish: 0.15, seen: 2,    // 弱點、藥瓶、鐵匠、主廚、敵人被看穿時停幾秒
    spear: [170, 170, 330], spearReach: 20,           // 守衛的長槍：普通攻擊三下各把小型怪擊退多遠（約三分之一是像素）、比別的近戰多刺多遠
  },

  /* ---- 後來加的 13 位職業的專屬玩法（sig2.js），全部照小英雄迷宮；na 是普通攻擊的幾倍，r 是距離或半徑（迷宮 1 格＝42），沒註明的是秒數 ---- */
  sig2: {
    ghost: { p: 0.3, t: 8, max: 4, every: 1, na: 0.35, r: 168 },            // 死靈法師：打倒小怪變成亡魂的機率、陪多久、最多幾隻、多久打一下
    cover: { every: 5, na: 1.2, r: 336 },                                   // 神槍手：掩護射擊
    wind: { cd: 12, t: 6, mv: 1.2, cut: 0.6 },                              // 風術士：順風的移動速度、受到遠程攻擊的倍率
    bunny: { cd: 10, t: 5, boss: 1, r: 210 }, doll: { cd: 12, t: 6, boss: 1, r: 210 }, hack: { cd: 8, t: 8, boss: 1, r: 320 }, // 魔術師、操偶師、駭客
    spin: { cd: 8, wait: 30, n: 3, gap: 0.22, na: 1.2, r: 84 },             // 大刀勇士：開打幾秒後才有
    anchor: { cd: 8, na: 1.3, r: 252, at: 50, t: 0.8 },            // 海盜船長：拉到前面多遠、暈多久、打倒小怪回 MP 加快（mpBack.viking；迷宮是幻境幣）
    bomb: { cd: 6, ahead: 42, t: 3, na: 2.5, r: 126 },                      // 炸彈客
    box: { cd: 8, ahead: 42, na: 1.6, punch: 67, kb: 253, r: 84, stun: 1.5, inv: 1.5 }, // 小丑：彈簧拳、彩帶、氣球
    car: { every: 3, v: 0.03 },                                             // 發明家的小車
    ward: { cd: 10, t: 6, r: 105, cut: 0.5 },                               // 巫女的結界符
    boon: { atk: 0.3, dr: 0.3, strong: 1.6, sh: [1.2, 2.1] },               // 隨機強化：攻擊、減傷、強效倍率、護盾（治療威力的幾倍）
    dart: { max: 7, regen: 2.5, pick: 4, ev: 0.6, evT: 3, hit: 0.7, ric: 0.35, ricR: 170, sky: 3, skyHit: 0.8, wet: 2, cond: 0.2, condR: 340, haste: 1.2, cd: 5, len: 330, sp: 560, na: 1.2, r: 34, take: 26 }, // 飛鏢客
  },

  /* ---- 煉丹小藥童的草藥（會長訂的數值；near 爆炸半徑、go 隊友會走多遠去採是另外訂的）---- */
  /* 戰場光球（使用者 2026-12-27）：every 每幾秒各降落一顆、last 落地後留幾秒；hp、mp、sta 是會員恢復最大值的幾成；
     龍王吃：dr 減傷、cd 剩餘冷卻乘以多少、haste 移動和攻擊速度加多少，time 秒。以下是 Claude 訂的：fall 降落秒數、r 多近算吃到、go 電腦會去吃的距離、need 電腦隊友低於幾成才去 */
  drop: { every: 30, last: 10, hp: 0.25, mp: 0.5, sta: 0.5, dr: 0.25, cd: 0.5, haste: 0.5, time: 10, fall: 1, r: 30, go: 360, need: { hp: 0.7, mp: 0.5, sta: 0 } },
  herb: { heal: 0.5, mana: 0.5, weak: 0.2, weakTime: 10, wind: 0.2, bomb: 0.2, bombBoss: 0.05, bombMax: 3, fuse: 5, near: 110, go: 360 },

  /* ---- 敵人隨等級變強 ---- */
  foeHp:  (lv) => 1.15 + 0.09 * (lv - 5),             // 最低 LV.5（會員起始等級）；LV.5 還沒配點也打得過
  foeAtk: (lv) => 1.35 + 0.044 * (lv - 5),
  foeDef: (lv) => Math.min(0.3, 0.0025 * (lv - 4)),  // 敵人的減傷；下面是迴避率
  foeEvade: (lv) => Math.min(0.15, 0.02 + 0.001 * (lv - 4)),
  bossHp: 3.6,                                       // BOSS 血量倍率

  /* ---- 組隊時怪物變強，讓坦克和治療有事做；一個人練習時全部不生效 ---- */
  team: {
    atk: 0.25, hp: 0.9,                              // 每多一位隊友，敵人攻擊力、HP 增加幾成
    pick: 0.8, melee: 60,                            // 選目標：有坦克就八成直接打坦克（迷宮是六成），不然打最近的（近戰當作近 60）
    tankIn: 0.5, tankHp: 1.3,                        // 坦克職業受到的傷害、最大 HP 的倍率
    cover: 0.3, coverAt: 0.5, coverMin: 0.35,        // 隊友 HP 低於五成，坦克代擋三成；坦克自己低於 35% 就不擋（迷宮）
    wall: 0.5, wallR: 150,                           // 坦克舉盾時，身邊多遠以內的隊友被重擊和衝擊打到只受幾成（參考迷宮雅典娜的神盾陣地）
    smash: 6, smashTank: 0.6, smashWind: 1.8, smashR: 52,  // 重擊點名：傷害倍率、坦克再打幾折、預告秒數、範圍
    raid: 2.6, raidWind: 2.2,                        // 全隊衝擊：傷害倍率（躲不掉，防禦和護盾有用）、預告秒數
    duo: 0.7,                                        // 只有兩個人時，重擊和衝擊再打幾折
    first: 6, every: 7, eliteEvery: 11,              // 開打後第幾秒開始、頭目和菁英隔幾秒放一次
    eliteHp: 2.6, eliteAtk: 1.25,                    // 菁英的 HP、攻擊力倍率
    rage: 0.5, shield: 0.3, swift: 1.3, regen: 0.006, split: 0.4,  // 菁英能力（迷宮）：狂暴、護盾、迅捷、每秒再生、分裂後的 HP
    healAt: 0.75, guard: 0.4,                        // 隊友：治療職業在誰低於幾成時補血；不是坦克的人遇到重擊和衝擊會舉盾的機率
  },

  /* ---- 八隻龍王（dragon.js）；cd 和次序照迷宮，沒註明的是秒數 ---- */
  dragon: {
    cd: { roar: 17, breath: 7, claw: 2.6, tail: 5, homing: 11, grab: 18, flight: 34, ripple: 10, dash: 10 }, rest: 1.2, // 每招多久能再用、兩招之間停多久
    /* 龍王是副本裡最強的敵人（使用者 2026-12-27）：HP、攻擊力都要高於九尾空貓怪和絞殺巨木靈；一個人挑戰、組隊各一組倍率 */
    soloHp: 1.03, soloAtk: 1.05, teamHp: 1.2, teamAtk: 1.4,
    more: { dk_dark: 1.18, dk_star: 1.15, dk_thunder: 1.08, dk_light: 1.06 }, // 招式比較好躲的幾隻再加強
    lock: 0.25,                                      // 玩家用滑鼠操作時，扇形和衝撞蓄力中會跟著滑鼠轉，命中前幾秒定住（Claude 訂的）
    part: 0.12, energy: 0.16,                        // 部位的血量是龍王的幾成；能量每秒漲多少（滿 10 放招牌技，被打也會漲）
    away: 5, hold: 8, hold1: 4, free: [8, 12, 16, 20], // 飛天消失、抓住多久（一個人時）、掙脫要打幾下（一到四人）
    shield: 0.12, cast: 2.3, hole: 7, lost: 10, lost1: 4, // 結界是最大 HP 的幾成、日輪神罰倍率、漩渦多久、被吸走多久（一個人時）
    /* 玩家操作龍王，1 對 4（倒下的人不會自己站起來，要靠隊友復活）。hp、atk、mv、cd 是龍王的 HP、攻擊力、移動速度、冷卻倍率，rest 兩招之間停多久；
       tankIn 坦克受到的傷害、cover 坦克代擋幾成、bare 沒帶坦克的隊伍受到的傷害、taunt 嘲諷龍王的時間倍率；late 第幾秒起雙方傷害慢慢提高；crowd 一隻龍王對付超過 4 人時，多的每一位算幾人份 */
    play: { hp: 1.3, atk: 1.45, mv: 1.7, rest: 0.25, cd: 0.8, tankIn: 0.75, cover: 0.15, bare: 0.6, taunt: 0.5, late: 120, crowd: 1.35 },
  },

  /* ---- 會員自創招式：沒寫清楚時用的預設值與上限 ---- */
  art: {
    active: { mult: 2.4, area: 1.5, mp: 3, cd: 8 },
    active2: { mult: 2.8, area: 1.8, mp: 4, cd: 12 },
    burst: { mult: 6, area: 5 },
    maxMult: 6, maxBurst: 12, maxHits: 10, maxHeal: 1, maxBuff: 30, maxControl: 5, maxInv: 6,
    minCd: 2, maxCd: 90, maxMp: 99, maxChance: 1,
  },
};
/* 最低等級；敵人、木樁也從這級開始 */
export const MIN_LV = 5;
/* 起始（LV.5，還沒配點）的基本能力（成長系統還沒讀到時使用） */
export const BASE = { lv: MIN_LV, hp: 100, mp: 20, str: 5, int: 5, dex: 5, mnd: 5, vit: 5, spd: 5 };

/* 閃避判定用的高度：一般跳躍畫面上只跳一半高，能不能閃過仍照原本的高度算 */
export const hopZ = (u) => (u.low ? u.z / CFG.jumpLow : u.z);
