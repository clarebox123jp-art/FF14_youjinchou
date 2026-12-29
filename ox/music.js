/* 舞台的配樂：任何時候只放一首。要換歌時先把正在放的淡掉（約 0.4 秒），完全停了才放下一首
   使用者 2026-12-29：「音樂有不正常重疊的問題」。原因有兩個：網站本身的背景音樂（main.js 的 bgm，和問答音樂是同一首）在舞台上沒有停，舞台又把它的按鈕藏起來關不掉；頒獎的勝利曲和問答音樂同時放。
   want() 傳回現在該放什麼：{ k: 曲名, vol, src?, from?, end? } 或 null。src 換檔、end 到這一秒就繞回開頭（檔尾有空白時用）。next 是先下載的檔案 */
import { soundOn } from "../battle/sound.js";
export function createMusic(want) {
  const L = {}, site = () => (typeof bgm === "undefined" ? null : bgm); let id = 0, was = false, cur = null;
  const get = (w) => { const a = (L[w.k] ||= Object.assign(new Audio(), { preload: "auto", volume: 0 })); a.loop = !w.once; if (w.src && a.file !== w.src) { a.pause(); a.file = w.src; a.src = w.src; a.bad = false; a.onerror = () => { a.bad = true; }; } return a; };
  function tick() {
    const s = site(); if (s && !s.paused) { s.pause(); was = true; }      // 網站的背景音樂讓給舞台，離開舞台再接著放
    let w = soundOn() ? want() : null; if (w?.next) { const a = L[w.next.k]; if (!a || a.paused) get(w.next); }
    let a = w && get(w); if (a?.bad && w.or) { w = w.or; a = get(w); }
    let busy = false; for (const o of Object.values(L)) if (o !== a && !o.paused) { const v = o.volume; o.volume = Math.max(0, v - .08); if (o.volume < .005 || o.volume === v) { o.pause(); o.volume = 0; } else busy = true; }      // iPhone 不能調音量，直接停
    if (!a) { cur = null; return; }
    if (busy) return;
    if (cur !== w.k) { cur = w.k; if (w.fresh && a.currentTime) a.currentTime = 0; }
    if (w.end && a.currentTime > w.end) a.currentTime = 0;
    a.volume = Math.min(w.vol, a.volume + .05); if (a.paused && !(w.once && a.ended)) a.play().catch(() => {});      // 瀏覽器要等玩家按過一下才准出聲，被擋下來就等下一次按
  }
  for (const k of ["pointerdown", "keydown"]) addEventListener(k, () => { if (id) setTimeout(() => id && tick(), 0); }, { passive: true });
  return {
    on() { clearInterval(id); id = setInterval(tick, 100); tick(); },
    off() { clearInterval(id); id = 0; cur = null; for (const a of Object.values(L)) { a.pause(); a.volume = 0; } if (was) { was = false; if (localStorage.getItem("musicOn") === "true") site()?.play().catch(() => {}); } },
    tick, ended: (k) => !!L[k]?.ended, /* 測試用：現在有聲音的曲子 */ get playing() { const s = site(); return [...Object.entries(L).filter(([, a]) => !a.paused).map(([k, a]) => [k, a.file, +a.volume.toFixed(2)]), ...(s && !s.paused ? [["site", "", s.volume]] : [])]; },
  };
}
