/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  迷霧：地圖上蓋一層霧，只有「走過的地方」和「自己附近」是清楚的（照繪本風原型 01 首頁迷霧地圖）。
  - 走過的點存在 localStorage 'mitu-fog'（每 20 公尺記一個，最多 4000 個），主頁和遊戲頁共用
  - 霧是一張 canvas，放在地圖上面、標記（小人、地點）下面，地圖移動時重畫
  用法：import { addFog, markVisited } from './fog.js';
        addFog(map, () => 目前位置 [lng, lat] 或 null);   markVisited([lng, lat]);
*/
const KEY = 'mitu-fog';
const STEP_M = 20, MAX = 4000;
const VISITED_R = 30, ME_R = 55; // 點亮半徑（公尺）

let pts = (() => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } })();
let saveTimer, redraw = null;

function meters([a, b], [c, d]) {
  const r = Math.PI / 180, x = (c - a) * r * Math.cos(((b + d) / 2) * r), y = (d - b) * r;
  return Math.hypot(x, y) * 6371000;
}

export function markVisited(p) {
  const last = pts[pts.length - 1];
  if (last && meters(last, p) < STEP_M) { redraw?.(); return; }
  pts.push([+p[0].toFixed(5), +p[1].toFixed(5)]);
  if (pts.length > MAX) pts = pts.slice(-MAX);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(pts)), 800);
  redraw?.();
}

export function visitedCount() { return pts.length; }

export function addFog(map, getMe) {
  const cv = document.createElement('canvas');
  cv.className = 'mitu-fog';
  cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  const host = map.getCanvasContainer();
  host.insertBefore(cv, map.getCanvas().nextSibling);
  const ctx = cv.getContext('2d');
  let raf = 0;
  const draw = () => {
    raf = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const mc = map.getCanvas();
    const w = mc.clientWidth, h = mc.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(214,204,182,0.72)'; // 何彥緻分支：米色系的霧（配合原本的謎途配色）
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    const lat = map.getCenter().lat;
    const mpp = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
    const hole = (p, m) => {
      const q = map.project(p), r = m / mpp;
      if (q.x < -r || q.y < -r || q.x > w + r || q.y > h + r) return;
      const g = ctx.createRadialGradient(q.x, q.y, r * 0.35, q.x, q.y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
    };
    for (const p of pts) hole(p, VISITED_R);
    const me = getMe?.();
    if (me) hole(me, ME_R);
  };
  redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  map.on('move', redraw); map.on('resize', redraw); map.on('load', redraw);
  redraw();
  return redraw;
}
