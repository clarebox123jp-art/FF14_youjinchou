/* 一題的連線：主持人那台把大家的按鍵包成一格一格（每秒 15 格）寫進 game/<場>/r/<題>/f，每台電腦照順序播放，自己算（做法同 battle/online.js）。
   給 battle/play.js 的 net：make、send、press、advance、lead…；另外 host() 換主持人時接手、stop() 收線、round 是這一題（round.js） */
import { createLead } from "../battle/lead.js";
import { denied } from "../draw/net.js";
import { createRound, PER } from "./round.js";
import { encode, keyCh, seatCh, valid } from "./wire.js";
const STEP = 1000 * PER / 60;
/* 分頁被蓋住時一般計時器會變慢，用 Worker 才不會讓全場停下來 */
function ticker(f, ms) { try { const u = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`])), w = new Worker(u); URL.revokeObjectURL(u); w.onmessage = f; return () => w.terminate(); } catch { const t = setInterval(f, ms); return () => clearInterval(t); } }

/* o：{ net, base 這一題的路徑, room 房間路徑, uid, cfg（keys 是座位順序的裝置代號）, isHost(), here(uid) 在不在線上, answer() 主持人才有的答案, onAnswer(a), hint, old 上一題收線, round 換成別的規則（場景裡的 PVP 用 scenes/pvpround.js） } */
export function createLine(o) {
  const { net, base, cfg, uid } = o, me = cfg.keys.indexOf(uid), lead = createLead(), cur = { x: 0, y: 0 }; let S = null, all = [], at = 0, sub = 0, acc = 0, last = -1, dead = false, off = null, hosting = null, start = null, jit = 25, seq = 0, recent = [], sent = "", core = "", sentAt = 0, mine = [], seen = performance.now(), redone = false, dry = 0;
  const left = () => (all.length - at) * PER - sub;
  function one() {
    const f = sub ? null : all[at] || " "; if (f) { const c = f.match(/#(\d+)=(\w+)/); if (c && S.marks.has(+c[1]) && S.marks.get(+c[1]) !== c[2] && !redone) { redone = true; console.warn("ox sync", c[1]); return void setTimeout(o.redo); } }
    const u = me >= 0 && S.men[me], ux = u.x, uy = u.y; S.step(f); if (f && me >= 0) for (const t of f.split(";")) if (t[0] === seatCh(me) && t.length > 6) { const v = parse(t.slice(1)); lead.heard(v[0], v[1], ux, uy); }
    if (++sub === PER) { sub = 0; at++; }
  }
  const N = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", parse = (s) => { const d = N.indexOf(s[0]) * 62 + N.indexOf(s[1]); return [(Math.floor(d / 17) - 8) / 8, (d % 17 - 8) / 8]; };
  function arrive(k) { const t = performance.now() - k * STEP; if (start === null || t < start || t - start > 500) start = t; else start += .15; jit = Math.max(8, Math.min(250, t - start), jit * .985); }
  function advance(dt, hidden) {
    if (!hidden) seen = performance.now(); if (!S || dead) return;
    if (hidden || left() > 180) { S.mute = true; const t = performance.now(); while (left() > 6 && performance.now() - t < 30) one(); S.mute = false; if (left() > 180) o.hint("追上進度中…", 400); return; }
    const err = (performance.now() - start - jit - 6) / STEP * PER - (at * PER + sub); acc += dt * 60 * (err > 24 ? 2 : Math.max(.7, Math.min(1.5, 1 + err * .06))); dry += dt;
    while (acc >= 1) { if (left() <= 0) { acc = 0; break; } acc--; dry = 0; one(); }
  }
  /* 主持人：收大家的按鍵、包格子 */
  function compose() {
    const ins = {}, had = {}, live = cfg.keys.map((k, i) => !cfg.seats[i].bot); let k = last + 1, due = performance.now(), mark = 0, first = true, sentA = -1;
    const read = (u, s) => { const [a, b = ""] = String(s).split("~"); if (!valid(a)) return; const x = (ins[u] ||= { id: -1, press: "" }), L = b.split(",").filter(Boolean).map((q) => q.split(".")); x.now = a; if (first) x.id = Math.max(-1, ...L.map((q) => +q[0])); for (const [id, c] of L) if (+id > x.id && /^[0-9]$/.test(c)) { x.id = +id; if (x.press.length < 5) x.press += c; } };
    const offIn = net.on(`${o.room}/in`, (v) => { for (const [u, s] of Object.entries(v || {})) read(u, s); first = false; });
    const end = ticker(() => {
      const now = performance.now(); if (now - seen > 300) advance(0, true); if (!o.up()) { due = now; return; } if (now - due > 1000) due = now - STEP;
      for (; due <= now; due += STEP) {
        const L = [];
        cfg.keys.forEach((u, i) => {
          if (cfg.seats[i].bot) return; const c = seatCh(i), a = o.here(u); if (a !== live[i]) { live[i] = a; L.push((a ? "+" : "-") + c); had[u] = ""; } if (!a) return;
          const x = u === uid ? { now: encode(cur), press: mine.join("") } : ins[u]; if (!x?.now || x.now === had[u] && !x.press) return; L.push(c + x.now + x.press); had[u] = x.now; if (u === uid) mine = []; else x.press = "";
        });
        if (S.ph === "wait" && k - sentA > 15) { const a = o.answer(); if (a) { sentA = k; L.push("!" + a); o.onAnswer(a); } }
        const m = [...S.marks.keys()].at(-1); if (m && m !== mark) { mark = m; L.push(`#${m}=${S.marks.get(m)}`); }
        net.set(`${base}/f/${String(k++).padStart(6, "0")}`, L.join(";")).catch((e) => (denied(e) ? 0 : console.error(e)));
      }
    }, 12);
    return () => { end(); offIn(); };
  }
  const X = {
    get round() { return S; }, me, cfg, gate: () => null, rows: () => [], sure: () => true, free: () => null, take() {}, unit: (i) => S?.men[i], get lag() { return lead.lag; },
    make(on) { S = (o.round || createRound)(cfg, on); const b = S.b; b.me = S.men[me] || S.men[0]; b.watch = me < 0; return b; },
    /* 收格子；重算時用手上已經有的格子，不用再下載 */
    go(frames) { if (frames) { all = frames.slice(); last = all.length - 1; start = performance.now() - last * STEP; redone = true; } off = net.onAdd(base + "/f", 0, (k, v) => { if (+k === last + 1) { last = +k; arrive(last); all.push(v || " "); } }); setTimeout(X.host, 0); }, get frames() { return all; },
    host() { if (hosting && !o.isHost()) { hosting(); hosting = null; } if (dead || hosting || !o.isHost()) return; hosting = compose(); },
    lead(dt) { if (me < 0) return () => {}; lead.step(S.b, dt, dry > .3); return lead.show(S.b); },
    send(i) {
      Object.assign(cur, S.b.peace ? { ...i, guard: false, atk: false, hold: null, aim: null } : i); if (me < 0 || dead) return; const e = encode(cur), v = parse(e); lead.key(v[0], v[1]); if (hosting) return;
      /* 方向、按鍵變了馬上送，只有瞄準的位置變就等 1/6 秒 */
      const s = `${e}~${recent.join(",")}`, c = e.slice(0, 3) + recent.at(-1), now = performance.now(); if (s === sent || now - sentAt < (c !== core ? 30 : 160)) return; sent = s; core = c; sentAt = now; net.set(`${o.room}/in/${uid}`, s).catch((x) => console.error(x));
    },
    press(k) { const c = keyCh(k); if (me < 0 || !c) return; if (k === "roll" || k === "atk" && !S.b.peace && S.b.me.z <= 0) lead.root(); mine.push(c); if (mine.length > 5) mine.shift(); seq = Math.max(seq + 1, Math.round(net.now()) % 1e9); recent.push(`${seq}.${c}`); recent = recent.slice(-4); },
    advance, stop() { dead = true; hosting?.(); hosting = null; off?.(); },
  };
  return X;
}
