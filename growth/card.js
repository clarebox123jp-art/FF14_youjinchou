/* 會員圖鑑的個人頁：把真實等級帶進 members-stats.js 的能力值，並在下面放經驗值條；自己的頁面多一個分配能力點的按鈕 */
import { useStats } from "../members-stats.js";
import { statsOf } from "./level.js";
import { DEMO, allGrowth, growthDb } from "./data.js";
import { bar, btn, h, openSpend } from "./ui.js";
const V = "https://www.gstatic.com/firebasejs/10.12.2/", wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
let all = new Map(), me = null;

/* 這台裝置登記的會員。登入由 members-edit.js 處理，這裡只等它開好再讀 */
async function whoAmI() {
  if (DEMO) return JSON.parse(localStorage.getItem("yjcCalDemo") || "null")?.user || null;
  const [A, U, F] = await Promise.all([import(V + "firebase-app.js"), import(V + "firebase-auth.js"), import(V + "firebase-firestore.js")]);
  let app; for (let i = 0; i < 40 && !(app = A.getApps().find((a) => a.name === "calendar")); i++) await wait(500);
  if (!app) return null;
  const db = F.getFirestore(app);
  U.onAuthStateChanged(U.getAuth(app), async (u) => {
    me = null; if (u) for (let i = 0; i < 2 && !me; i++) {     // 剛登入時登記資料可能還在寫，隔一下再讀一次
      if (i) await wait(3000); const s = await F.getDoc(F.doc(db, "calendarMembers", u.uid)).catch(() => null), name = s?.data()?.name;
      if (name && (await F.getDoc(F.doc(db, "idHolders", name)).catch(() => null))?.data()?.uids?.includes(u.uid)) me = { uid: u.uid, name };
    }
    paint();
  });
  return null;
}
const nameOf = (el) => el.closest("article")?.querySelector("h3")?.textContent.trim() || "";
function paint() {
  for (const el of document.querySelectorAll(".stats-more")) {
    const name = nameOf(el), g = all.get(name), s = statsOf(g), mine = me?.name === name, key = [name, s.xp, s.points, mine].join("|");
    if (el.dataset.key === key) continue; el.dataset.key = key;
    el.replaceChildren(h("div", { className: "gw-card" }, bar(g), mine && btn(s.points ? `分配能力點（${s.points} 點）` : "重新分配能力點", async () => {
      openSpend(await growthDb(() => me), name, (v) => { all.set(name, v); show(); });
    }, s.points ? "main" : "")));
  }
}
const show = () => { useStats((name) => statsOf(all.get(name))); paint(); };
new MutationObserver((list) => { if (list.some((m) => m.addedNodes.length && !m.target.closest?.(".gw-card, .gw-dlg"))) paint(); }).observe(document.body, { childList: true, subtree: true });
document.addEventListener("yjc-growth", (e) => { all.set(e.detail.name, e.detail.growth); show(); });      // 切換技能組時換了配點
allGrowth().then((v) => { all = v; show(); }).catch((e) => console.error(e));
whoAmI().then((u) => { if (u) { me = u; paint(); } }).catch((e) => console.error(e));
