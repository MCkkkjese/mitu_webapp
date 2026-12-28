/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 今天走的路線（個人頁）：小預覽只畫線；點「看地圖」才開真的地圖，關掉就把地圖收掉，不佔記憶體
  路線由 js/week.js 的 addRoute() 記在這支手機（mitu-route），每天重新開始，不上傳
*/
export function routeSvg(pts) {
  const k = Math.cos((pts[0][1] * Math.PI) / 180), xs = pts.map((p) => p[0] * k), ys = pts.map((p) => -p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = Math.min(290 / (w || 1e-9), 110 / (h || 1e-9), 8e5);
  const at = pts.map((_, i) => [160 + (xs[i] - x0 - w / 2) * s, 68 + (ys[i] - y0 - h / 2) * s].map((v) => +v.toFixed(1))), end = at[at.length - 1];
  return `<svg viewBox="0 0 320 136" aria-hidden="true"><polyline points="${at.map((p) => p.join()).join(' ')}" fill="none" stroke="var(--green)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${at[0][0]}" cy="${at[0][1]}" r="6" fill="var(--card)" stroke="var(--green)" stroke-width="3.5"/><circle cx="${end[0]}" cy="${end[1]}" r="8" fill="var(--gold)" stroke="var(--card)" stroke-width="3"/></svg>`;
}

let map = null, turn = 0;
export async function openRoute(box, pts) {
  const mine = ++turn;
  if (!document.querySelector('link[data-maplibre]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = 'js/vendor/maplibre/maplibre-gl.css'; l.dataset.maplibre = '';
    document.head.append(l);
  }
  const gl = await import('./vendor/maplibre/maplibre-gl.mjs');
  if (mine !== turn) return; // 還在載入就關掉了
  const b = pts.reduce((bb, p) => bb.extend(p), new gl.LngLatBounds(pts[0], pts[0]));
  map = new gl.Map({ container: box, style: 'data/game/book-style.json', bounds: b, fitBoundsOptions: { padding: 48, maxZoom: 17 }, dragRotate: false, pitchWithRotate: false, attributionControl: { compact: true }, pixelRatio: Math.min(devicePixelRatio || 1, 2) });
  map.touchZoomRotate.disableRotation();
  const dot = (cls) => Object.assign(document.createElement('span'), { className: `pf-route-dot ${cls}` });
  new gl.Marker({ element: dot('is-start') }).setLngLat(pts[0]).addTo(map);
  new gl.Marker({ element: dot('is-end') }).setLngLat(pts[pts.length - 1]).addTo(map);
  map.on('load', () => {
    map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } } });
    const layout = { 'line-cap': 'round', 'line-join': 'round' };
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout, paint: { 'line-color': '#FBF8F0', 'line-width': 9 } });
    map.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': '#3E6B4F', 'line-width': 5 } });
  });
}
export function closeRoute() { turn++; map?.remove(); map = null; }
