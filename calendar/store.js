/* 資料存取：正式版用 Firestore（calendarEvents／calendarRsvp／calendarMembers／calendarConfig），
   網址加 ?demo 時改存在自己的瀏覽器（試玩用）。
   會員登記、管理者登入和放行裝置在 member.js（投票、知識王、會員頁共用）。 */
import { openMember, demoMember } from "./member.js";
import { safeEvent } from "./dates.js";
const DEMO = new URLSearchParams(location.search).has("demo");
export const FAR = "9999-12-31";
export const lastDay = (ev) => ev.repeat === "none" ? ev.end : ev.until || FAR;

async function fireStore() {
  const m = await openMember(), { F, col, ref, list } = m;
  return Object.defineProperties({
    demo: false,
    watchEvents: (min, cb, err) => F.onSnapshot(F.query(col("calendarEvents"), F.where("last", ">=", min)), (s) => cb(list(s).map(safeEvent).filter(Boolean)), err),
    /* 日期 0000-00-00 的是固定成員自己選的位置，不屬於任何一天，另外讀 */
    watchRsvp(a, b, cb) {
      let days = [], std = []; const out = () => cb([...days, ...std]), q = (...w) => F.query(col("calendarRsvp"), ...w);
      const s1 = F.onSnapshot(q(F.where("date", ">=", a), F.where("date", "<=", b)), (s) => { days = list(s); out(); }, () => { days = []; out(); });
      const s2 = F.onSnapshot(q(F.where("date", "==", "0000-00-00")), (s) => { std = list(s); out(); }, () => {});
      return () => { s1(); s2(); };
    },
    async save(ev, id) {
      const d = { ...ev, last: lastDay(ev), updatedAt: F.serverTimestamp() };
      if (id) { await F.updateDoc(ref("calendarEvents", id), d); return id; }
      return (await F.addDoc(col("calendarEvents"), { ...d, ex: [], uid: m.user.uid, by: m.user.name, createdAt: F.serverTimestamp() })).id;
    },
    skip: (id, date) => F.updateDoc(ref("calendarEvents", id), { ex: F.arrayUnion(date), updatedAt: F.serverTimestamp() }),
    remove: (id) => F.deleteDoc(ref("calendarEvents", id)),
    rsvp: (ev, date, s, job) => {
      const { uid, name } = m.user, r = ref("calendarRsvp", `${ev}_${date}_${uid}`);
      return s ? F.setDoc(r, { ev, date, uid, name, s, job, at: F.serverTimestamp() }) : F.deleteDoc(r);
    }
  }, Object.getOwnPropertyDescriptors(m.api));
}

function demoStore() {
  const K = "yjcCalDemo", read = () => JSON.parse(localStorage.getItem(K) || "null");
  let db = read() || { ev: [], rs: [], user: null, code: "yujin" };
  let ce = () => {}, cr = () => {}, cu = () => {};
  const flush = () => { localStorage.setItem(K, JSON.stringify(db)); ce(structuredClone(db.ev)); cr(structuredClone(db.rs)); };
  const later = (f) => Promise.resolve().then(f);
  return {
    ...demoMember, demo: true, seed(list) { if (!read()) { db.ev = list.map((e, i) => ({ ex: [], uid: "npc", by: "會長", ...e, id: "demo" + i, last: lastDay(e) })); flush(); } },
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
    getCode: async () => db.code, async setCode(c) { db.code = c; flush(); }
  };
}
export const openStore = async () => (DEMO ? demoStore() : fireStore());
