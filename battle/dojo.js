/* 練功場：一位會員對六個木樁。三個打傷害（BOSS、玩家、小怪），三個會一直扣 HP，用來測治療
   ‧ 木樁的種類、位置在 data/foes.js（post_…、POSTS），失血和修復的規則在 engine.js 的 addPost
   ‧ 由 members-dojo.js 用 iframe 打開；音樂由外面那頁換，這裡只有音效 */
import { createBattle } from "./engine.js";
import { POSTS, FOES } from "./data/foes.js";
import { loadIntros, build, MEN, CFG, BASE } from "./party.js";
import { createView, preload } from "./view.js";
import { prepare } from "./cutin.js";
import { loadGame } from "./load.js";
import { bindMouse } from "./mouse.js";
import { unlock, setSound, soundOn, play } from "./sound.js";
import { memberStats } from "./growth.js";
import { loadPicks, pickOf, skillIcon, sigBox } from "./class.js";

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const asked = new URLSearchParams(location.search), who = asked.get("m"), name = MEN.some((m) => m[0] === who) ? who : MEN[0][0];
const LEAST = 10, MOST = 999, whole = (v) => Math.max(LEAST, Math.min(MOST, Math.round(+v) || 100));
const outer = parent !== window && parent.dojoHost;               // 會員圖鑑那一頁：{ close, music }

/* ---------- 木樁 HP ---------- */
let hp = whole(localStorage.getItem("dojoHp") || 100);
function setHp(v) {
  hp = whole(v); $("hp").value = hp; localStorage.setItem("dojoHp", hp);
  b?.units.forEach((u) => u.post && b.refill(u, hp)); paintTips();
}
function paintTips() {
  const drains = POSTS.map(([c]) => FOES[c]).filter((f) => f.drain).map((f) => `${f.n.slice(0, 2)} ${Math.max(1, Math.round(hp * f.drain))}`);
  $("tips").replaceChildren(...[`每秒扣 HP：${drains.join("、")}。`, `HP 剩 1 會進入修復，無敵 ${CFG.mend} 秒後補滿。`, "玩家木樁的防禦和迴避跟你一樣。BOSS 木樁被控場的時間比較短。"].map((t) => el("li", "", t)));
}

/* ---------- 對戰 ---------- */
const view = createView($("cv")), hud = {}, input = { keys: new Set(), joy: { x: 0, y: 0 }, atk: 0, guard: 0, hold: null };
let b = null, last = 0, hintT = 0, want = null, log = [], from = [0, 0, 0];
const hint = (t) => { $("hint").textContent = t; $("hint").classList.add("on"); clearTimeout(hintT); hintT = setTimeout(() => $("hint").classList.remove("on"), 1300); };
const release = () => { input.keys.clear(); input.atk = input.guard = 0; input.hold = null; input.joy = { x: 0, y: 0 }; };
const heals = (u) => ["active1", "active2", "burst"].some((s) => JSON.stringify(u.arts[s].ops).match(/\["(H|S|R)",|"regen"|"lif"/));

async function begin() {
  const late = (p, ms, other) => Promise.race([p, new Promise((r) => setTimeout(r, ms, other))]);
  const info = Promise.all([late(loadIntros(), 4000, new Map()), late(memberStats(), 4000, null), late(loadPicks(), 4000)]); let unit;
  const ok = await loadGame({ title: ["幻想友人帳", "練功場・木樁練習"], code: MEN.find((m) => m[0] === name)[1], host: stage, back: "返回", stage: async (p) => {
    const [intros, stats] = await info; unit = build(name, intros.get(name), stats?.get(name) || BASE, pickOf(name)); prepare([unit], intros);
    await preload([unit], [], "dojo", p, POSTS.map(([c]) => `dojo/${c}.webp`));
  } });
  if (!ok) return $("exit").click();
  b = createBattle({ map: "dojo", party: [unit], foeLv: unit.stats.lv, on: (t, d) => { view.on(t, d); if (t === "hint" && d.u === b?.me) hint(d.text); } });
  Object.assign(b.me, { x: b.W / 2, y: 405 });
  POSTS.forEach(([c, x, y]) => b.addPost(c, x, y, hp));
  view.bind(b); $("noHeal").hidden = heals(unit); $("sig").replaceChildren(sigBox(unit.cls)); paintHud(); view.resize(); $("load").hidden = true; play("enter");
  if (!localStorage.getItem("dojoSeen")) { localStorage.setItem("dojoSeen", "1"); help(true); }
  if (asked.has("test")) window.__battle = Object.assign(b, { view });
  last = performance.now(); requestAnimationFrame(loop);
}
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now;
  const step = dt * view.pace(dt), K = input.keys, x = K.has("r") - K.has("l") + input.joy.x, y = K.has("d") - K.has("u") + input.joy.y;
  Object.assign(b.input, { x, y, guard: input.guard > 0, atk: input.atk > 0, hold: input.hold });
  // 按早一點也算數：動作忙的時候先記住 0.25 秒
  if (want && (b.press[want.k]() || (want.t -= dt) <= 0)) want = null;
  if (!view.pause(dt)) for (let left = step; left > 0; left -= 1 / 60) b.step(Math.min(left, 1 / 60));
  view.draw(step); tick();
}
const ART = ["active1", "active2", "burst"];
const press = (k) => { if (ART.includes(k)) input.hold = k; if (!b || !(k in b.press) || b.press[k]()) return; if (!ART.includes(k)) want = { k, t: .25 }; else if (b.me.act || b.me.hurt > .1) want = { k, t: .4 }; };

function paintHud() {
  const m = b.me, bar = (cls) => el("i", cls, el("i")), num = el("span"), mp = bar("mp"), en = bar("en");
  $("team").replaceChildren(el("div", "bt-p", el("b", "", m.name), num, mp, en));
  Object.assign(hud, { num, mp: mp.firstChild, en });
  for (const k of ART) { const x = $("keys").querySelector(`[data-k=${k}]`); x.querySelector("b").textContent = m.arts[k].n; x.prepend(skillIcon(m.arts[k])); hud[k] = { x, s: x.querySelector("small"), i: x.querySelector("i:last-child") }; }
}
function tick() {
  const m = b.me;
  put(hud.num, `MP ${Math.floor(m.mp)}/${m.mm}`); hud.mp.style.transform = `scaleX(${m.mp / m.mm})`; hud.en.firstChild.style.transform = `scaleX(${Math.max(0, m.en / CFG.energyMax)})`; hud.en.classList.toggle("full", m.en >= CFG.energyMax);
  for (const k of ["active1", "active2"]) { const A = m.arts[k], cd = Math.max(0, m.cd[k] || 0); hud[k].i.style.transform = `scaleY(${cd ? Math.min(1, cd / Math.max(.1, A.cd * m.d.cdr)) : 0})`; put(hud[k].s, A.p ? "自動" : cd > 0 ? Math.ceil(cd) + " 秒" : `MP ${A.mp}`); hud[k].x.classList.toggle("lack", !A.p && m.mp < A.mp); }
  const full = m.en >= CFG.energyMax; hud.burst.i.style.transform = `scaleY(${1 - Math.max(0, m.en) / CFG.energyMax})`; put(hud.burst.s, full ? "可以放了" : `${Math.max(0, Math.floor(m.en * 10))}%`); hud.burst.x.classList.toggle("full", full);
  /* 每秒：最近 10 秒的平均 */
  if (!log.length || b.time - log.at(-1)[0] > .5) log.push([b.time, b.dealt, b.healed]);
  while (log.length > 2 && b.time - log[0][0] > 10) log.shift();
  const s = b.time - log[0][0], per = (v, i) => String(s > 1 ? Math.round((v - log[0][i]) / s) : 0);
  put($("dmg"), String(b.dealt - from[1])); put($("dps"), per(b.dealt, 1)); put($("cure"), String(Math.round(b.healed - from[2]))); put($("hps"), per(b.healed, 2));
}

/* ---------- 視窗上的按鈕 ---------- */
const back = () => (document.activeElement?.blur(), window.focus());   // 按完按鈕，鍵盤回到遊戲
function help(v) { $("help").hidden = !v; $("how").setAttribute("aria-expanded", v); if (v) $("helpX").focus(); else back(); }
function close() { outer ? outer.close() : location.assign("members.html#member=" + encodeURIComponent(name)); }
const music = (flip) => { $("bgm").textContent = outer.music(flip) ? "音樂：開" : "音樂：關"; };
const sound = () => { $("snd").textContent = soundOn() ? "音效：開" : "音效：關"; };
$("hpForm").onsubmit = (e) => { e.preventDefault(); setHp($("hp").value); hint(`木樁 HP 改成 ${hp}`); back(); };
$("hp").onchange = () => { $("hp").value = whole($("hp").value); };
$("how").onclick = () => help($("help").hidden); $("helpX").onclick = () => help(false);
$("exit").onclick = close; $("snd").onclick = () => { unlock(); setSound(!soundOn()); sound(); back(); };
$("zero").onclick = () => { from = [0, b.dealt, b.healed]; log = []; back(); };
if (outer) { $("bgm").hidden = false; music(false); $("bgm").onclick = () => { music(true); back(); }; }

/* ---------- 操作（按鍵和副本挑戰相同） ---------- */
const MOVE = { KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r" };
const ACT = { KeyJ: "atk", Space: "jump", ShiftLeft: "roll", ShiftRight: "roll", KeyL: "roll", KeyK: "guard", Digit1: "active1", KeyU: "active1", Numpad1: "active1", Digit2: "active2", KeyI: "active2", Numpad2: "active2", Digit3: "burst", KeyO: "burst", Numpad3: "burst" };
addEventListener("keydown", (e) => {
  if (e.code === "Escape") { e.preventDefault(); return $("help").hidden ? close() : help(false); }
  if (!$("help").hidden || e.target.closest("input") || e.ctrlKey || e.metaKey || e.altKey || e.code === "Space" && e.target.closest("button")) return;
  const m = MOVE[e.code], a = ACT[e.code]; if (!m && !a) return; e.preventDefault(); unlock(); $("stage").classList.remove("touch"); if (e.repeat) return;
  if (m) input.keys.add(m); else if (a === "guard") input.guard = 1; else { if (a === "atk") input.atk = 1; press(a); }
});
addEventListener("keyup", (e) => { const m = MOVE[e.code], a = ACT[e.code]; if (m) input.keys.delete(m); if (a === "guard") input.guard = 0; if (a === "atk") input.atk = 0; if (a === input.hold) input.hold = null; });
addEventListener("blur", release); document.addEventListener("visibilitychange", release);
addEventListener("resize", () => { view.resize(); home(); });

const joy = $("joy"), knob = joy.firstElementChild, stage = $("stage"); let joyId = null, jx = 0, jy = 0;
function home() { joy.style.left = "92px"; joy.style.top = `${stage.clientHeight - 100}px`; knob.style.transform = ""; joy.classList.remove("on"); }
$("cv").addEventListener("pointerdown", (e) => {
  e.preventDefault(); unlock(); back();
  if (e.pointerType === "mouse") return;
  stage.classList.add("touch"); if (joyId !== null || e.clientX > innerWidth * .6) return;
  joyId = e.pointerId; $("cv").setPointerCapture(joyId); jx = e.clientX; jy = e.clientY; joy.style.left = jx + "px"; joy.style.top = jy - stage.offsetTop + "px"; joy.classList.add("on");
});
$("cv").addEventListener("pointermove", (e) => { if (e.pointerId !== joyId) return; let x = e.clientX - jx, y = e.clientY - jy; const d = Math.hypot(x, y), k = Math.min(1, d / 46); if (d) { x /= d; y /= d; } input.joy = d < 8 ? { x: 0, y: 0 } : { x: x * k, y: y * k }; knob.style.transform = `translate(${x * k * 42}px,${y * k * 42}px)`; });
const lift = (e) => { if (e.pointerId === joyId) { joyId = null; input.joy = { x: 0, y: 0 }; home(); } };
$("cv").addEventListener("pointercancel", lift); addEventListener("pointerup", lift);
bindMouse($("cv"), input, press);
stage.addEventListener("contextmenu", (e) => e.preventDefault());
$("keys").addEventListener("pointerdown", (e) => { const x = e.target.closest("button"), k = x?.dataset.k; if (!k) return; e.preventDefault(); unlock(); if (e.pointerType !== "mouse") stage.classList.add("touch"); x.setPointerCapture(e.pointerId); x.classList.add("down"); if (k === "guard") input.guard = 1; else { if (k === "atk") input.atk = 1; press(k); } });
for (const t of ["pointerup", "pointercancel"]) $("keys").addEventListener(t, (e) => { const x = e.target.closest("button"); if (!x) return; x.classList.remove("down"); if (x.dataset.k === "guard") input.guard = 0; if (x.dataset.k === "atk") input.atk = 0; if (x.dataset.k === input.hold) input.hold = null; });
// 用鍵盤 Tab 選到按鈕再按 Enter 也能放招
$("keys").addEventListener("click", (e) => { const k = e.target.closest("button")?.dataset.k; if (k && e.detail === 0 && k !== "guard") { press(k); input.hold = null; } });
if (matchMedia("(pointer: coarse)").matches) stage.classList.add("touch");

home(); sound(); setHp(hp);
begin().catch((e) => { console.error(e); $("load").textContent = "打不開練功場，請重新整理再試一次。"; });
/* 按按鈕的聲音（迷宮的「選擇中」）；攻擊和招式鍵有自己的聲音 */
document.addEventListener("pointerdown", (e) => { const x = e.target.closest?.("button"); if (x && !x.closest("#keys")) play("sel"); }, true);
