/* 場景的氣氛：水面閃光、燈光、炊煙、熱氣、雪、花瓣、落葉、螢火蟲、泡泡……
   座標都是世界座標。用法：const A = createAmbient(c, still)
     A.ground(scene, cam, T)  底圖和草木畫好後、人物之前（水光、燈光、炊煙以外貼著地面的東西）
     A.over(scene, cam, T)    人物之後（煙、飄落的東西）
   scene 是 loadScene() 回傳的那一筆，cam 是 { x, y, w, h }。點數都固定、用時間算位置，不累積狀態，所以每台電腦看到的差不多，也不會越跑越慢。 */
const P = 1.5, TAU = Math.PI * 2;                    // 一個像素格＝1.5 世界單位，和場景圖相同
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const wrap = (v, m) => ((v % m) + m) % m;
const FALL = {     // 飄落物：[每一萬平方單位幾個, 落下速度, 往旁邊飄, 顏色, 形狀]
  snow: [5, 26, 10, ["#ffffff", "#e6f0ff", "#cfe0ff"], "dot"], petal: [2, 20, 24, ["#ffc6d6", "#ff9fbb", "#ffe3ea"], "leaf"],
  maple: [2, 22, 26, ["#e8432e", "#f07a2a", "#c42a2a", "#f5a93a"], "leaf"], leaf: [1.1, 20, 26, ["#a8d05a", "#7fb23f", "#d8dc6a"], "leaf"],
  sand: [2.4, 5, 90, ["#ffe3a0", "#f6cf7e"], "dash"], spore: [2.6, -9, 9, ["#8ff2ff", "#ff9cf0", "#d6c2ff"], "glow"], bubble: [1.5, -24, 8, ["#c9f6ff"], "ring"],
};
export function createAmbient(c, still) {
  const glow = {};     // 一種顏色一張光暈圖
  const halo = (col) => (glow[col] ||= (() => { const n = 64, v = document.createElement("canvas"); v.width = v.height = n; const g = v.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, col); r.addColorStop(.35, col.replace(/[\d.]+\)$/, ".32)")); r.addColorStop(1, col.replace(/[\d.]+\)$/, "0)")); g.fillStyle = r; g.fillRect(0, 0, n, n); return v; })());
  const px = (x, y, w = 1, h = 1) => c.fillRect(Math.round(x / P) * P, Math.round(y / P) * P, w * P, h * P);
  const seen = (cam, x, y, m = 30) => x > cam.x - m && x < cam.x + cam.w + m && y > cam.y - m && y < cam.y + cam.h + m;

  function water(s, cam, T) {
    c.fillStyle = "#e8fffb";
    s.water.forEach(([x, y], i) => { if (!seen(cam, x, y)) return; const q = Math.sin(T * (.9 + rnd(i) * .9) + i * 2.4); if (q < .25) return; c.globalAlpha = (q - .25) * .8; const n = 2 + Math.floor(rnd(i + 9) * 4), d = Math.sin(T * .6 + i) * 3; px(x + d, y, n); if (q > .75) px(x + d + 2, y + 3, Math.max(1, n - 2)); });
    c.globalAlpha = 1;
  }
  function lights(s, cam, T) {
    const cool = s.fx.includes("spore"), img = halo(cool ? "rgba(110,220,255,.55)" : "rgba(255,186,84,.6)"); c.save(); c.globalCompositeOperation = "lighter";
    s.lights.forEach(([x, y, r], i) => { if (!seen(cam, x, y, r * 2)) return; const k = cool ? .5 + .3 * Math.sin(T * 1.1 + i * 1.7) : .5 + .1 * Math.sin(T * 7 + i * 3) + .08 * Math.sin(T * 13 + i); c.globalAlpha = Math.max(0, k); c.drawImage(img, x - r * 1.5, y - r * 1.5, r * 3, r * 3); });
    c.restore();
  }
  /* 炊煙、溫泉的熱氣：一團一團往上飄、變大、變淡 */
  function smoke(s, cam, T) {
    const wide = s.fx.includes("steam") ? 1 : 0, img = halo("rgba(255,255,255,.7)");
    s.vents.forEach(([x, y], v) => { if (!seen(cam, x, y, 120)) return; for (let i = 0; i < 7; i++) { const q = wrap(T * .13 + i / 7 + rnd(v) * .7, 1), r = 9 + q * 30; c.globalAlpha = Math.sin(q * Math.PI) * .42; c.drawImage(img, x + Math.sin(T * .5 + i * 2 + v) * 7 + q * 20 + (wide ? (rnd(i + v * 9) - .5) * 60 : 0) - r, y - q * 82 - r, r * 2, r * 2); } });
    c.globalAlpha = 1;
  }
  /* 飄落物鋪滿整個場景，鏡頭移動時會跟著場景走 */
  function fall(kind, s, cam, T) {
    const [den, vy, vx, cols, shape] = FALL[kind], N = Math.min(900, Math.round(s.w * s.h / 1e4 * den));
    for (let i = 0; i < N; i++) {
      const a = rnd(i), b = rnd(i + 500), z = .6 + rnd(i + 900) * .8, y = wrap(b * s.h + T * vy * z, s.h), x = wrap(a * s.w + (shape === "dash" ? T * vx * z : Math.sin(T * .7 * z + i) * vx + T * vx * .25), s.w); if (!seen(cam, x, y, 6)) continue;
      c.fillStyle = cols[i % cols.length]; c.globalAlpha = Math.min(1, y / 40, (s.h - y) / 40) * (shape === "dash" ? .5 : .92);
      if (shape === "dot") px(x, y, z > 1.05 ? 2 : 1, z > 1.05 ? 2 : 1);
      else if (shape === "leaf") { const t = Math.floor(T * 3 * z + i) % 4; t === 0 ? px(x, y, 3, 2) : t === 1 ? (px(x, y, 2, 2), px(x + P, y - P, 2, 1)) : t === 2 ? px(x, y, 2, 3) : (px(x, y, 2, 2), px(x - P, y - P, 2, 1)); }
      else if (shape === "dash") px(x, y, 3 + Math.floor(z * 4));
      else if (shape === "ring") { c.globalAlpha *= .75; const n = z > 1 ? 4 : 3; px(x, y - P, n - 1); px(x, y + (n - 1) * P, n - 1); px(x - P, y, 1, n - 1); px(x + (n - 1) * P, y, 1, n - 1); }
      else { c.globalAlpha *= .45 + .45 * Math.sin(T * 2 + i); px(x, y, z > 1 ? 2 : 1, z > 1 ? 2 : 1); }
    }
    c.globalAlpha = 1;
  }
  /* 在附近亂飛的小東西 */
  function fly(kind, s, cam, T) {
    const N = Math.round(s.w * s.h / (kind === "butterfly" ? 45000 : 15000)), img = halo("rgba(226,255,130,.8)");
    for (let i = 0; i < N; i++) {
      const X = rnd(i + 40) * s.w, Y = rnd(i + 80) * s.h, x = X + Math.sin(T * .31 + i * 1.3) * 60 + Math.sin(T * .83 + i) * 18, y = Y + Math.cos(T * .27 + i * 2.1) * 40 + Math.sin(T * 1.3 + i) * 8; if (!seen(cam, x, y)) continue;
      if (kind === "firefly") { const k = Math.max(0, Math.sin(T * 1.4 + i * 2.7)); if (!k) continue; c.globalAlpha = k * .7; c.drawImage(img, x - 9, y - 9, 18, 18); c.globalAlpha = k; c.fillStyle = "#fbffc8"; px(x, y); }
      else { const open = Math.floor(T * 7 + i) % 2; c.globalAlpha = 1; c.fillStyle = ["#fff2a6", "#ffffff", "#ffb4d2", "#a9d8ff"][i % 4]; if (open) { px(x - 2 * P, y - P, 2, 2); px(x + P, y - P, 2, 2); } else { px(x - P, y - 2 * P, 1, 3); px(x + P, y - 2 * P, 1, 3); } c.fillStyle = "#4a3428"; px(x, y - P, 1, 2); }
    }
    c.globalAlpha = 1;
  }
  function rays(cam, T) { c.save(); c.globalCompositeOperation = "lighter"; for (let i = 0; i < 6; i++) { const w = 34 + rnd(i) * 40, x = cam.x + wrap(rnd(i + 3) * cam.w - cam.x * .2 + T * 4, cam.w + 200) - 100; c.globalAlpha = .05 + .045 * Math.sin(T * .6 + i * 2); c.fillStyle = "#b8f4ff"; c.beginPath(); c.moveTo(x, cam.y); c.lineTo(x + w, cam.y); c.lineTo(x + w - 90, cam.y + cam.h); c.lineTo(x - 130, cam.y + cam.h); c.fill(); } c.restore(); }
  function aurora(cam, T) { c.save(); c.globalCompositeOperation = "lighter"; const H = cam.h * .34; for (let i = 0; i < 46; i++) { const x = cam.x + i / 46 * cam.w, k = .5 + .5 * Math.sin(T * .5 + i * .32) * Math.sin(T * .23 + i * .11), g = i % 2 ? "120,255,200" : "150,140,255", h = H * (.5 + .5 * k), G = c.createLinearGradient(0, cam.y, 0, cam.y + h); G.addColorStop(0, `rgba(${g},${.2 * k})`); G.addColorStop(1, `rgba(${g},0)`); c.fillStyle = G; c.fillRect(x, cam.y, cam.w / 46 + .5, h); } c.restore(); }
  /* 雲影慢慢飄過 */
  function clouds(s, cam, T) { const img = halo("rgba(255,236,246,.5)"); for (let i = 0; i < 6; i++) { const r = 70 + rnd(i) * 70, x = wrap(rnd(i + 7) * s.w + T * 9, s.w + 300) - 150, y = rnd(i + 17) * s.h; if (!seen(cam, x, y, r)) continue; c.globalAlpha = .5; c.drawImage(img, x - r * 1.5, y - r * .5, r * 3, r); } c.globalAlpha = 1; }

  return {
    ground(s, cam, T) { if (still) T = 2; if (s.water.length) water(s, cam, T); },
    over(s, cam, T) {
      if (still) T = 2; if (s.vents.length) smoke(s, cam, T); if (s.lights.length) lights(s, cam, T);
      for (const k of s.fx) { if (k === "ray") rays(cam, T); else if (k === "aurora") aurora(cam, T); else if (k === "cloud") clouds(s, cam, T); else if (still) continue; else if (k === "firefly" || k === "butterfly") fly(k, s, cam, T); else if (FALL[k]) fall(k, s, cam, T); }
    }
  };
}
