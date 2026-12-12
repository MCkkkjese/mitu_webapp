/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  迷霧：以 5 階 FBM（Fractal Brownian Motion）無縫體積雲霧貼圖覆蓋未探索區域。
  - 無論放大到街道或縮小到全台灣，都呈現自然連綿的厚實雲霧層（絕不出現怪異圓點或 emoji）。
  - 雲霧貼圖以世界座標錨定在地圖上，拖曳地圖時雲霧跟著地表移動，並帶有極柔和的雙層雲氣流動。
  - 走過的足跡與玩家周圍以柔邊多瓣漸層自然撥開雲霧。
*/
const KEY = 'mitu-fog';
const STEP_M = 20, MAX = 4000;
const VISITED_R = 40, ME_R = 68;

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

// 生成 5 階 FBM 無縫週期性體積雲霧貼圖（256×256 計算後平滑放大至 512×512，效能快又極度柔順）
function makeFbmCloudTile() {
  const N = 256;
  const src = document.createElement('canvas');
  src.width = N; src.height = N;
  const g = src.getContext('2d');
  const img = g.createImageData(N, N);
  const d = img.data;

  const hash = (ix, iy, p) => {
    const x = ((ix % p) + p) % p;
    const y = ((iy % p) + p) % p;
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(p, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  const noise = (u, v, period) => {
    const x = u * period, y = v * period;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = smooth(x - x0), fy = smooth(y - y0);
    const a = hash(x0, y0, period), b = hash(x0 + 1, y0, period);
    const c = hash(x0, y0 + 1, period), e = hash(x0 + 1, y0 + 1, period);
    return (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
  };

  for (let y = 0; y < N; y++) {
    const v = y / N;
    for (let x = 0; x < N; x++) {
      const u = x / N;
      // 5 階分形雜訊（無縫平鋪）
      const f =
        noise(u, v, 4) * 0.44 +
        noise(u, v, 8) * 0.26 +
        noise(u, v, 16) * 0.16 +
        noise(u, v, 32) * 0.09 +
        noise(u, v, 64) * 0.05;
      // 方向性日照高度差：左上受光、右下微帶雲影，做出立體雲浪
      const fLit =
        noise(u - 0.018, v - 0.018, 4) * 0.55 +
        noise(u - 0.018, v - 0.018, 8) * 0.3 +
        noise(u - 0.018, v - 0.018, 16) * 0.15;
      const shade = Math.max(0, Math.min(1, 0.52 + (f - fLit) * 3.1));

      // 雲層色階：暖白雲頂 (#FCFBF6) ↔ 柔霧灰影 (#C8C2B4)
      const r = Math.round(202 + shade * 52);
      const gr = Math.round(197 + shade * 55);
      const b = Math.round(184 + shade * 60);
      // 雲霧密度：讓雲團之間有厚薄層次，但整體維持明確霧化遮蔽
      const density = Math.max(0, Math.min(1, (f - 0.18) * 1.45));
      const a = Math.round((0.58 + density * 0.36) * 255);

      const idx = (y * N + x) * 4;
      d[idx] = r; d[idx + 1] = gr; d[idx + 2] = b; d[idx + 3] = a;
    }
  }
  g.putImageData(img, 0, 0);

  const out = document.createElement('canvas');
  out.width = 512; out.height = 512;
  const og = out.getContext('2d');
  og.imageSmoothingEnabled = true;
  og.drawImage(src, 0, 0, 512, 512);
  return out;
}

export function addFog(map, getMe) {
  const cv = document.createElement('canvas');
  cv.className = 'mitu-fog';
  cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  const host = map.getCanvasContainer();
  host.insertBefore(cv, map.getCanvas().nextSibling);
  const ctx = cv.getContext('2d');
  const cloudTile = makeFbmCloudTile();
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

    // 1. 柔和底霧層（確保任何縮放比例下未探索區都完整霧化，不會破成散點）
    ctx.fillStyle = 'rgba(232, 228, 218, 0.56)';
    ctx.fillRect(0, 0, w, h);

    // 2. 雙層世界座標錨定 FBM 體積雲（拖曳地圖時雲層釘在地表，微幅緩慢飄移）
    if (cloudPat) {
      const origin = map.project([120.2, 23.0]);
      const ox1 = ((origin.x + drift) % 512 + 512) % 512;
      const oy1 = ((origin.y + drift * 0.28) % 512 + 512) % 512;
      ctx.save();
      ctx.translate(ox1 - 512, oy1 - 512);
      ctx.fillStyle = cloudPat;
      ctx.fillRect(0, 0, w + 1024, h + 1024);
      ctx.restore();

      const ox2 = ((origin.x * 0.72 - drift * 0.55) % 512 + 512) % 512;
      const oy2 = ((origin.y * 0.72 + drift * 0.22) % 512 + 512) % 512;
      ctx.save();
      ctx.globalAlpha = 0.52;
      ctx.translate(ox2 - 512, oy2 - 512);
      ctx.fillStyle = cloudPat;
      ctx.fillRect(0, 0, w + 1024, h + 1024);
      ctx.restore();
    }

    // 3. 自然羽化撥雲（以多瓣柔和漸層撥開已探索足跡與玩家周邊，避免死板硬圓洞）
    ctx.globalCompositeOperation = 'destination-out';
    const lat = map.getCenter().lat;
    const mpp = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
    const clearOrganic = (p, m) => {
      const q = map.project(p), r = m / mpp;
      if (q.x < -r * 1.4 || q.y < -r * 1.4 || q.x > w + r * 1.4 || q.y > h + r * 1.4) return;
      // 中心主撥開區＋4 個輕微偏移副瓣，讓雲霧邊緣呈現不規則自然雲緣
      const lobes = [
        [0, 0, 1.0],
        [r * 0.28, -r * 0.18, 0.72],
        [-r * 0.26, r * 0.2, 0.68],
        [r * 0.18, r * 0.26, 0.62],
        [-r * 0.22, -r * 0.24, 0.64],
      ];
      for (const [dx, dy, k] of lobes) {
        const lr = r * k;
        const gr = ctx.createRadialGradient(q.x + dx, q.y + dy, lr * 0.18, q.x + dx, q.y + dy, lr);
        gr.addColorStop(0, 'rgba(0,0,0,1)');
        gr.addColorStop(0.62, 'rgba(0,0,0,0.82)');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(q.x + dx, q.y + dy, lr, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    for (const p of pts) clearOrganic(p, VISITED_R);
    const me = getMe?.();
    if (me) clearOrganic(me, ME_R);
  };

  redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  map.on('move', redraw); map.on('resize', redraw); map.on('load', redraw);
  setInterval(() => {
    if (document.hidden) return;
    drift = (drift + 0.35) % 512;
    redraw();
  }, 160);
  redraw();
  return redraw;
}
