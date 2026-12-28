/* 跨年表演舞台：登記成活動場景（battle/data/scenes.js 的格式），圖在 scenes/map/、格子在 scenes/data/。只有這一頁用，所以不寫進 SCENES 的清單，活動場景的選單就不會列出來 */
import { loadScene, SCENES } from "../battle/data/scenes.js";
export const MAP = "ox_stage", MAP4 = "ox_stage4";      // 是非題、四選一的地板
for (const m of [MAP, MAP4]) SCENES[m] ||= { n: "跨年表演舞台", size: "L", w: 1392, h: 720, spawn: [696, 480, 260] };
export const loadStage = () => Promise.all([loadScene(MAP), loadScene(MAP4)]);
