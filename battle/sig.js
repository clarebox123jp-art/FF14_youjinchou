/* 專屬玩法的規則（說明文字在 data/sig.js，數值在 config.js 的 sig），由 engine.js 呼叫。後來加的 13 位 的在 sig2.js，由這裡轉呼叫。
   u.sig 是這位會員的職業。畫面要用的東西都放在 b：flames 火地板、trees 小樹、herbs 草藥、items 藥瓶、papers 草稿、cakes 蛋糕、strat 陣法、dooms 宣告、night、rain。
   大多數隊友（電腦操作）也會發動；要自己抓時機的（第 4 斬、閃！、瞬移）只有自己操作時才有。 */
import { CFG, hopZ } from "./config.js";
import { DMath as Math } from "./dmath.js";
import { createMore } from "./sig2.js";

export function createSig(b, api) {
  const { rng, chance, say, live, foesOf, alliesOf, nearest, dist, hit, heal, addSt, rounds, after, on, power, open, spot, stopAct, inside, aim, near, pets } = api, C = CFG.sig, { W, H } = b;
  Object.assign(b, { flames: [], trees: [], herbs: [], items: [], papers: [], cakes: [], thrown: [], dooms: [], strat: null, night: false, rain: false });
  const men = (k) => b.units.filter((u) => u.man && u.alive && u.sig === k), self = (u) => !(u.ai || b.auto), ffa = !!b.crowd?.ffa;
  /* 各打各的（crowd.ffa）：敵人是 u 身邊的其他人 */
  const foes = (u) => (!ffa ? live("e") : u ? foesOf(u).filter((e) => dist(e, u) < 500) : live("p"));
  const mark = (x, y, r, col, snd, more) => on("mark", { x, y, r, col, snd, ...more }), over = (u, text, col, big = 1) => say(u, text, col, big);
  const { gainMp, share } = api, back = CFG.mpBack, faster = (u, { v, t }, k = 1) => addSt(u, "mpup", 0, { sec: t * k, v, src: u });   // 回 MP、自然回 MP 加快
  const small = (e) => !e.boss && !e.foe?.fix && !e.foe?.dummy && !e.foe?.heavy;
  /* 控場秒數：原作寫「BOSS 減半」，引擎對 BOSS 的倍率是 bossControl，這裡換算回一半 */
  const hold = (e, ty, s, src) => addSt(e, ty, 0, { src, sec: s * (e.boss ? .5 / CFG.bossControl : 1) });
  const point = (u) => { const p = api.pointer(u); if (p) return api.angle(u, p); const t = nearest(u, 420); return t ? Math.atan2(t.y - u.y, t.x - u.x) : u.face === 2 ? (u.dir > 0 ? 0 : Math.PI) : u.face ? -Math.PI / 2 : Math.PI / 2; };
  const place = () => { const ok = api.reachable(b.units[0]); for (let i = 0; i < 90; i++) { const x = 40 + rng() * (W - 80), y = H * .3 + rng() * (H * .7 - 40); if (ok(x, y) && [...b.herbs, ...b.items, ...b.papers].every((o) => i > 60 || Math.hypot(o.x - x, o.y - y) > 60) && open(x - 12, y) && open(x + 12, y) && open(x, y - 10)) return { x, y }; } return spot(W / 2, H * .6); };

  /* ---------- 一場戰鬥的開始和結束 ---------- */
  let going = false, last = 0;
  const posts = () => ffa || foes().every((e) => e.foe.dummy), more = createMore(b, { ...api, men, foes, mark, over, faster, small, hold, point, fighting: () => going && foes().length > 0 });
  function begin() {
    going = true; last = b.time; b.reacts = 0; b.papers = []; b.strat = null;
    for (const u of b.units) { u.once = {}; u.paper = 0; u.stolen = false; }
    const L = foes(); if (!L.length) return; more.begin(); if (ffa) return;      // 場景裡的 PVP 隨時有人加入，開打的那一下只有本人的裝置和時間重算，不送控場和陣法
    for (const u of men("sheriff")) { const e = L[Math.floor(rng() * L.length)], ok = hold(e, "stun", C.shot, u); over(e, ok ? "🔫 警示鳴槍！" : "🔫 沒嚇到", "#ffe27a"); mark(e.x, e.y, 50, "#ffe27a", "gun"); }
    if (men("strat").length) { const mid = (k) => L.reduce((s, e) => s + e[k], 0) / L.length, z = posts() ? { x: mid("x"), y: mid("y") } : { x: W / 2, y: H * .52 }; b.strat = { ...z, r: C.zoneR, end: b.time + C.zone }; on("text", { x: z.x, y: z.y - 60, text: "🚩 軍師佈陣", color: "#9fe8ff", big: 1 }); }
    for (const u of men("detect")) { const e = L.reduce((m, x) => (x.hp > m.hp ? x : m)); addSt(e, "vuln", rounds("vuln", C.weakTime), { v: C.weak, src: u }); e.seen = b.time + C.weakTime; over(e, "🔍 看出弱點了！", "#ffe9a8"); mark(e.x, e.y, 46, "#ffe9a8", "ready"); }
    if (men("manga").length && chance(C.paper)) { for (let i = 0; i < 5; i++) b.papers.push(place()); over(men("manga")[0], "草稿被吹走了！", "#ffffff"); }
  }
  function done() {
    if (!going) return; going = false;
    for (const u of men("beauty")) { const l = alliesOf(u).sort((x, y) => x.hp / x.mh - y.hp / y.mh)[0]; if (!l) continue; heal(l, l.mh * .5, { quiet: 1, by: u }); if (l.man) gainMp(l, l.mm * back.beauty); over(l, "💄 補妝完成！", "#ffb0e0"); mark(l.x, l.y, 50, "#ffb0e0", "light"); }
  }
  /* b.sky：技能教學時一直是入夜、下雨。打木樁沒有開始和結束：動手就算開打，停手一陣子算打完 */
  function fight() { if (!going) begin(); last = b.time; }

  /* ---------- 重擊：回傳 true 表示不打出原本的重擊 ---------- */
  function heavy(u, amt) {
    if (posts()) fight();
    const k = u.sig, L = foesOf(u), once = () => { u.once ||= {}; if (u.once[k]) return false; return (u.once[k] = 1); };
    if (k === "strong") return lift(u, amt);
    more.heavy(u);
    if (k === "astro") { const l = (ffa ? [u] : b.units).filter((x) => x.man && x.alive && x.mp < x.mm).sort((x, y) => x.mp / x.mm - y.mp / y.mm)[0]; if (l) { over(l, "🔮 MP +" + gainMp(l, share(u, back.astro)), "#d8b8ff"); mark(l.x, l.y, 40, "#d8b8ff"); } }
    if (k === "lmage" && chance(C.holy)) { alliesOf(u).forEach((x) => heal(x, x.mh * .1, { by: u })); over(u, "☀️ 聖光", "#fff3a0"); mark(u.x, u.y, 160, "#fff3a0", "light"); }
    if (k === "bard" && L.length && once()) { over(u, "🎵 搖籃曲", "#c8b8ff"); mark(u.x, u.y, 420, "#c8b8ff", "mz_note", { dur: .9 }); L.forEach((e) => { if (chance(C.lull)) hold(e, "sleep", C.lullTime, u); else say(e, "沒睡著", "#cccccc"); }); }
    if (k === "dancer") { const t = L.filter((e) => !e.boss && !e.foe?.dummy && dist(e, u) < 420).sort((x, y) => dist(x, u) - dist(y, u))[0]; if (t && once()) { if (hold(t, "charm", C.charm, u)) { t.dance = true; over(t, "💗 被魅惑了！", "#ff8ad8"); mark(t.x, t.y, 60, "#ff8ad8", "light"); } } else if (!t && L.length && !u.once?.dancer) say(u, L.some((e) => e.boss) ? "BOSS 不受魅惑" : "木樁不受魅惑", "#ffb0e0"); }
    if (k === "idol" && L.length) { over(u, "🎤 大家一起唱！", "#ff9ad8"); mark(u.x, u.y, 420, "#ffd0f0", "mz_note", { dur: .9 }); L.forEach((e) => { if (!chance(C.sing)) return; e.singT = b.time + (e.man ? 1.5 : C.singTime); if (e.act && e.act.k !== "ult") stopAct(e, true); say(e, "🎵", "#ff9ad8", 1); }); }
    if (k === "pastry") {
      const a = point(u); let x = u.x, y = u.y; for (let d = 0; d < 230; d += 10) { const X = u.x + Math.cos(a) * d, Y = u.y + Math.sin(a) * d; if (!open(X, Y) || X < 20 || X > W - 20 || Y < 30 || Y > H - 12) break; x = X; y = Y; }
      const cake = { x, y, x0: u.x, y0: u.y, t0: b.time, end: b.time + .45 + C.cake }; b.cakes.push(cake); over(u, "🎂 蛋糕出爐！", "#ffc0d8");
      after(.45, () => foes(u).filter(small).forEach((e) => { if (chance(C.cakeP)) { if (e.man) { hold(e, "stun", 1.5, u); say(e, "😋", "#ffc0d8", 1); return; } e.cake = cake; if (e.act) stopAct(e, true); say(e, "😋", "#ffc0d8", 1); } }));
    }
    return false;
  }
  function lift(u, amt) {
    if (u.carry) { toss(u); return true; }
    const L = foesOf(u).filter((x) => small(x) && !x.leap && !x.lifted && !x.sky && dist(x, u) - x.rad < CFG.heavyArea).sort((x, y) => dist(x, u) - dist(y, u)), p = api.pointer(u) && api.locked(u, CFG.heavyArea), e = L.includes(p) ? p : L[0];
    if (!e) return false;
    grab(u, e, { amt }); over(u, "🏋️ 舉起來了！再重擊丟出去", "#ffd27a"); return true;
  }
  function grab(u, e, more) { stopAct(e, true); e.act = null; e.leap = null; e.lifted = u; u.carry = { e, end: b.time + C.lift, ...more }; mark(u.x, u.y, 60, "#ffd27a", "charge"); }
  /* 泰山壓頂：把敵人舉到頭上帶著走，5 秒後或按普攻丟出去；撞牆 v 倍、摔在地上 o.fall 倍、路上被砸到的 o.way 倍。BOSS、電腦隊友：回傳 false，用原本的打法 */
  function raise(u, t, base, v, o) {
    if (!self(u) || u.carry || !t?.alive || t.boss || t.foe?.fix || t.foe?.dummy || t.lifted || t.leap || dist(t, u) - t.rad > o.rng) return false;
    grab(u, t, { amt: base * o.way, art: { wall: base * v, fall: base * o.fall, st: o.st } }); over(u, "舉起來了！按普攻丟出去", "#ffd27a"); return true;
  }
  const throwNow = (u) => !!u.carry?.art && (toss(u), true);
  function toss(u) {
    const { e, amt, art } = u.carry; u.carry = null; if (!e.alive) return;
    const o = foesOf(u).filter((x) => x !== e && dist(x, u) < 420).sort((x, y) => dist(x, u) - dist(y, u))[0], a = api.pointer(u) ? point(u) : o ? Math.atan2(o.y - u.y, o.x - u.x) : u.face === 2 ? (u.dir > 0 ? 0 : Math.PI) : u.face ? -Math.PI / 2 : Math.PI / 2;
    b.thrown.push({ e, u, x: Math.cos(a) * C.toss, y: Math.sin(a) * C.toss, amt, art, t: 0, had: new Set([e]) }); over(u, "丟出去！", "#ffd27a"); on("swing", { u, i: 2 });
  }
  function drop(e) { e.lifted = null; e.z = 0; if (!e.fly && !open(e.x, e.y)) Object.assign(e, spot(e.x, e.y)); }
  function carry(dt) {
    for (const u of b.units) if (u.carry) { const { e, end } = u.carry; if (!e.alive || !u.alive) { u.carry = null; if (e.alive) drop(e); continue; } Object.assign(e, { x: u.x, y: u.y + 1, z: u.h * .95 + (u.z || 0), kx: 0, ky: 0 }); if (b.time >= end) toss(u); }
    for (const p of b.thrown) {
      const { e } = p; p.t += dt; let wall = false; const n = Math.max(1, Math.ceil(Math.hypot(p.x, p.y) * dt / 10));
      for (let i = 0; i < n && !wall; i++) { const x = e.x + p.x * dt / n, y = e.y + p.y * dt / n; if (!open(x, y) || x < 16 || y < 24 || x > W - 16 || y > H - 8) wall = true; else { e.x = x; e.y = y; } }
      e.z = 40 * Math.max(0, 1 - p.t);
      for (const x of foesOf(p.u)) if (!p.had.has(x) && dist(x, e) < x.rad + 24) { p.had.add(x); hit(p.u, x, p.amt, { type: "p", ...(p.art ? { skill: 1 } : { heavy: 1, fin: 1 }), sure: 1, kb: 200 }); }
      if (wall || p.t > 1 || !e.alive) { p.over = true; drop(e); if (e.alive) { over(e, wall ? "撞牆！" : "摔落！", "#ffd27a"); mark(e.x, e.y, 90, "#ffd27a", "explode"); if (p.art) { hit(p.u, e, wall ? p.art.wall : p.art.fall, { type: "p", skill: 1, sure: 1, kb: 0, el: p.u.el }); if (e.alive) addSt(e, p.art.st[0], p.art.st[1], { src: p.u }); } else hit(p.u, e, p.amt, { type: "p", heavy: 1, fin: 1, sure: 1, kb: 0 }); } }
    }
    b.thrown = b.thrown.filter((p) => !p.over);
  }

  /* ---------- 傷害 ---------- */
  const inZone = (e) => b.strat && b.time < b.strat.end && e.side === "e" && Math.hypot(e.x - b.strat.x, (e.y - b.strat.y) / .62) < b.strat.r;
  /* 打出去的倍率 */
  function mul(src, u, o) {
    let k = 1; if (inZone(u)) k *= 1.2; if (src && inZone(src)) k *= .8;
    if (src?.sig === "vamp" && b.night) k *= 1 + C.nightUp;
    if (src?.sig === "scholar" && b.reacts) k *= 1 + .1 * Math.min(5, b.reacts);
    return k * more.mul(src, u, o);
  }
  /* 式神代擋、機械師反彈：回傳 true 表示完全沒受傷 */
  function block(src, u, amt) {
    if (u.sig === "onmyo" && (u.st.suzaku || u.st.seiryu) && chance(C.proxy)) { say(u, "🪶 式神代擋！", "#ffcf6a"); mark(u.x, u.y, 40, "#ffcf6a"); const s = u.st.suzaku || u.st.seiryu; pets.act(s.src, u.st.suzaku ? "suzaku" : "seiryu", u, "guard"); return true; }
    if (u.sig === "mech" && u.guard && dist(src, u) >= 100) { over(u, "🛡️ 反彈！", "#9fe8ff"); mark(u.x, u.y, 44, "#9fe8ff", "parry"); on("orb", { a: u, b: src, col: "#9fe8ff" }); after(.12, () => hit(u, src, amt, { fixed: 1 })); return true; }
    return false;
  }
  /* 打中之後 */
  function after1(src, u, a, o) {
    if (o.dot) return; more.hurt(src, u, o);
    if (src?.man && (ffa ? u.side !== src.side : u.side === "e") && posts()) fight();
    /* 吸血鬼：打出的傷害有兩成變成自己的 HP；武士：被打就反擊一刀（迷宮的特殊能力） */
    if (src?.sig === "vamp" && src.alive && src.side !== u.side) heal(src, a * C.suck, { quiet: 1, by: src });
    if (u.sig === "samurai" && u.alive && src?.alive && src.side !== u.side && !o.fixed && !(u.ctT > b.time) && !api.stopped(u) && dist(src, u) - src.rad < C.backR) { u.ctT = b.time + C.backCd; after(.12, () => { if (!u.alive || !src.alive) return; on("counter", { u, t: src }); say(u, "反擊！", "#e0f0ff"); hit(u, src, power(u) * .9, { type: "p", fixed: 1 }); }); }
    const bell = u.st.thorn; if (bell?.src?.sig === "monk" && src && src !== u && src.side !== u.side && !bell.rung) {
      bell.bell = (bell.bell || 0) + 1; over(u, `噹！${bell.bell}`, "#ffd54a"); mark(u.x, u.y, 30 + bell.bell * 6, "#ffd54a", "parry");
      if (bell.bell >= 5) { bell.rung = true; over(u, "金鐘震波！", "#ffd54a"); mark(u.x, u.y, C.bell, "#ffd54a", "gong", { dur: .6 }); near(u.x, u.y, C.bell, foesOf(u)).filter(small).forEach((e) => { const d = dist(e, u) || 1; e.kx += (e.x - u.x) / d * 1100; e.ky += (e.y - u.y) / d * 1100; e.hurt = .3; }); }
    }
    if (!src?.man || src.side === u.side || !u.alive && src.sig !== "tmage") return;
    if (src.sig === "tmage" && b.rain && !o.cond && !(src.condT > b.time)) { const L = foesOf(src).filter((e) => e !== u); if (L.length) { src.condT = b.time + .6; over(u, "⚡ 雨水導電！", "#ffe86a"); L.forEach((e) => { on("chain", { a: u, b: e }); hit(src, e, a * .5, { type: "m", fixed: 1, chain: 1, cond: 1, el: "thunder" }); }); } }
    if (src.sig === "archer" && !o.skill && !o.fixed && src.lock !== u) { src.lock = u; if (self(src)) say(u, "鎖定", "#ff6a5a"); }
    if (!o.heavy) return;
    if (src.sig === "image" && chance(C.freeze) && hold(u, "freeze", 3, src)) over(u, "❄️ 冰凍！", "#bfeaff");
    if (src.sig === "thief" && !u.stolen) {
      u.stolen = true; const k = Math.floor(rng() * 3), big = u.boss ? 2 : 1; over(src, "🦝 偷到" + ["HP 藥水！", "MP 藥水！", "回魔香！"][k], "#e0c0ff"); mark(u.x, u.y, 34, "#b070ff", "ready");
      if (k === 0) heal(src, src.mh * .15 * big, { by: src }); else if (k === 1) src.mp = Math.min(src.mm, src.mp + src.mm * .3 * big); else faster(src, back.thief, big);
    }
  }
  /* 元素反應（學者） */
  function react() { if (!men("scholar").length || (b.reacts || 0) >= 5) return; b.reacts = (b.reacts || 0) + 1; for (const u of men("scholar")) say(u, `📖 傷害 +${b.reacts * 10}%`, "#ffe9a8"); }

  /* ---------- 操作 ---------- */
  /* 劍士第 3 下打出時開始算時間 */
  function third(u) { if (u.sig === "sword" && self(u) && !(u.s4cd > b.time)) { u.s4 = b.time; on("orb", { a: u, b: u, flash: 1 }); } }
  function fourth(u) {
    if (u.sig !== "sword" || !u.s4 || !self(u)) return false;
    const g = b.time - u.s4; if (g < .15 || g > .8 || u.act && u.act.k !== "atk" || u.hurt > .1 || u.z > 0 || api.stopped(u)) return false;
    u.s4 = 0; u.s4cd = b.time + C.fourthCd; const t = aim(u, 110);
    if (t) { const d = dist(u, t) - t.rad - 28; if (d > 6) u.dash = { x: (t.x - u.x) / dist(u, t) * d / .08, y: (t.y - u.y) / dist(u, t) * d / .08, t: .08 }; }
    u.act = { k: "atk", i: 2, t: 0, dur: .3, at: .09, go: () => { on("swing", { u, i: 2 }); over(u, "第 4 斬！", "#ffffff"); if (t?.alive) { mark(t.x, t.y, 40, "#ffffff", "crit"); hit(u, t, power(u) * .9, { type: "p", el: u.el, fin: 1, kb: 60 }); } } };
    return true;
  }
  /* 武士「⚡ 閃！」：有提示時翻滾不用等冷卻 */
  const flash = (u) => u.sig === "samurai" && u.flash?.until >= b.time && u.flash.e.alive;
  function rolled(u) {
    cook(u, "roll"); if (!flash(u)) return;
    const { e } = u.flash; u.flash = null; u.iv = Math.max(u.iv, .8); over(u, "⚔️ 完美閃避！", "#ffe27a"); on("dodge", { u });
    after(.34, () => { if (!e.alive || !u.alive) return; u.dir = Math.sign(e.x - u.x) || u.dir; on("counter", { u, t: e }); hit(u, e, power(u) * .9, { type: "p", fixed: 1 }); say(e, "反擊！", "#ffe27a", 1); });
  }
  /* 時空法師：空中再跳＝瞬移 */
  function blink(u) {
    if (u.sig !== "timemage" || !(u.z > 0) || u.back || !u.alive || api.stopped(u) || u.st.root) return false;
    const E = foesOf(u), R = E.length ? E : alliesOf(u).filter((x) => x !== u); if (!R.length) return false;
    let best = null, far = -1; for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) { const p = { x: 24 + (W - 48) * i / 14, y: 40 + (H - 56) * j / 14 }; if (!api.fits({}, p.x, p.y)) continue; const d = Math.min(...R.map((e) => dist(e, p))); if (d > far) { far = d; best = p; } }
    if (!best) return false;
    u.back = { x: u.x, y: u.y }; mark(u.x, u.y, 50, "#9fc0ff"); Object.assign(u, { ...best, z: 0, vz: 0, dash: null }); mark(u.x, u.y, 70, "#cfe0ff", "evade"); over(u, "⏳ 5 秒後回來", "#cfe0ff");
    after(C.blink, () => { const p = u.back; u.back = null; if (!u.alive || !p) return; mark(u.x, u.y, 50, "#9fc0ff"); Object.assign(u, { ...p, dash: null }); mark(u.x, u.y, 70, "#cfe0ff", "evade"); say(u, "⏳ 回到原地", "#cfe0ff"); });
    return true;
  }
  /* 主廚的下鍋順序：普攻、跳、翻滾 */
  function cook(u, k) { const q = u.cook; if (!q || !self(u)) return; if (q.seq[q.i] === k) { q.i++; mark(u.x, u.y, 24, "#ffd27a", "ready"); if (q.i >= 3) dish(u); } else q.i = q.seq[0] === k ? 1 : 0; }
  function dish(u) { u.cook = null; over(u, "🍲 極品料理！", "#ffd27a"); mark(u.x, u.y, 180, "#ffd27a", "light"); alliesOf(u).forEach((x) => { heal(x, x.mh * C.dish, { by: u }); addSt(x, "atkup", rounds("atkup", 10), { v: .2, src: u }); }); }
  /* 放招時：回傳 { ops, free, now }，free 不花 MP、now 不進冷卻 */
  function cast(u, slot, A) {
    const has = (f) => A.ops.some(f), burst = slot === "burst";
    if (u.sig === "smith" && has(([k, v]) => k === "B" && (v === "atkup" || v === "dr"))) {
      const free = !burst && chance(C.craft), up = chance(C.craft);
      if (free) over(u, "🔨 沒花到材料！", "#ffcf8a"); if (up) over(u, "🔨 再升一階！", "#ffd54a");
      return { free, now: free, ops: up ? A.ops.map(([k, v, o]) => (k === "B" && (v === "atkup" || v === "dr") ? [k, v, { ...o, v: (o?.v ?? .3) + .1 }] : [k, v, o])) : A.ops };
    }
    if (u.sig === "chef" && has(([k]) => k === "H")) {
      const free = !burst && chance(C.cookFree); if (free) say(u, "🍳 不花 MP", "#ffd27a");
      if (self(u)) u.cook = { seq: Array.from({ length: 3 }, () => ["atk", "jump", "roll"][Math.floor(rng() * 3)]), i: 0, end: b.time + C.cook }; else if (chance(.5)) after(1.5, () => u.alive && dish(u));
      return { free, ops: A.ops };
    }
    return { ops: A.ops };
  }
  /* 舉盾推怪：x、y 是這一格走了多少 */
  function push(u, x, y) {
    const m = Math.hypot(x, y); if (!u.guard || m < .1 || u.sig !== "guard" && u.sig !== "paladin") return; let n = 0;
    for (const e of foes(u)) { if (!small(e) || e.leap || e.lifted) continue; const dx = e.x - u.x, dy = e.y - u.y, d = Math.hypot(dx, dy); if (d > u.rad + e.rad + 14 || dx * x + dy * y < d * m * .4) continue; api.move(e, x * 1.15, y * 1.15); n++; }
    if (n && !(u.pushT > b.time)) { u.pushT = b.time + 1.2; say(u, "舉盾推進！", "#9fd0ff"); }
  }
  /* 守衛的長槍：普通攻擊刺中小型怪就擊退；BOSS、大型怪照原本 */
  const spear = (u, e, i) => u.sig === "guard" && small(e) ? C.spear[i] : 0, reach = (u) => u.sig === "guard" ? C.spearReach : 0;
  /* 神射手：往別的敵人方向走再射，就換目標 */
  function lockOn(u, r) {
    const l = u.lock; if (u.sig !== "archer" || !l || u.man && self(u) && api.input(u).aim && !api.input(u).aim.free) return null; const p = api.pointer(u), at = p && api.locked(u, r); if (at) return (u.lock = at); if (!l.alive || l.side === u.side || dist(l, u) > C.lock) { u.lock = null; return null; }
    if (p) { const a = api.angle(u, p), w = Math.atan2(l.y - u.y, l.x - u.x) - a; return l.hidden || Math.cos(w) < .7 ? null : l; }   // 滑鼠指別的方向就不追
    if (self(u) && Math.hypot(api.input(u).x, api.input(u).y) > .3) { const a = Math.atan2(api.input(u).y, api.input(u).x), off = (e) => Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - u.y, e.x - u.x) - a), Math.cos(Math.atan2(e.y - u.y, e.x - u.x) - a))), t = foesOf(u).filter((e) => dist(e, u) - e.rad < r && off(e) < .7).sort((x, y) => dist(x, u) - dist(y, u))[0]; if (t && off(l) > .7) return (u.lock = t); }
    return l.hidden ? null : l;
  }

  /* ---------- 敵人 ---------- */
  /* 回傳 true：這一格不能做別的事 */
  function foe(e, dt) {
    if (e.lifted) return true;
    if (e.singT > b.time) { if (!(e.noteT > b.time)) { e.noteT = b.time + .8; say(e, chance(.5) ? "🎵" : "🎶", "#ff9ad8"); } return e.act?.k !== "ult"; }
    if (e.cake) { const k = e.cake; if (b.time >= k.end) e.cake = null; else { const d = dist(e, k); if (d > e.rad + 22) { const [x, y] = api.towards(e, k); api.move(e, x * e.mv * dt, y * e.mv * dt); e.moving = "walk"; e.walk += e.mv * dt; e.dir = Math.sign(k.x - e.x) || e.dir; } return true; } }
    return false;
  }
  const slow = (e) => { let k = 1; if (inZone(e)) k *= .8; if (b.units.some((u) => u.sig === "mgirl" && u.alive && u.side !== e.side && u.act?.k === "cast" && dist(u, e) < C.charmR)) k *= .5; return k; };
  const walled = (e, x, y) => e.side === "e" && !e.fly && !e.boss && !e.lifted && b.trees.some((w) => { const d = Math.hypot(x - w.x, y - w.y); return d < 30 + e.rad && d < Math.hypot(e.x - w.x, e.y - w.y); });
  function killed(u) {
    more.killed(u);
    if (u.sig === "wood") { b.trees.push({ x: u.x, y: u.y, t0: b.time, end: b.time + C.tree }); over(u, "🌳 長出小樹！", "#8fe07a"); }
    if ((ffa || u.side === "e") && men("alchem").length && b.items.length < 5) b.items.push({ x: u.x, y: u.y, t0: b.time });
  }

  /* ---------- 煉丹小藥童的草藥：看被動 herbs，所以套用這招被動的人也會有 ---------- */
  const HERB = {
    heal: ["療傷草", "#ff8a9a", (u) => { const l = alliesOf(u).sort((x, y) => x.hp / x.mh - y.hp / y.mh)[0]; heal(l, l.mh * H1.heal, { by: u }); return l; }],
    mana: ["魔力草", "#8fc8ff", (u) => { const l = (ffa ? [u] : live("p")).filter((x) => x.man).sort((x, y) => x.mp / x.mm - y.mp / y.mm)[0], g = Math.min(l.mm - l.mp, l.mm * H1.mana); l.mp += g; say(l, "MP +" + Math.round(g), "#8fc8ff"); return l; }],
    weak: ["破防草", "#d8a0ff", (u) => { const e = foes(u).sort((x, y) => y.hp - x.hp)[0]; if (e) { addSt(e, "vuln", rounds("vuln", H1.weakTime), { v: H1.weak, src: u }); say(e, "破防！", "#d8a0ff", 1); } return e; }],
    wind: ["清風草", "#a8f0b8", (u) => { alliesOf(u).forEach((x) => heal(x, x.mh * H1.wind, { by: u })); mark(u.x, u.y, 170, "#a8f0b8"); return null; }],
    bomb: ["爆破草", "#ffb060"],
  }, H1 = CFG.herb, picker = (u) => u.tal.find((t) => t[0] === "herbs"), pickers = () => live("p").filter((u) => u.man && picker(u));
  function sprout(src) { const K = Object.keys(HERB).filter((k) => k !== "bomb" || b.herbs.filter((h) => h.k === "bomb").length < H1.bombMax), k = K[Math.floor(rng() * K.length)]; b.herbs.push({ ...place(), k, src, t0: b.time, end: k === "bomb" ? b.time + H1.fuse : Infinity }); }
  /* 長滿到 n 株 */
  function grow(n) { const src = pickers()[0] || b.units[0]; while (b.herbs.length < n) sprout(src); }
  function herbs() {
    for (const u of pickers()) { const [, every, most] = picker(u); if (!(u.herbT > b.time)) { u.herbT = b.time + every; if (b.herbs.length < most) sprout(u); } }
    if (!b.herbs.length) return;
    const boom = b.herbs.filter((h) => b.time >= h.end); b.herbs = b.herbs.filter((h) => b.time < h.end);
    for (const h of boom) {
      mark(h.x, h.y, H1.near, "#ff8a3c", "explode", { dur: .5 }); on("elem", { el: "fire", u: { x: h.x, y: h.y, h: 30 } });
      // 練習關的木樁有 99999 HP，用一般小怪的 HP 算
      near(h.x, h.y, H1.near, ffa ? foesOf(h.src) : foes()).forEach((e) => hit(h.src, e, (e.foe?.dummy && !e.post ? 100 * CFG.foeHp(b.foeLv) : e.mh) * (e.boss ? H1.bombBoss : H1.bomb), { fixed: 1, ig: 1, exact: 1 }));
    }
    const who = pickers();
    b.herbs = b.herbs.filter((h) => { if (h.k === "bomb") return true; const u = who.find((x) => hopZ(x) < 20 && Math.hypot(x.x - h.x, x.y - h.y) < 28); if (!u) return true; const [n, col, f] = HERB[h.k]; say(u, `採到${n}！`, col, 1); mark(h.x, h.y, 34, col, "ready"); const to = f(u); if (to && to !== u) on("orb", { a: u, b: to, col }); return false; });
  }
  /* 隊友會去採的草藥：用得到的先去，放了 8 秒還在就直接採 */
  function herb(u) {
    if (!b.herbs.length || !picker(u)) return null; const A = alliesOf(u), use = { heal: () => A.some((x) => x.hp < x.mh * .75), mana: () => (ffa ? A : live("p")).some((x) => x.man && x.mp < x.mm * .6), weak: () => foes(u).length > 0, wind: () => A.some((x) => x.hp < x.mh * .8), bomb: () => false };
    return b.herbs.filter((h) => h.k !== "bomb" && dist(h, u) < H1.go && (use[h.k]() || b.time - h.t0 > 8)).sort((x, y) => dist(x, u) - dist(y, u))[0];
  }

  /* ---------- 飛行物、每一格 ---------- */
  function proj(p) {
    if (p.o.pierce && p.src.sig === "fmage" && !p.wet) {
      const y = p.y + 6; if (api.water(p.x, y)) { p.wet = true; on("text", { x: p.x, y: p.y - 20, text: "火被水澆熄", color: "#9fd8ff" }); return; }
      if (!p.fire || Math.hypot(p.x - p.fire.x, y - p.fire.y) > 24) { p.fire = { x: p.x, y, src: p.src, t0: b.time, end: b.time + C.flame }; b.flames.push(p.fire); }
    }
    if (p.arc && p.t) { const q = 1 - Math.min(1, Math.hypot(p.t.x - p.x, p.t.y - p.y) / p.d); p.z = p.z0 + Math.sin(q * Math.PI) * Math.min(80, p.d * .3); }
  }
  const cycle = () => b.sky || b.time >= C.skyFirst && (b.time - C.skyFirst) % C.skyEvery < C.skyLast;
  const speed = (u) => (u.sig === "vamp" && b.night ? 1 + C.nightUp : 1) * more.speed(u);
  /* 隊友會順路去撿的東西 */
  const want = (u) => [...(u.sig === "alchem" ? b.items : []), ...b.papers].filter((p) => dist(p, u) < 150).sort((p, q) => dist(p, u) - dist(q, u))[0];
  const pick = (L, who, f) => L.filter((p) => { const u = who.find((x) => hopZ(x) < 20 && Math.hypot(x.x - p.x, x.y - p.y) < 26); if (u) f(u, p); return !u; });
  let itemT = 4;
  function tick(dt) {
    const c = cycle(), night = c && men("vamp").length > 0, rain = c && men("tmage").length > 0;
    if (night !== b.night) { b.night = night; if (night) for (const u of men("vamp")) { over(u, "🌙 入夜了！", "#ff9ab0"); mark(u.x, u.y, 60, "#c04060", "dark"); } }
    if (rain !== b.rain) { b.rain = rain; if (rain) for (const u of men("tmage")) { over(u, "🌧️ 下雨了！", "#9fd8ff"); mark(u.x, u.y, 60, "#9fd8ff", "mz_water"); } }
    for (const k of ["trees", "cakes", "flames"]) if (b[k].length) b[k] = b[k].filter((w) => b.time < w.end);
    if (b.strat && b.time >= b.strat.end) b.strat = null;
    if (going && !b.waves?.length && b.time - last > C.rest || going && b.waves?.length && posts() && foes().length && b.time - last > C.rest) done();
    if (men("alchem").length && b.time >= itemT) { itemT = b.time + C.item; if (b.items.length < 3) b.items.push({ ...place(), t0: b.time }); }
    b.items = pick(b.items, men("alchem"), (u) => { over(u, "吃掉藥瓶，MP +" + gainMp(u, share(u, back.alchem)), "#9be07a"); mark(u.x, u.y, 30, "#9be07a", "ready"); });
    if (b.papers.length) b.papers = pick(b.papers, live("p").filter((u) => u.man), (u) => { u.paper = (u.paper || 0) + 1; over(u, `撿回草稿，迴避 +${u.paper * 5}%`, "#ffffff"); mark(u.x, u.y, 30, "#ffffff", "ready"); });
    herbs(); more.tick(dt);
    // 火地板：同一隻每秒燒一次，疊在一起不加倍
    if (b.flames.length) for (const e of foes()) if (!e.fly && e.z < 10 && !(e.flameT > b.time)) { const f = b.flames.find((w) => w.src?.side !== e.side && Math.hypot(e.x - w.x, e.y - w.y) < e.rad + 14); if (f) { e.flameT = b.time + 1; hit(f.src, e, power(f.src) * C.flameMul, { type: "m", el: "fire", dot: 1 }); } }
    // 死亡宣告
    b.dooms = b.dooms.filter((q) => {
      if (!q.t.alive) {
        if (q.u.sig !== "dmage" || q.jumped) return false;
        const t = live(q.t.side).filter((e) => dist(e, q.t) < 420).sort((x, y) => dist(x, q.t) - dist(y, q.t))[0]; if (!t) return false;
        on("orb", { a: q.t, b: t, col: "#9a7cff" }); q.t = t; q.jumped = true; q.end += 2; over(t, "宣告轉移！", "#c9a8ff"); return true;
      }
      if (b.time < q.end) return true; q.go(q.t); return false;
    });
    for (const u of b.units) {
      if (u.dance) { if (!u.st.charm) u.dance = false; else if (!live(u.side).some((x) => !x.st.charm)) { delete u.st.charm; u.dance = false; say(u, "魅惑解除", "#ffb0e0"); } }
      if (u.cook && b.time > u.cook.end) u.cook = null;
      if (u.sig === "samurai" && u.guard && self(u) && !flash(u)) { const k = b.tele.find((x) => b.hits(x.side, u) && x.t > 0 && x.t <= .5 && !x.safe && !x.sam && x.src.alive && !x.nap && (x.shape === "none" ? dist(x.src, u) < 360 && x.src.foe?.moves.some((m) => m.k === "shot") && x.src.act?.k === "shot" : inside(x, u, 14))); if (k) { k.sam = true; u.flash = { e: k.src, until: b.time + k.t + .06 }; over(u, "⚡ 閃！", "#ffe27a"); mark(u.x, u.y, 52, "#ffe27a", "ready"); } }
    }
    carry(dt);
  }
  return { point, raise, throwNow, begin, done, heavy, mul, block, spear, reach, hurt: after1, react, third, fourth, flash, rolled, blink, cook, cast, push, lockOn, foe, slow, walled, killed, proj, speed, want, herb, grow, tick, dartAtk: more.dartAtk, noDart: more.noDart, dart: more.dart, boon: more.boon, pray: more.pray };
}
