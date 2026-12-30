/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  主頁地圖的視角：單指左右拖＝轉方向；兩指開合＝縮放；兩指一起往上推＝鏡頭壓低（接近第一人稱、看得到天空和地平線），往下拉＝拉高
  - 壓低超過 60 度時，鏡頭會慢慢靠近小人、小人往畫面下方移，看起來像站在小人後面
  - 「移動地圖」鈕可切回以前的拖曳平移；兩指的縮放和仰角兩種模式都能用
  - 迷霧（js/fog.js）、地標（js/city3d.js）用 viewOf() 算遠近，畫面外和鏡頭後面的東西才不會亂跑
*/
export const PITCH = { min: 20, home: 67, max: 82 };
export const HOME_ZOOM = 17.2; // 一打開、按定位時的遠近
const CLOSE_FROM = 60, CLOSE_ZOOM = 1.9, FAR_ZOOM = 15; // 拉太遠時不能壓低，不然要載入整個縣市
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 0 = 平常的斜角，1 = 最接近第一人稱
export const closeness = (pitch) => clamp((pitch - CLOSE_FROM) / (PITCH.max - 4 - CLOSE_FROM), 0, 1);

// 目前鏡頭的遠近：scale(點) 是那個點的放大倍率（畫面中心 1，越遠越小；0 = 在鏡頭後面）
export function viewOf(map) {
  const pitch = map.getPitch(), p = (pitch * Math.PI) / 180, b = (map.getBearing() * Math.PI) / 180, c = map.getCenter();
  const h = map.getCanvas().clientHeight, d = h * 1.5, cos = Math.cos((c.lat * Math.PI) / 180);
  const mpp = (40075016.686 * cos) / (512 * 2 ** map.getZoom()), sp = Math.sin(p), sb = Math.sin(b), cb = Math.cos(b);
  return {
    t: closeness(pitch), cos: Math.cos(p), mpp, d, center: [c.lng, c.lat],
    horizon: map.project(c).y - d / Math.tan(Math.max(p, 0.01)),
    scale: ([lng, lat]) => {
      const depth = d + ((((lng - c.lng) * 111320 * cos) * sb + (lat - c.lat) * 111320 * cb) / mpp) * sp;
      return depth < d * 0.08 ? 0 : d / depth;
    },
  };
}

export function addLook(map, { onChange } = {}) {
  const box = map.getCanvasContainer(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let on = false, raf = 0, id = null, x = 0, y = 0, moved = false, dx = 0, dy = 0, fingers = new Map(), tilt = 0;
  // shift：下面或上面有卡片擋住時，小人要往上（負）或往下（正）移幾個像素，才會在看得到的範圍中間（js/game.js 的 keepSeen）
  let shift = 0;
  const padFor = (pitch) => { const v = Math.round(map.getCanvas().clientHeight * 0.36 * closeness(pitch) + shift * 2); return { top: Math.max(0, v), bottom: Math.max(0, -v), left: 0, right: 0 }; };
  // 轉到某個角度要用的鏡頭設定（縮放跟著遠近一起變）
  const camera = (pitch, bearing) => {
    const next = clamp(pitch, PITCH.min, map.getZoom() < FAR_ZOOM ? CLOSE_FROM : PITCH.max);
    const dz = (closeness(next) - closeness(map.getPitch())) * CLOSE_ZOOM;
    return { pitch: next, bearing, zoom: map.getZoom() + dz, padding: padFor(next) };
  };
  const step = () => {
    raf = 0;
    if (id === null && tilt !== 2) { dx *= 0.9; dy *= 0.86; } // 放手後再滑一小段
    if (Math.abs(dx) + Math.abs(dy) < 0.15) { dx = dy = 0; return; }
    map.jumpTo(camera(map.getPitch() - dy * 0.24, map.getBearing() - dx * 0.3));
    if (id !== null || tilt === 2) dx = dy = 0; else raf = requestAnimationFrame(step);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
  const drop = () => { id = null; };
  box.addEventListener('pointerdown', (e) => {
    fingers.set(e.pointerId, { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY });
    if (fingers.size > 2) endTilt(); else if (fingers.size === 2) { tilt = 1; for (const f of fingers.values()) { f.x0 = f.x; f.y0 = f.y; } }
    dx = dy = 0;
    if (!on || fingers.size > 1 || (e.pointerType === 'mouse' && e.button !== 0)) { drop(); return; } // 第二根手指放上來：交給雙指縮放
    id = e.pointerId; x = e.clientX; y = e.clientY; moved = false;
  });
  let vx = 0, at = 0;
  // 兩指仰角：tilt 0 沒有、1 看不出是縮放還是仰角、2 正在調仰角、3 是縮放（交給地圖）
  function endTilt() {
    if (tilt === 2) { map.touchZoomRotate.enable(on ? { around: 'center' } : undefined); if (!on) map.dragPan.enable(); }
    tilt = 0;
  }
  function tiltMove(e) {
    const f = fingers.get(e.pointerId), before = f.y;
    f.x = e.clientX; f.y = e.clientY;
    if (tilt === 1) {
      const [a, b] = [...fingers.values()], ay = a.y - a.y0, by = b.y - b.y0, gap = Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(a.x0 - b.x0, a.y0 - b.y0);
      if (Math.abs(gap) > 16) { tilt = 3; return; }
      if (Math.min(Math.abs(ay), Math.abs(by)) < 5 || ay * by < 0) return; // 兩指要往同一個方向
      if (Math.abs(a.x - a.x0) + Math.abs(b.x - b.x0) > Math.abs(ay) + Math.abs(by)) { tilt = 3; return; }
      tilt = 2; map.stop(); map.dragPan.disable(); map.touchZoomRotate.disable();
      return;
    }
    if (tilt === 2) { dy += (f.y - before) / 2; kick(); }
  }
  addEventListener('pointermove', (e) => {
    if (tilt && fingers.has(e.pointerId)) { tiltMove(e); return; }
    if (e.pointerId !== id) return;
    const mx = e.clientX - x, my = e.clientY - y;
    if (!moved) { if (Math.hypot(mx, my) < 6) return; moved = true; document.querySelector('.maplibregl-ctrl-attrib.maplibregl-compact-show')?.querySelector('.maplibregl-ctrl-attrib-button')?.click(); } // 開始轉就把版權文字收成小圖示（和拖動地圖時一樣） // 輕點還是點地圖上的東西
    x = e.clientX; y = e.clientY; dx += mx; // 單指只轉方向，仰角用兩指
    vx = vx * 0.6 + mx * 0.4; at = performance.now();
    kick();
  });
  const up = (e) => {
    fingers.delete(e.pointerId);
    if (fingers.size < 2) endTilt();
    if (e.pointerId !== id) return;
    drop();
    if (moved && !still && performance.now() - at < 60) { dx = clamp(vx, -30, 30); kick(); }
    vx = 0;
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  // 壓低時又拉遠：自動把鏡頭抬起來（被走動或縮放打斷就再試一次，直到抬好）
  let lifting = 0;
  map.on('moveend', () => {
    clearTimeout(lifting);
    lifting = setTimeout(() => {
      if (!fingers.size && map.getZoom() < FAR_ZOOM && map.getPitch() > CLOSE_FROM + 0.1) map.easeTo({ pitch: CLOSE_FROM, padding: padFor(CLOSE_FROM), duration: 350 });
    }, 60);
  });
  map.touchPitch.disable(); // 兩指仰角自己處理，壓低時才會慢慢靠近小人
  // 滑鼠右鍵也能改角度：放手後把小人的位置補正
  map.on('pitchend', (e) => { if (e.originalEvent) { const p = padFor(map.getPitch()); if (Math.abs(p.top - (map.getPadding().top || 0)) + Math.abs(p.bottom - (map.getPadding().bottom || 0)) > 2) map.easeTo({ padding: p, duration: 250 }); } });

  if (map.getPitch() > CLOSE_FROM) map.jumpTo({ padding: padFor(map.getPitch()) }); // 一打開就壓低：小人放在畫面下面一點
  return {
    pad: padFor,
    shift: (v) => { shift = v; },
    isOn: () => on,
    // true = 環視（鏡頭繞著小人轉），false = 拖動地圖
    set(next) {
      on = next; drop(); dx = dy = 0;
      box.classList.toggle('is-look', on);
      map.dragPan[on ? 'disable' : 'enable']();
      map.touchZoomRotate.enable(on ? { around: 'center' } : undefined);
      map.scrollZoom.enable(on ? { around: 'center' } : undefined);
      onChange?.(on);
    },
    // 回到平常的斜角（zoom 沒給就把靠近的距離還回去）
    // near：縮小看完地圖後要回來走路，直接用一打開時的遠近（不然太遠，鏡頭也壓不低）
    home: (near) => { dx = dy = 0; const c = camera(PITCH.home, 0); return { pitch: near ? PITCH.home : c.pitch, bearing: 0, padding: near ? padFor(PITCH.home) : c.padding, zoom: near ? HOME_ZOOM : c.zoom }; },
  };
}
