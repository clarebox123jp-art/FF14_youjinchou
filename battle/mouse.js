/* 滑鼠：左鍵攻擊、右鍵防禦（和小英雄迷宮相同）。幻想副本挑戰和練功場共用。
   兩鍵一起按時，瀏覽器只會在第一下送 pointerdown，後面的都是 pointermove，所以每次都看 e.buttons */
export function bindMouse(cv, input, press) {
  let was = 0;
  const set = (now) => { const d = was ^ now; was = now; if (d & 2) input.guard = now & 2 ? 1 : 0; if (d & 1) { input.atk = now & 1; if (now & 1) press("atk"); } };
  const sync = (e) => { if (e.pointerType === "mouse" && was) set(e.buttons & 3); };
  cv.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") set(e.buttons & 3); });
  addEventListener("pointermove", sync); addEventListener("pointerup", sync); addEventListener("pointercancel", sync);
}
