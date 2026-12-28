/* 場景裡的 PVP：自己按「PVP」打開，只有兩邊都打開的人才打得到對方，其他人照常走路聊天，也可以觀戰。
   ‧ 規則在 pvpround.js、按鍵的接力用 ox/line.js（房主那台把大家的按鍵包成格子，每台電腦自己算），操作和畫面是 battle/ 的 play.js、view.js，和副本一樣
   ‧ 連線借用猜猜樂的房間規則（資料庫規則沒有改）：固定房間 ox/rooms/PK001～PK012，不寫 lobby，所以不會出現在猜猜樂的房間列表
     players/<uid> 開著 PVP 的人、unit/<uid> 角色、game/<n>/party 上場的角色、game/<n>/r/<q> 第 q 段（start 開始的狀態、f 按鍵）
   ‧ 還沒登記、一個人逛時用 memNet()，資料只在這一頁，可以加練習對手 */
import { MEN } from "../battle/data/men.js";
import { openNet } from "../draw/net.js";
import { createLine } from "../ox/line.js";
import { createAmbient } from "./ambient.js";
import { createPvp, BACK } from "./pvpround.js";

const $ = (id) => document.getElementById(id), root = new URL("../", import.meta.url), roomOf = (no) => `rooms/PK${String(no).padStart(3, "0")}`;
const FX = ["fx20/el9", "fx20/text", "fx20/warn", "fx20/hit", "fx20/area", "fx20/mzdetail", "fx20/mzboss", "fx20/herofx", "fx_elements", "lxsfx2"], CSS = ["battle.css", "load.css"], BOTS = 4, LONG = 4500, SIZE = 8;     // 練習對手最多幾位、一段最多幾格（5 分鐘）、幾人以下特效全開
const order = (p) => Object.entries(p || {}).filter(([, x]) => x?.on).sort(([a, x], [b, y]) => x.at - y.at || (a < b ? -1 : 1)).map(([k]) => k);

/* 只在這一頁的資料，介面和 draw/net.js 一樣 */
function memNet() {
  const T = {}, subs = new Set(), at = (p) => p.split("/").reduce((o, k) => o?.[k] ?? null, T), sub = (f) => { subs.add(f); queueMicrotask(() => subs.has(f) && f()); return () => subs.delete(f); };
  return { now: () => Date.now(), get: async (p) => at(p), async set(p, v) { const K = p.split("/"), z = K.pop(); let o = T; for (const k of K) o = o[k] ||= {}; if (v === null) delete o[z]; else o[z] = v; queueMicrotask(() => [...subs].forEach((f) => f())); },
    on(p, cb) { let old; return sub(() => { const v = at(p), s = JSON.stringify(v); if (s !== old) { old = s; cb(v); } }); }, onAdd(p, n, cb) { const seen = new Set(); return sub(() => { for (const k of Object.keys(at(p) || {}).sort()) if (!seen.has(k)) { seen.add(k); cb(k, at(p)[k]); } }); },
    onLink: (cb) => { queueMicrotask(() => cb(true)); return () => {}; }, bye() {}, stay() {} };
}

/* 第一次打開才載入戰鬥的程式：特效的 script 要照順序，而且要比 view.js 早 */
let kit = null;
const loadKit = () => kit ||= (async () => {
  for (const f of CSS) if (!document.querySelector(`link[href$="battle/${f}"]`)) await new Promise((ok, no) => { const l = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("battle/" + f, root).href, onload: ok, onerror: no }); document.head.prepend(l); });
  await Promise.all(FX.map((f) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: new URL(`battle/${f}.js`, root).href, async: false, onload: ok, onerror: no })))));
  const [play, view, load, cut, party, cls, snd] = await Promise.all(["play", "view", "load", "cutin", "party", "class", "sound"].map((f) => import(`../battle/${f}.js`)));
  const [intros] = await Promise.all([party.loadIntros().catch(() => new Map()), cls.loadPicks().catch(() => {})]); return { ...play, ...view, ...load, ...cut, ...party, ...cls, ...snd, intros };
})().catch((e) => { kit = null; throw e; });

/* o：{ stage 場景畫面, toast, moved() 自己移動了, change() 按鈕要重畫, busy() 正在打字或開著視窗 } */
export function createPvpMode(o) {
  const { stage } = o; let S = null, J = null, K = null, P = null, unit = null, STAT = null, oxNet = null, turn = 0, opening = false;      // S：現在的場景；J：進行中的 PVP（自己上場或觀戰）
  const on = (uid) => !!S?.players?.[uid]?.on, others = () => order(S?.players).filter((k) => k !== S.uid), isHost = () => !!J && !J.watch && S.host === S.uid;

  /* ---- 場景：知道誰開著 PVP ---- */
  async function enter(code, scene, who) {      // who：{ uid, name, live 連線了嗎 }
    exit(); const my = ++turn, s = S = { code, scene, uid: who.uid, name: who.name, live: who.live, base: roomOf(scene.no), players: {}, host: null, offs: [], net: null };
    if (!who.live) { s.net = memNet(); return hear(s); }
    try { oxNet ||= await openNet("ox"); await (oxNet.seated ||= new Promise((ok, no) => { oxNet.onUser((u, e) => (u ? ok(u) : e && no(e))); })); } catch (e) { console.error(e); oxNet = null; return; }
    if (my !== turn || S !== s) return; s.net = oxNet; hear(s);
  }
  function hear(s) {
    const r = s.base; s.offs.push(s.net.on(`${r}/players`, (v) => { if (S !== s) return; s.players = v || {}; mark(); if (J?.watch && !order(s.players).length) { o.toast("PVP 的人都離開了。"); stop(); } if (J && !J.watch && J.linked && !v?.[s.uid]) s.net.set(`${r}/players/${s.uid}`, J.me).catch(() => {}); arrange(); o.change(); }, () => {}));
    s.offs.push(s.net.on(`${r}/host`, (v) => { if (S !== s) return; s.host = v; J?.line?.host(); arrange(); o.change(); }, () => {})); o.change();
  }
  const mark = () => { for (const m of stage.men.values()) { const p = on(m.id) || m === stage.me && !!J && !J.watch; m.el.classList.toggle("pk", p); } };
  function exit() { ++turn; stop(); S?.offs.forEach((f) => f?.()); S = null; o.change(); }

  /* ---- 打開、關掉 ---- */
  async function start(watch) {
    if (J || opening || !S) return; if (!S.net) return o.toast(S.live ? "PVP 還在連線，請等一下再按。" : "PVP 沒有準備好，請重新整理。");
    opening = true; o.change(); const s = S;
    try {
      const load = $("load"); load.hidden = false; load.textContent = "正在準備 PVP…"; try { K = await loadKit(); } finally { load.hidden = true; } if (S !== s) return;
      STAT ||= { ...K.BASE, lv: 5, str: 7, int: 7, dex: 7, mnd: 7, vit: 7, spd: 7, hp: 110, mp: 12 };      // 和猜猜樂一樣，大家能力相同，不看等級
      unit = make(s.name); stage.files.forEach(([f, i]) => K.adopt(f, i));
      const ok = await K.loadGame({ title: ["幻想友人帳", "場景 PVP"], code: unit.code, cls: unit.code === "moogle" ? undefined : unit.cls, back: "先不要", host: $("room"), stage: (p) => { K.prepare([unit], K.intros); return K.preload([unit], [], s.code, p); } });
      if (!ok || S !== s) return; await join(s, watch);
    } catch (e) { console.error(e); if (S === s) { stop(); o.toast("PVP 沒有打開，請檢查網路後再按一次。"); } } finally { opening = false; $("load").hidden = !!S; o.change(); }
  }
  const make = (n) => { const u = K.build(n, K.intros.get(n), STAT, K.pickOf(n)); return u.code ? u : { ...u, code: "moogle", h: 40 }; };
  async function join(s, watch) {
    const r = s.base, net = s.net, me = { name: s.name, at: Math.floor(net.now()), on: true, ok: true }, mine = `${r}/players/${s.uid}`, j = { watch, me, state: null, units: {}, party: {}, offs: [], line: null, n: 0, up: true, bots: {}, lost: 0 };
    if (!watch) {
      const now = await net.get(`${r}/players`); if (S !== s) return; if (order(now).filter((k) => k !== s.uid).length >= 50) return o.toast("PVP 已經有 50 人了，可以先觀戰。");
      const fresh = async () => { await net.set(r, null).catch(() => {}); await net.set(r, { host: s.uid, players: { [s.uid]: me }, state: { ph: "play", n: 0, q: 0 } }); };
      if (!order(now).some((k) => k !== s.uid)) await fresh().catch(() => net.set(mine, me)); else await net.set(mine, me);      // 沒有人在用：清掉上次的重新開；同時有人開就直接加入
      await net.set(`${r}/unit/${s.uid}`, JSON.stringify(unit)); if (S !== s) return void net.set(mine, null).catch(() => {});
    }
    J = j; j.linked = !watch; makeStage(); stage.quiet = true; stage.keys.clear(); stage.path = stage.hold = null; $("room").classList.add("pvp"); $("room").classList.toggle("pvp-watch", watch); $("stage").hidden = false; P.home(); mark();
    const at = (k, f) => j.offs.push(net.on(`${r}/${k}`, (v) => { if (J === j) f(v); }, (e) => console.error(k, e)));
    if (!watch) { j.offs.push(net.onLink((up) => { if (J !== j) return; j.up = up; if (up) { net.bye(`${mine}/on`, false); if (j.back) net.set(mine, me).catch(() => {}); j.back = true; } else P.hint("連線中斷，重新連線中…", 3000); })); at("unit", (v) => { j.units = v || {}; arrange(); }); }
    at("state", (v) => { j.state = v; if (v?.n > 0) segment(v.n, v.q); else arrange(); }); j.t = setInterval(care, 1000); P.hint(watch ? "觀戰中，按左右鍵換人看" : others().length ? "PVP 開始！" : "你打開了 PVP，等其他人也打開。可以先加練習對手", 3600);
  }
  function stop() {
    const j = J, s = S; if (!j) return; J = null; clearInterval(j.t); clearTimeout(j.wait); j.line?.stop(); j.offs.forEach((f) => f?.()); j.poff?.(); P?.stop(); P?.release(); if (satOn) { satOn = false; o.sat?.(false); }
    $("stage").hidden = true; $("room").classList.remove("pvp", "pvp-watch"); stage.quiet = false; for (const m of stage.men.values()) { if (m.pvp && m !== stage.me) { m.tx = m.x; m.ty = m.y; } m.pvp = false; m.z = 0; } stage.look(1); mark(); o.moved(); o.change();
    if (j.watch || !s) return; const r = s.base, net = s.net, mine = `${r}/players/${s.uid}`, rest = others(), send = (k, v) => net.set(k, v).catch(() => {});      // 一次照順序送出去；關分頁時只送到一半，剩下的由斷線處理接手，所以取消斷線處理要排最後
    if (!rest.length) send(r, null); else if (s.host === s.uid) send(`${r}/host`, rest[0]); send(mine, null); net.stay(`${mine}/on`);
  }

  /* ---- 房主：安排一段 ---- */
  /* 有人加入、換職業、練習對手增減、一段太長時，重新開始一段；有人離開不用，格子裡會寫 */
  function arrange() { const j = J; if (!j || !isHost() || j.wait || j.moving) return; const w = want(); if (!w) return; j.wait = setTimeout(() => { j.wait = 0; if (J === j && isHost() && want()) begin(j).catch((e) => console.error(e)); }, j.line ? 250 : 0); }
  function roster() { return [...order(S.players).filter((k) => J.units[k]).slice(0, 50 - Object.keys(J.bots).length), ...Object.keys(J.bots)]; }
  function want() {
    const j = J, L = roster(), c = j.line?.cfg; if (!L.length) return false; if (!c) return !(j.state?.n > 0) || j.state.n === j.dead; if (j.line.n !== j.state?.n || j.line.q !== j.state?.q) return false;
    if (L.some((k) => !c.keys.includes(k)) || c.keys.some((k, i) => c.seats[i].bot && !j.bots[k]) || L.some((k) => j.units[k] && j.party[k] && j.units[k] !== j.party[k])) return true;
    const f = j.line.frames.length, B = j.line.round.b; return f > LONG && (f > LONG * 2 || !B.units.some((u) => u.hurt > 0 || !u.alive || u.act));
  }
  async function begin(j) {
    const s = S, r = s.base, net = s.net, was = new Map(), c = j.line?.cfg, R = j.line?.round; j.moving = true;
    try {
      const L = roster(); if (R) c.keys.forEach((k, i) => { if (!R.men[i].gone) was.set(k, R.save(R.men[i])); });
      const st = j.state || { n: 0, q: 0 }, fresh = !(st.n > 0) || st.q >= 990 || !c || L.some((k) => j.party[k] && j.units[k] && j.party[k] !== j.units[k]), n = fresh ? st.n % 9998 + 1 : st.n, q = fresh ? 0 : st.q + 1, g = `${r}/game/${n}`;
      if (fresh) await net.set(g, null).catch(() => {}); for (const k of L) if (fresh || !j.party[k]) await net.set(`${g}/party/${k}`, j.units[k] || j.bots[k]);
      if (J !== j) return; const h = stage.me, seats = L.map((k) => { const w = was.get(k); if (w) return w; const m = k === s.uid ? h : stage.men.get(k), a = Math.random() * 6.283, d = 90 + Math.random() * 60, p = m && !m.fresh ? [m.x, m.y] : [h.x + Math.cos(a) * d, h.y + Math.sin(a) * d * .7]; return [j.bots[k] ? 1 : 0, Math.round(p[0]), Math.round(p[1]), 1, 12, 0, 0, 0, 0, 0, -1]; });
      await net.set(`${g}/r/${q}/start`, JSON.stringify({ seed: Math.floor(Math.random() * 2 ** 31), keys: L, seats })); await net.set(`${r}/state`, { ph: "play", n, q });
      setTimeout(() => net.set(fresh ? `${r}/game/${st.n}` : `${g}/r/${st.q}`, null).catch(() => {}), 4000);      // 別人可能還在收上一段，晚一點再清
    } finally { j.moving = false; if (J === j) setTimeout(arrange, 300); }
  }
  /* 房主斷線 4 秒：最早進來的人接手 */
  function care() {
    const j = J, s = S; if (!j || j.watch || !s) return; const L = order(s.players); if (s.host && on(s.host)) { j.lost = 0; if (isHost()) { arrange(); j.line?.host(); } return; }
    j.lost ||= Date.now(); if (Date.now() - j.lost > 4000 && L[0] === s.uid) { j.lost = Date.now(); s.net.set(`${s.base}/host`, s.uid).catch(() => {}); }
  }

  /* ---- 一段 ---- */
  async function segment(n, q, frames) {
    const j = J, s = S, id = `${n}.${q}`; if (!frames && j.asked === id) return; j.asked = id; const g = `${s.base}/game/${n}`, base = `${g}/r/${q}`;
    if (j.n !== n) { j.n = n; j.party = {}; j.poff?.(); j.poff = s.net.onAdd(`${g}/party`, 0, (k, v) => { j.party[k] = v; const u = JSON.parse(v); for (const a of ["walk", "run", "jump", "roll", "atk", "hit", "chant"]) K.img(`men/${u.code}_${a}.webp`); j.wake?.(); }); }
    let cfg; try { cfg = JSON.parse(await s.net.get(base + "/start")); } catch (e) { return console.error(e); } if (J !== j || j.asked !== id) return; if (!cfg) { j.dead = n; return; }
    for (let i = 0; i < 40 && !cfg.keys.every((k) => j.party[k]); i++) await new Promise((ok) => { j.wake = ok; setTimeout(ok, 150); }); if (J !== j || j.asked !== id) return;
    cfg.party = cfg.keys.map((k) => (j.party[k] ? JSON.parse(j.party[k]) : { ...unit, name: "？" })); cfg.map = s.code; cfg.size = s.size ||= stage.s.size; cfg.seats.forEach((a) => { a.bot = a[0]; }); if (!isHost()) j.bots = {}; cfg.keys.forEach((k, i) => { if (cfg.seats[i].bot) j.bots[k] ||= j.party[k]; });
    const back = j.line?.round.b.watch && j.eye; j.line?.stop();
    const line = createLine({ net: s.net, base, room: s.base, uid: j.watch ? "" : s.uid, cfg, isHost, here: on, up: () => j.up, hint: (t, ms) => P.hint(t, ms), answer: () => null, onAnswer() {}, redo: () => J === j && j.asked === id && segment(n, q, line.frames), round: (c, f) => createPvp(c, (x, y) => stage.free(x, y), f, stage.wade.any ? (x, y) => stage.wade.inWater(x, y) : null) }), send = line.send;
    line.send = (i) => send({ ...i, aim: i.aim && { ...i.aim, x: i.aim.x * .8, y: i.aim.y * .8 } }); line.n = n; line.q = q; j.line = line;
    const b = P.fight({ net: line, on: tell }); b.show = show; show.full = cfg.keys.length <= SIZE; if (j.watch) { const i = cfg.keys.indexOf(back); b.me = line.round.men[Math.max(0, i)]; j.eye = b.me.key; } P.go(); line.go(frames); if (!frames) o.event?.("fight", {}, line.round, j.watch ? null : line.round.b.me); sync(); rank(); o.change(); setTimeout(arrange, 300);
  }

  /* ---- 畫面 ---- */
  let ctx = null, air = null, rankT = 0, satOn = false; const inside = (m) => m.pvp;
  const show = {
    full: true, bars: true, floor: "grass", wide: false, name: () => true, zoom: (w, h) => Math.max(w / stage.s.w, h / stage.s.h, 1, Math.min(w / 800, h / 450)),
    ground(c, T) { ctx = c; air ||= createAmbient(c, stage.still); air.ground(stage.s, P.view.cam, T); stage.wade.ground(c); },
    wade: (c, u, T, pic, paint) => stage.wade.body(c, { x: u.x, y: u.y, z: u.z || 0, tall: u.h, size: stage.s.size, low: !u.alive }, T, pic, paint),
    things: () => [...stage.men.values()].filter((m) => !inside(m)).map((m) => ({ y: m.y, draw: () => stage.man(m, ctx) })),
    top(c, T, dt, cam) { air.over(stage.s, cam, T); sync(); stage.wade.step(dt, [...(J?.line?.round?.men || []).filter((u) => !u.gone), ...[...stage.men.values()].filter((m) => !inside(m))]); stage.cam = { ...cam }; stage.names(cam.x, cam.y, cam.z); },
  };
  /* 正在 PVP 的人：場景裡的位置跟著對戰走（名牌、小地圖、別人看到的位置都用這個） */
  function sync() {
    const R = J?.line?.round; if (!R) return; const got = new Set();
    for (const u of R.men) { if (u.gone || u.bot) continue; const m = u.key === S.uid ? stage.me : stage.men.get(u.key); if (!m) continue; got.add(m); m.pvp = true; m.x = m.tx = u.x; m.y = m.ty = u.y; m.z = u.z || 0; m.dir = u.dir; m.face = u.face; }
    for (const m of stage.men.values()) if (m.pvp && !got.has(m)) m.pvp = false;
  }
  function tick() {
    const R = J?.line?.round; if (!R) return; if (!J.watch) { o.moved(); const u = R.b.me, k = !!u.sit && u.alive; if (k !== satOn) { satOn = k; o.sat?.(k); } } const now = performance.now(); if (now - rankT > 500) { rankT = now; rank(); }
    if (J.watch && R.b.me.gone) look(1);
  }
  function rank() {
    const R = J?.line?.round, box = $("pvpRank"); if (!R) return; const L = R.men.filter((u) => !u.gone).sort((p, q) => q.ko - p.ko || p.out - q.out || p.no - q.no), top = L.slice(0, 5), me = J.watch ? null : R.b.me; if (me && !top.includes(me)) top.push(me);
    const s = top.map((u) => [L.indexOf(u) + 1, u.name, u.ko, u.out, u === me ? 1 : ""].join("|")).join("\n") + L.length; if (box.dataset.s === s) return; box.dataset.s = s;
    const row = (t, c, cls = "") => { const r = document.createElement("tr"); r.className = cls; for (const x of c) { const d = document.createElement(t); d.textContent = x; r.append(d); } return r; };
    box.replaceChildren(row("th", ["", `PVP ${L.length} 人`, "打倒", "倒下"]), ...top.map((u) => row("td", [L.indexOf(u) + 1, u.name, u.ko, u.out], u === me ? "me" : "")));
  }
  function tell(t, d) {
    const R = J?.line?.round; if (R && !R.mute) o.event?.(t, d, R, J.watch ? null : R.b.me);
    if (t !== "pvp" || !J) return; const me = J.watch ? null : J.line.round.b.me; if (d.u === me) P.hint(d.src ? `被${d.src.name}打倒了，${BACK} 秒後站起來` : "倒下了", 2600); else if (d.src === me) { P.hint(`打倒${d.u.name}！`, 1800); K.play("coin", .8); }
  }
  /* 觀戰換人看 */
  function look(step) { const R = J?.line?.round; if (!R || !J.watch) return; const L = R.men.filter((u) => !u.gone); if (!L.length) return; const i = L.indexOf(R.b.me); R.b.me = L[(i + step + L.length) % L.length]; J.eye = R.b.me.key; P.swap(); P.hint(`正在看${R.b.me.name}`, 1400); }
  function makeStage() {
    if (P) return; P = K.createPlay({ live: () => !!J && !J.watch && !o.busy(), keep: () => o.busy(), escape: () => false, start: () => {}, tick }); $("snd").addEventListener("click", () => $("snd").blur());
    addEventListener("keydown", (e) => { if (J?.watch && !o.busy() && (e.code === "ArrowRight" || e.code === "ArrowLeft")) { e.preventDefault(); look(e.code === "ArrowRight" ? 1 : -1); } }); $("nextBtn").onclick = () => { $("nextBtn").blur(); look(1); };
  }
  /* 練習對手：房主才能加 */
  function bot(add) {
    if (!isHost()) return; const j = J, used = new Set([S.name, ...Object.values(S.players).map((p) => p.name), ...Object.values(j.bots).map((x) => JSON.parse(x).name)]);
    if (!add) j.bots = {}; else if (Object.keys(j.bots).length < BOTS) { const L = MEN.map((m) => m[0]).filter((x) => !used.has(x)), id = "b" + Date.now().toString(36); j.bots[id] = JSON.stringify(make(L[Math.floor(Math.random() * L.length)])); } arrange(); o.change();
  }
  return {
    enter, exit, start, stop, bot, mark, get on() { return !!J; }, get playing() { return !!J && !J.watch; }, get opening() { return opening; }, get war() { const u = J && !J.watch && J.line?.round?.b.me, b = J?.line?.round?.b; return u && u.war && u.warT > b.time ? { id: u.war.id, age: b.time - u.war.t0 } : null; }, get round() { return J?.line?.round || null; }, get unit() { return J && !J.watch ? J.line?.round?.b.me : null; }, speak(u, t) { P?.view.speak(u, t, 4, "auto"); }, get count() { return order(S?.players).length; }, get host() { return isHost(); }, get bots() { return Object.keys(J?.bots || {}).length; }, get full() { return Object.keys(J?.bots || {}).length >= BOTS; }, get ready() { return !!S?.net; }, _: () => ({ S, J, P }),
  };
}
