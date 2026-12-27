/* ============================================================
   ★ 首頁標題的金色動態火焰（2026-12-26）
   - 書法字是上層的 <img>（images/logo-title-ink.webp），這支程式只畫字後面的火焰、陰影與火光。
   - 火焰外形來自 images/title-flame-map.webp（R＝離火焰邊緣的距離，G＝可以晃動的幅度）。
   - 不支援 WebGL、或系統開啟「減少動態效果」時，維持靜態圖 images/title-flame-still.webp。
   想調整：改下面的 SET。
   ============================================================ */
(function () {
  "use strict";
  const SET = {
    speed: 1.0,      // 火焰速度
    sway: 1.0,       // 火焰晃動幅度
    sparks: 90,      // 火光數量（最多 90；手機自動減為 55）
    shadow: 0.5,     // 底部陰影濃度 0~1
    fps: 40          // 每秒最多畫幾次
  };
  const W = 1205, H = 803;                      // 火焰圖的座標大小（含四周留給火光的空間）
  // 火光的出生點：火焰邊緣上的 x,y
  const SPOTS = [426,639,1020,352,312,666,1070,357,153,511,151,412,230,275,198,337,210,600,402,665,278,309,229,606,411,237,954,586,984,336,146,506,868,290,873,589,999,607,990,609,385,689,491,612,476,331,383,305,942,611,887,582,989,336,431,208,783,323,154,515,407,619,906,330,1058,358,1081,527,388,641,684,293,585,322,303,663,141,362,321,649,416,207,403,679,477,616,1060,229,1071,346,645,317,996,270,192,579,213,624,1011,603,151,378,1061,354,338,648,1031,362,1071,509,134,457,917,300,218,292,602,303,430,212,434,603,393,686,956,626,898,584,176,589,323,681,925,282,915,301,497,306,235,609,784,317,1043,283,180,552,472,331,147,449,331,242,1024,268,777,303,989,341,508,606,213,627,962,278,503,615,182,351,1105,500,769,309,762,297,362,296,1035,260,228,633];

  const layer = document.getElementById("titleFlame");
  if (!layer) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (calm.matches) return;

  const VS = `
    attribute vec2 a; varying vec2 p;
    void main(){ p = vec2(a.x*.5+.5, .5-a.y*.5) * vec2(${W}., ${H}.); gl_Position = vec4(a,0.,1.); }`;
  const FS = `
    precision highp float;
    varying vec2 p; uniform sampler2D map; uniform float t, sway, shade;
    float h(vec2 q){ q = fract(q*vec2(.1031,.1030)); q += dot(q, q.yx+33.33); return fract((q.x+q.y)*q.x); }
    float n(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f);
      return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 q){ return n(q)*.55 + n(q*2.1+17.)*.3 + n(q*4.3+41.)*.15; }
    vec2 look(vec2 q){ return texture2D(map, q/vec2(${W}.,${H}.)).rg; }
    // 火焰的距離場：正值在火焰裡面。雜訊往右上方流動，尖端晃得多、靠近字的內圈幾乎不動
    float field(vec2 q){
      float amp = look(q).g;
      vec2 up = vec2(-t*22., t*105.);
      vec2 w = vec2(fbm((q+up)/62.)-.5, fbm((q+up)/70.+9.)-.5);
      vec2 w2 = vec2(n((q+up*1.5)/21.)-.5, n((q+up*1.5)/24.+5.)-.5);
      vec2 r = q + (w*vec2(46.,58.)*amp + w*5. + w2*vec2(8.,12.)*(amp+.12)) * sway;
      float d = (look(r).r*2.-1.)*32.;
      float lick = fbm((q+up*1.25)/vec2(24.,40.));
      return d + (lick-.47)*13.*(amp+.1)*sway;
    }
    void main(){
      float d = field(p);
      float body = smoothstep(-1., .9, d);
      // 底部陰影：同一個形狀往下移，邊緣放軟
      float s = (look(p-vec2(5.,15.)).r*2.-1.)*32.;
      float sh = smoothstep(-13., 7., s) * shade;
      // 外圍暖光
      float glow = smoothstep(-30., 2., d); glow *= glow*.34;
      // 金色漸層：邊緣深銅金 → 正金 → 中心亮金，再加由下往上變亮與流動的光澤
      float heat = fbm((p+vec2(-t*30., t*130.))/vec2(46.,64.));
      float v = clamp((690.-p.y)/480., 0., 1.);
      float k = smoothstep(0., 15., d)*.62 + (heat-.5)*.75 + v*.26;
      vec3 c = mix(vec3(.60,.27,.02), vec3(.86,.50,.05), smoothstep(-.12,.22,k));
      c = mix(c, vec3(.98,.75,.17), smoothstep(.2,.52,k));
      c = mix(c, vec3(1.,.94,.62), smoothstep(.55,.95,k));
      c = mix(vec3(.52,.21,.01), c, smoothstep(0., 2.6, d));      // 細細的深色邊，亮背景也看得清楚
      vec4 o = vec4(vec3(.17,.08,.02)*sh, sh);
      o = vec4(vec3(1.,.66,.16)*glow, glow) + o*(1.-glow);
      o = vec4(c*body, body) + o*(1.-body);
      gl_FragColor = o;
    }`;
  const VP = `
    attribute vec4 s; uniform float t, px; varying float life, ang, seed;
    float r(float x){ return fract(sin(x*91.7)*4375.5453); }
    void main(){
      float len = 1.5 + s.z*2.1, c = t/len + s.w, k = floor(c);
      life = fract(c); seed = r(s.w*37. + k);
      float e = 1.-(1.-life)*(1.-life);                         // 一開始噴得快，之後慢慢飄
      float rise = 85. + seed*165., drift = -18. + r(seed*9.+s.z)*92.;
      float wob = 6.2832*(seed + life*(.7+s.z));
      vec2 q = s.xy + vec2(drift*e + sin(wob)*12.*life, -rise*e);
      vec2 vel = vec2(drift*2.*(1.-life) + cos(wob)*40.*life, -rise*2.*(1.-life)-12.);
      ang = atan(vel.y, vel.x);
      gl_Position = vec4(q.x/${W}.*2.-1., 1.-q.y/${H}.*2., 0., 1.);
      gl_PointSize = (26. + 40.*seed*seed) * (1.-life*.5) * px;
    }`;
  const FP = `
    precision mediump float; varying float life, ang, seed;
    void main(){
      vec2 q = gl_PointCoord*2.-1.; float a = cos(ang), b = sin(ang);
      q = vec2(q.x*a+q.y*b, -q.x*b+q.y*a);
      float stretch = mix(3.4, 1.35, smoothstep(0.,.6,life));     // 剛飛出時拉長，之後變成光點
      float d = length(vec2(q.x, q.y*stretch));
      float core = smoothstep(.5,.36,d), halo = pow(max(0.,1.-length(q)),2.)*.6;
      float f = smoothstep(0.,.07,life)*(1.-smoothstep(.55,1.,life))*(.75+.25*sin(life*40.+seed*20.));
      vec3 c = mix(vec3(1.,.95,.6), vec3(.95,.5,.04), smoothstep(.2,.75,life*.45+d*1.1));
      float al = max(core, halo)*f;
      gl_FragColor = vec4(mix(vec3(1.,.6,.12), c, core)*al, al);
    }`;

  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl || !gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision) return;

  function program(vs, fs) {
    const pr = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) {
      const sh = gl.createShader(x[0]);
      gl.shaderSource(sh, x[1]); gl.compileShader(sh); gl.attachShader(pr, sh);
    });
    gl.linkProgram(pr);
    return gl.getProgramParameter(pr, gl.LINK_STATUS) ? pr : null;
  }
  const fire = program(VS, FS), spark = program(VP, FP);
  if (!fire || !spark) return;
  const U = function (pr, name) { return gl.getUniformLocation(pr, name); };
  const uf = { t: U(fire, "t"), sway: U(fire, "sway"), shade: U(fire, "shade") };
  const us = { t: U(spark, "t"), px: U(spark, "px") };
  const aQuad = gl.getAttribLocation(fire, "a"), aSpark = gl.getAttribLocation(spark, "s");

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const phone = window.matchMedia("(max-width: 640px)").matches;
  const count = Math.min(SET.sparks, SPOTS.length / 2, phone ? 55 : 90);
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    data.set([SPOTS[i * 2], SPOTS[i * 2 + 1], (i * 0.618) % 1, (i * 0.7549) % 1], i * 4);
  }
  const dots = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dots);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let quality = 1, ready = false, visible = true, raf = 0, last = 0, time = 3, slow = 0, dead = false;

  function fit() {
    const w = layer.clientWidth;
    const dpr = Math.min((window.devicePixelRatio || 1) * (window.pageZoom || 1), phone ? 1.75 : 2);
    const cw = Math.max(1, Math.round(Math.min(w * dpr, 1400) * quality)), ch = Math.round(cw * H / W);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  }
  function draw() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(fire);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(aQuad); gl.vertexAttribPointer(aQuad, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(uf.t, time * SET.speed); gl.uniform1f(uf.sway, SET.sway); gl.uniform1f(uf.shade, SET.shadow);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.useProgram(spark);
    gl.bindBuffer(gl.ARRAY_BUFFER, dots);
    gl.enableVertexAttribArray(aSpark); gl.vertexAttribPointer(aSpark, 4, gl.FLOAT, false, 0, 0);
    gl.uniform1f(us.t, time); gl.uniform1f(us.px, canvas.width / W * (phone ? 1.5 : 1));   // 手機畫面小，火光放大一點
    gl.drawArrays(gl.POINTS, 0, count);
  }
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const gap = now - last;
    if (gap < 1000 / SET.fps - 4) return;
    last = now;
    // 裝置跟不上時自動降低畫質，最低到一半
    if (gap < 500) {
      slow = gap > 45 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 25 && quality > 0.5) { quality = Math.max(0.5, quality - 0.2); slow = 0; fit(); }
    }
    time = (time + Math.min(gap, 100) / 1000) % 3600;
    draw();
  }
  // 捲離畫面、切到別的分頁、或開啟減少動態時就停，不耗電
  function update() {
    const run = ready && visible && !document.hidden && !calm.matches && !dead;
    layer.classList.toggle("is-live", ready && !calm.matches && !dead);
    if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  const img = new Image();
  img.onload = function () {
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); });
    layer.appendChild(canvas);
    fit(); draw();
    ready = true; update();
    window.addEventListener("resize", function () { fit(); if (!dead) draw(); });
    document.addEventListener("visibilitychange", update);
    if (calm.addEventListener) calm.addEventListener("change", update);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; update(); }).observe(layer);
    }
  };
  canvas.addEventListener("webglcontextlost", function () { dead = true; update(); });   // 顯示卡中斷 → 退回靜態圖
  img.src = "images/title-flame-map.webp";
})();
