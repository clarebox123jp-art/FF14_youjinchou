/* 會員送審的技能和照片：讀清單、通過、退回。會員頁（members-edit.js）和管理選單的「待審核」（admin-review.js）共用這一份
   ‧ 技能：memberSkillReview/<完整 ID>，通過後寫進 memberIntros 的 skills；照片：memberPhotos/<完整 ID>_<1～5>
   ‧ 真正的把關在 Firestore 規則，只有管理者能通過或退回 */
import { readSkills, skillText } from "./members-skills.js";

export const REASON = 60;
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
  })
});
