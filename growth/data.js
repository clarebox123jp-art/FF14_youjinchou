/* 會員成長的資料存取（Firestore）
   ‧ memberGrowth/<完整 ID>：xp 總經驗值、add 六項各加了幾點。所有人可讀；經驗值只有管理者能寫，會員可以隨時重新分配自己的點數
   ‧ growthEvents/<編號>：會長主辦場。xp 是會長為這一場定的經驗值，發放後不能再改；state 是 open（進行中）或 done（已發放），names 是領過經驗值的人
   ‧ growthJoins/<編號>_<裝置>：玩完的會員自己簽到，會長漏發時照這份補發
   使用前要先由 calendar/member.js 開好名為 "calendar" 的 Firebase app。網址加 ?demo 時資料只存在自己的瀏覽器。 */
import { STATS, XP_DEFAULT, noAdd } from "./level.js";
const V = "https://www.gstatic.com/firebasejs/10.12.2/", HOUR = 36e5;
export const DEMO = new URLSearchParams(location.search).has("demo");
const EMU = () => window.CAL_EMU;
const REST = () => `${EMU() ? "http://127.0.0.1:8080" : "https://firestore.googleapis.com"}/v1/projects/ff14-youjinchou/databases/(default)/documents`;
const newest = (list) => list.filter((e) => e.ends > Date.now()).sort((a, b) => b.at - a.at);

/* REST 的欄位 → 一般物件 */
const plain = (v) => v.mapValue ? fields(v.mapValue.fields) : v.arrayValue ? (v.arrayValue.values || []).map(plain) : v.integerValue !== undefined ? +v.integerValue : v.timestampValue ? Date.parse(v.timestampValue) : v.stringValue ?? v.booleanValue ?? null;
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));
const idOf = (d) => decodeURIComponent(d.name.split("/").pop());

/* ---- 不用登入、不必載入 Firebase 就能讀的部分 ---- */
/* 正在進行的會長主辦場 */
export async function openEvents() {
  if (DEMO) return newest(demo().ev.filter((e) => e.state === "open"));
  const r = await fetch(REST() + ":runQuery", { method: "POST", body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "growthEvents" }], where: { fieldFilter: { field: { fieldPath: "state" }, op: "EQUAL", value: { stringValue: "open" } } } } }) });
  if (!r.ok) throw new Error("growthEvents " + r.status);
  return newest((await r.json()).filter((x) => x.document).map((x) => ({ ...fields(x.document.fields), id: idOf(x.document) })));
}
/* 全部會員的經驗值與加點：Map(完整 ID → { xp, add }) */
export async function allGrowth() {
  if (DEMO) return new Map(Object.entries(demo().g));
  const out = new Map(); let page = "";
  do {
    const r = await fetch(`${REST()}/memberGrowth?pageSize=300${page && "&pageToken=" + encodeURIComponent(page)}`);
    if (!r.ok) throw new Error("memberGrowth " + r.status);
    const j = await r.json(); for (const d of j.documents || []) out.set(idOf(d), fields(d.fields)); page = j.nextPageToken || "";
  } while (page);
  return out;
}

/* ---- 登入後的部分：me() 要回傳目前的會員 { uid, name, admin } ---- */
export const growthDb = (me) => DEMO ? demoDb(me) : fireDb(me);

async function fireDb(me) {
  const [A, F] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-firestore.js")]);
  const db = F.getFirestore(A.getApp("calendar")), ref = (c, id) => F.doc(db, c, id), col = (c) => F.collection(db, c), now = F.serverTimestamp;
  const ev = (s) => { const d = s.data({ serverTimestamps: "estimate" }); return { ...d, id: s.id, at: d.at.toMillis(), ends: d.ends.toMillis() }; };
  const grow = (d) => ({ xp: d?.xp || 0, add: { ...noAdd(), ...d?.add } });
  return {
    get: async (name) => grow((await F.getDoc(ref("memberGrowth", name))).data()),
    watch: (name, cb) => F.onSnapshot(ref("memberGrowth", name), (s) => cb(grow(s.data())), (e) => console.error(e)),
    /* 還沒有紀錄的會員（經驗值 0）第一次分配時，由本人建立自己的那一筆 */
    spend: (add) => F.runTransaction(db, async (t) => { const r = ref("memberGrowth", me().name), s = await t.get(r); s.exists() ? t.update(r, { add, at: now() }) : t.set(r, { xp: 0, add, at: now() }); }),
    watchOpen: (cb) => F.onSnapshot(F.query(col("growthEvents"), F.where("state", "==", "open")), (s) => cb(newest(s.docs.map(ev))), (e) => { console.error(e); cb([]); }),
    watchEvent: (id, cb) => F.onSnapshot(ref("growthEvents", id), (s) => cb(s.exists() ? ev(s) : null), (e) => console.error(e)),
    /* 玩完簽到：會長漏發時補發用，重複簽到不影響 */
    checkIn: (id) => F.setDoc(ref("growthJoins", `${id}_${me().uid}`), { ev: id, uid: me().uid, name: me().name, at: now() }),
    /* ↓ 以下只有管理者能用 */
    async openEvent({ game, key, title, xp = XP_DEFAULT, hours = 3 }) {
      const id = `${key}_${Date.now().toString(36)}`;
      await F.setDoc(ref("growthEvents", id), { game, key, title, xp, state: "open", names: [], at: now(), ends: F.Timestamp.fromMillis(Date.now() + hours * HOUR) }); return id;
    },
    /* 改這一場的經驗值：發放前才能改。award 的 xp 也一樣，補發一律照第一次發的數字 */
    setXp: (id, xp) => F.runTransaction(db, async (t) => { const s = await t.get(ref("growthEvents", id)); if (s.data()?.state !== "open") throw Object.assign(new Error("closed"), { show: "這一場已經發過或取消了，不能再改經驗值。" }); t.update(ref("growthEvents", id), { xp }); }),
    cancel: (id) => F.deleteDoc(ref("growthEvents", id)),
    joins: async (id) => [...new Set((await F.getDocs(F.query(col("growthJoins"), F.where("ev", "==", id)))).docs.map((d) => d.data().name))],
    events: async (n = 30) => (await F.getDocs(F.query(col("growthEvents"), F.orderBy("at", "desc"), F.limit(n)))).docs.map(ev),
    /* 發經驗值：同一場同一個人只會領到一次，所以補發可以放心重按。回傳這次新領到的人 */
    award: (id, names, xp) => F.runTransaction(db, async (t) => {
      const s = await t.get(ref("growthEvents", id)); if (!s.exists()) throw new Error("no event");
      const e = s.data(); if (e.state === "open" && xp) e.xp = xp; const fresh = [...new Set(names)].filter((n) => n && n !== "GM" && !e.names.includes(n)), was = await Promise.all(fresh.map((n) => t.get(ref("memberGrowth", n))));
      fresh.forEach((n, i) => { const g = grow(was[i].data()); t.set(ref("memberGrowth", n), { xp: g.xp + e.xp, add: g.add, at: now() }); });
      t.update(ref("growthEvents", id), { state: "done", xp: e.xp, names: [...e.names, ...fresh] }); return fresh;
    }),
    /* 調整一位會員：xp 改成指定的數字，reset 是收回已分配的點數。同時留一筆紀錄 */
    adjust: (name, { xp, reset, why }) => F.runTransaction(db, async (t) => {
      const g = grow((await t.get(ref("memberGrowth", name))).data()), at = Date.now();
      t.set(ref("memberGrowth", name), { xp, add: reset ? noAdd() : g.add, at: now() });
      t.set(ref("growthEvents", "adjust_" + at.toString(36)), { game: "adjust", key: "adjust", title: `${why || "管理者調整"}（${g.xp} → ${xp}${reset ? "，能力點重置" : ""}）`.slice(0, 80), xp: xp - g.xp, state: "done", names: [name], at: now(), ends: F.Timestamp.fromMillis(at) });
    })
  };
}

/* ---- 試玩版 ---- */
const K = "yjcGrowDemo", demo = () => JSON.parse(localStorage.getItem(K) || "null") || { g: { 小克瑞爾: { xp: 940, add: { ...noAdd(), int: 9, mnd: 6 } }, 骸梅十穗: { xp: 610, add: { ...noAdd(), dex: 12 } }, 日曜: { xp: 300, add: noAdd() } }, ev: [], jo: [] };
function demoDb(me) {
  const subs = new Set(), put = (f) => { const d = demo(), r = f(d); localStorage.setItem(K, JSON.stringify(d)); [...subs].forEach((s) => s(d)); return Promise.resolve(r); };
  const on = (f) => { subs.add(f); queueMicrotask(() => subs.has(f) && f(demo())); return () => subs.delete(f); }, grow = (d, n) => d.g[n] || { xp: 0, add: noAdd() };
  const add = (d, e) => { const at = Date.now(), id = `${e.key}_${at.toString(36)}`; d.ev.unshift({ xp: XP_DEFAULT, names: [], at, ends: at, ...e, id }); return id; };
  return {
    get: async (n) => grow(demo(), n), watch: (n, cb) => on((d) => cb(grow(d, n))), spend: (a) => put((d) => { d.g[me().name] = { ...grow(d, me().name), add: a }; }),
    watchOpen: (cb) => on((d) => cb(newest(d.ev.filter((e) => e.state === "open")))), watchEvent: (id, cb) => on((d) => cb(d.ev.find((e) => e.id === id) || null)),
    checkIn: (id) => put((d) => { d.jo.push([id, me().name]); }),
    openEvent: ({ hours = 3, ...e }) => put((d) => add(d, { ...e, state: "open", ends: Date.now() + hours * HOUR })), cancel: (id) => put((d) => { d.ev = d.ev.filter((e) => e.id !== id); }),
    setXp: (id, xp) => put((d) => { const e = d.ev.find((x) => x.id === id); if (e?.state === "open") e.xp = xp; }),
    joins: async (id) => [...new Set(demo().jo.filter((j) => j[0] === id).map((j) => j[1]))], events: async (n = 30) => demo().ev.slice(0, n),
    award: (id, names, xp) => put((d) => { const e = d.ev.find((x) => x.id === id); if (e.state === "open" && xp) e.xp = xp; const fresh = [...new Set(names)].filter((n) => !e.names.includes(n)); for (const n of fresh) { const g = grow(d, n); d.g[n] = { ...g, xp: g.xp + e.xp }; } e.names.push(...fresh); e.state = "done"; return fresh; }),
    adjust: (n, { xp, reset, why }) => put((d) => { const g = grow(d, n); d.g[n] = { xp, add: reset ? noAdd() : g.add }; add(d, { game: "adjust", key: "adjust", title: why || "管理者調整", xp: xp - g.xp, state: "done", names: [n] }); })
  };
}
