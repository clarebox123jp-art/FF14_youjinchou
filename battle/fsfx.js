/* 全螢幕爆發特效：繪製器（LXFS）和配方（LXFS_RECIPES），取自小英雄大對抗 skill_fx.js，除了關掉手繪小圖、地裂、閃電、速度線改成尖的末端和更多分岔以外沒有修改。第一次放極限爆發前才由 fxplay.js 載入 */
(function(root){
'use strict';
var W = 1920, H = 1080;
function rng(seed){ var s = seed >>> 0 || 1; return function(){ s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return (s % 100000) / 100000; }; }
function hash(str){ var h = 2166136261; for(var i = 0; i < str.length; i++){ h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
function clamp(x, a, b){ return x < a ? a : (x > b ? b : x); }
function lerp(a, b, t){ return a + (b - a) * t; }
function ease(t){ t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
function easeIn(t){ t = clamp(t, 0, 1); return t * t; }
function bell(t){ t = clamp(t, 0, 1); return Math.sin(Math.PI * t); }
/* 進場快、尾段淡出的包絡 */
function env(t, a, b){ t = clamp(t, 0, 1); a = a == null ? 0.12 : a; b = b == null ? 0.3 : b; return t < a ? t / a : (t > 1 - b ? (1 - t) / b : 1); }
function hex(c){ c = c.replace('#', ''); if(c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2]; return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)]; }
function rgba(c, a){ var r = hex(c); return 'rgba(' + r[0] + ',' + r[1] + ',' + r[2] + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }
function pick(R, arr){ return arr[Math.floor(R() * arr.length) % arr.length]; }

/* ── 預先算好的發光貼圖(加快、而且邊緣乾淨) ── */
var _glowCache = {};
function glowSprite(color, core){
  var k = color + '|' + (core || 0);
  if(_glowCache[k]) return _glowCache[k];
  var c = document.createElement('canvas'); c.width = c.height = 128;
  var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, core ? 'rgba(255,255,255,1)' : rgba(color, 1));
  gr.addColorStop(core ? 0.18 : 0.25, rgba(color, 0.95));
  gr.addColorStop(0.5, rgba(color, 0.35));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  _glowCache[k] = c; return c;
}
var _softCache = {};
function softSprite(color){
  if(_softCache[color]) return _softCache[color];
  var c = document.createElement('canvas'); c.width = c.height = 128;
  var g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, rgba(color, 1)); gr.addColorStop(0.6, rgba(color, 0.5)); gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); _softCache[color] = c; return c;
}
function glow(g, x, y, r, color, a, core){ if(r <= 0.5 || a <= 0.003) return; g.globalAlpha = clamp(a, 0, 1); g.drawImage(glowSprite(color, core), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }

/* ════════ 圖層種類(每個都是 function(g, t, E) ,t 為整體秒數) ════════ */
var L = {};

/* 粒子群:from 點或區域噴出 */
L.particles = function(o, R){
  var n = o.n || 80, P = [], i;
  for(i = 0; i < n; i++){
    var ang = (o.dir != null ? o.dir : 0) + (R() - 0.5) * (o.spread != null ? o.spread : Math.PI * 2);
    var sp = lerp(o.speed ? o.speed[0] : 200, o.speed ? o.speed[1] : 900, R());
    var x0 = o.area ? lerp(o.area[0], o.area[2], R()) : (o.x != null ? o.x : W / 2) + (R() - 0.5) * (o.jitter || 0);
    var y0 = o.area ? lerp(o.area[1], o.area[3], R()) : (o.y != null ? o.y : H / 2) + (R() - 0.5) * (o.jitter || 0);
    P.push({ x0:x0, y0:y0, vx:Math.cos(ang) * sp, vy:Math.sin(ang) * sp, t0:(o.t0 || 0) + R() * (o.stagger || 0.25),
      life:lerp(o.life ? o.life[0] : 0.5, o.life ? o.life[1] : 1.2, R()), r:lerp(o.size ? o.size[0] : 4, o.size ? o.size[1] : 12, R()),
      c:pick(R, o.colors), ph:R() * 6.28 });
  }
  return function(g, t){
    g.globalCompositeOperation = 'lighter';
    for(var i = 0; i < P.length; i++){
      var p = P[i], lt = t - p.t0; if(lt < 0 || lt > p.life) continue;
      var u = lt / p.life, dr = o.drag || 0.8, k = (1 - Math.exp(-dr * lt * 3)) / (dr * 3 || 1);
      var x = p.x0 + p.vx * k + (o.wave ? Math.sin(p.ph + lt * 6) * o.wave : 0), y = p.y0 + p.vy * k + 0.5 * (o.gravity || 0) * lt * lt;
      var a = (o.alpha || 1) * env(u, 0.08, 0.6) * (o.twinkle ? (0.6 + 0.4 * Math.sin(p.ph + lt * 25)) : 1);
      var r = p.r * (o.grow ? lerp(1, o.grow, u) : 1);
      if(o.trail){
        var px = p.x0 + p.vx * Math.max(0, k - o.trail), py = p.y0 + p.vy * Math.max(0, k - o.trail) + 0.5 * (o.gravity || 0) * Math.pow(Math.max(0, lt - o.trail), 2);
        g.strokeStyle = rgba(p.c, a * 0.75); g.lineWidth = r * 0.9; g.lineCap = 'round';
        g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
      }
      glow(g, x, y, r * 2.6, p.c, a * 0.8);
      if(o.core !== false) glow(g, x, y, r * 0.9, '#ffffff', a * 0.9);
    }
    g.globalCompositeOperation = 'source-over';
  };
};

/* 衝擊波環 */
L.ring = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 0.8; if(lt < 0 || lt > d) return;
    var u = lt / d, r = lerp(o.r0 || 20, o.r1 || 900, ease(u)), a = (o.alpha || 1) * (1 - u);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(o.x != null ? o.x : W / 2, o.y != null ? o.y : H / 2); g.scale(1, o.flat || 1);
    for(var k = 3; k >= 1; k--){ g.strokeStyle = rgba(k === 1 ? '#ffffff' : o.color, a * (k === 1 ? 0.9 : 0.35)); g.lineWidth = (o.w || 26) * k * (1 - u * 0.6) / (k === 1 ? 2.5 : 1); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    g.restore();
  };
};

/* 全畫面閃光 / 暗角 */
L.flash = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 0.4; if(lt < 0 || lt > d) return;
    var a = (o.alpha || 0.6) * (1 - lt / d);
    if(!o.dark) a = Math.min(a, o.radial ? 0.5 : 0.26);   /* ★ hq/mainfx(老師 12-23 第 7 筆)整片閃光加上限:平塗最多兩成六、放射最多五成,閃的時候仍看得到角色與數字 */
    g.save(); g.globalCompositeOperation = o.dark ? 'source-over' : 'lighter';
    if(o.radial){ var gr = g.createRadialGradient(o.x || W / 2, o.y || H / 2, 0, o.x || W / 2, o.y || H / 2, W * 0.75); gr.addColorStop(0, rgba(o.color, a)); gr.addColorStop(1, rgba(o.color, 0)); g.fillStyle = gr; }
    else g.fillStyle = rgba(o.color, a);
    g.fillRect(0, 0, W, H); g.restore();
  };
};
L.vignette = function(o){
  return function(g, t){
    var a = Math.min(o.alpha || 0.55, 0.42) * env((t - (o.t0 || 0)) / (o.dur || 2), 0.1, 0.25); if(a <= 0) return;   /* ★ hq/mainfx 暗角上限四成(原 0.55～0.6 會把兩側的卡壓到看不清) */
    var gr = g.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.7); gr.addColorStop(0, rgba(o.color || '#000000', 0)); gr.addColorStop(1, rgba(o.color || '#000000', a));
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  };
};

/* 光柱(由上而下或由下而上) */
L.beam = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 1; if(lt < 0 || lt > d) return;
    var u = lt / d, w = (o.w || 160) * (u < 0.15 ? ease(u / 0.15) : 1) * (1 - easeIn((u - 0.6) / 0.4) * (u > 0.6 ? 1 : 0));
    var x = o.x != null ? o.x : W / 2, top = o.top != null ? o.top : -50, bot = o.bot != null ? o.bot : H + 50;
    var len = (bot - top) * (o.grow ? ease(u / 0.2) : 1);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, top); if(o.ang) g.rotate(o.ang);
    var a = o.alpha || 1, flick = 0.85 + 0.15 * Math.sin(lt * 40);
    [[2.4, 0.25, o.color], [1.2, 0.55, o.color], [0.45, 0.95, '#ffffff']].forEach(function(s){
      var gr = g.createLinearGradient(-w * s[0] / 2, 0, w * s[0] / 2, 0);
      gr.addColorStop(0, rgba(s[2], 0)); gr.addColorStop(0.5, rgba(s[2], s[1] * a * flick)); gr.addColorStop(1, rgba(s[2], 0));
      g.fillStyle = gr; g.fillRect(-w * s[0] / 2, 0, w * s[0], len);
    });
    g.restore();
  };
};

/* 閃電 */
L.bolt = function(o, R){
  var bolts = [], i, n = o.n || 6;
  for(i = 0; i < n; i++){
    var x = o.xs ? o.xs[i % o.xs.length] : lerp(o.xr ? o.xr[0] : 200, o.xr ? o.xr[1] : W - 200, R());
    var ty = o.ty != null ? o.ty : lerp(H * 0.55, H * 0.85, R());
    var pts = [[x + (R() - 0.5) * 200, -40]], segs = 14, j;
    for(j = 1; j <= segs; j++){ var yy = lerp(-40, ty, j / segs); pts.push([lerp(pts[0][0], x, j / segs) + (R() - 0.5) * 90, yy]); }
    var br = []; for(j = 3; j < segs - 2; j += 3){ if(R() < 0.6){ var b = [pts[j]], bx = pts[j][0], by = pts[j][1], dirx = R() < 0.5 ? -1 : 1; for(var m = 1; m < 5; m++){ bx += dirx * (20 + R() * 50); by += 30 + R() * 40; b.push([bx, by]); } br.push(b); } }
    bolts.push({ pts:pts, br:br, t0:(o.t0 || 0) + (o.gap != null ? o.gap * i : R() * (o.stagger || 0.6)), x:x, ty:ty });
  }
  function path(g, p){ g.beginPath(); g.moveTo(p[0][0], p[0][1]); for(var k = 1; k < p.length; k++) g.lineTo(p[k][0], p[k][1]); g.stroke(); }
  return function(g, t){
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    for(var i = 0; i < bolts.length; i++){
      var b = bolts[i], lt = t - b.t0, d = o.life || 0.35; if(lt < 0 || lt > d) continue;
      var a = (1 - lt / d) * (Math.floor(lt * 30) % 2 ? 1 : 0.6);
      /* 主幹越往下越細，分岔和再分岔都收成尖點 */
      var T = root.FXE && root.FXE.taper;
      if(T && !b.sh){ b.sh = [34, 14, 5].map(function(w0){ var w = w0 * (o.thick || 1) * 1.35, P = T(b.pts, w * 0.55, 0, T(b.pts, w)); b.br.forEach(function(q, qi){ T(q, w * 0.62, 0, P); for(var z = 1; z < 4; z++){ var c = q[z], dx = q[z + 1][0] - c[0], dy = q[z + 1][1] - c[1], sd = (z + qi) % 2 ? 1 : -1; T([c, [c[0] + dx * 0.5 - sd * dy * 0.7, c[1] + dy * 0.6 + sd * dx * 0.5], [c[0] + dx * 0.7 - sd * dy * 1.5, c[1] + dy * 1.5 + sd * dx * 0.6]], w * 0.34, 0, P); } }); return P; }); }
      if(b.sh) [[0.18, o.color], [0.5, o.color], [1, '#ffffff']].forEach(function(s, k){ g.fillStyle = rgba(s[1], s[0] * a); g.fill(b.sh[k]); });
      else [[34, 0.18, o.color], [14, 0.5, o.color], [5, 1, '#ffffff']].forEach(function(s){ g.strokeStyle = rgba(s[2], s[1] * a); g.lineWidth = s[0] * (o.thick || 1); path(g, b.pts); g.lineWidth = s[0] * 0.5 * (o.thick || 1); b.br.forEach(function(q){ path(g, q); }); });
      glow(g, b.x, b.ty, 220 * (o.thick || 1), o.color, a * 0.8, true);
    }
    g.restore();
  };
};

/* 斬擊弧:兩端尖、中間粗的新月形刀光(不壓扁線寬) */
L.slash = function(o, R){
  var S = [], i, n = o.n || 3;
  for(i = 0; i < n; i++){
    S.push({ x:o.x != null ? o.x : lerp(W * 0.3, W * 0.7, R()), y:o.y != null ? o.y : lerp(H * 0.3, H * 0.7, R()), r:lerp(o.r ? o.r[0] : 350, o.r ? o.r[1] : 650, R()),
      rot:(o.rot != null ? o.rot : 0) + (o.rotJ != null ? (R() - 0.5) * o.rotJ : (R() - 0.5) * 2.4), t0:(o.t0 || 0) + i * (o.gap != null ? o.gap : 0.12), flip:R() < 0.5 });
  }
  function crescent(g, s, a0, a1, wmax, flat){
    var N = 40, k, pts = [], cr = Math.cos(s.rot), sr = Math.sin(s.rot), fl = s.flip ? -1 : 1;
    function P(an, rr){ var x = Math.cos(an) * rr, y = Math.sin(an) * rr * flat * fl; return [s.x + x * cr - y * sr, s.y + x * sr + y * cr]; }
    for(k = 0; k <= N; k++){ var u = k / N, an = lerp(a0, a1, u), w = wmax * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 0.8) * (u < 0.87 ? 1 : (1 - u) / 0.13 * 0.9 + 0.1); pts.push(P(an, s.r + w / 2)); }
    for(k = N; k >= 0; k--){ var u2 = k / N, an2 = lerp(a0, a1, u2), w2 = wmax * Math.pow(Math.sin(Math.PI * Math.min(1, u2 * 1.15)), 0.8) * (u2 < 0.87 ? 1 : (1 - u2) / 0.13 * 0.9 + 0.1); pts.push(P(an2, s.r - w2 / 2)); }
    g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for(k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); g.closePath(); g.fill();
  }
  return function(g, t){
    g.save(); g.globalCompositeOperation = 'lighter';
    for(var i = 0; i < S.length; i++){
      var s = S[i], lt = t - s.t0, d = o.life || 0.45; if(lt < 0 || lt > d) continue;
      var u = lt / d, sweep = (o.arc || 2.2), a0 = -sweep / 2, prog = ease(u / 0.4), a1 = a0 + sweep * prog, fade = 1 - easeIn((u - 0.35) / 0.65) * (u > 0.35 ? 1 : 0);
      var tail = Math.max(a0, a1 - sweep * 0.75), wm = 60 * (o.thick || 1), fl = o.flat || 0.42;
      g.fillStyle = rgba(o.color, 0.22 * fade); crescent(g, s, tail, a1, wm * 2.6, fl);
      g.fillStyle = rgba(o.color, 0.75 * fade); crescent(g, s, tail, a1, wm, fl);
      g.fillStyle = rgba('#ffffff', 0.95 * fade); crescent(g, s, tail + (a1 - tail) * 0.2, a1, wm * 0.4, fl);
    }
    g.restore();
  };
};

/* 地裂(帶岩漿/光的裂縫,從中心向外長;末端收尖、多層分岔。形狀由 fx_elements.js 的 FXE.crack 產生,每一頁都會先載入) */
L.crack = function(o, R){
  var cx = o.x != null ? o.x : W / 2, cy = o.y != null ? o.y : H * 0.78, K = null, sd = R() * 99 + 1;
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 1.6; if(lt < 0 || lt > d || !root.FXE || !root.FXE.crack) return;
    if(!K) K = root.FXE.crack(sd, { n:o.n || 7, len:o.len || [500, 900], w:(o.w || 16) * 1.15, flat:o.flat || 0.35, deep:2 });
    var u = lt / d, gp = Math.min(1, ease(u / 0.3) * 1.02), a = 1 - easeIn((u - 0.5) / 0.5) * (u > 0.5 ? 1 : 0), MUL = [1.6, 3, 0.85, 0.3];
    g.save(); g.translate(cx, cy);
    for(var pass = 0; pass < 4; pass++){
      g.globalCompositeOperation = pass === 0 ? 'source-over' : 'lighter';
      g.fillStyle = pass === 0 ? rgba(o.dark || '#1a0d05', 0.9 * a) : (pass === 1 ? rgba(o.color, 0.28 * a) : (pass === 2 ? rgba(o.color, 0.9 * a) : rgba('#fff6e0', a)));
      g.fill(K.at(gp, MUL[pass]));
      if(pass === 1) for(var i = 0; i < K.mains.length; i++){ var m = K.mains[i]; for(var k = 0; k < 7; k += 2) if(m.S[k] <= m.L * gp) glow(g, m.X[k], m.Y[k], m.w * (1 - m.S[k] / m.L) * 5, o.color, a * 0.35 * (0.7 + 0.3 * Math.sin(lt * 20 + k))); }
    }
    g.restore();
  };
};

/* 岩塊 / 碎片(實心多邊形,有亮面暗面) */
L.rocks = function(o, R){
  var K = [], i, n = o.n || 20;
  for(i = 0; i < n; i++){
    var pts = [], m = 6 + Math.floor(R() * 4), j, rr = lerp(o.size ? o.size[0] : 20, o.size ? o.size[1] : 70, R());
    for(j = 0; j < m; j++){ var an = j / m * Math.PI * 2, q = rr * lerp(0.65, 1.1, R()); pts.push([Math.cos(an) * q, Math.sin(an) * q]); }
    var ang = (o.dir != null ? o.dir : -Math.PI / 2) + (R() - 0.5) * (o.spread != null ? o.spread : 1.4), sp = lerp(o.speed ? o.speed[0] : 600, o.speed ? o.speed[1] : 1400, R());
    K.push({ pts:pts, r:rr, x0:o.area ? lerp(o.area[0], o.area[2], R()) : (o.x != null ? o.x : W / 2) + (R() - 0.5) * (o.jitter || 300), y0:o.area ? lerp(o.area[1], o.area[3], R()) : (o.y != null ? o.y : H * 0.8),
      vx:Math.cos(ang) * sp, vy:Math.sin(ang) * sp, rot:R() * 6, vr:(R() - 0.5) * 8, t0:(o.t0 || 0) + R() * (o.stagger || 0.3), life:lerp(0.9, 1.6, R()) * (o.lifeK || 1) });
  }
  return function(g, t){
    for(var i = 0; i < K.length; i++){
      var k = K[i], lt = t - k.t0; if(lt < 0 || lt > k.life) continue;
      var x = k.x0 + k.vx * lt, y = k.y0 + k.vy * lt + 0.5 * (o.gravity != null ? o.gravity : 2200) * lt * lt, a = env(lt / k.life, 0.05, 0.25);
      if(o.hot) glow(g, x, y, k.r * 2.6, o.hot, a * 0.6);
      g.save(); g.translate(x, y); g.rotate(k.rot + k.vr * lt); g.globalAlpha = a;
      g.beginPath(); g.moveTo(k.pts[0][0], k.pts[0][1]); for(var j = 1; j < k.pts.length; j++) g.lineTo(k.pts[j][0], k.pts[j][1]); g.closePath();
      var gr = g.createLinearGradient(-k.r, -k.r, k.r, k.r); gr.addColorStop(0, o.light || '#b08860'); gr.addColorStop(1, o.dark || '#3a2614');
      g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.stroke();
      if(o.hot){ g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(o.hot, 0.8); g.lineWidth = 2.5; g.stroke(); g.globalCompositeOperation = 'source-over'; }
      g.restore(); g.globalAlpha = 1;
    }
  };
};

/* 隕石 / 大火球 / 光彈:從起點飛到終點,帶尾焰 */
L.meteor = function(o, R){
  var M = [], i, n = o.n || 1;
  for(i = 0; i < n; i++){
    var tx = o.tx != null ? (Array.isArray(o.tx) ? o.tx[i % o.tx.length] : o.tx) : lerp(W * 0.2, W * 0.8, R()), ty = o.ty != null ? o.ty : lerp(H * 0.55, H * 0.8, R());
    var ang = o.ang != null ? o.ang : 1.0, dist = o.dist || 1500;
    M.push({ sx:tx - Math.cos(ang) * dist, sy:ty - Math.sin(ang) * dist, tx:tx, ty:ty, t0:(o.t0 || 0) + (o.gap != null ? o.gap * i : R() * (o.stagger || 0.5)), r:lerp(o.size ? o.size[0] : 60, o.size ? o.size[1] : 110, R()) });
  }
  return function(g, t){
    g.save(); g.globalCompositeOperation = 'lighter';
    for(var i = 0; i < M.length; i++){
      var m = M[i], lt = t - m.t0, d = o.fly || 0.5; if(lt < 0 || lt > d) continue;
      var u = easeIn(lt / d), x = lerp(m.sx, m.tx, u), y = lerp(m.sy, m.ty, u), dx = m.tx - m.sx, dy = m.ty - m.sy, L2 = Math.sqrt(dx * dx + dy * dy);
      for(var s = 0; s < 18; s++){ var b = s / 18, tr = (o.trail || 0.35); glow(g, x - dx / L2 * b * L2 * tr, y - dy / L2 * b * L2 * tr, m.r * (1.6 - b), pick(function(){ return (s * 0.37) % 1; }, o.colors || [o.color]), 0.55 * (1 - b)); }
      glow(g, x, y, m.r * 2.2, o.color, 0.9); glow(g, x, y, m.r * 0.9, '#ffffff', 1, true);
    }
    g.restore();
    if(o.rock){
      for(var j = 0; j < M.length; j++){
        var q = M[j], lt2 = t - q.t0, d2 = o.fly || 0.5; if(lt2 < 0 || lt2 > d2) continue;
        var u2 = easeIn(lt2 / d2), x2 = lerp(q.sx, q.tx, u2), y2 = lerp(q.sy, q.ty, u2);
        g.save(); g.translate(x2, y2); g.rotate(lt2 * 4); g.beginPath();
        for(var k = 0; k < 9; k++){ var an = k / 9 * 6.283, rr = q.r * 0.75 * (0.8 + 0.2 * Math.sin(k * 2.3 + j)); if(k) g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); else g.moveTo(Math.cos(an) * rr, Math.sin(an) * rr); }
        g.closePath(); var gr = g.createRadialGradient(-q.r * 0.3, -q.r * 0.3, 2, 0, 0, q.r); gr.addColorStop(0, o.rock[0]); gr.addColorStop(1, o.rock[1]); g.fillStyle = gr; g.fill();
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(o.color, 0.9); g.lineWidth = 5; g.stroke(); g.restore();
      }
    }
  };
};

/* 放射光芒 */
L.rays = function(o, R){
  var n = o.n || 16, A = [], i; for(i = 0; i < n; i++) A.push({ a:i / n * Math.PI * 2 + R() * 0.2, w:lerp(0.03, 0.09, R()), l:lerp(0.7, 1.2, R()) });
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 1.5; if(lt < 0 || lt > d) return;
    var a = (o.alpha || 0.7) * env(lt / d, 0.15, 0.4), rot = lt * (o.spin || 0.3), Rr = (o.r || 1300) * ease(lt / d / 0.3);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(o.x != null ? o.x : W / 2, o.y != null ? o.y : H / 2);
    for(var i = 0; i < A.length; i++){
      var r = A[i], an = r.a + rot, gr = g.createLinearGradient(0, 0, Math.cos(an) * Rr * r.l, Math.sin(an) * Rr * r.l);
      gr.addColorStop(0, rgba('#ffffff', a)); gr.addColorStop(0.25, rgba(o.color, a * 0.7)); gr.addColorStop(1, rgba(o.color, 0));
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, Rr * r.l, an - r.w, an + r.w); g.closePath(); g.fill();
    }
    glow(g, 0, 0, 260 * ease(lt / d / 0.2), o.color, a, true);
    g.restore();
  };
};

/* 漩渦 */
L.vortex = function(o, R){
  var n = o.n || 220, P = [], i; for(i = 0; i < n; i++) P.push({ r0:lerp(60, o.r || 700, Math.sqrt(R())), a0:(R() - 0.5) * (o.armSpread || 0.55), s:lerp(4, 11, R()), c:pick(R, o.colors), arm:Math.floor(R() * (o.arms || 3)), ph:R() });
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 2; if(lt < 0 || lt > d) return;
    var u = lt / d, A = env(u, 0.12, 0.3);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(o.x != null ? o.x : W / 2, o.y != null ? o.y : H / 2); g.scale(1, o.flat || 0.55);
    for(var i = 0; i < P.length; i++){
      var p = P[i], rr = p.r0 * (o.inward ? lerp(1.15, 0.05, (u * 1.3 + p.ph) % 1) : 1) * ease(u / 0.2 + 0.2), an = p.a0 + lt * (o.spin || 3) * (300 / (rr + 120)) - Math.log(rr + 1) * (o.twist || 2.2) + p.arm * 6.283 / (o.arms || 3);
      var px = Math.cos(an) * rr, py = Math.sin(an) * rr, an2 = an - 0.12 * (300 / (rr + 120));
      g.strokeStyle = rgba(p.c, A * 0.45); g.lineWidth = p.s * 1.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py); g.arc(0, 0, rr, an, an2, true); g.stroke();
      glow(g, px, py, p.s * 2.2 * (o.dot || 1.6), p.c, A * 0.8); glow(g, px, py, p.s * 0.7, '#ffffff', A * 0.7);
    }
    glow(g, 0, 0, 200, o.core || o.colors[0], A * 0.6, true);
    g.restore();
  };
};

/* 符號 / 文字 / 圖形飛舞(音符、數字、愛心、星星、花瓣、羽毛…) */
function drawShape(g, kind, s, col){
  g.fillStyle = col; g.strokeStyle = col;
  if(kind === 'star'){ g.beginPath(); for(var i = 0; i < 8; i++){ var r = i % 2 ? s * 0.22 : s; var an = i / 8 * 6.283 - 1.5708; if(i) g.lineTo(Math.cos(an) * r, Math.sin(an) * r); else g.moveTo(Math.cos(an) * r, Math.sin(an) * r); } g.closePath(); g.fill(); return; }
  if(kind === 'star5'){ g.beginPath(); for(var j = 0; j < 10; j++){ var r2 = j % 2 ? s * 0.42 : s; var a2 = j / 10 * 6.283 - 1.5708; if(j) g.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2); else g.moveTo(Math.cos(a2) * r2, Math.sin(a2) * r2); } g.closePath(); g.fill(); return; }
  if(kind === 'petal'){ g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.75, -s * 0.2, 0, s); g.quadraticCurveTo(-s * 0.75, -s * 0.2, 0, -s); g.fill(); return; }
  if(kind === 'leaf'){ g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.6, 0, 0, s); g.quadraticCurveTo(-s * 0.6, 0, 0, -s); g.fill(); g.strokeStyle = 'rgba(0,60,0,0.5)'; g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); return; }
  if(kind === 'heart'){ g.beginPath(); g.moveTo(0, s * 0.35); g.bezierCurveTo(-s * 1.1, -s * 0.4, -s * 0.45, -s * 1.1, 0, -s * 0.45); g.bezierCurveTo(s * 0.45, -s * 1.1, s * 1.1, -s * 0.4, 0, s * 0.35); g.fill(); return; }
  if(kind === 'feather'){ g.beginPath(); g.ellipse(0, 0, s * 0.28, s, 0, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s * 1.2); g.stroke(); return; }
  if(kind === 'bubble'){ g.lineWidth = s * 0.12; g.beginPath(); g.arc(0, 0, s, 0, 6.283); g.stroke(); g.globalAlpha *= 0.25; g.fill(); g.globalAlpha *= 4; g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(-s * 0.35, -s * 0.35, s * 0.2, 0, 6.283); g.fill(); return; }
  if(kind === 'diamond'){ g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.62, 0); g.lineTo(0, s); g.lineTo(-s * 0.62, 0); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.62, 0); g.lineTo(0, 0); g.closePath(); g.fill(); return; }
  if(kind === 'sword'){ g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.09, -s * 0.75); g.lineTo(s * 0.09, s * 0.45); g.lineTo(-s * 0.09, s * 0.45); g.lineTo(-s * 0.09, -s * 0.75); g.closePath(); g.fill(); g.fillStyle = '#d9b44a'; g.fillRect(-s * 0.3, s * 0.45, s * 0.6, s * 0.08); g.fillStyle = '#6b3d1e'; g.fillRect(-s * 0.06, s * 0.53, s * 0.12, s * 0.32); return; }
  if(kind === 'arrow'){ g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(0, -s); g.lineTo(0, s); g.stroke(); g.beginPath(); g.moveTo(0, s * 1.15); g.lineTo(s * 0.2, s * 0.8); g.lineTo(-s * 0.2, s * 0.8); g.closePath(); g.fill(); return; }
  if(kind === 'card'){ g.fillStyle = '#fff8e8'; g.fillRect(-s * 0.6, -s * 0.85, s * 1.2, s * 1.7); g.strokeStyle = col; g.lineWidth = s * 0.08; g.strokeRect(-s * 0.5, -s * 0.75, s, s * 1.5); g.fillStyle = col; g.font = 'bold ' + (s * 0.8) + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♠', 0, 0); return; }
  if(kind === 'ring'){ g.lineWidth = s * 0.15; g.beginPath(); g.arc(0, 0, s, 0, 6.283); g.stroke(); return; }
  if(kind === 'paw'){ g.beginPath(); g.ellipse(0, s * 0.25, s * 0.45, s * 0.38, 0, 0, 6.283); g.fill(); [[-0.5, -0.35], [-0.17, -0.62], [0.17, -0.62], [0.5, -0.35]].forEach(function(q){ g.beginPath(); g.arc(q[0] * s, q[1] * s, s * 0.17, 0, 6.283); g.fill(); }); return; }
  /* 其他:當成文字 */
  g.font = '900 ' + (s * 1.6) + 'px "Noto Sans TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(kind, 0, 0);
}
var _shapeCache = {};
function shapeSprite(kind, s, col){
  var b = Math.max(8, Math.round(s / 8) * 8), k = kind + '|' + b + '|' + col;
  if(_shapeCache[k]) return _shapeCache[k];
  var pad = Math.ceil(b * 1.9), c = document.createElement('canvas'); c.width = c.height = pad * 2;
  var g = c.getContext('2d'); g.translate(pad, pad); drawShape(g, kind, b, col);
  c._r = pad * s / b; _shapeCache[k] = c; return c;
}
/* ★ 12-25 表情符號／簡單圖形 → 手繪小圖(fx/ui/glyph_*_v1.webp)。用到才下載;還沒下載好或讀不到就照舊畫原本的符號。
   愛心／星星／羽毛原本是程式畫的圖形,只有整層都是相近顏色時才換圖(多色彩帶、黑羽毛保留原本上色)。
   🔨📌 在主遊戲由 lxfs_refine.js 改畫,走不到這裡;這兩張只當它載入失敗時的備援。幻境迷宮共用本檔但有自己的圖示,不啟用。 */
var GPIC = { '⚙':'gear', '☁️':'cloud', '🐱':'cat', '🏆':'trophy', '📌':'pin', '🔨':'hammer', '💰':'coins', '🛡':'shield', '👻':'ghost', '💢':'angry', '☾':'moon', '♥':'heart', '♪':'note', '♩':'note', '♫':'notes', '♬':'notes' };
var GPIC_TINT = { heart:/^#ff[59]a[ce][80]/, star5:/^#ff(ff|[def])/, feather:/^#ff[f]/ }, GPIC_SHAPE = { heart:'heart', star5:'star', feather:'feather' };
var _gimg = {}, _gOn = true;
_gOn = false; // 沒有搬手繪小圖，和幻境迷宮一樣用符號
function glyphPic(kind, colors){
  if(!_gOn) return null;
  var n = GPIC[kind], i;
  if(!n && GPIC_SHAPE[kind]){ for(i = 0; i < colors.length; i++) if(!GPIC_TINT[kind].test(colors[i])) return null; n = GPIC_SHAPE[kind]; }
  if(!n) return null;
  if(!_gimg[n]){ _gimg[n] = new Image(); _gimg[n].src = './fx/ui/glyph_' + n + '_v1.webp'; }
  return _gimg[n];
}
L.glyphs = function(o, R){
  var n = o.n || 40, P = [], i, pics = {};
  o.kinds.forEach(function(k){ pics[k] = glyphPic(k, o.colors); });
  for(i = 0; i < n; i++){
    var ang = (o.dir != null ? o.dir : -Math.PI / 2) + (R() - 0.5) * (o.spread != null ? o.spread : 0.8), sp = lerp(o.speed ? o.speed[0] : 150, o.speed ? o.speed[1] : 450, R());
    P.push({ k:pick(R, o.kinds), c:pick(R, o.colors), x0:o.area ? lerp(o.area[0], o.area[2], R()) : (o.x != null ? o.x : W / 2) + (R() - 0.5) * (o.jitter || 0), y0:o.area ? lerp(o.area[1], o.area[3], R()) : (o.y != null ? o.y : H / 2) + (R() - 0.5) * (o.jitter || 0),
      vx:Math.cos(ang) * sp, vy:Math.sin(ang) * sp, s:lerp(o.size ? o.size[0] : 20, o.size ? o.size[1] : 50, R()), rot:R() * 6.28, vr:(R() - 0.5) * (o.spin != null ? o.spin : 3), ph:R() * 6.28,
      t0:(o.t0 || 0) + R() * (o.stagger || 0.6), life:lerp(o.life ? o.life[0] : 0.9, o.life ? o.life[1] : 1.6, R()) });
  }
  return function(g, t){
    for(var i = 0; i < P.length; i++){
      var p = P[i], lt = t - p.t0; if(lt < 0 || lt > p.life) continue;
      var u = lt / p.life, x = p.x0 + p.vx * lt + (o.sway ? Math.sin(p.ph + lt * 3) * o.sway : 0), y = p.y0 + p.vy * lt + 0.5 * (o.gravity || 0) * lt * lt, a = env(u, 0.12, 0.35) * (o.alpha || 1);
      var sc = o.pop ? (u < 0.15 ? ease(u / 0.15) * 1.25 : lerp(1.25, 1, ease((u - 0.15) / 0.2))) : 1;
      if(o.halo !== false) glow(g, x, y, p.s * 2.2, p.c, a * 0.45);
      g.save(); g.translate(x, y); g.rotate(o.align != null ? Math.atan2(p.vy + (o.gravity || 0) * lt, p.vx) + o.align : (o.upright ? Math.sin(p.ph + lt * 2) * 0.25 : p.rot + p.vr * lt)); g.scale(sc * (o.flipX ? Math.cos(p.ph + lt * 5) : 1), sc); g.globalAlpha = a;
      var pic = pics[p.k], q = p.s * 1.1;
      if(pic && pic.complete && pic.naturalWidth) g.drawImage(pic, -q, -q, q * 2, q * 2);
      else { var spr = shapeSprite(p.k, p.s, p.c); g.drawImage(spr, -spr._r, -spr._r, spr._r * 2, spr._r * 2); }
      g.restore();
    }
  };
};

/* 煙霧(柔和團塊,正常疊色) */
L.smoke = function(o, R){
  var n = o.n || 30, P = [], i;
  for(i = 0; i < n; i++){ var ang = (o.dir != null ? o.dir : 0) + (R() - 0.5) * (o.spread != null ? o.spread : 6.28), sp = lerp(o.speed ? o.speed[0] : 80, o.speed ? o.speed[1] : 500, R());
    P.push({ x0:o.area ? lerp(o.area[0], o.area[2], R()) : (o.x != null ? o.x : W / 2), y0:o.area ? lerp(o.area[1], o.area[3], R()) : (o.y != null ? o.y : H * 0.75), vx:Math.cos(ang) * sp, vy:Math.sin(ang) * sp * (o.flat || 0.5), r:lerp(o.size ? o.size[0] : 80, o.size ? o.size[1] : 220, R()), t0:(o.t0 || 0) + R() * (o.stagger || 0.3), life:lerp(1, 1.8, R()), c:pick(R, o.colors) }); }
  /* ★ hq/mainfx 淺色霧(白/粉/淡藍)團數一多就會把戰場蓋成一片白 → 依團數把每一團調淡(12 團以內不變);深色爆炸煙不動 */
  var _thin = 1; try{ var _c0 = hex(o.colors[0]); if((_c0[0] * 0.3 + _c0[1] * 0.59 + _c0[2] * 0.11) > 130) _thin = Math.min(1, 12 / n); }catch(_eTh){}
  return function(g, t){
    for(var i = 0; i < P.length; i++){
      var p = P[i], lt = t - p.t0; if(lt < 0 || lt > p.life) continue;
      var u = lt / p.life, k = 1 - Math.exp(-2.5 * lt), x = p.x0 + p.vx * k / 2.5 * 2.5, y = p.y0 + p.vy * k + (o.rise || -60) * lt, r = p.r * lerp(0.5, 1.6, ease(u)), a = Math.min(o.alpha || 0.55, o.add ? 0.5 : 0.4) * env(u, 0.1, 0.6) * _thin;   /* ★ hq/mainfx 霧/煙加上限(疊很多團時再降),不再把整個戰場蓋成一片白 */
      g.globalCompositeOperation = o.add ? 'lighter' : 'source-over'; g.globalAlpha = clamp(a, 0, 1); g.drawImage(softSprite(p.c), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'source-over';
  };
};

/* 魔法陣 */
L.circle = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 1.8; if(lt < 0 || lt > d) return;
    var u = lt / d, a = (o.alpha || 0.9) * env(u, 0.15, 0.3), R0 = (o.r || 420) * ease(u / 0.25);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate(o.x != null ? o.x : W / 2, o.y != null ? o.y : H / 2); g.scale(1, o.flat || 0.4); g.lineCap = 'round';
    var c = o.color;
    /* ★ hq/mainfx(老師 12-23 第 9 筆「細橢圓線圈」)法陣原本是 3～6px 的細線橢圓 → 改成有厚度的發光環:
       外層寬而淡的光暈＋中層色帶＋內層亮芯,中間再鋪一層淡淡的光,看起來是一圈發光的陣而不是線稿。只多幾筆描邊,不用模糊。 */
    function ring(r, w, al){
      if(r <= 1) return;
      g.strokeStyle = rgba(c, al * a * 0.13); g.lineWidth = w * 9; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke();
      g.strokeStyle = rgba(c, al * a * 0.3); g.lineWidth = w * 5; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke();
      g.strokeStyle = rgba(c, al * a * 0.6); g.lineWidth = w * 2.6; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke();
      g.strokeStyle = rgba('#ffffff', al * a * 0.9); g.lineWidth = w * 1.1; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke();
    }
    try{ glow(g, 0, 0, R0 * 1.05, c, a * 0.22); }catch(_eCg){}
    ring(R0, 8, 1); ring(R0 * 0.86, 4, 0.8); ring(R0 * 0.5, 5, 0.9);
    g.save(); g.rotate(lt * (o.spin || 0.8));
    var sides = o.sides || 6; g.strokeStyle = rgba(c, a); g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath();
    for(var i = 0; i <= sides; i++){ var an = (i * 2 % sides) / sides * 6.283 * (sides % 2 ? 1 : 1); var p = [Math.cos(i / sides * 6.283 * 2) * R0 * 0.86, Math.sin(i / sides * 6.283 * 2) * R0 * 0.86]; if(i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }
    g.stroke();
    if(o.runes){ g.font = 'bold ' + (R0 * 0.09) + 'px serif'; g.fillStyle = rgba('#ffffff', a); g.textAlign = 'center'; g.textBaseline = 'middle'; for(var k = 0; k < 16; k++){ var aa = k / 16 * 6.283; g.save(); g.translate(Math.cos(aa) * R0 * 0.93, Math.sin(aa) * R0 * 0.93); g.rotate(aa + 1.5708); g.fillText(o.runes[k % o.runes.length], 0, 0); g.restore(); } }
    g.restore(); g.restore();
  };
};

/* 波浪橫掃(水、聲波等):一條發光帶從一側掃到另一側 */
L.wave = function(o, R){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 1.2; if(lt < 0 || lt > d) return;
    var u = lt / d, a = (o.alpha || 0.9) * env(u, 0.1, 0.35), y0 = o.y != null ? o.y : H * 0.7, amp = o.amp || 90, hgt = o.h || 320;
    var front = lerp(-W * 0.3, W * 1.3, ease(u)), dir = o.rtl ? -1 : 1;
    g.save(); if(o.rtl){ g.translate(W, 0); g.scale(-1, 1); } g.globalCompositeOperation = 'lighter';
    for(var layer = 0; layer < 3; layer++){
      g.beginPath(); g.moveTo(-50, H + 50);
      for(var x = -50; x <= W + 50; x += 20){ var behind = front - x; var hh = behind > 0 ? hgt * Math.min(1, behind / 500) * (layer === 0 ? 1 : (layer === 1 ? 0.75 : 0.45)) : 0; g.lineTo(x, y0 - hh + Math.sin(x / 140 + lt * 8 + layer) * amp * (hh / hgt)); }
      g.lineTo(W + 50, H + 50); g.closePath();
      var gr = g.createLinearGradient(0, y0 - hgt, 0, H); gr.addColorStop(0, rgba(layer === 2 ? '#ffffff' : o.color, a * (layer === 2 ? 0.5 : 0.35))); gr.addColorStop(1, rgba(o.color2 || o.color, a * 0.15));
      g.fillStyle = gr; g.fill();
    }
    g.restore();
  };
};

/* 大型剪影(山、龍、拳…):簡單向量路徑,淡入淡出+縮放 */
L.silhouette = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 1.5; if(lt < 0 || lt > d) return;
    var u = lt / d, a = (o.alpha || 0.85) * env(u, 0.2, 0.35), s = lerp(o.s0 || 0.9, o.s1 || 1.05, ease(u));
    g.save(); g.translate(o.x != null ? o.x : W / 2, (o.y != null ? o.y : H / 2) + (o.dy || 0) * (1 - ease(u / 0.4))); g.scale(s, s); g.globalAlpha = a;
    if(o.rim){ g.shadowColor = o.rim; g.shadowBlur = 60; } o.draw(g, lt, u); g.restore(); g.globalAlpha = 1;
  };
};

/* 龍捲風:漏斗狀旋轉粒子 */
L.tornado = function(o, R){
  var n = o.n || 420, P = [], i; for(i = 0; i < n; i++) P.push({ h:R(), a:R() * 6.283, s:lerp(7, 16, R()), c:pick(R, o.colors), k:R() < (o.objFrac || 0) });
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 2; if(lt < 0 || lt > d) return;
    var A = env(lt / d, 0.15, 0.3), x0 = (o.x != null ? o.x : W / 2) + Math.sin(lt * 2) * (o.sway || 60), top = o.top != null ? o.top : -80, bot = o.bot != null ? o.bot : H * 0.95;
    g.save(); g.globalCompositeOperation = 'lighter';
    for(var i = 0; i < P.length; i++){
      var p = P[i], y = lerp(bot, top, p.h), rad = lerp(o.r0 || 60, o.r1 || 520, Math.pow(p.h, 1.3)) * ease(lt / 0.4), an = p.a + lt * (o.spin || 7) * (1.3 - p.h * 0.6);
      var x = x0 + Math.cos(an) * rad + Math.sin(p.h * 6 + lt * 3) * 30, z = Math.sin(an);
      if(p.k && o.obj){ g.globalCompositeOperation = 'source-over'; g.globalAlpha = A; g.fillStyle = o.obj; g.beginPath(); g.arc(x, y + z * rad * 0.15, p.s * 2.2, 0, 6.283); g.fill(); g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(x - p.s * 0.6, y + z * rad * 0.15 - p.s * 0.6, p.s * 0.5, 0, 6.283); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; continue; }
      glow(g, x, y + z * rad * 0.15, p.s * (2.4 + z), p.c, A * (0.5 + 0.35 * z));
    }
    g.restore();
  };
};
/* 雙螺旋(DNA) */
L.helix = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 2; if(lt < 0 || lt > d) return;
    var A = env(lt / d, 0.15, 0.3), cy = o.y != null ? o.y : H / 2, amp = o.amp || 180, len = W * 1.1 * ease(lt / 0.6);
    g.save(); g.globalCompositeOperation = 'lighter'; g.translate((W - len) / 2, cy); if(o.ang){ g.translate(len / 2, 0); g.rotate(o.ang); g.translate(-len / 2, 0); }
    for(var x = 0; x < len; x += 26){
      var ph = x / 140 + lt * 5, y1 = Math.sin(ph) * amp, y2 = -y1, z = Math.cos(ph);
      if(Math.floor(x / 26) % 2 === 0){ g.strokeStyle = rgba('#ffffff', A * 0.35); g.lineWidth = 4; g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y2); g.stroke(); }
      glow(g, x, y1, 18 + z * 6, o.c1, A * (0.6 + 0.3 * z)); glow(g, x, y2, 18 - z * 6, o.c2, A * (0.6 - 0.3 * z));
      glow(g, x, y1, 6, '#ffffff', A * 0.8); glow(g, x, y2, 6, '#ffffff', A * 0.8);
    }
    g.restore();
  };
};
/* 蛇行光帶(水龍、緞帶、靈體):沿正弦路徑前進的光點串 */
L.serpent = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 1.6; if(lt < 0 || lt > d) return;
    var A = env(lt / d, 0.1, 0.3), head = lerp(-0.25, 1.35, lt / d * (o.speed || 1)), seg = o.seg || 60, bodyLen = o.len || 0.45;
    g.save(); g.globalCompositeOperation = 'lighter';
    for(var i = seg; i >= 0; i--){
      var s = head - bodyLen * i / seg; if(s < -0.2 || s > 1.2) continue;
      var x = lerp(o.x0 != null ? o.x0 : -100, o.x1 != null ? o.x1 : W + 100, s), y = lerp(o.y0 != null ? o.y0 : H * 0.5, o.y1 != null ? o.y1 : H * 0.5, s) + Math.sin(s * (o.freq || 9) + lt * 4) * (o.amp || 160);
      var w = (o.w || 70) * (i === 0 ? 1.3 : (1 - i / seg * 0.75));
      glow(g, x, y, w * 2, o.color, A * 0.55); glow(g, x, y, w * 0.8, o.color2 || '#ffffff', A * 0.6);
      if(i === 0 && o.eyes){ glow(g, x + 20, y - 18, 16, o.eyes, A, true); glow(g, x + 20, y + 18, 16, o.eyes, A, true); }
    }
    g.restore();
  };
};
/* 地刺/冰柱/水晶:從地面竄出的尖錐 */
L.spikes = function(o, R){
  var n = o.n || 14, S = [], i; for(i = 0; i < n; i++) S.push({ x:lerp(o.xr ? o.xr[0] : 80, o.xr ? o.xr[1] : W - 80, (i + R() * 0.8) / n), h:lerp(o.h ? o.h[0] : 180, o.h ? o.h[1] : 460, R()), w:lerp(40, 90, R()), lean:(R() - 0.5) * 0.4, t0:(o.t0 || 0) + R() * (o.stagger || 0.35) });
  return function(g, t){
    for(var i = 0; i < S.length; i++){
      var s = S[i], lt = t - s.t0, d = o.life || 1.4; if(lt < 0 || lt > d) continue;
      var u = lt / d, hh = s.h * ease(u / 0.18), a = env(u, 0.02, 0.3), by = o.y != null ? o.y : H * 0.92;
      g.save(); g.translate(s.x, by); g.rotate(s.lean); g.globalAlpha = a;
      var gr = g.createLinearGradient(0, -hh, 0, 0); gr.addColorStop(0, o.c1 || '#ffffff'); gr.addColorStop(1, o.c2 || '#5ab0ff');
      g.fillStyle = gr; g.beginPath(); g.moveTo(-s.w / 2, 0); g.lineTo(0, -hh); g.lineTo(s.w / 2, 0); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -hh); g.lineTo(s.w / 2, 0); g.closePath(); g.fill();
      g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(o.edge || '#bfe6ff', 0.9); g.lineWidth = 3; g.beginPath(); g.moveTo(-s.w / 2, 0); g.lineTo(0, -hh); g.lineTo(s.w / 2, 0); g.stroke();
      g.restore(); g.globalAlpha = 1;
    }
  };
};
/* 六角護盾罩 */
L.hexdome = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 2; if(lt < 0 || lt > d) return;
    var u = lt / d, A = (o.alpha || 0.9) * env(u, 0.12, 0.3), R0 = (o.r || 760) * ease(u / 0.25), cx = o.x != null ? o.x : W / 2, cy = o.y != null ? o.y : H * 0.92;
    g.save(); g.globalCompositeOperation = 'lighter'; g.beginPath(); g.ellipse(cx, cy, R0, R0 * 0.85, 0, Math.PI, 0); g.closePath(); g.clip();
    var gr = g.createRadialGradient(cx, cy, R0 * 0.2, cx, cy, R0); gr.addColorStop(0, rgba(o.color, 0.05 * A)); gr.addColorStop(0.85, rgba(o.color, 0.22 * A)); gr.addColorStop(1, rgba('#ffffff', 0.6 * A)); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    var s = 56, hgt = s * Math.sqrt(3);
    for(var row = -1; row < H / hgt + 1; row++) for(var col = -1; col < W / (s * 1.5) + 1; col++){
      var x = col * s * 1.5, y = row * hgt + (col % 2 ? hgt / 2 : 0), dist = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy) / 0.72) / R0;
      var wave = Math.max(0, 1 - Math.abs(dist - ((lt * 0.9) % 1.2)) * 6);
      g.strokeStyle = rgba(o.color, A * (0.25 + 0.6 * wave)); g.lineWidth = 2.5 + wave * 3; g.beginPath();
      for(var k = 0; k < 6; k++){ var an = k / 6 * 6.283; var px = x + Math.cos(an) * s * 0.95, py = y + Math.sin(an) * s * 0.95; if(k) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); g.stroke();
    }
    g.restore();
    g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba('#ffffff', A); g.lineWidth = 6; g.beginPath(); g.ellipse(cx, cy, R0, R0 * 0.85, 0, Math.PI, 0); g.stroke(); g.restore();
  };
};
/* 速度線(放射或橫向) */
L.streaks = function(o, R){
  var n = o.n || 60, S = [], i; for(i = 0; i < n; i++) S.push({ y:R() * H, a:R() * 6.283, l:lerp(200, 700, R()), w:lerp(2, 7, R()), sp:lerp(1500, 3500, R()), t0:(o.t0 || 0) + R() * (o.stagger || 1), c:pick(R, o.colors) });
  return function(g, t){
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for(var i = 0; i < S.length; i++){
      var s = S[i], lt = t - s.t0, d = o.life || 0.45; if(lt < 0 || lt > d) continue;
      var a = (o.alpha || 0.8) * bell(lt / d), x1, y1, x2, y2;
      if(o.radial){ var r = lerp(1300, 120, lt / d); x1 = W / 2 + Math.cos(s.a) * r; y1 = H / 2 + Math.sin(s.a) * r; x2 = W / 2 + Math.cos(s.a) * (r + s.l); y2 = H / 2 + Math.sin(s.a) * (r + s.l); }
      else { var x = (o.rtl ? W + 200 - s.sp * lt : -200 + s.sp * lt); x1 = x; y1 = s.y; x2 = x + (o.rtl ? s.l : -s.l); y2 = s.y; }
      g.fillStyle = rgba(s.c, a); var sl = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / sl * s.w * 0.75, ny = (x2 - x1) / sl * s.w * 0.75, mx = lerp(x1, x2, 0.3), my = lerp(y1, y2, 0.3); g.beginPath(); g.moveTo(x1, y1); g.lineTo(mx + nx, my + ny); g.lineTo(x2, y2); g.lineTo(mx - nx, my - ny); g.closePath(); g.fill(); // 速度線兩端都尖
    }
    g.restore();
  };
};
/* 下雨(細線斜落) */
L.rain = function(o, R){
  var n = o.n || 160, P = [], i; for(i = 0; i < n; i++) P.push({ x:R() * (W + 400) - 200, y:R() * H, sp:lerp(1800, 2600, R()), l:lerp(40, 90, R()) });
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 2; if(lt < 0 || lt > d) return; var A = (o.alpha || 0.5) * env(lt / d, 0.1, 0.25);
    g.save(); g.strokeStyle = rgba(o.color || '#cfe6ff', A); g.lineWidth = 2.5; g.beginPath();
    for(var i = 0; i < P.length; i++){ var p = P[i], y = (p.y + p.sp * lt) % (H + 100) - 50, x = p.x - (y - p.y) * 0.18; g.moveTo(x, y); g.lineTo(x - p.l * 0.18, y - p.l); }
    g.stroke(); g.restore();
  };
};
/* 星座連線 */
L.constellation = function(o, R){
  var n = o.n || 14, P = [], i; for(i = 0; i < n; i++) P.push([lerp(200, W - 200, R()), lerp(80, H * 0.6, R())]);
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 2; if(lt < 0 || lt > d) return; var A = env(lt / d, 0.15, 0.3), prog = ease(lt / d / 0.6) * (P.length - 1);
    g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = rgba(o.color, A * 0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(P[0][0], P[0][1]);
    for(var i = 1; i <= Math.floor(prog); i++) g.lineTo(P[i][0], P[i][1]);
    var f = prog % 1, k = Math.floor(prog); if(k + 1 < P.length) g.lineTo(lerp(P[k][0], P[k + 1][0], f), lerp(P[k][1], P[k + 1][1], f)); g.stroke();
    for(var j = 0; j <= Math.min(k + 1, P.length - 1); j++){ glow(g, P[j][0], P[j][1], 40, o.color, A, true); }
    g.restore();
  };
};
/* 光球軌道(繞中心旋轉的幾顆大光球) */
L.orbs = function(o){
  return function(g, t){
    var lt = t - (o.t0 || 0), d = o.dur || 2; if(lt < 0 || lt > d) return; var A = env(lt / d, 0.15, 0.3), n = o.colors.length, rr = (o.r || 380) * (o.collapse ? lerp(1, 0.05, easeIn(clamp((lt / d - 0.55) / 0.35, 0, 1))) : 1) * ease(lt / 0.5);
    g.save(); g.globalCompositeOperation = 'lighter';
    for(var i = 0; i < n; i++){ var an = i / n * 6.283 + lt * (o.spin || 2.5), x = (o.x != null ? o.x : W / 2) + Math.cos(an) * rr, y = (o.y != null ? o.y : H / 2) + Math.sin(an) * rr * (o.flat || 0.5);
      for(var k = 1; k < 10; k++){ var a2 = an - k * 0.06; glow(g, (o.x != null ? o.x : W / 2) + Math.cos(a2) * rr, (o.y != null ? o.y : H / 2) + Math.sin(a2) * rr * (o.flat || 0.5), (o.size || 70) * (1 - k / 12), o.colors[i], A * 0.25 * (1 - k / 10)); }
      glow(g, x, y, (o.size || 70) * 1.6, o.colors[i], A * 0.9); glow(g, x, y, (o.size || 70) * 0.55, '#ffffff', A, true); }
    g.restore();
  };
};

/* 畫面震動:回傳偏移(由 render 套用) */
function shakeAt(rec, t){
  var sx = 0, sy = 0; (rec.shake || []).forEach(function(s){ var lt = t - s[0]; if(lt < 0 || lt > s[1]) return; var k = s[2] * (1 - lt / s[1]); sx += Math.sin(lt * 90) * k; sy += Math.cos(lt * 77) * k; }); return [sx, sy];
}

/* ════════ 建立 / 繪製 ════════ */
function build(rec){
  var R = rng(hash(rec.id || 'x')), layers = [];
  rec.layers.forEach(function(spec){ var f = L[spec[0]]; if(!f) throw new Error('未知圖層 ' + spec[0]); layers.push(f(spec[1], R)); });
  return { rec:rec, layers:layers };
}
function draw(ctx, B, t, scale){
  var g = ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height);
  var sh = shakeAt(B.rec, t); g.setTransform(scale, 0, 0, scale, sh[0] * scale, sh[1] * scale);
  for(var i = 0; i < B.layers.length; i++) B.layers[i](g, t);
}
root.LXFS = { glyphPic:glyphPic, W:W, H:H, build:build, draw:draw, L:L, glow:glow, rgba:rgba, env:env, ease:ease, bell:bell, lerp:lerp };
try{ if(root.LXFS_REFINE) root.LXFS_REFINE(root.LXFS); }catch(e){}   /* ★ fxMerge 九種圖層改畫(共用 lxfs_refine.js;沒載入就維持原畫法) */
})(typeof window !== 'undefined' ? window : this);
(function(root){
var W = 1920, H = 1080, PI = Math.PI;
function mountain(col1, col2, snow){
  return function(g){
    g.beginPath(); g.moveTo(-1100, 420); g.lineTo(-700, 120); g.lineTo(-520, 200); g.lineTo(-260, -160); g.lineTo(-120, -90); g.lineTo(0, -330); g.lineTo(140, -120); g.lineTo(300, -200); g.lineTo(560, 140); g.lineTo(760, 60); g.lineTo(1100, 420); g.closePath();
    var gr = g.createLinearGradient(0, -330, 0, 420); gr.addColorStop(0, col1); gr.addColorStop(1, col2); g.fillStyle = gr; g.fill();
    g.fillStyle = snow; g.beginPath(); g.moveTo(-90, -150); g.lineTo(0, -330); g.lineTo(100, -150); g.lineTo(50, -175); g.lineTo(10, -140); g.lineTo(-40, -180); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-330, -80); g.lineTo(-260, -160); g.lineTo(-180, -60); g.lineTo(-240, -85); g.closePath(); g.fill();
  };
}
root.LXFS_RECIPES = (root.LXFS_RECIPES || []).concat([
{ id:'玉山崩天裂', dur:2.6, shake:[[0.55, 0.5, 26], [1.05, 0.9, 34]], layers:[
  ['vignette', { color:'#1a0f06', alpha:0.55, dur:2.6 }],
  ['beam', { x:W / 2, top:-60, bot:H * 0.55, w:90, color:'#ffd27a', t0:0.05, dur:0.9, grow:true }],
  ['bolt', { n:4, xs:[W * 0.5, W * 0.42, W * 0.6, W * 0.33], ty:H * 0.3, color:'#ffcf6a', t0:0.05, gap:0.07, life:0.45, thick:0.8 }],
  ['flash', { color:'#3a2a14', t0:0.0, dur:2.4, alpha:0.35, dark:true }],
  ['silhouette', { y:H * 0.98, dy:520, t0:0.1, dur:2.4, s0:1.45, s1:1.6, alpha:0.95, rim:'#ffcf6a', draw:mountain('#7c9a86', '#24322a', '#f4fbff') }],
  ['beam', { x:W * 0.5, top:-60, bot:H * 0.42, w:420, color:'#ffcf6a', t0:0.12, dur:0.7, alpha:0.45 }],
  ['meteor', { n:7, tx:[W * 0.18, W * 0.34, W * 0.5, W * 0.64, W * 0.8, W * 0.26, W * 0.72], ty:H * 0.8, ang:1.25, dist:1300, t0:0.35, gap:0.09, fly:0.42, size:[55, 95], color:'#ff9a3a', colors:['#ffb347', '#ff7a2a', '#ffd27a'], trail:0.4, rock:['#c9a27a', '#4a3020'] }],
  ['flash', { color:'#ffd9a0', t0:0.78, dur:0.35, alpha:0.55 }],
  ['crack', { x:W / 2, y:H * 0.86, n:10, len:[700, 1150], color:'#ffa23a', dark:'#1e1006', w:30, t0:0.75, dur:1.75, flat:0.22 }],
  ['ring', { x:W / 2, y:H * 0.86, color:'#ffcf8a', t0:0.8, dur:0.8, r0:60, r1:1300, w:30, flat:0.3 }],
  ['rocks', { x:W / 2, y:H * 0.88, n:34, jitter:1400, size:[18, 62], speed:[700, 1500], spread:1.2, t0:0.8, stagger:0.45, light:'#b89470', dark:'#3b2817', hot:'#ff9a3a' }],
  ['smoke', { area:[0, H * 0.78, W, H * 0.95], n:34, colors:['#8a7458', '#6b5a46', '#a28c6c'], t0:0.85, stagger:0.4, size:[120, 280], speed:[60, 400], alpha:0.5, rise:-80 }],
  ['particles', { area:[0, H * 0.75, W, H * 0.95], n:140, colors:['#ffb347', '#ffd27a', '#ff7a2a'], dir:-PI / 2, spread:1.2, speed:[300, 1100], gravity:900, size:[3, 8], life:[0.6, 1.3], t0:0.85, stagger:0.5, trail:0.05 }]
]},
{ id:'刀光', dur:2.4, shake:[[0.3, 0.3, 14], [0.9, 0.35, 18]], layers:[
  ['vignette', { color:'#05060c', alpha:0.45, dur:2.4 }],
  ['slash', { n:5, color:'#7fd4ff', t0:0.1, gap:0.16, life:0.5, r:[420, 700], arc:2.4, thick:1.1 }],
  ['slash', { n:1, x:W / 2, y:H / 2, r:[900, 900], rot:-0.35, rotJ:0, color:'#ffffff', t0:0.95, life:0.6, arc:2.8, thick:1.8, flat:0.3 }],
  ['flash', { color:'#bfe8ff', t0:1.0, dur:0.3, alpha:0.5 }],
  ['particles', { x:W / 2, y:H / 2, n:160, jitter:600, colors:['#bfe8ff', '#7fd4ff', '#ffffff'], speed:[400, 1500], size:[2, 6], life:[0.3, 0.8], t0:0.15, stagger:1.0, trail:0.04 }]
]},
{ id:'天雷', dur:2.2, shake:[[0.2, 1.4, 16]], layers:[
  ['vignette', { color:'#050818', alpha:0.6, dur:2.2 }],
  ['bolt', { n:10, xr:[150, W - 150], color:'#8fc8ff', t0:0.1, stagger:1.2, life:0.32, thick:1.2 }],
  ['flash', { color:'#cfe6ff', t0:0.12, dur:0.18, alpha:0.55 }], ['flash', { color:'#cfe6ff', t0:0.62, dur:0.18, alpha:0.45 }], ['flash', { color:'#cfe6ff', t0:1.05, dur:0.2, alpha:0.5 }],
  ['particles', { area:[100, H * 0.55, W - 100, H * 0.85], n:180, colors:['#ffffff', '#8fc8ff', '#5aa0ff'], dir:-PI / 2, spread:2.4, speed:[200, 900], gravity:700, size:[2, 5], life:[0.3, 0.7], t0:0.15, stagger:1.3, trail:0.03 }]
]},
{ id:'太陽火球', dur:2.6, shake:[[1.2, 0.8, 24]], layers:[
  ['vignette', { color:'#200800', alpha:0.45, dur:2.6 }],
  ['rays', { x:W / 2, y:H * 0.28, n:22, color:'#ffb030', t0:0.0, dur:1.4, r:1400, spin:0.25, alpha:0.55 }],
  ['meteor', { n:1, tx:W / 2, ty:H * 0.72, ang:PI / 2, dist:500, t0:0.7, fly:0.5, size:[230, 230], color:'#ff9a20', colors:['#ffcf40', '#ff7a10'], trail:0.6 }],
  ['flash', { color:'#ffd27a', t0:1.18, dur:0.45, alpha:0.7, radial:true, x:W / 2, y:H * 0.72 }],
  ['ring', { x:W / 2, y:H * 0.74, color:'#ffb030', t0:1.2, dur:0.9, r0:80, r1:1400, w:40, flat:0.35 }],
  ['particles', { x:W / 2, y:H * 0.72, n:260, colors:['#ffd27a', '#ff9a20', '#ff5a10', '#ffffff'], speed:[400, 1800], size:[4, 11], life:[0.5, 1.2], t0:1.2, stagger:0.2, gravity:300, trail:0.05 }],
  ['smoke', { x:W / 2, y:H * 0.75, n:20, colors:['#ff8a30', '#ffb050'], add:true, t0:1.25, size:[150, 320], speed:[200, 700], alpha:0.35 }]
]},
{ id:'花瓣飛起', dur:2.6, layers:[
  ['flash', { color:'#ffb6d9', t0:0, dur:2.2, alpha:0.12, radial:true }],
  ['glyphs', { area:[-100, H * 0.7, W + 100, H + 80], n:110, kinds:['petal'], colors:['#ffc1de', '#ff8fc4', '#ffe3f0', '#ffd0e6'], dir:-PI / 2 - 0.25, spread:0.9, speed:[350, 800], size:[30, 62], spin:5, life:[1.4, 2.2], t0:0, stagger:0.8, sway:60, flipX:true, halo:false }],
  ['vortex', { x:W / 2, y:H * 0.55, n:200, r:850, colors:['#ffc1de', '#ffffff', '#ff8fc4'], dot:2.4, t0:0.3, dur:2.1, spin:2.2, flat:0.5 }],
  ['particles', { area:[0, 0, W, H], n:90, colors:['#ffffff', '#ffd6ea'], speed:[20, 80], size:[2, 5], life:[0.6, 1.4], t0:0.2, stagger:1.6, twinkle:true }]
]},
{ id:'漣漪', dur:2.6, layers:[
  ['vignette', { color:'#00121e', alpha:0.4, dur:2.6 }],
  ['ring', { x:W / 2, y:H * 0.7, color:'#6fe0ff', t0:0.0, dur:1.4, r0:30, r1:1100, w:18, flat:0.32 }],
  ['ring', { x:W / 2, y:H * 0.7, color:'#6fe0ff', t0:0.35, dur:1.4, r0:30, r1:1100, w:18, flat:0.32 }],
  ['ring', { x:W / 2, y:H * 0.7, color:'#a8f0ff', t0:0.7, dur:1.4, r0:30, r1:1100, w:18, flat:0.32 }],
  ['ring', { x:W / 2, y:H * 0.7, color:'#6fe0ff', t0:1.05, dur:1.4, r0:30, r1:1100, w:18, flat:0.32 }],
  ['glyphs', { x:W / 2, y:H * 0.7, jitter:900, n:40, kinds:['bubble'], colors:['#bff4ff', '#7fe2ff'], speed:[80, 260], size:[10, 28], t0:0.2, stagger:1.6, halo:false }],
  ['particles', { x:W / 2, y:H * 0.68, n:120, jitter:200, colors:['#e0fbff', '#6fe0ff'], dir:-PI / 2, spread:1.4, speed:[400, 1100], gravity:1400, size:[3, 8], life:[0.6, 1.1], t0:0.05, stagger:0.4 }]
]}
]);
})(typeof window !== 'undefined' ? window : this);
(function(root){
var W = 1920, H = 1080, PI = Math.PI;
function boom(x, y, cols, t0, k, extra){
  k = k || 1;
  var L = [
    ['flash', { color:cols[0], t0:t0, dur:0.4, alpha:0.55, radial:true, x:x, y:y }],
    ['ring', { x:x, y:y, color:cols[1] || cols[0], t0:t0, dur:0.8, r0:40, r1:900 * k, w:28 * k, flat:0.5 }],
    ['particles', { x:x, y:y, n:Math.round(180 * k), colors:cols.concat(['#ffffff']), speed:[300 * k, 1500 * k], size:[3, 9], life:[0.4, 1.0], t0:t0, stagger:0.12, gravity:400, trail:0.04 }],
    ['smoke', { x:x, y:y, n:16, colors:cols, add:true, t0:t0 + 0.02, size:[120 * k, 280 * k], speed:[150, 600], alpha:0.35 }]
  ];
  return extra ? L.concat(extra) : L;
}
function vig(c, a, d){ return ['vignette', { color:c, alpha:a || 0.5, dur:d || 2.4 }]; }
function sparkle(cols, t0, d, n){ return ['particles', { area:[0, 0, W, H], n:n || 90, colors:cols, speed:[10, 60], size:[3, 7], life:[0.5, 1.2], t0:t0 || 0, stagger:d || 1.6, twinkle:true }]; }
var R2 = [
{ id:'花草搖曳', dur:2.6, layers:[
  ['flash', { color:'#9dffb0', t0:0, dur:2.4, alpha:0.1, radial:true, y:H * 0.8 }],
  ['wave', { y:H * 0.95, h:300, amp:40, color:'#5fe07a', color2:'#2a8a3a', t0:0, dur:2.4, alpha:0.7 }],
  ['glyphs', { area:[-50, H * 0.85, W + 50, H + 60], n:70, kinds:['leaf'], colors:['#6fe08a', '#3fbf5a', '#a8f0a0'], dir:-PI / 2, spread:0.7, speed:[300, 700], size:[26, 52], spin:3, life:[1.2, 2], t0:0.1, stagger:0.9, sway:50, halo:false }],
  ['glyphs', { area:[-50, H * 0.85, W + 50, H + 60], n:60, kinds:['petal'], colors:['#ffc1de', '#ffe680', '#ffffff', '#ff9ccb'], dir:-PI / 2, spread:0.9, speed:[350, 800], size:[22, 44], spin:5, life:[1.2, 2], t0:0.3, stagger:0.9, sway:60, flipX:true, halo:false }],
  sparkle(['#eaffd0', '#ffffff', '#ffe6f2'], 0.3, 1.8, 110)
]},
{ id:'萬鏡映虛獄', dur:2.6, shake:[[1.3, 0.5, 16]], layers:[
  vig('#100620', 0.6, 2.6),
  ['circle', { x:W / 2, y:H * 0.55, r:620, color:'#b48cff', t0:0, dur:2.4, flat:0.42, spin:0.6, sides:7, runes:['鏡', '虛', '獄', '映'] }],
  ['glyphs', { x:W / 2, y:H * 0.5, jitter:1600, n:46, kinds:['diamond'], colors:['#cfe8ff', '#b48cff', '#8ff0ff'], speed:[60, 180], size:[40, 90], spin:2, life:[1.2, 1.6], t0:0.1, stagger:0.5, pop:true }],
  ['flash', { color:'#e6d6ff', t0:1.3, dur:0.3, alpha:0.6 }],
  ['glyphs', { x:W / 2, y:H * 0.55, n:70, kinds:['diamond'], colors:['#ffffff', '#cfe8ff', '#b48cff'], dir:0, spread:6.28, speed:[600, 1600], size:[14, 36], spin:9, life:[0.6, 1], t0:1.3, stagger:0.1 }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#b48cff', t0:1.3, dur:0.8, r0:60, r1:1300, w:30, flat:0.45 }]
]},
{ id:'多火球射線', dur:2.6, shake:[[0.6, 1.4, 14]], layers:[
  vig('#1a0500', 0.45, 2.6),
  ['meteor', { n:14, ty:H * 0.72, ang:0.45, dist:1700, t0:0.05, gap:0.1, fly:0.45, size:[45, 80], color:'#ff7a1a', colors:['#ffcf40', '#ff5a10'], trail:0.5 }],
  ['particles', { area:[100, H * 0.6, W - 100, H * 0.85], n:280, colors:['#ffcf40', '#ff7a1a', '#ff3a10', '#ffffff'], speed:[200, 1000], size:[4, 10], life:[0.4, 0.9], t0:0.5, stagger:1.4, gravity:500, trail:0.04 }],
  ['smoke', { area:[100, H * 0.65, W - 100, H * 0.85], n:26, colors:['#ff6a20', '#ffaa40'], add:true, t0:0.5, stagger:1.3, size:[110, 240], speed:[60, 300], alpha:0.3 }]
]},
{ id:'龍捲風', dur:2.6, shake:[[0.4, 1.8, 8]], layers:[
  vig('#06140e', 0.4, 2.6),
  ['tornado', { x:W / 2, n:320, colors:['#d8fff0', '#8fe8c8', '#ffffff'], t0:0, dur:2.5, spin:8, r0:70, r1:560, sway:120 }],
  ['streaks', { n:70, colors:['#d8fff0', '#ffffff'], t0:0.1, stagger:2.0, life:0.5, alpha:0.55 }],
  ['glyphs', { x:W / 2, y:H * 0.85, jitter:500, n:30, kinds:['leaf'], colors:['#8fe8a0', '#c8f0b0'], dir:-PI / 2, spread:2.4, speed:[400, 900], size:[20, 36], spin:12, life:[0.9, 1.5], t0:0.2, stagger:1.6, halo:false }],
  ['smoke', { area:[W * 0.3, H * 0.85, W * 0.7, H * 0.95], n:20, colors:['#cfe8d8', '#a8c8b8'], t0:0.2, stagger:1.5, size:[120, 260], speed:[200, 700], alpha:0.3 }]
]},
{ id:'持續神聖光芒', dur:3.0, layers:[
  ['flash', { color:'#fff2c0', t0:0, dur:2.9, alpha:0.18, radial:true, y:H * 0.2 }],
  ['rays', { x:W / 2, y:-60, n:18, color:'#ffe08a', t0:0, dur:2.9, r:1500, spin:0.08, alpha:0.5 }],
  ['beam', { x:W * 0.25, w:150, color:'#ffe9a0', t0:0.2, dur:2.4, alpha:0.7 }], ['beam', { x:W * 0.5, w:220, color:'#fff2c0', t0:0.05, dur:2.7, alpha:0.8 }], ['beam', { x:W * 0.75, w:150, color:'#ffe9a0', t0:0.35, dur:2.3, alpha:0.7 }],
  ['glyphs', { area:[0, -100, W, 0], n:40, kinds:['feather'], colors:['#ffffff', '#fff6d8'], dir:PI / 2, spread:0.4, speed:[120, 260], size:[22, 40], spin:1.5, life:[2, 2.8], t0:0, stagger:1.2, sway:80, halo:true }],
  sparkle(['#fff6d0', '#ffffff', '#ffe08a'], 0.2, 2.4, 140)
]},
{ id:'地火爆炸', dur:2.6, shake:[[0.5, 1.0, 26]], layers:[
  vig('#1a0400', 0.5, 2.6),
  ['crack', { x:W / 2, y:H * 0.86, n:9, len:[600, 1000], color:'#ff6a10', dark:'#1a0500', w:26, t0:0.05, dur:2.2, flat:0.24 }],
  ['beam', { x:W * 0.2, top:-50, bot:H * 0.9, w:170, color:'#ff5a10', t0:0.45, dur:1.1, alpha:0.85 }], ['beam', { x:W * 0.5, top:-50, bot:H * 0.9, w:240, color:'#ff7a20', t0:0.5, dur:1.2, alpha:0.9 }], ['beam', { x:W * 0.8, top:-50, bot:H * 0.9, w:170, color:'#ff5a10', t0:0.55, dur:1.1, alpha:0.85 }],
  ['particles', { area:[100, H * 0.8, W - 100, H * 0.92], n:320, colors:['#ffcf40', '#ff7a1a', '#ff3a10', '#ffffff'], dir:-PI / 2, spread:0.7, speed:[600, 1800], size:[4, 11], life:[0.6, 1.2], t0:0.45, stagger:0.6, gravity:600, trail:0.05 }],
  ['rocks', { x:W / 2, y:H * 0.9, jitter:1400, n:26, size:[16, 48], speed:[700, 1400], t0:0.5, stagger:0.4, light:'#7a4a30', dark:'#2a1008', hot:'#ff6a10' }],
  ['smoke', { area:[0, H * 0.75, W, H * 0.92], n:26, colors:['#3a2418', '#5a3020'], t0:0.6, stagger:0.6, size:[150, 300], speed:[60, 300], alpha:0.5, rise:-120 }]
]},
{ id:'召喚', dur:2.6, layers:[
  vig('#0a0618', 0.45, 2.6),
  ['circle', { x:W / 2, y:H * 0.82, r:620, color:'#7ad8ff', t0:0, dur:2.5, flat:0.32, spin:0.9, sides:5, runes:['召', '喚', '龍', '雲', '魄'] }],
  ['beam', { x:W / 2, top:-60, bot:H * 0.85, w:320, color:'#8fe0ff', t0:0.5, dur:1.7, alpha:0.85 }],
  ['particles', { area:[W * 0.3, H * 0.75, W * 0.7, H * 0.88], n:200, colors:['#bff0ff', '#7ad8ff', '#ffffff'], dir:-PI / 2, spread:0.3, speed:[300, 900], size:[3, 8], life:[0.8, 1.4], t0:0.4, stagger:1.3, wave:20 }],
  ['serpent', { x0:W * 0.5, x1:W * 0.5, y0:H * 1.1, y1:-H * 0.4, amp:180, freq:10, w:60, len:0.5, color:'#7ad8ff', color2:'#e0fbff', t0:0.6, dur:1.6, eyes:'#ffe066' }],
  ['flash', { color:'#d0f4ff', t0:0.55, dur:0.4, alpha:0.4 }]
]},
{ id:'神木復仇之火', dur:2.6, shake:[[0.7, 1.0, 14]], layers:[
  vig('#0e1400', 0.45, 2.6),
  ['particles', { area:[0, H * 0.85, W, H + 20], n:380, colors:['#ffcf40', '#ff7a1a', '#ff4a10', '#9cff4a'], dir:-PI / 2, spread:0.35, speed:[500, 1300], size:[6, 14], life:[0.7, 1.3], t0:0, stagger:1.8, wave:30, grow:0.4 }],
  ['glyphs', { area:[0, H * 0.8, W, H], n:45, kinds:['leaf'], colors:['#5fc04a', '#9cff4a', '#ffcf40'], dir:-PI / 2, spread:0.8, speed:[400, 900], size:[24, 44], spin:6, life:[1, 1.6], t0:0.2, stagger:1.4, halo:true }],
  ['beam', { x:W / 2, top:-50, bot:H, w:260, color:'#ff8a20', t0:0.6, dur:1.4, alpha:0.75 }],
  ['ring', { x:W / 2, y:H * 0.85, color:'#9cff4a', t0:0.65, dur:0.9, r0:60, r1:1200, w:30, flat:0.3 }]
]},
{ id:'紫光籠罩吸收', dur:2.6, layers:[
  vig('#12001e', 0.6, 2.6),
  ['vortex', { x:W / 2, y:H / 2, n:320, r:1000, colors:['#c47aff', '#8a3aff', '#ffffff', '#ff7ae8'], t0:0, dur:2.5, spin:2.8, flat:0.55, inward:true, dot:2.2 }],
  ['particles', { area:[0, 0, W, H], n:160, colors:['#d8a8ff', '#8a3aff'], speed:[20, 40], size:[4, 8], life:[1, 1.6], t0:0, stagger:1.2 }],
  ['flash', { color:'#c47aff', t0:1.7, dur:0.5, alpha:0.5, radial:true }],
  ['ring', { x:W / 2, y:H / 2, color:'#d8a8ff', t0:1.8, dur:0.7, r0:1100, r1:40, w:30, flat:0.6 }]
]},
{ id:'摩天爆破煙火祭', dur:3.2, shake:[[0.6, 2.2, 8]], layers:[
  ['flash', { color:'#1a0830', t0:0, dur:3.1, alpha:0.35, dark:true }],
  ['particles', { x:W * 0.25, y:H * 0.3, n:200, colors:['#ff5a7a', '#ffd040', '#ffffff'], speed:[200, 900], size:[4, 9], life:[0.8, 1.4], t0:0.3, stagger:0.05, gravity:350, trail:0.08, drag:1.4 }],
  ['particles', { x:W * 0.55, y:H * 0.2, n:240, colors:['#5ad8ff', '#a87aff', '#ffffff'], speed:[200, 1000], size:[4, 9], life:[0.8, 1.4], t0:0.7, stagger:0.05, gravity:350, trail:0.08, drag:1.4 }],
  ['particles', { x:W * 0.8, y:H * 0.35, n:200, colors:['#7aff8a', '#ffe060', '#ffffff'], speed:[200, 900], size:[4, 9], life:[0.8, 1.4], t0:1.05, stagger:0.05, gravity:350, trail:0.08, drag:1.4 }],
  ['particles', { x:W * 0.4, y:H * 0.42, n:240, colors:['#ff8a3a', '#ff4aa8', '#ffffff'], speed:[200, 1000], size:[4, 9], life:[0.8, 1.4], t0:1.4, stagger:0.05, gravity:350, trail:0.08, drag:1.4 }],
  ['particles', { x:W * 0.65, y:H * 0.28, n:280, colors:['#ffd040', '#ffffff', '#ff5a5a', '#5ad8ff'], speed:[300, 1200], size:[4, 10], life:[0.9, 1.5], t0:1.75, stagger:0.05, gravity:350, trail:0.08, drag:1.4 }],
  ['flash', { color:'#ffe6a0', t0:0.3, dur:0.25, alpha:0.3 }], ['flash', { color:'#a0e6ff', t0:0.7, dur:0.25, alpha:0.3 }], ['flash', { color:'#fff0a0', t0:1.75, dur:0.3, alpha:0.4 }],
  ['meteor', { n:5, tx:[W * 0.25, W * 0.55, W * 0.8, W * 0.4, W * 0.65], ty:H * 0.3, ang:PI / 2, dist:-800, t0:0.0, gap:0.37, fly:0.3, size:[14, 18], color:'#ffe6a0', trail:0.5 }]
]},
{ id:'時空穿梭', dur:2.4, layers:[
  vig('#000a1e', 0.55, 2.4),
  ['streaks', { n:120, radial:true, colors:['#8fd0ff', '#ffffff', '#c8a8ff'], t0:0, stagger:2.0, life:0.4, alpha:0.8 }],
  ['circle', { x:W / 2, y:H / 2, r:460, color:'#8fd0ff', t0:0.1, dur:2.2, flat:1, spin:-1.5, sides:12, runes:['Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ', 'Ⅵ', 'Ⅶ', 'Ⅷ', 'Ⅸ', 'Ⅹ', 'Ⅺ', 'Ⅻ'] }],
  ['vortex', { x:W / 2, y:H / 2, n:200, r:600, colors:['#8fd0ff', '#c8a8ff', '#ffffff'], t0:0.2, dur:2.0, spin:5, flat:1, inward:true }],
  ['flash', { color:'#d8f0ff', t0:1.6, dur:0.4, alpha:0.6, radial:true }]
]},
{ id:'基因結構', dur:2.6, layers:[
  vig('#001410', 0.45, 2.6),
  ['helix', { y:H * 0.5, amp:200, c1:'#5affc8', c2:'#5ab4ff', t0:0, dur:2.5, ang:-0.25 }],
  ['glyphs', { area:[0, 0, W, H], n:30, kinds:['+'], colors:['#8affd0', '#ffffff'], speed:[20, 80], size:[24, 40], spin:1, life:[1, 1.6], t0:0.4, stagger:1.6, pop:true }],
  sparkle(['#c8fff0', '#ffffff'], 0.2, 2.0, 100),
  ['flash', { color:'#a8ffe0', t0:1.7, dur:0.5, alpha:0.35 }]
]},
{ id:'數位代碼', dur:2.6, layers:[
  vig('#001006', 0.55, 2.6),
  ['glyphs', { area:[0, -200, W, 0], n:200, kinds:['0', '1'], colors:['#5aff8a', '#2acf5a', '#c8ffd8'], dir:PI / 2, spread:0.02, speed:[500, 1000], size:[22, 40], spin:0, life:[1.2, 1.8], t0:0, stagger:1.2, halo:false, upright:true }],
  ['circle', { x:W / 2, y:H * 0.55, r:500, color:'#5aff8a', t0:0.4, dur:2.0, flat:0.45, spin:1, sides:4, runes:['0', '1', '{', '}'] }],
  ['flash', { color:'#a8ffc0', t0:1.4, dur:0.4, alpha:0.4 }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#5aff8a', t0:1.4, dur:0.8, r0:50, r1:1300, w:24, flat:0.45 }]
]},
{ id:'禁錮', dur:2.6, shake:[[0.55, 0.4, 18]], layers:[
  vig('#0c0016', 0.6, 2.6),
  ['beam', { x:W * 0.12, top:-60, bot:H, w:70, color:'#b06aff', t0:0.3, dur:2.0, grow:true }], ['beam', { x:W * 0.3, top:-60, bot:H, w:70, color:'#b06aff', t0:0.36, dur:1.95, grow:true }], ['beam', { x:W * 0.5, top:-60, bot:H, w:70, color:'#b06aff', t0:0.42, dur:1.9, grow:true }], ['beam', { x:W * 0.7, top:-60, bot:H, w:70, color:'#b06aff', t0:0.48, dur:1.85, grow:true }], ['beam', { x:W * 0.88, top:-60, bot:H, w:70, color:'#b06aff', t0:0.54, dur:1.8, grow:true }],
  ['circle', { x:W / 2, y:H * 0.88, r:820, color:'#b06aff', t0:0, dur:2.5, flat:0.22, spin:0.6, sides:6, runes:['禁', '錮', '封', '印'] }],
  ['circle', { x:W / 2, y:H * 0.08, r:820, color:'#b06aff', t0:0.2, dur:2.3, flat:0.22, spin:-0.6, sides:6 }],
  ['particles', { area:[0, 0, W, H], n:120, colors:['#d8a8ff', '#ffffff'], speed:[20, 60], size:[3, 6], life:[0.6, 1.2], t0:0.6, stagger:1.6, twinkle:true }],
  ['flash', { color:'#d8a8ff', t0:0.55, dur:0.3, alpha:0.45 }]
]},
{ id:'死神之鐮', dur:2.4, shake:[[0.75, 0.4, 20]], layers:[
  vig('#06000c', 0.7, 2.4),
  ['smoke', { area:[0, H * 0.6, W, H], n:30, colors:['#1a0628', '#2a0a3a'], t0:0, stagger:0.8, size:[160, 320], speed:[40, 200], alpha:0.6 }],
  ['glyphs', { area:[0, H * 0.5, W, H], n:24, kinds:['●'], colors:['#a8ffd8', '#c8a8ff'], dir:-PI / 2, spread:0.4, speed:[150, 350], size:[14, 26], life:[1.2, 1.8], t0:0, stagger:1, sway:40 }],
  ['slash', { n:1, x:W * 0.5, y:H * 0.42, r:[1050, 1050], rot:0.25, rotJ:0, color:'#a060ff', t0:0.55, life:0.75, arc:2.6, thick:2.4, flat:0.38 }],
  ['slash', { n:1, x:W * 0.5, y:H * 0.42, r:[950, 950], rot:0.25, rotJ:0, color:'#40ffb0', t0:0.62, life:0.7, arc:2.4, thick:1.0, flat:0.38 }],
  ['flash', { color:'#c8a8ff', t0:0.78, dur:0.3, alpha:0.5 }],
  ['particles', { area:[0, H * 0.3, W, H * 0.6], n:200, colors:['#c8a8ff', '#a8ffd8', '#ffffff'], speed:[200, 800], size:[3, 7], life:[0.5, 1.0], t0:0.8, stagger:0.4, trail:0.04 }]
]},
{ id:'劍神連斬', dur:2.4, shake:[[0.2, 1.4, 12]], layers:[
  vig('#000814', 0.5, 2.4),
  ['slash', { n:10, color:'#9ae0ff', t0:0.05, gap:0.11, life:0.4, r:[380, 640], arc:2.2, thick:1.0 }],
  ['slash', { n:2, x:W / 2, y:H / 2, r:[950, 950], rotJ:0.4, rot:0.6, color:'#ffffff', t0:1.25, gap:0.1, life:0.55, arc:2.8, thick:1.6, flat:0.25 }],
  ['flash', { color:'#d0f0ff', t0:1.3, dur:0.3, alpha:0.55 }],
  ['particles', { x:W / 2, y:H / 2, n:220, jitter:900, colors:['#d0f0ff', '#9ae0ff', '#ffffff'], speed:[400, 1400], size:[2, 6], life:[0.3, 0.7], t0:0.1, stagger:1.5, trail:0.04 }]
]},
{ id:'地球上投', dur:2.6, shake:[[1.25, 0.9, 32]], layers:[
  vig('#120a00', 0.45, 2.6),
  ['meteor', { n:1, tx:W * 0.5, ty:H * 0.12, ang:PI / 2, dist:-1000, t0:0, fly:0.55, size:[220, 220], color:'#c89a5a', colors:['#e0c08a'], trail:0.25, rock:['#a8845a', '#3a2614'] }],
  ['meteor', { n:1, tx:W * 0.5, ty:H * 0.8, ang:PI / 2, dist:760, t0:0.75, fly:0.5, size:[260, 260], color:'#ff9a3a', colors:['#ffcf6a', '#ff7a2a'], trail:0.4, rock:['#b89470', '#3b2817'] }],
  ['flash', { color:'#ffd9a0', t0:1.24, dur:0.4, alpha:0.6 }]
].concat(boom(W / 2, H * 0.82, ['#ffb060', '#ff8a30'], 1.25, 1.3)).concat([
  ['crack', { x:W / 2, y:H * 0.86, n:9, len:[600, 1000], color:'#ffa23a', dark:'#1e1006', w:26, t0:1.25, dur:1.3, flat:0.22 }],
  ['rocks', { x:W / 2, y:H * 0.88, jitter:1000, n:30, size:[18, 58], speed:[700, 1500], t0:1.25, stagger:0.2, light:'#b89470', dark:'#3b2817' }]
])},
{ id:'輻射核砲', dur:2.6, shake:[[0.5, 1.4, 20]], layers:[
  vig('#061000', 0.55, 2.6),
  ['particles', { x:W * 0.08, y:H * 0.5, n:120, jitter:500, colors:['#d0ff5a', '#7aff3a'], speed:[200, 400], size:[3, 7], life:[0.4, 0.6], t0:0, stagger:0.4, dir:PI, spread:6.28 }],
  ['beam', { x:W * 0.0, top:H * 0.5, bot:W * 1.1 + H * 0.5, w:280, color:'#b8ff3a', t0:0.45, dur:1.6, ang:-PI / 2, grow:true }],
  ['beam', { x:W * 0.0, top:H * 0.5, bot:W * 1.1 + H * 0.5, w:110, color:'#ffffff', t0:0.5, dur:1.5, ang:-PI / 2, grow:true, alpha:0.8 }],
  ['flash', { color:'#e8ffa0', t0:0.5, dur:0.5, alpha:0.55 }],
  ['particles', { area:[0, H * 0.42, W, H * 0.58], n:300, colors:['#e8ffa0', '#b8ff3a', '#ffffff'], dir:0, spread:0.5, speed:[800, 2200], size:[3, 8], life:[0.3, 0.7], t0:0.5, stagger:1.4, trail:0.05 }],
  ['ring', { x:W * 0.85, y:H * 0.5, color:'#b8ff3a', t0:0.9, dur:0.9, r0:60, r1:1100, w:30, flat:0.7 }]
]},
{ id:'深海大漩渦', dur:2.6, layers:[
  vig('#000a1a', 0.6, 2.6),
  ['vortex', { x:W / 2, y:H * 0.58, n:380, r:1000, colors:['#3ab0ff', '#1a6aff', '#a8e8ff', '#ffffff'], t0:0, dur:2.5, spin:3.5, flat:0.45, inward:true, dot:2 }],
  ['glyphs', { x:W / 2, y:H * 0.6, jitter:1500, n:40, kinds:['bubble'], colors:['#bff4ff', '#7fd0ff'], speed:[80, 260], size:[12, 34], t0:0.2, stagger:1.8, halo:false }],
  ['wave', { y:H * 1.0, h:240, amp:60, color:'#3ab0ff', color2:'#0a3a8a', t0:0.3, dur:2.0, alpha:0.6 }]
]},
{ id:'謝幕掌聲', dur:2.8, layers:[
  ['flash', { color:'#0a0410', t0:0, dur:2.7, alpha:0.4, dark:true }],
  ['beam', { x:W * 0.3, top:-60, bot:H, w:300, color:'#fff0b0', t0:0.0, dur:2.6, ang:-0.25, alpha:0.6 }], ['beam', { x:W * 0.7, top:-60, bot:H, w:300, color:'#fff0b0', t0:0.1, dur:2.5, ang:0.25, alpha:0.6 }],
  ['glyphs', { area:[0, -100, W, 0], n:160, kinds:['■', '●', '▲'], colors:['#ff5a7a', '#ffd040', '#5ad8ff', '#7aff8a', '#c87aff', '#ffffff'], dir:PI / 2, spread:0.6, speed:[200, 450], size:[10, 18], spin:9, life:[2, 2.6], t0:0.2, stagger:1.0, sway:40, flipX:true, halo:false }],
  ['glyphs', { area:[W * 0.2, H * 0.3, W * 0.8, H * 0.7], n:20, kinds:['star5'], colors:['#ffe060', '#ffffff'], speed:[30, 100], size:[30, 60], spin:1, life:[0.8, 1.4], t0:0.5, stagger:1.6, pop:true }]
]},
{ id:'神威風獵', dur:2.4, shake:[[0.3, 1.2, 10]], layers:[
  vig('#001008', 0.45, 2.4),
  ['streaks', { n:110, colors:['#c8ffe8', '#ffffff', '#8affc8'], t0:0, stagger:1.8, life:0.4, alpha:0.7 }],
  ['slash', { n:7, color:'#5affb0', t0:0.2, gap:0.13, life:0.45, r:[450, 750], arc:2.0, thick:1.2, rot:-0.2, rotJ:0.8 }],
  ['glyphs', { area:[-100, 0, 0, H], n:50, kinds:['feather'], colors:['#ffffff', '#d8f0e0', '#2a2a2a'], dir:0, spread:0.4, speed:[700, 1300], size:[24, 44], spin:5, life:[1.2, 1.8], t0:0.1, stagger:1.4, halo:false }]
]},
{ id:'鬼王饗宴', dur:2.6, shake:[[1.0, 0.6, 14]], layers:[
  vig('#14000a', 0.65, 2.6),
  ['particles', { area:[0, H * 0.8, W, H + 20], n:260, colors:['#ff3a5a', '#a03aff', '#ff7a3a'], dir:-PI / 2, spread:0.35, speed:[400, 1000], size:[7, 15], life:[0.8, 1.4], t0:0, stagger:1.8, wave:40, grow:0.3 }],
  ['glyphs', { area:[W * 0.1, H * 0.4, W * 0.9, H * 0.8], n:16, kinds:['鬼', '酒', '宴'], colors:['#ff5a7a', '#c87aff'], speed:[30, 120], size:[50, 90], spin:0.5, life:[1, 1.6], t0:0.2, stagger:1.4, pop:true }],
  ['glyphs', { area:[0, H * 0.4, W, H], n:30, kinds:['●'], colors:['#7ad8ff', '#a8ffe8'], dir:-PI / 2, spread:0.6, speed:[100, 300], size:[12, 24], life:[1.2, 1.8], t0:0.1, stagger:1.4, sway:50 }],
  ['flash', { color:'#ff3a5a', t0:1.0, dur:0.4, alpha:0.4, radial:true }],
  ['ring', { x:W / 2, y:H * 0.75, color:'#ff3a5a', t0:1.0, dur:0.9, r0:60, r1:1300, w:30, flat:0.35 }]
]},
{ id:'禍世邪魅', dur:2.8, layers:[
  vig('#14001a', 0.6, 2.8),
  ['vortex', { x:W / 2, y:H * 0.55, n:300, r:950, colors:['#ff5ac8', '#c43aff', '#ffb0e8', '#ffffff'], t0:0, dur:2.7, spin:2.5, flat:0.55, arms:9, twist:2.4, dot:2.2 }],
  ['particles', { area:[0, H * 0.3, W, H], n:60, colors:['#7ad8ff', '#c8a8ff'], dir:-PI / 2, spread:0.5, speed:[80, 220], size:[14, 26], life:[1.2, 2.0], t0:0.1, stagger:1.6, wave:30 }],
  ['glyphs', { area:[0, 0, W, H], n:40, kinds:['heart'], colors:['#ff5ac8', '#ff9ae0'], speed:[30, 120], size:[22, 40], spin:1, life:[1, 1.6], t0:0.4, stagger:1.8, pop:true }],
  ['flash', { color:'#ff9ae0', t0:1.4, dur:0.4, alpha:0.4, radial:true }]
]},
{ id:'火雨', dur:2.8, shake:[[0.5, 2.0, 12]], layers:[
  vig('#1a0400', 0.55, 2.8),
  ['meteor', { n:26, ty:H * 0.75, ang:1.15, dist:1500, t0:0.0, stagger:1.9, fly:0.45, size:[35, 70], color:'#ff6a10', colors:['#ffcf40', '#ff4a10'], trail:0.45 }],
  ['particles', { area:[0, H * 0.65, W, H * 0.85], n:320, colors:['#ffcf40', '#ff7a1a', '#ff3a10'], dir:-PI / 2, spread:2, speed:[200, 900], size:[4, 9], life:[0.4, 0.9], t0:0.4, stagger:2.0, gravity:800, trail:0.04 }],
  ['smoke', { area:[0, H * 0.7, W, H * 0.9], n:30, colors:['#ff6a20', '#ffaa40'], add:true, t0:0.4, stagger:2.0, size:[100, 220], speed:[60, 300], alpha:0.3 }]
]},
{ id:'召喚上古四凶獸', dur:2.8, shake:[[1.0, 1.2, 16]], layers:[
  vig('#06000a', 0.7, 2.8),
  ['circle', { x:W / 2, y:H * 0.8, r:760, color:'#ff3a3a', t0:0, dur:2.7, flat:0.3, spin:0.8, sides:4, runes:['窮', '奇', '饕', '餮', '檮', '杌', '混', '沌'] }],
  ['beam', { x:W * 0.2, w:160, color:'#ff3a3a', t0:0.4, dur:2.0, grow:true }], ['beam', { x:W * 0.4, w:160, color:'#3a8aff', t0:0.55, dur:1.9, grow:true }], ['beam', { x:W * 0.6, w:160, color:'#3aff8a', t0:0.7, dur:1.8, grow:true }], ['beam', { x:W * 0.8, w:160, color:'#b03aff', t0:0.85, dur:1.7, grow:true }],
  ['smoke', { area:[0, H * 0.7, W, H], n:30, colors:['#1a0010', '#2a0a20'], t0:0.2, stagger:1.2, size:[160, 320], speed:[60, 300], alpha:0.6 }],
  ['flash', { color:'#ff5a5a', t0:1.0, dur:0.4, alpha:0.4 }],
  ['particles', { area:[0, H * 0.4, W, H], n:200, colors:['#ff5a5a', '#5a9aff', '#5aff9a', '#c05aff'], dir:-PI / 2, spread:1, speed:[300, 900], size:[4, 9], life:[0.6, 1.1], t0:1.0, stagger:1.2 }]
]},
{ id:'煙霧爆開', dur:2.6, layers:[
  ['smoke', { x:W / 2, y:H * 0.65, n:44, colors:['#9aff8a', '#ffb0e0', '#c8a8ff', '#ffe08a'], t0:0.05, stagger:0.4, size:[160, 340], speed:[300, 1100], alpha:0.6, rise:-40, flat:0.6 }],
  ['flash', { color:'#e8ffd8', t0:0.05, dur:0.35, alpha:0.45 }],
  ['glyphs', { x:W / 2, y:H * 0.6, jitter:1200, n:26, kinds:['哈', '嘻', '♪'], colors:['#ffe060', '#ff8ac8', '#9aff8a'], speed:[60, 200], size:[40, 70], spin:1.5, life:[1, 1.6], t0:0.3, stagger:1.4, pop:true }],
  sparkle(['#ffffff', '#ffe6f8'], 0.2, 1.8, 80)
]},
{ id:'魔尊覺醒', dur:2.8, shake:[[0.8, 1.2, 16]], layers:[
  vig('#14000a', 0.7, 2.8),
  ['rays', { x:W / 2, y:H * 0.55, n:20, color:'#ff2a5a', t0:0.2, dur:2.5, r:1500, spin:0.3, alpha:0.55 }],
  ['crack', { x:W / 2, y:H * 0.85, n:8, len:[600, 1000], color:'#ff2a5a', dark:'#100008', w:24, t0:0.6, dur:2.0, flat:0.25 }],
  ['particles', { area:[0, H * 0.4, W, H], n:320, colors:['#ff2a5a', '#a01aff', '#ff8aa8'], dir:-PI / 2, spread:0.4, speed:[300, 900], size:[4, 10], life:[0.8, 1.4], t0:0.1, stagger:2.0, wave:20 }],
  ['flash', { color:'#ff5a7a', t0:0.8, dur:0.4, alpha:0.45, radial:true }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#ff2a5a', t0:0.8, dur:0.9, r0:60, r1:1300, w:34, flat:0.6 }]
]},
{ id:'駭客程式碼', dur:2.6, layers:[
  vig('#000a04', 0.6, 2.6),
  ['glyphs', { area:[0, -200, W, 0], n:170, kinds:['</>', '{ }', '0x', '01', 'if', '#', ';'], colors:['#5aff8a', '#2acf5a', '#c8ffd8'], dir:PI / 2, spread:0.02, speed:[400, 900], size:[18, 34], spin:0, life:[1.4, 2], t0:0, stagger:1.2, halo:false, upright:true }],
  ['glyphs', { x:W / 2, y:H * 0.5, n:1, kinds:['ACCESS GRANTED'], colors:['#a8ffc0'], speed:[0, 1], size:[70, 70], spin:0, life:[1.2, 1.2], t0:1.0, stagger:0, pop:true, upright:true }],
  ['flash', { color:'#a8ffc0', t0:1.0, dur:0.3, alpha:0.4 }],
  ['streaks', { n:40, colors:['#5aff8a', '#ffffff'], t0:0.9, stagger:0.6, life:0.3, alpha:0.6 }]
]},
{ id:'三道地裂', dur:2.4, shake:[[0.3, 1.2, 18]], layers:[
  vig('#100400', 0.45, 2.4),
  ['slash', { n:3, x:W / 2, y:H * 0.55, r:[900, 900], rot:0.5, rotJ:0.05, color:'#ff7a1a', t0:0.05, gap:0.14, life:0.5, arc:1.6, thick:1.1, flat:0.08 }],
  ['crack', { x:W * 0.3, y:H * 0.75, n:4, len:[500, 800], color:'#ff6a10', dark:'#1a0500', w:22, t0:0.3, dur:1.9, flat:0.3 }],
  ['crack', { x:W * 0.5, y:H * 0.8, n:4, len:[500, 800], color:'#ff6a10', dark:'#1a0500', w:22, t0:0.42, dur:1.8, flat:0.3 }],
  ['crack', { x:W * 0.7, y:H * 0.85, n:4, len:[500, 800], color:'#ff6a10', dark:'#1a0500', w:22, t0:0.54, dur:1.7, flat:0.3 }],
  ['particles', { area:[200, H * 0.7, W - 200, H * 0.9], n:260, colors:['#ffcf40', '#ff7a1a', '#ff3a10'], dir:-PI / 2, spread:1, speed:[400, 1200], size:[4, 9], life:[0.5, 1], t0:0.3, stagger:0.8, gravity:900, trail:0.04 }],
  ['smoke', { area:[0, H * 0.7, W, H * 0.92], n:24, colors:['#3a2418', '#5a3020'], t0:0.35, stagger:0.6, size:[120, 260], speed:[60, 260], alpha:0.45 }]
]},
{ id:'爆炸煙霧2', dur:2.6, shake:[[0.4, 1.0, 28]], layers:[
  vig('#140000', 0.6, 2.6),
  ['smoke', { x:W / 2, y:H * 0.68, n:40, colors:['#1a0a06', '#3a1408', '#2a0a04'], t0:0.4, stagger:0.3, size:[200, 380], speed:[300, 1000], alpha:0.7, rise:-100, flat:0.6 }]
].concat(boom(W / 2, H * 0.68, ['#ff3a10', '#ff8a20', '#ffcf40'], 0.4, 1.5)).concat([
  ['rocks', { x:W / 2, y:H * 0.7, jitter:300, n:24, size:[14, 40], speed:[800, 1600], spread:2.6, t0:0.4, stagger:0.15, light:'#5a2a1a', dark:'#1a0804', hot:'#ff5a10' }]
])},
{ id:'吸入漩渦門', dur:2.8, shake:[[0.3, 2.2, 8]], layers:[
  vig('#05000a', 0.6, 2.8),
  ['vortex', { x:W / 2, y:H * 0.5, n:380, r:1100, colors:['#7a3aff', '#3a1aaa', '#c8a8ff', '#ff5ac8'], t0:0, dur:2.7, spin:4, flat:0.75, inward:true, dot:2 }],
  ['ring', { x:W / 2, y:H * 0.5, color:'#c8a8ff', t0:0.2, dur:2.4, r0:340, r1:300, w:22, flat:0.75 }],
  ['streaks', { n:100, radial:true, colors:['#c8a8ff', '#ffffff'], t0:0.2, stagger:2.2, life:0.4, alpha:0.6 }],
  ['glyphs', { x:W / 2, y:H / 2, jitter:1900, n:24, kinds:['●', '■'], colors:['#888', '#aaa'], speed:[10, 30], size:[16, 30], spin:4, life:[1, 1.4], t0:0.3, stagger:1.5, halo:false }]
]},
{ id:'數位數字飛舞', dur:2.6, layers:[
  vig('#14000a', 0.5, 2.6),
  ['glyphs', { x:W / 2, y:H * 0.55, n:120, kinds:['0', '1', '7', '9', '3', 'F', 'A', '%'], colors:['#ff3a5a', '#5af0ff', '#ffffff'], dir:0, spread:6.28, speed:[300, 1000], size:[26, 56], spin:2, life:[0.8, 1.4], t0:0.1, stagger:1.6, pop:true }],
  ['streaks', { n:60, colors:['#ff3a5a', '#5af0ff'], t0:0.1, stagger:2.0, life:0.35, alpha:0.7 }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#ff3a5a', t0:0.2, dur:0.8, r0:40, r1:1200, w:24, flat:0.5 }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#5af0ff', t0:0.9, dur:0.8, r0:40, r1:1200, w:24, flat:0.5 }],
  ['flash', { color:'#ff8aa8', t0:0.9, dur:0.3, alpha:0.35 }]
]},
{ id:'救救昏倒夥', dur:2.6, layers:[
  ['flash', { color:'#c8ffd8', t0:0, dur:2.5, alpha:0.15, radial:true }],
  ['circle', { x:W / 2, y:H * 0.82, r:620, color:'#5aff9a', t0:0, dur:2.5, flat:0.3, spin:0.6, sides:4, runes:['+', '♥'] }],
  ['glyphs', { area:[0, H * 0.7, W, H], n:50, kinds:['+'], colors:['#5aff9a', '#ffffff', '#ff8aa8'], dir:-PI / 2, spread:0.3, speed:[200, 450], size:[34, 64], spin:0, life:[1.2, 1.8], t0:0.1, stagger:1.6, upright:true }],
  ['beam', { x:W / 2, top:-60, bot:H, w:360, color:'#a8ffc8', t0:0.4, dur:1.8, alpha:0.55 }],
  sparkle(['#e8ffe8', '#ffffff'], 0.3, 2.0, 110)
]},
{ id:'水龍攻擊', dur:2.6, shake:[[1.1, 0.8, 14]], layers:[
  vig('#000a18', 0.5, 2.6),
  ['serpent', { x0:-200, x1:W + 200, y0:H * 0.25, y1:H * 0.7, amp:200, freq:8, w:90, len:0.55, color:'#3ab0ff', color2:'#e0f8ff', t0:0.0, dur:1.6, eyes:'#ffe066' }],
  ['wave', { y:H * 0.98, h:380, amp:70, color:'#3ab0ff', color2:'#0a3a8a', t0:0.7, dur:1.8, alpha:0.75 }],
  ['particles', { area:[0, H * 0.55, W, H * 0.85], n:300, colors:['#e0f8ff', '#7fd0ff', '#ffffff'], dir:-PI / 2, spread:1.2, speed:[400, 1200], size:[3, 9], life:[0.6, 1.1], t0:0.8, stagger:1.3, gravity:1400 }],
  ['glyphs', { x:W / 2, y:H * 0.7, jitter:1500, n:30, kinds:['bubble'], colors:['#bff4ff', '#7fd0ff'], speed:[80, 260], size:[12, 30], t0:0.9, stagger:1.4, halo:false }]
]},
{ id:'泡好一杯茶', dur:2.8, layers:[
  ['flash', { color:'#fff0c8', t0:0, dur:2.7, alpha:0.15, radial:true }],
  ['smoke', { area:[W * 0.2, H * 0.7, W * 0.8, H * 0.95], n:30, colors:['#ffffff', '#f0f8e8'], add:true, t0:0, stagger:1.6, size:[100, 200], speed:[20, 80], alpha:0.25, rise:-260 }],
  ['glyphs', { area:[0, -80, W, 0], n:50, kinds:['leaf'], colors:['#8ac85a', '#b8e07a', '#6aa84a'], dir:PI / 2, spread:0.5, speed:[150, 300], size:[22, 40], spin:3, life:[2, 2.6], t0:0, stagger:1.2, sway:70, halo:false }],
  ['glyphs', { area:[0, 0, W, H], n:24, kinds:['♥', '♪'], colors:['#ffb0c8', '#ffd890'], speed:[30, 90], size:[30, 50], spin:0.5, life:[1, 1.6], t0:0.5, stagger:1.8, pop:true }],
  sparkle(['#fff6d0', '#ffffff'], 0.2, 2.2, 100)
]},
{ id:'聚氣', dur:2.4, layers:[
  vig('#000814', 0.5, 2.4),
  ['vortex', { x:W / 2, y:H * 0.55, n:260, r:1000, colors:['#8ad0ff', '#ffffff', '#ffe08a'], t0:0, dur:1.6, spin:2, flat:0.6, inward:true }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#8ad0ff', t0:0.1, dur:0.7, r0:1100, r1:40, w:24, flat:0.6 }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#8ad0ff', t0:0.6, dur:0.7, r0:1100, r1:40, w:24, flat:0.6 }],
  ['flash', { color:'#d8f0ff', t0:1.35, dur:0.4, alpha:0.55, radial:true, y:H * 0.55 }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#ffe08a', t0:1.4, dur:0.8, r0:40, r1:1300, w:34, flat:0.6 }],
  ['particles', { x:W / 2, y:H * 0.55, n:200, colors:['#ffe08a', '#8ad0ff', '#ffffff'], speed:[400, 1500], size:[3, 8], life:[0.4, 0.9], t0:1.4, stagger:0.1, trail:0.05 }]
]},
{ id:'璀璨聖光', dur:2.6, layers:[
  ['flash', { color:'#fff6d8', t0:0, dur:2.5, alpha:0.2, radial:true }],
  ['rays', { x:W / 2, y:H * 0.45, n:28, color:'#ffe9a0', t0:0, dur:2.5, r:1500, spin:0.15, alpha:0.6 }],
  ['ring', { x:W / 2, y:H * 0.45, color:'#fff2c0', t0:0.4, dur:1.0, r0:40, r1:1300, w:30, flat:0.8 }],
  ['glyphs', { x:W / 2, y:H * 0.45, jitter:1500, n:40, kinds:['star'], colors:['#fff6d0', '#ffffff', '#ffe08a'], speed:[20, 80], size:[24, 54], spin:1, life:[0.7, 1.2], t0:0.3, stagger:1.8, pop:true }],
  sparkle(['#fff6d0', '#ffffff'], 0.2, 2.0, 140)
]},
{ id:'烈焰爆發', dur:2.4, shake:[[0.35, 0.9, 24]], layers:[
  vig('#1a0400', 0.5, 2.4)
].concat(boom(W / 2, H * 0.6, ['#ff7a1a', '#ff3a10', '#ffcf40'], 0.3, 1.6)).concat([
  ['particles', { area:[0, H * 0.85, W, H + 20], n:260, colors:['#ffcf40', '#ff7a1a', '#ff4a10'], dir:-PI / 2, spread:0.3, speed:[500, 1300], size:[6, 14], life:[0.6, 1.2], t0:0.3, stagger:1.4, wave:30, grow:0.4 }]
])},
{ id:'冰封末日', dur:2.6, shake:[[0.6, 0.8, 14]], layers:[
  vig('#001020', 0.55, 2.6),
  ['flash', { color:'#d8f4ff', t0:0, dur:2.5, alpha:0.18, radial:true }],
  ['spikes', { n:18, h:[220, 520], c1:'#ffffff', c2:'#5ab4ff', edge:'#d8f4ff', t0:0.4, stagger:0.4, life:1.9 }],
  ['glyphs', { area:[0, -100, W, 0], n:70, kinds:['diamond'], colors:['#e8f8ff', '#a8dcff', '#ffffff'], dir:PI / 2 + 0.2, spread:0.2, speed:[900, 1500], size:[18, 40], spin:4, life:[0.8, 1.2], t0:0, stagger:1.6, halo:true }],
  ['particles', { area:[0, 0, W, H], n:200, colors:['#ffffff', '#d8f4ff'], dir:PI / 2, spread:0.6, speed:[60, 200], size:[3, 7], life:[1, 2], t0:0, stagger:1.6 }],
  ['ring', { x:W / 2, y:H * 0.88, color:'#a8dcff', t0:0.45, dur:1.0, r0:40, r1:1400, w:30, flat:0.25 }]
]},
{ id:'怒雷狂襲', dur:2.4, shake:[[0.1, 1.8, 18]], layers:[
  vig('#0a0418', 0.65, 2.4),
  ['bolt', { n:14, xr:[100, W - 100], color:'#b48cff', t0:0.05, stagger:1.6, life:0.3, thick:1.3 }],
  ['bolt', { n:3, xs:[W * 0.5, W * 0.48, W * 0.52], ty:H * 0.8, color:'#ffffff', t0:1.2, gap:0.06, life:0.45, thick:2 }],
  ['flash', { color:'#e0d0ff', t0:0.1, dur:0.15, alpha:0.4 }], ['flash', { color:'#e0d0ff', t0:0.7, dur:0.15, alpha:0.4 }], ['flash', { color:'#ffffff', t0:1.22, dur:0.35, alpha:0.6 }],
  ['ring', { x:W / 2, y:H * 0.8, color:'#b48cff', t0:1.22, dur:0.8, r0:40, r1:1300, w:30, flat:0.35 }],
  ['particles', { area:[100, H * 0.6, W - 100, H * 0.85], n:220, colors:['#ffffff', '#b48cff', '#7aa0ff'], dir:-PI / 2, spread:2.4, speed:[200, 1000], gravity:700, size:[2, 6], life:[0.3, 0.7], t0:0.1, stagger:1.8, trail:0.03 }]
]},
{ id:'審判光束', dur:2.6, shake:[[0.5, 1.4, 12]], layers:[
  vig('#100c00', 0.45, 2.6),
  ['circle', { x:W / 2, y:H * 0.12, r:700, color:'#ffe08a', t0:0, dur:2.5, flat:0.25, spin:0.5, sides:8 }],
  ['beam', { x:W * 0.2, w:150, color:'#ffe9a0', t0:0.4, dur:1.0, grow:true }], ['beam', { x:W * 0.4, w:150, color:'#ffe9a0', t0:0.55, dur:1.0, grow:true }], ['beam', { x:W * 0.6, w:150, color:'#ffe9a0', t0:0.7, dur:1.0, grow:true }], ['beam', { x:W * 0.8, w:150, color:'#ffe9a0', t0:0.85, dur:1.0, grow:true }],
  ['beam', { x:W * 0.5, w:380, color:'#fff6d8', t0:1.3, dur:1.1, grow:true }],
  ['flash', { color:'#fff2c0', t0:1.3, dur:0.4, alpha:0.55 }],
  ['ring', { x:W / 2, y:H * 0.85, color:'#ffe08a', t0:1.35, dur:0.9, r0:60, r1:1300, w:30, flat:0.3 }],
  sparkle(['#fff6d0', '#ffffff'], 0.4, 2.0, 120)
]}
];
root.LXFS_RECIPES = (root.LXFS_RECIPES || []).concat(R2);
})(typeof window !== 'undefined' ? window : this);
(function(root){
var W = 1920, H = 1080, PI = Math.PI;
function boom(x, y, cols, t0, k){
  k = k || 1;
  return [
    ['flash', { color:cols[0], t0:t0, dur:0.4, alpha:0.55, radial:true, x:x, y:y }],
    ['ring', { x:x, y:y, color:cols[1] || cols[0], t0:t0, dur:0.8, r0:40, r1:900 * k, w:28 * k, flat:0.5 }],
    ['particles', { x:x, y:y, n:Math.round(180 * k), colors:cols.concat(['#ffffff']), speed:[300 * k, 1500 * k], size:[3, 9], life:[0.4, 1.0], t0:t0, stagger:0.12, gravity:400, trail:0.04 }],
    ['smoke', { x:x, y:y, n:16, colors:cols, add:true, t0:t0 + 0.02, size:[120 * k, 280 * k], speed:[150, 600], alpha:0.35 }]
  ];
}
function vig(c, a, d){ return ['vignette', { color:c, alpha:a || 0.5, dur:d || 2.4 }]; }
function sparkle(cols, t0, d, n){ return ['particles', { area:[0, 0, W, H], n:n || 90, colors:cols, speed:[10, 60], size:[3, 7], life:[0.5, 1.2], t0:t0 || 0, stagger:d || 1.6, twinkle:true }]; }
function notes(cols, t0, n, k){ return ['glyphs', { area:[-50, H * 0.2, 0, H * 0.9], n:n || 50, kinds:k || ['♪', '♫', '♬', '♩'], colors:cols, dir:0, spread:0.5, speed:[500, 900], size:[36, 70], spin:0.5, life:[1.6, 2.4], t0:t0 || 0, stagger:1.4, sway:90, upright:true }]; }
var R3 = [
{ id:'毀滅禁咒', dur:2.6, shake:[[1.15, 1.0, 26]], layers:[
  vig('#08000e', 0.65, 2.6),
  ['circle', { x:W / 2, y:H * 0.6, r:720, color:'#9a3aff', t0:0, dur:1.4, flat:0.45, spin:2, sides:5, runes:['滅', '禁', '咒', '闇'] }],
  ['vortex', { x:W / 2, y:H * 0.6, n:200, r:900, colors:['#9a3aff', '#3a0a6a', '#ff3aa8'], t0:0, dur:1.3, spin:3, flat:0.45, inward:true }]
].concat(boom(W / 2, H * 0.6, ['#9a3aff', '#ff3aa8', '#5a1aff'], 1.15, 1.6)).concat([
  ['smoke', { x:W / 2, y:H * 0.65, n:30, colors:['#14001e', '#2a0a3a'], t0:1.2, stagger:0.3, size:[200, 360], speed:[300, 900], alpha:0.6 }]
])},
{ id:'流星箭雨', dur:2.6, shake:[[0.5, 1.6, 10]], layers:[
  vig('#000814', 0.5, 2.6),
  ['glyphs', { area:[0, -300, W * 1.1, -50], n:90, kinds:['arrow'], colors:['#cfe8ff', '#ffe08a', '#ffffff'], dir:PI / 2 + 0.2, spread:0.05, align:-PI / 2, speed:[1700, 2300], size:[50, 80], spin:0, life:[0.7, 0.9], t0:0.1, stagger:1.7, halo:true }],
  ['meteor', { n:12, ty:H * 0.8, ang:PI / 2 - 0.2, dist:1300, t0:0.1, stagger:1.7, fly:0.45, size:[16, 26], color:'#bfe0ff', trail:0.9 }],
  ['particles', { area:[100, H * 0.7, W - 100, H * 0.9], n:260, colors:['#ffffff', '#bfe0ff', '#ffe08a'], dir:-PI / 2, spread:2, speed:[200, 700], size:[2, 6], life:[0.3, 0.6], t0:0.5, stagger:1.7, gravity:900 }]
]},
{ id:'最終殿堂', dur:3.0, shake:[[1.4, 0.5, 14]], layers:[
  ['flash', { color:'#fff6d8', t0:0, dur:2.9, alpha:0.2, radial:true }],
  ['circle', { x:W / 2, y:H * 0.85, r:860, color:'#ffe08a', t0:0, dur:2.9, flat:0.25, spin:0.4, sides:8, runes:['聖', '騎', '士', '殿', '堂'] }],
  ['beam', { x:W * 0.1, w:110, color:'#fff2c0', t0:0.2, dur:2.6, grow:true }], ['beam', { x:W * 0.26, w:120, color:'#fff2c0', t0:0.3, dur:2.5, grow:true }], ['beam', { x:W * 0.42, w:130, color:'#fff2c0', t0:0.4, dur:2.4, grow:true }],
  ['beam', { x:W * 0.58, w:130, color:'#fff2c0', t0:0.4, dur:2.4, grow:true }], ['beam', { x:W * 0.74, w:120, color:'#fff2c0', t0:0.3, dur:2.5, grow:true }], ['beam', { x:W * 0.9, w:110, color:'#fff2c0', t0:0.2, dur:2.6, grow:true }],
  ['rays', { x:W / 2, y:H * 0.15, n:24, color:'#ffe08a', t0:0.9, dur:2.0, r:1400, spin:0.2, alpha:0.5 }],
  ['glyphs', { x:W / 2, y:H * 0.42, n:1, kinds:['star5'], colors:['#fff2a0'], speed:[0, 1], size:[150, 150], spin:0.6, life:[1.8, 1.8], t0:1.0, stagger:0, pop:true }],
  ['flash', { color:'#fff6d8', t0:1.4, dur:0.4, alpha:0.5 }],
  sparkle(['#fff6d0', '#ffffff'], 0.3, 2.4, 160)
]},
{ id:'BUG修復', dur:2.8, layers:[
  vig('#000a14', 0.55, 2.8),
  ['glyphs', { area:[0, -200, W, 0], n:130, kinds:['0', '1', '{', '}', ';', '</>'], colors:['#5ac8ff', '#a8e8ff', '#5aff8a'], dir:PI / 2, spread:0.02, speed:[400, 800], size:[22, 36], spin:0, life:[1.6, 2.2], t0:0, stagger:1.2, halo:false, upright:true }],
  ['glyphs', { x:W / 2, y:H * 0.5, jitter:1500, n:14, kinds:['BUG'], colors:['#ff5a5a'], speed:[20, 60], size:[40, 56], spin:0.4, life:[0.8, 1.0], t0:0.2, stagger:0.6, pop:true, upright:true }],
  ['glyphs', { x:W / 2, y:H * 0.5, jitter:1500, n:22, kinds:['✓'], colors:['#5aff8a', '#c8ffd8'], speed:[20, 80], size:[50, 80], spin:0, life:[1.0, 1.4], t0:1.1, stagger:0.8, pop:true, upright:true }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#5aff8a', t0:1.1, dur:0.9, r0:40, r1:1300, w:28, flat:0.5 }],
  ['flash', { color:'#c8ffd8', t0:1.1, dur:0.35, alpha:0.4 }]
]},
{ id:'流浪者之歌', dur:2.8, layers:[
  vig('#0e0418', 0.5, 2.8),
  notes(['#c8a8ff', '#ff9ad8', '#ffffff'], 0, 55),
  ['serpent', { x0:-100, x1:W + 100, y0:H * 0.45, y1:H * 0.55, amp:120, freq:12, w:30, len:0.9, color:'#c8a8ff', color2:'#ffe6ff', t0:0, dur:2.2 }],
  ['serpent', { x0:-100, x1:W + 100, y0:H * 0.62, y1:H * 0.4, amp:90, freq:10, w:22, len:0.8, color:'#ff9ad8', color2:'#ffffff', t0:0.3, dur:2.2 }],
  sparkle(['#f0e0ff', '#ffffff'], 0.2, 2.2, 90)
]},
{ id:'天籟之音', dur:3.0, layers:[
  ['flash', { color:'#e0f4ff', t0:0, dur:2.9, alpha:0.14, radial:true }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#8ad0ff', t0:0.0, dur:1.3, r0:40, r1:1300, w:16, flat:0.6 }], ['ring', { x:W / 2, y:H * 0.55, color:'#ffe08a', t0:0.45, dur:1.3, r0:40, r1:1300, w:16, flat:0.6 }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#8ad0ff', t0:0.9, dur:1.3, r0:40, r1:1300, w:16, flat:0.6 }], ['ring', { x:W / 2, y:H * 0.55, color:'#ffe08a', t0:1.35, dur:1.3, r0:40, r1:1300, w:16, flat:0.6 }],
  ['glyphs', { x:W / 2, y:H * 0.55, n:60, kinds:['♪', '♫', '♬'], colors:['#8ad0ff', '#ffe08a', '#ffffff'], dir:0, spread:6.28, speed:[300, 700], size:[50, 90], spin:0.5, life:[1.4, 2.0], t0:0.1, stagger:2.0, upright:true }],
  ['glyphs', { area:[0, -80, W, 0], n:20, kinds:['feather'], colors:['#ffffff'], dir:PI / 2, spread:0.4, speed:[100, 220], size:[22, 36], spin:1.5, life:[2.2, 2.8], t0:0, stagger:1, sway:70 }],
  sparkle(['#ffffff', '#e0f4ff'], 0.2, 2.4, 100)
]},
{ id:'俠盜飛梭', dur:2.4, layers:[
  vig('#0a0610', 0.5, 2.4),
  ['streaks', { n:90, colors:['#ffd040', '#ffffff', '#c8a8ff'], t0:0, stagger:1.8, life:0.35, alpha:0.7 }],
  ['glyphs', { area:[-200, H * 0.2, -50, H * 0.8], n:40, kinds:['card'], colors:['#d02a4a', '#2a2a6a'], dir:0, spread:0.3, speed:[1400, 2000], size:[40, 60], spin:10, life:[1.0, 1.4], t0:0.05, stagger:1.3, halo:true }],
  ['glyphs', { area:[W * 0.2, H * 0.3, W * 0.8, H * 0.7], n:20, kinds:['💰', '◆'], colors:['#ffd040', '#ffffff'], speed:[50, 150], size:[30, 50], spin:2, life:[0.8, 1.2], t0:0.8, stagger:1.2, pop:true }]
]},
{ id:'真理之門', dur:3.0, shake:[[1.1, 0.6, 12]], layers:[
  vig('#0a0800', 0.6, 3.0),
  ['circle', { x:W / 2, y:H * 0.5, r:470, color:'#ffd27a', t0:0, dur:2.9, flat:1, spin:0.5, sides:7, runes:['真', '理', '門', '鍊', '金', '等', '價'] }],
  ['beam', { x:W * 0.5 - 300, top:-60, bot:H + 60, w:120, color:'#ffd27a', t0:0.3, dur:2.5, grow:true }], ['beam', { x:W * 0.5 + 300, top:-60, bot:H + 60, w:120, color:'#ffd27a', t0:0.3, dur:2.5, grow:true }],
  ['beam', { x:W * 0.5, top:-60, bot:H + 60, w:520, color:'#fff2c0', t0:1.1, dur:1.6, alpha:0.75 }],
  ['rays', { x:W / 2, y:H * 0.5, n:30, color:'#ffe08a', t0:1.1, dur:1.8, r:1400, spin:0.3, alpha:0.5 }],
  ['flash', { color:'#fff2c0', t0:1.1, dur:0.4, alpha:0.55 }],
  ['glyphs', { x:W / 2, y:H * 0.5, n:60, kinds:['◆', '●', '▲'], colors:['#ffd27a', '#ffffff'], dir:0, spread:6.28, speed:[200, 700], size:[10, 24], spin:3, life:[0.8, 1.4], t0:1.1, stagger:0.6 }]
]},
{ id:'逆轉神技', dur:2.8, layers:[
  vig('#000a14', 0.55, 2.8),
  ['circle', { x:W / 2, y:H * 0.55, r:620, color:'#8ad0ff', t0:0, dur:1.4, flat:0.5, spin:1.6, sides:8, runes:['計', '謀', '策', '略'] }],
  ['circle', { x:W / 2, y:H * 0.55, r:620, color:'#ffe08a', t0:1.2, dur:1.5, flat:0.5, spin:-2.4, sides:8, runes:['逆', '轉', '神', '計'] }],
  ['vortex', { x:W / 2, y:H * 0.55, n:220, r:800, colors:['#8ad0ff', '#ffffff'], t0:0, dur:1.3, spin:3, flat:0.5 }],
  ['vortex', { x:W / 2, y:H * 0.55, n:220, r:800, colors:['#ffe08a', '#ffffff'], t0:1.2, dur:1.5, spin:-4, flat:0.5 }],
  ['flash', { color:'#ffffff', t0:1.2, dur:0.3, alpha:0.55 }]
]},
{ id:'鮮血契約', dur:2.8, layers:[
  vig('#140004', 0.7, 2.8),
  ['circle', { x:W / 2, y:H * 0.8, r:700, color:'#ff1a3a', t0:0, dur:2.7, flat:0.3, spin:0.7, sides:5, runes:['血', '契', '約', '魂'] }],
  ['glyphs', { area:[0, -100, W, 0], n:60, kinds:['●'], colors:['#c00a2a', '#ff2a4a'], dir:PI / 2, spread:0.05, speed:[600, 1100], size:[10, 20], spin:0, life:[1, 1.5], t0:0.1, stagger:2.0, halo:true }],
  ['particles', { area:[0, H * 0.5, W, H], n:300, colors:['#ff1a3a', '#a0001a', '#ff8a9a'], dir:-PI / 2, spread:0.5, speed:[200, 700], size:[4, 10], life:[0.8, 1.4], t0:0.2, stagger:2.0, wave:30 }],
  ['flash', { color:'#ff3a5a', t0:1.2, dur:0.4, alpha:0.45, radial:true }],
  ['ring', { x:W / 2, y:H * 0.8, color:'#ff1a3a', t0:1.2, dur:0.9, r0:60, r1:1300, w:30, flat:0.3 }]
]},
{ id:'神鬼盡滅', dur:2.4, shake:[[0.95, 0.5, 26]], layers:[
  vig('#0a0004', 0.6, 2.4),
  ['glyphs', { area:[0, -100, W, 0], n:40, kinds:['petal'], colors:['#ffc1de', '#ffffff'], dir:PI / 2, spread:0.8, speed:[150, 300], size:[20, 34], spin:4, life:[2, 2.4], t0:0, stagger:0.8, sway:60, flipX:true, halo:false }],
  ['slash', { n:1, x:W / 2, y:H * 3.0, r:[2600, 2600], rot:-PI / 2, rotJ:0, color:'#ff3a3a', t0:0.7, life:0.7, arc:0.9, thick:2.6, flat:1 }],
  ['streaks', { n:40, colors:['#ffffff', '#ff8a8a'], t0:0.7, stagger:0.4, life:0.3, alpha:0.8 }],
  ['flash', { color:'#ffd0d0', t0:0.95, dur:0.4, alpha:0.6 }],
  ['particles', { area:[0, H * 0.42, W, H * 0.58], n:240, colors:['#ff5a5a', '#ffffff', '#ffc1de'], dir:-PI / 2, spread:3, speed:[200, 900], size:[3, 8], life:[0.5, 1], t0:0.95, stagger:0.3, gravity:500, trail:0.04 }]
]},
{ id:'神樹恩澤', dur:2.8, layers:[
  ['flash', { color:'#c8ffb0', t0:0, dur:2.7, alpha:0.16, radial:true, y:H * 0.3 }],
  ['rays', { x:W / 2, y:-80, n:16, color:'#b8ff8a', t0:0, dur:2.7, r:1500, spin:0.06, alpha:0.45 }],
  ['glyphs', { area:[0, -100, W, 0], n:70, kinds:['leaf'], colors:['#7ae05a', '#b8ff8a', '#5ac04a'], dir:PI / 2, spread:0.5, speed:[150, 320], size:[24, 44], spin:3, life:[2.2, 2.8], t0:0, stagger:1.0, sway:80, flipX:true, halo:true }],
  ['particles', { area:[0, H * 0.6, W, H], n:200, colors:['#e8ffd0', '#b8ff8a', '#ffffff'], dir:-PI / 2, spread:0.4, speed:[100, 300], size:[4, 9], life:[1.2, 2], t0:0.3, stagger:2.0, wave:30 }],
  sparkle(['#f0ffe0', '#ffffff'], 0.3, 2.2, 100)
]},
{ id:'時間壓縮', dur:2.6, layers:[
  vig('#0a0a00', 0.55, 2.6),
  ['circle', { x:W / 2, y:H / 2, r:480, color:'#ffd27a', t0:0, dur:2.5, flat:1, spin:3, sides:12, runes:['Ⅻ', 'Ⅲ', 'Ⅵ', 'Ⅸ'] }],
  ['ring', { x:W / 2, y:H / 2, color:'#ffd27a', t0:0.2, dur:0.6, r0:1200, r1:80, w:20, flat:1 }], ['ring', { x:W / 2, y:H / 2, color:'#ffd27a', t0:0.6, dur:0.6, r0:1200, r1:80, w:20, flat:1 }], ['ring', { x:W / 2, y:H / 2, color:'#ffd27a', t0:1.0, dur:0.6, r0:1200, r1:80, w:20, flat:1 }],
  ['streaks', { n:120, radial:true, colors:['#ffe08a', '#ffffff'], t0:0, stagger:1.8, life:0.35, alpha:0.7 }],
  ['flash', { color:'#fff2c0', t0:1.55, dur:0.4, alpha:0.55, radial:true }],
  ['particles', { x:W / 2, y:H / 2, n:200, colors:['#ffe08a', '#ffffff'], speed:[400, 1400], size:[3, 8], life:[0.4, 0.9], t0:1.55, stagger:0.1, trail:0.05 }]
]},
{ id:'元素智慧1', dur:2.8, layers:[
  vig('#06061a', 0.5, 2.8),
  ['circle', { x:W / 2, y:H * 0.55, r:560, color:'#c8d8ff', t0:0, dur:2.7, flat:0.5, spin:0.6, sides:4, runes:['火', '水', '風', '地'] }],
  ['orbs', { x:W / 2, y:H * 0.55, colors:['#ff5a2a', '#3aa8ff', '#5aff8a', '#ffd040'], r:420, size:70, t0:0.1, dur:2.6, spin:2.4, flat:0.5, collapse:true }],
  ['flash', { color:'#ffffff', t0:2.0, dur:0.4, alpha:0.55, radial:true, y:H * 0.55 }],
  ['particles', { x:W / 2, y:H * 0.55, n:220, colors:['#ff5a2a', '#3aa8ff', '#5aff8a', '#ffd040', '#ffffff'], speed:[400, 1400], size:[3, 8], life:[0.4, 0.8], t0:2.0, stagger:0.1, trail:0.05 }]
]},
{ id:'泡泡升起', dur:3.0, layers:[
  ['flash', { color:'#ffe6f8', t0:0, dur:2.9, alpha:0.14, radial:true }],
  ['glyphs', { area:[-50, H, W + 50, H + 100], n:80, kinds:['bubble'], colors:['#ffc8e8', '#c8e8ff', '#e8d8ff', '#fff0b0'], dir:-PI / 2, spread:0.3, speed:[250, 500], size:[24, 64], spin:0, life:[2.2, 2.8], t0:0, stagger:1.0, sway:60, halo:false }],
  ['glyphs', { area:[0, 0, W, H], n:30, kinds:['star5', '☾'], colors:['#fff0a0', '#ffffff'], speed:[10, 40], size:[24, 44], spin:0.6, life:[1, 1.6], t0:0.3, stagger:2.2, pop:true }],
  sparkle(['#ffffff', '#ffe6f8'], 0.2, 2.4, 100)
]},
{ id:'萬物創生', dur:2.8, layers:[
  vig('#0a0610', 0.4, 2.8),
  ['slash', { n:6, color:'#ff5a8a', t0:0.0, gap:0.12, life:0.6, r:[400, 700], arc:2.0, thick:1.4 }],
  ['slash', { n:6, color:'#5ad8ff', t0:0.06, gap:0.12, life:0.6, r:[400, 700], arc:2.0, thick:1.4 }],
  ['slash', { n:6, color:'#ffe05a', t0:0.12, gap:0.12, life:0.6, r:[400, 700], arc:2.0, thick:1.4 }],
  ['particles', { x:W / 2, y:H * 0.5, n:300, colors:['#ff5a8a', '#5ad8ff', '#ffe05a', '#7aff8a', '#c87aff'], speed:[300, 1300], size:[6, 14], life:[0.6, 1.2], t0:0.9, stagger:0.3, gravity:300, drag:1.2 }],
  ['glyphs', { x:W / 2, y:H * 0.5, jitter:1400, n:30, kinds:['star5', 'heart', 'leaf', 'petal'], colors:['#ff5a8a', '#5ad8ff', '#ffe05a', '#7aff8a'], speed:[30, 120], size:[30, 56], spin:1.5, life:[1, 1.6], t0:1.0, stagger:1.4, pop:true }],
  ['flash', { color:'#ffffff', t0:0.9, dur:0.3, alpha:0.45 }]
]},
{ id:'極速閃燃', dur:2.2, shake:[[0.35, 0.6, 14]], layers:[
  vig('#140400', 0.45, 2.2),
  ['streaks', { n:140, colors:['#ffcf40', '#ff7a1a', '#ffffff'], t0:0, stagger:1.2, life:0.3, alpha:0.85 }],
  ['beam', { x:0, top:H * 0.62, bot:W * 1.1 + H * 0.5, w:120, color:'#ff7a1a', t0:0.3, dur:1.3, ang:-PI / 2, grow:true }],
  ['particles', { area:[0, H * 0.55, W, H * 0.7], n:260, colors:['#ffcf40', '#ff7a1a', '#ff3a10'], dir:-PI / 2, spread:1, speed:[200, 900], size:[5, 12], life:[0.5, 1.0], t0:0.35, stagger:1.0, grow:0.4 }],
  ['flash', { color:'#ffd27a', t0:0.35, dur:0.3, alpha:0.45 }]
]},
{ id:'最後之盾', dur:2.8, shake:[[0.4, 0.3, 10]], layers:[
  ['flash', { color:'#d8f0ff', t0:0, dur:2.7, alpha:0.12, radial:true }],
  ['hexdome', { x:W / 2, y:H * 0.98, r:900, color:'#7ad0ff', t0:0.1, dur:2.6 }],
  ['glyphs', { x:W / 2, y:H * 0.45, n:1, kinds:['🛡'], colors:['#bfe8ff'], speed:[0, 1], size:[110, 110], spin:0, life:[1.6, 1.6], t0:0.3, stagger:0, pop:true, upright:true }],
  ['ring', { x:W / 2, y:H * 0.9, color:'#bfe8ff', t0:0.35, dur:0.9, r0:60, r1:1300, w:30, flat:0.3 }],
  sparkle(['#ffffff', '#bfe8ff'], 0.3, 2.2, 90)
]},
{ id:'舞動音符', dur:2.8, layers:[
  ['flash', { color:'#10061a', t0:0, dur:2.7, alpha:0.35, dark:true }],
  ['beam', { x:W * 0.25, top:-60, bot:H, w:260, color:'#ff5ac8', t0:0, dur:2.6, ang:-0.3, alpha:0.55 }], ['beam', { x:W * 0.5, top:-60, bot:H, w:260, color:'#5ad8ff', t0:0.15, dur:2.5, alpha:0.55 }], ['beam', { x:W * 0.75, top:-60, bot:H, w:260, color:'#ffe05a', t0:0.3, dur:2.4, ang:0.3, alpha:0.55 }],
  notes(['#ff5ac8', '#5ad8ff', '#ffe05a', '#ffffff'], 0, 60),
  ['glyphs', { area:[0, 0, W, H], n:40, kinds:['star'], colors:['#ffffff', '#ffe05a'], speed:[20, 80], size:[20, 40], spin:2, life:[0.6, 1.0], t0:0.2, stagger:2.2, pop:true }]
]},
{ id:'正義制裁', dur:2.6, shake:[[1.0, 0.5, 16]], layers:[
  vig('#000014', 0.5, 2.6),
  ['flash', { color:'#ff2a2a', t0:0.0, dur:0.25, alpha:0.3 }], ['flash', { color:'#2a5aff', t0:0.25, dur:0.25, alpha:0.3 }], ['flash', { color:'#ff2a2a', t0:0.5, dur:0.25, alpha:0.3 }], ['flash', { color:'#2a5aff', t0:0.75, dur:0.25, alpha:0.3 }],
  ['glyphs', { x:W / 2, y:H * 0.45, n:1, kinds:['star5'], colors:['#ffd040'], speed:[0, 1], size:[200, 200], spin:0.3, life:[1.6, 1.6], t0:0.2, stagger:0, pop:true }],
  ['rays', { x:W / 2, y:H * 0.45, n:20, color:'#ffd040', t0:0.3, dur:1.8, r:1300, spin:0.3, alpha:0.5 }],
  ['beam', { x:W / 2, w:300, color:'#fff2a0', t0:1.0, dur:1.2, grow:true }]
].concat(boom(W / 2, H * 0.8, ['#ffd040', '#ffffff'], 1.0, 1.2))},
{ id:'星空祝福', dur:3.0, layers:[
  ['flash', { color:'#0a0a30', t0:0, dur:2.9, alpha:0.45, dark:true }],
  ['constellation', { n:12, color:'#a8c8ff', t0:0.1, dur:2.8 }],
  ['glyphs', { area:[0, 0, W, H * 0.8], n:60, kinds:['star', 'star5'], colors:['#ffffff', '#fff0a0', '#a8c8ff'], speed:[5, 30], size:[14, 36], spin:0.5, life:[1.2, 2.0], t0:0, stagger:2.0, pop:true }],
  ['meteor', { n:5, ty:H * 0.6, ang:0.6, dist:1200, t0:0.3, stagger:2.0, fly:0.6, size:[14, 22], color:'#c8d8ff', trail:0.9 }],
  ['particles', { area:[0, H * 0.5, W, H], n:160, colors:['#c8d8ff', '#ffffff', '#ffe08a'], dir:-PI / 2, spread:0.3, speed:[80, 200], size:[3, 7], life:[1.2, 2.0], t0:0.5, stagger:2.0, twinkle:true }]
]},
{ id:'動物大軍', dur:2.6, shake:[[0.2, 2.2, 12]], layers:[
  vig('#0a0800', 0.4, 2.6),
  ['glyphs', { area:[-300, H * 0.55, -60, H * 0.95], n:70, kinds:['paw'], colors:['#8a5a3a', '#c8a070', '#5a3a20'], dir:0, spread:0.1, speed:[1100, 1500], size:[36, 60], spin:0, life:[1.6, 2.0], t0:0, stagger:1.2, upright:true, halo:false }],
  ['smoke', { area:[-100, H * 0.75, W, H * 0.98], n:40, colors:['#a08a6a', '#c8b090', '#8a7458'], t0:0.2, stagger:2.0, size:[120, 260], speed:[100, 400], dir:PI, spread:0.6, alpha:0.45 }],
  ['glyphs', { area:[0, H * 0.2, W, H * 0.6], n:16, kinds:['吼!', '嗷~', '咩'], colors:['#ffe08a', '#ffffff'], speed:[30, 100], size:[44, 70], spin:0.4, life:[0.8, 1.2], t0:0.4, stagger:1.8, pop:true, upright:true }]
]},
{ id:'負荷超載', dur:2.6, shake:[[0.2, 2.2, 14]], layers:[
  vig('#0a0600', 0.5, 2.6),
  ['bolt', { n:12, xr:[200, W - 200], ty:H * 0.75, color:'#ffcf40', t0:0.1, stagger:1.6, life:0.25, thick:0.8 }],
  ['glyphs', { x:W / 2, y:H * 0.5, jitter:1400, n:18, kinds:['⚙'], colors:['#c8c8d0', '#ffcf40'], speed:[20, 60], size:[50, 100], spin:4, life:[1.2, 1.8], t0:0, stagger:1.0, pop:true }],
  ['flash', { color:'#ff5a1a', t0:1.6, dur:0.4, alpha:0.4 }]
].concat(boom(W / 2, H * 0.6, ['#ffcf40', '#ff7a1a', '#ff3a10'], 1.6, 1.4))},
{ id:'四聖降臨', dur:3.0, shake:[[1.3, 0.5, 14]], layers:[
  vig('#06060e', 0.6, 3.0),
  ['circle', { x:W / 2, y:H * 0.6, r:700, color:'#ffffff', t0:0, dur:2.9, flat:0.42, spin:0.6, sides:4, runes:['青', '龍', '白', '虎', '朱', '雀', '玄', '武'] }],
  ['beam', { x:W * 0.15, w:180, color:'#3aff8a', t0:0.3, dur:2.4, grow:true }], ['beam', { x:W * 0.38, w:180, color:'#ffffff', t0:0.45, dur:2.3, grow:true }], ['beam', { x:W * 0.62, w:180, color:'#ff3a3a', t0:0.6, dur:2.2, grow:true }], ['beam', { x:W * 0.85, w:180, color:'#3a8aff', t0:0.75, dur:2.1, grow:true }],
  ['orbs', { x:W / 2, y:H * 0.6, colors:['#3aff8a', '#ffffff', '#ff3a3a', '#3a8aff'], r:560, size:60, t0:0.9, dur:2.0, spin:2, flat:0.42, collapse:true }],
  ['flash', { color:'#ffffff', t0:2.2, dur:0.4, alpha:0.5 }]
]},
{ id:'飛劍', dur:2.6, shake:[[0.6, 1.4, 12]], layers:[
  vig('#14000a', 0.6, 2.6),
  ['glyphs', { area:[0, -250, W, -60], n:36, kinds:['sword'], colors:['#ff3a4a', '#ffb0b8'], dir:PI / 2 + 0.15, spread:0.05, align:PI / 2, speed:[1600, 2000], size:[90, 130], spin:0, life:[0.7, 0.8], t0:0.1, stagger:1.5, halo:true }],
  ['particles', { area:[100, H * 0.7, W - 100, H * 0.9], n:300, colors:['#ff3a4a', '#ffffff', '#ff8a9a'], dir:-PI / 2, spread:2, speed:[200, 900], size:[3, 8], life:[0.4, 0.8], t0:0.5, stagger:1.5, gravity:800, trail:0.03 }],
  ['ring', { x:W / 2, y:H * 0.82, color:'#ff3a4a', t0:1.5, dur:0.8, r0:60, r1:1300, w:30, flat:0.3 }]
]},
{ id:'靈魂收割', dur:2.8, shake:[[1.4, 0.4, 16]], layers:[
  vig('#000a06', 0.65, 2.8),
  ['smoke', { area:[0, H * 0.7, W, H], n:24, colors:['#062a1a', '#0a1a2a'], t0:0, stagger:1, size:[160, 300], speed:[40, 200], alpha:0.6 }],
  ['glyphs', { area:[0, H * 0.6, W, H], n:30, kinds:['👻'], colors:['#a8ffd8'], dir:-PI / 2, spread:0.4, speed:[100, 260], size:[40, 64], spin:0.4, life:[1.4, 1.8], t0:0, stagger:1.2, sway:50, upright:true }],
  ['vortex', { x:W / 2, y:H * 0.4, n:200, r:800, colors:['#5affb0', '#a8ffd8', '#c8a8ff'], t0:0.6, dur:1.0, spin:3, flat:0.6, inward:true }],
  ['slash', { n:1, x:W / 2, y:H * 0.45, r:[900, 900], rot:-0.2, rotJ:0, color:'#5affb0', t0:1.4, life:0.7, arc:2.6, thick:2.2, flat:0.4 }],
  ['flash', { color:'#a8ffd8', t0:1.45, dur:0.35, alpha:0.5 }]
]},
{ id:'神樂舞', dur:3.0, layers:[
  ['flash', { color:'#fff0f0', t0:0, dur:2.9, alpha:0.12, radial:true }],
  ['circle', { x:W / 2, y:H * 0.82, r:640, color:'#ff5a5a', t0:0, dur:2.9, flat:0.3, spin:0.5, sides:5, runes:['神', '樂', '舞', '祓'] }],
  ['serpent', { x0:-100, x1:W + 100, y0:H * 0.35, y1:H * 0.6, amp:150, freq:10, w:26, len:0.7, color:'#ff3a4a', color2:'#ffffff', t0:0, dur:2.3 }],
  ['serpent', { x0:W + 100, x1:-100, y0:H * 0.6, y1:H * 0.35, amp:150, freq:10, w:26, len:0.7, color:'#ffffff', color2:'#ffd0d0', t0:0.3, dur:2.3 }],
  ['glyphs', { area:[0, -100, W, 0], n:60, kinds:['petal'], colors:['#ffc1de', '#ffffff', '#ff8aa8'], dir:PI / 2, spread:0.7, speed:[150, 300], size:[22, 40], spin:4, life:[2.2, 2.8], t0:0, stagger:1.0, sway:70, flipX:true, halo:false }],
  sparkle(['#fff0f0', '#ffffff', '#ffd0a0'], 0.2, 2.4, 110)
]},
{ id:'生氣的布丁奶茶', dur:2.6, shake:[[0.9, 0.6, 18]], layers:[
  vig('#140a00', 0.45, 2.6),
  ['glyphs', { x:W / 2, y:H * 0.5, jitter:1400, n:14, kinds:['💢'], colors:['#ff3a3a'], speed:[10, 40], size:[60, 100], spin:0.5, life:[0.7, 1.0], t0:0.0, stagger:0.8, pop:true }],
  ['meteor', { n:8, ty:H * 0.8, ang:1.1, dist:1300, t0:0.3, gap:0.1, fly:0.45, size:[60, 90], color:'#e8b860', colors:['#ffe08a', '#c88a3a'], trail:0.3 }]
].concat(boom(W / 2, H * 0.78, ['#e8b860', '#c88a3a', '#ffe08a'], 0.9, 1.3)).concat([
  ['glyphs', { x:W / 2, y:H * 0.75, n:60, kinds:['●'], colors:['#2a1a10', '#4a2a1a'], dir:-PI / 2, spread:2.6, speed:[600, 1400], size:[14, 24], spin:0, life:[0.8, 1.2], t0:0.9, stagger:0.2, gravity:1600, halo:false }]
])},
{ id:'真神滷肉飯', dur:2.8, shake:[[1.0, 0.6, 16]], layers:[
  vig('#140800', 0.5, 2.8),
  ['smoke', { area:[W * 0.2, H * 0.6, W * 0.8, H * 0.9], n:26, colors:['#ffffff', '#fff0e0'], add:true, t0:0, stagger:2.2, size:[100, 220], speed:[20, 80], alpha:0.25, rise:-300 }],
  ['meteor', { n:1, tx:W / 2, ty:H * 0.75, ang:PI / 2, dist:900, t0:0.4, fly:0.55, size:[200, 200], color:'#c86a2a', colors:['#e8a050', '#8a4a1a'], trail:0.4 }]
].concat(boom(W / 2, H * 0.78, ['#c86a2a', '#8a4a1a', '#ffd08a'], 0.95, 1.5)).concat([
  ['glyphs', { x:W / 2, y:H * 0.75, n:90, kinds:['●'], colors:['#fff8e8', '#ffffff'], dir:-PI / 2, spread:2.6, speed:[500, 1300], size:[6, 10], spin:0, life:[0.8, 1.2], t0:0.95, stagger:0.2, gravity:1500, halo:false }],
  ['glyphs', { x:W / 2, y:H * 0.75, n:30, kinds:['■'], colors:['#8a4a1a', '#5a2a0a'], dir:-PI / 2, spread:2.4, speed:[500, 1200], size:[16, 28], spin:6, life:[0.8, 1.2], t0:0.95, stagger:0.2, gravity:1500, halo:false }]
])},
{ id:'金黃糕點轟炸', dur:2.8, shake:[[0.5, 1.8, 14]], layers:[
  vig('#140a00', 0.45, 2.8),
  ['meteor', { n:12, ty:H * 0.78, ang:1.2, dist:1400, t0:0.0, stagger:1.6, fly:0.45, size:[50, 80], color:'#ffc040', colors:['#ffe08a', '#e8902a'], trail:0.35, rock:['#ffd890', '#b8701a'] }],
  ['particles', { area:[100, H * 0.65, W - 100, H * 0.85], n:320, colors:['#ffe08a', '#ffc040', '#e8902a', '#ffffff'], dir:-PI / 2, spread:2, speed:[200, 900], size:[4, 10], life:[0.4, 0.9], t0:0.4, stagger:1.8, gravity:800, trail:0.03 }],
  ['smoke', { area:[0, H * 0.7, W, H * 0.9], n:26, colors:['#ffc060', '#ffe0a0'], add:true, t0:0.45, stagger:1.8, size:[100, 220], speed:[60, 300], alpha:0.3 }]
]},
{ id:'千年發酵核爆', dur:3.0, shake:[[0.6, 1.4, 28]], layers:[
  vig('#060e00', 0.55, 3.0),
  ['flash', { color:'#d0ff8a', t0:0.6, dur:0.5, alpha:0.6, radial:true, y:H * 0.75 }],
  ['smoke', { x:W / 2, y:H * 0.85, n:36, colors:['#7a9a2a', '#a8c84a', '#5a7a1a'], t0:0.6, stagger:0.3, size:[200, 380], speed:[300, 1200], alpha:0.6, flat:0.35, rise:-40 }],
  ['smoke', { x:W / 2, y:H * 0.6, n:24, colors:['#9ac83a', '#c8e86a', '#6a8a2a'], t0:0.8, stagger:0.6, size:[160, 300], speed:[40, 200], alpha:0.55, rise:-380 }],
  ['ring', { x:W / 2, y:H * 0.85, color:'#c8ff5a', t0:0.65, dur:1.0, r0:60, r1:1400, w:40, flat:0.25 }],
  ['particles', { x:W / 2, y:H * 0.8, n:240, colors:['#c8ff5a', '#8aff3a', '#ffffff'], speed:[400, 1500], size:[4, 10], life:[0.5, 1.1], t0:0.6, stagger:0.15, gravity:500, trail:0.05 }],
  ['glyphs', { area:[0, H * 0.2, W, H * 0.7], n:20, kinds:['臭', '~'], colors:['#c8ff5a', '#8aff3a'], speed:[30, 100], size:[44, 70], spin:0.6, life:[0.9, 1.3], t0:1.0, stagger:1.6, pop:true }]
]},
{ id:'漩渦', dur:2.8, layers:[
  vig('#000612', 0.7, 2.8),
  ['vortex', { x:W / 2, y:H * 0.6, n:420, r:1100, colors:['#1a5aaa', '#3a8aff', '#0a2a5a', '#a8e0ff'], t0:0, dur:2.7, spin:3, flat:0.42, inward:true, arms:4, dot:2.2 }],
  ['serpent', { x0:W * 0.1, x1:W * 0.4, y0:H * 1.1, y1:H * 0.2, amp:120, freq:8, w:50, len:0.5, color:'#2a6a5a', color2:'#8affd0', t0:0.4, dur:1.6 }],
  ['serpent', { x0:W * 0.9, x1:W * 0.6, y0:H * 1.1, y1:H * 0.2, amp:120, freq:8, w:50, len:0.5, color:'#2a6a5a', color2:'#8affd0', t0:0.6, dur:1.6 }],
  ['glyphs', { x:W / 2, y:H * 0.6, jitter:1600, n:40, kinds:['bubble'], colors:['#bff4ff', '#7fd0ff'], speed:[80, 260], size:[12, 34], t0:0.2, stagger:2.0, halo:false }]
]},
{ id:'雷雨', dur:2.8, shake:[[0.3, 2.2, 14]], layers:[
  ['flash', { color:'#060a14', t0:0, dur:2.7, alpha:0.4, dark:true }],
  ['rain', { n:260, color:'#cfe6ff', t0:0, dur:2.7, alpha:0.55 }],
  ['bolt', { n:18, xr:[100, W - 100], color:'#a8c8ff', t0:0.2, stagger:2.2, life:0.32, thick:1.7 }],
  ['flash', { color:'#e0ecff', t0:0.25, dur:0.15, alpha:0.4 }], ['flash', { color:'#e0ecff', t0:0.95, dur:0.15, alpha:0.4 }], ['flash', { color:'#e0ecff', t0:1.6, dur:0.2, alpha:0.45 }],
  ['particles', { area:[0, H * 0.8, W, H], n:200, colors:['#cfe6ff', '#ffffff'], dir:-PI / 2, spread:1.6, speed:[100, 400], gravity:900, size:[2, 4], life:[0.3, 0.6], t0:0, stagger:2.4 }]
]},
{ id:'永恆藍染詛咒', dur:2.8, layers:[
  vig('#000418', 0.7, 2.8),
  ['smoke', { area:[0, H * 0.3, W, H], n:40, colors:['#0a1a6a', '#1a3aaa', '#0a0a3a'], t0:0, stagger:1.4, size:[180, 360], speed:[100, 400], alpha:0.6 }],
  ['circle', { x:W / 2, y:H * 0.6, r:700, color:'#3a6aff', t0:0.2, dur:2.5, flat:0.45, spin:0.8, sides:7, runes:['藍', '染', '詛', '咒', '憂'] }],
  ['particles', { area:[0, 0, W, H * 0.5], n:200, colors:['#3a6aff', '#8aa8ff', '#1a2a8a'], dir:PI / 2, spread:0.3, speed:[200, 500], size:[5, 11], life:[1, 1.6], t0:0.1, stagger:2.0 }],
  ['flash', { color:'#3a6aff', t0:1.3, dur:0.4, alpha:0.4, radial:true }],
  ['ring', { x:W / 2, y:H * 0.6, color:'#8aa8ff', t0:1.3, dur:0.9, r0:60, r1:1300, w:30, flat:0.45 }]
]},
{ id:'波霸珍珠龍捲風', dur:2.8, shake:[[0.3, 2.2, 8]], layers:[
  vig('#100800', 0.4, 2.8),
  ['tornado', { x:W / 2, n:420, colors:['#e8c89a', '#ffe8c8', '#ffffff'], t0:0, dur:2.7, spin:8, r0:80, r1:600, sway:140, objFrac:0.22, obj:'#2a1610' }],
  ['streaks', { n:60, colors:['#ffe8c8', '#ffffff'], t0:0.1, stagger:2.2, life:0.5, alpha:0.5 }],
  ['glyphs', { x:W / 2, y:H * 0.5, jitter:1500, n:30, kinds:['●'], colors:['#2a1610', '#3a2014'], speed:[600, 1200], dir:0, spread:6.28, size:[16, 26], spin:0, life:[0.8, 1.2], t0:0.5, stagger:2.0, halo:false }]
]},
{ id:'鑽石', dur:2.8, shake:[[1.4, 0.5, 14]], layers:[
  vig('#000a14', 0.6, 2.8),
  ['wave', { y:H * 0.98, h:200, amp:40, color:'#5ad8ff', color2:'#0a3a6a', t0:0, dur:2.7, alpha:0.5 }],
  ['glyphs', { x:W / 2, y:H * 0.5, jitter:1700, n:50, kinds:['diamond'], colors:['#e8fbff', '#8af0ff', '#c8a8ff'], speed:[30, 120], size:[40, 90], spin:1.5, life:[1.3, 1.6], t0:0.1, stagger:0.6, pop:true }],
  ['flash', { color:'#e0fbff', t0:1.4, dur:0.3, alpha:0.55 }],
  ['glyphs', { x:W / 2, y:H * 0.55, n:80, kinds:['diamond'], colors:['#ffffff', '#8af0ff', '#c8a8ff'], dir:0, spread:6.28, speed:[600, 1700], size:[14, 36], spin:9, life:[0.6, 1], t0:1.4, stagger:0.1 }],
  ['ring', { x:W / 2, y:H * 0.55, color:'#8af0ff', t0:1.4, dur:0.8, r0:60, r1:1300, w:30, flat:0.5 }]
]}
];
root.LXFS_RECIPES = (root.LXFS_RECIPES || []).concat(R3);
})(typeof window !== 'undefined' ? window : this);
(function(root){
var W = 1920, H = 1080, PI = Math.PI;
function vig(c, a, d){ return ['vignette', { color:c, alpha:a || 0.5, dur:d || 2.6 }]; }
function boom(x, y, cols, t0, k){
  k = k || 1;
  return [
    ['flash', { color:cols[0], t0:t0, dur:0.4, alpha:0.55, radial:true, x:x, y:y }],
    ['ring', { x:x, y:y, color:cols[1] || cols[0], t0:t0, dur:0.8, r0:40, r1:900 * k, w:28 * k, flat:0.5 }],
    ['particles', { x:x, y:y, n:Math.round(160 * k), colors:cols.concat(['#ffffff']), speed:[300 * k, 1400 * k], size:[3, 9], life:[0.4, 1.0], t0:t0, stagger:0.12, gravity:400, trail:0.04 }]
  ];
}
function sparkle(cols, t0, d, n){ return ['particles', { area:[0, 0, W, H], n:n || 90, colors:cols, speed:[10, 60], size:[3, 7], life:[0.5, 1.2], t0:t0 || 0, stagger:d || 1.6, twinkle:true }]; }
var R4 = [
/* ── 勇士 ── */
{ id:'射日・一箭化月', dur:2.8, shake:[[1.25, 0.6, 22]], layers:[
  vig('#1a0800', 0.5, 2.8),
  ['glow', null],
  ['rays', { x:W * 0.72, y:H * 0.22, n:20, color:'#ffb030', t0:0, dur:1.4, r:1300, spin:0.2, alpha:0.55 }],
  ['orbs', { x:W * 0.72, y:H * 0.22, r:90, colors:['#ff9a2a', '#ffd27a'], size:110, spin:1.2, t0:0, dur:1.3, flat:0.9 }],
  ['glyphs', { x:W * 0.12, y:H * 0.85, n:1, kinds:['arrow'], colors:['#fff2c0'], dir:-0.62, spread:0, speed:[1700, 1700], size:[120, 120], spin:0, life:[0.6, 0.6], t0:0.6, stagger:0, rotFollow:true }],
  ['streaks', { n:30, colors:['#ffe0a0', '#ffffff'], t0:0.6, stagger:0.6, life:0.4, alpha:0.5 }]
].concat(boom(W * 0.72, H * 0.22, ['#ff9a2a', '#ffd27a'], 1.2, 1.2)).concat([
  ['flash', { color:'#d8e4ff', t0:1.7, dur:1.1, alpha:0.35 }],
  ['orbs', { x:W * 0.72, y:H * 0.22, r:10, colors:['#e8f0ff'], size:150, spin:0.3, t0:1.7, dur:1.1, flat:1 }],
  sparkle(['#e8f0ff', '#fff6d0'], 1.6, 1.1, 120)
])},
{ id:'聖火回家', dur:2.8, shake:[[1.0, 0.6, 14]], layers:[
  vig('#140600', 0.5, 2.8),
  ['glyphs', { x:W * 0.15, y:H * 0.3, n:6, kinds:['feather'], colors:['#2a2a2a', '#d8342a'], dir:0.15, spread:0.3, speed:[700, 900], size:[40, 60], spin:2, life:[1.0, 1.2], t0:0, stagger:0.4, halo:false }],
  ['particles', { area:[0, H * 0.75, W, H], n:260, colors:['#ff7a2a', '#ffb347', '#ffd27a'], dir:-PI / 2, spread:0.6, speed:[200, 700], size:[4, 10], life:[0.6, 1.4], t0:0.5, stagger:1.6, trail:0.05 }],
  ['wave', { y:H * 1.02, h:320, amp:60, color:'#ff8a3a', color2:'#8a2a0a', t0:0.7, dur:1.8, alpha:0.65 }]
].concat(boom(W / 2, H * 0.62, ['#ff7a2a', '#ffd27a'], 1.0, 1.1)).concat([
  ['rays', { x:W / 2, y:H * 0.62, n:18, color:'#ffcf6a', t0:1.6, dur:1.1, r:1300, spin:0.15, alpha:0.4 }],
  ['particles', { area:[0, 0, W, H], n:120, colors:['#9be08a', '#d8ffb0'], dir:-PI / 2, spread:0.5, speed:[40, 140], size:[4, 8], life:[0.8, 1.2], t0:1.7, stagger:0.9, twinkle:true }]
])},
{ id:'全部落出擊', dur:2.8, shake:[[0.5, 1.8, 12]], layers:[
  vig('#001420', 0.45, 2.8),
  ['wave', { y:H * 0.98, h:280, amp:70, color:'#4ab8ff', color2:'#0a3a6a', t0:0, dur:2.7, alpha:0.6 }],
  ['slash', { n:6, color:'#9be0ff', t0:0.3, gap:0.16, life:0.45, r:[380, 640], arc:2.2, thick:1.0 }],
  ['glyphs', { area:[0, H * 0.9, W, H], n:18, kinds:['arrow'], colors:['#e0f6ff'], dir:-PI / 2, spread:0.5, speed:[1200, 1700], size:[50, 80], spin:0, life:[0.6, 0.9], t0:0.4, stagger:1.2, halo:false }],
  ['circle', { x:W / 2, y:H * 0.62, r:520, color:'#4ab8ff', t0:0.2, dur:2.4, flat:0.4, spin:0.6, sides:12 }]
].concat(boom(W / 2, H * 0.55, ['#4ab8ff', '#e0f6ff'], 1.6, 1.1))},
{ id:'福球高飛', dur:2.8, shake:[[1.3, 0.5, 18]], layers:[
  vig('#0a1000', 0.4, 2.8),
  ['beam', { x:W / 2, top:H * 0.2, bot:H, w:26, color:'#e8d8a0', t0:0.1, dur:1.6, grow:true }],
  ['orbs', { x:W / 2, y:H * 0.22, r:30, colors:['#ffe07a', '#ffb030', '#fff6d0'], size:80, spin:3, t0:0.1, dur:1.3, flat:1 }],
  ['streaks', { n:40, colors:['#c8ffb0', '#ffffff'], t0:0.2, stagger:1.0, life:0.4, alpha:0.45 }]
].concat(boom(W / 2, H * 0.22, ['#ffe07a', '#ffb030'], 1.25, 1.3)).concat([
  ['glyphs', { x:W / 2, y:H * 0.22, n:60, kinds:['star5'], colors:['#ffe07a', '#fff6d0', '#9be08a'], dir:PI / 2, spread:2.6, speed:[200, 700], size:[18, 36], spin:3, life:[1.0, 1.4], t0:1.3, stagger:0.3, gravity:300 }],
  sparkle(['#fff6d0', '#ffe07a'], 1.4, 1.2, 100)
])},
{ id:'鬼湖婚約', dur:3.0, layers:[
  vig('#0a0618', 0.55, 3.0),
  ['smoke', { area:[0, H * 0.4, W, H], n:36, colors:['#c8d8ff', '#e8e8ff', '#a8b8e8'], t0:0, stagger:1.4, size:[200, 380], speed:[60, 200], alpha:0.45 }],
  ['wave', { y:H * 0.96, h:220, amp:30, color:'#6a8aff', color2:'#1a2a6a', t0:0, dur:2.9, alpha:0.55 }],
  ['serpent', { x0:W * 0.2, x1:W * 0.8, y0:H * 1.1, y1:H * 0.2, amp:160, freq:8, w:46, len:0.5, color:'#c8a060', color2:'#fff0c8', t0:0.3, dur:1.8, eyes:'#ffe066' }],
  ['glyphs', { area:[0, -100, W, 0], n:50, kinds:['petal'], colors:['#ffffff', '#ffe8f4', '#ffd0e8'], dir:PI / 2, spread:0.6, speed:[120, 260], size:[22, 40], spin:1.5, life:[1.6, 2.2], t0:0.4, stagger:1.6, halo:false }],
  ['glyphs', { x:W / 2, y:H * 0.55, n:40, kinds:['diamond'], colors:['#ff6a6a', '#ffd04a', '#4ad0ff', '#9a6aff', '#5ae08a'], dir:0, spread:6.28, speed:[300, 900], size:[12, 24], spin:4, life:[0.8, 1.2], t0:1.7, stagger:0.2 }],
  ['ring', { x:W / 2, y:H * 0.6, color:'#ffd0e8', t0:1.7, dur:1.0, r0:60, r1:1200, w:26, flat:0.4 }],
  ['flash', { color:'#ffe8f4', t0:1.7, dur:0.4, alpha:0.4 }]
]},
{ id:'飛魚神之約', dur:2.8, shake:[[0.8, 1.2, 10]], layers:[
  vig('#000814', 0.55, 2.8),
  ['wave', { y:H * 0.92, h:340, amp:80, color:'#2a7aff', color2:'#001a4a', t0:0, dur:2.7, alpha:0.65 }],
  ['glyphs', { area:[0, H * 0.85, W, H], n:70, kinds:['leaf'], colors:['#1a1a2a', '#c8d8e8', '#3a4a6a'], dir:-PI / 2 + 0.4, spread:0.9, speed:[700, 1300], size:[24, 44], spin:0.5, life:[0.8, 1.2], t0:0.2, stagger:1.4, gravity:900, halo:false }],
  ['particles', { area:[0, H * 0.8, W, H], n:220, colors:['#bff4ff', '#ffffff', '#7fd0ff'], dir:-PI / 2, spread:1.2, speed:[200, 800], gravity:900, size:[3, 7], life:[0.5, 1.0], t0:0.2, stagger:1.6 }],
  ['orbs', { x:W / 2, y:H * 0.3, r:60, colors:['#1a1a2a', '#e8f0ff'], size:120, spin:1.4, t0:1.2, dur:1.5, flat:0.6 }],
  ['rays', { x:W / 2, y:H * 0.3, n:16, color:'#bff4ff', t0:1.4, dur:1.3, r:1300, spin:0.1, alpha:0.4 }],
  ['ring', { x:W / 2, y:H * 0.3, color:'#bff4ff', t0:1.4, dur:0.9, r0:60, r1:1300, w:26, flat:0.5 }]
]},
/* ── 傳說試煉 BOSS ── */
{ id:'雙日同天', dur:2.6, shake:[[0.8, 1.4, 12]], layers:[
  vig('#200800', 0.45, 2.6),
  ['flash', { color:'#ff7a1a', t0:0, dur:2.5, alpha:0.25 }],
  ['orbs', { x:W / 2, y:H * 0.25, r:300, colors:['#ff9a2a', '#ffd27a'], size:150, spin:1.0, t0:0, dur:2.5, flat:0.35 }],
  ['rays', { x:W / 2, y:H * 0.25, n:24, color:'#ffb030', t0:0.2, dur:2.2, r:1600, spin:0.25, alpha:0.5 }],
  ['particles', { area:[0, 0, W, H], n:220, colors:['#ff7a2a', '#ffb347'], dir:PI / 2, spread:0.4, speed:[200, 500], size:[4, 9], life:[0.8, 1.4], t0:0.6, stagger:1.6, trail:0.05 }],
  ['flash', { color:'#fff0c0', t0:1.4, dur:0.4, alpha:0.5 }]
]},
{ id:'滔天大洪水', dur:2.6, shake:[[0.6, 1.6, 14]], layers:[
  vig('#000a14', 0.5, 2.6),
  ['rain', { n:220, color:'#bfe0ff', t0:0, dur:2.5, alpha:0.45 }],
  ['serpent', { x0:W * 1.1, x1:-W * 0.1, y0:H * 0.7, y1:H * 0.5, amp:140, freq:9, w:70, len:0.55, color:'#3a6a4a', color2:'#9ad8a8', t0:0.1, dur:1.8, eyes:'#ffdd44' }],
  ['wave', { y:H * 0.88, h:520, amp:110, color:'#2a6aaa', color2:'#04203a', t0:0.4, dur:2.1, alpha:0.75 }],
  ['particles', { area:[0, H * 0.6, W, H], n:200, colors:['#bfe0ff', '#ffffff'], dir:-PI / 2, spread:1.4, speed:[200, 700], gravity:900, size:[3, 7], life:[0.5, 1.0], t0:0.6, stagger:1.6 }]
]},
{ id:'巨人夜襲', dur:2.6, shake:[[0.5, 0.3, 16], [1.1, 0.3, 18], [1.7, 0.3, 20]], layers:[
  vig('#05000a', 0.65, 2.6),
  ['smoke', { area:[0, H * 0.3, W, H], n:30, colors:['#2a0a3a', '#1a0a2a', '#3a1a4a'], t0:0, stagger:1.2, size:[200, 380], speed:[80, 300], alpha:0.55 }],
  ['glyphs', { area:[W * 0.1, H * 0.85, W * 0.9, H * 0.95], n:3, kinds:['paw'], colors:['#6a3aaa'], dir:0, spread:0, speed:[0, 0], size:[160, 200], spin:0, life:[1.6, 2.0], t0:0.5, stagger:1.2, pop:true }],
  ['slash', { n:4, color:'#b87aff', t0:0.5, gap:0.4, life:0.45, r:[420, 700], arc:2.2, thick:1.2 }],
  ['flash', { color:'#3a1a5a', t0:1.6, dur:0.6, alpha:0.4, radial:true }]
]},
{ id:'災禍滾滾', dur:2.6, shake:[[0.4, 1.8, 12]], layers:[
  vig('#0a0a00', 0.45, 2.6),
  ['tornado', { x:W / 2, n:360, colors:['#a89a6a', '#6a5a3a', '#d8c890'], t0:0, dur:2.5, spin:7, r0:80, r1:620, sway:160, objFrac:0.15, obj:'#4a3a1a' }],
  ['glyphs', { x:W / 2, y:H * 0.5, n:24, kinds:['ring'], colors:['#8a7a4a', '#5a4a2a'], dir:0, spread:6.28, speed:[400, 1000], size:[30, 60], spin:3, life:[0.8, 1.2], t0:0.6, stagger:1.4 }],
  ['streaks', { n:50, colors:['#d8c890', '#ffffff'], t0:0.1, stagger:2.0, life:0.5, alpha:0.4 }]
]},
{ id:'鬼湖大霧', dur:2.6, layers:[
  vig('#060a14', 0.55, 2.6),
  ['smoke', { area:[0, 0, W, H], n:60, colors:['#d8e0ff', '#a8b8d8', '#e8eef8'], t0:0, stagger:1.6, size:[260, 480], speed:[60, 220], alpha:0.6 }],
  ['flash', { color:'#d8e0ff', t0:0.6, dur:1.8, alpha:0.35 }],
  ['circle', { x:W / 2, y:H * 0.65, r:620, color:'#8aa8ff', t0:0.3, dur:2.2, flat:0.4, spin:0.4, sides:6 }],
  ['particles', { area:[0, 0, W, H], n:140, colors:['#ffffff', '#c8d8ff'], speed:[10, 50], size:[3, 6], life:[0.6, 1.2], t0:0.4, stagger:1.8, twinkle:true }]
]},
{ id:'怒海翻騰', dur:2.6, shake:[[0.4, 2.0, 16]], layers:[
  vig('#00040c', 0.6, 2.6),
  ['bolt', { n:6, xr:[200, W - 200], color:'#a8c8ff', t0:0.2, stagger:1.8, life:0.3, thick:1.4 }],
  ['wave', { y:H * 0.8, h:600, amp:140, color:'#1a4a8a', color2:'#000a1a', t0:0, dur:2.5, alpha:0.8 }],
  ['wave', { y:H * 0.95, h:360, amp:90, color:'#3a8aff', color2:'#04203a', t0:0.5, dur:2.0, alpha:0.6 }],
  ['vortex', { x:W / 2, y:H * 0.7, n:160, colors:['#bff4ff', '#3a8aff'], t0:0.4, dur:2.0, r:700, spin:3 }],
  ['particles', { area:[0, H * 0.5, W, H], n:220, colors:['#bff4ff', '#ffffff'], dir:-PI / 2, spread:1.4, speed:[300, 900], gravity:900, size:[3, 8], life:[0.5, 1.0], t0:0.5, stagger:1.6 }]
]}
];
R4.forEach(function(r){ r.layers = r.layers.filter(function(l){ return l && l[1]; }); });
root.LXFS_RECIPES = (root.LXFS_RECIPES || []).concat(R4);
})(typeof window !== 'undefined' ? window : this);
(function(root){
var W = 1920, H = 1080, PI = Math.PI;
function vig(c, a, d){ return ['vignette', { color:c, alpha:a || 0.5, dur:d || 2.6 }]; }
function boom(x, y, cols, t0, k){
  k = k || 1;
  return [
    ['flash', { color:cols[0], t0:t0, dur:0.4, alpha:0.55, radial:true, x:x, y:y }],
    ['ring', { x:x, y:y, color:cols[1] || cols[0], t0:t0, dur:0.8, r0:40, r1:900 * k, w:28 * k, flat:0.5 }],
    ['particles', { x:x, y:y, n:Math.round(160 * k), colors:cols.concat(['#ffffff']), speed:[300 * k, 1400 * k], size:[3, 9], life:[0.4, 1.0], t0:t0, stagger:0.12, gravity:400, trail:0.04 }]
  ];
}
function sparkle(cols, t0, d, n){ return ['particles', { area:[0, 0, W, H], n:n || 90, colors:cols, speed:[10, 60], size:[3, 7], life:[0.5, 1.2], t0:t0 || 0, stagger:d || 1.6, twinkle:true }]; }
var R5 = [
/* 蒸氣龐克未來機械人:齒輪合體 → 蒸氣噴發 → 橘紅熱能巨斬 */
{ id:'機械神形態', dur:2.8, shake:[[1.3, 0.6, 22]], layers:[
  vig('#1a0c00', 0.5, 2.8),
  ['circle', { x:W / 2, y:H * 0.55, r:420, color:'#e0b040', t0:0, dur:1.4, flat:0.9, spin:1.2, sides:24 }],
  ['glyphs', { x:W / 2, y:H * 0.55, jitter:900, n:22, kinds:['⚙'], colors:['#d8a040', '#ffcf6a', '#b07a2a'], speed:[60, 240], size:[50, 120], spin:3, life:[0.9, 1.4], t0:0, stagger:0.8 }],
  ['smoke', { area:[0, H * 0.7, W, H], n:30, colors:['#e8e8ee', '#c8c8d0', '#a8a8b0'], t0:0.4, stagger:0.9, size:[140, 300], speed:[120, 420], alpha:0.45, rise:-120 }],
  ['slash', { n:2, color:'#ff7a2a', t0:1.15, gap:0.14, life:0.5, r:[520, 780], arc:2.4, thick:1.4 }]
].concat(boom(W / 2, H * 0.55, ['#ff8a2a', '#ffd27a'], 1.3, 1.2)).concat([
  ['rays', { x:W / 2, y:H * 0.55, n:16, color:'#ffcf6a', t0:1.6, dur:1.1, r:1300, spin:0.2, alpha:0.45 }],
  sparkle(['#ffd27a', '#ffffff'], 1.7, 1.0, 100)
])},
/* 史萊姆人:綠色黏液漩渦 → 分身合體 → 綠光大刀斜斬 */
{ id:'大刀揮砍', dur:2.6, shake:[[1.1, 0.5, 20]], layers:[
  vig('#001a04', 0.45, 2.6),
  ['vortex', { x:W / 2, y:H * 0.6, n:140, colors:['#7be87b', '#3cb043', '#c8ffb0'], t0:0, dur:1.1, r:700, spin:2.5 }],
  ['glyphs', { area:[0, H * 0.3, W, H], n:16, kinds:['bubble'], colors:['#9bf07a', '#5ad85a'], dir:-PI / 2, spread:1.2, speed:[200, 500], size:[40, 90], spin:0, life:[0.8, 1.2], t0:0.1, stagger:0.8 }],
  ['slash', { n:3, color:'#9bff9b', t0:0.95, gap:0.12, life:0.5, r:[600, 900], arc:2.6, thick:1.6 }],
  ['streaks', { n:26, colors:['#c8ffb0', '#ffffff'], t0:0.95, stagger:0.4, life:0.35, alpha:0.5 }]
].concat(boom(W / 2, H * 0.6, ['#5ad85a', '#c8ffb0'], 1.15, 1.1)).concat([
  ['particles', { x:W / 2, y:H * 0.6, n:120, colors:['#5ad85a', '#3cb043', '#9bf07a'], speed:[200, 900], size:[8, 18], life:[0.6, 1.1], t0:1.2, stagger:0.2, gravity:1200 }]
])},
/* 科展小組:彩虹 + 貓咪雲 → 喀嚓閃光燈 → 金色獎狀光芒與掌聲彩帶 */
{ id:'團隊合作獎', dur:2.8, shake:[], layers:[
  vig('#0a0820', 0.35, 2.8),
  ['circle', { x:W / 2, y:H * 0.95, r:820, color:'#ff6a6a', t0:0, dur:2.6, flat:1, spin:0, sides:64 }],
  ['circle', { x:W / 2, y:H * 0.95, r:760, color:'#ffd04a', t0:0.08, dur:2.5, flat:1, spin:0, sides:64 }],
  ['circle', { x:W / 2, y:H * 0.95, r:700, color:'#5ae08a', t0:0.16, dur:2.4, flat:1, spin:0, sides:64 }],
  ['circle', { x:W / 2, y:H * 0.95, r:640, color:'#4ad0ff', t0:0.24, dur:2.3, flat:1, spin:0, sides:64 }],
  ['circle', { x:W / 2, y:H * 0.95, r:580, color:'#c88aff', t0:0.32, dur:2.2, flat:1, spin:0, sides:64 }],
  ['glyphs', { area:[0, 0, W, H * 0.5], n:8, kinds:['☁️'], colors:['#ffffff'], speed:[20, 60], size:[90, 140], spin:0, life:[1.6, 2.2], t0:0.1, stagger:0.6, upright:true }],
  ['glyphs', { area:[0, 0, W, H * 0.6], n:6, kinds:['🐱'], colors:['#ffffff'], speed:[10, 40], size:[60, 90], spin:0.3, life:[1.2, 1.8], t0:0.4, stagger:0.8, pop:true, upright:true }],
  ['flash', { color:'#ffffff', t0:1.0, dur:0.35, alpha:0.9 }],
  ['glyphs', { x:W / 2, y:H * 0.45, n:1, kinds:['🏆'], colors:['#ffffff'], speed:[0, 0], size:[220, 220], spin:0, life:[1.6, 1.6], t0:1.05, stagger:0, pop:true, upright:true }],
  ['rays', { x:W / 2, y:H * 0.45, n:20, color:'#ffe07a', t0:1.05, dur:1.6, r:1300, spin:0.25, alpha:0.5 }],
  ['glyphs', { area:[0, -100, W, H * 0.2], n:70, kinds:['card', 'star5'], colors:['#ff6a6a', '#ffd04a', '#5ae08a', '#4ad0ff', '#c88aff'], dir:PI / 2, spread:0.6, speed:[200, 500], size:[16, 30], spin:5, life:[1.0, 1.6], t0:1.2, stagger:1.2 }],
  sparkle(['#fff6d0', '#ffffff'], 1.2, 1.5, 120)
]},
/* 血紅戰甲:尖刺翅膀張開 → 紅色雷光 → 血紅風暴 + 血雨落下 */
{ id:'血雨風暴', dur:2.8, shake:[[0.9, 1.2, 18]], layers:[
  vig('#200000', 0.6, 2.8),
  ['spikes', { x:W / 2, y:H * 0.55, n:14, color:'#a00018', t0:0, dur:1.2, len:[300, 600] }],
  ['bolt', { n:7, xr:[200, W - 200], color:'#ff3a3a', t0:0.3, stagger:1.4, life:0.3, thick:1.6 }],
  ['vortex', { x:W / 2, y:H * 0.55, n:180, colors:['#ff2a2a', '#a00018', '#ff8a8a'], t0:0.5, dur:1.6, r:800, spin:3 }],
  ['rain', { n:300, color:'#ff4a5a', t0:0.6, dur:2.2, alpha:0.6 }]
].concat(boom(W / 2, H * 0.55, ['#ff2a2a', '#ff8a6a'], 1.2, 1.3)).concat([
  ['flash', { color:'#ff3040', t0:1.6, dur:1.0, alpha:0.25 }]
])},
/* 釘子手:釘子雨落下 → 超大鐵鎚從天而降 → 地裂震波 */
{ id:'超大鐵鎚', dur:2.6, shake:[[1.2, 0.7, 28]], layers:[
  vig('#120a04', 0.5, 2.6),
  ['glyphs', { area:[W * 0.2, -120, W * 0.8, 0], n:18, kinds:['📌'], colors:['#ffffff'], dir:PI / 2, spread:0.2, speed:[1200, 1600], size:[50, 80], spin:0, life:[0.5, 0.7], t0:0, stagger:0.7 }],
  ['glyphs', { x:W / 2, y:-200, n:1, kinds:['🔨'], colors:['#ffffff'], dir:PI / 2, spread:0, speed:[1500, 1500], size:[360, 360], spin:0, life:[0.55, 0.55], t0:0.65, stagger:0 }],
  ['crack', { x:W / 2, y:H * 0.86, n:10, len:[700, 1150], color:'#ffb347', dark:'#1e1006', w:30, t0:1.15, dur:1.4, flat:0.22 }],
  ['rocks', { x:W / 2, y:H * 0.88, n:30, jitter:1400, size:[18, 60], speed:[700, 1500], spread:1.2, t0:1.2, stagger:0.4, light:'#b89470', dark:'#3b2817', hot:'#ffd27a' }],
  ['smoke', { area:[0, H * 0.78, W, H * 0.95], n:30, colors:['#8a7458', '#6b5a46', '#a28c6c'], t0:1.25, stagger:0.4, size:[120, 280], speed:[60, 400], alpha:0.5, rise:-80 }]
].concat(boom(W / 2, H * 0.8, ['#ffd27a', '#ffb347'], 1.15, 1.3))}
];
R5.forEach(function(r){ r.layers = r.layers.filter(function(l){ return l && l[1]; }); });
root.LXFS_RECIPES = (root.LXFS_RECIPES || []).concat(R5);
})(typeof window !== 'undefined' ? window : this);

(function(){ var r = window.LXFS_RECIPES.find(function(x){ return x.id === '煙霧爆開'; }); window.LXFS_RECIPES.push({ id:'煙霧爆開_無字', dur:r.dur, layers:r.layers.filter(function(l){ return l[0] !== 'glyphs'; }) }); })();
