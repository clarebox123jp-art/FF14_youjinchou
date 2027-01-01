/* 會長主持網頁活動時：先設定每人經驗值，再按開始；結束後自動發給參加的人和會長。
   跨年問答（ox/app.js）、副本連線（battle/online.js）用 createHost；你畫我猜（draw/app.js）自己管場次，只用 xpSetup、withHost。
   新遊戲接法：
     const host = createHost({ game: "battle", net, user: () => user, changed: 重畫 });     // 登入狀態改變時呼叫 host.login()
     等候室放 host.setup(自己是不是房主)；按開始時 const id = await host.begin(key, 名稱)，開場失敗就 host.cancel(id)
     上場的人呼叫 host.join(key)；結束時把 host.finish(key, [{ uid, name }]) 放進結算畫面
   key 每一場都要不同（例如 ox_房號_第幾場），最長 40 字。場次資料是 growthEvents（data.js），只有管理者能寫，所以別人不能冒充主辦場。 */
import { growthDb } from "./data.js";
import { XP_DEFAULT, xpOk } from "./level.js";
import { badge, fmt, h, resultBox, xpInput } from "./ui.js";

export const HOST = "小克瑞爾";     // 會長：主持的活動都和參加者領一樣多，沒有下場也算（使用者 2027-01-01）
export const withHost = (names) => [...new Set([...names, HOST])];     // 同一場同一個人只會領一次（data.js 的 award）

/* 開始按鈕旁邊的設定：要不要發、每人多少。get() 回傳經驗值，不發是 0；會記住上次的設定 */
const SAVE = "yjcHostXp";
export function xpSetup() {
  let s = {}; try { s = JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { /* 沒有就用預設 */ }
  const on = h("input", { type: "checkbox", checked: s.on !== false }), xp = xpInput(xpOk(s.xp) ? s.xp : XP_DEFAULT), note = h("small", { role: "status" }), num = h("label", {}, "每人", xp.el, "經驗值");
  const draw = () => { num.hidden = !on.checked; const v = Number(xp.el.value); note.textContent = !on.checked ? "這一場是練習場，不發經驗值。" : xpOk(v) ? `按開始後，參加的人和會長每人可得 ${fmt(v)} 經驗值，結束時自動發。` : "經驗值請填 1 到 10,000 的整數。"; };
  on.onchange = xp.el.oninput = draw; draw();
  return {
    el: h("div", { className: "gw-host" }, h("label", {}, on, "這一場發經驗值"), num, note),
    get() { const v = on.checked ? xp.get() : 0; try { localStorage.setItem(SAVE, JSON.stringify({ on: on.checked, xp: v || Number(xp.el.value) })); } catch { /* 不能存就只用這一次 */ } return v; },
    set(v) { on.checked = !!v; if (v) xp.el.value = v; draw(); },
    /* 整個畫面重畫時，正在填的欄位不要跳掉 */
    keep(f) { const a = document.activeElement, mine = a === xp.el || a === on; f(); if (mine && a.isConnected) a.focus({ preventScroll: true }); }
  };
}

export function createHost({ game, net, demo = false, user, changed }) {
  const seen = new Map(), joined = new Set(), boxes = new Map(); let db = null, stop = null, who = "", form = null;     // seen：這一頁看過的主辦場（發完後也要認得）
  const admin = () => !demo && !!user()?.admin, fail = (t) => Object.assign(new Error(t), { show: t });
  return {
    async login() {
      const u = demo ? null : user(), id = u ? u.uid : ""; if (id === who) return; who = id; stop?.(); stop = null; if (!u) return;
      try { db ||= await growthDb(user); if (who !== id) return; stop?.(); stop = db.watchOpen((l) => { l.forEach((e) => seen.set(e.key, e)); changed(); }); } catch (e) { console.error(e); }
    },
    /* 等候室：管理者主持時是設定欄；會長還沒用管理者帳號登入時是提醒 */
    setup(lead) { if (!lead || demo) return null; if (admin()) return (form ||= xpSetup()).el; return user()?.name === HOST ? h("p", { className: "gw-host" }, "要發經驗值的話，請先離開房間，在房間列表按「管理者登入」，再開房間。") : null; },
    /* 房間列表：給會長的管理者登入 */
    loginBtn(btn, say) { if (demo || admin() || user()?.name !== HOST && !new URLSearchParams(location.search).has("gm")) return null; return btn("管理者登入（發經驗值用）", () => net().gmLogin().catch((e) => { if (e?.code !== "auth/popup-closed-by-user") { console.error(e); say(e.show || "登入沒有成功，請再試一次。"); } })); },
    keep: (f) => (form ? form.keep(f) : f()),
    badge: (key) => (demo ? null : badge(seen.get(key))), has: (key) => seen.has(key),
    async begin(key, title) {
      if (!admin()) return null; const xp = (form ||= xpSetup()).get(); if (!xp) return null;
      try { if (!db) throw new Error("growth"); const id = await db.openEvent({ game, key, title: title.slice(0, 80), xp }); seen.set(key, { id, key, title, xp }); return id; } catch (e) { console.error(e); throw fail("經驗值沒有設定成功，所以活動還沒開始。請檢查網路後再按一次。"); }
    },
    cancel(id) { if (!id) return; for (const [k, e] of seen) if (e.id === id) seen.delete(k); db.cancel(id).catch((e) => console.error(e)); },
    /* 上場時先簽到：會長中途斷線、沒有自動發的時候，可以在「會員成長」頁照簽到名單發 */
    join(key) { const e = seen.get(key); if (!e || joined.has(e.id)) return; joined.add(e.id); db.checkIn(e.id).catch((x) => { joined.delete(e.id); console.error(x); }); },
    /* 結算。people 是這一場玩過的人；同一場重畫時回傳同一個框 */
    finish(key, people) {
      if (demo) return null; const e = seen.get(key), u = user(); if (!e) return badge(null); if (boxes.has(key)) return boxes.get(key);
      const mine = u && (u.name === HOST && admin() || people.some((p) => p.uid === u.uid)), box = h("div", { className: "gw-fin" }, mine ? resultBox(db, u.name, e.id) : badge(e)); boxes.set(key, box); if (!admin()) return box;
      const msg = h("p", { role: "status" }, "正在發經驗值…"); box.append(msg);
      (async () => {
        /* 房間裡的名字是各自的瀏覽器寫的，發之前先核對那台裝置真的持有這個 ID；簽到的名字由資料庫規則核對過 */
        const [real, signed] = await Promise.all([net().holders(people), db.joins(e.id)]), names = withHost([...real.map((p) => p.name), ...signed]), lost = people.filter((p) => !names.includes(p.name));
        const got = await db.award(e.id, names); msg.textContent = `每人 ${fmt(e.xp)} 經驗值，發給 ${got.length} 人了（含會長）。${lost.length ? `${lost.map((p) => p.name).join("、")}的名字和登記的裝置不符，沒有發。` : ""}`;
      })().catch((x) => { console.error(x); msg.replaceChildren("經驗值沒有發成功，請到", h("a", { href: new URL("index.html?gm", import.meta.url).href, target: "_blank" }, "會員成長頁"), "發放。"); });
      return box;
    }
  };
}
