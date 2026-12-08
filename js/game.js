/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 遊戲地圖（game.html）
  - 地圖：MapLibre GL JS（js/vendor/maplibre/，BSD-3）＋ OpenFreeMap 圖磚，樣式 data/game/map-style.json
  - 地點：data/game/ 的 heritage.json（古蹟）、places.json（文化地點／地標）、oldshops.json（老店家）
  - 玩家位置：瀏覽器定位，沒給權限就停在台南府城（赤崁樓一帶）
*/
import * as maplibregl from './vendor/maplibre/maplibre-gl.mjs';

const $ = (id) => document.getElementById(id);
const DEFAULT_CENTER = [120.2025, 22.9975]; // 台南 赤崁樓
const inTaiwan = (lng, lat) => lat > 21.8 && lat < 26.5 && lng > 118 && lng < 122.2;

// 四種地點：顏色、圖上的字、篩選鍵名稱、資料來源說明
const KINDS = {
  heritage: { label: '古蹟', glyph: '古', color: '#7A5437', source: '資料：文化部文化資產局（政府資料開放授權）' },
  culture:  { label: '文化地點', glyph: '文', color: '#3E6B4F', source: '資料：交通部觀光署 觀光資訊資料庫（政府資料開放授權）' },
  landmark: { label: '地標', glyph: '標', color: '#C08A2E', source: '資料：交通部觀光署 觀光資訊資料庫（政府資料開放授權）' },
  oldshop:  { label: '老店家', glyph: '店', color: '#A4483A', source: '資料：© OpenStreetMap 貢獻者（ODbL）' },
};
const shown = new Set(Object.keys(KINDS));
let allPoints = [];   // GeoJSON features
let me = null;        // 玩家位置 [lng, lat]

/* ========== 小工具 ========== */
let toastTimer;
function toast(msg) {
  const t = $('gmToast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2600);
}
function meters([aLng, aLat], [bLng, bLat]) {
  const dy = (aLat - bLat) * 111320, dx = (aLng - bLng) * 111320 * Math.cos((aLat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}
const fmtDist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} 公尺` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} 公里`);
function myLook() {
  try { return Object.assign({ hat: true }, (JSON.parse(localStorage.getItem('mitu-profile') || 'null') || {}).look || {}); }
  catch (e) { return { hat: true }; }
}

/* ========== 篩選鍵 ========== */
function renderChips(counts) {
  $('gmChips').innerHTML = Object.entries(KINDS).map(([k, v]) => `
    <button class="gm-chip" type="button" data-kind="${k}" aria-pressed="${shown.has(k)}" style="--c:${v.color}">
      <i aria-hidden="true">${v.glyph}</i>${v.label}${counts ? `<small>${counts[k].toLocaleString()}</small>` : ''}
    </button>`).join('');
}
$('gmChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-kind]');
  if (!b) return;
  const k = b.dataset.kind;
  if (shown.has(k)) shown.delete(k); else shown.add(k);
  b.setAttribute('aria-pressed', shown.has(k));
  refreshData();
});
renderChips();

/* ========== 地圖 ========== */
const map = new maplibregl.Map({
  container: 'gmMap',
  style: 'data/game/map-style.json',
  center: DEFAULT_CENTER,
  zoom: 15,
  minZoom: 6,
  maxZoom: 19,
  pitch: 30,
  maxPitch: 60,
  attributionControl: { compact: true },
  localIdeographFontFamily: "'Noto Sans TC', 'PingFang TC', 'Heiti TC', sans-serif",
});
map.touchZoomRotate.enableRotation();

function refreshData() {
  const src = map.getSource('pois');
  if (src) src.setData({ type: 'FeatureCollection', features: allPoints.filter((f) => shown.has(f.properties.k)) });
  updateCount();
}
function updateCount() {
  if (!allPoints.length) return;
  const b = map.getBounds();
  let n = 0;
  for (const f of allPoints) if (shown.has(f.properties.k) && b.contains(f.geometry.coordinates)) n++;
  $('gmCount').textContent = n ? `畫面中有 ${n.toLocaleString()} 個地點` : '這附近還沒有地點，拉遠看看';
}

async function loadPoints() {
  // 某一份讀不到時，其他類別照樣顯示
  const get = (f) => fetch(`data/game/${f}.json`).then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] }));
  const [heritage, places, oldshops] = await Promise.all([get('heritage'), get('places'), get('oldshops')]);
  if (!heritage.items.length && !places.items.length) throw new Error('沒有地點資料');
  const feat = (x, k, extra) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [x.lng, x.lat] },
    properties: { id: x.id, k, n: x.n, a: x.a || '', img: x.img || '', url: x.url || '', d: x.d || '', ...extra },
  });
  allPoints = [
    ...heritage.items.map((x) => feat(x, 'heritage', { t: [x.c, x.t].filter(Boolean).join('・') })),
    ...places.items.map((x) => feat(x, x.k, { t: '' })),
    ...oldshops.items.map((x) => feat(x, 'oldshop', { t: [x.t, x.y && `${x.y} 年開業`].filter(Boolean).join('・') })),
  ];
  const counts = { heritage: 0, culture: 0, landmark: 0, oldshop: 0 };
  for (const f of allPoints) counts[f.properties.k]++;
  renderChips(counts);
}

map.on('load', async () => {
  try { await loadPoints(); }
  catch (e) { toast('地點資料讀取失敗，請稍後再試'); console.error(e); }

  map.addSource('pois', {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
    cluster: true, clusterRadius: 44, clusterMaxZoom: 14,
  });
  map.addSource('sel', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const color = ['match', ['get', 'k'], ...Object.entries(KINDS).flatMap(([k, v]) => [k, v.color]), '#3E6B4F'];
  const glyph = ['match', ['get', 'k'], ...Object.entries(KINDS).flatMap(([k, v]) => [k, v.glyph]), ''];

  // 數量泡泡（點太密時合併）
  map.addLayer({
    id: 'pois-cluster', type: 'circle', source: 'pois', filter: ['has', 'point_count'],
    paint: {
      'circle-color': '#24342A', 'circle-opacity': .88,
      'circle-radius': ['step', ['get', 'point_count'], 17, 20, 21, 100, 26],
      'circle-stroke-width': 3, 'circle-stroke-color': '#D9A04A',
    },
  });
  map.addLayer({
    id: 'pois-count', type: 'symbol', source: 'pois', filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true },
    paint: { 'text-color': '#FBF6EA' },
  });
  // 選到的地點：外圈金色光環
  map.addLayer({
    id: 'sel-ring', type: 'circle', source: 'sel',
    paint: { 'circle-radius': 21, 'circle-color': 'rgba(217,160,74,.28)', 'circle-stroke-width': 2.5, 'circle-stroke-color': '#D9A04A' },
  });
  // 單一地點：彩色圓點＋一個字
  map.addLayer({
    id: 'pois-pt', type: 'circle', source: 'pois', filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': color,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 9, 16, 14],
      'circle-stroke-width': 2.5, 'circle-stroke-color': '#FBF6EA',
    },
  });
  map.addLayer({
    id: 'pois-glyph', type: 'symbol', source: 'pois', filter: ['!', ['has', 'point_count']], minzoom: 13,
    layout: { 'text-field': glyph, 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true, 'text-ignore-placement': true },
    paint: { 'text-color': '#FBF6EA' },
  });
  map.addLayer({
    id: 'pois-label', type: 'symbol', source: 'pois', filter: ['!', ['has', 'point_count']], minzoom: 15.5,
    layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.3], 'text-max-width': 8, 'text-optional': true },
    paint: { 'text-color': '#24342A', 'text-halo-color': '#F8F4EA', 'text-halo-width': 1.6 },
  });

  refreshData();
  map.on('moveend', updateCount);

  // 點數量泡泡 → 放大
  map.on('click', 'pois-cluster', async (e) => {
    const f = e.features[0];
    const zoom = await map.getSource('pois').getClusterExpansionZoom(f.properties.cluster_id);
    map.easeTo({ center: f.geometry.coordinates, zoom: zoom + 0.3 });
  });
  // 點地點 → 打開卡片
  map.on('click', 'pois-pt', (e) => openSheet(e.features[0]));
  for (const id of ['pois-cluster', 'pois-pt']) {
    map.on('mouseenter', id, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', id, () => (map.getCanvas().style.cursor = ''));
  }
  // 點空白處 → 關卡片
  map.on('click', (e) => {
    if (!map.queryRenderedFeatures(e.point, { layers: ['pois-pt', 'pois-cluster'] }).length) closeSheet();
  });
});

/* ========== 地點卡片 ========== */
function openSheet(f) {
  const p = f.properties;
  const k = KINDS[p.k];
  const [lng, lat] = f.geometry.coordinates;
  const sheet = $('gmSheet');
  sheet.style.setProperty('--c', k.color);
  $('gmKind').textContent = k.label;
  $('gmName').textContent = p.n;
  $('gmMeta').textContent = [p.t, me && `距離 ${fmtDist(meters(me, [lng, lat]))}`, p.a].filter(Boolean).join('・');
  $('gmDesc').textContent = p.d;
  $('gmSource').textContent = k.source;

  // 照片：http 網址在 https 頁面會被擋，先換成 https；載不到就收起來
  const photo = $('gmPhoto');
  photo.removeAttribute('style');
  if (p.img) {
    const url = p.img.replace(/^http:\/\//, 'https://');
    const img = new Image();
    img.onload = () => { if ($('gmName').textContent === p.n) photo.style.backgroundImage = `url("${url.replace(/"/g, '%22')}")`; };
    img.src = url;
  }

  $('gmNav').href = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
  const more = $('gmMore');
  more.hidden = !p.url;
  if (p.url) more.href = p.url;

  map.getSource('sel').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: f.geometry, properties: {} }] });
  sheet.hidden = false;
  requestAnimationFrame(() => {
    sheet.classList.add('is-show');
    document.body.classList.add('sheet-open');
    document.body.style.setProperty('--sheet-h', sheet.offsetHeight + 'px');
  });
  map.easeTo({ center: [lng, lat], padding: { bottom: Math.min(sheet.offsetHeight || 300, innerHeight * 0.6), top: 120 }, duration: 450 });
}
function closeSheet() {
  const sheet = $('gmSheet');
  if (!sheet.classList.contains('is-show')) return;
  sheet.classList.remove('is-show');
  document.body.classList.remove('sheet-open');
  map.getSource('sel')?.setData({ type: 'FeatureCollection', features: [] });
  map.easeTo({ padding: { bottom: 0, top: 0 }, duration: 300 });
  setTimeout(() => { if (!sheet.classList.contains('is-show')) sheet.hidden = true; }, 320);
}
$('gmClose').addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

/* ========== 玩家位置 ========== */
const meEl = document.createElement('div');
meEl.className = 'gm-me';
meEl.innerHTML = window.mituAvatar ? window.mituAvatar(Object.assign({ size: 48, label: '我的位置' }, myLook())) : '';
const meMarker = new maplibregl.Marker({ element: meEl });
let firstFix = true;
let watchId = null;

function startWatch() {
  if (!('geolocation' in navigator)) { toast('這台裝置不支援定位，先帶你到台南府城'); return; }
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition((pos) => {
    const p = [pos.coords.longitude, pos.coords.latitude];
    if (!inTaiwan(...p)) {
      if (firstFix) toast('你目前不在台灣，先帶你到台南府城');
      firstFix = false;
      return;
    }
    me = p;
    meMarker.setLngLat(p);
    if (!meMarker._map) meMarker.addTo(map);
    $('gmLocate').classList.remove('is-off');
    if (firstFix) { map.flyTo({ center: p, zoom: 16, duration: 1200 }); firstFix = false; }
  }, (err) => {
    $('gmLocate').classList.add('is-off');
    if (firstFix) toast(err.code === 1 ? '沒有定位權限，先帶你到台南府城' : '暫時抓不到位置，先帶你到台南府城');
    firstFix = false;
  }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 });
}
$('gmLocate').addEventListener('click', () => {
  if (me) map.flyTo({ center: me, zoom: Math.max(map.getZoom(), 16), duration: 800 });
  else { firstFix = true; startWatch(); }
});
startWatch();
