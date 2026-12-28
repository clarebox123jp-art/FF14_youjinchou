/* 小英雄招式專屬特效的播放器：照 data/fx.js 的對照表，把圖、位置、時間、音效排好。
   sheet(圖, x, y, 寬, 秒, 整個畫面, 跟著誰) 由 view.js 畫在戰場上；全螢幕的爆發用 fsfx.js 即時畫，第一次用到才載入。 */
import { BURST, ELT, SKILL, SND, TPL } from "./data/fx.js";
import { clip, loadClip } from "./sound.js";

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const tplOf = (code, el) => (code[0] === "F" ? [(ELT[el] || ELT.light)[code[1] === "A" ? 1 : 0], code.slice(2)] : [code.slice(0, 3), code.slice(3)]);
const segsOf = (key) => (SKILL[key] || []).filter((x) => typeof x === "string");
export const hasFx = (key) => !!(BURST[key] || segsOf(key).length);

/* 全體招式：原作把四個複製畫在同一張圖上，這裡一律拆開，每個目標各放一個。
   T 開頭的有現成的單體版；<名稱>_1 是拆出來的單一個，<名稱>_c 是原圖中間的主圖（蛋糕、天秤、龍捲風…），只放一次（tools/split.py 產生） */
const SINGLE = { T02: "T01", T04: "T03", T06: "T05", T08: "T07", T10: "T09", T12: "T11", T14: "T13", T16: "T15", T18: "T17", T25: "T24", T27: "T26", T29: "T28", T32: "T31" };
const CORE = new Set(["B06_enemy_all", "B15_enemy_all", "B20_ally_all", "B22_ally_all", "B27_enemy_all", "B28_ally_all", "B31_enemy_all", "B34_enemy_all"]);
const WHOLE = new Set(["B03_enemy_all"]);                                       // 整片夜空，本來就只有一張
const parts = (k) => (!/_all/.test(k) || WHOLE.has(k) ? [SINGLE[k] || k] : CORE.has(k) ? [k + "_1", k + "_c"] : [k + "_1"]);

const HALF = .5;                                                                 // 老師 12-28：出現在目標身上的特效一律縮小一半
let kit = null;
const loadKit = () => (kit ||= new Promise((ok) => { const s = document.createElement("script"); s.src = "battle/fsfx.js"; s.onload = () => ok(window.LXFS ? new Map(window.LXFS_RECIPES.map((r) => [r.id, r])) : null); s.onerror = () => { kit = null; ok(null); }; document.head.append(s); }));

/* 這一招自己的特效會不會放到受益的隊友身上；不會的（只有打敵人的圖、整個畫面的爆發）由 view.js 在每個受益者身上補通用的 */
export const reaches = (key) => { const b = BURST[key]; return b ? !!b.b?.some((s) => s[1] === "aa") : segsOf(key).some((c) => /(a1|az|s)$/.test(c)); };

/* 這一招要用到的圖（開場時先在背景下載） */
export function filesOf(key, el) {
  const b = BURST[key]; if (!b) return segsOf(key).flatMap((c) => parts(tplOf(c, el)[0]));
  return b.b ? b.b.flatMap((s) => parts(s[0])) : b.r ? [b.r] : [];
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
  const onFoe = (k, e, s) => sheet(k, e.x, e.y - (e.z || 0) - e.h * .5, Math.max(190, Math.min(420, e.h * 2.6)) * HALF, s, 0, e);
  /* 每個目標各放一個，地上的光圈對齊腳底；直的那種（_1）高是寬的兩倍 */
  const onEach = (k, L, s, gap = .07) => {
    const [one, core] = parts(k), tall = one.endsWith("_1");
    if (core && L.length) sheet(core, avg(L, "x"), avg(L, "y") - 70, 280, s);
    L.forEach((e, i) => later(Math.min(.35, i * gap), () => { const w = (tall ? Math.max(110, Math.min(230, e.h * 1.5)) : Math.max(180, Math.min(420, e.h * 2.6))) * HALF; sheet(one, e.x, e.y - (e.z || 0) - w * (tall ? .72 : .34), w, s, 0, e); }));
  };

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

  function skill(key, { u, el, foes, pals, aid = [], one = aid }) {
    let at = 0;
    segsOf(key).forEach((code, i, all) => {
      const [k, pos] = tplOf(code, el), [wide, ms, ...snd] = TPL[k], s = ms / 1000;
      if (i) at += Math.max(.45, TPL[tplOf(all[i - 1], el)[0]][1] / 1000 * .55);
      later(at, () => {
        sound(snd);
        // aid：這招真正幫到的人（被治療、救起、強化的隊友），one：其中只幫一兩位的那些。單體治療放在他們身上，不是放在施放者身上
        if (pos === "s" || pos === "a1") return (one.length ? one : aid.length ? aid : [u]).forEach((e, j) => later(j * .09, () => sheet(parts(k)[0], e.x, e.y - (e.z || 0) - 44, 210 * HALF, s, 0, e)));
        if (pos === "az") return onEach(k, aid.length ? aid : pals(), s);
        const L = foes().slice(0, pos === "e1" ? 1 : pos === "ez" ? 8 : 4);
        if (pos === "ez" && L.length) return onEach(k, L, s);
        if (!L.length) return sheet(parts(k)[0], u.x + u.dir * 110, u.y - 50, 220, s);
        L.forEach((e, j) => later(j * (pos === "eh" ? .15 : .09), () => onFoe(k, e, s)));
      });
    });
  }
  function burst(key, { u, foes, pals, quiet, aid = [] }) {
    const b = BURST[key]; b.s.forEach((s, i) => later(i * .18, () => sound(s)));
    const whole = (k, s) => sheet(k, 0, 0, 0, s, 1);
    if (b.f) { if (still || quiet && full) return; screen(b.f, () => {}); return; }
    if (b.r) return whole(b.r, b.ms / 1000);
    let at = 0;
    b.b.forEach(([k, who, ms]) => {
      const s = ms / 1000, n = who.startsWith("tm") ? +who.slice(2) || 1 : 0, gap = n > 6 ? .15 : .28;
      later(at, () => {
        const L = foes();
        if (who === "aa") onEach(k, aid.length ? aid : pals(), s);
        else if (who === "ta") { if (WHOLE.has(k) || !L.length) sheet(parts(k)[0], L.length ? avg(L, "x") : u.x + u.dir * 150, (L.length ? avg(L, "y") : u.y) - 40, WHOLE.has(k) ? 620 : 150, s); else onEach(k, L.slice(0, 8), s); }
        else if (n) for (let j = 0; j < n && L.length; j++) later(j * gap, () => onFoe(k, L[j % L.length], s));
        else if (who === "t1") L[0] ? onFoe(k, L[0], s) : sheet(k, u.x + u.dir * 140, u.y - 50, 260, s);
        else sheet(k, u.x, u.y - 50, 260 * HALF, s, 0, u);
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
