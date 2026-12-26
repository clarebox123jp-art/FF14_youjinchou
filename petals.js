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

  function canvasIn(box) {
    const cv = document.createElement("canvas"), g = cv.getContext("2d"), o = { cv, g, w: 0, h: 0 };
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    box.appendChild(cv);
    o.fit = () => {
      const w = box.clientWidth, h = box.clientHeight, k = Math.min(devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
      o.w = w; o.h = h; o.k = k;
    };
    new ResizeObserver(o.fit).observe(box); o.fit();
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
  function draw(o, img, p, alpha) {
    const f = Math.cos(p.flip), k = o.k, q = (f < 0 ? -1 : 1) * (0.28 + 0.72 * Math.abs(f)), c = Math.cos(p.r), s = Math.sin(p.r);
    o.g.globalAlpha = alpha;
    o.g.setTransform(c * k, s * k, -s * q * k, c * q * k, p.x * k, p.y * k);
    o.g.drawImage(img, p.c * 128, 0, 128, 128, -p.s / 2, -p.s / 2, p.s, p.s);
  }
  const clear = (o) => { o.g.setTransform(1, 0, 0, 1, 0, 0); o.g.globalAlpha = 1; o.g.clearRect(0, 0, o.cv.width, o.cv.height); };

  /* ---------- 首頁：全螢幕櫻花 ---------- */
  const home = document.querySelector(".home-petals[data-fall]");
  if (home) load("fx/" + home.dataset.fall + ".webp").then((img) => {
    const o = canvasIn(home), CELLS = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 7];   // 6、7 是整朵花，偶爾才出現
    let ps = [], lastY = scrollY;
    const want = () => Math.max(SET.min, Math.min(SET.max, Math.round(o.w * o.h / SET.perArea)));
    const born = (first) => {
      const p = leaf(CELLS, SET.size, SET.speed);
      p.x = R(-0.12, 1) * o.w; p.y = first ? R(-0.1, 1) * o.h : -p.s; p.wait = first ? 0 : R(0, 7);   // 隨機等一會兒再落下，避免整排
      return p;
    };
    jobs.push({ box: home, step(dt, t) {
      const n = want(); while (ps.length < n) ps.push(born(!ps.full)); ps.full = true; ps.length = n;
      const dy = Math.max(-200, Math.min(200, scrollY - lastY)); lastY = scrollY;
      const gust = 26 * Math.sin(t * 0.21) * Math.sin(t * 0.087 + 1) + 10 * Math.sin(t * 0.9);
      clear(o);
      for (let i = 0; i < n; i++) {
        const p = ps[i];
        if (p.wait > 0) { p.wait -= dt; continue; }
        move(p, dt, t, gust * (0.6 + 0.4 * Math.sin(p.y * 0.006 + t * 0.5)));
        p.y -= dy * (0.08 + 0.34 * p.z);                 // 捲動時近的花瓣移動得比遠的多
        if (p.y < -60 && dy > 0) { p.y = o.h + p.s; p.x = R(0, 1) * o.w; }
        else if (p.y > o.h + 50 || p.x < -0.2 * o.w - 60 || p.x > o.w + 60) { ps[i] = born(false); continue; }
        draw(o, img, p, 0.74 + 0.25 * p.z);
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
      const o = canvasIn(box); let ps = null;
      const born = (first) => {
        const p = leaf(K.cells, K.size, 0.8 * SET.speed), k = o.w / 340, f = K.from;
        p.s *= Math.max(0.7, k); p.x = R(f[0], f[1]) * o.w; p.y = R(f[2], f[3]) * o.w; p.amp *= 0.6; p.wind = R(-16, 2); p.age = 0;
        p.wait = first ? R(0, 9) : R(0.5, 8);
        if (first && !K.art) { p.wait = 0; p.y = R(0, 0.9) * o.h; p.age = 1; }
        return p;
      };
      const branch = (t) => {                            // 枝條：離枝頭越遠擺得越多
        const W = o.cv.width, H = Math.round(W * art.height / art.width), n = 80, sw = art.width / n, dw = W / n;
        const wind = Math.sin(t * 0.8) * 0.7 + Math.sin(t * 1.9 + 1) * 0.3 + 0.35 * Math.sin(t * 0.23);
        for (let i = 0; i < n; i++) {
          const far = 1 - i / n, y = K.bend * o.k * far * far * (wind + 0.35 * Math.sin(t * 2.3 - far * 4));
          o.g.drawImage(art, i * sw, 0, sw, art.height, i * dw, y, dw + 0.6, H);
        }
      };
      const tea = (t) => {
        const k = o.k, w = o.w * 0.94, h = w * art.height / art.width, x = o.w * 0.03, y = o.h - h - 4, g = o.g;
        g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.drawImage(art, x, y, w, h);
        for (let i = 0; i < 16; i++) {                   // 熱氣：一團團淡霧緩緩上升、散開
          const u = (t * 0.085 + i / 16) % 1, side = i % 2 ? 1 : -1;
          const cx = x + w * (0.47 + side * 0.05) + Math.sin(u * 5 + t * 0.5 + i % 2 * 2) * w * 0.05 * (0.3 + u), cy = y + h * 0.18 - u * (y + h * 0.05);
          const r = w * (0.035 + 0.085 * u), a = Math.sin(Math.PI * Math.min(1, u * 1.15)) * 0.42;
          const m = g.createRadialGradient(cx, cy, 0, cx, cy, r); m.addColorStop(0, "rgba(255,255,255," + Math.max(0, a) + ")"); m.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = m; g.fillRect(cx - r, cy - r, r * 2, r * 2);
        }
      };
      jobs.push({ box, step(dt, t) {
        clear(o); if (!o.w) return;
        if (box.dataset.corner === "tea") return tea(t);
        if (!ps) ps = Array.from({ length: K.n }, () => born(true));
        if (art) branch(t);
        const gust = -10 + 12 * Math.sin(t * 0.4);
        ps.forEach((p, i) => {
          if (p.wait > 0) { p.wait -= dt; return; }
          p.age += dt; move(p, dt, t, gust);
          if (p.y > o.h + p.s || p.x < -p.s) { ps[i] = born(false); return; }
          draw(o, img, p, Math.min(1, p.age * 1.5, Math.max(0, (o.h - p.y) / 60), Math.max(0, (p.x + p.s) / 50)));
        });
      } });
      box.classList.add("is-live");
    }).catch(() => {});
  });

  let last = 0;
  requestAnimationFrame(function loop(now) {             // 分頁在背景時瀏覽器會自動暫停
    requestAnimationFrame(loop);
    if (now - last < 15) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const j of jobs) j.step(dt, now / 1000);
  });
})();
