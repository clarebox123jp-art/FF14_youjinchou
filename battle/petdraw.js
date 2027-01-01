/* 召喚獸的畫面（規則在 pets.js）：本體、剩餘時間條、衝過去打／補血／代擋的動作。本體只跟著召喚者，隊友身邊不畫（使用者 2026-12-29） */
import { PETS } from "./data/pets.js";
const S = 96, DUR = .5;
export const petFile = (k, act) => `pet/${PETS[k].file || k}${act ? "_" + act : ""}.webp`;
export const petFiles = (k) => (PETS[k].man ? PETS[k].man.map((a) => petFile(k, a)) : [petFile(k)]);
export function createPetDraw(c, { img, ring, text, say, mid, still }) {
  const ok = (i) => i?.complete && i.naturalWidth, beams = [], shows = [];      // shows：機械師的機器人正在做的事（亂槍、丟炸彈、能量罩）
  const size = (p, b) => (PETS[p.k].man ? b.size : b.zoom), muzzle = (p, dir, b) => ({ x: p.x + dir * PETS[p.k].h * .42 * size(p, b), y: p.y - PETS[p.k].h * .42 * size(p, b) * (p.self ? .75 : 1) });
  const sprite = (k, row, col, x, foot, h, a = 1) => { const i = img(petFile(k)); if (!ok(i)) return; const z = h / S; c.save(); c.globalAlpha *= a; c.imageSmoothingEnabled = h < 30; c.drawImage(i, col * S, row * S, S, S, x - h / 2, foot - PETS[k].base * z, h, h); c.restore(); };
  /* 血紅戰甲的動作 [圖, 列, 格, 方向]：機械師的普攻、重擊、招式都由牠做。攻擊圖三列：火焰拳、光束、全力爆發 */
  const pose = (p, T) => {
    const u = p.u, A = u.act?.bot === p ? u.act : null, s = shows.findLast((s) => s.p === p && s.t < .45), run = Math.hypot(p.vx, p.vy || 0), dir = Math.sign((A?.to || s?.u || p).x - p.x) || (Math.abs(p.vx) > 14 ? Math.sign(p.vx) : u.dir);
    if (A?.k === "atk") return ["atk", A.i === 3 ? 2 : A.i === 2 ? 1 : 0, A.t < A.at ? Math.min(1, Math.floor(A.t / A.at * 2)) : Math.min(3, 2 + Math.floor((A.t - A.at) / (A.dur - A.at) * 2)), dir];
    if (A?.k === "skill") return ["atk", A.slot === "burst" ? 2 : A.slot === "active2" ? 1 : 0, Math.min(3, 1 + Math.floor(A.t / A.dur * 3)), dir];
    if (s) return ["atk", s.how === "dome" ? 2 : s.how === "shoot" ? 1 : 0, s.t < .15 ? 2 : 3, dir];
    if (A) return ["chant", 2, Math.floor(T * 8) % 4, dir];
    if (u.chg?.t >= .25) return ["atk", 2, 0, dir];
    return [run > 100 ? "run" : "walk", run > 14 ? Math.abs(p.vy || 0) > Math.abs(p.vx) * 1.4 ? (p.vy < 0 ? 1 : 0) : 2 : u.face, run > 14 ? Math.floor(T * 9) % 4 : 1, dir];
  };
  const mech = (p, x, foot, h, a, T) => {
    const [act, row, col, dir] = pose(p, T), pic = img(petFile(p.k, act)), i = ok(pic) ? pic : img(petFile(p.k, "walk")); if (!ok(i)) return; const S = i.naturalWidth / 4;
    c.save(); c.globalAlpha *= a; c.translate(x, foot); if (dir < 0 && (row === 2 || act === "atk")) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(i, col * S, row * S, S, S, -h / 2, -h * PETS[p.k].base / 96, h, h); c.restore();
  };
  /* 現在畫在哪裡：平常在召喚者旁邊，做動作時去目標那裡再回來 */
  const where = (p, b) => {
    const g = p.go; if (!g) return { x: p.x, y: p.y, k: 0 }; const q = Math.min(1, (b.time - g.t0) / DUR), k = Math.sin(Math.min(1, q * 1.1) * Math.PI) ** .7 || 0, d = g.how === "heal" ? .72 : 1, side = p.x < g.t.x ? -1 : 1, X = g.t.x + side * (g.how === "guard" ? 0 : 24), Y = g.t.y + (g.how === "guard" ? 4 : 2);
    return { x: p.x + (X - p.x) * k * d, y: p.y + (Y - p.y) * k * d, k, dir: g.t.x > p.x ? 1 : -1 };
  };
  function one(p, b, T) {
    const D = PETS[p.k], w = where(p, b), age = b.time - p.born, left = p.end - b.time, pop = Math.min(1, age * 4), h = D.h * size(p, b) * pop * (1 + w.k * .16), bob = still ? 0 : Math.sin(T * 3 + p.ph * 2) * 3, foot = w.y - (D.fly ? D.fly + bob : 0);
    const go = Math.abs(p.vx) > 14 || w.k > .05, aimed = shows.findLast((s) => s.p === p && s.t < .5), dir = aimed && Math.sign(aimed.u.x - p.x) || w.dir || Math.sign(p.vx) || p.u.dir, row = go || aimed || p.u.act ? (dir > 0 ? 3 : 2) : 0, a = left < 2 ? .6 + .4 * Math.sin(T * 12) : 1;
    c.fillStyle = "rgba(12,16,8,.32)"; c.beginPath(); c.ellipse(w.x, w.y, 14 * b.zoom, 5 * b.zoom, 0, 0, 7); c.fill();
    const g = c.createRadialGradient(w.x, foot - h * .45, 2, w.x, foot - h * .45, h * .7); g.addColorStop(0, D.col + (w.k ? "88" : "44")); g.addColorStop(1, D.col + "00"); c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = g; c.fillRect(w.x - h, foot - h * 1.3, h * 2, h * 2); c.restore();
    if (D.man) mech(p, w.x, foot, h, a, T); else sprite(p.k, row, Math.floor(T * (go ? 9 : 5)) % 4, w.x, foot, h, a);
    if (p.all > 3) { c.fillStyle = "rgba(20,12,8,.8)"; c.fillRect(w.x - 15, w.y + 5, 30, 4); c.fillStyle = D.col; c.fillRect(w.x - 14, w.y + 6, 28 * Math.max(0, Math.min(1, left / p.all)), 2); }
  }
  return {
    things: (b, T) => b.pets.map((p) => ({ y: where(p, b).y, draw: () => one(p, b, T) })),
    /* 召喚獸和目標之間的光 */
    sky(b, T, dt) {
      for (const s of shows) {
        s.t += dt; const u = s.u, Y = mid(u), dir = Math.sign(u.x - s.p.x) || 1, m = muzzle(s.p, dir, b); c.save(); c.lineCap = "round";
        if (s.how === "shoot") {      // 亂槍：一道尾巴細、頭部亮的曳光，槍口和打中的地方各一團火花
          const q = Math.min(1, s.t / .1), a = 1 - s.t / .28, d = Math.hypot(u.x - m.x, Y - m.y) || 1, nx = -(Y - m.y) / d, ny = (u.x - m.x) / d, X = m.x + (u.x - m.x) * q, Z = m.y + (Y - m.y) * q; c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.max(0, a);
          for (const [w, col] of [[6, "#ff3a2a"], [2.4, "#fff0b0"]]) { c.fillStyle = col; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(X + nx * w, Z + ny * w); c.lineTo(X + (u.x - m.x) / d * 10, Z + (Y - m.y) / d * 10); c.lineTo(X - nx * w, Z - ny * w); c.fill(); }
          for (const [x, y, r] of [[m.x, m.y, 13], ...(q === 1 ? [[u.x, Y, 24]] : [])]) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "#fff"); g.addColorStop(.35, "#ffb040"); g.addColorStop(1, "rgba(255,50,30,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
        } else if (s.how === "bomb" && u.alive && !u.hidden) {      // 炸彈：機器人拋過去，黏在敵人身上倒數
          const q = Math.min(1, s.t / .4), x = m.x + (u.x - m.x) * q, y = m.y + (Y - m.y) * q - Math.sin(q * Math.PI) * 60, left = s.sec - s.t, on = q === 1 && Math.sin(s.t * (left < 3 ? 26 : 9)) > 0, r = 8 * (on ? 1.12 : 1);
          if (on) { const g = c.createRadialGradient(x, y, 0, x, y, 26); g.addColorStop(0, "rgba(255,90,60,.8)"); g.addColorStop(1, "rgba(255,40,30,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, 26, 0, 7); c.fill(); }
          c.fillStyle = "#1a0408"; c.beginPath(); c.arc(x, y, r + 2, 0, 7); c.fill(); c.fillStyle = "#b3141f"; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = on ? "#fff0a0" : "#ff9a2a"; c.beginPath(); c.arc(x, y, r * .42, 0, 7); c.fill(); c.fillStyle = "rgba(255,190,170,.8)"; c.beginPath(); c.ellipse(x - r * .4, y - r * .5, r * .3, r * .18, -.6, 0, 7); c.fill();
        } else if (s.how === "dome") {      // 負荷超載：機器人撐開的六角能量罩
          const q = Math.min(1, s.t / .25), r = u.h * .62 * q, a = Math.max(0, 1 - s.t / 1.1); c.globalCompositeOperation = "lighter"; c.globalAlpha = a; c.beginPath(); for (let i = 0; i < 6; i++) { const g = i * Math.PI / 3 + Math.PI / 6; c[i ? "lineTo" : "moveTo"](u.x + Math.cos(g) * r, Y + Math.sin(g) * r); } c.closePath(); c.fillStyle = "rgba(255,60,50,.28)"; c.fill(); c.strokeStyle = "#ff9a6a"; c.lineWidth = 3; c.stroke(); c.strokeStyle = "#fff0c0"; c.lineWidth = 1.2; c.stroke();
        }
        c.restore();
      }
      for (let i = shows.length - 1; i >= 0; i--) { const s = shows[i]; if (s.t > (s.how === "shoot" ? .28 : s.how === "dome" ? 1.1 : s.sec) || !s.u.alive) shows.splice(i, 1); }
      for (const m of beams) { m.t += dt; const k = m.t / .35; if (k >= 1) continue; const w = where(m.p, b), x = w.x, y = w.y - 34 * b.zoom, X = m.u.x, Y = mid(m.u); c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; for (const [W, col] of [[7, m.col + "66"], [2.5, "#fff"]]) { const mx = (x + X) / 2, my = Math.min(y, Y) - 30, l = Math.hypot(X - x, Y - y) || 1, nx = -(Y - y) / l * W * 1.1, ny = (X - x) / l * W * 1.1; c.globalAlpha = 1 - k; c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx + nx, my + ny, X, Y); c.quadraticCurveTo(mx - nx, my - ny, x, y); c.fill(); } c.restore(); }
      for (let i = beams.length - 1; i >= 0; i--) if (beams[i].t > .35) beams.splice(i, 1);
    },
    on: {
      petIn: ({ p }) => { ring(p.x, p.y, 44, PETS[p.k].col, { ground: 1, dur: .5 }); text({ x: p.x, y: p.y - (PETS[p.k].man ? 96 : 62), text: PETS[p.k].n, color: PETS[p.k].col, big: 1 }); say("up", .8, p.u, .2); },
      petOut: ({ p }) => ring(p.x, p.y - 20, 30, PETS[p.k].col, { dur: .3 }),
      petAct: ({ p, t, how, sec = 10 }) => { if (how === "shoot" || how === "bomb" || how === "dome") { if (shows.length < 40) shows.push({ p, u: t, how, sec, t: 0 }); return; } const col = PETS[p.k].col; if (how === "heal") { beams.push({ p, u: t, t: 0, col }); ring(t.x, t.y, 26, col, { ground: 1, dur: .4 }); } else if (how === "guard") ring(t.x, mid(t), 40, col, { dur: .35 }); else if (how === "hit") ring(t.x, mid(t), 26, col, { spark: 1, dur: .25 }); },
    },
    clear() { beams.length = shows.length = 0; },
  };
}
