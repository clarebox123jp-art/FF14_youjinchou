/* 答錯區的副本機制（使用者 2026-12-28 要求「把 FF 副本中常見機制也放進去」）：鋼鐵、月環、分攤、散開、擊退、連線、踩塔，23:20 加上死刑。只用通用機制，不重現特定副本。
   每一群怪各自輪流出，由龍王讀條施放。分攤、散開、擊退、連線站錯即死（使用者指定）；鋼鐵、月環站錯扣 50% 最大 HP，加一層易傷（使用者 2026-12-29 18:20，每層受傷 +25%）；踩塔有空塔時全區每人被打一下（50%）。
   死刑是一下很重的傷害（最大 HP 的 150% 起算，照樣被坦克減半、防禦、減傷、護盾往下減，翻滾躲不掉）。使用者 2026-12-29 18:18：「死刑的分攤只能坦克」「其它職業靠近會被秒殺」。
   那一區有坦克就點坦克，別的坦克站進紅圈可以平分；沒有坦克就點一般人，只能自己舉盾，沒有人能分攤。除了被點名的人，不是坦克的人在紅圈裡就即死。
   這裡和 round.js 一樣要每台電腦算出相同結果：不可以用 Math.random、hypot、sin。畫面在 mechfx.js */
export const MECH = {
  iron: { n: "鋼鐵", tip: "快離開圓圈！" }, donut: { n: "月環", tip: "躲進中間的圈裡！" }, stack: { n: "分攤", tip: "到有箭頭的人身邊集合！", two: 1 }, spread: { n: "散開", tip: "和別人拉開距離！", two: 1 },
  knock: { n: "擊退", tip: "", }, tether: { n: "連線", tip: "和連著的人拉遠，把線扯斷！", two: 1 }, tower: { n: "踩塔", tip: "每座塔都要有人站！" }, bust: { n: "死刑", tip: "" },
};
export const CAST = 4.2, REST = 4.5, FIRST = 4, PUSH = 220, SPIKE = 34, CUT = 200, SHARE = 62, APART = 44, TOWER = 40, BUST = 56, LOAD = 3;      // 讀條、間隔、第一個幾秒後出、擊退距離、尖刺寬、連線要拉多遠、分攤圈、散開圈、塔、死刑的紅圈、死刑算幾下
const d2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* zone [x, y, w, h]、men() 這一區還站著的人、own() 固定種子的亂數、hit(u) 即死、sear(u) 扣 50% HP 加一層易傷、slap(u) 打一下、bust(u, load) 打很重的一下（傳回有沒有撐住）、slide(u, dx) 推人、boss 龍王、say(事件) */
export function createMech({ zone: [X, Y, W, H], men, own, hit, sear, slap, bust, slide, boss, say }) {
  const list = Object.keys(MECH).map((k) => [own(), k]).sort((a, b) => a[0] - b[0]).map((p) => p[1]), mid = { x: X + W / 2, y: Y + H / 2 }, wide = H > 250; let i = 0, wait = FIRST, cur = null;
  const pick = (L, n) => L.map((u) => [own(), u]).sort((a, b) => a[0] - b[0] || a[1].no - b[1].no).slice(0, n).map((p) => p[1]);
  const inside = (p, m = 26) => ({ x: clamp(p.x, X + m, X + W - m), y: clamp(p.y, Y + m, Y + H - m) });
  function start() {
    const L = men(), n = L.length; if (!n) return; let k; do k = list[i++ % list.length]; while (n < 2 && MECH[k].two);
    const m = cur = { k, t: 0, end: CAST, L, tip: MECH[k].tip, plan: new Map(), hurt: [], over: false }, bs = boss;
    if (k === "iron") { Object.assign(m, inside(bs, 60)); m.r = wide ? 175 : 150; }
    if (k === "donut") { Object.assign(m, inside(bs, 70)); m.r = wide ? 80 : 64; }
    if (k === "stack") { m.on = pick(L, 1)[0]; m.need = Math.min(8, Math.ceil(n * .6)); if (n > 1) m.need = Math.max(2, m.need); m.tip = `${m.need} 人集合，一起分攤！`; }
    if (k === "spread") m.on = pick(L, 8);
    if (k === "knock") { m.dir = own() < .5 ? -1 : 1; m.tip = `會被推向${m.dir < 0 ? "左" : "右"}邊，先往${m.dir < 0 ? "右" : "左"}站！`; }
    if (k === "tether") { const P = pick(L, 8); m.pairs = []; for (let j = 0; j + 1 < P.length; j += 2) m.pairs.push({ a: P[j], b: P[j + 1], cut: false }); }
    if (k === "tower") { const c = clamp(Math.round(n * .6), 1, 4); m.towers = Array.from({ length: c }, (_, j) => ({ x: X + W * (j + .5) / c + (own() - .5) * 50, y: Y + H * (wide ? .25 + own() * .5 : .35 + own() * .3) })); }
    if (k === "bust") {
      const tanks = L.filter((u) => u.tank); m.tanks = tanks.length > 0; m.on = pick(m.tanks ? tanks : L, tanks.length > 1 && n >= 12 ? 2 : 1); const who = m.on.map((u) => u.name).join("、"), aid = tanks.length > m.on.length;
      m.mine = aid ? "你被點名了！快結束時舉盾，別的坦克可以來平分" : "你被點名了！離開人群，快結束時舉盾"; m.tank = `坦克靠近 ${who} 一起平分！`; m.tip = `離開 ${who} 的紅圈，留在裡面會即死！`;
    }
    /* 電腦練習生要站哪裡；每次大約十二分之一的人會忘記做 */
    L.forEach((u, j) => { if (!u.ai) { own(); own(); return; } const lazy = own() < .08, r = own(); if (!lazy) m.plan.set(u, place(m, u, j, r)); }); say("mech", { m, ph: "start" });
  }
  function place(m, u, j, r) {
    if (m.k === "iron") { const left = m.x - X, right = X + W - m.x, go = left < m.r + 30 ? 1 : right < m.r + 30 ? -1 : u.x < m.x ? -1 : 1; return () => (d2(u, m) > (m.r + 14) ** 2 ? null : inside({ x: m.x + go * (m.r + 34), y: u.y })); }
    if (m.k === "donut") return () => ({ x: m.x + (r - .5) * m.r, y: m.y + (j % 3 - 1) * 16 });
    if (m.k === "stack") return () => (u === m.on ? { x: u.x, y: u.y } : { x: m.on.x + (r - .5) * 50, y: m.on.y + (j % 3 - 1) * 14 });
    if (m.k === "spread") { const s = m.L.indexOf(u), c = Math.min(6, m.L.length), rows = Math.ceil(m.L.length / c); return () => inside({ x: X + W * (s % c + .5) / c, y: Y + H * (Math.floor(s / c) + .5) / rows }); }
    if (m.k === "knock") return () => { const x = m.dir < 0 ? X + W - 30 - r * 200 : X + 30 + r * 200; return m.dir < 0 ? (u.x > X + PUSH + SPIKE + 20 ? null : { x, y: u.y }) : u.x < X + W - PUSH - SPIKE - 20 ? null : { x, y: u.y }; };
    if (m.k === "tether") { const p = m.pairs.find((p) => p.a === u || p.b === u); if (!p) return () => null; const o = p.a === u ? p.b : p.a, s = u.x < o.x || u.x === o.x && u.no < o.no ? -1 : 1; return () => (p.cut ? null : inside({ x: u.x + s * 90, y: u.y })); }
    if (m.k === "bust") {
      if (m.on.includes(u)) return () => (m.end - m.t > 1.2 ? null : m.end - m.t > (r < .3 ? .15 : .6) ? { stay: 1 } : { guard: 1 });      // 三成會抓到完美防禦
      if (u.tank && r < .7) return () => ({ x: m.on[0].x + (r - .35) * 60, y: m.on[0].y + (j % 3 - 1) * 14 });      // 沒被點名的坦克大多會去幫忙平分
      return () => { const o = m.on.find((o) => o.alive && d2(o, u) < (BUST + 16) ** 2); return o ? inside({ x: u.x + (u.x < o.x || u.x === o.x && j % 2 ? -1 : 1) * 60, y: u.y + (u.y < o.y ? -1 : 1) * 40 }) : null; };
    }
    const T = m.towers[j % m.towers.length]; return () => ({ x: T.x + (r - .5) * 30, y: T.y + 4 });
  }
  function land() {
    const m = cur, L = men(), bad = new Set(); m.over = true; m.t = 0;
    if (m.k === "iron") for (const u of L) if (d2(u, m) < m.r ** 2) bad.add(u);
    if (m.k === "donut") for (const u of L) if (d2(u, m) > m.r ** 2) bad.add(u);
    if (m.k === "stack" && m.on.alive) { const In = L.filter((u) => d2(u, m.on) <= SHARE ** 2); if (In.length < Math.min(m.need, L.length)) In.concat(m.on).forEach((u) => bad.add(u)); }
    if (m.k === "spread") for (const a of m.on) if (a.alive) for (const u of L) if (u !== a && d2(u, a) < APART ** 2) { bad.add(u); bad.add(a); }
    if (m.k === "tether") for (const p of m.pairs) if (!p.cut && p.a.alive && p.b.alive) { bad.add(p.a); bad.add(p.b); }
    if (m.k === "tower") { m.towers.forEach((q) => { q.ok = L.some((u) => d2(u, q) <= TOWER ** 2); }); if (m.towers.some((q) => !q.ok)) { L.forEach((u) => { if (slap(u)) m.hurt.push(u); }); say("mech", { m, ph: "end", ok: false }); return; } }
    if (m.k === "bust") {
      const load = new Map(); m.slain = [];      // 先算好每個坦克（和被點名的人）要扛幾下，兩個紅圈疊在一起就加起來
      for (const o of m.on) if (o.alive) { const In = L.filter((u) => u === o || d2(u, o) <= BUST ** 2), T = In.filter((u) => u === o || u.tank); for (const u of T) load.set(u, (load.get(u) || 0) + LOAD / T.length); for (const u of In) if (!u.tank && !m.on.includes(u)) bad.add(u); }
      for (const u of L) if (load.has(u)) { if (!bust(u, load.get(u))) m.hurt.push(u); } else if (bad.has(u) && hit(u)) { m.hurt.push(u); m.slain.push(u); } const ok = !m.hurt.length;
      say("mech", { m, ph: "end", ok }); return;
    }
    if (m.k === "knock") { m.push = L; return; } finish(m, bad);
  }
  function finish(m, bad) { const f = m.k === "iron" || m.k === "donut" ? sear : hit; for (const u of men()) if (bad.has(u) && f(u)) m.hurt.push(u); say("mech", { m, ph: "end", ok: !bad.size }); }
  return {
    get cur() { return cur; }, stop() { cur = null; },
    step(dt, left) {
      if (!cur) { if (left > CAST + 1.5 && (wait -= dt) <= 0 && (!boss.act && !boss.hidden || wait < -2.5) && !boss.hidden && !(boss.down > 0)) { start(); if (cur) { boss.act = { k: "dk", anim: "cast", t: 0, dur: CAST, wind: CAST, fx: [0, CAST] }; boss.rest = CAST + .8; } } return; } const m = cur; m.t += dt;
      if (!m.over) { if (m.k === "tether") for (const p of m.pairs) if (!p.cut && d2(p.a, p.b) > CUT ** 2) p.cut = true; if (m.t >= m.end) land(); return; }
      if (m.push) { for (const u of m.push) if (u.alive) slide(u, m.dir * PUSH * dt / .4); if (m.t >= .4) { const bad = new Set(m.push.filter((u) => u.alive && (m.dir < 0 ? u.x < X + SPIKE : u.x > X + W - SPIKE))); m.push = null; finish(m, bad); } return; }
      if (m.t > .9) { cur = null; wait = REST; }
    },
    /* 電腦要往哪走：算好路程，快來不及了才動身；到了就站著等。null 是照常打怪，{ guard } 是舉盾 */
    goal(u) { const m = cur; if (!m || m.over) return null; const f = m.plan.get(u); if (!f) return null; const g = f(); if (!g || g.guard) return g; if (g.stay) return true; const d = Math.sqrt(d2(u, g)); return m.end - m.t > d / 105 + .7 ? null : d < 9 ? true : g; },
  };
}
