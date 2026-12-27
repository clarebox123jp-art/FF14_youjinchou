/* 你畫我猜的規則計算：不碰畫面也不碰資料庫，每個人的畫面都用同一套算法得到同樣的分數。 */
import { BANKS } from "./words.js";
export const SECS = [20, 120], TOTAL = [3, 40], SEATS = 50, PICK = 15, SHOW = 9;
export const DEFAULTS = { title: "", secs: 80, total: 10, max: SEATS, hint: true, banks: ["mob", "mount", "emote", "food"] };
/* 「作畫參考」關閉時，題庫清單裡多一個 noref 記號（資料庫規則只收固定欄位，題庫清單可以放短字串） */
export const NOREF = "noref", hasRef = (set) => !(set?.banks || []).includes(NOREF), bankNames = (set) => (set?.banks || []).filter((b) => b !== NOREF).map(bankName).join("、");
export const bankName = (id) => id === "own" ? "房主新增" : BANKS.find((b) => b.id === id)?.name || "";

/* 比對答案前先統一寫法：全形半形、大小寫、標點、常見異體字 */
const SAME = Object.fromEntries([..."臺台麪麵裏里裡里豔艷喫吃牀床峯峰祕秘鍊煉鏈煉佈布週周羣群啟啓衆眾綫線託托"].reduce((a, c, i, s) => (i % 2 || a.push([c, s[i + 1]]), a), []));
export const norm = (s) => s.normalize("NFKC").toLowerCase().replace(/[^0-9a-z\u3400-\u9fff\u3040-\u30ff]/g, "").replace(/./gu, (c) => SAME[c] || c);
/* 差一點點：編輯距離 1，或答案有一半以上猜到了 */
export function near(guess, word) {
  const a = norm(guess), b = norm(word); if (!a || a === b || b.length < 2) return false;
  if (b.length >= 3 && a.length * 2 >= b.length && a.length >= 2 && b.includes(a)) return true;
  if (Math.abs(a.length - b.length) > 1 || (b.length < 3 && a.length !== b.length)) return false;
  let i = 0, x = a.length - 1, y = b.length - 1; while (i < a.length && a[i] === b[i]) i++;
  while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
  return x - i < 1 && y - i < 1;
}
const letter = (c) => /[0-9A-Za-z\u3400-\u9fff\u3040-\u30ff]/.test(c);
export const mask = (w) => [...w].map((c) => letter(c) ? "○" : c).join("");
/* 提示：過一半時給一個字，四個字以上在剩四分之一時再給一個；一定會留至少一個字不說 */
export function hintPlan(w) {
  const at = [...w].map((c, i) => letter(c) ? i : -1).filter((i) => i >= 0), n = at.length >= 4 ? 2 : at.length >= 2 ? 1 : 0, out = [];
  for (let k = 0; k < n; k++) out.push({ at: k ? .75 : .5, i: at.splice(Math.floor(Math.random() * at.length), 1)[0] });
  return out;
}
export const ownWords = (t) => [...new Set((t || "").split(/[\s,，、;；]+/).map((x) => x.slice(0, 20)).filter((x) => norm(x)))].slice(0, 200);
/* 這間房的題目清單：cut＝房主刪掉的內建題目、own＝房主新增的題目。存成房間的 own 一個字串，
   資料庫規則只讓房主和輪到的畫家讀；字串另外打散，畫家看網路請求也不會直接看到題目。 */
const ALL = BANKS.flatMap((b) => b.words.map((raw) => norm(raw.split("|")[0]))), B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const stir = (s) => s.replace(/[^]/g, (c) => String.fromCharCode(c.charCodeAt(0) ^ 0x155));
export const newList = () => ({ cut: new Set(), own: [] });
export function packList({ cut, own }) {
  if (!cut.size && !own.length) return null;
  let bits = ""; if (cut.size) for (let i = 0; i < ALL.length; i += 6) { let n = 0; for (let j = 0; j < 6; j++) n = n * 2 + (cut.has(ALL[i + j]) ? 1 : 0); bits += B64[n]; }
  return "2" + stir(`${bits}\n${own.join(" ")}`);
}
export function openList(t) {
  if (!t) return newList(); if (t[0] !== "2") return { cut: new Set(), own: ownWords(t) };
  const s = stir(t.slice(1)), at = s.indexOf("\n"), cut = new Set();
  [...s.slice(0, at)].forEach((c, i) => { const n = B64.indexOf(c); for (let j = 0; j < 6; j++) if (n >> (5 - j) & 1 && ALL[i * 6 + j]) cut.add(ALL[i * 6 + j]); });
  return { cut, own: ownWords(s.slice(at + 1)) };
}
/* 這間房會出的題目：選到的題庫扣掉刪除的，再加上房主新增的 */
export function wordPool(set, { cut, own }) {
  const seen = new Set(), pool = [], add = (raw, c) => { const [w, ...a] = raw.split("|"), k = norm(w); if (!seen.has(k) && (c === "own" || !cut.has(k))) { seen.add(k); pool.push({ w, a, c }); } };
  for (const b of BANKS) if (set.banks?.includes(b.id)) b.words.forEach((w) => add(w, b.id));
  own.forEach((w) => add(w, "own")); return pool;
}
export function pickWords(set, list, used, n = 3) {
  const no = new Set(used.map(norm)), pool = wordPool(set, list);
  let left = pool.filter((x) => !no.has(norm(x.w))); if (!left.length) left = pool;
  const out = []; while (out.length < n && left.length) out.push(left.splice(Math.floor(Math.random() * left.length), 1)[0]);
  return out;
}
export const answers = (x) => Object.fromEntries([x.w, ...(x.a || [])].map(norm).filter(Boolean).map((k) => [k, true]));

/* 輪到誰畫：畫最少次的人先，次數一樣就照入座順序；盡量不讓同一個人連畫兩題 */
export const order = (players) => Object.entries(players || {}).map(([uid, p]) => ({ uid, ...p })).sort((a, b) => a.at - b.at || (a.uid < b.uid ? -1 : 1));
export function nextBy(players, log = []) {
  const on = order(players).filter((p) => p.on), done = (u) => log.filter((x) => x === u).length, last = log[log.length - 1];
  const min = Math.min(...on.map((p) => done(p.uid))), pool = on.filter((p) => done(p.uid) === min);
  return (pool.find((p) => p.uid !== last) || on.find((p) => p.uid !== last) || on[0])?.uid;
}
/* 分數：第一個猜中 10 分，之後依序少 1 分，最少 5 分；畫的人每有一人猜中得 2 分，最多 10 分 */
export function turnScore(turn, by) {
  const got = Object.entries(turn?.ok || {}).sort((a, b) => a[1] - b[1]), out = {};
  got.forEach(([u], i) => { out[u] = Math.max(5, 10 - i); });
  if (got.length) out[by] = Math.min(10, got.length * 2);
  return out;
}
export function scores(turns, log = []) {
  const sum = {}; log.forEach((by, i) => { for (const [u, p] of Object.entries(turnScore(turns?.[i + 1], by))) sum[u] = (sum[u] || 0) + p; });
  return sum;
}
export function ranking(players, sum) {
  const l = order(players).map((p) => ({ ...p, pts: sum[p.uid] || 0 })).sort((a, b) => b.pts - a.pts);
  l.forEach((p, i) => { p.rank = i && l[i - 1].pts === p.pts ? l[i - 1].rank : i + 1; }); return l;
}
/* 最受歡迎的畫：拿到最多「讚」的那一題（同票都算） */
export function bestTurns(turns, log = []) {
  const n = log.map((by, i) => ({ n: i + 1, by, like: Object.keys(turns?.[i + 1]?.like || {}).length })), top = Math.max(0, ...n.map((x) => x.like));
  return top ? n.filter((x) => x.like === top) : [];
}
