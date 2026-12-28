/* 活動場景的頁面：選場景、帶自己的小人進去逛、和其他會員一起走動聊天。
   ‧ 場景名單 battle/data/scenes.js、畫面 stage.js、氣氛 ambient.js
   ‧ 連線沿用你畫我猜的 draw/net.js 和房間規則（資料庫規則沒有改）：每個場景固定一間房 rooms/SC001～SC012，不寫 lobby，所以不會出現在你畫我猜的教室名單
     players 誰在場、pos 位置（0～1）、chat 說話、fx 動作。離開或斷線時自己的資料會自動刪掉
   ‧ 網址：?s=場景代號 直接進場景（辦活動時貼這個連結）、&solo 一個人逛、?demo 試玩版 */
import { SCENES } from "../battle/data/scenes.js";
import { MEN } from "../battle/data/men.js";
import { checkName, waitText } from "../calendar/member.js";
import { openNet, DEMO, TS, denied } from "../draw/net.js";
import { Stage, canSit } from "./stage.js";
import { createPvpMode } from "./pvp.js";
import { createSceneTalk } from "./talk.js";
import { createTap } from "../battle/tap.js";
import { createWarBgm } from "./warbgm.js";

const $ = (id) => document.getElementById(id), store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };
const h = (tag, p = {}, ...kids) => { const e = Object.assign(document.createElement(tag), p); e.append(...kids.flat(9).filter((k) => k || k === 0)); return e; };
const btn = (t, f, c = "") => h("button", { type: "button", className: "cal-b " + c, onclick: f }, t);
const toast = (t) => { const e = $("toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 3200); };
const dlg = $("dlg"), openDlg = (title, ...kids) => { dlg.replaceChildren(h("div", { className: "cal-dlg-in" }, h("button", { type: "button", className: "cal-x", ariaLabel: "關閉", onclick: () => dlg.close() }, "×"), h("h2", {}, title), ...kids)); if (!dlg.open) dlg.showModal(); };
const field = (label, el) => h("label", { className: "cal-f" }, h("span", {}, label), el), rid = (code) => "SC" + String(SCENES[code].no).padStart(3, "0"), q = new URLSearchParams(location.search);
const MAX = 50, SOLO = "yjcSceneMan";

let net = null, user = null, netErr = null, seen = {}, here = null, turn = 0;     // here：目前的場景 { code, off:[], live }
const stage = new Stage($("scene"), $("tags"), { onmove: (x, y, end) => here?.live && tellPos(x, y, end), onup: () => { tellAct("up"); paintSit(); } }); stage.mini = $("mini");
const pvp = createPvpMode({ stage, toast, moved: () => here?.live && stage.me && tellPos(stage.me.x, stage.me.y), change: () => paintPvp(), event: (...a) => talk.on(...a), sat: (k) => tellAct(k ? sitCode() : "up"), busy: () => dlg.open || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") });
const talk = createSceneTalk({ stage, pvp, send: (t, auto) => speak(t, auto), line: (...a) => line(...a), meB: $("meTalk"), palB: $("palTalk") });

/* ---- 會員登記（和行事曆、你畫我猜共用） ---- */
let warned = "";
const waiting = () => openDlg("等管理者放行", waitText(net.wait).map((t) => h("p", {}, t)), h("div", { className: "cal-bs" }, btn("先一個人逛", () => dlg.close(), "main"), btn("改用別的 ID 登記", () => join(true))));
function join(again) {
  if (!net) return toast("還在連線，請等一下再按。"); if (net.wait && !again) return waiting();
  const code = h("input", { type: "text", autocomplete: "off", maxLength: 40 }), name = h("input", { type: "text", maxLength: 24, value: store("yjcCalName") || "" }), msg = h("p", { className: "cal-msg", role: "alert" }), b = h("button", { type: "submit", className: "cal-b main" }, "登記");
  openDlg("會員登記", h("p", {}, DEMO ? "試玩版：填一個角色名稱就能進去。填會員的遊戲 ID 會出現他的小人。" : "輸入公會通行碼和你的角色名稱，就能和其他會員在場景裡碰面。在行事曆、投票或你畫我猜登記過的裝置不用再登記。通行碼請問管理者。"),
    h("form", { onsubmit: async (e) => {
      e.preventDefault(); b.disabled = true; msg.textContent = "";
      try {
        const n = name.value.trim(); if ((!DEMO && !code.value.trim()) || !n) throw { show: "通行碼和角色名稱都要填。" };
        const r = !DEMO && n !== warned && await checkName(n).catch(() => null); if (r) { warned = r.full ? "" : n; if (r.full) name.value = r.full; throw { show: r.text }; }
        try { await net.join(code.value.trim(), n); } catch (x) { if (denied(x)) throw { show: "通行碼不正確，請再確認一次。" }; throw x; }
        if (!DEMO) store("yjcCalName", n); if (net.wait) waiting(); else dlg.close();
      } catch (x) { if (!x.show) console.error(x); msg.textContent = x.show || "沒有成功，請檢查網路後再試一次。"; } finally { b.disabled = false; }
    } }, !DEMO && field("公會通行碼", code), field("角色名稱", name), msg, h("div", { className: "cal-bs" }, b)));
}

/* ---- 選場景 ---- */
const kind = (s) => s.w > 700 ? "左右捲動的大場景" : s.h > 700 ? "上下捲動的大場景" : "小場景";
const cards = Object.fromEntries(Object.entries(SCENES).map(([code, s]) => { const n = h("i", { hidden: true }); return [code, { n, el: h("a", { className: "sc-card sfx", href: `scenes/index.html?s=${code}`, onclick: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); enter(code, true); } }, h("span", { className: "sc-pic" }, h("img", { src: `scenes/thumb/${code}.webp`, alt: "", loading: "lazy", width: 704, height: 396 }), n), h("b", {}, s.n), h("small", {}, kind(s)), h("p", {}, s.txt)) }]; }));
$("list").replaceChildren(...Object.values(cards).map((c) => c.el));
function paintWho() {
  $("whoBtn").textContent = user ? user.name : net?.wait ? `${net.wait.name}（等放行）` : "會員登記";
  $("state").textContent = user ? "你和其他會員會在同一個場景碰面。" : netErr ? "現在連不上，仍然可以一個人逛。" : !net ? "連線中，可以先一個人逛。" : "還沒登記也能一個人逛。登記後會看到其他會員。";
  for (const [code, c] of Object.entries(cards)) { const n = Object.keys(seen[code] || {}).length; c.n.hidden = !n; c.n.textContent = `${n} 人在這裡`; }
}
$("whoBtn").onclick = () => user ? openDlg("我的登記", h("p", {}, `你在這台裝置的名字是「${user.name}」。`), h("p", { className: "cal-hint" }, DEMO ? "試玩版換名字：關掉分頁重開就可以。" : "要改名字，請到公會活動行事曆點右上角自己的名字。")) : join();
let offs = [];
function watchAll() { offs.forEach((f) => f?.()); offs = []; seen = {}; if (user && !here) for (const code in SCENES) offs.push(net.on(`rooms/${rid(code)}/players`, (v) => { seen[code] = v || {}; paintWho(); }, () => {})); paintWho(); }

/* ---- 進場、離場 ---- */
const shut = () => { if (!here) return; const p = here; pvp.exit(); here = null; p.off.forEach((f) => f?.()); if (p.live) { const r = `rooms/${rid(p.code)}`; for (const k of ["pos", "players"]) { net.set(`${r}/${k}/${p.uid}`, null).catch(() => {}); net.stay(`${r}/${k}/${p.uid}`); } } };
async function enter(code, push) {
  const my = ++turn; shut(); offs.forEach((f) => f?.()); offs = []; if (dlg.open) dlg.close(); document.body.classList.add("in-scene"); $("lobby").hidden = true; $("room").hidden = false; $("load").hidden = false; $("load").textContent = `正在前往${SCENES[code].n}…`; $("chat").replaceChildren(); $("title").textContent = SCENES[code].n;
  if (push) history.pushState(null, "", `scenes/index.html?${DEMO ? "demo&" : ""}s=${code}`); document.title = `${SCENES[code].n} | 活動場景 | 幻想友人帳`;
  let s; try { s = await stage.open(code); } catch (e) { console.error(e); if (my === turn) $("load").replaceChildren("場景沒有載完，請檢查網路。", btn("再試一次", () => enter(code)), btn("選別的場景", () => leave(true))); return; }
  if (!s || my !== turn) return; $("load").hidden = true; setMusic(s.bgm); here = { code, off: [], live: false, uid: "me" }; addMe(); paintRoom(); $("scene").focus({ preventScroll: true }); if (user) online(); else solo1(); setTimeout(() => { if (my === turn) talk.ev("enter"); }, 2500);
}
const solo1 = () => { if (here && !here.live) pvp.enter(here.code, SCENES[here.code], { uid: "me", name: stage.me.name, live: false }); };
function addMe() { const name = user?.name || store(SOLO) || "小克瑞爾", p = stage.spawn(); stage.add(here.uid, name, ...p, true); }
function leave(push) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); ++turn; shut(); stage.close(); document.body.classList.remove("in-scene"); $("lobby").hidden = false; $("room").hidden = true; setMusic(null); document.title = "活動場景 | 幻想友人帳"; if (push) history.pushState(null, "", `scenes/index.html${DEMO ? "?demo" : ""}`); watchAll(); }
addEventListener("popstate", () => { const s = new URLSearchParams(location.search).get("s"); Object.hasOwn(SCENES, s || "") ? enter(s) : leave(); });
/* 沒連線時自己挑小人；連線後就是自己的 */
function pickMan() { openDlg("換一個小人", h("p", {}, "一個人逛的時候可以借用任何會員的小人。登記後會用你自己的。"), h("div", { className: "sc-pick" }, MEN.map(([name, code]) => h("button", { type: "button", onclick: () => { store(SOLO, name); const m = stage.me, p = [m.x, m.y]; stage.me = null; stage.drop("me"); pvp.exit(); stage.add("me", name, ...p, true); dlg.close(); paintRoom(); solo1(); } }, h("i", { style: `background-image:url("images/walk/${code}.webp")` }), name)))); }
function paintRoom() {
  if (!here) return; const n = stage.men.size; $("count").textContent = here.live ? `${n} 人在這裡` : "一個人逛";
  $("manBtn").hidden = here.live; $("joinBtn").hidden = here.live || !!user; paintPvp(); $("walkHint").hidden = store("yjcSceneHint") === "1";
}

/* PVP 的按鈕：打開、關掉、觀戰、練習對手 */
function paintPvp() {
  const n = pvp.count, b = $("pvpBtn"); b.hidden = !here; b.disabled = pvp.opening; b.setAttribute("aria-pressed", pvp.playing); b.textContent = pvp.playing ? "關掉 PVP" : `打開 PVP${n ? `（${n} 人）` : ""}`;
  $("eyeBtn").hidden = pvp.playing || !n && !pvp.on; $("eyeBtn").disabled = pvp.opening; $("eyeBtn").textContent = pvp.on ? "結束觀戰" : "觀戰"; $("nextBtn").hidden = !pvp.on || pvp.playing; $("snd").hidden = $("bgmBtn").hidden = !pvp.on; paintBgm();
  $("botBtn").hidden = !pvp.host || pvp.full; $("noBotBtn").hidden = !pvp.host || !pvp.bots; if (pvp.on) $("walkHint").hidden = true; talk.bots(pvp.on ? pvp.bots : 0);
}

/* ---- 連線 ---- */
let posAt = 0, posT = 0, posV = "";
function tellPos(x, y, end) {     // 人越多傳得越慢，免費額度才夠用；停下來時一定補最後位置
  const p = here, gap = 220 + stage.men.size * 8, now = performance.now(), go = () => { posT = 0; if (here !== p || !p.live || !stage.me) return; const v = { x: +(stage.me.x / stage.s.w).toFixed(4), y: +(stage.me.y / stage.s.h).toFixed(4) }, k = v.x + "," + v.y; if (k === posV) return; posV = k; posAt = performance.now(); net.set(`rooms/${rid(p.code)}/pos/${p.uid}`, v).catch(() => {}); };
  if (posT) return; if (now - posAt >= gap) go(); else posT = setTimeout(go, Math.max(20, gap - (now - posAt))); void end;
}
/* 場景裡沒有人：清掉上次的聊天，重新開。規則只讓房主刪房間，所以刪不掉時先進場、接下房主再刪；都不行就直接進場 */
async function reopen(r, uid, me) {
  const mine = `${r}/players/${uid}`, fresh = () => net.set(r, { host: uid, players: { [uid]: me() } });
  try { return await fresh(); } catch { /* 上次的房間還在 */ }
  try { await net.set(r, null).catch(async () => { await net.set(mine, me()); await net.set(`${r}/host`, uid); await net.set(r, null); }); await fresh(); } catch { await net.set(mine, me()); }
}
async function online() {
  const p = here, r = `rooms/${rid(p.code)}`, uid = user.uid, me = () => ({ name: user.name, at: Math.floor(net.now()), on: true }), dead = () => here !== p;
  try {
    let now = await net.get(`${r}/players`); if (dead()) return;
    if (now && Object.keys(now).filter((k) => k !== uid).length >= MAX) return toast("這個場景已經有 50 人了，先一個人逛，或換一個場景。");
    if (!now || !Object.keys(now).length) await reopen(r, uid, me);
    else await net.set(`${r}/players/${uid}`, me());
    if (dead()) return void net.set(`${r}/players/${uid}`, null).catch(() => {});
    pvp.exit(); const old = stage.me; p.uid = uid; stage.me = null; stage.drop("me"); stage.add(uid, user.name, old.x, old.y, true); p.live = true; pvp.enter(p.code, SCENES[p.code], { uid, name: user.name, live: true }); posV = ""; tellPos(old.x, old.y, true);
    const from = net.now() - 6e5; let pos = {}, back = false;
    p.off.push(net.onLink((on) => { $("room").classList.toggle("cut", !on); if (!on) { back = true; return; } net.bye(`${r}/pos/${uid}`, null); net.bye(`${r}/players/${uid}`, null); if (back && !dead()) { back = false; net.set(`${r}/players/${uid}`, me()).then(() => { posV = ""; tellPos(0, 0, true); if (stage.me?.sit) tellAct(sitCode()); }).catch(() => {}); } }));
    let fx = {}, who = {}; const acts = () => { for (const [k, f] of Object.entries(fx)) { const m = k !== uid && stage.men.get(k); if (!m || !f || m.fxAt === f.at) continue; m.fxAt = f.at; if (net.now() - f.at < 5000 || /^sit/.test(f.e) && f.at >= (who[k]?.at || 0)) stage.play(k, f.e); } };     // 後來才進場的人也看得到誰坐著
    const place = () => { for (const [k, v] of Object.entries(pos)) if (k !== uid && typeof v?.x === "number" && typeof v?.y === "number") { const m = stage.men.get(k); if (!m) continue; const x = v.x * stage.s.w, y = v.y * stage.s.h; if (m.fresh) { m.x = x; m.y = y; m.fresh = false; } stage.put(k, x, y); } };
    p.off.push(net.on(`${r}/players`, (v) => { if (dead()) return; who = v ||= {}; if (!v[uid]) net.set(`${r}/players/${uid}`, me()).then(() => { posV = ""; tellPos(0, 0, true); }).catch(() => {});     // 兩個人同時開場，後到的蓋掉先到的：補登記
      for (const k of [...stage.men.keys()]) if (k !== uid && !v[k]) stage.drop(k); for (const [k, u] of Object.entries(v)) if (k !== uid && u?.name && !stage.men.has(k)) stage.add(k, u.name, stage.s.spawn[0], stage.s.spawn[1]).fresh = true; place(); acts(); pvp.mark(); paintRoom(); }));
    p.off.push(net.on(`${r}/pos`, (v) => { if (!dead()) { pos = v || {}; place(); } }));
    p.off.push(net.onAdd(`${r}/chat`, 30, (k, v) => { if (dead() || !v || v.at < from) return; const auto = v.k === "s"; stage.say(v.u, v.t, auto); line(stage.men.get(v.u)?.name || "有人", v.t, auto); talk.heard(); }));
    p.off.push(net.on(`${r}/fx`, (v) => { if (!dead()) { fx = v || {}; acts(); } }));
    paintRoom();
  } catch (e) { console.error(e); if (!dead()) toast("連不上其他會員，先一個人逛。重新整理可以再試一次。"); }
}
const line = (name, text, auto) => { const c = $("chat"); c.append(h("p", {}, h("b", {}, name), auto && h("i", {}, "自動"), " " + text)); while (c.children.length > 30) c.firstChild.remove(); c.scrollTop = c.scrollHeight; };
let actAt = 0, actT = 0;
/* 動作告訴別人：太密集時只補送最後一個，坐下和站起來才不會漏掉 */
function tellAct(e) { clearTimeout(actT); const p = here; if (!p?.live) return; const wait = 400 - (performance.now() - actAt); if (wait > 0) { if (/^(sit|up)/.test(e) || stage.me?.seen) actT = setTimeout(() => { if (here === p) tellAct(e); }, wait + 10); return; } actAt = performance.now(); if (stage.me) stage.me.seen = /^sit/.test(e); net.set(`rooms/${rid(p.code)}/fx/${p.uid}`, { e, at: TS }).catch(() => {}); }
function act(e) { if (!here || !stage.me) return; stage.play(here.uid, e); tellAct(e); paintSit(); talk.used(); if (/^sit/.test(e)) talk.ev("sit"); }
const sitCode = () => `sit${stage.me.face}${stage.me.face === 2 && stage.me.dir < 0 ? "l" : ""}`, paintSit = () => { $("sitTxt").textContent = stage.me?.sit ? "站起來" : "坐下"; };
function sit() { if (canSit && stage.me && !stage.me.jump) act(stage.me.sit ? "up" : sitCode()); }
$("say").onsubmit = (e) => { e.preventDefault(); const t = $("sayIn").value.trim().slice(0, 60); toMan(); if (!t || !here) return; $("sayIn").value = ""; talk.typed(); speak(t).catch(() => { $("sayIn").value = t; toast("沒有送出去，請再試一次。"); }); };
/* 說話：連線時送給大家（自己的也等資料庫送回來才顯示），一個人逛時只顯示在這台。k：g 自己打的、s 自動發話（借用你畫我猜規則裡本來就有的代號） */
async function speak(t, auto) { if (!here) return; if (!here.live) { stage.say(here.uid, t, auto); return line(stage.me.name, t, auto); } const p = net.push(`rooms/${rid(here.code)}/chat`, { u: here.uid, t, k: auto ? "s" : "g", at: TS }); return auto ? p.catch(() => {}) : p; }
/* 打完字把操作還給小人 */
const toMan = () => { $("sayIn").blur(); if (!pvp.on) $("scene").focus({ preventScroll: true }); };

/* ---- 操作 ---- */
const KEY = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right" }, typing = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || dlg.open;
const tap = createTap(), known = () => { if (store("yjcSceneHint") !== "1") { store("yjcSceneHint", "1"); setTimeout(() => { $("walkHint").hidden = true; }, 5000); } };
addEventListener("keydown", (e) => {
  if (pvp.on) { if (e.code === "Enter" && here && !e.repeat && !typing(e) && e.target.tagName !== "BUTTON") { e.preventDefault(); $("sayIn").focus(); } return; }      // PVP 開著時由 battle/play.js 管
  stage.run = e.shiftKey || tap.run; if (!here || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (KEY[e.code]) { e.preventDefault(); stage.keys.add(KEY[e.code]); if (!e.repeat) tap.down(e.code, e.timeStamp); stage.run = e.shiftKey || tap.run; known(); } else if (e.code === "Space" && e.target.tagName !== "BUTTON") { e.preventDefault(); if (!e.repeat) act("jump"); } else if (e.code === "KeyC" && !e.repeat) act("win"); else if (e.code === "KeyX" && !e.repeat) sit(); else if (e.code === "Enter" && !e.repeat && e.target.tagName !== "BUTTON") { e.preventDefault(); $("sayIn").focus(); }
});
addEventListener("keyup", (e) => { stage.keys.delete(KEY[e.code]); tap.up(stage.keys.size); stage.run = e.shiftKey || tap.run; }); addEventListener("blur", () => { tap.clear(); stage.keys.clear(); stage.run = false; stage.hold = null; });
$("sayIn").onfocus = () => { tap.clear(); stage.run = false; stage.keys.clear(); }; $("sayIn").onkeydown = (e) => { if (e.key === "Escape" && !e.isComposing) toMan(); else if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) e.preventDefault(); };
$("scene").addEventListener("pointerdown", (e) => { if (!here || e.button) return; $("scene").focus({ preventScroll: true }); $("scene").setPointerCapture(e.pointerId); stage.go(...stage.at(e)); stage.hold = { e, t: 0 }; known(); });
$("scene").addEventListener("pointermove", (e) => { if (stage.hold) stage.hold.e = e; }); for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) $("scene").addEventListener(k, () => { stage.hold = null; });
$("pvpBtn").onclick = () => { $("pvpBtn").blur(); if (pvp.playing) return pvp.stop(); if (pvp.on) pvp.stop(); if (stage.me?.sit) act("up"); pvp.start(false); }; $("eyeBtn").onclick = () => { $("eyeBtn").blur(); pvp.on ? pvp.stop() : pvp.start(true); }; $("botBtn").onclick = () => { $("botBtn").blur(); pvp.bot(true); }; $("noBotBtn").onclick = () => { $("noBotBtn").blur(); pvp.bot(false); };
$("jumpBtn").onclick = () => act("jump"); $("winBtn").onclick = () => act("win"); $("sitBtn").hidden = !canSit; $("sitBtn").onclick = () => { $("sitBtn").blur(); sit(); }; $("manBtn").onclick = pickMan; $("joinBtn").onclick = () => join(); $("outBtn").onclick = () => leave(true);
$("linkBtn").onclick = async () => { const u = new URL(`scenes/index.html?s=${here.code}`, document.baseURI).href; try { await navigator.clipboard.writeText(u); toast("連結複製好了，貼到 Discord，大家點開就會進到這個場景。"); } catch { openDlg("邀請連結", h("p", {}, "把這個連結貼給大家，點開就會進到這個場景。"), h("input", { type: "text", readOnly: true, value: u, onfocus: (e) => e.target.select() })); } };
const full = $("fullBtn"); full.hidden = !document.fullscreenEnabled; full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : $("room").requestFullscreen().catch(() => toast("這個瀏覽器不能全螢幕。")); document.addEventListener("fullscreenchange", () => { full.textContent = document.fullscreenElement ? "離開全螢幕" : "全螢幕"; const box = document.fullscreenElement || document.body; box.append(dlg, $("toast")); });

/* 每個場景有自己的音樂：換掉網站背景音樂的曲子，開關和音量照原本的 */
const home = "audio/活動專區BGM.m4a";
function setMusic(src) { if (typeof bgm === "undefined") return; const u = new URL(src || home, document.baseURI).href; if (bgm.src === u) return; const on = !bgm.paused; bgm.src = u; if (on) bgm.play().catch(() => {}); }

const warBgm = createWarBgm(() => pvp.war);
/* PVP 時右下角是招式鍵，音樂開關改放上面 */
function paintBgm() { $("bgmBtn").textContent = `音樂：${localStorage.getItem("musicOn") === "true" ? "開" : "關"}`; }
$("bgmBtn").onclick = () => { $("bgmBtn").blur(); $("audioBtn").click(); paintBgm(); };

/* ---- 開始 ---- */
paintWho(); const first = q.get("s"), solo = q.has("solo"); if (Object.hasOwn(SCENES, first || "")) enter(first);
if (!solo) openNet("draw").then((n) => { net = n; n.onUser((u, err) => { const was = user; user = u; netErr = err; if (was?.uid === u?.uid && u) return paintWho(); if (here) { if (here.live && !u) enter(here.code); else if (u && !here.live) online(); paintRoom(); paintWho(); } else watchAll(); }); paintWho(); paintRoom(); }).catch((e) => { console.error(e); netErr = e; paintWho(); });
addEventListener("pagehide", shut); window.__scene = { stage, act, pvp, warBgm };
