/* 小英雄招式專屬特效的播放器：照 data/fx.js 的對照表，把圖、位置、時間、音效排好。
   sheet(圖, x, y, 寬, 秒) 由 view.js 畫在戰場上；全螢幕的爆發用 fsfx.js 即時畫，第一次用到才載入。 */
import { BURST, ELT, SKILL, SND, TPL } from "./data/fx.js";
import { clip, loadClip } from "./sound.js";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tplOf = (code, el) => (code[0] === "F" ? [(ELT[el] || ELT.light)[code[1] === "A" ? 1 : 0], code.slice(2)] : [code.slice(0, 3), code.slice(3)]);
const segsOf = (key) => (SKILL[key] || []).filter((x) => typeof x === "string");
export const hasFx = (key) => !!(BURST[key] || segsOf(key).length);

let kit = null;
const loadKit = () => (kit ||= new Promise((ok) => { const s = document.createElement("script"); s.src = "battle/fsfx.js"; s.onload = () => ok(window.LXFS ? new Map(window.LXFS_RECIPES.map((r) => [r.id, r])) : null); s.onerror = () => { kit = null; ok(null); }; document.head.append(s); }));

/* 這一招要用到的圖（開場時先在背景下載） */
export function filesOf(key, el) {
  const b = BURST[key]; if (!b) return segsOf(key).map((c) => tplOf(c, el)[0]);
  return b.b ? b.b.map((s) => s[0]) : b.r ? [b.r] : [];
}
export function warm(key, el) {
  const b = BURST[key]; if (b?.f && !still) loadKit();
  for (const [s] of b ? b.s : segsOf(key).map((c) => [TPL[tplOf(c, el)[0]][2]])) if (SND[s]) loadClip(SND[s]);
}

export function createFx({ sheet, host }) {
  let line = [], full = null, loading = false;                                   // line：排隊中的片段，跟著遊戲時間走（暫停時也會停）
  const later = (t, f) => (t > 0 ? line.push({ t, f }) : f());
  const sound = ([s, vol, fade]) => clip(SND[s], vol, fade);
  const avg = (L, k) => L.reduce((s, e) => s + e[k], 0) / L.length;
  const onFoe = (k, e, s) => sheet(k, e.x, e.y - (e.z || 0) - e.h * .5, Math.max(190, Math.min(420, e.h * 2.6)), s);

  /* 全螢幕配方：畫布放在戰場和按鈕中間；太慢會自動降低解析度 */
  async function screen(id, onBack) {
    loading = true; const all = await loadKit(), rec = all?.get(id); loading = false; if (!rec) return onBack();
    stop();
    const cv = document.createElement("canvas"), g = cv.getContext("2d"), B = window.LXFS.build(rec), W = host.clientWidth, H = host.clientHeight, w = Math.max(W, Math.min(H * 16 / 9, W * 2)), small = matchMedia("(pointer: coarse)").matches;
    const size = (px) => { cv.width = Math.round(px); cv.height = Math.round(px * 9 / 16); };
    size(Math.max(640, Math.min(small ? 960 : 1600, w * Math.min(2, devicePixelRatio || 1)))); cv.style.width = w + "px"; host.append(cv);
    full = { cv, g, B, rec, t: 0, n: 0, cost: 0, size };
  }
  function stop() { if (full) { full.cv.remove(); full = null; } }

  function skill(key, { u, el, foes, mul = 1 }) {
    let at = 0;
    segsOf(key).forEach((code, i, all) => {
      const [k, pos] = tplOf(code, el), [wide, ms, ...snd] = TPL[k], s = ms / 1000;
      if (i) at += Math.max(.45, TPL[tplOf(all[i - 1], el)[0]][1] / 1000 * .55);
      later(at, () => {
        sound(snd);
        if (pos === "s" || pos === "a1" || pos === "az" && wide < 2) return sheet(k, u.x, u.y - 44, 210, s);
        const L = foes().slice(0, pos === "e1" ? 1 : wide > 1 ? 6 : 4);
        if (wide > 1 && (pos === "ez" || pos === "az")) { const c = pos === "ez" && L.length ? { x: avg(L, "x"), y: avg(L, "y") } : u; return sheet(k, c.x, c.y - 40, Math.min(760, 560 * mul), s); }
        if (!L.length) return sheet(k, u.x + u.dir * 110, u.y - 50, 220, s);
        L.forEach((e, j) => later(j * (pos === "eh" ? .15 : .09), () => onFoe(k, e, s)));
      });
    });
  }
  function burst(key, { u, foes, quiet }) {
    const b = BURST[key]; b.s.forEach((s, i) => later(i * .18, () => sound(s)));
    const whole = (k, s) => sheet(k, 0, 0, 0, s, 1);
    if (b.f) { if (still || quiet && full) return; screen(b.f, () => {}); return; }
    if (b.r) return whole(b.r, b.ms / 1000);
    let at = 0;
    b.b.forEach(([k, who, ms]) => {
      const s = ms / 1000, n = who.startsWith("tm") ? +who.slice(2) || 1 : 0, gap = n > 6 ? .15 : .28;
      later(at, () => {
        const L = foes();
        if (who === "ta") sheet(k, L.length ? avg(L, "x") : u.x + u.dir * 150, (L.length ? avg(L, "y") : u.y) - 40, 620, s);
        else if (n) for (let j = 0; j < n && L.length; j++) later(j * gap, () => onFoe(k, L[j % L.length], s));
        else if (who === "t1") L[0] ? onFoe(k, L[0], s) : sheet(k, u.x + u.dir * 140, u.y - 50, 260, s);
        else sheet(k, u.x, u.y - 50, who === "s" ? 260 : 560, s);
      });
      at += Math.max(.5, (n ? (n - 1) * gap + s * .6 : s * .55));
    });
  }
  return {
    play(key, o) { if (BURST[key]) burst(key, o); else skill(key, o); },
    step(dt) {
      const now = line.filter((x) => (x.t -= dt) <= 0); if (now.length) { line = line.filter((x) => x.t > 0); now.forEach((x) => x.f()); }
      if (!full) return; const f = full; f.t += dt; if (f.t > f.rec.dur) return stop();
      const a = performance.now(); try { window.LXFS.draw(f.g, f.B, f.t, f.cv.width / 1920); } catch { return stop(); }
      if (f.n < 6) { f.cost += performance.now() - a; if (++f.n === 6 && f.cost / 6 > 22) f.size(Math.max(560, f.cv.width * .65)); }
    },
    get loading() { return loading; },
    clear() { line = []; stop(); },
  };
}
