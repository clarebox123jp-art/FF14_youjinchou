/* 場上的召喚獸（規則；畫面在 petdraw.js）。b.pets：{ k 種類, u 召喚的人, x, y, end 什麼時候消失, all 總共幾秒, go 正在做的動作 }
   召喚獸站在召喚者旁邊跟著走；傷害、補血、代擋都由 engine.js 計算，這裡讓牠衝過去、飛過去，不會被打。
   血紅戰甲（機械師）固定跟在同一側，出手時站定不動；主人走遠了才跟上 */
import { DMath as Math } from "./dmath.js";

const SPOT = { suzaku: [-46, -26], seiryu: [46, -26], genbu: [-46, 20], byakko: [46, 20] }, DUR = .5;
export function createPets(b, { on, open }) {
  b.pets = []; const at = (u, k) => b.pets.find((p) => p.u === u && p.k === k);
  const place = (p) => { const [x, y] = SPOT[p.k] ? [SPOT[p.k][0] * 1.4, SPOT[p.k][1]] : [-62 * (p.side || p.u.dir), -14]; // 小人放大以後站開一點
        for (const k of [1, -1, .5, -.5]) if (free(p.u.x + x * k, p.u.y + y)) return { x: p.u.x + x * k, y: p.u.y + y }; // 旁邊是樹或牆就換邊、靠近一點
    return { x: p.u.x, y: p.u.y - 6 }; };
  const free = (x, y) => open(x - 12, y) && open(x + 12, y);
  return {
    call(u, k, sec) {
      let p = at(u, k); if (!p) { p = { k, u, born: b.time, ph: b.pets.length, side: k === "redmech" ? u.dir : 0 }; Object.assign(p, place(p)); b.pets.push(p); on("petIn", { p }); }
      p.all = sec; p.end = b.time + sec; return p;
    },
    /* how：hit 衝去打、heal 飛去補、guard 擋在前面。正在忙的召喚獸不會重來，回傳牠在不在場 */
    act(u, k, t, how) { const p = at(u, k); if (!p) return false; if (!p.go || b.time - p.go.t0 > DUR * .7) p.go = { t, how, t0: b.time, x: t.x, y: t.y }; on("petAct", { p, t, how }); return true; },
    has: at,
    tick(dt) {
      for (const p of b.pets) { const q = p.u.act?.bot === p && Math.hypot(p.x - p.u.x, p.y - p.u.y) < 130 ? p : place(p), v = 1 - Math.exp(-7 * dt), x = p.x, y = p.y; p.x += (q.x - p.x) * v; p.y += (q.y - p.y) * v; p.vx = (p.x - x) / (dt || 1); p.vy = (p.y - y) / (dt || 1); if (p.go && b.time - p.go.t0 > DUR) p.go = null; }
      const L = b.pets.filter((p) => b.time < p.end && !(p.u.mend > 0)); if (L.length < b.pets.length) { b.pets.filter((p) => !L.includes(p)).forEach((p) => on("petOut", { p })); b.pets = L; }
    },
    DUR,
  };
}
