/* 打龍王的個人表現：和同職業的平均比，職業強弱才不會決定誰贏。1 是同職業的平均水準。
   NORM 是電腦玩家模擬 208 場（12 人和 30 人一區；2027-01-01 陰陽師改正後重算）的每場平均 [輸出, 守護, 救援]；沒列出的職業用 BASE。補師以外的職業救援很少，所以 BASE 也是最低標準，補一點點不會變成好幾倍。
   重算：專案檔 site/ox/tests/fighter.mjs 和 norm.mjs */
export const BASE = [45, 75, 150], NORM = { alchboy: [71, 75, 179], alchem: [45, 75, 402], archer: [53, 75, 150], assn: [93, 75, 150], astro: [45, 75, 501], astron: [46, 75, 150], bard: [45, 75, 157], bomber: [51, 75, 150], chef: [45, 75, 155], clown: [63, 75, 150], fmage: [59, 75, 150], guard: [45, 132, 150], gunner: [52, 75, 150], hacker: [52, 75, 150], image: [45, 95, 150], inventor: [52, 75, 292], lmage: [45, 81, 150], manga: [47, 75, 150], mech: [49, 89, 150], miko: [50, 75, 150], monk: [50, 75, 150], necro: [49, 75, 161], onmyo: [66, 75, 150], pastry: [46, 75, 189], priest: [46, 75, 265], samurai: [150, 75, 150], smith: [45, 77, 150], strong: [45, 77, 150], timemage: [46, 75, 150], tmage: [86, 75, 150], vamp: [52, 75, 150], wood: [45, 75, 175] };
/* 輸出＝傷害；守護＝承受的傷害＋擋下的傷害＋控場秒數，每倒地一次扣 110（站著挨打不划算）；救援＝治療量，救起人的那一份算兩次 */
export function index(cls, r) { const n = NORM[cls] || BASE; return [r.dmg, Math.max(0, r.taken + r.block + r.ctl - 110 * r.falls), r.heal + r.rev].map((v, i) => v / n[i]); }
/* 個人表現 0～3 分：三項取最好的一項 */
export const perf = (ix) => { const m = Math.max(...ix); return m >= 1.5 ? 3 : m >= 1 ? 2 : m >= .6 ? 1 : 0; };
