/* 戰鬥中的聊天：自己打字、自動發話、電腦隊友說話（隊友對話照小英雄迷宮 game.html 的 allyChatTick 改寫）。預設台詞在 data/talk.js，會員自己改的對白在 lines.js
   const T = createTalk({ stage, view, live, release })
     T.bind(b, intros)      每次開打前呼叫；intros 是 loadIntros() 的結果，用來讀會員自己改過的一句話和喜好
     T.on(type, data)       引擎的事件；T.tick(b) 每格；T.clear() 離開對戰
     T.hear(u, text, auto)  連線時收到別人的話；T.send = (u, text, auto) => {} 這台有人說話時會呼叫，由連線程式送出
     T.mine = (u) => boolean  這台電腦替誰自動發話。連線時一定要改成「自己，房主再加電腦補位的人」，才不會替真人說話
   ‧ 打的字是白色泡泡；自動發話是淡綠色泡泡，紀錄裡標「自動」，讓人看得出不是本人打的
   ‧ 文字一律先過 clean()，只用 textContent 和 canvas 顯示，不能放 HTML */
import { mpUse } from "./cost.js";
import { REPLY } from "./data/talk.js";
import { CTRL, MAX, clean, duo, duoOf, linesOf, roleOf } from "./lines.js";
export { MAX, clean, linesOf, roleOf };

const GAP = .8;                                   // 同一個人兩句話至少隔幾秒（打字和連線收到的都算）
const split = (s) => (s ? s.split("|") : []);

export function createTalk({ stage, view, live, release, rng = Math.random }) {
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const set = (() => { try { return { me: false, pals: true, ...JSON.parse(localStorage.getItem("battleTalk")) }; } catch { return { me: false, pals: true }; } })();
  const T = { send: () => {}, mine: (u) => u === b?.me || !!u.ai };
  let b = null, intros = new Map(), clock = 0, was = 0, next = 0, chat = 0, quiet = 0, last = "", jobs = [], mem = new Map();

  /* ---------- 畫面 ---------- */
  const log = el("div", "tk-log"), input = el("input"), go = el("button", "", "送出"), form = el("form", "tk-form", input, go), meB = el("button", "tk-sw"), palB = el("button", "tk-sw"), box = el("section", "tk", log, form, el("div", "tk-set", meB, palB)), open = el("button", "tk-open", "聊天");
  box.setAttribute("aria-label", "聊天"); input.type = "text"; input.maxLength = MAX; input.autocomplete = "off"; input.enterKeyHint = "send"; input.placeholder = "按 Enter 打字說話"; input.setAttribute("aria-label", "說話，最多 40 字"); meB.type = palB.type = open.type = "button"; open.setAttribute("aria-expanded", "false");
  meB.title = "開啟後，你的角色會依戰況和會員介紹自動說話。台詞是網站擬的。"; palB.title = "電腦操作的隊友要不要說話";
  stage.querySelector("#hint").before(box); stage.querySelector(".bt-top").prepend(open);
  const paint = () => { for (const [x, on, n] of [[meB, set.me, "自動發話"], [palB, set.pals, "隊友說話"]]) { x.textContent = `${n}：${on ? "開" : "關"}`; x.setAttribute("aria-pressed", on); } };
  const flip = (k) => { set[k] = !set[k]; try { localStorage.setItem("battleTalk", JSON.stringify(set)); } catch { /* 不能存就只用這一次 */ } paint(); };
  const show = (v) => { box.classList.toggle("on", v); open.setAttribute("aria-expanded", v); };
  const away = () => { input.blur(); show(false); };
  meB.onclick = () => { flip("me"); if (set.me && b) { quiet = 0; plan(b.me, "start", 2); } meB.blur(); }; palB.onclick = () => { flip("pals"); palB.blur(); };
  open.onclick = () => { const v = !box.classList.contains("on"); show(v); if (v) input.focus(); else open.blur(); };
  function line(u, text, auto) {
    const p = el("p", u === b.me ? "me" : "", el("b", "", u.name), ...(auto ? [el("i", "", "自動")] : []), text); log.append(p); while (log.children.length > 30) log.firstChild.remove(); log.scrollTop = log.scrollHeight;
    p.animate?.([{ opacity: 1 }, { opacity: 1, offset: .85 }, { opacity: .45 }], { duration: 12000, fill: "forwards" });
  }

  /* ---------- 說話 ---------- */
  const of = (u) => { if (!mem.has(u)) mem.set(u, { at: -99, heard: -99, said: [], low: false, half: false, full: false, dry: -99, ctl: -99 }); return mem.get(u); };
  function speak(u, text, auto) { of(u).at = clock; view.speak(u, text, Math.min(5, 2.2 + [...text].length * .08), auto ? "auto" : "typed"); line(u, text, auto); }
  /* 這台電腦現在可以替這個人自動說話嗎 */
  const auto = (u) => T.mine(u) && (u === b.me ? set.me && clock >= quiet : set.pals);
  /* rank：0 閒聊、1 戰況、2 一定要說；太密就不說 */
  function say(u, ev, rank = 0) {
    if (!b || !u || !auto(u)) return false; const m = of(u);
    if (clock < next + [2.6, 1, .2][rank] || clock < m.at + [8, 3.5, 1][rank]) return false;
    if (chatter(u, ev)) return true;
    const all = linesOf(u, ev, intros.get(u.name)), fresh = all.filter((x) => !m.said.includes(x) && x !== last), L = fresh.length ? fresh : all; if (!L.length) return false;
    const text = L[Math.floor(rng() * L.length)]; tell(u, text); return true;
  }
  /* 搭檔也在場上：一半以上的機會改說兩人的對話，對方過一下接話（對方是真人而且沒開自動發話就不接） */
  function chatter(u, ev) {
    const n = u.man && duoOf(u.name), p = n && b.units.find((x) => x.man && x !== u && x.name === n && (x.alive || b.over)); if (!p) return false;
    const L = duo(u.name, ev).filter(([x]) => !of(u).said.includes(x)); if (!L.length || !odds(.7)) return false;
    const [a, r] = L[Math.floor(rng() * L.length)]; tell(u, a); jobs.push({ at: clock + 1.7, u: p, text: r }); return true;
  }
  function tell(u, text) { const m = of(u); m.said = [...m.said, text].slice(-5); last = text; next = chat = clock; speak(u, text, true); T.send(u, text, true); }
  const plan = (u, ev, rank = 0, wait = 0) => { if (u) jobs.push({ at: clock + wait, u, ev, rank }); };
  /* 挑一個人來說：最久沒說話的優先；not 是不要挑的人 */
  const one = (not, ok = () => true) => b.units.filter((u) => u.man && u.alive && !u.hidden && u !== not && auto(u) && ok(u)).sort((p, q) => of(p).at - of(q).at || rng() - .5)[0];
  const odds = (p) => rng() < p;

  const EV = {
    wave: ({ n }) => { const big = b.units.some((u) => u.boss && !u.post && u !== b.me); if (n === 1) { b.units.filter((u) => u.man || u === b.me).forEach((u, i) => i < 3 && plan(u, "start", 2, .6 + i * 1.3)); if (big) plan(one(), "boss", 1, 5.5); } else plan(one(), big ? "boss" : "wave", 1, .5); },
    buff: ({ L, k, u }) => { if (!u?.man || k === "buff") return; const hurt = L.filter((x) => x !== u && (!x.alive || x.hp < x.mh * .55)); if (!hurt.length) return; plan(u, "heal", 1); plan(hurt[0], "thank", 1, 1.4); },
    cast: ({ u, slot }) => { if (slot === "burst" && (u.man || u === b.me)) plan(u, "burst", 1); },
    kill: ({ u, src }) => { if (u.man) { plan(u, "down", 2, .3); plan(one(u), "save", 1, 1.8); if (src === b.me && !src.man) plan(src, "kill", 1, .6); } else if (src?.man && !u.boss && odds(.3)) plan(src, "kill"); },
    revive: ({ u }) => plan(u, "back", 2, .3), down: ({ u }) => { plan(u === b.me ? u : one(), "fell", 1, .2); },
    dodge: ({ u }) => { if (odds(.45)) plan(u, "dodge"); }, guard: ({ u, perfect }) => { if (perfect && odds(.45)) plan(u, "guard"); },
    big: ({ t }) => (t ? t.man && plan(t, "aim", 1) : plan(one(null, (u) => u.tank) || one(), "raid", 1)), ult: ({ u }) => plan(u === b.me ? u : one(), u === b.me ? "burst" : "ult", 1, u === b.me ? 0 : .3),
    dragon: ({ k, t, u }) => { if (k === "grab" && t) plan(t, "grab", 2, .2); else if (k === "part") plan(u === b.me ? u : one(), "part", 1, .2); },
    status: ({ u, ty, fresh }) => { if (!u.man || !fresh || !CTRL.includes(ty) || clock < of(u).ctl + 5) return; of(u).ctl = clock; plan(u, ty, 1, .15); },
    hint: ({ u, text }) => { if (u?.man && /^MP /.test(text)) dry(u); },
    over: ({ r }) => { jobs = []; const men = b.units.filter((u) => u.man || u === b.me).filter(auto).sort((p, q) => q.alive - p.alive || of(p).at - of(q).at); men.slice(0, r === "win" ? 2 : 1).forEach((u, i) => plan(u, u.man ? r : r === "win" ? "lose" : "win", 2, .1 + i * .9)); },
  };
  /* MP 不足：按了放不出來，或 MP 曾經夠用、現在兩招主動都放不起。20 秒內只說一次；剛開打 MP 還沒累積不算 */
  const dry = (u) => { const m = of(u); if (clock > m.dry + 20) { m.dry = clock; plan(u, "nomp", 1, .1); } };
  const costs = (u) => ["active1", "active2"].map((k) => u.arts?.[k]).filter((a) => a && !a.p && a.mp > 0).map((a) => mpUse(a, u.mm));
  const level = (u) => {
    const m = of(u), p = u.hp / u.mh; if (!u.alive) { m.low = m.half = false; return; }
    if (p > .65) m.half = false; if (p > .3) m.low = false;
    if (p < .1 && !m.low) { m.low = m.half = true; plan(u, "low", 2); } else if (p < .5 && !m.half) { m.half = true; plan(u, "half", 1); }
    if (!u.man) return; const c = costs(u); if (!c.length) return; if (u.mp >= Math.max(...c)) m.full = true; else if (m.full && u.mp < Math.min(...c)) { m.full = false; dry(u); }
  };
  /* 有人打字：偶爾有一位電腦隊友回話，叫到名字的優先 */
  function answer(from, text) {
    if (b.over) return; const others = b.units.filter((u) => u.man && u.alive && u.ai && u !== from && auto(u)); if (!others.length) return;
    const called = others.find((u) => text.includes(u.name) || text.includes([...u.name].slice(0, 2).join(""))), k = REPLY.findIndex(([re]) => re.test(text)); if (!called && k === REPLY.length - 1 && !odds(.4)) return;
    const healer = REPLY[k][2] && others.find((u) => roleOf(u) === "heal"), u = called || healer || one(from, (x) => x.ai); if (!u) return;
    const L = split(REPLY[k][2] && roleOf(u) === "heal" ? REPLY[k][2] : REPLY[k][1]); jobs.push({ at: clock + 1 + rng() * .6, u, text: L[Math.floor(rng() * L.length)] });
  }
  function typed(raw) {
    const text = clean(raw); if (!text || !b) return true; const m = of(b.me); if (clock < m.heard + GAP) return false;
    m.heard = clock; quiet = clock + 12; chat = clock; speak(b.me, text, false); T.send(b.me, text, false); answer(b.me, text); return true;   // 自己打字後，12 秒內不自動發話
  }
  T.hear = (u, raw, isAuto = false) => { const text = clean(raw); if (!b || !u || !text || u === b.me) return; const m = of(u); if (clock < m.heard + GAP) return; m.heard = clock; chat = clock; if (isAuto) next = clock; speak(u, text, !!isAuto); if (!isAuto) answer(u, text); };
  T.on = (t, d) => { if (b) EV[t]?.(d); };
  T.tick = () => {
    if (!b) return; const now = performance.now(); clock += Math.min(.1, was ? (now - was) / 1000 : 0); was = now; T.run();
  };
  /* 時間到的話拿出來說；HP、MP 的判斷 */
  T.run = () => {
    const due = jobs.filter((j) => j.at <= clock).sort((p, q) => (q.rank ?? 2) - (p.rank ?? 2)); jobs = jobs.filter((j) => j.at > clock);
    for (const j of due) if (j.text) { if ((j.u.alive || b.over) && auto(j.u)) tell(j.u, j.text); } else if (j.u.alive || j.ev === "down" || b.over) say(j.u, j.ev, j.rank);
    if (b.over) return;
    for (const u of b.units) if (u.man || u === b.me) level(u);
    if (clock > chat + 11 && clock > 6) { chat = clock - 5; const u = one() || (auto(b.me) && !b.me.man ? b.me : null); if (u) say(u, "idle"); }
  };
  T.bind = (x, info = new Map()) => { b = x; intros = info; clock = was = next = chat = quiet = 0; next = -9; jobs = []; mem = new Map(); log.replaceChildren(); away(); };
  T.clear = () => { b = null; jobs = []; away(); };
  Object.defineProperty(T, "clock", { get: () => clock, set: (v) => { clock = v; } });
  Object.assign(T, { typed, set });

  /* ---------- 鍵盤：Enter 開始打字，再按 Enter 送出，Esc 不說了 ---------- */
  input.addEventListener("focus", () => { release(); show(true); });
  input.addEventListener("blur", () => setTimeout(() => { if (!box.contains(document.activeElement)) show(false); }, 150));
  for (const t of ["keydown", "keyup"]) box.addEventListener(t, (e) => { if (e.target !== input) return; e.stopPropagation(); if (t === "keydown" && e.key === "Escape" && !e.isComposing) { e.preventDefault(); away(); } });   // 打字時按鍵不要變成遊戲操作；選字中的 Esc 留給輸入法
  form.addEventListener("submit", (e) => { e.preventDefault(); if (typed(input.value)) { input.value = ""; away(); } });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) e.preventDefault(); });   // 選字中的 Enter 不送出
  addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.repeat || e.isComposing || !live() || e.ctrlKey || e.altKey || e.metaKey) return; const a = document.activeElement;
    if (a && a !== document.body && stage.contains(a) && a.matches("button, select, input") && a.matches(":focus-visible")) return;   // 用 Tab 選到按鈕時，Enter 是按按鈕
    e.preventDefault(); show(true); input.focus();
  });
  paint(); return T;
}
