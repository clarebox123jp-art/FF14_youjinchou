/* ============================================================
   飄落特效（花瓣、枝葉、熱茶）　圖片在 fx/ 資料夾，由 ChatGPT 繪製（2026-12-26）
   - 首頁：<div class="home-petals" data-fall="sakura">　全螢幕，花瓣少量、隨機、有遠近
   - 內頁右上角：<div class="corner-fx" data-corner="bamboo|plum|maple|tea">
   - 想改數量、大小、速度：改下面的 SET
   - 系統開啟「減少動態效果」時不播放；切到別的分頁時暫停
   ============================================================ */
(function () {
  const SET = {
    perArea: 85000,     // 首頁：每多少平方像素放一片（數字越大，花瓣越少）
    min: 7, max: 18,    // 首頁：最少與最多幾片
    size: [18, 42],     // 首頁：花瓣大小（遠的小、近的大）
    speed: 1            // 整體速度倍率
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const R = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const jobs = [];      // 每個特效一個 { box, step(秒, 毫秒), on }

  /* 每片花瓣是一個小元素，只改 transform：用畫布畫在部分電腦會讓畫面停頓，這樣最順 */
  function sprites(box, img) {
    const N = Math.round(img.width / 128), els = [], o = { w: 0, h: 0 };
    const fit = () => { o.w = box.clientWidth; o.h = box.clientHeight; };
    new ResizeObserver(fit).observe(box); fit();
    o.show = (i, p, alpha) => {
      let e = els[i];
      if (!e) {
        e = els[i] = document.createElement("i");
        e.style.cssText = "position:absolute;left:0;top:0;width:64px;height:64px;margin:-32px 0 0 -32px;will-change:transform,opacity;background:url('" + img.src + "') 0 0/" + N * 100 + "% 100% no-repeat";
        box.appendChild(e);
      }
      const f = Math.cos(p.flip), q = (f < 0 ? -1 : 1) * (0.28 + 0.72 * Math.abs(f)), k = p.s / 64;
      if (e.leaf !== p) { e.leaf = p; e.style.backgroundPosition = (p.c / (N - 1) * 100) + "% 0"; }
      e.style.opacity = alpha.toFixed(2);
      e.style.transform = "translate3d(" + p.x.toFixed(1) + "px," + p.y.toFixed(1) + "px,0) rotate(" + p.r.toFixed(3) + "rad) scale(" + k.toFixed(3) + "," + (k * q).toFixed(3) + ")";
    };
    o.hide = (i) => { if (els[i]) els[i].style.opacity = 0; };
    o.trim = (n) => { for (let i = n; i < els.length; i++) o.hide(i); };
    return o;
  }

  /* 一片花瓣／葉子：各自的速度、擺幅、節奏、翻轉都不同，像紙片一樣左右飄再滑落 */
  function leaf(cells, size, speed) {
    const z = Math.pow(Math.random(), 1.4);              // 0 遠、1 近（遠的比較多）
    return {
      z, c: pick(cells), s: size[0] + (size[1] - size[0]) * z,
      vy: R(20, 36) * (0.55 + 0.75 * z) * speed, wind: R(-6, 16),
      amp: R(14, 46) * (0.5 + 0.6 * z), w1: R(0.55, 1.25), w2: R(0.17, 0.4), p1: R(0, 6.3), p2: R(0, 6.3),
      r: R(0, 6.3), vr: R(-0.5, 0.5), flip: R(0, 6.3), vf: R(0.5, 1.7), wait: 0, x: 0, y: 0, a: 1
    };
  }
  function move(p, dt, t, gust) {
    const s = Math.sin(t * p.w1 + p.p1), c = Math.cos(t * p.w1 + p.p1);
    p.x += (p.wind + p.amp * p.w1 * c + p.amp * 0.5 * Math.sin(t * p.w2 + p.p2) + gust * (0.4 + p.z)) * dt;
    p.y += p.vy * (0.62 + 0.55 * s * s + 0.25 * Math.sin(t * p.w2 * 1.7 + p.p1)) * dt;   // 擺到兩側時慢、滑下來時快
    p.r += (p.vr + c * 0.7) * dt; p.flip += p.vf * dt;
  }
  /* ---------- 首頁：全螢幕櫻花 ---------- */
  const home = document.querySelector(".home-petals[data-fall]");
  if (home) load("fx/" + home.dataset.fall + ".webp").then((img) => {
    const o = sprites(home, img);
    const CELLS = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7];   // 6、7 是整朵花，偶爾才出現
    let ps = [], lastY = scrollY;
    const want = () => Math.max(SET.min, Math.min(SET.max, Math.round(o.w * o.h / SET.perArea)));
    const born = (first) => {
      const p = leaf(CELLS, SET.size, SET.speed);
      p.x = R(-0.12, 1) * o.w; p.y = first ? R(-0.1, 1) * o.h : -p.s; p.wait = first ? 0 : R(0, 7);   // 隨機等一會兒再落下，避免整排
      return p;
    };
    jobs.push({ box: home, step(dt, t) {
      const n = want(); while (ps.length < n) ps.push(born(!ps.full)); ps.full = true; ps.length = n; o.trim(n);
      const dy = Math.max(-200, Math.min(200, scrollY - lastY)); lastY = scrollY;
      const gust = 26 * Math.sin(t * 0.21) * Math.sin(t * 0.087 + 1) + 10 * Math.sin(t * 0.9);
      for (let i = 0; i < n; i++) {
        const p = ps[i];
        if (p.wait > 0) { p.wait -= dt; continue; }
        move(p, dt, t, gust * (0.6 + 0.4 * Math.sin(p.y * 0.006 + t * 0.5)));
        p.y -= dy * (0.08 + 0.34 * p.z);                 // 捲動時近的花瓣移動得比遠的多
        if (p.y < -60 && dy > 0) { p.y = o.h + p.s; p.x = R(0, 1) * o.w; }
        else if (p.y > o.h + 50 || p.x < -0.2 * o.w - 60 || p.x > o.w + 60) { ps[i] = born(false); o.hide(i); continue; }
        o.show(i, p, 0.74 + 0.25 * p.z);
      }
    } });
    home.classList.add("is-live");
  }).catch(() => {});

  /* ---------- 內頁右上角 ---------- */
  const KIND = {
    bamboo: { art: "bamboo", fall: "bamboo-leaves", cells: [0, 1, 2], n: 3, size: [24, 40], bend: 9, from: [0.1, 0.8, 0.25, 0.6] },
    plum: { art: "plum", fall: "plum-petals", cells: [0, 1, 2, 3], n: 4, size: [9, 17], bend: 6, from: [0.12, 0.9, 0.15, 0.5] },
    maple: { fall: "leaves", cells: [0, 1, 2, 3, 0, 1], n: 7, size: [24, 58], from: [0.05, 1.05, -0.08, -0.04] },
    tea: { art: "tea" }
  };
  document.querySelectorAll(".corner-fx[data-corner]").forEach((box) => {
    const K = KIND[box.dataset.corner]; if (!K) return;
    Promise.all([K.art ? load("fx/" + K.art + ".webp") : null, K.fall ? load("fx/" + K.fall + ".webp") : null]).then(([art, img]) => {
      const sway = K.bend ? branch(box, art, K.bend) : null, steam = K.art === "tea" ? tea(box, art) : null, o = img && sprites(box, img);
      const born = (first) => {
        const p = leaf(K.cells, K.size, 0.8 * SET.speed), k = o.w / 340, f = K.from;
        p.s *= Math.max(0.7, k); p.x = R(f[0], f[1]) * o.w; p.y = R(f[2], f[3]) * o.w; p.amp *= 0.6; p.wind = R(-16, 2); p.age = 0;
        p.wait = first ? R(0, 9) : R(0.5, 8);
        if (first && !K.art) { p.wait = 0; p.y = R(0, 0.9) * o.h; p.age = 1; }
        return p;
      };
      let ps = null;
      jobs.push({ box, step(dt, t) {
        if (!box.clientWidth) return;
        if (sway) sway(t);
        if (steam) return steam(t);
        if (!ps) ps = Array.from({ length: K.n }, () => born(true));
        const gust = -10 + 12 * Math.sin(t * 0.4);
        ps.forEach((p, i) => {
          if (p.wait > 0) { p.wait -= dt; return; }
          p.age += dt; move(p, dt, t, gust);
          if (p.y > o.h + p.s || p.x < -p.s) { ps[i] = born(false); o.hide(i); return; }
          o.show(i, p, Math.max(0, Math.min(1, p.age * 1.5, (o.h - p.y) / 60, (p.x + p.s) / 50)));
        });
      } });
      box.classList.add("is-live");
    }).catch(() => {});
  });

  /* 枝條：離枝頭越遠擺得越多（小張 WebGL；不支援時顯示不動的圖） */
  function branch(box, art, bend) {
    const cv = document.createElement("canvas"), css = "position:absolute;left:0;top:0;width:100%;aspect-ratio:" + art.width + "/" + Math.round(art.height * 1.05);
    const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) { art.style.cssText = "position:absolute;left:0;top:0;width:100%"; box.appendChild(art); return null; }
    cv.style.cssText = css; cv.width = art.width; cv.height = Math.round(art.height * 1.05); gl.viewport(0, 0, cv.width, cv.height); box.appendChild(cv);
    const sh = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); return s; }, p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, "attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}"));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 u;uniform sampler2D c;uniform float t,w,b;
      void main(){float f=1.-u.x;vec2 p=vec2(u.x,u.y*1.05-b*f*f*(w+.35*sin(t*2.3-f*4.)));
      p.x+=.004*f*sin(t*1.7+u.y*6.);gl_FragColor=texture2D(c,p)*step(0.,p.y)*step(p.y,1.);}`));
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    for (const [n, f] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, f);
    const U = (n) => gl.getUniformLocation(p, n), ut = U("t"), uw = U("w"); gl.uniform1f(U("b"), bend / (340 * art.height / art.width));
    let prev = 0;
    return (t) => {
      if (t - prev < 0.032) return; prev = t;            // 約 30 格就夠柔順
      gl.uniform1f(ut, t % 3600); gl.uniform1f(uw, Math.sin(t * 0.8) * 0.7 + Math.sin(t * 1.9 + 1) * 0.3 + 0.35 * Math.sin(t * 0.23));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  /* 熱茶：茶杯是圖片，熱氣是一團團淡霧緩緩上升、散開 */
  function tea(box, art) {
    art.alt = ""; art.style.cssText = "position:absolute;left:3%;bottom:4px;width:94%"; box.appendChild(art);
    const N = 14, puffs = Array.from({ length: N }, () => {
      const e = document.createElement("i");
      e.style.cssText = "position:absolute;left:0;top:0;width:80px;height:80px;margin:-40px 0 0 -40px;will-change:transform,opacity;opacity:0;background:radial-gradient(circle closest-side,rgba(255,255,255,.95),rgba(255,255,255,.4) 45%,rgba(255,255,255,0))";
      box.appendChild(e); return e;
    });
    return (t) => {
      const w = box.clientWidth * 0.94, h = w * art.naturalHeight / art.naturalWidth, x = w * 0.032, y = box.clientHeight - h - 4;
      puffs.forEach((e, i) => {
        const u = (t * 0.085 + i / N) % 1, side = i % 2 ? 1 : -1;
        const cx = x + w * (0.47 + side * 0.05) + Math.sin(u * 5 + t * 0.5 + i % 2 * 2) * w * 0.05 * (0.3 + u), cy = y + h * 0.18 - u * (y + h * 0.05);
        e.style.opacity = (Math.max(0, Math.sin(Math.PI * Math.min(1, u * 1.15))) * 0.42).toFixed(3);
        e.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0) scale(" + (w * (0.035 + 0.085 * u) / 40).toFixed(3) + ")";
      });
    };
  }

  let last = 0;
  requestAnimationFrame(function loop(now) {             // 分頁在背景時瀏覽器會自動暫停
    requestAnimationFrame(loop);
    if (now - last < 15) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const j of jobs) j.step(dt, now / 1000);
  });
})();
