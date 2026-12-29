/* 管理選單的「待審核」：裝置放行、自創技能、會員照片、新造型申請，在同一個視窗處理完
   ‧ firebase-app.js 的管理選單載入，用管理模式的登入，不必再登入一次
   ‧ 讀寫和各頁共用：裝置在 calendar/member.js 的 deviceTools（行事曆「GM 管理」），技能和照片在 members-review.js（會員頁「審核技能」「審核照片」）
   ‧ 之後有新的審核項目，在 KINDS 加一項，load() 讀清單、card() 畫一件 */
import { lookBrief } from "./admin-look.js";
import { deviceTools } from "./calendar/member.js";
import { REASON, SIDES, reviewTools } from "./members-review.js";
import { SLOTS, readSkills } from "./members-skills.js";

const h = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.flat().filter((k) => k != null && k !== false)); return e; };
const when = (ms) => ms ? new Date(ms).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "";
const why = (e) => e?.show || (/permission/i.test(e?.code || "") ? "資料庫沒有接受，請登出管理模式再登入一次。" : "沒有成功，請檢查網路後再試一次。");
const KIND = { passive: "被動", active1: "主動 1", active2: "主動 2", burst: "極限爆發" };
const EVERY = 5 * 60e3;      // 切回這個分頁時，隔這麼久才重新計算件數

export async function mountReview(button, db, user) {
  const F = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
  if (!button.isConnected) return;      // 載入途中登出了
  let name = "GM", at = 0, turn = 0;
  const tools = { ...deviceTools(F, db), ...reviewTools(F, db, () => ({ uid: user.uid, name })) };
  F.getDoc(F.doc(db, "calendarMembers", user.uid)).then((s) => { name = s.data()?.name || name; }, () => {});      // 修改紀錄寫管理者登記的 ID

  const KINDS = [
    { id: "device", title: "裝置放行", none: "沒有裝置在等。", hint: "先在 Discord 向本人確認末四碼，再按「放行」。如果持有的是冒用的人，按「換成這台」，原本的裝置會失效並回到這個清單，再按「拒絕」移除。",
      load: async () => (await tools.devices()).filter((d) => !d.held).sort((a, b) => a.at - b.at),
      card: (d, act) => h("article", {}, h("div", { className: "ar-who" }, h("h4", {}, d.name), h("small", {}, `末四碼 ${d.id.slice(-4)}　${when(d.at)} 登記`), d.others > 0 && h("small", {}, `這個 ID 已由另外 ${d.others} 台裝置持有`)),
        h("div", { className: "ar-bs" }, act("放行", () => tools.admit(d), { main: true, all: true }), d.others > 0 && act("換成這台", () => tools.admit(d, true), { sure: "再按一次，原本的裝置會失效", all: true }), act("拒絕", () => tools.kick(d), { sure: "再按一次，移除這筆登記", all: true }))) },
    { id: "skill", title: "自創技能", none: "沒有待審的技能。",
      async load() {
        const [q, party] = await Promise.all([tools.asks(), import("./battle/party.js").catch(() => null)]);
        return Promise.all(q.map(async (p) => {
          const now = await F.getDoc(F.doc(db, "memberIntros", p.name)).then((s) => s.data(), () => null), skills = readSkills(p.skills);
          let arts = null; try { arts = party?.build(p.name, { jobs: now?.jobs, skills }, undefined, {}).arts; } catch (e) { console.error(e); }
          return { p, skills, arts, old: readSkills(now?.skills) };
        }));
      },
      card: ({ p, skills, arts, old }, act) => {
        const no = reason();
        return h("article", {}, h("div", { className: "ar-who" }, h("h4", {}, p.name), h("small", {}, `${when(p.at)} 送出`)),
          h("div", { className: "ar-skills" }, SLOTS.filter(([id]) => skills[id]).map(([id, , icon]) => h("div", { className: `ar-skill ar-${id}` }, h("b", {}, `${icon} ${KIND[id]}　${skills[id].name}`), h("p", {}, skills[id].effect || "（沒有寫效果）"),
            arts?.[id]?.text && h("small", {}, `副本挑戰讀成：${arts[id].text}`), old[id] && h("small", {}, `目前公開：${old[id].name}${old[id].effect && "：" + old[id].effect}`)))),
          h("div", { className: "ar-bs" }, act("全部通過，公開", async () => ({ name: p.name, intro: await tools.accept(p) }), { main: true }), no, act("退回", async () => { await tools.refuse(p, no.value.trim()); return {}; })));
      } },
    { id: "photo", title: "會員照片", none: "沒有待審的照片。",
      load: () => tools.queue(),
      card: (p, act) => {
        const no = reason(), pic = tools.image(p), im = h("img", { alt: `${p.name} 送審的照片` }), bad = h("small", { hidden: true }, "圖片讀不到，請重新打開這個視窗。");
        pic.then((url) => { im.src = url; }, () => { bad.hidden = false; });
        return h("article", { className: "ar-photo" }, im, h("div", {}, h("div", { className: "ar-who" }, h("h4", {}, p.name), h("small", {}, `${when(p.at)} 送出`), bad),
          h("div", { className: "ar-bs" }, act("通過，公開", async () => { const url = await pic; await tools.judge(p, "ok"); return { photo: p, url }; }, { main: true })), h("div", { className: "ar-bs" }, no, act("退回", async () => { await tools.judge(p, "no", no.value.trim()); return {}; }))));
      } },
    { id: "look", title: "新造型申請", none: "沒有新造型申請。", hint: "按「接受，開始製作」後，在「GPT 製作需求」按「一鍵複製」，到 GPT 貼一次送出。成果交給 Claude 審核、放上網站後再按「已完成」，會員就會看到做好了。",
      load: () => tools.looks(),
      card: (p, act) => {
        const no = reason(), making = p.state === "ok", bad = h("small", { hidden: true }, "照片讀不到，請重新打開這個視窗。");
        const urls = SIDES.map(([side]) => tools.lookImage(p.name, side));
        const pics = SIDES.map(([side, text], i) => {
          const im = h("img", { alt: `${p.name} 的${text}全身照` }), a = h("a", { download: `${p.name}_${text}` }, im, `下載${text}`);
          urls[i].then((url) => { im.src = a.href = url; a.download += url.startsWith("data:image/webp") ? ".webp" : ".jpg"; }, () => { bad.hidden = false; });
          return a;
        });
        const card = h("article", {}, h("div", { className: "ar-who" }, h("h4", {}, p.name), h("small", {}, `${when(p.at)} 送出${making ? "　製作中" : ""}`), bad), h("div", { className: "ar-looks" }, pics), p.note && h("p", {}, `備註：${p.note}`), lookBrief(p, urls, h),
          h("div", { className: "ar-bs" }, making ? act("已完成", () => tools.lookJudge(p, "done"), { main: true, all: true, sure: "再按一次，確定小人已經放上網站" }) : act("接受，開始製作", () => tools.lookJudge(p, "ok"), { main: true, all: true }), no, act("退回", () => tools.lookJudge(p, "no", no.value.trim()), { all: true })));
        if (making) card.dataset.idle = "1";      // 已經看過，不算進待審件數
        return card;
      } }
  ];
  function reason() { const i = h("input", { type: "text", maxLength: REASON, placeholder: "退回的原因（本人看得到）" }); i.setAttribute("aria-label", "退回的原因"); return i; }

  /* ---------- 件數 ---------- */
  const count = Object.fromEntries(KINDS.map((k) => [k.id, null])), title = button.closest(".admin-bar").querySelector(":scope > span"), dot = h("b", { className: "ab-count" });
  title.append(dot);
  function label() {
    const v = Object.values(count), n = v.reduce((a, b) => a + (b || 0), 0), lost = v.includes(null);
    button.textContent = n ? `📥 待審核（${n}）` : lost ? "📥 待審核（讀不到件數）" : "📥 待審核"; button.classList.toggle("primary", n > 0);
    dot.textContent = n || ""; dot.hidden = !n;
  }
  async function recount() {
    at = Date.now(); const my = ++turn;
    const n = await Promise.all([tools.devices().then((l) => l.filter((d) => !d.held).length), tools.asks().then((l) => l.length), tools.queue().then((l) => l.length), tools.looks().then((l) => l.filter((p) => p.state === "wait").length)].map((p) => p.catch((e) => { console.error(e); return null; })));
    if (my !== turn) return;
    KINDS.forEach((k, i) => { count[k.id] = n[i]; }); label();
  }

  /* ---------- 視窗 ---------- */
  const dlg = h("dialog", { className: "ar-dlg" }), body = h("div"), more = h("p", { className: "ar-more" }), shut = h("button", { type: "button", className: "ar-b", onclick: () => dlg.close() }, "關閉"), head = h("h2", { id: "arTitle" }, "待審核");
  dlg.setAttribute("aria-labelledby", "arTitle"); dlg.append(h("header", {}, head, shut), body, more);
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  const sections = KINDS.map((k) => {
    const hd = h("h3", {}, k.title), list = h("div"), say = h("p", { className: "ar-msg" }); say.setAttribute("role", "status");
    const el = h("section", {}, hd, k.hint && h("p", { className: "ar-hint" }, k.hint), list, say);
    const todo = () => list.querySelectorAll("article:not([data-idle])").length;
    const paint = (n) => { turn++; count[k.id] = n; label(); hd.textContent = n ? `${k.title}（${n}）` : k.title; if (!list.querySelector("article")) list.replaceChildren(h("p", { className: "ar-none" }, k.none)); };
    /* 一顆按鈕：sure 要按兩次；all 做完整份重讀（換裝置會影響其他列），其他的只收掉這一件 */
    const act = (text, run, { main, sure, all } = {}) => {
      const b = h("button", { type: "button", className: "ar-b" + (main ? " main" : "") }, text); let armed = 0;
      b.onclick = async () => {
        if (sure && !armed) { b.textContent = sure; armed = setTimeout(() => { armed = 0; b.textContent = text; }, 4000); return; }
        clearTimeout(armed); armed = 0;
        const card = b.closest("article"), bs = [...card.querySelectorAll("button")]; bs.forEach((x) => { x.disabled = true; }); say.className = "ar-msg"; say.textContent = "處理中…";
        try {
          const detail = await run(); say.textContent = `${card.querySelector("h4").textContent}：${text === "全部通過，公開" || text === "通過，公開" ? "已通過，大家看得到了" : { 放行: "已放行", 換成這台: "已換成這台裝置", 拒絕: "已移除登記", 退回: "已退回", "接受，開始製作": "已接受，會員會看到製作中", 已完成: "已完成，會員會看到做好了" }[text]}。`;
          if (all) await load(true); else { card.remove(); paint(todo()); document.dispatchEvent(new CustomEvent("yjc-admin-judged", { detail })); }
        } catch (e) {
          console.error(e); if (e?.show) await load(true);      // 會員剛改過或撤回：換成最新的內容
          say.className = "ar-msg bad"; say.textContent = why(e).replace("請重新整理清單", "清單已更新，請再看一次");
        }
        bs.forEach((x) => { x.disabled = false; }); b.textContent = text;
      };
      return b;
    };
    async function load(keep) {
      if (!keep) { say.className = "ar-msg"; say.textContent = "讀取中…"; }
      try { const q = await k.load(); list.replaceChildren(...q.map((x) => k.card(x, act))); paint(todo()); if (!keep) say.textContent = ""; }
      catch (e) { console.error(e); say.className = "ar-msg bad"; say.textContent = "讀不到清單，請檢查網路後重新打開這個視窗。"; }
    }
    body.append(el); return { load };
  });
  /* 會長主辦場要選人，不是通過或退回，所以只提醒並連過去 */
  async function events() {
    more.hidden = true;
    const s = await F.getDocs(F.query(F.collection(db, "growthEvents"), F.where("state", "==", "open"))).catch(() => null), l = (s?.docs || []).filter((d) => d.data().ends.toMillis() < Date.now());
    if (l.length) { more.replaceChildren(`另外有 ${l.length} 場會長主辦場時間到了，還沒發經驗值：`, h("a", { href: new URL("./growth/index.html?gm", import.meta.url).href }, "到會員成長發放")); more.hidden = false; }
  }
  button.onclick = () => { at = Date.now(); if (!dlg.isConnected) document.body.append(dlg); dlg.showModal(); dlg.scrollTop = 0; for (const s of sections) s.load(); events(); };

  const css = h("link", { rel: "stylesheet", href: new URL("./admin-review.css", import.meta.url).href }); document.head.append(css);
  const back = () => { if (!document.hidden && !dlg.open && Date.now() - at > EVERY) recount(); };
  document.addEventListener("visibilitychange", back); document.addEventListener("yjc-judged", recount);
  /* 登出時選單會被拿掉，這裡一起收 */
  new MutationObserver((_, o) => { if (button.isConnected) return; o.disconnect(); dlg.remove(); css.remove(); document.removeEventListener("visibilitychange", back); document.removeEventListener("yjc-judged", recount); }).observe(document.body, { childList: true });
  await recount();
}
