/* 福引抽獎第二型：球數＝人數，每個人在自己的裝置轉一次，抽出的球不放回去。
   ‧ 主辦人（管理者或小克瑞爾）開 turn.html?host&room=<代碼>，核對名單後按「開始」；玩家開 turn.html?room=<代碼>
   ‧ 名單由跨年問答帶過來：localStorage 的 youjincho-turn-in = { v:1, id, from, title, date, at, players:[{ name }] }，也可以自己貼
   ‧ 資料放即時資料庫的 ox/rooms/<代碼>，沿用問答房現有的規則：
       game/1/score  { run, title, date, names, pz:[{ c 珠色, n 獎品, g 獎金, k 顆數 }] }，大家都看得到
       game/1/deck   開始時就洗好的球，第 i 顆屬於名單第 i 位；只有主辦人那台讀得到，寫了就不能改
       game/1/r/<i>/start  名單第 i 位的結果，只有主辦人那台能寫，寫了就不能改。所以重新整理、斷線、改網頁都不能重抽
       in/<uid>      玩家按下「轉動」的通知，主辦人那台確認身分後才公布結果
   ‧ 主辦人核對名單時就先開好房間（state 是 wait，還沒有 game），玩家一進來就登記在 players，抽獎機兩旁看得到誰還沒進入
   ‧ lobby 的 n 固定是 0，問答大廳不會列出來。主辦人那台另外留一份底，房間不見時會照原樣補回去 */
import { openNet, DEMO, TS, denied } from "../draw/net.js";
import { checkName, waitText } from "../calendar/member.js";
import { MEN } from "../battle/data/men.js";

const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search), HOSTING = Q.has("host"), LEAD = "小克瑞爾", TAG = "福引抽獎";
const COL = ["金", "紅", "藍", "白"], IN = "youjincho-turn-in", BACK = "youjincho-turn-back", BOX = "youjincho-garapon-inbox", PZ = "youjincho-turn-pz";
const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";"), num = (g) => g.toLocaleString("en-US"), gil = (g) => `<span class="gil">${num(g)}</span>`;
const wan = (g) => !g ? "0" : (g / 1e4).toLocaleString("en-US", { maximumFractionDigits: 4 }) + "萬", key = (s) => s.normalize("NFKC").toLowerCase().replace(/[\s·・．.•‧]/g, "");
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, keepIn = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const rnd = (n) => { const a = new Uint32Array(1), lim = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const newId = () => Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[rnd(32)]).join("");
const say = (t) => { $("msg").textContent = t || ""; };
const okId = (s) => /^[A-Z0-9]{5}$/.test(s || "") ? s : "";

let net = null, user = null, err = null, id = okId(Q.get("room")), up = true;
let C = null, host = "", players = {}, res = {}, shown = {}, deck = null;      // res：資料庫裡的結果；shown：畫面上已經揭曉的
let offs = [], offIn = null, asks = {}, live = false, sent = false, queue = [], now = -1, last = null, arm = -1, joined = false, ended = false, lobby = {}, hostSeen = false, beat = 0;
const boss = () => HOSTING && !!user && (DEMO || user.admin || user.name === LEAD), mine = () => !!user && host === user.uid, R = () => `rooms/${id}`;
const meIdx = () => { if (!C || !user) return -1; const i = C.names.indexOf(user.name); return i >= 0 ? i : C.names.findIndex((n) => key(n) === key(user.name)); };
const here = (i) => Object.values(players).some((p) => p.on && key(p.name) === key(C.names[i]));

/* ---------- 連線 ---------- */
async function boot() {
  try { net = await openNet("ox"); } catch (e) { console.error(e); err = "net"; return paint(); }
  net.onUser((u, e) => { user = u; err = e ? (e.gate ? "gate" : "net") : null; leaveRoom(); if (u) { if (id) enter(); else if (!HOSTING) net.on("lobby", (v) => { lobby = v || {}; paint(); }); } paint(); });
}
function leaveRoom() { offs.forEach((f) => f?.()); offs = []; offIn?.(); offIn = null; C = null; host = ""; players = {}; res = {}; shown = {}; deck = null; asks = {}; live = joined = sent = ended = hostSeen = false; queue = []; now = -1; last = null; clearInterval(beat); beat = 0; }
function enter() {
  const bad = (e) => { console.error(e); if (denied(e)) { err = "net"; paint(); } }, my = id;
  const on = (p, f) => offs.push(net.on(`${R()}/${p}`, (v) => { if (my === id) f(v); }, bad));
  on("host", (v) => { hostSeen = true; host = v || ""; if (!mine()) { clearInterval(beat); beat = 0; } if (host) join(); else joined = false; hostWork(); paint(); });
  on("players", (v) => { players = v || {}; serve(); paint(); });
  on("game/1/score", (v) => {
    const n = v ? JSON.parse(v) : null;
    if (n?.run === C?.run) return;
    C = n; res = {}; shown = {}; queue = []; now = -1; last = null; sent = live = ended = false; deck = null; net.get(`${R()}/game/1/r`).then((x) => { if (C === n) { results(x); live = true; paint(); } }).catch(bad); hostWork(); paint();
  });
  on("game/1/r", (v) => { if (live) results(v); });
  offs.push(net.onLink((x) => { const back = x && !up; up = x; if (back) { joined = false; if (host) join(); } paint(); }));
}
async function join() {
  if (joined || !user) return; joined = true; const p = `${R()}/players/${user.uid}`;
  try { if (!mine()) net.bye(p + "/on", false); await net.set(p, { name: user.name, at: Math.floor(net.now()), on: true, ok: true }); }      // 主辦人不登記離線，房間才不會被別人接手
  catch (e) { joined = false; console.error(e); }
}
function results(v) {
  const past = !live;
  for (const [i, x] of Object.entries(v || {})) { if (!C || res[i] || !x?.start) continue; const r = JSON.parse(x.start); res[i] = r; if (past) shown[i] = r; else queue.push(+i); }
  const m = meIdx(), k = queue.indexOf(m); if (k > 0) { queue.splice(k, 1); queue.unshift(m); }      // 自己的先播
  if (mine()) { const b = read(BACK); if (b?.run === C?.run && b) { b.res = res; keepIn(BACK, b); } if (!ended && C && Object.keys(res).length === C.names.length) { ended = true; net.set(`${R()}/state`, { ph: "end", n: 1, q: 0 }).catch(console.error); } }
  if (past && v) for (const r of Object.values(res)) if (!last || r.at > last.at) last = r;
  paint(); show();
}

/* ---------- 主辦人那台 ---------- */
const ring = () => net.set(`lobby/${id}`, { title: `${TAG}：${C?.title || $("ti").value || TAG}`.slice(0, 30), host: user.name, n: 0, ph: C ? "play" : "wait", at: TS }).catch(console.error);
async function hostWork() {
  if (!mine()) return; if (!beat) { ring(); beat = setInterval(() => { if (mine()) ring(); }, 6e4); }
  if (!C || offIn) return; const c = C; ring();
  offIn = net.on(`${R()}/in`, (v) => { asks = v || {}; serve(); }, console.error);
  const d = await net.get(`${R()}/game/1/deck`).catch(() => null); if (C === c && d) { deck = JSON.parse(d); serve(); paint(); }
}
const proof = {};      // 已確認這台裝置真的持有這個遊戲 ID
function serve() {
  if (!deck || !live || !mine()) return;
  Object.entries(asks).forEach(async ([uid, v]) => {
    const name = players[uid]?.name; if (!name || v !== "go:" + C.run) return;
    let i = C.names.indexOf(name); if (i < 0) i = C.names.findIndex((n) => key(n) === key(name)); if (i < 0 || res[i]) return;
    const c = C; proof[uid + name] ??= net.holders([{ uid, name }]).then((l) => !!l.length).catch(() => { delete proof[uid + name]; return null; });
    const good = await proof[uid + name]; if (good === null) { setTimeout(serve, 3000); return; }
    if (good && C === c && !res[i]) write(i, 0);
  });
}
const busy = new Set();
async function write(i, gm) {
  if (!deck || res[i] || busy.has(i)) return; busy.add(i);
  try { await net.set(`${R()}/game/1/r/${i}/start`, JSON.stringify({ b: deck[i], at: Math.floor(net.now()), gm })); }
  catch (e) { if (!denied(e)) { console.error(e); say("這一筆沒有送出去，請檢查網路後再試一次。"); } }
  busy.delete(i);
}
const me = () => ({ name: user.name, at: Math.floor(net.now()), on: true, ok: true });
async function open(cfg, order, old = {}) {
  const set = { title: cfg.title.slice(0, 30) || TAG, n: cfg.names.length, gap: 0, mc: false, bots: 0 }, state = { ph: "play", n: 1, q: 0 }, score = JSON.stringify(cfg), cards = JSON.stringify(order), h = await net.get(`${R()}/host`);
  if (h && h !== user.uid) throw { code: "permission" };
  joined = true;
  if (h) return net.update({ [`${R()}/set`]: set, [`${R()}/state`]: state, [`${R()}/game/1/score`]: score, [`${R()}/game/1/deck`]: cards });      // 核對名單時已經開好房間
  await net.set(R(), { host: user.uid, set, players: { [user.uid]: me() }, state, game: { 1: { score, deck: cards, ...(Object.keys(old).length ? { r: Object.fromEntries(Object.entries(old).map(([i, r]) => [i, { start: JSON.stringify(r) }])) } : {}) } } });
}
/* 核對名單時先開房間，玩家才能登記「已進入」 */
let opening = false;
async function prep() {
  if (opening || !hostSeen || host || C || !up) return; opening = true; joined = true;
  try { await net.set(R(), { host: user.uid, set: { title: TAG, n: 1, gap: 0, mc: false, bots: 0 }, players: { [user.uid]: me() }, state: { ph: "wait", n: 0, q: 0 } }); } catch (e) { joined = false; console.error(e); await wait(5000); }
  opening = false;
}
const say2 = (b, t, f) => { if (b.dataset.ok) { clearTimeout(+b.dataset.ok); delete b.dataset.ok; b.textContent = b.dataset.t; f(); return; } b.dataset.t = b.textContent; b.textContent = t; b.dataset.ok = setTimeout(() => { delete b.dataset.ok; b.textContent = b.dataset.t; }, 4000); };

/* ---------- 設定 ---------- */
const parse = (v) => { const n = parseFloat(String(v).normalize("NFKC").replace(/[,，\s萬万]/g, "")); return n >= 0 && isFinite(n) ? Math.round(n * 1e4) : 0; }, whole = (v) => Math.max(0, Math.min(100, Math.floor(+String(v).normalize("NFKC")) || 0));
const list = () => { const s = new Map(); for (const n of $("names").value.split(/[\n,，、;；\t]/).map((x) => x.trim()).filter(Boolean)) if (!s.has(key(n))) s.set(key(n), n); return [...s.values()]; };
/* 有獎的球超過人數時，照金、紅、藍的順序放到滿為止；剩下的都是白珠 */
function prizes(n) { let room = n; const pz = [0, 1, 2].map((c) => { const k = Math.min(room, whole($("k" + c).value)); room -= k; return { c, n: $("n" + c).value.trim(), g: parse($("g" + c).value), k }; }); pz.push({ c: 3, n: $("n3").value.trim(), g: parse($("g3").value), k: room }); return pz; }
function count() {
  const n = list().length, pz = prizes(n); $("k3").textContent = pz[3].k; const cut = [0, 1, 2].some((c) => pz[c].k < whole($("k" + c).value));
  $("info").textContent = !n ? "名單還是空的。" : n > 100 ? `名單有 ${n} 位，最多 100 位。` : `${n} 位、${n} 顆球：${pz.filter((p) => p.k).map((p) => `${COL[p.c]} ${p.k}`).join("、")}` + (cut ? "。人數比獎品少，每人都有獎，多的獎品會留下。" : ""); $("begin").disabled = !n || n > 100; crew();
}
function fillSetup(o) {
  const p = o.pz || read(PZ) || [{ n: "商城任選", g: 0, k: 5 }, { n: "", g: 0, k: 0 }, { n: "", g: 0, k: 0 }, { n: "", g: 5e4 }];
  $("pz").innerHTML = "<span></span><span>獎品名稱</span><span>萬 Gil</span><span>顆數</span>" + COL.map((c, i) => `<b><i class="sw b${i}"></i>${c}</b><input id="n${i}" aria-label="${c}珠獎品名稱" maxlength="20" autocomplete="off"><input class="v" id="g${i}" aria-label="${c}珠獎金，單位萬" inputmode="decimal" autocomplete="off">${i < 3 ? `<input class="v" id="k${i}" aria-label="${c}珠顆數" inputmode="numeric" autocomplete="off">` : `<output id="k3"></output>`}`).join("");
  p.forEach((x, i) => { $("n" + i).value = x.n; $("g" + i).value = x.g / 1e4; if (i < 3) $("k" + i).value = o.want?.[i] ?? x.k; });
  $("ti").value = o.title || ""; $("dt").value = o.date || new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); $("names").value = (o.names || []).join("\n"); count();
}
$("setup").oninput = count;
/* 問答那邊改了勾選再送一次：還沒開始就換成新名單，已經開始就不理 */
addEventListener("storage", (e) => { if (e.key !== IN || !ready || C) return; const h = read(IN); if (h?.v === 1 && h.id === id && Array.isArray(h.players)) { $("names").value = h.players.map((p) => p.name).join("\n"); count(); say("名單已更新成剛送來的版本。"); } });
let ready = false;
function setupOnce() {
  if (ready) return; ready = true; const h = read(IN), b = read(BACK);
  if (h?.v === 1 && Array.isArray(h.players) && (!id || h.id === id)) { id ||= okId(h.id); fillSetup({ title: h.title, date: h.date, names: h.players.map((p) => p.name) }); } else fillSetup(b?.id === id && b?.cfg ? b.cfg : {});
}
$("begin").onclick = async () => {
  const names = list(); if (!names.length || names.length > 100 || !boss()) return; $("begin").disabled = true; say("");
  const pz = prizes(names.length), cfg = { run: newId() + newId(), title: $("ti").value.trim() || TAG, date: $("dt").value, names, pz, want: [0, 1, 2].map((c) => whole($("k" + c).value)) };
  const order = shuffle(pz.flatMap((p, i) => Array(p.k).fill(i))); id ||= newId();
  try {
    if (!keepIn(BACK, { id, run: cfg.run, cfg, order, res: {}, uid: user.uid })) throw { show: "這個瀏覽器存不下備份，請先清出空間或換一個瀏覽器。" };
    keepIn(PZ, pz.map((p, i) => ({ ...p, k: i < 3 ? cfg.want[i] : 0 }))); history.replaceState(null, "", url(true)); if (!offs.length) enter(); await open(cfg, order);
  } catch (e) { console.error(e); keepIn(BACK, { ...read(BACK), done: 1 }); say(e.show || (denied(e) ? "這個房間代碼已經有人在用，請重新整理再開一次。" : "沒有成功，請檢查網路後再按一次。")); }
  $("begin").disabled = false; paint();
};
const url = (h) => { const u = new URL("turn.html", location.href); if (DEMO) u.searchParams.set("demo", ""); if (h) u.searchParams.set("host", ""); if (id) u.searchParams.set("room", id); return u.href.replace(/=(&|$)/g, "$1"); };
/* 房間被清掉（主辦人離開太久）時，用這台留的底照原樣補回去 */
let healing = null;
const heal = () => (healing ||= (async () => {
  const b = read(BACK); if (C || host || b.uid !== user.uid || b.done) return false;
  try { if (await net.get(`${R()}/host`)) return !!(await net.get(`${R()}/game/1/score`)); await open(b.cfg, b.order, b.res); return true; } catch (e) { console.error(e); return false; }
})());

/* ---------- 聲音 ---------- */
const AS = "assets/"; $("stand").src = AS + "stand.webp"; $("drum").src = AS + "drum.webp"; const SET = { sound: true, music: true, ...read("youjincho-turn-set") };
const bgm = new Audio(AS + "bgm.mp3"), winM = new Audio(AS + "win.mp3"); bgm.loop = true; bgm.volume = winM.volume = .35; bgm.preload = winM.preload = "auto";
const SF = Object.fromEntries(["lock", "light", "coin", "flip"].map((k) => { const a = new Audio(AS + k + ".mp3"); a.preload = "auto"; return [k, a]; }));
const sfx = (k, v = .8, at = 0) => { if (SET.sound) setTimeout(() => { const a = SF[k].cloneNode(); a.volume = v; a.play().catch(() => {}); }, at); };
const music = () => { if (SET.music) { if (bgm.paused && winM.paused) bgm.play().catch(() => {}); } else { bgm.pause(); winM.pause(); } }; winM.onended = music;
const sUI = () => { $("mus").textContent = "音樂：" + (SET.music ? "開" : "關"); $("snd").textContent = "音效：" + (SET.sound ? "開" : "關"); keepIn("youjincho-turn-set", SET); };
$("mus").onclick = () => { SET.music = !SET.music; sUI(); music(); }; $("snd").onclick = () => { SET.sound = !SET.sound; sUI(); sfx("flip"); }; addEventListener("pointerdown", (e) => { if (!e.target.closest("#mus")) music(); }, { once: true }); sUI();
let ac = null; const rattle = (len) => { if (!SET.sound) return; try { ac ||= new AudioContext(); if (ac.state === "suspended") ac.resume().catch(() => {}); for (let t = 0; t < len; t += .055) { const n = ac.sampleRate * .05 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = 700 + Math.random() * 1500; g.gain.value = .16; s.connect(f).connect(g).connect(ac.destination); s.start(ac.currentTime + t); } } catch { /* 沒有聲音也能玩 */ } };

/* ---------- 特效 ---------- */
const FX = { burst: 2010, halo: 3149, firework: 2144 }, fx = (k, x, y, w) => { const m = new Image(); m.className = "fx"; m.alt = ""; m.src = AS + "fx-" + k + ".webp"; m.style.cssText = `left:${x}px;top:${y}px;width:${w}px`; $("stage").append(m); setTimeout(() => m.remove(), FX[k] - 60); };
const coin = new Image(); coin.src = AS + "coin.webp"; const cv = $("fx"), cx = cv.getContext("2d"); let P = [], raf = 0, lt = 0;
const tick = (t) => { const d = Math.min(.04, (t - lt) / 1e3 || .016), q = cv.q; lt = t; cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); P = P.filter((p) => (p.l -= d) > 0 && p.y < cv.height / q + 30);
  for (const p of P) { p.vy += p.g * d; p.x += p.vx * d; p.y += p.vy * d; p.a += p.s * d; cx.setTransform(q, 0, 0, q, p.x * q, p.y * q); cx.globalAlpha = Math.min(1, p.l * 2); if (p.c) { cx.rotate(p.a); cx.beginPath(); cx.ellipse(0, 0, p.r, p.r * .55, 0, 0, 7); cx.fillStyle = p.c; cx.fill(); } else { cx.scale(Math.abs(Math.cos(p.a)) * .85 + .15, 1); if (coin.naturalWidth) cx.drawImage(coin, -p.r * 1.6, -p.r * 1.6, p.r * 3.2, p.r * 3.2); } }
  cx.globalAlpha = 1; raf = P.length ? requestAnimationFrame(tick) : 0; };
function cheer(big) {
  if (calm || document.hidden) return; const s = $("stage").getBoundingClientRect(), b = $("mach").getBoundingClientRect(), q = cv.q = Math.min(2, devicePixelRatio || 1); cv.width = s.width * q; cv.height = s.height * q; const x = b.left - s.left + b.width / 2, y = b.top - s.top + b.height * .45;
  if (big) { fx("burst", x, y, b.width * 1.3); fx("halo", x, y, b.width * 1.7); [[.2, .24, 0], [.8, .2, 350], [.5, .14, 800]].forEach(([u, v, t]) => setTimeout(() => fx("firework", s.width * u, s.height * v, Math.min(420, s.width * .55)), t)); $("flash").className = ""; void $("flash").offsetWidth; $("flash").className = "go"; for (let i = 0; i < 70; i++) P.push({ x: Math.random() * s.width, y: -20 - Math.random() * 300, vx: -30 + Math.random() * 60, vy: 90 + Math.random() * 120, g: 15, r: 5 + Math.random() * 6, a: Math.random() * 6, s: -2 + Math.random() * 4, l: 4.5, c: ["#ffc2cd", "#f48c9d", "#fff0f0"][i % 3] }); }
  for (let i = 0; i < (big ? 70 : 14); i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 1.5, v = 380 + Math.random() * (big ? 600 : 300); P.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1050, r: 9 + Math.random() * 9, a: Math.random() * 6, s: 6 + Math.random() * 10, l: 3 }); }
  if (!raf) { lt = performance.now(); raf = requestAnimationFrame(tick); }
}
const top = (r) => { const p = C.pz[r.b]; return p.c === 0 || p.c < 3 && !!p.n; };

/* 一筆一筆揭曉：自己的完整播，別人的快一點，排隊多時再加快 */
let running = false;
async function show() {
  if (running) return; running = true;
  while (queue.length && C) {
    const c = C, i = queue.shift(), r = res[i], me = i === meIdx(), n = queue.length, len = calm || document.hidden ? 0 : me ? 2400 : n > 12 ? 320 : n > 3 ? 600 : 1300; if (!r || shown[i]) continue;
    now = i; $("balls").innerHTML = ""; paint();
    if (len) { sfx("lock", me ? 1 : .5); if (me || n < 4) rattle(len * .8 / 1000); $("rot").animate([{ transform: "rotate(0)" }, { transform: `rotate(${me ? 1080 : 360}deg)` }], { duration: len, easing: "cubic-bezier(.45,0,.3,1)" }); await wait(len); }
    if (C !== c) break; const p = C.pz[r.b], e = document.createElement("i"); e.className = "ball b" + p.c; e.style.left = "50%"; e.style.top = "82%"; $("balls").append(e);
    if (len) e.animate([{ top: "57%", transform: "scale(.6)", easing: "ease-in" }, { top: "82%", transform: "none", offset: .5, easing: "ease-out" }, { top: "76%", offset: .72, easing: "ease-in" }, { top: "82%" }], { duration: Math.min(560, len) });
    shown[i] = r; last = r; now = -1; const big = top(r); if (big) { sfx("light", 1); cheer(true); } else if (me) cheer(false); if (p.g) sfx("coin", me ? .7 : .35, 120); paint(i); $("item").hidden || pop($("item")); $("amt").hidden || pop($("amt"));
    const all = Object.keys(shown).length === C.names.length; if (big || me && !all) { if (SET.music && big) { bgm.pause(); winM.currentTime = 0; winM.play().catch(() => {}); } }
    await wait(document.hidden ? 0 : big ? 2600 : me ? 2000 : n > 12 ? 120 : n > 3 ? 260 : 700);
  }
  now = -1; running = false; paint(); if (queue.length) show();
}
const pop = (e) => { if (!calm) e.animate([{ transform: "scale(.4)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,1.8,.4,1)" }); };

/* ---------- 畫面 ---------- */
const what = (p) => p.n || !p.g ? p.n || "銘謝惠顧" : "", words = (p) => [...(p.n ? [p.n] : []), ...(p.g ? [wan(p.g) + " Gil"] : [])].join("＋") || "銘謝惠顧";
let form = "";
function box() {
  let k, h = "";
  if (err === "gate") { k = "gate"; h = "<p>遊戲室還沒開通。請主辦人先用管理者帳號登入一次。</p>"; }
  else if (err) { k = "err"; h = `<p>連線沒有成功，請檢查網路後重新整理。</p>`; }
  else if (!net) { k = "wait"; h = "<p>連線中…</p>"; }
  else if (!user && net.wait) { k = "hold" + net.wait.uid; h = waitText(net.wait).map((t) => `<p>${esc(t)}</p>`).join(""); }
  else if (!user) { k = "join"; h = `<form id="jf" style="display:grid;gap:12px"><p>${DEMO ? "試玩版：填一個名字就能玩，資料只在這個瀏覽器。" : "輸入公會通行碼和你的角色名稱。在問答、行事曆或投票登記過的裝置不用再登記。"}</p>${DEMO ? "" : `<label>公會通行碼<input id="jc" autocomplete="off"></label>`}<label>角色名稱<input id="jn" maxlength="24" autocomplete="off"></label><button class="main">進場</button></form>${HOSTING && !DEMO ? `<button id="gm" type="button">管理者登入</button>` : ""}`; }
  else if (HOSTING && !boss()) { k = "not"; h = `<p>只有管理者或小克瑞爾可以主持抽獎。現在登記的是「${esc(user.name)}」。</p><button id="gm" type="button">管理者登入</button>`; }
  else if (id) { k = "yet"; h = "<p>抽獎還沒開始，請在這裡等一下。主辦人按下開始後，畫面會自動更新。</p>"; }
  else { const L = Object.entries(lobby).filter(([, r]) => r.n === 0 && r.title?.startsWith(TAG) && net.now() - r.at < 15e4); k = "rooms" + L.map((x) => x[0]); h = L.length ? `<p>正在進行的抽獎：</p><div id="rooms">${L.map(([i, r]) => `<a href="?${DEMO ? "demo&" : ""}room=${esc(i)}">${esc(r.title)}</a>`).join("")}</div>` : "<p>現在沒有進行中的抽獎。活動開始後，請用主辦人給的連結進來。</p>"; }
  if (k === form) return; form = k; $("boxp").innerHTML = h;
  if ($("gm")) $("gm").onclick = () => net.gmLogin().catch((e) => { if (e?.code !== "auth/popup-closed-by-user") say(e.show || "登入沒有成功，請再試一次。"); });
  if ($("jf")) { let warned = ""; try { $("jn").value = localStorage.getItem("yjcCalName") || ""; } catch { /* 沒有就空白 */ }
    $("jf").onsubmit = async (e) => { e.preventDefault(); const n = $("jn").value.trim(), c = $("jc")?.value.trim(), b = $("jf").querySelector("button"); say(""); if (!n || !DEMO && !c) return say("通行碼和角色名稱都要填。"); b.disabled = true;
      try { const w = !DEMO && n !== warned && await checkName(n).catch(() => null); if (w) { warned = w.full ? "" : n; if (w.full) { $("jn").value = w.full; warned = w.full; } say(w.text); return; } await net.join(c, n); try { if (!DEMO) localStorage.setItem("yjcCalName", n); } catch { /* 不能存就算了 */ } } catch (x) { console.error(x); say(x.show || (denied(x) ? "通行碼不正確，請再確認一次。" : "沒有成功，請檢查網路後再試一次。")); } finally { b.disabled = false; } }; }
}
function paint(hot = -1) {
  const setup = boss() && !C && (!host || mine()) && !err; if (setup && id && !ready && read(BACK)?.id === id) heal().then((ok) => { if (!ok) { setupOnce(); paint(); } }); else if (setup) setupOnce();
  if (setup && ready) { if (!id) { id = newId(); history.replaceState(null, "", url(true)); } if (!offs.length) enter(); prep(); }
  document.body.classList.toggle("host", boss()); $("one").hidden = !HOSTING; $("boxp").hidden = !!C || setup && ready; $("setup").hidden = !setup || !ready; $("play").hidden = !C; $("show").hidden = !C; if (!$("boxp").hidden) box();
  const m = meIdx(), done = C && Object.keys(shown).length === C.names.length, mineR = shown[m]; let pre = "", who = "", p = null;
  if (!C) { const L = setup && ready ? list() : [], k = L.filter((n) => at(n) === "in").length; pre = setup ? `已進入 ${k} / ${L.length} 人${k < L.length ? "，灰色的還沒進入" : "，可以開始了"}` : host && user ? "你已經進場了，請留在這一頁" : "每人轉一次，球數和人數相同"; who = setup ? "核對名單" : "等待開始"; }
  else if (now >= 0) { pre = now === m ? "你的抽選器轉動中" : "轉動中"; who = C.names[now]; }
  else if (hot >= 0) { p = C.pz[shown[hot].b]; pre = hot === m ? "你抽到了" : p.c < 3 ? "恭喜！" : `${COL[p.c]}珠`; who = C.names[hot]; }
  else if (running && last) { board(); return crew(); }
  else if (mineR) { p = C.pz[mineR.b]; pre = `${done ? "全部抽完了。" : ""}你抽到的是${COL[p.c]}珠`; who = C.names[m]; }
  else if (done) { pre = `${C.names.length} 位都抽完了`; who = "恭喜大家！"; }
  else if (m >= 0) { pre = sent ? "已送出，等主辦人那台開獎，不用重按" : "你有一次機會"; who = sent ? "轉動中…" : C.names[m]; }
  else { pre = "這次名單沒有你，可以一起看結果"; who = "等大家來轉"; if (mine()) pre = "點還沒轉的名字，可以幫那位代轉"; }
  if (!up && C) pre = "連線中斷，正在重新連線。已經抽到的結果不會變";
  $("pre").textContent = pre; $("who").textContent = who; $("who").style.fontSize = p ? "clamp(20px,min(4.4vh,6vw),40px)" : ""; $("item").textContent = p ? what(p) : ""; $("item").hidden = !p || !what(p); $("amt").textContent = p?.g ? num(p.g) : ""; $("amt").hidden = !p?.g;
  if (C && hot < 0 && now < 0 && !running && mineR && !$("balls").firstChild) $("balls").innerHTML = `<i class="ball b${C.pz[mineR.b].c}" style="left:50%;top:82%"></i>`;
  const can = !!C && live && up && m >= 0 && !res[m] && !sent; $("spin").hidden = !can; $("mach").disabled = !can; $("mach").classList.toggle("idle", can);
  const cnt = C ? C.pz.map((x, i) => ({ ...x, k: x.k - Object.values(shown).filter((r) => r.b === i).length, all: x.k })).filter((x) => x.all) : []; $("left").innerHTML = C && !can ? "還剩　" + cnt.map((x) => `<span><i class="sw b${x.c}"></i>${x.k} 顆</span>`).join("") : "";
  board(); crew();
}
/* 抽獎機兩旁的小人：彩色是已進入，灰色是還沒進入，轉完後頭上有抽到的珠子 */
const at = (n) => { let s = "no"; for (const p of Object.values(players)) if (key(p.name) === key(n)) { if (p.on) return "in"; s = "off"; } return s; };
let crewKey = "";
function crew() {
  const L = C ? C.names : boss() && ready ? list().slice(0, 100) : Object.entries(players).filter(([u, p]) => p.on && u !== host).map(([, p]) => p.name), W = $("mw").clientWidth, H = $("mw").clientHeight, side = (W - Math.min(W, H)) / 2, half = Math.ceil(L.length / 2);
  const st = L.map((n, i) => { const r = C && shown[i], a = at(n); return [n, a, r ? C.pz[r.b].c : "", now === i ? 1 : 0]; }), k = JSON.stringify([st, W, H]); if (k === crewKey) return; crewKey = k;
  let w = 0, cols = 1; for (let c = 1; c <= 10; c++) { const x = Math.min(side / c, H / Math.ceil(half / c) / 1.42, 112); if (x > w) { w = x; cols = c; } } w = Math.floor(w);
  $("crewL").style.cssText = $("crewR").style.cssText = `--w:${w}px;grid-template-columns:repeat(${cols},${w}px);width:${side}px`;
  const one = ([n, a, b, g]) => { const m = MEN.find((x) => x[0] === n) || MEN.find((x) => key(x[0]) === key(n)); return `<li class="${a}${g ? " go" : ""}" title="${esc(n)}"><i style="background-image:url(../battle/men/${m ? m[1] : "moogle"}_walk.webp)"></i>${b === "" ? "" : `<u class="sw b${b}"></u>`}<b>${esc(n)}</b><small>${b !== "" ? COL[b] + "珠" : a === "in" ? "已進入" : a === "off" ? "離線" : "還沒進入"}</small></li>`; };
  $("crewL").innerHTML = st.slice(0, half).map(one).join(""); $("crewR").innerHTML = st.slice(half).map(one).join("");
}
function board() {
  if (!C) return; const n = C.names.length, m = meIdx(), g = mine(), k = Object.keys(shown).length; $("ttl").textContent = C.title; $("prog").textContent = `已轉 ${k} / ${n} 人`; $("tools").hidden = !g; $("redo").hidden = false;
  const W = $("board").clientWidth, H = $("board").clientHeight, most = Math.max(1, Math.min(5, Math.floor(W / 105))); let c = 1; while (c < most && Math.ceil(n / c) * 28 > H) c++;
  const h = Math.max(26, Math.min(42, Math.floor(H / Math.ceil(n / c)))), f = Math.max(15, Math.min(19, Math.floor(h * .55))), w = (W - 10 * (c - 1)) / c - 36;      // 名字放不下時只縮那一個
  const fit = (x) => { const u = [...x].reduce((a, ch) => a + (ch.charCodeAt(0) < 256 ? .58 : 1), 0); return u * f > w ? `font-size:${Math.max(11, w / u).toFixed(1)}px` : ""; };
  $("board").style.cssText = `--c:${c};--h:${h}px;--f:${f}px`;
  $("board").innerHTML = C.names.map((x, i) => { const r = shown[i], p = r && C.pz[r.b], free = g && deck && !res[i]; return `<li><button data-i="${i}" ${free ? "" : "disabled"} class="${[i === m && "me", !r && here(i) && "on", r && top(r) && "got", now === i && "now", arm === i && "arm"].filter(Boolean).join(" ")}" title="${esc(x)}${r ? "：" + esc(words(p)) + (r.gm ? "（主辦人代轉）" : "") : here(i) ? "：在場，還沒轉" : "：還沒進場"}"><i class="sw ${r ? "b" + p.c : "no"}"></i><span style="${fit(arm === i ? "再點一次代轉" : x)}">${arm === i ? "再點一次代轉" : esc(x)}</span></button></li>`; }).join("");
  if (!$("sum").hidden) sum();
}
const press = async () => { const m = meIdx(); if ($("spin").hidden || sent || !C || res[m]) return; sent = true; say(""); music(); sfx("flip"); paint(); try { await net.set(`${R()}/in/${user.uid}`, "go:" + C.run); } catch (e) { console.error(e); sent = false; say("沒有送出去，請再按一次。"); paint(); } };
$("spin").onclick = $("mach").onclick = press;
$("board").onclick = (e) => { const b = e.target.closest("button"); if (!b || !mine()) return; const i = +b.dataset.i; if (arm === i) { arm = -1; write(i, 1); } else { arm = i; clearTimeout(board.t); board.t = setTimeout(() => { arm = -1; board(); }, 4000); } board(); };
$("off").onclick = () => { const L = C.names.map((_, i) => i).filter((i) => !res[i] && !here(i)); if (!L.length) return say("還沒轉的人都在場。要代轉請點名字。"); say(""); say2($("off"), `再按一次，代轉 ${L.length} 位`, async () => { for (const i of L) if (!here(i)) await write(i, 1); }); };
$("redo").onclick = () => say2($("redo"), Object.keys(res).length ? "結果會全部作廢，再按一次" : "再按一次重設", async () => { try { const c = C; offIn?.(); offIn = null; clearInterval(beat); beat = 0; keepIn(BACK, { ...read(BACK), done: 1 }); ready = true; fillSetup(c); await net.set(R(), null); say("已作廢，改好後再按開始。"); paint(); } catch (e) { console.error(e); say("沒有成功，請檢查網路後再試一次。"); } });
$("link").onclick = async () => { try { await navigator.clipboard.writeText(url(false)); say("已複製給玩家的連結，可以貼到 DC。"); } catch { say(url(false)); } };

/* ---------- 得獎名單 ---------- */
const rows = () => Object.entries(shown).sort((a, b) => a[1].at - b[1].at || a[0] - b[0]).map(([i, r]) => ({ n: C.names[i], p: C.pz[r.b] }));
const items = (L) => { const m = new Map(); for (const r of L) if (r.p.n) m.set(r.p.n, (m.get(r.p.n) || 0) + 1); return [...m].map(([a, b]) => a + "×" + b); };
function sum() {
  const L = rows(), t = L.reduce((a, r) => a + r.p.g, 0), it = items(L), w = C.names.length - L.length; $("tb").innerHTML = L.map((r, i) => `<tr><td>${i + 1}</td><td title="${esc(r.n)}">${esc(r.n)}</td><td><i class="sw b${r.p.c}"></i> ${COL[r.p.c]}</td><td>${esc(r.p.n)}</td><td>${r.p.g ? gil(r.p.g) : ""}</td></tr>`).join("");
  $("tf").innerHTML = `<span>${w ? `還有 ${w} 位沒轉　` : ""}合計 ${L.length} 人　${esc(it.join("、"))}</span>${t ? gil(t) : ""}`; $("keep").hidden = !mine();
  $("out").value = L.length ? ["幻想友人帳 福引抽獎 得獎名單", "活動名稱：" + C.title, "日期：" + C.date.replaceAll("-", "/"), ...[...L].sort((a, b) => a.p.c - b.p.c).map((r, i) => `${i + 1}. ${r.n}：${words(r.p)}（${COL[r.p.c]}珠）`), `共 ${L.length} 人，合計：${[...(t ? [wan(t) + " Gil"] : []), ...it].join("＋")}`].join("\n") : "";
}
const copy = async (t) => { let ok = true; try { await navigator.clipboard.writeText(t); } catch { $("out").focus(); $("out").select(); ok = document.execCommand("copy"); } $("cmsg").textContent = ok ? "已複製，可以直接貼上。" : "瀏覽器擋下了複製，請按 Ctrl+C。"; };
$("show").onclick = () => { $("sum").hidden = false; $("cmsg").textContent = ""; sum(); $("hide").focus(); }; $("hide").onclick = () => { $("sum").hidden = true; }; $("sum").onclick = (e) => { if (e.target.id === "sum") $("sum").hidden = true; }; addEventListener("keydown", (e) => { if (e.key === "Escape") $("sum").hidden = true; });
$("cp").onclick = () => copy($("out").value); $("cpx").onclick = () => copy([`活動名稱\t${C.title}`, `日期\t${C.date.replaceAll("-", "/")}`, "順序\t玩家\t珠子\t獎品\t獎金(Gil)", ...rows().map((r, i) => `${i + 1}\t${r.n}\t${COL[r.p.c]}\t${r.p.n}\t${r.p.g}`)].join("\n"));
/* 放進信箱，第一型的頁面打開時會收進「總表記錄」；同一次抽獎重按只會更新同一筆 */
$("keep").onclick = () => {
  const L = rows(), w = C.names.length - L.length; if (!L.length) return; const go = () => { const h = { id: "t" + C.run, name: C.title, date: C.date, rows: L.map((r) => ({ n: r.n, g: r.p.g, b: [r.p.c], it: r.p.n ? [r.p.n + "×1"] : [] })) }, box = (read(BOX) || []).filter((x) => x.id !== h.id); $("cmsg").textContent = keepIn(BOX, [...box, h]) ? `已存成「${C.title}」，在第一型的「總表記錄」可以看到。` : "這個瀏覽器存不下記錄，請先複製名單文字。"; };
  if (w) say2($("keep"), `還有 ${w} 位沒轉，仍要存`, go); else go();
};
new ResizeObserver(() => board()).observe($("board")); new ResizeObserver(() => crew()).observe($("mw"));
addEventListener("pagehide", () => { if (joined && user && !mine()) net.set(`${R()}/players/${user.uid}/on`, false).catch(() => {}); });
paint(); boot();
