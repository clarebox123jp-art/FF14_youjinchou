/* 讓卷軸活起來：
   1) 上方畫面用 WebGL 做微風擺動、金箔閃光、燈火明滅
   2) 每個月不同的飄落物（雪、梅、桃、櫻、藤、雨、螢火、煙火、月光、紅葉、銀杏、雪）
   手機會自動減量；看不到或切到別的分頁就暫停。 */
const SMALL = matchMedia("(max-width: 700px)").matches;
const KIND = [
  { k: "snow", n: 46 }, { k: "petal", n: 22, c: ["#d9576b", "#f3b7c0"] }, { k: "petal", n: 24, c: ["#f19db0", "#ffd9df"] },
  { k: "petal", n: 38, c: ["#f7c6d0", "#fde8ec", "#eea4b6"] }, { k: "petal", n: 22, c: ["#9c86c9", "#c9b8e6"] }, { k: "rain", n: 60 },
  { k: "fly", n: 26 }, { k: "fire", n: 0 }, { k: "moon", n: 30 },
  { k: "maple", n: 24, c: ["#c23b22", "#e07b2e", "#a62a1c"] }, { k: "ginkgo", n: 26, c: ["#e6b422", "#f3cf5b"] }, { k: "snow", n: 60 }
];
/* 花瓣與葉子的圖（fx/ 資料夾，ChatGPT 繪製）：月份 → [檔名, 第幾格…]；還沒載入時先用下面 leaf() 畫的簡單圖形 */
const ART = { 1: ["plum-petals", 0, 1, 2, 3], 2: ["leaves", 7], 3: ["sakura", 0, 1, 2, 3, 4, 5], 4: ["leaves", 6], 9: ["leaves", 0, 1, 2, 3], 10: ["leaves", 4, 5] };
const R = (a, b) => a + Math.random() * (b - a);
const sheets = {};
function cells(m) {
  const [name, ...ids] = ART[m];
  sheets[name] = sheets[name] || new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = "fx/" + name + ".webp"; });
  return sheets[name].then((im) => ids.map((n) => { const v = document.createElement("canvas"); v.width = v.height = 64; v.getContext("2d").drawImage(im, n * 128, 0, 128, 128, 0, 0, 64, 64); return v; }));
}

function leaf(k, c) {                       // 先畫好小圖，之後每格只貼圖
  const s = 32, v = document.createElement("canvas"); v.width = v.height = s;
  const g = v.getContext("2d"); g.translate(s / 2, s / 2); g.fillStyle = c; g.beginPath();
  if (k === "maple") {
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5.5 : 14; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fill(); g.strokeStyle = c; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 4); g.lineTo(1, 15); g.stroke();
  } else if (k === "ginkgo") {
    g.moveTo(0, 12); g.quadraticCurveTo(-13, 3, -13, -6); g.quadraticCurveTo(-7, -13, -1, -8); g.lineTo(0, -4); g.lineTo(1, -8); g.quadraticCurveTo(7, -13, 13, -6); g.quadraticCurveTo(13, 3, 0, 12); g.fill();
  } else { g.moveTo(0, -11); g.bezierCurveTo(10, -8, 9, 7, 0, 12); g.bezierCurveTo(-9, 7, -10, -8, 0, -11); g.fill(); }
  return v;
}
function glow(rgb) {
  const v = document.createElement("canvas"); v.width = v.height = 32; const g = v.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.25, `rgba(${rgb},.55)`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return v;
}

const VS = "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}";
const FS = `precision mediump float;varying vec2 u;uniform sampler2D t;uniform float s,h;uniform vec2 m;
void main(){vec2 q=vec2(u.x,u.y*h);float k=smoothstep(.46,.05,q.y);
 float w=sin(q.x*9.+s*.9)+.6*sin(q.y*17.-s*1.3+q.x*5.);
 q+=vec2(w*.0017,sin(q.x*13.+s*.8)*.0009)*k; q+=m*.006*k;
 vec3 c=texture2D(t,clamp(q,.001,.999)).rgb;
 float gold=smoothstep(.12,.34,c.r-c.b)*smoothstep(.45,.75,c.r)*smoothstep(.02,.2,c.g-c.b);
 float band=smoothstep(.86,1.,sin(q.x*4.2+q.y*6.-s*.75));
 float lamp=smoothstep(.72,.95,c.r)*smoothstep(.3,.55,c.r-c.b);
 c+=gold*band*vec3(.26,.2,.09)+lamp*.07*sin(s*3.1+q.x*40.)*vec3(1.,.75,.4);
 gl_FragColor=vec4(c,1.);}`;

export function createFx({ paper, art, gl: glCv, fx }) {
  const ctx = fx.getContext("2d");
  let month = 0, art3 = false, on = true, vis = true, W = 0, H = 0, artH = 0, ps = [], sprites = [], bursts = [], raf = 0, last = 0, gl = null, U = {}, ready = false, mouse = [0, 0], want = [0, 0], nextFire = 0;
  try {
    gl = glCv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["s", "h", "m"]) U[n] = gl.getUniformLocation(p, n);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  } catch (e) { gl = null; }
  if (!gl) glCv.style.display = "none";
  glCv.addEventListener("webglcontextlost", () => { gl = null; glCv.style.display = "none"; });

  const kind = () => KIND[month];
  const born = (init) => {
    const k = kind().k, p = { x: R(-20, W), y: init ? R(0, H) : -20, r: R(0, 6.3), vr: R(-0.03, 0.03), ph: R(0, 6.3), z: R(0.5, 1), i: Math.floor(R(0, 9)) };
    if (k === "rain") { p.vy = R(9, 14); p.vx = -1.6; if (!init) p.y = R(-80, -10); }
    else if (k === "snow") { p.vy = R(0.5, 1.4) * p.z; p.vx = R(-0.3, 0.3); }
    else if (k === "fly") { p.x = R(0, W); p.y = R(artH * 0.35, H); p.vx = R(-0.4, 0.4); p.vy = R(-0.25, 0.25); }
    else if (k === "moon") { p.vy = -R(0.15, 0.5); p.vx = R(-0.1, 0.25); if (!init) p.y = H + 10; }
    else { p.vy = R(0.7, 1.6) * p.z; p.vx = R(0.3, 1.1); if (!init && Math.random() < 0.3) { p.x = -20; p.y = R(0, H * 0.6); } }
    return p;
  };
  const seed = () => {
    const K = kind(); art3 = false; sprites = K.c ? K.c.map((c) => leaf(K.k, c)) : [glow(K.k === "fly" ? "214,240,120" : K.k === "moon" ? "255,226,150" : "255,255,255")];
    ps = Array.from({ length: Math.round(K.n * (SMALL ? 0.5 : 1)) }, () => born(true)); bursts = [];
    if (ART[month]) { const m = month; cells(m).then((c) => { if (m === month) { sprites = c; art3 = true; } }).catch(() => {}); }
  };
  const size = () => {
    const w = paper.clientWidth, h = paper.clientHeight, ah = art.clientHeight;
    if (w === W && h === H && ah === artH) return;
    W = w; H = h; artH = ah; fx.width = W; fx.height = H;
    if (gl) { const k = Math.min(1, 1200 / art.clientWidth) * (SMALL ? 1.25 : 1); glCv.width = art.clientWidth * k; glCv.height = artH * k; gl.viewport(0, 0, glCv.width, glCv.height); }
    seed();
  };
  const firework = (x, y, n = 44, cs) => {
    const c = (cs || ["#ffd36b", "#ff8f6b", "#9fd8ff", "#ffb3d1", "#c9f2a5"])[Math.floor(R(0, cs ? cs.length : 5))];
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = R(1.2, 3.2); bursts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c }); }
  };
  const draw = (t) => {
    raf = requestAnimationFrame(draw);
    if (t - last < 32) return;                       // 約 30fps
    const dt = Math.min(3, (t - last) / 33); last = t;
    if (gl && ready) {
      mouse[0] += (want[0] - mouse[0]) * 0.06; mouse[1] += (want[1] - mouse[1]) * 0.06;
      gl.uniform1f(U.s, t / 1000 % 6283); gl.uniform1f(U.h, artH / (art.clientWidth / 1.5)); gl.uniform2f(U.m, mouse[0], mouse[1]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    ctx.clearRect(0, 0, W, H);
    const k = kind().k, gust = Math.sin(t / 3700) * 0.6 + Math.sin(t / 1300) * 0.25;
    if (k === "rain") { ctx.strokeStyle = "rgba(90,120,150,.32)"; ctx.lineWidth = 1; ctx.beginPath(); }
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.y += p.vy * dt; p.x += (p.vx + (k === "rain" ? 0 : gust * p.z + Math.sin(t / 900 + p.ph) * 0.4)) * dt; p.r += p.vr * dt;
      if (p.y > H + 20 || p.x > W + 30 || p.x < -40 || p.y < -90) { ps[i] = born(false); continue; }
      if (k === "rain") { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * 1.6, p.y + p.vy * 1.6); continue; }
      const im = sprites[p.i % sprites.length];
      if (k === "fly" || k === "moon") { ctx.globalAlpha = (0.5 + 0.5 * Math.sin(t / 600 + p.ph)) * (k === "moon" ? 0.55 : 0.95); const s = 22 * p.z; ctx.drawImage(im, p.x - s / 2, p.y - s / 2, s, s); }
      else if (k === "snow") { ctx.globalAlpha = 0.9 * p.z; const s = 13 * p.z; ctx.drawImage(im, p.x, p.y, s, s); }
      else { const s = (art3 ? 23 : 17) * p.z, f = Math.cos(t / 700 + p.ph); ctx.globalAlpha = 0.9; ctx.setTransform(Math.cos(p.r), Math.sin(p.r), -Math.sin(p.r) * f, Math.cos(p.r) * f, p.x, p.y); ctx.drawImage(im, -s / 2, -s / 2, s, s); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    }
    ctx.globalAlpha = 1;
    if (k === "rain") ctx.stroke();
    if (k === "fire" && t > nextFire) { nextFire = t + R(900, 2400); firework(R(W * 0.08, W * 0.92), R(20, artH * 0.32), SMALL ? 26 : 44); }
    bursts = bursts.filter((b) => (b.l -= 0.022 * dt) > 0);
    for (const b of bursts) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 0.03 * dt; b.vx *= 0.985; ctx.globalAlpha = b.l; ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, 2.4, 2.4); }
    ctx.globalAlpha = 1;
  };
  const sync = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (on && vis && !document.hidden) raf = requestAnimationFrame(draw); else if (!on) ctx.clearRect(0, 0, W, H);
    glCv.style.opacity = on && ready ? 1 : 0;
  };
  new IntersectionObserver((e) => { vis = e[0].isIntersecting; sync(); }).observe(paper);
  new ResizeObserver(size).observe(paper);
  document.addEventListener("visibilitychange", sync);
  paper.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { const r = paper.getBoundingClientRect(); want = [(e.clientX - r.left) / W - 0.5, (e.clientY - r.top) / H - 0.5]; } }, { passive: true });
  return {
    setMonth(m, img) {                               // img：已載入的背景圖
      month = m; size(); seed(); ready = false;
      if (gl && img?.naturalWidth) { try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); ready = true; } catch (_) {} }
      sync();
    },
    setOn(v) { on = v; sync(); },
    burst(x, y) { if (on) firework(x, y, 30, kind().c || ["#e8b84a", "#c0433a", "#f6dfa0"]); }
  };
}
