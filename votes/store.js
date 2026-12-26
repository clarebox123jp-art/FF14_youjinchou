/* 投票專區資料存取：votePolls（題目，公開可讀）／voteBallots（選票，登記過的會員可讀）。
   會員登記和行事曆共用：Firebase app 同樣叫 "calendar"，在行事曆登記過的裝置不用再登記。
   網址加 ?demo 是試玩版，資料只存在自己的瀏覽器。 */
const DEMO = new URLSearchParams(location.search).has("demo");
const V = "https://www.gstatic.com/firebasejs/10.12.2/";
const CONFIG = {
  apiKey: "AIzaSyBHMKHLRjeQVcEqnnhgY_qmZOH4SZP3sM4", authDomain: "ff14-youjinchou.firebaseapp.com", projectId: "ff14-youjinchou",
  storageBucket: "ff14-youjinchou.firebasestorage.app", messagingSenderId: "912716178706", appId: "1:912716178706:web:180a4c43ce4b8455207fcb"
};
const ADMIN = "clarebox123@gmail.com";

/* 計票：同一個名字只算最後投的那張（同一人用手機和電腦各登記一次時，不會變兩票） */
export function tally(poll, ballots) {
  const last = new Map();
  for (const b of ballots) if (b.poll === poll.id) { const o = last.get(b.name); if (!o || b.at > o.at) last.set(b.name, b); }
  const who = poll.options.map(() => []);
  for (const b of last.values()) for (const i of b.picks) who[i]?.push(b.name);
  return { counts: who.map((w) => w.length), voters: last.size, who, last };
}

async function fireStore() {
  const [A, U, F] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js")]);
  const app = A.initializeApp(CONFIG, "calendar"), auth = U.getAuth(app), db = F.getFirestore(app);
  if (window.CAL_EMU) { U.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); F.connectFirestoreEmulator(db, "127.0.0.1", 8080); }
  const col = (n) => F.collection(db, n), ref = (n, id) => F.doc(db, n, id);
  const isAdmin = (u) => !!u && u.email === ADMIN && u.emailVerified;
  const ms = (t) => t?.toMillis?.() ?? Date.now();     // 剛寫入、伺服器還沒回時間時先用現在
  const ballot = (d) => { const x = d.data({ serverTimestamps: "estimate" }); return { ...x, id: d.id, at: ms(x.at) }; };
  let user = null, tell = () => {}, joining = false;
  const refresh = async () => {
    const u = auth.currentUser;
    if (!u) user = null;
    else {
      const s = await F.getDoc(ref("calendarMembers", u.uid)).catch(() => null), admin = isAdmin(u);
      if (admin && !s?.exists()) await F.setDoc(ref("calendarMembers", u.uid), { name: "GM", code: "", at: F.serverTimestamp() }).catch(() => {});
      user = s?.exists() || admin ? { uid: u.uid, name: s?.exists() ? s.data().name : "GM", admin } : null;
    }
    tell(user);
  };
  return {
    demo: false,
    onUser(cb) { tell = cb; U.onAuthStateChanged(auth, () => joining || refresh()); },
    watchPolls: (cb, err) => F.onSnapshot(F.query(col("votePolls"), F.orderBy("ends", "desc")), (s) => cb(s.docs.map((d) => { const x = d.data({ serverTimestamps: "estimate" }); return { ...x, id: d.id, ends: ms(x.ends), createdAt: ms(x.createdAt) }; })), err),
    watchBallots: (poll, cb, err) => F.onSnapshot(F.query(col("voteBallots"), F.where("poll", "==", poll)), (s) => cb(s.docs.map(ballot)), err),
    async join(code, name) {
      joining = true;
      try {
        const u = auth.currentUser || (await U.signInAnonymously(auth)).user;
        await F.setDoc(ref("calendarMembers", u.uid), { name, code, at: F.serverTimestamp() });
      } finally { joining = false; }
      await refresh();
    },
    vote: (poll, picks) => F.setDoc(ref("voteBallots", `${poll}_${user.uid}`), { poll, uid: user.uid, name: user.name, picks, at: F.serverTimestamp() }),
    addPoll: async (p) => (await F.addDoc(col("votePolls"), { ...p, ends: F.Timestamp.fromMillis(p.ends), result: null, createdAt: F.serverTimestamp() })).id,
    close: (id) => F.updateDoc(ref("votePolls", id), { ends: F.serverTimestamp() }),
    async publish(poll) {     // 截止後由管理者的瀏覽器把總票數寫進題目，訪客才看得到結果；名字不公開
      const s = await F.getDocs(F.query(col("voteBallots"), F.where("poll", "==", poll.id)));
      const t = tally(poll, s.docs.map(ballot));
      await F.updateDoc(ref("votePolls", poll.id), { result: { counts: t.counts, voters: t.voters } });
    },
    async remove(id) {
      const s = await F.getDocs(F.query(col("voteBallots"), F.where("poll", "==", id)));
      for (let i = 0; i < s.docs.length; i += 400) { const b = F.writeBatch(db); s.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref)); await b.commit(); }
      await F.deleteDoc(ref("votePolls", id));
    },
    async adminLogin() {
      const { user: u } = await U.signInWithPopup(auth, new U.GoogleAuthProvider());
      if (!isAdmin(u)) { await U.signOut(auth); throw new Error("這個 Google 帳號不是管理者。"); }
      await refresh();
    },
    signOut: () => U.signOut(auth)
  };
}

function demoStore() {
  const K = "yjcVoteDemo", H = 3600e3, now = Date.now();
  const db = JSON.parse(localStorage.getItem(K) || "null") || { user: null,
    polls: [{ id: "d1", title: "下次線上活動玩什麼？", note: "試玩用的範例題目。", options: ["你畫我猜", "FF14 知識王", "躲貓貓", "藏寶圖大會"], max: 2, ends: now + 60 * H, result: null },
            { id: "d2", title: "跨年合照在哪裡拍？", note: "", options: ["公會小屋溫泉旁", "黃金港煙火下", "海都燈塔"], max: 1, ends: now + 8 * H, result: null }],
    ballots: [["d1", "小克瑞爾", [0, 1]], ["d1", "骸梅十穗", [1]], ["d1", "狂月巴", [3, 1]], ["d1", "變色龍", [2]], ["d2", "小克瑞爾", [0]], ["d2", "卡爾", [1]]].map(([poll, name, picks]) => ({ poll, name, picks, uid: name, at: now })) };
  let cp = () => {}, cu = () => {}; const cb = new Map();
  const copy = (x) => structuredClone(x), later = (f) => Promise.resolve().then(f);
  const flush = () => { localStorage.setItem(K, JSON.stringify(db)); cp(copy(db.polls)); cb.forEach((f) => f(copy(db.ballots))); };
  return {
    demo: true,
    onUser(f) { cu = f; later(() => f(db.user)); },
    watchPolls(f) { cp = f; later(() => f(copy(db.polls))); return () => {}; },
    watchBallots(id, f) { cb.set(id, f); later(() => f(copy(db.ballots))); return () => cb.delete(id); },
    async join(code, name) { db.user = { uid: "me", name, admin: false }; flush(); cu(db.user); },
    async vote(poll, picks) { db.ballots = db.ballots.filter((b) => !(b.poll === poll && b.uid === "me")); db.ballots.push({ poll, uid: "me", name: db.user.name, picks, at: Date.now() }); flush(); },
    async addPoll(p) { const id = "p" + Date.now(); db.polls.unshift({ ...p, id, result: null }); flush(); return id; },
    async close(id) { db.polls.find((p) => p.id === id).ends = Date.now() - 1; flush(); },
    async publish(poll) { const t = tally(poll, db.ballots); db.polls.find((p) => p.id === poll.id).result = { counts: t.counts, voters: t.voters }; flush(); },
    async remove(id) { db.polls = db.polls.filter((p) => p.id !== id); db.ballots = db.ballots.filter((b) => b.poll !== id); flush(); },
    async adminLogin() { db.user = { uid: "me", name: db.user?.name || "管理者", admin: true }; flush(); cu(db.user); },
    async signOut() { db.user = null; flush(); cu(null); }
  };
}
export const openStore = async () => (DEMO ? demoStore() : fireStore());
