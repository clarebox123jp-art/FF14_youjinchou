/* 按鍵和分數的壓縮寫法：最多 50 人同場，越短越省資料庫流量。
   一格（每秒 15 格）用「;」分隔：
     「<座位><方向 2 字><旗標><瞄準 3 字><按下的鍵…>」  座位和數字都用 62 進位的字
     「!O」「!X」公布答案　「-座位」離線改由電腦操作　「+座位」回來了　「#刻=檢查碼」確認大家算的一樣 */
const AB = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz", NO = 62 ** 3 - 1;
export const KEYS = ["atk", "jump", "roll", "active1", "active2", "burst", "rescue", "sit", "fast", "shell"], ART = ["active1", "active2", "burst"];
const put = (n, w) => { let s = ""; for (; w--; n = Math.floor(n / 62)) s = AB[n % 62] + s; return s; }, get = (s) => [...s].reduce((n, c) => n * 62 + AB.indexOf(c), 0), int = (v, a, z) => Math.max(a, Math.min(z, Math.round(+v) || 0));
export const seatCh = (i) => AB[i], seatNo = (c) => AB.indexOf(c);
/* 目前按住的狀態：固定 6 個字 */
/* 旗標：防禦 1、攻擊 2、按住的招式 4～12、滑鼠瞄準 16、唱滿後等放開 32（只在按住招式時送，這時不送防禦和攻擊，才不會超過 61） */
export const encode = (i) => put((int(i.x * 8, -8, 8) + 8) * 17 + int(i.y * 8, -8, 8) + 8, 2) + AB[(i.hold && i.keep ? 32 : +!!i.guard + 2 * +!!i.atk) + 4 * (ART.indexOf(i.hold) + 1) + 16 * +!!i.aim?.free] + put(i.aim ? int(i.aim.x / 4, 0, 399) * 400 + int(i.aim.y / 4, 0, 399) : NO, 3);
export const keyCh = (k) => { const i = KEYS.indexOf(k); return i < 0 ? "" : AB[i]; };
/* 別人送來的，格式不對就不收 */
export const valid = (s) => typeof s === "string" && /^[0-9A-Za-z]{6}[0-9]{0,6}$/.test(s) && get(s.slice(0, 2)) < 289;
export function decode(s) {
  const d = get(s.slice(0, 2)), f = get(s[2]), a = get(s.slice(3, 6));
  return { x: (Math.floor(d / 17) - 8) / 8, y: (d % 17 - 8) / 8, guard: !!(f & 1), atk: !!(f & 2), hold: ART[(f >> 2 & 3) - 1] || null, keep: !!(f & 32), aim: a >= 160000 ? null : { x: Math.floor(a / 400) * 4, y: a % 400 * 4, free: !!(f & 16) }, keys: [...s.slice(6)].map((c) => KEYS[+c]) };
}
