/* 最愛的招式和技能組：跟著玩家走，每位玩家一份。選單的畫面在 class.js 和 kitview.js，這裡只管資料
   ‧ kit.favs                 最愛的招式 ["職業.招式欄位", …]，新加的在最前面
   ‧ kit.sets                 技能組，最多 SETS 套：{ n 名稱, cls, passive, active1, active2, burst（寫法和 memberClass 相同）, add 六項能力各加幾點，{} 是不換配點 }
   ‧ kit.on                   目前用的是第幾套（-1 是沒有），只記在這台裝置
   ‧ await syncKit(M)         登入後和資料庫對齊；M 是 openMember() 的結果
   ‧ saveKit(M)               存檔，回傳 true 表示存進資料庫，false 表示只存在這台裝置
   ‧ onKit(fn)                內容變動時呼叫
   存放：Firestore memberKit/<登記的完整 ID>，只有本人和管理者讀得到。沒有登記、連不上時存在這台裝置，下次對齊時補存。
   資料庫裡每套是一個字串（pack），七行：名稱、職業、四格、六項配點。規則的 kitOk() 和這裡的上限相同，改了要兩邊一起改。 */
export const SETS = 5, SETNAME = 12;
const KEY = "skillKit", SLOTS = ["passive", "active1", "active2", "burst"], STAT = ["str", "int", "dex", "mnd", "vit", "spd"], subs = new Set();
export const kit = { favs: [], sets: [], on: -1 };
let meta = { t: 0, who: "", dirty: false };      // t 最後修改的時間、who 屬於哪一位、dirty 還沒存進資料庫

const text = (v) => (typeof v === "string" ? v : "");
export const setName = (s) => [...text(s).replace(/[|\n\r]/g, "").trim()].slice(0, SETNAME).join("");
const cleanSet = (s) => ({ n: setName(s?.n) || "技能組", cls: text(s?.cls), ...Object.fromEntries(SLOTS.map((k) => [k, text(s?.[k])])), add: STAT.every((k) => Number.isInteger(s?.add?.[k])) ? Object.fromEntries(STAT.map((k) => [k, s.add[k]])) : {} });
const pack = (s) => [s.n, s.cls, ...SLOTS.map((k) => s[k]), STAT.filter((k) => k in s.add).map((k) => s.add[k]).join()].join("\n");
const unpack = (v) => { if (typeof v !== "string") return v; const [n, cls, passive, active1, active2, burst, add] = v.split("\n"), a = add ? add.split(",") : []; return { n, cls, passive, active1, active2, burst, add: Object.fromEntries(a.map((x, i) => [STAT[i], +x])) }; };
const clean = (d) => ({ favs: [...new Set((Array.isArray(d?.favs) ? d.favs : text(d?.favs).split(" ")).filter((x) => /^[a-z0-9]{2,12}\.(passive|active1|active2|burst)$/.test(x)))], sets: (Array.isArray(d?.sets) ? d.sets : []).slice(0, SETS).map((s) => cleanSet(unpack(s))) });
const same = (a, b) => JSON.stringify(cleanSet(a)) === JSON.stringify(cleanSet(b));
const tell = () => { for (const f of subs) f(); };
export const onKit = (f) => { subs.add(f); return () => subs.delete(f); };

function read() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (!d) return; Object.assign(kit, clean(d), { on: d.sets?.[d.on] ? d.on : -1 }); meta = { t: +d.t || 0, who: text(d.who), dirty: !!d.dirty }; } catch { /* 壞掉的資料就當作沒有 */ }
}
export const keepKit = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...kit, ...meta })); } catch { /* 無痕模式存不了就算了 */ } };
read(); addEventListener("storage", (e) => { if (e.key === KEY) { read(); tell(); } });

const nameOf = (M) => M?.user?.name || "";
async function push(M) {
  const t = meta.t;
  try {
    await M.F.setDoc(M.ref("memberKit", nameOf(M)), { favs: kit.favs.join(" "), sets: kit.sets.map((s) => pack(cleanSet(s))), at: M.F.serverTimestamp() });
    if (meta.t === t) { meta.dirty = false; keepKit(); } return true;
  } catch (e) { console.warn("memberKit", e.code || e); return false; }
}
export async function saveKit(M) {
  meta.t = Date.now(); meta.dirty = true; if (!meta.who || meta.who === nameOf(M)) keepKit(); tell();
  if (!nameOf(M)) return false;
  if (meta.who !== nameOf(M)) return (await syncKit(M)) && !meta.dirty;      // 還沒和資料庫對齊過，先對齊，才不會蓋掉別台裝置存的
  return push(M);
}
/* 對齊的順位：這台裝置有還沒存進去、而且比較新的修改就存上去；第一次登記的裝置把兩邊合在一起；其他情況用資料庫的 */
export async function syncKit(M) {
  const who = nameOf(M); if (!who) return false;
  let s; try { s = await M.F.getDoc(M.ref("memberKit", who)); } catch (e) { console.warn("memberKit", e.code || e); return false; }
  const d = s.data(), cloud = clean(d), at = d?.at?.toMillis?.() || 0, first = !meta.who, was = kit.sets, now = kit.sets[kit.on];
  if (meta.who && meta.who !== who) { Object.assign(kit, cloud); meta.dirty = false; }
  else if (first) {
    const more = kit.sets.filter((a) => !cloud.sets.some((b) => same(a, b))), favs = [...new Set([...kit.favs, ...cloud.favs])];
    meta.dirty = more.length > 0 || favs.length > cloud.favs.length; kit.favs = favs; kit.sets = [...cloud.sets, ...more].slice(0, SETS);
  } else if (!meta.dirty || at > meta.t) { Object.assign(kit, cloud); meta.dirty = false; }
  if (kit.sets !== was) kit.on = now ? kit.sets.findIndex((x) => same(x, now)) : -1;
  meta.who = who; if (!meta.dirty) meta.t = at; keepKit(); tell();
  return meta.dirty ? push(M) : true;
}

export const isFav = (code) => kit.favs.includes(code);
export const flipFav = (code) => { kit.favs = isFav(code) ? kit.favs.filter((x) => x !== code) : [code, ...kit.favs]; };
