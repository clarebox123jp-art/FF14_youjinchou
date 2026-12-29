/* 新造型申請：個人頁小人下方的「新造型申請」開的視窗（登入和對話框在 members-edit.js，讀寫資料庫在 members-review.js）
   ‧ 會員附上正面、背面、側面全身照各一張，管理者在管理選單的「待審核」看，接受後另外製作小人，再加進 battle/data/men.js
   ‧ 照片縮小後重新輸出，不含原檔的拍攝資訊；只有本人和管理者看得到 */
import { decode, encode, toUrl } from "./members-photos.js";
import { LOOK_WAIT, SIDES } from "./members-review.js";

const NOTE = 100, W = 1000, H = 1400, MIN = 400, DAY = 864e5;
const TIP = { front: "面向鏡頭", back: "背對鏡頭", side: "左右都可以" };
const dayOf = (ms) => new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "numeric", day: "numeric" }).format(ms);

async function shrink(file, fail) {
  let im; try { im = await decode(file); } catch { throw fail("這個檔案打不開，請改用 JPG、PNG 或 WebP 照片。"); }
  const w = im.naturalWidth, t = im.naturalHeight, fit = Math.min(1, W / w, H / t), c = document.createElement("canvas");
  if (t < MIN) throw fail(`這張照片太小（高 ${t} 點），看不清楚衣服。請換一張高 ${MIN} 點以上的。`);
  for (const k of [1, 0.75, 0.55]) {      // 細節太多壓不下來時，再縮小一點
    c.width = Math.round(w * fit * k); c.height = Math.round(t * fit * k);
    const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    try { return await encode(c); } catch { /* 換小一號再試 */ }
  }
  throw fail("這張照片壓縮後還是太大，請先裁小一點再試。");
}

/* ui：members-edit.js 的對話框和小工具 */
export async function applyLook(db, name, ui) {
  const { show, message, work, btn, h, counted, clean, fail, when, toast } = ui, msg = message(), title = `新造型申請：${name}`;
  const now = await db.lookAsk(name), next = now ? now.at + LOOK_WAIT * DAY : 0, again = () => applyLook(db, name, ui);
  const rules = h("ul", { className: "ma-rules" },
    h("li", {}, "請附上", h("b", {}, "正面、背面、側面"), "全身照各一張，從頭頂到鞋子都要拍到。"),
    h("li", {}, "申請後至少要隔 ", h("b", {}, "1 個月"), `（${LOOK_WAIT} 天），才能再申請下一套新造型。`),
    h("li", {}, "小人是用 AI 生圖製作，", h("b", {}, "可能無法 100% 相像"), "，細節會簡化。"));

  /* 已經送出的申請 */
  if (now && (now.state === "wait" || now.state === "ok" || (now.state === "done" && Date.now() < next))) {
    const pics = SIDES.map(([side, text]) => { const im = h("img", { alt: `${text}全身照` }); db.lookImage(name, side).then((url) => { im.src = url; }, () => {}); return h("figure", {}, im, h("figcaption", {}, text)); });
    const undo = btn("撤回申請", () => {
      if (!undo.dataset.sure) { undo.dataset.sure = "1"; undo.textContent = "確定撤回？再按一次"; setTimeout(() => { delete undo.dataset.sure; undo.textContent = "撤回申請"; }, 5000); return; }
      work(undo, msg, async () => { await db.lookUndo(name); await again(); });
    });
    return show(title,
      h("p", { className: "me-state" }, { wait: "已經送出，等管理者看照片。", ok: "管理者已接受，正在製作小人。", done: "新造型做好了，按小人下方的「更換造型」就能換上。" }[now.state]),
      h("p", {}, `${when(now.at)} 送出。${dayOf(next)} 起${now.state === "done" ? "" : "，而且這一套做好之後，"}可以再申請下一套。`),
      h("div", { className: "ma-shots" }, pics), now.note && h("p", {}, `備註：${now.note}`), msg,
      now.state === "wait" && h("p", { className: "me-hint" }, "照片放錯了可以撤回重送，撤回不用等 1 個月。"), now.state === "wait" && h("div", { className: "me-bs" }, undo));
  }

  /* 申請表 */
  const files = {}, note = h("textarea", { rows: 2 }), agree = h("input", { type: "checkbox", onchange: () => { msg.textContent = ""; } }), send = h("button", { type: "submit", className: "me-b main" }, "送出申請");
  const slots = SIDES.map(([side, text]) => {
    const im = h("img", { alt: "", hidden: true }), tip = h("span", {}, h("b", {}, "＋"), TIP[side]), input = h("input", { type: "file", accept: "image/*", onchange: () => { const f = input.files[0]; input.value = ""; if (f) take(f); } });
    input.setAttribute("aria-label", `${text}全身照`);
    const box = h("label", { className: "ma-slot" }, input, h("strong", {}, text), im, tip);
    const take = (f) => work(send, msg, async () => { const b = await shrink(f, fail); im.src = await toUrl(b); files[side] = b; im.hidden = false; tip.textContent = "點一下可以換一張"; });
    box.ondragover = (e) => { e.preventDefault(); box.classList.add("over"); };
    box.ondragleave = () => box.classList.remove("over");
    box.ondrop = (e) => { e.preventDefault(); box.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) take(f); };
    return box;
  });
  show(title,
    now?.state === "no" && h("p", { className: "me-state no" }, `上次的申請沒有通過${now.reason ? `：${now.reason}` : ""}。可以直接重新申請，不用等 1 個月。`), rules,
    h("form", { onsubmit: (e) => { e.preventDefault(); work(send, msg, async () => {
      const miss = SIDES.filter(([side]) => !files[side]).map(([, text]) => text);
      if (miss.length) throw fail(`還缺${miss.join("、")}的全身照。`);
      if (!agree.checked) throw fail("請先勾選「我了解」再送出。");
      try { await db.lookSend(name, clean(note.value), files); }
      catch (x) { const s = await db.lookAsk(name).catch(() => null); if (s && s.at !== now?.at) { await again(); return; } throw x; }      // 別的裝置剛送出過，直接顯示那一份
      await again(); toast("申請已送出。");
    }); } },
      h("div", { className: "ma-shots" }, slots), h("p", { className: "me-hint" }, "點格子選照片，也可以把檔案拖進來。請先裁掉遊戲介面、別人的名字和聊天內容。照片只有你和管理者看得到。"),
      counted("備註（可以不填）", note, NOTE, "例如「左右耳環不同」「帽子不用畫」。"),
      h("label", { className: "me-c" }, agree, "我了解 AI 生圖可能無法 100% 相像，送出後要隔 1 個月才能再申請。"),
      msg, h("div", { className: "me-bs" }, send)));
}
