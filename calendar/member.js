/* 會員登記：行事曆、投票專區、知識王、會員頁共用這一份。
   ‧ calendarMembers/<裝置 uid>：這台裝置登記的遊戲 ID
   ‧ idHolders/<遊戲 ID>：可以用這個 ID 的裝置（uids）。第一台登記的裝置直接持有，之後的裝置要管理者放行
   ‧ 真正的把關在 Firestore 規則（calMember），這裡只負責登記和顯示狀態
   ‧ 管理者放行：calendar.html?gm
   ※ 用獨立命名的 Firebase app，會員登入狀態不會影響網站其他頁的管理員登入。 */
const V = "https://www.gstatic.com/firebasejs/10.12.2/";
const CONFIG = {
  apiKey: "AIzaSyBHMKHLRjeQVcEqnnhgY_qmZOH4SZP3sM4", authDomain: "ff14-youjinchou.firebaseapp.com", projectId: "ff14-youjinchou",
  storageBucket: "ff14-youjinchou.firebasestorage.app", messagingSenderId: "912716178706", appId: "1:912716178706:web:180a4c43ce4b8455207fcb"
};
const ADMIN = "clarebox123@gmail.com";
const denied = (e) => /permission/i.test(e?.code || "");
const show = (text) => Object.assign(new Error(text), { show: text });

/* 登記的名字不能看起來和別人一模一樣（隱形字、多餘空白），也不能取管理者的稱呼。和 Firestore 規則的 calNameOk 相同，改了要兩邊一起改 */
const nameOk = (n) => !/[\p{C}<>\u3164\u115f\u1160\uffa0]|[^\S ]| {2}|^ | $/u.test(n) && !["gm", "admin", "管理者", "管理員", "會長", "副會長", "系統"].includes(n.toLowerCase());

/* 管理者看登記的裝置、放行、移除。行事曆的「GM 管理」和管理選單的「待審核」（admin-review.js）共用 */
export function deviceTools(F, db) {
  const col = (n) => F.collection(db, n), idRef = (name) => F.doc(db, "idHolders", name), list = (s) => s.docs.map((d) => ({ ...d.data(), id: d.id }));
  return {
    /* 所有登記的裝置；held 是已持有，others 是同一個 ID 已持有的其他裝置數 */
    async devices() {
      const [m, h] = await Promise.all([F.getDocs(col("calendarMembers")), F.getDocs(col("idHolders"))]), by = new Map(list(h).map((x) => [x.id, x.uids]));
      return list(m).map((x) => { const uids = by.get(x.name) || []; return { ...x, at: x.at?.toMillis?.() || 0, held: uids.includes(x.id), others: uids.filter((i) => i !== x.id).length }; });
    },
    admit: (d, only) => F.setDoc(idRef(d.name), { uids: only ? [d.id] : F.arrayUnion(d.id), at: F.serverTimestamp() }, { merge: true }),
    async kick(d) {
      const b = F.writeBatch(db), s = await F.getDoc(idRef(d.name));
      if (s.exists() && s.data().uids.includes(d.id)) b.update(idRef(d.name), { uids: F.arrayRemove(d.id), at: F.serverTimestamp() });
      b.delete(F.doc(db, "calendarMembers", d.id)); await b.commit();
    }
  };
}

export async function openMember() {
  const [A, U, F] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js")]);
  const app = A.initializeApp(CONFIG, "calendar"), auth = U.getAuth(app), db = F.getFirestore(app);
  if (window.CAL_EMU) { U.connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }); F.connectFirestoreEmulator(db, "127.0.0.1", 8080); }
  const col = (n) => F.collection(db, n), ref = (n, id) => F.doc(db, n, id);
  const memRef = (uid) => ref("calendarMembers", uid), idRef = (name) => ref("idHolders", name);
  const isAdmin = (u) => !!u && u.email === ADMIN && u.emailVerified;
  const list = (s) => s.docs.map((d) => ({ ...d.data(), id: d.id }));
  const uidsOf = async (name) => { const s = await F.getDoc(idRef(name)); return s.exists() ? s.data().uids : null; };
  let user = null, wait = null, tell = () => {}, busy = false, stop = null, turn = 0;     // busy：登記寫到一半時先不要更新畫面

  async function refresh() {
    const my = ++turn, u = auth.currentUser; let nu = null, nw = null;
    try {
      if (u) {
        const admin = isAdmin(u); let s = await F.getDoc(memRef(u.uid));
        if (admin && !s.exists()) { await F.setDoc(memRef(u.uid), { name: "GM", code: "", at: F.serverTimestamp() }); s = await F.getDoc(memRef(u.uid)); }
        if (s.exists()) {
          const name = s.data().name; let uids = await uidsOf(name);
          if (!uids?.includes(u.uid) && (admin || !uids?.length)) {     // 還沒有人持有（包含這個功能上線前就登記的裝置）：由這台持有
            await claim(name, u.uid, admin).catch(() => {}); uids = await uidsOf(name);
          }
          if (admin || uids?.includes(u.uid)) nu = { uid: u.uid, name, admin }; else nw = { uid: u.uid, name };
        }
      }
    } catch (e) { console.error(e); }
    if (my !== turn) return;
    user = nu; wait = nw; stop?.(); stop = null;
    if (wait) stop = F.onSnapshot(idRef(wait.name), (s) => { if (s.data()?.uids?.includes(wait?.uid)) refresh(); }, () => {});     // 一放行就生效，不用重新整理
    tell(user);
  }
  const claim = (name, uid, admin) => F.setDoc(idRef(name), { uids: admin ? F.arrayUnion(uid) : [uid], at: F.serverTimestamp() }, { merge: true });

  /* 登記或改名：同時放掉舊 ID、持有新 ID。新 ID 已經有人持有時，只登記名字，等管理者放行 */
  async function take(name, code) {
    if (/\//.test(name) || /^(\.{1,2}|__.*__)$/.test(name)) throw show("遊戲 ID 不能有斜線等特殊符號。");
    const u = auth.currentUser, admin = isAdmin(u), old = await F.getDoc(memRef(u.uid)), was0 = old.exists() ? old.data().name : null, was = was0 ?? name;
    if (!admin && name !== was0 && !nameOk(name)) throw show("這個名字不能用。請填遊戲裡的完整 ID，不要有多餘的空白或特殊符號。");
    const go = async () => {
      const uids = await uidsOf(name), b = F.writeBatch(db), at = F.serverTimestamp(), mine = uids?.includes(u.uid);
      if (code == null) b.update(memRef(u.uid), { name }); else b.set(memRef(u.uid), { name, code, at });
      if (was !== name && (await uidsOf(was))?.includes(u.uid)) b.update(idRef(was), { uids: F.arrayRemove(u.uid), at });
      const claims = !mine && (admin || !uids?.length);
      if (claims) b.set(idRef(name), { uids: admin ? F.arrayUnion(u.uid) : [u.uid], at }, { merge: true });
      try { await b.commit(); return true; }
      catch (e) { if (claims && !admin && denied(e) && (await uidsOf(name))?.length) return false; throw e; }     // 剛好被別台先登記
    };
    if (!(await go())) await go();
  }

  return { U, F, auth, db, col, ref, list, get user() { return user; }, api: {
    get wait() { return wait; },
    onUser(cb) { tell = cb; U.onAuthStateChanged(auth, () => busy || refresh()); },
    async join(code, name) {
      busy = true;
      try { if (!auth.currentUser) await U.signInAnonymously(auth); await take(name, code); } finally { busy = false; }
      await refresh();
    },
    async rename(name) { await take(name, null); await refresh(); },
    /* 挑出冒用名字的裝置：list 是 [{ uid, name }]，回傳名字真的由那台裝置持有的 */
    async holders(list) { const ok = await Promise.all(list.map(async (p) => !!(await uidsOf(p.name))?.includes(p.uid))); return list.filter((_, i) => ok[i]); },
    /* 這個 ID 是不是已經由別的裝置持有 */
    async taken(name) { const uids = await uidsOf(name); return !!uids?.length && !uids.includes(auth.currentUser?.uid); },
    async gmLogin() {
      const was = (user || wait)?.name; busy = true;
      try {
        const { user: u } = await U.signInWithPopup(auth, new U.GoogleAuthProvider());
        if (!isAdmin(u)) { await U.signOut(auth); throw show("這個 Google 帳號不是管理者。"); }
        const s = await F.getDoc(memRef(u.uid));     // 沿用這台原本登記的遊戲 ID，管理者登入後仍然是同一位會員
        if (was && was !== "GM" && (!s.exists() || s.data().name === "GM")) { if (s.exists()) await take(was, null); else await F.setDoc(memRef(u.uid), { name: was, code: "", at: F.serverTimestamp() }); }
      } finally { busy = false; await refresh(); }
    },
    signOut: () => U.signOut(auth),
    getCode: async () => (await F.getDoc(ref("calendarConfig", "gate"))).data()?.code || "",
    setCode: (code) => F.setDoc(ref("calendarConfig", "gate"), { code }),
    ...deviceTools(F, db)
  } };
}
export const demoMember = { wait: null, taken: async () => false, holders: async (l) => l, devices: async () => [], admit: async () => {}, kick: async () => {} };

/* 登記前先和會員名冊比對，避免少打字變成另一個人。回傳 { full, text }：沒問題就回傳 null */
let roster = null;
const loadRoster = () => (roster ||= fetch(new URL("../members-roster.js", import.meta.url)).then((r) => r.ok ? r.text() : "").then((t) => [...t.matchAll(/\{ name: "([^"]+)"/g)].map((m) => m[1])).catch(() => { roster = null; return []; }));
const same = (s) => s.normalize("NFKC").toLowerCase().replace(/[\s·・．.•‧]/g, "");
export async function checkName(name) {
  const all = await loadRoster(), k = same(name);
  if (!all.length || all.includes(name)) return null;
  const near = all.filter((n) => same(n) === k), part = near.length ? near : k ? all.filter((n) => same(n).includes(k) || k.includes(same(n))) : [];
  return part.length === 1 ? { full: part[0], text: `名冊上的完整 ID 是「${part[0]}」，已幫你填好。確認是你本人後再按一次。` }
    : { full: "", text: `會員名冊上沒有「${name}」。請檢查有沒有打錯；確定沒錯就再按一次。` };
}
/* 等放行時的說明文字，各頁共用 */
export const waitText = (w) => [`「${w.name}」已經由另一台裝置登記。為了避免冒用，這台裝置要等管理者放行，才能用這個 ID 填寫。`, `請到公會 Discord 告訴管理者，並附上這台裝置的末四碼：${w.uid.slice(-4)}。放行後這裡會自動生效，不用重新登記。`];
