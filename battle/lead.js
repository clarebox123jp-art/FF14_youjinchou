/* 連線對戰：自己操作的角色先動。
   大家共同的位置（u.x、u.y）要等按鍵繞一圈（我 → 房主 → 每個人）才會變；這裡只在自己的畫面上，把「已經按了、還沒繞回來」的那一段路先走掉，
   差了多少只在「同一個按鍵」繞回來時比（我按下時在哪、大家算到這個按鍵時在哪），不會因為網路忽快忽慢就來回拉；
   而且走路中才補，停下來時差一點點就慢慢滑過去，不會一放開就彈回去（使用者 2026-12-29 19:04：「問答戰中走路會有點回彈」）。絕對不改戰鬥裡的數字，所以每台電腦算的結果還是一樣，打不打得中也以共同的位置為準。
     const lead = createLead();
     lead.key(x, y)      目前按的方向（和送出去的一樣，-1～1）；lead.root() 剛按了會站定的招式
     lead.heard(x, y, X, Y)  播到自己的這個方向了；X、Y 是播這一格之前共同的位置。用來量繞一圈要多久、差了多少
     lead.step(b, dt, stuck)  每張畫面一次；stuck 是現在沒有新的格子可以播（大家都停著），自己也停
     lead.show(b)        把 b.me 換成先走的樣子，回傳還原的函式；中間只能畫圖
     lead.reset()        換人、重來 */
const MAX = .5, SNAP = 170, PULL = 9, SLACK = 20, CREEP = 7, REST = 9;      // 最多先走幾秒的路、差多少直接對齊、差很多時每秒對齊的力道、差多少以內算小誤差、站著時每秒最多滑幾像素、站著時差多少以內先不動（下次走路再補）
export function createLead() {
  let T = 0, lag = .15, x = 0, y = 0, sent = [], path = [], at = null, me = null, sx = 0, sy = 0, rooted = 0, walk = 0, moved = -9, go = 0, face = null, cx = 0, cy = 0, ox = 0, oy = 0, still = 0;
  /* cx、cy：至今不是自己走出來的移動加起來；ox、oy：還欠多少沒對齊 */
  const reset = () => { sent = []; path = []; at = me = face = null; rooted = 0; moved = -9; go = 0; ox = oy = still = 0; };
  return {
    reset, get lag() { return lag; },
    key(X, Y) { if (X === x && Y === y) return; x = X; y = Y; sent.push({ t: T, x, y, at: at && { x: at.x - cx, y: at.y - cy } }); if (sent.length > 40) sent.shift(); },
    heard(X, Y, ux, uy) { const i = sent.findIndex((s) => s.x === X && s.y === Y); if (i < 0) return; const q = sent[i], v = Math.min(MAX, T - q.t); sent.splice(0, i + 1); lag += (v - lag) * .5; if (q.at && ux != null) { ox = ux - q.at.x - cx; oy = uy - q.at.y - cy; } },
    root() { rooted = T + lag + .05; },
    step(b, dt, stuck) {
      const u = b.me; if (u !== me || !u.alive || u.hidden || b.over) { reset(); if (!u.alive || u.hidden || b.over) return; me = u; at = { x: u.x, y: u.y }; sx = u.x; sy = u.y; walk = u.walk; }
      if (!stuck) T += dt;
      const p = Object.create(u), len = Math.hypot(x, y), flip = u.st.confuse ? -1 : 1, v = stuck || len <= .15 || T < rooted ? 0 : b.stride(u) * Math.min(1, len); go = v;
      const put = (o) => { p.x = o.x; p.y = o.y; };
      // 自己按的那一步，加上不是走路造成的移動（翻滾、衝刺、被打退）
      put(at); if (v) { b.slide(p, x / len * v * dt * flip, y / len * v * dt * flip); path.push({ t: T, x: p.x - at.x, y: p.y - at.y }); walk += v * dt; moved = T; const X = x * flip, Y = y * flip; face = u.foe?.dragon ? { face: u.face, dir: Math.abs(X) > .2 ? Math.sign(X) : u.dir } : Math.abs(X) > Math.abs(Y) * .7 ? { face: 2, dir: Math.sign(X) } : { face: Y < 0 ? 1 : 0, dir: u.dir }; }
      if (!u.moving) { const X = u.x - sx, Y = u.y - sy; p.x += X; p.y += Y; cx += X; cy += Y; } still = u.x === sx && u.y === sy && !v ? still + dt : 0; sx = u.x; sy = u.y; at = { x: p.x, y: p.y };
      // 應該在的位置：共同的位置，加上還沒繞回來的路。只有差很多（被擋住、走到一半被控制）才直接用它；兩邊都停好了就照共同的位置
      while (path.length && path[0].t < T - lag) path.shift();
      put(u); b.slide(p, path.reduce((s, q) => s + q.x, 0), path.reduce((s, q) => s + q.y, 0)); const ex = p.x - at.x, ey = p.y - at.y;
      if (still > lag + .15) { ox = u.x - at.x; oy = u.y - at.y; } else if (Math.hypot(ex, ey) > SLACK + v * .08) { ox = ex; oy = ey; }
      const o = Math.hypot(ox, oy); if (!o || stuck || !v && o <= REST) return; const k = o > SNAP ? o : o > SLACK * 1.6 ? o * (1 - Math.exp(-PULL * dt)) : Math.min(o, (v ? v * .3 : CREEP) * dt), X = ox / o * k, Y = oy / o * k; at.x += X; at.y += Y; cx += X; cy += Y; ox -= X; oy -= Y;
    },
    show(b) {
      const u = b.me; if (u !== me || !at) return () => {};
      const was = { x: u.x, y: u.y, moving: u.moving, walk: u.walk, face: u.face, dir: u.dir }, free = (!u.act || u.act.bot) && b.stride(u) > 0; u.x = at.x; u.y = at.y;
      if (free) { u.moving = go ? (go > 100 * (u.swift || 1) && !u.tired && !u.foe?.dragon ? "run" : "walk") : false; u.walk = walk; if (face && T - moved < lag + .1) Object.assign(u, face); }
      return () => Object.assign(u, was);
    },
  };
}
