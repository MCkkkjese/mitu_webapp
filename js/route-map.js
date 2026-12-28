/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 個人頁上方的路線圖：把今天走的路線畫在真的地圖上，拍成一張圖片就把地圖收掉
  （一直開著第二張地圖手機會卡），再由 src/pages/Me.jsx 讓小人和獅仔在圖片上沿著路線走
  路線由 js/week.js 的 addRoute() 記在這支手機（mitu-route），每天重新開始，不上傳
  routeShot({ pts, at, w, h }) → { url 圖片, path 路線在圖片上的座標 }；沒有路線時用 at（最近的位置）
*/
export async function routeShot({ pts = [], at = null, w, h }) {
  const base = new URL('.', location.href), gl = await import(/* @vite-ignore */ new URL('js/vendor/maplibre/maplibre-gl.mjs', base).href), box = document.createElement('div');
  box.style.cssText = `position:fixed;left:-9999px;top:0;width:${w}px;height:${h}px`;
  document.body.append(box);
  const has = pts.length > 1, b = has && pts.reduce((bb, p) => bb.extend(p), new gl.LngLatBounds(pts[0], pts[0]));
  const map = new gl.Map({ container: box, style: 'data/game/book-style.json', interactive: false, attributionControl: false, fadeDuration: 0, pixelRatio: 2, canvasContextAttributes: { preserveDrawingBuffer: true }, center: at || (has ? pts[0] : [120.97, 23.97]), zoom: 16.6, pitch: 48 });
  try {
    if (has) map.fitBounds(b, { padding: { top: 90, bottom: 84, left: 56, right: 56 }, maxZoom: 17.4, pitch: 48, duration: 0 });
    await new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('地圖太久沒好')), 15000);
      map.on('load', () => {
        if (!has) return;
        map.addSource('route', { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: pts } } });
        const layout = { 'line-cap': 'round', 'line-join': 'round' };
        map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout, paint: { 'line-color': '#FBF8F0', 'line-width': 11 } });
        map.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': '#3E6B4F', 'line-width': 6 } });
      });
      map.on('idle', () => { if (!has || map.getLayer('route')) { clearTimeout(t); ok(); } });
    });
    const p = has ? pts : [at || map.getCenter().toArray()];
    return { url: map.getCanvas().toDataURL('image/jpeg', 0.86), path: p.map((q) => { const s = map.project(q); return [s.x, s.y]; }) };
  } finally { map.remove(); box.remove(); }
}
// 路線點太密，挑出大約 n 個轉折就好（座標是圖片上的像素）
export function thin(path, n = 26) {
  if (path.length <= n) return path;
  const len = [0];
  for (let i = 1; i < path.length; i++) len.push(len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const out = [], total = len.at(-1);
  for (let k = 0, i = 0; k < n; k++) { const d = (total * k) / (n - 1); while (i < len.length - 2 && len[i + 1] < d) i++; const t = (d - len[i]) / (len[i + 1] - len[i] || 1); out.push([0, 1].map((c) => path[i][c] + (path[i + 1][c] - path[i][c]) * t)); }
  return out;
}
