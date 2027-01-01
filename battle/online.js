/* 連線對戰（最多 2 人當龍王、8 人組隊，另外最多 10 人觀戰候補；空位由電腦補）：登記、房間列表、座位、開打，和對戰中的按鍵交換。
   ‧ 房間資料在 Firebase 即時資料庫的 battle/…，連線和登記沿用 ../draw/net.js、../calendar/member.js；加 ?demo 是試玩版，只在這個瀏覽器，開兩個分頁可以對玩
   ‧ 同步方式看 sync.js：房主把大家的按鍵包成一格一格寫進 game/<場>/f，每台電腦自己算；房主離線時由最早進來的人接著包，不用重打
   ‧ 對戰畫面照舊由 app.js、play.js 負責，這裡用 play(設定, line) 請它們開打
   ‧ 候補：沒坐下的人照 players/<uid>/q（沒有就看 at）排隊，q 是 0 表示只觀戰。有人退出，由房主這台電腦派排最前面的人接手：等人時直接改座位，
     對戰中在格子裡寫「座位@uid」（每台收到同一格才換人，重算時也會照樣換），再把座位改成新的人
     rooms/<房>：host、set {title, lv}、players/<uid> {name, at 進房時間, on, q}、seats/<d,e,s0～s7> {u 誰坐, who 角色或龍王}（沒有這一筆就是不上場；d、s0～s3 一定上場）、state {ph 階段, n 第幾場}、ok/<uid> 載入好第幾場（負數是退出了那一場）、in/<uid> 目前按鍵（「按鍵~按下的鍵~想接手的座位.第幾場」；等人時是「~~~造型代號」）、game/<場>/start、f、chat */
import { openNet, DEMO, TS, denied } from "../draw/net.js";
import { checkName, waitText } from "../calendar/member.js";
import { createSync, encode, valid, seatNo as codeNo, PER, SEATS } from "./sync.js";
import { createLead } from "./lead.js";
import { DRAGONS } from "./data/dragons.js";
import { CLASSES } from "./data/classes.js";
import { roleTags } from "./role.js";
import { looksOf } from "./data/men.js";
import { createHost } from "../growth/host.js";

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((x) => x || x === 0)); return e; };
const btn = (n, f, cls = "") => { const x = el("button", "cal-b " + cls, n); x.type = "button"; x.onclick = f; return x; };
const MEN = Array.from({ length: 8 }, (_, i) => "s" + i), KS = ["d", "e", ...MEN], MORE = ["e", ...MEN.slice(4)], isD = (k) => k === "d" || k === "e", seatNo = (k) => (isD(k) ? k : +k[1]), keyOf = (s) => (isD(s) ? s : "s" + s), WAITERS = 10, AWAY = 20000, STEP = 1000 * PER / 60;
const want = () => (new URLSearchParams(location.search).get("room") || "").toUpperCase(), url = (id) => { const u = new URL(location.href); id ? u.searchParams.set("room", id) : u.searchParams.delete("room"); u.hash = ""; return u; };
/* 分頁被蓋住時，一般的計時器會變慢；用 Worker 才不會讓整房的人停下來 */
function ticker(f, ms) { try { const u = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`])), w = new Worker(u); URL.revokeObjectURL(u); w.onmessage = f; return () => w.terminate(); } catch { const t = setInterval(f, ms); return () => clearInterval(t); } }

/* host 放畫面的元素；names 全部角色；unit(名字) 做出上場的資料；lvOf；face(名字)、dragon(代號) 小圖；jobOf(名字) 職業 { n, icon(), roles 職能分數 }；ready() 等級讀好了沒；play(設定, line) 開打、close() 離開對戰畫面；swap() 自己操作的角色換了；talk 聊天；hint(字) */
export function createOnline({ box, names, unit, lvOf, face, dragon, ready, play, close, talk, hint, swap, jobOf }) {
  let net = null, user = null, err = null, lobby = null, R = null, offLobby = null, note = "", busy = false;
  const say = (t) => { note = t; paint(); }, order = (p) => Object.entries(p || {}).map(([uid, x]) => ({ ...x, uid })).sort((a, b) => a.at - b.at || (a.uid < b.uid ? -1 : 1)), isHost = () => R?.host === user?.uid;
  const run = async (f) => { if (busy) return; busy = true; note = ""; try { await f(); } catch (e) { if (!e.show) console.error(e); note = e.show || (denied(e) ? "資料庫不接受這個動作，請重新整理再試。" : "沒有成功，請檢查網路後再試一次。"); } busy = false; paint(); };

  /* 會長主持時先設定經驗值再開始（../growth/host.js）。r.people 是這一場操作過角色的人：uid → 名字，中途接手的也算 */
  const xpHost = createHost({ game: "battle", net: () => net, demo: DEMO, user: () => user, changed: () => { if (R?.people?.has(user?.uid)) xpHost.join(xpKey(R.played)); paint(); } }), xpKey = (n) => `battle_${R.id}_${n}`;
  const played = (r, n, uid) => { if (!uid || r !== R || r.played !== n || r.people.has(uid)) return; r.people.set(uid, r.players[uid]?.name || ""); if (uid === user.uid) xpHost.join(xpKey(n)); };
  function endXp(n) { const r = R; if (r.played !== n || !r.people) return; r.xpBox = xpHost.finish(xpKey(n), [...r.people].filter(([u, name]) => name && Math.abs(r.ok[u] || 0) === n).map(([uid, name]) => ({ uid, name }))); }

  /* ---------- 登記和房間列表 ---------- */
  async function open() {
    paint(); if (net) return;
    try { net = await openNet("battle"); } catch (e) { console.error(e); err = "net"; return paint(); }
    net.onUser((u, e) => { user = u; err = e ? (e.gate ? "gate" : "net") : null; xpHost.login(); watch(); paint(); if (u && want() && !R) enter(want()); });
  }
  function watch() {
    offLobby?.(); offLobby = null; if (!user) return;
    offLobby = net.on("lobby", (v) => { lobby = v || {}; for (const [id, r] of Object.entries(lobby)) if (net.now() - r.at > 11 * 6e4) net.set(`rooms/${id}`, null).then(() => net.set(`lobby/${id}`, null)).catch(() => {}); if (!R) paint(); }, (e) => { err = denied(e) ? "rules" : "net"; paint(); });
  }
  function joinForm() {
    const code = el("input"), name = el("input"), form = el("form", "on-join"); code.type = name.type = "text"; code.autocomplete = "off"; name.maxLength = 24; try { name.value = localStorage.getItem("yjcCalName") || ""; } catch { /* 沒有就空白 */ }
    const field = (n, i) => el("label", "", el("span", "", n), i), go = btn("登記", null, "main"); go.type = "submit"; let warned = "";
    form.append(...(want() ? [el("p", "on-hi", "朋友邀請你一起打副本！登記好就會直接進到房間。")] : []), el("p", "", DEMO ? "試玩版：填一個名字就能玩，只在這個瀏覽器，開兩個分頁可以對玩。" : "輸入公會通行碼和你的角色名稱。在行事曆、投票或你畫我猜登記過的裝置不用再登記。"), ...(DEMO ? [] : [field("公會通行碼", code)]), field("角色名稱", name), go);
    form.onsubmit = (e) => { e.preventDefault(); const n = name.value.trim(), c = code.value.trim(); run(async () => {
      if (!n || !DEMO && !c) throw { show: "通行碼和角色名稱都要填。" };
      const r = !DEMO && n !== warned && await checkName(n).catch(() => null); if (r) { warned = r.full ? "" : n; throw { show: r.text }; }
      try { await net.join(c, n); } catch (x) { throw denied(x) ? { show: "通行碼不正確，請再確認一次。" } : x; }
      if (!DEMO) try { localStorage.setItem("yjcCalName", n); } catch { /* 不能存就算了 */ }
    }); };
    return form;
  }
  const row = (r) => { const p = order(r.players).filter((x) => x.on); return { title: r.set.title, host: r.players[r.host]?.name || "", n: p.length, s: KS.filter((k) => r.seats[k]?.u).length, ph: r.state.ph === "wait" ? "wait" : "play", at: TS }; };
  const share = () => { if (!R || !isHost() || !R.players[user.uid]) return; clearTimeout(share.t); const r = R; share.t = setTimeout(() => R === r && isHost() && net.set(`lobby/${r.id}`, row(r)).catch((e) => console.error(e)), 250); };
  async function create() {
    const id = Array.from({ length: 5 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join(""), rest = names.filter((n) => n !== user.name).sort(() => Math.random() - .5), mine = names.includes(user.name) ? user.name : rest.pop();
    const seats = { d: { u: "", who: "dk_fire" }, s0: { u: user.uid, who: mine } }; for (const k of ["s1", "s2", "s3"]) seats[k] = { u: "", who: rest.pop() };
    const me = { name: user.name, at: net.now(), on: true, q: TS }, r = { host: user.uid, set: { title: `${user.name}的副本`.slice(0, 24), lv: Math.max(5, lvOf(mine)) }, players: { [user.uid]: me }, seats, state: { ph: "wait", n: 0 } };
    await net.set(`rooms/${id}`, r); await net.set(`lobby/${id}`, row(r)); await enter(id);
  }

  /* ---------- 進出房間 ---------- */
  async function enter(id) {
    if (R) return; const p = `rooms/${id}`, set = await net.get(p + "/set").catch(() => null), players = set && await net.get(p + "/players").catch(() => null);
    if (!set || !players) { history.replaceState(null, "", url()); return say("這個房間已經關了。"); }
    const seats = await net.get(p + "/seats").catch(() => null) || {}, taken = KS.map((k) => seats[k]?.u).filter(Boolean), open = (await net.get(p + "/state/ph").catch(() => "")) === "wait" && KS.find((k) => !seats[k]?.u && (isD(k) ? k === "d" : true)), full = !players[user.uid] && order(players).filter((x) => x.on && !taken.includes(x.uid)).length >= WAITERS;
    if (full && !open) return say(`這個房間滿了：上場的位子和 ${WAITERS} 位觀戰候補都有人。`);
    const me = { name: user.name, at: players[user.uid]?.at || net.now(), on: true, q: players[user.uid]?.q ?? TS }, mePath = `${p}/players/${user.uid}`;
    const r = R = { id, set, players, seats, state: { ph: "wait", n: 0 }, host: null, ok: {}, offs: [], t0: net.now(), match: null };
    const on = (k, f) => r.offs.push(net.on(`${p}/${k}`, (v) => { if (R === r) f(v); }, (e) => console.error(k, e)));
    await net.set(mePath, me); history.replaceState(null, "", url(id));
    r.offs.push(net.onLink((up) => { if (R !== r) return; r.up = up; r.match?.host(); if (up) { net.bye(mePath + "/on", false); if (r.linked) net.set(mePath, { ...me, q: r.players[user.uid]?.q ?? TS }).catch(() => {}); r.linked = true; } else if (r.match) hint("連線中斷，重新連線中…"); }));
    on("set", (v) => { if (v) { r.set = v; paint(); share(); } }); on("host", (v) => { r.host = v; r.match?.host(); paint(); });
    on("players", (v) => { if (!v || !v[user.uid]) return out(v ? "你已經離開房間。" : "房間已經關閉。"); r.players = v; paint(); share(); });
    on("seats", (v) => { const was = r.seats; r.seats = v || {}; if (isHost() && r.state.ph === "wait") refill(was); tellLook(); paint(); share(); }); on("ok", (v) => { r.ok = v || {}; });
    on("state", (v) => { if (!v) return; const was = r.state; r.state = v; if (v.ph !== "wait" && r.played !== v.n) { r.people = new Map(); r.xpBox = null; match(v.n); } else if (v.ph === "wait" && was.ph !== "wait") endXp(v.n); if (v.ph === "wait" && was.ph !== "wait") share(); if (v.ph === "wait") tellLook(); paint(); });
    r.offs.push(net.onAdd(`${p}/chat`, 20, (_, v) => { if (R === r && r.match && v.u !== user.uid && v.at > r.t0) talk.hear(r.match.unit(v.s), v.t, v.a); }));
    if (full) await sit1(open);     // 候補滿了但還有空位：直接坐下
    const t = setInterval(() => R === r && sweep(), 500), t2 = setInterval(share, 6e4); r.offs.push(() => clearInterval(t), () => clearInterval(t2));
  }
  function out(why) { const r = R; if (!r) return; R = null; if (r.match) { r.match.stop(); close(); } r.offs.forEach((f) => f?.()); net.stay(`rooms/${r.id}/players/${user.uid}/on`); history.replaceState(null, "", url()); note = why || ""; watch(); paint(); }
  async function leave() {
    const r = R, p = `rooms/${r.id}`, others = order(r.players).filter((x) => x.on && x.uid !== user.uid), host = isHost(), playing = r.state.ph !== "wait", n = r.state.n; out();
    try {
      if (host && !others.length) { await net.set(`lobby/${r.id}`, null); await net.set(p, null); return; }
      if (host) await net.set(p + "/host", others[0].uid);      // 先交出房主，新房主才看得到空出來的位子
      if (playing) await net.set(`${p}/ok/${user.uid}`, -n); else for (const k of KS) if (r.seats[k]?.u === user.uid) await net.set(`${p}/seats/${k}/u`, "");
      await net.set(`${p}/players/${user.uid}`, null);
    } catch (e) { console.error(e); }
  }
  /* 房主離線 4 秒後由最早進來的人接手；等人的時候，離線 20 秒的人讓出座位（對戰中的在 compose 處理） */
  function sweep() {
    const now = net.now(), on = order(R.players).filter((p) => p.on);
    if (R.host && !R.players[R.host]?.on) { R.lost ||= now; if (now - R.lost > 4000 && on[0]?.uid === user.uid) { R.lost = now; net.set(`rooms/${R.id}/host`, user.uid).catch(() => {}); } } else R.lost = 0;
    if (isHost() && R.state.ph === "wait") for (const k of KS) { const u = R.seats[k]?.u; if (!u || R.players[u]?.on) continue; R.gone ||= {}; R.gone[u] ||= now; if (now - R.gone[u] > AWAY) { delete R.gone[u]; net.set(`rooms/${R.id}/seats/${k}/u`, "").catch(() => {}); net.set(`rooms/${R.id}/players/${u}`, null).catch(() => {}); } }
  }

  /* ---------- 座位 ---------- */
  const seat = (k, v) => net.set(`rooms/${R.id}/seats/${k}`, v), seatOf = (uid) => KS.find((k) => R.seats[k]?.u === uid), mySeat = () => seatOf(user.uid);
  /* 這個位子放誰：坐的人自己的角色，被選走了就照原本的，都沒有就挑一個還沒上場的 */
  const whoFor = (k, name, skip) => {
    const used = new Set(KS.filter((x) => x !== k && x !== skip && isD(x) === isD(k)).map((x) => R.seats[x]?.who)), was = R.seats[k]?.who; if (!isD(k) && names.includes(name) && !used.has(name)) return name; if (was && !used.has(was)) return was;
    const L = (isD(k) ? Object.keys(DRAGONS) : names).filter((n) => !used.has(n)); return L[Math.floor(Math.random() * L.length)];
  };
  async function sit1(k) { const old = mySeat(); if (R.seats[k]?.u) return; await seat(k, { u: user.uid, who: whoFor(k, user.name, old) }); if (old) await net.set(`rooms/${R.id}/seats/${old}/u`, ""); }
  const sit = (k) => run(() => sit1(k)), stand = (k) => run(async () => { await net.set(`rooms/${R.id}/players/${user.uid}/q`, TS); await net.set(`rooms/${R.id}/seats/${k}/u`, ""); });   // 站起來的人排到最後面
  /* 候補：在線上、沒坐下、沒有勾「只觀戰」，先排的在前面 */
  const queue = () => order(R.players).filter((p) => p.on && p.q !== 0 && !seatOf(p.uid)).sort((a, b) => (a.q ?? a.at) - (b.q ?? b.at) || (a.uid < b.uid ? -1 : 1));
  /* 等人時有人離開位子：房主把候補的第一位排進去；換位子的人不算離開 */
  function refill(was) { const L = queue(); for (const k of KS) { const u = was[k]?.u; if (!u || !R.seats[k] || R.seats[k].u || seatOf(u)) continue; const i = L.findIndex((p) => p.uid !== u); if (i < 0) continue; const [p] = L.splice(i, 1); seat(k, { u: p.uid, who: whoFor(k, p.name) }).catch((e) => console.error(e)); } }
  /* 造型：坐下的人等人時把自己選的那一套（men.js 的代號）寫在 in/<uid> 的第四段，開打時房主放進 party，全房間看到的就一樣；電腦操作的位子用房主選的 */
  function tellLook() {
    const s = R.seats[mySeat()]; if (R.state.ph !== "wait" || !s || isD(mySeat()) || looksOf(s.who).length < 2) return;
    net.set(`rooms/${R.id}/in/${user.uid}`, `~~~${unit(s.who).code}`).catch((e) => console.error(e));
  }
  async function putLooks(party, seats) {
    if (!party.some((u) => looksOf(u.name).length > 1)) return;
    const told = await net.get(`rooms/${R.id}/in`).catch(() => null) || {};
    party.forEach((u, i) => { const uid = seats[i].u, code = uid && uid !== user.uid && String(told[uid] || "").split("~")[3], to = code && looksOf(u.name).find((m) => m[1] === code); if (to) [, u.code, u.h] = to; });
  }
  async function begin() {
    await ready(); const s = R.seats, men = MEN.filter((k) => s[k]), lords = ["d", "e"].filter((k) => s[k]), party = men.map((k) => unit(s[k].who)); if (new Set(party.map((u) => u.name)).size < men.length) throw { show: "有兩位選到同一個角色，請換一個。" }; if (lords.length > 1 && s.d.who === s.e.who) throw { show: "兩隻龍王要選不同的，請換一隻。" };
    await putLooks(party, men.map((k) => s[k]));
    const n = (R.state.n || 0) + 1, p = `rooms/${R.id}`, at = Object.fromEntries([...lords.map((k) => [k, k]), ...men.map((k, i) => ["s" + i, k])]), human = Object.fromEntries(Object.entries(at).filter(([, k]) => s[k].u && R.players[s[k].u]?.on).map(([f, k]) => [f, s[k].u]));     // at：場上第幾位 → 房間的座位（中間有空位時往前補）
    if (!Object.keys(human).length) throw { show: "至少要有一個人坐下來才能開打。" };
    const start = JSON.stringify({ seed: Math.floor(Math.random() * 2 ** 31), dk: lords.length > 1 ? lords.map((k) => s[k].who) : s.d.who, lv: R.set.lv, party, human, at });
    const xp = await xpHost.begin(xpKey(n), `幻想副本挑戰「${R.set.title}」`);
    try { if (n > 1) await net.set(`${p}/game/${n - 1}`, null).catch(() => {}); await net.set(`${p}/game/${n}/start`, start); await net.set(`${p}/state`, { ph: "play", n }); } catch (e) { xpHost.cancel(xp); throw e; } share();
  }

  /* ---------- 一場對戰 ---------- */
  async function match(n) {
    const r = R, p = `rooms/${r.id}/game/${n}`; r.played = n; r.match?.stop(); let cfg; try { cfg = JSON.parse(await net.get(p + "/start")); } catch (e) { console.error(e); return say("讀不到這一場的資料，請重新整理。"); } if (R !== r) return;
    const mine = KS.find((k) => cfg.human[k] === user.uid), line = createLine(r, p, n, cfg, mine); r.match = line; for (const u of Object.values(cfg.human)) played(r, n, u);
    const okGo = await play({ dk: cfg.dk, lv: cfg.lv, party: cfg.party, watch: !mine }, line); if (!okGo || R !== r || r.match !== line) { if (r.match === line) { line.stop(); r.match = null; } return; }
    line.go(); net.set(`rooms/${r.id}/ok/${user.uid}`, n).catch((e) => console.error(e));
  }
  /* 觀戰面板上的職業名稱；龍王就寫龍王 */
  const job = (s, cfg) => (isD(s) ? "龍王" : CLASSES.get(cfg.party[s].cls)?.n || "");
  /* 給 play.js 的 net：make、start、send、press、advance、lead、free、take */
  function createLine(r, p, n, cfg, mine) {
    let no = mine ? seatNo(mine) : null, S = null, Q = [], sub = 0, acc = 0, last = -1, stop = false, offs = [], hosting = null, seq = 0, mypress = [], recent = [], sent = "", sentAt = 0, seen = performance.now(), odd = false, ended = false; const cur = { x: 0, y: 0 }, lead = createLead(); let base = null, jit = 25, core = "", ask = null, dry = 0, still = 0, burstT = -1;
    /* 自己這台算的和大家不一樣（例如房主斷線又回來）：從第一格重算一次 */
    const redo = () => { if (stop || R !== r || performance.now() - (r.redo ?? -1e4) < 8000) return; r.redo = performance.now(); hint("重新接回對戰…", 2000); match(n); };
    /* 每個位子現在是誰的、是不是真人在操作（照收到的格子更新，房主換人時接得上）；own 只有開打時有真人的位子 */
    const own = Object.fromEntries(Object.entries(cfg.human).map(([k, u]) => [seatNo(k), u])), live = Object.fromEntries(Object.keys(own).map((s) => [s, true])), awayT = {}, nameOf = (u) => r.players[u]?.name || "玩家";
    const track = (f) => { for (const t of f.split(";")) if (t[1] === "@") { own[t[0]] = t.slice(2); played(r, n, own[t[0]]); } else if (t[1] === "+" || t[1] === "-") { live[t[0]] = t[1] === "+"; if (t[1] === "-") awayT[t[0]] = performance.now(); } };
    /* 這個電腦位子能不能給候補接手：斷線不到 20 秒的先保留給原本的人 */
    const open = (s, since) => { const x = S.b.seat(s), u = own[s]; return !!x?.ai && (x.alive || x.man) && (!u || !r.players[u] || r.ok[u] === -n || performance.now() - (since ?? 0) > AWAY); };
    /* 播到換人的那一格：輪到自己就開始操作，自己的位子給了別人就改成觀戰 */
    function handOver(s, u) {
      s = codeNo(s); const x = S.b.seat(s); if (!x) return;
      if (u === user.uid) { no = s; mypress = []; recent = []; ask = null; sent = ""; S.b.me = x; S.b.watch = false; swap(); hint(`輪到你上場！由你接手「${x.name}」`, 3500); }
      else { const late = ask?.s === s; if (late) { ask = null; hint(`慢了一步，${nameOf(u)} 先接手了「${x.name}」`, 3000); } if (no === s) { no = null; S.b.watch = true; swap(); } if (!S.mute && !late) hint(`${nameOf(u)} 接手「${x.name}」`, 2500); }
    }
    /* 房主：把大家的按鍵包成格 */
    function compose() {
      const ins = {}, had = {}, away = {}, t0 = performance.now(); let k = last + 1, due = t0, halt = 0, burst = S.b.burstT, want = {}, run0 = last >= 0, mark = 0, first = true, offIn = net.on(`rooms/${r.id}/in`, (v) => { for (const [u, s] of Object.entries(v || {})) take(u, s); first = false; });
      const take = (u, s) => { const [a, b = "", w = ""] = String(s).split("~"), [ws, wn] = w.split("."); if (ws && +wn === n && SEATS.includes(codeNo(ws))) want[u] = codeNo(ws); else delete want[u]; if (!valid(a)) return; const x = (ins[u] ||= { id: -1, press: [] }); x.now = a; const L = b.split(",").filter(Boolean).map((q) => q.split(".").map(Number)); if (first) x.id = Math.max(-1, ...L.map((q) => q[0]));     // 開始包格子以前按的不算
        for (const [id, key] of L) if (id > x.id) { x.id = id; if (x.press.length < 6) x.press.push(key); } };
      const end = ticker(() => {
        const now = performance.now(); if (now - seen > 300) advance(0, true); if (!r.up) return;
        if (S.b.over) { if (!ended) { ended = true; setTimeout(() => R === r && r.state.n === n && isHost() && net.set(`rooms/${r.id}/state`, { ph: "wait", n }).catch((e) => console.error(e)), 1500); } return; }
        const here = (u) => !!r.players[u]?.on && r.ok[u] === n;
        if (!run0) { if (now - t0 < 25000 && Object.values(own).some((u) => r.players[u]?.on && r.ok[u] !== n && r.ok[u] !== -n)) { due = now; return; } run0 = true; due = now; }
        if (S.b.burstT > burst + .5) halt = now + 1000; burst = S.b.burstT; if (now < halt) { due = now; return; }     // 爆發時全場停一秒
        if (now - due > 1000) due = now - STEP;
        for (; due <= now; due += STEP) {
          const L = []; let moved = false; if (ask) want[user.uid] = ask.s;
          /* 觀戰的人自己選了一個電腦位子：先到先接，房主這台說了算 */
          for (const [u, s] of Object.entries(want)) { delete want[u]; if (!here(u) || Object.values(own).includes(u) || !open(s, away[s])) continue; own[s] = u; live[s] = true; delete away[s]; had[u] = ""; if (ins[u]) ins[u].press = []; L.push(`${s}@${u}`, s + "+"); const k = cfg.at?.[keyOf(s)] || keyOf(s), who = r.seats[k]?.who; if (who) net.set(`rooms/${r.id}/seats/${k}`, { u, who }).catch((e) => console.error(e)); }
          for (const s of Object.keys(own)) {
            let u = own[s], a = here(u);
            /* 退出（離開房間、按「離開這一場」）馬上換候補的第一位；只是斷線就等一下。沒有候補時由電腦操作，之後有人來觀戰再接手 */
            if (a) delete away[s]; else {
              away[s] ||= now; const p = !moved && (!r.players[u] || r.ok[u] === -n || now - away[s] > AWAY) && queue().find((q) => here(q.uid) && !Object.values(own).includes(q.uid));
              if (p) { moved = true; delete away[s]; const k = cfg.at?.[keyOf(s)] || keyOf(s), who = r.seats[k]?.who; u = own[s] = p.uid; a = live[s] = true; had[u] = ""; if (ins[u]) ins[u].press = []; L.push(`${s}@${u}`, s + "+"); if (who) net.set(`rooms/${r.id}/seats/${k}`, { u, who }).catch((e) => console.error(e)); }
            }
            if (live[s] !== a) { live[s] = a; L.push(s + (a ? "+" : "-")); had[u] = ""; } if (!a) continue;
            const x = u === user.uid ? { now: encode(cur, []), press: mypress } : ins[u]; if (!x?.now || x.now === had[u] && !x.press.length) continue;
            const q = u === user.uid ? encode(cur, mypress) : x.now + x.press.join("."); L.push(`${s}:${q}`); had[u] = x.now; if (u === user.uid) mypress = []; else x.press = [];
          }
          const m = [...S.marks.keys()].at(-1); if (m && m !== mark) { mark = m; L.push(`#${m}=${S.marks.get(m)}`); }
          net.set(`${p}/f/${String(k++).padStart(6, "0")}`, L.join(";")).catch((e) => (denied(e) ? redo() : console.error(e)));
        }
      }, 10);
      return () => { end(); offIn(); };
    }
    function one() {
      let f; if (!sub) { f = Q[0]; const c = f.match(/#(\d+)=(\w+)/); if (c && S.marks.has(+c[1]) && S.marks.get(+c[1]) !== c[2] && !odd) { odd = true; console.warn("sync", c[1]); redo(); } }
      const ux = S.b.me.x, uy = S.b.me.y; S.step(f); if (f) for (const t of f.split(";")) if (t[1] === "@") handOver(t[0], t.slice(2)); else if (t[1] === ":" && no !== null && t[0] === String(no)) { const [x, y] = t.slice(2).split(","); lead.heard(x / 8, y / 8, ux, uy); } if (++sub === PER) { sub = 0; Q.shift(); }
    }
    /* 每一格最早能到的時間（base）和最近會晚到多少（jit）：剛好留這麼多存量，網路穩就幾乎不用等 */
    function arrive(k) { const t = performance.now() - k * STEP; if (base === null || t < base || t - base > 400) base = t; else base += .2; jit = Math.max(8, Math.min(200, t - base), jit * .985); }
    /* 照收到的格子往前走：照 base、jit 算現在該播到哪裡，慢了就稍微加快、快了就放慢；落後很多（剛進來、分頁被蓋住）就不播特效快轉 */
    function advance(dt, hidden) {
      if (!hidden) seen = performance.now(); if (!S || S.b.over) return; const left = () => Q.length * PER - sub;
      if (hidden || left() > 180) { S.mute = true; const t = performance.now(); while (left() > 6 && performance.now() - t < 30 && !S.b.over) one(); S.mute = false; if (left() > 180) hint("追上進度中…", 400); return; }
      const err = (performance.now() - base - jit - 6) / STEP * PER - ((last + 1 - Q.length) * PER + sub); acc += dt * 60 * (err > 24 ? 2 : Math.max(.7, Math.min(1.5, 1 + err * .06))); dry += dt;
      while (acc >= 1) { if (left() <= 0) { acc = 0; break; } acc--; dry = 0; one(); if (S.b.over) break; }
      if (S.b.burstT > burstT + .5) still = performance.now() + 1000; burstT = S.b.burstT;
    }
    /* 準備確認視窗的名單：角色、操作的玩家、確認了沒 */
    const rows = () => SEATS.flatMap((s) => { const u = S.b.seat(s), who = own[s]; return u ? [{ n: u.name, by: u.ai ? "" : nameOf(who), s: u.ai ? "ai" : S.gate.ok.has(s) ? "ok" : r.ok[who] === n ? "wait" : "load" }] : []; });
    /* 按了會站定的招式：先停下來等它放出來 */
    const plant = (u, k) => !u.act && (u.foe?.dragon ? !(u.dk?.cd[k] > S.b.time) : k === "atk" ? u.z <= 0 : ["active1", "active2"].includes(k) ? !(u.cd[k] > 0) : false);
    const tell = () => net.set(`rooms/${r.id}/in/${user.uid}`, `${encode({ x: 0, y: 0 }, [])}~~${ask ? `${ask.s}.${n}` : ""}`).catch((e) => console.error(e));
    const L = {
      gate: () => S.gate, rows, sure: () => no === null || S.gate.ok.has(no), unit: (s) => S?.b.seat(s), mine: (u) => u === (no === null ? null : S?.b.seat(no)) || isHost() && !!u.ai,
      make: (on) => (S = createSync({ ...cfg, humans: Object.keys(cfg.human).map(seatNo), ready: true }, on)).b, start() { S.start(); S.b.me = S.b.seat(no ?? "d"); S.b.watch = no === null; },
      /* 自己的角色先走（lead.js）；回傳畫完要還原的函式 */
      lead(dt) { if (no === null || S.gate.ph !== "go") { lead.reset(); return () => {}; } lead.step(S.b, dt, dry > .25 || performance.now() < still); return lead.show(S.b); }, get lag() { return lead.lag; },
      /* 觀戰的人：可以接手的電腦位子；take 送出想接手的位子，4 秒沒有結果就算沒接到 */
      free() { if (no !== null || S.b.over) return null; if (ask && performance.now() - ask.t > 4000) { ask = null; tell(); hint("沒有接到，這個位子可能剛被接走了，再選一次。", 3000); } return SEATS.filter((s) => open(s, awayT[s]) || ask?.s === s).map((s) => { const u = S.b.seat(s); return { s, n: u.name, job: job(s, cfg), out: !u.alive, want: ask?.s === s }; }); },
      take(s) { if (no !== null || ask) return; if (!open(s, awayT[s])) return void hint("慢了一步，這個位子剛被接走了。", 3000); ask = { s, t: performance.now() }; tell(); },
      go() { offs.push(net.onAdd(p + "/f", 0, (k, v) => { if (+k === last + 1) { last = +k; arrive(last); track(v); Q.push(v); } })); setTimeout(() => L.host(), 0); },
      host() { if (hosting && !isHost()) { hosting(); hosting = null; } if (stop || !S || hosting || !isHost()) return; hosting = compose(); },
      send(i) {
        Object.assign(cur, i); if (no === null) return; const e = encode(cur, []), [x, y] = e.split(","); lead.key(x / 8, y / 8); if (hosting) return;
        /* 方向、按鍵變了就馬上送，只有瞄準的位置變才等 1/20 秒 */
        const s = `${e}~${recent.join(",")}`, c = e.split(",", 5) + "~" + recent.at(-1), now = performance.now(); if (s === sent || now - sentAt < (c !== core ? 16 : STEP)) return; sent = s; core = c; sentAt = now; net.set(`rooms/${r.id}/in/${user.uid}`, s).catch((e) => console.error(e));
      },
      press(k) { if (no === null) return; mypress.push(k); if (mypress.length > 6) mypress.shift(); if (k !== "ready" && plant(S.b.me, k)) lead.root(); const key = encode(cur, [k]).split(":")[1]; if (key) { seq = Math.max(seq + 1, Math.round(net.now()) % 1e9); recent.push(`${seq}.${key}`); recent = recent.slice(-6); } }, advance,
      stop() { stop = true; hosting?.(); hosting = null; offs.forEach((f) => f?.()); offs = []; },
    };
    return L;
  }
  talk.send = (u, text, auto) => { const m = R?.match; if (!m) return; const s = SEATS.find((k) => m.unit(k) === u); if (s !== undefined) net.push(`rooms/${R.id}/chat`, { u: user.uid, s, t: text, a: !!auto, at: TS }).catch((e) => console.error(e)); };
  const alone = talk.mine; talk.mine = (u) => (R?.match ? R.match.mine(u) : alone(u));

  /* ---------- 畫面 ---------- */
  function paint() {
    const top = el("h2", "", "連線對戰"), kids = [];
    if (err === "rules") kids.push(el("p", "", "連線對戰還在準備中，開通後就能玩。"));
    else if (err) kids.push(el("p", "", err === "gate" ? "連線的鑰匙還沒開通，請會長先到「你畫我猜」登入一次。" : "連不上，請檢查網路後重新整理。"));
    else if (!net) kids.push(el("p", "", "連線中…"));
    else if (!user) kids.push(...(net.wait ? waitText(net.wait).map((t) => el("p", "", t)) : [joinForm()]));
    else if (!R) {
      const L = Object.entries(lobby || {}).filter(([, r]) => net.now() - r.at < 15e4 && r.n > 0).sort((a, b) => b[1].at - a[1].at);
      kids.push(el("p", "", `你是「${user.name}」。最多 2 人當龍王、8 人組隊，另外 10 人可以觀戰候補，空的位子由電腦補。`), el("div", "on-rooms", ...(L.length ? L.map(([id, r]) => { const x = btn("", () => run(() => enter(id)), "on-room"); x.append(el("b", "", r.title), el("span", "", r.s === undefined ? `${r.host} 開的房間，${r.n} 人` : `${r.host} 開的房間，上場 ${r.s} 人，觀戰候補 ${Math.max(0, r.n - r.s)} 人`), el("em", "", r.ph === "wait" ? "等人中" : "對戰中")); return x; }) : [el("p", "", lobby ? "現在沒有房間。開一間，把邀請連結貼到 Discord。" : "讀取中…")])), el("div", "cal-bs", btn("開房間", () => run(create), "main"), xpHost.loginBtn(btn, say) || ""));
    } else kids.push(...room());
    const msg = el("p", "on-note", note); msg.setAttribute("role", "status"); const keep = document.activeElement?.dataset?.f; xpHost.keep(() => box.replaceChildren(top, ...kids.filter(Boolean), msg)); if (keep) box.querySelector(`[data-f="${keep}"]`)?.focus({ preventScroll: true });
  }
  const jobLine = (n) => { const j = jobOf(n); return [el("div", "on-job", j.icon(), j.n), el("div", "", roleTags(j.roles, 1))]; };
  function choose(k, s, mine) {
    const x = el("select"); x.dataset.f = k; x.setAttribute("aria-label", isD(k) ? "選龍王" : "選角色"); const used = new Set(KS.filter((q) => q !== k && isD(q) === isD(k)).map((q) => R.seats[q]?.who));
    x.append(...(isD(k) ? Object.entries(DRAGONS).map(([c, d]) => { const o = new Option(d.n, c); o.disabled = used.has(c); return o; }) : names.map((m) => { const j = jobOf(m), o = new Option(`${m}（${j.n}・${j.roles.top.map((t) => t.n).join("／")}）LV.${lvOf(m)}`, m); o.disabled = used.has(m); return o; }))); x.value = s.who; x.onchange = () => run(() => seat(k, { u: mine ? user.uid : "", who: x.value })); return x;
  }
  /* 貼到 Discord 的邀請訊息：玩什麼、還缺誰、怎麼進房；跟著座位和等級更新 */
  function inviteText() {
    const n = (L) => L.filter((k) => !R.seats[k]?.u).length, dk = n(["d", "e"]), men = n(MEN), lords = ["d", "e"].map((k) => DRAGONS[R.seats[k]?.who]?.n).filter(Boolean).join("、"), lack = [dk && "龍王 1 位", men && `勇者 ${men} 位`].filter(Boolean).join("、");
    return [`⚔️【幻想副本挑戰】${R.players[R.host]?.name || user.name} 開房揪人，一起來打龍王！`,
      "友人帳的網頁小遊戲，不用安裝：1～2 個人當龍王，最多 8 個人組隊討伐，大家各自操作像素小人放招式，看是勇者討伐成功，還是龍王守住寶座。",
      `・這場的龍王：${lords || "還沒選"} LV.${R.set.lv}`,
      R.state.ph !== "wait" ? "・已經開打了，可以先進來觀戰候補，有人退出就照順序接手" : lack ? `・還能坐：${lack}（沒坐滿也能開打，只想觀戰也歡迎）` : `・位子坐滿了，可以進來觀戰候補（最多 ${WAITERS} 人），有人退出就照順序接手`,
      "・怎麼玩：用電腦打開連結，第一次來要輸入公會通行碼和角色名稱，再按「坐這裡」選位子，等房主開始",
      `👉 進房連結：${url(R.id)}`].join("\n");
  }
  function invite() {
    const t = el("textarea"), r = R; t.readOnly = true; t.rows = 9; t.value = inviteText(); t.dataset.f = "inv"; t.setAttribute("aria-label", "邀請訊息"); t.onfocus = () => t.select();
    const copy = (k, n, text, cls) => { const x = btn(r.copied === k ? "已複製，去 DC 貼上" : n, async () => {
      let ok = true; try { await navigator.clipboard.writeText(text()); } catch { ok = false; }
      if (R !== r) return; if (!ok) { note = "瀏覽器不讓網頁複製，請選取上面的邀請訊息，按 Ctrl+C。"; paint(); box.querySelector('[data-f="inv"]')?.focus(); return; }
      note = ""; r.copied = k; clearTimeout(r.copyT); r.copyT = setTimeout(() => { r.copied = ""; if (R === r) paint(); }, 3000); paint();
    }, cls); x.dataset.f = "copy" + k; return x; };
    return el("div", "on-inv", el("b", "", "邀請朋友"), el("p", "", "複製這段訊息貼到 DC，朋友點連結就會進到這個房間。"), t, el("div", "cal-bs", copy("msg", "複製邀請訊息", inviteText, "main"), copy("url", "只複製連結", () => String(url(R.id)))));
  }
  function room() {
    const wait = R.state.ph === "wait", host = isHost(), my = mySeat(), line = queue(), looking = order(R.players).filter((p) => p.on && p.q === 0 && !seatOf(p.uid)), meIn = R.players[user.uid];
    const card = (k) => {
      const s = R.seats[k], who = s?.who || "", p = R.players[s?.u], mine = s?.u === user.uid, can = s && wait && (mine || !s.u && host), title = isD(k) ? (k === "d" ? "龍王 1" : "龍王 2") : `勇者 ${+k[1] + 1}`;
      return el("li", (isD(k) ? "dk " : "") + (mine ? "me" : s ? "" : "off"), el("small", "", title), who && (isD(k) ? dragon(who) : face(who)), can ? choose(k, s, mine) : s && el("b", "", isD(k) ? DRAGONS[who]?.n || "" : who), ...(who && !isD(k) ? jobLine(who) : []),
        el("span", p?.on ? "on" : "", !s ? "空位，不上場" : s.u ? (p?.on ? p.name : `${p?.name || "玩家"}（離線，電腦代打）`) : "電腦"),
        wait && !s?.u && btn("坐這裡", () => sit(k)), wait && mine && btn("站起來", () => stand(k)),
        wait && host && !s && btn("加電腦", () => run(() => seat(k, { u: "", who: whoFor(k) })), "sub"), wait && host && s && !s.u && MORE.includes(k) && btn("不上場", () => run(() => seat(k, null)), "sub"));
    };
    const men = MEN.filter((k) => R.seats[k]).length, lords = ["d", "e"].filter((k) => R.seats[k]).length, only = el("input"); only.type = "checkbox"; only.checked = meIn?.q === 0; only.dataset.f = "only"; only.onchange = () => run(() => net.set(`rooms/${R.id}/players/${user.uid}/q`, only.checked ? 0 : TS));
    const waitBox = el("div", "on-wt", el("b", "", `觀戰候補（${line.length + looking.length}/${WAITERS}）`), line.length ? el("ol", "", ...line.map((p) => el("li", p.uid === user.uid ? "me" : "", p.name))) : el("p", "", "現在沒有人排候補。"), looking.length > 0 && el("p", "", `只觀戰：${looking.map((p) => p.name).join("、")}`), el("p", "", "上場的人退出時，照這個順序接手。對戰中正在觀戰的人，也可以自己選一個電腦角色直接接手。"), !my && el("label", "", only, "我只觀戰，不接手"));
    const lv = el("input"); lv.type = "number"; lv.min = 5; lv.max = 99; lv.value = R.set.lv; lv.disabled = !host || !wait; lv.dataset.f = "lv"; lv.onchange = () => run(() => net.set(`rooms/${R.id}/set/lv`, Math.max(5, Math.min(99, parseInt(lv.value, 10) || 5))));
    return [wait && R.xpBox, el("p", "", el("b", "", R.set.title), `　房主：${R.players[R.host]?.name || ""}`), el("p", "", `這一場 ${men} 位勇者對 ${lords} 隻龍王。最多 8 位勇者、2 隻龍王${host ? "；空位可以加電腦，或等朋友坐下" : ""}。${lords > 1 && men < 5 ? "兩隻龍王很強，建議 5 位以上勇者。" : ""}`), el("ul", "on-seats on-lords", card("d"), card("e")), el("ul", "on-seats on-men", ...MEN.map(card)), waitBox,
      el("label", "bt-lv", el("span", "", "龍王等級"), lv, el("span", "", host ? "" : "由房主決定")),
      wait && xpHost.setup(host), el("div", "cal-bs", wait ? host && btn("開始對戰", () => run(begin), "main") : !R.match && btn("回到對戰", again, "main"), !(host && wait) && el("p", "on-wait", wait ? (my ? "坐好了，等房主開始。" : "選一個位子坐下，或排候補觀戰。") : "對戰中…"), btn("離開房間", () => run(leave))), invite()].filter(Boolean);
  }
  return { open, paint: () => R && paint(), get room() { return !!R; }, get playing() { return !!R?.match; }, get hosted() { return !!R?.played && xpHost.has(xpKey(R.played)); }, /* 對戰中按離開：退出這一場，回到房間；位子由候補接手，沒有候補就由電腦代打 */ quit };
  function quit() {
    const r = R; if (!r) return; r.match?.stop(); r.match = null; const p = `rooms/${r.id}`, n = r.state.n, set = (k, v) => net.set(`${p}/${k}`, v).catch((e) => console.error(e));
    if (r.state.ph !== "wait") {
      set(`ok/${user.uid}`, -n); if (r.players[user.uid]?.q !== 0) set(`players/${user.uid}/q`, TS);
      if (isHost()) { const next = order(r.players).find((x) => x.on && x.uid !== user.uid && r.ok[x.uid] === n); next ? set("host", next.uid) : set("state", { ph: "wait", n }); }     // 房主負責包格子，要交給還在場上的人；沒有人了就結束這一場
    } paint();
  }
  /* 離開過這一場、又想回去看 */
  function again() { if (R && R.state.ph !== "wait" && !R.match) match(R.state.n); }
}
