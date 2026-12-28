/* 主動招式要花多少 MP：照招式的實際效果（ops）算，效果越強越貴。
   ‧ mpOf(ops, 原本的 MP)   只會往上調，不會比原本便宜；最多 CFG.mpCost.max（起始的 MP 上限是 10，再貴 5 級就放不出來）
   party.js 的 classArt（職業招式）、read.js 的 readArt（會員自己寫、沒寫 MP 的招式）都用這裡；會員有寫 MP 的照他寫的。
   一點 MP 大約值多少寫在 config.js 的 mpCost；想單獨指定某一招，在 data/classes.js 或 data/sr.js 那一招加 mp: 數字。 */
import { CFG } from "./config.js";
import { secs } from "./engine.js";

const M = CFG.mpCost, one = (t) => ["low", "pick", "rand"].includes(t), self = (t) => ["self", "selflow"].includes(t);
/* 給誰：全隊、兩位、一位隊友（含指定）、自己 */
const reach = (t) => (self(t) ? M.self : one(t) ? M.one : t === "low2" ? M.two : 1);
/* 持續效果以 20 秒為一份，最多算 2 份 */
const long = (ty, r) => Math.min(2, secs(ty, r) / 20);

/* 不利狀態 [名稱, 回合, 機率, 數值]，或一串 */
function bad(st, all) {
  if (!st) return 0; if (Array.isArray(st[0])) return st.reduce((s, x) => s + bad(x, all), 0);
  const [n, r = 1, p, v] = st, k = (p ?? 1) * (all ? M.wide : 1);
  if (n === "vuln" || n === "weak") return k * (v ?? .3) * M.vuln * Math.min(1.5, secs(n, r) / 10);
  return k * (M.bad[n] ?? 1) * (["stun", "freeze", "para", "root", "sleep"].includes(n) ? Math.min(3, r) : Math.min(1.5, secs(n, r) / 20 + .25));
}
const buff = (n, o) => (n === "invinc" ? M.buff.invinc : (M.buff[n] ?? 1) * (["atkup", "dr", "evade"].includes(n) ? (o.v ?? .2) / .3 : n === "regen" && !o.int ? (o.v ?? .03) / .03 : 1) * (["suzaku", "seiryu", "fortune"].includes(n) ? 1 : long(n, o.r || 2))) * reach(o.t);

function op([k, v, o = {}]) {
  const n = o.n || 1, plus = (o.lif ? 1 : 0) + (o.ig ? .5 : 0) + (o.strip || o.loot ? .5 : 0);
  switch (k) {
    case "h": case "x": return v * n * M.hit * (o.boss > 1 ? 1.2 : 1) + plus + bad(o.st);
    case "a": return v * n * M.hit * (o.split ? 1 : M.wide) * (o.boss > 1 ? 1.2 : 1) + plus + bad(o.st, 1);
    case "L": return v * M.hit + bad(o.st);
    case "F": return v * M.hit * M.wide + 1;
    case "X": return 4 * (v === "sky" ? .8 : .7) * M.hit + (v === "sky" ? 1 : 0);
    case "P": return v.reduce((s, x) => s + op(x), 0) * n * .8;
    case "Z": return v.reduce((s, c) => s + c.slice(1).reduce((a, x) => a + op(x), 0), 0) / v.length;
    case "H": return (o.of === "m" ? v * M.healHp : v * M.heal) * reach(o.t) + (o.rev ? M.revive : 0);
    case "S": return (o.of === "m" ? v * M.healHp : v * M.shield) * reach(o.t);
    case "R": return M.revive;
    case "B": return buff(v, o);
    case "D": return bad(v, o.all || o.far || o.rand > 1);
    case "C": return M.clean * reach(o.t);
    case "A": return v * M.random * reach(o.t);
    case "K": return -1;                                   // 已經付了 HP
    case "U": case "E": case "T": case "nab": return 1;
    case "M": return 2;
    case "O": case "G": return .5;
    case "V": return 0;                                    // 召喚獸的效果另外寫在同一招裡
    case "W": case "J": return M.max;                      // 死亡宣告、時間暫停
    default: return 1;
  }
}
export const mpOf = (ops, was = 0) => Math.max(was, Math.min(M.max, Math.round(ops.reduce((s, x) => s + op(x), 0))));
