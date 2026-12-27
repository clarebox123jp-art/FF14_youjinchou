/* 六維 → 戰鬥能力。其他活動遊戲也可以直接用 derive()。 */
import { CFG, BASE } from "./config.js";

export function derive(stats) {
  const s = { ...BASE, ...stats }, d = { lv: s.lv, hp: s.hp, mp: s.mp, mnd: s.mnd };
  for (const k of ["melee", "ranged", "magic", "heal", "crit", "hit", "evade", "pdef", "mdef", "cast", "move", "aspd", "cdr", "staGain", "staMax"]) d[k] = CFG[k](s);
  return d;
}
