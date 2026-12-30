/* 畫面：把 engine.js 的狀態畫到 canvas，並把事件變成特效、數字和聲音。座標都是世界座標（地圖 624×528）。 */
import { createFlora, floraFile } from "./flora.js";
import { cutBoss, cutIn } from "./cutin.js";
import { createFx20 } from "./fx20.js";
import { FOES, MAPS, TILE } from "./data/foes.js";
import { SCENES } from "./data/scenes.js";
import { CFG } from "./config.js";
function tw53File(name){
 const bossNames={'竹筍炸裂':'礦道飛石','孢子爆發':'發酵毒氣','大顎斷頭台':'貨櫃重壓','九尾夢境':'倒影幻境','九尾重拍':'巨人重踏','妖火波動':'鬼火盛宴','萬木絞殺':'千年樹陣','毒花粉':'發酵毒氣','巨木重壓':'山崩地裂','龍爪裂地':'山崩地裂','龍威':'鎮風咆哮'};
 name=bossNames[name]||name;
 const exact=["滷汁沸騰","鍋爐過熱","糖霜熱浪","焦糖硬殼","發酵毒氣","臭氣逆流","盤根錯節","千年樹陣","深海巨腕","潮池漩渦","靛藍飛墨","染缸翻覆","珍珠彈雨","超長吸管","鏡湖反照","倒影幻境","跨年煙火","摩天雷光","山崩地裂","落石禁咒","水燈迷航","鬼火盛宴","夕照河風","落日吞噬","礦道飛石","金礦爆破","古堡砲擊","連環砲陣","貨櫃重壓","鋼鐵超載","燈塔掃光","逆風暴雨","峽谷衝撞","石蟒環抱","蔥林突刺","神龜縮殼","雙心潮汐","石滬收網","鎮風咆哮","風獅結界","雙日灼光","烈陽合一","洪峰奔流","河道潰決","巨人重踏","巨人變身","荊棘彈射","厄運纏繞","霧中幻影","濃霧迷陣","夜海狂瀾","滔天巨浪"].indexOf(name);
 const themes=[/沸|熔漿/,/鍋|過熱/,/熱浪|糖霜/,/硬殼|結晶/,/毒|瘴/,/逆流|腐/,/根|樹枝/,/樹|林/,/觸手|巨腕/,/漩|渦/,/墨|噴射/,/染|翻覆/,/彈雨|連射/,/吸|吞食/,/反射|鏡/,/幻境|分身/,/煙火|焰火/,/雷|電/,/地裂|地震/,/落石|隕石/,/鬼燈|水燈/,/鬼火|幽魂/,/風刃|旋風/,/吞噬|黑洞/,/飛石|碎石/,/爆破|爆炸/,/^(?!.*連環)(?!.*陣).*[炮砲]/,/砲|炮/,/重壓|碾/,/鐵|鋼|機械/,/光束|掃光/,/暴雨|風暴/,/撞|衝鋒/,/蟒|絞/,/突刺|穿刺/,/護甲|縮殼|防禦/,/潮汐|潮水/,/網|捕/,/吼|咆哮/,/結界|屏障/,/烈日|灼/,/火|炎|焰/,/奔流|水流/,/洪水|潰決/,/踏|重擊/,/變身|狂化/,/荊棘|藤球/,/纏|束縛/,/幻影|隱身/,/霧|迷陣/,/海|狂瀾/,/浪|波/];
 let j=exact<0?themes.findIndex(r=>r.test(name)):exact;
 if(j<0)return '';
 return 'tw'+String(1+(j>>1)).padStart(2,'0')+'_s'+(1+j%2)+'.mp3';
}
import { clip, cue, skillHit, play, step as footstep } from "./sound.js";
import { ELN } from "./engine.js";
import { createChant } from "./chant.js";
import { createCastRing } from "./castaim.js";
import { createPetDraw, petFile } from "./petdraw.js";
import { createDragonDraw, dragonFiles, foeFile, isDragon, mapFile } from "./dragondraw.js";
import { createSigDraw } from "./sigdraw.js";
import * as mark from "./status.js";
import { createDropDraw } from "./dropdraw.js";
import { createAirDraw } from "./airdraw.js";
import { sitTop } from "./data/men.js";
import { drawStamina, drawSweat } from "./stamina.js";
import { suit } from "./suit.js";
import { armFile, dress, thrown, windup } from "./arms.js";
import { createFx, filesOf, hasFx, reaches, warm } from "./fxplay.js";

const COL = { fire: "#ff8a3c", water: "#5cb8ff", ice: "#bfeaff", wind: "#7fe0b0", thunder: "#ffe14a", light: "#fff3a8", dark: "#b08cff", grass: "#8fe07a", earth: "#d8b07a", "": "#ffffff" };
const ONE = { fire: "T01", water: "T03", ice: "T05", wind: "T07", thunder: "T09", earth: "T11", grass: "T13", light: "T15", dark: "T17", "": "B_star" };
const PJ = { fire: "fire", water: "water", ice: "star", wind: "wind", thunder: "plasma", light: "holy", dark: "moon", grass: "leaf", earth: "bolt", "": "star" };
const STC = { stun: "T19", freeze: "T20", magic: "T21", charm: "T22", confuse: "T22", sleep: "T19" };
const TAG = { shine: ["變", "#ffb8f0"], cheap: ["省", "#a8d0ff"], twin: ["雙", "#ffc080"], aegis: ["佑", "#d8c8ff"], nio: ["仁", "#ffd070"], guarded: ["護", "#9cc4ff"], solid: ["壁", "#d8c8a8"], force: ["場", "#9fe8ff"], atkmp: ["魔", "#8fb8ff"], overload: ["載", "#c0c0ff"], duet: ["唱", "#ff9ad8"], ghoul: ["靈", "#aaccff"], hackup: ["駭", "#6cff9c"], tint: ["色", "#ffd0f0"], armor: ["甲", "#ff6a5a"], atkup: ["攻", "#ff9b4a"], haste: ["速", "#6fd8ff"], dr: ["防", "#9cc4ff"], evade: ["閃", "#9fe8c8"], regen: ["癒", "#8fe88f"], invinc: ["無", "#ffe27a"], deathless: ["命", "#ffd0e0"], thorn: ["反", "#e0b0ff"], pure: ["淨", "#fff3c0"], critup: ["暴", "#ffb0a0"], ambush: ["暴", "#ffb0a0"], blood: ["血", "#ff9aa8"], suzaku: ["朱", "#ffb08a"], seiryu: ["青", "#8fe8c8"], fortune: ["福", "#d8c0ff"], quick: ["冷", "#c0b8ff"], weak: ["弱", "#b0a0c8"], frail: ["虛", "#bfe6ff"], vuln: ["破", "#ff7a7a"], nobuff: ["禁", "#c9a0ff"], magic: ["封", "#c9a0ff"], blind: ["盲", "#909090"], sleep: ["睡", "#a0b8ff"], charm: ["魅", "#ff9ad0"], confuse: ["亂", "#ffb8e0"], taunt: ["怒", "#ff6a5a"], root: ["縛", "#a0d070"], slow: ["緩", "#a8d8f0"], para: ["痺", "#ffe14a"], burn: ["燃", "#ff8a3c"], poison: ["毒", "#b070e0"], wet: ["濕", "#5cb8ff"], hide: ["隱", "#cfd8ff"], float: ["浮", "#d9d2ff"], tireless: ["耐", "#ffe08a"], boost: ["疾", "#8ff0ff"], staup: ["氣", "#ffe9a8"], mpup: ["魔", "#8fc8ff"], idle: ["休", "#b8b8c8"], bleed: ["傷", "#ff6a6a"], noheal: ["絕", "#c9a0ff"] };
const FE = window.FXE, BOSS20 = { cat: 1, tree: 1 };                     // 有自己一套招式演出的 BOSS

const cache = {};
export function img(src) { return (cache[src] ||= (() => { const i = new Image(); i.src = "battle/" + src; return i; })()); }
/* 頁面已經載好的圖直接拿來用，不用再解開一次（活動場景的底圖很大） */
export const adopt = (src, i) => { cache[src] ||= i; };
const AURA = { rage: "255,70,40", shield: "110,200,255", swift: "150,255,190", regen: "120,255,110", split: "215,130,255" };   // 菁英腳下的光
const ok = (i) => i.complete && i.naturalWidth > 0;
let META = {};
/* onp(完成數, 總數)：給下載畫面用；more：另外要等的圖 */
export async function preload(party, waves, map, onp, more = []) {
  META = await fetch("battle/fx/meta.json").then((r) => r.json());
  const need = [img(mapFile(map)), ...dragonFiles(map).map(img), ...(floraFile(map) ? [img(floraFile(map))] : []), ...more.map(img)];
  for (const p of party) for (const a of ["walk", "run", "jump", "roll", "atk", "hit", "chant", "win"]) need.push(img(a === "atk" && armFile(p.code, p.cls) || `men/${p.code}_${a}.webp`));
  for (const c of new Set(waves.flat().map((x) => x.replace(/\*/g, "")))) need.push(img(c === "dummy" ? "dojo/post_man.webp" : foeFile(c)));
  for (const c of new Set(waves.flat().flatMap((x) => (isDragon(x) ? FOES[x].adds : [])))) need.push(img(foeFile(c)));
  // 特效圖比較大：這場會用到的先在背景下載，不擋開場
  const later = new Set(["T19", "T24", "T26", "T28", "T30"]);
  for (const p of party) for (const s of ["active1", "active2", "burst"]) if (hasFx(p.arts[s].fx)) { filesOf(p.arts[s].fx, p.arts[s].el || p.el).forEach((k) => later.add(k)); setTimeout(() => warm(p.arts[s].fx, p.arts[s].el || p.el), 300); } else { const el = p.arts[s].el || p.el || ""; for (const [k] of p.arts[s].ops) { if ("hxP".includes(k)) later.add(ONE[el]); if (k === "a") later.add(ONE[el]); } if (s === "burst") later.add("B_" + (el || "star")); }
  for (const p of party) for (const a of Object.values(p.arts)) for (const [k, v, o] of a.ops) { const L = k === "V" ? [v] : k === "P" && o.pet ? [o.pet] : k === "B" && v === "suzaku" ? ["suzaku", "genbu", "byakko"] : k === "B" && v === "seiryu" ? ["seiryu"] : k === "armor" ? ["redmech"] : []; L.forEach((x) => setTimeout(() => img(petFile(x)), 60)); }
  for (const [k, , , o] of party.flatMap((p) => [p.arts.passive, p.arts.active1, p.arts.active2]).flatMap((a) => a.ops)) { const n = k === "spring" ? "spring" : k === "gale" ? "wind" : k === "fly" && o === "moon" ? "skymoon" : ""; if (n) setTimeout(() => img(`pj/${n}.webp`), 60); }
  setTimeout(() => later.forEach((k) => img(`fx/${k}.webp`)), 50);
  // 載不到的圖重抓一次，還是不行就算失敗
  let n = 0; const got = () => onp?.(++n, need.length);
  await Promise.all(need.map((i) => (ok(i) ? got() : new Promise((r, no) => {
    let again = i.complete; const src = i.src.split("?")[0], retry = () => { i.src = `${src}?r=${Date.now()}`; };
    i.addEventListener("load", () => { got(); r(); }, { once: true }); i.addEventListener("error", () => { if (again) no(Error(src)); else { again = true; retry(); } }); if (again) retry();
  }))));
}

import { zoom } from "./wheel.js";
export function createView(cv) {
  const c = cv.getContext("2d"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const F = createFx20(c, { still }), chant = createChant(c), castRing = createCastRing(c), own = createFx({ host: document.getElementById("fsfx"), sheet: (k, x, y, w, s, all, on) => { if (sheets.length > 40) sheets.shift(); sheets.push({ k, i: img(`fx/${k}.webp`), x, y, w, t: 0, dur: s, all, on, dx: on ? x - on.x : 0, dy: on ? y - on.y : 0 }); } });
  const playOwn = (key, u, el, mul = 1, quiet, got, at) => own.play(key, { u, el, quiet, ...got, pals: () => b.units.filter((e) => e.side === u.side && e.alive && !e.hidden), foes: () => at ? near(u, at, mul) : b.units.filter((e) => e.side !== u.side && e.alive && !e.hidden && Math.hypot(e.x - u.x, e.y - u.y) < 460 * mul).sort((p, q) => Math.hypot(p.x - u.x, p.y - u.y) - Math.hypot(q.x - u.x, q.y - u.y)) });
  let aid = null;                                                                // 這一招幫到了誰：自己的特效要放在他們身上
  const helped = (u, L, one) => { if (aid?.u !== u) aid = { u, m: new Map(), one: [] }; for (const x of L) if (!aid.m.get(x)) aid.m.set(x, one); if (L.length < b.units.filter((x) => x.side === u.side && x.alive && !x.hidden).length && aid.one.every((x) => x === u)) aid.one = L; };
  /* 用滑鼠瞄準：特效放在指的敵人和他旁邊的人身上，那裡沒有人就放在那個位置 */
  const near = (u, at, mul) => { const L = b.units.filter((e) => e.side !== u.side && e.alive && !e.hidden && Math.hypot(e.x - at.x, e.y - at.y) < 200 * mul + (e.rad || 0)).sort((p, q) => Math.hypot(p.x - at.x, p.y - at.y) - Math.hypot(q.x - at.x, q.y - at.y)); return L.length ? L : [{ x: at.x, y: at.y, h: 60, z: 0 }]; };
  /* 很多人同場（b.crowd，ox/）：別人的招式、數字、聲音只留一小部分；b.show 是頁面自己加的畫面
     { full 人少時全部都畫, zoom(寬, 高) 自己決定放大幾倍, wide 看整個場地, bars 要不要畫血條, name(u) 要不要寫名字, floor 腳步聲的地面, ground(c, T, dt)、things(T) → [{ y, draw }]、top(c, T, dt, cam) } */
  const far = (u) => !!b.crowd && !b.show?.full && u !== b.me, soft = (u) => (u?.ai || u && far(u) ? .4 : 1); let calmT = 0;
  const thin = (t, d) => {      // 回傳 true 就不畫
    const a = d.src || d.by || d.u; if (b?.show?.away?.(a)) return true; if (!b?.crowd || b.show?.full || a === b.me || d.u === b.me || t === "kill" || t === "land" || t === "ult" || t === "spawn" || t === "big") return false;
    if (t === "hit" && Math.random() < .5 || t === "text" || t === "swing" || t === "buff" || t === "status" || t === "pop") return true; if (t === "cast" || t === "art") return d.slot !== "burst" && T < calmT || (calmT = T + .4, false);
    return sheets.length > 14 || rings.length > 30;
  };
  let near30 = null, b, stop = 0, hold = 0, wave = 0, said = false, slow = [0, 1], gait = -1, high = 0, ready = false, sheets = [], texts = [], rings = [], shake = 0, flash = 0, T = 0, back = null, cam = { x: 0, y: 0, z: 1, w: 0, h: 0, base: 1 }, dpr = 1, banner = null;

  function resize() { dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr); }
  const fx = (k, x, y, w, o = {}) => { if (sheets.length > 26) sheets.shift(); sheets.push({ k, i: img(`fx/${k}.webp`), x, y, w, t: -(o.wait || 0), dur: Math.min(o.dur || 9, (META[k]?.[2] || 1000) / 1000 * .8), under: o.under, flip: o.flip }); };
  /* 貫穿重擊後面拖的光軌，最長 220 */
  const streak = (p) => {
    const n = Math.min(220, (p.o.life - p.life) * p.sp), x = p.x, y = p.y - p.z, X = x - Math.cos(p.a) * n, Y = y - Math.sin(p.a) * n, col = COL[p.el] || "#ffe9a8", g = c.createLinearGradient(X, Y, x, y);
    if (n < 4) return;
    g.addColorStop(0, "transparent"); g.addColorStop(1, col); c.save(); c.globalCompositeOperation = "lighter"; c.lineCap = "round"; c.strokeStyle = g;
    for (const [w, a] of [[22, .35], [8, .9]]) { c.lineWidth = w; c.globalAlpha = a; c.beginPath(); c.moveTo(X, Y); c.lineTo(x, y); c.stroke(); }
    c.restore();
  };
  /* 從天上射出來、或射向天上的東西：高度跟著飛過去慢慢變（只影響畫面） */
  const from = new WeakMap(), rise = (p) => { let o = from.get(p); if (!o) from.set(p, o = { x: p.x, y: p.y, z: p.src.z || 0 }); const q = Math.min(1, Math.hypot(p.x - o.x, p.y - o.y) / (p.t ? p.d || 1 : 200)); return o.z + ((p.t ? p.t.z || 0 : 0) - o.z) * q; };
  /* 投擲武器：丟出去的就是手上那一把，邊飛邊轉；炸彈和藥瓶是拋物線 */
  const tossed = (p) => {
    const S = CFG.toss[p.o.toss], i = thrown(p.o.toss), k = .5 * b.size * (p.big ? 1.7 : 1.15), z = rise(p), o = from.get(p), q = Math.hypot(p.x - o.x, p.y - o.y), all = p.t ? q + Math.max(0, Math.hypot(p.t.x - p.x, p.t.y - p.y) - p.t.rad - 12) : p.o.len, t = Math.min(1, q / (all || 1)), left = Math.cos(p.a) < 0;
    if (p.o.pierce) streak(p);
    c.save(); c.translate(p.x, p.y - p.z - z - (S.up && !p.big ? Math.sin(t * Math.PI) * S.up * Math.min(1, all / 160) : 0)); if (left) c.scale(-1, 1); c.rotate((p.o.life - p.life) * S.spin); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    c.drawImage(i, -i.width * k / 2, -i.height * k / 2, i.width * k, i.height * k); c.restore();
  };
  const ring = (x, y, r, col, o = {}) => rings.push({ x, y, r, col, t: 0, dur: .35, ...o });
  /* 聲音跟著人物在畫面的左右 */
  const say = (id, vol, u, gap) => play(id, vol, gap, Math.max(-.6, Math.min(.6, ((u.x - cam.x) / (cam.w || 1) * 2 - 1) * .6)));
  const mid = (u) => u.y - u.h * .5 - (u.z || 0);

  /* 機械師的招式：不播原本的特效，全部由召喚出來的血紅戰甲機器人施展（使用者 2026-12-29）。亂槍的每一發在 strike，這裡是丟炸彈和負荷超載的能量罩 */
  const robot = (key) => /^機械師\|/.test(key || ""), botOf = (u) => b.pets.find((p) => p.u === u && p.k === "redmech") || { u, k: "redmech", self: 1, get x() { return u.x; }, get y() { return u.y; } };      // 機器人在冷卻：由機械師自己開槍、丟炸彈
  function bot(u, slot, t) {
    const p = botOf(u), v = soft(u); ring(p.x, p.y, 40, "#ff5a4a", { ground: 1, dur: .4 });
    if (slot === "burst") { const L = b.units.filter((x) => x.side === u.side && x.man && x.alive && !x.hidden && (!b.crowd || x === u)); shake = Math.max(shake, 7); clip("earthquake.mp3", .5 * v, 900); for (const x of L) { pets.on.petAct({ p, t: x, how: "dome" }); } ring(p.x, p.y, 210, "#ff5a4a", { ground: 1, dur: .7 }); }
    else if (slot === "active1" && t) { pets.on.petAct({ p, t, how: "bomb", sec: u.arts.active1?.ops.find(([k]) => k === "bomb")?.[2].at }); say("mz_throw", v, u); }
  }
  let textI = 0;
  const EV = {
    text: ({ x, y, text, color, big, num, el, crit, back, u, name }) => {
      y = Math.max(y, cam.y + 92 / cam.z + 26);                                                                         // BOSS 很高，字不要飛到上面的血條後面
      if (name) texts = texts.filter((t) => !(t.name && t.u === u));                                                    // 招名固定在頭上，下一招直接蓋掉
      const same = num && !crit && !back && texts.find((t) => t.num && !t.crit && !t.back && t.u === u && t.el === el && t.color === color && t.t < .22); // 0.22 秒內的一般傷害加成一個數字
      if (same) { same.num += num; same.text = String(same.num); same.t = Math.min(same.t, .06); same.card = null; return; }
      if (texts.length > 40) texts.shift(); let up = 0; if (!name) for (const t of texts) if (!t.name && t.t < .3 && Math.abs(t.x - x) < 46 && Math.abs(t.y - (y - up)) < (big || t.big ? 17 : 15)) up = y - t.y + (big || t.big ? 18 : 16);
      texts.push({ x: name ? x : x + (Math.random() - .5) * 8, y: y - up, text, color, big, num, el, crit, back, u, name, i: textI++, t: 0 });
    },
    gear: ({ u, g }) => { ring(g.x, g.y, 34, "#9fe8ff", { ground: 1, dur: .45 }); say("up", .8 * soft(u), u, .1); play("ready", .5 * soft(u)); },
    hit: ({ u, src, a, crit, back: bk, adv, o, dir }) => {
      const s = b.crowd?.ffa ? u === b.me : u.side === "p", y = mid(u);      // 各打各的：自己被打到才用受傷的樣子
      if (!far(src) || u === b.me) EV.text({ x: u.x, y: u.y - u.h - (u.z || 0), text: (bk && !crit ? "背後 " : "") + a + (crit ? "!" : ""), color: o.dot ? COL[o.el] : s ? "#ff8a7a" : crit ? "#ffcf4a" : adv > 0 ? COL[o.el] : adv < 0 ? "#b8c0cc" : "#ffffff", big: crit || o.skill ? 1 : 0, num: a, back: bk, el: s && !o.dot ? "" : o.el, crit, u });
      if (o.dot) return;
      if (!F.hit(o.el, u.x, y, { big: crit || o.fin || o.heavy, shot: src?.man && src.kind !== "melee" && !o.skill, a: dir > 0 ? 0 : Math.PI }) && !FE.hit(o.el, u.x, y, { big: crit || o.skill, dir, foot: u.h * .5 })) { ring(u.x, y, crit ? 26 : 18, "#fff3c0", { spark: 1, dur: .2 }); }
      if (adv > 0 && (crit || o.skill)) F.area("elAdv", u.x, y, { el: o.el, r: 24, life: .5 });
      if (s) say("hurt", u === b.me ? 1 : .4, u); else { const v = soft(src), big = crit || o.fin || o.heavy; if (o.heavy) cue("atk", v); else if (crit) say("crit", v, u, .055); else if (o.fin) say("hit", v, u, .055); say(src?.snd ? src.snd[1] : "mz_hblade", big ? .82 * v : v, u); if (o.skill && src?.man) skillHit(src.snd?.[0], src.kind === "melee", o.el || src.el, v); }
      if (s && src && !src.man || o.skill && crit) shake = Math.max(shake, Math.min(7, 2 + a / u.mh * 14));
    },
    swing: ({ u, i, heavy, a: way }) => { const v = soft(u); if (heavy || i === 2) say("mz_swingH", v, u); if (!(heavy || i === 2) || u.snd?.[0] === "blade") say(u.snd?.[0] || "swing", v, u); if (heavy) ring(u.x, u.y, CFG.heavyArea, "#ffb347", { ground: 1, dur: .4 }); const a = way ?? (u.face === 2 ? (u.dir > 0 ? 0 : Math.PI) : u.face ? -Math.PI / 2 : Math.PI / 2); if (heavy ? F.swing(u.x, u.y - u.h * .3, 0, CFG.heavyArea, u.el, 1) : F.swing(u.x, u.y - u.h * .42, i % 2 ? a - .3 : a + .3, 30 + i * 4, u.el)) return; rings.push({ arc: 1, x: u.x, y: u.y - u.h * .42, a, r: heavy ? 84 : 34 + i * 4, col: heavy ? "#ffb347" : "#fff", t: 0, w: heavy ? 2 : 1, dur: heavy ? .3 : .18, s: i % 2 ? -1 : 1 }); if (heavy) rings.push({ ...rings[rings.length - 1], a: a + Math.PI }); },
    shoot: ({ u, foe }) => say(foe ? "mz_throw" : u.snd?.[0] || "mz_bolt3", foe ? .8 : soft(u), u),
    counter: ({ t }) => { if (!F.swing(t.x, mid(t), -.55, 32, "ice")) rings.push({ arc: 1, x: t.x, y: mid(t), a: -.55, r: 30, col: "#b2f6ff", t: 0, w: 1.4, dur: .22, s: 1 }); say("mz_hblade", .7, t); },
    dodge: ({ u }) => { ring(u.x, u.y - 8, 56, "#83eaff", { dur: .3 }); say("evade", 1, u); if (u === b.me) slow = [.235, .42]; }, tired: ({ u }) => { if (u === b.me) say("evade", .5, u); },
    /* 普攻丟出去的炸彈爆炸、藥瓶摔破 */
    splash: ({ u, x, y, t, k, r }) => {
      const v = soft(u), Y = t ? mid(t) : y - 6;
      if (k === "bomb") { if (!F.area("area", x, y, { r, el: "fire", life: .45 })) ring(x, y, r, "#ff8a3c", { ground: 1 }); if (!far(u)) fx(ONE.fire, x, Y - 8, 96, { dur: .6 }); ring(x, Y, 34, "#ffd27a", { dur: .22 }); say("explode", .55 * v, { x }, .08); if (u === b.me) shake = Math.max(shake, 3); }
      else { ring(x, Y, 24, "#b8ffa8", { dur: .3 }); FE.hit("water", x, Y, { foot: 10 }); say("mz_water", .5 * v, { x }, .08); }
    },
    pop: ({ x, y, el, big }) => ring(x, y, big ? 30 : 15, COL[el] || "#fff", { dur: .2 }),
    strike: ({ u, t, el, small, fx: mine }) => { if (robot(mine)) { pets.on.petAct({ p: botOf(u), t, how: "shoot" }); say("gun", .8 * soft(u), t, .05); return; } if (hasFx(mine)) return; fx(ONE[el] || ONE[""], t.x, mid(t) - 6, small ? 52 : 75, { dur: .75 }); play(el === "dark" ? "Bdark" : el === "light" ? "Bholy" : el === "thunder" ? "Bbolt" : el === "fire" ? "Bfire" : el === "wind" ? "Bwind" : "Bslash", small ? .6 : .9); },
    area: ({ x, y, r, el, slot, side = "p", fx: mine }) => { if (!F.area("area", x, y, { r, el, life: .7 })) ring(x, y, r, COL[el], { dur: .55, ground: 1 }); if (hasFx(mine)) { shake = Math.max(shake, slot === "burst" ? 7 : 3); return; } if (slot === "burst") fx("B_" + (el || "star"), x, y - 40, r * 2.5, { dur: 1.1 }); else { const L = b.units.filter((e) => e.side !== side && e.alive && !e.hidden && Math.hypot(e.x - x, e.y - y) < r + (e.rad || 0)).slice(0, 8); if (!L.length || !el) fx(el ? ONE[el] : "B_slash", x, y - 40, el ? 220 : r * 2.3, { dur: 1.1 }); else L.forEach((e, i) => fx(ONE[el], e.x, mid(e), Math.max(85, e.h * 1.15), { dur: 1.1, wait: i * .06 })); } play(el === "dark" ? "Bhell" : el === "light" ? "Bsanct" : el === "fire" ? "Bfire" : el === "thunder" ? "Bbolt" : "Bwind"); shake = Math.max(shake, slot === "burst" ? 7 : 3); },
    aid: ({ L, u }) => helped(u, L),
    buff: ({ L, k, all, u, fx: mine }) => { if (hasFx(mine)) { helped(u, L, { heal: "T24", shield: "T26", buff: "T28", revive: "T31" }[k]); L.forEach((x) => ring(x.x, x.y, 26, k === "shield" ? "#9fd8ff" : k === "buff" ? "#ffe08a" : "#a8ff9f", { ground: 1 })); return; } const one = { heal: "T24", shield: "T26", buff: "T28", revive: "T31" }[k]; L.forEach((x) => fx(one, x.x, mid(x), 58)); if (all) ring(u.x, u.y, 130, k === "heal" || k === "revive" ? "#a8ff9f" : k === "shield" ? "#9fd8ff" : "#ffe08a", { ground: 1, dur: .5 }); play(k === "heal" || k === "revive" ? "light" : k === "shield" ? "iron" : "mz_hblade", .8); },
    debuff: ({ u, st, el, fx: mine }) => { if (hasFx(mine)) return; fx(STC[st] || "T23", u.x, mid(u), 55); ring(u.x, u.y, 34, COL[el], { ground: 1 }); play("dark", .8); },
    fx: ({ k, x, y, w }) => fx(k, x, y, w),
    status: ({ u, ty, fresh }) => { if (fresh && STC[ty] && ty !== "stun") fx(STC[ty], u.x, mid(u), 48); },
    elem: ({ el, u }) => F.area("elReact", u.x, mid(u), { el, r: 30, life: .8 }) || FE.hit(el, u.x, mid(u), { big: 1, foot: u.h * .5 }),
    chain: ({ a, b: d }) => { FE.chain([{ x: a.x, y: mid(a) }, { x: d.x, y: mid(d) }], { w: 5 }); play("Bbolt", .6); },
    charged: ({ u }) => { ring(u.x, mid(u), 46, "#ffe066", { dur: .4 }); if (u === b.me) { chant.full(); EV.text({ x: u.x, y: u.y - u.h - 22, text: "蓄力完成！放開", color: "#ffe066", big: 0 }); } },
    heavy: ({ u }) => { stop = .1; shake = Math.max(shake, 9); const v = soft(u); say(u.kind === "melee" ? "blunt" : "hit", v, u); cue("heavy", v); say(u.kind === "melee" ? "wind" : u.kind === "magic" ? "magic" : "light", 1.6 * v, u); EV.text({ x: u.x, y: u.y - u.h - 16, text: "重擊！", color: "#ffb347", big: 1 }); },
    chantReady: ({ u }) => { if (u === b.me) { chant.full(); EV.text({ x: u.x, y: u.y - u.h - 22, text: "唸滿了！放開施展", color: "#ffe066", big: 0 }); } },
    chantDone: (d) => { chant.done(d); shake = Math.max(shake, [0, 4, 7, 12][d.T]); if (d.T === 3) stop = .12; },
    castEnd: ({ broken, u }) => { if (broken && u === b.me) chant.broken(); },
    cast: ({ u, magic, slot, art, T: tier }) => { if (magic && !tier) { play("mz_chant", .6 * soft(u)); } if (slot === "burst" && b.crowd) { if (u === b.me) cutIn(cv.parentElement, u.name, art.n); ring(u.x, u.y, 60, COL[art.el || u.el], { ground: 1, dur: .6 }); clip("tw53/burst.mp3", soft(u)); } else if (slot === "burst") { near30 = { u, t: 0 }; flash = .5; hold = CFG.burstHold; if (u.side === "p" && !cutIn(cv.parentElement, u.name, art.n)) banner = { text: art.n, who: u.name, t: 0 }; ring(u.x, u.y, 60, COL[art.el || u.el], { ground: 1, dur: .6 }); clip("tw53/burst.mp3", u.ai ? .6 : 1); } },
    art: ({ u, slot, art, full, at, t }) => { const got = aid?.u === u ? aid : null; aid = null; if (robot(art.fx)) bot(u, slot, t); else if (hasFx(art.fx)) { playOwn(art.fx, u, art.el || u.el, CFG.chantMul[full] || 1, u !== b.me, got && { aid: [...got.m.keys()], one: got.one }, at); if (got && !reaches(art.fx)) got.m.forEach((k, x) => k && fx(k, x.x, mid(x), 58)); } if (slot !== "burst" && !full) EV.text({ x: u.x, y: u.y - u.h - 18, text: art.n, color: "#ffe9b0", big: 0, u, name: 1, el: art.el || u.el }); },
    summon: ({ u, fx: mine }) => F.area("poof", u.x, u.y - 14, { r: 34, el: u.el, life: .6 }) && hasFx(mine) || fx("T33", u.x, mid(u), 65), taunt: ({ u, r = 200 }) => { ring(u.x, u.y, r, "#ff6a5a", { ground: 1, dur: .5 }); play("Bpunch"); },
    roll: ({ u }) => { play("roll"); if (!F.area("dust", u.x, u.y, { small: 1, life: .45 })) ring(u.x, u.y, 18, "#d8c8a8", { ground: 1 }); }, jump: ({ u }) => say("jump", soft(u), u), guardUp: ({ u }) => cue("def", soft(u)), guard: ({ u, perfect }) => { if (perfect && u === b.me) stop = Math.max(stop, .12); say(perfect ? "parry" : "block", soft(u), u); if (!F.area("guard", u.x + u.dir * 8, mid(u), { big: perfect, life: .4 })) ring(u.x + u.dir * 12, mid(u), perfect ? 40 : 18, "#ffe9a0", { dur: .25 }); }, miss: () => play("dodge", .5),
    shield: ({ u }) => ring(u.x, mid(u), 32, "#9fd8ff"), shieldBreak: ({ u }) => { ring(u.x, mid(u), 44, "#9fd8ff"); FE.hit("ice", u.x, mid(u), {}); },
    land: ({ k, m, u }) => { const own20 = bossFx(k, m, u); if (own20) { /* 九尾貓、巨木靈有自己的演出 */ } else if (k.shape === "c") { if (!F.area("area", k.x, k.y, { r: k.r, col: COL[m.el] || "#ffb080", life: .55 })) ring(k.x, k.y, k.r, COL[m.el] || "#ffb080", { ground: 1 }); if (m.el) { fx(ONE[m.el], k.x, k.y - 20, k.r * 2.4, { dur: .7 }); } else if (k.r > 60) FE.hit("earth", k.x, k.y - 10, { big: 1, foot: 10 }); } if (k.roots && !own20) for (let i = 1; i < 6; i++) FE.hit("grass", k.x + Math.cos(k.a) * k.len * i / 6, k.y + Math.sin(k.a) * k.len * i / 6, {}); if (k.raid) { ring(k.src.x, k.src.y, 300, COL[m.el] || "#ffb080", { ground: 1 }); flash = .3; shake = 7; } else if (k.shape === "all") { fx("B_" + m.el, b.W / 2, b.H * .55, 620, { dur: 1.3 }); flash = .8; shake = 12; play("Bhell"); } else {
      const kind = {dash:"衝撞",roots:"盤根錯節",leap:"巨人重踏",burrow:"山崩地裂",cloud:"毒氣",rain:"彈雨"}[m.k];
      const fx53 = u.boss && m.k!=="smash" && tw53File(typeof m.n==="string" ? m.n : kind || "");
      if (m.hush) { /* 龍息有自己的聲音 */ } else if(fx53) clip("tw53/"+fx53,.6); else say(u.boss ? "Bpunch" : "mz_eswing", .7, u);
    } if (u.boss) shake = Math.max(shake, 4); },
    big: ({ u, m, t }) => { EV.text({ x: u.x, y: Math.max(cam.y + 70, u.y - u.h * (u.foe.head || 1) - 10), text: m.n, color: "#ff9a7a", big: 1 }); const snd53=u.boss && tw53File(m.n); if(snd53)clip("tw53/"+snd53,.75); else play(u.boss ? "roar" : "Bdark", .5);
      if (t === b.me) EV.text({ x: t.x, y: t.y - t.h - 26, text: "重擊瞄準你！舉盾或翻滾", color: "#ffe27a", big: 1 }); else if (!t) EV.text({ x: b.me.x, y: b.me.y - b.me.h - 26, text: b.units.some((x) => x.man && x.tank && x.alive && x !== b.me) ? "躲不掉！舉盾、靠到坦克身邊" : "躲不掉！舉盾", color: "#ffe27a", big: 1 }); },
    ult: ({ name, u, note }) => { if (!b.crowd) hold = CFG.burstHold; shake = Math.max(shake, 12); const cut = cutBoss(cv.parentElement, img(foeFile(u.code)), u.code, name); banner = { text: cut ? note || "站進亮圈！" : name, who: u.name, t: 0, foe: 1, note: cut ? "" : note || "站進亮圈！", small: cut }; BOSS20[u.code] && F.boss("burst", u.x, u.y - u.h * .4, { ty: u.code, r: 51 }); const ult53=tw53File(name); if(ult53)clip("tw53/"+ult53,.85); else { play("roar"); clip("earthquake.mp3", .8, 1600); play("burst", .9, .3); } }, zone: () => play("mz_water", .5), burrow: ({ u }) => FE.hit("earth", u.x, u.y - 8, { foot: 8 }), nap: ({ u }) => u.code === "cat" && F.boss("nap", u.x, u.y - u.h * .35, { ty: "cat", r: 51, life: 2.4, on: () => u.alive && u.act?.k === "nap" }) || EV.text({ x: u.x, y: u.y - u.h, text: "Zzz", color: "#c8d8ff", big: 1 }),
    down: ({ u }) => { fx("T19", u.x, u.y - u.h, 75); shake = 6; play("Bpunch"); }, kill: ({ u }) => { if (!u.man) { say("kill", u.boss ? 1.3 : .8, u, .12); if (u.boss) slow = [2, .3]; if (!F.area("mdie", u.x, mid(u), { r: u.boss ? 65 : 34, el: u.el, life: .7 })) ring(u.x, u.y, u.rad * 3, "#fff3c0", { ground: 1 }); if (u.boss) { shake = 12; flash = .7; fx("B_star", u.x, mid(u), 320); } } }, rescue: ({ k }) => { if (k === "start") play("sel"); }, revive: ({ u }) => { fx("T31", u.x, mid(u), 60); say("revive", 1, u, .3); },
    mend: ({ u }) => { play("iron", .7); ring(u.x, u.y, u.rad * 2.4, "#ffe27a", { ground: 1 }); }, mended: ({ u }) => { play("light", .8); ring(u.x, u.y, u.rad * 3, "#a8ff9f", { ground: 1, dur: .5 }); },
    /* 專屬玩法：一圈光加一個音效；光球 */
    drop: () => play("up", .5),
    mark: ({ x, y, r, col, el, snd, dur = .4 }) => { ring(x, y, r, col || COL[el], { ground: 1, dur }); if (snd) say(snd, .8, { x }); }, orb: (d) => { sigs.orb(d); if (d.flash) play("ready", .7); },
    dragon: (d) => dk.on(d), late: () => { banner = { text: "決戰時刻", who: "", t: 0, foe: 1, note: "雙方傷害會越來越高", small: 1 }; play("roar", .6); },
    spawn: ({ u }) => { if (BOSS20[u.code]) F.boss("arrival", u.x, u.y, { ty: u.code, r: 51 }); else if (u.code === "sapling") F.boss("seed", u.x, u.y, { ty: "tree", r: 15 }); else ring(u.x, u.y, 40, "#d8b0ff", { ground: 1 }); if (u.boss && !u.post) play("gong", 1, 1); },
  };

  /* 九尾貓、巨木靈每招落地時的演出（迷宮的 M20），回傳有沒有畫 */
  function bossFx(k, m, u) {
    const ty = u.code, d = (id, x, y, o = {}) => F.boss(id, x, y, { ty, r: k.r || 32, ...o }), spots = (n, id) => { let ok20 = false; for (let i = 0; i < n; i++) { const x = 40 + Math.random() * (b.W - 80), y = b.H * .3 + Math.random() * b.H * .65; if (!k.safe.some((s) => Math.hypot(s.x - x, s.y - y) < s.r + 30)) ok20 = d(id, x, y, { r: 34, wait: i * .07 }) || ok20; } return ok20; };
    if (!BOSS20[ty] || k.raid) return false;
    const a = Math.atan2(k.y - u.y, k.x - u.x);
    if (ty === "cat") return m.k === "leap" ? d("pounce", k.x - Math.cos(a) * 50, k.y - Math.sin(a) * 50, { a, len: 50 }) : m.k === "rain" ? d("nine", k.x, k.y - 15, { a: Math.random() < .5 ? .6 : -.6, r: 29 }) : k.shape === "all" ? spots(9, "nine") : d("claw", k.x, k.y - 15, { a });
    if (k.roots) { let y20 = false; for (let i = 1; i < 7; i++) y20 = d("roots", k.x + Math.cos(k.a) * k.len * i / 7, k.y + Math.sin(k.a) * k.len * i / 7, { r: 24, wait: i * .04 }) || y20; return y20; }
    return k.shape === "all" ? spots(9, "strangle") : m.k === "ring" ? d("burst", k.x, k.y, { r: k.r * .7 }) : d("roots", k.x, k.y);
  }

  const flora = createFlora(c, img, still);
  const pets = createPetDraw(c, { img, ring, text: (d) => EV.text(d), say, mid, still }); Object.assign(EV, pets.on);
  const dk = createDragonDraw(c, { img, label: (...a) => label(...a), ring, text: EV.text, mid, kick: (s, f) => { shake = Math.max(shake, s); flash = Math.max(flash, f); }, dust: (x, y) => F.area("dust", x, y, { small: 1, life: .5 }) });
  const sigs = createSigDraw(c, (...a) => label(...a)), dropped = createDropDraw(c, (...a) => label(...a));
  const airs = createAirDraw(c, { img, ring, say, play, mid, still, label: (...a) => label(...a), kick: (v) => { shake = Math.max(shake, v); }, chain: (L) => FE.chain(L, { w: 5 }) }); Object.assign(EV, airs.on);
  /* ---------- 小人與敵人 ---------- */
  function manPose(u) {
    const A = u.act, f = u.face, loop = (n, s) => Math.floor(T * s) % n;
    if (b.over === "win" && u.alive) return ["win", 1, loop(4, 6), 1];
    if (!u.alive) return ["hit", 2, Math.min(3, Math.floor((b.time - u.deadT) / .14)), u.dir];
    if (u.st.freeze) return ["hit", 1, 0, u.dir];
    if (u.st.stun || u.st.sleep) return ["hit", 1, loop(4, u.st.sleep ? 2 : 6), u.dir];
    if (A?.k === "roll") return ["roll", 2, Math.min(3, Math.floor(A.t / A.dur * 4)), u.dir];
    if (u.j2 && u.lob && !A) return ["roll", 2, Math.min(3, Math.floor(u.lob.t / u.lob.T * 4)), u.dir];   // 二段跳：在空中翻一圈
    const up = u.vz / (u.low ? CFG.jumpLow : 1);
    if (u.z > 0 && !["atk", "cast", "ready", "skill"].includes(A?.k)) return ["jump", f, u.fly2 ? 2 : up > 160 ? 1 : up > -160 ? 2 : 3, u.dir];
    if (A?.k === "atk") return ["atk", A.i === 3 ? 2 : A.i === 2 ? 1 : 0, A.t < A.at ? Math.min(1, Math.floor(A.t / A.at * 2)) : Math.min(3, 2 + Math.floor((A.t - A.at) / (A.dur - A.at) * 2)), u.dir];   // 打中的那一刻剛好是第三格
    if (A?.k === "cast" || A?.k === "ready") return ["chant", f, loop(4, 8), u.dir];
    if (A?.k === "skill") return ["atk", A.slot === "burst" || u.kind !== "melee" ? 2 : 1, Math.min(3, 1 + Math.floor(A.t / A.dur * 3)), u.dir];
    if (u.hurt > .02) return ["hit", 0, u.hurt > .12 ? 0 : 2, u.dir];
    if (u.guard) return ["hit", 0, 1, u.dir];
    if (u.chg?.t >= CFG.heavyShow) return ["atk", 0, windup(u.sig), u.dir];      // 蓄力：停在舉起武器、拉滿弓的那一格
    if (u.moving) return [u.moving, f, Math.floor(u.walk / (u.moving === "run" ? 17 : 13)) % 4, u.dir];
    return ["walk", f, 1, u.dir];
  }
  /* 坐著的圖：men/<代號>_sit.webp 直的三格（正面、背面、朝右）；圖還沒載好就先站著 */
  const seat = (u) => { const i = u.sit && u.alive && !u.moving && !(u.z > 0) && b.over !== "win" && sitTop(u.code) && img(`men/${u.code}_sit.webp`); return i && ok(i) ? i : null; };
  const tall = (u) => (seat(u) ? sitTop(u.code) * b.size : u.h);
  function drawMan(u) {
    if (u.hidden) return; const sit = seat(u);
    if (sit) { const worn = u.st.armor && suit(sit, u.code, "sit") || sit, m = b.size, flip = u.face === 2 && u.dir < 0, wade = b.show?.wade, paint = (k = 1) => { c.save(); c.globalAlpha *= k; c.translate(u.x, u.y); if (flip) c.scale(-1, 1); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(worn, 0, u.face * 192, 192, 192, -48 * m, -91 * m, 96 * m, 96 * m); c.restore(); }; return void (wade ? wade(c, u, T, [worn, 0, u.face * 192, flip], paint) : paint()); }
    const [a, row, col, dir] = manPose(u), pic = img(a === "atk" && armFile(u.code, u.sig) || `men/${u.code}_${a}.webp`), bare = ok(pic) || !b.crowd ? pic : img(`men/${u.code}_walk.webp`); if (!ok(bare)) return;
    const raw = u.st.armor && suit(bare, u.code, bare === pic ? a : "walk") || bare;      // 血紅戰甲：整個人換成戰甲的樣子
    const i = far(u) && a !== "walk" && a !== "run" && a !== "atk" ? raw : dress(raw, u.code, a === "atk" && u.act?.toss ? "toss" : a, u.sig, b.crowd) || raw;      // 手上的武器跟著職業
    const front = (a === "walk" || a === "run" || a === "jump" || a === "chant") && row < 2 || (a === "hit" && row === 1) || (a === "win" && row < 2);
    const flip = dir < 0 && !front, m = b.size, wade = b.show?.wade, paint = (k = 1) => {
      c.save(); c.globalAlpha *= k; c.translate(u.x, u.y - (u.z || 0)); if (flip) c.scale(-1, 1);
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";      // 圖是兩倍大，縮小時要平滑才不會缺點
      if (u.iv > 0 && u.act?.k !== "roll" && Math.floor(T * 16) % 2) c.globalAlpha *= .55;
      if (!u.alive) c.globalAlpha *= .75;
      if (u.st.evade) c.globalAlpha *= .75;
      if (u.st.hide) c.globalAlpha *= .3;
      if (u !== b.me && b.me.man && b.me.alive && u.alive && u.y > b.me.y && u.y - b.me.y < u.h * .8 && Math.abs(u.x - b.me.x) < u.h * .4) c.globalAlpha *= .5;   // 隊友擋在自己前面時變淡
      c.drawImage(i, col * 192, row * 192, 192, 192, -48 * m, -91 * m, 96 * m, 96 * m); c.restore();
    };
    wade ? wade(c, u, T, [i, col * 192, row * 192, flip], paint) : paint();      // 場景 PVP：走進水裡
  }
  function drawFoe(u) {
    if (u.foe.dragon) return dk.draw(u, T, b);
    if (u.hidden) { c.fillStyle = "#6a4a2a"; c.beginPath(); c.ellipse(u.x, u.y, 18, 8, 0, 0, 7); c.fill(); return; }
    if (u.post) return drawPost(u);
    if (u.foe.dummy) return drawDummy(u);
    const i = img(foeFile(u.code)); if (!ok(i)) return;
    let f = 0; const A = u.act;
    if (!u.alive) f = 12 + Math.min(3, Math.floor((b.time - u.deadT) / .16));
    else if (u.down > 0 || u.st.stun || u.st.sleep || u.st.freeze) f = 10 + (u.st.freeze ? 0 : Math.floor(T * 4) % 2);
    else if (u.hurt > .02) f = 8;
    else if (u.gale > b.time || u.lifted) f = 8; else if (A) f = A.k === "nap" ? 10 : A.t < A.wind ? 4 + (A.t > A.wind * .6 ? 1 : 0) : u.code === "goblin" || u.code === "slime" ? 6 : A.t < A.wind + .15 ? 6 : 7;
    else if (u.moving) f = Math.floor(u.walk / 14) % 4; else f = Math.floor(T * 2.4) % 2;
    const gone = u.alive ? 1 : Math.max(0, 1 - (b.time - u.deadT - .8) / .6); if (!gone) return;
    const s = u.h * 1.12 / 112, w = 128 * s, sx = u.dir * (u.foe.left ? -1 : 1), y = u.y - (u.z || 0) - (u.fly && u.alive ? 14 + Math.sin(T * 5 + u.x) * 3 : 0), breath = u.foe.fix || !u.moving ? 1 + Math.sin(T * 3) * .012 : 1;
    if (u.afx && u.alive && !u.nabbed) { const col = AURA[u.afx]; c.save(); c.globalCompositeOperation = "lighter"; const r = u.rad * 2.6 + (still ? 0 : Math.sin(T * 4) * 3), g = c.createRadialGradient(0, 0, 2, 0, 0, r); g.addColorStop(0, `rgba(${col},.55)`); g.addColorStop(1, `rgba(${col},0)`); c.translate(u.x, u.y - 2); c.scale(1, .5); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.restore(); }
    c.save(); c.globalAlpha = gone; c.translate(u.x + (u.hurt > .1 ? Math.sin(T * 90) * 2 : 0), y); c.scale(sx, breath); c.imageSmoothingEnabled = false; c.drawImage(i, f % 4 * 128, Math.floor(f / 4) * 128, 128, 128, -w / 2, -124 * s, w, w); c.restore();
  }
  /* 練功場的木樁：dojo/<代號>.webp，左格完好、右格壞掉，腳底在最下面一列 */
  function drawPost(u) {
    const i = img(`dojo/${u.code}.webp`); if (!ok(i)) return drawDummy(u);
    const w = i.naturalWidth / 2, h = i.naturalHeight, mend = u.mend > 0;
    c.save(); c.translate(u.x, u.y); c.rotate(u.hurt > 0 && !mend && !still ? Math.sin(T * 60) * .07 : 0); c.scale(b.zoom, b.zoom); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
    c.drawImage(i, mend ? w : 0, 0, w, h, -w / 2, -h, w, h); c.restore();
  }
  /* 名字、血條、數字：練功場要看得到確切 HP */
  function postBar(u) {
    const w = 78, y = u.y + 8, mend = u.mend > 0, p = mend ? 1 - u.mend / CFG.mend : u.hp / u.mh;
    c.fillStyle = "rgba(20,12,8,.85)"; c.fillRect(u.x - w / 2 - 1, y - 1, w + 2, 9);
    c.fillStyle = mend ? "#e8c65a" : u.side === "p" ? "#62cf62" : "#e2574a"; c.fillRect(u.x - w / 2, y, w * p, 7);
    if (u.sh > 0) { c.fillStyle = "rgba(200,235,255,.95)"; c.fillRect(u.x - w / 2, y, w * Math.min(1, u.sh / u.mh), 2.5); }
    label(mend ? `修復中 ${Math.ceil(u.mend)}` : `${Math.ceil(u.hp)}／${u.mh}`, u.x, y + 20, mend ? "#ffe27a" : "#ffffff", 11);
    label(u.name, u.x, y + 34, u.side === "p" ? "#c8ffd0" : "#ffe0c8", 11);
    tags(u, u.x, u.y - u.h - 6);
  }
  /* 幻想副本挑戰的木樁：用練功場的像素木樁 */
  function drawDummy(u) {
    const i = img("dojo/post_man.webp"); if (!ok(i)) return;
    const w = i.naturalWidth / 2, h = i.naturalHeight;
    c.save(); c.translate(u.x, u.y); c.rotate(u.hurt > 0 && !still ? Math.sin(T * 60) * .07 : 0); c.scale(b.zoom, b.zoom); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(i, 0, 0, w, h, -w / 2, -h, w, h); c.restore();
  }
  function tele(k) {
    if (!k.good && F.tele(k, b)) { if (k.jump) { const d = k.shape === "r" ? Math.min(110, k.len / 2) : 0; label("跳", k.x + Math.cos(k.a || 0) * d, k.y + Math.sin(k.a || 0) * d + 4, "#fff3c0"); } if (k.follow) label("重擊", k.x, k.y + k.r / 1.15 + 14, "#ffd0a0", 13); if (k.shape === "all") for (const s of k.safe) label("安全", s.x, s.y + 4, "#e8fff2"); return; }
    const p = 1 - Math.max(0, k.t) / k.dur, col = k.good ? "110,240,150" : k.side === "e" ? "120,200,255" : k.jump ? "255,190,40" : "255,60,40";
    c.save(); c.fillStyle = `rgba(${col},.2)`; c.strokeStyle = `rgba(${col},.95)`; c.lineWidth = 2;
    if (k.shape === "c") { c.beginPath(); c.ellipse(k.x, k.y, k.r, k.r / 1.15, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = `rgba(${col},.32)`; c.beginPath(); c.ellipse(k.x, k.y, k.r * p, k.r * p / 1.15, 0, 0, 7); c.fill(); if (k.jump) label("跳", k.x, k.y + 4, "#fff3c0"); if (k.follow) label("重擊", k.x, k.y + k.r / 1.15 + 14, "#ffd0a0", 13); }
    else if (k.shape === "r") { c.translate(k.x, k.y); c.rotate(k.a); c.beginPath(); c.rect(0, -k.wid / 2, k.len, k.wid); c.fill(); c.stroke(); c.fillStyle = `rgba(${col},.32)`; c.fillRect(0, -k.wid / 2, k.len * p, k.wid); if (k.jump) { c.translate(Math.min(110, k.len / 2), 0); c.rotate(-k.a); label("跳", 0, 4, "#fff3c0"); } }
    else if (k.shape === "f") { const fan = (r) => { c.beginPath(); c.moveTo(k.x, k.y); for (let i = 0; i <= 16; i++) { const a = k.a - k.sp + k.sp * i / 8, x = Math.cos(a), y = Math.sin(a), d = r / Math.hypot(x, y * 1.15); c.lineTo(k.x + x * d, k.y + y * d); } c.closePath(); }; fan(k.r); c.fill(); c.stroke(); c.fillStyle = `rgba(${col},.32)`; fan(k.r * p); c.fill(); }
    else if (k.shape === "none") { c.restore(); return; }
    else if (k.raid) { c.fillStyle = `rgba(150,30,30,${.06 + p * .16})`; c.fillRect(0, 0, b.W, b.H); c.strokeStyle = `rgba(255,120,70,${.35 + p * .5})`; c.lineWidth = 4; for (let i = 0; i < 3; i++) { const r = ((p * 1.5 + i / 3) % 1) * 260; c.globalAlpha = 1 - r / 260; c.beginPath(); c.ellipse(k.src.x, k.src.y, r, r / 1.6, 0, 0, 7); c.stroke(); } }
    else if (k.shape === "all") { c.beginPath(); c.rect(0, 0, b.W, b.H); for (const s of k.safe) { c.moveTo(s.x + s.r, s.y); c.arc(s.x, s.y, s.r, 0, Math.PI * 2, true); } c.fillStyle = `rgba(120,20,40,${.25 + p * .3})`; c.fill("evenodd"); c.strokeStyle = "#a8ffd0"; c.lineWidth = 3; for (const s of k.safe) { c.fillStyle = `rgba(140,255,200,${.18 + Math.sin(T * 8) * .08})`; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 7); c.fill(); c.stroke(); label("安全", s.x, s.y + 4, "#e8fff2"); } }
    c.restore();
  }
  function label(t, x, y, col, size = 12) { c.font = `700 ${size}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; c.textAlign = "center"; c.lineWidth = 3; c.lineJoin = "round"; c.strokeStyle = "rgba(20,12,8,.85)"; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); }
  /* 倒下的隊友：綠色光圈、「倒下了」；急救時頭上是讀條（迷宮的 rsDraw） */
  function fallen(u) {
    const r = b.saved(u), k = still ? .5 : .5 + .5 * Math.sin(T * 5), y = u.y + 34; c.save(); c.strokeStyle = r ? "#fff0a8" : "#7fe27a"; c.globalAlpha = r ? .95 : .55 + .4 * k; c.lineWidth = 2.5; c.beginPath(); c.ellipse(u.x, u.y - 2, 44 + 3 * k, 17 + k, 0, 0, 7); c.stroke(); c.globalAlpha = 1;
    c.font = "700 13px 'Noto Sans TC', sans-serif"; c.textAlign = "center"; c.lineWidth = 3.5; c.strokeStyle = "rgba(0,0,0,.85)"; const t = r ? `急救中 ${Math.max(0, (b.crowd?.aid?.t || CFG.rescue.t) - r.t).toFixed(1)} 秒` : `${u.name} 倒下了`; c.strokeText(t, u.x, y); c.fillStyle = r ? "#d8ffd0" : "#ffd9d9"; c.fillText(t, u.x, y);
    if (r) { c.fillStyle = "rgba(0,0,0,.7)"; c.fillRect(u.x - 30, y + 5, 60, 7); c.fillStyle = "#7fe27a"; c.fillRect(u.x - 29, y + 6, 58 * Math.min(1, r.t / (b.crowd?.aid?.t || CFG.rescue.t)), 5); }
    c.restore();
  }
  function bars(u) {
    if (u.post) return postBar(u);
    if (b.show && !b.show.bars) { if (u.man && !u.hidden && b.show.name(u)) label(u.name, u.x, u.y - (u.z || 0) - tall(u) - 8, u === b.me ? "#fff3a8" : "#e8f4ff", 10.5); return; }
    const foot = chant.bar(u);                                  // 讀條在腳底下
    if (u.alive && chant.busy(u)) return tags(u, u.x, foot ? foot + 14 : u.y + 16); // 詠唱時頭上是符文光環，先不畫名字和血條
    if (!u.alive && u.man && !u.hidden && !b.over) return fallen(u);
    if (!u.alive || u.hidden) return; if (u.boss) return tags(u, u.x, u.y - u.h * (u.foe.head || 1) - (u.z || 0));
    const w = u.man ? 56 : Math.max(30, u.h * .6), y = u.y - (u.z || 0) - (u.man ? tall(u) : u.h) - (u.fly ? 24 : 9), r = (v, col, yy, h) => { c.fillStyle = col; c.fillRect(u.x - w / 2, yy, w * Math.max(0, Math.min(1, v)), h); };
    if (!u.foe?.dummy) { c.fillStyle = "rgba(20,12,8,.8)"; c.fillRect(u.x - w / 2 - 1, y - 1, w + 2, 6); if (u.hpT > u.hp / u.mh) r(u.hpT, u.man ? "#d8483a" : "#ffd9c8", y, 4); r(u.hp / u.mh, u.man ? (u === b.me ? "#6fd86a" : "#58b8d8") : "#e2574a", y, 4); if (u.sh > 0) r(u.sh / u.mh, "rgba(200,235,255,.9)", y, 1.6); }
    if (u.foe && u.el && !u.foe.dummy) { c.fillStyle = COL[u.el]; c.beginPath(); c.arc(u.x - w / 2 - 6, y + 2, 5.5, 0, 7); c.fill(); c.fillStyle = "#24160c"; c.font = '700 8px "Noto Sans TC","Microsoft JhengHei",sans-serif'; c.textAlign = "center"; c.fillText(ELN[u.el], u.x - w / 2 - 6, y + 5); }
    if (u.afx) label(u.name, u.x, y - 4, "#ffd9a0", 10);
    if (u.man && (!b.show || b.show.name(u))) label(u.name, u.x, y - 4, u === b.me ? "#fff3a8" : "#e8f4ff", 9.5);
    tags(u, u.x, y - (u.man || u.afx ? 14 : 3));
  }
  /* 頭上的狀態：不利的是盾牌圖示（status.js，易傷寫層數），有利的是小方塊字 */
  function tags(u, x, y) {
    const K = Object.keys(u.st).filter((k) => TAG[k] || mark.has(k)), bad = K.filter((k) => mark.has(k)).slice(0, 5), L = K.filter((k) => !mark.has(k)).slice(0, 6);
    L.forEach((k, i) => { const X = x + (i - (L.length - 1) / 2) * 12; c.fillStyle = TAG[k][1]; c.beginPath(); c.roundRect(X - 5.5, y - 11, 11, 11, 2.5); c.fill(); c.fillStyle = "#24160c"; c.font = '700 9px "Noto Sans TC","Microsoft JhengHei",sans-serif'; c.textAlign = "center"; c.fillText(TAG[k][0], X, y - 2.4); });
    if (bad.length) { const w = 19, Y = y - (L.length ? 13 : 0); bad.forEach((k, i) => mark.draw(c, k, x + (i - (bad.length - 1) / 2) * (w + 2), Y, w, k === "vuln" || k === "sad" ? u.st[k].n || 1 : null)); }
  }

  /* 自己的腳步聲跟著走路動畫，一輪四格踩兩步；聲音照腳下的地面 */
  const GROUND = { p: "dirt", "+": "stone" }; // s05 的路是石板
  function steps() {
    dk.steps(b); if (b.me.foe?.dragon) return; // 龍王有自己的踏地聲
    const u = b.me, ground = () => { const k = MAPS[b.map]?.[Math.floor(u.y / TILE)]?.[Math.floor(u.x / TILE)]; return b.show?.floor || (k === "p" && b.map === "s05" ? "stone" : GROUND[k] || "grass"); };
    if (high > 0 && u.z <= 0 && u.alive) footstep(ground(), .24); high = u.z;
    const g = u.alive && u.moving && u.z <= 0 && !u.act ? Math.floor(u.walk / (u.moving === "run" ? 34 : 26)) : -1; if (g !== gait && g >= 0 && gait >= 0) footstep(ground(), u.moving === "run" ? .16 : .11); gait = g;
    const full = u.alive && u.en >= CFG.energyMax; if (full && !ready && b.time > 1) play("full"); ready = full;
  }
  /* 血條分兩層：上層立刻變短，下層停一下再慢慢追上 */
  function trail(u, dt) { const p = Math.max(0, u.hp / u.mh); if (u.hpT === undefined || p >= u.hpT) { u.hpT = p; u.hpW = .15; } else if ((u.hpW -= dt) <= 0) u.hpT = Math.max(p, u.hpT - Math.max(.12, (u.hpT - p) * 3) * dt); if (p !== u.hpP) { if (p < u.hpP) u.hpW = .15; u.hpP = p; } }

  /* ---------- 一格畫面 ---------- */
  const home = { x: 0, y: 0 }, ease = (p) => p * p * (3 - 2 * p);
  function burstNear(dt) {
    if (!near30 || still) return 0;
    const t = near30.t += dt, H = CFG.burstHold, w = t < .2 ? ease(t / .2) : t < H ? 1 : t < H + .5 ? 1 - ease((t - H) / .5) : 0; if (t >= H + .5) near30 = null; return w;
  }
  /* 很多人同場：看題目時整個場地都要看得到，打鬥時拉近看自己 */
  function wide(dt) {
    const vw = cv.clientWidth, vh = cv.clientHeight, F = b.show.frame?.(vw, vh), all = Math.min(vw / b.W, vh / b.H), z = F ? F.z : b.show.zoom ? b.show.zoom(vw, vh) : b.show.wide ? Math.max(all, .5) : Math.max(all, Math.min(vw, vh) / 470), k = cam.on ? 1 - Math.exp(-4 * dt) : 1; cam.on = 1;
    cam.base += (z - cam.base) * k; cam.z = cam.base * zoom.step(dt); cam.w = vw / cam.z; cam.h = vh / cam.z; const f = b.me, at = (t, n, N) => (n >= N ? (N - n) / 2 : Math.max(0, Math.min(N - n, t - n / 2)));
    /* b.show.frame：鏡頭固定對準一塊區域（ox/ 公布答案後）；滾輪拉近時還是跟著自己 */
    const lock = F && cam.z < cam.base * 1.03; cam.lock = (cam.lock || 0) + ((lock ? 1 : 0) - (cam.lock || 0)) * k;
    home.x += ((lock ? F.x : f.x) - home.x) * k; home.y += ((lock ? F.y : f.y - f.h * .5) - home.y) * k; const mix = (a, c2) => a + (c2 - a) * cam.lock; cam.x = mix(at(home.x, cam.w, b.W), home.x - cam.w / 2); cam.y = mix(at(home.y, cam.h, b.H), home.y - cam.h / 2);
    const s = b.show.shake?.(dt); if (s) { cam.x += s[0] / cam.z; cam.y += s[1] / cam.z; }
  }
  /* cam.base 是沒有用滾輪時的倍數；滾輪拉近時鏡頭跟著自己（wheel.js） */
  function camera(dt) {
    if (b.show) return wide(dt);
    const vw = cv.clientWidth, vh = cv.clientHeight, cover = Math.max(vw / b.W, vh / b.H), m = Math.min(vw, vh), f = b.me.alive || b.role !== "dragon" ? b.me : b.units.find((u) => u.man && u.alive) || b.me, boss = b.me.boss && b.me.alive ? b.me : b.units.filter((u) => u.boss && !u.post && u.alive).sort((p, q) => Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y))[0];
    // 有 BOSS 時鏡頭拉遠一點，並讓 BOSS 的頭和自己都留在畫面裡
    cam.z = Math.max(.6, Math.min(cover, m / ((m < 560 ? 330 : 400) + (boss ? (vh < 560 && vw > vh ? 95 : 50) : 0)))); cam.base = cam.z; const was = zoom.k, more = zoom.step(dt), z0 = cam.z *= more, self = Math.min(1, (more - 1) * 2); cam.w = vw / cam.z; cam.h = vh / cam.z;
    if (more !== was) { home.x += cam.w * (more / was - 1) / 2; home.y += cam.h * (more / was - 1) / 2; }      // 從畫面中間縮放
    let tx = boss ? f.x * .6 + boss.x * .4 : f.x, ty = boss ? Math.max(f.y + 46 - cam.h / 2, (f.y + 30 + boss.y - boss.h) / 2) : f.y - (f.man ? f.h * .46 : 24), fit = (t, w, W, top = 0) => (w >= W ? (W - w) / 2 : Math.max(-top, Math.min(W - w, t - w / 2)));
    tx += (f.x - tx) * self; ty += (f.y - f.h * .46 - ty) * self;
    // 直拿手機時地圖往上放，下面留給按鈕
    const X = fit(tx, cam.w, b.W), Y = cam.h >= b.H ? (b.H - cam.h) * (vh > vw ? .2 : .5) : fit(ty, cam.h, b.H, 44 / cam.z), k = cam.on ? 1 - Math.exp(-7 * dt) : 1; cam.on = 1; home.x += (X - home.x) * k; home.y += (Y - home.y) * k; if (more > 1) { home.x = fit(home.x + cam.w / 2, cam.w, b.W); if (cam.h < b.H) home.y = fit(home.y + cam.h / 2, cam.h, b.H, 44 / cam.z); } cam.x = home.x; cam.y = home.y;
    // 極限爆發：全場停的那一秒拉近，施放的人放中間（站在地圖邊邊時少露一點圖外，但最多離中心 15%），再平滑回到原位
    const w = burstNear(dt); if (!w) return;
    const u = near30.u, z = z0 * (1 + CFG.burstZoom), zw = vw / z, zh = vh / z, put = (t, n, W, top = 0) => Math.max(t - n * .15, Math.min(t + n * .15, n >= W ? W / 2 : Math.max(n / 2 - top, Math.min(W - n / 2, t))));
    const dx = put(u.x, zw, b.W), dy = put(u.y - (u.z || 0) - (u.h || 48) * .46, zh, b.H, 44 / z);
    const cx = home.x + cam.w / 2, cy = home.y + cam.h / 2, mx = cx + (dx - cx) * w, my = cy + (dy - cy) * w;
    cam.z = z0 * (1 + CFG.burstZoom * w); cam.w = vw / cam.z; cam.h = vh / cam.z; cam.x = mx - cam.w / 2; cam.y = my - cam.h / 2;
  }
  function draw(dt) {
    T += dt; camera(dt); if (!b.over) steps(); b.units.forEach((u) => trail(u, dt)); chant.step(dt, b.units, b.me);
    const m = img(mapFile(b.map)), W = cv.width, H = cv.height;
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#0e1410"; c.fillRect(0, 0, W, H);
    if (ok(m) && (cam.w > b.W + 1 || cam.h > b.H + 1 || near30)) { if (!back) { back = document.createElement("canvas"); back.width = 64; back.height = 54; const x = back.getContext("2d"); x.drawImage(m, 0, 0, 64, 54); x.fillStyle = "rgba(8,14,10,.55)"; x.fillRect(0, 0, 64, 54); } const s = Math.max(W / 64, H / 54); c.imageSmoothingEnabled = true; c.drawImage(back, (W - 64 * s) / 2, (H - 54 * s) / 2, 64 * s, 54 * s); }
    const z = cam.z * dpr, q = still ? 0 : shake; shake = Math.max(0, shake - dt * 22);
    c.setTransform(z, 0, 0, z, (-cam.x + (Math.random() - .5) * q) * z, (-cam.y + (Math.random() - .5) * q) * z);
    if (ok(m)) { const S = SCENES[b.map]?.hd ? m.naturalWidth / b.W : 0; if (S) { const x = Math.max(0, cam.x - 8), y = Math.max(0, cam.y - 8), w = Math.min(b.W - x, cam.w + 24), h = Math.min(b.H - y, cam.h + 24); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; c.drawImage(m, x * S, y * S, w * S, h * S, x, y, w, h); } else c.drawImage(m, 0, 0, b.W, b.H); }      // 場景的底圖很大又細，只畫看得到的地方並且要平滑
    flora.ground(b, m, cam, T, dt); b.show?.ground?.(c, T, dt); c.imageSmoothingEnabled = false;
    for (const k of b.zones) { if (F.pool(k, T)) continue; c.fillStyle = `rgba(150,90,190,${.18 + .1 * Math.sin(T * 4)})`; c.strokeStyle = "rgba(200,140,240,.8)"; c.lineWidth = 1.5; c.beginPath(); c.ellipse(k.x, k.y, k.r, k.r / 1.15, 0, 0, 7); c.fill(); c.stroke(); }
    sigs.ground(b, T); airs.ground(b, T); dk.ground(b, T); F.step(dt); b.tele.forEach(tele); F.paint(true); castRing(b, T, dt);
    rings.forEach((r) => { r.t += dt; if (r.ground) drawRing(r); });
    sheets.forEach((s) => { if (ok(s.i) || s.t < 0) s.t += dt; else if ((s.late = (s.late || 0) + dt) > 1.2) s.t = s.dur; }); // 圖還沒下載好就等一下，太久就不播
    const U = b.units.filter((u) => !b.show?.veil?.(u)).sort((p, q) => p.y - q.y), things = [...sigs.things(b, T), ...dropped(b, T), ...airs.things(b, T), ...pets.things(b, T), ...flora.things(b), ...(b.show?.things?.(T) || [])].sort((p, q) => p.y - q.y);
    c.fillStyle = "rgba(12,16,8,.34)"; for (const u of U) if (!u.hidden && (u.alive || u.man)) { c.beginPath(); const k = (u.man ? b.size * .85 : u.zoom) * (u.foe?.dragon ? 1 : Math.max(.55, 1 - (u.z || 0) / 160)); c.ellipse(u.x, u.y - 1, u.rad * (u.boss ? 1.5 : 1.15) * k, u.rad * (u.boss ? .5 : .42) * k, 0, 0, 7); c.fill(); }
    if (b.me.alive && !b.me.hidden) { c.strokeStyle = "rgba(255,240,150,.9)"; c.lineWidth = 1.6; c.beginPath(); { const w = b.me.man ? 13 * b.size : b.me.rad * 1.6; c.ellipse(b.me.x, b.me.y - 1, w, w * .44, 0, 0, 7); } c.stroke(); }
    for (const u of U) { while (things[0]?.y <= u.y) things.shift().draw(); const now = T; T = airs.clock(b, u, now); airs.back(u, T); if (u.man) { chant.back(u); drawMan(u); chant.front(u); } else drawFoe(u); T = now; if (u.alive && !u.hidden) { const o = { x: u.x, y: u.y - (u.z || 0) - (u.fly ? 14 : 0), h: Math.min(u.h, 150), w: Math.min(100, u.h * .7), top: u.h * (u.foe?.head || 1) }, st = F.status(u, o, T); FE.status(c, u.boss && st.blind ? { ...st, blind: null } : st, o, T); if (u.sh > 0 && !F.bubble(u, mid(u), T)) { c.strokeStyle = "rgba(170,225,255,.75)"; c.lineWidth = 1.6; c.fillStyle = "rgba(150,210,255,.13)"; c.beginPath(); c.ellipse(u.x, mid(u), u.h * .5 + 6, u.h * .6 + 4, 0, 0, 7); c.fill(); c.stroke(); } } }
    things.forEach((o) => o.draw()); if (b.halt) { airs.veil(b, cam); const u = b.halt.u; airs.back(u, T); if (u.man) drawMan(u); else drawFoe(u); } airs.front(dt, T); dk.front(b); dk.sky(b, T);
    for (const p of b.proj) { if (p.o.toss) { tossed(p); continue; } const i = img(`pj/${p.img || (p.src.kind === "ranged" ? "arrow" : PJ[p.el] || "star")}.webp`), s = p.big ? 46 : 28; if (p.o.pierce) streak(p); if (ok(i)) { c.save(); c.translate(p.x, p.y - p.z - rise(p)); c.rotate(p.a); c.imageSmoothingEnabled = true; const h = s * i.naturalHeight / i.naturalWidth; c.drawImage(i, -s / 2, -h / 2, s, h); c.restore(); } }
    rings.forEach((r) => { if (!r.ground) drawRing(r); }); rings = rings.filter((r) => r.t < r.dur);
    for (const s of sheets) { if (s.t < 0 || !ok(s.i) || !META[s.k]) continue; const [w, h, , n = 16] = META[s.k], f = Math.min(n - 1, Math.floor(s.t / s.dur * n)); if (s.on?.alive) { s.x = s.on.x + s.dx; s.y = s.on.y + s.dy; } if (s.all) { s.w = Math.max(cam.w, Math.min(cam.w * 1.6, cam.h * w / h)); s.x = cam.x + cam.w / 2; s.y = cam.y + cam.h / 2; } const H2 = s.w * h / w; c.imageSmoothingEnabled = true; c.globalAlpha = s.t > s.dur * .85 ? Math.max(0, (s.dur - s.t) / (s.dur * .15)) : .95; c.drawImage(s.i, f % 4 * w, Math.floor(f / 4) * h, w, h, s.x - s.w / 2, s.y - H2 / 2, s.w, H2); c.globalAlpha = 1; }
    sheets = sheets.filter((s) => s.t < s.dur);
    chant.top(); own.step(dt); F.paint(false); FE.step(dt); FE.draw(c);
    pets.sky(b, T, dt); sigs.sky(b, cam, T, dt, still); U.forEach(bars); U.forEach(sweat); sigs.marks(b, T); if (b.me.man) staArc(b.me, dt); else dk.aim(b, T);
    for (const t of texts) {
      t.t += dt; const life = t.name ? 1.5 : 1.05, a = t.t > life - .35 ? (life - t.t) / .35 : 1; c.globalAlpha = Math.max(0, a); if (t.name && t.u.alive) { t.x = t.u.x; t.y = t.u.y - t.u.h - (t.u.z || 0) - 36; }
      const y = t.name ? t.y : t.y - 26 * Math.min(1, t.t * 2.2); if (t.t > life || F.text(t, t.x, y, z)) continue;
      label(t.text, t.x, y, t.color, (t.big ? 15 : 11) * (t.t < .08 ? 1.35 : 1));
    }
    b.show?.top?.(c, T, dt, cam); c.globalAlpha = 1; texts = texts.filter((t) => t.t < (t.name ? 1.5 : 1.05));
    if (!b.crowd && (b.wave !== wave || !said)) { const E = b.units.filter((u) => u.side === "e" && u.alive && !u.foe.dummy); if (E.length && b.time > .3) { wave = b.wave; said = true; F.opening(E); } }
    F.talk(dt, cam);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); chant.screen(cv.clientWidth, cv.clientHeight, still); airs.screen(b, cv.clientWidth, cv.clientHeight, dt);
    if (flash > 0 && !still) { c.fillStyle = `rgba(255,250,225,${flash * .4})`; c.fillRect(0, 0, cv.clientWidth, cv.clientHeight); } flash = Math.max(0, flash - dt * 2.4);
    if (banner) { banner.t += dt; const vw = cv.clientWidth, vh = cv.clientHeight, a = Math.min(1, banner.t * 6, (1.5 - banner.t) * 4), y = vh * (vh > vw ? .2 : .27), s = Math.min(46, vw * .075) * (banner.small ? .62 : 1); if (a <= 0) banner = null; else { c.globalAlpha = a; const g = c.createLinearGradient(0, 0, vw, 0); g.addColorStop(0, "transparent"); g.addColorStop(.5, banner.foe ? "rgba(90,10,30,.85)" : "rgba(20,24,44,.8)"); g.addColorStop(1, "transparent"); c.fillStyle = g; c.fillRect(0, y - s * 1.15, vw, s * (banner.note ? 2.6 : 2)); c.textAlign = "center"; c.fillStyle = "#e8d8b0"; c.font = `600 ${s * .36}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; c.fillText(banner.who, vw / 2, y - s * .55); c.fillStyle = banner.foe ? "#ffc0b0" : "#ffe9a8"; c.font = `700 ${s}px "LXGW WenKai TC","Noto Serif TC",serif`; c.fillText(banner.text, vw / 2, y + s * .42); if (banner.note) { c.fillStyle = "#b8ffd8"; c.font = `700 ${s * .5}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; c.fillText(banner.note, vw / 2, y + s * 1.12); } c.globalAlpha = 1; } }
  }
  /* 耐力：角色右側的月牙形（畫法在 stamina.js），消耗和恢復時才出現，回滿就淡出；快用完變紅 */
  let arcA = 0, arcHold = 0;
  function staArc(u, dt) {
    const p = u.sta / u.sm, full = p >= .999; arcHold = full ? arcHold + dt : 0; arcA = Math.max(0, Math.min(1, arcA + (full && arcHold > .6 ? -dt * 2.5 : full ? 0 : dt * 6))); if (arcA <= .01 || !u.alive) return;
    drawStamina(c, u.x + u.h * .3 + 10, u.y - (u.z || 0) - u.h * .52, Math.max(12, u.h * .3), p, u.tired || u.sta < 25, u.tired && !still && Math.floor(T * 6) % 2, arcA);
  }
  /* 沒力（耐力用光，還沒回到 staBack）的人在噴汗，連線時隊友也看得到 */
  const sweat = (u) => { if (u.man && u.tired && u.alive && !u.hidden) drawSweat(c, u.x, u.y - (u.z || 0) - u.h * .72, u.h * .27, T, still); };
  function drawRing(r) {
    const p = Math.max(0, Math.min(1, r.t / r.dur)); if (!r.arc && !r.spark && F.ring(r, p)) return; c.save(); c.globalAlpha = 1 - p; c.strokeStyle = r.col; c.lineWidth = r.ground ? 3 : 2.5;
    if (r.arc) { c.globalAlpha = 1 - p * p; c.translate(r.x, r.y); c.rotate(r.a); c.scale(1, r.s); const s = -1.15 + p * .9; c.lineCap = "round"; for (let i = 0; i < 3; i++) { c.lineWidth = (6 - i * 2) * (r.w || 1); c.globalAlpha = (1 - p) * (.35 + i * .3); c.beginPath(); c.arc(0, 0, r.r - i * 2, s, s + 1.5); c.stroke(); } }
    else if (r.spark) { c.translate(r.x, r.y); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); const m = r.r * (.12 + p * .7); c.beginPath(); c.moveTo(r.r * p * .7, 0); c.lineTo(m, 2); c.lineTo(r.r * (.42 + p * .7), 0); c.lineTo(m, -2); c.closePath(); c.fillStyle = r.col; c.fill(); } }
    else { c.beginPath(); c.ellipse(r.x, r.y, r.r * (.25 + p * .75), r.r * (.25 + p * .75) * (r.ground ? .87 : 1), 0, 0, 7); c.stroke(); }
    c.restore();
  }
  return { resize, draw, on: (t, d) => { if (!thin(t, d)) EV[t]?.(d); }, bind(x) { const same = x.crowd && b?.map === x.map; b = x; near30 = null; if (!same) { back = null; cam.on = 0; } sheets = []; texts = []; rings = []; banner = null; arcA = 0; stop = 0; slow = [0, 1]; gait = -1; high = 0; ready = false; own.clear(); chant.clear(); FE.clear(); F.clear(); hold = 0; wave = 0; said = false; sigs.clear(); airs.clear(); pets.clear(); }, clear() { own.clear(); chant.clear(); }, playOwn, own, loading: () => own.loading || sheets.some((s) => !ok(s.i)), /* 爆發時全場停一秒；重擊、終極法術打中時停一下 */ pause(dt) { if (hold > 0) { hold -= dt; return true; } if (still || stop <= 0) return false; stop -= dt; return true; }, speak: F.speak, /* 完美閃避、BOSS 倒下的慢動作：回傳這一格的時間倍率 */ pace(dt) { if (still || slow[0] <= 0) return 1; slow[0] -= dt; return slow[1]; }, get cam() { return cam; }, /* 畫面上的點換成地圖座標 */ world(x, y) { const r = cv.getBoundingClientRect(); return { x: cam.x + (x - r.left) / cam.z, y: cam.y + (y - r.top) / cam.z }; } };
}
