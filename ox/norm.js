/* 打龍王的個人表現：和同職業的平均比，職業強弱才不會決定誰贏。1 是同職業的平均水準。
   NORM 是電腦玩家模擬 208 場（12 人和 30 人一區；2026-12-28 龍王改成每下 50% 後重算）的每場平均 [輸出, 守護, 救援]；沒列出的職業用 BASE。補師以外的職業救援很少，所以 BASE 也是最低標準，補一點點不會變成好幾倍。
   重算：專案檔 site/ox/tests/fighter.mjs */
export const BASE = [45, 75, 150], NORM = { alchboy: [69, 75, 150], alchem: [45, 75, 1000], archer: [50, 75, 150], assn: [87, 75, 150], astro: [45, 75, 856], astron: [53, 75, 150], bard: [45, 75, 418], beauty: [45, 75, 178], blade: [54, 75, 150], bomber: [68, 75, 150], chef: [45, 75, 285], clown: [68, 75, 150], dartman: [56, 75, 150], fmage: [70, 75, 150], guard: [45, 198, 150], gunner: [74, 75, 150], hacker: [45, 99, 150], image: [53, 91, 150], inventor: [45, 75, 191], lmage: [45, 106, 150], magician: [51, 75, 150], manga: [48, 75, 150], mech: [62, 75, 150], mgirl: [50, 75, 150], miko: [49, 75, 226], mortal: [47, 75, 150], necro: [45, 75, 249], onmyo: [147, 75, 150], pastry: [45, 75, 301], priest: [45, 75, 339], puppet: [45, 75, 1040], samurai: [94, 75, 150], scholar: [49, 75, 150], sheriff: [45, 80, 150], sword: [52, 75, 150], thief: [54, 75, 150], tmage: [75, 75, 150], vamp: [55, 75, 150], viking: [54, 75, 150], windmage: [45, 75, 205], wood: [45, 75, 249] };
/* 輸出＝傷害；守護＝承受的傷害＋擋下的傷害＋控場秒數，每倒地一次扣 110（站著挨打不划算）；救援＝治療量，救起人的那一份算兩次 */
export function index(cls, r) { const n = NORM[cls] || BASE; return [r.dmg, Math.max(0, r.taken + r.block + r.ctl - 110 * r.falls), r.heal + r.rev].map((v, i) => v / n[i]); }
/* 個人表現 0～3 分：三項取最好的一項 */
export const perf = (ix) => { const m = Math.max(...ix); return m >= 1.5 ? 3 : m >= 1 ? 2 : m >= .6 ? 1 : 0; };
