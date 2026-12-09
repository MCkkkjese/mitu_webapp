/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  繪本風地圖：OpenStreetMap 真實道路（OpenFreeMap 圖磚＋data/game/book-style.json），
  畫上關卡路線（珊瑚紅虛線）、關卡編號、「我」的位置，可選迷霧。
  MapLibre 用專案裡的 js/vendor/maplibre（不打包進 React，執行時才載入，和舊遊戲頁共用快取）。

  <BookMap quest={QUEST} fog interactive labels padding={…} className="…" />
    fog         還沒走到的地方蓋一層霧（首頁）
    labels      已完成的關卡顯示「名稱 ✓」小牌子（首頁）；沒開就是編號圓點
    interactive 可以拖、縮放；沒開就是一張固定的小地圖
*/
import { useEffect, useRef } from 'react';

const base = new URL('.', document.baseURI).href;
let libP = null;
function loadMapLibre() {
  if (!libP) {
    if (!document.querySelector('link[data-maplibre]')) {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = base + 'js/vendor/maplibre/maplibre-gl.css'; l.dataset.maplibre = '';
      document.head.appendChild(l);
    }
    libP = import(/* @vite-ignore */ base + 'js/vendor/maplibre/maplibre-gl.mjs');
  }
  return libP;
}

function pin(html, cls) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  return el;
}

export default function BookMap({ quest, fog = false, labels = false, interactive = false, padding = 40, me = null, className = '' }) {
  const box = useRef(null);

  useEffect(() => {
    let map, dead = false;
    loadMapLibre().then((maplibregl) => {
      if (dead) return;
      const coords = quest.route;
      const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
      map = new maplibregl.Map({
        container: box.current,
        style: base + 'data/game/book-style.json',
        bounds, fitBoundsOptions: { padding },
        interactive, attributionControl: false,
        pixelRatio: Math.min(devicePixelRatio || 1, 2),
      });
      map.on('load', () => {
        map.addSource('route', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: coords } } });
        map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FBF7EE', 'line-width': 7 } });
        map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#BF4733', 'line-width': 3.5, 'line-dasharray': [1.4, 1.2] } });
      });
      for (const s of quest.stops) {
        let el;
        if (labels && s.done) el = pin(`<span>${s.short} ✓</span>`, 'bm-label');
        else if (labels && s.meet) el = pin('<span>會合</span>', 'bm-meet');
        else if (labels && s.current) el = pin('?', 'bm-ask');
        else el = pin(String(s.n), 'bm-num');
        new maplibregl.Marker({ element: el }).setLngLat(s.at).addTo(map);
      }
      const at = me || quest.stops.find((s) => s.current)?.at;
      if (at) {
        // 「我」：芥末黃圓點，放在目前關卡往前一點的路上
        const i = Math.max(0, coords.findIndex((c) => Math.abs(c[0] - at[0]) < 2e-4 && Math.abs(c[1] - at[1]) < 2e-4) - 6);
        new maplibregl.Marker({ element: pin('我', 'bm-me') }).setLngLat(me || coords[i] || at).addTo(map);
      }
    });
    return () => { dead = true; map?.remove(); };
  }, [quest, fog, labels, interactive, padding, me]);

  return (
    <div className={`overflow-hidden ${/\b(absolute|fixed)\b/.test(className) ? '' : 'relative'} ${className}`}>
      <div ref={box} style={{ position: "absolute", inset: 0 }} />{/* 不用 class：maplibre 的 CSS 會把 position 蓋成 relative */}
      {fog && <div className="bm-fog pointer-events-none absolute inset-0" aria-hidden="true" />}
      <span className="pointer-events-none absolute bottom-2 left-2 rounded-full bg-cream/85 px-2 py-0.5 text-[10px] text-line">© OpenStreetMap</span>
    </div>
  );
}
