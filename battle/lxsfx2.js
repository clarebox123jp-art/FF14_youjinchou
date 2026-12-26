/* lxsfx2.js — 小英雄大對抗 第二代合成音效引擎（2026-12-10）
   用法：LXSFX2.play(ctx, dest, id, opt)
     ctx  = AudioContext；dest = 要接到的節點（主音量）
     id   = 音效名稱（見 LXSFX2.list()）
     opt  = { v:'a'|'b' 版本, pitch:半音(-12~12), speed:倍數(0.5~2), echo:0~1, rev:0~1, vol:0~1.5 }
   回傳這次播放的長度（秒）。每個音效都是即時合成，不需要音檔（i_walk 甲版例外，要先 LXSFX2.setSample 放入腳步聲）。
   設計：每次播放建一條 乾聲 → (殘響 Convolver) + (回音 Delay 回授) → 輸出 的小匯流排，播完自動拆掉。 */
(function (G) {
  'use strict';
  var NB = null, IRS = {}, SAMPLES = {};

  function noiseBuf(ctx) {
    if (NB && NB.sampleRate === ctx.sampleRate) return NB;
    var n = ctx.sampleRate * 2, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return (NB = b);
  }
  /* 殘響用的空間脈衝：立體聲雜訊、指數衰減、越後面越悶（模擬真實房間高頻先被吸掉） */
  function getIR(ctx, sec) {
    var k = ctx.sampleRate + ':' + sec.toFixed(1);
    if (IRS[k]) return IRS[k];
    var n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), lp = 0;
      for (var i = 0; i < n; i++) {
        var p = i / n, a = 0.9 - p * 0.75;
        lp = lp + (1 - a) * ((Math.random() * 2 - 1) - lp) * 0.9 + a * ((Math.random() * 2 - 1) - lp) * 0.1;
        d[i] = (lp * 0.6 + (Math.random() * 2 - 1) * 0.4 * (1 - p)) * Math.pow(1 - p, 3.2) * (i < 64 ? i / 64 : 1);
      }
    }
    return (IRS[k] = b);
  }
  var CONVS = [];
  function sharedConv(ctx, dest, sec) {
    for (var i = 0; i < CONVS.length; i++) { var c = CONVS[i]; if (c.ctx === ctx && c.dest === dest && c.sec === sec) return c.node; }
    var n = ctx.createConvolver(); n.buffer = getIR(ctx, sec); n.connect(dest);
    CONVS.push({ ctx: ctx, dest: dest, sec: sec, node: n }); return n;
  }
  var SHAPE = null;
  function shaper(ctx, amt) {
    var ws = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n);
    for (var i = 0; i < n; i++) { var x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * amt) / Math.tanh(amt); }
    ws.curve = c; ws.oversample = '2x'; return ws;
  }

  /* ===== 基本零件（P = 這次播放的環境：時間會依速度縮放、頻率會依音調縮放） ===== */
  function env(P, g, t, a, d, peak, sus, rel) {
    /* t 起點(秒,未縮放)；a 起音；d 衰減；peak 峰值；sus 持續比例(0=打擊型)；rel 收尾 */
    var T = P.T(t), A = P.D(a), Dd = P.D(d), R = P.D(rel || 0.05);
    g.gain.setValueAtTime(0.0001, T);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), T + Math.max(A, 0.002));
    if (sus) {
      g.gain.setValueAtTime(Math.max(peak, 0.0002), T + A);
      g.gain.exponentialRampToValueAtTime(Math.max(peak * sus, 0.0002), T + A + Dd);
      g.gain.exponentialRampToValueAtTime(0.0001, T + A + Dd + R);
      return A + Dd + R;
    }
    g.gain.exponentialRampToValueAtTime(0.0001, T + A + Dd);
    return A + Dd;
  }
  function tone(P, o) {
    /* o: {type,f,f2,t,dur,a,peak,sus,rel,glide:'exp'|'lin',det,vib,vibHz,to,curve} */
    var c = P.ctx, os = c.createOscillator(), g = c.createGain(), T = P.T(o.t || 0);
    os.type = o.type || 'sine';
    if (o.curve) { os.frequency.setValueCurveAtTime(new Float32Array(o.curve.map(P.F)), T, P.D(o.dur)); }
    else {
      os.frequency.setValueAtTime(P.F(o.f), T);
      if (o.f2) {
        if (o.glide === 'lin') os.frequency.linearRampToValueAtTime(P.F(o.f2), T + P.D(o.gt || o.dur));
        else os.frequency.exponentialRampToValueAtTime(P.F(o.f2), T + P.D(o.gt || o.dur));
      }
    }
    if (o.det) os.detune.value = o.det;
    if (o.vib) {
      var l = c.createOscillator(), lg = c.createGain();
      l.frequency.value = o.vibHz || 6; lg.gain.value = P.F(o.f) * o.vib;
      l.connect(lg); lg.connect(os.frequency); l.start(T); l.stop(T + P.D(o.dur) + 0.3);
    }
    var len = env(P, g, o.t || 0, o.a || 0.005, o.dur, o.peak || 0.2, o.sus, o.rel);
    var node = os;
    if (o.lp) { var f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = P.F(o.lp); f.Q.value = o.lq || 0.7; os.connect(f); node = f; }
    node.connect(g); g.connect(o.to || P.out);
    os.start(T); os.stop(T + P.D(len) + 0.05);
    return g;
  }
  function noise(P, o) {
    /* o: {t,dur,a,peak,sus,rel,ft,f,f2,q,curve,am,amHz,to} 濾波雜訊（風聲、刷聲、爆裂） */
    var c = P.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), T = P.T(o.t || 0);
    s.buffer = noiseBuf(c); s.loop = true;
    f.type = o.ft || 'bandpass'; f.Q.value = o.q == null ? 1 : o.q;
    if (o.curve) f.frequency.setValueCurveAtTime(new Float32Array(o.curve.map(P.F)), T, P.D(o.dur));
    else {
      f.frequency.setValueAtTime(P.F(o.f || 1000), T);
      if (o.f2) f.frequency.exponentialRampToValueAtTime(P.F(o.f2), T + P.D(o.dur));
    }
    var len = env(P, g, o.t || 0, o.a || 0.003, o.dur, o.peak || 0.3, o.sus, o.rel);
    s.connect(f);
    var last = f;
    if (o.am) {
      var amg = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      amg.gain.value = 1 - o.am; l.type = o.amType || 'sine'; l.frequency.value = (o.amHz || 20) * P.sp;
      lg.gain.value = o.am; l.connect(lg); lg.connect(amg.gain); f.connect(amg); last = amg;
      l.start(T); l.stop(T + P.D(len) + 0.05);
    }
    last.connect(g); g.connect(o.to || P.out);
    s.start(T, Math.random() * 1.5); s.stop(T + P.D(len) + 0.05);
    return g;
  }
  function bell(P, o) {
    /* FM 鈴聲：o {f,ratio,idx,t,dur,peak,to} 冰晶、閃光、法陣用 */
    var c = P.ctx, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain(), T = P.T(o.t || 0);
    var fr = P.F(o.f);
    car.frequency.value = fr; mod.frequency.value = fr * (o.ratio || 3.5);
    mg.gain.setValueAtTime(fr * (o.idx || 2), T); mg.gain.exponentialRampToValueAtTime(fr * 0.05, T + P.D(o.dur));
    mod.connect(mg); mg.connect(car.frequency);
    var len = env(P, g, o.t || 0, o.a || 0.002, o.dur, o.peak || 0.1);
    car.connect(g); g.connect(o.to || P.out);
    car.start(T); mod.start(T); car.stop(T + P.D(len) + 0.05); mod.stop(T + P.D(len) + 0.05);
  }
  function partials(P, o) {
    /* 金屬/玻璃：一組不成倍數的泛音各自衰減 o {fs:[...], t, dur, peak, to} */
    o.fs.forEach(function (fq, i) {
      tone(P, { f: fq, t: o.t, dur: o.dur * (1 - i * 0.6 / o.fs.length), a: 0.001, peak: o.peak / (1 + i * 0.35), to: o.to });
    });
  }
  function pluck(P, o) {
    /* Karplus-Strong 撥弦：o {f,t,dur,peak,bright(0~1),to} 弓弦、豎琴 */
    var c = P.ctx, sr = c.sampleRate, fr = P.F(o.f), len = Math.floor(sr * P.D(o.dur)), b = c.createBuffer(1, len, sr), d = b.getChannelData(0);
    var N = Math.max(2, Math.round(sr / fr)), buf = new Float32Array(N), br = o.bright == null ? 0.5 : o.bright;
    for (var i = 0; i < N; i++) buf[i] = Math.random() * 2 - 1;
    var k = 0, damp = 0.999 - (1 - br) * 0.006;
    for (i = 0; i < len; i++) {
      var nx = (k + 1) % N, v = buf[k];
      buf[k] = damp * (br * v + (1 - br) * 0.5 * (v + buf[nx]));
      d[i] = v; k = nx;
    }
    var s = c.createBufferSource(), g = c.createGain(), T = P.T(o.t || 0);
    s.buffer = b; g.gain.value = o.peak || 0.3; s.connect(g); g.connect(o.to || P.out); s.start(T);
  }
  function thud(P, t, f, peak, dur) { return tone(P, { f: f, f2: f * 0.42, t: t, dur: dur || 0.14, a: 0.002, peak: peak }); }
  function sample(P, name, t, peak) {
    var b = SAMPLES[name]; if (!b) return;
    var c = P.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b; s.playbackRate.value = P.pm; g.gain.value = peak || 1; s.connect(g); g.connect(P.out); s.start(P.T(t));
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function walkCurve(n, lo, hi) { var a = [], v = (lo + hi) / 2; for (var i = 0; i < n; i++) { v += rnd(-1, 1) * (hi - lo) * 0.18; v = Math.min(hi, Math.max(lo, v)); a.push(v); } return a; }

  /* ===== 音效配方：每個 id 兩個版本 a(甲)/b(乙)；d = 預設參數；fn 回傳長度(未縮放秒) ===== */
  var R = {
    b_ice: {
      a: { n: '冰晶長矛', d: { rev: 0.35, echo: 0 }, fn: function (P) {
        for (var i = 0; i < 9; i++) bell(P, { f: 1900 + i * 260 + rnd(-60, 60), ratio: 2.76, idx: 1.4, t: i * 0.038, dur: 0.32, peak: 0.07 });
        noise(P, { ft: 'highpass', f: 4000, f2: 9000, q: 0.7, t: 0, dur: 0.4, a: 0.06, peak: 0.13 });
        noise(P, { ft: 'highpass', f: 2500, q: 0.7, t: 0.38, dur: 0.07, peak: 0.45 });
        partials(P, { fs: [1870, 2730, 3910, 5230, 6610], t: 0.38, dur: 1.1, peak: 0.16 });
        thud(P, 0.38, 150, 0.5, 0.16);
        return 1.6;
      } },
      b: { n: '寒冰碎裂', d: { rev: 0.25, echo: 0 }, fn: function (P) {
        for (var i = 0; i < 26; i++) { var t = Math.pow(i / 26, 0.7) * 0.5; noise(P, { f: rnd(2500, 6500), q: 3, t: t, dur: rnd(0.008, 0.025), peak: rnd(0.25, 0.5) }); }
        tone(P, { f: 3200, f2: 1500, t: 0, dur: 0.5, a: 0.05, peak: 0.04 });
        noise(P, { ft: 'highpass', f: 1800, q: 0.6, t: 0.5, dur: 0.3, peak: 0.45 });
        partials(P, { fs: [2210, 3170, 4480, 5930], t: 0.5, dur: 0.6, peak: 0.12 });
        thud(P, 0.5, 120, 0.4);
        return 1.2;
      } }
    },
    b_bliz: {
      a: { n: '暴風雪', d: { rev: 0.5, echo: 0 }, fn: function (P) {
        noise(P, { curve: walkCurve(40, 400, 1500), q: 5, t: 0, dur: 2.2, a: 0.45, sus: 0.7, rel: 0.6, peak: 0.3 });
        noise(P, { curve: walkCurve(40, 700, 2200), q: 7, t: 0.15, dur: 2.0, a: 0.5, sus: 0.6, rel: 0.6, peak: 0.2 });
        noise(P, { ft: 'lowpass', f: 180, q: 0.7, t: 0, dur: 2.2, a: 0.6, sus: 0.8, rel: 0.6, peak: 0.28 });
        for (var i = 0; i < 12; i++) bell(P, { f: rnd(2000, 5200), ratio: 2.76, idx: 1.2, t: rnd(0.3, 1.8), dur: 0.5, peak: 0.05 });
        partials(P, { fs: [1650, 2480, 3720, 5050], t: 1.55, dur: 1.0, peak: 0.12 });
        thud(P, 1.55, 110, 0.45, 0.3);
        return 2.9;
      } },
      b: { n: '急凍風暴', d: { rev: 0.45, echo: 0.15 }, fn: function (P) {
        noise(P, { f: 300, f2: 3200, q: 2, t: 0, dur: 1.0, a: 0.9, peak: 0.4 });
        tone(P, { type: 'sawtooth', f: 80, f2: 160, t: 0, dur: 1.0, a: 0.8, peak: 0.06, lp: 600 });
        noise(P, { ft: 'highpass', f: 1500, q: 0.5, t: 1.0, dur: 0.35, peak: 0.55 });
        thud(P, 1.0, 100, 0.6, 0.35);
        partials(P, { fs: [1980, 2890, 4150, 5600], t: 1.0, dur: 0.9, peak: 0.13 });
        [3520, 2960, 2640, 2220, 1980, 1760, 1480].forEach(function (f, i) { bell(P, { f: f, ratio: 3.01, idx: 1, t: 1.05 + i * 0.09, dur: 0.6, peak: 0.06 }); });
        return 2.3;
      } }
    },
    b_flash: {
      a: { n: '神光一閃', d: { rev: 0.5, echo: 0.2 }, fn: function (P) {
        tone(P, { f: 600, f2: 4800, t: 0, dur: 0.18, a: 0.01, peak: 0.16 });
        noise(P, { ft: 'highpass', f: 6000, q: 0.5, t: 0.16, dur: 0.14, peak: 0.25 });
        bell(P, { f: 3520, ratio: 1.5, idx: 1.8, t: 0.17, dur: 1.1, peak: 0.16 });
        [2637, 2643].forEach(function (f) { tone(P, { f: f, t: 0.18, dur: 0.9, a: 0.02, peak: 0.05 }); });
        return 1.4;
      } },
      b: { n: '閃光彈', d: { rev: 0.3, echo: 0 }, fn: function (P) {
        noise(P, { f: 3000, q: 1, t: 0, dur: 0.04, peak: 0.6 });
        tone(P, { f: 1800, f2: 300, t: 0, dur: 0.09, peak: 0.2 });
        tone(P, { f: 6800, t: 0.03, dur: 0.7, a: 0.01, peak: 0.035 });
        for (var i = 0; i < 7; i++) bell(P, { f: rnd(3000, 6000), ratio: 2, idx: 1, t: 0.05 + i * 0.05 + rnd(0, 0.03), dur: 0.25, peak: 0.05 });
        return 1.0;
      } }
    },
    b_guard: {
      a: { n: '盾牌鏗鏘', d: { rev: 0.25, echo: 0 }, fn: function (P) {
        noise(P, { f: 3000, q: 0.8, t: 0, dur: 0.035, peak: 0.5 });
        partials(P, { fs: [430, 1032, 1645, 2290, 3015, 3890], t: 0, dur: 0.9, peak: 0.17 });
        thud(P, 0, 120, 0.6, 0.13);
        return 1.1;
      } },
      b: { n: '能量護壁', d: { rev: 0.4, echo: 0 }, fn: function (P) {
        noise(P, { ft: 'lowpass', f: 800, q: 0.7, t: 0, dur: 0.09, peak: 0.45 });
        [110, 110.8, 165].forEach(function (f) { tone(P, { type: 'sawtooth', f: f, t: 0, dur: 0.7, a: 0.08, sus: 0.6, rel: 0.25, peak: 0.07, lp: 1500 }); });
        tone(P, { f: 1760, t: 0.05, dur: 0.55, a: 0.02, peak: 0.05, vib: 0.01, vibHz: 9 });
        tone(P, { f: 220, t: 0, dur: 0.6, a: 0.05, peak: 0.12 });
        return 1.1;
      } }
    },
    b_taunt: {
      a: { n: '略略略（卡通）', d: { rev: 0.15, echo: 0 }, fn: function (P) {
        [[784, 0], [659, 0.17], [880, 0.34], [784, 0.51], [659, 0.68]].forEach(function (n) {
          tone(P, { type: 'square', f: n[0] * 0.98, f2: n[0], gt: 0.04, t: n[1], dur: 0.15, a: 0.01, sus: 0.7, rel: 0.04, peak: 0.08, lp: 2200, vib: 0.012, vibHz: 7 });
          noise(P, { f: 700, f2: 1800, q: 4, t: n[1], dur: 0.06, peak: 0.05 });
        });
        return 0.95;
      } },
      b: { n: '挑釁怒吼', d: { rev: 0.3, echo: 0 }, fn: function (P) {
        var c = P.ctx, sh = shaper(c, 3), f = c.createBiquadFilter(), g = c.createGain(), T = P.T(0);
        f.type = 'lowpass'; f.Q.value = 2;
        f.frequency.setValueAtTime(P.F(300), T); f.frequency.exponentialRampToValueAtTime(P.F(2200), T + P.D(0.25)); f.frequency.exponentialRampToValueAtTime(P.F(500), T + P.D(0.75));
        g.gain.value = 0.11; sh.connect(f); f.connect(g); g.connect(P.out);
        [0, 7, -9].forEach(function (det) { tone(P, { type: 'sawtooth', curve: [98, 112, 104, 92], det: det, t: 0, dur: 0.75, a: 0.05, sus: 0.8, rel: 0.15, peak: 0.6, to: sh }); });
        thud(P, 0, 90, 0.55, 0.2);
        noise(P, { ft: 'lowpass', f: 1200, t: 0, dur: 0.1, peak: 0.3 });
        return 1.0;
      } }
    },
    i_walk: {
      a: { n: '錄音 A 加快', d: { speed: 1.6, rev: 0, echo: 0 }, fn: function (P) {
        for (var i = 0; i < 6; i++) sample(P, i % 2 ? 'step_r' : 'step_l', i * 0.58, 1);
        return 6 * 0.58 + 0.4;
      } },
      b: { n: '合成泥土腳步', d: { speed: 1.6, rev: 0, echo: 0 }, fn: function (P) {
        for (var i = 0; i < 6; i++) {
          var t = i * 0.58 + rnd(-0.02, 0.02), k = i % 2 ? 1.08 : 1;
          noise(P, { ft: 'lowpass', f: 900 * k, q: 0.8, t: t, dur: 0.08, peak: 0.45 });
          thud(P, t, 85 * k, 0.25, 0.05);
          for (var j = 0; j < 3; j++) noise(P, { f: rnd(2000, 4000), q: 3, t: t + 0.01 + j * 0.018, dur: 0.012, peak: 0.12 });
        }
        return 6 * 0.58 + 0.3;
      } }
    },
    mg_block: {
      a: { n: '咻一聲閃開', d: { rev: 0.15, echo: 0 }, fn: function (P) {
        noise(P, { f: 2600, f2: 850, q: 2.5, t: 0, dur: 0.2, a: 0.04, peak: 0.45 });
        tone(P, { f: 1400, f2: 2300, t: 0, dur: 0.1, a: 0.01, peak: 0.035 });
        return 0.4;
      } },
      b: { n: '輕巧閃身', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        noise(P, { f: 3500, f2: 1500, q: 2, t: 0, dur: 0.1, a: 0.02, peak: 0.4 });
        noise(P, { f: 3000, f2: 1200, q: 2, t: 0.09, dur: 0.1, a: 0.02, peak: 0.25 });
        tone(P, { f: 500, f2: 1500, t: 0.02, dur: 0.08, a: 0.005, peak: 0.08 });
        return 0.4;
      } }
    },
    mz_swingH: {
      a: { n: '重劍橫掃', d: { rev: 0.15, echo: 0 }, fn: function (P) {
        noise(P, { curve: [300, 700, 1300, 900, 500], q: 1.6, t: 0, dur: 0.4, a: 0.14, peak: 0.55 });
        tone(P, { f: 75, f2: 45, t: 0.1, dur: 0.3, a: 0.05, peak: 0.22 });
        return 0.6;
      } },
      b: { n: '破空重擊', d: { rev: 0.2, echo: 0 }, fn: function (P) {
        noise(P, { curve: [250, 600, 1500, 1100], q: 1.4, t: 0, dur: 0.45, a: 0.3, peak: 0.55 });
        noise(P, { ft: 'highpass', f: 2500, q: 0.7, t: 0.42, dur: 0.05, peak: 0.3 });
        thud(P, 0.42, 110, 0.5, 0.18);
        return 0.75;
      } }
    },
    mz_eswing: {
      a: { n: '鈍鈍揮擊', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        noise(P, { f: 750, f2: 330, q: 2, t: 0, dur: 0.22, a: 0.06, peak: 0.42 });
        return 0.35;
      } },
      b: { n: '爪子抓擊', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        [0, 0.09].forEach(function (t, i) { noise(P, { f: 1900 - i * 300, q: 4, t: t, dur: 0.09, a: 0.01, peak: 0.38, am: 0.7, amHz: 60, amType: 'sawtooth' }); });
        return 0.3;
      } }
    },
    mz_bow: {
      a: { n: '弓弦震響', d: { rev: 0.15, echo: 0 }, fn: function (P) {
        pluck(P, { f: 110, t: 0, dur: 0.5, peak: 0.5, bright: 0.65 });
        noise(P, { f: 3000, f2: 1400, q: 1.5, t: 0.03, dur: 0.2, a: 0.03, peak: 0.2 });
        return 0.6;
      } },
      b: { n: '輕弓快射', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        pluck(P, { f: 196, t: 0, dur: 0.32, peak: 0.42, bright: 0.75 });
        noise(P, { ft: 'highpass', f: 4000, q: 0.7, t: 0.02, dur: 0.08, peak: 0.28 });
        tone(P, { f: 900, f2: 400, t: 0.01, dur: 0.06, peak: 0.06 });
        return 0.45;
      } }
    },
    mz_throw: {
      a: { n: '旋轉飛出', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        noise(P, { f: 1400, f2: 900, q: 3, t: 0, dur: 0.36, a: 0.03, peak: 0.38, am: 0.8, amHz: 18 });
        return 0.45;
      } },
      b: { n: '輕輕一拋', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        noise(P, { f: 2200, f2: 1200, q: 2, t: 0, dur: 0.12, a: 0.02, peak: 0.35 });
        tone(P, { f: 600, f2: 900, t: 0, dur: 0.05, peak: 0.08 });
        return 0.25;
      } }
    },
    mz_bolt: {
      a: { n: '電流滋滋', d: { rev: 0.2, echo: 0 }, fn: function (P) {
        var c = P.ctx, sh = shaper(c, 4), hp = c.createBiquadFilter(), g = c.createGain();
        hp.type = 'highpass'; hp.frequency.value = P.F(300); g.gain.value = 0.08; sh.connect(hp); hp.connect(g); g.connect(P.out);
        tone(P, { type: 'sawtooth', curve: walkCurve(30, 80, 420), t: 0, dur: 0.45, a: 0.01, sus: 0.8, rel: 0.08, peak: 0.7, to: sh });
        for (var i = 0; i < 22; i++) noise(P, { ft: 'highpass', f: 3000, q: 0.7, t: rnd(0, 0.45), dur: rnd(0.004, 0.015), peak: rnd(0.2, 0.4) });
        tone(P, { f: 2400, f2: 200, t: 0, dur: 0.1, peak: 0.13 });
        return 0.6;
      } },
      b: { n: '落雷霹靂', d: { rev: 0.35, echo: 0 }, fn: function (P) {
        noise(P, { ft: 'highpass', f: 1000, q: 0.5, t: 0, dur: 0.035, peak: 0.7 });
        noise(P, { f: 5000, q: 1.2, t: 0.02, dur: 0.22, peak: 0.2, am: 0.6, amHz: 45, amType: 'square' });
        noise(P, { ft: 'lowpass', f: 140, q: 0.7, t: 0.03, dur: 1.0, a: 0.05, peak: 0.45 });
        return 1.2;
      } }
    },
    mz_water: {
      a: { n: '啵啵水泡', d: { rev: 0.2, echo: 0 }, fn: function (P) {
        for (var i = 0; i < 5; i++) { var f = rnd(420, 900); tone(P, { f: f, f2: f * 2.1, t: i * 0.055 + rnd(0, 0.02), dur: 0.06, a: 0.003, peak: 0.22 }); }
        noise(P, { ft: 'lowpass', f: 2500, q: 0.8, t: 0.27, dur: 0.2, peak: 0.16 });
        return 0.55;
      } },
      b: { n: '水柱噴射', d: { rev: 0.2, echo: 0 }, fn: function (P) {
        noise(P, { ft: 'lowpass', f: 1800, f2: 800, q: 1.5, t: 0, dur: 0.38, a: 0.03, peak: 0.38, am: 0.35, amHz: 28 });
        for (var i = 0; i < 3; i++) { var f = rnd(500, 1000); tone(P, { f: f, f2: f * 2, t: 0.1 + i * 0.08, dur: 0.05, peak: 0.12 }); }
        return 0.5;
      } }
    },
    mz_note: {
      a: { n: '直笛三連音', d: { rev: 0.3, echo: 0.25 }, fn: function (P) {
        [1047, 1319, 1568].forEach(function (f, i) {
          tone(P, { f: f, t: i * 0.11, dur: 0.16, a: 0.02, sus: 0.7, rel: 0.08, peak: 0.16, vib: 0.006, vibHz: 5.5 });
          tone(P, { f: f * 2, t: i * 0.11, dur: 0.12, a: 0.02, peak: 0.02 });
          noise(P, { f: f * 2, q: 8, t: i * 0.11, dur: 0.12, a: 0.02, peak: 0.04 });
        });
        bell(P, { f: 3136, ratio: 2, idx: 1, t: 0.33, dur: 0.4, peak: 0.05 });
        return 0.8;
      } },
      b: { n: '豎琴滑音', d: { rev: 0.35, echo: 0 }, fn: function (P) {
        [523, 587, 659, 784, 880, 1047].forEach(function (f, i) { pluck(P, { f: f, t: i * 0.05, dur: 0.6, peak: 0.22, bright: 0.55 }); });
        return 0.9;
      } }
    },
    mz_hblade: {
      a: { n: '利刃斬中', d: { rev: 0.12, echo: 0 }, fn: function (P) {
        noise(P, { f: 4000, q: 1, t: 0, dur: 0.06, peak: 0.5 });
        noise(P, { ft: 'lowpass', f: 600, q: 0.8, t: 0.01, dur: 0.08, peak: 0.5 });
        thud(P, 0.01, 160, 0.4, 0.1);
        partials(P, { fs: [2200, 3300, 4700], t: 0, dur: 0.25, peak: 0.06 });
        return 0.35;
      } },
      b: { n: '鏘的一聲', d: { rev: 0.2, echo: 0 }, fn: function (P) {
        noise(P, { f: 3500, q: 1, t: 0, dur: 0.04, peak: 0.45 });
        partials(P, { fs: [1500, 2350, 3600, 5100], t: 0, dur: 0.5, peak: 0.14 });
        thud(P, 0.01, 140, 0.35, 0.1);
        return 0.6;
      } }
    },
    mz_harrow: {
      a: { n: '咚嗡（插進去）', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        noise(P, { ft: 'highpass', f: 3000, q: 0.7, t: 0, dur: 0.012, peak: 0.5 });
        thud(P, 0, 220, 0.5, 0.08);
        var g = tone(P, { f: 330, t: 0.01, dur: 0.35, a: 0.003, peak: 0.1 });
        var c = P.ctx, l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 35 * P.sp; lg.gain.value = 0.05; l.connect(lg); lg.connect(g.gain); l.start(P.T(0)); l.stop(P.T(0.4));
        return 0.45;
      } },
      b: { n: '刺中', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        noise(P, { f: 2500, q: 2, t: 0, dur: 0.03, peak: 0.55 });
        noise(P, { ft: 'lowpass', f: 700, t: 0.005, dur: 0.05, peak: 0.35 });
        tone(P, { f: 300, f2: 120, t: 0, dur: 0.05, peak: 0.3 });
        return 0.2;
      } }
    },
    mz_chant: {
      a: { n: '神秘低吟', d: { rev: 0.55, echo: 0 }, fn: function (P) {
        var c = P.ctx;
        [0, 2, 4, 7].forEach(function (st, i) {
          var t = i * 0.42, r = Math.pow(2, st / 12), f1 = c.createBiquadFilter(), f2 = c.createBiquadFilter(), m = c.createGain();
          f1.type = 'bandpass'; f1.frequency.value = P.F(700); f1.Q.value = 6; f2.type = 'bandpass'; f2.frequency.value = P.F(1150); f2.Q.value = 7;
          m.gain.value = 1; f1.connect(m); f2.connect(m); m.connect(P.out);
          [220, 221.3, 330].forEach(function (f) {
            var g = tone(P, { type: 'sawtooth', f: f * r, t: t, dur: 0.38, a: 0.08, sus: 0.6, rel: 0.12, peak: 0.16, to: f1 });
            g.connect(f2);
          });
        });
        return 4 * 0.42 + 0.3;
      } },
      b: { n: '法陣充能', d: { rev: 0.45, echo: 0.2 }, fn: function (P) {
        var one = P.opt.one;   /* 遊戲裡每 0.42 秒呼叫一次：one = 第幾下(0~3 循環)，只播那一下 */
        if (one != null) { var st1 = [0, 2, 4, 7][one % 4], r1 = Math.pow(2, st1 / 12);
          bell(P, { f: 880 * r1, ratio: 3.5, idx: 1.5, t: 0, dur: 0.4, peak: 0.08 });
          bell(P, { f: 1760 * r1, ratio: 2, idx: 1, t: 0.02, dur: 0.3, peak: 0.04 });
          tone(P, { f: 400 * r1, f2: 1200 * r1, t: 0, dur: 0.12, a: 0.01, peak: 0.03 });
          noise(P, { ft: 'highpass', f: 7000, q: 0.5, t: 0, dur: 0.4, a: 0.1, peak: 0.02 });
          return 0.45; }
        [0, 2, 4, 7].forEach(function (st, i) {
          var t = i * 0.42, r = Math.pow(2, st / 12);
          bell(P, { f: 880 * r, ratio: 3.5, idx: 1.5, t: t, dur: 0.4, peak: 0.08 });
          bell(P, { f: 1760 * r, ratio: 2, idx: 1, t: t + 0.02, dur: 0.3, peak: 0.04 });
          tone(P, { f: 400 * r, f2: 1200 * r, t: t, dur: 0.12, a: 0.01, peak: 0.03 });
        });
        noise(P, { ft: 'highpass', f: 7000, q: 0.5, t: 0, dur: 1.7, a: 0.4, sus: 0.6, rel: 0.3, peak: 0.03 });
        return 4 * 0.42 + 0.4;
      } }
    },
    /* ===== 第三輪（老師：放箭要「箭矢飛出去的尖銳聲音」；雷電出手前兩版都不要） ===== */
    mz_bow3: {
      a: { n: '破空尖嘯', d: { rev: 0.15, echo: 0 }, fn: function (P) {
        pluck(P, { f: 147, t: 0, dur: 0.22, peak: 0.18, bright: 0.7 });
        noise(P, { curve: [3600, 3400, 3000, 2600], q: 16, t: 0.02, dur: 0.38, a: 0.03, peak: 0.55 });
        tone(P, { curve: [3600, 3400, 3000, 2600], t: 0.02, dur: 0.38, a: 0.03, peak: 0.05 });
        noise(P, { ft: 'highpass', f: 5000, q: 0.7, t: 0.02, dur: 0.12, peak: 0.12 });
        return 0.5;
      } },
      b: { n: '咻——穿雲箭', d: { rev: 0.2, echo: 0.1 }, fn: function (P) {
        pluck(P, { f: 196, t: 0, dur: 0.18, peak: 0.14, bright: 0.75 });
        tone(P, { f: 4200, f2: 1800, t: 0.02, dur: 0.5, a: 0.02, peak: 0.09, vib: 0.008, vibHz: 22 });
        noise(P, { f: 4200, f2: 1800, q: 12, t: 0.02, dur: 0.5, a: 0.02, peak: 0.45 });
        return 0.6;
      } },
      c: { n: '疾風快箭', d: { rev: 0.1, echo: 0 }, fn: function (P) {
        noise(P, { ft: 'highpass', f: 3500, q: 0.7, t: 0, dur: 0.012, peak: 0.45 });
        noise(P, { f: 6500, f2: 3000, q: 8, t: 0.005, dur: 0.16, a: 0.008, peak: 0.6 });
        tone(P, { f: 5200, f2: 2600, t: 0.005, dur: 0.14, a: 0.005, peak: 0.05 });
        return 0.25;
      } }
    },
    mz_bolt3: {
      a: { n: '雷光彈', d: { rev: 0.2, echo: 0 }, fn: function (P) {
        var c = P.ctx, bp = c.createBiquadFilter(), g = c.createGain();
        bp.type = 'bandpass'; bp.frequency.value = P.F(1800); bp.Q.value = 0.8; g.gain.value = 0.5; bp.connect(g); g.connect(P.out);
        var sq = tone(P, { type: 'square', f: 1200, f2: 300, t: 0, dur: 0.32, a: 0.005, peak: 0.35, to: bp });
        var l = c.createOscillator(), lg = c.createGain(); l.type = 'square'; l.frequency.value = 55 * P.sp; lg.gain.value = 0.3; l.connect(lg); lg.connect(sq.gain); l.start(P.T(0)); l.stop(P.T(0.4));
        noise(P, { ft: 'highpass', f: 4000, q: 0.7, t: 0, dur: 0.03, peak: 0.5 });
        for (var i = 0; i < 14; i++) noise(P, { ft: 'highpass', f: 3500, q: 0.7, t: rnd(0.02, 0.32), dur: rnd(0.004, 0.012), peak: rnd(0.15, 0.35) });
        return 0.45;
      } },
      b: { n: '電弧放射', d: { rev: 0.2, echo: 0 }, fn: function (P) {
        var c = P.ctx, sh = shaper(c, 5), hp = c.createBiquadFilter(), g = c.createGain();
        hp.type = 'highpass'; hp.frequency.value = P.F(180); g.gain.value = 0.09; sh.connect(hp); hp.connect(g); g.connect(P.out);
        [100, 150.6, 201.2].forEach(function (f) { tone(P, { type: 'sawtooth', f: f, f2: f * 1.6, t: 0, dur: 0.42, a: 0.01, sus: 0.85, rel: 0.06, peak: 0.6, to: sh }); });
        noise(P, { f: 2500, q: 1, t: 0, dur: 0.45, a: 0.01, sus: 0.7, rel: 0.06, peak: 0.18, am: 0.9, amHz: 90, amType: 'square' });
        for (var i = 0; i < 10; i++) noise(P, { ft: 'highpass', f: 3000, q: 0.7, t: rnd(0, 0.42), dur: rnd(0.005, 0.015), peak: rnd(0.2, 0.4) });
        return 0.55;
      } },
      c: { n: '閃電箭', d: { rev: 0.25, echo: 0 }, fn: function (P) {
        noise(P, { ft: 'highpass', f: 2000, q: 0.6, t: 0, dur: 0.025, peak: 0.7 });
        var g = tone(P, { type: 'sawtooth', f: 3000, f2: 400, t: 0.01, dur: 0.28, a: 0.003, peak: 0.12, lp: 6000 });
        var c = P.ctx, l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 70 * P.sp; lg.gain.value = 0.1; l.connect(lg); lg.connect(g.gain); l.start(P.T(0)); l.stop(P.T(0.35));
        noise(P, { f: 6000, q: 1.5, t: 0.03, dur: 0.3, a: 0.01, peak: 0.22, am: 0.7, amHz: 38, amType: 'square' });
        return 0.45;
      } }
    }
  };

  /* 音量校正：離線量測每個版本最大聲的 50ms 段落，統一到同樣響度且峰值不破音（2026-12-10 量測） */
  var GAIN = {"b_ice_a":0.75,"b_ice_b":0.87,"b_bliz_a":0.87,"b_bliz_b":0.59,"b_flash_a":1.41,"b_flash_b":2.08,"b_guard_a":0.74,"b_guard_b":1.61,"b_taunt_a":2.48,"b_taunt_b":0.91,"i_walk_b":2.41,"mg_block_a":4.76,"mg_block_b":4.31,"mz_swingH_a":1.63,"mz_swingH_b":0.95,"mz_eswing_a":10.13,"mz_eswing_b":25.76,"mz_bow_a":0.88,"mz_bow_b":1.06,"mz_throw_a":13.68,"mz_throw_b":7.2,"mz_bolt_a":1.77,"mz_bolt_b":1.05,"mz_water_a":2.84,"mz_water_b":3.99,"mz_note_a":1.17,"mz_note_b":1.77,"mz_hblade_a":1.38,"mz_hblade_b":1.48,"mz_harrow_a":0.95,"mz_harrow_b":2.44,"mz_chant_a":2.93,"mz_chant_b":3.36,"i_walk_a":1.2,"mz_bow3_a":2.07,"mz_bow3_b":2.1,"mz_bow3_c":2.36,"mz_bolt3_a":1.53,"mz_bolt3_b":1.48,"mz_bolt3_c":1.59};
  function play(ctx, dest, id, opt) {
    var rec = R[id]; if (!rec) return 0;
    opt = opt || {};
    var vk = rec[opt.v] ? opt.v : 'a', V = rec[vk], dd = V.d || {};
    var pitch = opt.pitch == null ? (dd.pitch || 0) : opt.pitch,
      speed = opt.speed == null ? (dd.speed || 1) : opt.speed,
      echo = opt.echo == null ? (dd.echo || 0) : opt.echo,
      rev = opt.rev == null ? (dd.rev || 0) : opt.rev,
      vol = opt.vol == null ? 1 : opt.vol;
    speed = Math.max(0.25, Math.min(3, speed));
    var t0 = ctx.currentTime + 0.03, pm = Math.pow(2, pitch / 12);
    var out = ctx.createGain(); out.gain.value = vol * (GAIN[id + '_' + vk] || 1);
    var lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 15; lim.attack.value = 0.002; lim.release.value = 0.12;
    out.connect(lim); lim.connect(dest);
    var dry = ctx.createGain(); dry.gain.value = 1; dry.connect(out);
    var tail = 0.2, nodes = [out, dry, lim];
    if (rev > 0.001) {
      /* 殘響共用：同一個 ctx＋輸出＋長度只建一個 Convolver，每次播放只加一條送出音量（舊 iPad 連打也不卡） */
      var irSec = Math.round((0.6 + rev * 2.4) * 10) / 10, cv = sharedConv(ctx, dest, irSec), rg = ctx.createGain();
      rg.gain.value = rev * 0.85 * out.gain.value;
      dry.connect(rg); rg.connect(cv); nodes.push(rg); tail = Math.max(tail, irSec);
    }
    if (echo > 0.001) {
      var dl = ctx.createDelay(2), fb = ctx.createGain(), eg = ctx.createGain(), lp = ctx.createBiquadFilter();
      dl.delayTime.value = Math.min(1.5, (0.14 + echo * 0.22) / speed); fb.gain.value = 0.25 + echo * 0.4; eg.gain.value = 0.25 + echo * 0.45;
      lp.type = 'lowpass'; lp.frequency.value = 3200;
      dry.connect(eg); eg.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(out);
      nodes.push(dl, fb, eg, lp); tail = Math.max(tail, dl.delayTime.value * 8);
    }
    var P = {
      ctx: ctx, out: dry, pm: pm, sp: speed, opt: opt,
      T: function (t) { return t0 + Math.max(0, t) / speed; },
      D: function (d) { return d / speed; },
      F: function (f) { return f * pm; }
    };
    var len = V.fn(P) / speed;
    setTimeout(function () { nodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }, (len + tail + 0.5) * 1000);
    return len;
  }
  function list() {
    return Object.keys(R).map(function (id) { return { id: id, a: R[id].a.n, b: R[id].b.n, c: R[id].c ? R[id].c.n : null, da: R[id].a.d, db: R[id].b.d, dc: R[id].c ? R[id].c.d : null }; });
  }
  function setSample(name, buf) { SAMPLES[name] = buf; }

  /* ===== 老師定案的設定（2026-12-10 第二輪試聽頁，speed/vol 已換成倍數；echo/rev 0~1） =====
     遊戲裡一律用 LXSFX2.fire(ctx, dest, id) 播，數字只改這裡。 */
  var PRESET = {
    b_ice:     { v: 'b', pitch: 8,  speed: 0.60, echo: 0.05, rev: 0.15, vol: 1 },
    b_bliz:    { v: 'a', pitch: 0,  speed: 0.65, echo: 0.15, rev: 0.50, vol: 1 },
    b_flash:   { v: 'a', pitch: 10, speed: 0.65, echo: 0.20, rev: 0.50, vol: 1 },
    b_guard:   { v: 'a', pitch: 12, speed: 0.60, echo: 0,    rev: 0.25, vol: 1 },
    b_taunt:   { v: 'b', pitch: -3, speed: 1.65, echo: 0.35, rev: 0.30, vol: 1 },
    mg_block:  { v: 'a', pitch: 12, speed: 1.00, echo: 0.10, rev: 0.25, vol: 1 },
    mz_swingH: { v: 'a', pitch: -5, speed: 0.55, echo: 0.10, rev: 0.15, vol: 1 },
    mz_eswing: { v: 'a', pitch: 10, speed: 1.50, echo: 0,    rev: 0.10, vol: 1 },
    mz_throw:  { v: 'a', pitch: 5,  speed: 0.50, echo: 0,    rev: 0.10, vol: 1 },
    mz_water:  { v: 'a', pitch: 0,  speed: 0.75, echo: 0.15, rev: 0.55, vol: 1 },
    mz_note:   { v: 'a', pitch: 0,  speed: 0.80, echo: 0.40, rev: 0.85, vol: 1 },
    mz_hblade: { v: 'a', pitch: 0,  speed: 0.50, echo: 0,    rev: 0.15, vol: 1 },
    mz_harrow: { v: 'b', pitch: 0,  speed: 0.70, echo: 0,    rev: 0.10, vol: 1 },
    mz_chant:  { v: 'b', pitch: 0,  speed: 1.00, echo: 0.50, rev: 0.75, vol: 1 },
    /* 第三輪（老師 12-10）：放箭＝丙 疾風快箭、雷電出手＝丙 閃電箭 */
    mz_bow3:   { v: 'c', pitch: 12, speed: 0.65, echo: 0.05, rev: 0.15, vol: 1 },
    mz_bolt3:  { v: 'c', pitch: 12, speed: 0.75, echo: 0.05, rev: 0.55, vol: 1 }
  };
  /* 走路：老師選「錄音 A 加快」音調 +5、音量 40%；遊戲裡每踏一步呼叫一次 step()，左右腳輪流 */
  var WALK = { pitch: 5, vol: 0.4 }, _stepN = 0;
  function fire(ctx, dest, id, extra) {
    var p = PRESET[id]; if (!p || !ctx || !dest) return 0;
    var o = {}, k; for (k in p) o[k] = p[k]; if (extra) for (k in extra) o[k] = extra[k];
    try { return play(ctx, dest, id, o); } catch (e) { return 0; }
  }
  function step(ctx, dest, volMul) {
    var b = SAMPLES[(_stepN++ % 2) ? 'step_r' : 'step_l']; if (!b || !ctx || !dest) return;
    try {
      var s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = b; s.playbackRate.value = Math.pow(2, WALK.pitch / 12) * (0.97 + Math.random() * 0.06);
      g.gain.value = WALK.vol * (volMul == null ? 1 : volMul); s.connect(g); g.connect(dest); s.start();
    } catch (e) {}
  }
  var _walkLoading = null;
  function loadWalk(ctx, base) {
    /* base = 專案根目錄的相對路徑（主遊戲 ''，小遊戲／迷宮 '../'） */
    if (_walkLoading) return _walkLoading;
    _walkLoading = Promise.all([['step_l', 'i_walk_l'], ['step_r', 'i_walk_r']].map(function (nf) {
      return fetch(base + 'sfx2/' + nf[1] + '.mp3').then(function (r) { return r.arrayBuffer(); }).then(function (ab) {
        return new Promise(function (res, rej) { var q = ctx.decodeAudioData(ab, res, rej); if (q && q.then) q.then(res, rej); });
      }).then(function (buf) { SAMPLES[nf[0]] = buf; });
    })).catch(function () { _walkLoading = null; });
    return _walkLoading;
  }
  G.LXSFX2 = { play: play, list: list, setSample: setSample, fire: fire, step: step, loadWalk: loadWalk, has: function (id) { return !!PRESET[id]; }, PRESET: PRESET };
})(typeof window !== 'undefined' ? window : this);
