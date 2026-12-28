/* 場景 PVP 打起來時的音樂：參戰的人換成小英雄鬥技場的曲子，脫離戰鬥後淡回場景音樂（使用者 2026-12-28）
   ‧ 同一場架的人聽到同一首、同一段：曲子用 pvpround.js 算的 war.id 挑，從 war.age 的位置開始放，不用另外傳資料
   ‧ 音樂開關和音量照網站原本的（main.js 的 bgm、audioBtn）：關掉音樂就兩首都不放。場景音樂只是音量淡到 0，還在播，淡回來才不會重頭開始
   ‧ 三首是鬥技場開打時實際用的（game_battle.js 的 ARENA_BATTLE_BGM_LIST）。照原作洗牌後一首接一首，結尾都有淡出，不能單曲循環 */
export const ARENA = [["scenes/bgm/arena1.mp3", 139.96], ["battle/snd/mz_rage.m4a", 125.77], ["scenes/bgm/arena3.m4a", 96.2]];      // [檔案, 幾秒]；鬥技場戰鬥BGM01、02、03，02 網站本來就有
const FADE = .8;      // 淡入淡出幾秒，照鬥技場

/* 開打 age 秒時放哪一首、放到第幾秒 */
export function songAt({ id, age }) {
  const n = ARENA.length, way = Math.floor(id / n) % 2 ? 1 : n - 1; let t = age % ARENA.reduce((s, x) => s + x[1], 0), i = id % n;
  for (; t >= ARENA[i][1]; i = (i + way) % n) t -= ARENA[i][1]; return { file: ARENA[i][0], at: t };
}

export function createWarBgm(war) {
  if (typeof bgm === "undefined") return { get now() { return null; } };
  const a = new Audio(); a.preload = "auto"; let cur = null, k = 0, last = performance.now();
  const base = () => { const v = parseInt(localStorage.getItem("bgmVol"), 10); return (Number.isFinite(v) ? v : Math.round(BGM_VOLUME * 100)) / 100; };
  setInterval(() => {
    const now = performance.now(), dt = Math.min(.3, (now - last) / 1000), w = war(), on = !bgm.paused; last = now;
    if (!w && !k && !cur) return;
    const file = w && songAt(w).file, swap = file && cur && cur !== file && !a.ended, up = file && on && !swap && !a.error;
    k = Math.max(0, Math.min(1, k + (up ? dt : -dt) / FADE)); if (!on) k = 0;
    if (file && on && (!cur || cur !== file && (!swap || !k))) { cur = file; a.src = new URL(file, document.baseURI).href; a.onloadedmetadata = () => { const n = war(); if (n) { const p = songAt(n); if (p.file === cur && p.at > .5) a.currentTime = p.at; } }; a.play().catch(() => {}); }
    if (!k && (!on || !file) && cur) { a.pause(); cur = null; }
    const v = base(); a.volume = Math.min(1, v * k); bgm.volume = v * (1 - k);
  }, 60);
  return { get now() { return cur && k > 0 ? cur : null; }, a };
}
