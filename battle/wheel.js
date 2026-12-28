/* 滾輪拉近拉遠：副本挑戰、練功場、跨年問答舞台、活動場景共用。
   k 是在原本視野上再放大幾倍，1 是原本的視野，也是最遠；最近 MAX 倍。只改自己的畫面，不影響連線和判定。
   ‧ bindWheel(元素)：在這個元素上滾滾輪就縮放。滑鼠底下是可以捲動的清單時照常捲清單；Ctrl＋滾輪留給瀏覽器
   ‧ 畫面每一格叫一次 zoom.step(秒)，拿到這一格的倍數，會平滑接近滾輪要的倍數 */
const MAX = 3;
export const zoom = {
  k: 1, want: 1,
  step(dt) { const d = this.want - this.k; return (this.k = Math.abs(d) < .002 ? this.want : this.k + d * (1 - Math.exp(-12 * dt))); },
  reset() { this.k = this.want = 1; },
};
const rolls = (n, end) => { for (; n && n !== end; n = n.parentElement) { if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return true; if (n.tagName === "DIALOG" || n.tagName === "SELECT") return true; } return false; };
export function bindWheel(box) {
  box.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey || e.defaultPrevented || rolls(e.target, box)) return; e.preventDefault();
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1); zoom.want = Math.max(1, Math.min(MAX, zoom.want * Math.exp(-Math.max(-240, Math.min(240, d)) * .0016))); if (zoom.want < 1.03) zoom.want = 1;
  }, { passive: false });
}
