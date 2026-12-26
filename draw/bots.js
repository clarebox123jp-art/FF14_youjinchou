/* 試玩版的練習生：會走路、猜題（偶爾猜錯），輪到自己時照著下面的簡筆畫畫一張。正式房間不會載入。 */
import { enc, W, H } from "./board.js";
const L = (c, w, ...p) => ({ k: "l", c, w, p }), E = (c, w, x, y, rx, ry = rx) => ({ k: "e", c, w, p: [[x - rx, y - ry], [x + rx, y + ry]] }), F = (c, x, y) => ({ k: "f", c, p: [[x, y]] });
const arc = (x, y, r, a, b, n = 24, ry = r) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(a + (b - a) * i / n) * r, y + Math.sin(a + (b - a) * i / n) * ry]), P = Math.PI, K = "2c2620";
const ART = [
  { w: "雪人", c: "life", ops: [L("8db8f0", 6, [40, 440], [260, 430], [520, 436], [770, 428]), E(K, 6, 400, 340, 105, 95), E(K, 6, 400, 180, 70), L(K, 9, [372, 165], [374, 167]), L(K, 9, [428, 165], [430, 167]), L("f07c3e", 10, [400, 185], [450, 196], [402, 200]), L(K, 5, ...arc(400, 195, 34, .5, P - .5)), L("7a4a26", 7, [300, 310], [210, 240]), L("7a4a26", 7, [500, 310], [590, 235]), L("c0392b", 16, [345, 245], [400, 258], [456, 245]), F("8fd8e0", 30, 30)] },
  { w: "彩虹", c: "life", ops: ["c0392b", "f07c3e", "f6c945", "3f8f4f", "2f5fb3", "6b3fa0"].map((c, i) => L(c, 24, ...arc(400, 420, 300 - i * 24, P, 2 * P))).concat([E("7a7a7a", 5, 130, 420, 80, 40), E("7a7a7a", 5, 670, 420, 80, 40)]) },
  { w: "蘋果", c: "food", ops: [L(K, 7, ...arc(340, 290, 110, -.6, -P * 1.5 - .3, 30, 130), [400, 412], ...arc(460, 290, 110, P / 2 + .3, -P / 2 - 1, 30, 130)), L("7a4a26", 12, [400, 190], [405, 140], [425, 105]), F("c0392b", 400, 320), L("3f8f4f", 9, [410, 150], [460, 105], [510, 110], [470, 150], [412, 152]), F("9fd36a", 465, 130)] },
  { w: "仙人掌怪", c: "mob", ops: [L("3f8f4f", 7, [350, 420], [340, 150], [370, 95], [430, 95], [460, 150], [450, 420], [350, 420]), L("3f8f4f", 7, [343, 230], [250, 230], [245, 140], [285, 140], [288, 190], [341, 190]), L("3f8f4f", 7, [457, 300], [550, 300], [555, 210], [515, 210], [512, 260], [457, 260]), F("9fd36a", 400, 380), F("9fd36a", 270, 210), F("9fd36a", 530, 280), E(K, 10, 375, 175, 6), E(K, 10, 425, 175, 6), E(K, 7, 400, 235, 16, 28), L("f6c945", 6, [400, 95], [385, 55]), L("f6c945", 6, [400, 95], [402, 48]), L("f6c945", 6, [400, 95], [420, 56])] },
  { w: "熱氣球", c: "life", ops: [E(K, 6, 400, 190, 150, 145), E("c0392b", 6, 400, 190, 60, 145), F("c0392b", 400, 190), F("f6c945", 290, 190), F("f6c945", 510, 190), L(K, 4, [320, 312], [365, 400]), L(K, 4, [480, 312], [435, 400]), L("7a4a26", 7, [360, 400], [440, 400], [432, 460], [368, 460], [360, 400]), F("f2cfa8", 400, 430)] },
  { w: "布丁", c: "mob", ops: [L("7a4a26", 7, [300, 160], [500, 160], [560, 390], [240, 390], [300, 160]), L("7a4a26", 7, [278, 240], [330, 262], [400, 240], [470, 262], [522, 240]), F("7a4a26", 400, 200), F("f6c945", 400, 330), L(K, 10, [360, 310], [362, 312]), L(K, 10, [440, 310], [442, 312]), L(K, 5, ...arc(400, 325, 22, .3, P - .3)), E("7a7a7a", 6, 400, 400, 220, 28)] }
];
const TALK = ["這是什麼呀", "圓圓的", "貓嗎", "陸行鳥", "布丁", "史萊姆", "帽子", "雲", "魚", "火山", "我想想…"], pick = (a) => a[Math.floor(Math.random() * a.length)];
export function bots(net, r, G) {
  const p = `rooms/${r.id}`, me = [["bot1", "練習生阿爾"], ["bot2", "練習生莎恩"]], jobs = [], joins = [], inks = []; let key = "", used = [];
  const later = (s, f) => jobs.push(setTimeout(f, s * 1000)), say = (u, t, k = "g") => net.push(p + "/chat", { u, t, k, at: { ".sv": "timestamp" } });
  if (Object.values(r.players).some((x) => x.bot) || Object.keys(r.players).length > 1) return () => {};
  me.forEach(([u, name], i) => joins.push(setTimeout(async () => { await net.set(`${p}/players/${u}`, { name, at: net.now() + 1 + i, on: true, bot: true }); say(u, pick(["你好！", "我來上課了。"]), "s"); }, 1200 + i * 1000)));
  const t = setInterval(() => {
    const s = r.state, k = s.ph + s.n; if (k === key) { if (["wait", "end"].includes(s.ph) && Math.random() < .08) net.set(`${p}/pos/${pick(me)[0]}`, { x: +Math.random().toFixed(2), y: +Math.random().toFixed(2) }); return; }
    key = k; jobs.splice(0).forEach(clearTimeout); if (!me.some(([u]) => r.players[u])) return;
    if (s.ph === "pick" && r.players[s.by]?.bot) later(2.5, async () => {
      const { cut } = G.openList(await net.get(`${p}/own`)), art = ART.filter((x) => !cut.has(G.norm(x.w))), all = art.length ? art : ART; let a = pick(all.filter((x) => !used.includes(x.w))) || (used = [], pick(all)); used.push(a.w); const now = net.now(), n = s.n;
      await net.update({ [`${p}/secret/${n}`]: { w: a.w, c: a.c, a: G.answers(a) }, [`${p}/turns/${n}/info`]: { mask: G.mask(a.w), cat: a.c, by: s.by }, [`${p}/state`]: { ...s, ph: "draw", start: now, ends: now + r.set.secs * 1000 } });
      let at = 1.4; a.ops.forEach((o, i) => { const step = o.k === "l" ? 6 : 99; for (let j = 0; j < o.p.length; j += step) { inks.push(setTimeout(() => r.state.ph === "draw" && r.state.n === n && net.set(`${p}/ink/${n}/${net.id()}`, { ...o, s: i, p: enc(o.p.slice(Math.max(0, j - 1), j + step).map(([x, y]) => [Math.min(W, x), Math.min(H, y)])) }), at * 1000)); at += .3; } at += .5; });
    });
    if (s.ph === "draw") for (const [u] of me) if (u !== s.by) {
      later(5 + Math.random() * 6, () => say(u, pick(TALK))); later(13 + Math.random() * 6, () => say(u, pick(TALK)));
      later(Math.min(r.set.secs * .85, 20 + Math.random() * 22), async () => { const w = (await net.get(`${p}/secret/${s.n}`))?.w; if (w && r.state.n === s.n && r.state.ph === "draw") net.solve(r.id, s.n, u, G.norm(w)); });
    }
    if (s.ph === "show") for (const [u] of me) if (u !== s.by && Math.random() < .7) later(2 + Math.random() * 2, () => { net.set(`${p}/turns/${s.n}/like/${u}`, true); net.set(`${p}/fx/${u}`, { e: pick(["神作！", "哈哈哈", "拍拍手"]), at: { ".sv": "timestamp" } }); });
  }, 400);
  return () => { clearInterval(t); [...jobs, ...joins, ...inks].forEach(clearTimeout); };
}
