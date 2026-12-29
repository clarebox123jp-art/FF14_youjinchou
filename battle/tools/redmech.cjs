/* 血紅戰甲機器人（pet/redmech.webp）的 4×4 動作圖：正面、背面、朝左、朝右。用 SVG 畫好縮成 96 格。用法：node redmech.cjs 輸出.png，再轉成無損 webp */
const { chromium } = require("/opt/node22/lib/node_modules/playwright");
const defs = `<defs>
<linearGradient id="r" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#ff7a62"/><stop offset=".28" stop-color="#e02c34"/><stop offset=".7" stop-color="#a3121f"/><stop offset="1" stop-color="#5c0813"/></linearGradient>
<linearGradient id="d" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#6d7486"/><stop offset=".5" stop-color="#373c4a"/><stop offset="1" stop-color="#171922"/></linearGradient>
<linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset="1" stop-color="#c07a1c"/></linearGradient>
<radialGradient id="c"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#ffd95a"/><stop offset="1" stop-color="#ff6a1c"/></radialGradient>
<filter id="gl" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="1.3"/></filter></defs>`;
const S = `stroke="#1a0408" stroke-width="1.7" stroke-linejoin="round"`, P = (d, f, x = "") => `<path d="${d}" fill="url(#${f})" ${S} ${x}/>`, T = (d, f, x = "") => `<path d="${d}" fill="${f}" ${x}/>`;
const at = (x, y, s, r = 0, ox = 48, oy = 48) => `<g transform="translate(${x} ${y}) rotate(${r} ${ox} ${oy})">${s}</g>`, mir = (s) => `<g transform="translate(96 0) scale(-1 1)">${s}</g>`;
const eye = (x, y, w, h) => `<rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" rx="1.5" fill="#ff9a2a" filter="url(#gl)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="#fff0a0"/>`;
/* 正面、背面共用的左半邊（畫面左） */
const legF = P("M35 60 L45 60 L45 72 L34 72Z", "d") + P("M31 69 L46 69 L47 84 L30 84Z", "r") + T("M34 71 L38 71 L37 82 L33 82Z", "#ff9a86", 'opacity=".7"') + P("M36 66 L44 66 L45 72 L35 72Z", "g") + P("M27 83 L47 83 L48 91 L24 91Z", "d");
const armF = P("M17 42 L26 42 L26 56 L17 56Z", "d") + P("M12 53 L27 53 L28 71 L11 71Z", "r") + T("M14 55 L18 55 L17 69 L14 69Z", "#ff9a86", 'opacity=".7"') + P("M11 68 L28 68 L28 72 L11 72Z", "g");
const gun = P("M13 71 L17 71 L17 81 L13 81Z", "d") + P("M22 71 L26 71 L26 81 L22 81Z", "d") + P("M17 71 L22 71 L22 83 L17 83Z", "d"), claw = P("M13 71 L18 71 L17 82 L12 77Z", "d") + P("M21 71 L26 71 L27 77 L22 82Z", "d");
const shoulder = P("M6 40 Q7 24 23 24 L33 28 L31 45 L8 47Z", "r") + T("M10 36 Q12 28 22 27 L22 30 Q14 31 12 38Z", "#ffb09c", 'opacity=".85"') + P("M7 42 L31 40 L31 45 L8 47Z", "g") + P("M4 30 L11 16 L16 27 L8 36Z", "r");
const cannon = P("M20 6 L28 6 L29 28 L19 28Z", "d") + P("M18 4 L30 4 L30 10 L18 10Z", "r") + T("M21 5 L27 5 L27 7 L21 7Z", "#0a0508");
const both = (f) => f + mir(f);
const torsoF = P("M29 28 L67 28 L71 46 L60 60 L36 60 L25 46Z", "r") + T("M31 30 L46 30 L46 34 L30 40Z", "#ffa08c", 'opacity=".75"') + P("M38 54 L58 54 L55 64 L41 64Z", "d") + P("M34 30 L48 40 L62 30 L58 48 L48 55 L38 48Z", "d") + `<circle cx="48" cy="45" r="8" fill="#ff8a2a" filter="url(#gl)" opacity=".8"/><circle cx="48" cy="45" r="5.6" fill="url(#c)" ${S}/>`;
const headF = P("M39 30 L38 17 Q48 9 58 17 L57 30 L52 34 L44 34Z", "r") + P("M40 22 L56 22 L55 30 L51 33 L45 33 L41 30Z", "d") + eye(41.5, 23.4, 13, 2.8) + P("M46 20 L48 3 L50 20Z", "g") + P("M38 26 L33 14 L41 19Z", "r") + P("M58 26 L63 14 L55 19Z", "r");
const torsoB = P("M29 28 L67 28 L71 46 L60 60 L36 60 L25 46Z", "r") + P("M38 54 L58 54 L55 64 L41 64Z", "d") + P("M35 30 L61 30 L63 54 L33 54Z", "d") + P("M37 33 L46 33 L46 50 L38 50Z", "r") + P("M50 33 L59 33 L58 50 L50 50Z", "r") + eye(38, 52, 7, 3) + eye(51, 52, 7, 3);
const headB = P("M39 30 L38 17 Q48 9 58 17 L57 30Z", "r") + T("M41 18 Q48 12 54 17 L54 19 Q48 15 41 21Z", "#ffb09c", 'opacity=".8"') + P("M46 28 L48 3 L50 28Z", "g") + P("M38 26 L33 14 L41 19Z", "r") + P("M58 26 L63 14 L55 19Z", "r");
function front(i, back) {
  const k = [0, 1, 0, -1][i], bob = i % 2 ? -1.5 : 0, L = at(0, k > 0 ? -3.5 : 0, legF), R = at(0, k < 0 ? -3.5 : 0, mir(legF));
  const a1 = at(0, bob - k * 1.5, armF + (back ? claw : gun) + shoulder), a2 = at(0, bob + k * 1.5, mir(armF + (back ? gun : claw) + shoulder));
  return at(0, bob, both(cannon)) + L + R + at(0, bob, back ? torsoB : torsoF) + a1 + a2 + at(0, bob, back ? headB : headF);
}
/* 側面，朝右 */
const legS = (dark) => P("M42 58 L53 58 L53 72 L42 72Z", "d") + P("M40 69 L55 69 L55 84 L41 84Z", dark ? "d" : "r") + P("M46 66 L56 66 L56 72 L46 72Z", "g") + P("M38 83 L56 83 L64 88 L64 91 L37 91Z", "d");
const armS = P("M40 42 L51 42 L52 56 L42 56Z", "d") + P("M42 51 L66 50 L67 63 L43 65Z", "r") + T("M45 53 L64 52 L64 55 L45 56Z", "#ffa08c", 'opacity=".8"') + P("M64 49 L68 49 L69 64 L65 64Z", "g") + P("M69 51 L84 51 L84 54.5 L69 54.5Z", "d") + P("M69 55 L86 55 L86 58.5 L69 58.5Z", "d") + P("M69 59 L84 59 L84 62.5 L69 62.5Z", "d");
const shoS = P("M30 42 Q30 24 47 24 Q60 26 59 44 L45 49Z", "r") + T("M34 36 Q36 28 46 27 L47 30 Q39 31 37 38Z", "#ffb09c", 'opacity=".85"') + P("M31 40 L59 41 L58 46 L45 50 L32 45Z", "g") + P("M29 32 L26 15 L39 26Z", "r");
const bodyS = P("M31 30 L58 28 L65 43 L57 60 L38 61 L30 48Z", "r") + P("M40 54 L56 54 L55 64 L41 64Z", "d") + P("M20 30 L34 28 L34 54 L22 52Z", "d") + eye(20, 50, 8, 3.4) + `<circle cx="62" cy="43" r="6" fill="#ff8a2a" filter="url(#gl)"/><path d="M60 38 L65 43 L61 49Z" fill="url(#c)" ${S}/>`;
const headS = P("M42 31 L40 18 Q48 9 58 15 L63 23 L60 32 L50 34Z", "r") + P("M51 21 L63 22 L61 31 L53 32Z", "d") + eye(53, 23.4, 9.5, 2.8) + P("M50 18 L44 2 L56 14Z", "g") + P("M44 25 L33 13 L47 18Z", "r");
const canS = P("M22 13 L58 10 L58 17 L24 21Z", "d") + P("M20 12 L30 11 L31 24 L22 25Z", "r") + P("M55 8 L61 8 L61 19 L55 19Z", "r");
function side(i) {
  const s = [16, 4, -16, 4][i], bob = i % 2 ? -1.5 : 0, lift = i % 2;
  return at(0, 0, legS(1), s, 48, 60) + at(0, bob, canS) + at(0, lift ? -2 : 0, legS(0), -s, 48, 60) + at(0, bob, bodyS + headS) + at(0, bob + (i === 1 ? .8 : 0), armS + shoS);
}
const cells = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) cells.push(`<svg x="${i * 96}" y="${r * 96}" width="96" height="96" viewBox="-2 -5 100 100" overflow="hidden">${r < 2 ? front(i, r === 1) : r === 3 ? side(i) : mir(side(i))}</svg>`);
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 384, height: 384 } })).newPage(); await p.setContent(`<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="384" height="384" style="display:block">${defs}${cells.join("")}</svg>`); await p.screenshot({ path: process.argv[2], omitBackground: true }); await b.close(); })();
