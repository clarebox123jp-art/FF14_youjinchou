/* 遊戲手把（PS4／PS5、Switch、Xbox）：做法照小英雄幻境迷宮（muzha-test/game.html 的 GPD、padRun、padCapture、gpTick）。
   ‧ 對戰：左類比移動（推到底 1 秒開始跑）、右類比撥一下換鎖定的對象，按鍵見 ACTS；龍王有自己的一組
   ‧ 選單：十字鍵或左類比移動框框，確定／返回照各家習慣，L1／R1 切分頁，選單鍵＝開始、暫停、繼續（padmenu.js）
   ‧ 按鍵可以自訂，也可以設組合鍵（先按住 A 再按 B），存在 localStorage 的 padmap，只存跟預設不同的；設定視窗在 padset.js
   ‧ 最後一次用的是手把，畫面上的按鍵提示就換成手把的（keyname.js） */
import { setHow, how, padNames } from "./keyname.js";
import { menuTick, layerOf, hints } from "./padmenu.js";

/* [代號, 名稱, 預設按鈕]；按鈕編號是瀏覽器的標準配置 */
export const ACTS = {
  man: [["atk", "攻擊（按住 2 秒是重擊）", "2"], ["roll", "翻滾", "0"], ["jump", "跳", "3"], ["guard", "防禦（按住）", "6"], ["active1", "技能一", "4"], ["active2", "技能二", "5"], ["burst", "極限爆發", "7"], ["rescue", "急救倒下的隊友", "1"], ["sit", "坐下、站起來", "13"], ["next", "換鎖定的對象", "10"], ["free", "取消鎖定", "11"]],
  dragon: [["claw", "爪擊（按住連抓、摔人、落地）", "2"], ["breath", "龍息", "6"], ["tail", "甩尾", "4"], ["ripple", "震波", "5"], ["roar", "咆哮", "13"], ["homing", "追蹤彈", "11"], ["grab", "抓人", "1"], ["dash", "衝撞", "0"], ["flight", "飛天", "3"], ["sig", "招牌技", "7"], ["next", "換瞄準的對象", "10"], ["free", "取消瞄準", "12"]],
};
const KEEP = new Set([9, 16]);     // 選單鍵、首頁鍵固定給暫停
const N = { ps: ["✕", "○", "□", "△", "L1", "R1", "L2", "R2", "SHARE", "OPTIONS", "L3", "R3", "↑", "↓", "←", "→"], sw: ["B", "A", "Y", "X", "L", "R", "ZL", "ZR", "－", "＋", "左類比", "右類比", "↑", "↓", "←", "→"], xb: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "檢視", "選單", "LS", "RS", "↑", "↓", "←", "→"] };
export const KINDS = { ps: "PlayStation", sw: "Switch", xb: "Xbox" };
export const D = { on: false, has: false, kind: "xb", cap: null, prev: [], lat: null, lay: undefined, set: "man" };
const kindOf = (id = "") => (/xbox|xinput|045e/i.test(id) ? "xb" : /nintendo|pro controller|joy-?con|057e/i.test(id) ? "sw" : /dualsense|dualshock|wireless controller|054c|playstation/i.test(id) ? "ps" : "xb");
export const nameOf = (i) => { const n = N[D.kind][+i] || "鈕" + i; return /^[↑↓←→]$/.test(n) ? "十字" + n : n; };
export const short = (i) => (D.kind === "sw" && (i == 10 || i == 11) ? (i == 10 ? "LS" : "RS") : N[D.kind][+i] || String(i));

/* ---------- 自訂按鍵 ---------- */
let mine = (() => { try { const m = JSON.parse(localStorage.getItem("padmap")); return m && typeof m === "object" ? m : {}; } catch { return {}; } })();
const act = (set, id) => ACTS[set].find((a) => a[0] === id);
export const codeOf = (set, id) => mine[set]?.[id] ?? act(set, id)?.[2] ?? "";
export const longName = (c) => (c ? c.split("+").map(nameOf).join(" + ") : "沒有設定");
const table = {};
function rebuild() { for (const s in ACTS) { const E = ACTS[s].map(([id]) => ({ id, c: codeOf(s, id) })).filter((x) => x.c).map((x) => { const p = x.c.split("+").map(Number); return { id: x.id, m: p.length > 1 ? p[0] : -1, b: p.at(-1) }; }); table[s] = { E, mods: new Set(E.filter((x) => x.m >= 0).map((x) => x.m)) }; } }
rebuild();
const store = () => { try { localStorage.setItem("padmap", JSON.stringify(mine)); } catch { /* 存不了就只有這次有效 */ } rebuild(); setHow(how(), true); };
/* 換按鍵；別的動作已經在用同一顆就互換 */
export function setKey(set, id, c) {
  if (c.split("+").some((i) => KEEP.has(+i))) return "選單鍵固定用來暫停，不能設定。";
  const m = { ...mine[set] }, put = (k, v) => { if (v === act(set, k)[2]) delete m[k]; else m[k] = v; }, was = codeOf(set, id), other = ACTS[set].find((a) => a[0] !== id && codeOf(set, a[0]) === c);
  put(id, c); if (other) put(other[0], was); mine = { ...mine, [set]: m }; store();
  return `「${act(set, id)[1]}」改成 ${longName(c)}。${other ? `「${other[1]}」換成 ${longName(was)}。` : ""}`;
}
export function resetKeys(set) { mine = { ...mine }; delete mine[set]; store(); }
/* 錄新按鍵：先等全部放開，再記下依序按的鈕（最多兩顆），全部放開就存；選單鍵取消，10 秒沒按自動取消 */
export function capture(set, id, cb) { if (!D.has) return false; D.cap = { set, id, cb, ph: 0, seq: [], t: performance.now() }; return true; }
function capTick(B) {
  const c = D.cap, end = (t) => { D.cap = null; D.lat = B.slice(); c.cb(t); };
  if (performance.now() - c.t > 10000) return end("太久沒按，取消了。"); if (c.ph && B[9]) return end("取消了。");
  if (!c.ph) { if (!B.some(Boolean)) c.ph = 1; return; }
  B.forEach((x, i) => { if (x && !KEEP.has(i) && !c.seq.includes(i) && c.seq.length < 2) c.seq.push(i); });
  if (c.seq.length && !B.some(Boolean)) end(setKey(c.set, c.id, c.seq.join("+")));
}

/* 畫面上的叫法 */
padNames((id) => {
  if (id === "move") return "左類比"; if (id === "aim") return "右類比"; if (id === "heavy") return `按住 ${longName(codeOf("man", "atk"))} 2 秒`;
  const s = act("man", id) ? "man" : "dragon"; if (!act(s, id)) return ""; const n = longName(codeOf(s, id)); return id === "guard" ? `按住 ${n}` : n;
});
export const tag = (set, id) => { const c = codeOf(set, id); return c ? c.split("+").map(short).join("+") : ""; };

/* 推到底 1 秒才開始跑，跑起來後放鬆一點還會繼續跑（迷宮的規則，畫面上的搖桿也用這個） */
export function runner() { let t = 0, run = false; return (m) => { const now = performance.now(); if (run) { if (m > .9) return true; run = false; t = 0; return false; } if (m <= .985) { t = 0; return false; } if (!t) t = now; return (run = now - t >= 1000); }; }

/* g：{ stage, dragon(), down(k), up(k), move(x, y, 要不要跑), tilt(x, y) 傳回 true 就不當成換鎖定, stick(x, y), turn(方向), free(), start() } */
export function createPad(g) {
  const sent = new Set(), used = {}, run = runner(); let raf = 0, stick = false;
  const send = (k, on) => { if (on === sent.has(k)) return; on ? sent.add(k) : sent.delete(k); if (k === "next") { if (on) g.next(); } else if (k === "free") { if (on) g.free(); } else on ? g.down(k) : g.up(k); };
  const allUp = () => { for (const k of [...sent]) send(k, false); g.move(0, 0, false); if (stick) { stick = false; g.stick(0, 0); } };
  function fight(B, P) {
    const { E, mods } = table[D.set], hit = new Set(), want = {};
    for (const x of E) if (x.m >= 0) { const on = !!(B[x.m] && B[x.b]); if (on) { hit.add(x.m).add(x.b); used[x.m] = 1; } want[x.id] = on; }
    for (const x of E) if (x.m < 0) {
      if (mods.has(x.b)) { if (!B[x.b] && P[x.b] && !used[x.b]) { send(x.id, true); send(x.id, false); } if (!B[x.b]) used[x.b] = 0; continue; }   // 被拿來當組合鍵的那顆，放開時才算單按
      want[x.id] = !!B[x.b] && !hit.has(x.b) && !E.some((y) => y.m >= 0 && y.b === x.b && B[y.m]);
    }
    for (const k in want) send(k, want[k]);
  }
  function tick() {
    raf = requestAnimationFrame(tick); if (document.hidden) return;
    let p = null; try { const L = [...navigator.getGamepads()].filter((x) => x?.connected); p = L.find((x) => x.mapping === "standard") || L[0]; } catch { /* 瀏覽器不給用 */ }
    if (!p) { if (D.has) lost(); return; }
    const kind = kindOf(p.id); D.has = true; if (kind !== D.kind) { D.kind = kind; setHow(how(), true); }
    const B = p.buttons.map((b) => !!b && (b.pressed || b.value > .5)), A = p.axes, P = D.prev, ax = A[0] || 0, ay = A[1] || 0, m = Math.hypot(ax, ay), rx = A[2] || 0, ry = A[3] || 0, r = Math.hypot(rx, ry);
    if (B.some(Boolean) || m > .3 || r > .3) { if (how() !== "pad") { setHow("pad"); g.stage.classList.remove("touch"); } }
    D.prev = B.slice(); if (D.cap) return capTick(B);
    const L = layerOf(g.stage), S = g.dragon() ? "dragon" : "man"; if (S !== D.set) { allUp(); D.set = S; }
    if (L !== D.lay) { D.lat = B.slice(); allUp(); D.lay = L; if (!L) { document.documentElement.classList.remove("pad-nav"); document.activeElement?.blur?.(); } }   // 換畫面那一刻按著的鍵，要放開再按才算
    if (D.lat) { let any = false; D.lat.forEach((x, i) => { if (!x) return; if (B[i]) { B[i] = false; any = true; } else D.lat[i] = false; }); if (!any) D.lat = null; }
    const cf = D.kind === "xb" ? 0 : 1, edge = (i) => B[i] && !P[i];
    if (L) return menuTick(L, { B, edge, ax, ay, rx, ry, ok: cf, no: 1 - cf, stage: g.stage });
    if (edge(9) || edge(16)) { allUp(); return g.start(); }
    // 教學面板：十字鍵左右換步驟，只有說明的步驟按確定也能往下
    const ls = g.stage.querySelector(".bt-ls:not([hidden]) footer"); if (ls) { const [prev, next] = ls.querySelectorAll("button"); if (edge(14)) prev.click(); else if (edge(15) || edge(cf) && next.classList.contains("main")) { D.lat = B.slice(); next.click(); return; } }
    const rd = g.stage.querySelector(".bt-rd:not([hidden]) button:not([hidden])"); if (rd && edge(cf)) { D.lat = B.slice(); rd.click(); return; }     // 準備確認
    fight(B, P);
    if (m > .22) { const k = Math.min(1, (m - .22) / .7) / m; g.move(ax * k, ay * k, run(m)); } else { run(0); g.move(0, 0, false); }
    if (g.tilt?.(r > .2 ? rx : 0, r > .2 ? ry : 0)) { stick = true; return; }      // 詠唱中：右類比推目標圓圈，不換鎖定
    if (r > .6) { g.stick(rx / r, ry / r, !stick); stick = true; } else if (stick) { stick = false; g.stick(0, 0); }
  }
  function lost() { D.has = false; D.on = false; D.cap?.cb("手把拔掉了。"); D.cap = null; D.lay = undefined; allUp(); cancelAnimationFrame(raf); if (how() === "pad") setHow("key"); hints(g.stage); g.say("手把拔掉了"); }
  function found(e) { D.kind = kindOf(e.gamepad?.id); if (!D.on) { D.on = true; raf = requestAnimationFrame(tick); } D.has = true; setHow("pad", true); hints(g.stage); g.say(`已連接 ${KINDS[D.kind]} 手把`); }
  addEventListener("gamepadconnected", found);
  addEventListener("gamepaddisconnected", () => { let any = false; try { any = [...navigator.getGamepads()].some((x) => x?.connected); } catch { /* 沒有 */ } if (!any && D.on) lost(); });
  addEventListener("blur", allUp);
  addEventListener("keydown", (e) => { if (e.isTrusted) setHow("key"); }, true);
  addEventListener("pointerdown", (e) => { if (e.isTrusted) { setHow(e.pointerType === "mouse" ? "key" : "touch"); document.documentElement.classList.remove("pad-nav"); } }, true);
  setInterval(() => hints(g.stage), 350);
}
