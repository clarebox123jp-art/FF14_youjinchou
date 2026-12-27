/* 浮空的畫面：會員飛行的翅膀和月球、機關彈簧、無重力漂浮、天狗風、空中落雷、時間暫停。規則在 air.js 和 engine.js 的 halt。
   翅膀的配色和時機沿用小英雄迷宮的 airWings，造型改成和會員小人一樣的像素風，慢慢拍，而且只畫在會員身上：迷宮已經拿掉怪物的拍動翅膀（不自然） */
import { CFG } from "./config.js";

const STYLE = { ivory: ["#6c5061", "#b4d3f4", "#fffdf1", "#ffce68"], raven: ["#231737", "#563478", "#ac91e3", "#e991dc"], ember: ["#832834", "#f26626", "#fff29d", "#ffc332"], bat: ["#321934", "#603e67", "#bb809f", "#ffaa87"], mist: ["#326caa", "#60cdec", "#f5ffff", "#a5faff"] };
const POSE = [-.42, -.24, 0, .22, .34], S = .5, made = {};           // 五個姿勢，數字越大翅膀越往下；S 是縮小幾倍再放大，才會和小人一樣是像素風
/* 每格 100×130 個世界單位，翅膀的根在 (4, 80)。羽毛一根一根畫，根部再蓋一層短羽 */
function bake(key) {
  if (made[key]) return made[key];
  const cv = document.createElement("canvas"); cv.width = POSE.length * 100 * S; cv.height = 130 * S;
  const g = cv.getContext("2d"), [line, base, tip, gold] = STYLE[key]; g.scale(S, S); g.lineJoin = "round";
  POSE.forEach((bend, i) => {
    g.save(); g.beginPath(); g.rect(i * 100, 0, 100, 130); g.clip(); g.translate(i * 100 + 4, 80); g.rotate(bend);
    const draw = (p, col, w = 3) => { g.strokeStyle = line; g.lineWidth = w; g.stroke(p); g.fillStyle = col; g.fill(p); };
    if (key === "bat") {
      draw(new Path2D("M0 0 Q10 -34 34 -44 L78 -50 Q72 -30 80 -6 Q64 -14 56 8 Q44 -6 32 16 Q22 2 6 10 Z"), base);
      const top = new Path2D("M0 0 Q10 -34 34 -44 L78 -50 Q50 -34 34 -36 Q14 -26 0 0Z"); g.fillStyle = tip; g.fill(top);
      g.lineWidth = 2.6; g.stroke(new Path2D("M34 -44 L80 -6 M34 -44 L56 8 M34 -44 L32 16"));
    } else {
      /* 羽毛：從 (x, y) 往角度 a 長 n，寬 w */
      const plume = (x, y, a, n, w, col, end) => { g.save(); g.translate(x, y); g.rotate(a); draw(new Path2D(`M0 ${-w * .3} Q${n * .55} ${-w} ${n} 0 Q${n * .55} ${w} 0 ${w * .3}Z`), col); if (end) { g.fillStyle = end; g.fill(new Path2D(`M${n * .62} ${-w * .62} Q${n * .85} ${-w * .4} ${n} 0 Q${n * .85} ${w * .4} ${n * .62} ${w * .62}Z`)); } g.restore(); };
      for (let k = 0; k < 9; k++) { const t = k / 8; plume(6 + 34 * t, -4 - 34 * t, 1.25 - 2 * t, 34 + 20 * t, 7.5, t > .3 ? tip : base, t > .3 ? gold : tip); }
      for (let k = 0; k < 6; k++) { const t = k / 5; plume(4 + 34 * t, -3 - 34 * t, 1 - 1.5 * t, 22 + 5 * t, 6.5, base); }
      draw(new Path2D("M-2 4 Q8 -26 40 -44 Q46 -42 42 -36 Q20 -20 8 6Z"), tip);
    }
    g.restore();
  });
  return (made[key] = cv);
}

export function createAirDraw(c, { img, ring, say, kick, play, label, mid, chain, still }) {
  const ok = (i) => i.complete && i.naturalWidth > 0;
  let gales = [], notice = null, stopT = 0;
  const mark = (x, y, r, col, dur) => ring(x, y, r, col, { ground: 1, dur });
  return {
    clear() { gales = []; notice = null; },
    /* 時間暫停中，除了施放的人，大家的動作停在那一刻 */
    clock: (b, u, T) => (b.halt && u !== b.halt.u ? stopT : (b.halt || (stopT = T), T)),
    on: {
      gale: ({ x, y, r }) => { gales.push({ x, y, r, t: 0 }); play("Bwind", .9); },
      bolt: ({ a, x, y, r }) => { chain([{ x: a.x, y: mid(a) }, { x, y }]); mark(x, y, r, "#ac9cff", .4); play("Bbolt", .8); kick(4); },
      flip: ({ u }) => say("jump", u.ai ? .4 : 1, u),
      shotdown: ({ u }) => { kick(7); say("explode", 1, u); },
      crash: ({ x, y }) => { kick(9); mark(x, y, 90, "#e8dcff", .5); play("Bpunch"); },
      notice: ({ text: t, sec = 3 }) => { notice = { t, sec, at: 0 }; },
      halt: ({ u, end }) => { if (end) { play("ready", .8); return; } mark(u.x, u.y, 160, "#9fc0ff", .6); mark(u.x, u.y, 90, "#ffffff", .5); play("parry"); },
    },
    /* 地面：無重力的中心、彈簧的圈 */
    ground(b, T) {
      for (const g of b.wells) { const k = still ? .5 : .5 + .5 * Math.sin(T * 6); c.save(); c.strokeStyle = "#b9a8ff"; c.fillStyle = "rgba(120,90,220,.16)"; c.lineWidth = 2; c.globalAlpha = .75; for (const r of [46 + 8 * k, 26 - 6 * k]) { c.beginPath(); c.ellipse(g.x, g.y, r, r * .5, 0, 0, 7); c.fill(); c.stroke(); } c.restore(); label(`${Math.max(0, Math.ceil(CFG.air.grav - g.t))}`, g.x, g.y + 5, "#e8dcff", 15); }
      for (const s of b.springs) { c.save(); c.strokeStyle = "#ffd27a"; c.lineWidth = 2; c.globalAlpha = .7; c.beginPath(); c.ellipse(s.x, s.y, 22, 11, 0, 0, 7); c.stroke(); c.restore(); }
    },
    things(b, T) {
      return b.springs.map((s) => ({ y: s.y, draw() {
        const i = img("pj/spring.webp"); if (!ok(i)) return; const up = b.time - s.hit < .3 ? 1 : 0;
        c.save(); c.globalAlpha = s.end - b.time < 2 && !still ? .4 + .6 * Math.abs(Math.sin(T * 8)) : 1; c.imageSmoothingEnabled = false; c.drawImage(i, up * 96, 0, 96, 96, s.x - 23, s.y - 40, 46, 46); c.restore();
      } }));
    },
    /* 會員飛行：翅膀畫在身體後面，月讀是坐在月球上 */
    back(u, T) {
      if (!u.man || !u.alive || !(u.fly2 || u.st.float)) return;
      const t = u.tal.find((x) => x[0] === "fly"), kind = u.fly2?.free ? "" : t?.[3] || "ivory", y = u.y - (u.z || 0), h = u.h;
      if (!kind) { c.save(); c.globalCompositeOperation = "lighter"; c.strokeStyle = "rgba(200,185,255,.8)"; c.lineWidth = 2; for (let i = 0; i < 2; i++) { const p = still ? .5 : (T * .8 + i / 2) % 1; c.globalAlpha = 1 - p; c.beginPath(); c.ellipse(u.x, y + 4 + p * 16, 20 + p * 12, 7 + p * 4, 0, 0, 7); c.stroke(); } c.restore(); return; }
      if (kind === "moon") { const i = img("pj/skymoon.webp"), w = h * 1.9; if (ok(i)) { c.save(); const X = u.x, Y = y - h * .4, R = w * .185, g = c.createRadialGradient(X - R * .3, Y - R * .4, R * .2, X, Y, R * 1.9); g.addColorStop(0, "#f4ecd0"); g.addColorStop(.5, "#c9bfe6"); g.addColorStop(.56, "rgba(200,185,255,.45)"); g.addColorStop(1, "rgba(200,185,255,0)"); c.fillStyle = g; c.beginPath(); c.arc(X, Y, R * 1.9, 0, 7); c.fill(); c.imageSmoothingEnabled = true; c.drawImage(i, X - w / 2, Y - w * .66, w, w); c.restore(); } return; }
      const cv = bake(kind), w = h * .82, i = still ? 2 : [1, 2, 3, 4, 3, 2, 1, 0][Math.floor(T * 7) % 8];
      c.save(); c.translate(u.x, y - h * .5); c.imageSmoothingEnabled = false;
      for (const side of [-1, 1]) { const rear = u.face === 2 && side === u.dir; c.save(); c.scale(side * (rear ? .5 : 1), 1); c.drawImage(cv, i * 100 * S, 0, 100 * S, 130 * S, w * .03, -w * .8, w, w * 1.3); c.restore(); }
      c.restore();
    },
    /* 天狗風 */
    front(dt, T) {
      const i = img("pj/wind.webp");
      for (const g of gales) { g.t += dt; const p = g.t / .7; if (p >= 1 || !ok(i)) continue; const w = g.r * 1.7 * (.7 + p * .4), h = w * i.naturalHeight / i.naturalWidth; c.save(); c.globalAlpha = p > .7 ? (1 - p) / .3 : .92; c.imageSmoothingEnabled = true; c.translate(g.x + (still ? 0 : Math.sin(T * 30) * 5), g.y + 10); c.scale(still || Math.floor(T * 12) % 2 ? 1 : -1, 1); c.drawImage(i, -w / 2, -h, w, h); c.restore(); }
      gales = gales.filter((g) => g.t < .7);
    },
    /* 時間暫停的藍色濾鏡，施放的人畫在濾鏡上面 */
    veil(b, cam) { if (!b.halt) return; c.fillStyle = "rgba(60,90,170,.3)"; c.fillRect(cam.x - 20, cam.y - 20, cam.w + 40, cam.h + 40); },
    /* 最上層的字：時間暫停倒數、空戰提示；座標是螢幕 */
    screen(b, W, H, dt) {
      const box = (t, y, size, col) => { c.font = `700 ${size}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; const w = Math.min(W - 16, c.measureText(t).width + size * 1.6); c.fillStyle = "rgba(18,24,44,.82)"; c.beginPath(); c.roundRect((W - w) / 2, y - size * 1.15, w, size * 1.7, size * .4); c.fill(); c.textAlign = "center"; c.fillStyle = col; c.fillText(t, W / 2, y, W - 24); };
      const h = b.halt; if (h && h.t < h.len) box(`時間暫停 ${Math.ceil(h.len - h.t)} 秒`, H * .2, 20, "#cfe0ff");
      if (notice) { notice.at += dt; if (notice.at > notice.sec) notice = null; else { c.globalAlpha = Math.min(1, notice.at * 5, (notice.sec - notice.at) * 3); box(notice.t, H * .2 + (h ? 44 : 0), W < 560 ? 13 : 16, "#d8f4ff"); c.globalAlpha = 1; } }
    },
  };
}
