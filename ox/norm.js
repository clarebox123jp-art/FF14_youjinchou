/* 打龍王的個人表現：和同職業的平均比，職業強弱才不會決定誰贏。1 是同職業的平均水準。
   NORM 是電腦玩家模擬 208 場（12 人和 30 人一區；2026-12-29 加上死刑後重算）的每場平均 [輸出, 守護, 救援]；沒列出的職業用 BASE。補師以外的職業救援很少，所以 BASE 也是最低標準，補一點點不會變成好幾倍。
   重算：專案檔 site/ox/tests/fighter.mjs */
export const BASE = [45, 75, 150], NORM = { alchboy: [79, 75, 207], alchem: [45, 75, 430], archer: [51, 75, 150], assn: [88, 75, 150], astro: [45, 75, 377], astron: [46, 75, 150], bard: [45, 75, 155], blade: [46, 75, 150], bomber: [57, 75, 150], chef: [46, 75, 165], clown: [64, 75, 150], dancer: [48, 75, 150], fmage: [62, 75, 150], guard: [45, 177, 150], gunner: [58, 75, 150], hacker: [45, 134, 150], idol: [47, 75, 150], image: [48, 75, 150], inventor: [46, 75, 180], lmage: [45, 96, 150], magician: [47, 75, 150], mech: [52, 109, 150], mgirl: [49, 75, 150], miko: [51, 75, 174], monk: [46, 75, 150], mortal: [49, 75, 150], necro: [47, 88, 186], onmyo: [59, 75, 150], pastry: [47, 75, 150], priest: [45, 75, 260], puppet: [45, 75, 643], samurai: [117, 75, 150], scholar: [47, 75, 150], strong: [45, 112, 150], timemage: [46, 75, 150], tmage: [72, 75, 150], viking: [51, 75, 150], wood: [46, 75, 209] };
/* 輸出＝傷害；守護＝承受的傷害＋擋下的傷害＋控場秒數，每倒地一次扣 110（站著挨打不划算）；救援＝治療量，救起人的那一份算兩次 */
export function index(cls, r) { const n = NORM[cls] || BASE; return [r.dmg, Math.max(0, r.taken + r.block + r.ctl - 110 * r.falls), r.heal + r.rev].map((v, i) => v / n[i]); }
/* 個人表現 0～3 分：三項取最好的一項 */
export const perf = (ix) => { const m = Math.max(...ix); return m >= 1.5 ? 3 : m >= 1 ? 2 : m >= .6 ? 1 : 0; };
