/* 進關前的下載畫面（作法照小英雄幻境迷宮的 mzPrepare）：先下載整包特效和音效，再載入這一關的圖。
   await loadGame({ title, code, wait, stage, host, back })
     title  標題的兩行文字；code 小人代號（data/men.js）；cls 職業，小人會拿著武器（可省略）
     wait   可省略，一起等的 Promise（例如讀等級），失敗不擋
     stage  (progress) => Promise，載入這一關；progress(完成數, 總數)
     host   可省略，畫面蓋在哪個元素上（預設整頁；元素要有 position）；back 是離開按鈕的字（預設「回選單」）
   回傳 true 可以開打，false 是按了離開按鈕。
   改了 fx/、snd/、foe/、map/ 裡的檔案，要重跑 tools/pack.py 更新 pack-list.js。 */
import { armedUrl } from "./arms.js";
const CACHE = "ff14-battle-pack-v1", base = new URL("./", import.meta.url), here = (f) => new URL(f, base).href;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, mb = (n) => (n / 1e6).toFixed(1) + " MB", nap = (t) => new Promise((r) => setTimeout(r, t));
let checked = false;   // 這次開網頁已經下載好，或選了先進入遊戲

/* 小人輪流做動作：正面走、跑、跳，側面走、跑、跳；每格 0.12 秒、12 格換一個 */
const POSES = [["walk", 0, "012301230123"], ["run", 0, "012301230123"], ["jump", 0, "000112223333"], ["walk", 2, "012301230123"], ["run", 2, "012301230123"], ["jump", 2, "000112223333"]], LIFT = [0, 0, 0, 10, 19, 25, 26, 24, 17, 8, 0, 0];
function runner(box, code, cls) {
  const man = box.querySelector(".ld-man"), sh = box.querySelector(".ld-sh"), pics = {}; let t = 0, over = false;
  // 先整張抓下來，下載到一半斷線小人也不會消失
  const load = async (s) => { try { const r = await fetch(here(`men/${code}_${s}.webp`)); if (r.ok && !over) { const u = pics[s] = URL.createObjectURL(await r.blob()); if (s === "walk") draw(); if (cls) { const im = new Image(); im.onload = () => { const w = !over && armedUrl(im, code, s, cls); if (w) { pics[s] = w; delete man.dataset.s; draw(); URL.revokeObjectURL(u); } }; im.src = u; } } } catch { /* 沒有小人也能下載 */ } };
  const draw = () => {
    let [s, row, f] = calm ? ["walk", 0, "0"] : POSES[Math.floor(t / 12) % 6]; const k = t % 12; let fr = +f[calm ? 0 : k], up = s === "jump" ? LIFT[k] : 0;
    if (!pics[s]) { s = "walk"; row = fr = up = 0; if (!pics[s]) return; }
    if (man.dataset.s !== s) { man.dataset.s = s; man.style.backgroundImage = `url("${pics[s]}")`; }
    man.style.backgroundPosition = `${fr * 100 / 3}% ${row * 50}%`; man.style.transform = `translateY(-${up}%)`; sh.style.opacity = 1 - up / 40;
  };
  (calm ? ["walk"] : ["walk", "run", "jump"]).forEach(load);
  const id = calm ? 0 : setInterval(() => { t++; draw(); }, 120); return () => { over = true; clearInterval(id); Object.values(pics).forEach((u) => URL.revokeObjectURL(u)); };
}

/* quick：不問要不要下載整包，直接進去（試玩用） */
export async function loadGame({ quick = false, title, code, cls, wait, stage, host = document.body, back = "回選單" }) {
  const box = document.createElement("section"); box.className = host === document.body ? "ld" : "ld in"; box.setAttribute("aria-label", "下載遊戲資源");
  box.innerHTML = '<div><div class="ld-hero" aria-hidden="true"><i class="ld-sh"></i><i class="ld-man"></i></div><strong></strong><p role="status">正在檢查遊戲資源…</p><progress hidden aria-label="下載進度"></progress><div class="ld-b"><button type="button" hidden></button><button type="button" hidden></button></div></div>';
  title.forEach((x, i) => box.querySelector("strong").append(...(i ? [document.createElement("br"), x] : [x])));
  const label = box.querySelector("p"), bar = box.querySelector("progress"), btns = [...box.querySelectorAll("button")], rest = [...host.children].filter((x) => x.tagName !== "SCRIPT" && !x.inert);
  host.append(box); rest.forEach((x) => (x.inert = true)); document.body.classList.add("ld-on"); const halt = runner(box, code, cls);
  box.addEventListener("keydown", (e) => { if (e.key !== "Escape") e.stopPropagation(); });   // 空白鍵、Enter 按按鈕，不要變成遊戲操作
  const say = (t, live) => { label.setAttribute("aria-live", live ? "polite" : "off"); label.textContent = t; };
  const ask = (msg, ...names) => { say(msg, true); btns.forEach((b, i) => { b.hidden = !names[i]; b.textContent = names[i] || ""; }); btns[0].focus(); return new Promise((ok) => btns.forEach((b, i) => (b.onclick = () => { btns.forEach((x) => (x.hidden = true)); ok(i); }))); };
  try {
    for (let again = false; !checked && !quick; again = true) {
      try { await pack({ say, ask, bar, again }); checked = true; } catch (e) { if (await ask(e.message || "下載未完成", "重新檢查並接續下載", "先進入遊戲")) checked = true; }
    }
    bar.hidden = true; say("載入中…", true); await Promise.race([Promise.resolve(wait).catch(() => {}), nap(2500)]);
    for (;;) {
      let timer, stuck; const idle = new Promise((_, no) => { stuck = () => { clearTimeout(timer); timer = setTimeout(() => no(Error("stuck")), 20000); }; }); stuck();
      try { await Promise.race([stage((n, all) => { stuck(); say(`載入中… ${Math.round(n / all * 100)}%`); }), idle]); return true; }
      catch (e) { console.warn("載入失敗", e); if (await ask("載入沒有完成，請確認網路。", "重試", back)) return false; say("載入中…", true); }
      finally { clearTimeout(timer); }
    }
  } finally { halt(); box.remove(); rest.forEach((x) => (x.inert = false)); document.body.classList.remove("ld-on"); }
}

function list() {
  return new Promise((ok, no) => { const s = document.createElement("script"); s.src = here("pack-list.js") + "?t=" + Date.now(); s.onload = () => ok(self.BT_PACK); s.onerror = () => no(Error("資源清單讀取失敗，請確認網路")); document.head.append(s); s.addEventListener("load", () => s.remove()); });
}
/* 沒有這項功能的瀏覽器（例如部分無痕視窗）就不下載整包，照舊邊玩邊載 */
async function worker() {
  if (!isSecureContext || !navigator.serviceWorker || !window.caches || !crypto.subtle) return false;
  try {
    const reg = await navigator.serviceWorker.register(here("pack-worker.js"), { scope: base.href, updateViaCache: "none" });
    for (let i = 0; i < 80; i++) { if (navigator.serviceWorker.controller) return true; if (i % 10 === 9) reg.active?.postMessage("claim"); await nap(100); }
  } catch (e) { console.warn("無法保存資源", e); }
  return false;
}
async function pack({ say, ask, bar, again }) {
  if (!location.href.startsWith(base.href)) return;      // 整包只有 battle/ 底下的網頁用得到（service worker 的範圍）；跨年問答、場景 PVP 不用等，直接載入
  const all = (await list()).map(([f, size, hash]) => ({ f, size, hash, url: `${here(f)}?btpack=${hash}` })); if (!await worker()) return;
  const cache = await caches.open(CACHE), stored = new Set((await cache.keys()).map((r) => r.url)), todo = all.filter((x) => !stored.has(x.url)), sum = (L) => L.reduce((s, x) => s + x.size, 0), total = sum(all), left = sum(todo);
  if (left) {
    if (!(again && stored.size) && await ask(`需要下載 ${mb(left)}，建議使用 Wi-Fi。請保持畫面開啟，中斷後可接續下載。`, todo.length < all.length ? "補齊遊戲資源" : "下載完整資源", "先進入遊戲")) return;
    navigator.storage?.persist?.().catch(() => {});
    const net = navigator.connection, slow = net?.saveData || navigator.deviceMemory <= 2 || /2g|3g/.test(net?.effectiveType || ""), t0 = performance.now(), bad = [];
    let done = total - left, painted = 0, quota = false; bar.hidden = false; bar.max = total;
    const paint = (force) => { const now = performance.now(); if (!force && now - painted < 160) return; painted = now; bar.value = done; const v = (done - total + left) / Math.max(1, (now - t0) / 1000); say(`已完成 ${mb(done)} / ${mb(total)}${v ? `　${mb(v)}/秒` : ""}`); };
    paint(true); todo.sort((a, b) => b.size - a.size);
    const one = async (x) => {
      const r = await fetch(x.url, { cache: "no-store", signal: AbortSignal.timeout(60000) }); if (!r.ok) throw Error(r.status);
      const data = await r.arrayBuffer(), sha = new Uint8Array(await crypto.subtle.digest("SHA-256", data)), code = Array.from(sha.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
      if (code !== x.hash) throw Error("檔案版本不同");
      await cache.put(x.url, new Response(data, { headers: { "Content-Type": r.headers.get("Content-Type") || "application/octet-stream" } })); done += x.size; paint();
    };
    await Promise.all(Array.from({ length: slow ? 3 : 8 }, async () => { while (todo.length && !quota && bad.length < 8) { const x = todo.pop(); try { await one(x); } catch (e) { if (e.name === "QuotaExceededError") quota = true; bad.push(x.f); console.warn("下載失敗", x.f, e); } } }));
    paint(true); if (quota) throw Error("儲存空間不足，請先清出空間。"); if (bad.length) throw Error(`還有 ${mb(total - done)} 沒下載完，請確認網路。`);
  }
  const keep = new Set(all.map((x) => x.url)); for (const u of stored) if (!keep.has(u)) await cache.delete(u);
}
