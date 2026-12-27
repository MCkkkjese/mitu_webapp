/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  繪本風地圖：OpenStreetMap 真實道路（OpenFreeMap 圖磚＋data/game/book-style.json，配色照素材圖），
  MapLibre 用專案裡的 js/vendor/maplibre（不打包進 React，執行時才載入，和舊遊戲頁共用快取）。

  主頁大地圖：<BookMap quests={QUESTS} active="pitang" fog labels interactive onPick={q => …} me={[lng, lat]} />
    quests   地圖上所有關卡：進行中的那個（active）畫完整路線、關卡牌子、隊友路線；
             其他關卡畫淡淡的虛線路線＋一個關卡旗子，點了呼叫 onPick(關卡)
    fog      迷霧：整張地圖蓋一層霧，走過的路線、完成的關卡、自己附近才點亮
    me       「我」的位置（GPS）；沒給就用關卡資料裡的示範位置
    focus    改成 [lng, lat] 或某個關卡，地圖就移過去
  小地圖（關卡流程頁）：<BookMap quest={QUEST} padding={26} className="h-44" />
  任務進行中：<BookMap quest={QUEST} live={{ me, trail, area: { at, r }, pins: [{ at, label, kind }] }} />
    live     不畫完整路線和關卡（會洩漏答案），只畫「我」、走過的足跡、提示圈和已經找到的點；內容改變不會重開地圖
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

function pin(html, cls, onClick) {
  const el = document.createElement('div');
  el.className = cls;
  el.innerHTML = html;
  if (onClick) { el.style.cursor = 'pointer'; el.addEventListener('click', (e) => { e.stopPropagation(); onClick(); }); }
  return el;
}

const line = (coords) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords } });

// 迷霧：一張畫在地圖上的 canvas，蓋一層霧，再把「點亮」的地方挖掉（邊緣柔和）
function makeFog(map, reveal) {
  const cv = document.createElement('canvas');
  cv.className = 'bm-fog-canvas';
  const host = map.getCanvasContainer();
  host.insertBefore(cv, map.getCanvas().nextSibling); // 在地圖上面、標記下面
  const ctx = cv.getContext('2d');
  const draw = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const mc = map.getCanvas(); // 跟地圖 canvas 一樣大（canvas 容器本身高度是 0）
    const w = mc.clientWidth, h = mc.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(248,245,238,0.8)';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'destination-out';
    const lat = map.getCenter().lat;
    const mpp = (40075016.686 * Math.cos((lat * Math.PI) / 180)) / (512 * 2 ** map.getZoom()); // 每像素幾公尺
    for (const [lnglat, meters] of reveal) {
      const p = map.project(lnglat);
      const r = meters / mpp;
      if (p.x < -r || p.y < -r || p.x > w + r || p.y > h + r) continue;
      const g = ctx.createRadialGradient(p.x, p.y, r * 0.35, p.x, p.y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  };
  map.on('move', draw); map.on('resize', draw); map.on('load', draw); map.on('idle', draw);
  draw();
}

// 任務進行中的地圖：我、足跡、提示圈、已找到的點（內容改變時只更新，不重開地圖）
function circle([lng, lat], r) {
  const out = [];
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; out.push([lng + (Math.cos(a) * r) / (111320 * Math.cos((lat * Math.PI) / 180)), lat + (Math.sin(a) * r) / 111320]); }
  return out;
}
function drawLive(map, maplibregl) {
  let meMarker = null, pins = [], pinKey = '', ready = false, fitKey = '';
  return (v) => {
    if (!v || !map.isStyleLoaded() && !ready) return;
    if (!ready) {
      ready = true;
      const empty = { type: 'FeatureCollection', features: [] };
      map.addSource('trail', { type: 'geojson', data: empty });
      map.addSource('area', { type: 'geojson', data: empty });
      map.addLayer({ id: 'area', type: 'fill', source: 'area', paint: { 'fill-color': '#D9A04A', 'fill-opacity': 0.22 } });
      map.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': '#B9892B', 'line-width': 2, 'line-dasharray': [2, 2] } });
      map.addLayer({ id: 'trail', type: 'line', source: 'trail', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3E6B4F', 'line-width': 4.5, 'line-dasharray': [0.6, 1.6] } });
    }
    map.getSource('trail').setData(v.trail?.length > 1 ? line(v.trail) : { type: 'FeatureCollection', features: [] });
    map.getSource('area').setData(v.area ? { type: 'Feature', geometry: { type: 'Polygon', coordinates: [circle(v.area.at, v.area.r)] } } : { type: 'FeatureCollection', features: [] });
    const key = JSON.stringify(v.pins || []);
    if (key !== pinKey) {
      pinKey = key;
      pins.forEach((p) => p.remove());
      pins = (v.pins || []).map((p) => new maplibregl.Marker({ element: pin(p.kind === 'label' ? `<span>${p.label}</span>` : p.label, `bm-${p.kind || 'num'}`) }).setLngLat(p.at).addTo(map));
    }
    if (v.me) {
      if (!meMarker) meMarker = new maplibregl.Marker({ element: pin('我', 'bm-me') });
      meMarker.setLngLat(v.me).addTo(map);
    }
    // 第一次、或提示圈出現時，把鏡頭移到看得到「我」和提示圈的地方；之後我快走出畫面才跟上
    const fk = `${!!v.me}|${v.area?.at || ''}|${v.fit || ''}`;
    if (fk !== fitKey) {
      fitKey = fk;
      const pts = [...(v.me ? [v.me] : []), ...(v.area ? circle(v.area.at, v.area.r) : []), ...(v.fit === 'trail' ? [...(v.trail || []), ...(v.pins || []).map((p) => p.at)] : [])];
      if (pts.length) map.fitBounds(pts.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(pts[0], pts[0])), { padding: 34, maxZoom: 16.5, duration: 500 });
    } else if (v.me && !map.getBounds().contains(v.me)) map.easeTo({ center: v.me, duration: 500 });
  };
}

export default function BookMap({ quest, quests, active, fog = false, labels = false, interactive = false, padding = 40, me = null, onPick, focus, live = null, className = '' }) {
  const box = useRef(null);
  const mapRef = useRef(null);
  const list = quests || (quest ? [quest] : []);
  const cur = list.find((q) => q.id === (active ?? quest?.id)) || list[0];
  const pick = useRef(onPick);
  pick.current = onPick;
  const liveRef = useRef(live);
  const liveDraw = useRef(null);
  liveRef.current = live;

  useEffect(() => {
    let map, dead = false;
    loadMapLibre().then((maplibregl) => {
      if (dead) return;
      const coords = cur.route;
      const bounds = coords.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
      map = new maplibregl.Map({
        container: box.current,
        style: base + 'data/game/book-style.json', // 何彥緻分支：繪本風畫法＋主題色
        bounds, fitBoundsOptions: { padding },
        interactive, attributionControl: false, dragRotate: false, pitchWithRotate: false,
        pixelRatio: Math.min(devicePixelRatio || 1, 2),
      });
      mapRef.current = map;
      if (interactive) map.touchZoomRotate.disableRotation();
      if (liveRef.current) { liveDraw.current = drawLive(map, maplibregl); map.on('load', () => liveDraw.current?.(liveRef.current)); return; }
      const meAt = me || (labels ? cur.me : null) || null; // 小地圖不畫「我」（原型 03／06 沒有）

      map.on('load', () => {
        // 其他關卡：淡淡的虛線
        list.filter((q) => q !== cur).forEach((q) => {
          map.addSource('r-' + q.id, { type: 'geojson', data: line(q.route) });
          map.addLayer({ id: 'r-' + q.id, type: 'line', source: 'r-' + q.id, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': q.color || '#23302A', 'line-width': 3, 'line-opacity': 0.55, 'line-dasharray': [1, 1.6] } });
        });
        // 隊友（阿公）的路線：紫色點點
        if (cur.mate) {
          map.addSource('mate', { type: 'geojson', data: line(cur.mate.path) });
          map.addLayer({ id: 'mate', type: 'line', source: 'mate', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': cur.mate.color, 'line-width': 4, 'line-dasharray': [0.1, 1.8] } });
        }
        // 進行中的關卡：深棕描邊＋珊瑚紅虛線（照素材圖）
        map.addSource('route', { type: 'geojson', data: line(coords) });
        map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FBF8F0', 'line-width': 7, 'line-opacity': 0.9 } });
        map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3E6B4F', 'line-width': 4.5, 'line-dasharray': [0.6, 1.1] } });
      });

      for (const s of cur.stops) {
        let el;
        if (labels && s.done) el = pin(`<span>${s.short || s.name} ✓</span>`, 'bm-label');
        else if (labels && s.meet) el = pin('<span>會合</span>', 'bm-meet');
        else if (labels && s.current) el = pin('?', 'bm-ask');
        else el = pin(String(s.n), 'bm-num');
        new maplibregl.Marker({ element: el }).setLngLat(s.at).addTo(map);
      }
      // 其他關卡的旗子
      list.filter((q) => q !== cur).forEach((q) => {
        const el = pin(`<b>${q.name}</b><small>${q.stops.length} 關・${q.km} km</small>`, 'bm-quest', () => pick.current?.(q));
        el.style.setProperty('--q', q.color || '#23302A');
        new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] }).setLngLat(q.stops[0].at).addTo(map);
      });
      if (meAt) new maplibregl.Marker({ element: pin('我', 'bm-me') }).setLngLat(meAt).addTo(map);

      if (fog) {
        const reveal = [];
        const walked = cur.walked ?? 0;
        cur.route.slice(0, walked + 1).forEach((c, i) => { if (i % 2 === 0) reveal.push([c, 75]); });
        cur.stops.filter((s) => s.done).forEach((s) => reveal.push([s.at, 120]));
        cur.mate?.path.forEach((c, i) => { if (i % 2 === 0) reveal.push([c, 60]); });
        if (meAt) reveal.push([meAt, 140]);
        // 其他關卡的路線淡淡透出來，看得出可以去哪裡
        list.filter((q) => q !== cur).forEach((q) => q.route.forEach((c, i) => { if (i % 3 === 0) reveal.push([c, 45]); }));
        makeFog(map, reveal);
      }
    });
    return () => { dead = true; liveDraw.current = null; map?.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list.map((q) => q.id).join(), cur?.id, fog, labels, interactive, me?.[0], me?.[1]]);

  useEffect(() => { liveDraw.current?.(live); }, [live]);

  // 外面要求移到某個位置或關卡
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus) return;
    if (Array.isArray(focus)) { map.flyTo({ center: focus, zoom: Math.max(map.getZoom(), 15.5) }); return; }
    const r = focus.route;
    const b = r.reduce((bb, c) => [[Math.min(bb[0][0], c[0]), Math.min(bb[0][1], c[1])], [Math.max(bb[1][0], c[0]), Math.max(bb[1][1], c[1])]], [r[0], r[0]]);
    map.fitBounds(b, { padding });
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`overflow-hidden ${/\b(absolute|fixed)\b/.test(className) ? '' : 'relative'} ${className}`}>
      <div ref={box} style={{ position: 'absolute', inset: 0 }} />{/* 不用 class：maplibre 的 CSS 會把 position 蓋成 relative */}
      <span className="pointer-events-none absolute bottom-2 left-2 z-[1] rounded-full bg-cream/85 px-2 py-0.5 text-[10px] text-line">© OpenStreetMap</span>
    </div>
  );
}
