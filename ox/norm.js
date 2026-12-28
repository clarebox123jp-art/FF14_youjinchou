/* 打龍王的個人表現：和同職業的平均比，職業強弱才不會決定誰贏。1 是同職業的平均水準。
   NORM 是電腦玩家模擬 208 場（12 人和 30 人一區；2026-12-28 初始 MP 改成 20 後重算）的每場平均 [輸出, 守護, 救援]；沒列出的職業用 BASE。補師以外的職業救援很少，所以 BASE 也是最低標準，補一點點不會變成好幾倍。
   重算：專案檔 site/ox/tests/fighter.mjs */
export const BASE = [45, 75, 150], NORM = { alchboy: [88, 75, 240], alchem: [45, 75, 627], archer: [51, 75, 150], assn: [84, 75, 150], astro: [45, 75, 527], beauty: [45, 75, 170], blade: [46, 75, 150], bomber: [63, 75, 150], chef: [45, 75, 238], clown: [70, 75, 150], dancer: [46, 75, 150], dartman: [48, 75, 150], fmage: [67, 75, 150], guard: [45, 196, 150], gunner: [64, 75, 150], hacker: [45, 159, 150], image: [47, 81, 150], lmage: [45, 100, 150], manga: [46, 75, 150], mech: [55, 75, 150], mgirl: [50, 75, 150], miko: [53, 75, 150], mortal: [51, 75, 150], necro: [46, 75, 285], onmyo: [154, 75, 150], pastry: [45, 75, 214], priest: [45, 75, 274], puppet: [45, 75, 974], samurai: [105, 75, 150], scholar: [47, 75, 150], strat: [45, 78, 150], tmage: [69, 75, 150], vamp: [47, 75, 150], viking: [48, 75, 150], windmage: [45, 75, 158], wood: [46, 75, 284] };
/* 輸出＝傷害；守護＝承受的傷害＋擋下的傷害＋控場秒數，每倒地一次扣 110（站著挨打不划算）；救援＝治療量，救起人的那一份算兩次 */
export function index(cls, r) { const n = NORM[cls] || BASE; return [r.dmg, Math.max(0, r.taken + r.block + r.ctl - 110 * r.falls), r.heal + r.rev].map((v, i) => v / n[i]); }
/* 個人表現 0～3 分：三項取最好的一項 */
export const perf = (ix) => { const m = Math.max(...ix); return m >= 1.5 ? 3 : m >= 1 ? 2 : m >= .6 ? 1 : 0; };
