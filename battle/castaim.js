/* 詠唱時的目標圓圈（使用者 2026-12-30）：一邊唸一邊用滑鼠、手把右類比、手機拖曳移動範圍招式的落點。
   位置和半徑由引擎算（engine.js 的 casting），畫出來的圈就是放開時打得到的範圍：
     實線是現在放開的範圍，虛線是唸滿的範圍；唸滿後實線變成大的那一圈
   createSteer(…)：手把和觸控推著圓圈走；滑鼠直接指，不走這裡。createCastRing(c)：畫圓圈 */
import { CHANT_COL } from "./chant.js";

const SPEED = 430, step8 = (v, m) => Math.round(Math.max(0, Math.min(m, v)) / 8) * 8;      // 連線時瞄準的位置以 8 為單位送，自己畫的也一樣
export function createSteer() {
  let act = null, mark = null, stick = { x: 0, y: 0 }, drag = { x: 0, y: 0 }, moved = 0, last = null, stale = false, off = false;
  const chanting = (b) => { const A = b?.me.man && !b.me.ai && !b.watch && b.me.alive ? b.me.act : null; return A?.k === "cast" && A.T && A.hold ? A : null; };
  const clear = () => { act = mark = last = null; moved = 0; drag = { x: 0, y: 0 }; };
  return {
    chanting, clear,
    /* 這次詠唱中滑鼠動過：改成跟著滑鼠，不管原本有沒有鎖定 */
    get mouse() { return !!act && moved > 10; },
    /* 手把或觸控推到的位置，沒推過是 null */
    at: (b) => mark && { x: step8(mark.x, b.W), y: step8(mark.y, b.H), free: true },
    hover(x, y) { if (!act) return; if (last) moved += Math.hypot(x - last.x, y - last.y); last = { x, y }; if (moved > 10) mark = null; },
    stick(x, y) { stick = { x, y }; }, drag(x, y) { drag = { x, y }; },
    /* 每格一次，回傳這一格畫面上的左搖桿能不能拿來走路。唸之前就推著的左搖桿要先放開再推，才算移動圓圈 */
    step(b, dt, joy, aim) {
      const A = chanting(b), push = Math.hypot(joy.x, joy.y) > .08;
      if (!A) { if (act) clear(); if (!push) off = false; return !off; }
      if (A !== act) { clear(); act = A; stale = push; }
      if (!push) stale = false; const use = push && !stale; if (use) off = true;
      const x = stick.x + drag.x + (use ? joy.x : 0), y = stick.y + drag.y + (use ? joy.y : 0), d = Math.hypot(x, y); if (d < .05) return !off;
      const c = b.casting(b.me, aim), k = SPEED * dt * Math.min(1, d) / d; if (!c) return !off;
      mark ||= { x: c.x, y: c.y }; mark.x += x * k; mark.y += y * k; const u = b.me, X = mark.x - u.x, Y = mark.y - u.y, far = Math.hypot(X, Y), s = far > c.far ? c.far / far : 1;
      mark.x = Math.max(0, Math.min(b.W, u.x + X * s)); mark.y = Math.max(0, Math.min(b.H, u.y + Y * s)); moved = 0; last = null; return !off;
    },
  };
}

export function createCastRing(c) {
  let act = null, x = 0, y = 0, r = 0, born = 0;
  return (b, T, dt) => {
    const q = b.me.man && !b.over && b.casting?.(b.me, b.look); if (!q) { act = null; return; }
    const big = q.r * q.wide, now = q.full ? big : q.r; if (q.act !== act) { act = q.act; x = q.x; y = q.y; r = now; born = T; }
    const k = 1 - Math.exp(-dt * 28); x += (q.x - x) * k; y += (q.y - y) * k; r += (now - r) * (1 - Math.exp(-dt * 14));
    const [col, lite] = CHANT_COL[q.el] || CHANT_COL.light, a = Math.min(1, (T - born) / .15), arc = (R) => { c.beginPath(); c.arc(x, y, R, 0, 7); };
    c.save(); c.globalAlpha = a;
    c.fillStyle = `rgba(${col},${q.full ? .26 : .17})`; arc(r); c.fill();
    c.lineWidth = 5; c.strokeStyle = "rgba(20,12,8,.45)"; arc(r); c.stroke(); c.lineWidth = q.full ? 3.4 : 2.4; c.strokeStyle = `rgba(${lite},${q.full ? .8 + .2 * Math.sin(T * 9) : .95})`; arc(r); c.stroke();
    if (!q.full && big > q.r + 1) { c.setLineDash([11, 9]); c.lineDashOffset = -T * 16; c.lineWidth = 4.5; c.strokeStyle = "rgba(20,12,8,.4)"; arc(big); c.stroke(); c.lineWidth = 2.2; c.strokeStyle = `rgba(${lite},.9)`; arc(big); c.stroke(); c.setLineDash([]); }
    c.fillStyle = `rgb(${lite})`; c.strokeStyle = "rgba(20,12,8,.75)"; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.save(); c.translate(x, y); c.rotate(i * Math.PI / 2 + T * .8); c.beginPath(); c.moveTo(5, 0); c.lineTo(12, -3.4); c.lineTo(26, 0); c.lineTo(12, 3.4); c.closePath(); c.stroke(); c.fill(); c.restore(); }
    c.restore();
  };
}
