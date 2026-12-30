/* 對戰的共用外殼：操作（鍵盤、滑鼠、搖桿、按鈕）、對戰迴圈、隊伍血條、技能按鈕、統計面板、看招式特效。
   幻想副本挑戰（app.js）和練功場（dojo.js）都用這一份，改這裡兩邊一起變；兩頁各自只留自己的選單、關卡或木樁。
   頁面要有 #stage #cv #fsfx #team #keys #joy #hint #fxSee #snd。
     const P = createPlay({ live, escape, keep, tick });
       start()：手把的選單鍵（沒給就跟 Esc 一樣）
       live()：現在能不能操作；escape()：按 Esc；keep(e)：這個按鍵留給網頁（例如正在打字）；tick(b)：每格更新頁面自己的數字
     P.fight(設定)：開打，設定同 createBattle，on 會先交給畫面；P.go(b)：木樁或敵人放好後開始跑
     P.fight({ net })：連線對戰，net 由 online.js 給：make(on) 建立對戰、send(操作)、press(按鍵)、advance(秒) 照收到的格子往前走
     P.fight({ ready: true })：開打前先準備確認、倒數 5 秒（ready.js）；連線一定會有，規則在 sync.js
     P.swap()：b.me 換人以後重畫按鈕和血條
     P.input、P.release()、P.hint(字)、P.pause(true)、P.stop()、P.home()、P.meter、P.view */
import { createBattle } from "./engine.js";
import { CFG } from "./config.js";
import { createView } from "./view.js";
import { foeFile } from "./dragondraw.js";
import { createGate } from "./ready.js";
import { createReadyBox } from "./readybox.js";
import { createSeatBox } from "./seatbox.js";
import { createMeter } from "./meter.js";
import { bindMouse } from "./mouse.js";
import { bindWheel } from "./wheel.js";
import { unlock, setSound, soundOn, play } from "./sound.js";
import { skillIcon } from "./class.js";
import { createPad, runner, tag } from "./pad.js";
import { createTap } from "./tap.js";
import { createSteer } from "./castaim.js";
import { GS, setButton } from "./gameset.js";
import { how, onHow } from "./keyname.js";
import { SKILL, BURST } from "./data/fx.js";
import { DRAGON_KEYS, ROWS } from "./data/dragons.js";

const $ = (id) => document.getElementById(id), el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, shiver = (x) => calm || x.animate([0, 3, -3, 2, 0].map((v) => ({ transform: `translateX(${v}px)` })), 220);
const ART = ["active1", "active2", "burst"];
const MOVE = { KeyW: "u", ArrowUp: "u", KeyS: "d", ArrowDown: "d", KeyA: "l", ArrowLeft: "l", KeyD: "r", ArrowRight: "r" };
const ACT = { KeyJ: "atk", Space: "jump", ShiftLeft: "roll", ShiftRight: "roll", KeyL: "roll", KeyF: "rescue", KeyX: "sit", KeyK: "guard", Digit1: "active1", KeyU: "active1", Numpad1: "active1", Digit2: "active2", KeyI: "active2", Numpad2: "active2", Digit3: "burst", KeyO: "burst", Numpad3: "burst", Digit4: "fast", Numpad4: "fast", Digit5: "shell", Numpad5: "shell" };      // 4、5 只有頁面給了額外指令（b.kit）才有作用
/* 操作龍王時的鍵盤；左鍵和右鍵按住會連續出招（dragon.js 的 drive） */
const DACT = { KeyJ: "claw", KeyK: "breath", KeyQ: "tail", KeyE: "ripple", KeyR: "roar", Digit1: "homing", Numpad1: "homing", KeyU: "homing", Digit2: "grab", Numpad2: "grab", KeyI: "grab", Digit3: "sig", Numpad3: "sig", KeyO: "sig", ShiftLeft: "dash", ShiftRight: "dash", KeyL: "dash", Space: "flight" }, HOLD = { claw: "atk", breath: "guard" };
/* 畫面上的按鈕：代號、樣式、字、快捷鍵 */
const KEYS = [["atk", "k-atk", "攻擊", "左鍵"], ["active1", "k-s", "", "1"], ["active2", "k-s", "", "2"], ["burst", "k-b", "", "3"], ["jump", "k-m", "跳", "空白"], ["roll", "k-m", "翻滾", "Shift"], ["guard", "k-m", "防禦", "右鍵"], ["rescue", "k-r", "急救", "F"], ["sit", "k-t", "坐下", "X"], ["run", "k-t k-run", "奔跑", "方向鍵 ×2"]];      // run 只是說明，不能按；右下角就看得到怎麼跑（使用者 2026-12-29）

export function createPlay({ live, escape, start = escape, keep = () => false, tick: extra = () => {} }) {
  const stage = $("stage"), cv = $("cv"), keys = $("keys"), joy = $("joy"), knob = joy.firstElementChild, see = $("fxSee");
  const manKeys = () => keys.replaceChildren(...KEYS.map(([k, cls, n, key]) => { const x = el("button", cls, el("b", "", n)); x.type = "button"; x.dataset.k = k; if (!n) x.append(el("small")); x.append(el("kbd", "", key)); if (!n) x.append(el("i")); if (k === "roll") x.append(el("em", "", `無敵 ${CFG.rollSafe.toFixed(1)} 秒`)); if (k === "run") x.disabled = true; return x; }));
  /* 龍王的按鈕：圖示直接用這隻龍動作表上的那個動作 */
  const dragonKeys = (u) => keys.replaceChildren(...DRAGON_KEYS.map(({ k, n, key, row }) => { const sig = k === "sig", r = ROWS[row || ({ stomp: "ripple" })[u.foe.dragon.sig] || u.foe.dragon.sig], i = el("i", "dk-i"), x = el("button", sig ? "k-b" : "k-d", i, el("b", "", sig ? u.foe.dragon.title : n), el("small"), el("kbd", "", key), el("i")); i.style.cssText = `background-image:url(battle/${foeFile(u.code)});background-position:${3 / 5 * 100}% ${r / 15 * 100}%`; x.type = "button"; x.dataset.k = k; return x; }));
  manKeys();
  const view = createView(cv), meter = createMeter(stage), hud = {}, input = { keys: new Set(), joy: { x: 0, y: 0 }, pad: { x: 0, y: 0 }, atk: 0, guard: 0, hold: null };
  let kit = null, b = null, net = null, dragon = false, mouse = null, raf = 0, last = 0, paused = false, hintT = 0, want = null, joyId = null, jx = 0, jy = 0, lock = null, point = null, using = false;   // using：正在用滑鼠瞄準（按 J、U、I、O、T 或拿手把就換回自動瞄準）
  const pushed = runner(), tap = createTap(), cast = createSteer();
  /* 開戰前的準備確認：按下後送出；連線時房主還沒開始收按鍵就會漏掉，所以沒收到之前每秒再送一次 */
  let gate = null, said = 0; const held0 = () => !!gate && gate.ph !== "go", sure = () => (net ? net.sure() : gate.ok.has("me")), asking = () => gate?.ph === "check" && !b.watch && !said && !sure();
  const confirm = () => { if (!live() || !asking()) return; unlock(); said = performance.now(); net ? net.press("ready") : gate.ok.add("me"); };
  const ready = createReadyBox(stage, confirm), rows = () => (net ? net.rows() : b.units.filter((u) => u.man || u === b.me).sort((p, q) => (q === b.me) - (p === b.me)).map((u) => ({ n: u.name, s: u !== b.me ? "ai" : sure() ? "ok" : "wait" })));
  const seats = createSeatBox(stage, (s) => net?.take(s));
  function paintReady() { const free = net?.free() || null; seats.paint(free); stage.classList.toggle("bt-watch", !!free?.length); if (net && said && gate?.ph === "check" && !sure() && performance.now() - said > 1000) { said = performance.now(); net.press("ready"); } ready.paint(gate, rows, b.watch ? "watch" : asking() ? "ask" : "done"); }

  const hint = (t, ms = 1200) => { $("hint").textContent = t; $("hint").classList.add("on"); clearTimeout(hintT); hintT = setTimeout(() => $("hint").classList.remove("on"), ms); };
  const release = () => { input.keys.clear(); tap.clear(); input.atk = input.guard = 0; input.hold = null; input.joy = { x: 0, y: 0 }; input.pad = { x: 0, y: 0 }; cast.clear(); cast.stick(0, 0); };
  const sound = () => { $("snd").textContent = soundOn() ? "音效：開" : "音效：關"; };

  /* ---------- 對戰迴圈 ---------- */
  function fight({ on = () => {}, net: line = null, ready: ask = false, ...o }) {
    stop(); release(); want = lock = point = null; paused = false; net = line;
    const tell = (t, d) => { view.on(t, d); if (t === "hint" && d.u === b?.me) hint(d.text); on(t, d); };
    b = net ? net.make(tell) : createBattle({ ...o, on: tell }); said = 0; gate = net ? net.gate() : ask ? createGate(() => +!gate.ok.has("me"), Infinity) : null; return b;
  }
  /* 連線：自己操作的角色換了（候補接手），操作方式和按鈕跟著換 */
  function swap() { said = 0; release(); want = lock = point = null; meter.bind(b); paintHud(); tick(); }
  function go() {
    view.resize(); view.bind(b); meter.bind(b); paintHud(); if (!b.crowd) play("enter"); last = performance.now(); raf = requestAnimationFrame(loop);
    if (new URLSearchParams(location.search).has("test")) window.__battle = Object.assign(b, { view, film(s) { cancelAnimationFrame(raf); for (let t = 0; t < s; t += 1 / 30) { b.step(1 / 60); b.step(1 / 60); view.draw(1 / 30); } tick(); } });
  }
  const stop = () => cancelAnimationFrame(raf);
  function loop(now) {
    raf = requestAnimationFrame(loop); const real = (now - last) / 1000, dt = Math.min(.05, real); last = now; if (paused) return;
    const step = dt * view.pace(dt), K = input.keys, J = cast.step(b, dt, input.joy, aiming()) ? gait(input.joy, pushed(Math.hypot(input.joy.x, input.joy.y))) : { x: 0, y: 0 }, D = stroll(K.has("r") - K.has("l"), K.has("d") - K.has("u")), x = D.x + J.x + input.pad.x, y = D.y + J.y + input.pad.y;
    Object.assign(b.input, { aim: aiming(), x, y, guard: input.guard > 0, atk: input.atk > 0, hold: input.hold, keep: GS.keep }); b.look = b.watch ? undefined : b.input.aim;
    if (net) { net.send(b.input); net.advance(real); const back = net.lead(dt); view.draw(dt); back(); tick(); return; }     // 連線：時間由房主的格子決定，不停格也不放慢；畫圖時自己的角色先走（lead.js）
    if (held0()) { gate.step(Math.min(.25, real)); view.draw(dt); tick(); return; }     // 準備確認和倒數時，雙方都不動
    // 按早一點也算數：動作忙的時候先記住 0.25 秒
    if (want && (b.press[want.k]() || (want.t -= dt) <= 0)) want = null;
    if (!view.pause(dt)) for (let left = step; left > 0; left -= 1 / 60) b.step(Math.min(left, 1 / 60));
    view.draw(step); tick();
  }
  function press(k) {
    if (held0()) return;
    if (dragon && k === "atk") k = "claw"; if (ART.includes(k)) input.hold = k; if (!b || paused || b.over || !(k in b.press) && !kit?.more[k]) return; b.input.aim = aiming(); if (net) return void net.press(k); if (b.press[k]()) return;
    if (!ART.includes(k)) want = { k, t: .25 }; else if (b.me.act || b.me.hurt > .1) want = { k, t: .4 };
  }

  /* ---------- 搖桿的快慢、鎖定對象 ---------- */
  /* 推到底 1 秒才跑，還沒跑之前壓在走路的速度；龍王沒有分走跑 */
  const gait = (v, run) => { const k = dragon || run || !b?.me.mv ? 1 : Math.min(1, 96 / b.me.mv); return { x: v.x * k, y: v.y * k }; };
  /* 鍵盤：平常是走路，連按兩次方向鍵才跑。連線時方向只送八分之一格，先取整，才不會剛好超過走路的速度 */
  const stroll = (x, y) => { if (dragon || tap.run || !x && !y) return { x, y }; const n = Math.hypot(x, y), v = gait({ x: x / n, y: y / n }), cut = (f) => ({ x: Math.sign(v.x) * f(Math.abs(v.x) * 8) / 8, y: Math.sign(v.y) * f(Math.abs(v.y) * 8) / 8 }), q = cut(Math.round); return Math.hypot(q.x, q.y) * b.me.mv <= 100 ? q : cut(Math.floor); };
  const targets = () => b.units.filter((u) => u.side !== b.me.side && u.alive && !u.hidden && !u.lifted);
  const held = () => { if (lock && (!b || !targets().includes(lock) || Math.hypot(lock.x - b.me.x, lock.y - b.me.y) > 620)) lock = null; return lock; };
  const grab = (u) => { lock = u; if (u) play("sel"); };
  function next() { if (!b || b.over || b.watch) return; const L = targets().sort((p, q) => Math.hypot(p.x - b.me.x, p.y - b.me.y) - Math.hypot(q.x - b.me.x, q.y - b.me.y)), i = L.indexOf(held()); if (L.length) grab(L[(i + 1) % L.length]); }
  /* 往這個方向找，從現在鎖定的對象算起；那邊沒有人就不換 */
  function turn(dx, dy) { if (!b || b.over || b.watch) return; const c = held(), o = c && !dragon ? c : b.me; let t = null, s = 1e9; for (const e of targets()) { if (e === c && !dragon) continue; const x = e.x - o.x, y = e.y - o.y, d = Math.hypot(x, y) || 1, k = (x * dx + y * dy) / d; if (k < .35) continue; const v = d * (3 - 2 * k); if (v < s) { s = v; t = e; } } if (t) grab(t); }
  /* 滑鼠指到誰：看身體的範圍，敵人優先，重疊時選前面的；倒下的隊友也算（復活招式用） */
  const over = (w) => b.units.filter((u) => !u.hidden && !u.lifted && (u.alive || u.man) && Math.abs(w.x - u.x) < Math.max(u.rad + 8, u.h * .36) && w.y < u.y + 14 && w.y > u.y - (u.z || 0) - Math.max(24, u.h * (u.alive ? 1.05 : .5)) - (u.fly ? 14 : 0)).sort((p, q) => (q.side !== b.me.side) - (p.side !== b.me.side) || q.y - p.y)[0];
  function aiming() {
    const m = dragon ? null : cast.at(b); if (m) { b.aimed = null; return m; }     // 詠唱中用手把或觸控推的圓圈
    const l = cast.mouse ? null : held(); b.aimed = dragon ? null : l; if (point && dragon) return { x: Math.max(0, Math.min(b.W, b.me.x + point.x * 220)), y: Math.max(0, Math.min(b.H, b.me.y + point.y * 220)) };
    if (!dragon && !l && using && mouse && how() !== "pad") { const w = view.world(mouse.x, mouse.y), f = over(w); if (f && f.side !== b.me.side) b.aimed = f; const p = f || w; return { x: Math.round(Math.max(0, Math.min(b.W, p.x)) / 8) * 8, y: Math.round(Math.max(0, Math.min(b.H, p.y)) / 8) * 8, free: true }; }
    return l ? { x: Math.round(l.x / 8) * 8, y: Math.round(l.y / 8) * 8 } : dragon && mouse && how() !== "pad" ? { ...view.world(mouse.x, mouse.y), free: true } : null;
  }
  /* 按下、放開一個動作；鍵盤、按鈕、手把都走這裡 */
  function down(k) { if (!live()) return; unlock(); if (k === "guard") { input.guard = 1; return; } if (k === "atk") input.atk = 1; if (dragon && HOLD[k]) input[HOLD[k]] = 1; press(k); }
  function up(k) { if (k === "guard") input.guard = 0; if (k === "atk") input.atk = 0; if (dragon && HOLD[k]) input[HOLD[k]] = 0; if (k === input.hold) input.hold = null; }
  createPad({ stage, dragon: () => dragon, down, up, next, free: () => { lock = null; }, start: () => { unlock(); start(); }, say: (t) => hint(t, 2600), move: (x, y, run) => { input.pad = live() ? gait({ x, y }, run) : { x: 0, y: 0 }; }, tilt(x, y) { const on = live() && !dragon && !!cast.chanting(b); cast.stick(on ? x : 0, on ? y : 0); return on; }, stick(x, y, first) { if (!x && !y) { point = null; return; } if (dragon) point = { x, y }; if (first || dragon) turn(x, y); } });
  /* 按鈕角落的快捷鍵：照現在的操控方式換 */
  function labels() { const pad = how() === "pad", set = dragon ? "dragon" : "man"; for (const x of keys.children) { const k = x.querySelector("kbd"); k.dataset.key ||= k.textContent; put(k, x.dataset.k === "run" ? (pad ? "推到底 1 秒" : k.dataset.key) : pad ? tag(set, x.dataset.k) : k.dataset.key); } }
  onHow(labels);

  /* ---------- 隊伍血條、技能按鈕 ---------- */
  const bar = (cls) => el("i", cls, el("i"));
  function paintHud() {
    dragon = !!b.me.foe?.dragon; kit = null; stage.classList.toggle("dragon", dragon); dragon ? dragonKeys(b.me) : manKeys();
    hud.p = b.units.filter((u) => u.man && (!b.crowd || u === b.me)).sort((p, q) => (q === b.me) - (p === b.me)).map((u, i) => { const hp = bar("hp"); hp.prepend(el("i", "tr")); hp.append(el("i", "sh")); const n = el("span"), en = bar("en"); en.append(el("em", "", "Limit Break !")); const box = el("div", "bt-p" + (i || dragon ? " sub" : ""), el("b", "", u.name), n, hp, bar("mp"), en); return { u, box, n, hp: hp.children[1], tr: hp.firstChild, last: 1, sh: hp.lastChild, mp: box.querySelector(".mp > i"), en: box.querySelector(".en") }; });
    hud.lb = null; if (dragon) { const en = bar("en"); en.append(el("em", "", "Limit Break !")); hud.lb = { en, box: el("div", "bt-p", el("b", "", `招牌技「${b.me.foe.dragon.title}」`), el("span"), en) }; }
    $("team").classList.toggle("many", hud.p.length > 5); $("team").replaceChildren(...(hud.lb ? [hud.lb.box] : []), ...hud.p.map((x) => x.box));
    if (dragon) for (const x of keys.children) hud[x.dataset.k] = { x, s: x.querySelector("small"), i: x.lastElementChild, of: -1 };
    else if (kit = b.kit?.(b.me) || null) kitHud(); else for (const k of ART) { const x = keys.querySelector(`[data-k=${k}]`); x.querySelector("b").textContent = b.me.arts[k].n; x.querySelector(".sk-i")?.remove(); x.prepend(skillIcon(b.me.arts[k])); hud[k] = { x, s: x.querySelector("small"), i: x.querySelector("i:last-child"), of: -1 }; }
    sound(); labels();
  }
  /* 頁面把 1、2、3 換成別的招式，再加幾個額外指令（ox/war.js 的福袋爭奪戰）：b.kit(u) 傳回 null，或 { arts: { active1: { n, s, i, c }… }, more: { 代號: { n, s, i, key } }, cd(k), has(k) } */
  const face = (x, a) => { x.querySelector(".sk-i")?.remove(); const i = skillIcon({}); i.firstChild.textContent = a.i; i.style.background = a.c || "#4a3a20"; i.style.boxShadow = "inset 0 0 0 2px rgba(255,240,200,.7)"; x.prepend(i); };
  function kitHud() {
    for (const k of ART) { const a = kit.arts[k], x = keys.querySelector(`[data-k=${k}]`); put(x.querySelector("b"), a.n); face(x, a); hud[k] = { x, s: x.querySelector("small"), i: x.querySelector("i:last-child"), of: -1 }; put(hud[k].s, a.s); x.classList.remove("lack", "full"); }
    Object.entries(kit.more).forEach(([k, a], n) => { const x = el("button", "k-w w" + n, el("b", "", a.n), el("small", "", a.s), el("kbd", "", a.key)); x.type = "button"; x.dataset.k = k; face(x, a); keys.append(x); hud[k] = { x }; });
  }
  function kitTick() { for (const k of ART) pie(hud[k], kit.cd(k)); for (const k in kit.more) { const h = kit.has(k), x = hud[k].x; if (x.disabled === h) { x.disabled = !h; if (h) shiver(x); } } }
  /* 冷卻：圓餅順時針轉開，中間是剩下的秒數。t 剩幾秒；一開始有多長記在 h.of（-1：剛換一場，先清掉上一場留下的） */
  function pie(h, t) {
    if (!(t > 0)) { if (h.of) { h.of = 0; h.x.classList.remove("cd"); put(h.i, ""); } return; }
    if (!(h.of > 0) || t > h.t + .05) { h.of = t; h.x.classList.add("cd"); h.i.style.transform = ""; }
    h.t = t; h.i.style.setProperty("--a", `${(1 - t / h.of) * 360}deg`); put(h.i, String(Math.ceil(t)));
  }
  function tick() {
    if (!b.crowd) meter.tick(); paintReady();
    for (const h of hud.p) { const u = h.u; const p = u.hp / u.mh; h.hp.style.transform = `scaleX(${p})`; h.tr.style.transform = `scaleX(${u.hpT ?? p})`; if (p < h.last - .02) shiver(h.box); h.last = p; h.sh.style.transform = `scaleX(${Math.min(1, u.sh / u.mh)})`; h.mp.style.transform = `scaleX(${u.mp / u.mm})`; h.en.firstChild.style.transform = `scaleX(${Math.max(0, u.en / CFG.energyMax)})`; h.en.classList.toggle("full", u.en >= CFG.energyMax); h.box.classList.toggle("out", !u.alive); put(h.n, u.alive ? (u.ai ? `${Math.ceil(u.hp)}` : `HP ${Math.ceil(u.hp)}/${u.mh}　MP ${Math.floor(u.mp)}/${u.mm}`) : b.resc?.who === u ? `急救中 ${Math.ceil(CFG.rescue.t - b.resc.t)} 秒` : "倒下，等人急救"); }
    const m = b.me; if (dragon) { dragonTick(m); extra(b); return; }
    if (!!b.kit?.(m) !== !!kit) paintHud(); if (kit) kitTick(); else {
    for (const k of ["active1", "active2"]) { const A = m.arts[k]; if (A.p || !A.mimic && !A.uses && !A.ops.some(([x]) => x === "armor")) continue;   // 模仿、限次數
      const N = b.now(m, k), bad = (!N || N.left === 0 || m.mp < N.mp); pie(hud[k], Math.max(0, m.cd[k] || 0)); put(hud[k].x.querySelector("b"), N?.A.show ? `模仿 ${N.A.show}` : A.n); put(hud[k].s, !N ? "沒有可學的招" : N.left === 0 ? "這場用完了" : `MP ${N.mp}${N.calls ? "・召喚" : ""}${N.left ? `・剩 ${N.left} 次` : ""}`); hud[k].x.classList.toggle("lack", bad); (hud[k].own = 1); }
    for (const k of ["active1", "active2"]) { if (hud[k].own) { hud[k].own = 0; hud[k].was = 1; continue; } if (hud[k].was) { hud[k].was = 0; put(hud[k].x.querySelector("b"), m.arts[k].n); } const A = m.arts[k], S = A.replay && b.scene(m, A), cd = Math.max(0, m.cd[k] || 0), mp = m.st.quick || m.free1 ? 0 : Math.round(A.mp * (m.st.cheap ? .5 : 1) * (m.tal.find((t) => t[0] === "thrift")?.[1] || 1)); pie(hud[k], A.p ? 0 : cd); if (A.replay) put(hud[k].x.querySelector("b"), S ? `重現 ${S.A.n}` : A.n); put(hud[k].s, A.p ? "自動" : `MP ${mp}`); hud[k].x.classList.toggle("lack", !A.p && m.mp < mp); }
    const full = m.en >= CFG.energyMax; hud.burst.i.style.transform = `scaleY(${1 - Math.max(0, m.en) / CFG.energyMax})`; put(hud.burst.s, full ? "可以放了" : `${Math.max(0, Math.floor(m.en * 10))}%`); hud.burst.x.classList.toggle("full", full);
    }
    { const x = keys.querySelector(".k-t"); x.hidden = !m.alive || !!m.deck || !!b.over; put(x.querySelector("b"), m.sit ? "站起來" : "坐下"); }
    { const x = keys.querySelector(".k-r"), w = m.alive && !b.over && (b.saving(m)?.who || b.downed(m)); x.hidden = !w; if (w) put(x.querySelector("b"), b.saving(m) ? `急救中 ${Math.ceil((b.crowd?.aid?.t || CFG.rescue.t) - b.saving(m).t)} 秒` : `急救${w.name}`); }
    extra(b);
  }

  function dragonTick(m) {
    const S = m.dk; if (!S) return; const mode = m.act?.ph === "gone" ? "落下" : m.act?.ph === "hold" ? "摔出去" : "爪擊"; put(hud.claw.x.querySelector("b"), mode);
    for (const { k } of DRAGON_KEYS) if (k !== "sig") { const cd = Math.max(0, (S.cd[k] || 0) - b.time), br = S.parts.find((p) => p.br && p.seal === k); pie(hud[k], br ? 0 : cd); hud[k].i.style.transform = br ? "scaleY(1)" : ""; put(hud[k].s, br ? `${br.n}壞了` : ""); hud[k].x.classList.toggle("seal", !!br); }
    const full = S.en >= 10; hud.lb.en.firstChild.style.transform = `scaleX(${Math.min(1, S.en / 10)})`; hud.lb.en.classList.toggle("full", full); hud.sig.i.style.transform = `scaleY(${1 - S.en / 10})`; put(hud.sig.s, full ? "可以放了" : `${Math.floor(S.en * 10)}%`); hud.sig.x.classList.toggle("full", full); if (full && !hud.sig.was) play("full"); hud.sig.was = full;
  }

  /* 可以挑任何一招小英雄的招式看特效（只看畫面，沒有傷害） */
  {
    const by = new Map(); for (const k of [...Object.keys(SKILL), ...Object.keys(BURST)]) { const [h, n] = k.split("|"); by.set(h, [...(by.get(h) || []), [n, k]]); }
    see.append(new Option("看招式特效", ""), ...[...by].map(([h, L]) => { const g = document.createElement("optgroup"); g.label = h; g.append(...L.map(([n, k]) => new Option(n, k))); return g; }));
    see.onchange = () => { if (see.value && b?.me) view.playOwn(see.value, b.me, b.me.el); see.value = ""; see.blur(); };
  }

  /* ---------- 鍵盤 ---------- */
  addEventListener("keydown", (e) => {
    if (e.code === "Escape") { if (escape() !== false) e.preventDefault(); return; }
    if (!live() || keep(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "KeyT") { e.preventDefault(); using = false; if (!e.repeat) e.shiftKey ? lock = null : next(); return; }   // 換鎖定的對象
    if (e.code === "KeyF" && gate?.ph === "check") { e.preventDefault(); if (!e.repeat) confirm(); return; }
    const m = MOVE[e.code], a = (dragon ? DACT : ACT)[e.code]; if (!m && !a) return; e.preventDefault(); unlock(); stage.classList.remove("touch"); if (e.repeat) return;
    if (!m && /^Key[JUIO]$/.test(e.code)) using = false;
    if (m) { input.keys.add(m); tap.down(e.code, e.timeStamp); } else down(a);
  });
  addEventListener("keyup", (e) => { const m = MOVE[e.code], a = (dragon ? DACT : ACT)[e.code]; if (m) { input.keys.delete(m); tap.up(input.keys.size); } if (a) up(a); });
  addEventListener("blur", release);

  /* ---------- 搖桿、滑鼠、按鈕 ---------- */
  bindWheel(stage);
  function home() { joy.style.left = "92px"; joy.style.top = `${stage.clientHeight - 100}px`; knob.style.transform = ""; joy.classList.remove("on"); }
  addEventListener("resize", () => { if (!stage.hidden) { view.resize(); home(); } });
  cv.addEventListener("pointerdown", (e) => {
    e.preventDefault(); unlock(); document.activeElement?.blur();
    if (e.pointerType === "mouse") { using = true; mouse = { x: e.clientX, y: e.clientY }; if (e.button === 0) lock = null; return; }
    stage.classList.add("touch"); if (joyId !== null || e.clientX > innerWidth * .6) return;
    joyId = e.pointerId; cv.setPointerCapture(joyId); jx = e.clientX; jy = e.clientY; joy.style.left = jx + "px"; joy.style.top = jy - stage.getBoundingClientRect().top + "px"; joy.classList.add("on");
  });
  cv.addEventListener("pointermove", (e) => { if (e.pointerId !== joyId) return; let x = e.clientX - jx, y = e.clientY - jy; const d = Math.hypot(x, y), k = Math.min(1, d / 46); if (d) { x /= d; y /= d; } input.joy = d < 8 ? { x: 0, y: 0 } : { x: x * k, y: y * k }; knob.style.transform = `translate(${x * k * 42}px,${y * k * 42}px)`; });
  const lift = (e) => { if (e.pointerId === joyId) { joyId = null; input.joy = { x: 0, y: 0 }; home(); } };
  addEventListener("pointerup", lift); addEventListener("pointercancel", lift);
  bindMouse(cv, input, press);
  stage.addEventListener("pointermove", (e) => { mouse = e.pointerType === "mouse" ? { x: e.clientX, y: e.clientY } : null; using = !!mouse && (e.target === cv || dragon); if (using) cast.hover(e.clientX, e.clientY); }); stage.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") mouse = null; });   // 操作龍王時用滑鼠瞄準
  stage.addEventListener("contextmenu", (e) => e.preventDefault());
  let drag = null;
  keys.addEventListener("pointerdown", (e) => { const x = e.target.closest("button"), k = x?.dataset.k; if (!k) return; e.preventDefault(); unlock(); if (e.pointerType !== "mouse") stage.classList.add("touch"); x.setPointerCapture(e.pointerId); x.classList.add("down"); drag = { id: e.pointerId, k, x: e.clientX, y: e.clientY }; down(k); });
  /* 按著招式鈕拖曳：推著目標圓圈走，拖越遠越快 */
  keys.addEventListener("pointermove", (e) => { if (e.pointerId !== drag?.id || cast.chanting(b)?.slot !== drag.k) return; const x = e.clientX - drag.x, y = e.clientY - drag.y, d = Math.hypot(x, y), k = d < 12 ? 0 : Math.min(1, (d - 6) / 50) / d; cast.drag(x * k, y * k); });
  for (const t of ["pointerup", "pointercancel"]) keys.addEventListener(t, (e) => { const x = e.target.closest("button"); if (!x) return; x.classList.remove("down"); if (e.pointerId === drag?.id) { drag = null; cast.drag(0, 0); } up(x.dataset.k); });
  // 用鍵盤 Tab 選到按鈕再按 Enter 也能放招
  keys.addEventListener("click", (e) => { const k = e.target.closest("button")?.dataset.k; if (k && e.detail === 0 && k !== "guard") { press(k); input.hold = null; } });
  if (matchMedia("(pointer: coarse)").matches) stage.classList.add("touch");

  $("snd").addEventListener("click", () => { unlock(); setSound(!soundOn()); sound(); });
  { let was = false; setButton($("snd"), () => { release(); was = paused; if (!net) paused = true; }, () => { if (!net && !was && live()) { paused = false; last = performance.now(); } }); }      // 自己玩時開著設定會先停住，連線不停
  /* 按按鈕的聲音（迷宮的「選擇中」）；攻擊和招式鍵有自己的聲音 */
  document.addEventListener("pointerdown", (e) => { const x = e.target.closest?.("button"); if (x && !x.closest("#keys")) play("sel"); }, true);
  home(); sound();

  return { view, meter, input, hint, release, home, fight, go, swap, stop, get paused() { return paused; }, pause(v) { paused = v; if (v) release(); else last = performance.now(); } };
}
