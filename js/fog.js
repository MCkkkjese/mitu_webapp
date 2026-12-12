/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  迷霧：地圖上蓋一層厚實立體的探險雲霧，只有「走過的地方」和「自己附近」會撥雲見日（繪本風迷霧地圖）。
  - 走過的點存在 localStorage 'mitu-fog'（每 20 公尺記一個，最多 4000 個），主頁和遊戲頁共用
  - 霧是一張 canvas，放在地圖上面、標記（小人、地點）下面，地圖移動時重畫並帶微幅飄動雲層質感
  用法：import { addFog, markVisited } from './fog.js';
        addFog(map, () => 目前位置 [lng, lat] 或 null);   markVisited([lng, lat]);
*/
const KEY = 'mitu-fog';
const STEP_M = 20, MAX = 4000;
const VISITED_R = 32, ME_R = 58; // 點亮半徑（公尺）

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

// 產生可無縫平鋪的立體厚雲層貼圖（256×256），讓玩家一眼看出是覆蓋地圖的探險雲霧
function makeCloudTile() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');

  // 固定種子偽隨機，讓雲團自然又有層次
  let seed = 4219;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const drawWrapPuff = (x, y, r, color0, color1) => {
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const px = x + ox, py = y + oy;
        if (px < -r || py < -r || px > S + r || py > S + r) continue;
        const gr = g.createRadialGradient(px - r * 0.18, py - r * 0.22, r * 0.08, px, py, r);
        gr.addColorStop(0, color0);
        gr.addColorStop(0.65, color1);
        gr.addColorStop(1, 'rgba(235,230,216,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(px, py, r, 0, Math.PI * 2);
        g.fill();
      }
    }
  };

  // 底層陰影雲腹（增加厚重層次感）
  for (let i = 0; i < 18; i++) {
    drawWrapPuff(rand() * S, rand() * S, 36 + rand() * 34, 'rgba(182,174,154,0.34)', 'rgba(198,190,172,0.16)');
  }
  // 中層棉絮霧氣
  for (let i = 0; i < 24; i++) {
    drawWrapPuff(rand() * S, rand() * S, 28 + rand() * 30, 'rgba(246,243,234,0.58)', 'rgba(232,226,211,0.24)');
  }
  // 頂層亮白雲頂（一眼看出厚實雲層）
  for (let i = 0; i < 16; i++) {
    drawWrapPuff(rand() * S, rand() * S, 20 + rand() * 22, 'rgba(255,253,247,0.72)', 'rgba(248,244,234,0.2)');
  }
  return c;
}

export function addFog(map, getMe) {
  const cv = document.createElement('canvas');
  cv.className = 'mitu-fog';
  cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  const host = map.getCanvasContainer();
  host.insertBefore(cv, map.getCanvas().nextSibling);
  const ctx = cv.getContext('2d');
  const cloudTile = makeCloudTile();
  const cloudPat = ctx.createPattern(cloudTile, 'repeat');

  let raf = 0;
  let drift = 0;
  const draw = () => {
    raf = 0;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const mc = map.getCanvas();
    const w = mc.clientWidth, h = mc.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    // 1. 厚實底層迷霧
    ctx.fillStyle = 'rgba(222,216,200,0.84)';
    ctx.fillRect(0, 0, w, h);

    // 2. 雙層立體雲團平鋪（隨地圖座標錨定＋微幅飄動，讓雲層感非常明確）
    if (cloudPat) {
      const origin = map.project([120.2, 23.0]);
      const ox1 = ((origin.x + drift) % 256 + 256) % 256;
      const oy1 = ((origin.y + drift * 0.35) % 256 + 256) % 256;
      ctx.save();
      ctx.translate(ox1 - 256, oy1 - 256);
      ctx.fillStyle = cloudPat;
      ctx.fillRect(0, 0, w + 512, h + 512);
      ctx.restore();

      const ox2 = ((origin.x * 1.15 - drift * 0.6) % 256 + 256) % 256;
      const oy2 = ((origin.y * 1.15 + drift * 0.25) % 256 + 256) % 256;
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.translate(ox2 - 256, oy2 - 256);
      ctx.fillStyle = cloudPat;
      ctx.fillRect(0, 0, w + 512, h + 512);
      ctx.restore();
    }

    // 3. 撥開雲霧（探索過的點與目前位置）
    ctx.globalCompositeOperation = 'destination-out';
    const lat = map.getCenter().lat;
    const mpp = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
    const hole = (p, m) => {
      const q = map.project(p), r = m / mpp;
      if (q.x < -r || q.y < -r || q.x > w + r || q.y > h + r) return;
      const g = ctx.createRadialGradient(q.x, q.y, r * 0.32, q.x, q.y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.72, 'rgba(0,0,0,0.88)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
    };
    for (const p of pts) hole(p, VISITED_R);
    const me = getMe?.();
    if (me) hole(me, ME_R);

    // 4. 在玩家周圍雲霧邊緣畫一圈柔和光暈，強化「撥開迷霧」的視覺提示
    if (me) {
      const q = map.project(me), r = ME_R / mpp;
      if (q.x > -r && q.y > -r && q.x < w + r && q.y < h + r) {
        ctx.globalCompositeOperation = 'source-over';
        const ring = ctx.createRadialGradient(q.x, q.y, r * 0.72, q.x, q.y, r * 1.12);
        ring.addColorStop(0, 'rgba(255,253,245,0)');
        ring.addColorStop(0.55, 'rgba(255,253,245,0.42)');
        ring.addColorStop(1, 'rgba(255,253,245,0)');
        ctx.fillStyle = ring;
        ctx.beginPath(); ctx.arc(q.x, q.y, r * 1.12, 0, Math.PI * 2); ctx.fill();
      }
    }
  };
  redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  map.on('move', redraw); map.on('resize', redraw); map.on('load', redraw);
  // 雲霧緩慢飄動（低頻 180ms 更新一次，省電又有生命力）
  setInterval(() => {
    if (document.hidden) return;
    drift = (drift + 0.45) % 256;
    redraw();
  }, 180);
  redraw();
  return redraw;
}
