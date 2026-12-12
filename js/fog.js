/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  迷霧：仙境雲海版（柔霧紗底層 ＋ 羽化水彩流雲 ＋ 撥霧微光粒子）
  - 第一層「柔霧紗」先鋪出連綿的暖白仙境薄霧，再於玩家與走過軌跡處羽化擦除，消除單顆貼紙感。
  - 第二層「水彩流雲」綁定地理經緯度格點並大幅交疊，拖曳／縮放時緊扣地圖並隨微風輕緩飄動。
  - 第三層「撥霧微光」在腳步撥開雲海的邊緣閃爍細緻淡金光點，營造踏入仙境的氛圍。
*/
const KEY = 'mitu-fog';
const STEP_M = 20, MAX = 4000;
const VISITED_R = 44, ME_R = 76; // 雲海退散半徑（公尺）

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

// 6 款羽化水彩流雲精靈（橫向舒展雲絮＋淡青嵐底影＋暖金晨光雲頂，邊緣柔焦融合）
function makeCloudSprites() {
  const shapes = [
    [[0, 4, 48], [-38, 10, 34], [38, 10, 36], [-18, -10, 32], [20, -8, 30]],
    [[0, 2, 44], [-40, 8, 30], [34, 6, 36], [-12, -12, 30], [24, -10, 28], [-26, -2, 28]],
    [[4, 5, 46], [-32, 8, 36], [40, 12, 30], [-14, -8, 34], [18, -12, 30]],
    [[-4, 4, 46], [-36, 12, 32], [32, 8, 34], [8, -12, 32], [-22, -8, 28]],
    [[0, 6, 50], [-42, 4, 30], [42, 6, 30], [0, -10, 34]],
    [[2, 3, 44], [-28, 10, 34], [30, 10, 34], [-10, -11, 30], [16, -9, 28]],
  ];
  return shapes.map((puffs, idx) => {
    const S = 220;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const g = c.getContext('2d');
    const cx = S / 2, cy = S / 2;

    g.save();
    g.translate(cx, cy);
    g.scale(1.22, 0.78); // 橫向舒展成流動雲海，不再是圓球貼紙

    // 1. 淡青嵐仙境底影（冷暖對比讓雲層有深邃仙氣）
    for (const [dx, dy, r] of puffs) {
      const gr = g.createRadialGradient(dx, dy + 11, r * 0.08, dx, dy + 11, r * 1.42);
      gr.addColorStop(0, 'rgba(176, 194, 190, 0.24)');
      gr.addColorStop(0.55, 'rgba(196, 208, 202, 0.10)');
      gr.addColorStop(1, 'rgba(196, 208, 202, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(dx, dy + 11, r * 1.42, 0, Math.PI * 2); g.fill();
    }
    // 2. 柔焦乳白雲體（大範圍漸層羽化）
    for (const [dx, dy, r] of puffs) {
      const gr = g.createRadialGradient(dx - r * 0.18, dy - r * 0.2, r * 0.05, dx, dy, r * 1.38);
      gr.addColorStop(0, 'rgba(255, 254, 250, 0.78)');
      gr.addColorStop(0.45, 'rgba(247, 243, 233, 0.56)');
      gr.addColorStop(0.8, 'rgba(238, 233, 220, 0.20)');
      gr.addColorStop(1, 'rgba(238, 233, 220, 0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(dx, dy, r * 1.38, 0, Math.PI * 2); g.fill();
    }
    // 3. 晨曦淡金／柔白雲峰高光
    const tint = idx % 2 === 0 ? '255, 251, 236' : '255, 255, 255';
    for (const [dx, dy, r] of puffs) {
      const gr = g.createRadialGradient(dx - r * 0.2, dy - r * 0.28, 1, dx - r * 0.08, dy - r * 0.16, r * 0.9);
      gr.addColorStop(0, `rgba(${tint}, 0.62)`);
      gr.addColorStop(0.6, `rgba(${tint}, 0.20)`);
      gr.addColorStop(1, `rgba(${tint}, 0)`);
      g.fillStyle = gr;
      g.beginPath(); g.arc(dx - r * 0.08, dy - r * 0.16, r * 0.9, 0, Math.PI * 2); g.fill();
    }
    g.restore();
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

  // 低解析度離屏畫布做「連續仙境柔霧紗」（大幅省效能＋天然柔焦）
  const veil = document.createElement('canvas');
  const vctx = veil.getContext('2d');

  let raf = 0, lastAmbient = 0;
  const draw = (now = performance.now()) => {
    raf = 0;
    lastAmbient = now;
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
    const me = getMe?.();

    // 只篩選視窗附近的已探索點
    const nearPts = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p[0] >= b.getWest() - 0.01 && p[0] <= b.getEast() + 0.01 && p[1] >= b.getSouth() - 0.01 && p[1] <= b.getNorth() + 0.01) {
        nearPts.push(p);
      }
    }

    // 1. 連續仙境柔霧紗底層（先鋪滿柔和晨霧，再用羽化圓擦除走過的地方）
    const scale = 6;
    const vw = Math.max(1, Math.ceil(w / scale)), vh = Math.max(1, Math.ceil(h / scale));
    if (veil.width !== vw || veil.height !== vh) { veil.width = vw; veil.height = vh; }
    vctx.globalCompositeOperation = 'source-over';
    vctx.clearRect(0, 0, vw, vh);
    const vg = vctx.createLinearGradient(0, 0, 0, vh);
    vg.addColorStop(0, 'rgba(232, 238, 236, 0.62)');
    vg.addColorStop(0.5, 'rgba(246, 242, 232, 0.54)');
    vg.addColorStop(1, 'rgba(243, 238, 226, 0.46)');
    vctx.fillStyle = vg;
    vctx.fillRect(0, 0, vw, vh);

    vctx.globalCompositeOperation = 'destination-out';
    const punch = (lngLat, radiusM, strength = 1) => {
      const q = map.project(lngLat);
      const px = q.x / scale, py = q.y / scale;
      const pr = Math.max(4, (radiusM / mpp) / scale);
      if (px < -pr || py < -pr || px > vw + pr || py > vh + pr) return;
      const g = vctx.createRadialGradient(px, py, pr * 0.25, px, py, pr);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.6, `rgba(0,0,0,${strength * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      vctx.fillStyle = g;
      vctx.beginPath(); vctx.arc(px, py, pr, 0, Math.PI * 2); vctx.fill();
    };
    if (me) punch(me, ME_R * 1.45, 1);
    for (let k = 0; k < nearPts.length; k++) punch(nearPts[k], VISITED_R * 1.4, 0.96);

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(veil, 0, 0, w, h);
    ctx.restore();

    // 2. 釘在地圖世界座標上的「交疊仙境流雲海」
    const cellDeg = z >= 16.5 ? 0.00042 : z >= 14.5 ? 0.00095 : z >= 12.5 ? 0.0024 : 0.008;
    const pad = cellDeg * 1.8;
    const ix0 = Math.floor((b.getWest() - pad) / cellDeg);
    const ix1 = Math.ceil((b.getEast() + pad) / cellDeg);
    const iy0 = Math.floor((b.getSouth() - pad) / cellDeg);
    const iy1 = Math.ceil((b.getNorth() + pad) / cellDeg);

    const totalCells = (ix1 - ix0 + 1) * (iy1 - iy0 + 1);
    const stride = totalCells > 580 ? Math.ceil(Math.sqrt(totalCells / 460)) : 1;
    const cellMeters = cellDeg * 111320;
    const baseCloudPx = Math.max(84, Math.min(340, (cellMeters * 2.85) / mpp));

    for (let iy = iy0; iy <= iy1; iy += stride) {
      for (let ix = ix0; ix <= ix1; ix += stride) {
        const h1 = hash2(ix, iy);
        const h2 = hash2(ix + 97, iy - 53);
        const h3 = hash2(ix - 31, iy + 131);

        const lng = (ix + 0.1 + h1 * 0.8) * cellDeg;
        const cLat = (iy + 0.1 + h2 * 0.8) * cellDeg;

        let alpha = 0.68 + h3 * 0.24;
        if (me) {
          const dm = meters([lng, cLat], me);
          if (dm < ME_R * 0.72) continue;
          if (dm < ME_R * 1.5) alpha *= (dm - ME_R * 0.72) / (ME_R * 0.78);
        }
        if (alpha > 0.02 && nearPts.length) {
          for (let k = 0; k < nearPts.length; k++) {
            const dp = meters([lng, cLat], nearPts[k]);
            if (dp < VISITED_R * 0.72) { alpha = 0; break; }
            if (dp < VISITED_R * 1.5) {
              alpha = Math.min(alpha, (dp - VISITED_R * 0.72) / (VISITED_R * 0.78));
            }
          }
        }
        if (alpha <= 0.03) continue;

        const q = map.project([lng, cLat]);
        // 微風輕緩流動（幅度細微，保有仙境呼吸感又不偏離地理格點）
        const driftX = Math.sin(now * 0.00045 + h3 * 6.28) * 6;
        const driftY = Math.cos(now * 0.00032 + h1 * 6.28) * 3;
        const sz = baseCloudPx * (0.85 + h3 * 0.55);
        if (q.x + driftX < -sz || q.y + driftY < -sz || q.x + driftX > w + sz || q.y + driftY > h + sz) continue;

        const sp = sprites[Math.floor(h1 * sprites.length) % sprites.length];
        ctx.globalAlpha = Math.min(0.95, alpha);
        ctx.drawImage(sp, q.x + driftX - sz * 0.5, q.y + driftY - sz * 0.5, sz, sz);
      }
    }

    // 3. 撥霧微光粒子（玩家身邊雲海退散的邊緣點綴幾顆淡金色星塵）
    if (me) {
      const mq = map.project(me);
      const ringPx = Math.max(36, (ME_R * 1.05) / mpp);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + now * 0.00018;
        const dist = ringPx * (0.84 + 0.24 * Math.sin(now * 0.0011 + i * 1.9));
        const px = mq.x + Math.cos(ang) * dist;
        const py = mq.y + Math.sin(ang) * dist;
        const twinkle = 0.22 + 0.38 * (0.5 + 0.5 * Math.sin(now * 0.0024 + i * 2.3));
        const r = 3.5 + (i % 3);
        const mg = ctx.createRadialGradient(px, py, 0, px, py, r * 2.2);
        mg.addColorStop(0, `rgba(255, 246, 205, ${twinkle})`);
        mg.addColorStop(0.5, `rgba(217, 160, 74, ${twinkle * 0.45})`);
        mg.addColorStop(1, 'rgba(217, 160, 74, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = mg;
        ctx.beginPath(); ctx.arc(px, py, r * 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  };

  redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  map.on('move', redraw); map.on('resize', redraw); map.on('load', redraw);
  // 輕量仙境微風動畫（約 16 fps，不耗電）
  const ambientTimer = setInterval(() => {
    if (!document.hidden && performance.now() - lastAmbient >= 55) redraw();
  }, 60);
  map.on('remove', () => clearInterval(ambientTimer));
  redraw();
  return redraw;
}
