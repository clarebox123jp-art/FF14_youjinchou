/* 福袋爭奪戰（使用者 2026-12-29）：撿福袋的人用三招和道具球互相搶。主辦人可以開關（cfg.war），預設關閉；關掉時這個檔案什麼都不做，隨機數也不會多用。
   三招取代 1、2 和極限爆發，各冷卻 20 秒：
     衝撞  面向的直線前方所有人推飛去撞牆，暈 1 秒（自己也往前衝一小段）
     無敵  5 秒內不會被推飛和炸暈
     招風  掉落中和地上的福袋、元寶都快速飛向自己
   每 10 秒在隨機位置掉三種球各一顆（原文三種並列，照字面三種都掉），沒撿的留到下一題：
     加速球、無敵球  撿到存成指令（按鍵 4、5），隨時可用，同一種最多存一個
     定時炸彈球      頭上倒數 10 秒，碰到人就傳過去，傳出的人 2 秒內不會再接到；時間到炸開，半徑 5 個人物寬，炸到的人推飛撞牆、暈 3 秒
   每台電腦各自算，所以只能用 own()（同種子）和四則運算，不可以用 Math.random、hypot、sin。
   Claude 訂的數值：推飛速度、衝撞的寬度、接到炸彈後 0.4 秒才能傳出去、炸彈中心的人自己也會飛 */
export const WAR = { cd: 20, stun: 1, safe: 5, fast: 10, speed: 1.5, every: 10, fuse: 10, free: 2, hold: .4, range: 200, boom: 3, fly: 920, lane: 36, dash: 130, touch: 36, pull: 1250 };
/* 畫面上的按鈕。i 是圖示，c 是底色 */
export const KIT = { active1: { n: "衝撞", s: "推飛前方", i: "💥", c: "#c8502a" }, active2: { n: "無敵", s: `${WAR.safe} 秒`, i: "🛡️", c: "#2c6fc0" }, burst: { n: "招風", s: "吸福袋", i: "🌀", c: "#1f9478" } };
export const MORE = { fast: { n: "加速", s: `${WAR.fast} 秒`, i: "⚡", key: "4" }, shell: { n: "無敵", s: `${WAR.safe} 秒`, i: "🌟", key: "5" } };
const ORBS = ["fast", "shell", "bomb"], sq = (x) => x * x;

/* o：{ b 引擎, men, spot() 隨機落點, own 隨機數, bags, on(u) 這個人現在能不能玩, say(k, d) } */
export function createWar({ b, men, spot, own, bags, on, say, slow }) {
  const orbs = []; let next = WAR.every, room = false;
  for (const u of men) u.war = { cd: { active1: 0, active2: 0, burst: 0 }, have: { fast: false, shell: false }, fast: 0, safe: 0, bomb: 0, got: 0, free: 0, fly: null, wait: 1 + (u.no % 7) * .3 };
  const L = () => men.filter(on), safe = (u) => u.war.safe > b.time, dizzy = (u) => !!u.st.stun || !!u.war.fly, face = (u) => (u.face === 2 ? [u.dir < 0 ? -1 : 1, 0] : u.face === 1 ? [0, -1] : [0, 1]);
  function shove(u, x, y, sec, by) {
    if (safe(u)) { say("block", { u }); return; } const d = Math.sqrt(x * x + y * y) || 1; u.act = u.dash = u.chg = null; u.sit = false; u.war.fly = { x: x / d, y: y / d, t: 0, sec, by }; u.st.stun = { t: sec, len: sec }; say("fly", { u, by });
  }
  /* 按下一招；傳回有沒有用出去 */
  function use(u, k) {
    if (!on(u) || dizzy(u)) return false; const W = u.war;
    if (k === "fast" || k === "shell") { if (!W.have[k]) return true; W.have[k] = false; if (k === "fast") W.fast = b.time + WAR.fast; else W.safe = Math.max(W.safe, b.time + WAR.safe); say(k, { u }); return true; }
    if (!(k in W.cd)) return false; if (W.cd[k] > b.time) return false; W.cd[k] = b.time + WAR.cd; u.sit = false;
    if (k === "active2") { W.safe = Math.max(W.safe, b.time + WAR.safe); say("shell", { u }); }
    else if (k === "burst") { for (const o of bags) { o.to = u; o.land = Math.min(o.land, b.time + .18); } say("wind", { u, n: bags.length }); }
    else { const [x, y] = face(u); say("ram", { u, x, y, x0: u.x, y0: u.y }); for (const p of L()) { if (p === u) continue; const ax = p.x - u.x, ay = p.y - u.y, f = ax * x + ay * y, s = Math.abs(ax * y - ay * x); if (f > -8 && s <= WAR.lane) shove(p, x, y, WAR.stun, u); } u.act = null; W.dash = { x, y, left: WAR.dash }; }
    return true;
  }
  function boom(u) {
    u.war.bomb = 0; say("boom", { u, x: u.x, y: u.y });
    for (const p of L()) { let x = p.x - u.x, y = p.y - u.y; if (x * x + y * y > sq(WAR.range)) continue; if (p === u || !x && !y) { x = own() < .5 ? -1 : 1; y = (own() - .5) * .6; } shove(p, x, y, WAR.boom, u); }
  }
  /* 往前推；被牆或柵欄擋住就停下來 */
  function push(u, x, y, d) { const X = u.x, Y = u.y; b.slide(u, x * d, y * d); return (u.x - X) * x + (u.y - Y) * y < d * .7; }
  return {
    orbs, use, on, get bombs() { return men.filter((u) => u.war.bomb); }, left: (u, k) => Math.max(0, u.war.cd[k] - b.time),
    /* 每一格算一次。falling：現在是不是福袋掉落的時間 */
    step(dt, falling) {
      if (falling && !room) { room = true; next = b.time + (falling === 2 ? 2 : WAR.every); }
      if (falling && b.time >= next) { next += WAR.every; ORBS.forEach((k, i) => orbs.push({ k, ...spot(), land: b.time + .9 + i * .15 })); say("orbs"); }
      for (const u of men) {
        const W = u.war; u.swift = W.fast > b.time ? WAR.speed : 1;
        if (W.dash) { const d = Math.min(W.dash.left, WAR.fly * dt); if (dizzy(u) || push(u, W.dash.x, W.dash.y, d) || (W.dash.left -= d) <= 0) W.dash = null; }
        const F = W.fly; if (F) { F.t += dt; u.st.stun = { t: F.sec, len: F.sec }; u.moving = false; if (push(u, F.x, F.y, WAR.fly * dt) || F.t > 1.2) { W.fly = null; say("crash", { u, by: F.by, sec: F.sec, x: F.x, y: F.y, X: u.x, Y: u.y }); } }
      }
      for (const o of bags) if (o.to !== undefined) { const u = o.to, x = u.x - o.x, y = u.y - o.y, d = Math.sqrt(x * x + y * y), v = Math.min(d, WAR.pull * dt); if (d > 0) { o.x += x / d * v; o.y += y / d * v; } }
      const P = L();
      for (let i = orbs.length; i--;) {
        const o = orbs[i]; if (b.time < o.land) continue; let w = null, wd = sq(28);
        for (const u of P) { const W = u.war; if (o.k === "bomb" ? W.bomb || W.free > b.time : W.have[o.k]) continue; const d = sq(u.x - o.x) + sq(u.y - o.y); if (d < wd) { w = u; wd = d; } }
        if (!w) continue; orbs.splice(i, 1); if (o.k === "bomb") { w.war.bomb = b.time + WAR.fuse; w.war.got = b.time; } else w.war.have[o.k] = true; say("orb", { u: w, o: o.k });
      }
      for (const u of P) {
        const W = u.war; if (!W.bomb) continue; if (b.time >= W.bomb) { boom(u); continue; } if (b.time < W.got + WAR.hold) continue;
        let w = null, wd = sq(WAR.touch); for (const p of P) { if (p === u || p.war.bomb || p.war.free > b.time) continue; const d = sq(p.x - u.x) + sq(p.y - u.y); if (d < wd) { w = p; wd = d; } }
        if (w) { w.war.bomb = W.bomb; w.war.got = b.time; W.bomb = 0; W.free = b.time + WAR.free; say("pass", { u, w }); }
      }
      for (const u of P) if (u.bot && (u.war.wait -= dt) <= 0) { u.war.wait = slow ? 2 + own() * 2.5 : .7 + own() * .8; if (!dizzy(u)) brain(u, P); }
    },
    /* 電腦角色要往哪走：身上有炸彈就去追人，不然看有沒有想撿的球 */
    goal(u) {
      let g = null, d = 1e9; if (u.war.bomb) { for (const p of L()) { if (p === u || p.war.bomb || p.war.free > b.time) continue; const v = sq(p.x - u.x) + sq(p.y - u.y); if (v < d) { g = p; d = v; } } return g; }
      d = sq(170); for (const o of orbs) { if (o.k === "bomb" || u.war.have[o.k] || b.time < o.land - .5) continue; const v = sq(o.x - u.x) + sq(o.y - u.y); if (v < d) { g = o; d = v; } } return g;
    },
  };
  function brain(u, P) {
    const W = u.war, ok = (k) => W.cd[k] <= b.time, near = P.some((p) => p !== u && p.war.bomb && p.war.bomb - b.time < 2 && sq(p.x - u.x) + sq(p.y - u.y) < sq(WAR.range)), r = own() * (slow ? 3 : 1);      // 試玩的練習生想得慢、也少用招
    if ((near || W.bomb && W.bomb - b.time < 1.5) && !safe(u)) { if (W.have.shell) return use(u, "shell"); if (ok("active2") && r < .6) return use(u, "active2"); }
    if (W.have.fast && r < .3) return use(u, "fast"); if (ok("burst") && bags.length > 2 && r < .16) return use(u, "burst");
    if (ok("active1") && r < .3) { const [x, y] = face(u); if (P.some((p) => { const ax = p.x - u.x, ay = p.y - u.y, f = ax * x + ay * y; return p !== u && f > 10 && f < 260 && Math.abs(ax * y - ay * x) < WAR.lane; })) use(u, "active1"); }
  }
}
