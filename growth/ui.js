/* 會員成長的共用畫面：小遊戲、會員頁、會員成長頁都用這一份。
   ★ 新遊戲要接「會長主持時先設定經驗值再開始」，直接用 host.js 的 createHost（ox、battle 都是）。下面是底層的作法：
     import { growthDb } from "../growth/data.js"; import { badge, resultBox } from "../growth/ui.js";
     const grow = await growthDb(() => user);                       // user 來自 calendar/member.js
     管理者開場：const id = await grow.openEvent({ game: "battle", key: "battle_房號", title: "戰鬥：房名", xp: 會長填的經驗值 });   // 欄位用 xpInput()
     標示場次：  grow.watchOpen((list) => 放 badge(list.find((e) => e.key === "battle_房號")));
     結束時：    會員 → 放 resultBox(grow, user.name, id)（會簽到並顯示領到的經驗值）；管理者 → grow.award(id, 參加者的完整 ID 清單) */
import { MAX, STATS, XP_DEFAULT, XP_MAX, noAdd, statsOf, xpOk } from "./level.js";

const css = new URL("growth.css", import.meta.url).href;
if (![...document.styleSheets].some((s) => s.href === css)) document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: css }));
export const h = (tag, p = {}, ...kids) => { const e = Object.assign(document.createElement(tag), p); e.append(...kids.flat(9).filter((k) => k !== null && k !== undefined && k !== false)); return e; };
export const btn = (t, f, c = "") => h("button", { type: "button", className: "gw-b " + c, onclick: f }, t);
export const fmt = (n) => n.toLocaleString("en-US");
const denied = (e) => /permission/i.test(e?.code || "");

/* 會長填「這一場的經驗值」的欄位；get() 不合格時丟出要顯示的說明 */
export function xpInput(v = XP_DEFAULT) {
  const el = h("input", { type: "number", min: 1, max: XP_MAX, step: 1, inputMode: "numeric", value: v, ariaLabel: "每人經驗值" });
  return { el, get() { const n = Number(el.value); if (el.value === "" || !xpOk(n)) throw Object.assign(new Error("xp"), { show: `經驗值請填 1 到 ${fmt(XP_MAX)} 的整數。` }); return n; } };
}

/* 這一場有沒有經驗值 */
export const badge = (ev) => ev ? h("span", { className: "gw-badge on" }, `會長主辦場，經驗值 ${fmt(ev.xp)}`) : h("span", { className: "gw-badge" }, "練習場，不計經驗值");

/* 等級和經驗值條 */
export function bar(growth) {
  const s = statsOf(growth), i = h("i"); i.style.width = (s.next ? Math.round(s.have / s.next * 100) : 100) + "%";
  return h("div", { className: "gw-lv" }, h("b", {}, `LV.${s.lv}`), h("span", { className: "gw-bar" }, i), h("small", {}, s.next ? `再 ${fmt(s.next - s.have)} 經驗值升級` : "已滿級"));
}

/* 遊戲結束時：簽到，等會長發放，領到後顯示升級結果 */
export function resultBox(db, name, id) {
  const box = h("div", { className: "gw-result", role: "status" }, "這場是會長主辦場，等會長發經驗值…"); let done = false, stop = null;
  db.checkIn(id).catch((e) => { if (!denied(e)) console.error(e); });
  stop = db.watchEvent(id, async (ev) => {
    if (done) return;
    if (!ev) { box.textContent = "會長取消了這一場，沒有經驗值。"; return; }
    if (ev.state !== "done") return;
    if (!ev.names.includes(name)) { box.textContent = "這場已經發過經驗值，名單裡沒有你。有參加的話，請會長補發。"; return; }
    done = true; queueMicrotask(() => stop?.());
    const g = await db.get(name).catch(() => null); if (!g) { box.textContent = `獲得 ${fmt(ev.xp)} 經驗值。`; return; }
    const was = statsOf({ ...g, xp: Math.max(0, g.xp - ev.xp) }), s = statsOf(g);
    const draw = (v) => { const n = statsOf(v); box.replaceChildren(h("b", {}, s.lv > was.lv ? `獲得 ${fmt(ev.xp)} 經驗值，升到 LV.${s.lv}！` : `獲得 ${fmt(ev.xp)} 經驗值`), bar(v), ...(n.points ? [btn(`分配能力點（${n.points} 點）`, () => openSpend(db, name, draw), "main")] : [])); };
    draw(g);
  });
  return box;
}

/* 加點視窗：可以加也可以減，隨時免費重新分配。done(growth) 在儲存成功後呼叫 */
export async function openSpend(db, name, done) {
  const box = h("dialog", { className: "gw-dlg", ariaLabel: "分配能力點" }), msg = h("p", { className: "gw-msg", role: "status" });
  box.addEventListener("close", () => box.remove()); document.body.append(box); box.append("讀取中…"); box.showModal();
  let g; try { g = await db.get(name); } catch (e) { console.error(e); box.replaceChildren(h("p", {}, "讀不到資料，請檢查網路後再試一次。"), btn("關閉", () => box.close())); return; }
  const plus = noAdd(), now = () => ({ xp: g.xp, add: Object.fromEntries(STATS.map((s) => [s.id, g.add[s.id] + plus[s.id]])) });
  const top = h("div", { className: "gw-top" }), rows = STATS.map((s) => {
    const val = h("output"), up = h("i"), less = btn("−", () => step(s.id, -1)), more = btn("＋", () => step(s.id, 1)), five = btn("＋5", () => step(s.id, 5));
    less.ariaLabel = `${s.name}減 1`; more.ariaLabel = `${s.name}加 1`; five.ariaLabel = `${s.name}加 5`;
    return { s, val, up, less, more, five, el: h("li", {}, h("b", {}, s.name), h("small", {}, s.note), h("span", { className: "gw-bar" }, up), h("div", { className: "gw-step" }, less, val, more, five)) };
  });
  const ok = btn("確定分配", save, "main"), clear = btn("還原", () => { Object.assign(plus, noAdd()); draw(); }), zero = btn("全部重置", () => { for (const s of STATS) plus[s.id] = -g.add[s.id]; draw(); });
  function step(id, n) { const v = statsOf(now()); n = n < 0 ? Math.max(n, -plus[id] - g.add[id]) : Math.min(n, v.points, MAX - v[id]); plus[id] += n; draw(); }
  function draw() {
    const a = statsOf(g), v = statsOf(now()), moved = STATS.some((s) => plus[s.id]), diff = (k) => v[k] !== a[k] ? h("em", {}, `${a[k]} → ${v[k]}`) : String(v[k]);
    top.replaceChildren(h("b", {}, `LV.${v.lv}`), h("span", {}, "HP ", diff("hp")), h("span", {}, "MP ", diff("mp")), h("strong", {}, `還有 ${v.points} 點`));
    for (const r of rows) { const id = r.s.id; r.val.replaceChildren(diff(id)); r.up.style.width = v[id] / MAX * 100 + "%"; r.less.disabled = !(g.add[id] + plus[id]); r.more.disabled = r.five.disabled = !v.points || v[id] >= MAX; }
    ok.disabled = clear.disabled = !moved; zero.disabled = STATS.every((s) => !(g.add[s.id] + plus[s.id])); msg.textContent = moved ? "按「確定分配」才會儲存。" : "可以隨時免費重置、重新分配。";
  }
  async function save() {
    ok.disabled = true; msg.textContent = "儲存中…"; const v = now();
    try { await db.spend(v.add); g = v; Object.assign(plus, noAdd()); draw(); msg.textContent = "分配好了。"; done?.(g); }
    catch (e) { console.error(e); draw(); msg.textContent = denied(e) ? "沒有存成功，點數可能已在別的裝置用掉，請關掉視窗再打開一次。" : "沒有存成功，請檢查網路後再試一次。"; }
  }
  box.replaceChildren(h("header", {}, h("h2", {}, `${name}的能力`), btn("關閉", () => box.close())), top, h("ul", { className: "gw-stats" }, rows.map((r) => r.el)), h("footer", {}, msg, h("div", { className: "gw-bs" }, zero, clear, ok))); draw();
}
