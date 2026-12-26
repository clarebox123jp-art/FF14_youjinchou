/* ============================================================
   立體動態背景（2026-12-26）
   - 每張背景圖配一張「遠近圖」（同資料夾的 depth/同檔名.webp，越白越近）和一張「補景圖」（同檔名-back.webp，近景後面被擋住的部分），
     用 WebGL 算出近景、中景、遠景的位移：捲動時鏡頭會前進、升降，近的動得多、遠的動得少。
   - 作用在 #homeBg（首頁）、#pageBg（內頁）、[data-scene]（知識王、福引）
   - 沒有遠近圖、裝置不支援、或系統開啟「減少動態效果」時，維持原本的靜態背景
   - 想改強弱：改下面的 SET
   ============================================================ */
(function () {
  const SET = {
    rise: 0.075,      // 捲動整頁時，鏡頭升降的幅度
    push: 0.17,       // 捲動整頁時，鏡頭往前推進的幅度
    kick: 0.05,       // 正在捲動時額外的位移
    idle: 0.011,      // 靜止時鏡頭輕輕飄動的幅度
    mouse: 0.014      // 滑鼠移動時的幅度（電腦）
  };
  /* 會有水波的區域：[中心x, 中心y, 半寬, 半高]，以整張圖為 0~1 */
  const WATER = {
    "home-bg-day": [0.87, 0.75, 0.17, 0.2], "home-bg-night": [0.74, 0.86, 0.3, 0.13],
    "about-bg-castle": [0.2, 0.92, 0.3, 0.09], "about-bg-garden": [0.5, 0.8, 0.26, 0.13],
    "gallery-bg-fuji": [0.6, 0.93, 0.4, 0.07], "shop-bg": [0.42, 0.75, 0.2, 0.14]
  };
  const box = document.getElementById("homeBg") || document.getElementById("pageBg") || document.querySelector("[data-scene]");
  if (!box || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;pointer-events:none";
  const gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return;

  const VS = "attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
  const FS = `precision highp float;varying vec2 u;uniform sampler2D c,d,b;uniform vec2 v,m,o;uniform float z,t,k;uniform vec4 w;
  vec2 at(float h){return o+((u-.5)*v-m*(h-.18))/(1.+z*h);}
  void main(){
    const float N=18.;float h=1.,e=0.,g=0.;vec2 p=at(1.);
    for(float i=0.;i<=N;i++){h=1.-i/N;p=at(h);e=texture2D(d,p).r-h;if(e>=0.)break;g=e;}
    h+=clamp(e/max(e-g,.0001),0.,1.)/N*step(.0001,-g);p=at(h);
    float r=texture2D(d,p).r,sky=smoothstep(.1,.0,r)*smoothstep(.62,.3,p.y);
    p+=sky*vec2(sin(p.y*7.+t*.21)+.5*sin(p.x*9.-t*.16),.6*sin(p.x*8.+t*.18))*.0035;
    vec2 q=(p-w.xy)/w.zw;float wet=smoothstep(1.,.45,dot(q,q));
    p.x+=wet*(sin(p.y*230.+t*1.7)+.6*sin(p.y*131.-t*1.1+p.x*20.))*.0011;
    vec3 s=texture2D(c,p).rgb;
    float near=texture2D(d,at(h-.1)).r,far=texture2D(d,at(h+.1)).r;          // 近景移開後露出的縫：改用補景圖，才不會拉出條紋
    s=mix(s,texture2D(b,at(far)).rgb,smoothstep(.03,.09,h-far)*smoothstep(.02,.07,near-h));
    float lamp=smoothstep(.72,.98,s.r)*smoothstep(.34,.6,s.r-s.b)*smoothstep(.04,.2,r);
    s+=s*lamp*.13*(sin(t*2.7+floor(p.x*14.)*2.1)+.5*sin(t*5.3+floor(p.x*14.)));
    gl_FragColor=vec4(s,k);}`;
  let U = {};
  try {
    const sh = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error("link");
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ["c", "d", "b", "v", "m", "o", "z", "t", "k", "w"]) U[n] = gl.getUniformLocation(p, n);
    gl.uniform1i(U.c, 0); gl.uniform1i(U.d, 1); gl.uniform1i(U.b, 2); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  } catch (e) { return; }
  box.appendChild(cv);
  let dead = false;
  cv.addEventListener("webglcontextlost", () => { dead = true; cv.style.display = "none"; });

  /* 目前該顯示哪張圖：讀畫面實際的背景設定，所以時段切換、輪播、管理者換圖都會跟著變 */
  const cache = {};
  const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const texture = (img) => {
    const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    for (const [n, f] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, f);
    return x;
  };
  function urlNow() {
    if (box.dataset.scene) return new URL(box.dataset.scene, location.href).href;
    const el = box.querySelector(".pbg-slide.is-on") || box, m = /url\("?([^")]+)"?\)/.exec(getComputedStyle(el).backgroundImage);
    return m ? m[1] : "";
  }
  function scene(url) {
    if (!cache[url]) cache[url] = (async () => {
      const m = /^(.*\/)([^/?#]+)\.webp$/.exec(url);
      if (!m || new URL(url, location.href).origin !== location.origin) return null;
      const [c, d, b] = await Promise.all([image(url), image(m[1] + "depth/" + m[2] + ".webp"), image(m[1] + "depth/" + m[2] + "-back.webp")]);
      return { c: texture(c), d: texture(d), b: texture(b), ar: c.width / c.height, w: WATER[decodeURIComponent(m[2])] || [9, 9, 0.1, 0.1] };
    })().catch(() => null);
    return cache[url];
  }
  let cur = null, old = null, fade = 1, asked = "";
  async function sync() {
    const url = urlNow(); if (url === asked) return; asked = url;
    const s = url ? await scene(url) : null;
    if (asked !== url) return;
    if (cur && s && cur !== s) { old = cur; fade = 0; }
    cur = s;
    if (!s) { cv.style.opacity = 0; old = null; } else { frame(performance.now(), true); cv.style.opacity = 1; }
  }
  new MutationObserver(sync).observe(box, { subtree: true, attributes: true, attributeFilter: ["class"] });
  new MutationObserver(sync).observe(document.head, { childList: true, subtree: true, characterData: true });

  let W = 0, H = 0, q = 1, slow = 0, runs = 0;             // q：裝置跑不順時自動降低解析度
  function size() {
    const w = box.clientWidth, h = box.clientHeight, k = Math.min(Math.min(devicePixelRatio || 1, 1.5), Math.sqrt(1300000 / Math.max(1, w * h))) * q;
    W = Math.max(1, Math.round(w * k)); H = Math.max(1, Math.round(h * k));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; gl.viewport(0, 0, W, H); if (cur) frame(performance.now(), true); }
  }

  /* 捲動位置：整頁捲動，或知識王那種「頁面裡的捲動區」都算 */
  let pos = 0, len = 1, sPos = 0, sProg = 0, seen = false, mx = 0, my = 0, sx = 0, sy = 0, busy = 0, last = 0;
  function read(el) {
    const r = el && el !== document && el.scrollHeight ? el : document.scrollingElement;
    if (r !== document.scrollingElement && r.clientHeight < innerHeight * 0.5) return;
    pos = r.scrollTop; len = Math.max(1, r.scrollHeight - r.clientHeight); busy = performance.now() + 900;
  }
  addEventListener("scroll", (e) => read(e.target), { passive: true, capture: true });
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; } }, { passive: true });

  function paint(s, alpha, T, z, prog) {
    const a = W / H, over = 0.9;                         // 稍微放大，邊緣才有移動空間
    let vx = 1, vy = s.ar / a; if (vy > 1) { vx = a / s.ar; vy = 1; }
    vx *= over; vy *= over;
    const room = Math.max(0, (1 - vx) / 2 - 0.05);       // 手機直式只看得到中間一段，捲動時順便左右帶過
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.c); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.d); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.b);
    gl.uniform2f(U.v, vx, vy); gl.uniform2f(U.m, T[0] * Math.min(1, vx + 0.25), T[1]); gl.uniform2f(U.o, 0.5 + (prog - 0.5) * Math.min(0.24, room), 0.5);
    gl.uniform1f(U.z, z); gl.uniform1f(U.k, alpha); gl.uniform4fv(U.w, s.w); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now, force) {
    if (dead || !cur) return;
    if (!force && now - last < (now < busy || fade < 1 ? 14 : 32)) return;   // 沒在捲動時降到約 30 格，省電
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!seen) { read(); sPos = pos; sProg = pos / len; seen = true; }
    const e = 1 - Math.exp(-dt * 6.5), t = now / 1000 % 3600;
    sPos += (pos - sPos) * e; sProg += (Math.min(1, pos / len) - sProg) * e; sx += (mx - sx) * e * 0.5; sy += (my - sy) * e * 0.5;
    const lag = Math.max(-1, Math.min(1, (pos - sPos) / innerHeight));
    const T = [Math.sin(t * 0.31) * SET.idle - sx * SET.mouse, -(sProg - 0.5) * SET.rise - lag * SET.kick + Math.sin(t * 0.23 + 1) * SET.idle * 0.45 - sy * SET.mouse];
    const z = 0.03 + sProg * SET.push + Math.abs(lag) * 0.05 + 0.012 * Math.sin(t * 0.19);
    gl.uniform1f(U.t, t);
    if (old) { fade = Math.min(1, fade + dt / 1.4); paint(old, 1, T, z, sProg); paint(cur, fade, T, z, sProg); if (fade >= 1) old = null; }
    else paint(cur, 1, T, z, sProg);
  }
  new ResizeObserver(size).observe(box); size(); sync(); addEventListener("load", sync);
  let prev = 0;
  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop);
    const gap = now - prev; prev = now;
    if (now < busy && gap < 200) { slow += gap; if (++runs === 45) { if (slow / runs > 25 && q > 0.5) { q *= 0.75; size(); } slow = runs = 0; } }
    frame(now);
  });
})();
