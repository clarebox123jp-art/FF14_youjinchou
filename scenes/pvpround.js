/* 場景裡的 PVP 規則（不碰資料庫和畫面，node 也能跑）。每台電腦用同樣的種子和按鍵各自算，結果一定一樣（做法同 ox/round.js）。
   ‧ 只有自己打開 PVP 的人會在這裡，每個人自己一邊，其他人都打得到
   ‧ 倒下後 BACK 秒自己站起來、HP 補滿，剛進來和剛站起來有 SAFE 秒打不到人也不會被打；別人也可以按 F 急救
   ‧ 有人加入就重新開始一段（位置、HP、MP、能量、冷卻、戰績接著算），離開只是把他拿掉
   這裡不可以用 Math.random 和內建的 sin、atan2（用 battle/dmath.js） */
import { createBattle } from "../battle/engine.js";
import { DMath as Math } from "../battle/dmath.js";
import { decode, seatNo, valid, ART } from "../ox/wire.js";

export const DT = 1 / 60, BACK = 6, SAFE = 3, AIM = .8;      // AIM：瞄準位置縮小後才送，場景比舞台大，不縮會超出 wire.js 的範圍
/* 數值由 Claude 訂，用 tests/pvpsim.mjs 量過：會員的招式是照打怪設計的，直接打人兩三下就倒，所以傷害打折；控場最多 HOLD 秒，解開後 CALM 秒內不會再中 */
export const DMG = .4, HOLD = 2, CALM = 4;
export const CALMED = 10;      // 幾秒沒有打到人、也沒被打，就算脫離戰鬥（音樂換回場景的）
const random = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = globalThis.Math.imul(a ^ a >>> 15, 1 | a); t = t + globalThis.Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const r1 = (v) => globalThis.Math.round(v * 10) / 10;

/* cfg：{ seed, map, size, keys, seats [[bot, x, y, HP 幾成, MP, 能量, 冷卻1, 冷卻2, 打倒幾人, 倒下幾次, 倒下多久了（-1 是站著）, 1 是坐著, 第幾場架, 開打多久了, 還有幾秒算脫離]], party }；free(x, y) 站不站得住；wet(x, y) 是不是水裡，走路變慢 */
export function createPvp(cfg, free, on = () => {}, wet = null) {
  let mute = false, tick = 0; const marks = new Map(), want = {}, wars = {};
  const b = createBattle({ map: cfg.map, party: cfg.party, foeLv: 5, rng: random(cfg.seed), on: (k, d) => { if (k === "kill") score(d); else if (k === "hit") clash(d); if (!mute) on(k, d); }, crowd: { ffa: true, free, wet, dmg: DMG, hold: HOLD, calm: CALM, size: cfg.size, at: cfg.seats.map((s) => [s[1], s[2]]), aid: { t: 3, hp: .4 } } });
  b.waves = null; b.skySaid = 1; const men = b.units.slice();
  men.forEach((u, i) => {
    const [bot, , , hp, mp, en, c1, c2, ko, out, dead, sit, war, age, left] = cfg.seats[i]; u.no = i; u.key = cfg.keys[i]; u.bot = !!bot; u.face = 0; u.ko = ko; u.out = out; b.drive(i, !bot);
    u.hp = globalThis.Math.max(1, globalThis.Math.round(u.mh * hp)); u.mp = globalThis.Math.min(u.mm, mp); u.en = en; if (c1) u.cd.active1 = c1; if (c2) u.cd.active2 = c2;
    if (dead >= 0) Object.assign(u, { alive: false, hp: 0, deadT: -dead }); else { shield(u); u.sit = !!sit && !u.ai; }
    if (left > 0) { u.war = wars[war] ||= { id: war, t0: -age }; u.warT = left; }
  });
  /* 打起來了：互相打到的人是同一場架，聽同一首音樂；兩場架碰在一起就併成先開打的那一場。id 每台電腦算出來都一樣，用來挑曲子 */
  function clash({ u, src }) {
    if (!u.man || !src?.man || u === src) return; const on = (x) => (x.war && x.warT > b.time ? x.war : null), p = on(src), q = on(u); let w = p && q ? (p.t0 < q.t0 || p.t0 === q.t0 && p.id <= q.id ? p : q) : p || q;
    if (!w) { const id = ((cfg.seed >>> 0) + tick * 7919 + u.no * 101) % 99991; w = wars[id] = { id, t0: b.time }; } else if (p && q && p !== q) for (const x of men) if (on(x) && x.war !== w && (x.war === p || x.war === q)) x.war = w;
    src.war = u.war = w; src.warT = u.warT = b.time + CALMED;
  }
  function shield(u) { u.safe = true; u.safeT = b.time + SAFE; }
  function score({ u, src }) { if (!u.man || u.gone) return; u.out++; if (src?.man && src !== u) { src.ko++; if (!mute) on("pvp", { k: "ko", u, src }); } }
  function gone(u, v) { if (!!u.gone === v) return; u.gone = v; u.hidden = v; if (u.carry) u.carry.end = 0; u.act = u.chg = null; if (!v) { if (!u.alive) b.revive(u, 1); u.hp = u.mh; shield(u); } b.drive(u.no, !v); if (v) { u.ai = false; u.input = { x: 0, y: 0 }; u.safe = true; u.safeT = Infinity; b.tele = b.tele.filter((k) => k.src !== u); } }
  function press(u, key) { if (u.ai || u.gone || b.act(u, key)) return; if (!ART.includes(key)) want[u.no] = { key, t: .25 }; else if (u.act || u.hurt > .1) want[u.no] = { key, t: .4 }; }
  function readFrame(f) {
    for (const s of f.split(";")) {
      const c = s[0]; if (c === "-" || c === "+") { const u = men[seatNo(s[1])]; if (u && !u.bot) { gone(u, c === "-"); delete want[u.no]; } continue; }
      const u = men[seatNo(c)], v = s.slice(1); if (!u || u.ai || u.gone || !valid(v)) continue; const d = decode(v), a = d.aim && { ...d.aim, x: d.aim.x / AIM, y: d.aim.y / AIM }; Object.assign(u.input, { x: d.x, y: d.y, guard: d.guard, atk: d.atk, hold: d.hold, keep: d.keep, aim: a }); for (const k of d.keys) press(u, k);
    }
  }
  function hash() { const f = new Float64Array(2), v = new Uint32Array(f.buffer); let h = 2166136261; for (const u of b.units) { f[0] = u.x + u.y * 1024; f[1] = u.hp + (u.mp || 0) * 4096; for (const x of v) h = globalThis.Math.imul(h ^ x, 16777619); } return (h >>> 0).toString(36); }
  return {
    b, men, marks, ph: "pvp", get tick() { return tick; }, get mute() { return mute; }, set mute(v) { mute = v; },
    step(f) {
      if (f) readFrame(f); tick++;
      for (const k in want) { const w = want[k], u = men[k]; if (u.ai || u.gone || b.act(u, w.key) || (w.t -= DT) <= 0) delete want[k]; }
      b.step(DT);
      for (const u of men) { if (u.gone) continue; if (!u.alive && b.time - u.deadT > BACK) b.revive(u, 1); if (u.alive !== u.was) { if (u.alive && u.was === false) shield(u); u.was = u.alive; } if (u.safe && b.time > u.safeT) u.safe = false; }
      if (tick % 240 === 0) { marks.set(tick, hash()); marks.delete(tick - 2400); }
    },
    /* 重新開始一段時接著用的狀態 */
    save: (u) => [u.bot ? 1 : 0, globalThis.Math.round(u.x), globalThis.Math.round(u.y), r1(u.hp / u.mh * 10) / 10, r1(u.mp), r1(u.en), r1(globalThis.Math.max(0, u.cd.active1 || 0)), r1(globalThis.Math.max(0, u.cd.active2 || 0)), u.ko, u.out, u.alive ? -1 : r1(b.time - u.deadT), ...(u.warT > b.time ? [u.sit ? 1 : 0, u.war.id, r1(b.time - u.war.t0), r1(u.warT - b.time)] : u.sit ? [1] : [])],
  };
}
