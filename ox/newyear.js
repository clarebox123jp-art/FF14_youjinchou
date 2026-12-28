/* 跨年倒數（台灣時間）：最後 3 小時右上角顯示倒數，最後 10 秒大字，零點放煙火。時間用資料庫的時鐘，大家一起跳。網址加 &ny=20 可以預演（20 秒後跨年） */
import { countBeep, play } from "../battle/sound.js";
const el = (t, c, x = "") => { const e = document.createElement(t); e.className = c; e.textContent = x; return e; }, two = (n) => String(n).padStart(2, "0");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export function createNewYear(host, now) {
  const q = +new URLSearchParams(location.search).get("ny") || 0, y = new Date(now() + 8 * 36e5 - 30 * 6e4).getUTCFullYear() + 1, at = q ? now() + q * 1000 : Date.UTC(y, 0, 1) - 8 * 36e5;     // 過了零點半才換下一年
  const chip = el("div", "ox-ny-chip"), big = el("div", "ox-ny"), num = el("b", ""), sub = el("span", ""), cv = el("canvas", "ox-ny-fx"); chip.hidden = big.hidden = cv.hidden = true; big.setAttribute("role", "timer"); big.append(sub, num); host.append(chip, cv, big); let last = 0, raf = 0;
  const left = () => (at - now()) / 1000;
  function works() {
    const c = cv.getContext("2d"); let P = [], next = 0, t0 = performance.now(), was = t0; cancelAnimationFrame(raf); cv.hidden = false; const HUE = ["#ff6a5a", "#ffd45a", "#7fe0ff", "#c79bff", "#9dff9a", "#ffffff"];
    const boom = () => { const x = cv.width * (.08 + Math.random() * .84), y = cv.height * (.08 + Math.random() * .42), col = HUE[Math.floor(Math.random() * 6)], col2 = HUE[Math.floor(Math.random() * 6)], n = calm ? 20 : 64, k = cv.height / 900 * (150 + Math.random() * 190); for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = k * (i % 2 ? 1 : .58); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, d: 1.1 + Math.random() * .8, c: i % 2 ? col : col2 }); } play("mz_bolt3", .5); };
    const loop = (t) => { const s = (t - t0) / 1000, dt = Math.min(.05, (t - was) / 1000); was = t; if (cv.width !== cv.clientWidth) { cv.width = cv.clientWidth; cv.height = cv.clientHeight; } c.clearRect(0, 0, cv.width, cv.height); if (s < 34 && s > next) { boom(); if (!calm && Math.random() < .4) boom(); next = s + (calm ? 1.6 : .28 + Math.random() * .45); }
      for (const p of P) { p.t += dt; p.vx *= 1 - 1.3 * dt; p.vy = p.vy * (1 - 1.3 * dt) + 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const z = p.t > p.d * .6 ? 3 : 5; c.globalAlpha = Math.max(0, 1 - p.t / p.d); c.fillStyle = p.c; c.fillRect(Math.round(p.x / 3) * 3, Math.round(p.y / 3) * 3, z, z); } c.globalAlpha = 1; P = P.filter((p) => p.t < p.d);
      if (s < 38) raf = requestAnimationFrame(loop); else cv.hidden = true; }; raf = requestAnimationFrame(loop);
  }
  const tick = () => {
    const t = left(); chip.hidden = !(t > 10 && t < 3 * 3600); if (!chip.hidden) { const s = Math.ceil(t), h = Math.floor(s / 3600); const x = `距離 ${y} 年 ${h ? h + ":" : ""}${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; if (chip.textContent !== x) chip.textContent = x; }
    const s = Math.ceil(t); if (s === last) return; const from = last; last = s; big.hidden = !(t <= 10 && t > -36); if (big.hidden) return; host.classList.toggle("ox-ny-on", !big.hidden);
    if (t > 0) { big.className = "ox-ny cd"; sub.textContent = `迎接 ${y}`; num.textContent = s; num.style.animation = "none"; void num.offsetWidth; num.style.animation = ""; countBeep(s); }
    else if (!big.classList.contains("hny")) { big.className = "ox-ny hny"; sub.textContent = `${y}`; num.textContent = "新年快樂！"; if (from > 0 || t > -30) { countBeep(0); play("gong", 1); works(); } }
    if (t <= -35) { big.hidden = true; host.classList.remove("ox-ny-on"); }
  };
  const id = setInterval(tick, 100); tick();
  return { left, /* 快到零點，或煙火還沒放完：先不要出下一題 */ get hold() { const t = left(); return t < 70 && t > -20; }, stop() { clearInterval(id); cancelAnimationFrame(raf); chip.remove(); big.remove(); cv.remove(); } };
}
