/* 戰鬥音效：短音用檔案，其他用 lxsfx2.js 即時合成 */
const FILES = { swing: "mz_swing", blade: "mz_blade", blunt: "mz_hblunt", fire: "mz_hfire", magic: "mz_hmagic", light: "mz_light", dark: "mz_dark", wind: "mz_wind", roll: "mz_roll", Bfire: "b_fire", Bdark: "b_dark", Bholy: "b_holy", Bbolt: "b_bolt", Bslash: "b_slash", Bwind: "b_wind", Bpunch: "b_punch", Bsanct: "b_sanct", Bhell: "b_hell", iron: "b_iron", dodge: "b_dodge", explode: "c_explode", ready: "c_ready", gong: "c_gong.m4a", charge: "c_charge", up: "c_up",
  bolt: "mz_fire", gun: "gun", crit: "x/crit", kill: "x/ko", hurt: "x/punch", parry: "x/reflect", evade: "evade", enter: "enter", full: "full", hit: "x/attack", revive: "x/revive", jump: "jump", block: "block", sel: "sel", coin: "x/coin", burst: "burst", roar: "roar" };
/* 音量照小英雄迷宮（game.html 的 ADVK、SF2V），全部同乘一個倍率，所以大小聲的比例和迷宮一樣：檔案音效 ×.91，武器音效 ×.74 */
const VOL = { swing: .126, blade: .19, blunt: 1.33, fire: 1, magic: .7, bolt: .43, light: .3, dark: .66, wind: .12, roll: .21, gun: .49, dodge: .4,
  hit: .5, crit: .73, kill: .64, hurt: .55, explode: .59, parry: .77, block: .64, evade: .64, enter: .64, full: .68, charge: .55, up: .64, gong: .82, sel: .32, coin: .5, jump: .5, burst: .9, revive: .77, roar: .8,
  mz_hblade: .89, mz_harrow: .74, mz_bow3: 1.04, mz_bolt3: .61, mz_throw: .155, mz_water: .43, mz_note: .33, mz_swingH: .17, mz_eswing: .11 };
/* 很長的檔案只放前面，幾毫秒後淡出，才不會蓋住後面的招式（吼叫整段 6.7 秒） */
const CUT = { roar: 1900 };
let ac, out, on = localStorage.getItem("battleSound") !== "off";
const buf = {}, last = {};
export const soundOn = () => on;
export function setSound(v) { on = v; if(!on)voice53.cancel(); localStorage.setItem("battleSound", v ? "on" : "off"); if (out) out.gain.value = v ? .7 : 0; }
export function unlock() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .7 : 0; out.connect(ac.destination); for (const k in FILES) fetch(`battle/snd/${FILES[k]}${FILES[k].includes(".") ? "" : ".mp3"}`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => (buf[k] = b)).catch(() => {}); }
  if (ac.state === "suspended") ac.resume();
}
/* 左右聲道：固定五條，-0.6～0.6 */
const lanes = {};
function lane(p) { const k = Math.round(p / .3); if (!k || !ac.createStereoPanner) return out; return (lanes[k] ||= (() => { const n = ac.createStereoPanner(); n.pan.value = k * .3; n.connect(out); return n; })()); }
/* 招式專屬音效（snd/x/），第一次用到才下載；fade 是幾毫秒後淡出 */
const clips = {};
export function loadClip(f) { return (clips[f] ||= ac ? fetch(`battle/snd/x/${f}`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).catch(() => null) : null); }
// 爆發、頭目錄音共用單一播放通道（保留原檔聲道）。同音去重，舊音淡出後才放新音。
const voice53 = {
  serial:0, key:'', at:0, active:null,
  cancel(key){
    if(key && this.key!==key)return;
    ++this.serial; this.key='';
    const old=this.active;
    if(!old)return;
    const t=old.src.context.currentTime;
    old.gain.gain.cancelScheduledValues(t);
    old.gain.gain.setValueAtTime(old.gain.gain.value,t);
    old.gain.gain.linearRampToValueAtTime(0,t+.012);
    try{old.src.stop(t+.012)}catch(_){}
    this.active=null;
  },
  async play(key,ctx,dest,load,level){
    const now=performance.now();
    if(key===this.key && now-this.at<300)return;
    const token=++this.serial;
    this.key=key;this.at=now;
    try{
      if(ctx.state==='suspended')await ctx.resume();
      const buffer=await load();
      if(!buffer || token!==this.serial || !level())return;
      const t=ctx.currentTime, old=this.active;
      const src=ctx.createBufferSource(), gain=ctx.createGain();
      if(old){
        old.gain.gain.cancelScheduledValues(t);
        old.gain.gain.setValueAtTime(old.gain.gain.value,t);
        old.gain.gain.linearRampToValueAtTime(0,t+.012);
        try{old.src.stop(t+.012)}catch(_){}
      }
      src.buffer=buffer;
      gain.gain.value=(key.includes('burst') ? .53 : .60)*level();
      src.connect(gain);gain.connect(dest);
      this.active={src,gain};
      src.onended=()=>{if(this.active?.src===src)this.active=null;src.disconnect();gain.disconnect()};
      src.start(t+(old ? .013 : 0));
    }catch(err){if(token===this.serial)this.key='';console.warn('技能音效',key,err)}
  }
};
export async function clip(f, vol = 1, fade = 0) {
  if(ac && on && f?.startsWith('tw53/')){
    return voice53.play(f,ac,out,()=>loadClip(f),()=>on?1/.7:0);
  }
  if (!ac || !on || !f || ac.currentTime - (last[f] ?? -9) < .055) return; last[f] = ac.currentTime;
  const b = await loadClip(f); if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol * .75; s.connect(g).connect(out); s.start();
  if (fade) fadeOut(s, g, vol * .75, fade);
}
function fadeOut(s, g, v, ms) { const t = ac.currentTime + ms / 1000; g.gain.setValueAtTime(v, t); g.gain.linearRampToValueAtTime(0, t + .35); s.stop(t + .4); }
/* pan：-0.6 左～0.6 右 */
export function play(id, vol = 1, gap = .06, pan = 0) {
  if (!ac || !on || ac.currentTime - (last[id] ?? -9) < gap) return;
  last[id] = ac.currentTime;
  if (id.startsWith("mz_")) { try { window.LXSFX2?.fire(ac, lane(pan), id, { vol: vol * (VOL[id] ?? 1) }); } catch { /* 合成失敗就安靜 */ } return; }
  const b = buf[id]; if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol * (VOL[id] ?? .55); s.connect(g).connect(lane(pan)); s.start(); if (CUT[id]) fadeOut(s, g, vol * (VOL[id] ?? .55), CUT[id]);
}

/* 動作切換的短提示音（迷宮的 actionCue）：舉盾上揚、重擊往下沉 */
const CUE = { def: ["sine", 330, 495, .13, .09], heavy: ["triangle", 245, 46, .29, .29], atk: ["triangle", 335, 74, .17, .17] };
export function cue(k, vol = 1) {
  if (!ac || !on || ac.currentTime - (last["cue" + k] ?? -9) < .085) return; const t = last["cue" + k] = ac.currentTime, [type, lo, hi, d, v] = CUE[k], o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(lo, t); o.frequency.exponentialRampToValueAtTime(hi, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .01);
}
/* 招式每打中一下，依武器或屬性補一聲（迷宮的 skHitSnd）：同時只有一聲，連斬就會一下一聲 */
const SKILL = { fire: "explode.mp3", thunder: "paralysis-thunder.m4a", water: "ice1.mp3", ice: "ice2.mp3", grass: "../evade.mp3", wind: "../evade.mp3", earth: "punch.mp3", dark: "darkorb-burst.m4a", light: "windchime.mp3" };
let hitT = -9;
export function skillHit(weapon, melee, el, vol = 1) {
  if (!ac || !on || ac.currentTime - hitT < .075 || weapon === "gun") return; hitT = ac.currentTime;
  const f = melee ? weapon === "blade" ? "sword.mp3" : "punch.mp3" : weapon === "mz_bow3" ? "shoot.mp3" : SKILL[el] || "gentle.mp3";
  clip(f, .63 * vol * (el === "fire" || el === "thunder" ? .6 : 1) * (melee ? 1 : .9), 450);
}

/* ---------- 腳步聲（小英雄迷宮原作的合成方式）：草地沙沙、泥土沙礫、石板喀喀 ---------- */
const steps = {}; let foot = 0;
function stepBuffers(kind) {
  const sr = ac.sampleRate, L = [], noise = (n) => Float32Array.from({ length: n }, () => Math.random() * 2 - 1);
  const filter = (d, type, f, Q) => { // 雙二階濾波
    const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * Q), cs = Math.cos(w), a0 = 1 + al, a1 = -2 * cs, a2 = 1 - al, [b0, b1, b2] = type === "lp" ? [(1 - cs) / 2, 1 - cs, (1 - cs) / 2] : type === "hp" ? [(1 + cs) / 2, -(1 + cs), (1 + cs) / 2] : [al, 0, -al];
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const x = d[i], y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y; } return d;
  };
  const env = (t, at, dc) => (t < at ? t / at : Math.exp(-(t - at) / dc)), hum = (f, t, dc) => Math.sin(2 * Math.PI * f * t) * Math.exp(-t / dc);
  for (let v = 0; v < 4; v++) {
    const n = Math.floor(sr * { grass: .17, dirt: .13, stone: .09 }[kind]), b = ac.createBuffer(1, n, sr), o = b.getChannelData(0), r = .9 + Math.random() * .2;
    if (kind === "grass") { const x = filter(filter(noise(n), "bp", 2300 * r, .7), "hp", 900, .7), y = filter(noise(n), "bp", 4200 * r, 1.2); for (let i = 0; i < n; i++) { const t = i / sr; o[i] = x[i] * env(t, .006, .045) + (t > .02 ? y[i] * .35 * env(t, .03, .05) : 0) + hum(85, t, .025) * .35; } }
    else if (kind === "dirt") { const x = filter(noise(n), "bp", 1300 * r, .9); for (let i = 0; i < n; i++) { const t = i / sr, grit = Math.random() < .04 ? (Math.random() * 2 - 1) * 1.6 : 0; o[i] = (x[i] + grit * .6) * env(t, .004, .035) + hum(95, t, .03) * .55; } filter(o, "lp", 5200, .7); }
    else { const x = filter(noise(n), "hp", 2800, .8); for (let i = 0; i < n; i++) { const t = i / sr; o[i] = x[i] * env(t, .001, .012) + hum(230 * r, t, .02) * .45; } }
    const m = o.reduce((a, x) => Math.max(a, Math.abs(x)), 0) || 1, f = Math.min(n, Math.floor(sr * .008)); for (let i = 0; i < n; i++) o[i] /= m; for (let i = 0; i < f; i++) o[n - 1 - i] *= i / f;
    L.push(b);
  }
  return L;
}
export function step(kind, vol) {
  if (!ac || !on) return;
  const L = (steps[kind] ||= stepBuffers(kind)), s = ac.createBufferSource(), g = ac.createGain(); foot ^= 1;
  s.buffer = L[Math.floor(Math.random() * L.length)]; s.playbackRate.value = (foot ? 1.05 : .95) * (.97 + Math.random() * .06); g.gain.value = vol; s.connect(g).connect(out); s.start();
}

/* 龍王的腳步：巨人踏地。低頻往下沉的重擊＋中頻的悶響（小喇叭也聽得到）＋地面碎石滾落 */
let giant = null, heel = 0;
function giantBuffers() {
  const sr = ac.sampleRate, n = Math.floor(sr * .85);
  return [0, 1, 2].map((v) => {
    const b = ac.createBuffer(1, n, sr), o = b.getChannelData(0), k = [1, .94, 1.05][v]; let p1 = 0, p2 = 0, a = 0, c = 0, d = 0, grit = 0, m = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, w = Math.random() * 2 - 1;
      p1 += 2 * Math.PI * k * (36 + 62 * Math.exp(-t / .055)) / sr; p2 += 2 * Math.PI * k * (78 + 120 * Math.exp(-t / .03)) / sr;
      a += (w - a) * .055; c += (w - c) * .2; d += (c - d) * .05;                             // a 悶的撞擊、c-d 碎石的中頻
      if (Math.random() < 90 / sr * Math.exp(-t / .22)) grit = .5 + Math.random() * .5; grit *= Math.exp(-1 / (sr * .012));
      const x = Math.sin(p1) * Math.exp(-t / .24) * .85 + Math.sin(p2) * Math.exp(-t / .11) * 1.15 + a * 3.4 * Math.exp(-t / .075) + (c - d) * (1.1 * Math.exp(-t / .03) + (t > .03 ? grit * 1.3 * Math.exp(-t / .3) : 0));
      o[i] = Math.tanh(x * 1.5) * Math.min(1, t / .002) * Math.min(1, (n - i) / (sr * .06)); m = Math.max(m, Math.abs(o[i]));
    }
    for (let i = 0; i < n; i++) o[i] /= m; return b;
  });
}
export function giantStep(vol = 1, pan = 0) {
  if (!ac || !on) return; giant ||= giantBuffers(); heel = (heel + 1) % 2;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = giant[Math.floor(Math.random() * 3)]; s.playbackRate.value = (heel ? 1.03 : .95) * (.98 + Math.random() * .04); g.gain.value = .62 * vol; s.connect(g).connect(lane(pan)); s.start();
}

/* 龍王衝鋒的呼嘯：風聲由遠而近（起跑前 RUSH 秒開始），起跑後 0.1 秒最大聲、掠過去之後音高往下掉；底下墊一層風壓的低頻 */
export const RUSH = .28;
let gusts = null;
function gustBuffers() {
  const sr = ac.sampleRate, n = Math.floor(sr * 1.15), P = RUSH + .1;
  return [0, 1].map((v) => {
    const b = ac.createBuffer(1, n, sr), o = b.getChannelData(0), k = v ? .92 : 1; let l1 = 0, b1 = 0, l2 = 0, b2 = 0, a = 0, a2 = 0, p = 0, m = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, w = Math.random() * 2 - 1, near = t < P ? (t / P) ** 2.4 : Math.exp(-(t - P) / .19);
      const f = k * (t < P ? 260 + 1500 * (t / P) ** 2 : 330 + 1430 * Math.exp(-(t - P) / .13)), g = 2 * Math.sin(Math.PI * f / sr), g2 = 2 * Math.sin(Math.PI * Math.min(sr / 6.5, f * 2.3) / sr);
      l1 += g * b1; b1 += g * (w - l1 - .55 * b1); l2 += g2 * b2; b2 += g2 * (w - l2 - .8 * b2);     // 主要的風聲、上面的嘶嘶聲
      a += (w - a) * .022; a2 += (a - a2) * .03; p += 2 * Math.PI * k * (t < P ? 58 + 34 * t / P : 46 + 46 * Math.exp(-(t - P) / .12)) / sr;
      const flap = 1 + .28 * Math.sin(2 * Math.PI * 27 * t), low = t < P ? (t / P) ** 3 : Math.exp(-(t - P) / .24);
      o[i] = Math.tanh((b1 * .62 + b2 * .2) * near * flap * 2.2 + (a2 * 6 + Math.sin(p) * .3) * low) * Math.min(1, (n - i) / (sr * .1)); m = Math.max(m, Math.abs(o[i]));
    }
    for (let i = 0; i < n; i++) o[i] /= m; return b;
  });
}
/* pan 起跑位置、dir 往左 -1 或往右 1、late 晚了幾秒才開始放；回傳中途收掉的函式 */
export function dragonRush(vol = 1, pan = 0, dir = 1, late = 0) {
  if (!ac || !on) return; gusts ||= gustBuffers();
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime, side = (v) => Math.max(-.6, Math.min(.6, v)); s.buffer = gusts[Math.random() < .5 ? 0 : 1]; g.gain.value = .8 * vol; s.connect(g);
  if (ac.createStereoPanner) { const q = ac.createStereoPanner(), go = t + Math.max(0, RUSH - late); q.pan.setValueAtTime(side(pan), go); q.pan.linearRampToValueAtTime(side(pan + dir * .6), go + .35); g.connect(q).connect(out); } else g.connect(out);
  s.start(t, Math.max(0, late)); return () => { const e = ac.currentTime; g.gain.setValueAtTime(g.gain.value, e); g.gain.linearRampToValueAtTime(0, e + .08); s.stop(e + .1); };
}

/* ---------- 詠唱的聲音（小英雄迷宮原作的合成方式）---------- */
const ready = () => ac && on;
function tone(f, dur, v, type = "sine", wait = 0) { if (!ready()) return; const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05); }
/* 低吟：一下一下往上爬，等級越高越低沉，中、終極法術多一個和聲 */
export function chantBeat(T, n, p) {
  if (!ready()) return; const vol = .5 * (.6 + .4 * p), say = (v, one, pitch) => { try { window.LXSFX2?.fire(ac, out, "mz_chant", { vol: v, one, pitch }); } catch { /* 合成失敗就安靜 */ } };
  say(vol, n, [0, 0, -3, -7][T]); if (T >= 2 && n % 2 === 0) say(vol * .6, n + 2, [0, 0, 9, 5][T]);
}
/* 炸彈的引信：平常每秒一聲「答」，最後 3 秒又急又高 */
export function fuseTick(hot, vol = 1) { tone(hot ? 1480 : 920, hot ? .09 : .12, (hot ? .13 : .1) * vol, "square"); tone(hot ? 2960 : 1840, .05, .05 * vol, "triangle"); }
export const spark = (p) => tone(880 * 2 ** ([0, 3, 5, 7, 10, 12][Math.floor(Math.random() * 6)] / 12), .35, .05 * p);
/* 結算的星星，一顆一個音 */
/* 開戰前的倒數：5～1 各一聲，0 是開打 */
export function countBeep(n) { n ? tone(n === 1 ? 660 : 520, .22, .13, "triangle") : (tone(1046, .55, .15, "triangle"), tone(1568, .5, .08, "triangle", .04)); }
export function starChime(i, last) { const f = [660, 784, 988][i]; tone(f, .5, .14); if (last) tone(f * 1.5, .5, .14, "sine", .12); }
let hum = null;
/* 中、終極法術的低音嗡鳴；T 是 0 就淡出 */
export function drone(T, p) {
  if (!T || !ready()) { if (!hum) return; const h = hum, t = ac.currentTime; hum = null; h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, .15); h.os.forEach((o) => o.stop(t + 1.2)); return; }
  if (!hum) { const g = ac.createGain(), lp = ac.createBiquadFilter(), f0 = T === 3 ? 55 : 82.4; lp.type = "lowpass"; lp.frequency.value = 300; g.gain.value = 0; lp.connect(g).connect(out); hum = { T, g, lp, os: [f0, f0 * 1.007, f0 * 1.5, f0 * 2.003].map((f, i) => { const o = ac.createOscillator(); o.type = i < 2 ? "sawtooth" : "triangle"; o.frequency.value = f; o.connect(lp); o.start(); return o; }) }; }
  const t = ac.currentTime; hum.g.gain.setTargetAtTime((hum.T === 3 ? .1 : .06) * (.35 + .65 * p), t, .1); hum.lp.frequency.setTargetAtTime(250 + (hum.T === 3 ? 2200 : 1200) * p * p, t, .1);
}
export function chantBreak() { tone(330, .25, .12, "square"); tone(220, .35, .1, "square", .08); }
/* 唸完放招：只剩清脆的完成提示音（小：上揚、中：叮、大：鐘聲和弦）。低音重擊和爆炸聲照使用者的要求拿掉（2026-12-27），爆炸聲只留給爆發技 */
export function chantDone(T) {
  if (!ready()) return;
  if (T === 1) play("up", .7); if (T === 2) play("ready", .6); if (T === 3) { play("gong", .9); [0, 4, 7, 12].forEach((st, i) => tone(261.6 * 2 ** (st / 12), 1.6, .07, "triangle", i * .06)); }
}
