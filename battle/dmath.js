/* 每台電腦算出來都一樣的數學函式，給連線對戰用（net.js）。
   連線時五台電腦各自算同一場戰鬥，只交換按鍵；瀏覽器內建的 sin、atan2、exp、hypot 允許有極小的誤差，累積起來畫面會不一樣，
   所以改用只有加減乘除和開根號的算法（這幾種運算每個瀏覽器的結果一定相同）。係數取自 fdlibm。
   引擎的檔案開頭寫 import { DMath as Math } from "./dmath.js"，之後照常用 Math.xxx */
const M = globalThis.Math, P2 = 1.57079632673412561417, P2T = 6.07710050650619224932e-11, PI = M.PI;
const ks = (x) => { const z = x * x; return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))))); };
const kc = (x) => { const z = x * x; return 1 - z / 2 + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 - z * 1.13596475577881948265e-11))))); };
const trig = (x, q) => { const n = M.round(x / (PI / 2)), y = (x - n * P2) - n * P2T; switch (((n + q) % 4 + 4) % 4) { case 0: return ks(y); case 1: return kc(y); case 2: return -ks(y); default: return -kc(y); } };
const AT = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2];
/* 0 ≤ x：先換到小範圍再用多項式 */
const at = (x) => { let b = 0; if (x > 2.4375) { b = PI / 2; x = -1 / x; } else if (x > 1.1875) { b = 9.82793723247329054082e-1; x = (x - 1.5) / (1 + 1.5 * x); } else if (x > .6875) { b = PI / 4; x = (x - 1) / (1 + x); } else if (x > .4375) { b = 4.63647609000806093515e-1; x = (2 * x - 1) / (2 + x); } const z = x * x; let s = 0; for (let i = 10; i >= 0; i--) s = AT[i] + z * s; return b + (x - x * z * s); };
const exp = (x) => { if (x < -700) return 0; const k = M.round(x / M.LN2), r = (x - k * 6.93147180369123816490e-1) - k * 1.90821492927058770002e-10; let s = 1; for (let i = 13; i > 0; i--) s = 1 + r / i * s; for (let i = M.abs(k); i > 0; i--) s = k > 0 ? s * 2 : s / 2; return s; };
export const DMath = {
  PI, abs: M.abs, ceil: M.ceil, floor: M.floor, max: M.max, min: M.min, round: M.round, sign: M.sign, sqrt: M.sqrt, random: M.random,
  sin: (x) => trig(x, 0), cos: (x) => trig(x, 1), exp, hypot: (x, y) => M.sqrt(x * x + y * y),
  atan2: (y, x) => { if (!x && !y) return 0; const a = x ? at(M.abs(y / x)) : PI / 2, r = x < 0 ? PI - a : a; return y < 0 ? -r : r; },
};
