/* 八隻龍王的畫面（規則在 dragon.js）：動作表、招式光影、震波、追蹤彈、漩渦、部位標記、詠唱條、聲音。
   圖在 dk8/：<龍>.webp 是 6 格 × 16 列的動作表（每格 112，腳底在 56,101，朝左），room_ 場地、fg_ 蓋在人前面的遮擋 */
import { sceneFile } from "./data/scenes.js";
import { CFG } from "./config.js";
import { FOES } from "./data/foes.js";
import { BODY, ROWS } from "./data/dragons.js";
import { dragonFX } from "./dragonfx.js";
import { clip, dragonRush, giantStep, loadClip, play, RUSH } from "./sound.js";

/* 走路：每走 STRIDE 換一格，和動作表上踩地那隻腳往後退的距離一樣，腳才不會滑。第 0 格左腳落地、第 3 格右腳落地（tools/dragonwalk.py） */
const STRIDE = 16, FEET = [-65, 6];
const CELL = 112, FX = 56, FY = 101, key = (code) => code.slice(3);
export const isDragon = (code) => code.startsWith("dk_");
export const mapFile = (map) => (isDragon(map) ? `dk8/room_${key(map)}.webp` : sceneFile(map, "sc") || `map/sc_${map}.webp`);
export const foeFile = (code) => (isDragon(code) ? `dk8/${key(code)}.webp` : `foe/${FOES[code]?.pic || code}.webp`);     // pic：借用別隻的圖（ox/round.js 的巨大版小怪）
export const dragonFiles = (map) => (isDragon(map) ? [`dk8/fg_${key(map)}.webp`] : []);
/* 和魔物同一類的動作借用龍的列：全隊機制的重擊、龍威 */
const SAME = { smash: "claw", raid: "roar" };
/* 出招和打中的聲音 */
const SND = { roar: ["roar", 1], orb: ["mz_bolt3", .7], ripple: ["Bpunch", .8], gone: ["Bwind", 1], fall: ["explode", .9], grab: ["Bdark", 1], wiggle: ["swing", .6], throw: ["Bpunch", 1.2], freed: ["ready", 1], shield: ["iron", 1], cast: ["Bsanct", 1.2], portal: ["Bdark", 1], lost: ["Bhell", .8], back: ["light", .8], part: ["crit", 1.3], adds: ["roar", .6] };

/* 龍息：每隻龍王只放一聲自己屬性的，噴完就淡出（吐息的畫面約 1.1 秒） */
const BREATH = { fire: ["Bfire", 1.8], water: ["tw53/tw21_s1.mp3", 1], grass: ["Bwind", 1.6], thunder: ["Bbolt", 1.8], earth: ["explode", .5], light: ["Bholy", 1.7], dark: ["darkorb-burst.m4a", .8], star: ["Bsanct", 1.7] };

export function createDragonDraw(c, { img, label, ring, text, mid, kick, dust }) {
  const ok = (i) => i?.complete && i.naturalWidth, TAU = Math.PI * 2;
  const pose = (u, T, b) => {
    const A = u.act; let k = "idle", f = Math.floor(T * 5) % 6;
    if (!u.alive) return ["death", Math.min(5, Math.floor((b.time - u.deadT) / .16))];
    if (u.down > 0 || u.st.stun || u.st.sleep || u.st.freeze) return ["hit", u.st.freeze ? 2 : 2 + Math.floor(T * 4) % 2];
    if (A) {
      k = A.k === "dk" ? A.anim : SAME[A.k] || "idle"; if (A.k === "dk" && A.ph === "land") return ["flight", Math.min(5, 4 + Math.floor((A.t - A.t0) / .2))];
      if (A.ph === "up") return ["flight", Math.min(3, Math.floor(A.t / .2))];
      if (A.f !== undefined && A.f !== null) return [k, A.f];
      return [k, A.t < A.wind ? Math.min(2, Math.floor(A.t / A.wind * 3)) : Math.min(5, 3 + Math.floor((A.t - A.wind) / Math.max(.2, A.dur - A.wind) * 3))];
    }
    if (u.hurt > .02) return ["hit", 1];
    if (u.moving) return ["move", Math.floor(u.walk / STRIDE) % 6];
    return [k, f];
  };
  /* 光影畫兩層：0 在龍腳下、1 在龍身上 */
  const light = (u, T, layer) => {
    const A = u.act, d = u.foe.dragon, s = u.h / BODY; if (A?.k !== "dk" || u.hidden) return;
    let a = A.anim, p = A.t / A.dur, o = {};
    if (A.fx) { p = (A.t - A.fx[0]) / (A.fx[1] - A.fx[0]); if (p <= 0 || p >= 1) return; }
    else if (a === "flight") { if (A.ph === "up") p = A.t / .85 * .5; else if (A.ph === "land") p = .5 + (A.t - A.t0) / .55 * .5; else return; }
    else if (a === "grab" || a === "homing" || a === "portal" || a === "ripple") return;
    if (A.far) o = { tx: Math.cos(A.way) * A.far / (s * -u.dir), ty: Math.sin(A.way) * A.far / s, fan: true };   // 光影和打得到的範圍同一個方向
    if (p > 0 && p < 1) dragonFX(c, { x: u.x, y: u.y, scale: s, face: -u.dir, p, t: T, action: a, color: d.col, layer, ...o });
  };
  function draw(u, T, b) { if (u.act?.anim === "breath") { const f = BREATH[key(u.code)]?.[0]; if (f?.includes(".")) loadClip(f); } // 蓄力時先下載
    const i = img(foeFile(u.code)); if (u.hidden || !ok(i)) return;
    const gone = u.alive ? 1 : Math.max(0, 1 - (b.time - u.deadT - 1.6) / .8); if (!gone) return;
    const [k, f] = pose(u, T, b), s = u.h / BODY * 2, w = CELL * s; light(u, T, 0);
    c.save(); c.globalAlpha = gone; c.translate(u.x + (u.hurt > .1 ? Math.sin(T * 90) * 2 : 0), u.y); c.scale(-u.dir, 1); c.imageSmoothingEnabled = false;
    c.drawImage(i, f * CELL, ROWS[k] * CELL, CELL, CELL, -FX * s, -FY * s, w, w); c.restore(); light(u, T, 1);
  }
  /* 地上的東西：震波、漩渦 */
  function ground(b, T) {
    for (const r of b.rings) { c.save(); c.globalAlpha = Math.min(1, (1 - r.r / r.max) * 2.5); for (const [w, col] of [[13, r.col + "44"], [6, r.col], [2, "#fff"]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r / 1.15, 0, 0, TAU); c.stroke(); } c.restore(); }
    const P = b.hole; if (P) { c.strokeStyle = "rgba(230,160,255,.45)"; c.lineWidth = 1.5; c.setLineDash([7, 7]); c.beginPath(); c.ellipse(P.x, P.y, 190, 165, 0, 0, TAU); c.stroke(); c.setLineDash([]); dragonFX(c, { x: P.x, y: P.y, scale: .5, p: .5, t: T, action: "portal", color: P.col, tx: 0, ty: 0 }); }
  }
  function sky(b, T) {
    for (const o of b.orbs) { const g = c.createRadialGradient(o.x, o.y, 0, o.x, o.y, 13); g.addColorStop(0, "#fff"); g.addColorStop(.3, o.col); g.addColorStop(1, o.col + "00"); c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = g; for (let i = 3; i >= 0; i--) { c.globalAlpha = 1 - i * .24; c.save(); c.translate(-o.vx * i * .022, -o.vy * i * .022); c.beginPath(); c.arc(o.x, o.y, 13 - i * 2, 0, TAU); c.fill(); c.restore(); } c.restore(); }
    for (const u of b.units) if (u.foe?.dragon && u.alive && !u.hidden) state(b, u);
  }
  function state(b, u) {
    const S = u.dk, A = u.act;
    /* 剛被打到的部位：外圈是剩下的耐久 */
    if (S) for (const p of S.parts) { const age = b.time - (p.hitT ?? -9); if (age > 1.1) continue; const s = u.h / BODY, x = u.x + p.x * s * -u.dir, y = u.y + p.y * s; c.save(); c.globalAlpha = Math.min(1, (1.1 - age) * 3); c.lineWidth = 5; c.strokeStyle = "rgba(20,12,8,.75)"; c.beginPath(); c.arc(x, y, 10, 0, TAU); c.stroke(); c.lineWidth = 3; c.strokeStyle = p.br ? "#ff5a4a" : "#ffd84a"; c.beginPath(); c.arc(x, y, 10, -Math.PI / 2, -Math.PI / 2 + TAU * (p.br ? 1 : p.hp / p.mh)); c.stroke(); label(p.br ? "破" : p.n, x, y + 4, p.br ? "#ffb0a0" : "#fff3c0", p.n.length > 1 ? 8 : 10); c.restore(); }
    const y = u.y + 16, bar = (n, v, col) => { c.fillStyle = "rgba(20,12,8,.85)"; c.fillRect(u.x - 61, y, 122, 9); c.fillStyle = col; c.fillRect(u.x - 60, y + 1, 120 * Math.max(0, Math.min(1, v)), 7); label(n, u.x, y + 24, "#ffe8b0", 12); };
    if (A?.bar && A.t < A.wind) bar(u === b.me ? u.foe.dragon.title : `${u.foe.dragon.title}　躲不掉，舉盾`, A.t / A.wind, "#ffd84a");
    else if (S?.sh) bar(u === b.me ? `結界　再撐 ${Math.ceil(S.sh - b.time)} 秒` : `結界　${Math.ceil(S.sh - b.time)} 秒內打破`, u.sh / (u.mh * CFG.dragon.shield), "#9fe0ff");
    else if (A?.ph === "hold") bar(u === b.me ? "按左鍵摔出去！" : A.T === b.me ? "連按攻擊掙脫！" : `打龍救${A.T.name}！`, A.hits / A.need, "#ff9a5a");
  }
  /* 玩家操作龍王時，瞄準的人或位置 */
  function aim(b, T) {
    const u = b.me; if (!u.alive || b.over || u.act?.ph === "hold") return; const up = u.act?.ph === "gone", t = up && !b.input.aim ? u.act.at || u : b.dragons.aimAt(u), r = t.man ? 19 : up ? 34 : 11, a = T * 1.6;
    c.save(); c.strokeStyle = t.man ? "#ffe27a" : "rgba(255,226,122,.75)"; c.lineWidth = 2.2; c.translate(t.x, t.y - 1); c.scale(1, .5); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, r, a + i * TAU / 4, a + i * TAU / 4 + .9); c.stroke(); } c.restore();
    if (up) label(u.act.wait ? "按左鍵落下" : "落下！", t.x, t.y - 30, "#ffe27a", 12);
  }
  /* 蓋在人前面的岩石、樹 */
  function front(b) { const f = dragonFiles(b.map)[0], i = f && img(f); if (ok(i)) { c.save(); c.imageSmoothingEnabled = false; c.drawImage(i, 0, 0, b.W, b.H); c.restore(); } }
  function on({ u, k, t, p }) {
    const s = SND[k], d = u.foe?.dragon; if (s) play(s[0], s[1], .05);
    if (k === "breath") { const [f, v] = BREATH[key(u.code)] || BREATH.fire; f.includes(".") ? clip(f, v, 1100) : play(f, v, .05); }
    if (k === "roar" || k === "fall" || k === "cast") kick(k === "roar" ? 8 : 12, k === "cast" ? .9 : 0);
    if (k === "ripple") kick(4, 0); if (k === "dash" || k === "throw") kick(9, 0);
    if (k === "fall") ring(u.x, u.y, 120, d.col, { ground: 1, dur: .5 });
    if (k === "part") { ring(u.x, mid(u), 70, "#ffd84a", { spark: 1, dur: .35 }); kick(7, 0); }
    if (k === "grab" || k === "lost" || k === "back") ring(t.x, t.y - 20, 44, d?.col || "#fa8dde", { dur: .4 });
    if (k === "adds") text({ x: u.x, y: u.y - u.h, text: "手下來幫忙了！", color: "#ffb0a0", big: 1 });
  }
  /* 巨人踏地：不管誰操作，龍王每次落腳都有聲音、小震動和塵土 */
  const gait = new Map(), rushes = new Map();
  /* 衝鋒的呼嘯：起跑前就由遠而近，起跑時掠過；蓄力中被打斷就收掉。三連衝每次各一聲 */
  function rush(u, b) {
    const A = u.act, on = A?.k === "dk" && A.anim === "dash", R = rushes.get(u);
    if (R && R.A !== A) { if (!R.gone) R.stop?.(); rushes.delete(u); }
    if (!on) return; if (rushes.has(u)) { if (A.t >= A.wind) R.gone = 1; return; }
    const late = A.t - (A.wind - RUSH); if (late < 0 || late > RUSH + .15) return;
    rushes.set(u, { A, gone: A.t >= A.wind, stop: dragonRush(u === b.me ? 1 : .9, (u.x / b.W - .5) * 1.2, u.dir, late) });
  }
  function steps(b) {
    for (const u of b.units) {
      if (!u.foe?.dragon) continue; rush(u, b);
      const g = u.alive && !u.hidden && u.moving && !u.act && !(u.down > 0) ? Math.floor(u.walk / STRIDE / 3) : -1, was = gait.get(u) ?? -1; gait.set(u, g);
      if (g < 0 || was < 0 || g === was) continue;
      giantStep(u === b.me ? 1 : .85, Math.max(-.6, Math.min(.6, (u.x / b.W - .5) * 1.2))); kick(3, 0); dust(u.x + FEET[g % 2] * u.h / BODY * -u.dir, u.y);
    }
  }
  return { draw, ground, sky, front, on, aim, steps };
}
