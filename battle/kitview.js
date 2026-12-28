/* 技能組的畫面：轉職選單的「技能組」分頁，和副本頁、會員圖鑑上的一鍵切換按鈕（資料在 kit.js）
   選單把自己的工具用 ctx 傳進來，避免和 class.js 互相 import 兩次 */
import { KIND, SLOTS, el, btn, classIcon, skillIcon, css, movesWith, fullPick, samePick, usePick, signIn } from "./class.js";
import { CLASSES } from "./data/classes.js";
import { SETS, SETNAME, kit, keepKit, onKit, saveKit, setName, syncKit } from "./kit.js";
import { STATS, noAdd, spent, statsOf } from "../growth/level.js";
import { allGrowth, growthDb } from "../growth/data.js";

const hasAdd = (s) => STATS.some((x) => x.id in s.add), sameAdd = (a, b) => STATS.every((x) => (a?.[x.id] || 0) === (b?.[x.id] || 0));
/* 配點只能換自己登記的 ID；借用別人的角色時只換技能 */
export const own = (M, name) => M?.user?.name === name;
export const growthOf = async (name) => (await allGrowth()).get(name) || { xp: 0, add: noAdd() };
const tellGrowth = (name, growth) => document.dispatchEvent(new CustomEvent("yjc-growth", { detail: { name, growth } }));
async function spend(M, name, add, g) {
  const v = { ...noAdd(), ...add }; await (await growthDb(() => M.user)).spend(v); tellGrowth(name, { xp: g?.xp || 0, add: v });
}
/* 這一套現在是不是正在用：技能相同，配點也相同（看不到配點時只比技能） */
export const inUse = (s, name, intro, g) => samePick(s, name, intro) && (!g || !hasAdd(s) || sameAdd(s.add, g.add));

/* 切換：先換技能，再換配點。回傳要顯示的話 */
export async function useSet(i, { name, intro, member, onChange = () => {} }) {
  const s = kit.sets[i]; if (!s) return ""; kit.on = i; keepKit();
  const early = usePick(name, s, member?.user ? member : null); onChange();
  const M = member || await signIn(), saved = (await early) || await usePick(name, s, M); let t = `已切換成「${s.n}」。`;
  if (hasAdd(s)) {
    if (!own(M, name)) t += "這裡只換了技能，配點要用本人登記過的裝置才能換。";
    else try {
      const g = await growthOf(name), over = spent(s.add) - (statsOf({ xp: g.xp }).lv - 1) * 3;
      if (over > 0) t += `配點比現在的等級多 ${over} 點，所以沒有換，請調整這一套的配點。`;
      else { if (!sameAdd(g.add, s.add)) await spend(M, name, s.add, g); t += `技能和配點都換好了。${over < 0 ? `這一套還有 ${-over} 點沒分配。` : ""}`; }
    } catch (e) { console.warn("memberGrowth", e.code || e); t += "技能換好了，但配點沒有存成功，請再按一次。"; }
  }
  onChange(); return t + (saved || !own(M, name) ? "" : "技能暫時只存在這台裝置。");
}

/* 一鍵切換的按鈕列。open() 打開選單的「技能組」分頁 */
export function kitBar({ name, intro, member, onChange, open }) {
  css(); const say = el("span", "kit-say"), row = el("div", "kit-row"), box = el("div", "kit-bar", el("b", "", "技能組"), row, say); say.setAttribute("role", "status");
  const paint = () => {
    const more = btn("kit-set", kit.sets.length ? "設定" : "設定技能組"); more.onclick = open;
    row.replaceChildren(...kit.sets.map((s, i) => { const on = samePick(s, name, intro) && (kit.on === i || !samePick(kit.sets[kit.on], name, intro) && kit.sets.findIndex((x) => samePick(x, name, intro)) === i), b = btn("", s.n); b.title = `切換成「${s.n}」（${CLASSES.get(s.cls)?.n || ""}）`; b.setAttribute("aria-pressed", on); b.disabled = busy;
      b.onclick = async () => { busy = true; last = { name, text: `切換成「${s.n}」…` }; tellBar(); const t = await useSet(i, { name, intro, member, onChange }); busy = false; last = { name, text: t }; tellBar(); }; return b; }), more);
    say.textContent = last.name === name ? last.text : "";
  };
  paint(); bars.add(new WeakRef(Object.assign(box, { paint }))); return box;
}
let last = { name: "", text: "" }, busy = false; const bars = new Set();
const tellBar = () => { for (const r of bars) { const b = r.deref(); b?.isConnected ? b.paint() : b || bars.delete(r); } };
onKit(tellBar);

/* 選單裡的「技能組」分頁。ctx：{ name, intro, M(), growth(), setGrowth(g), say(文字), repaint(), onChange } */
export function paintSets(body, ctx) {
  const { name, intro } = ctx, g = ctx.growth(), M = ctx.M(), mine = own(M, name);
  const store = async (t) => { ctx.say(t + "儲存中…"); const p = saveKit(ctx.M()); ctx.repaint(); const ok = await p; ctx.say(t + (ok ? "已存到會員資料，換裝置也看得到。" : "目前只存在這台裝置。")); };
  const now = () => ({ ...fullPick(name, intro), add: mine && g ? { ...noAdd(), ...g.add } : {} });
  /* 按兩次才會做的事 */
  const sure = (b, ask, fn) => { const was = b.textContent; let t; b.onclick = () => { if (b.dataset.ask) { clearTimeout(t); return fn(); } b.dataset.ask = "1"; b.textContent = ask; t = setTimeout(() => { delete b.dataset.ask; b.textContent = was; }, 4000); }; return b; };
  const cards = kit.sets.map((s, i) => {
    const on = inUse(s, name, intro, mine && g), edited = !on && kit.on === i, box = el("input"), save = btn("cls-use", "改名"), form = el("form", "cls-name", box, save), c = CLASSES.get(s.cls);
    box.value = s.n; box.maxLength = SETNAME; box.setAttribute("aria-label", `第 ${i + 1} 套的名稱`); save.type = "submit"; save.hidden = true; box.oninput = () => { save.hidden = !box.value.trim() || box.value.trim() === s.n; };
    form.onsubmit = (e) => { e.preventDefault(); const n = setName(box.value); if (!n || n === s.n) return; s.n = n; store(`名稱改成「${n}」了。`); };
    const go = btn("cal-b main", on ? "使用中" : "切換成這套"); go.disabled = on;
    go.onclick = async () => { ctx.say("切換中…"); go.disabled = true; const t = await useSet(i, { name, intro, member: ctx.M(), onChange: ctx.onChange }); if (own(ctx.M(), name)) ctx.setGrowth(await growthOf(name).catch(() => ctx.growth())); ctx.repaint(); ctx.say(t); };
    const edit = btn("cal-b", hasAdd(s) ? "調整配點" : "加上配點"); edit.hidden = !mine || !g; edit.onclick = async () => {
      const { openSpend } = await import("../growth/ui.js"), active = inUse(s, name, intro, g);
      openSpend({ get: async () => ({ xp: g.xp, add: { ...noAdd(), ...s.add } }), spend: async (add) => { s.add = add; await store(`「${s.n}」的配點存好了。`); if (active) { await spend(ctx.M(), name, add, g); ctx.setGrowth({ ...g, add }); ctx.repaint(); ctx.onChange(); } } }, `「${s.n}」`);
    };
    const put = sure(btn("cal-b", "把目前的存進這套"), "確定蓋過去？", () => { Object.assign(s, now()); kit.on = i; store(`目前的技能${hasAdd(s) ? "和配點" : ""}存進「${s.n}」了。`); }); put.hidden = on;
    const del = sure(btn("cal-b", "刪除"), "確定刪除？", () => { kit.sets.splice(i, 1); kit.on = kit.on === i ? -1 : kit.on > i ? kit.on - 1 : kit.on; store(`「${s.n}」刪掉了。`); });
    const v = hasAdd(s) && statsOf({ xp: g?.xp || 0, add: s.add }), left = mine && g ? (statsOf({ xp: g.xp }).lv - 1) * 3 - spent(s.add) : 0;
    const li = el("li", "kit-one", el("div", "kit-top", ...(c ? [classIcon(c)] : []), el("div", "", form, el("p", "", `職業：${c?.n || "預設"}`, ...(on ? [el("em", "", "使用中")] : edited ? [el("em", "chg", "改過了，還沒存")] : [])))),
      el("div", "kit-moves", ...movesWith(name, intro, s).map((m) => el("span", m.slot, skillIcon(m), el("small", "", KIND[m.slot]), el("b", "", m.n)))),
      el("p", "kit-add", ...(v ? [...STATS.map((x) => el("span", "", x.name, el("b", "", String(v[x.id])))), ...(left > 0 ? [el("strong", "", `還有 ${left} 點沒分配`)] : [])] : ["沒有存配點，切換時配點不變。"])),
      el("div", "kit-act", go, edit, put, del)); if (on) li.classList.add("on"); return li;
  });
  const full = kit.sets.length >= SETS, add = btn("cal-b main", full ? `已經滿 ${SETS} 套` : "把目前的存成新的一套"); add.disabled = full; add.onclick = () => addSet(now(), store, name, intro);
  body.replaceChildren(el("p", "cls-tip", `每套記住職業、四招${mine ? "和能力配點" : ""}，最多 ${SETS} 套，現在 ${kit.sets.length} 套。戰鬥中不會變，下一場才用新的。`),
    ...(M && !mine ? [el("p", "cls-tip", M.user ? `你登記的是「${M.user.name}」，這裡只能換技能，配點要到自己的角色才能換。` : "用本人的遊戲 ID 登記過的裝置，才能連能力配點一起存。")] : []),
    el("ul", "kit-list", ...cards), el("div", "cls-act", add));
}
/* 新的一套：名稱先用職業名，重複就加數字；存的就是目前的內容時，直接當作使用中 */
export function addSet(s, store, name, intro) {
  if (kit.sets.length >= SETS) return; const base = CLASSES.get(s.cls)?.n || "技能組"; let n = base; for (let k = 2; kit.sets.some((x) => x.n === n); k++) n = `${base}${k}`;
  kit.sets.push({ add: {}, ...s, n }); if (samePick(s, name, intro)) kit.on = kit.sets.length - 1; return store(`存成「${n}」了，名稱可以自己改。`);
}
export { syncKit };
