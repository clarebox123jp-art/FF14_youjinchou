/* 活動場景的說話：自己打字、自動發話（場景裡走動和場景 PVP 都一樣）。台詞、會員自己改的對白、開關的設定都和幻想副本挑戰共用（battle/lines.js、battle/data/talk.js、localStorage battleTalk）
   const T = createSceneTalk({ stage, send, line, pvp, meB, palB })
     send(text, auto)  把自己的話送出去（一個人逛時只顯示在這台）；line(名字, 字, auto) 寫進左下角的紀錄
     T.typed()         自己打了字：12 秒內不自動發話
     T.ev(情境)        發生了什麼事：enter 進場、sit 坐下、wade 走進水裡
     T.on(type, data, round)  場景 PVP 的引擎事件；T.bots(n) 現在有幾位練習對手
   ‧ 只替自己說話；練習對手的話每台電腦自己顯示，不經過網路
   ‧ 打的字是白色泡泡；自動發話是淡綠色泡泡，紀錄裡標「自動」（聊天資料的 k 是 s），讓人看得出不是本人打的 */
const HERE = {      // 走動時才有的情境；戰鬥用的句子（保持這個節奏、MP 省著點用）不適合拿來散步說
  enter: ["大家好！", "我來逛逛～", "有人在嗎？"], sit: ["坐一下，休息休息。", "這裡坐起來真舒服。"], wade: ["水涼涼的，好舒服。", "走進來玩水！"],
  kill: ["承讓！", "再來一場！"], idle: ["這裡的景色真好。", "慢慢逛，不急。", "在這裡待一整天都可以。"],
};
const QUIET = 12, IDLE = 16, GAP = 6, LONG = 180;      // 打字後安靜幾秒、多久沒人說話就閒聊、兩句至少隔幾秒、多久沒操作就不再閒聊

export function createSceneTalk({ stage, send, line, pvp, meB, palB }) {
  const read = () => { try { return { me: false, pals: true, ...JSON.parse(localStorage.getItem("battleTalk")) }; } catch { return { me: false, pals: true }; } }, set = read(), now = () => performance.now() / 1000;
  let kit = null, quiet = 0, at = -99, chat = now(), used = now(), said = [], wet = false, hp = new Map(), botAt = new Map();
  const paint = () => { for (const [b, on, n] of [[meB, set.me, "自動發話"], [palB, set.pals, "練習對手說話"]]) { b.textContent = `${n}：${on ? "開" : "關"}`; b.setAttribute("aria-pressed", on); } };
  const flip = (k) => { Object.assign(set, read()); set[k] = !set[k]; try { localStorage.setItem("battleTalk", JSON.stringify(set)); } catch { /* 不能存就只用這一次 */ } paint(); };
  const load = () => kit ||= Promise.all([import("../battle/lines.js"), import("../battle/party.js")]).then(async ([L, P]) => { const [intros] = await Promise.all([P.loadIntros().catch(() => new Map()), L.loadLines().catch(() => {})]); return { ...L, intros }; }).catch((e) => { kit = null; throw e; });
  meB.onclick = () => { flip("me"); meB.blur(); if (set.me) { quiet = 0; at = -99; T.ev(pvp.playing ? "start" : "enter"); } }; palB.onclick = () => { flip("pals"); palB.blur(); };

  /* 這個人在這個情境可以說的話。u 是戰鬥角色；走動時只有名字 */
  function lines(K, u, ev, walk) {
    const intro = K.intros.get(u.name), all = K.linesOf(u, ev, intro); if (!walk) { const L = all.filter((x) => !/[一這]隻/.test(x)); return L.length ? L : HERE.kill; }      // 對手是人，不說「打倒一隻」
    if (ev !== "idle") return HERE[ev]; const war = new Set(K.linesOf({ name: "", man: true }, "idle")), own = all.filter((x) => !war.has(x)); return own.length ? own : HERE.idle;
  }
  async function me(ev, gap = GAP) {
    if (!set.me || !stage.me || document.hidden || now() < quiet || now() < at + gap) return; const u = pvp.playing && pvp.unit || { name: stage.me.name, man: true }, walk = !pvp.playing; if (walk ? !HERE[ev] || ev === "kill" : /^(enter|sit|wade)$/.test(ev)) return;
    const was = at; at = now(); let K; try { K = await load(); } catch { at = was; return; } if (!stage.me || now() < quiet || !set.me) return;
    const L = lines(K, u, ev, walk).filter(Boolean), fresh = L.filter((x) => !said.includes(x)), pick = fresh.length ? fresh : L; if (!pick.length) return;
    const text = pick[Math.floor(Math.random() * pick.length)]; said = [...said, text].slice(-5); chat = now(); send(text, true);
  }
  /* 練習對手：挑哪一句看戰鬥的時間，每台電腦看到的一樣 */
  async function bot(u, ev, b) {
    const t = b.time; if (!set.pals || t < (botAt.get(u.key) ?? -9) + 5) return; botAt.set(u.key, t); let K; try { K = await load(); } catch { return; } const L = lines(K, u, ev); if (!L.length || !pvp.on) return;
    const text = L[Math.floor(t * 60) % L.length]; pvp.speak(u, text); line(u.name, text, true);
  }
  const T = {
    typed() { quiet = now() + QUIET; chat = used = now(); }, heard() { chat = now(); }, used() { used = now(); }, bots(n) { palB.hidden = !n; },
    ev(k) { used = now(); me(k, k === "enter" ? 1 : GAP); },
    on(t, d, R, self) {
      const go = (u, ev, gap) => { if (!u) return; if (u === self) me(ev, gap); else if (u.bot) bot(u, ev, R.b); };
      if (t === "pvp" && d.k === "ko") { go(d.u, "down", 2); if (d.src && d.src !== d.u) go(d.src, "kill"); } else if (t === "revive") go(d.u, "back", 2); else if (t === "cast" && d.slot === "burst") go(d.u, "burst", 3);
      else if (t === "fight") { hp = new Map(); botAt = new Map(); if (self) setTimeout(() => me("start", 2), 900); }
    },
  };
  setInterval(() => {
    if (!stage.me) return; const n = stage.men.size, R = pvp.round;
    if (R) for (const u of R.men) { if (u.gone || u !== pvp.unit && !u.bot) continue; const p = u.alive ? u.hp / u.mh : 1, w = hp.get(u.key) ?? 1; hp.set(u.key, p); for (const [k, v] of [["low", .1], ["half", .5]]) if (u.alive && p < v && w >= v) { u === pvp.unit ? me(k) : bot(u, k, R.b); break; } }
    else { const w = stage.wade.inWater(stage.me.x, stage.me.y); if (w && !wet) me("wade"); wet = w; }
    if (stage.me.moving) used = now(); if (now() > chat + IDLE + n * 1.5 * Math.random() && now() < used + LONG) me("idle", IDLE + n);      // 人越多越少閒聊，免費額度才夠用
  }, 700);
  paint(); return T;
}
