/* 「最常玩的職業」：職業清單與圖示（members-edit.js 使用）
   ‧ 名稱照繁體中文版遊戲內的職業名稱；圖示取自 github.com/xivapi/classjob-icons，拼成 images/jobs.webp（每格 96px，一列 9 個）
   ‧ 圖示位置就是這裡的排列順序，加新職業要接在最後，並同時加進 Firestore 規則的 introJobs() */
export const MAX_JOBS = 5;
const LIST = [
  ["坦克", "pld:騎士 war:戰士 drk:暗黑騎士 gnb:絕槍戰士"],
  ["治療", "whm:白魔道士 sch:學者 ast:占星術師 sge:賢者"],
  ["近戰", "mnk:武僧 drg:龍騎士 nin:忍者 sam:武士 rpr:奪魂者 vpr:毒蛇劍士"],
  ["遠程物理", "brd:吟遊詩人 mch:機工士 dnc:舞者"],
  ["遠程魔法", "blm:黑魔道士 smn:召喚士 rdm:赤魔道士 pct:繪靈法師 blu:青魔道士"],
  ["製作", "crp:木工師 bsm:鍛造師 arm:甲冑師 gsm:金工師 ltw:皮革師 wvr:裁縫師 alc:鍊金術師 cul:烹調師"],
  ["採集", "min:採掘師 btn:園藝師 fsh:漁師"],
];
export const GROUPS = LIST.map(([title, text]) => ({ title, jobs: text.split(" ").map((t) => t.split(":")[0]) }));
const NAMES = new Map(LIST.flatMap(([, text]) => text.split(" ").map((t) => t.split(":"))));
const ORDER = [...NAMES.keys()];

/* 還沒在網頁上選過的會員，先顯示公會資料裡填的職業（主戰鬥、次戰鬥、生產的順序，最多 5 個；2026-12-26 整理） */
const FIRST = {
  "小克瑞爾": "whm ast smn pct btn",
  "九里斯蒂安": "smn pct",
  "Izumi澄": "gnb drk blm ast sch",
  "豐川奏": "blm vpr",
  "狂月巴": "whm ast sch sge blm",
  "水母·苦拉給": "ast min btn",
  "九尾焱狐": "drg sge",
  "卡爾": "war drk gnb pld",
  "菲亞梅塔": "sch dnc mch brd smn",
  "涅維亞": "war",
  "Rhoe": "blm pld ast",
  "日曜": "blm ast",
  "拉可歐": "sam vpr gnb drk smn",
  "小露貓": "rpr drk",
  "小鬼鬼ouo": "pld mch vpr whm war",
  "申言": "sch ast blm nin pld",
  "茉怜": "whm sge",
  "格子": "drk brd",
  "朝霧煦": "pld drg",
  "可遇不可達鴨": "whm fsh",
};
export const firstJobs = (name) => (FIRST[name] || "").split(" ").filter(Boolean);

/* 只留戰鬥職業（幻想副本挑戰 battle/party.js 使用） */
const CRAFT = new Set(GROUPS.filter((g) => ["製作", "採集"].includes(g.title)).flatMap((g) => g.jobs));
export const fightJobs = (ids) => ids.filter((id) => !CRAFT.has(id));

export const jobName = (id) => NAMES.get(id);
export const jobNames = (ids) => ids.map(jobName).join("、");
/* 資料庫讀出來的內容只留認得的職業 */
export const cleanJobs = (ids) => [...new Set(Array.isArray(ids) ? ids : [])].filter((id) => NAMES.has(id)).slice(0, MAX_JOBS);
export function jobIcon(id) {
  const i = document.createElement("i"), n = ORDER.indexOf(id);
  i.className = "job-i";
  i.setAttribute("aria-hidden", "true");
  i.style.backgroundPosition = `${(n % 9) * 12.5}% ${Math.floor(n / 9) * (100 / 3)}%`;
  return i;
}
