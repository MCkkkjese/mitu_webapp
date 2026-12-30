/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  迷霧：仙境雲海版（柔霧紗底層 ＋ 羽化水彩流雲）
  - 第一層「柔霧紗」先鋪出連綿的暖白仙境薄霧，再於玩家與走過軌跡處羽化擦除，消除單顆貼紙感。
  - 第二層「水彩流雲」綁定地理經緯度格點並大幅交疊，拖曳／縮放時緊扣地圖並隨微風輕緩飄動。
  - 剛打開、放得很近時沒有霧；縮小地圖後霧才出現（CLEAR、FULL），霧裡的鳥群在 js/birds.js
*/
import { viewOf } from './look.js';
const KEY = 'mitu-fog';
const STEP_M = 20, MAX = 4000;
const VISITED_R = 44, ME_R = 76; // 雲海退散半徑（公尺）
// 一打開（很近）沒有霧；縮小到 CLEAR 以下霧慢慢出現，到 FULL 整片都是
const CLEAR = 16.9, FULL = 16;
/* ★ 迷霧總開關（2026-12-29 先關掉過，當天決定加回來）
   要關掉：把下面的 true 改成 false。霧裡的小鳥（js/birds.js）和「迷霧覆蓋中」的提示會一起消失
   只想看一次效果：網址加 ?fog=1（index.html?fog=1），同一次開啟都有效；?fog=0 關掉
   關著的時候，走過的地方照樣會記錄（markVisited），開回來時已經走過的路仍然是散開的 */
const FOG_ON = true;
export const fogEnabled = (() => {
  try { const v = new URLSearchParams(location.search).get('fog'); if (v !== null) sessionStorage.setItem('mitu-fog-try', v); const t = sessionStorage.getItem('mitu-fog-try'); return t === null ? FOG_ON : t === '1'; } catch (e) { return FOG_ON; }
})();
// AI 推薦時霧整片散開，選中的地方才看得到；結束後再慢慢聚回來
let hush = 0, hushFrom = 0, hushAt = -1e9;
const hushNow = () => hushFrom + (hush - hushFrom) * Math.min(1, (performance.now() - hushAt) / 900);
export function setFogHush(on) { const now = hushNow(); if (hush === +on) return; hushFrom = now; hush = +on; hushAt = performance.now(); redraw?.(); }
export const fogLevel = (map) => {
  if (!fogEnabled) return 0;
  const clear = 1 - hushNow();
  if (clear <= 0) return 0;
  const t = Math.max(0, Math.min(1, (CLEAR - map.getZoom()) / (CLEAR - FULL))); return t * t * (3 - 2 * t) * clear;
};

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

// 柔邊圓形（擦掉霧用），先畫好一張重複使用，不用每一格都重建漸層
function makeHole() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 8, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,1)');
  gr.addColorStop(0.6, 'rgba(0,0,0,.55)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return c;
}
/*
  效能重點（2026-12-27）：
  - 霧本來就是柔焦的，畫布只用螢幕的一半解析度（RES），再由瀏覽器放大，像素量是以前的 1/16
  - 每朵雲的位置和濃度算一次就記住（cells），只有走動或點亮新地方才重算
  - 跟著地圖的 render 事件在「同一格」畫，拖曳時霧不會慢半拍
  - 沒有動作時只用很慢的速度飄；切到其他分頁或 App 在背景時完全停止
*/
const RES = 0.5;
const AMBIENT_MS = 125;

export function addFog(map, getMe, getPeeks) {
  const cv = document.createElement('canvas');
  cv.className = 'mitu-fog';
  cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  const host = map.getCanvasContainer();
  host.insertBefore(cv, map.getCanvas().nextSibling);
  const ctx = cv.getContext('2d');
  const sprites = makeCloudSprites();
  const hole = makeHole();

  let w = 0, h = 0, lastDraw = 0, thick = false;
  function fit() {
    const mc = map.getCanvas();
    w = mc.clientWidth; h = mc.clientHeight;
    const cw = Math.round(w * RES), ch = Math.round(h * RES);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
  }
  fit();

  // 每個格點的雲：位置、大小、濃度（離走過的地方越近越淡）
  let cells = new Map(), cellsFor = '';
  function cellAt(ix, iy, cellDeg, me, near) {
    const id = ix * 4194304 + iy;
    let c = cells.get(id);
    if (c) return c;
    const h1 = hash2(ix, iy), h2 = hash2(ix + 97, iy - 53), h3 = hash2(ix - 31, iy + 131);
    const p = [(ix + 0.1 + h1 * 0.8) * cellDeg, (iy + 0.1 + h2 * 0.8) * cellDeg];
    let a = 0.68 + h3 * 0.24;
    if (me) {
      const dm = meters(p, me);
      if (dm < ME_R * 0.72) a = 0;
      else if (dm < ME_R * 1.5) a *= (dm - ME_R * 0.72) / (ME_R * 0.78);
    }
    for (let k = 0; a > 0.02 && k < near.length; k++) {
      const dp = meters(p, near[k]);
      if (dp < VISITED_R * 0.72) a = 0;
      else if (dp < VISITED_R * 1.5) a = Math.min(a, (dp - VISITED_R * 0.72) / (VISITED_R * 0.78));
    }
    c = { p, a: Math.min(0.95, a), h1, h3, sp: sprites[Math.floor(h1 * sprites.length) % sprites.length] };
    cells.set(id, c);
    return c;
  }

  const draw = (now = performance.now()) => {
    if (!w || !h) return;
    lastDraw = now;
    const lv = fogLevel(map);
    if (lv > 0.5 !== thick) { thick = lv > 0.5; document.body.classList.toggle('fog-on', thick); dispatchEvent(new Event('mitu-fog')); } // 主頁的提示（GameScreen.jsx）
    cv.style.opacity = lv;
    if (!lv) return; // 放大時沒有霧，不用畫
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    const z = map.getZoom(), b = map.getBounds(), v = viewOf(map), low = v.t, mpp = v.mpp;
    let west = b.getWest(), east = b.getEast(), south = b.getSouth(), north = b.getNorth();
    if (low > 0) { // 視角壓低時看得到地平線：只畫附近的雲，遠方交給地平線的霧
      const r = (v.d * mpp * 5) / 111320, [cx, cy] = v.center;
      west = cx - r * 1.1; east = cx + r * 1.1; south = cy - r; north = cy + r; // 壓低時 getBounds() 不準，自己算
    }
    // 遠近倍率：平常的斜角維持原本的畫法，越壓低越照真實遠近
    const near1 = (p) => { if (!low) return 1; const s = v.scale(p); return s && 1 + (Math.min(s, 3) - 1) * low; };
    const flat = 1 - low * (1 - Math.max(0.3, v.cos)); // 地上的圓看起來變扁
    const me = getMe?.();
    const near = pts.filter((p) => p[0] >= west - 0.01 && p[0] <= east + 0.01 && p[1] >= south - 0.01 && p[1] <= north + 0.01);

    // 1. 連續柔霧紗底層，再用柔邊圓擦掉走過的地方
    const vg = ctx.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0, 'rgba(232, 238, 236, 0.62)');
    vg.addColorStop(0.5, 'rgba(246, 242, 232, 0.54)');
    vg.addColorStop(1, 'rgba(243, 238, 226, 0.46)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    const punch = (p, radiusM, strength) => {
      const s = near1(p);
      if (!s) return; // 在鏡頭後面
      const q = map.project(p), r = Math.max(24, (radiusM / mpp) * s), ry = r * flat;
      if (q.x < -r || q.y < -r || q.x > w + r || q.y > h + r) return;
      ctx.globalAlpha = strength;
      ctx.drawImage(hole, q.x - r, q.y - ry, r * 2, ry * 2);
    };
    if (me) punch(me, ME_R * 1.45, 1);
    for (const p of near) punch(p, VISITED_R * 1.4, 0.96);
    ctx.globalCompositeOperation = 'source-over';

    // 2. 釘在地圖上的流雲
    const cellDeg = z >= 16.5 ? 0.00042 : z >= 14.5 ? 0.00095 : z >= 12.5 ? 0.0024 : 0.008;
    const pad = cellDeg * 1.8;
    const ix0 = Math.floor((west - pad) / cellDeg), ix1 = Math.ceil((east + pad) / cellDeg);
    const iy0 = Math.floor((south - pad) / cellDeg), iy1 = Math.ceil((north + pad) / cellDeg);
    const total = (ix1 - ix0 + 1) * (iy1 - iy0 + 1);
    const stride = total > 580 + low * 500 ? Math.ceil(Math.sqrt(total / 460)) : 1;
    const baseCloudPx = Math.max(84, Math.min(340 * (1 + low * 2.4), (cellDeg * 111320 * 2.85) / mpp)) // 壓低時會靠近，雲跟著變大才接得起來;
    // 走動約 3 公尺、點亮新地方或換縮放層級才重算濃度
    const key = `${cellDeg}|${pts.length}|${pts[pts.length - 1] || ''}|${me ? `${Math.round(me[0] * 33000)},${Math.round(me[1] * 33000)}` : ''}`;
    if (key !== cellsFor || cells.size > 6000) { cells = new Map(); cellsFor = key; }

    // 抽稀時格點對齊倍數，地圖移動時同一朵雲才不會忽隱忽現
    for (let iy = Math.ceil(iy0 / stride) * stride; iy <= iy1; iy += stride) {
      for (let ix = Math.ceil(ix0 / stride) * stride; ix <= ix1; ix += stride) {
        const c = cellAt(ix, iy, cellDeg, me, near);
        if (c.a <= 0.03) continue;
        const s = near1(c.p);
        if (!s) continue;
        const q = map.project(c.p);
        const sz = Math.min(1300, baseCloudPx * (0.85 + c.h3 * 0.55) * s);
        const x = q.x + Math.sin(now * 0.00045 + c.h3 * 6.28) * 6 - sz / 2;
        const y = q.y + Math.cos(now * 0.00032 + c.h1 * 6.28) * 3 - sz / 2;
        if (x < -sz || y < -sz || x > w || y > h) continue;
        ctx.globalAlpha = c.a;
        ctx.drawImage(c.sp, x, y, sz, sz);
      }
    }

    // 地平線的霧：把遠方收進雲海，天空留乾淨
    if (low > 0) {
      const y = v.horizon, sky = Math.max(1, y);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = 0.95 * low;
      const cut = ctx.createLinearGradient(0, 0, 0, sky);
      cut.addColorStop(0, 'rgba(0,0,0,1)'); cut.addColorStop(0.6, 'rgba(0,0,0,.7)'); cut.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cut; ctx.fillRect(0, 0, w, sky);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = low;
      const band = ctx.createLinearGradient(0, y - h * 0.09, 0, y + h * 0.17);
      band.addColorStop(0, 'rgba(250,247,238,0)'); band.addColorStop(0.36, 'rgba(250,247,238,.95)'); band.addColorStop(1, 'rgba(250,247,238,0)');
      ctx.fillStyle = band; ctx.fillRect(0, y - h * 0.09, w, h * 0.26);
    }
    // 4. 立體地圖的地標從霧裡露出來：吸引玩家走過去
    const tilt = Math.sin((map.getPitch() * Math.PI) / 180);
    ctx.globalCompositeOperation = 'destination-out';
    for (const o of getPeeks?.() || []) {
      const s = near1(o.p);
      if (!s) continue;
      const q = map.project(o.p), up = (o.tall / mpp) * tilt * s, rx = Math.max(26, (o.half / mpp) * 1.5 * s), ry = Math.max(26, up * 0.72 + rx * 0.35);
      ctx.globalAlpha = 0.88;
      ctx.drawImage(hole, q.x - rx, q.y - up / 2 - ry, rx * 2, ry * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  };

  const away = () => document.hidden || document.body.matches('.tab-away, .page-open, .role-cover');
  let raf = 0;
  redraw = () => { if (!raf) raf = requestAnimationFrame((t) => { raf = 0; if (!away()) draw(t); }); };
  map.on('render', () => { if (!away()) draw(); });
  map.on('resize', () => { fit(); redraw(); });
  const ambientTimer = setInterval(() => {
    if (fogEnabled && !away() && performance.now() - lastDraw >= AMBIENT_MS - 10) redraw();
  }, AMBIENT_MS);
  map.on('remove', () => clearInterval(ambientTimer));
  redraw();
  return redraw;
}
