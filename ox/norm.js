/* 打龍王的個人表現：和同職業的平均比，職業強弱才不會決定誰贏。1 是同職業的平均水準。
   NORM 是電腦玩家模擬 208 場（12 人和 30 人一區；2026-12-29 招式改成跟小英雄一致後重算）的每場平均 [輸出, 守護, 救援]；沒列出的職業用 BASE。補師以外的職業救援很少，所以 BASE 也是最低標準，補一點點不會變成好幾倍。
   重算：專案檔 site/ox/tests/fighter.mjs 和 norm.mjs */
export const BASE = [45, 75, 150], NORM = { alchboy: [69, 75, 152], alchem: [45, 75, 362], archer: [50, 75, 150], assn: [90, 75, 150], astro: [45, 75, 400], astron: [46, 75, 150], bard: [45, 75, 206], bomber: [53, 75, 150], clown: [61, 75, 150], dartman: [47, 75, 150], dmage: [45, 76, 150], fmage: [61, 75, 150], guard: [45, 178, 150], gunner: [61, 75, 150], hacker: [50, 75, 150], image: [45, 91, 150], inventor: [60, 75, 319], lmage: [45, 82, 150], manga: [46, 75, 150], mech: [47, 75, 150], miko: [51, 75, 151], monk: [49, 75, 150], mortal: [47, 75, 150], necro: [46, 75, 153], onmyo: [79, 75, 150], pastry: [48, 75, 150], priest: [45, 75, 194], samurai: [148, 75, 150], sword: [47, 75, 150], thief: [48, 75, 150], tmage: [87, 75, 150], viking: [52, 75, 150], wood: [47, 75, 185] };
/* 輸出＝傷害；守護＝承受的傷害＋擋下的傷害＋控場秒數，每倒地一次扣 110（站著挨打不划算）；救援＝治療量，救起人的那一份算兩次 */
export function index(cls, r) { const n = NORM[cls] || BASE; return [r.dmg, Math.max(0, r.taken + r.block + r.ctl - 110 * r.falls), r.heal + r.rev].map((v, i) => v / n[i]); }
/* 個人表現 0～3 分：三項取最好的一項 */
export const perf = (ix) => { const m = Math.max(...ix); return m >= 1.5 ? 3 : m >= 1 ? 2 : m >= .6 ? 1 : 0; };
