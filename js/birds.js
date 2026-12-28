/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 迷霧裡的鳥群：麻雀和鴿子混著飛，整片霧裡都有；霧散掉（放大地圖）就看不到
  - 畫在迷霧上面自己的一張畫布，每一格都更新，不跟著迷霧每秒 8 張的節奏，所以不會一頓一頓
  - 鳥的位置和大小都跟著地圖：地圖縮小，鳥也變小；整張地圖到處都有
  - 翅膀的每個姿勢先畫好存起來，飛的時候只貼圖；切到其他分頁、霧沒出現時完全停止
*/
import { viewOf } from './look.js';
const KINDS = [
  { body: '#A9774A', back: '#6E4A2E', wing: '#7E5535', belly: '#F0E2C8', beak: '#4A3A2C', size: 34, flap: 5.2, speed: 62, n: 9 },            // 麻雀
  { body: '#93A2AC', back: '#6F7E89', wing: '#A9B6BE', belly: '#C9D1D4', beak: '#D98B6A', size: 46, flap: 2.4, speed: 48, n: 6, ring: true }, // 鴿子
];
const POSES = 8, PX = 128;
// 側面的鳥，頭朝右；up：翅膀 1 往上、-1 往下
function draw(k, up) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = PX; g.scale(PX / 64, PX / 64);
  const p = (d, f, o = 1) => { g.globalAlpha = o; g.fillStyle = f; g.fill(new Path2D(d)); }, y = 30 - up * 21, tip = 22 - Math.abs(up) * 4;
  const wing = (f, dx, o) => p(`M${37 + dx} 31C${33 + dx} ${31 - up * 12} ${28 + dx} ${y + 2} ${tip + dx} ${y}C${22 + dx} ${y + up * 7 + 4} ${22 + dx} ${33 - up * 2} ${29 + dx} 35Z`, f, o);
  wing(k.back, 5, 0.85);
  p('M18 33 5 29l2 5-3 4 14 0Z', k.back); p('M15 34c4-7 15-10 26-8 3-5 12-5 14 1 1 4-2 7-5 9-7 6-25 8-35-2Z', k.body); p('M20 37c8 5 22 4 29-1-2 7-20 10-29 1Z', k.belly);
  if (k.ring) p('M41 27c1 4 1 7-1 11l5-2c2-3 2-6 1-9Z', '#6E9A8C', 0.8); else { p('M44 22c4-1 8 0 10 3-3 1-8 0-11-1Z', k.back); g.beginPath(); g.arc(47.5, 30, 1.8, 0, 7); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = '#23302A'; g.beginPath(); g.arc(50.5, 26.5, 1.7, 0, 7); g.fill();
  p('m55 27 6 1.5-6 2Z', k.beak); wing(k.wing, 0, 1);
  return c;
}

// level()：迷霧現在多濃 0～1
// 鳥住在地圖上：位置是經緯度、大小照地圖縮放，地圖縮小鳥就跟著變小，轉方向、壓低時也一起動
const TILE = 330;              // 公尺：一格地圖養一群鳥（KINDS 的 n 加起來那麼多），往四面八方重複
const Z0 = 17, MIN = 0.24;     // 縮放 17 時是原本大小；最小縮到約四分之一，再小就看不見了
const CAP = 50, CLEAR_M = 70;  // 附近一整圈地面養幾隻，畫面上看得到的大約 5～10 隻；主角身邊幾公尺內不要有鳥（太多會讓地圖很亂）：縮得很遠時只畫一部分
export function addBirds(map, level, getMe = () => null) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), box = map.getCanvasContainer(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cv.className = 'mitu-birds'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  box.querySelector('.mitu-fog')?.after(cv);
  const rnd = (a, b) => a + Math.random() * (b - a), dpr = Math.min(devicePixelRatio || 1, 2), M_LAT = 111320;
  let w = 0, h = 0, art = null, raf = 0, last = 0, shown = 0, time = Math.random() * 500;
  const fit = () => { const c = map.getCanvas(); w = c.clientWidth; h = c.clientHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = `${w}px`; cv.style.height = `${h}px`; };
  // 一格裡的鳥：三五隻一群、同一個方向，麻雀和鴿子混著；平均分在 6×6 小格裡
  const flock = [];
  {
    const bag = KINDS.flatMap((k, i) => Array(k.n).fill(i)).sort(() => Math.random() - 0.5);
    for (let c = 0; bag.length; c++) {
      const n = Math.min(bag.length, 2 + Math.floor(Math.random() * 3)), cell = (c * 13) % 36, x = ((cell % 6) + Math.random()) / 6 * TILE, y = (Math.floor(cell / 6) + Math.random()) / 6 * TILE, a = (Math.random() < 0.5 ? 0 : Math.PI) + rnd(-0.6, 0.6), far = rnd(0.7, 1.15);
      for (let i = 0; i < n; i++) { const kind = bag.pop(), k = KINDS[kind]; flock.push({ kind, x: x - Math.cos(a) * i * rnd(10, 19) + rnd(-7, 7), y: y - Math.sin(a) * i * rnd(10, 19) + rnd(-12, 12), a, far: far * rnd(0.9, 1.1), v: k.speed * 0.42 * rnd(0.95, 1.05), f: k.flap * rnd(0.85, 1.15), sway: rnd(0, 6.28), p: rnd(0, 9), r: Math.random() }); }
    }
    flock.sort((a, b) => a.r - b.r);
  }
  const N = flock.length, hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }, mod = (v, n) => ((v % n) + n) % n;
  const off = () => level() < 0.05 || document.hidden || document.body.matches('.tab-away, .lobby-open, .page-open');
  function frame(now) {
    raf = 0;
    shown += ((off() ? 0 : level()) - shown) * 0.12;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    if (off() && shown < 0.02) { shown = 0; return; }
    time += Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const c = map.getCenter(), z = map.getZoom(), mLng = M_LAT * Math.cos((c.lat * Math.PI) / 180), mpp = (156543.03 / 2) * Math.cos((c.lat * Math.PI) / 180) / 2 ** z;
    const scale = Math.max(MIN, Math.min(1.7, 2 ** (z - Z0))), low = map.getPitch() > 55, reach = Math.hypot(w, h) * mpp * 0.62, view = low ? viewOf(map) : null, me = getMe(), X = c.lng * mLng, Y = c.lat * M_LAT;
    // 縮遠時畫面裝得下很多格：只留一部分，每一格平均留幾隻，留下的還是原本那幾隻（位置不會跳）
    const want = Math.min(1, CAP / Math.max(1, (2 * reach / TILE) ** 2 * N)), tiles = (2 * reach / TILE) ** 2, step = tiles > 3000 ? 2 ** Math.ceil(Math.log2(tiles / 3000) / 2) : 1;
    for (let i = Math.ceil((X - reach) / TILE / step - 1) * step; i * TILE <= X + reach; i += step) for (let j = Math.ceil((Y - reach) / TILE / step - 1) * step; j * TILE <= Y + reach; j += step) {
      const m = Math.min(N, want * N * step * step + hash(i + 0.5, j) - 0.5), h0 = hash(i, j) * TILE, h1 = hash(j, i) * TILE; // 每一格都留差不多多
      for (let n = 0; n < m; n++) {
        const b = flock[n], k = KINDS[b.kind], s = Math.sin(time * 0.7 + b.sway), u = mod(b.x + h0 + Math.cos(b.a) * b.v * time, TILE), v = mod(b.y + h1 + Math.sin(b.a) * b.v * time + s * 5, TILE);
        const edge = Math.min(u, v, TILE - u, TILE - v) / 26; // 飛到格子邊邊時淡出淡入
        const lng = (i * TILE + u) / mLng, lat = (j * TILE + v) / M_LAT, deep = view ? view.scale([lng, lat]) : 1;
        if (!deep || deep < 0.3) continue; // 鏡頭後面，或遠到擠在地平線上的不畫
        const away = me ? Math.hypot((lng - me[0]) * mLng, (lat - me[1]) * M_LAT) : 999, q = map.project([lng, lat]), size = k.size * b.far * scale * Math.min(1.4, deep); // 越遠越小
        if (q.x < -size || q.x > w + size || q.y < -size || q.y > h + size) continue;
        const q2 = map.project([lng + Math.cos(b.a) * 4 / mLng, lat + (Math.sin(b.a) * 4 + Math.cos(time * 0.7 + b.sway) * 0.8) / M_LAT]), dir = q2.x >= q.x ? 1 : -1; // 在畫面上往哪邊飛
        const tilt = Math.max(-0.5, Math.min(0.5, Math.atan2(q2.y - q.y, Math.abs(q2.x - q.x) + 0.01))), glide = k.ring && Math.sin(time * 0.55 + b.sway) > 0.55; // 鴿子偶爾滑翔
        const pose = still || glide ? 2 : Math.floor((((time + b.p) * b.f) % 1) * POSES), a = Math.min(1, edge) * Math.min(1, m - n) * shown * Math.max(0, Math.min(1, (away - CLEAR_M) / 40));
        if (a <= 0.01) continue;
        g.save(); g.translate(q.x, q.y);
        if (size > 14) { g.globalAlpha = 0.1 * a; g.fillStyle = '#23302A'; g.beginPath(); g.ellipse(0, size * 1.1, size * 0.3, size * 0.08, 0, 0, 7); g.fill(); }
        g.globalAlpha = a * (0.62 + b.far * 0.33); g.scale(dir, 1); g.rotate(tilt);
        g.drawImage(art[b.kind][pose], -size / 2, -size / 2, size, size);
        g.restore();
      }
    }
    if (!still) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (raf || off()) return; art ||= KINDS.map((k) => Array.from({ length: POSES }, (_, i) => draw(k, Math.cos((i / POSES) * Math.PI * 2)))); last = performance.now(); raf = requestAnimationFrame(frame); };
  fit();
  map.on('resize', fit); map.on('zoom', wake); map.on('moveend', wake);
  if (still) map.on('move', wake);
  addEventListener('mitu-tab-change', wake); document.addEventListener('visibilitychange', wake);
  wake();
}
