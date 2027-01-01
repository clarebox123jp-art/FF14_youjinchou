/* 把會員寫的技能文字讀成引擎看得懂的動作（ops），再用白話寫回來給會員核對。
   readArt(名稱, 效果, 欄位, 職業) → { n, ops, mp, cd, el, magic, guess }；describe(招式) → 「系統讀成」的那句話。
   讀不懂就用 config.js 的 art 預設值；所有倍率、次數、秒數都有上限。 */
import { CFG } from "./config.js";
import { cdOf, priceOf } from "./cost.js";
import { PETS, petOf } from "./data/pets.js";
import { OPS as MORE, STATES, TAL as GIFT } from "./data/orig.js";
import { secs, secsOld, rounds } from "./engine.js";

const A = CFG.art, ZH = { 一: 1, 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const N = "(\\d+(?:\\.\\d+)?|[一兩二三四五六七八九十])";
const num = (s) => ZH[s] ?? parseFloat(s);
const cap = (v, a, b) => Math.max(a, Math.min(b, v));
export const EL = { fire: "火", water: "水", ice: "冰", wind: "風", thunder: "雷", earth: "土", grass: "草", light: "光", dark: "暗" };
const EL_RE = [["thunder", /雷|閃電|電擊|電流/], ["ice", /冰|寒|霜|雪|凍/], ["fire", /火|炎|焰|燃|灼|燒|熔|爆裂/], ["water", /水|海|浪|雨|潮/], ["wind", /風|嵐|颶|羽/], ["dark", /暗|闇|黑|冥|影|死神|惡魔|詛咒/], ["light", /光|聖|天使|女神|神之|星|陽|月/], ["grass", /草|木|花|葉|藤|樹|森|自然/], ["earth", /土|岩|石|沙|大地|地震|山/]];
export const ST = { stun: "暈眩", freeze: "冰凍", sleep: "睡眠", para: "麻痺", charm: "魅惑", confuse: "混亂", root: "定身", magic: "封印招式", blind: "失明", slow: "緩速", weak: "攻擊變弱", vuln: "受傷加重", burn: "燃燒", poison: "中毒", wet: "濕身", nobuff: "有利失效", atkup: "攻擊提高", haste: "加速", dr: "減傷", evade: "閃避", regen: "再生", invinc: "無敵", deathless: "不會倒下", thorn: "反彈傷害", pure: "免疫不利", critup: "暴擊提高", taunt: "嘲諷", blood: "嗜血", suzaku: "朱雀庇佑", seiryu: "青龍助攻", fortune: "轉禍為福", quick: "冷卻加速", ambush: "下一擊必定暴擊", hide: "隱身", float: "飄在空中", tireless: "不耗耐力", boost: "速度加倍", staup: "耐力恢復加倍", mpup: "自然回 MP 加快", idle: "休眠", bleed: "出血", noheal: "無法恢復 HP", ...Object.fromEntries(Object.entries(STATES).map(([k, x]) => [k, x[0]])) };
const BAD_RE = [["stun", /暈眩|眩暈|擊暈|昏迷|昏厥|暈倒/], ["freeze", /冰凍|凍結|結冰|冰封/], ["sleep", /睡眠|催眠|沉睡|睡著|昏睡/], ["para", /麻痺|麻痹|感電/], ["charm", /魅惑|迷惑|誘惑/], ["confuse", /混亂/], ["root", /束縛|定身|止步|無法移動|纏繞|禁錮/], ["magic", /沉默|封印|無法(?:使用|施放)(?:技能|招式|魔法)/], ["blind", /失明|致盲|目眩|命中率?(?:下降|降低|減少)/], ["burn", /燃燒|灼燒|灼傷|燒傷|點燃/], ["poison", /中毒|劇毒|毒素|猛毒|流血|出血|持續傷害/], ["slow", /緩速|減速|遲緩|速度(?:下降|降低|減少|變慢)/], ["wet", /濕身|潮濕/]];

function target(s, prev) {
  if (/全體(?:友方|隊友|隊員|我方|成員)|(?:友方|我方|隊友|隊員|小隊)(?:全體|全員|所有人)|全隊|所有(?:友方|隊友|隊員|我方|人的)|大家|周圍(?:的)?(?:隊友|友方)|小隊/.test(s)) return "all";
  if (/(?:HP|血量|生命值?)?(?:最低|最少)|(?:一|1|單)(?:名|位|個|體)?(?:的)?(?:友方|隊友|隊員|我方)|指定(?:的)?(?:友方|隊友)|目標(?:友方|隊友)/i.test(s)) return "low";
  if (/自己|自身|本人|自我/.test(s)) return "self";
  if (/隊友|友方|我方/.test(s)) return "all";
  return prev;
}
const wide = (s) => /全體(?:敵|目標)|敵(?:方|人)全體|所有(?:敵|目標)|範圍|周圍|附近|前方|扇形|直線|圓形|全場|群體|多個|一片|全部敵/.test(s);
const chanceOf = (s) => { const m = s.match(/(\d+(?:\.\d+)?)\s*[%％]\s*(?:的)?(?:機率|概率|機會|幾率)/) || s.match(/(?:機率|概率|機會|幾率)\s*(?:為|是)?\s*(\d+(?:\.\d+)?)\s*[%％]/); return m ? cap(m[1] / 100, .01, 1) : null; };
const pctOf = (s) => { const m = s.replace(/\d+(?:\.\d+)?\s*[%％]\s*(?:的)?(?:機率|概率|機會|幾率)/g, "").match(/(\d+(?:\.\d+)?)\s*[%％]/); return m ? m[1] / 100 : null; };
const timeOf = (s) => { const t = s.replace(new RegExp(`每(?:隔)?${N}?\\s*秒`, "g"), ""); const m = t.match(new RegExp(`${N}\\s*秒`)); if (m) return num(m[1]); const r = s.match(new RegExp(`${N}\\s*回合`)); return r ? num(r[1]) * CFG.old.round : null; };
const hitsOf = (s) => { const m = s.match(new RegExp(`${N}\\s*(?:連擊|連斬|連射|連發|連打|段|次|下|發|刀|拳|劍|箭|槍)(?!序)`)); return m ? cap(Math.round(num(m[1])), 1, A.maxHits) : 1; };

/* 消耗、冷卻、詠唱先讀走，剩下的才是效果 */
function costs(text) {
  let mp = null, cd = null, cast = null, s = text;
  const take = (re, f) => { s = s.replace(re, (...m) => { f(m); return "，"; }); };
  take(/(?:消耗|耗費|花費|需要|耗)(?:量)?\s*[:：為]?\s*(\d+)\s*(?:點)?\s*(?:的)?\s*(?:MP|魔力|法力|魔)(?:值)?/i, (m) => mp = +m[1]);
  if (mp === null) take(/(?:MP|魔力|法力)\s*(?:值)?\s*(?:消耗|花費|耗費)?\s*[:：為]?\s*(\d+)(?!\s*[%％\d])/i, (m) => mp = +m[1]);
  if (mp === null) take(/(?:消耗|耗)\s*(\d+)(?!\s*[%％\d])/i, (m) => mp = +m[1]);
  take(new RegExp(`(?:發動成功後)?(?:有|需要?)?\\s*${N}\\s*秒\\s*(?:的)?\\s*(?:冷卻|CD)(?:時間)?`, "i"), (m) => cd = num(m[1]));
  if (cd === null) take(new RegExp(`(?:冷卻|CD)(?:時間)?\\s*[:：為是]?\\s*${N}\\s*(?:秒|s)?`, "i"), (m) => cd = num(m[1]));
  if (cd === null) take(new RegExp(`(?:冷卻|CD)(?:時間)?\\s*[:：為是]?\\s*${N}\\s*分鐘?`, "i"), (m) => cd = num(m[1]) * 60);
  take(new RegExp(`(?:詠唱|施法|集氣|蓄力)(?:時間)?\\s*[:：為是]?\\s*${N}\\s*秒`), (m) => cast = cap(num(m[1]), .1, 4));
  return { mp, cd, cast, s };
}

export function readArt(name, effect, slot, job) {
  const full = `${name}，${effect || ""}`, { mp, cd, cast, s } = costs(String(effect || "").normalize("NFKC")), burst = slot === "burst", passive = slot === "passive";
  const el = EL_RE.find(([, re]) => re.test(full))?.[0] || "", D = burst ? A.burst : slot === "active2" ? A.active2 : A.active, maxM = burst ? A.maxBurst : A.maxMult;
  const magic = job.kind === "magic" || /魔法|詠唱|法術|咒/.test(full), sm = magic ? { s: 1 } : {};
  const ops = passive ? readPassive(s, job, cd, sm) : readActive(s, D, maxM, job, sm);
  let guess = false;
  if (!ops.length) { guess = true; ops.push(...fallback(full, slot, D, job, sm)); }
  // 寫到召喚的招式：場上會出現一隻召喚獸，由牠去打；沒有攻擊的就陪在旁邊 8 秒
  if (!passive && /召喚|召來|喚出/.test(full)) { const k = petOf(full, el || job.el), p = ops.filter((x) => x[0] === "P"); p.forEach((x) => { x[2].pet = k; }); if (!p.length) ops.unshift(["V", k, { sec: 8 }]); }
  // 只有名稱有寫屬性時，也會套用；沒寫就用職業的屬性
  const free = burst || passive, P = free ? { mp: 0 } : mp != null ? { mp: cap(mp, 0, A.maxMp) } : priceOf(ops, D.mp), wait = cd == null ? cdOf(P.raw ?? P.mp, D.cd * CFG.cdMul) : Math.max(CFG.cost.minCd, cap(cd, A.minCd, A.maxCd) * CFG.cdMul);
  return { n: name, d: effect || "", ops, ...P, cd: free ? 0 : wait, el: el || job.el || "", magic: !passive && magic, ...(cast ? { cast } : {}), guess };
}

function readActive(text, D, maxM, job, sm) {
  const ops = [];
  let tgt = null, foe = null, lastHurt = null, lastHeal = null, revive = false;
  // 「再生」「每 2 秒恢復 5%」常和前一句黏在一起，先切開
  const parts = text.replace(/[`~*]/g, "").replace(/(並且|並|然後|接著|同時|再(?!生)|且|還會|以及)/g, "，").replace(/[（）()「」『』【】\[\]]/g, " ").split(/[，,。；;、！!\n]+/).map((x) => x.trim()).filter(Boolean);
  const all = text;
  parts.forEach((p, i) => {
    const t = target(p, tgt); if (t !== tgt) { tgt = t; }
    const who = tgt || (job.healer ? "low" : "self"), v = pctOf(p), pr = chanceOf(p), sec = timeOf(p) ?? (i + 1 < parts.length && /^(?:持續|維持|效果)/.test(parts[i + 1]) ? timeOf(parts[i + 1]) : null);
    const enemy = /敵|目標|對方|對手|怪/.test(p); if (enemy) foe = p;
    const isWide = wide(p) || (!enemy && foe && wide(foe));
    const buff = (ty, dv, dsec, to = who) => ops.push(["B", ty, { r: rounds(ty, cap(sec ?? dsec, 1, ty === "invinc" ? A.maxInv : A.maxBuff)), ...(dv != null ? { v: cap(dv, .01, ty === "atkup" ? 1.5 : ty === "evade" || ty === "dr" ? .8 : 1.5) } : {}), t: to }]);
    let used = false;
    /* 復活 */
    if (/復活|救起|救回|喚醒倒下|起死回生/.test(p)) { revive = true; used = true; if (lastHeal) lastHeal[2].rev = 1; }
    /* 溢出的治療變護盾 */
    if (/溢出|溢補|過量|超出/.test(p) && /盾|結界|屏障/.test(p)) { const h = ops.filter((o) => o[0] === "H"); h.forEach((o) => (o[2].over = 1)); if (h.length) return; }
    /* 吸血 */
    if (/吸血|吸取(?:生命|HP|血)|(?:傷害|轉化|轉換).{0,8}(?:轉化|轉換|變成|變為|恢復|回復).{0,6}(?:HP|血|生命)/i.test(p) && (lastHurt || /傷害/.test(p))) { const o = lastHurt?.[2]; if (o) { o.lif = cap(v ?? .3, .05, 1); return; } }
    /* 每 N 秒恢復、再生 */
    const every = p.match(new RegExp(`每(?:隔)?${N}?\\s*秒`));
    const healing = /恢復|回復|治療|治癒|補血|回血|療癒|再生/.test(p) && !/傷害.{0,4}(?:轉|變)/.test(p);
    if (healing && /MP|魔力|法力|能量/i.test(p) && !/HP|血|生命/i.test(p)) { const n = p.match(/(\d+)\s*(?:點)?\s*(?:MP|魔力|法力|能量)/i); ops.push(["M", v ?? (n ? cap(+n[1], 1, 50) : .3), { t: who, ...(v != null || !n ? { of: "m" } : {}) }]); return; }
    if (healing && (every || /再生|持續(?:恢復|回復|治療|回血)/.test(p))) {
      const before = p.slice(0, every ? every.index : p.search(/再生|持續/)), first = pctOf(before);
      if (first && /恢復|回復|治療|補|回血/.test(before)) ops.push(lastHeal = ["H", cap(first, .01, A.maxHeal), { of: "m", t: who }]);
      const rate = every ? pctOf(p.slice(every.index)) : first ? null : v, gap = every?.[1] ? num(every[1]) : 1;
      ops.push(["B", "regen", { r: rounds("regen", cap(sec ?? 10, 1, A.maxBuff)), v: cap((rate ?? .03 * gap) / gap, .005, .2), t: who }]); return;
    }
    if (/(?:治療|治癒|恢復|回復)威力/.test(p) && v != null) { ops.push(lastHeal = ["H", cap(v, .1, maxM), { s: 1, t: tgt || (job.healer ? "low" : "self"), ...(revive ? { rev: 1 } : {}) }]); used = true; }
    else if (healing) { ops.push(lastHeal = ["H", v != null ? cap(v, .01, A.maxHeal) : 1.2, { ...(v != null ? { of: "m" } : {}), t: tgt || (job.healer ? "low" : "self"), ...(revive ? { rev: 1 } : {}) }]); used = true; }
    /* 解除不利／拆掉有利 */
    if (/(?:解除|淨化|清除|移除|消除|驅散).{0,8}(?:不利|負面|異常|減益|debuff|狀態)/i.test(p) && !/敵/.test(p) && !/有利|增益/.test(p)) { ops.push(["C", 99, { t: who }]); used = true; }
    if (/(?:解除|清除|移除|消除|驅散|拆|剝奪).{0,8}(?:有利|增益|強化|buff)/i.test(p)) { ops.push(["E", 3, { all: 1 }]); used = true; }
    /* 護盾 */
    if (/護盾|盾牌|防護罩|結界|屏障|魔罩/.test(p) && !/無視|破/.test(p)) { ops.push(["S", v != null ? cap(v, .02, 1) : .25, { of: "m", t: tgt || "self" }]); used = true; }
    /* 有利狀態 */
    if (/無敵|免疫(?:所有|一切|全部)?傷害|不受(?:任何)?傷害/.test(p)) { buff("invinc", null, 3); return; }
    if (/免疫.{0,6}(?:不利|負面|異常|控制|狀態)|霸體/.test(p)) { buff("pure", null, 8); used = true; }
    if (/不會(?:倒下|死亡|死)|不死|免死|保底/.test(p)) { buff("deathless", null, 5); used = true; }
    if (/(?:受到|承受)(?:的)?(?:所有|物理|魔法)?(?:的)?傷害.{0,4}(?:減|降|-|下降)|減傷|減免|防禦力?.{0,5}(?:提|增|上升|\+|強化)|(?:減少|降低|減輕)(?:受到|承受|所受)?(?:的)?(?:\d+\s*%)?(?:的)?(?:受到的)?傷害|物防|魔防/.test(p) && !(enemy && /敵.{0,6}(?:攻擊|造成)/.test(p))) { buff("dr", v ?? .3, 10); return; }
    if (/(?:受到|承受|所受)(?:的)?傷害.{0,4}(?:增|提|加重|\+|上升)|易傷|破甲|破防|防禦力?.{0,5}(?:降|減|下降|削弱)|(?:降低|減少|削弱).{0,6}防禦/.test(p)) { ops.push(["D", ["vuln", rounds("vuln", cap(sec ?? 8, 1, A.maxBuff)), pr, cap(v ?? .25, .05, 1)], isWide ? { all: 1 } : {}]); return; }
    if (/(?:攻擊力?|威力|造成(?:的)?傷害|傷害|力量|魔力|智力).{0,6}(?:提高|提升|增加|增強|上升|強化|\+)|(?:提高|提升|增加|增強|強化).{0,8}(?:攻擊力?|威力|傷害|輸出|力量)/.test(p)) { buff("atkup", v ?? .3, 10); return; }
    if (/(?:敵|對方|目標).{0,8}(?:攻擊力?|威力|傷害).{0,6}(?:降|減|下降|削弱)|虛弱|攻擊力(?:下降|降低|減少)/.test(p)) { ops.push(["D", ["weak", rounds("weak", cap(sec ?? 8, 1, A.maxBuff)), pr, cap(v ?? .3, .05, .8)], isWide ? { all: 1 } : {}]); return; }
    if (/暴擊|會心|爆擊/.test(p) && /提|增|上升|\+|必定|必/.test(p)) { buff("critup", /必/.test(p) ? 1 : v ?? .25, 10); used = true; }
    if (/加速|(?:移動|攻擊|詠唱|施法)?速度.{0,5}(?:提|增|上升|加快|\+)|冷卻(?:時間)?.{0,4}(?:縮短|減少)/.test(p)) { buff("haste", null, 10); used = true; }
    if (/(?:閃避|迴避|閃躲|回避)/.test(p)) { buff("evade", v ?? .4, 8, tgt || "self"); used = true; }
    if (/反彈|反射|反傷|荊棘/.test(p)) { buff("thorn", v ?? .5, 10, tgt || "self"); return; }
    if (/嘲諷|挑釁|仇恨|吸引(?:敵|火力|攻擊|所有|全)/.test(p)) { ops.push(["T", 1, { r: cap(sec ?? 6, 1, 15) / CFG.round }]); used = true; }
    if (/(?:聚集|集中|拉到|拉近|吸到|牽引|吸附)/.test(p)) { ops.push(["G", 1, {}]); used = true; }
    /* 不利狀態：接在上一個攻擊後面，沒有攻擊就單獨施放 */
    const bad = BAD_RE.filter(([k, re]) => re.test(p) && !(k === "magic" && /解除/.test(p)) && !/免疫|解除|淨化|清除/.test(p)).map(([k]) => [k, rounds(k, cap(sec ?? secsOld(k, 1), .5, ["burn", "poison", "slow", "blind", "wet"].includes(k) ? 15 : A.maxControl)), pr, null, 1]);
    /* 攻擊 */
    const mult = p.match(new RegExp(`${N}\\s*倍`)), power = p.match(/威力\s*[:：為]?\s*(\d+)/), hitWord = /傷害|攻擊|打擊|斬|砍|轟|射|刺|擊|砸|爆|召喚|撞|踢|揍/.test(p) && !/攻擊力|被攻擊|受到(?:傷害|攻擊)|無法攻擊|擊退$|擊倒後/.test(p);
    if (!used && hitWord && !(bad.length && v == null && !mult && lastHurt)) {
      const n = hitsOf(p), rnd = /隨機/.test(p), ar = isWide || wide(p);
      if (/^每(?:次|下|段|擊|發|刀)/.test(p) && lastHurt && v != null) { lastHurt[1] = cap(v, .1, maxM * 1.5 / (lastHurt[2].n || 1)); if (bad.length) lastHurt[2].st = bad; return; }
      let m = v ?? (mult ? num(mult[1]) : power ? power[1] / 100 : null);
      if (m == null) m = (ar ? D.area : D.mult) / Math.sqrt(n);
      m = cap(m, .1, maxM); if (n > 1 && m * n > maxM * 1.5) m = maxM * 1.5 / n;
      const o = { ...sm, ...(n > 1 ? { n } : {}), ...(/無視(?:護盾|防禦)|貫穿|穿透/.test(all) ? { ig: 1 } : {}), ...(/擊退|擊飛|吹飛|震退/.test(all) ? { kb: 260 } : {}), ...(ar && /周圍|自身|自己/.test(p) ? { self: 1, rad: 170 } : {}) };
      if (/召喚/.test(p)) { ops.push(["P", [["x", cap(m / 2, .2, 2), { n: 1, ...sm }]], { every: 2, n: cap(Math.round((sec ?? 12) / 2), 1, 10) }]); return; }
      ops.push(lastHurt = [rnd ? "x" : ar ? "a" : "h", m, o]); used = true;
    }
    if (bad.length) { if (lastHurt) { const o = lastHurt[2]; o.st = [...(o.st || []), ...bad]; } else ops.push(["D", bad, isWide || /敵人$|全/.test(p) ? { all: 1 } : {}]); }
    else if (/召喚/.test(p) && !used) ops.push(["P", [["x", 1, { n: 1, ...sm }]], { every: 2, n: 6 }]);
  });
  if (revive && !lastHeal) ops.push(["R", pctOf(text) != null ? cap(pctOf(text), .1, 1) : .3]);
  return ops.slice(0, 8);
}

/* 被動：平常自動生效 */
function readPassive(s, job, cd, sm) {
  const out = [], v = pctOf(s), pr = chanceOf(s), team = /友方|隊友|全隊|我方|全體|大家|隊員/.test(s);
  if (/不會(?:倒下|死)|免死|撐住|致命|重傷|瀕死|復活|浴火重生|保留1/.test(s)) { out.push(team ? ["teamGuts", pr ?? .3, cd ?? 20, v ?? 0] : ["guts", pr ?? 1, v ?? .3, cd ?? 9999]); return out; }
  if (/(?:受到|承受)(?:的)?.{0,4}傷害.{0,4}(?:減|降|-)|減傷|減免|防禦力?.{0,4}(?:提|增|上升|\+)|減少.{0,8}傷害/.test(s)) out.push([team ? "teamDr" : "in", 1 - cap(v ?? .12, .02, .5)]);
  if (/閃避|迴避|閃躲/.test(s)) out.push([team ? "teamEvade" : "evade", cap(v ?? pr ?? .15, .02, .5)]);
  if (/格擋|招架/.test(s)) out.push(["blk", cap(pr ?? .3, .05, .8), .5]);
  if (/反彈|反擊|反射|反傷/.test(s)) out.push(["ref", cap(pr ?? .3, .05, 1), cap(v ?? .5, .1, 1)]);
  if (/免疫.{0,6}(?:不利|負面|異常|控制)|抵抗/.test(s)) out.push(["pure", cap(pr ?? .4, .05, 1)]);
  if (/(?:恢復|回復|治療|回血|再生)/.test(s)) {
    const e = s.match(new RegExp(`每(?:隔)?\\s*${N}?\\s*秒`)), k = CFG.every / (e?.[1] ? num(e[1]) : e ? 1 : CFG.every);
    /* 只寫回 MP（或能量）：每幾秒回幾成就換算成自然回 MP 加快多少；其他寫法把 % 當成加快的幅度 */
    if (/MP|魔力|法力|能量/i.test(s) && !/HP|血|生命/i.test(s)) out.push(["mpUp", cap(e ? (v ?? .03) / (e[1] ? num(e[1]) : 1) / (CFG.regen.mp / CFG.regen.every) : v ?? .3, .05, 1)]);
    else if (/治療(?:量|效果|威力).{0,5}(?:提|增|\+)/.test(s)) out.push(["teamHealAmp", 1 + cap(v ?? .15, .02, .5)]);
    else if (/普通攻擊|普攻/.test(s) && /最低|最少/.test(s)) { const c = s.match(new RegExp(`每(?:隔)?${N}\\s*秒`)); out.push(["lowHeal", cap(pr ?? .25, .05, 1), cap(v ?? .1, .01, .5), c ? cap(num(c[1]), 1, 60) : 3]); }
    else if (/攻擊(?:時|命中|到)|命中(?:時|後)|普攻/.test(s)) out.push(["hitHeal", cap(pr ?? .25, .05, 1), cap(v ?? .05, .01, .15)]);
    else out.push([team ? "teamRegen" : "regen", cap((v ?? .04) * k, .005, .5)]);
  }
  const bad = BAD_RE.filter(([, re]) => re.test(s) && !/免疫|解除|抵抗/.test(s)).map(([k]) => k)[0];
  if (bad) out.push([/被(?:攻擊|打|擊中)|受到攻擊/.test(s) ? "thorn" : "onHit", cap(pr ?? .25, .05, 1), [bad, 1]]);
  if (/護盾|結界/.test(s)) out.push([/HP|血|生命/i.test(s) && /低|少|剩/.test(s) ? "lowShield" : "startShield", cap(v ?? .12, .02, .5)]);
  if (/連擊|兩次攻擊|再次攻擊|追加/.test(s)) out.push(["double", cap(pr ?? .25, .05, .6)]);
  if (/(?:攻擊力?|威力|傷害|輸出|暴擊).{0,6}(?:提|增|上升|強化|\+)|(?:提高|提升|增加|強化).{0,8}(?:攻擊|威力|傷害|輸出|暴擊)/.test(s) && !/受到/.test(s)) out.push(team ? ["ampAll", 1 + cap(v ?? .1, .02, .3)] : ["out", 1 + cap(v ?? .15, .02, .6), ...(/(?:HP|血|生命).{0,6}(?:低|少)/i.test(s) ? ["low"] : [])]);
  if (/(?:解除|淨化|清除).{0,8}(?:不利|負面|異常)/.test(s)) out.push([team ? "teamCleanse" : "selfCleanse", 1]);
  if (/二段跳|空中再跳|連跳兩次/.test(s)) out.push(["j2"]); else if (/飛行|飛翔|飛起來|飛上天|在空中飛/.test(s)) out.push(["fly", CFG.air.fly, CFG.air.flyCd]);
  return out;
}

/* 看不懂或沒寫效果：照招式名稱和職業給預設 */
function fallback(full, slot, D, job, sm) {
  if (slot === "passive") return job.healer ? [["teamHealAmp", 1.15]] : /盾|守|護|防/.test(full) ? [["in", .88]] : [["out", 1.12]];
  if (/治|癒|癒合|祈禱|祝福|回復|恢復|療/.test(full)) return [["H", slot === "burst" ? .5 : .25, { of: "m", t: slot === "active1" ? "low" : "all", ...(slot === "burst" ? { rev: 1 } : {}) }]];
  if (/盾|守護|結界|防/.test(full)) return [["S", slot === "burst" ? .5 : .25, { of: "m", t: slot === "active1" ? "self" : "all" }]];
  return slot === "active1" ? [["h", D.mult, { ...sm }]] : [["a", D.area, { ...sm }]];
}

/* ---------- 白話 ---------- */
const DT = CFG.sig2.dart, P = (v) => Math.round(v * 100) + "%", S = (ty, r) => `${+secs(ty, r).toFixed(1)} 秒`, WHO = { self: "自己", low: "血最少的隊友", low2: "血最少的兩位隊友", selflow: "自己和血最少的隊友", all: "全隊", rand: "隨機 1 位隊友", others: "其他隊友", ace: "攻擊最高的隊友", pick: "自己（或滑鼠指的隊友）" };
const BUFF = { ...Object.fromEntries(Object.entries(STATES).filter(([, x]) => x[1]).map(([k, x]) => [k, x[1]])), blood: (v) => `，造成傷害的 ${P(v)} 變成自己的 HP，HP 越少傷害越高（最多 +100%）`, suzaku: (v) => `，受傷時恢復 HP（治療威力 ${P(v)}）`, seiryu: (v) => `，普通攻擊追加魔法威力 ${P(v)} 的傷害`, fortune: () => `，受傷時恢復 MP（施放者精神值的 ${P(CFG.mpBack.fortune)}，每 ${CFG.mpBack.fortuneGap} 秒最多一次）`, quick: () => "，冷卻快 3 倍，招式不用 MP", hide: (v) => `，敵人找不到，出手就現形${v ? `（有 ${P(v)} 機率被識破）` : ""}`, float: () => "，可以越過障礙物，近戰敵人打不到", tireless: () => "", boost: () => "，耐力少耗一半", staup: () => "", idle: () => "，暫時不能出手", thorn: (v) => ` ${P(v ?? .5)}` };
const stText = (st, join = "、") => (Array.isArray(st[0]) ? st : [st]).map(([k, r, p, v]) => `${p != null && p < 1 ? P(p) + " 機率" : ""}${k === "noheal" && v ? "受療減少" : ST[k] || k}${v != null ? " " + P(v) : ""} ${S(k, r)}`).join(join);
const big = (o) => (o.rad >= 380 ? "大範圍" : "範圍");
const HELP = { one: (x) => one(x), stText: (x) => stText(x), EL, buff: (v, o) => (BUFF[v] ? (v === "guarded" ? "由主廚代替承受傷害" : `得到「${ST[v]}」${BUFF[v](o.v)}`) : `${ST[v]}${o.v != null ? " " + P(o.v) : ""}`) };
const ROB = () => `（偷來的最多同時 ${CFG.loot.max} 個，BOSS 沒有就偷攻擊力）`;
function one([k, v, o = {}]) {
  if (MORE[k]) return MORE[k].say(v, o, HELP);
  const sure = o.sure ? "（無法免疫）" : "", up = o.strong ? "強力" : "", half = o.half ? "（對 BOSS 機率減半）" : "";
  const kind = o.els ? "（" + o.els.map((e) => EL[e]).join("、") + "屬性各 1 下）" : o.el && EL[o.el] ? EL[o.el] + "屬性" : "", x = `${o.ig ? "（無視護盾）" : ""}${o.st ? `，${o.last ? "最後一下" : ""}附加${up}` + stText(o.st) + sure + half : ""}${o.lucky ? `，${P(o.lucky)} 機率傷害再 +50% 並附加${stText(o.more)}` : ""}${o.glow ? `，變身時附加${stText(o.glow)}` : ""}${o.vs ? `，對${EL[o.vs[0]]}屬性敵人傷害 ×${o.vs[1]}` : ""}${o.kinds ? "，場上（敵我都算）每多一種屬性就多一倍傷害" : ""}${o.steal ? `，自己恢復 ${P(o.steal)} MP` : ""}${o.norev ? `，被打倒的對手 ${o.norev * CFG.round} 秒內不能復活` : ""}${o.plain ? "，不看屬性、必中" : ""}${o.lif ? `，傷害的 ${P(o.lif)} 變成${o.own ? "自己的 HP" : "治療"}` : ""}${o.strip ? "，拆掉有利狀態" : ""}${o.loot ? `，奪取 1 個有利狀態給自己，持續時間重新計算${ROB()}` : ""}${o.kb ? "，擊退" : ""}${o.exec ? `，小怪 HP 低於 ${P(o.exec)} 直接打倒` : ""}${o.spill ? "，打倒後多出的傷害轉給 HP 最少的敵人" : ""}${o.boss ? `，對 BOSS 傷害 ×${o.boss}` : ""}${o.lag ? `，讓牠晚 ${o.lag} 秒才出手` : ""}${o.echo ? "，用掉累積的魔皇鬥氣" : ""}`, n = o.upto ? ` ${o.n}～${o.upto} 下` : o.jumps ? ` ${o.n} 下（每次 ${P(o.jumps)} 機率多跳，最多 ${o.n + 2} 下），每下` : o.n > 1 ? ` ${o.n} 下` : "", w = WHO[o.t] || "全隊";
  if (k === "h" && v < .02) return `輕敲 1 名敵人，只造成 1 點傷害${x}`;
  if (k === "h") return `打 1 名敵人${n} ${P(v)} ${kind}傷害${x}`;
  if (k === "a") return `打${big(o)}內敵人${n} ${P(v)} ${kind}傷害${o.split ? "（人多會分攤）" : ""}${x}`;
  if (k === "x") return `${o.hop ? "在敵人之間彈跳" : o.asc ? "從 HP 最低的開始依序打附近敵人" : "隨機打附近敵人"}${n} ${P(v)} ${kind}傷害${x}`;
  if (k === "H") return `${w}恢復 ${o.of === "m" ? P(v) + " HP" : o.of === "u" ? "HP（主廚最大 HP 的 " + P(v) + "）" : o.of === "a" ? "HP（攻擊力 " + P(v) + "）" : "HP（治療威力 " + P(v) + "）"}${o.rev ? o.one ? "，並讓 1 位倒下的隊友站起來" : `，倒下的也能站起來${o.rv ? `（${P(o.rv)} HP）` : ""}` : ""}${o.over ? "，多出來的變護盾" : ""}`;
  if (k === "M") return `${w}恢復 ${o.of === "s" ? `MP（自己精神值的 ${P(v)}）` : `${o.of === "m" ? P(v) : v} MP`}`;
  if (k === "A") return `${w}各得到 ${v} 種隨機${o.strong ? "強效" : ""}強化（攻擊、加速、持續恢復、減傷或護盾），${S("atkup", o.r)}`;
  if (k === "X") return { throw: `丟出 3 到 5 枚星鏢，每枚隨機打附近敵人 ${P(DT.hit)} 雷屬性傷害；同一個敵人中第 2 枚起，會彈到旁邊的敵人，造成 ${P(DT.ric * (o.k || 1))} 傷害`, sky: `星鏢全部丟上天（至少 2 枚），${+(DT.evT).toFixed(1)} 秒內 ${P(DT.ev)} 閃避攻擊，落下時每枚隨機打附近敵人 ${P(DT.skyHit * (o.k || 1))} 雷屬性傷害（無視護盾），星鏢會回到手上`, laser: `打中的敵人濕身 ${S("wet", DT.wet)}，被星鏢打中就導電，旁邊濕身的敵人也受到 ${P(DT.cond)} 傷害；星鏢補滿 ${DT.max} 枚` }[v];
  if (k === "Y") return `場上立刻長滿 ${v} 株隨機草藥`;
  if (k === "B" && v === "suzaku") return `召喚朱雀 ${S(v, o.r)}：全隊受傷時立刻恢復 HP（治療威力 ${P(o.v)}${o.brief ? "" : `，每人每 ${CFG.shiki.heal} 秒最多一次`}）`;
  if (k === "B" && v === "seiryu") return `召喚青龍 ${S(v, o.r)}：全隊普通攻擊打中時追加魔法威力 ${P(o.v)} 的傷害${o.brief ? "" : `（每人每 ${CFG.shiki.hit} 秒最多一次）`}`;
  if (k === "B" && o.pet) return `召喚${o.pet} ${S(v, o.r)}：全隊${ST[v]} ${P(o.v)}`;
  if (k === "B" && o.int) return `${w}持續恢復 HP，每 5 秒恢復魔法攻擊力的 ${P(o.v)}，共 ${S("regen", o.r)}`;
  if (k === "B") return `${w}${ST[v]}${v === "atkup" && o.h ? `（傷害和治療都算）+${P(o.v)}` : v === "evade" && o.cap ? ` ${P(o.v)}（只對動作比自己慢的敵人）` : BUFF[v] ? BUFF[v](o.v) : v === "regen" ? `，每秒恢復 ${+((o.v ?? .03) * 100).toFixed(1)}% HP` : o.v != null ? " " + P(o.v) : ""}${o.cap && v === "thorn" ? `（BOSS 一次最多反彈最大 HP 的 ${P(o.cap)}）` : ""}，${S(v, o.r || 2)}`;
  if (k === "S") return `${w}得到護盾（${o.of === "n" ? v : o.of === "m" ? "最大 HP 的 " + P(v) : "威力 " + P(v)}）`;
  if (k === "C") return `${w}解除${v < 50 ? ` ${v} 個` : ""}不利狀態`;
  if (k === "R") return `救起倒下的隊友（${P(v)} HP）`;
  if (k === "D") return `${o.far ? "敵方全體" : o.all ? big(o) + "內敵人" : o.rand ? `隨機 ${o.rand} 名敵人` : "1 名敵人"}${stText(v)}${sure}${half}${o.wake ? `，睡著時被打醒的機率只有 ${P(o.wake)}` : ""}`;
  if (k === "E") return v > 50 ? "拆掉敵人全部有利狀態" : `拆掉敵人最多 ${v} 個有利狀態`;
  if (k === "K") return `自己先扣${o.of ? "最大" : "目前"} HP 的 ${P(v)}${o.of ? "（不夠就不能用）" : ""}`;
  if (k === "nab") return `奪取全畫面敵人各 1 個有利狀態給自己，持續時間重新計算${ROB()}`;
  if (k === "Q") return "全隊技能冷卻立刻歸零";
  if (k === "U") return `${w} HP 上限 +${P(v)}（一場一次）`;
  if (k === "Z") return "隨機抽 1 張牌：" + v.map(([n, ...x]) => `${n}（${x.map(one).join("、")}）`).join("、");
  if (k === "W") return `宣告 1 名敵人，${v} 秒後小怪${o.k < 1 ? `少掉 ${P(o.k)} 的 HP` : "只剩 1 HP"}；BOSS 和菁英受到目前 HP ${P(o.boss)} 的傷害（最多 等級×${o.lv}），20 秒不能恢復 HP`;
  if (k === "T") return `讓附近敵人都來打自己${o.only ? "，而且只能用普通攻擊（無法免疫）" : ""}，${S("taunt", o.r || 1)}`;
  if (k === "O") return `${w}恢復${v >= 100 ? "全部" : ` ${v} `}耐力`;
  if (k === "I") return `打 1 名敵人最大 HP ${P(v)} 的傷害（最多威力 ${P(o.cap)}）`;
  if (k === "J") return `時間暫停 ${v} 秒，只有自己能動。BOSS 被打掉 ${P(CFG.stop.boss)} HP 就會掙脫`;
  if (k === "L") return `舉起 1 隻小怪，按普通攻擊往滑鼠方向丟出去，撞到牆 ${P(v)} 傷害，摔在地上 ${P(o.fall)}，並${stText(o.st)}；路上砸到的敵人 ${P(o.way)}。BOSS 舉不動，改成打 ${P(o.alt[0][1])} 傷害`;
  if (k === "F") return `大範圍無重力，小怪飄在空中 ${CFG.air.grav} 秒，再吸到一起互撞 ${P(v)} 傷害，撞的越多越痛（最多 +100%）。BOSS 不會飄，只受傷`;
  if (k === "G") return "把附近敵人拉過來";
  if (k === "V") return `召喚${PETS[v].n}`;
  if (k === "P") return `${o.pet ? `召喚${PETS[o.pet].n}，` : ""}每 ${o.every} 秒自動${v.map(one).join("、")}，共 ${o.n} 次`;
  return "";
}
const TAL = {
  ...Object.fromEntries(Object.entries(GIFT).map(([k, x]) => [k, (t) => x.say(t, HELP)])),
  guts: ([, p, v, c, up]) => `受到致命傷時 ${p < 1 ? P(p) + " 機率" : ""}撐住${v ? `，並恢復 ${P(v)} HP` : ""}${up ? `，之後造成傷害 +${P(up)}（一場一次）` : ""}`, teamGuts: ([, p, c]) => `隊友受到致命傷時 ${P(p)} 機率不會倒下，發動後 ${c} 秒冷卻`,
  in: ([, m, low]) => `${low ? "HP 低於一半時，" : ""}自己受到傷害 -${P(1 - m)}`, teamDr: ([, m]) => `全隊受到傷害 -${P(1 - m)}`, evade: ([, p]) => `${P(p)} 機率閃過攻擊`, teamEvade: ([, p]) => `全隊 ${P(p)} 機率閃過攻擊`, blk: ([, p, c]) => `${P(p)} 機率格擋，傷害 -${P(c)}`, ref: ([, p, c]) => `被打時 ${P(p)} 機率反彈 ${P(c)} 傷害`,
  pure: ([, p]) => `${P(p)} 機率擋掉不利狀態`, teamHealAmp: ([, m]) => `全隊受到的治療 +${P(m - 1)}`, hitHeal: ([, p, v]) => `普通攻擊 ${P(p)} 機率讓全隊恢復 ${P(v)} HP`, teamRegen: ([, v]) => `全隊每 10 秒恢復 ${P(v)} HP`, regen: ([, v]) => `自己每 10 秒恢復 ${P(v)} HP`, teamHealTick: ([, v]) => `每 10 秒幫全隊恢復 HP（治療威力 ${P(v)}）`,
  thorn: ([, p, s]) => `被打時 ${P(p)} 機率讓對方${stText(s)}`, teamThorn: ([, p, s]) => `隊友被打時 ${P(p)} 機率讓對方${stText(s)}`, onHit: ([, p, s]) => `普通攻擊 ${P(p)} 機率讓敵人${stText(s)}`, poisonOut: ([, p]) => `普通攻擊 ${P(p)} 機率讓敵人出血 20 秒，每次受傷多扣最大 HP 的 ${+(CFG.bleed[0] * 100).toFixed(1)}%（BOSS ${+(CFG.bleed[1] * 100).toFixed(1)}%，最多 ${CFG.bleed[2]} 次）`, startShield: ([, v]) => `每 10 秒給血最少的隊友護盾（最大 HP 的 ${P(v)}）`, lowShield: ([, v]) => `隊友 HP 低於三成時，每 10 秒給護盾（最大 HP 的 ${P(v)}）`,
  double: ([, p]) => `普通攻擊 ${P(p)} 機率多打一下`, ampAll: ([, m]) => `全隊造成傷害 +${P(m - 1)}`, out: ([, m, c]) => `造成傷害 +${P(m - 1)}${c === "low" ? "（自己 HP 低於一半時）" : c === "burn" ? "（對燃燒中的敵人）" : c === "boss" ? "（對 BOSS）" : ""}`, teamCleanse: () => "每 10 秒幫全隊解除 1 個不利狀態", selfCleanse: () => "每 10 秒解除自己 1 個不利狀態",
  splash: ([, v]) => `打中時旁邊的敵人也受到 ${P(v)} 傷害`, stack: ([, v, m]) => `每 10 秒造成傷害 +${P(v)}（最多 ${P(m)}）`, castHeal: ([, p, v, c]) => `隊友放招時 ${P(p)} 機率幫血最少的人補血${c ? `（治療威力 ${P(v)}，每 ${c} 秒最多一次）` : ""}`,
  boon: ([, p]) => `每 10 秒讓狀態最少的隊友得到 1 種隨機強化（攻擊、加速、持續恢復、減傷或護盾）20 秒；自己的自然回 MP 加快 ${P(p)}`, mpUp: ([, v]) => `自然回 MP 加快 ${P(v)}`, darts: () => `身上最多 ${DT.max} 枚星鏢，每 ${DT.regen} 秒補 1 枚。普通攻擊用掉 1 枚；用完時，普通攻擊變成撿鏢，拿回 ${DT.pick} 枚，並且 ${DT.evT} 秒內 ${P(DT.ev)} 閃避攻擊。鏢匣全滿時移動速度 +${P(DT.haste - 1)}`, again: ([, p]) => `放招後 ${P(p)} 機率追加一擊`, quickcd: ([, p, s, c]) => `招式或連擊最後一下打中後 ${P(p)} 機率讓冷卻少 ${s} 秒（每 ${c} 秒最多一次）`, lowHeal: ([, p, v, c]) => `普通攻擊 ${P(p)} 機率讓血最少的隊友恢復 ${P(v)} HP（每 ${c} 秒最多一次）`, share: ([, v]) => `替隊友分擔 ${P(v)} 傷害`, hitStrip: ([, p]) => `普通攻擊 ${P(p)} 機率拆掉敵人 1 個有利狀態`, nova: ([, p, v]) => `普通攻擊 ${P(p)} 機率對附近敵人全部造成 ${P(v)} 傷害`,
  loot: ([, p]) => `普通攻擊 ${P(p)} 機率奪取敵人 1 個有利狀態給自己，持續時間重新計算；這招偷來的只留 1 個，再偷到就換掉舊的。BOSS 沒有有利狀態時，偷走 ${P(CFG.loot.boss)} 攻擊力 ${CFG.loot.t} 秒`,
  trap: ([, p, c]) => `普通攻擊 ${P(p)} 機率佈下陷阱，擋掉敵人下一次攻擊（大招除外，每 ${c} 秒最多一次）`, drain: ([, v, any]) => `${any ? "造成任何傷害都" : "普通攻擊"}吸回傷害的 ${P(v)}`, counter: ([, p, v, mp, c]) => `被打時${mp ? `花 ${mp} MP（每 ${c} 秒最多一次）` : ` ${P(p)} 機率`}閃開，並用 ${P(v)} 傷害反擊`, pursue: ([, p, v]) => `隊友普通攻擊時 ${P(p)} 機率一起追擊，造成 ${P(v)} 傷害`, proxy: ([, p]) => `有朱雀或青龍時，${P(p)} 機率由式神代替承受攻擊`, legacy: ([, v, back]) => `自己倒下時，${back ? "讓打倒自己的敵人受到同樣的傷害，" : ""}對附近敵人造成自己最大 HP ${P(v)} 的傷害，並分給血最少的隊友（倒下的也能站起來）`, ward: ([, p, v]) => `隊友中了不利狀態時 ${P(p)} 機率立刻解除並恢復 HP（治療威力 ${P(v)}）`,
  revenge: ([, mp, c]) => `受傷或中了不利狀態時，花 ${mp} MP，讓對方承受同樣的傷害或狀態（每 ${c} 秒最多一次）`, noRepeat: () => "自己站著時，敵人不能連續用同一招，沒有別招可用就會停一輪",
  herbs: ([, t, n]) => `開場和每 ${t} 秒，場上隨機長出一株草藥（最多 ${n} 株），走過去採就發動：療傷草、魔力草、破防草、清風草；爆破草不用採，5 秒後自己爆炸`,
  fly: ([, t, c, k]) => `跳起來在空中再按一次跳，就${k === "moon" ? "坐上月球" : "展開翅膀"}飛 ${t} 秒：可以越過障礙物，近戰敵人打不到，飛的時候一直用耐力（每 ${c} 秒一次）`,
  j2: () => "在空中可以再跳一次，跳得更高", spring: () => `重擊時在前面放一個機關彈簧（${CFG.air.spring} 秒，最多 3 個），踩上去會彈飛，隊友也能用`,
  dive: () => "飛行中按普通攻擊會俯衝斬，附近敵人都受到 220% 傷害而且必定暴擊，斬完就降落", gale: () => `重擊時吹出天狗風，把小怪吹上天 ${CFG.air.gale} 秒，不能動，受到傷害 +30%（每 ${CFG.air.galeCd} 秒一次）`,
  halo: ([, , m, v]) => `飛行時，身邊的隊友受到傷害 -${P(1 - m)}，每秒恢復 ${P(v)} HP`, pace: ([, v, m, s]) => `每 10 秒移動速度 +${+(v * 100).toFixed(1)}%（最多 ${P(m)}），耐力少用 ${P(1 - s)}`,
  light: ([, m]) => `耐力少用 ${P(1 - m)}`, sprint: ([, t, v]) => `每場戰鬥前 ${t} 秒，移動速度 +${P(v)}，不用耐力，不會被停住或緩速`, sharp: ([, m]) => `攻擊必定暴擊，傷害 +${P(m - 1)}`,
  echo: ([, v, m]) => `每 10 秒第一次被打時，受到傷害 -15%、恢復 MP（自己精神值的 ${P(CFG.mpBack.echo)}），造成傷害 +${P(v)}（最多 ${P(m)}）`, strikeback: ([, p, v]) => `被打時 ${P(p)} 機率反擊，威力 ${P(v)}`, thrift: ([, m]) => `主動招式的 MP 少用 ${P(1 - m)}`,
  tick: ([, o, p]) => `每 10 秒${p ? ` ${P(p)} 機率` : "自動"}${o.map(one).join("、")}`,
};
export const describe = (a, slot) => (a.uses ? `一場只能用 ${a.uses} 次。` : "") + (a.mimic ? `學隊友的${a.mimic === "burst" ? "極限爆發" : "主動技能"}，用自己的能力放出來${a.mimic === "burst" ? "" : "（MP 和冷卻照那一招）"}：滑鼠指著誰就學誰，沒有指就學隊友最近放過的；沒有隊友可以學時，` : "") + (a.replay ? `重現 ${a.replay} 秒內我方單次傷害最高的主動技能，附加效果也一起放，威力照自己的能力算（極限爆發和這一招除外）；沒有可以重現的，就` : "") + (slot === "passive" || a.p ? a.ops.map((t) => TAL[t[0]]?.(t) || "") : a.ops.map(one)).filter(Boolean).join("；");
