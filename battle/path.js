/* 電腦角色在活動場景裡找路（場景 PVP 用；副本和問答的場地是大格子，照舊用 engine.js 自己的）。
   ‧ 流場、每 .25 秒重算、撞住就側移，都照小英雄迷宮小怪的做法（buildFlow、moveTo），只是格子換成一格 8
   ‧ 直走得到就直走；中間有東西擋就沿著算好的路走，轉角能省就省
   ‧ 還是卡住（.3 秒內走不到應走的 20%）就往比較空的一側走半秒，不通換另一側
   每台電腦要算出一樣的結果：不可以用亂數和內建的 sin、atan2 */
import { DMath as Math } from "./dmath.js";
const C = 8, AGAIN = .25, STUCK = .3, SIDE = .5, STEP = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];

/* free(x, y) 腳站不站得住；W、H 場地大小 */
export function createPath(free, W, H) {
  const w = Math.ceil(W / C), h = Math.ceil(H / C), n0 = w * h, g = new Uint8Array(n0), gx = new Float32Array(n0), gy = new Float32Array(n0), mid = (k) => ({ x: gx[k], y: gy[k] }), ok = (x, y) => x > 14 && y > 14 && x < W - 14 && y < H - 6 && free(x, y);
  /* 走位圖一格是 4：一個 8 的格子裡只要有一小格能站就算通，站在能站的那幾小格的中間 */
  for (let k = 0; k < n0; k++) {
    const x = (k % w) * C, y = Math.floor(k / w) * C, L = [[2, 2], [6, 2], [2, 6], [6, 6]].filter(([a, b]) => ok(x + a, y + b)); if (!L.length) continue; g[k] = 1;
    const p = L.length === 4 ? [4, 4] : L.length === 2 && (L[0][0] === L[1][0] || L[0][1] === L[1][1]) ? [(L[0][0] + L[1][0]) / 2, (L[0][1] + L[1][1]) / 2] : L[0]; gx[k] = x + p[0]; gy[k] = y + p[1];
  }
  /* 照引擎的走法（x、y 分開走）一步一步試，走不走得到 */
  function straight(a, t, near = 4) {
    let { x, y } = a; const d = Math.hypot(t.x - x, t.y - y), n = Math.ceil(d / 3) + 2;
    for (let i = 0; i < n; i++) { const e = Math.hypot(t.x - x, t.y - y); if (e <= near) return true; const s = Math.min(3, e) / e, dx = (t.x - x) * s, dy = (t.y - y) * s, a1 = ok(x + dx, y); if (a1) x += dx; const b1 = ok(x, y + dy); if (b1) y += dy; if (!a1 || !b1) return Math.hypot(t.x - x, t.y - y) <= near; }
    return Math.hypot(t.x - x, t.y - y) <= near;
  }
  const at = (p) => Math.min(h - 1, Math.max(0, Math.floor(p.y / C))) * w + Math.min(w - 1, Math.max(0, Math.floor(p.x / C)));
  /* 從 n 走到旁邊的 k 通不通，問過就記著（0 沒問過、1 通、2 不通） */
  const edge = new Uint8Array(n0 * 8), pass = (n, k, i) => (edge[n * 8 + i] ||= straight(mid(n), mid(k), .6) ? 1 : 2) === 1;
  /* 離 p 最近、可以站的格子；go：還要直走得到 */
  function snap(p, go) { const k = at(p), a = k % w, b = Math.floor(k / w); let best = -1, bd = 1e9; for (let r = 0; r < 7; r++) { for (let y = b - r; y <= b + r; y++) for (let x = a - r; x <= a + r; x++) { if (x < 0 || y < 0 || x >= w || y >= h || Math.max(Math.abs(x - a), Math.abs(y - b)) !== r) continue; const n = y * w + x; if (!g[n]) continue; const q = mid(n), d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd && (!go || straight(p, q))) { bd = d; best = n; } } if (best >= 0 && bd <= r * C) break; } return best; }
  /* 從目標往外算每一格要走多遠，再從自己這一格往回走 */
  function find(u, t) {
    const from = snap(u, true), to = snap(t, false); if (from < 0 || to < 0) return null; const dist = new Int32Array(w * h).fill(1e9), next = new Int32Array(w * h).fill(-1), q = [[to]]; dist[to] = 0;
    for (let r = 0; r < q.length; r++) for (const k of q[r] || []) { if (dist[k] < r) continue; if (k === from) { r = q.length; break; } const a = k % w; for (let i = 0; i < 8; i++) { const [dx, dy, c] = STEP[i], e = a + dx, n = k + dx + dy * w; if (e < 0 || e >= w || n < 0 || n >= n0 || !g[n] || dist[n] <= r + c || !pass(n, k, i)) continue; dist[n] = r + c; next[n] = k; (q[r + c] ||= []).push(n); } }
    if (dist[from] >= 1e9) return null; let best = mid(from), k = from; for (let i = 0; i < 40 && next[k] >= 0; i++) { k = next[k]; const p = mid(k); if (!straight(u, p, 2)) break; best = p; }
    const f = mid(from); return best.x === f.x && best.y === f.y && next[from] >= 0 && Math.hypot(f.x - u.x, f.y - u.y) < 4 ? mid(next[from]) : best;      // 已經站在這一格了就往下一格
  }
  const unit = (u, p) => { const dx = p.x - u.x, dy = p.y - u.y, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; };
  return {
    towards(u, t, now) {
      if (!(u.pathT > now)) { u.pathT = now + AGAIN; u.path = straight(u, t, 12) ? null : find(u, t); }
      if (u.path && Math.hypot(u.path.x - u.x, u.path.y - u.y) < 3) u.pathT = 0; return unit(u, u.path || t);
    },
    /* 想往 [x, y] 走：卡住就改走旁邊 */
    slip(u, x, y, now) {
      if (!(u.slipT > now) || !u.slipD) return [x, y]; return u.slipD;
    },
    /* 走完一步後叫：want 這一格應該走多遠，got 實際走多遠 */
    step(u, x, y, want, got, dt, now) {
      if (got >= want * .2) { u.stuck = 0; return; } u.stuck = (u.stuck || 0) + dt; if (u.stuck < STUCK) return; u.stuck = 0; const n = Math.hypot(x, y) || 1; x /= n; y /= n;
      const room = (s) => { let r = 0; for (; r < 60 && ok(u.x - y * s * (r + 4), u.y + x * s * (r + 4)); r += 4); return r; }, a = room(1), b = room(-1); u.slipS = u.slipT > now - 1 && u.slipS ? -u.slipS : a >= b ? 1 : -1; u.slipD = [-y * u.slipS, x * u.slipS]; u.slipT = now + SIDE; u.pathT = 0;
    },
  };
}
