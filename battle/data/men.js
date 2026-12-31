/* 會員小人：[遊戲 ID, 圖檔代號, 身高（遊戲裡的點數，圖是兩倍）]。圖在 men/<代號>_<動作>.webp（768×576，4×3 格，每格 192）；動作：walk run jump roll atk hit chant win。
   坐下是 men/<代號>_sit.webp（192×576，直的三格：正面、背面、側面朝右），高度看下面的 sitTop */
export const MEN = [
  ["小克瑞爾", "clair", 32], ["九里斯蒂安", "christian", 56], ["Izumi澄", "izumi", 42], ["豐川奏", "toyokawa", 42], ["狂月巴", "kyogetsuba", 42], ["水母·苦拉給", "jellyfish", 49], ["九尾焱狐", "kitsune", 42],
  ["Yumu", "yumu", 42], ["拉可歐", "rakopa", 44], ["骸梅十穗", "shiho", 42], ["珈納希亞", "gaenasia", 45], ["榛果布朗尼", "hazel", 57], ["卡爾", "karl", 49], ["火烤就是美味", "hoyaki", 49], ["菲亞梅塔", "fiammetta", 44],
  ["涅維亞", "nivia", 53], ["龍鬚糖", "longxu", 45], ["宇治凜", "ujirin", 28], ["小露貓", "xiaolu", 30], ["太太郎", "taitailang2", 31], ["摩摩喳喳", "ernula", 36], ["埃米爾", "emil2", 51], ["可遇不可達鴨", "duck", 44],
  ["魯加大棒棒", "rugada", 56], ["日曜", "nichiyo", 44], ["星爆擊", "starburst", 44], ["哈魯德", "harud", 44], ["變色龍", "chameleon", 53], ["小鬼鬼ouo", "xiaogui", 42], ["申言", "shenyan", 45], ["Bubu·n", "bubu", 44],
  ["肚吉貳貳", "dujier", 44], ["朔雪緋璃", "shuoxue", 44], ["格子", "kakuko", 44], ["卡比", "kabi", 44], ["Nana·b", "nana", 44], ["蒼響", "cangxiang", 44], ["朝霧煦", "asagiri", 44],
];

/* 同一位會員的其他造型，格式和上面相同，一套一行，順序就是「更換造型」輪流的順序；MEN 那一套是預設。
   加一套：放好 men/、images/walk/ 的圖和 hands.js 的手，再在這裡加一行；拉拉菲爾還要把代號加進 arms.js 的 SMALL。
   選了哪一套只記在自己的瀏覽器，圖鑑、練功場、幻想副本挑戰都會照著換（這裡直接改 MEN）；連線對戰時每個人的角色用他自己選的那套（online.js 的 tellLook）。 */
const MORE = [
  ["埃米爾", "emil", 49], ["太太郎", "taitailang", 31],
];
/* 莫古利：每位會員都能選，排在自己的造型後面（使用者 2026-12-31）。沒有武器、沒有坐姿圖；身高和問答、場景 PVP 裡「還沒有小人的人」用的莫古利相同 */
const KEY = "yjcLooks", first = new Map(MEN.map((m) => [m[0], [...m]]));
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const looksOf = (name) => (first.has(name) ? [first.get(name), ...MORE.filter((m) => m[0] === name), [name, "moogle", 40]] : []);
/* 現在是第幾套（從 0 算） */
export const lookAt = (name) => Math.max(0, looksOf(name).findIndex((m) => m[1] === MEN.find((x) => x[0] === name)?.[1]));
const use = (name, code) => { const row = MEN.find((m) => m[0] === name), to = looksOf(name).find((m) => m[1] === code); if (row && to) row.splice(0, 3, ...to); };
/* 換下一套，回傳換好以後是第幾套 */
export function nextLook(name) {
  const L = looksOf(name), i = (lookAt(name) + 1) % L.length, code = L[i][1], all = read(); use(name, code);
  if (i) all[name] = code; else delete all[name];
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* 無痕視窗存不了，只在這一頁有效 */ }
  return i;
}
for (const [name, code] of Object.entries(read())) use(name, code);

/* 坐下時頭頂離地幾點（和 MEN 的身高同單位），名牌和對話泡泡用；沒有坐姿圖的回傳 0 */
const SIT = { asagiri: 36, bubu: 34, cangxiang: 38, chameleon: 48, christian: 52, clair: 30, duck: 41, dujier: 40, emil2: 42, emil: 41, ernula: 36, fiammetta: 38, gaenasia: 36, harud: 38, hazel: 46, hoyaki: 40, izumi: 40, jellyfish: 43, kabi: 36, kakuko: 36, karl: 40, kitsune: 35, kyogetsuba: 39, longxu: 38, nana: 36, nichiyo: 35, nivia: 45, rakopa: 36, rugada: 46, shenyan: 37, shiho: 36, shuoxue: 37, starburst: 40, taitailang: 28, taitailang2: 28, toyokawa: 36, ujirin: 27, xiaogui: 36, xiaolu: 26, yumu: 34 };
export const sitTop = (code) => SIT[code] || 0;
