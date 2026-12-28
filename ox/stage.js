/* 跨年表演舞台：登記成活動場景（battle/data/scenes.js 的格式），圖在 scenes/map/、格子在 scenes/data/。只有這一頁用，所以不寫進 SCENES 的清單，活動場景的選單就不會列出來 */
import { loadScene, SCENES } from "../battle/data/scenes.js";
export const MAP = "ox_stage";
SCENES[MAP] ||= { n: "跨年表演舞台", size: "L", w: 1392, h: 720, spawn: [696, 480, 260] };
export const loadStage = () => loadScene(MAP);
