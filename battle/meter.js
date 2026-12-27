/* 右上角的統計面板：傷害、治療、承傷、控場四頁，照數字高低排名。
   const m = createMeter(放面板的元素)；開打時 m.bind(b)，每格 m.tick()；m.zero() 歸零；m.table() 是結算用的表格。數字來自 engine.js 的 u.log */
import { CONTROL } from "./engine.js";

const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const put = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const heals = (g) => g.heal + g.hot + g.over + g.shield + g.rev, num = (v) => Math.round(v).toLocaleString("en-US"), sec = (v) => `${v.toFixed(1)} 秒`;
const list = (L) => L.filter(([, v]) => v >= .5).map(([n, v]) => `${n} ${num(v)}`).join("　");
/* 名稱、每秒的簡稱、總量、下面的小字 */
const PAGES = {
  dmg: { n: "傷害", per: "DPS", of: (g) => g.dmg, more: (g) => list([["持續傷害", g.dot]]) },
  heal: { n: "治療", per: "HPS", of: heals, more: (g) => list([["直接", g.heal], ["持續", g.hot], ["護盾", g.shield], ["復活", g.rev], ["溢出", g.over]]) },
  taken: { n: "承傷", per: "每秒", of: (g) => g.taken, more: (g) => list([["護盾擋下", g.soak], ["代替隊友", g.cover]]) },
  ctl: { n: "控場", of: (g) => g.ctl, more: (g) => Object.entries(g.by).filter(([, v]) => v >= .1).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${CONTROL[k]} ${v.toFixed(1)}`).join("　") },
};
const save = (() => { try { return JSON.parse(localStorage.getItem("battleMeter")) || {}; } catch { return {}; } })();

export function createMeter(host) {
  let b = null, page = PAGES[save.page] ? save.page : "dmg", per = !!save.per, shut = save.shut ?? (innerWidth < 760 || innerHeight < 500), next = 0, rows = new Map();
  const tabs = Object.entries(PAGES).map(([k, p]) => { const x = el("button", "", p.n); x.type = "button"; x.dataset.p = k; return x; });
  const fold = el("button", "mt-fold"), all = el("button", "", "總量"), each = el("button", ""), unit = el("div", "mt-unit", all, each), kinds = el("div", "mt-tabs", ...tabs), ol = el("ol");
  for (const x of [fold, all, each]) x.type = "button"; unit.setAttribute("role", "group"); unit.setAttribute("aria-label", "顯示方式"); kinds.setAttribute("role", "group"); kinds.setAttribute("aria-label", "統計項目");
  const box = el("section", "mt", el("div", "mt-head", kinds, unit, fold), ol); box.setAttribute("aria-label", "戰鬥統計"); host.insertBefore(box, host.querySelector(".bt-over"));   // 結算視窗要蓋在上面
  const men = () => b.units.filter((u) => u.log), time = () => (b.from === undefined ? 0 : b.time - b.from);

  function look() {
    localStorage.setItem("battleMeter", JSON.stringify({ page, per, shut }));
    const p = PAGES[page]; kinds.hidden = ol.hidden = shut; box.classList.toggle("shut", shut); fold.textContent = shut ? "統計" : "收起"; fold.setAttribute("aria-expanded", !shut);
    tabs.forEach((x) => x.setAttribute("aria-pressed", x.dataset.p === page)); unit.hidden = shut || !p.per; each.textContent = p.per || ""; all.setAttribute("aria-pressed", !per); each.setAttribute("aria-pressed", per);
    box.dataset.page = page; next = 0; tick();
  }
  box.addEventListener("click", (e) => { const x = e.target.closest("button"); if (!x) return; if (x === fold) shut = !shut; else if (x === all) per = false; else if (x === each) per = true; else page = x.dataset.p; look(); if (e.detail) x.blur(); });
  function line(u) { const r = { rank: el("i", "mt-r"), val: el("b"), pct: el("em"), more: el("small"), bar: el("i", "mt-bar") }; r.li = el("li", u === b.me ? "me" : "", r.bar, r.rank, el("span", "", u.name), r.val, r.pct, r.more); return r; }
  /* 一秒更新四次就夠了 */
  function tick() {
    if (!b || shut) return; const now = performance.now(); if (now < next) return; next = now + 250;
    const p = PAGES[page], L = men().map((u) => [u, p.of(u.log)]).sort((x, y) => y[1] - x[1]), sum = L.reduce((s, x) => s + x[1], 0), top = L[0]?.[1] || 1, t = Math.max(1, time());
    L.forEach(([u, v], i) => {
      let r = rows.get(u); if (!r) rows.set(u, r = line(u)); if (ol.children[i] !== r.li) ol.insertBefore(r.li, ol.children[i] || null);
      put(r.rank, String(i + 1)); put(r.val, !p.per ? sec(v) : per ? num(v / t) : num(v)); put(r.pct, `${sum ? (v / sum * 100).toFixed(1) : "0.0"}%`); put(r.more, p.more(u.log)); r.bar.style.transform = `scaleX(${v / top})`;
    });
  }
  look();
  return {
    bind(x) { b = x; rows = new Map(); ol.replaceChildren(); next = 0; tick(); }, tick,
    /* 全部歸零，從下一次出手重新算 */
    zero() { b?.resetLog(); next = 0; tick(); },
    /* 每項第一名的稱號 */
    merits() { const out = new Map(); const M = men().filter((u) => u.man); if (M.length > 1) for (const [k, n] of [["dmg", "最佳輸出"], ["heal", "最佳治療"], ["taken", "最佳坦克"], ["ctl", "最佳控場"]]) { const u = M.sort((x, y) => PAGES[k].of(y.log) - PAGES[k].of(x.log))[0]; if (PAGES[k].of(u.log) > 0) out.set(u, [out.get(u), n].filter(Boolean).join("、")); } return out; },
    table() {
      const L = men().sort((x, y) => y.log.dmg - x.log.dmg), sum = L.reduce((s, u) => s + u.log.dmg, 0), t = Math.max(1, time()), th = (s) => { const x = el("th", "", s); x.scope = "col"; return x; };
      return el("table", "mt-sum", el("thead", "", el("tr", "", el("td"), ...["傷害", "占比", "DPS", "治療", "承傷", "控場"].map(th))), el("tbody", "", ...L.map((u) => { const g = u.log, n = el("th", "", u.name); n.scope = "row"; return el("tr", "", n, ...[num(g.dmg), `${sum ? (g.dmg / sum * 100).toFixed(1) : "0.0"}%`, num(g.dmg / t), num(heals(g)), num(g.taken), sec(g.ctl)].map((v) => el("td", "", v))); })));
    },
  };
}
