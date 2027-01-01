/* 知識就是力量之福袋與龍王爭奪戰：大廳、房間、主持控制、畫面。一題的規則在 round.js、連線在 line.js、成績在 rank.js、舞台上的特效在 show.js
   資料（即時資料庫 ox/…；加 ?demo 是試玩版，只在這個瀏覽器）：
     lobby/<房>：{ title, host, n 人數, ph, at }
     rooms/<房>：host 主持人、set { title, n 題數, gap 幾秒後自動下一題（0 手動）, mc 主持人不下場, bots 練習生幾位 }、players/<uid> { name, at, on, ok 載入好了 }、unit/<uid> 自己的角色、
       state { ph wait｜play｜end, n 第幾場, q 第幾題 }、in/<uid> 目前按鍵、chat、
       game/<場>：party/<代號> 上場的角色、deck 題目和答案（只有主持人讀得到）、r/<題>/start、f、note（公布後的答案和解說）、score 累計成績
     bank：正式題庫（只有管理者讀寫得到） */
import { openNet, DEMO, TS, denied } from "../draw/net.js";
import { checkName, waitText } from "../calendar/member.js";
import { createPlay } from "../battle/play.js";
import { preload, img } from "../battle/view.js";
import { loadGame } from "../battle/load.js";
import { prepare } from "../battle/cutin.js";
import { loadIntros, build, MEN, BASE } from "../battle/party.js";
import { loadPicks, pickOf, classOf } from "../battle/class.js";
import { unlock, play, clip, countBeep, fuseTick } from "../battle/sound.js";
import { loadStage, MAP, MAP4 } from "./stage.js";
import { wear } from "../battle/arms.js";
import { MECH } from "./mech.js";
import { LORDS, LUCK, MID, PT } from "./round.js";
import { createLine } from "./line.js";
import { KIT, MORE as ITEMS, WAR as W8 } from "./war.js";
import { createWarTalk } from "./wartalk.js";
import { createShow } from "./show.js";
import { createMusic } from "./music.js";
import { add, COLS, contest, createBoard, fightAt, fighters, GIFT, joinAt, prizes, rankOf, tied, TIES, num, open as openScore, pack, sorted, table, titles, zero } from "./rank.js";
import { cashText, chosen, eachText, giftBox, joinText, keep, kept, picked, wan } from "./gift.js";
import { createNewYear } from "./newyear.js";
import { signupList } from "../signup-list.js";
import { KIND, SAMPLE } from "./sample.js";
import { createHost } from "../growth/host.js";

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((x) => x || x === 0)); return e; };
const btn = (n, f, cls = "") => { const x = el("button", "cal-b " + cls, n); x.type = "button"; x.onclick = f; return x; }, put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const SEATS = 50, WARM = 4, MORE = 20, STAT = { ...BASE, lv: 5, str: 7, int: 7, dex: 7, mnd: 7, vit: 7, spd: 7, hp: 110, mp: 22 };      // 大家能力一樣，看臨場反應，不看等級
const EMO = ["（歡呼）", "O！是 O！", "X！相信我", "我被騙了…", "救命啊！", "新年快樂！"];
let net = null, user = null, err = null, lobby = null, offLobby = null, R = null, note = "", busy = false, intros = new Map(), loaded = false, P = null, line = null, NY = null, score = {}, board = null, last = {}, ended = 0;
const LEAD = "小克瑞爾";      // 主辦人
/* 會長主持時先設定經驗值再開始（../growth/host.js）；暖身場和試玩不發 */
const xpHost = createHost({ game: "ox", net: () => net, demo: DEMO, user: () => user, changed: () => { if (R && line?.me >= 0) xpHost.join(xpKey()); paint(); } }), xpKey = (n = R.state.n) => `ox_${R.id}_${n}`;
/* 試玩連結（?demo）點開就直接上場：不登記、不選設定，10 題、15 位練習生。?demo&setup 是有大廳和設定的完整試玩；預演跨年（ny）和邀請連結（room）也照舊 */
const Q0 = new URLSearchParams(location.search), QUICK = DEMO && !["setup", "ny", "room", "test"].some((k) => Q0.has(k)) || DEMO && (Q0.has("quick") || Q0.has("war")); let quickOn = QUICK; const TRIAL = DEMO && Q0.has("war"), QSET = TRIAL ? { trial: true } : { official: true, short: true };      // ?demo&war：福袋爭奪戰試玩，不用答題
/* 福袋爭奪戰的開關（使用者 2026-12-29）：主持人決定，預設關閉，記在主持人的瀏覽器；比賽中也能切，下一題生效。換人主持時沿用上一題的設定 */
let war = (() => { try { return localStorage.getItem("oxWar") === "1"; } catch { return false; } })(); const setWar = (v) => { war = v; if (deck) deck.war = v; try { localStorage.setItem("oxWar", v ? "1" : "0"); } catch { /* 不能存就只用這一次 */ } }, warOn = () => !!(deck?.war ?? line?.cfg.war ?? war);
const names = () => MEN.map((m) => m[0]), order = (p) => Object.entries(p || {}).map(([uid, x]) => ({ ...x, uid })).sort((a, b) => a.at - b.at || (a.uid < b.uid ? -1 : 1)), isHost = () => !!user && R?.host === user.uid, on = (uid) => !!R?.players[uid]?.on;
const unit = (n) => { const u = build(n, intros.get(n), STAT, pickOf(n)); return u.code ? u : { ...u, code: "moogle", h: 40 }; };
const url = (id) => { const u = new URL("ox/index.html", document.baseURI); if (TRIAL) { u.search = "?demo&war"; return u; } if (DEMO) u.searchParams.set("demo", ""); const ny = new URLSearchParams(location.search).get("ny"); if (ny) u.searchParams.set("ny", ny); if (id) u.searchParams.set("room", id); return u; }, want = () => (new URLSearchParams(location.search).get("room") || "").toUpperCase();
const run = async (f) => { if (busy) return; busy = true; note = ""; try { await f(); } catch (e) { if (!e.show) console.error(e); note = e.show || (denied(e) ? "資料庫不接受這個動作，請重新整理再試。" : "沒有成功，請檢查網路後再試一次。"); } busy = false; paint(); };
const say = (t) => { note = t; paint(); }, shuffle = (L) => { L = L.slice(); for (let i = L.length; i > 1;) { const j = Math.floor(Math.random() * i--); [L[i], L[j]] = [L[j], L[i]]; } return L; };

/* ---------- 登記、大廳 ---------- */
async function openAll() {
  paint(); const ready = loadIntros().then((m) => { intros = m; tellUnit(); }); if (QUICK) await ready.catch(() => {}); loadPicks().then(tellUnit);
  try { net = await openNet("ox"); } catch (e) { console.error(e); err = "net"; return paint(); }
  NY = createNewYear(document.body, net.now);
  net.onUser((u, e) => { user = u; err = e ? (e.gate ? "gate" : "net") : null; xpHost.login(); watch(); watchSign(); paint(); if (quickOn) return void quick(); if (!DEMO && u?.name) try { localStorage.setItem("yjcCalName", u.name); } catch { /* 不能存就算了 */ } if (u && want() && !R) { const go = () => (busy ? setTimeout(go, 60) : !R && run(() => enter(want()))); go(); } });
}
let swap = false;      // 按了「換角色」
/* 試玩關（使用者 2026-12-29：「會員點了就立即用自己角色遊玩」）：這台裝置在網站登記過就直接用那個名字；沒登記過就先點自己的頭像，點完馬上開打，下次記得。只在這個瀏覽器玩，不寫資料庫，也不會改到登記 */
const stored = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, known = () => [stored("oxTry"), stored("yjcCalName")].find((n) => n === "莫古利" || names().includes(n)) || "";
function pickMe() {
  const grid = el("div", "ox-men ox-pick", ...[...names(), "莫古利"].map((n) => { const m = MEN.find((x) => x[0] === n), i = el("i", "ox-spr"), x = btn("", () => { try { localStorage.setItem("oxTry", n); } catch { /* 不能存就只用這一次 */ } unlock(); swap = false; quickOn = true; quick.go = false; paint(); net.join("", n); }); i.setAttribute("aria-hidden", "true"); if (m) wear(i, m[1], "walk", classOf(n, intros.get(n)?.jobs)?.id); else i.style.backgroundImage = "url(battle/men/moogle_walk.webp)"; x.append(i, el("span", "", m ? n : "我不在名單裡")); return x; }));
  return [el("h2", "", "你是誰？點自己的角色，馬上開打"), grid];
}
/* 直接上場（兩個試玩關都一樣）：不知道是誰就先請他點自己的角色 */
async function quick() {
  const n = known(); if (!n) { quickOn = false; return paint(); } if (user?.name !== n) return net.join("", n);
  if (!quick.go) { quick.go = true; try { await run(async () => { await create(); for (let i = 0; i < 60 && R && !(isHost() && R.players[user.uid]?.ok); i++) await new Promise((ok) => setTimeout(ok, 50)); if (R) await begin(QSET); }); } finally { quick.go = quickOn = false; paint(); } }
}
function watch() {
  offLobby?.(); offLobby = null; if (!user) return;
  offLobby = net.on("lobby", (v) => { lobby = v || {}; for (const [id, r] of Object.entries(lobby)) if (net.now() - r.at > 11 * 6e4) net.set(`rooms/${id}`, null).then(() => net.set(`lobby/${id}`, null)).catch(() => {}); if (!R) paint(); }, (e) => { err = denied(e) ? "rules" : "net"; paint(); });
}
function joinForm() {
  const code = el("input"), name = el("input"), form = el("form", "ox-join"); code.type = name.type = "text"; code.autocomplete = "off"; name.maxLength = 24; try { name.value = localStorage.getItem("yjcCalName") || ""; } catch { /* 沒有就空白 */ }
  const field = (n, i) => el("label", "", el("span", "", n), i), go = btn("登記", null, "main"); go.type = "submit"; let warned = "";
  form.append(el("p", "", DEMO ? "試玩版：填一個名字就能玩，只在這個瀏覽器，開兩個分頁可以一起玩。" : "輸入公會通行碼和你的角色名稱。在行事曆、投票或你畫我猜登記過的裝置不用再登記。"), ...(DEMO ? [] : [field("公會通行碼", code)]), field("角色名稱", name), go);
  form.onsubmit = (e) => { e.preventDefault(); const n = name.value.trim(), c = code.value.trim(); run(async () => {
    if (!n || !DEMO && !c) throw { show: "通行碼和角色名稱都要填。" };
    const r = !DEMO && n !== warned && await checkName(n).catch(() => null); if (r) { warned = r.full ? "" : n; throw { show: r.text }; }
    try { await net.join(c, n); } catch (x) { throw denied(x) ? { show: "通行碼不正確，請再確認一次。" } : x; }
    if (!DEMO) try { localStorage.setItem("yjcCalName", n); } catch { /* 不能存就算了 */ }
  }); };
  return form;
}
const share = () => { if (!R || !isHost()) return; clearTimeout(share.t); const r = R; share.t = setTimeout(() => R === r && isHost() && net.set(`lobby/${r.id}`, { title: r.set.title, host: r.players[r.host]?.name || "", n: order(r.players).filter((x) => x.on).length, ph: r.state.ph === "wait" ? "wait" : "play", at: TS }).catch((e) => console.error(e)), 300); };
async function create() {
  const id = Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
  const r = { host: user.uid, set: { title: `${user.name}的房間`.slice(0, 24), n: QUICK ? 10 : 30, gap: QUICK ? 5 : 8, mc: false, bots: QUICK ? 15 : DEMO ? 7 : 0 }, players: { [user.uid]: { name: user.name, at: net.now(), on: true, ok: false } }, state: { ph: "wait", n: 0, q: -1 } };
  await net.set(`rooms/${id}`, r); await enter(id);
}
/* 進房間前先把圖和音效下載好，開場才不會有人慢半拍 */
async function load() {
  if (loaded) return true; unlock(); await loadStage(); const me = unit(user.name);
  const ok = await loadGame({ quick: QUICK, title: ["幻想友人帳", "知識就是力量之福袋與龍王爭奪戰"], code: me.code, cls: me.code === "moogle" ? undefined : me.cls, back: "回大廳", stage: (p) => { prepare([me], intros); return preload([me], [LORDS], MAP, p).then(() => preload([me], [], MAP4, () => {})); } });
  if (ok) { loaded = true; MEN.forEach((m, i) => setTimeout(() => img(`men/${m[1]}_walk.webp`), i * 60)); img("men/moogle_walk.webp"); } return ok;
}
async function enter(id) {
  if (R) return; const p = `rooms/${id}`, set = await net.get(p + "/set").catch(() => null), players = set && await net.get(p + "/players").catch(() => null);
  if (!set || !players) { history.replaceState(null, "", url()); return say("這個房間已經關了。"); }
  if (!await load()) { history.replaceState(null, "", url()); return paint(); }
  const me = { name: user.name, at: players[user.uid]?.at || net.now(), on: true, ok: true }, mine = `${p}/players/${user.uid}`;
  const r = R = { id, set, players, state: { ph: "wait", n: 0, q: -1 }, host: null, party: {}, units: {}, offs: [], up: true, t0: net.now(), chat: [] }; score = {}; last = {};
  const at = (k, f) => r.offs.push(net.on(`${p}/${k}`, (v) => { if (R === r) f(v); }, (e) => console.error(k, e)));
  watchSign(); await net.set(mine, me); history.replaceState(null, "", url(id)); await tellUnit();
  r.offs.push(net.onLink((up) => { if (R !== r) return; r.up = up; if (up) { net.bye(mine + "/on", false); if (r.linked) net.set(mine, me).catch(() => {}); r.linked = true; } else if (P) P.hint("連線中斷，重新連線中…", 3000); }));
  at("set", (v) => { if (v) { r.set = v; paint(); share(); } }); at("host", (v) => { r.host = v; line?.host(); if (isHost()) takeOver(); paint(); });
  at("players", (v) => { if (!v || !v[user.uid]) return out(v ? "你已經離開房間。" : "房間已經關閉。"); r.players = v; paint(); share(); });
  at("state", (v) => { if (!v) return; const was = r.state; r.state = v; if (v.ph === "wait" && was.ph !== "wait") closeStage(); if (v.n !== r.gameN && v.ph !== "wait") openGame(v.n); if (v.ph === "play" && v.q >= 0) question(v.n, v.q); if (v.ph === "end") ending(v.n); share(); paint(); });
  r.offs.push(net.onAdd(`${p}/chat`, 20, (_, v) => { if (R === r && v.at > r.t0 - 2000) hear(v); }));
  const t = setInterval(() => R === r && sweep(), 500), t2 = setInterval(share, 6e4); r.offs.push(() => clearInterval(t), () => clearInterval(t2)); paint();
}
/* 自己的角色（職業、招式、造型）寫進房間；開場時由主持人那台收齊 */
async function tellUnit() { if (!R || !user) return; await net.set(`rooms/${R.id}/unit/${user.uid}`, JSON.stringify(unit(user.name))).catch((e) => console.error(e)); }
function out(why) { const r = R; if (!r) return; R = null; closeStage(); r.offs.forEach((f) => f?.()); r.goffs?.forEach((f) => f?.()); net.stay(`rooms/${r.id}/players/${user.uid}/on`); history.replaceState(null, "", url()); note = why || ""; watch(); paint(); }
/* 試玩按離開就真的結束，回到祭典活動頁（使用者 2026-12-31）；用 replace，按上一頁也不會又開打。換角色留在原地，正式房間照舊回大廳 */
async function leave() {
  const bye = QUICK && !swap, r = R, p = `rooms/${r.id}`, rest = order(r.players).filter((x) => x.on && x.uid !== user.uid), host = isHost(); out();
  try { if (host && !rest.length) { await net.set(`lobby/${r.id}`, null); await net.set(p, null); return; } if (host) await net.set(p + "/host", rest[0].uid); await net.set(`${p}/players/${user.uid}`, null); } catch (e) { console.error(e); } finally { if (bye) location.replace(new URL("events.html", document.baseURI)); }
}
/* 主持人離線 4 秒，由最早進來的人接手 */
function sweep() {
  const now = net.now(), L = order(R.players).filter((p) => p.on); if (R.host && !on(R.host)) { R.lost ||= now; if (now - R.lost > 4000 && L[0]?.uid === user.uid) { R.lost = now; net.set(`rooms/${R.id}/host`, user.uid).catch(() => {}); } } else R.lost = 0;
  if (isHost()) direct();
}

/* ---------- 題庫（主持人） ---------- */
const bankKey = "oxBank", local = () => { try { return JSON.parse(localStorage.getItem(bankKey))?.list || null; } catch { return null; } };
/* 四選一：o 是四個選項，a 是 0～3；是非題的 a 是 true、false。圖只收 ox/q/ 裡的檔名 */
const four = (x) => Array.isArray(x.o) && x.o.length === 4 && x.o.every((t) => String(t).trim()), pics = (x) => Object.fromEntries(["img", "img2"].filter((k) => /^[\w-]{1,40}\.webp$/.test(x[k] || "")).map((k) => [k, x[k]])), key = (d) => (d.o ? "ABCD"[d.a] : d.a ? "O" : "X");
const clean = (v) => { const L = (Array.isArray(v) ? v : v?.list || []).filter((x) => x && typeof x.q === "string" && x.q.trim() && (four(x) ? Number.isInteger(x.a) && x.a >= 0 && x.a < 4 : !x.o && typeof x.a === "boolean")).map((x, i) => ({ ...(four(x) ? { o: x.o.map((t) => String(t).trim().slice(0, 24)) } : {}), ...pics(x), ...(typeof x.g === "string" && x.g ? { g: x.g.slice(0, 20) } : {}), ...(x.p ? { p: 1 } : {}), ...(x.x ? { x: 1 } : {}), id: String(x.id || i), k: KIND[x.k] ? x.k : "game", q: x.q.trim().slice(0, 90), a: x.a, why: String(x.why || "").slice(0, 90), who: String(x.who || "").slice(0, 24), lv: +x.lv || 1 })); if (!L.length) throw { show: "這個檔案裡沒有讀得懂的題目。" }; return L; };
async function bank() { const L = local(); if (L) return { n: "自己匯入的題庫", L }; if (user.admin || DEMO) { const v = await net.get("bank").catch(() => null); if (v) try { return { n: "活動題庫", L: clean(JSON.parse(v)) }; } catch { /* 壞掉就用暖身題庫 */ } } return { n: "暖身題庫", L: SAMPLE }; }
/* 抽題：前半是非題、後半四選一（使用者指定，12/31 是 30 題各 15 題），哪一種不夠就用另一種補。
   考同一件事的題目（g 相同）一場只出一題，免得前面的題目洩漏後面的答案。題庫剛好用完時照檔案的順序；要抽的時候不連續四題答案都一樣。
   有圖的先抽（是非每 15 題 3 題、四選一 4 題），再抽公會聊過的（p，是非 7 題、四選一 8 題），剩下抽其他題，不夠就互補 */
const mix = (L) => { const rest = shuffle(L), out = []; while (rest.length) { const t = out.slice(-3), i = t.length === 3 && t.every((x) => x.a === t[0].a) ? rest.findIndex((x) => x.a !== t[0].a) : 0; out.push(...rest.splice(Math.max(0, i), 1)); } return out; };
/* 原定題目以外的：加場題（x，生活冷知識）排前面，選「繼續」時出 MORE 題，是非、四選一各半；其他的留給加賽。題庫沒有加場題時，「繼續」改出剩下的全部 */
const rest = (L, D) => { const ids = new Set(D.map((x) => x.id)), M = L.filter((x) => !ids.has(x.id)), two = (Q) => [...mix(Q.filter((x) => !x.o)), ...mix(Q.filter((x) => x.o))]; const g = new Set(D.map((x) => x.g).filter(Boolean)); return [...draw(M.filter((x) => x.x && !(x.g && g.has(x.g))), MORE), ...two(M.filter((x) => !x.x))]; };
const allOf = (D) => D.findLastIndex((x) => x.x) + 1 || D.length;      // 選「繼續」後總共幾題
function draw(L, n) {
  const used = new Set(), free = (x) => !x.g || !used.has(x.g);
  const some = (P, m, pic, own) => {
    if (m <= 0) return []; const out = [], take = (Q, n) => { for (const x of Q) if (n > 0 && out.length < m && !out.includes(x) && free(x)) { out.push(x); n--; if (x.g) used.add(x.g); } };
    if (m >= P.length) { take(P, m); return out; }
    const Q = shuffle(P); take(Q.filter((x) => x.img), Math.round(m * pic)); take(Q.filter((x) => x.p && !x.img), Math.round(m * own)); take(Q.filter((x) => !x.img && !x.p), m); take(Q.filter((x) => !x.img), m); take(Q, m); return mix(out);
  };
  const A = L.filter((x) => !x.o), B = L.filter((x) => x.o), b = some(B, Math.min(B.length, Math.max(Math.floor(n / 2), n - A.length)), 4 / 15, 8 / 15), a = some(A, n - b.length, 3 / 15, 7 / 15);
  return [...a, ...b, ...(a.length + b.length < n ? some(B.filter((x) => !b.includes(x)), n - a.length - b.length, 0, 0) : [])];
}

/* 加賽題：從還沒出的 FF14 題目挑（加場的冷知識不算），不和出過的考同一件事，四選一優先（比較難猜中）。題目全部出完就沒有加賽 */
function spare(D, of) { const g = new Set(D.slice(0, of).map((x) => x.g).filter(Boolean)), out = []; for (const x of D.slice(of).filter((x) => !x.x).sort((a, b) => !!b.o - !!a.o)) if (out.length < TIES && !(x.g && g.has(x.g))) { out.push({ ...x, tie: 1 }); if (x.g) g.add(x.g); } return out; }

/* ---------- 活動報名：當天有報名的人優先上場（活動清單在 ../party.js） ---------- */
let signRows = [], offSign = null;
const party = () => window.yjcParty?.list.find((e) => e.page === "ox/index.html" && e.signup && window.yjcParty.begun(e));
function watchSign() { offSign?.(); offSign = null; signRows = []; const e = user && party(); if (e && net.watchRsvp) offSign = net.watchRsvp(e.date, (l) => { signRows = l; paint(); }); }
const signed = () => { const e = party(); return e ? signupList(signRows, e.id, e.date, e.cap) : { in: [], wait: [] }; };
/* 0 有保留位置、1 候補、2 沒報名；同一級照進房間的先後。位置沒滿時，沒報名的人一樣能上場 */
const bySign = (L) => { const s = signed(), a = new Set(s.in.map((r) => r.name)), b = new Set(s.wait.map((r) => r.name)), rank = (p) => (a.has(p.name) ? 0 : b.has(p.name) ? 1 : 2); return L.map((p, i) => [rank(p), i, p]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map((x) => x[2]); };
function signView() {
  const s = signed(), all = [...s.in, ...s.wait]; if (!all.length) return null; const here = new Set(order(R.players).filter((p) => p.on).map((p) => p.name)), miss = all.filter((r) => !here.has(r.name));
  return el("p", "ox-sign", el("b", "", `報名 ${all.length} 人，到場 ${all.length - miss.length} 人`), miss.length ? `　還沒到：${miss.map((r) => r.name).join("、")}` : "　全員到齊！");
}

/* ---------- 主持人：開場、出題、下一題、結束 ---------- */
/* 出題順序：前 R.of 題照順序出，後面接加賽題。正式賽的 deck 是整份題庫，沒選「繼續」就不會出到後面的；提早結束時 R.of 會變小 */
const nowOf = () => (R.gameN === deck.n && R.of) || deck.of, ties = (of) => (R.prize ? spare(deck.D, of) : []), cards = () => { const of = nowOf(); return [...deck.D.slice(0, of), ...ties(of)]; };
/* shut：主辦人決定結算了，不再問要不要繼續 */
async function saveScore(q, of, played, s, shut = R.shut, l = R.raw?.l ?? -1) {
  await net.set(`rooms/${R.id}/game/${R.state.n}/score`, JSON.stringify({ q, of, x: ties(of).length, c: played, p: R.prize, w: R.warm, l, z: +!!shut, a: allOf(deck.D), s: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, pack(v)])) }));
}
/* 正式賽原定的題數出完、題庫還有剩：等主辦人選「結算」或「繼續」 */
const choose = () => isHost() && R.prize && !R.shut && !line?.cfg.tie && deck?.n === R.state.n && settled() && R.scoreQ + 1 === R.of && allOf(deck.D) > R.of;
async function goOn() { if (!choose()) return; await saveScore(R.scoreQ, allOf(deck.D), R.played, score, 1); await advance(); }
async function settle() { if (!choose()) return; await saveScore(R.scoreQ, R.of, R.played, score, 1); await advance(); }
/* 這一題結束了：打完了，或提早結束時已經記好成績 */
const settled = () => { const s = R.state; return s.ph === "play" && line?.q === s.q && line.n === s.n && !!(line.round?.final || R.scoreQ >= s.q); };
let deck = null, nextAt = 0, wrote = "", moving = false;
/* short：快速試玩，題目出完直接頒獎，不問要不要繼續。official：正式賽，照正式題庫出題並列出獎金名單；warm：暖身場，只用公開的暖身題，4 題大約 5 分鐘 */
async function begin({ official = false, warm = false, short = false, trial = false } = {}) {
  if (NY.hold && !NY.test) throw { show: "快到跨年倒數了，等煙火放完再開始出題。" };
  const { L } = warm ? { L: SAMPLE } : await bank(), n = (R.state.n || 0) + 1, g = `rooms/${R.id}/game/${n}`, D = trial ? [{ id: "war", k: "war", q: "福袋爭奪戰試玩：60 秒內，看誰撿到最多獎金！", a: true, why: "" }] : draw(L.filter((x) => !x.x), warm ? Math.min(WARM, R.set.n) : R.set.n), of = D.length; if (!D.length) throw { show: "題庫是空的。" };
  const xp = warm || trial ? null : await xpHost.begin(xpKey(n), `知識就是力量「${R.set.title}」`);
  try {
    if (n > 1) await net.set(`rooms/${R.id}/game/${n - 1}`, null).catch(() => {});
    if (official) D.push(...rest(L, D)); deck = { n, D, of, prize: +official, war: trial || war, trial }; wrote = ""; await net.set(g + "/deck", JSON.stringify(D)); await net.set(g + "/score", JSON.stringify({ q: -1, of, x: official ? spare(D, of).length : 0, c: 0, p: +official, w: +warm, a: official && !short ? allOf(D) : of, z: +short, s: {} }));
    if (R.set.bots) { const used = new Set(Object.values(R.players).map((p) => p.name)); shuffle(names().filter((x) => x !== LEAD && !used.has(x))).slice(0, R.set.bots).forEach((x, i) => net.set(`${g}/party/b${i}`, JSON.stringify(unit(x)))); }
    await ask(n, 0);
  } catch (e) { xpHost.cancel(xp); throw e; }
}
/* 主辦人站在舞台上，不答題、不計分。只認持有「小克瑞爾」這個 ID 的裝置（calendar/member.js 的 idHolders），改名冒充的人照一般玩家上場 */
let leadOk = {};
async function leader() {
  if (QUICK) return null;      // 快速試玩時，小克瑞爾也下場作答
  for (const p of order(R.players)) if (p.name === LEAD && p.on && p.ok) { leadOk[p.uid] ??= (await net.holders([{ uid: p.uid, name: p.name }]).catch((e) => { console.error(e); return null; }))?.length ?? undefined; if (leadOk[p.uid]) return p.uid; }
  return null;
}
/* 出第 q 題：在線上的人上場，站的位置和爆發能量接著上一題 */
async function ask(n, q) {
  const g = `rooms/${R.id}/game/${n}`, card = cards()[q]; if (!card) return; moving = true;
  try {
    const tie = card.tie ? rivals().map((x) => x.key) : null, got = R.gameN === n ? R.party : {}, units = await net.get(`rooms/${R.id}/unit`).catch(() => null) || {}, mc = await leader(); if (mc) units[mc] = JSON.stringify(build(LEAD, intros.get(LEAD), STAT, { cls: "priest" }));      // 主辦人用祭司，極限爆發是全體補血加復活
    const keys = bySign(order(R.players)).filter((p) => p.on && p.ok && p.uid !== mc && !(R.set.mc && p.uid === R.host) && (!tie || tie.includes(p.uid)) && (got[p.uid] || units[p.uid])).map((p) => p.uid).slice(0, SEATS - !!mc); if (mc) keys.unshift(mc);
    for (const k of keys) if (!got[k]) await net.set(`${g}/party/${k}`, units[k]);
    const bots = Math.min(R.set.bots || 0, SEATS - keys.length, names().length); for (let i = 0; i < bots; i++) if (!tie || tie.includes("b" + i)) keys.push("b" + i);
    if (keys.length <= !!mc) throw { show: "沒有人可以上場：至少要有一位玩家，或加入練習生。" };
    const S = line?.round, was = new Map(S ? line.cfg.keys.map((k, i) => { const u = S.men[i]; return [k, [Math.round(u.x), Math.round(u.y), Math.round(u.en * 10) / 10, u.ward]]; }) : []);
    const seats = keys.map((k, i) => { if (k === mc) return { bot: 0, mc: 1, x: was.get(k)?.[0] ?? MID, y: was.get(k)?.[1] ?? 238, w: 0 }; const w = was.get(k) || [MID + (i % 2 ? 1 : -1) * (70 + Math.floor(i / 2) % 7 * 62), 360 + Math.floor(i / 14) * 62 + i % 3 * 14, 0, score[k]?.right || 0]; return { bot: k[0] === "b" && k.length < 4 ? 1 : 0, x: w[0], y: w[1], en: w[2], w: q ? w[3] : 0 }; });      // 中途離開再回來的人，免倒下先照答對的題數算
    await net.set(`${g}/r/${q}/start`, JSON.stringify({ seed: Math.floor(Math.random() * 2 ** 31), no: q, of: nowOf(), ...(tie ? { tie } : {}), ...((deck.prize ?? R.prize) || deck.trial ? { luck: 1 } : {}), ...(warOn() ? { war: 1 } : {}), ...(deck.trial ? { trial: 1 } : {}), ...(DEMO ? { slow: 1 } : {}), k: card.k, q: card.q, o: card.o, img: card.img, lv: 5, keys, seats })); await net.set(`rooms/${R.id}/state`, { ph: "play", n, q });
    if (q > 0) net.set(`${g}/r/${q - 1}`, null).catch(() => {});
  } finally { moving = false; }
}
/* 接手主持：把這一場的題目讀出來 */
async function takeOver() { const n = R?.state.n; if (!n || R.state.ph !== "play" || deck?.n === n) return; const v = await net.get(`rooms/${R.id}/game/${n}/deck`).catch(() => null); if (v) { const D = JSON.parse(v); deck = { n, D, of: D.length }; } }
/* 每半秒看一次：這一題結束就記成績，再自動出下一題 */
function direct() {
  const s = R.state, S = line?.round; if (!settled() || deck?.n !== s.n) return;
  const id = `${s.n}.${s.q}`; if (wrote !== id) {
    wrote = id; nextAt = net.now() + R.set.gap * 1000; if (R.prize) giveBack(); if (R.scoreQ >= s.q) return; const next = { ...score }; if (line.cfg.tie) for (const k of line.cfg.tie) { const i = line.cfg.keys.indexOf(k); next[k] = { ...next[k], tb: (next[k]?.tb || "") + (i >= 0 && S.final[i].ok ? 1 : 0) }; }      // 加賽時不在線上的人算答錯
    else line.cfg.keys.forEach((k, i) => { if (!S.men[i].deck) next[k] = add(score[k], S.final[i]); });
    saveScore(s.q, R.of || line.cfg.of, (R.played || 0) + !line.cfg.tie, next).catch((e) => console.error(e)); return;
  }
  if (R.set.gap && !R.pause && !choose() && !NY.hold && !moving && net.now() >= nextAt && document.querySelector("dialog[open]") === null) advance();
}
/* 打完以後才撿到的福袋：成績在打完時就記好了，換題或頒獎前再補上去。補過的題號記在成績的 l，換人主持也不會補兩次 */
const lateOf = (i) => { const S = line?.round; return S?.final && line.cfg.luck && !line.cfg.tie && !S.men[i].deck && R.scoreQ >= line.q && R.raw?.l !== line.q ? S.men[i].res.bags - S.final[i].bags : 0; };
const withLate = (s, v) => ({ ...s, bags: (s?.bags || 0) + v });
async function addLate() {
  const next = { ...score }; let any = 0; line.cfg.keys.forEach((k, i) => { const v = lateOf(i); if (v && next[k]) { any = 1; next[k] = withLate(next[k], v); } }); if (!any) return;
  moving = true; try { await saveScore(R.scoreQ, R.of, R.played, next, R.shut, line.q); score = next; if (R.raw) R.raw.l = line.q; } finally { moving = false; }
}
async function advance() { const s = R.state; if (moving || !settled() || !(R.scoreQ >= s.q)) return; const over = s.q + 1 >= R.of && !tieNext(s.q); if (NY.hold && !over) return; await addLate(); if (over) await net.set(`rooms/${R.id}/state`, { ph: "end", n: s.n, q: s.q }); else await ask(s.n, s.q + 1).catch((e) => { console.error(e); if (e.show) P.hint(e.show, 3000); }); }

/* 正式賽時，小克瑞爾斷線回來，暫代的人在這一題結束後把主持還給他 */
async function giveBack() { const r = R, u = r.players[r.host]?.name === LEAD ? null : await leader(); if (u && R === r && isHost() && u !== user.uid) net.set(`rooms/${r.id}/host`, u).catch((e) => console.error(e)); }
/* 提早結束出題。now 是立刻停：答案公布了就算這題的對錯（這場龍王不算），還沒公布就不算這題；不然就等這題打完。之後照常加賽、頒獎 */
async function wrapUp(now) {
  const s = R.state, S = line?.round; if (!isHost() || s.ph !== "play" || line?.q !== s.q || deck?.n !== s.n) return; const end = () => net.set(`rooms/${R.id}/state`, { ph: "end", n: s.n, q: s.q });
  if (line.cfg.tie) return end();
  if (R.scoreQ >= s.q || !now) { await saveScore(R.scoreQ, s.q + 1, R.played || 0, score, 1); if (R.scoreQ >= s.q) await advance(); return; }
  const known = S.ans && !line.cfg.keys.every((k, i) => S.men[i].deck || S.men[i].res.ok === null), next = { ...score }; if (known) (S.final || S.result()).forEach((x, i) => { if (!S.men[i].deck) next[line.cfg.keys[i]] = add(score[line.cfg.keys[i]], S.final ? x : { ...x, ix: null, clear: false, perf: 0 }); });
  wrote = `${s.n}.${s.q}`; nextAt = net.now() + 3000; await saveScore(s.q, s.q + 1, (R.played || 0) + !!known, next, 1, S.final ? undefined : s.q); await advance();
}
function askWrap() {
  const d = $("dlg"), C = line?.cfg; if (!C || R.state.ph !== "play") return; const over = settled() && R.scoreQ >= C.no, done = R.played || 0, shut = (f) => () => { d.close(); run(f); }, gate = (n) => (R.prize ? `參加獎答滿 ${joinAt(n)} 題、鬥士獎打過 ${fightAt(n)} 場龍王` : ""), p = (...t) => el("p", "", ...t); d.className = "cal-dlg ox-dlg";
  const go = C.tie ? [p("現在結束加賽並頒獎嗎？還同分的人會並列，平分獎金。")] : [p(`已經算分 ${done} 題，原本要出 ${R.of || C.of} 題。結束後不再出新題${R.prize ? "，前三名同分會照樣加賽，再頒獎。" : "，直接頒獎。"}`), ...(R.prize ? [p(`門檻會照實際題數調整：${gate(done + !over)}。`)] : [])];
  d.replaceChildren(el("h2", "", "提早結算"), ...go, ...(over || C.tie ? [] : [el("p", "", "「立刻結算」會停掉這一題：答案公布了就算對錯，還沒公布就不算。")]), el("div", "ox-row", ...(C.tie ? [btn("結束加賽並頒獎", shut(() => wrapUp(true)), "main")] : over ? [btn("現在結算", shut(() => wrapUp(false)), "main")] : [btn("這題打完就結算", shut(() => wrapUp(false)), "main"), btn("立刻結算", shut(() => wrapUp(true)))]), btn("取消，繼續出題", () => d.close()))); d.showModal();
}

/* 獎金名次的名單：電腦練習生不算（試玩版例外，才看得到效果），主辦人不算 */
const person = (key) => ({ key, name: R.party[key]?.name || R.players[key]?.name || "？", code: R.party[key]?.code, cls: R.party[key]?.cls, me: key === user.uid, ...score[key] }), real = (k) => DEMO || !/^b\d+$/.test(k);
const standing = () => contest(Object.keys(score).filter(real).map(person).filter((x) => QUICK || x.name !== LEAD)), rivals = () => tied(standing());
/* 第 q 題以後要不要加賽：同分碰到前三名、還有加賽題、同分的人至少一個在線上 */
const tieNext = (q) => q + 1 >= R.of && q + 1 < R.of + (R.extra || 0) && rivals().some((x) => /^b\d+$/.test(x.key) || on(x.key));

/* ---------- 一場遊戲 ---------- */
const show = createShow(); let card = null;
function openGame(n) {
  const r = R; ended = 0; r.gameN = n; r.party = {}; r.scoreQ = -1; r.prize = r.warm = r.of = r.extra = r.played = r.shut = 0; r.raw = r.gift = paintCash = paintDraw = null; score = {}; last = {}; $("oxEnd").hidden = true; r.goffs?.forEach((f) => f?.()); const g = `rooms/${r.id}/game/${n}`; r.goffs = [
    net.onAdd(g + "/party", 0, (k, v) => { r.party[k] = JSON.parse(v); img(`men/${r.party[k].code}_walk.webp`); r.wake?.(); }),
    net.on(g + "/score", (v) => { if (R !== r || !v) return; const x = JSON.parse(v); r.raw = x; r.gift = x.g || null; r.of = x.of; r.extra = x.x || 0; r.prize = x.p || 0; r.warm = x.w || 0; r.played = x.c || 0; r.shut = x.z || 0; r.all = x.a || 0; r.scoreQ = x.q; score = Object.fromEntries(Object.entries(x.s || {}).map(([k, a]) => [k, openScore(a)])); board?.now(); seeGift(); }, () => {}),
    net.on(g + "/note", (v) => { r.note = v ? JSON.parse(v) : null; }, () => {}),
  ];
  makeStage(); $("stage").hidden = false; document.body.classList.add("bt-on"); P.home(); music(true);
}
async function question(n, q, frames) {
  const r = R, id = `${n}.${q}`; if (!frames && r.asked === id) return; r.asked = id; const base = `rooms/${r.id}/game/${n}/r/${q}`; let cfg; try { cfg = JSON.parse(await net.get(base + "/start")); } catch (e) { return console.error(e); }
  /* 上場的角色還沒全部收到就等一下 */
  for (let i = 0; i < 40 && !cfg.keys.every((k) => r.party[k]); i++) await new Promise((ok) => { r.wake = ok; setTimeout(ok, 150); }); if (R !== r || r.asked !== id) return; cfg.party = cfg.keys.map((k) => r.party[k] || { ...unit("？"), name: "？" }); cfg.map = cfg.o ? MAP4 : MAP;
  line?.stop(); const L = line = createLine({ net, base, room: `rooms/${r.id}`, uid: user.uid, cfg, isHost, here: (u) => on(u) && !!r.players[u].ok, up: () => r.up, hint: (t, ms) => P.hint(t, ms), answer: () => (deck?.n === n ? key(cards()[q]) : (takeOver(), null)), onAnswer: () => { const d = cards()[q]; net.set(`rooms/${r.id}/game/${n}/note`, JSON.stringify({ q, a: d.a, why: d.why, who: d.who, img2: d.img2 })).catch(() => {}); }, redo: () => R === r && r.asked === id && question(n, q, L.frames) }); L.n = n; L.q = q; if (L.me >= 0) xpHost.join(xpKey(n));
  const b = P.fight({ net: L, on: tell }); b.show = show; show.bind(L.round, cfg); chat8.clear(); const w8 = L.round.war, mine8 = L.me >= 0 ? L.round.men[L.me] : null, kit8 = { arts: KIT, more: ITEMS, cd: (k) => w8.left(mine8, k), has: (k) => mine8.war.have[k] }; b.kit = (u) => (w8 && u === mine8 && L.round.ans && u.res.ok && !u.deck && L.round.ph !== "show" ? kit8 : null); if (cfg.trial) board.see("bags"); else if (!q) board.see("right"); card = null; P.go(); L.go(frames); look();
  if (cfg.trial) P.hint(matchMedia("(pointer: coarse)").matches ? "拖左下角的搖桿走動，右下角放招" : "WASD 走動，按 1 衝撞、2 無敵、3 招風", 5000); else if (line.cfg.tie) { play("gong", 1); P.hint("前三名同分，加賽！", 3000); } else if (QUICK && !q) P.hint(matchMedia("(pointer: coarse)").matches ? "拖左下角的搖桿，走到你選的答案" : "用 WASD 或方向鍵走到你選的答案，連按兩次方向鍵奔跑", 6000);
}
function closeStage() { line?.stop(); line = null; P?.stop(); show.hush(); $("stage").hidden = true; $("oxEnd").hidden = true; document.body.classList.remove("bt-on"); music(false); if (R) R.asked = R.gameN = null; }
/* 福袋爭奪戰的聲音、字和自動對白 */
const chat8 = createWarTalk((u, text) => show.say(u, text, 1));
function warTell(d, S, me) {
  const { e, u } = d, now = S.b.time, mine = u === me, say8 = (x, ev) => x && chat8.say(x, ev, now, x === me), gap = (x, y) => (me ? Math.hypot(x - me.x, y - me.y) : 320), here = u ? gap(u.x, u.y) : 0, vol = mine ? 1 : Math.max(.12, .62 - here / 900), pan = u && me && !mine ? Math.max(-.6, Math.min(.6, (u.x - me.x) / 420)) : 0, snd = (id, v = 1, g = .06) => play(id, v * vol, g, pan), wav = (f, v, cut) => { if (vol > .3) clip(f, v * vol, cut); };
  if (e !== "orbs" && e !== "orb" && e !== "fast" && e !== "shell") show.war(e, d);
  if (e === "ram") { snd("Bpunch"); snd("roll", 1.2); wav("paralysis-thunder.m4a", .7, 420); if (S.men.some((x) => x.war?.fly && x !== u) || Math.random() < .3) say8(u, "ram"); if (mine) show.quake(4); }
  else if (e === "fly") { snd("evade"); if (mine) { play("wind", 2.2); if (d.by && d.by !== me) P.hint(`被${d.by.name}${u.war.fly.sec > 2 ? "炸飛了" : "撞飛了"}！`, 1400); } if (u.war.fly.sec <= 2) say8(u, "fly"); }
  else if (e === "crash") { snd("blunt", .9); wav("punch.mp3", .9); if (mine) { play("Bpunch", .8); clip("earthquake.mp3", .5, 350); if (d.sec > 2) setTimeout(() => clip("cantmove.mp3", .5, 900), 260); } show.quake(mine ? 13 : d.by === me ? 7 : here < 200 ? 3 : 0); if (d.sec > 2) say8(u, "boom"); }
  else if (e === "block") { if (mine) show.pop(u, "無敵！", "#bfe6ff", 18); snd("parry", .8); }
  else if (e === "shell") { snd("Bsanct", .8); snd("up", .7); say8(u, "shell"); } else if (e === "fast") { wav("powerup.mp3", .9); snd("roll"); say8(u, "fast"); } else if (e === "wind") { snd("Bwind"); snd("wind", 2.2); if (d.n) say8(u, "wind"); }
  else if (e === "orbs") { play("light", .7); setTimeout(() => play("enter", .4), 850); }
  else if (e === "orb") { if (d.o === "bomb") { snd("ready"); snd("charge", .8); say8(u, "bomb"); if (mine) P.hint("你頭上有炸彈！快碰別人傳出去", 2600); } else { snd(d.o === "fast" ? "up" : "full", .8); if (mine) P.hint(d.o === "fast" ? `存好加速了，按 ${ITEMS.fast.key} 使用` : `存好無敵了，按 ${ITEMS.shell.key} 使用`, 2000); } }
  else if (e === "pass") { snd("dodge"); snd("sel"); say8(u, "pass"); if (d.w === me) { play("ready", 1); play("charge", .8); P.hint(`${u.name}把炸彈傳給你了！快傳出去`, 2400); } else say8(d.w, "bomb"); if (mine) show.pop(u, "傳出去了！", "#a8ffb0", 18); }
  else if (e === "boom") { const v = mine ? 1 : Math.max(.45, 1 - gap(d.x, d.y) / 1100); clip("bomb-explode.mp3", v); play("explode", v, .06, pan); play("Bhell", v * .5); clip("earthquake.mp3", v * .6, 700); show.quake(Math.max(4, 17 - gap(d.x, d.y) / 32)); }
}
/* 炸彈的倒數聲（自己或附近的人頭上有炸彈，最後 3 秒變急）、三招冷卻好了的提示、最後 10 秒倒數。每一格看一次 */
let beat = {}; 
function warBeat(S, me) {
  const t = S.b.time; if (beat.S !== S) beat = { S, cd: {}, left: 99 };
  let near = null; for (const u of S.men) if (u.war?.bomb && (!near || u === me || near !== me && me && Math.hypot(u.x - me.x, u.y - me.y) < Math.hypot(near.x - me.x, near.y - me.y))) near = u;
  if (near) { const n = near.war.bomb - t, k = n < 3 ? Math.ceil(n * 4) + 100 : Math.ceil(n), v = near === me ? 1 : me ? Math.max(0, .5 - Math.hypot(near.x - me.x, near.y - me.y) / 900) : .2; if (k !== beat.n) { beat.n = k; if (v > .05) fuseTick(n < 3, v); } } else beat.n = null;
  if (me && S.war.on(me)) for (const k of ["active1", "active2", "burst"]) { const c = S.war.left(me, k) > 0; if (beat.cd[k] && !c) play("ready", .45); beat.cd[k] = c; }
  const s = Math.ceil(S.left); if (S.ph === "fight" && s <= 10 && s > 0 && s !== beat.left && line.cfg.trial) countBeep(s <= 3 ? 1 : 2); beat.left = s;
}
/* 戰鬥引擎和這一題的事件 → 聲音、字、鏡頭 */
function tell(t, d) {
  if (t !== "ox") return; const S = line.round, me = line.me >= 0 ? S.men[line.me] : null;
  if (d.k === "ph") { look(); if (d.ph === "count") play("gong", .8); if (d.ph === "done") play("coin", .7); }
  if (d.k === "war") return warTell(d, S, me);
  if (d.k === "fence") { play("iron", 1); play("Bpunch", .5); }
  if (d.k === "show") {
    if (me && !me.deck) { const ok = me.res.ok; show.pop(me, ok ? line.cfg.tie ? "答對！" : `答對！+${PT.right}` : "答錯了…", ok ? "#ffe27a" : "#ff9a8a", 24); play(ok ? "sel" : "evade", 1); if (ok) countBeep(ok ? 0 : 1); }
    S.men.forEach((u) => { if (u !== me && u.res.ok) show.pop(u, line.cfg.tie ? "答對！" : "+" + PT.right, "#ffe9a8", 14); });
  }
  const safe = me?.res.ok, near = me ? safe || me.deck || !line.cfg.o || me.side1 === d.z : true, zone = line.cfg.o && d.z ? d.z + " 區　" : "";
  if (d.k === "boss" && me?.deck) { if (tell.said !== S) P.hint("按 3 放極限爆發：全場補血，倒下的人都會站起來", 4500); tell.said = S; play("roar", .5); }
  else if (d.k === "boss") { if (safe) { if (!tell.said || tell.said !== S) P.hint(S.war ? "你答對了！福袋爭奪戰：1 衝撞、2 無敵、3 招風" : "你答對了！快去接天上掉下來的福袋和元寶", 3000); tell.said = S; } else if (near) P.hint(`${zone}${d.u.name} 降臨！`, 2600); play("roar", near && !safe ? .8 : .3); }
  if (d.k === "clear" && near) { P.hint(`${zone}打倒龍王了！${line.cfg.o ? "這一區" : "答錯的人"}每人 +${PT.clear} 分`, 2600); play("gong", .8); } if (d.k === "timeup") P.hint("時間到，龍王飛走了", 2400); if (d.k === "allok") P.hint("全部答對！福袋和元寶雨來了", 2600);
  /* 副本機制：只提醒要處理的那一區 */
  if (d.k === "mech") { const mine = me && !me.deck && !safe && near; if (d.ph === "start") { if (mine) { P.hint(`${MECH[d.m.k].n}　${d.m.k === "bust" ? (d.m.on.includes(me) ? d.m.mine : me.tank ? d.m.tank : d.m.tip) : d.m.tip}`, 4000); play("gong", .7); } } else { if (mine) P.hint(d.ok ? `${MECH[d.m.k].n}處理成功！` : d.m.k === "bust" ? "死刑沒處理好！" : `${MECH[d.m.k].n}　${d.m.hurt.length} 人沒站好`, 1600); play(d.ok ? "sel" : "Bpunch", mine ? .9 : .25); for (const u of d.m.hurt) show.pop(u, d.m.k === "tower" ? "有空塔！" : d.m.k === "bust" ? (d.m.slain.includes(u) ? "在紅圈裡，即死！" : "沒撐住！") : d.m.k === "iron" || d.m.k === "donut" ? "易傷！" : "即死！", "#ff6a5a", u === me ? 24 : 16); } }
  if (d.k === "bag") {      // 獎金：自己每撿一個都顯示，別人的字比較小
    const k = d.gold ? "元寶" : "福袋", n = d.gold ? LUCK.gold : LUCK.bag;
    show.pop(d.u, line.cfg.luck ? `${k} +${n.toLocaleString("en-US")} gil` : k, d.gold ? "#fff0a0" : "#ffd45a", d.u === me ? 18 : 11); if (S.war) show.war("bag", { x: d.x, y: d.y, gold: d.gold }); if (d.u === me) { play("coin", .9); if (d.gold) play("full", .5); } else if (S.war && me?.res.ok && Math.hypot(d.x - me.x, d.y - me.y) < 260) play("coin", .16, .12); if (d.gold && S.war && Math.random() < .6) chat8.say(d.u, "gold", S.b.time, d.u === me);
  }
}

/* ---------- 舞台上的畫面 ---------- */
/* 配樂（使用者 2026-12-28 22:28：開戰後聽到的是各龍王的 BGM）：平常放問答音樂；開戰後，和龍王關在一起的人聽自己那區龍王的曲子（battle/dk8/，和副本挑戰同一批），打倒或時間到就淡回問答音樂。
   答對的人維持問答音樂；主辦人和觀戰的人聽還沒打倒的第一隻龍王。每 0.1 秒看一次現在該放哪一首，中途加入、換題、重新對時都不會放錯 */
const VOL = { quiz: .28, lord: .3, war: .3, win: .42 };
function enemy() {
  const S = line?.round; if (!S || S.mute || line.cfg.tie || R?.state.ph !== "play") return null; const me = line.me >= 0 ? S.men[line.me] : null;
  if (S.ph === "show" && me && !me.deck && !me.res.ok) { const i = S.b.wrong.filter((z) => S.men.some((u) => !u.deck && u.side1 === z)).indexOf(me.side1); return { k: LORDS[(line.cfg.no + i) % LORDS.length], soon: true }; }      // 公布答案時先下載
  if (S.ph !== "fight" || me && !me.deck && me.res.ok) return null;
  const p = S.packs.find((x) => !x.done && x.boss && (!me || me.deck || x.z === me.side1)); return p ? { k: p.boss.code } : null;
}
/* 爭奪戰的音樂是「寶箱怪BGM」（使用者 2026-12-29 指定，取自小英雄大對抗）：開著的時候，撿福袋的人聽這首；打龍王的人照舊聽自己那區龍王的曲子。結尾有一秒空白，提早繞回開頭 */
const chest = () => { const S = line?.round, m = S && line.me >= 0 ? S.men[line.me] : null; return !!S?.war && !S.mute && R?.state.ph === "play" && ["fight", "rest"].includes(S.ph) && (!m || m.deck ? !S.packs.some((x) => !x.done) : m.res.ok); };
/* 頒獎的勝利曲只在頒獎畫面放，放完接回問答音樂。一次只放一首，做法在 music.js */
let cheer = false; const fanfare = () => { cheer = true; };
const tunes = createMusic(() => {
  const quiz = { k: "quiz", vol: VOL.quiz, src: "quiz/assets/bgm.mp3" }; if (cheer && ($("oxEnd").hidden || tunes.ended("win"))) cheer = false;
  if (cheer) return { k: "win", vol: VOL.win, src: "battle/snd/mz_win.m4a", once: true, fresh: true, or: quiz };
  if (chest()) return { k: "war", vol: VOL.war, src: "ox/war_bgm.mp3", fresh: true, end: 110, or: quiz };
  const e = enemy(), d = e && { k: "lord", src: `battle/dk8/bgm_${e.k.slice(3)}.m4a` }; return !e ? quiz : e.soon ? { ...quiz, next: d } : { ...d, vol: VOL.lord, fresh: true, or: quiz };
});
const music = (go) => (go ? tunes.on() : tunes.off());
function makeStage() {
  if (P) return; const typing = () => /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
  P = createPlay({ live: () => !$("stage").hidden && !typing() && !document.querySelector("dialog[open]") && $("oxEnd").hidden, keep: () => typing(), escape: () => { if (document.activeElement === $("oxIn")) { $("oxIn").blur(); return true; } return false; }, start: () => {}, tick });
  $("snd").onclick = () => { tunes.tick(); $("snd").blur(); };      // 開關音效由 play.js 做，音樂跟著開關
  board = createBoard(rows, () => !!(line?.cfg.luck)); $("stage").append(board.box);
  $("oxNames").onclick = () => { show.all = !show.all; $("oxNames").textContent = show.all ? "名字：全部" : "名字：自己"; $("oxNames").blur(); }; $("oxLeave").onclick = () => { $("oxLeave").blur(); QUICK ? confirmBox("要結束試玩，回到祭典活動頁嗎？", "結束試玩", leave) : confirmBox("要離開這個房間嗎？成績會保留到這一場結束。", "離開房間", leave); };
  $("oxSay").onsubmit = (e) => { e.preventDefault(); const t = $("oxIn").value.trim(); $("oxIn").value = ""; $("oxIn").blur(); if (t) talk(t); };
  EMO.forEach((t) => { const x = el("button", "", t); x.type = "button"; x.onclick = () => { talk(t); x.blur(); }; $("oxEmo").append(x); });
  addEventListener("keydown", (e) => { if (e.key === "Enter" && !$("stage").hidden && $("oxEnd").hidden && !typing() && !document.querySelector("dialog[open]") && document.activeElement?.tagName !== "BUTTON") { e.preventDefault(); $("oxIn").focus(); } });
}
let lastTalk = 0; function talk(t) { if (!R || performance.now() - lastTalk < 900) return; lastTalk = performance.now(); net.push(`rooms/${R.id}/chat`, { u: user.uid, t: t.slice(0, 40), at: TS }).catch((e) => console.error(e)); }
function hear(v) {
  const p = R.players[v.u]; R.chat.push({ n: p?.name || "？", t: String(v.t) }); R.chat = R.chat.slice(-30); const i = line?.cfg.keys.indexOf(v.u) ?? -1; if (i >= 0 && line.round) { const u = line.round.men[i]; show.say(u, v.t); }
  for (const box of [$("oxLog"), $("roomLog")]) if (box) { box.append(el("p", "", el("b", "", (p?.name || "？") + "："), String(v.t))); while (box.children.length > (box.id === "oxLog" ? 5 : 30)) box.firstChild.remove(); box.scrollTop = 1e6; }
}
/* 排行用：累計成績加上這一題目前的數字 */
function rows() {
  const S = line?.round, K = line?.cfg.keys || [], out = Object.entries(score).map(([key, s]) => ({ key, name: R.party[key]?.name || R.players[key]?.name || "？", me: key === user.uid, ...s })), by = new Map(out.map((x) => [x.key, x]));
  if (S && !line.cfg.tie && R.scoreQ < line.q) (S.final || S.result()).forEach((x, i) => { if (S.men[i].deck) return; const key = K[i], a = by.get(key); let b = x.ok === null ? { ...zero(), ...score[key], dmg: (score[key]?.dmg || 0) + x.dmg } : add(score[key], x); b = { key, name: S.men[i].name, me: key === user.uid, ...b }; if (a) Object.assign(a, b); else out.push(b); });
  else if (S?.final) K.forEach((k, i) => { const v = lateOf(i), a = by.get(k); if (v && a) a.bags = withLate(a, v).bags; }); return out;
}
/* 每一段開始時換樣子 */
function look() {
  const S = line.round, ph = S.ph, st = $("stage"), quiz = ["read", "count", "wait", "show", "done"].includes(ph) || ph === "rest", fight = ph === "fight"; show.wide = quiz || S.b.watch || fight && !!(S.men[line.me]?.res.ok || S.men[line.me]?.deck); show.bars = fight; st.classList.toggle("quiz", !fight); st.classList.toggle("ox-watch", !!S.b.watch); st.dataset.ph = ph; board?.now(); paintHost();
}
let bossTop = 0, hudT = 0, shown = 0, picOf = "", cardLow = 0;
function pic(f) { picOf = f || ""; const i = $("oxPic"); i.hidden = !f; if (f) i.src = "ox/q/" + f; else i.removeAttribute("src"); i.onerror = () => { i.hidden = true; $("oxCard").classList.remove("pic"); }; }
function tick(b) {
  board.paint(); const S = line?.round; if (!S) return; const C = line.cfg, box = $("oxCard"), ph = S.ph, cam = P.view.cam; if (S.war) warBeat(S, line.me >= 0 ? S.men[line.me] : null); if (C.trial) put($("oxQ"), ph === "fight" ? `福袋爭奪戰　剩 ${Math.ceil(S.left)} 秒` : C.q);
  if (card !== C) { card = C; $("oxKind").textContent = C.trial ? "試玩" : KIND[C.k] || "題目"; $("oxQ").textContent = C.q; box.className = "ox-card drop" + (C.o ? " four" : "") + (C.img ? " pic" : "") + (C.trial ? " trial" : ""); $("oxOpts").replaceChildren(...(C.o || []).map((t, i) => el("li", "ABCD"[i], el("b", "", "ABCD"[i]), el("span", "", t)))); pic(C.img); $("oxWhy").textContent = ""; $("oxAns").textContent = ""; shown = 0; box.style.setProperty("--len", C.q.length); }
  const dock = ph === "fight"; box.classList.toggle("dock", dock); box.classList.toggle("told", !!S.ans);
  if (S.ans && !C.trial && !$("oxAns").textContent) { $("oxAns").textContent = S.ans === "O" ? "答案是 ○" : S.ans === "X" ? "答案是 ✕" : `答案是 ${S.ans}　${C.o["ABCD".indexOf(S.ans)]}`; $("oxAns").className = S.ans; for (const x of $("oxOpts").children) x.classList.toggle("yes", x.classList.contains(S.ans)); } const N = R?.note; if (S.ans && N?.q === C.no) put($("oxWhy"), (N.who ? `${N.who}：` : "") + (N.why || "")); if (S.ans && N?.q === C.no && N.img2 && /^[\w-]{1,40}\.webp$/.test(N.img2) && picOf !== N.img2) { pic(N.img2); box.classList.add("pic"); }
  if (!dock) { const w = Math.min(innerWidth * (C.img && innerWidth > innerHeight ? .58 : .94), Math.max(330, Math.min(C.img ? 1040 : 860, (C.img ? 700 : 560) * cam.base * 1.25))); box.style.width = w + "px"; } else box.style.width = "";
  const low = dock ? 0 : Math.round(box.offsetTop + box.offsetHeight + 8); { const y = dock ? box.offsetTop + box.offsetHeight + 6 : 0; if (y !== bossTop && innerWidth > innerHeight) { bossTop = y; $("boss").style.top = y ? y + "px" : ""; } } if (low !== cardLow) { cardLow = low; $("oxHost").style.setProperty("--card", low + "px"); }      // 直拿手機時，主持人的按鈕排在題卡下面
  const left = Math.ceil(S.left), big = $("oxNum"); big.hidden = ph !== "count"; if (ph === "count" && left !== shown) { shown = left; big.textContent = left; big.classList.toggle("hot", left <= 3); big.style.animation = "none"; void big.offsetWidth; big.style.animation = ""; countBeep(left > 3 ? 2 : 1); }
  $("oxBar").style.transform = `scaleX(${ph === "read" ? 1 : ph === "count" ? S.left / 10 : 0})`;
  const now = performance.now(); if (now < hudT) return; hudT = now + 200; const of = C.tie ? C.of : R?.of || C.of; put($("oxNo"), C.trial ? (ph === "fight" ? `剩 ${Math.ceil(S.left)} 秒` : "福袋爭奪戰") : C.tie ? `加賽第 ${C.no - of + 1} 題` : `${R?.warm ? "暖身" : ""}第 ${C.no + 1} 題／共 ${of} 題`);
  const mine = C.o && !b.me.res?.ok && !b.watch ? S.packs.find((k) => k.z === b.me.side1) : null, open = S.packs.filter((k) => !k.done), boss = mine ? mine.boss : open.map((k) => k.boss).find((u) => u?.alive) || S.boss, bb = $("boss"); bb.hidden = ph !== "fight" || !S.men.some((u) => !u.res.ok) || !!mine?.done; if (!bb.hidden) { const alive = boss?.alive; put(bb.querySelector("b"), alive ? `${boss.pen && C.o ? boss.pen + " 區　" : ""}${boss.name}　${Math.ceil(boss.hp)} / ${boss.mh}` : "龍王倒下了"); put(bb.querySelector("small"), `${Math.max(0, Math.ceil(S.left))} 秒`); bb.querySelector("i i").style.transform = `scaleX(${alive ? boss.hp / boss.mh : 0})`; bb.querySelector("i").hidden = !alive; }
  const L = sorted(rows()), i = L.findIndex((x) => x.me), m = L[i]; put($("oxMe"), line?.cfg.trial ? (m ? `第 ${rankOf(L, m)} 名　福袋獎金 ${(m.bags || 0).toLocaleString("en-US")} gil` : "") : b.me.deck && !b.watch ? "主辦人　極限爆發隨時可以放" : m && !L[0].right ? user.name : m && !b.watch ? `第 ${rankOf(L, m)} 名　答對 ${m.right} 題${m.streak > 1 ? `　連續答對 ${m.streak} 題` : ""}${m.bags ? `　福袋獎金 ${m.bags.toLocaleString("en-US")} gil` : ""}${b.me.ward ? `　免倒下 ${b.me.ward} 層` : ""}` : b.watch ? C.tie ? "同分的人加賽中，幫他們加油" : isHost() && R?.set.mc ? "你在主持，不下場" : "你在觀戰，下一題開始時上場" : "");
  const lead = b.me.deck && !b.watch, tip = C.tie && b.watch && (ph === "read" || ph === "count") ? "" : lead && (ph === "read" || ph === "count") ? "你是主辦人，在舞台上不用作答" : { read: C.trial ? "準備開始！撿福袋、搶道具、傳炸彈" : C.o ? "先看題目，走到 A、B、C、D 其中一區" : "先看題目，走到 ○ 或 ✕ 那一邊", count: C.o ? "倒數結束前決定要站哪一區" : "倒數結束前決定要站哪一邊", wait: "柵欄升起！", rest: "", done: C.trial ? "時間到，看看誰撿最多" : R?.prize && !R.shut && !C.tie && C.no + 1 >= of && C.no + 1 < (R.all || 0) ? `${of} 題出完了，等主辦人決定結算或繼續` : C.no + 1 >= of && R?.scoreQ >= C.no && !tieNext(C.no) ? "全部題目結束，準備頒獎" : NY.hold ? "等跨年倒數，先不出下一題" : R?.pause || !R?.set.gap ? "等主持人出下一題" : C.no + 1 >= of ? "前三名同分，馬上加賽" : "下一題馬上開始" }[ph] || ""; put($("oxTip"), tip); $("oxTip").hidden = !tip; if (isHost()) paintHost();
}
function paintHost() {
  const box = $("oxHost"); if (!box) return; const h = isHost() && !TRIAL && R.state.ph === "play"; box.hidden = !h; if (!h) return; const done = settled(), over = line && line.cfg.no + 1 >= (R.of || line.cfg.of), more = over && tieNext(line.cfg.no), lastQ = over && !more; if (!box.children.length) {
    const a = btn("", () => { a.blur(); if (choose()) confirmBox("現在結算頒獎嗎？之後就不能再繼續出題了。", "結算頒獎", () => run(settle)); else advance(); }, "main"), p = btn("", () => { p.blur(); R.pause = !R.pause; paintHost(); }), e = btn("提早結算", () => { e.blur(); askWrap(); }), v = btn("", () => { v.blur(); setWar(!warOn()); paintHost(); P.hint(`福袋爭奪戰：${warOn() ? "開" : "關"}，下一題生效`, 2400); }); v.className += " ox-war"; box.append(el("span", "", "主持人"), a, p, e, btn("", () => run(goOn), "main"), v); }
  const [, a, p, e, go, v] = box.children; put(v, `爭奪戰：${warOn() ? "開" : "關"}`); v.setAttribute("aria-pressed", warOn()); const ask = choose(); go.hidden = !ask; if (ask) put(go, `繼續出 ${allOf(deck.D) - R.of} 題${deck.D[R.of]?.x ? "生活冷知識" : ""}`); put(a, ask ? "結算頒獎" : lastQ ? "頒獎" : more ? "加賽一題" : "下一題"); a.disabled = !done || NY.hold && !lastQ && !ask; e.hidden = ask; p.hidden = !R.set.gap || ask || QUICK; put(p, R.pause ? "恢復自動出題" : "先停在這題");
}
/* 頒獎 */
/* 重新整理或中途進來時，成績和角色可能比「結束了」晚到，等收齊再頒獎 */
async function ending(n) { const r = R; for (let i = 0; i < 80 && !(r.raw && Object.keys(score).every((k) => r.party[k])); i++) await new Promise((ok) => setTimeout(ok, 100)); if (R === r && r.state.ph === "end" && r.state.n === n) finish(n); }
function finish(n) {
  if (ended === R.id + n) return; ended = R.id + n; const L = Object.keys(score).map(person), C = standing(), J = joinAt(R.played || 0), K = fightAt(R.played || 0), W = prizes(C, J), G = fighters(W, K), box = $("oxEnd"), trial = line?.cfg.trial; line?.stop(); if (trial) return trialEnd(box, L);
  const T3 = W.slice(0, 3), man = (x, act = "win") => { const i = el("i", "ox-spr"); i.setAttribute("aria-hidden", "true"); if (x.code === "moogle") i.style.backgroundImage = `url(battle/men/moogle_${act}.webp)`; else if (x.code) wear(i, x.code, act, x.cls); return i; };
  const pod = el("div", "ox-pod", ...[1, 0, 2].filter((i) => T3[i]).map((i) => el("div", "p" + (i + 1), man(T3[i].x), el("b", "", T3[i].x.name), el("span", "", `答對 ${T3[i].x.right} 題`), el("em", "", String(T3[i].r)))));
  const T = titles(C), tt = el("div", "ox-tt", ...T.map((t) => el("div", t.x.me ? "me" : "", man(t.x, "walk"), el("b", "", t.n), el("span", "", t.x.name), el("small", "", `${t.d} ${t.v}`))));
  const boss = isHost() || user.name === LEAD, S = R.prize ? giftSheet(n, W, G, J) : null, cash = S ? el("section", "ox-cash") : null;
  sheet = S; if (S) { paintCash = () => cash.replaceChildren(el("h3", "", "獎金名單"), el("ol", "", ...W.filter((w) => w.top && w.gil || giftOf(S, w)).map((w) => el("li", (w.top ? "top" : "") + (w.x.me ? " me" : ""), el("i", "", w.top ? `第 ${w.r} 名${w.n > 1 ? "並列" : ""}` : "參加獎"), el("b", "", w.x.name), el("span", "", `答對 ${w.x.right} 題${w.top && giftOf(S, w) ? "，加參加獎" : ""}`), el("em", "", wan((w.top ? w.gil : 0) + (giftOf(S, w) ? GIFT : 0)))))), el("h3", "", "鬥士獎"), el("ol", "", ...G.map((g) => el("li", "top" + (g.x?.me ? " me" : ""), el("i", "", g.n), el("b", "", g.x?.name || "從缺"), el("span", "", g.x ? `打 ${g.x.fn} 場，平均是同職業的 ${g.v} 倍` : `沒有人打滿 ${K} 場`), el("em", "", g.x ? wan(g.gil) : "")))), ...(S.rows.some((r) => r.luck) ? [el("h3", "", "福袋獎金（另外加發）"), el("ol", "luck", ...S.rows.filter((r) => r.luck).sort((p, q) => q.luck - p.luck).map((r) => el("li", W.find((w) => w.x.name === r.n).x.me ? "me" : "", el("b", "", r.n), el("em", "", wan(r.luck)))))] : []), el("small", "", `名次只看答對題數，同分加賽最多 ${TIES} 題，還同分就平分那幾個名次的獎金。答滿 ${J} 題有參加獎，最後由主辦人確認。鬥士獎看每場平均，至少打過 ${K} 場龍王，知識榜前三名不重複領；得主照樣領參加獎。`)); paintCash(); if (mayPrize() && !QUICK) keep(S); }
  const go = el("p", "ox-draw"); if (S) { paintDraw = () => { const id = S.draw, a = el("a", "cal-b main", "前往福引抽獎"); go.hidden = !id || mayPrize() && isHost(); if (id) a.href = drawUrl(id); go.replaceChildren(a, el("span", "", "勾選到的人每人轉一次。")); }; paintDraw(); }
  const back = QUICK && isHost() ? el("span", "ox-end-b", btn("再玩一次", () => run(() => begin(QSET)), "main"), reMe(), Object.assign(el("a", "cal-b", "換玩福袋爭奪戰"), { href: "ox/index.html?demo&war" }), btn("改人數和題數", () => run(() => net.set(`rooms/${R.id}/state`, { ph: "wait", n: R.state.n, q: -1 })))) : isHost() ? btn("回等候室，再玩一場", () => run(() => net.set(`rooms/${R.id}/state`, { ph: "wait", n: R.state.n, q: -1 })), cash ? "" : "main") : el("p", "ox-wait", "等主持人決定要不要再玩一場");
  const xp = R.warm ? null : xpHost.finish(xpKey(n), Object.keys(score).filter((k) => !/^b\d+$/.test(k)).map((uid) => ({ uid, name: person(uid).name })));
  box.replaceChildren(el("div", "ox-end-in", el("h2", "", "頒獎"), pod, xp, go, ...(cash ? [cash] : []), ...(S && mayPrize() && !QUICK ? [giftBox(S, { save: saveGift, buttons: giftButtons, tip: isHost() ? "" : "你現在不是主持人，勾選只存在這個瀏覽器。" })] : []), tt, el("div", "ox-tw", table(C)), el("div", "ox-end-b", ...(cash && boss ? [copyBtn("複製得獎名單", () => cashText(S), "main")] : []), back, copyBtn("複製成績", report(C, W, T)), btn(QUICK ? "結束試玩" : "離開房間", leave)))); box.hidden = false; $("stage").hidden = false; document.body.classList.add("bt-on"); play("gong", 1); fanfare();
}
const reMe = () => btn("換角色", () => { try { localStorage.removeItem("oxTry"); } catch { /* 沒有就算了 */ } swap = true; leave(); });
/* 爭奪戰試玩結束：照撿到的獎金排名 */
function trialEnd(box, L) {
  const A = sorted(L, "bags"), me = A.findIndex((x) => x.me), li = (x, i) => el("li", (i < 3 ? "top" : "") + (x.me ? " me" : ""), el("b", "", `第 ${i + 1} 名　${x.name}`), el("em", "", `${x.bags.toLocaleString("en-US")} gil`));
  box.replaceChildren(el("div", "ox-end-in", el("h2", "", "福袋爭奪戰"), el("p", "ox-wait", me >= 0 ? `你撿到 ${A[me].bags.toLocaleString("en-US")} gil，第 ${me + 1} 名！試玩不發獎金。` : "試玩不發獎金。"), el("section", "ox-cash", el("ol", "luck", ...A.map(li))), el("div", "ox-end-b", btn("再玩一次", () => run(() => begin(QSET)), "main"), reMe(), Object.assign(el("a", "cal-b", "換玩 OX 龍王戰"), { href: "ox/index.html?demo" }), btn(QUICK ? "結束試玩" : "離開房間", leave)))); box.hidden = false; $("stage").hidden = false; document.body.classList.add("bt-on"); play("gong", 1); fanfare();
}
/* 獎金只在「正式賽」顯示：活動當天由小克瑞爾或管理者按「正式賽開始」（試玩版誰都能按） */
const mayPrize = () => DEMO || !!party() && (user.name === LEAD || user.admin);
/* 發獎清單：玩過的每個人（中途離開的也算）。預設勾選答滿門檻的人，前三名領名次獎，參加獎預設不勾；管理者勾的優先。同一場重新整理後，拿這個瀏覽器和這一場成績裡比較新的那份勾選 */
let paintCash = null, paintDraw = null, sheet = null; const giftOf = (S, w) => { const r = S.rows.find((r) => r.n === w.x.name); return !!r && picked(S, r, 0); };
function giftSheet(n, W, G, J) {
  const id = `${R.id}.${n}`, old = kept(), a = old?.id === id ? old : null, b = R.gift, last = a && (!b || a.t > b.t) ? a : b, top = W.filter((w) => w.top && w.gil), tb = (x) => (x.tb ? `，加賽 ${x.tb.replace(/1/g, "○").replace(/0/g, "✕")}` : ""), nth = (w) => `第 ${w.r} 名${w.n > 1 ? "（並列）" : ""}`;
  return { at: net.now(), t: last?.t || 0, id, draw: last?.draw || "", date: party()?.date || new Date(net.now() + 288e5).toISOString().slice(0, 10), join: J, j: { ...(last?.j || {}) }, base: top.reduce((s, w) => s + w.gil, 0) + G.reduce((s, g) => s + (g.gil || 0), 0),
    head: [...top.map((w) => `${nth(w)}　${w.x.name}　${wan(w.gil)}（答對 ${w.x.right} 題${tb(w.x)}）`), "", "鬥士獎（另外領參加獎）", ...G.map((g) => (g.x ? `${g.n}　${g.x.name}　${wan(g.gil)}（打 ${g.x.fn} 場，平均是同職業的 ${g.v} 倍）` : `${g.n}　從缺`))],
    rows: W.map((w) => ({ n: w.x.name, done: w.done, right: w.x.right, wrong: w.x.wrong, top: w.top && w.gil ? `${nth(w)} ${wan(w.gil)}` : "", off: +!(/^b\d+$/.test(w.x.key) || on(w.x.key)), luck: w.x.bags || 0, c: (w.top ? w.gil : 0) + (G.find((g) => g.x === w.x)?.gil || 0), d: [+(!w.top && w.done >= J), +(w.done >= J)] })) };
}
/* 別台改了勾選（或成績晚一點才收到）：換掉畫面上的名單 */
function seeGift() { const g = R?.gift; if (!g || !paintCash || !sheet || sheet.id !== `${R.id}.${R.state.n}` || !(g.t > sheet.t)) return; sheet.t = g.t; sheet.j = { ...g.j }; sheet.draw = g.draw || ""; paintDraw?.(); paintCash(); sheet.redraw?.(); if (mayPrize() && !QUICK) keep(sheet); }
/* 勾選後：存在這個瀏覽器；主持人另外寫進這一場的成績，大家的獎金名單跟著更新 */
function saveGift(S) {
  S.t = Math.max(net.now(), S.t + 1); keep(S); if (!R || S.id !== `${R.id}.${R.state.n}`) return; paintCash?.(); if (!isHost() || !R.raw) return;
  clearTimeout(saveGift.w); const r = R, n = R.state.n; saveGift.w = setTimeout(() => { if (R === r && r.state.n === n && r.state.ph === "end" && isHost()) net.set(`rooms/${r.id}/game/${n}/score`, JSON.stringify({ ...r.raw, g: { t: S.t, j: S.j, draw: S.draw } })).catch((e) => console.error(e)); }, 300);
}
/* 送去福引抽獎第二型（../lottery/turn.html）：勾了抽獎資格的人放進 localStorage，在新分頁核對後開始。draw 是抽獎房的代碼，同一場固定用同一個；記進成績後，房裡其他人會看到「前往福引抽獎」 */
const drawUrl = (id, host) => { const u = new URL("lottery/turn.html", document.baseURI); if (DEMO) u.searchParams.set("demo", ""); if (host) u.searchParams.set("host", ""); u.searchParams.set("room", id); return u.href; };
function toDraw(S, x) {
  const L = chosen(S, 1); if (!L.length) { x.textContent = "還沒有勾選抽獎的人"; setTimeout(() => (x.textContent = "送去福引抽獎"), 1800); return; }
  while (!S.draw || S.draw === S.id.split(".")[0]) S.draw = Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
  try { localStorage.setItem("youjincho-turn-in", JSON.stringify({ v: 1, id: S.draw, from: "ox", title: "跨年問答福引抽獎", date: S.date, at: Date.now(), players: L.map((name) => ({ name })) })); } catch { x.textContent = "這個瀏覽器不能存名單"; return; }
  window.open(drawUrl(S.draw, true), "_blank"); saveGift(S);
}
const giftButtons = (S) => [btn("送去福引抽獎", (e) => toDraw(S, e.target), "main"), copyBtn("複製參加獎名單", () => joinText(S)), copyBtn("複製抽獎名單", () => chosen(S, 1).join("\n")), copyBtn("複製每人合計", () => eachText(S))];
/* 回到大廳後再打開上一場的清單 */
function oldGift() { const S = kept(), d = $("dlg"); if (!S) return; d.className = "cal-dlg ox-dlg ox-dlg-gift"; d.replaceChildren(giftBox(S, { save: saveGift, buttons: giftButtons }), el("div", "ox-row", copyBtn("複製得獎名單", () => cashText(S)), btn("關閉", () => d.close()))); d.showModal(); }
const report = (L, W, T) => [`🎍 ${R.set.title}　成績`, ...W.slice(0, 10).map((w) => `${["🥇", "🥈", "🥉"][w.r - 1] || w.r + "."} ${w.x.name}　答對 ${w.x.right} 題`), "", ...T.map((t) => `${t.n}：${t.x.name}（${t.d} ${t.v}）`)].join("\n");

const copyBtn = (name, text, cls) => btn(name, async (e) => { const x = e.target; try { await navigator.clipboard.writeText(typeof text === "function" ? text() : text); x.textContent = "已複製"; } catch { x.textContent = "沒有複製成功"; } setTimeout(() => (x.textContent = name), 1800); }, cls);

/* ---------- 大廳和等候室 ---------- */
function confirmBox(text, yes, f) { const d = $("dlg"); d.className = "cal-dlg ox-dlg"; d.replaceChildren(el("p", "", text), el("div", "ox-row", btn(yes, () => { d.close(); f(); }, "main"), btn("取消", () => d.close()))); d.showModal(); }
const invite = () => `🎍 知識就是力量之福袋與龍王爭奪戰\n${R.set.title}開好了，點連結就能進來，最多 50 人同時上場：\n${url(R.id)}\n\n玩法：前半是非題，10 秒內走到 ○ 或 ✕；後半四選一，走到 A、B、C、D。答對接福袋和元寶，答錯就被關起來打龍王！\n用電腦玩最順，手機也可以。`;
let bankInfo = null; const setTo = (k, v) => net.set(`rooms/${R.id}/set`, { ...R.set, [k]: v }).catch((e) => console.error(e));
/* 開始鈕：活動當天小克瑞爾（和試玩版）分成暖身和正式賽，其他時候只有一個 */
function starts() {
  if (!mayPrize()) return [btn("開始", () => run(begin), "main ox-go")];
  const go = () => run(() => begin({ official: true })), why = DEMO ? [] : [bankInfo?.L === SAMPLE && "還沒有匯入正式題庫，現在開始會用公開的暖身題。", kept() && "這幾天已經比過一場正式賽，再比一場會蓋掉上一份得獎名單，請先複製。"].filter(Boolean);
  return [btn("暖身場（不計獎金和經驗值）", () => run(() => begin({ warm: true }))), btn("正式賽開始", () => (why.length ? confirmBox(why.join(""), "還是要開始", go) : go()), "main ox-go")];
}
function roomView() {
  const L = order(R.players).filter((p) => p.on), host = isHost(), s = R.set; bankInfo ||= bank().then((v) => { bankInfo = v; paint(); }); const B = bankInfo?.L ? bankInfo : null;
  const men = el("div", "ox-men", ...L.map((p) => { const m = MEN.find((x) => x[0] === p.name), i = el("i", "ox-spr"); i.setAttribute("aria-hidden", "true"); if (m) wear(i, m[1], "walk", classOf(p.name, intros.get(p.name)?.jobs)?.id); else i.style.backgroundImage = "url(battle/men/moogle_walk.webp)"; return el("div", p.uid === user.uid ? "me" : "", i, el("span", "", p.name), el("small", "", p.uid === R.host ? "主持人" : p.ok ? "準備好了" : "載入中")); }));
  const pick = (n, k, list) => { const x = el("select"); list.forEach(([v, t]) => x.append(new Option(t, v))); x.value = String(s[k]); x.disabled = !host; x.onchange = () => setTo(k, k === "mc" ? x.value === "true" : +x.value); return el("label", "", el("span", "", n), x); };
  const file = el("input"); file.type = "file"; file.accept = ".json,application/json"; file.hidden = true; file.onchange = () => run(async () => { const f = file.files[0]; if (!f) return; let v; try { v = JSON.parse(await f.text()); } catch { throw { show: "這不是題庫檔（JSON）。" }; } localStorage.setItem(bankKey, JSON.stringify({ list: clean(v) })); bankInfo = null; });
  const opts = el("div", "ox-set", pick("題數", "n", [6, 10, 20, 30].map((v) => [v, `${v} 題（兩種各 ${v / 2}）`])), pick("出題", "gap", [[5, "看完 5 秒後自動下一題"], [8, "看完 8 秒後自動下一題"], [15, "看完 15 秒後自動下一題"], [0, "主持人按了才出題"]]), pick("主持人", "mc", [[false, "也下場一起玩"], [true, "只主持，不下場"]]), pick("練習生", "bots", [0, 3, 7, 15, 23, 36].map((v) => [v, v ? `加 ${v} 位電腦` : "不加電腦"])), ...(host ? [(() => { const x = el("select"); x.append(new Option("關（輕鬆撿）", "0"), new Option("開（三招和道具球）", "1")); x.value = war ? "1" : "0"; x.onchange = () => setWar(x.value === "1"); return el("label", "", el("span", "", "福袋爭奪戰"), x); })()] : []));
  const qs = host ? el("div", "ox-bank", el("p", "", B ? `題庫：${B.n}，是非 ${B.L.filter((x) => !x.o && !x.x).length} 題、四選一 ${B.L.filter((x) => x.o && !x.x).length} 題${B.L.some((x) => x.x) ? `、加場的生活冷知識 ${B.L.filter((x) => x.x).length} 題` : ""}${B.L.filter((x) => !x.x).length < s.n ? "（比選的題數少，會全部出完）" : ""}` : "題庫讀取中…"), btn("匯入題庫", () => file.click()), ...(local() ? [btn("改回原本的題庫", () => { localStorage.removeItem(bankKey); bankInfo = null; paint(); })] : []), ...(user.admin && local() ? [btn("存成活動題庫", () => run(async () => { await net.set("bank", JSON.stringify({ v: 1, list: local() })); note = "活動題庫存好了，以後用這個帳號主持都會用到。"; }))] : []), btn("看題目和答案", () => { const d = $("dlg"); d.className = "cal-dlg ox-dlg"; d.replaceChildren(el("h2", "", B.n), el("p", "", "只有主持人看得到。自己也要下場的話，請先別看。"), el("ol", "ox-qs", ...B.L.map((x) => el("li", "", el("b", key(x), x.o ? key(x) : x.a ? "○" : "✕"), `${x.q}`, ...(x.o ? [el("em", "", x.o.map((t, i) => `${"ABCD"[i]} ${t}`).join("　"))] : []), el("small", "", (x.who ? x.who + "：" : "") + x.why)))), btn("關閉", () => d.close())); d.showModal(); }), file) : null;
  return [el("h2", "", s.title), el("p", "ox-lead", `房間代碼 ${R.id}，現在 ${L.length} 人。${host ? "人到齊後按「開始」；中途進來的人，下一題就會上場。" : "等主持人開始。"}${party()?.plan ? `　今晚 ${party().plan}。` : ""}`), signView(), men, opts, qs, xpHost.setup(host), el("div", "ox-row", ...(host ? [...starts()] : []), btn("複製邀請訊息", async (e) => { const x = e.target; try { await navigator.clipboard.writeText(invite()); x.textContent = "已複製，貼到 DC 就行"; } catch { x.textContent = "沒有複製成功"; } setTimeout(() => (x.textContent = "複製邀請訊息"), 2200); }), ...(mayPrize() && kept() ? [btn("上一場的發獎清單", oldGift)] : []), btn("離開房間", leave)), el("div", "ox-log", ...R.chat.map((c) => el("p", "", el("b", "", c.n + "："), c.t))), chatForm()].filter(Boolean);
}
function chatForm() { const i = el("input"), f = el("form", "ox-row", i, btn("說", null)); i.type = "text"; i.maxLength = 40; i.id = "roomIn"; i.placeholder = "跟大家打招呼"; i.setAttribute("aria-label", "聊天"); i.value = $("roomIn")?.value || ""; f.lastChild.type = "submit"; f.onsubmit = (e) => { e.preventDefault(); const t = i.value.trim(); i.value = ""; if (t) talk(t); }; return f; }
function paint() {
  const box = $("room"), kids = []; if (R && R.state.ph !== "wait") return; if (quickOn && !err) { $("demoNote").hidden = false; return box.replaceChildren(el("p", "ox-lead", "正在準備試玩，馬上開始…")); } const had = document.activeElement?.id === "roomIn", at = had ? $("roomIn").selectionStart : 0;
  if (err === "rules") kids.push(el("p", "", "連線還在準備中，開通後就能玩。現在可以先試玩。")); else if (err) kids.push(el("p", "", err === "gate" ? "連線的鑰匙還沒開通，請會長先到「你畫我猜」登入一次。" : "連不上，請檢查網路後重新整理。"));
  else if (!net) kids.push(el("p", "", "連線中…")); else if (QUICK && !R && (swap || !known())) kids.push(...pickMe()); else if (!user) kids.push(...(net.wait ? waitText(net.wait).map((t) => el("p", "", t)) : [joinForm()])); else if (R) kids.push(...roomView());
  else {
    const L = Object.entries(lobby || {}).filter(([, r]) => net.now() - r.at < 15e4 && r.n > 0).sort((a, b) => b[1].at - a[1].at);
    kids.push(el("p", "ox-lead", `你是「${user.name}」。${names().includes(user.name) ? "會用你自己的小人上場。" : "還沒有你的小人，這次先用莫古利上場。"}`), el("div", "ox-rooms", ...(L.length ? L.map(([id, r]) => { const x = btn("", () => run(() => enter(id)), "ox-room"); x.append(el("b", "", r.title), el("span", "", `${r.host} 主持，${r.n} 人，${r.ph === "wait" ? "等候中" : "進行中，可以中途加入"}`)); return x; }) : [el("p", "", "現在沒有開著的房間。")])), el("div", "ox-row", ...(QUICK ? [btn("直接試玩", () => { quickOn = true; paint(); quick(); }, "main")] : []), btn("我來主持，開房間", () => run(create), QUICK ? "" : "main"), xpHost.loginBtn(btn, say), ...(mayPrize() && kept() ? [btn("上一場的發獎清單", oldGift)] : []), ...(DEMO ? [] : [Object.assign(el("a", "cal-b", "先試玩"), { href: "ox/index.html?demo" })]), ...(TRIAL ? [] : [Object.assign(el("a", "cal-b", "試玩福袋爭奪戰"), { href: "ox/index.html?demo&war" })])));
  }
  if (note) kids.push(el("p", "ox-note", note)); $("demoNote").hidden = !DEMO; xpHost.keep(() => box.replaceChildren(...kids.filter(Boolean))); const log = box.querySelector(".ox-log"); if (log) { log.id = "roomLog"; log.scrollTop = 1e6; } if (had && $("roomIn")) { $("roomIn").focus(); $("roomIn").setSelectionRange(at, at); }
}
addEventListener("pagehide", () => { if (R) net.set(`rooms/${R.id}/players/${user.uid}/on`, false).catch(() => {}); });
if (new URLSearchParams(location.search).has("test")) window.__ox = { get R() { return R; }, get line() { return line; }, get P() { return P; }, get score() { return score; }, rows, advance, set score(v) { score = v; }, finish, setWar, tunes, testEnd: async (n) => { await saveScore(n - 1, n, n, score, 1); await net.set(`rooms/${R.id}/state`, { ph: "end", n: R.state.n, q: R.state.q }); }, standing, rivals, wrapUp, draw, rest, spare, clean, allOf, get deck() { return deck; }, goOn, settle, choose, get hold() { return NY.hold; } };
openAll();
