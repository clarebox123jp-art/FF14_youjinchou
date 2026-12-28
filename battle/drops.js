/* 戰場光球（使用者 2026-12-27）：開打後每 30 秒，HP、MP、耐力光球各一顆降落在隨機的可站位置，10 秒沒人吃就消失，一顆只能一個人吃。
   會員吃：恢復 25% HP、50% MP、50% 耐力。龍王吃：減傷 25% 10 秒、所有招式剩餘冷卻減半、移動和攻擊速度 +50% 10 秒。
   一般怪物和其他 BOSS 不會吃；打木樁、技能教學、龍王練習沒有光球。很多人同場的活動（crowd）要設 b.dropIn＝[{ z 區, r: [x, y, 寬, 高] }…] 才有，每一區各落一組，只有那一區的人吃得到。數值在 config.js 的 drop，畫面在 dropdraw.js。
   b.drops 是場上的光球 { k, x, y, t0 開始降落, land 落地, end 消失 }；時間暫停、爆發停頓時不倒數。 */
import { CFG, hopZ } from "./config.js";
import { DMath as Math } from "./dmath.js";

export const DROP = { hp: { n: "HP", col: "#ff6a7e", dk: "減傷" }, mp: { n: "MP", col: "#5fb0ff", dk: "冷卻" }, sta: { n: "耐力", col: "#ffd34a", dk: "加速" } };

export function createDrops(b, { rng, on, say, live, heal, addSt, spot, stand, reachable, dragons, W, H }) {
  const C = CFG.drop; b.drops = []; let clock = 0;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), isDk = (u) => !!u.foe?.dragon, auto = (u) => u.ai || b.auto;
  const fighting = () => (b.dropIn ? b.dropIn.length : !b.crowd) && !b.drill && live("e").some((e) => !e.foe?.dummy);
  function place(r) {
    if (r) for (let i = 0; i < 60; i++) { const p = { x: r[0] + 30 + rng() * (r[2] - 60), y: r[1] + 30 + rng() * (r[3] - 50) }; if (stand(p.x, p.y) && (i > 40 || b.drops.every((o) => dist(o, p) > 70))) return p; }
    const ok = reachable(b.units[0]);
    for (let i = 0; i < 120; i++) { const x = 40 + rng() * (W - 80), y = 60 + rng() * (H - 90); if (ok(x, y) && stand(x, y) && (i > 80 || b.drops.every((o) => dist(o, { x, y }) > 90))) return { x, y }; }
    return spot(W / 2, H * .6);
  }
  function fall() { for (const q of b.dropIn || [{}]) for (const k of Object.keys(DROP)) b.drops.push({ k, z: q.z, ...place(q.r), t0: b.time, land: b.time + C.fall, end: b.time + C.fall + C.last }); on("drop", {}); }
  /* 用得到嗎：電腦隊友只吃自己缺的；耐力光球留給自己操作的人（電腦隊友不耗耐力）。自己操作的人碰到就吃 */
  const lack = (u, k) => (k === "hp" ? u.hp / u.mh : k === "mp" ? u.mp / u.mm : 1);
  const mine = (u, o) => !o.z || (u.man ? u.side1 : u.pen || o.z) === o.z;
  const can = (u, o) => !u.held && mine(u, o) && hopZ(u) < 20 && (isDk(u) || u.man && (!auto(u) || lack(u, o.k) < 1)) && dist(u, o) < C.r + (isDk(u) ? u.rad : 0);
  function eat(u, o) {
    const D = DROP[o.k];
    if (isDk(u)) {
      if (o.k === "hp") addSt(u, "dr", 0, { sec: C.time, v: C.dr }); else if (o.k === "mp") dragons.hurry(u, C.cd); else addSt(u, "haste", 0, { sec: C.time, v: C.haste });
      say(u, o.k === "hp" ? `減傷 ${C.dr * 100}%！` : o.k === "mp" ? "冷卻時間減半！" : `速度 +${C.haste * 100}%！`, D.col, 1);
    } else if (o.k === "hp") heal(u, u.mh * C.hp, { by: u });
    else if (o.k === "mp") { const g = Math.min(u.mm - u.mp, u.mm * C.mp); u.mp += g; say(u, "MP +" + Math.round(g), D.col); }
    else { u.sta = Math.min(u.sm, u.sta + u.sm * C.sta); if (u.sta >= CFG.staBack) u.tired = false; say(u, `耐力 +${C.sta * 100}%`, D.col); }
    on("mark", { x: o.x, y: o.y, r: 40, col: D.col, snd: "coin" });
  }
  function tick(dt) {
    if (fighting() && (clock += dt) >= C.every) { clock -= C.every; fall(); }
    if (!b.drops.length) return;
    b.drops = b.drops.filter((o) => {
      if (b.time >= o.end) return false; if (b.time < o.land) return true;
      const u = b.units.filter((x) => x.alive && !x.hidden && can(x, o)).reduce((m, x) => (!m || dist(x, o) < dist(m, o) ? x : m), null);
      if (u) eat(u, o); return !u;
    });
  }
  /* 電腦操作的人和龍王要去吃哪一顆：來得及走到才去。隊友由最缺的那一個去；前 5 秒如果是真人比較缺，就先讓給他 */
  function want(u) {
    if (!b.drops.length) return null; const near = (o) => mine(u, o) && dist(u, o) < C.go && dist(u, o) / u.mv < o.end - b.time, need = (x, o) => lack(x, o.k) < C.need[o.k];
    return b.drops.filter((o) => near(o) && (isDk(u) || need(u, o) && !b.units.some((x) => x !== u && x.man && x.alive && !x.hidden && (auto(x) || b.time < o.land + 5) && dist(x, o) < C.go && lack(x, o.k) < lack(u, o.k)))).sort((p, q) => dist(p, u) - dist(q, u))[0] || null;
  }
  return { tick, want, fall };
}
