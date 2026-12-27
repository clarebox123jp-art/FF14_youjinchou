/* 幻想副本挑戰：選人、選關、結算；操作和對戰迴圈在 play.js（和練功場共用） */
import { ELN } from "./engine.js";
import { STAGES } from "./data/foes.js";
import { loadIntros, build, chantText, MEN, SLOTS, CFG, BASE, MIN_LV } from "./party.js";
import { preload } from "./view.js";
import { createPlay } from "./play.js";
import { createTalk } from "./talk.js";
import { prepare } from "./cutin.js";
import { loadGame } from "./load.js";
import { wear } from "./arms.js";
import { unlock, starChime } from "./sound.js";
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
const spr = (code, cls) => { const i = el("i", "bt-spr"); wear(i, code, "walk", cls); i.setAttribute("aria-hidden", "true"); return i; };
function paintMen() {
  $("pickMe").setAttribute("aria-pressed", mode === "me"); $("pickAlly").setAttribute("aria-pressed", mode === "ally");
  $("pickTip").textContent = mode === "me" ? "點一位當自己。" : `點隊友，最多 3 位，現在 ${allies.length} 位。隊友會自己打、自己放招。`;
  $("men").replaceChildren(...MEN.map(([n, code]) => {
    const isMe = n === me, k = allies.indexOf(n), b = el("button", isMe ? "me" : k >= 0 ? "ally" : "", spr(code, classOf(n, intros.get(n)?.jobs).id), el("span", "", n), el("small", "", classOf(n, intros.get(n)?.jobs).n)); b.type = "button"; b.dataset.n = n;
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
/* 關卡：上排是一般練習關，下排是八隻龍王 */
function paintStages() {
  const ICON = { waves: "goblin", cat: "cat", tree: "tree" };
  const pick = Object.entries(STAGES).map(([k, s]) => { const i = el("i"), b = el("button", s.dragon ? "dk" : "", i, el("b", "", s.n), el("span", "", s.d)); if (s.dragon) i.style.backgroundImage = `url(battle/dk8/icon_${k.slice(3)}.webp)`; else if (ICON[k]) i.style.backgroundImage = `url(battle/foe/${ICON[k]}.webp)`; else { i.style.background = "url(battle/dummy.webp) center / contain no-repeat"; } b.type = "button"; b.dataset.s = k; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", k === stage); return b; });
  $("stages").replaceChildren(...pick.filter((x) => !STAGES[x.dataset.s].dragon), el("h3", "bt-dkh", "八隻龍王"), ...pick.filter((x) => STAGES[x.dataset.s].dragon));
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
const P = createPlay({ live: () => !$("stage").hidden && $("over").hidden, escape: () => ($("stage").hidden ? false : pause(!P.paused)), tick: () => { paintTop(); talk.tick(); } }), { view, meter, hint } = P;
const talk = createTalk({ stage: $("stage"), view, live: () => !$("stage").hidden && $("over").hidden, release: P.release });
let b = null, party = [];
/* 舞台蓋滿畫面時，頁面其他部分不能被點到或用 Tab 選到 */
const cover = (on) => { document.body.classList.toggle("bt-on", on); $("stage").hidden = !on; for (const x of document.body.children) if (x !== $("stage") && x.tagName !== "SCRIPT") x.inert = on; };
/* once：只播一次（勝利、戰敗）。使用者關掉音樂時只換曲、不播 */
const music = (src, once, dir = "snd/") => { if (typeof bgm === "undefined") return; bgm.loop = !once; if (bgm.src.endsWith("/" + src) && !bgm.ended) return; const p = !bgm.paused || bgm.ended && musicOn; bgm.src = "battle/" + dir + src; if (p) bgm.play().catch(() => {}); };
/* 小怪戰五首輪流；兩隻 BOSS 各一首，血剩 35% 換激戰曲 */
const TUNES = ["mz_b1", "mz_b2", "mz_b3", "mz_b4", "mz_b5"], BOSS = { cat: "mz_boss", tree: "mz_boss2" }; let tune = -1;
const theme = (S) => { const c = S.waves[0].find((x) => BOSS[x]); if (c) return BOSS[c]; tune = (tune < 0 ? Math.floor(Math.random() * TUNES.length) : tune + 1) % TUNES.length; return TUNES[tune]; };

async function start() {
  if (!me) { mode = "me"; paintMen(); $("pickTip").textContent = "先點一位當自己，才能開始。"; $("men").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  unlock(); const go = $("go"); go.disabled = true;
  // 等級讀太久（2.5 秒）就用上次讀到的
  const ok = await loadGame({ title: ["幻想友人帳", "幻想副本挑戰"], code: MEN.find((m) => m[0] === me)[1], cls: classOf(me, intros.get(me)?.jobs)?.id, wait: readStats(), stage: (p) => { party = [me, ...allies].map(unit); prepare(party, intros); return preload(party, STAGES[stage].waves, STAGES[stage].map, p); } });
  go.disabled = false; if (ok) begin(); else go.focus({ preventScroll: true });
}
function begin() {
  const S = STAGES[stage], lv = Math.max(MIN_LV, Math.min(99, parseInt($("foeLv").value, 10) || MIN_LV)); $("foeLv").value = lv; $("over").hidden = true; $("fxSee").hidden = stage !== "dummy";
  cover(true); P.home();
  Object.assign(tally, { kills: 0, falls: 0, guards: 0, dodges: 0 });
  b = P.fight({ map: S.map, party, foeLv: lv, on(t, d) {
    talk.on(t, d);
    if (t === "kill") tally[d.u.man ? "falls" : "kills"]++; if (t === "guard" && d.perfect && d.u.man) tally.guards++; if (t === "dodge" && d.u.man) tally.dodges++; if (t === "wave" && d.of > 1) hint(`第 ${d.n} 波，共 ${d.of} 波`);
    if (t === "over") { music(d.r === "win" ? "mz_win.m4a" : "mz_lose.m4a", true); setTimeout(() => over(d), d.r === "win" && b.units.some((u) => u.boss) ? 2600 : 1300); }
  } });
  talk.bind(b, intros); b.start(S.waves); if (!$("boss").querySelector(".tr")) $("boss").querySelector("i").prepend(el("i", "tr")); P.go(); S.dragon ? music(`bgm_${stage.slice(3)}.m4a`, false, "dk8/") : music(theme(S) + ".m4a");
}
/* 上方的 BOSS 血條和波數；其他的在 play.js */
function paintTop() {
  const boss = b.units.find((u) => u.boss); $("boss").hidden = !boss; if (boss) { put($("boss").firstChild, `${boss.name}　${ELN[boss.el] || ""}　LV.${b.foeLv}`); const [tr, hp] = $("boss").querySelectorAll("i > i"), p = boss.hp / boss.mh; hp.style.transform = `scaleX(${p})`; tr.style.transform = `scaleX(${boss.hpT ?? p})`; if (p < .35 && boss.alive && !b.over && !boss.foe.dragon) music("mz_rage.m4a"); }
  put($("info"), stage === "dummy" ? dps() : `${b.waves.length > 1 ? `第 ${b.wave}/${b.waves.length} 波　` : ""}${clock(b.time)}`);
}
const put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  $("overS").replaceChildren(el("div", "res-men", ...men.map((u) => { const i = el("i"), t = merit.get(u); wear(i, u.code, win ? "win" : "hit", u.sig); return el("div", u.alive ? "" : "out", i, el("b", "", u.name), el("small", "", `LV.${u.d.lv ?? statOf(u.name).lv}`), ...(t ? [el("em", "", t)] : [])); })),
    el("div", "res-rec", cell("⏱", "用時", clock(time)), cell("👾", "打倒敵人", tally.kills), cell("🛡️", "完美防禦", tally.guards), cell("💨", "完美閃避", tally.dodges), cell("💫", "倒下次數", tally.falls)), meter.table());
}
function pause(v) { if (!b || b.over || !$("over").hidden && !P.paused) return; P.pause(v); if (v) { table(); show("暫停", "", "繼續"); } else $("over").hidden = true; }
function leave() { P.stop(); talk.clear(); view.clear(); b = null; cover(false); music("mz_b1.m4a"); $("go").focus({ preventScroll: true }); }
$("go").onclick = start; $("toHow").onclick = () => { $("how").scrollIntoView({ behavior: calm ? "auto" : "smooth" }); $("how").focus({ preventScroll: true }); }; $("pause").onclick = () => pause(true); $("ov1").onclick = () => (P.paused ? pause(false) : begin()); $("ov2").onclick = begin; $("ov3").onclick = leave;

addEventListener("blur", () => { if (!$("stage").hidden) pause(true); });
document.addEventListener("visibilitychange", () => { if (document.hidden && !$("stage").hidden) pause(true); });

/* ---------- 開場 ---------- */
/* 固定在畫面上的標籤列、貓小胖、音樂鈕：量出大小，把位置讓出來 */
function gutter() { const s = document.documentElement.style, nav = document.querySelector(".nav"); s.setProperty("--navh", nav.offsetHeight + "px");
  const W = innerWidth, side = Math.max(0, ...[...document.querySelectorAll(".audio-btn,.vol-wrap,.fatcat")].map((e) => { const r = e.getBoundingClientRect(); return r.width ? Math.min(r.right, W - r.left) : 0; })); s.setProperty("--side", W >= 1100 ? Math.ceil(side + 8) + "px" : "0px"); }
gutter(); addEventListener("resize", gutter); document.fonts?.ready.then(gutter); addEventListener("load", () => setTimeout(gutter, 300));
paintMen(); paintCard(); paintStages();
loadIntros().then((m) => { intros = m; paintMen(); paintCard(); }); loadPicks().then(() => { paintMen(); paintCard(); });
async function readStats() { const m = await memberStats(); if (m) { stats = m; paintCard(); } }
readStats().then(() => { if (me) $("foeLv").value = statOf(me).lv; });
