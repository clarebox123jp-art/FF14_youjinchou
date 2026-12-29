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
/* 一招要花的 MP：算出來超過 10 點的強招多一個 pct：MP 上限還不夠付時花最大 MP 的幾成，夠付以後固定花 mp 點（使用者 2026-12-28：「MP 10以上的技能只要MP足夠放，就不再增加」） */
export const priceOf = (ops, least) => { const mp = mpOf(ops, least); return mp > M.limit ? { mp, pct: M.share.find(([n]) => mp <= n)[1] } : { mp }; };
/* 最大 MP 是 mm 的人實際要花幾點（按鈕和個人說明用這個）；還不知道是誰要用時的寫法（轉職選單） */
export const mpUse = (a, mm) => (a.pct ? Math.max(1, Math.min(a.mp, Math.round(a.pct * mm))) : a.mp);
export const mpText = (a) => (a.pct ? `${Math.round(a.pct * 100)}%，最多 ${a.mp}` : `${a.mp}`);
/* 強招的 MP 上限不夠付時，效果也打折（使用者 2026-12-28：「上限不足時用比例算的消耗，效果也要打折」）：剩幾成＝實際扣的 MP ÷ 算出來的點數。
   mpFull：MP 上限到多少才是完整效果 */
export const mpRate = (a, mm) => (a.pct ? mpUse(a, mm) / a.mp : 1);
export const mpFull = (a) => { let m = a.mp; while (mpUse(a, m) < a.mp) m++; return m; };
/* 把整招的效果打 k 折，傳回新的 ops：傷害、補血、護盾、救起來的 HP、恢復的 MP 和耐力乘 k；有利和不利狀態、無敵、控制、嘲諷、時間暫停的秒數乘 k（狀態的強度不變）。
   解除狀態、拆有利、拉近、自己付的 HP 不打折。只看招式和 MP 上限，連線的每台電腦算出來都一樣 */
const less = (st, k) => (!st ? st : Array.isArray(st[0]) ? st.map((x) => less(x, k)) : [st[0], (st[1] ?? 1) * k, ...st.slice(2)]);
export function weaken(ops, k) {
  if (k >= 1) return ops;
  return ops.map(([op, v, o]) => {
    if (OPS[op]) return [op, v, { ...o, k: (o?.k || 1) * k }];
    const p = { ...o }; if (p.st) p.st = less(p.st, k);
    switch (op) {
      case "H": return [op, v * k, p.rev ? { ...p, rv: (p.of === "m" ? v : .3) * k } : p];
      case "h": case "a": case "x": case "S": case "R": case "M": case "O": case "U": case "F": case "J": return [op, v * k, p];
      case "L": return [op, v * k, { ...p, fall: p.fall * k, way: p.way * k, alt: weaken(p.alt, k) }];
      case "B": return [op, v, { ...p, r: (p.r || 2) * k }];
      case "A": return [op, v, { ...p, r: (p.r || 2) * k, k }];
      case "T": return [op, v, { ...p, r: (p.r || 1) * k }];
      case "D": return [op, less(v, k), p];
      case "X": return [op, v, { ...p, k }];
      case "W": return [op, v, { ...p, k, boss: p.boss * k, elite: p.elite * k, cap: p.cap * k }];
      case "P": return [op, weaken(v, k), p];
      case "Z": return [op, v.map(([n, ...x]) => [n, ...weaken(x, k)]), p];
      default: return o ? [op, v, p] : [op, v];
    }
  });
}
/* 速度屬性縮短後的冷卻，同樣最短 minCd 秒 */
export const cdUse = (cd, d) => Math.max(M.minCd, cd * d.cdr);
export const cdOf = (mp, least = 0) => Math.max(M.minCd, least, mp * M.cd);
