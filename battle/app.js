/* 幻想副本挑戰：選人、選關、結算；操作和對戰迴圈在 play.js（和練功場共用） */
import { ELN } from "./engine.js";
import { STAGES } from "./data/foes.js";
import { loadIntros, build, chantText, MEN, SLOTS, CFG, BASE, MIN_LV } from "./party.js";
import { preload } from "./view.js";
import { createPlay } from "./play.js";
import { createTalk } from "./talk.js";
import { loadLines, openLines } from "./lines.js";
import { prepare } from "./cutin.js";
import { loadGame } from "./load.js";
import { wear } from "./arms.js";
import { unlock, starChime } from "./sound.js";
import { jobIcon, jobName } from "../members-jobs.js";
import { memberStats } from "./growth.js";
import { createOnline } from "./online.js";
import { createLesson } from "./dragonlesson.js";
import { createTeach, artList, KIND, TEACH_FOES } from "./skilllesson.js";
import { openPadSet } from "./padset.js";
import { openGameSet } from "./gameset.js";
import { how as using, keyOf, onHow, sayKeys } from "./keyname.js";
import { DRAGONS, DRAGON_KEYS, PARTS, ROWS, SIG_HOW } from "./data/dragons.js";
import { loadPicks, pickOf, classOf, classIcon, openPicker, signIn, fromText, skillIcon, sigBox, roleOf } from "./class.js";
import { kitBar } from "./kitview.js";
import { rolesOf, roleTags } from "./role.js";

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const save = (() => { try { return JSON.parse(localStorage.getItem("battlePick")) || {}; } catch { return {}; } })();
const known = (n) => MEN.some((m) => m[0] === n);
let me = known(save.me) ? save.me : null, allies = (save.allies || []).filter((n) => known(n) && n !== save.me).slice(0, 3), stage = STAGES[save.stage] ? save.stage : "waves", mode = "me", role = new URLSearchParams(location.search).has("room") ? "net" : ["dragon", "net"].includes(save.role) ? save.role : "man", dkey = DRAGONS[save.dkey] ? save.dkey : "dk_fire", rivals = (save.rivals || []).filter(known).slice(0, 4), intros = new Map(), stats = new Map();
const statOf = (n) => stats.get(n) || BASE, unit = (n) => build(n, intros.get(n), statOf(n), pickOf(n));
const keep = () => localStorage.setItem("battlePick", JSON.stringify({ me, allies, stage, role, dkey, rivals }));
const isD = () => role === "dragon";

/* ---------- 選單 ---------- */
const spr = (code, cls) => { const i = el("i", "bt-spr"); wear(i, code, "walk", cls); i.setAttribute("aria-hidden", "true"); return i; };
function paintMen() {
  $("pickMe").setAttribute("aria-pressed", mode === "me"); $("pickAlly").setAttribute("aria-pressed", mode === "ally");
  $("pickTip").textContent = isD() ? `點四位對手，現在 ${rivals.length} 位。沒選滿的開打時隨機補上。` : mode === "me" ? "點一位當自己。" : `點隊友，最多 3 位，現在 ${allies.length} 位。隊友會自己打、自己放招。`;
  $("men").replaceChildren(...MEN.map(([n, code]) => {
    const isMe = !isD() && n === me, k = (isD() ? rivals : allies).indexOf(n), b = el("button", isMe ? "me" : k >= 0 ? "ally" : "", spr(code, classOf(n, intros.get(n)?.jobs).id), el("span", "", n), el("small", "", classOf(n, intros.get(n)?.jobs).n), roleTags(roleOf(n, intros.get(n)), 1)); b.type = "button"; b.dataset.n = n;
    if (isMe || k >= 0) b.append(el("em", "", isMe ? "自己" : isD() ? "對手" : "隊友")); b.setAttribute("aria-pressed", isMe || k >= 0);
    const q = el("button", "q", "?"); q.type = "button"; q.dataset.q = n; q.setAttribute("aria-label", `看${n}的四招`); q.title = "看四招"; return el("div", "bt-man", b, q);
  }));
}
function showArts(n) {
  const u = unit(n), c = classOf(n, intros.get(n)?.jobs), d = el("dialog", "bt-dlg"), x = el("button", "bt-x", "關閉"), h = el("h2", "", n); h.id = "artsT"; x.type = "button"; x.onclick = () => d.close(); d.setAttribute("aria-labelledby", "artsT");
  d.append(el("header", "", classIcon(c), el("div", "", h, el("p", "", "幻想職業：", el("b", "", c.n), `　${KIND[u.kind]}`), roleTags(rolesOf(u.arts))), x), sigBox(c.id), artList(u));
  d.onclick = (e) => { if (e.target === d) d.close(); }; d.addEventListener("close", () => d.remove()); document.body.append(d); d.showModal(); x.focus({ preventScroll: true });
}
function paintCard() {
  const box = $("card"); if (!me || isD()) { box.hidden = true; return; } box.hidden = false;
  const u = unit(me), s = u.stats, job = el("div", "", ...(u.job ? [jobIcon(u.job), ` ${jobName(u.job)}，`] : []), `${KIND[u.kind]}`);
  const rows = [["力量", s.str], ["智力", s.int], ["靈巧", s.dex], ["精神", s.mnd], ["耐力", s.vit], ["速度", s.spd]].map(([k, v]) => el("div", "", el("dt", "", k), el("dd", "", String(v))));
  const rest = SLOTS.filter((k) => u.arts[k].by === "class").length, c = classOf(me, intros.get(me)?.jobs), change = el("button", "cal-b", "轉職／換招式"); change.type = "button";
  const redo = () => { paintMen(); paintCard(); }, pickAt = (tab) => openPicker({ name: me, intro: intros.get(me), tab, onChange: redo });
  change.onclick = () => pickAt().addEventListener("close", () => $("card").querySelector(".bt-cls button")?.focus({ preventScroll: true }));
  const talks = el("button", "cal-b", "戰鬥對白"); talks.type = "button"; talks.onclick = () => openLines({ name: me, intro: intros.get(me), unit: unit(me), member: signIn() }).addEventListener("close", () => talks.focus({ preventScroll: true }));
  const cls = el("div", "bt-cls", classIcon(c), el("div", "", el("b", "", `幻想職業：${c.n}`), " ", roleTags(rolesOf(u.arts)), el("p", "", rest === 4 ? "四招都用這個職業的，也可以一招一招換，名稱自己取。" : rest ? `${rest} 招用這個職業的，其他是自己寫或套用的招式。` : "四招都是自己寫或套用的，職業決定普通攻擊的方式和專屬玩法。")), el("div", "bt-cls2", change, talks), kitBar({ name: me, intro: intros.get(me), onChange: redo, open: () => pickAt("sets").addEventListener("close", () => $("card").querySelector(".kit-set")?.focus({ preventScroll: true })) }));
  box.replaceChildren(el("div", "bt-who", el("b", "", me), job, el("div", "", `LV.${s.lv}　HP ${s.hp}　MP ${s.mp}`), el("dl", "", ...rows)), artList(u), sigBox(c.id), cls);
  $("myLv").textContent = `（${me} 是 LV.${s.lv}）`;
}
/* 關卡：上排是一般練習關，下排是八隻龍王 */
function paintStages() {
  const ICON = { waves: "goblin", cat: "cat", tree: "tree" };
  const cur = isD() ? dkey : stage, pick = Object.entries(STAGES).filter(([, s]) => !isD() || s.dragon).map(([k, s]) => { const i = el("i"), b = el("button", s.dragon ? "dk" : "", i, el("b", "", s.n), el("span", "", isD() ? `${ELN[DRAGONS[k].el] ? ELN[DRAGONS[k].el] + "屬性" : "無屬性"}。招牌技「${DRAGONS[k].dragon.title}」` : s.d)); if (s.dragon) i.style.backgroundImage = `url(battle/dk8/icon_${k.slice(3)}.webp)`; else if (ICON[k]) i.style.backgroundImage = `url(battle/foe/${ICON[k]}.webp)`; else { i.style.background = "url(battle/dummy.webp) center / contain no-repeat"; } b.type = "button"; b.dataset.s = k; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", k === cur); return b; });
  if (isD()) return $("stages").replaceChildren(...pick);
  $("stages").replaceChildren(...pick.filter((x) => !STAGES[x.dataset.s].dragon), el("h3", "bt-dkh", "八隻龍王"), ...pick.filter((x) => STAGES[x.dataset.s].dragon));
}
$("men").onclick = (e) => {
  const B = e.target.closest("button")?.dataset, n = B?.n; if (B?.q) return showArts(B.q); if (!n) return;
  if (isD()) { rivals = rivals.includes(n) ? rivals.filter((x) => x !== n) : [...rivals, n].slice(-4); rivalLv(); }
  else if (mode === "me") { me = n; allies = allies.filter((x) => x !== n); $("foeLv").value = statOf(n).lv; }
  else if (n !== me) { if (allies.includes(n)) allies = allies.filter((x) => x !== n); else allies = [...allies, n].slice(-3); }
  keep(); paintMen(); paintCard(); $("men").querySelector(`[data-n="${CSS.escape(n)}"]`)?.focus({ preventScroll: true });
};
$("pickMe").onclick = () => { mode = "me"; paintMen(); }; $("pickAlly").onclick = () => { mode = "ally"; paintMen(); };
$("stages").onclick = (e) => { const s = e.target.closest("button")?.dataset.s; if (s) { if (isD()) dkey = s; else stage = s; keep(); paintStages(); paintDragon(); $("stages").querySelector(`[data-s=${s}]`).focus({ preventScroll: true }); } };

/* 玩法：當勇者、當龍王（自己操作龍王，1 對 4） */
function paintRole() {
  for (const x of $("roles").children) x.setAttribute("aria-checked", x.dataset.r === role); const d = isD(), n = role === "net"; for (const [k, off] of [["boxNet", !n], ["boxMen", n], ["boxStage", n], ["go", n]]) $(k).hidden = off;
  if (n) { $("seg").hidden = $("drill").hidden = $("teach").hidden = true; online.open(); return; }
  $("seg").hidden = $("teach").hidden = d; $("drill").hidden = !d; $("go").textContent = d ? "開始對戰" : "開始練習"; $("h1").textContent = d ? "四位對手" : "誰要上場"; $("h2").textContent = d ? "選一隻龍王" : "挑戰什麼"; $("lvT").textContent = d ? "龍王等級" : "敵人等級"; $("myLv").hidden = d;
  const [p, q] = d ? ["boxStage", "boxMen"] : ["boxMen", "boxStage"]; $(p).after($(q)); paintMen(); paintCard(); paintStages(); paintDragon();
}
const rivalLv = () => { if (rivals.length) $("foeLv").value = Math.round(rivals.reduce((s, n) => s + statOf(n).lv, 0) / rivals.length); };
$("roles").onclick = (e) => { const r = e.target.closest("button")?.dataset.r; if (!r || r === role) return; role = r; if (isD()) rivalLv(); else if (me) $("foeLv").value = statOf(me).lv; keep(); paintRole(); $("roles").querySelector(`[data-r=${r}]`).focus({ preventScroll: true }); };
/* 這隻龍王的十招：動作圖、按鍵、說明、冷卻、哪個部位壞了會封住 */
const move = (code, k) => { const i = el("i", "dk-i"), s = DRAGONS[code].dragon.sig; i.style.cssText = `background-image:url(battle/dk8/${code.slice(3)}.webp);background-position:60% ${ROWS[k === "sig" ? (s === "stomp" ? "ripple" : s) : k] / 15 * 100}%`; i.setAttribute("aria-hidden", "true"); return i; };
function paintDragon() {
  const box = $("dkCard"); box.hidden = !isD(); if (box.hidden) return; const D = DRAGONS[dkey], C = CFG.dragon;
  box.replaceChildren(el("h3", "bt-dkh", `${D.n}　${ELN[D.el] ? ELN[D.el] + "屬性" : "無屬性"}`), el("ul", "dk-moves", ...DRAGON_KEYS.map(({ k, n, key, how }) => { const p = PARTS.find((x) => x[4] === k), sig = k === "sig"; return el("li", sig ? "sig" : "", move(dkey, k), el("div", "", el("b", "", sig ? `招牌技　${D.dragon.title}` : n), el("kbd", "", using() === "pad" ? keyOf(k) : key), el("small", "", sig ? "能量滿了才能放" : `冷卻 ${+(C.cd[k] * C.play.cd).toFixed(1)} 秒${p ? `，${p[1]}壞了就不能用` : ""}`), el("p", "", sayKeys(sig ? SIG_HOW[dkey] : how, 1)))); })));
}
$("dkKeys").replaceChildren(...[["W A S D／方向鍵", "移動", "出招時不能移動。"], ["滑鼠", "瞄準", "爪擊、龍息、衝撞朝滑鼠的方向打，蓄力時會跟著滑鼠轉，快打中前定住。其他招式移到誰附近就瞄準誰，地上會有黃圈；沒有人就瞄準那個位置。"], ...DRAGON_KEYS.map((x) => [x.k === "claw" ? "滑鼠左鍵 或 J" : x.k === "breath" ? "滑鼠右鍵 或 K" : x.key, x.n, x.how])].map(([k, n, t]) => { const h = el("th", "", el("kbd", "", k)); h.scope = "row"; return el("tr", "", h, el("td", "", el("b", "", n)), el("td", "", t)); }));

/* ---------- 對戰 ---------- */
const P = createPlay({ live: () => !$("stage").hidden && $("over").hidden, escape: () => ($("stage").hidden ? false : pause(line ? $("over").hidden : !P.paused)), tick: () => { paintTop(); talk.tick(); } }), { view, meter, hint } = P;
const talk = createTalk({ stage: $("stage"), view, live: () => !$("stage").hidden && $("over").hidden, release: P.release });
const SKIP = new URLSearchParams(location.search).get("test") === "";     // 測試程式用 ?test 直接開打；要測準備確認用 ?test=ready
let b = null, party = [], drill = false, line = null;
const lessons = { dragon: createLesson($("stage"), { onFight: () => { drill = false; begin(); } }), skill: createTeach($("stage"), { onEnd: () => leave() }) }, SCHOOL = { waves: [TEACH_FOES], map: "dojo" };
let lesson = lessons.dragon, teach = false;
/* 舞台蓋滿畫面時，頁面其他部分不能被點到或用 Tab 選到 */
const cover = (on) => { document.body.classList.toggle("bt-on", on); $("stage").hidden = !on; for (const x of document.body.children) if (x !== $("stage") && x.tagName !== "SCRIPT") x.inert = on; };
/* once：只播一次（勝利、戰敗）。使用者關掉音樂時只換曲、不播 */
const music = (src, once, dir = "snd/") => { if (typeof bgm === "undefined") return; bgm.loop = !once; if (bgm.src.endsWith("/" + src) && !bgm.ended) return; const p = !bgm.paused || bgm.ended && musicOn; bgm.src = "battle/" + dir + src; if (p) bgm.play().catch(() => {}); };
/* 小怪戰五首輪流；兩隻 BOSS 各一首，血剩 35% 換激戰曲 */
const TUNES = ["mz_b1", "mz_b2", "mz_b3", "mz_b4", "mz_b5"], BOSS = { cat: "mz_boss", tree: "mz_boss2" }; let tune = -1;
const theme = (S) => { const c = S.waves[0].find((x) => BOSS[x]); if (c) return BOSS[c]; tune = (tune < 0 ? Math.floor(Math.random() * TUNES.length) : tune + 1) % TUNES.length; return TUNES[tune]; };

async function start(practice) {
  teach = practice === "teach"; drill = teach || practice === true; lesson = teach ? lessons.skill : lessons.dragon;
  if (!me && !isD()) { mode = "me"; paintMen(); $("pickTip").textContent = "先點一位當自己，才能開始。"; $("men").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  unlock(); const go = $("go"); go.disabled = true;
  // 等級讀太久（2.5 秒）就用上次讀到的
  let team = teach ? [me, lesson.buddy(me)] : [me, ...allies];
  if (isD()) { const rest = MEN.map((m) => m[0]).filter((n) => !rivals.includes(n)); team = [...rivals]; while (team.length < 4) team.push(...rest.splice(Math.floor(Math.random() * rest.length), 1)); }
  const lead = team[0], S = teach ? SCHOOL : STAGES[isD() ? dkey : stage];
  const ok = await loadGame({ title: ["幻想友人帳", "幻想副本挑戰"], code: MEN.find((m) => m[0] === lead)[1], cls: classOf(lead, intros.get(lead)?.jobs)?.id, wait: ready(), stage: (p) => { party = team.map(unit); prepare(party, intros); return preload(party, S.waves, S.map, p); } });
  go.disabled = false; if (ok) begin(); else (teach ? $("teach") : go).focus({ preventScroll: true });
}
function begin(game) {
  line = game?.line || null; if (line) { drill = teach = false; } const D = line ? false : isD(), S = teach ? SCHOOL : STAGES[line ? [game.dk].flat()[0] : D ? dkey : stage], lv = line ? game.lv : Math.max(MIN_LV, Math.min(99, parseInt($("foeLv").value, 10) || MIN_LV)); if (!line) $("foeLv").value = lv; $("over").hidden = true; $("pause").textContent = line ? "選單" : "暫停"; $("fxSee").hidden = teach || D || !!line || stage !== "dummy"; for (const x of Object.values(lessons)) x.stop();
  cover(true); P.home();
  Object.assign(tally, { kills: 0, falls: 0, guards: 0, dodges: 0, parts: 0, grabs: 0 });
  b = P.fight({ net: line, ready: !drill && !SKIP, role, map: S.map, party, foeLv: lv, on(t, d) {
    talk.on(t, d);
    if (t === "kill") tally[d.u.man ? "falls" : "kills"]++; if (t === "guard" && d.perfect && d.u.man) tally.guards++; if (t === "dodge" && d.u.man) tally.dodges++; if (t === "wave" && d.of > 1) hint(`第 ${d.n} 波，共 ${d.of} 波`);
    if (t === "dragon") { if (d.k === "part") tally.parts++; if (d.k === "grab") tally.grabs++; } if (drill) lesson.on(t, d);
    if (t === "over") { music(d.r === (b.me.man || b.watch ? "win" : "lose") ? "mz_win.m4a" : "mz_lose.m4a", true); setTimeout(() => over(d), d.r === "win" && b.units.some((u) => u.boss) ? 2600 : 1300); }
  } });
  talk.bind(b, intros); if (line) line.start(); else if (!teach) b.start(S.waves); P.go(); if (drill) lesson.start(b); S.dragon ? music(`bgm_${S.map.slice(3)}.m4a`, false, "dk8/") : music(theme(S) + ".m4a");
}
/* 上方的 BOSS 血條和波數；其他的在 play.js */
function paintTop() {
  const L = b.units.filter((u) => u.foe?.dragon), bosses = L.length > 1 ? L : b.units.filter((u) => u.boss).slice(0, 1), box = $("boss"); box.hidden = !bosses.length; box.classList.toggle("two", bosses.length > 1); while (box.children.length < bosses.length) box.append(el("div", "", el("b"), el("i", "", el("i", "tr"), el("i")))); while (box.children.length > Math.max(1, bosses.length)) box.lastChild.remove();
  for (const [k, boss] of bosses.entries()) { const row = box.children[k]; row.classList.toggle("out", !boss.alive); put(row.firstChild, `${boss.name}${boss === b.me && !b.watch ? "（你）" : ""}　${ELN[boss.el] || ""}　LV.${b.foeLv}`); const [tr, hp] = row.lastChild.children, p = boss.hp / boss.mh; hp.style.transform = `scaleX(${p})`; tr.style.transform = `scaleX(${boss.hpT ?? p})`; if (p < .35 && boss.alive && !b.over && !boss.foe.dragon) music("mz_rage.m4a"); }
  lesson.tick(); put($("info"), !b.watch && !line && !isD() && !teach && stage === "dummy" ? dps() : `${b.waves?.length > 1 ? `第 ${b.wave}/${b.waves.length} 波　` : ""}${clock(b.time)}`);
}
const put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
/* 木樁：最近 10 秒的每秒傷害 */
function dps() { const L = (b.log ||= []), me2 = b.dealt; if (!L.length || b.time - L.at(-1)[0] > .5) L.push([b.time, me2]); while (L.length > 2 && b.time - L[0][0] > 10) L.shift(); const s = b.time - L[0][0]; return `累計傷害 ${me2}　每秒 ${s > 1 ? Math.round((me2 - L[0][1]) / s) : 0}`; }

function show(title, text, first) { $("over").className = "bt-over"; $("overK").replaceChildren(); $("overT").textContent = title; $("overP").textContent = text; $("ov1").textContent = first; $("ov2").hidden = first !== "繼續"; $("over").hidden = false; $("ov1").focus(); }
const table = () => $("overS").replaceChildren(...(b.me.sig ? [sigBox(b.me.sig)] : []), meter.table());
/* 結算（小英雄迷宮的樣子）：大字、1～3 顆星、上場的人、紀錄、統計表 */
const tally = {};
const cell = (icon, n, v) => { const i = el("span", "", icon); i.setAttribute("aria-hidden", "true"); return el("div", "", i, el("small", "", n), el("b", "", String(v))); };
function over({ r, time }) {
  if (!b?.over || b.over !== r) return;
  const D = !b.me.man && !b.watch, win = (r === "win") !== D, stars = !win ? 1 : D ? (b.me.hp > b.me.mh / 2 ? 3 : 2) : tally.falls ? 2 : 3, men = b.units.filter((u) => u.man), lords = b.units.filter((u) => u.foe?.dragon), merit = meter.merits(), xpSay = line && online.hosted ? "這場是會長主持，回房間看經驗值。" : "這是練習關，不給經驗值。";
  show(win ? "✦ VICTORY ✦" : "✦ DEFEAT ✦", D ? (win ? `${lords.length > 1 ? lords.map((u) => u.name).join("和") : b.me.name}把${men.length}位友人都打倒了！${xpSay}` : "龍王倒下了。先處理治療，血掉得快時飛上天躲一下。龍王等級也可以調高。") : win ? `「${STAGES[b.map]?.n || STAGES[stage].n}」過關！${xpSay}` : "全員倒下了。紅色範圍填滿前離開，或按翻滾躲過去。" + (line && online.hosted ? xpSay : "敵人等級也可以調低。"), line ? "回房間" : "再打一次"); $("ov3").hidden = !!line; $("over").classList.add("res", win ? "win" : "lose");
  $("overK").replaceChildren(...[0, 1, 2].map((i) => { const x = el("i", i < stars ? "on" : "", "★"); x.style.animationDelay = `${.3 + i * .35}s`; if (i < stars) setTimeout(() => { if (b?.over === r && !$("over").hidden) starChime(i, i === stars - 1); }, 300 + i * 350); return x; })); $("overK").setAttribute("aria-label", `${stars} 顆星，滿分 3 顆`);
  $("overS").replaceChildren(el("div", "res-men", ...men.map((u) => { const i = el("i"), t = merit.get(u); wear(i, u.code, win !== D ? "win" : "hit", u.sig); return el("div", u.alive ? "" : "out", i, el("b", "", u.name), el("small", "", `LV.${u.d.lv ?? statOf(u.name).lv}`), ...(t ? [el("em", "", t)] : [])); })),
    el("div", "res-rec", cell("⏱", "用時", clock(time)), ...(D ? [cell("⚔️", "打倒對手", tally.falls), cell("🐾", "抓到人", tally.grabs), cell("💥", "被打壞的部位", tally.parts), cell("❤️", "剩下 HP", `${Math.round(b.me.hp / b.me.mh * 100)}%`)] : [cell("👾", "打倒敵人", tally.kills), cell("🛡️", "完美防禦", tally.guards), cell("💨", "完美閃避", tally.dodges), cell("💫", "倒下次數", tally.falls)])), meter.table());
}
function pause(v) {
  if (line && b && !b.over) { if (v) { P.release(); table(); show("選單", "連線對戰不會暫停。", "繼續"); $("ov2").hidden = true; $("ov3").hidden = false; $("ov3").textContent = "離開這一場"; } else $("over").hidden = true; return; }
  if (!b || b.over || !$("over").hidden && !P.paused) return; P.pause(v); if (v) { table(); show("暫停", "", "繼續"); } else $("over").hidden = true; }
function leave() { if (line) { line = null; online.quit(); } $("ov3").textContent = "回選單"; $("ov3").hidden = false; for (const x of Object.values(lessons)) x.stop(); P.stop(); talk.clear(); view.clear(); b = null; cover(false); music("mz_b1.m4a"); $(teach ? "teach" : "go").focus({ preventScroll: true }); }
/* 技能教學：先列出現在裝的四招給玩家確認，也可以先換招式 */
function askTeach() {
  if (!me) return start();
  lessons.skill.ask({ unit: unit(me), onStart: () => start("teach"), onLater: () => $("teach").focus({ preventScroll: true }), onChange: () => openPicker({ name: me, intro: intros.get(me), onChange: () => { paintMen(); paintCard(); } }).addEventListener("close", askTeach) });
}
$("gameSet").onclick = () => openGameSet(() => $("gameSet").focus({ preventScroll: true })); $("teach").onclick = askTeach; $("padSet").onclick = $("ovPad").onclick = () => openPadSet(isD() || b?.me.foe ? "dragon" : "man"); onHow(paintDragon); $("go").onclick = () => start(); $("drill").onclick = () => start(true); $("toHow").onclick = () => { $("how").scrollIntoView({ behavior: calm ? "auto" : "smooth" }); $("how").focus({ preventScroll: true }); }; $("pause").onclick = () => pause(true); $("ov1").onclick = () => (line ? (b.over ? leave() : pause(false)) : P.paused ? pause(false) : begin()); $("ov2").onclick = () => begin(); $("ov3").onclick = leave;

addEventListener("blur", () => { if (!$("stage").hidden && !line) pause(true); });
document.addEventListener("visibilitychange", () => { if (document.hidden && !$("stage").hidden && !line) pause(true); });

/* ---------- 開場 ---------- */
/* 固定在畫面上的標籤列、貓小胖、音樂鈕：量出大小，把位置讓出來 */
function gutter() { const s = document.documentElement.style, nav = document.querySelector(".nav"); s.setProperty("--navh", nav.offsetHeight + "px");
  const W = innerWidth, side = Math.max(0, ...[...document.querySelectorAll(".audio-btn,.vol-wrap,.fatcat")].map((e) => { const r = e.getBoundingClientRect(); return r.width ? Math.min(r.right, W - r.left) : 0; })); s.setProperty("--side", W >= 1100 ? Math.ceil(side + 8) + "px" : "0px"); }
gutter(); addEventListener("resize", gutter); document.fonts?.ready.then(gutter); addEventListener("load", () => setTimeout(gutter, 300));
/* 連線對戰：房間在 online.js，畫面和單機共用 */
const online = createOnline({ box: $("boxNet"), names: MEN.map((m) => m[0]), unit, lvOf: (n) => statOf(n).lv, talk, hint, swap: () => P.swap(), ready,
  face: (n) => spr(MEN.find((m) => m[0] === n)[1], classOf(n, intros.get(n)?.jobs).id), jobOf: (n) => { const c = classOf(n, intros.get(n)?.jobs); return { n: c.n, icon: () => classIcon(c), roles: roleOf(n, intros.get(n)) }; }, dragon: (k) => { const i = el("i", "on-dk"); i.style.backgroundImage = `url(battle/dk8/icon_${k.slice(3)}.webp)`; i.setAttribute("aria-hidden", "true"); return i; },
  async play(game, net) { unlock(); const dks = [game.dk].flat(), S = STAGES[dks[0]], u = game.party[0]; const ok = await loadGame({ title: ["幻想友人帳", "連線對戰"], code: u.code, cls: u.cls, wait: loadLines(), stage: (p) => { party = game.party; prepare(party, intros); return preload(party, [dks], S.map, p); } }); if (ok) begin({ ...game, line: net }); return ok; }, close: () => { if (!$("stage").hidden) leave(); } });
paintRole();
loadIntros().then((m) => { intros = m; paintMen(); paintCard(); online.paint(); }); loadPicks().then(() => { paintMen(); paintCard(); online.paint(); });
/* 每次開打前重讀：等級、會員最新的對白 */
function ready() { return Promise.all([readStats(), loadLines()]); }
async function readStats() { const m = await memberStats(); if (m) { stats = m; paintCard(); } }
document.addEventListener("yjc-growth", readStats);      // 切換技能組時配點也換了
readStats().then(() => { if (isD()) rivalLv(); else if (me) $("foeLv").value = statOf(me).lv; });
