/* 會員送審的技能、照片和新造型申請：讀清單、通過、退回。會員頁（members-edit.js）和管理選單的「待審核」（admin-review.js）共用這一份
   ‧ 技能：memberSkillReview/<完整 ID>，通過後寫進 memberIntros 的 skills；照片：memberPhotos/<完整 ID>_<1～5>
   ‧ 新造型申請：memberLookAsk/<完整 ID> 存狀態（wait 等管理者看、ok 製作中、done 做好了、no 退回），memberLookData/<完整 ID>_<front、back、side> 存照片，只有本人和管理者讀得到
     送出後滿 LOOK_WAIT 天、而且上一套做好了，才能再申請；退回或自己撤回的不用等。天數改了，資料庫規則的 lookFree() 要一起改
   ‧ 真正的把關在 Firestore 規則，只有管理者能通過或退回 */
import { readSkills, skillText } from "./members-skills.js";

export const REASON = 60;
export const LOOK_WAIT = 30, SIDES = [["front", "正面"], ["back", "背面"], ["side", "側面"]];
const fail = (text) => Object.assign(new Error(text), { show: text });
const CHANGED = "這份技能剛剛被會員改過或撤回了，請重新整理清單。";

/* 會員沒選就不寫進資料庫的欄位 */
const MORE = ["jobs", "shape", "stickers", "pins", "hide", "cover", "order", "look", "skills", "time", "likes", "goal"];
export const extras = (d = {}) => Object.fromEntries(MORE.flatMap((k) => {
  const v = k === "skills" ? skillText(d.skills) && readSkills(d.skills) : d[k];
  return v && (k === "jobs" || typeof v !== "object" || !Array.isArray(v) || v.length) ? [[k, v]] : [];
}));
/* 通過之後的公開內容；by：按下通過的管理者 */
export const accepted = (cur, p, by) => ({ line: cur?.line || "", intro: cur?.intro || "", ...extras({ ...cur, skills: { ...readSkills(cur?.skills), ...readSkills(p.skills) } }), locked: !!cur?.locked, by: by.slice(0, 24), rev: (cur?.rev || 0) + 1 });

/* me()：目前登入的管理者 { uid, name } */
export const reviewTools = (F, db, me) => ({
  asks: async () => (await F.getDocs(F.query(F.collection(db, "memberSkillReview"), F.where("state", "==", "wait")))).docs.map((x) => ({ name: x.id, ...x.data(), at: x.data().at.toMillis() })).sort((a, b) => a.at - b.at),
  refuse: (p, reason) => F.runTransaction(db, async (t) => {
    const r = F.doc(db, "memberSkillReview", p.name), s = await t.get(r);
    if (s.data()?.at.toMillis() !== p.at) throw fail(CHANGED);
    t.update(r, { state: "no", reason });
  }),
  /* 通過：寫進公開的介紹和修改紀錄，同時清掉同一格套用的現成招式，讓自創的上場 */
  accept: (p) => F.runTransaction(db, async (t) => {
    const r = F.doc(db, "memberSkillReview", p.name), i = F.doc(db, "memberIntros", p.name), c = F.doc(db, "memberClass", p.name);
    const [s, now, pick] = await Promise.all([r, i, c].map((x) => t.get(x))), at = F.serverTimestamp();
    if (s.data()?.at.toMillis() !== p.at) throw fail(CHANGED);
    const d = accepted(now.exists() ? now.data() : null, p, me().name), { locked, ...log } = d;
    t.set(i, { ...d, at }); t.set(F.doc(db, "memberIntroLog", `${p.name}_${d.rev}`), { name: p.name, ...log, uid: me().uid, at });
    if (pick.exists()) t.set(c, { ...pick.data(), ...Object.fromEntries(Object.keys(p.skills).map((k) => [k, ""])), at });
    t.delete(r); return d;
  }),
  queue: async () => (await F.getDocs(F.query(F.collection(db, "memberPhotos"), F.where("state", "==", "wait")))).docs.map((x) => ({ ...x.data(), at: x.data().at.toMillis() })).sort((a, b) => a.at - b.at),
  async image({ name, slot }) { const d = (await F.getDoc(F.doc(db, "memberPhotoData", `${name}_${slot}`))).data(); return `data:${d.type};base64,${d.data.toBase64()}`; },
  /* 審核：看的時候和按下時必須是同一張，中途被換掉就不算 */
  judge: ({ name, slot, key }, state, reason = "") => F.runTransaction(db, async (t) => {
    const r = F.doc(db, "memberPhotos", `${name}_${slot}`), s = await t.get(r);
    if (s.data()?.key !== key) throw fail("這張照片剛剛被會員換掉或刪除了，請重新整理清單。");
    t.update(r, { state, reason });
  }),
  /* ---- 新造型申請 ---- */
  async lookAsk(name) { const s = await F.getDoc(F.doc(db, "memberLookAsk", name)); return s.exists() ? { name, ...s.data(), at: s.data().at.toMillis() } : null; },
  /* files：{ front, back, side } 三張處理好的圖 */
  async lookSend(name, note, files) {
    const b = F.writeBatch(db), at = F.serverTimestamp();
    b.set(F.doc(db, "memberLookAsk", name), { note, state: "wait", reason: "", uid: me().uid, at });
    for (const [side] of SIDES) b.set(F.doc(db, "memberLookData", `${name}_${side}`), { name, type: files[side].type, data: F.Bytes.fromUint8Array(new Uint8Array(await files[side].arrayBuffer())), at });
    await b.commit();
  },
  async lookUndo(name) { const b = F.writeBatch(db); b.delete(F.doc(db, "memberLookAsk", name)); for (const [side] of SIDES) b.delete(F.doc(db, "memberLookData", `${name}_${side}`)); await b.commit(); },
  async lookImage(name, side) { const d = (await F.getDoc(F.doc(db, "memberLookData", `${name}_${side}`))).data(); return `data:${d.type};base64,${d.data.toBase64()}`; },
  /* 等管理者看的和製作中的，由舊到新 */
  looks: async () => (await F.getDocs(F.query(F.collection(db, "memberLookAsk"), F.where("state", "in", ["wait", "ok"])))).docs.map((x) => ({ name: x.id, ...x.data(), at: x.data().at.toMillis() })).sort((a, b) => a.at - b.at),
  lookJudge: (p, state, reason = "") => F.runTransaction(db, async (t) => {
    const r = F.doc(db, "memberLookAsk", p.name), s = await t.get(r);
    if (s.data()?.at.toMillis() !== p.at || s.data().state !== p.state) throw fail("這份申請剛剛被會員改過或撤回了，請重新整理清單。");
    t.update(r, { state, reason });
  })
});
