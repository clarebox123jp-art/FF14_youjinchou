/* 普通攻擊的聲音：[出手, 打中]。代號對應 sound.js 的 FILES，mz_ 開頭的由 lxsfx2.js 合成。 */
const BLADE = ["blade", "mz_hblade"], FIST = ["swing", "blunt"], BOW = ["mz_bow3", "mz_harrow"], GUN = ["gun", "blunt"], THROW = ["mz_throw", "mz_hblade"], NOTE = ["mz_note", "magic"];
/* 魔法照屬性 */
const SPELL = { fire: ["bolt", "fire"], water: ["mz_water", "magic"], ice: ["mz_water", "magic"], thunder: ["mz_bolt3", "magic"], light: ["light", "magic"], dark: ["dark", "magic"], wind: ["wind", "magic"], grass: ["wind", "magic"] };
/* SR 職業：用刀劍的、遠程的；沒列到的近戰是拳腳鈍器 */
const CLASS = { sword: BLADE, samurai: BLADE, assn: BLADE, guard: BLADE, vamp: BLADE, thief: BLADE, paladin: BLADE, archer: BOW, bard: NOTE, idol: NOTE, dancer: THROW, mech: GUN, sheriff: GUN, blade: BLADE, viking: BLADE, gunner: GUN };
/* 還沒轉職的會員照 FF14 職業的武器 */
const JOB = { mnk: FIST, brd: BOW, mch: GUN, dnc: THROW };
export const soundOf = (cls, job, { kind, el }) => (job && (JOB[job] || kind === "melee" && BLADE)) || CLASS[cls] || (kind === "melee" ? FIST : kind === "ranged" ? THROW : SPELL[el] || ["mz_bolt3", "magic"]);
