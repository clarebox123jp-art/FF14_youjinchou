/* 舞台上方的計時牌和跨年（台灣時間）：
   ‧ 計時牌：遊戲中一直顯示現在時間和離跨年多久；大廳在最後 3 小時才顯示小牌子
   ‧ 最後 10 秒大數字；零點放煙火，「2027 新年快樂」一個字一個字掉下來（ny_text.webp、ny_fire.webp 請 GPT 畫的）
   ‧ 時間用資料庫的時鐘，煙火照同一份時間表放，所以每台電腦同時看到一樣的畫面，跟自己電腦的時鐘準不準無關
   ‧ 網址加 &ny=20 可以預演（20 秒後跨年，計時牌也會跟著改） */
import { clip, countBeep, play } from "../battle/sound.js";
const el = (t, c, x = "") => { const e = document.createElement(t); e.className = c; e.textContent = x; return e; }, two = (n) => String(n).padStart(2, "0"), put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, TW = 8 * 36e5, SHOW = 36, HOLD = 100;      // 祝賀畫面幾秒；最久的一題約 90 秒，零點前 100 秒就不再出新題目
const pic = (f) => Object.assign(new Image(), { src: "ox/" + f }), FIRE = pic("ny_fire.webp"); pic("ny_text.webp");
/* 六種煙火在圖上的中心（一格 512/3 × 341/2），t 是字留在天上多久 */
const FW = 512 / 3, FH = 170, KIND = [[87, 73, 1.9], [85, 80, 1.5], [84, 80, 1.5], [85, 79, 1.9], [86, 36, 2.4], [83, 77, 1.7]];
const seeded = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/* 煙火時間表：t 是零點過後幾秒在天上打開，開場和收尾最密 */
function shells(seed) {
  const R = seeded(seed), L = []; let last = -1, t = .15;
  while (t < SHOW - 5) { let k = Math.floor(R() * 6); if (k === last) k = (k + 1) % 6; last = k; L.push({ t, k, x: .07 + R() * .86, y: .1 + R() * .4, s: .75 + R() * .6, pan: 0 }); const busy = t < 4 || t > SHOW - 11; t += (calm ? 1.4 : busy ? .16 : .42) + R() * (busy ? .16 : .4); }
  return L;
}

export function createNewYear(host, now) {
  const q = +new URLSearchParams(location.search).get("ny") || 0, y = new Date(now() + TW - 30 * 6e4).getUTCFullYear() + 1, zero = Date.UTC(y, 0, 1) - TW, at = q ? now() + q * 1000 : zero;     // 過了零點半才換下一年
  const left = () => (at - now()) / 1000, clock = () => new Date((q ? zero - (at - now()) : now()) + TW);
  /* 計時牌 */
  const nowT = el("b", ""), gapN = el("span", ""), gapT = el("b", ""), sign = el("div", "ox-clock"), A = el("div", ""), B = el("div", ""); A.append(el("span", "", "現在時間"), nowT); B.append(gapN, gapT); sign.append(A, B); sign.setAttribute("role", "timer"); sign.setAttribute("aria-live", "off"); (document.getElementById("stage") || host).append(sign);
  const chip = el("div", "ox-ny-chip"), big = el("div", "ox-ny"), num = el("b", ""), sub = el("span", ""), cv = el("canvas", "ox-ny-fx"), word = el("div", "ox-ny-word"); big.setAttribute("role", "timer"); big.append(sub, num);
  word.setAttribute("role", "img"); word.setAttribute("aria-label", `${y} 新年快樂`); if (y === 2027) for (let i = 0; i < 8; i++) { const g = el("i", ""); g.style.setProperty("--i", i); g.style.backgroundPosition = `${i % 4 / 3 * 100}% ${i > 3 ? 100 : 0}%`; g.append(el("i", "")); g.firstChild.style.cssText = `background-position:${g.style.backgroundPosition};-webkit-mask-position:0 0`; word.append(g); } else word.append(el("p", "", String(y)), el("p", "", "新年快樂"));
  chip.hidden = big.hidden = cv.hidden = word.hidden = true; host.append(chip, cv, word, big);
  let last = null, raf = 0, sky = [], bits = [], rings = [], was = 0, heard = 0;

  /* ---- 畫面特效：倒數每一秒的光圈和火花、零點的煙火。都畫在同一張透明畫布 ---- */
  const c = cv.getContext("2d");
  function burst(n) {      // 倒數：從大數字後面炸開
    const W = cv.width, H = cv.height, hot = n <= 3, col = hot ? ["#ff5a3c", "#ffb04a", "#ffffff"] : ["#ffd45a", "#fff3b0", "#ff9a4a"], N = calm ? 0 : hot ? 90 : 46;
    rings.push({ t: 0, d: hot ? .85 : .7, col: col[0], w: hot ? 16 : 9 }, { t: -.12, d: .8, col: col[1], w: 5 });
    for (let i = 0; i < N; i++) { const a = i / N * 6.283 + Math.random() * .1, v = H * (.35 + Math.random() * (hot ? .85 : .5)); bits.push({ x: W / 2, y: H / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, d: .5 + Math.random() * .45, c: col[i % 3], z: hot ? 7 : 5 }); }
  }
  function bloom(s, t, U) {      // 一朵煙火：升空 → 由中心打開 → 慢慢落下、閃爍、消失
    const W = cv.width, H = cv.height, X = s.x * W, Y = s.y * H, up = .85, size = U * s.s;
    if (t < 0) { const p = 1 + t / up, e = 1 - (1 - p) ** 2, yy = H + (Y - H) * e; for (let i = 0; i < 7; i++) { c.globalAlpha = (1 - i / 7) * .9; c.fillStyle = i ? "#ffb85a" : "#fffbe0"; c.fillRect(Math.round(X / 3) * 3 - 2, Math.round((yy + i * H * .014) / 3) * 3, i ? 3 : 5, i ? 6 : 7); } return; }
    const [cx, cy, d] = KIND[s.k], p = Math.min(1, t / .5), open = 1 - (1 - p) ** 3, z = size / FW, sc = z * (.55 + .45 * open), r = open * 122 * sc, fade = Math.max(0, Math.min(1, (d - t) / (d * .5))), fall = t > .5 ? (t - .5) ** 2 * H * .02 : 0;
    if (fade <= 0) return; c.save(); c.globalAlpha = fade * (t > d * .55 && !calm ? .55 + .45 * Math.abs(Math.sin(t * 34 + s.x * 40)) : 1); c.beginPath(); c.arc(X, Y + fall, r, 0, 7); c.clip(); c.drawImage(FIRE, (s.k % 3) * FW, s.k > 2 ? 171 : 0, FW, FH, X - cx * sc, Y - cy * sc + fall, FW * sc, FH * sc); c.restore();
    if (t < .16 && !calm) { c.globalAlpha = 1 - t / .16; c.fillStyle = "#fff"; const g = size * .16 * (1 - t / .2); c.fillRect(X - g / 2, Y - g / 2, g, g); }
  }
  function loop(ms) {
    const dt = Math.min(.05, (ms - was) / 1000 || 0), T = -left(); was = ms; if (cv.width !== cv.clientWidth || cv.height !== cv.clientHeight) { cv.width = cv.clientWidth; cv.height = cv.clientHeight; } const W = cv.width, H = cv.height, U = Math.min(H * .52, W * .6); c.clearRect(0, 0, W, H); c.imageSmoothingEnabled = false;
    c.globalCompositeOperation = "lighter";
    for (const s of sky) if (T > s.t - .85 && T < s.t + 2.6) { bloom(s, T - s.t, U); if (T > s.t && T < s.t + .5 && !s.on) { s.on = 1; const v = .45 + s.s * .4; if (ms - heard > 90) { heard = ms; clip(s.k % 2 ? "bomb-explode.mp3" : "explode.mp3", v * .55, 900); play("mz_bolt3", v * .5, .06, (s.x - .5) * 1.2); } } }
    for (const r of rings) { r.t += dt; if (r.t < 0) continue; const p = r.t / r.d; c.globalAlpha = Math.max(0, 1 - p); c.strokeStyle = r.col; c.lineWidth = r.w * (1 - p * .7); c.beginPath(); c.arc(W / 2, H / 2, H * (.12 + .5 * (1 - (1 - p) ** 2)), 0, 7); c.stroke(); } rings = rings.filter((r) => r.t < r.d);
    for (const p of bits) { p.t += dt; const k = 1 - 1.8 * dt; p.vx *= k; p.vy = p.vy * k + H * .25 * dt; p.x += p.vx * dt; p.y += p.vy * dt; c.globalAlpha = Math.max(0, 1 - p.t / p.d); c.fillStyle = p.c; c.fillRect(Math.round(p.x / 3) * 3, Math.round(p.y / 3) * 3, p.z, p.z); } bits = bits.filter((p) => p.t < p.d);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; if (T < SHOW && T > -11) raf = requestAnimationFrame(loop); else { raf = 0; cv.hidden = true; }
  }
  const start = () => { cv.hidden = false; if (!raf) { was = performance.now(); raf = requestAnimationFrame(loop); } };

  const replay = (n) => { n.style.animation = "none"; void n.offsetWidth; n.style.animation = ""; };
  function tick() {
    const t = left(), s = Math.ceil(t), d = clock(), on = document.body.classList.contains("bt-on");
    put(nowT, `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())}`); const D = Math.floor(s / 86400), hms = `${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
    put(gapN, s > 0 ? `距離 ${y} 年` : "新年快樂"); put(gapT, s > 0 ? (D ? D + " 天 " : "") + hms : `${y}！`); sign.classList.toggle("near", s > 0 && s <= 60);
    chip.hidden = on || !(t > 10 && t < 3 * 3600); if (!chip.hidden) put(chip, `距離 ${y} 年 ${hms}`);
    if (s === last) return; const from = last; last = s; const busy = t <= 10 && t > -SHOW; document.body.classList.toggle("ox-ny-on", busy); big.hidden = !(busy && t > 0); word.hidden = !(busy && t <= 0); if (!busy) return;
    if (from === null || from > 10 || from <= -SHOW) document.querySelectorAll("dialog[open]").forEach((x) => x.close());      // 開著的小視窗會蓋住倒數
    start();
    if (t > 0) { big.className = "ox-ny" + (s <= 3 ? " hot" : ""); put(sub, `迎接 ${y}`); num.textContent = s; replay(num); replay(big); burst(s); countBeep(s <= 3 ? 1 : 2); play("explode", s <= 3 ? .7 : .4); if (s <= 3) play("gong", .8); }
    else if (!sky.length) { sky = shells(y * 7 + 1231); for (const x of sky) if (x.t < -t - .5) x.on = 1; word.style.setProperty("--late", `${Math.max(-SHOW, t)}s`); if (t > -3) { host.classList.add("ox-ny-flash"); setTimeout(() => host.classList.remove("ox-ny-flash"), 900); countBeep(0); play("gong", 1); clip("applause.mp3", .8); } }
  }
  const id = setInterval(tick, 100); tick();
  return { left, test: !!q, /* 快到零點，或煙火還沒放完：不要出新的題目 */ get hold() { const t = left(); return t < HOLD && t > -SHOW; }, stop() { clearInterval(id); cancelAnimationFrame(raf); [sign, chip, big, cv, word].forEach((x) => x.remove()); } };
}
