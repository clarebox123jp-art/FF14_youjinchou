/* 技能教學：照玩家「現在真的裝上的四招」一步一步教怎麼按、什麼時候用；練功場和幻想副本挑戰共用，面板在 lesson.js。
   做法照小英雄幻境迷宮的「試玩訓練」（muzha-test/courses.js）：普攻、重擊、天賦、專屬玩法、兩個主動、爆發，真的做到才過關。
   ‧ 迷宮是每位英雄寫死一份課程；這裡的招式可以混搭，所以步驟由招式的動作清單（ops）產生，種類見 TYPES
   ‧ 專屬玩法跟著職業走，51 種各一段，見 SIGS；需要某種招式才會發動、但沒裝上時，只說明不要求操作
     const T = createTeach(舞台元素, { onEnd })
       T.ask({ unit, onStart, onChange, onLater })  先列出四招讓玩家確認；onChange 是「換職業和招式」
       T.buddy(unit)                                      陪練隊友的名字（上場順序：玩家、隊友）
       T.start(b)、T.on(t, d)、T.tick()、T.stop()、T.live 同 lesson.js；地圖固定用 dojo，敵人由這裡放，要先下載 TEACH_FOES */
import { cdUse, mpFull, mpRate, mpUse, weaken } from "./cost.js";
import { describe } from "./read.js";
import { CFG, SLOTS, MEN, chantText } from "./party.js";
import { fromText, skillIcon, sigBox, sigOf, classIcon } from "./class.js";
import { CLASSES } from "./data/classes.js";
import { createLesson } from "./lesson.js";
import { how } from "./keyname.js";

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
export const KIND = { melee: "近戰物理", ranged: "遠程物理", magic: "魔法" }, SN = { passive: "被動", active1: "主動", active2: "主動", burst: "極限爆發" };
export const TEACH_FOES = ["dummy", "goblin", "slime", "fairy"];

/* ---------- 招式的種類 ---------- */
/* 動作清單攤平：抽籤（Z）、定時攻擊（P）裡面的也算 */
const flat = (ops) => ops.flatMap((x) => (x[0] === "Z" ? x[1].flatMap((z) => flat(z.slice(1))) : x[0] === "P" ? [x, ...flat(x[1])] : [x]));
const any = (a, f) => flat(a.ops).some(([k, v, o]) => f(k, v, o || {})), has = (a, ks, f = () => true) => any(a, (k, v, o) => ks.includes(k) && f(v, o));
const stOf = (v, o) => [Array.isArray(v) ? v : null, o.st].filter(Boolean).flatMap((s) => (Array.isArray(s[0]) ? s.map((x) => x[0]) : [s[0]]));
const HOLD = ["fear", "stun", "freeze", "sleep", "para", "charm", "confuse", "root", "magic", "blind", "slow"], HURT = ["venom", "burn", "poison", "bleed"], SOFT = ["mute", "crack", "seal", "weak", "vuln", "nobuff", "noheal"], GUARD = ["nio", "solid", "overload", "aegis", "hide", "float", "dr", "invinc", "evade", "deathless", "thorn", "pure"];
const gives = (a, L) => any(a, (k, v, o) => k !== "B" && stOf(v, o).some((s) => L.includes(s)));
/* [種類, 判斷, 什麼時候用] 依重要順序 */
export const TYPES = [
  ["新發明", (a) => has(a, ["invent"]), "先按一次做出 3 件新發明，之後每按一次就用掉 1 件，會自動挑現在最需要的。用完再做。"],
  ["模仿", (a) => !!a.mimic, "用滑鼠指著隊友再放，就學他的招式；沒有指就學隊友最近放過的。"],
  ["時間倒轉", (a) => has(a, ["rewind"]), "剛受了重傷或有人倒下時用，一場只有一次。"],
  ["許願", (a) => has(a, ["wish"]), "會自動許最需要的願望，10 秒後實現。這段時間不要讓隊友倒下，效果會加倍。"],
  ["時間暫停", (a) => has(a, "J"), "敵人準備放大招，或想一口氣輸出時用。停住的時候只有你能動，走到敵人背後慢慢打。"],
  ["舉起來丟", (a) => has(a, "L"), "先走近小怪再放，舉起來以後按普通攻擊，往牆壁或敵人堆裡丟。"],
  ["浮空", (a) => has(a, "F"), "敵人分散在四周時用，牠們會飄起來，再撞在一起。"],
  ["飄浮", (a) => has(a, "B", (v) => v === "float"), "想越過障礙物，或被近戰敵人包圍時用，也可以指著隊友放。"],
  ["隱身", (a) => has(a, "B", (v) => v === "hide"), "被追著打時用，敵人會找不到你。一出手就現形。"],
  ["復活", (a) => has(a, ["R", "raise", "grudge"]) || has(a, "H", (v, o) => o.rev), "隊友倒下時用，能把他救起來。"],
  ["治療", (a) => has(a, "H") || has(a, "B", (v) => v === "regen"), "看左上角的血條，有人剩一半以下就用。會自動選該補的人；用滑鼠指著隊友再放，就補那一位。"],
  ["護盾", (a) => has(a, ["S", "hard", "wall"]), "敵人放大招前先開，護盾會先替血條擋傷害。"],
  ["飛鏢", (a) => has(a, "X"), "先看頭上的星星，知道手上有幾枚星鏢；敵人聚在一起時最划算。"],
  ["召喚", (a) => has(a, "V") || has(a, "P", (v, o) => o.pet) || has(a, "B", (v) => v === "suzaku" || v === "seiryu"), "開打先叫出來，牠在場的時間越長越划算。"],
  ["嘲諷", (a) => has(a, "T"), "敵人追著隊友打時用，把牠們引到自己身上，再舉盾防禦。"],
  ["控場", (a) => gives(a, HOLD), "敵人準備出招時用，讓牠停下來。BOSS 被控場的時間比較短。"],
  ["範圍傷害", (a) => has(a, ["a", "G", "F", "grudge"]) || has(a, ["hpcut"], (v, o) => o.all) || has(a, "x", (v, o) => o.n > 1), "敵人聚在一起時用，最好先讓牠們靠過來。"],
  ["傷害", (a) => has(a, ["h", "x", "P", "I", "L", "hpcut", "bomb", "reap", "lesson", "accuse"]), "用滑鼠指著想打的敵人再放；沒用滑鼠時打最近的。"],
  ["死亡宣告", (a) => has(a, "W"), "倒數結束才生效，對 HP 最多的敵人最划算。"],
  ["持續傷害", (a) => gives(a, HURT), "會慢慢扣血，早點放就多扣一點。"],
  ["弱化敵人", (a) => gives(a, SOFT) || has(a, ["E", "crack", "worsen", "gaze", "cage", "nab"]), "先放這招，再接傷害高的招式。"],
  ["防護", (a) => has(a, "B", (v) => GUARD.includes(v)), "快要被打到，或 BOSS 放大招前用。"],
  ["強化", (a) => has(a, "B", (v) => !GUARD.includes(v) && !["regen", "suzaku", "seiryu"].includes(v)) || has(a, ["U", "A", "mate", "act", "tint", "extend", "save1"]), "開打時先放，再接傷害高的招式。"],
  ["解除異常", (a) => has(a, "C"), "自己或隊友中毒、被控場時用，會一起解掉。"],
  ["回復資源", (a) => has(a, "MQO"), "MP 或耐力快用完、或全隊的招式都在冷卻時用。"],
  ["種草藥", (a) => has(a, "Y"), "草藥要走過去採，先看清楚位置再放。"],
];
export const typesOf = (a) => (a.p ? [["被動", null, "不用按，一直有效。"]] : TYPES.filter(([, f]) => f(a)));

/* 上場的四招。tags：連種類一起列 */
/* MP 上限不夠付的強招：照打折後的效果寫，並標出剩幾成、上限到多少才完整 */
const rated = (u, a, k) => { const r = k.startsWith("active") && !a.p ? mpRate(a, u.d.mp) : 1; return r < 1 ? { text: describe({ ...a, ops: weaken(a.ops, r) }, k), tag: `MP 上限不足，效果剩 ${Math.round(r * 100)}%（上限 ${mpFull(a)} 以上是完整效果）` } : { text: a.text, tag: "" }; };
export const artList = (u, tags) => el("ul", "bt-arts", ...SLOTS.map((k) => { const a = u.arts[k], li = el("li", k, el("i", "", SN[k])), t = el("div", "", skillIcon(a), el("b", "", a.n), ...(a.by !== "class" ? [el("em", a.by, a.by === "own" ? "自創" : "套用")] : [])); if (a.p) t.append(el("small", "", "自動生效")); else if (k.startsWith("active")) t.append(el("small", "", `MP ${mpUse(a, u.d.mp)}，冷卻 ${+cdUse(a.cd, u.d).toFixed(1)} 秒`)); if (a.chant) t.append(el("small", "bt-ch", chantText(a, u.d))); if (tags && k !== "passive") t.append(el("small", "bt-ty", typesOf(a).slice(0, 3).map((x) => x[0]).join("、"))); const R = rated(u, a, k); if (R.tag) t.append(el("small", "bt-less", R.tag)); t.append(el("p", "", R.text || "沒有額外效果")); if (a.by === "move") t.append(el("p", "bt-from", fromText(a))); li.append(t); return li; }));

/* ---------- 專屬玩法 ---------- */
/* text 出現這段浮字就過關（或自己寫 on）；foe 放哪些敵人；go 開始時、tick 每格；need 次數；tries 機率型的，重擊幾次還沒中也過關；
   if 要裝上這種招式才會發動，沒裝就只說明，lack 是缺的招式；late 排在四招後面教；stay 做到後等玩家看完；x 補充怎麼做 */
const skill = (f) => (u) => SLOTS.slice(1).some((s) => !u.arts[s].p && f(u.arts[s])), heavyHit = (b) => (t, d) => t === "hit" && d.src === b.me && d.o.heavy;
const cool = (b, k) => { const s = b.me.sg; if (s?.[k] > b.time + 1.5) s[k] = b.time + 1.5; };
const SIGS = {
  sword: { key: "atk", text: /第 4 斬/, x: "連按三下普通攻擊，看到「再按！」馬上補第四下。" },
  /* 武士被打就自動反擊，練習時只看翻滾 */
  samurai: { key: "guard roll", foe: ["goblin"], text: /^⚔️ 完美閃避/, x: "站在哥布林旁邊按住防禦，看到「⚡ 閃！」馬上翻滾。" },
  monk: { late: 1, foe: ["goblin", "goblin", "goblin", "goblin"], if: (u) => SLOTS.some((s) => u.arts[s].ops.some((t) => t[0] === "bell")), lack: "金鐘罩", tick: (b) => { b.me.mp = b.me.mm; b.me.bellT = Math.min(b.me.bellT || 0, b.time + .5); }, text: /金鐘震波/, x: "站在哥布林中間讓牠們打，不用按，響滿 5 聲就會震開。" },
  strong: { key: "heavy", foe: ["goblin", "goblin"], text: /撞牆|摔落/, x: "走到哥布林旁邊放重擊把牠舉起來，再重擊一次丟出去。" },
  paladin: { key: "guard move", foe: ["slime"], text: /舉盾推進/, x: "走到史萊姆旁邊，按住防禦，再往牠的方向走。" },
  guard: { key: "guard move", foe: ["slime"], text: /舉盾推進/, x: "先用普通攻擊刺牠看看擊退，再按住防禦往牠的方向走。" },
  vamp: { key: "atk", go: (b) => { b.sky = 1; }, off: (b) => { b.sky = 0; }, need: 3, on: (b) => (t, d) => t === "hit" && d.src === b.me && b.night, x: "現在讓你一直是夜裡，打 3 下看看傷害。" },
  tmage: { key: "atk", foe: ["dummy", "dummy"], go: (b) => { b.sky = 1; }, off: (b) => { b.sky = 0; }, text: /雨水導電/, x: "現在讓你一直是雨天，打其中一個木樁，旁邊的也會被電到。" },
  thief: { key: "heavy", text: /偷到/, x: "走到木樁旁邊放一次重擊。" },
  assn: { late: 1, if: skill((a) => has(a, "B", (v) => v === "ambush")), lack: "隱身療傷", text: /暗殺！/, x: "先放隱身療傷，再打木樁。" },
  smith: { late: 1, if: skill((a) => has(a, "B", (v) => v === "atkup" || v === "dr")), lack: "加攻擊或減傷", art: (a) => has(a, "B", (v) => v === "atkup" || v === "dr"), x: "放一次強化的招式。30% 是機率，沒中也算過關。" },
  chef: { late: 1, if: skill((a) => has(a, "H")), lack: "補血", text: /極品料理/, x: "放補血的招式，再照頭上的圖示按三下。" },
  mortal: { x: "放招之前看一下 MP：用別人的招式會少花 1 點。" },
  alchboy: { key: "move", if: (u) => u.arts.passive.ops.some((t) => t[0] === "herbs"), lack: "會長草藥的被動", go: (b) => { b.herbs = []; b.run(b.me, [["Y", 3]], { quiet: 1 }); }, tick: (b) => { if (!b.herbs.some((h) => h.k !== "bomb")) b.run(b.me, [["Y", 3]], { quiet: 1 }); }, text: /採到/, x: "幫你長出三株了，走過去碰到就採。" },
  archer: { key: "atk", go: (b) => { b.me.lock = null; }, text: /^鎖定$/, x: "對木樁射一箭，準星會出現在牠頭上。" },
  mech: { key: "guard", foe: ["fairy"], text: /反彈！/, x: "跟小妖精保持距離，按住防禦等牠射過來。" },
  bard: { key: "heavy", again: 1, text: /搖籃曲/, x: "站在木樁附近放一次重擊。" },
  dancer: { key: "heavy", again: 1, foe: ["goblin", "goblin"], text: /被魅惑了/, x: "靠近哥布林放重擊，牠會轉過去打自己人。" },
  sheriff: { stay: 1, begin: 1, text: /警示鳴槍|沒嚇到/, x: "剛剛幫你重新開場，看木樁頭上的字。" },
  priest: { key: "atk", if: (u) => u.arts.passive.ops.some((t) => t[0] === "lowHeal"), lack: "聖癒", hurt: 1, on: () => (t, d) => t === "orb" && d.col === "#fff6b0", x: "一直普攻，隊友受傷了，光球會飛去幫他補血。" },
  lmage: { key: "heavy", tries: 3, hurt: 1, text: /聖光/, x: "放重擊試試，40% 是機率，最多試 3 次。" },
  alchem: { key: "move", go: (b) => { b.items = [{ x: b.me.x + 110, y: b.me.y, t0: b.time }, { x: b.me.x - 110, y: b.me.y, t0: b.time }]; }, text: /吃掉藥瓶/, x: "你旁邊放了兩瓶，走過去就會吃掉。" },
  wood: { x: "這個要倒下才會發生，練習時不會倒，記得就好。" },
  astro: { key: "heavy", tick: (b) => { b.me.mp = Math.min(b.me.mp, b.me.mm * .8); }, text: /🔮 MP \+/, x: "放一次重擊，看誰的 MP 增加。" },
  pastry: { key: "heavy", foe: ["goblin", "goblin"], text: /蛋糕出爐/, x: "朝哥布林放重擊，看牠們會不會跑去吃蛋糕。" },
  beauty: { stay: 1, hurt: 1, go: (b) => { b.fresh(); b.finish(); }, text: /補妝完成/, x: "剛剛幫你結束了一場戰鬥，看受傷的隊友補了多少血。" },
  idol: { key: "heavy", foe: ["goblin", "goblin"], text: /大家一起唱/, x: "哥布林準備打人時放重擊，牠們可能會停下來跟著唱。" },
  strat: { stay: 1, begin: 1, text: /軍師佈陣/, x: "剛剛幫你重新開場，藍色圈圈就是陣法。" },
  fmage: { key: "heavy", on: (b) => (t) => t === "tick" && b.flames.length > 0, x: "對木樁放一次重擊，看地上燒起來。" },
  image: { key: "heavy", tries: 3, text: /冰凍！/, x: "用重擊打木樁，40% 是機率，最多試 3 次。" },
  dmage: { late: 1, if: skill((a) => has(a, "W")), lack: "死亡宣告", art: (a) => has(a, "W"), x: "對木樁放一次死亡宣告，看頭上的倒數。" },
  onmyo: { late: 1, foe: ["goblin", "goblin"], if: skill((a) => has(a, "B", (v) => v === "suzaku" || v === "seiryu")), lack: "朱雀或青龍", text: /式神代擋/, x: "先召喚，再站著讓哥布林打打看。" },
  timemage: { key: "jump jump", text: /秒後回來/, x: "先跳起來，在空中馬上再按一次跳。" },
  scholar: { foe: ["dummy"], stay: 1, react: 1, text: /傷害 \+/, x: "幫你在木樁身上放了水和火，看反應發生後你頭上的字。" },
  mgirl: { late: 1, if: skill((a) => a.chant), lack: "可以詠唱", foe: ["goblin"], on: () => (t) => t === "chantDone", x: "按住招式鍵唸完，被哥布林打到也不會斷。" },
  manga: { key: "move", go: (b) => { b.papers = [{ x: b.me.x + 110, y: b.me.y }, { x: b.me.x - 110, y: b.me.y }]; }, text: /撿回草稿/, x: "你旁邊有兩張草稿，走過去撿。" },
  detect: { stay: 1, begin: 1, text: /看出弱點/, x: "剛剛幫你重新開場，頭上有 🔍 的就是弱點。" },
  astron: { key: "jump move", air: 1, x: "跳起來，在空中往旁邊飄。" },
  /* 後來加的 13 位：重擊的冷卻在練習時很快好（cool）；迴旋斬當作已經打滿 30 秒 */
  blade: { key: "heavy", foe: ["dummy", "dummy"], tick: (b) => { b.me.bladeT = b.time - 60; cool(b, "spin"); }, text: /大刀迴旋斬/, x: "現在當作已經打了 30 秒，走到木樁中間放重擊。" },
  viking: { key: "heavy", foe: ["goblin", "goblin"], tick: (b) => cool(b, "anchor"), text: /船錨/, x: "跟哥布林保持距離再放重擊，把遠的那隻拉過來。" },
  puppet: { key: "heavy", foe: ["goblin", "goblin"], tick: (b) => cool(b, "doll"), text: /被操控了/, x: "靠近哥布林放重擊，看牠去打另一隻。" },
  gunner: { key: "atk", tick: (b) => { b.me.coverT = Math.min(b.me.coverT || 0, b.time + 2); }, text: /掩護射擊/, x: "打一下木樁開始戰鬥，等幾秒就會自動補一槍。" },
  bomber: { key: "heavy", tick: (b) => cool(b, "bomb"), on: (b) => (t, d) => t === "hit" && d.src === b.me && d.o.skill && d.o.kb === 90 && d.o.el === "fire" && !d.o.slot, x: "走到木樁旁邊放重擊，等炸彈倒數完。" },
  dartman: { key: "heavy", tick: (b) => { cool(b, "boom"); if (b.me.darts < 1) b.me.darts = 1; }, text: /回力星鏢/, x: "對木樁放一次重擊，站著等星鏢飛回來。" },
  miko: { key: "heavy", tick: (b) => cool(b, "ward"), text: /結界符/, x: "站到隊友旁邊放一次重擊，粉紅色的圈就是結界。" },
  inventor: { stay: 1, begin: 1, hurt: 1, text: /發明小車出動/, x: "剛剛幫你重新開場，小車會跑去找受傷的隊友。" },
  necro: { need: 3, foe: ["dummy", "dummy"], tick: (b) => { const m = b.me; if (!b.ghosts.length) for (const x of [-40, 40]) b.ghosts.push({ u: m, x: m.x + x, y: m.y, t0: b.time, next: b.time + 1, end: b.time + 8 }); }, on: (b) => (t, d) => t === "hit" && d.src === b.me && d.o.kb === 10 && d.o.el === "dark", x: "練習時敵人不會倒，先借你兩隻亡魂，看牠們自己去攻擊。實戰時要打倒小怪才會出現。" },
  windmage: { key: "heavy", tick: (b) => cool(b, "wind"), text: /順風！/, x: "放一次重擊，再走走看，速度變快了。" },
  magician: { key: "heavy", foe: ["goblin", "goblin"], tick: (b) => cool(b, "bunny"), text: /大變活人/, x: "靠近哥布林放重擊，牠會長出兔耳朵。" },
  hacker: { key: "heavy", foe: ["goblin", "goblin"], tick: (b) => cool(b, "hack"), text: /駭入！/, x: "靠近哥布林放重擊，看牠去打另一隻。" },
  clown: { key: "heavy", foe: ["goblin", "goblin"], tick: (b) => cool(b, "box"), text: /彈簧拳|彩帶|氣球/, x: "走到哥布林旁邊放重擊，多試幾次，看看三種驚喜。" },
};

/* ---------- 被動 ----------
   真的發動一次就過關。[有這些被動, 怎麼做, { key 按鍵, foe 敵人, ev 事件名（沒寫就是被動自己的代號，見 engine.js 的 tell）, on 自己判定, need 次數, go／tick 準備狀況 }]
   一招裡有好幾種被動時用排在最前面的那一列，其他種先發動也算；表裡沒有的（倒下才發動、復活之類）只能說明 */
const HITME = "站在哥布林旁邊讓牠打，先不要防禦。", weakMate = (b, m) => { if (m.alive && m.hp > m.mh * .6) m.hp = Math.round(m.mh * .3); };
const foesIn = (b) => b.units.filter((e) => e.side === "e" && e.alive), timed = (k) => [[k], "靠近木樁等幾秒，時間到就會自己發動。", { ev: k + "@", tick: weakMate }];
const byMe = (b) => (t, d) => t === "hit" && d.src === b.me && !d.o.dot, onMe = (b) => (t, d) => t === "hit" && d.u === b.me && !!d.src;
const PROC = [
  [["lowHeal", "hitHeal"], "一直用普通攻擊打木樁，隊友受傷了，發動時會幫他補血。", { key: "atk", tick: weakMate }],
  [["loot"], "敵人身上有攻擊提高，用普通攻擊把它偷過來。", { key: "atk", tick: (b) => foesIn(b).forEach((e) => { if (!e.st.atkup) b.addSt(e, "atkup", 2, {}); }) }],
  [["hitStrip"], "敵人身上有攻擊提高，用普通攻擊把它拆掉。", { key: "atk", tick: (b) => foesIn(b).forEach((e) => { if (!e.st.atkup) b.addSt(e, "atkup", 2, {}); }) }],
  [["drain"], "用普通攻擊打木樁，看自己的血補回來。", { key: "atk", tick: (b) => { b.me.hp = Math.min(b.me.hp, Math.round(b.me.mh * .8)); } }],
  [["quickcd", "onHit", "onLag", "extra", "sip", "poisonOut", "nova", "trap", "double"], "用普通攻擊連打木樁，照機率發動。", { key: "atk", foe: ["dummy", "dummy"] }],
  [["counter", "bell", "warn", "breeze", "strikeback", "revenge", "ref", "thorn", "teamThorn", "blk", "evade", "teamEvade", "echo"], HITME, { foe: ["goblin", "goblin"] }],
  [["avenge"], "隊友受傷時你會自動反擊。敵人現在會打隊友，靠近一點看看。", { foe: ["goblin", "goblin"], tick: (b, m) => { b.me.mp = b.me.mm; for (const e of foesIn(b)) e.keep = m; } }],
  [["skillHit", "save"], "一直放主動招式，照機率發動。", { key: "active1", tick: (b) => { b.me.mp = b.me.mm; for (const k in b.me.cd) b.me.cd[k] = Math.min(b.me.cd[k], .5); } }],
  [["keen"], "先按主動招式做出新發明，再按一次用掉 1 件，就會幫隊友補血。", { key: "active1", tick: (b, m) => { b.me.cd = {}; b.me.mp = b.me.mm; weakMate(b, m); } }],
  [["spark"], "站在旁邊看隊友放招式，照機率得到新發明。", { tick: (b, m) => { b.drill.still = false; m.cd = {}; m.mp = m.mm; if (b.me.inv?.length > 2) b.me.inv.length = 0; }, off: (b) => { b.drill.still = true; } }],
  [["ire", "steady"], "等一下看你中了不利狀態會怎樣。", { tick: (b) => { const u = b.me; u.mp = u.mm; if (!(u.wardT > b.time)) { u.wardT = b.time + 1; delete u.st.slow; b.addSt(u, "slow", 1, {}); } } }],
  [["share", "cover"], "敵人現在會打隊友，看你幫他分擔傷害。", { foe: ["goblin", "goblin"], tick: (b, m) => { for (const e of foesIn(b)) e.keep = m; } }],
  [["pursue"], "隊友打中敵人時，你會跟著追擊。站在旁邊看隊友打。", { tick: (b) => { b.drill.still = false; }, off: (b) => { b.drill.still = true; } }],
  [["castHeal"], "放主動招式，發動時會幫血最少的隊友補血。", { key: "active1", tick: weakMate }],
  [["again"], "放第二個主動招式，發動時會多打一下。", { key: "active2" }],
  [["ward"], "隊友中毒了，等一下看你幫他淨化。", { tick: (b, m) => { if (m.alive && !m.st.poison && !(m.wardT > b.time)) { m.wardT = b.time + 1; b.addSt(m, "poison", 2, {}); } } }],
  [["herbs"], "幫你長出三株了，走過去碰到就採。", { key: "move", tick: (b) => { if (!b.herbs.some((h) => h.k !== "bomb")) b.run(b.me, [["Y", 3]], { quiet: 1 }); }, on: () => (t, d) => t === "text" && /採到/.test(d.text) }],
  [["darts"], "用普通攻擊射出星鏢，打中 3 下。", { key: "atk", need: 3, on: byMe }],
  [["mpUp"], "現在 MP 沒有滿，等幾秒，看 MP 比平常多回一些。", { tick: (b) => { b.me.mp = Math.min(b.me.mp, b.me.mm * .8); } }],
  timed("tick"), timed("grow"), timed("boon"), timed("startShield"), timed("teamHealTick"), timed("teamRegen"), timed("teamCleanse"), timed("selfCleanse"), timed("regen"),
  [["out"], "打中 3 下，加成已經算在傷害裡。", { key: "atk", need: 3, on: byMe, tick: (b) => { if (b.me.tal.some((t) => t[0] === "out" && t[2] === "low")) b.me.hp = Math.min(b.me.hp, Math.round(b.me.mh * .4)); } }],
  [["ampAll", "sharp", "stack"], "打中 3 下，加成已經算在傷害裡。", { key: "atk", need: 3, on: byMe }],
  [["in", "inEl", "teamDr"], `${HITME}被打中 2 下，減傷已經算在裡面。`, { foe: ["goblin", "goblin"], need: 2, on: onMe }],
];

/* ---------- 步驟 ---------- */
function steps(b) {
  const u = b.me, mate = b.units[1], C = CLASSES.get(u.sig), S = b.party[0].arts;
  let far = 0, x0 = u.x, y0 = u.y, foes = [], redo = 0, seen = new Set();
  const clean = () => { b.units = b.units.filter((x) => x.man); b.tele = []; b.proj = b.proj.filter((p) => p.src.man); };
  /* 放敵人：木樁站前面，會動的從兩邊過來 */
  function put(L) { clean(); foes = L; L.forEach((c, i) => { const n = L.length, e = b.addFoe(c, b.W / 2 + (i - (n - 1) / 2) * 150, 300); if (u.x === undefined) return; if (Math.hypot(e.x - u.x, e.y - u.y) < 60) u.y = Math.min(b.H - 120, u.y + 90); }); }
  const ready = () => { u.cd = {}; u.mp = u.mm; u.sta = u.sm; u.tired = false; u.once = {}; u.used = {}; for (const m of [u, mate]) if (!m.alive) Object.assign(m, { alive: true, hp: m.mh, st: {}, act: null, up: 0 }); };
  const hurt = () => { if (mate.alive) mate.hp = Math.round(mate.mh * .3); u.hp = Math.min(u.hp, Math.round(u.mh * .7)); };
  const down = () => Object.assign(mate, { alive: false, deadT: b.time, hp: 0, act: null, up: 0, st: {}, sh: 0 });
  /* 每一步共用：進來時換敵人、補滿 MP 和耐力、清冷卻；沒過關前一直維持 */
  const make = ({ foe = ["dummy"], go, tick, off, on, ...s }) => ({
    ...s, off, go() { if (foe.join() !== foes.join() || foe[0] !== "dummy") put(foe); ready(); redo = b.time + 5; go?.(); },
    on: on && ((t, d) => {
      if (t === "tick") { /* 敵人不會倒，都來找玩家，隊友不搶 */ if (!b.units.some((x) => x.side === "e" && x.alive)) put(foe); for (const e of b.units) if (e.side === "e") { e.hp = e.mh; e.keep = u; e.keepT = b.time + 9; } u.mp = Math.max(u.mp, u.mm * .8); if (u.sta < 30) u.sta = u.sm; for (const k in u.cd) u.cd[k] = Math.min(u.cd[k], 1.5); if (u.pup === 0) b.orig.mend(u, 1e9); tick?.(b); if (b.time > redo) { redo = b.time + 5; s.again?.(); } }
      return on(t, d);
    }),
  });
  const mine = (t, d, k) => t === k && d.u === u, close = u.kind === "melee" ? "走近木樁" : "遠一點也打得到";
  const base = [
    make({ t: "移動", key: "move", pic: "run", x: "先走走看。" + (how() === "key" ? "連按兩次方向鍵就會奔跑。" : "推到底 1 秒開始跑。") + "黃色弧線是耐力，停下來會恢復。", need: 1, on: (t) => { if (t !== "tick") return false; far += Math.hypot(u.x - x0, u.y - y0); x0 = u.x; y0 = u.y; return far > 160; } }),
    make({ t: "普通攻擊", n: "普攻", key: "atk", pic: "atk", x: `${close}，打中 3 下。第三下最重。`, need: 3, on: (t, d) => t === "hit" && d.src === u && !d.o.skill && !d.o.heavy && !d.o.dot && !d.o.fixed }),
    make({ t: "重擊", key: "heavy", pic: "heavy", x: `身上發光就放開。${u.kind === "melee" ? "震開身邊一圈敵人。" : "直線貫穿一整排敵人。"}可以邊走邊蓄。`, need: 1, on: heavyHit(b) }),
    ...(how() === "key" ? [make({ t: "滑鼠瞄準", n: "瞄準", key: "aim", foe: ["dummy", "dummy", "dummy"], pic: "aim", x: "滑鼠指哪裡就打哪裡。點兩個不同的木樁，各打中一次。", need: 2, go: () => { seen = new Set(); }, on: (t, d) => t === "hit" && d.src === u && !d.o.dot && !!b.input.aim && !seen.has(d.u) && !!seen.add(d.u) })] : how() === "touch" ? [] : [make({ t: "鎖定對象", n: "鎖定", key: "next", foe: ["dummy", "dummy", "dummy"], x: "平常會自動打最近的敵人。換鎖定後，他頭上會有紅色準星。右類比往他撥一下也可以。", need: 1, on: (t) => t === "tick" && !!b.aimed })]),
    make({ t: "防禦", key: "guard", pic: "guard", foe: ["goblin"], x: "站在紅色範圍裡按住防禦，擋下 1 次。快打到時才按是「完美防禦」，不受傷還會反擊。", need: 1, on: (t, d) => mine(t, d, "guard") }),
    make({ t: "翻滾閃避", n: "翻滾", key: "roll", pic: "roll", foe: ["goblin"], x: "紅色範圍快填滿時翻滾，有 0.3 秒無敵。先翻一次看看。", need: 1, on: (t, d) => mine(t, d, "roll") }),
    make({ t: "跳", key: "jump", pic: "jump", x: "跳起來躲橘黃色的地面攻擊。跳一下看看。", need: 1, on: (t, d) => mine(t, d, "jump") }),
  ];
  const aid = make({ t: "急救隊友", n: "急救", key: "rescue", pic: "rescue", x: "走到倒下的隊友旁邊按急救，站著不動 5 秒。移動或被打到會中斷。救起來會虛弱 30 秒，用復活招式就不會。", need: 1, go: () => { down(); Object.assign(mate, { x: u.x + 70, y: u.y + 10 }); }, on: (t, d) => t === "rescue" && d.k === "done" && d.u === u, off: () => { ready(); delete mate.st.frail; } });
  /* 被動的招式：能發動的就等它真的發動，其他的只說明 */
  const gift = (a, t, n) => {
    const has = a.ops.map((o) => o[0]), L = PROC.filter(([k]) => k.some((x) => has.includes(x))), x = `${a.text || "沒有額外效果"}。這是被動，不用按，一直有效。`;
    if (!L.length) return make({ t, n, x: `${x}這個練習時不用做，看完按「下一步」。` });
    const o = L[0][2], own = o.on?.(b), evs = L.filter(([, , q]) => !q.on).flatMap(([k, , q]) => (q.ev ? [q.ev] : k.filter((v) => has.includes(v))));
    return make({ t, n, key: o.key === "active1" && S.active1.p ? "active2" : o.key, foe: o.foe, need: o.need || 1, x: `${x}${L[0][1]}`, go: () => o.tick?.(b, mate), tick: () => o.tick?.(b, mate), off: () => { ready(); o.off?.(b); }, on: (t, d) => t === "tal" && d.u === u && evs.includes(d.k) || !!own?.(t, d) });
  };
  const talent = gift(S.passive, `被動　${S.passive.n}`, "被動");

  /* 浮空的被動：在空中再按一次跳；重擊放彈簧、吹風 */
  const tal = (k) => u.tal.some((t) => t[0] === k), flight = tal("fly") || tal("j2") ? make({ t: tal("j2") ? "二段跳" : "飛起來", key: "jump jump", x: `先跳起來，在空中馬上再按一次跳。${tal("j2") ? "第二下跳得更高。" : `飛的時候可以越過障礙物，近戰敵人打不到，耐力會一直減少。${tal("dive") ? "飛著按普通攻擊是俯衝斬。" : ""}`}`, need: 1, tick: () => { u.flyCd = Math.min(u.flyCd || 0, b.time + 1.5); }, on: (t, d) => t === "text" && /^(二段跳！|.*飛起來！)$/.test(d.text) }) : null;
  const gust = tal("gale") || tal("spring") ? make({ t: tal("gale") ? "天狗風" : "機關彈簧", key: "heavy", foe: ["goblin", "goblin"], x: tal("gale") ? "朝哥布林放重擊，把牠們吹上天。吹上天的敵人受到的傷害多 30%。" : "放一次重擊，彈簧會出現在前面，走上去就會彈飛。", need: 1, tick: () => { u.galeCd = Math.min(u.galeCd || 0, b.time + 1.5); }, on: (t, d) => t === "text" && /^(天狗風！|彈飛！.*)$/.test(d.text) }) : null;

  /* 主動招式和爆發 */
  const art = (slot, name) => {
    const a = S[slot], T = typesOf(a), P = T.map((x) => x[0]), title = `${name}　${a.n}`; if (a.p) return gift(a, title, name);
    const set = () => { if (P.includes("復活")) down(); if (P.includes("治療") || P.includes("護盾")) hurt(); if (P.includes("解除異常") && mate.alive) b.addSt(mate, "poison", 2, {}); if (slot === "burst") u.en = CFG.energyMax; };
    const cost = slot === "burst" ? "能量滿了才能放，現在幫你加滿了。" : `要 ${mpUse(a, u.d.mp)} MP，冷卻 ${+cdUse(a.cd, u.d).toFixed(1)} 秒，練習時會很快好。${rated(u, a, slot).tag && rated(u, a, slot).tag + "。"}`;
    const foe = P.includes("嘲諷") || P.includes("舉起來丟") || P.includes("浮空") ? ["goblin", "goblin"] : P.includes("範圍傷害") || P.includes("控場") ? ["dummy", "dummy", "dummy"] : ["dummy"];
    return make({ t: title, n: name, key: slot, foe, x: `${rated(u, a, slot).text}。${T.slice(0, 2).map((x) => `【${x[0]}】${x[2]}`).join("")}${cost}`, need: 1, go: set, again: set, tick: () => { if (slot === "burst" && !u.act) u.en = CFG.energyMax; }, on: (t, d) => t === "art" && d.u === u && d.slot === slot, off: ready });
  };
  const long = SLOTS.slice(1).find((s) => S[s].chant && !S[s].p), chant = long && make({ t: "完整詠唱", n: "詠唱", key: long, hold: 1, pic: "chant", x: `按住唸完再放開。「${S[long].n}」${chantText(S[long], u.d)}，範圍也變大。提早放開就是一般施放。`, need: 1, go: () => { if (long === "burst") u.en = CFG.energyMax; if (typesOf(S[long]).some((x) => x[0] === "治療")) hurt(); }, tick: () => { if (long === "burst" && !u.act) u.en = CFG.energyMax; }, on: (t, d) => mine(t, d, "chantDone") });

  /* 專屬玩法 */
  const G = SIGS[u.sig], I = sigOf(u.sig); let sig = null;
  if (I) {
    const g = G || {}, title = { t: `${C.n}的專屬玩法`, n: "專屬" }, lack = g.if && !g.if({ arts: S });
    if (lack) sig = make({ ...title, x: `${I.how}你現在沒有裝上「${g.lack}」的招式，所以不會發動。想用的話，可以換招式再來練。` });
    else if (!g.text && !g.on && !g.art && !g.air) sig = make({ ...title, x: `${I.how}${g.x || `操作：${I.ctl}。`}` });
    else {
      let tries = 0, air = 0; const own = g.on?.(b);
      sig = make({ ...title, key: g.key, foe: g.foe, stay: g.stay, need: g.need || 1, x: `${I.how}${g.x}`, off: () => g.off?.(b),
        go() { tries = air = 0; if (g.hurt) hurt(); g.go?.(b); if (g.begin) b.fresh(); }, again() { if (g.hurt) hurt(); },
        tick() { g.tick?.(b); if (g.late && !u.act) u.en = CFG.energyMax; if (g.again && !u.act) u.once = {}; if (g.react) { const e = b.units.find((x) => x.side === "e"); if (e && !e.st.wet) b.addSt(e, "wet", 2, {}); else if (e && b.time > (e.mixT || 0)) { if (e.mixT) b.addSt(e, "burn", 1, {}); e.mixT = b.time + 1.5; } } },
        on: (t, d) => (g.text && t === "text" && g.text.test(d.text)) || own?.(t, d) || g.art && t === "art" && d.u === u && g.art(d.art) || g.tries && t === "heavy" && d.u === u && ++tries >= g.tries || g.air && t === "tick" && u.z > 0 && u.moving && (air += 1) > 20 });
    }
  }
  const after = G?.late;
  return [...base, talent, ...(flight ? [flight] : []), ...(gust ? [gust] : []), ...(sig && !after ? [sig] : []), art("active1", "主動一"), art("active2", "主動二"), ...(chant ? [chant] : []), art("burst", "爆發"), ...(sig && after ? [sig] : []), aid,
    make({ t: "全部學會了", n: "自由練習", foe: ["dummy", "goblin"], x: "自由練習吧。想複習哪一步，就點上面的清單。", last: 1 })];
}

/* ---------- 開始前確認、面板 ---------- */
export function createTeach(host, { onEnd }) {
  const L = createLesson(host, { label: "技能教學", steps, done: onEnd, doneText: "結束教學" }), start = L.start;
  L.start = (b) => { b.drill = { still: true }; Object.assign(b.me, { x: b.W / 2, y: 430 }); if (b.units[1]) Object.assign(b.units[1], { x: b.W / 2 + 130, y: 470 }); start(b); };
  L.buddy = (name) => MEN.map((m) => m[0]).find((n) => n !== name);
  /* 先讓玩家看清楚現在裝的是哪四招，再決定要不要開始 */
  L.ask = ({ unit: u, onStart, onChange, onLater = () => {} }) => {
    const d = el("dialog", "bt-dlg"), c = CLASSES.get(u.cls), h = el("h2", "", `${u.name}現在的招式`), b = (n, f, cls) => { const x = el("button", "cal-b " + (cls || ""), n); x.type = "button"; x.onclick = () => { d.close(); f(); }; return x; }; h.id = "teachT"; d.setAttribute("aria-labelledby", "teachT");
    const go = b("開始教學", onStart, "main"); d.append(el("header", "", classIcon(c), el("div", "", h, el("p", "", "幻想職業：", el("b", "", c.n), `　${KIND[u.kind]}`))), el("p", "bt-ask", "教學會照這四招一步一步帶你操作。想用別的招式，先換好再開始。"), el("div", "bt-askb", go, b("換職業和招式", onChange), b("先不要", onLater)), artList(u, 1), sigBox(c.id));
    d.addEventListener("cancel", () => setTimeout(onLater)); d.addEventListener("close", () => d.remove()); document.body.append(d); d.showModal(); go.focus({ preventScroll: true });
  };
  return L;
}
