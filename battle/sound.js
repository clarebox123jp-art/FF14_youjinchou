/* 戰鬥音效：短音用檔案，其他用 lxsfx2.js 即時合成 */
const FILES = { swing: "mz_swing", blade: "mz_blade", blunt: "mz_hblunt", fire: "mz_hfire", magic: "mz_hmagic", light: "mz_light", dark: "mz_dark", wind: "mz_wind", roll: "mz_roll", Bfire: "b_fire", Bdark: "b_dark", Bholy: "b_holy", Bbolt: "b_bolt", Bslash: "b_slash", Bwind: "b_wind", Bpunch: "b_punch", Bsanct: "b_sanct", Bhell: "b_hell", iron: "b_iron", dodge: "b_dodge" };
const VOL = { swing: .35, roll: .4, dodge: .4 };
let ac, out, on = localStorage.getItem("battleSound") !== "off";
const buf = {}, last = {};
export const soundOn = () => on;
export function setSound(v) { on = v; localStorage.setItem("battleSound", v ? "on" : "off"); if (out) out.gain.value = v ? .7 : 0; }
export function unlock() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = on ? .7 : 0; out.connect(ac.destination); for (const k in FILES) fetch(`battle/snd/${FILES[k]}.mp3`).then((r) => r.arrayBuffer()).then((b) => ac.decodeAudioData(b)).then((b) => (buf[k] = b)).catch(() => {}); }
  if (ac.state === "suspended") ac.resume();
}
export function play(id, vol = 1, gap = .06) {
  if (!ac || !on || ac.currentTime - (last[id] ?? -9) < gap) return;
  last[id] = ac.currentTime;
  if (id.startsWith("mz_")) { try { window.LXSFX2?.fire(ac, out, id, { vol }); } catch { /* 合成失敗就安靜 */ } return; }
  const b = buf[id]; if (!b) return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol * (VOL[id] ?? .55); s.connect(g).connect(out); s.start();
}
