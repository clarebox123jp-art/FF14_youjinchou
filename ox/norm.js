/* 打龍王的個人表現：和同職業的平均比，職業強弱才不會決定誰贏。1 是同職業的平均水準。
   NORM 是電腦玩家模擬 104 場（每職業至少 44 人次）的每場平均 [輸出, 守護, 救援]；沒列出的職業用 BASE。補師以外的職業救援很少，所以 BASE 也是最低標準，補一點點不會變成好幾倍。
   重算：專案檔 site/ox/tests/fighter.mjs */
export const BASE = [45, 60, 150], NORM = { alchboy: [69, 60, 150], alchem: [45, 60, 699], archer: [48, 60, 150], assn: [85, 60, 150], astro: [45, 60, 832], astron: [51, 60, 150], bard: [45, 60, 312], blade: [53, 60, 150], bomber: [67, 60, 150], chef: [45, 60, 236], clown: [62, 60, 150], dartman: [52, 60, 150], fmage: [69, 60, 150], guard: [45, 82, 150], gunner: [74, 60, 150], hacker: [45, 76, 150], image: [54, 60, 150], lmage: [45, 75, 150], magician: [48, 60, 150], manga: [50, 60, 150], mech: [63, 60, 150], mgirl: [51, 61, 150], miko: [50, 60, 170], mortal: [46, 60, 150], onmyo: [150, 60, 150], paladin: [46, 60, 150], priest: [45, 60, 235], puppet: [45, 60, 976], samurai: [93, 60, 150], scholar: [49, 60, 150], sheriff: [45, 72, 150], sword: [53, 60, 150], thief: [54, 60, 150], tmage: [72, 60, 150], vamp: [53, 60, 150], viking: [55, 60, 150] };
/* 輸出＝傷害；守護＝承受的傷害＋擋下的傷害＋控場秒數，每倒地一次扣 110（站著挨打不划算）；救援＝治療量，救起人的那一份算兩次 */
export function index(cls, r) { const n = NORM[cls] || BASE; return [r.dmg, Math.max(0, r.taken + r.block + r.ctl - 110 * r.falls), r.heal + r.rev].map((v, i) => v / n[i]); }
/* 個人表現 0～3 分：三項取最好的一項 */
export const perf = (ix) => { const m = Math.max(...ix); return m >= 1.5 ? 3 : m >= 1 ? 2 : m >= .6 ? 1 : 0; };
