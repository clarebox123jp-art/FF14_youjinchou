/* 主動招式的 MP 和冷卻：照使用者 2026-12-28 訂的原則，由招式的實際效果（ops）算。數字都在 config.js 的 cost。
   ‧ 威力每 100%（分段、分攤都算總和）對 1 個目標 4 MP；每個有利狀態、不利狀態各 +2；復活、無敵、控制另外加
   ‧ mpOf(ops, 最少幾點)、cdOf(MP, 原本的冷卻)：越貴的招式冷卻越長，最短 3 秒，不會比原本短
   party.js 的 classArt（職業招式）、read.js 的 readArt（會員自己寫、沒寫 MP 或冷卻的招式）都用這裡。
   想單獨指定某一招，在 data/classes.js 或 data/sr.js 那一招加 mp: 數字、cool: 秒數。 */
import { CFG } from "./config.js";
import { OPS } from "./data/orig.js";

const M = CFG.cost;
/* 給隊友的效果算幾個目標：全隊、兩位算 wide 個，其他算 1 個 */
const who = (t) => (["self", "selflow", "low", "pick", "rand"].includes(t) ? 1 : M.wide);
/* 不利狀態 [名稱, 回合, 機率, 數值]，或一串；有機率的打折 */
const bad = (st, k = 1) => (!st ? 0 : Array.isArray(st[0]) ? st.reduce((s, x) => s + bad(x, k), 0) : (M.control.includes(st[0]) ? M.ctl : M.state) * (st[2] ?? 1) * k);
const good = (n, t) => (n === "invinc" ? M.invinc : n === "deathless" ? M.deathless : M.state) * who(t);

function op([k, v, o = {}]) {
  if (OPS[k]) return OPS[k].mp(v, o, M, op);
  const plus = (o.lif || o.exec ? M.state : 0) + (o.loot ? M.state : 0) + (o.strip ? M.misc : 0);
  switch (k) {
    case "h": case "x": return v * (o.n || 1) * M.power + plus + bad(o.st);
    case "a": { const w = o.split ? 1 : M.wide; return v * (o.n || 1) * M.power * w + plus + bad(o.st, M.wide); }
    case "L": return v * M.power + bad(o.st);
    case "F": return v * M.power * M.wide + M.ctl;
    case "X": return M.darts * (v === "sky" ? CFG.sig2.dart.skyHit : CFG.sig2.dart.hit) * M.power + (v === "sky" ? M.state : 0);
    case "P": return v.reduce((s, x) => s + op(x), 0) * (o.n || 1);
    case "Z": return v.reduce((s, c) => s + c.slice(1).reduce((a, x) => a + op(x), 0), 0) / v.length;
    case "H": case "S": return (o.of === "n" ? v / 30 : v) * (o.of === "m" ? M.hp : 1) * M.power * who(o.t) + (o.rev ? M.revive : 0);
    case "R": return M.revive;
    case "B": return good(v, o.t);
    case "D": return bad(v, o.all || o.far || o.rand > 1 ? M.wide : 1);
    case "A": return v * M.state * who(o.t);
    case "T": case "U": case "nab": return M.state;
    case "C": case "E": case "O": case "M": case "G": return M.misc;
    case "W": return M.doom;
    case "J": return M.stop;
    default: return 0;                                     // 自己付 HP、召喚獸登場（效果另外寫在同一招裡）
  }
}
export const mpOf = (ops, least = 0) => Math.max(least, Math.round(ops.reduce((s, x) => s + op(x), 0)));
/* 一招要花的 MP：照算出來的點數扣，最多 M.max（初始 MP 上限 20，使用者 2026-12-29：「現在基礎MP20，不會有原本那個MP不足打折的問題」），效果一律完整。
   raw 是封頂前的點數，冷卻用它算，越強的招式還是越久 */
export const priceOf = (ops, least) => { const raw = mpOf(ops, least); return { mp: Math.min(M.max, raw), raw }; };
/* 速度屬性縮短後的冷卻，同樣最短 minCd 秒 */
export const cdUse = (cd, d) => Math.max(M.minCd, cd * d.cdr);
export const cdOf = (mp, least = 0) => Math.max(M.minCd, least, mp * M.cd);
