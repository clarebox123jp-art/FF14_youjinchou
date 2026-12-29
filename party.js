/* ============================================================
   近期團康活動  party.js：全站共用
   ‧ 活動開始前 AHEAD 天到結束，「祭典活動」書籤（和首頁那張書籤）掛上會動的標籤
   ‧ 祭典活動頁：這個活動的卡片移到最前面（行事曆前面）、加大、放熱鬧特效；結束後自動恢復原順序
   ‧ signup: true 的活動，卡片下面有「報名參加」（報名視窗在 signup.js，名單和行事曆同一份 calendarRsvp）
   ‧ 活動來源：下面的 LIST，加上行事曆裡名稱對得到網頁遊戲的活動（calendar/party.json，每小時自動整理，對照表在 calendar/build-ics.mjs）
   ‧ 預覽：網址加 ?partynow=2026-12-31T21:00（台灣時間）就能看到那個時間的樣子
   ============================================================ */
(() => {
  /* ★ 開始前幾天就算「近期活動」，改這個數字就好 */
  const AHEAD = 3;
  /* ★ 手動加活動：id 不能和別的活動重複（英數字，報名名單靠它分）；page 是卡片的連結；time 還沒決定就留空；end 是結束的日期和時間；cap 是名額；plan 是時間說明、prize 是獎品、rule 是名次算法，都可以不寫 */
  const LIST = [
    { id: "ox20261231", page: "ox/index.html", date: "2026-12-31", time: "23:00", end: "2027-01-01T01:00", cap: 50, plan: "23:00 開放進場和暖身，23:05 正式開賽", prize: "知識榜第一名 100 萬 Gil、第二名 80 萬 Gil、第三名 60 萬 Gil，參加獎 20 萬 Gil；鬥士獎 3 名（最強輸出、最佳守護、最佳救援）各 30 萬 Gil；答對的人可以撿福袋（每個 1,000 Gil）和元寶（每個 3,000 Gil），撿多少領多少；最後福引抽獎每人轉一次：金珠 5 顆是商城任選（骸梅十穗贊助），白珠 5 萬 Gil，和參加獎都可以領", rule: "知識榜名次只看答對題數，同分加賽，仍同分就平分獎金；答滿 10 題就有參加獎和抽獎資格，最後由主辦人確認。", signup: true },
  ];

  const root = new URL(".", document.currentScript.src), MIN = 6e4, DAY = 864e5, at = (s) => Date.parse(s + ":00+08:00");
  const fake = at(new URLSearchParams(location.search).get("partynow") || ""), skew = fake ? fake - Date.now() : 0, now = () => Date.now() + skew;
  const day0 = (t) => Math.floor((t + 8 * 60 * MIN) / DAY);      // 台灣的第幾天
  const from = (e) => at(`${e.date}T${e.time || "00:00"}`), till = (e) => e.end ? at(e.end) : e.time ? from(e) + 180 * MIN : at(e.date + "T23:59");
  /* live 進行中、soon 即將開始、later 還早、over 結束。時間還沒決定時，當天只說「就在今天」 */
  const state = (e, t = now()) => t >= till(e) ? "over" : (e.time ? t >= from(e) : day0(t) > day0(from(e))) ? "live" : day0(from(e)) - day0(t) <= AHEAD ? "soon" : "later";
  const when = (e) => { const d = day0(from(e)) - day0(now()); return state(e) === "live" ? "進行中！" : d > 1 ? `再 ${d} 天` : d === 1 ? "就在明天" : e.time ? `今天 ${e.time}` : "就在今天"; };
  const date = (e) => { const [y, m, d] = e.date.split("-").map(Number); return `${m}/${d}（${"日一二三四五六"[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}）${e.time ? " " + e.time : ""}`; };

  let all = LIST;
  const soon = () => all.filter((e) => /live|soon/.test(state(e))).sort((a, b) => from(a) - from(b));
  const merge = (cal) => {
    all = LIST.map((e) => { const c = cal.find((x) => x.page === e.page && x.date === e.date); return c && !e.time ? { ...e, time: c.time } : e; });
    all.push(...cal.filter((c) => !LIST.some((e) => e.page === c.page && e.date === c.date)));
  };
  window.yjcParty = { get list() { return all; }, begun: (e) => state(e) !== "over" && day0(now()) >= day0(from(e)), state, when, date, now, root };

  /* ---------- 書籤標籤 ---------- */
  function tags() {
    const e = soon()[0], text = e ? when(e) : "";
    for (const a of document.querySelectorAll('.nav-links a[href$="events.html"], .portal[href$="events.html"], .nav-toggle')) {
      if (!e) { a.removeAttribute("data-party"); continue; }
      a.dataset.party = a.className.includes("nav-toggle") ? "活動" : text; a.toggleAttribute("data-live", state(e) === "live");
    }
  }

  /* ---------- 祭典活動頁的卡片 ---------- */
  const el = (tag, cls, ...kids) => { const x = document.createElement(tag); if (cls) x.className = cls; x.append(...kids); return x; };
  const spots = new Map();      // 卡片原本的位置，活動結束後放回去
  const loadSign = () => import(new URL("signup.js", root).href);
  function fx() {
    const box = el("span", "pt-fx"); box.setAttribute("aria-hidden", "true");
    const hue = ["#e8483a", "#f6c445", "#ff9eb5", "#5fb8c9", "#fff3cf"];
    for (let i = 0; i < 22; i++) { const p = el("i"); p.style.cssText = `left:${(i * 37 + 9) % 100}%;background:${hue[i % 5]};--d:${3.6 + (i * 7) % 5 * .55}s;--w:${-((i * 13) % 50) / 10}s;--x:${(i % 2 ? 1 : -1) * (10 + (i * 11) % 34)}px`; box.append(p); }
    return box;
  }
  function wrap(e, list) {
    const a = [...list.querySelectorAll("a")].find((x) => x.getAttribute("href") === e.page); if (!a) return null;
    if (a.parentNode !== list) return a.parentNode;
    const mark = document.createComment(e.page), box = el("div", "ev-card pt-card"); a.replaceWith(mark); spots.set(box, mark);
    a.classList.remove("ev-card"); a.classList.add("pt-in"); box.append(a); mark.after(box); return box;
  }
  function cards() {
    const list = document.getElementById("evList"); if (!list) return;
    const used = new Set(), hot = soon();
    for (const e of all.filter((x) => state(x) !== "over").sort((a, b) => from(a) - from(b))) {
      const on = hot.includes(e); if (!on && !e.signup) continue;
      const box = wrap(e, list); if (!box || used.has(box)) continue; used.add(box);
      if (box.classList.contains("is-hot") !== on) {
        box.classList.toggle("is-hot", on); box.querySelector(".pt-fx")?.remove(); box.querySelector(".pt-flag")?.remove();
        if (on) box.append(fx(), el("span", "pt-flag"));
      }
      if (on) { const f = box.querySelector(".pt-flag"); f.textContent = (state(e) === "live" ? "" : "近期活動・") + when(e); f.toggleAttribute("data-live", state(e) === "live"); }
      if (e.signup && box.dataset.ev !== e.id) {
        box.querySelector(".pt-foot")?.remove(); box.dataset.ev = e.id;
        const b = el("button", "pt-join sfx", "報名參加"), n = el("span", "pt-count", date(e)); b.type = "button";
        b.onclick = async () => { b.disabled = true; try { (await loadSign()).openSignup(e.id); } catch (x) { console.error(x); n.textContent = "報名視窗打不開，請重新整理再試。"; } b.disabled = false; };
        box.append(el("div", "pt-foot", n, b));
      }
    }
    for (const [box, mark] of spots) if (!used.has(box)) { const a = box.querySelector(".pt-in"); a.classList.remove("pt-in"); a.classList.add("ev-card"); box.remove(); mark.replaceWith(a); spots.delete(box); }
    /* 近期的排最前面，最快開始的第一個；其他的放回原位 */
    let last = null;
    for (const e of hot) { const box = list.querySelector(`.pt-card.is-hot > a[href="${e.page}"]`)?.parentNode; if (!box || box === last) continue; if (last ? last.nextElementSibling !== box : list.firstElementChild !== box) last ? last.after(box) : list.prepend(box); last = box; }
    for (const [box, mark] of spots) if (!box.classList.contains("is-hot") && mark.nextSibling !== box) mark.after(box);
  }

  const css = el("style"); css.textContent = `
[data-party]{--pt:linear-gradient(180deg,#ff6a4d,#c81f1f)}
.nav .nav-links a[data-party]::before,.portal[data-party]::before,.nav-toggle[data-party]::before{content:attr(data-party);position:absolute;z-index:3;box-sizing:border-box;width:max-content;padding:.32em .7em;border:2px solid #ffe08a;border-radius:99px;
  background:var(--pt);color:#fffbe6;font:700 15px/1.1 "Noto Sans TC",sans-serif;letter-spacing:.02em;text-shadow:none;white-space:nowrap;pointer-events:none;box-shadow:0 2px 8px #a8121280;transform-origin:50% 100%;animation:pt-hop 1.8s ease-in-out infinite}
.nav .nav-links a[data-party]::before{left:4px;top:calc(100% - 7px)}
.nav .nav-links a[data-party]{z-index:2}
.nav-toggle[data-party]{position:relative}.nav-toggle[data-party]::before{right:26px;top:4px;font-size:12px}
.portal[data-party]::before{right:-10px;top:-14px;font-size:20px}
[data-party][data-live]{--pt:linear-gradient(180deg,#ffb52e,#e2571b)}
@media (max-width:820px){.nav .nav-links a[data-party]::before{left:7.2em;top:50%;margin-top:-.85em}.nav .nav-links a[data-party]{position:relative}.portal[data-party]::before{right:0;top:-16px}}
@keyframes pt-hop{0%,55%,100%{transform:none}65%{transform:translateY(-5px) rotate(-5deg) scale(1.08)}75%{transform:rotate(4deg)}85%{transform:translateY(-2px) rotate(-2deg)}}
.pt-card{position:relative}.pt-in{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;color:inherit;text-decoration:none}
.pt-foot{position:relative;z-index:3;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px;padding:0 22px 18px}
.pt-count{color:var(--shu);font-weight:700}
.pt-join{padding:.45em 1.25em;border:0;border-radius:99px;background:linear-gradient(180deg,#e2574a,#b3261f);color:#fffaf0;font:700 1.1rem var(--font-display);cursor:pointer;box-shadow:0 4px 0 #7d1612,0 8px 14px #7d161255;transition:transform .15s,box-shadow .15s}
.pt-join:hover{transform:translateY(-2px);box-shadow:0 6px 0 #7d1612,0 12px 18px #7d161255}.pt-join:active{transform:translateY(3px);box-shadow:0 1px 0 #7d1612}
.pt-join:focus-visible,.pt-in:focus-visible{outline:3px solid var(--aether);outline-offset:3px}.pt-join:disabled{opacity:.6}
.pt-join.on{background:linear-gradient(180deg,#4d8a63,#2f6546);box-shadow:0 4px 0 #1e4430,0 8px 14px #1e443055}
.ev-list .pt-card.is-hot{order:-2;overflow:visible;border-color:transparent;background:linear-gradient(#fff6df,#fff6df) padding-box,linear-gradient(120deg,#e8483a,#ffd45a,#ff8a5c,#ffd45a,#e8483a) border-box;border-width:4px;border-style:solid;background-size:auto,300% 100%;animation:pt-edge 5s linear infinite,pt-glow 2.2s ease-in-out infinite}
@media (min-width:701px){.ev-list .pt-card.is-hot{flex-basis:calc(var(--w)*1.35)}.pt-card.is-hot .pt-in>img{flex:1 1 0;min-height:calc(var(--w)*.46);aspect-ratio:auto;height:0}}
.pt-card.is-hot .pt-in{overflow:hidden;border-radius:9px 9px 0 0}
@keyframes pt-edge{to{background-position:0 0,300% 0}}
@keyframes pt-glow{0%,100%{box-shadow:0 0 0 0 #ffcf4a00,0 6px 16px #2c262029}50%{box-shadow:0 0 26px 5px #ffc53ab0,0 6px 16px #2c262029}}
.pt-flag{position:absolute;z-index:4;left:-10px;top:14px;padding:.35em 1em .35em .9em;border:2px solid #ffe08a;border-radius:4px 99px 99px 4px;background:linear-gradient(180deg,#ff6a4d,#c81f1f);color:#fffbe6;font:700 1.15rem/1.2 var(--font-display);box-shadow:0 4px 12px #7d161280;transform-origin:0 50%;animation:pt-wave 1.6s ease-in-out infinite;pointer-events:none}
.pt-flag[data-live]{background:linear-gradient(180deg,#ffb52e,#e2571b)}
@keyframes pt-wave{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg) scale(1.05)}}
.pt-fx{position:absolute;z-index:2;inset:0;overflow:hidden;border-radius:9px;pointer-events:none}
.pt-fx i{position:absolute;top:-14px;width:8px;height:13px;border-radius:2px;opacity:0;animation:pt-fall var(--d) linear var(--w) infinite}
.pt-fx i:nth-child(3n){width:9px;height:9px;border-radius:50%}
@keyframes pt-fall{0%{transform:none;opacity:1}75%{opacity:.95}100%{transform:translate(var(--x),clamp(280px,60vh,560px)) rotate(560deg) rotateY(720deg);opacity:0}}
@media (prefers-reduced-motion:reduce){[data-party]::before,.pt-card,.pt-flag{animation:none!important}.pt-fx{display:none}}`;
  document.head.append(css);

  const paint = () => { tags(); cards(); }, toStart = () => { const l = document.getElementById("evList"); if (l && soon().length) l.scrollLeft = 0; };      // 卡片移到最前面時，瀏覽器會停在原本那張，要捲回開頭
  paint(); toStart(); setInterval(paint, 30000);
  /* 網址帶 ?join=活動代號：直接打開報名視窗（宣傳用的連結） */
  const want = new URLSearchParams(location.search).get("join");
  if (document.getElementById("evList")) {
    if (want) loadSign().then((m) => m.openSignup(want)).catch((e) => console.error(e));
    else { let known = ""; try { known = localStorage.getItem("yjcCalName") || ""; } catch { /* 讀不到就當沒登記 */ } if (known && all.some((e) => e.signup && state(e) !== "over")) setTimeout(() => loadSign().then((m) => m.watchSignups()).catch(() => {}), 1200); }      // 登記過的會員：卡片上直接看到人數和自己報了沒
  }
  fetch(new URL("calendar/party.json", root)).then((r) => (r.ok ? r.json() : [])).then((l) => { if (Array.isArray(l) && l.length) { const was = soon().length; merge(l); paint(); if (!was) toStart(); } }).catch(() => {});
})();
