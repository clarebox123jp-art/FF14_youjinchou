/* 資料存取：正式版用 Firestore（calendarEvents／calendarRsvp／calendarMembers／calendarConfig），
   網址加 ?demo 時改存在自己的瀏覽器（試玩用）。
   ※ 用獨立命名的 Firebase app，會員登入狀態不會影響網站其他頁的管理員登入。 */
const DEMO = new URLSearchParams(location.search).has("demo");
const V = "https://www.gstatic.com/firebasejs/10.12.2/";
const CONFIG = {
  apiKey: "AIzaSyBHMKHLRjeQVcEqnnhgY_qmZOH4SZP3sM4", authDomain: "ff14-youjinchou.firebaseapp.com", projectId: "ff14-youjinchou",
  storageBucket: "ff14-youjinchou.firebasestorage.app", messagingSenderId: "912716178706", appId: "1:912716178706:web:180a4c43ce4b8455207fcb"
};
const ADMIN = "clarebox123@gmail.com";
export const FAR = "9999-12-31";
export const lastDay = (ev) => ev.repeat === "none" ? ev.end : ev.until || FAR;

async function fireStore() {
  const [A, U, F] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js")]);
  const app = A.initializeApp(CONFIG, "calendar"), auth = U.getAuth(app), db = F.getFirestore(app);
  if (window.CAL_EMU) { U.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); F.connectFirestoreEmulator(db, "127.0.0.1", 8080); }
  const col = (n) => F.collection(db, n), ref = (n, id) => F.doc(db, n, id);
  const isAdmin = (u) => !!u && u.email === ADMIN && u.emailVerified;
  let user = null, tell = () => {}, joining = false;     // joining：寫入還沒被伺服器接受前，本機會暫時看到自己的登記，先不要當真
  const refresh = async () => {
    const u = auth.currentUser;
    if (!u) user = null;
    else {
      const s = await F.getDoc(ref("calendarMembers", u.uid)).catch(() => null);
      const admin = isAdmin(u);
      if (admin && !s?.exists()) await F.setDoc(ref("calendarMembers", u.uid), { name: "GM", code: "", at: F.serverTimestamp() }).catch(() => {});
      user = s?.exists() || admin ? { uid: u.uid, name: s?.exists() ? s.data().name : "GM", admin } : null;
    }
    tell(user);
  };
  const list = (s) => s.docs.map((d) => ({ ...d.data(), id: d.id }));
  return {
    demo: false,
    onUser(cb) { tell = cb; U.onAuthStateChanged(auth, () => joining || refresh()); },
    watchEvents: (min, cb, err) => F.onSnapshot(F.query(col("calendarEvents"), F.where("last", ">=", min)), (s) => cb(list(s)), err),
    /* 日期 0000-00-00 的是固定成員自己選的位置，不屬於任何一天，另外讀 */
    watchRsvp(a, b, cb) {
      let days = [], std = []; const out = () => cb([...days, ...std]), q = (...w) => F.query(col("calendarRsvp"), ...w);
      const s1 = F.onSnapshot(q(F.where("date", ">=", a), F.where("date", "<=", b)), (s) => { days = list(s); out(); }, () => { days = []; out(); });
      const s2 = F.onSnapshot(q(F.where("date", "==", "0000-00-00")), (s) => { std = list(s); out(); }, () => {});
      return () => { s1(); s2(); };
    },
    async join(code, name) {
      joining = true;
      try {
        const u = auth.currentUser || (await U.signInAnonymously(auth)).user;
        await F.setDoc(ref("calendarMembers", u.uid), { name, code, at: F.serverTimestamp() });
      } finally { joining = false; }
      await refresh();
    },
    async rename(name) { await F.updateDoc(ref("calendarMembers", user.uid), { name }); await refresh(); },
    async save(ev, id) {
      const d = { ...ev, last: lastDay(ev), updatedAt: F.serverTimestamp() };
      if (id) { await F.updateDoc(ref("calendarEvents", id), d); return id; }
      return (await F.addDoc(col("calendarEvents"), { ...d, ex: [], uid: user.uid, by: user.name, createdAt: F.serverTimestamp() })).id;
    },
    skip: (id, date) => F.updateDoc(ref("calendarEvents", id), { ex: F.arrayUnion(date), updatedAt: F.serverTimestamp() }),
    remove: (id) => F.deleteDoc(ref("calendarEvents", id)),
    rsvp: (ev, date, s, job) => {
      const r = ref("calendarRsvp", `${ev}_${date}_${user.uid}`);
      return s ? F.setDoc(r, { ev, date, uid: user.uid, name: user.name, s, job, at: F.serverTimestamp() }) : F.deleteDoc(r);
    },
    async gmLogin() {
      const { user: u } = await U.signInWithPopup(auth, new U.GoogleAuthProvider());
      if (!isAdmin(u)) { await U.signOut(auth); throw new Error("這個 Google 帳號不是 GM。"); }
      await refresh();
    },
    signOut: () => U.signOut(auth),
    getCode: async () => (await F.getDoc(ref("calendarConfig", "gate"))).data()?.code || "",
    setCode: (code) => F.setDoc(ref("calendarConfig", "gate"), { code }),
    members: async () => list(await F.getDocs(col("calendarMembers"))),
    kick: (uid) => F.deleteDoc(ref("calendarMembers", uid))
  };
}

function demoStore() {
  const K = "yjcCalDemo", read = () => JSON.parse(localStorage.getItem(K) || "null");
  let db = read() || { ev: [], rs: [], user: null, code: "yujin" };
  let ce = () => {}, cr = () => {}, cu = () => {};
  const flush = () => { localStorage.setItem(K, JSON.stringify(db)); ce(structuredClone(db.ev)); cr(structuredClone(db.rs)); };
  const later = (f) => Promise.resolve().then(f);
  return {
    demo: true, seed(list) { if (!read()) { db.ev = list.map((e, i) => ({ ex: [], uid: "npc", by: "會長", ...e, id: "demo" + i, last: lastDay(e) })); flush(); } },
    onUser(cb) { cu = cb; later(() => cb(db.user)); },
    watchEvents(min, cb) { ce = cb; later(() => cb(structuredClone(db.ev))); return () => {}; },
    watchRsvp(a, b, cb) { cr = cb; later(() => cb(structuredClone(db.rs))); return () => {}; },
    async join(code, name) { db.user = { uid: "me", name, admin: false }; flush(); cu(db.user); },
    async rename(name) { db.user.name = name; flush(); cu(db.user); },
    async save(ev, id) {
      if (id) Object.assign(db.ev.find((e) => e.id === id), ev, { last: lastDay(ev) });
      else { id = "e" + Date.now(); db.ev.push({ ...ev, id, ex: [], last: lastDay(ev), uid: "me", by: db.user.name }); }
      flush(); return id;
    },
    async skip(id, d) { db.ev.find((e) => e.id === id).ex.push(d); flush(); },
    async remove(id) { db.ev = db.ev.filter((e) => e.id !== id); flush(); },
    async rsvp(ev, date, s, job) { db.rs = db.rs.filter((r) => !(r.ev === ev && r.date === date && r.uid === "me")); if (s) db.rs.push({ ev, date, uid: "me", name: db.user.name, s, job, t: Date.now() }); flush(); },
    async gmLogin() { db.user = { uid: "me", name: db.user?.name || "GM", admin: true }; flush(); cu(db.user); },
    async signOut() { db.user = null; flush(); cu(null); },
    getCode: async () => db.code, async setCode(c) { db.code = c; flush(); },
    members: async () => [], kick: async () => {}
  };
}
export const openStore = async () => (DEMO ? demoStore() : fireStore());
