/* 戰鬥音效：短音用檔案，其他用 lxsfx2.js 即時合成 */
const FILES = { swing: "mz_swing", blade: "mz_blade", blunt: "mz_hblunt", fire: "mz_hfire", magic: "mz_hmagic", light: "mz_light", dark: "mz_dark", wind: "mz_wind", roll: "mz_roll", Bfire: "b_fire", Bdark: "b_dark", Bholy: "b_holy", Bbolt: "b_bolt", Bslash: "b_slash", Bwind: "b_wind", Bpunch: "b_punch", Bsanct: "b_sanct", Bhell: "b_hell", iron: "b_iron", dodge: "b_dodge", explode: "c_explode", ready: "c_ready", gong: "c_gong.m4a", charge: "c_charge", up: "c_up" };
const VOL = { swing: .35, roll: .4, dodge: .4 };
let ac, out, on = localStorage.getItem("battleSound") !== "off";
const buf = {}, last = {};
export const soundOn = () => on;
export function setSound(v) { on = v; localStorage.setItem("battleSound", v ? "on" : "off"); if (out) out.gain.value = v ? .7 : 0; }
export function unlock() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .7 : 0; out.connect(ac.destination); for (const k in FILES) fetch(`battle/snd/${FILES[k]}${FILES[k].includes(".") ? "" : ".mp3"}`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => (buf[k] = b)).catch(() => {}); }
  if (ac.state === "suspended") ac.resume();
}
/* 招式專屬音效（snd/x/），第一次用到才下載；fade 是幾毫秒後淡出 */
const clips = {};
export function loadClip(f) { return (clips[f] ||= ac ? fetch(`battle/snd/x/${f}`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).catch(() => null) : null); }
export async function clip(f, vol = 1, fade = 0) {
  if (!ac || !on || !f || ac.currentTime - (last[f] ?? -9) < .055) return; last[f] = ac.currentTime;
  const b = await loadClip(f); if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime; s.buffer = b; g.gain.value = vol * .75; s.connect(g).connect(out); s.start();
  if (fade) { g.gain.setValueAtTime(vol * .75, t + fade / 1000); g.gain.linearRampToValueAtTime(0, t + fade / 1000 + .35); s.stop(t + fade / 1000 + .4); }
}
export function play(id, vol = 1, gap = .06) {
  if (!ac || !on || ac.currentTime - (last[id] ?? -9) < gap) return;
  last[id] = ac.currentTime;
  if (id.startsWith("mz_")) { try { window.LXSFX2?.fire(ac, out, id, { vol }); } catch { /* 合成失敗就安靜 */ } return; }
  const b = buf[id]; if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol * (VOL[id] ?? .55); s.connect(g).connect(out); s.start();
}

/* ---------- 詠唱的聲音（小英雄迷宮原作的合成方式）---------- */
const ready = () => ac && on;
function tone(f, dur, v, type = "sine", wait = 0) { if (!ready()) return; const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05); }
/* 低吟：一下一下往上爬，等級越高越低沉，中、終極法術多一個和聲 */
export function chantBeat(T, n, p) {
  if (!ready()) return; const vol = .5 * (.6 + .4 * p), say = (v, one, pitch) => { try { window.LXSFX2?.fire(ac, out, "mz_chant", { vol: v, one, pitch }); } catch { /* 合成失敗就安靜 */ } };
  say(vol, n, [0, 0, -3, -7][T]); if (T >= 2 && n % 2 === 0) say(vol * .6, n + 2, [0, 0, 9, 5][T]);
}
export const spark = (p) => tone(880 * 2 ** ([0, 3, 5, 7, 10, 12][Math.floor(Math.random() * 6)] / 12), .35, .05 * p);
let hum = null;
/* 中、終極法術的低音嗡鳴；T 是 0 就淡出 */
export function drone(T, p) {
  if (!T || !ready()) { if (!hum) return; const h = hum, t = ac.currentTime; hum = null; h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, .15); h.os.forEach((o) => o.stop(t + 1.2)); return; }
  if (!hum) { const g = ac.createGain(), lp = ac.createBiquadFilter(), f0 = T === 3 ? 55 : 82.4; lp.type = "lowpass"; lp.frequency.value = 300; g.gain.value = 0; lp.connect(g).connect(out); hum = { T, g, lp, os: [f0, f0 * 1.007, f0 * 1.5, f0 * 2.003].map((f, i) => { const o = ac.createOscillator(); o.type = i < 2 ? "sawtooth" : "triangle"; o.frequency.value = f; o.connect(lp); o.start(); return o; }) }; }
  const t = ac.currentTime; hum.g.gain.setTargetAtTime((hum.T === 3 ? .1 : .06) * (.35 + .65 * p), t, .1); hum.lp.frequency.setTargetAtTime(250 + (hum.T === 3 ? 2200 : 1200) * p * p, t, .1);
}
export function chantBreak() { tone(330, .25, .12, "square"); tone(220, .35, .1, "square", .08); }
/* 唸完放招：低音重擊＋爆裂聲，等級越高越重越長 */
export function chantBoom(T) {
  if (!ready()) return;
  const t = ac.currentTime, V = [0, .6, .8, 1][T], D = [0, .45, .7, 1.1][T], cp = ac.createDynamicsCompressor(), mg = ac.createGain(); cp.threshold.value = -20; cp.ratio.value = 6; cp.attack.value = .002; cp.release.value = .25; mg.gain.value = 1.4; cp.connect(mg).connect(out);
  const osc = (type, f0, f1, d, v) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(cp); o.start(t); o.stop(t + d + .05); };
  osc("sine", 160, 45, D, .8 * V); osc("triangle", 420, 90, D * .55, .7 * V); osc("square", 220, 60, D * .35, .18 * V);
  const n = Math.floor(ac.sampleRate * D * .9), b = ac.createBuffer(1, n, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = "lowpass"; f.frequency.setValueAtTime(6000, t); f.frequency.exponentialRampToValueAtTime(250, t + D * .9); g.gain.value = .9 * V; s.connect(f).connect(g).connect(cp); s.start(t);
  play("explode", [0, .45, .6, .7][T]); if (T === 2) play("ready", .6); if (T === 1) play("up", .7); if (T === 3) { play("gong", .9); [0, 4, 7, 12].forEach((st, i) => tone(261.6 * 2 ** (st / 12), 1.6, .07, "triangle", i * .06)); }
}
