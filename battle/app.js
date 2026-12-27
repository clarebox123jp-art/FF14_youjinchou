/* 副本挑戰：選人、選關、操作、對戰迴圈 */
import { createBattle, ELN } from "./engine.js";
import { STAGES } from "./data/foes.js";
import { loadIntros, build, chantText, MEN, SLOTS, CFG, BASE } from "./party.js";
import { createView, preload } from "./view.js";
import { prepare } from "./cutin.js";
import { loadGame } from "./load.js";
import { bindMouse } from "./mouse.js";
import { createMeter } from "./meter.js";
import { SKILL, BURST } from "./data/fx.js";
import { unlock, setSound, soundOn, play, starChime } from "./sound.js";
import { jobIcon, jobName } from "../members-jobs.js";
import { memberStats } from "./growth.js";
import { loadPicks, pickOf, classOf, classIcon, openPicker, fromText, skillIcon, sigBox } from "./class.js";

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const save = (() => { try { return JSON.parse(localStorage.getItem("battlePick")) || {}; } catch { return {}; } })();
const known = (n) => MEN.some((m) => m[0] === n);
let me = known(save.me) ? save.me : null, allies = (save.allies || []).filter((n) => known(n) && n !== save.me).slice(0, 3), stage = STAGES[save.stage] ? save.stage : "waves", mode = "me", intros = new Map(), stats = new Map();
const statOf = (n) => stats.get(n) || BASE, unit = (n) => build(n, intros.get(n), statOf(n), pickOf(n));
const keep = () => localStorage.setItem("battlePick", JSON.stringify({ me, allies, stage }));

/* ---------- 選單 ---------- */
const spr = (code) => { const i = el("i", "bt-spr"); i.style.backgroundImage = `url(battle/men/${code}_walk.webp)`; i.setAttribute("aria-hidden", "true"); return i; };
function paintMen() {
  $("pickMe").setAttribute("aria-pressed", mode === "me"); $("pickAlly").setAttribute("aria-pressed", mode === "ally");
  $("pickTip").textContent = mode === "me" ? "點一位當自己。" : `點隊友，最多 3 位，現在 ${allies.length} 位。隊友會自己打、自己放招。`;
  $("men").replaceChildren(...MEN.map(([n, code]) => {
    const isMe = n === me, k = allies.indexOf(n), b = el("button", isMe ? "me" : k >= 0 ? "ally" : "", spr(code), el("span", "", n), el("small", "", classOf(n, intros.get(n)?.jobs).n)); b.type = "button"; b.dataset.n = n;
    if (isMe || k >= 0) b.append(el("em", "", isMe ? "自己" : "隊友")); b.setAttribute("aria-pressed", isMe || k >= 0);
    const q = el("button", "q", "?"); q.type = "button"; q.dataset.q = n; q.setAttribute("aria-label", `看${n}的四招`); q.title = "看四招"; return el("div", "bt-man", b, q);
  }));
}
const KIND = { melee: "近戰物理", ranged: "遠程物理", magic: "魔法" }, SN = { passive: "被動", active1: "主動", active2: "主動", burst: "極限爆發" };
/* 上場的四招；自己的資料卡和「?」視窗共用 */
const artList = (u) => el("ul", "bt-arts", ...SLOTS.map((k) => { const a = u.arts[k], li = el("li", k, el("i", "", SN[k])), t = el("div", "", skillIcon(a), el("b", "", a.n), ...(a.by !== "class" ? [el("em", a.by, a.by === "own" ? "自創" : "套用")] : [])); if (a.p) t.append(el("small", "", "自動生效")); else if (k.startsWith("active")) t.append(el("small", "", `MP ${a.mp}，冷卻 ${+(a.cd * u.d.cdr).toFixed(1)} 秒`)); if (a.chant) t.append(el("small", "bt-ch", chantText(a, u.d))); t.append(el("p", "", a.text || "沒有額外效果")); if (a.by === "move") t.append(el("p", "bt-from", fromText(a))); li.append(t); return li; }));
function showArts(n) {
  const u = unit(n), c = classOf(n, intros.get(n)?.jobs), d = el("dialog", "bt-dlg"), x = el("button", "bt-x", "關閉"), h = el("h2", "", n); h.id = "artsT"; x.type = "button"; x.onclick = () => d.close(); d.setAttribute("aria-labelledby", "artsT");
  d.append(el("header", "", classIcon(c), el("div", "", h, el("p", "", "幻想職業：", el("b", "", c.n), `　${KIND[u.kind]}`)), x), sigBox(c.id), artList(u));
  d.onclick = (e) => { if (e.target === d) d.close(); }; d.addEventListener("close", () => d.remove()); document.body.append(d); d.showModal(); x.focus({ preventScroll: true });
}
function paintCard() {
  const box = $("card"); if (!me) { box.hidden = true; return; } box.hidden = false;
  const u = unit(me), s = u.stats, job = el("div", "", ...(u.job ? [jobIcon(u.job), ` ${jobName(u.job)}，`] : []), `${KIND[u.kind]}`);
  const rows = [["力量", s.str], ["智力", s.int], ["靈巧", s.dex], ["精神", s.mnd], ["耐力", s.vit], ["速度", s.spd]].map(([k, v]) => el("div", "", el("dt", "", k), el("dd", "", String(v))));
  const rest = SLOTS.filter((k) => u.arts[k].by === "class").length, c = classOf(me, intros.get(me)?.jobs), change = el("button", "cal-b", "轉職／換招式"); change.type = "button";
  change.onclick = () => openPicker({ name: me, intro: intros.get(me), onChange: () => { paintMen(); paintCard(); } }).addEventListener("close", () => $("card").querySelector(".bt-cls button")?.focus({ preventScroll: true }));
  const cls = el("div", "bt-cls", classIcon(c), el("div", "", el("b", "", `幻想職業：${c.n}`), el("p", "", rest === 4 ? "四招都用這個職業的，也可以一招一招換，名稱自己取。" : rest ? `${rest} 招用這個職業的，其他是自己寫或套用的招式。` : "四招都是自己寫或套用的，職業決定普通攻擊的方式和專屬玩法。")), change);
  box.replaceChildren(el("div", "bt-who", el("b", "", me), job, el("div", "", `LV.${s.lv}　HP ${s.hp}　MP ${s.mp}`), el("dl", "", ...rows)), artList(u), sigBox(c.id), cls);
  $("myLv").textContent = `（${me} 是 LV.${s.lv}）`;
}
function paintStages() {
  const ICON = { waves: "goblin", cat: "cat", tree: "tree" };
  $("stages").replaceChildren(...Object.entries(STAGES).map(([k, s]) => { const i = el("i"), b = el("button", "", i, el("b", "", s.n), el("span", "", s.d)); if (ICON[k]) i.style.backgroundImage = `url(battle/foe/${ICON[k]}.webp)`; else { i.style.background = "url(battle/dummy.webp) center / contain no-repeat"; } b.type = "button"; b.dataset.s = k; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", k === stage); return b; }));
}
$("men").onclick = (e) => {
  const B = e.target.closest("button")?.dataset, n = B?.n; if (B?.q) return showArts(B.q); if (!n) return;
  if (mode === "me") { me = n; allies = allies.filter((x) => x !== n); $("foeLv").value = statOf(n).lv; }
  else if (n !== me) { if (allies.includes(n)) allies = allies.filter((x) => x !== n); else allies = [...allies, n].slice(-3); }
  keep(); paintMen(); paintCard(); $("men").querySelector(`[data-n="${CSS.escape(n)}"]`)?.focus({ preventScroll: true });
};
$("pickMe").onclick = () => { mode = "me"; paintMen(); }; $("pickAlly").onclick = () => { mode = "ally"; paintMen(); };
$("stages").onclick = (e) => { const s = e.target.closest("button")?.dataset.s; if (s) { stage = s; keep(); paintStages(); $("stages").querySelector(`[data-s=${s}]`).focus({ preventScroll: true }); } };

/* ---------- 對戰 ---------- */
const view = createView($("cv")), hud = {}, meter = createMeter($("stage")), input = { keys: new Set(), joy: { x: 0, y: 0 }, atk: 0, guard: 0, hold: null };
let b = null, party = [], raf = 0, last = 0, paused = false, hintT = 0, want = null;
const hint = (t) => { $("hint").textContent = t; $("hint").classList.add("on"); clearTimeout(hintT); hintT = setTimeout(() => $("hint").classList.remove("on"), 1100); };
/* 舞台蓋滿畫面時，頁面其他部分不能被點到或用 Tab 選到 */
const cover = (on) => { document.body.classList.toggle("bt-on", on); $("stage").hidden = !on; for (const x of document.body.children) if (x !== $("stage") && x.tagName !== "SCRIPT") x.inert = on; };
/* once：只播一次（勝利、戰敗）。使用者關掉音樂時只換曲、不播 */
const music = (src, once) => { if (typeof bgm === "undefined") return; bgm.loop = !once; if (bgm.src.endsWith("/" + src) && !bgm.ended) return; const p = !bgm.paused || bgm.ended && musicOn; bgm.src = "battle/snd/" + src; if (p) bgm.play().catch(() => {}); };
/* 小怪戰五首輪流；兩隻 BOSS 各一首，血剩 35% 換激戰曲 */
const TUNES = ["mz_b1", "mz_b2", "mz_b3", "mz_b4", "mz_b5"], BOSS = { cat: "mz_boss", tree: "mz_boss2" }; let tune = -1;
const theme = (S) => { const c = S.waves[0].find((x) => BOSS[x]); if (c) return BOSS[c]; tune = (tune < 0 ? Math.floor(Math.random() * TUNES.length) : tune + 1) % TUNES.length; return TUNES[tune]; };

async function start() {
  if (!me) { mode = "me"; paintMen(); $("pickTip").textContent = "先點一位當自己，才能開始。"; $("men").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  unlock(); const go = $("go"); go.disabled = true;
  // 等級讀太久（2.5 秒）就用上次讀到的
  const ok = await loadGame({ title: ["幻想友人帳", "副本挑戰・動作練習"], code: MEN.find((m) => m[0] === me)[1], wait: readStats(), stage: (p) => { party = [me, ...allies].map(unit); prepare(party, intros); return preload(party, STAGES[stage].waves, STAGES[stage].map, p); } });
  go.disabled = false; if (ok) begin(); else go.focus({ preventScroll: true });
}
/* 木樁關可以挑任何一招小英雄的招式看特效（只看畫面，沒有傷害） */
function paintSee() {
  const s = $("fxSee"); s.hidden = stage !== "dummy"; if (s.hidden || s.options.length) return;
  const by = new Map(); for (const k of [...Object.keys(SKILL), ...Object.keys(BURST)]) { const [h, n] = k.split("|"); by.set(h, [...(by.get(h) || []), [n, k]]); }
  s.append(new Option("看招式特效", ""), ...[...by].map(([h, L]) => { const g = document.createElement("optgroup"); g.label = h; g.append(...L.map(([n, k]) => new Option(n, k))); return g; }));
}
$("fxSee").onchange = (e) => { const k = e.target.value; if (k && b?.me) view.playOwn(k, b.me, b.me.el); e.target.value = ""; e.target.blur(); };
function begin() {
  const S = STAGES[stage], lv = Math.max(1, Math.min(99, parseInt($("foeLv").value, 10) || 1)); $("foeLv").value = lv;
  cancelAnimationFrame(raf); input.keys.clear(); input.atk = input.guard = 0; input.hold = null; input.joy = { x: 0, y: 0 }; want = null; paused = false; $("over").hidden = true;
  cover(true); view.resize();
  Object.assign(tally, { kills: 0, falls: 0, guards: 0, dodges: 0 });
  b = createBattle({ map: S.map, party, foeLv: lv, on: (t, d) => { view.on(t, d); if (t === "kill") tally[d.u.man ? "falls" : "kills"]++; if (t === "guard" && d.perfect && d.u.man) tally.guards++; if (t === "dodge" && d.u.man) tally.dodges++; if (t === "hint" && d.u === b?.me) hint(d.text); if (t === "over") { music(d.r === "win" ? "mz_win.m4a" : "mz_lose.m4a", true); setTimeout(() => over(d), d.r === "win" && b.units.some((u) => u.boss) ? 2600 : 1300); } if (t === "wave" && d.of > 1) hint(`第 ${d.n} 波，共 ${d.of} 波`); } });
  view.bind(b); b.start(S.waves); meter.bind(b); paintHud(); paintSee(); music(theme(S) + ".m4a"); play("enter"); last = performance.now(); raf = requestAnimationFrame(loop);
  if (new URLSearchParams(location.search).has("test")) window.__battle = Object.assign(b, { view, film(s) { cancelAnimationFrame(raf); for (let t = 0; t < s; t += 1 / 30) { b.step(1 / 60); b.step(1 / 60); view.draw(1 / 30); } tick(); } });
}
function loop(now) {
  raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if (paused || !b) return;
  const step = dt * view.pace(dt), K = input.keys, x = (K.has("r") ? 1 : 0) - (K.has("l") ? 1 : 0) + input.joy.x, y = (K.has("d") ? 1 : 0) - (K.has("u") ? 1 : 0) + input.joy.y;
  Object.assign(b.input, { x, y, guard: input.guard > 0, atk: input.atk > 0, hold: input.hold });
  // 按早一點也算數：動作忙的時候先記住 0.25 秒
  if (want) { if (b.press[want.k]() || (want.t -= dt) <= 0) want = null; }
  if (!view.pause(dt)) for (let left = step; left > 0; left -= 1 / 60) b.step(Math.min(left, 1 / 60));
  view.draw(step); tick();
}
const ART = ["active1", "active2", "burst"];
const press = (k) => { if (ART.includes(k)) input.hold = k; if (!b || paused || b.over) return; if (k in b.press && !b.press[k]()) { if (k === "atk" || k === "jump" || k === "roll") want = { k, t: .25 }; else if (b.me.act || b.me.hurt > .1) want = { k, t: .4 }; } };

const bar = (cls) => { const i = el("i", cls, el("i")); return i; };
function paintHud() {
  hud.p = b.units.filter((u) => u.man).map((u, i) => { const hp = bar("hp"); hp.prepend(el("i", "tr")); hp.append(el("i", "sh")); const n = el("span"), box = el("div", "bt-p" + (i ? " sub" : ""), el("b", "", u.name), n, hp, bar("mp"), bar("en")); return { u, box, n, hp: hp.children[1], tr: hp.firstChild, last: 1, sh: hp.lastChild, mp: box.querySelector(".mp > i"), en: box.querySelector(".en") }; });
  if (!$("boss").querySelector(".tr")) $("boss").querySelector("i").prepend(el("i", "tr"));
  $("team").replaceChildren(...hud.p.map((x) => x.box));
  for (const k of ["active1", "active2", "burst"]) { const x = $("keys").querySelector(`[data-k=${k}]`); x.querySelector("b").textContent = b.me.arts[k].n; x.querySelector(".sk-i")?.remove(); x.prepend(skillIcon(b.me.arts[k])); hud[k] = { x, s: x.querySelector("small"), i: x.querySelector("i") }; }
  $("snd").textContent = soundOn() ? "音效：開" : "音效：關";
}
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, shiver = (x) => calm || x.animate([0, 3, -3, 2, 0].map((v) => ({ transform: `translateX(${v}px)` })), 220);
const put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
function tick() {
  meter.tick();
  for (const h of hud.p) { const u = h.u; const p = u.hp / u.mh; h.hp.style.transform = `scaleX(${p})`; h.tr.style.transform = `scaleX(${u.hpT ?? p})`; if (p < h.last - .02) shiver(h.box); h.last = p; h.sh.style.transform = `scaleX(${Math.min(1, u.sh / u.mh)})`; h.mp.style.transform = `scaleX(${u.mp / u.mm})`; h.en.firstChild.style.transform = `scaleX(${u.en / CFG.energyMax})`; h.en.classList.toggle("full", u.en >= CFG.energyMax); h.box.classList.toggle("out", !u.alive); put(h.n, u.alive ? (u.ai ? `${Math.ceil(u.hp)}` : `HP ${Math.ceil(u.hp)}/${u.mh}　MP ${Math.floor(u.mp)}/${u.mm}`) : u.up ? `${Math.max(1, Math.ceil(u.up - b.time))} 秒後起身` : "倒下"); }
  const m = b.me;
  for (const k of ["active1", "active2"]) { const A = m.arts[k], cd = Math.max(0, m.cd[k] || 0), lack = !A.p && m.mp < A.mp; hud[k].i.style.transform = `scaleY(${cd ? Math.min(1, cd / Math.max(.1, A.cd * m.d.cdr)) : 0})`; put(hud[k].s, A.p ? "自動" : cd > 0 ? Math.ceil(cd) + " 秒" : `MP ${A.mp}`); hud[k].x.classList.toggle("lack", lack); }
  const full = m.en >= CFG.energyMax; hud.burst.i.style.transform = `scaleY(${1 - m.en / CFG.energyMax})`; put(hud.burst.s, full ? "可以放了" : `${Math.max(0, Math.floor(m.en * 10))}%`); hud.burst.x.classList.toggle("full", full);
  const boss = b.units.find((u) => u.boss); $("boss").hidden = !boss; if (boss) { put($("boss").firstChild, `${boss.name}　${ELN[boss.el] || ""}　LV.${b.foeLv}`); const [tr, hp] = $("boss").querySelectorAll("i > i"), p = boss.hp / boss.mh; hp.style.transform = `scaleX(${p})`; tr.style.transform = `scaleX(${boss.hpT ?? p})`; if (p < .35 && boss.alive && !b.over) music("mz_rage.m4a"); }
  put($("info"), stage === "dummy" ? dps() : `${b.waves.length > 1 ? `第 ${b.wave}/${b.waves.length} 波　` : ""}${clock(b.time)}`);
}
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
/* 木樁：最近 10 秒的每秒傷害 */
function dps() { const L = (b.log ||= []), me2 = b.dealt; if (!L.length || b.time - L.at(-1)[0] > .5) L.push([b.time, me2]); while (L.length > 2 && b.time - L[0][0] > 10) L.shift(); const s = b.time - L[0][0]; return `累計傷害 ${me2}　每秒 ${s > 1 ? Math.round((me2 - L[0][1]) / s) : 0}`; }

function show(title, text, first) { $("over").className = "bt-over"; $("overK").replaceChildren(); $("overT").textContent = title; $("overP").textContent = text; $("ov1").textContent = first; $("ov2").hidden = first !== "繼續"; $("over").hidden = false; $("ov1").focus(); }
const table = () => $("overS").replaceChildren(sigBox(b.me.sig), meter.table());
/* 結算（小英雄迷宮的樣子）：大字、1～3 顆星、上場的人、紀錄、統計表 */
const tally = {};
const cell = (icon, n, v) => { const i = el("span", "", icon); i.setAttribute("aria-hidden", "true"); return el("div", "", i, el("small", "", n), el("b", "", String(v))); };
function over({ r, time }) {
  if (!b?.over || b.over !== r) return;
  const win = r === "win", stars = win ? tally.falls ? 2 : 3 : 1, men = b.units.filter((u) => u.man), merit = meter.merits();
  show(win ? "✦ VICTORY ✦" : "✦ DEFEAT ✦", win ? `「${STAGES[stage].n}」過關！這是練習關，不給經驗值。` : "全員倒下了。紅色範圍填滿前離開，或按翻滾躲過去。敵人等級也可以調低。", "再打一次"); $("over").classList.add("res", win ? "win" : "lose");
  $("overK").replaceChildren(...[0, 1, 2].map((i) => { const x = el("i", i < stars ? "on" : "", "★"); x.style.animationDelay = `${.3 + i * .35}s`; if (i < stars) setTimeout(() => { if (b?.over === r && !$("over").hidden) starChime(i, i === stars - 1); }, 300 + i * 350); return x; })); $("overK").setAttribute("aria-label", `${stars} 顆星，滿分 3 顆`);
  $("overS").replaceChildren(el("div", "res-men", ...men.map((u) => { const i = el("i"), t = merit.get(u); i.style.backgroundImage = `url(battle/men/${u.code}_${win ? "win" : "hit"}.webp)`; return el("div", u.alive ? "" : "out", i, el("b", "", u.name), el("small", "", `LV.${u.d.lv ?? statOf(u.name).lv}`), ...(t ? [el("em", "", t)] : [])); })),
    el("div", "res-rec", cell("⏱", "用時", clock(time)), cell("👾", "打倒敵人", tally.kills), cell("🛡️", "完美防禦", tally.guards), cell("💨", "完美閃避", tally.dodges), cell("💫", "倒下次數", tally.falls)), meter.table());
}
function pause(v) { if (!b || b.over || !$("over").hidden && !paused) return; paused = v; if (v) { table(); input.keys.clear(); input.atk = input.guard = 0; input.hold = null; show("暫停", "", "繼續"); } else { $("over").hidden = true; last = performance.now(); } }
function leave() { cancelAnimationFrame(raf); view.clear(); b = null; cover(false); music("mz_b1.m4a"); $("go").focus({ preventScroll: true }); }
$("go").onclick = start; $("toHow").onclick = () => { $("how").scrollIntoView({ behavior: calm ? "auto" : "smooth" }); $("how").focus({ preventScroll: true }); }; $("pause").onclick = () => pause(true); $("ov1").onclick = () => (paused ? pause(false) : begin()); $("ov2").onclick = begin; $("ov3").onclick = leave;
$("snd").onclick = () => { setSound(!soundOn()); $("snd").textContent = soundOn() ? "音效：開" : "音效：關"; };

/* ---------- 操作 ---------- */
const MOVE = { KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r" };
const ACT = { KeyJ: "atk", Space: "jump", ShiftLeft: "roll", ShiftRight: "roll", KeyL: "roll", KeyK: "guard", Digit1: "active1", KeyU: "active1", Numpad1: "active1", Digit2: "active2", KeyI: "active2", Numpad2: "active2", Digit3: "burst", KeyO: "burst", Numpad3: "burst" };
addEventListener("keydown", (e) => {
  if ($("stage").hidden) return;
  if (e.code === "Escape") { e.preventDefault(); return pause(!paused); }
  if (!$("over").hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const m = MOVE[e.code], a = ACT[e.code]; if (!m && !a) return; e.preventDefault(); $("stage").classList.remove("touch"); if (e.repeat) return;
  if (m) input.keys.add(m); else if (a === "guard") input.guard = 1; else { if (a === "atk") input.atk = 1; press(a); }
});
addEventListener("keyup", (e) => { const m = MOVE[e.code], a = ACT[e.code]; if (m) input.keys.delete(m); if (a === "guard") input.guard = 0; if (a === "atk") input.atk = 0; if (a === input.hold) input.hold = null; });
addEventListener("blur", () => { input.keys.clear(); input.atk = input.guard = 0; input.hold = null; if (!$("stage").hidden) pause(true); });
document.addEventListener("visibilitychange", () => { if (document.hidden && !$("stage").hidden) pause(true); });
addEventListener("resize", () => { if (!$("stage").hidden) { view.resize(); home(); } });

const joy = $("joy"), knob = joy.firstElementChild; let joyId = null, jx = 0, jy = 0;
function home() { joy.style.left = "92px"; joy.style.top = `${innerHeight - 100}px`; knob.style.transform = ""; joy.classList.remove("on"); }
$("cv").addEventListener("pointerdown", (e) => {
  e.preventDefault(); unlock();
  if (e.pointerType === "mouse") return;
  $("stage").classList.add("touch"); if (joyId !== null || e.clientX > innerWidth * .6) return;
  joyId = e.pointerId; $("cv").setPointerCapture(joyId); jx = e.clientX; jy = e.clientY; joy.style.left = jx + "px"; joy.style.top = jy + "px"; joy.classList.add("on");
});
$("cv").addEventListener("pointermove", (e) => { if (e.pointerId !== joyId) return; let x = e.clientX - jx, y = e.clientY - jy; const d = Math.hypot(x, y), k = Math.min(1, d / 46); if (d) { x /= d; y /= d; } input.joy = d < 8 ? { x: 0, y: 0 } : { x: x * k, y: y * k }; knob.style.transform = `translate(${x * k * 42}px,${y * k * 42}px)`; });
const lift = (e) => { if (e.pointerId === joyId) { joyId = null; input.joy = { x: 0, y: 0 }; home(); } };
$("cv").addEventListener("pointerup", lift); $("cv").addEventListener("pointercancel", lift);
bindMouse($("cv"), input, press);
$("stage").addEventListener("contextmenu", (e) => e.preventDefault());
$("keys").addEventListener("pointerdown", (e) => { const x = e.target.closest("button"), k = x?.dataset.k; if (!k) return; e.preventDefault(); unlock(); if (e.pointerType !== "mouse") $("stage").classList.add("touch"); x.setPointerCapture(e.pointerId); x.classList.add("down"); if (k === "guard") input.guard = 1; else { if (k === "atk") input.atk = 1; press(k); } });
for (const t of ["pointerup", "pointercancel"]) $("keys").addEventListener(t, (e) => { const x = e.target.closest("button"); if (!x) return; x.classList.remove("down"); if (x.dataset.k === "guard") input.guard = 0; if (x.dataset.k === "atk") input.atk = 0; if (x.dataset.k === input.hold) input.hold = null; });
// 用鍵盤 Tab 選到按鈕再按 Enter 也能放招
$("keys").addEventListener("click", (e) => { const k = e.target.closest("button")?.dataset.k; if (k && e.detail === 0 && k !== "guard") { press(k); input.hold = null; } });
if (matchMedia("(pointer: coarse)").matches) $("stage").classList.add("touch");

/* ---------- 開場 ---------- */
/* 固定在畫面上的標籤列、貓小胖、音樂鈕：量出大小，把位置讓出來 */
function gutter() { const s = document.documentElement.style, nav = document.querySelector(".nav"); s.setProperty("--navh", nav.offsetHeight + "px");
  const W = innerWidth, side = Math.max(0, ...[...document.querySelectorAll(".audio-btn,.vol-wrap,.fatcat")].map((e) => { const r = e.getBoundingClientRect(); return r.width ? Math.min(r.right, W - r.left) : 0; })); s.setProperty("--side", W >= 1100 ? Math.ceil(side + 8) + "px" : "0px"); }
gutter(); addEventListener("resize", gutter); document.fonts?.ready.then(gutter); addEventListener("load", () => setTimeout(gutter, 300));
home(); paintMen(); paintCard(); paintStages();
loadIntros().then((m) => { intros = m; paintMen(); paintCard(); }); loadPicks().then(() => { paintMen(); paintCard(); });
async function readStats() { const m = await memberStats(); if (m) { stats = m; paintCard(); } }
readStats().then(() => { if (me) $("foeLv").value = statOf(me).lv; });
/* 按按鈕的聲音（迷宮的「選擇中」）；攻擊和招式鍵有自己的聲音 */
document.addEventListener("pointerdown", (e) => { const x = e.target.closest?.("button"); if (x && !x.closest("#keys")) play("sel"); }, true);
