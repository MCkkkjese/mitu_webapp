/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  迷霧：以「釘在地圖世界座標上的大量立體雲朵」覆蓋未探索區域（不鋪整片死板底色、也不在中間硬挖圓洞）。
  - 每朵雲都綁定固定的地理經緯度格點，拖曳／縮放地圖時雲朵會緊緊釘在地圖上一起移動。
  - 走過的地方與玩家目前位置周圍的雲朵會依距離自然消散撥開，呈現真實的雲霧探索感。
*/
const KEY = 'mitu-fog';
const STEP_M = 20, MAX = 4000;
const VISITED_R = 42, ME_R = 72; // 雲朵退散半徑（公尺）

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

// 預先繪製 3 款不同造型的立體棉花雲精靈圖（含底部雲影與亮白蓬鬆雲頂）
function makeCloudSprites() {
  const shapes = [
    [[0, 4, 34], [-28, 10, 24], [28, 10, 25], [-14, -10, 24], [15, -8, 22]],
    [[0, 2, 30], [-30, 8, 22], [26, 6, 26], [-8, -12, 22], [18, -10, 20], [-20, -2, 20]],
    [[4, 5, 32], [-24, 8, 26], [30, 12, 22], [-10, -8, 26], [14, -12, 22]],
  ];
  return shapes.map((puffs) => {
    const S = 148;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const g = c.getContext('2d');
    const cx = S / 2, cy = S / 2;

    // 1. 底部柔和雲影（增加立體厚重感）
    for (const [dx, dy, r] of puffs) {
      const gr = g.createRadialGradient(cx + dx, cy + dy + 9, r * 0.1, cx + dx, cy + dy + 9, r * 1.15);
      gr.addColorStop(0, 'rgba(155, 149, 134, 0.32)');
      gr.addColorStop(1, 'rgba(155, 149, 134, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(cx + dx, cy + dy + 9, r * 1.15, 0, Math.PI * 2); g.fill();
    }
    // 2. 暖米霧氣雲體
    for (const [dx, dy, r] of puffs) {
      const gr = g.createRadialGradient(cx + dx - r * 0.2, cy + dy - r * 0.25, r * 0.08, cx + dx, cy + dy, r * 1.05);
      gr.addColorStop(0, 'rgba(255, 254, 250, 0.96)');
      gr.addColorStop(0.65, 'rgba(242, 238, 226, 0.88)');
      gr.addColorStop(1, 'rgba(230, 224, 210, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(cx + dx, cy + dy, r * 1.05, 0, Math.PI * 2); g.fill();
    }
    // 3. 頂部立體亮白雲峰
    for (const [dx, dy, r] of puffs) {
      const gr = g.createRadialGradient(cx + dx - r * 0.22, cy + dy - r * 0.3, 1, cx + dx - r * 0.1, cy + dy - r * 0.18, r * 0.72);
      gr.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
      gr.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(cx + dx - r * 0.1, cy + dy - r * 0.18, r * 0.72, 0, Math.PI * 2); g.fill();
    }
    return c;
  });
}

// 固定雜湊（確保每個地理格點的雲永遠釘在同一個位置）
function hash2(ix, iy) {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function addFog(map, getMe) {
  const cv = document.createElement('canvas');
  cv.className = 'mitu-fog';
  cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  const host = map.getCanvasContainer();
  host.insertBefore(cv, map.getCanvas().nextSibling);
  const ctx = cv.getContext('2d');
  const sprites = makeCloudSprites();

  let raf = 0;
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
    ctx.clearRect(0, 0, w, h);

    const z = map.getZoom();
    const b = map.getBounds();
    const lat = map.getCenter().lat;
    const mpp = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** z);

    // 依縮放層級選擇世界雲格大小（釘在地圖經緯度上，越遠雲格越大避免效能問題）
    const cellDeg = z >= 16.5 ? 0.00042 : z >= 14.5 ? 0.00095 : z >= 12.5 ? 0.0024 : 0.008;
    const pad = cellDeg * 1.5;
    const ix0 = Math.floor((b.getWest() - pad) / cellDeg);
    const ix1 = Math.ceil((b.getEast() + pad) / cellDeg);
    const iy0 = Math.floor((b.getSouth() - pad) / cellDeg);
    const iy1 = Math.ceil((b.getNorth() + pad) / cellDeg);

    // 防護：極低縮放不超過 650 朵雲
    const totalCells = (ix1 - ix0 + 1) * (iy1 - iy0 + 1);
    const stride = totalCells > 650 ? Math.ceil(Math.sqrt(totalCells / 520)) : 1;

    const me = getMe?.();
    const cellMeters = cellDeg * 111320;
    const baseCloudPx = Math.max(52, Math.min(230, (cellMeters * 1.75) / mpp));

    // 只篩選視窗附近的已探索點，加速距離判定
    const nearPts = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p[0] >= b.getWest() - 0.01 && p[0] <= b.getEast() + 0.01 && p[1] >= b.getSouth() - 0.01 && p[1] <= b.getNorth() + 0.01) {
        nearPts.push(p);
      }
    }

    for (let iy = iy0; iy <= iy1; iy += stride) {
      for (let ix = ix0; ix <= ix1; ix += stride) {
        const h1 = hash2(ix, iy);
        const h2 = hash2(ix + 97, iy - 53);
        const h3 = hash2(ix - 31, iy + 131);

        // 每個格點放置 1～2 朵釘死在地理座標的雲朵
        const lng = (ix + 0.15 + h1 * 0.7) * cellDeg;
        const cLat = (iy + 0.15 + h2 * 0.7) * cellDeg;

        // 依與玩家／已走過點的實際距離自然淡出雲朵（不是硬切圓洞！）
        let alpha = 0.82 + h3 * 0.18;
        if (me) {
          const dm = meters([lng, cLat], me);
          if (dm < ME_R * 0.72) continue;
          if (dm < ME_R * 1.38) {
            alpha *= (dm - ME_R * 0.72) / (ME_R * 0.66);
          }
        }
        if (alpha > 0.02 && nearPts.length) {
          for (let k = 0; k < nearPts.length; k++) {
            const dp = meters([lng, cLat], nearPts[k]);
            if (dp < VISITED_R * 0.7) { alpha = 0; break; }
            if (dp < VISITED_R * 1.45) {
              alpha = Math.min(alpha, (dp - VISITED_R * 0.7) / (VISITED_R * 0.75));
            }
          }
        }
        if (alpha <= 0.03) continue;

        const q = map.project([lng, cLat]);
        const sz = baseCloudPx * (0.78 + h3 * 0.56);
        if (q.x < -sz || q.y < -sz || q.x > w + sz || q.y > h + sz) continue;

        const sp = sprites[Math.floor(h1 * sprites.length) % sprites.length];
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(sp, q.x - sz * 0.5, q.y - sz * 0.5, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
  };

  redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  map.on('move', redraw); map.on('resize', redraw); map.on('load', redraw);
  redraw();
  return redraw;
}
