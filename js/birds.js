/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 迷霧裡的鳥群：麻雀和鴿子混著飛，整片霧裡都有；霧散掉（放大地圖）就看不到
  - 畫在迷霧上面自己的一張畫布，每一格都更新，不跟著迷霧每秒 8 張的節奏，所以不會一頓一頓
  - 鳥跟著地圖走：拖動時一起移動；飛出範圍就從另一邊進來，所以隨時都有鳥
  - 翅膀的每個姿勢先畫好存起來，飛的時候只貼圖；切到其他分頁、霧沒出現時完全停止
*/
const KINDS = [
  { body: '#A9774A', back: '#6E4A2E', wing: '#7E5535', belly: '#F0E2C8', beak: '#4A3A2C', size: 34, flap: 5.2, speed: 62, n: 46 },            // 麻雀
  { body: '#93A2AC', back: '#6F7E89', wing: '#A9B6BE', belly: '#C9D1D4', beak: '#D98B6A', size: 46, flap: 2.4, speed: 48, n: 28, ring: true }, // 鴿子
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
export function addBirds(map, level) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), box = map.getCanvasContainer(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cv.className = 'mitu-birds'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
  box.querySelector('.mitu-fog')?.after(cv);
  const rnd = (a, b) => a + Math.random() * (b - a), dpr = Math.min(devicePixelRatio || 1, 2);
  let w = 0, h = 0, art = null, birds = [], raf = 0, last = 0, pin = null, was = null, shown = 0;
  const M = 0.25; // 畫面外面再多留四分之一，拖動時才不會突然冒出來
  const fit = () => { const c = map.getCanvas(); w = c.clientWidth; h = c.clientHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = `${w}px`; cv.style.height = `${h}px`; };
  function fill() { // 三五隻一群，麻雀和鴿子混在一起
    birds = [];
    const bag = KINDS.flatMap((k, i) => Array(k.n).fill(i)).sort(() => Math.random() - 0.5);
    let cell = 0; // 分成 4×6 格輪流放，整片霧才會平均都有鳥
    while (bag.length) {
      const n = Math.min(bag.length, 2 + Math.floor(Math.random() * 4)), c = (cell++ * 7) % 24, x = (((c % 4) + Math.random()) / 4 * (1 + 2 * M) - M) * w, y = ((Math.floor(c / 4) + Math.random()) / 6 * (1 + 2 * M) - M) * h, dir = Math.random() < 0.5 ? 1 : -1, tilt = rnd(-0.35, 0.35), far = rnd(0.62, 1.15);
      for (let i = 0; i < n; i++) { const kind = bag.pop(), k = KINDS[kind]; birds.push({ kind, x: x - dir * i * rnd(20, 38), y: y + rnd(-34, 34), dir, tilt, far: far * rnd(0.9, 1.1), v: k.speed * rnd(0.85, 1.15), t: rnd(0, 9), f: k.flap * rnd(0.85, 1.15), sway: rnd(0, 6.28) }); }
    }
  }
  const off = () => level() < 0.05 || document.hidden || document.body.matches('.tab-away, .lobby-open');
  function frame(now) {
    raf = 0;
    const L = level();
    shown += ((off() ? 0 : L) - shown) * 0.12;
    if (off() && shown < 0.02) { g.clearRect(0, 0, cv.width, cv.height); shown = 0; pin = null; return; }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!birds.length) fill();
    // 跟著地圖移動：看同一個地點在畫面上跑到哪裡
    if (pin) {
      const p = map.project(pin), dx = p.x - was.x, dy = p.y - was.y;
      if (Math.abs(dx) + Math.abs(dy) > 0.01) for (const b of birds) { b.x += dx; b.y += dy; } // 縮放時不跟著擠到中間
    }
    pin = map.getCenter(); was = map.project(pin);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const W = w * (1 + 2 * M), H = h * (1 + 2 * M), wrap = (v, lo, size) => ((((v - lo) % size) + size) % size) + lo;
    for (const b of birds) {
      const k = KINDS[b.kind];
      b.t += dt;
      const s = Math.sin(b.t * 0.7 + b.sway);
      b.x = wrap(b.x + b.dir * b.v * b.far * dt, -M * w, W); b.y = wrap(b.y + (b.tilt * b.v * 0.6 + s * 9) * dt, -M * h, H);
      const size = k.size * b.far, glide = k.ring && Math.sin(b.t * 0.55 + b.sway) > 0.55; // 鴿子偶爾滑翔
      const pose = still || glide ? 2 : Math.floor(((b.t * b.f) % 1) * POSES);
      g.save(); g.translate(b.x, b.y);
      g.globalAlpha = 0.1 * shown; g.fillStyle = '#23302A'; g.beginPath(); g.ellipse(0, size * 1.1, size * 0.3, size * 0.08, 0, 0, 7); g.fill();
      g.globalAlpha = Math.min(1, shown) * (0.62 + b.far * 0.33);
      g.scale(b.dir, 1); g.rotate((b.tilt + s * 0.16) * 0.7);
      g.drawImage(art[b.kind][pose], -size / 2, -size / 2, size, size);
      g.restore();
    }
    if (!still) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (raf || off()) return; art ||= KINDS.map((k) => Array.from({ length: POSES }, (_, i) => draw(k, Math.cos((i / POSES) * Math.PI * 2)))); last = performance.now(); raf = requestAnimationFrame(frame); };
  fit();
  map.on('resize', () => { fit(); birds = []; });
  map.on('zoom', wake); map.on('moveend', wake);
  addEventListener('mitu-tab-change', wake); document.addEventListener('visibilitychange', wake);
  wake();
}
