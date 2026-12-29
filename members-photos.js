/* 會員照片：每張照片有固定代號，貼紙跟著代號走，換順序或增減照片都不會貼錯張
   ‧ 代號：卡片原本那張是 main（同一張卡有第二張一般照片時，在 HTML 用 data-pic 給代號）；members.html／members.js 加的照片用檔名（例如 clair-card1）；會員上傳的是 u＋8 個英數
   ‧ 會員上傳的照片在 Firestore：memberPhotos/<完整 ID>_<1～5> 存狀態（wait 審核中、ok 公開、no 退回），memberPhotoData 存圖片。
     審核中和退回的照片，資料庫規則只讓本人和管理者讀取；網頁打開那位會員時才下載圖片
   ‧ 代表照（列表的照片、副本爆發特寫）就是第一張。會員拖曳排好的順序存在 order（代號用逗號隔開），cover 同時存第一張的代號；
     只有 cover 沒有 order 的是舊資料：那張排第一，其他照原本的順序。order 裡沒有的（之後才加的）排在最後
   ‧ 每人最多 MAX_PHOTOS 張：顯示中的照片加上審核中的照片 */
import { paintStickers, riseOf } from "./members-stickers.js";

export const MAX_PHOTOS = 5;
const W = 800, H = 1000, LIMIT = 380000;       // 上傳的尺寸和檔案上限（資料庫規則是 400000）
const REST = `${window.CAL_EMU ? "http://127.0.0.1:8080" : "https://firestore.googleapis.com"}/v1/projects/ff14-youjinchou/databases/(default)/documents`;
const TILE = ":is(#officerGrid, .grid-roster) > article.member";

/* ---------- 讀取公開的照片 ---------- */
export async function loadPhotos() {
  const out = new Map(), r = await fetch(`${REST}:runQuery`, { method: "POST", body: JSON.stringify({ structuredQuery: {
    from: [{ collectionId: "memberPhotos" }], select: { fields: ["name", "slot", "key"].map((fieldPath) => ({ fieldPath })) },
    where: { fieldFilter: { field: { fieldPath: "state" }, op: "EQUAL", value: { stringValue: "ok" } } } } }) });
  if (!r.ok) return out;
  for (const { document: d } of await r.json()) {
    if (!d) continue;
    const name = d.fields.name.stringValue;
    out.set(name, [...(out.get(name) || []), { key: d.fields.key.stringValue, slot: +d.fields.slot.integerValue, state: "ok" }].sort((a, b) => a.slot - b.slot));
  }
  return out;
}
const pictures = new Map();                    // 代號 → 圖片網址（下載過的不再下載）
export const keepPicture = (key, url) => pictures.set(key, url);
export function picture(name, { key, slot }) {
  if (!pictures.has(key)) pictures.set(key, fetch(`${REST}/memberPhotoData/${encodeURIComponent(`${name}_${slot}`)}`).then(async (r) => {
    if (!r.ok) throw new Error(r.status);
    const f = (await r.json()).fields;
    return `data:${f.type.stringValue};base64,${f.data.bytesValue}`;
  }).catch((e) => { pictures.delete(key); throw e; }));
  return Promise.resolve(pictures.get(key));
}
const fill = (im) => { if (im?.yjcPhoto && !im.getAttribute("src")) picture(...im.yjcPhoto).then((url) => { im.src = url; }, () => {}); };

/* ---------- 卡片上的照片 ---------- */
export function keyOf(im) {
  if (!im) return "none";
  return im.dataset.key || im.dataset.pic || (/（(十穗攝影|銘牌照)）/.test(im.alt) ? im.getAttribute("src").split("/").pop().replace(/\.\w+$/, "").toLowerCase() : "main");
}
export const imagesOf = (card) => [...card.querySelectorAll(":scope > .pics img, :scope > img")];
const shownOf = (card) => {
  const all = imagesOf(card).filter((im) => !im.hidden);
  return (card.matches(TILE) ? all.find((im) => im.classList.contains("face")) : all.find((im) => im.classList.contains("on"))) || all[0];
};
/* 照會員排的順序比較兩個代號；一樣就是 0，照原本的先後 */
export function byOrder(order = "", cover = "") {
  const list = (order || cover).split(","), at = (key) => { const i = list.indexOf(key); return i < 0 ? list.length : i; };
  return (a, b) => at(a) - at(b);
}
/* 加上會員上傳的照片，收起會員選擇不顯示的；order、cover 是會員排的順序 */
export function setPhotos(card, name, uploads = [], hide = [], cover = "", order = "") {
  let pics = card.querySelector(":scope > .pics");
  const blank = card.querySelector(":scope > .noimg");
  if (!pics && uploads.length) {
    const one = card.querySelector(":scope > img") || blank;
    if (!one) return;
    pics = document.createElement("div"); pics.className = "pics"; one.before(pics);
    if (one !== blank) pics.append(one);
  }
  if (!pics) return;
  const old = new Map([...pics.querySelectorAll("img[data-key]")].map((im) => [im.dataset.key, im]));
  for (const p of uploads) {
    const im = old.get(p.key) || document.createElement("img");
    old.delete(p.key);
    im.dataset.key = p.key; im.alt = `${name}（會員照片）`; im.yjcPhoto = [name, p];
    if (!im.isConnected || im.parentElement !== pics) pics.append(im);
  }
  old.forEach((im) => im.remove());
  const now = [...pics.querySelectorAll("img")], at = (im) => im.yjcPhoto ? 100 + im.yjcPhoto[1].slot : (im.yjcAt ??= now.indexOf(im));
  const sort = byOrder(order, cover), all = [...now].sort((a, b) => sort(keyOf(a), keyOf(b)) || at(a) - at(b));
  if (all.some((im, i) => im !== now[i])) pics.prepend(...all);
  all.forEach((im) => { im.hidden = hide.includes(keyOf(im)); });
  if (all.length && all.every((im) => im.hidden)) all[0].hidden = false;   // 至少留一張
  if (blank) blank.hidden = all.length > 0;
  pics.hidden = !all.length;
  window.yjcCarousel(pics);
  pics.dispatchEvent(new Event("yjc-pics"));
}

/* ---------- 每張照片各自的貼紙 ---------- */
/* 資料庫的 stickers（第一張照片）和 pins（其他照片，寫成「代號:貼紙」）→ { 代號: [貼紙…] } */
export function readPins(d) {
  const out = {};
  if (d?.stickers?.length) out.main = [...d.stickers];
  for (const s of d?.pins || []) { const i = s.indexOf(":"); (out[s.slice(0, i)] ||= []).push(s.slice(i + 1)); }
  return out;
}
export function writePins(sets) {
  const { main = [], ...rest } = sets;
  return { stickers: main, pins: Object.entries(rest).flatMap(([key, list]) => list.map((s) => `${key}:${s}`)).slice(0, 12) };
}
const pins = new WeakMap(), sized = new ResizeObserver((list) => {      // 貼紙跟著照片放大縮小：照片寬 220px 時是 2 倍
  for (const { target } of list) target.style.setProperty("--stk", (target.offsetWidth / 110).toFixed(3));
});
export function setPins(card, sets) { pins.set(card, sets); card.style.setProperty("--rise", Math.max(0, ...Object.values(sets).map(riseOf)).toFixed(3)); paintShown(card); }
export function paintShown(card) {
  const im = shownOf(card), sets = pins.get(card) || {}, key = keyOf(im);
  fill(im);
  if (im && !card.matches(TILE)) { const all = imagesOf(card).filter((x) => !x.hidden); fill(all[(all.indexOf(im) + 1) % all.length]); }   // 先準備下一張
  paintStickers(card, sets[key] || (key === "none" ? sets.main : null) || []);
  const layer = card.querySelector(":scope > .stk-layer");
  if (layer) sized.observe(layer);
}
document.addEventListener("yjc-photo", (e) => { const card = e.target.closest(".member"); if (card) paintShown(card); });

/* ---------- 上傳前裁切：固定 4:5，重新輸出後不含原檔的拍攝地點等資訊 ---------- */
const make = (tag, className, ...kids) => { const e = document.createElement(tag); e.className = className; e.append(...kids); return e; };
const button = (text, className, onclick) => { const b = make("button", `me-b ${className}`, text); b.type = "button"; b.onclick = onclick; return b; };
export async function decode(file) {
  const url = URL.createObjectURL(file), im = new Image();
  im.src = url;
  try { await im.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 60000); }
  return im;
}
const blobOf = (canvas, type, q) => new Promise((ok) => canvas.toBlob(ok, type, q));
export async function encode(canvas) {
  for (const q of [0.86, 0.76, 0.64, 0.5]) {
    let b = await blobOf(canvas, "image/webp", q);
    if (b?.type !== "image/webp") b = await blobOf(canvas, "image/jpeg", q);      // 舊款 Safari 不能輸出 webp
    if (b && b.size <= LIMIT) return b;
  }
  throw new Error("too big");
}
export async function cropPhoto(file) {
  const im = await decode(file), frame = make("div", "me-crop", im), range = document.createElement("input");
  const box = make("dialog", "me-dlg me-cropdlg"), title = make("h2", "", "調整照片"), send = button("送出審核", "main");
  const fit = Math.max(W / im.naturalWidth, H / im.naturalHeight);
  let zoom = 1, x = 0.5, y = im.naturalHeight > im.naturalWidth ? 0.35 : 0.5;     // x、y 是畫面中央對到原圖的位置（0～1）
  const place = () => {
    const w = im.naturalWidth * fit * zoom, h = im.naturalHeight * fit * zoom;
    const hold = (v, size, room) => Math.min(1 - room / size / 2, Math.max(room / size / 2, v));
    x = hold(x, w, W); y = hold(y, h, H);
    im.style.width = `${w / W * 100}%`; im.style.left = `${50 - x * w / W * 100}%`; im.style.top = `${50 - y * h / H * 100}%`;
    range.value = zoom;
  };
  const move = (dx, dy) => { const w = frame.clientWidth * (window.pageZoom || 1); x -= dx * W / w / (im.naturalWidth * fit * zoom); y -= dy * W / w / (im.naturalHeight * fit * zoom); place(); };
  const setZoom = (v) => { zoom = Math.min(4, Math.max(1, v)); place(); };
  Object.assign(range, { type: "range", min: 1, max: 4, step: 0.01, oninput: () => setZoom(+range.value) });
  range.setAttribute("aria-label", "放大縮小");
  const fingers = new Map(); let gap = 0;
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  frame.onpointerdown = (e) => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); frame.setPointerCapture(e.pointerId); if (fingers.size === 2) gap = spread() / zoom; };
  frame.onpointermove = (e) => {
    const p = fingers.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    move(dx / fingers.size, dy / fingers.size); if (fingers.size === 2) setZoom(spread() / gap);
  };
  frame.onpointerup = frame.onpointercancel = (e) => fingers.delete(e.pointerId);
  frame.addEventListener("wheel", (e) => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.08 : 0.93)); }, { passive: false });
  frame.tabIndex = 0; frame.setAttribute("role", "group"); frame.setAttribute("aria-label", "照片範圍，可用方向鍵移動");
  frame.onkeydown = (e) => { const d = { ArrowLeft: [8, 0], ArrowRight: [-8, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] }[e.key]; if (d) { e.preventDefault(); move(...d); } };
  im.draggable = false; im.alt = "";
  box.append(make("div", "me-box", make("header", "", title, button("取消", "me-x", () => box.close())), frame,
    make("label", "me-cropzoom", make("span", "", "放大"), range),
    make("p", "me-hint", "拖曳照片調整位置。送出前請確認畫面裡沒有遊戲介面、別人的名字和聊天內容。"), make("div", "me-bs", send)));
  document.body.append(box); box.showModal(); place();
  return new Promise((ok) => {
    let out = null;
    send.onclick = async () => {
      send.disabled = true;
      const c = document.createElement("canvas"), w = im.naturalWidth * fit * zoom, h = im.naturalHeight * fit * zoom;
      c.width = W; c.height = H;
      const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.fillStyle = "#faf4e8"; g.fillRect(0, 0, W, H);
      g.drawImage(im, W / 2 - x * w, H / 2 - y * h, w, h);
      out = await encode(c).catch(() => null); box.close();
    };
    box.addEventListener("close", () => { box.remove(); ok(out); });
  });
}
export const newKey = () => "u" + [...crypto.getRandomValues(new Uint8Array(4))].map((n) => n.toString(16).padStart(2, "0")).join("");
export const toUrl = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
