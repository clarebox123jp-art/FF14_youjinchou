/* 新造型申請的「GPT 製作需求」：管理選單「待審核」的每一件申請都會附上（admin-review.js 載入）
   ‧ 按一次「一鍵複製」就是一張圖：左邊是三張照片、小人畫風和動作範本，右邊是需求文字。到 GPT 貼一次就送出，GPT 依序畫出三張圖
   ‧ 文字要畫在圖裡：2026-12-29 用 Chrome 實測，剪貼簿同時有圖和文字時，ChatGPT 的輸入框只收文字、會漏掉圖
   ‧ 格數、排法和順序是照製圖工具的格式寫的（專案檔 site/pixel-q/tools 的 cut.py、act.py，和 site/look-ask/tools/check.py），改了要一起改
   ‧ 動作範本 images/look-kit/act.webp、act-small.webp（拉拉菲爾）是去掉顏色的現有小人 */
import { looksOf } from "./battle/data/men.js";
import { SIDES } from "./members-review.js";

const SMALL = new Set(["clair", "ujirin", "xiaolu", "taitailang", "taitailang2", "ernula"]), BIG = new Set(["rugada", "hazel", "nivia"]);
const BODY = {
  normal: ["一般體型", "三頭身的 Q 版比例：頭大身體小，頭約占全身三分之一，手小、手臂短。"],
  small: ["拉拉菲爾", "拉拉菲爾體型：頭占全身的一半，桶狀的小身體，臉頰圓鼓，眼睛圓大、間距寬，鼻子像小圓鈕扣，兩條短腿上粗下細像小蘿蔔。"],
  big: ["高大（魯加、硌獅）", "高大壯碩的三頭身 Q 版比例：頭約占全身三分之一，肩膀寬、身體厚實，手臂粗短。"]
};
const codeOf = (name) => looksOf(name)[0]?.[1] || "", bodyOf = (code) => SMALL.has(code) ? "small" : BIG.has(code) ? "big" : "normal";
const one = (s) => String(s || "").replace(/\s+/g, " ").trim();

/* 給 GPT 的需求（gpt）和最後給 Claude 的話（done） */
export function briefs(p, body) {
  const old = !!codeOf(p.name), note = one(p.note);
  return {
    gpt: `【角色任務】
你是像素遊戲的角色設計師。請依照這張圖，把這位《Final Fantasy XIV》玩家角色畫成遊戲用的小人，在這一次回覆裡連續產生 3 張獨立的圖片：圖 1 走路動作表、圖 2 動作表、圖 3 坐姿表。每張圖各自呼叫一次產圖工具，畫完一張就直接畫下一張，三張都完成才結束回覆。

【背景資訊】
- 角色名稱：${p.name}
- 左上三張是角色的正面、背面、側面全身照。髮型、髮色、眼睛、膚色、種族特徵、服裝和配件都以這三張照片為準。
- 左下最右邊直排的三個是${old ? "這個角色的舊小人" : "灰色的範例小人"}，用途是參考畫風、像素顆粒、輪廓線粗細和頭身比例。
- 左下灰色的是「動作範本」（6 欄 4 列），用途是參考圖 2 每一格的姿勢、方向和排列。${note ? `\n- 玩家備註：「${note}」` : ""}

【具體指令】
圖 1 走路動作表：橫式 4:3，4 欄 3 列，共 12 個。
- 第 1 列正面，第 2 列背面，第 3 列側面、全部朝右。
- 每一列由左到右：右腳往前走、站立、左腳往前走、站立。兩格站立畫得一模一樣。手腳左右相反，手臂在腰的高度小幅擺動。
- 體型：${BODY[body][1]}

圖 2 動作表：橫式 3:2，6 欄 4 列，共 24 個，角色和圖 1 相同，姿勢和動作範本同一個位置的相同。第 1～3 列全部側面朝右，靠近觀眾的手是角色的右手。
第 1 列：①大步跑，右手在前 ②跑步，單腳著地、另一腳收起 ③大步跑，換左手在前 ④跳起來，雙腳收起離地 ⑤蹲下 ⑥單膝跪地、低頭，一手撐地
第 2 列：①右拳舉到頭後面準備揮出 ②身體前傾，右手往斜下方伸出 ③弓步，右拳水平往前直直打出 ④戰鬥架式，雙拳在胸前 ⑤站直，右手垂直高舉過頭 ⑥右腳往前平踢
第 3 列：①被打中，身體往後仰 ②雙手擋在臉前防禦 ③跌坐在地，雙腳往前伸 ④平躺在地，頭在左邊、腳在右邊 ⑤站立、閉眼，雙手在胸前合起 ⑥站立，左手往前上方舉起揮手
第 4 列：①正面跑步，一腳往前 ②正面跑步，換另一腳往前 ③正面跳起，雙手張開 ④正面歡呼，雙拳高舉 ⑤正面頭暈，眼睛轉圈、身體歪斜 ⑥背面跑步
第 4 列前五格是正面，耳環、尾巴等左右位置和圖 1 第 1 列相同；第六格和圖 1 第 2 列相同。

圖 3 坐姿表：橫式 3:2，3 欄 1 列，共 3 個，由左到右是正面、背面、側面朝右，角色和圖 1 相同。
- 依照角色的外型和氣質設計一個有個性的坐姿，三個是同一個坐姿，屁股直接貼在地上。
- 背面看到的是後腦勺、背部，以及從身體旁邊露出來的手腳。左右和正面相反：正面時在畫面右邊的手腳和尾巴，背面時就在畫面左邊。

【約束條件】
- 三張圖的頭身比例、臉、髮型、服裝、配件、顏色、像素顆粒和黑色輪廓線的粗細都完全相同，同一張圖裡每個角色的頭一樣大。鼻子小而圓滑。
- 雙手空空，武器一律省略（網站會另外畫上武器）。
- 左右不對稱的髮型、耳環、手套，固定在角色身上原本的那一側；從背面看時，位置會左右相反。
- 角色之間留寬寬的空白，彼此分開，頭髮、尾巴、手腳都完整在畫面內。同一列的角色站在同一條地面線上（跳起來的除外）。
- 三張圖的背景都整片平塗同一種純綠色 #00FF00。角色身上（包含眼睛）有綠色時，三張都改用純洋紅色 #FF00FF；綠色和粉紅、紫色都有時，都改用純藍色 #0000FF。
- 產生的圖裡只有角色和純色背景，沒有文字、格線和編號。解析度越高越好。`,

    done: `「${p.name}」的新造型小人，GPT 已經畫好了（${BODY[body][0]}）。附上四張圖：製作需求圖、走路動作表、24 格動作表、坐下三個方向。請照專案記憶 look-make.md 的流程審核，沒問題就處理好放上網站；有要重畫的格子，請給我可以直接貼給 GPT 的修改需求。${note ? `會員備註：「${note}」` : ""}`
  };
}

const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
const toPng = (c) => new Promise((ok, no) => c.toBlob((b) => b ? ok(b) : no(new Error("png")), "image/png"));
/* 整張需求圖：左上三張照片，左下動作範本和舊小人（沒有的話用灰色範例），右邊是需求文字 */
async function sheet(p, body, photos) {
  const W = 500, H = 1200, TOP = 60, TX = W * 3 + 40, TW = 1060, FS = 28, LH = 41, code = codeOf(p.name), c = document.createElement("canvas"), g = c.getContext("2d"), font = (n, bold) => { g.font = `${bold ? "bold " : ""}${n}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`; };
  const [man, pose, ...pics] = await Promise.all([load(`${new URL("./battle/men/", import.meta.url)}${code || { normal: "karl", small: "ujirin", big: "rugada" }[body]}_walk.webp`), load(new URL(`./images/look-kit/act${body === "small" ? "-small" : ""}.webp`, import.meta.url)), ...photos.map(async (x) => load(await x))]);
  const lines = []; font(FS);
  for (const row of briefs(p, body).gpt.split("\n")) { if (!row) { lines.push(""); continue; } let t = ""; for (const ch of row) { if (g.measureText(t + ch).width > TW && !"，。：；、）」".includes(ch)) { lines.push(t); t = ""; } t += ch; } lines.push(t); }
  const y = TOP + H + TOP + 10, ph = 800, pw = pose.width * ph / pose.height, high = lines.reduce((n, t) => n + (t ? LH : LH / 2), 0);
  c.width = TX + TW + 30; c.height = Math.max(y + ph + 10, high + 40); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#222"; g.imageSmoothingQuality = "high"; g.textAlign = "center"; font(34, true);
  pics.forEach((im, i) => { const k = Math.min((W - 16) / im.width, H / im.height), w = im.width * k, t = im.height * k; g.drawImage(im, W * i + (W - w) / 2, TOP + (H - t) / 2, w, t); g.fillText(SIDES[i][1], W * i + W / 2, 44); });
  g.fillText("動作範本（圖 2 照這個姿勢和排列）", pw / 2, y - 18); g.fillText(code ? "舊小人（畫風）" : "範例（畫風）", (pw + TX) / 2, y - 18); g.drawImage(pose, 0, y, pw, ph);
  g.fillRect(0, TOP + H + 8, TX - 20, 3); g.fillRect(TX - 20, 0, 3, c.height);
  g.textAlign = "left"; let at = 44; for (const t of lines) { font(FS, /^【|^圖 \d/.test(t)); g.fillText(t, TX, at); at += t ? LH : LH / 2; }
  g.imageSmoothingEnabled = false; if (!code) g.filter = "grayscale(1)";
  const m = Math.min(260, TX - pw - 30); for (let r = 0; r < 3; r++) g.drawImage(man, 228, r * 192 + 66, 120, 120, (pw + TX - 20 - m) / 2, y + r * 266, m, m);
  return toPng(c);
}
const save = (href, name) => { const a = document.createElement("a"); a.href = href; a.download = name; document.body.append(a); a.click(); a.remove(); };

/* photos：[正面、背面、側面] 的圖片網址（可以是還在下載的 Promise）；h：admin-review.js 的建立元素工具 */
export function lookBrief(p, photos, h) {
  let body = bodyOf(codeOf(p.name));
  const say = h("p", { className: "ar-msg" }), pick = h("select", { onchange: () => { body = pick.value; paint(); } }, Object.entries(BODY).map(([id, [text]]) => h("option", { value: id, selected: id === body }, text)));
  say.setAttribute("role", "status");
  const tell = (text, bad) => { say.textContent = text; say.classList.toggle("bad", !!bad); };
  const button = (text, run) => { const b = h("button", { type: "button", className: "ar-b", onclick: async () => { b.disabled = true; b.closest("li").append(say); say.textContent = ""; try { await run(); } catch (e) { console.error(e); tell("沒有成功，請再按一次。", true); } b.disabled = false; } }, text); return b; };
  const ref = () => sheet(p, body, photos), file = `${p.name}_製作需求.png`;
  const saveRef = async (blob) => { const url = URL.createObjectURL(await blob); save(url, file); setTimeout(() => URL.revokeObjectURL(url), 60000); };
  /* 圖要先包成 Promise 交給剪貼簿，才不會因為等圖而失去「剛剛按過」的資格；不能複製時改成下載 */
  const copyAll = button("一鍵複製全部", async () => {
    const blob = ref(); blob.catch(() => {}); tell("正在排圖，請稍等…");
    try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); tell("已複製。到 GPT 按一次 Ctrl+V，圖出現後直接送出，不用打字。"); }
    catch (e) { console.error(e); await saveRef(blob); tell("這個瀏覽器不能複製圖片，已經改成下載，請把檔案拖進 GPT 後直接送出。"); }
  });
  copyAll.classList.add("main");
  const look = {}, see = (id) => h("details", {}, h("summary", {}, "看內容"), look[id] = h("pre"));
  const step = (title, hint, buttons, id) => h("li", {}, h("b", {}, title), h("small", {}, hint), h("div", { className: "ar-bs" }, buttons), see(id));
  function paint() { const t = briefs(p, body); for (const id in look) look[id].textContent = t[id]; }
  const el = h("details", { className: "ar-gpt", open: true }, h("summary", {}, "GPT 製作需求"),
    h("label", {}, "體型 ", pick),
    h("ol", {},
      step("貼給 GPT", "照片、動作範本和需求文字都在同一張圖裡。開一個新的 GPT 對話，貼上一次就送出，GPT 會依序畫出走路、24 格動作、坐下三張圖。", [copyAll], "gpt"),
      step("交給 Claude 審核", "下載 GPT 的三張原圖，連同製作需求圖一起放進 Claude 專案聊天，再貼上這段話。", [
        button("下載製作需求圖", async () => { await saveRef(ref()); tell("製作需求圖已下載。"); }),
        button("複製給 Claude 的話", async () => { await navigator.clipboard.writeText(briefs(p, body).done); tell("文字已複製，到 Claude 專案聊天貼上。"); })], "done")));
  paint(); return el;
}
