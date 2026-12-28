/* 你畫我猜的連線：房間資料放 Firebase 即時資料庫（draw/…），和網站其他資料的 Firestore 分開計額度。
   ‧ 會員登記沿用 ../calendar/member.js（行事曆、投票、知識王登記過的裝置不用再登記）
   ‧ 入場：Firestore 的 drawConfig/gate 只有已放行的會員讀得到，用裡面的鑰匙換到 draw/seats/<裝置>，之後才能讀寫房間
   ‧ 猜題由資料庫規則比對（draw/rooms/<房>/proof），猜的人在公布前拿不到答案
   ‧ 網址加 ?demo 是試玩版：資料只存在這個瀏覽器，可以開兩個分頁對玩，也有練習生陪玩 */
import { openMember, demoMember } from "../calendar/member.js";
export const DEMO = new URLSearchParams(location.search).has("demo");
const V = "https://www.gstatic.com/firebasejs/10.12.2/", URL_DB = "https://ff14-youjinchou-default-rtdb.asia-southeast1.firebasedatabase.app";
export const TS = { ".sv": "timestamp" };
export const denied = (e) => /permission/i.test((e?.code || "") + (e?.message || ""));

/* base：房間資料放在哪個路徑；battle/online.js 用 "battle"，入場的鑰匙和登記一律用 draw/ 的 */
async function fireNet(base) {
  const m = await openMember(), D = await import(V + "firebase-database.js");
  const db = D.getDatabase(m.auth.app, URL_DB); if (window.CAL_EMU) D.connectDatabaseEmulator(db, "127.0.0.1", 9000);
  const g = (p) => D.ref(db, "draw/" + p), r = (p) => D.ref(db, base + "/" + p), full = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [base + "/" + k, v]));
  let skew = 0; D.onValue(D.ref(db, ".info/serverTimeOffset"), (s) => { skew = s.val() || 0; });
  const enter = async (u) => {
    const ref = m.ref("drawConfig", "gate"); let s = await m.F.getDoc(ref);
    if (u.admin) {     // 管理者開頁時補上鑰匙
      if (!s.exists()) { await m.F.setDoc(ref, { key: crypto.randomUUID() }); s = await m.F.getDoc(ref); }
      await D.set(g("gate/key"), s.data().key);
    }
    if (!s.exists()) throw Object.assign(new Error("gate"), { gate: true });     // 管理者還沒開通過
    await D.set(g("seats/" + u.uid), { k: s.data().key, name: u.name });
  };
  const api = {
    demo: false, get wait() { return m.api.wait; }, join: m.api.join, holders: m.api.holders, gmLogin: m.api.gmLogin,
    onUser(cb) { let turn = 0; m.api.onUser(async (u) => { const my = ++turn; let err = null; if (u) await enter(u).catch((e) => { err = e; console.error(e); }); if (my === turn) cb(u && !err ? u : null, err); }); },
    /* 某一天的活動報名資料（calendarRsvp），名單算法在 ../signup-list.js */
    watchRsvp: (date, cb) => m.F.onSnapshot(m.F.query(m.col("calendarRsvp"), m.F.where("date", "==", date)), (s) => cb(m.list(s)), (e) => { console.error(e); cb([]); }),
    now: () => Date.now() + skew, id: () => D.push(r("x")).key,
    on: (p, cb, err) => D.onValue(r(p), (s) => cb(s.val()), err || (() => {})),
    onAdd: (p, n, cb) => D.onChildAdded(n ? D.query(r(p), D.limitToLast(n)) : r(p), (s) => cb(s.key, s.val()), () => {}),
    get: async (p) => (await D.get(r(p))).val(),
    set: (p, v) => D.set(r(p), v), update: (o) => D.update(D.ref(db), full(o)),
    push: (p, v) => D.push(r(p), v).then(() => {}),
    swap: (p, f) => D.runTransaction(r(p), (v) => v === null ? v : f(v), { applyLocally: false }).then((x) => x.committed),
    onLink: (cb) => D.onValue(D.ref(db, ".info/connected"), (s) => cb(!!s.val())),
    bye: (p, v) => D.onDisconnect(r(p)).set(v), stay: (p) => D.onDisconnect(r(p)).cancel(),
    async solve(rid, n, uid, k) {
      try { await D.set(r(`rooms/${rid}/proof/${n}/${uid}`), k); } catch (e) { if (denied(e)) return false; throw e; }
      await D.set(r(`rooms/${rid}/turns/${n}/ok/${uid}`), TS); return true;
    }
  };
  return api;
}

/* 試玩版：每個分頁各有一份資料，改動用 BroadcastChannel 傳給其他分頁（直接一起改 localStorage 會互相蓋掉）；localStorage 只留底 */
async function demoNet(base) {
  const K = base === "draw" ? "yjcDrawDemo" : "yjcDemo_" + base, load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } }, wire = new BroadcastChannel(K); let T = load(), timer = 0; const read = () => T, keep = () => { timer = 0; try { localStorage.setItem(K, JSON.stringify(T)); } catch { /* 存不下就只留在分頁裡 */ } };
  const at = (t, p) => p.split("/").reduce((o, k) => o?.[k] ?? null, t), subs = new Set(); let user = JSON.parse(sessionStorage.getItem("yjcDrawMe") || "null"), cu = () => {}, seq = 0;
  const fix = (v) => v && typeof v === "object" ? (v[".sv"] ? Date.now() : Array.isArray(v) ? v.map(fix) : Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== undefined).map(([k, x]) => [k, fix(x)]))) : v;
  const put = (t, p, v) => { const ks = p.split("/"), last = ks.pop(); let o = t; for (const k of ks) o = o[k] && typeof o[k] === "object" ? o[k] : (o[k] = {}); if (v === null || v === undefined) delete o[last]; else o[last] = fix(v); };
  const tell = () => { const t = read(); [...subs].forEach((f) => f(t)); };
  const write = (o) => { for (const [p, v] of Object.entries(o)) put(T, p, v); timer ||= setTimeout(keep, 300); queueMicrotask(tell); }, save = (o) => { o = Object.fromEntries(Object.entries(o).map(([p, v]) => [p, v === undefined ? null : fix(v)])); wire.postMessage({ o }); write(o); return Promise.resolve(); };
  await new Promise((ok) => { setTimeout(ok, 200); wire.onmessage = ({ data: d }) => { if (d.ask) wire.postMessage({ all: T }); else if (d.all) { T = d.all; ok(); } else if (d.o) write(d.o); }; wire.postMessage({ ask: 1 }); });
  { const h = wire.onmessage; wire.onmessage = (e) => { if (!e.data.all) h(e); }; }
  const id = () => Date.now().toString(36).padStart(9, "0") + (seq++).toString(36).padStart(3, "0") + Math.random().toString(36).slice(2, 5);
  const byes = {}; addEventListener("pagehide", () => { if (Object.keys(byes).length) save(byes); keep(); });
  return {
    ...demoMember, demo: true, onUser(cb) { cu = cb; queueMicrotask(() => cb(user)); },
    async join(_, name) { user = { uid: "me" + id().slice(-6), name, admin: false }; sessionStorage.setItem("yjcDrawMe", JSON.stringify(user)); cu(user); }, async gmLogin() { },
    now: () => Date.now(), id,
    on(p, cb) { let old; const f = (t) => { const v = at(t, p), s = JSON.stringify(v); if (s !== old) { old = s; cb(v); } }; subs.add(f); queueMicrotask(() => subs.has(f) && f(read())); return () => subs.delete(f); },
    onAdd(p, n, cb) { const seen = new Set(); let first = true; const f = (t) => { let ks = Object.keys(at(t, p) || {}).sort(); if (first && n) ks = ks.slice(-n); first = false; for (const k of ks) if (!seen.has(k)) { seen.add(k); cb(k, at(t, p)[k]); } }; subs.add(f); queueMicrotask(() => subs.has(f) && f(read())); return () => subs.delete(f); },
    get: async (p) => at(read(), p), set: (p, v) => save({ [p]: v }), update: save, push: (p, v) => save({ [p + "/" + id()]: v }),
    async swap(p, f) { const v = at(read(), p); if (v === null) return false; const n = f(structuredClone(v)); if (n === undefined) return false; await save({ [p]: n }); return true; },
    onLink: (cb) => { queueMicrotask(() => cb(true)); return () => {}; }, bye(p, v) { byes[p] = v; }, stay(p) { delete byes[p]; },
    async solve(rid, n, uid, k) { if (!at(read(), `rooms/${rid}/secret/${n}/a/${k}`)) return false; await save({ [`rooms/${rid}/turns/${n}/ok/${uid}`]: TS }); return true; }
  };
}
export const openNet = async (base = "draw") => DEMO ? demoNet(base) : fireNet(base);
