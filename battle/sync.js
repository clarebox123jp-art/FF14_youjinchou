/* 連線對戰的同步（不碰資料庫和畫面，node 也能跑）。
   做法：每台電腦用同樣的種子各自算同一場戰鬥，只交換按鍵。房主每 1/20 秒把大家這段時間的按鍵包成一「格」（3 個 1/60 秒），
   大家照順序播放每一格，所以畫面一定一樣，傳的資料也很少；晚進來或斷線回來的人從第一格快轉就追得上。
   一格的寫法：「座位:x,y,防禦,攻擊,按住的招式（用滑鼠瞄準加 4、唱滿後等放開加 8）,瞄準x,瞄準y:這格按下的鍵」用分號隔開；「座位+」換人操作、「座位-」換電腦操作、「#刻=檢查碼」用來確認大家算的一樣。
   「座位@誰」是換人坐這個位子（online.js 用，這裡只取消他的準備確認）。開戰前的準備確認也是一個按鍵（ready），全員按完再倒數 5 秒，戰鬥才開始往前走（ready.js）。座位：d、e 是龍王，0～7 是勇者。亂數和數學函式都要用固定的（dmath.js），引擎裡不可以用 Math.random */
import { createBattle } from "./engine.js";
import { createGate } from "./ready.js";
import { DRAGON_KEYS } from "./data/dragons.js";

export const PER = 3, SEATS = ["d", "e", 0, 1, 2, 3, 4, 5, 6, 7];
const DT = 1 / 60, CHECK = 120, KEYS = [...new Set(["atk", "jump", "roll", "active1", "active2", "burst", ...DRAGON_KEYS.map((x) => x.k), "rescue", "ready", "sit"])], ART = ["active1", "active2", "burst"];
const random = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const seatNo = (k) => (k === "d" || k === "e" ? k : +k);
const int = (v, a, z) => Math.max(a, Math.min(z, Math.round(+v) || 0));

/* 這台電腦的按鍵 → 字串；press 是這段時間按下的鍵 */
export const encode = (i, press) => `${int(i.x * 8, -8, 8)},${int(i.y * 8, -8, 8)},${+!!i.guard},${+!!i.atk},${ART.indexOf(i.hold) + 1 + (i.aim?.free ? 4 : 0) + (i.hold && i.keep ? 8 : 0)},${i.aim ? `${int(i.aim.x, 0, 999)},${int(i.aim.y, 0, 999)}` : ","}:${press.map((k) => KEYS.indexOf(k)).filter((k) => k >= 0).join(".")}`;
/* 別人送來的字串格式不對就不收 */
export const valid = (s) => typeof s === "string" && /^-?\d,-?\d,[01],[01],(?:\d|1[0-5]),\d{0,3},\d{0,3}:(\d{1,2}(\.\d{1,2}){0,7})?$/.test(s);

/* cfg：{ seed, dk 龍王（兩隻時是陣列）, lv, party 1～8 個人, humans 由人操作的座位, ready 開打前要不要準備確認 } */
export function createSync({ seed, dk, lv, party, humans, ready = false }, on = () => {}) {
  const dks = [dk].flat(); let tick = 0, mute = false; const want = {}, marks = new Map();
  const b = createBattle({ role: "dragon", map: dks[0], party, foeLv: lv, rng: random(seed), humans, on: (t, d) => { if (!mute || t === "over") on(t, d); } });
  const gate = ready ? createGate(() => SEATS.filter((k) => { const u = b.seat(k); return u && !u.ai && !gate.ok.has(k); }).length) : null;
  function press(k, key) { if (key === "ready") { gate?.ok.add(k); return; } if (gate && gate.ph !== "go") return; const u = b.seat(k); if (!u || u.ai || b.act(u, key)) return; if (!ART.includes(key)) want[k] = { key, t: .25 }; else if (u.act || u.hurt > .1) want[k] = { key, t: .4 }; }
  function read(frame) {
    for (const s of frame.split(";")) {
      const k = seatNo(s[0]), u = SEATS.includes(k) && b.seat(k); if (!u) continue;
      if (s[1] === "+" || s[1] === "-") { b.drive(k, s[1] === "+"); delete want[k]; continue; }
      if (s[1] === "@") { gate?.ok.delete(k); continue; }
      if (s[1] !== ":" || u.ai || !valid(s.slice(2))) continue;
      const [a, p] = s.slice(2).split(":"), [x, y, g, atk, h, ax, ay] = a.split(",");
      Object.assign(u.input, { x: x / 8, y: y / 8, guard: g === "1", atk: atk === "1", hold: ART[h % 4 - 1] || null, keep: h > 7, aim: ax ? { x: +ax, y: +ay, free: !!(h & 4) } : null });
      if (p) for (const q of p.split(".")) if (KEYS[q]) press(k, KEYS[q]);
    }
  }
  /* 目前狀態的檢查碼 */
  function hash() { const f = new Float64Array(2), v = new Uint32Array(f.buffer); let h = 2166136261; for (const u of b.units) { f[0] = u.x + u.y * 1024; f[1] = u.hp + (u.mp || 0) * 4096; for (const x of v) h = Math.imul(h ^ x, 16777619); } return (h >>> 0).toString(36); }
  return {
    b, gate, start: () => b.start([dks]), get tick() { return tick; }, get mute() { return mute; }, set mute(v) { mute = v; }, marks,
    /* 走一刻（1/60 秒）；frame 只在每格的第一刻給 */
    step(frame) {
      if (frame) read(frame);
      if (!gate || gate.step(DT)) { for (const k in want) { const w = want[k], u = b.seat(seatNo(k)); if (!u || u.ai || b.act(u, w.key) || (w.t -= DT) <= 0) delete want[k]; }
      b.step(DT); }
      if (++tick % CHECK === 0) { marks.set(tick, hash()); marks.delete(tick - CHECK * 20); }
    },
  };
}
