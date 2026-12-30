/* 練功場：一位會員對六個木樁。三個打傷害（BOSS、玩家、小怪），三個會一直扣 HP，用來測治療
   ‧ 木樁的種類、位置在 data/foes.js（post_…、POSTS），失血和修復的規則在 engine.js 的 addPost
   ‧ 由 members-dojo.js 用 iframe 打開；音樂由外面那頁換，這裡只有音效
   ‧ 操作、對戰迴圈、血條、統計面板在 play.js，和幻想副本挑戰共用 */
import { openPadSet } from "./padset.js";
import { openGameSet } from "./gameset.js";
import { POSTS, FOES } from "./data/foes.js";
import { loadIntros, build, MEN, CFG, BASE } from "./party.js";
import { preload } from "./view.js";
import { createPlay } from "./play.js";
import { prepare } from "./cutin.js";
import { loadGame } from "./load.js";
import { memberStats } from "./growth.js";
import { loadPicks, pickOf, sigBox, openPicker } from "./class.js";
import { createTeach, TEACH_FOES } from "./skilllesson.js";

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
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
const P = createPlay({ live: () => $("help").hidden && $("load").hidden && !document.querySelector("dialog[open]"), escape: () => ($("help").hidden ? close() : help(false)), start: () => help(true), keep: (e) => e.target.closest("input, select") || e.code === "Space" && e.target.closest("button"), tick: () => teach.tick() }), { view, meter, hint } = P;
let b = null, unit = null, intros = new Map(), stats = null;
const teach = createTeach($("stage"), { onEnd: () => free() }), make = (n) => build(n, intros.get(n), stats?.get(n) || BASE, pickOf(n));
const heals = (u) => ["active1", "active2", "burst"].some((s) => JSON.stringify(u.arts[s].ops).match(/\["(H|S|R)",|"regen"|"lif"/));

async function begin() {
  const late = (p, ms, other) => Promise.race([p, new Promise((r) => setTimeout(r, ms, other))]);
  const info = Promise.all([late(loadIntros(), 4000, new Map()), late(memberStats(), 4000, null), late(loadPicks(), 4000)]);
  const ok = await loadGame({ title: ["幻想友人帳", "練功場・木樁練習"], code: MEN.find((m) => m[0] === name)[1], cls: pickOf(name).cls, host: $("stage"), back: "返回", stage: async (p) => {
    [intros, stats] = await info; unit = make(name); prepare([unit], intros);
    await preload([unit], [], "dojo", p, POSTS.map(([c]) => `dojo/${c}.webp`));
  } });
  if (!ok) return $("exit").click();
  free(); $("load").hidden = true;
  if (!localStorage.getItem("dojoSeen")) { localStorage.setItem("dojoSeen", "1"); askTeach(() => help(true)); }
}
/* 自由練習：六個木樁 */
function free() {
  teach.stop(); scene(false);
  b = P.fight({ map: "dojo", party: [unit], foeLv: unit.stats.lv });
  Object.assign(b.me, { x: b.W / 2, y: 405 });
  POSTS.forEach(([c, x, y]) => b.addPost(c, x, y, hp));
  $("noHeal").hidden = heals(unit); $("sig").replaceChildren(sigBox(unit.cls)); P.go();
}
/* 技能教學：先讓玩家看現在裝的四招，確認了才開始；內容照這四招產生（skilllesson.js） */
const scene = (on) => { $("teach").textContent = on ? "結束教學" : "技能教學"; $("hpForm").hidden = on; };
function askTeach(onLater = back) { P.release(); teach.ask({ unit, onStart: () => lesson().catch(oops), onLater, onChange: () => openPicker({ name, intro: intros.get(name) }).addEventListener("close", async () => { try { stats = await memberStats() || stats; unit = make(name); await load([unit]); free(); askTeach(); } catch (e) { oops(e); } }) }); }
async function load(party, foes = []) { $("load").textContent = "準備中…"; $("load").hidden = false; prepare(party, intros); await preload(party, foes, "dojo"); $("load").hidden = true; }
async function lesson() {
  const party = [unit, make(teach.buddy(name))]; await load(party, [TEACH_FOES]); help(false); scene(true);
  b = P.fight({ map: "dojo", party, foeLv: unit.stats.lv, on: teach.on }); teach.start(b); P.go();
}
const oops = (e) => { console.error(e); $("load").hidden = false; $("load").textContent = "打不開練功場，請重新整理再試一次。"; };
/* ---------- 視窗上的按鈕 ---------- */
const back = () => (document.activeElement?.blur(), window.focus());   // 按完按鈕，鍵盤回到遊戲
function help(v) { $("help").hidden = !v; $("how").setAttribute("aria-expanded", v); if (v) $("helpX").focus(); else back(); }
function close() { outer ? outer.close() : location.assign("members.html#member=" + encodeURIComponent(name)); }
const music = (flip) => { $("bgm").textContent = outer.music(flip) ? "音樂：開" : "音樂：關"; };
$("hpForm").onsubmit = (e) => { e.preventDefault(); setHp($("hp").value); hint(`木樁 HP 改成 ${hp}`); back(); };
$("hp").onchange = () => { $("hp").value = whole($("hp").value); };
$("how").onclick = () => help($("help").hidden); $("helpX").onclick = () => help(false);
$("padSet").onclick = () => openPadSet(); $("gameSet").onclick = () => openGameSet(); $("teach").onclick = () => (teach.live ? (free(), back()) : askTeach()); $("exit").onclick = close; $("snd").onclick = back;
$("zero").onclick = () => { meter.zero(); back(); };
if (outer) { $("bgm").hidden = false; music(false); $("bgm").onclick = () => { music(true); back(); }; }

document.addEventListener("visibilitychange", P.release);
setHp(hp);
begin().catch(oops);
