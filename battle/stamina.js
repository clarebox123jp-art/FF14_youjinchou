/* 角色旁邊的耐力條和沒力時的噴汗（使用者 2026-12-28：耐力條上端最粗、往下逐漸變細；噴汗照參考圖的三滴水滴）。
   小英雄幻境迷宮 muzha-test/game.html 的 staShape、sweatDrop 是同一套畫法，改這裡時兩邊一起改。 */
const TOP = -Math.PI * .4, BOT = Math.PI * .4;

/* 月牙形：從下端的尖角畫到 p 的位置，越上面越粗；內側貼齊同一個圓，粗細往外長。w 是最上端的粗細，o 是外框多出來的寬度 */
function shape(c, x, y, R, w, p, o = 0) {
  const n = 26, at = (r, a) => [x + Math.cos(a) * r, y + Math.sin(a) * r], thick = (s) => w * (.2 + .8 * Math.pow(s, 1.15)), end = BOT + (TOP - BOT) * p, h = thick(p) / 2;
  c.beginPath();
  for (let i = 0; i <= n; i++) { const s = p * i / n; c.lineTo(...at(R + thick(s) + o, BOT + (TOP - BOT) * s)); }
  c.arc(...at(R + h, end), h + o, end, end - Math.PI, true);                 // 上端是圓頭
  for (let i = n; i >= 0; i--) { const s = p * i / n; c.lineTo(...at(R - o, BOT + (TOP - BOT) * s)); }
  c.arc(...at(R + thick(0) / 2, BOT), thick(0) / 2 + o, BOT + Math.PI, BOT, true); c.closePath();
}

/* x, y 是弧線的圓心，R 是半徑，p 是剩幾成，low 是快用完，blink 是沒力時的閃爍 */
export function drawStamina(c, x, y, R, p, low, blink, alpha) {
  const w = Math.max(3.4, R * .36), o = Math.max(.8, w * .2);
  c.save(); c.globalAlpha = alpha; c.lineJoin = "round";
  shape(c, x, y, R, w, 1, o); c.fillStyle = "rgba(28,18,10,.78)"; c.fill();
  shape(c, x, y, R, w, 1); c.fillStyle = low ? "rgba(255,90,70,.24)" : "rgba(255,255,255,.2)"; c.fill();
  if (p > .01) {
    const g = c.createLinearGradient(0, y - R, 0, y + R), C = low ? blink ? ["#ffd2cc", "#ff9a8c", "#ff7a6a"] : ["#ff9a86", "#ff5140", "#ff3a2c"] : ["#fff3a6", "#ffd23c", "#ff9a1f"];
    C.forEach((k, i) => g.addColorStop(i / 2, k)); shape(c, x, y, R, w, p); c.fillStyle = g; c.fill();
    c.clip(); c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = w * .2; c.beginPath(); c.arc(x - w * .06, y, R + w * .82, BOT * .35, TOP, true); c.stroke();   // 外側的反光
  }
  c.restore();
}

/* 一滴汗：尖端在原點，圓的那頭朝 +x，長度 L */
function drop(c, L) {
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(L * .2, -L * .46, L * .98, -L * .56, L, -L * .04); c.bezierCurveTo(L * 1.01, L * .36, L * .5, L * .2, 0, 0); c.closePath();
  c.lineJoin = "round"; c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = L * .36; c.stroke(); c.strokeStyle = "#0f9fe8"; c.lineWidth = L * .19; c.stroke(); c.fillStyle = "#bfeaff"; c.fill();
  c.strokeStyle = "#fff"; c.lineCap = "round"; c.lineWidth = L * .1; c.beginPath(); c.moveTo(L * .45, -L * .2); c.quadraticCurveTo(L * .68, -L * .32, L * .82, -L * .14); c.stroke();
}
/* 三滴一組從頭的旁邊往斜外側飛（畫在左邊，右邊留給耐力條）；x, y 是頭的中心，s 是頭的半徑，still 是減少動態（停在飛到一半的樣子） */
export function drawSweat(c, x, y, s, T, still) {
  const p = still ? .5 : T / .6 % 1, go = 1 - (1 - p) ** 2, L = Math.max(5, s * .62) * (.55 + .45 * Math.min(1, p * 3));
  c.save(); c.globalAlpha *= p < .65 ? 1 : (1 - p) / .35; c.translate(x, y); c.scale(-1, 1);
  for (const [a, dy] of [[-.85, -.62], [-.12, -.12], [.5, .38]]) { c.save(); c.translate(s * .95 + Math.cos(a) * s * .75 * go, s * dy + Math.sin(a) * s * .75 * go + s * .25 * p * p); c.rotate(a); drop(c, L); c.restore(); }
  c.restore();
}
