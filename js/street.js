/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  街道：從已載入的地圖圖磚找馬路，讓立體模型面向馬路、排在路邊（js/poi3d.js 用）
  - near(點)：最近的馬路在哪個方向、多遠。車走的路優先，附近沒有才看步道；圖磚還沒載好回傳 null，附近真的沒路回傳 false
  - stops(中心, 半徑)：真的公車站牌、郵局、郵筒，位置和站名來自地圖圖磚（© OpenStreetMap 貢獻者），點了會說是哪一站
  - decor(中心, 半徑)：路邊的小東西（路樹、機車、攤車…），是裝飾，不是真的位置；公車亭和郵筒不能放這裡，會被當成真的。用格子座標決定放什麼，同一個地方每次都一樣
*/
const CARS = new Set(['minor', 'tertiary', 'secondary', 'primary', 'service']), WALKS = new Set(['pedestrian', 'path', 'track']);
const CELL = 0.0006, M_LAT = 111320, STEP = 0.00038; // CELL 找路用的格子（約 60 公尺）、STEP 放小東西的格子（約 40 公尺）
const KINDS = ['d_tree', 'd_tree', 'd_scooter', 'd_pole', 'd_stall', 'd_scooter', 'd_box', 'd_box', 'd_tree', 'd_bench', 'd_claw', 'd_lantern'];
const hash = (x, y, s = 0) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

export function createStreet(map) {
  let grid = new Map(), at = null, when = 0, count = 0, kept = new Map();
  function build(c) { // 只收附近 900 公尺的路，走遠了或圖磚變多了才重做
    const now = performance.now();
    if (at && Math.abs(at[0] - c[0]) < 0.003 && Math.abs(at[1] - c[1]) < 0.003 && (count || now - when < 700) && now - when < 6000) return;
    at = c; when = now; grid = new Map(); count = 0;
    for (const f of map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' })) {
      const k = f.properties.class, car = CARS.has(k);
      if ((!car && !WALKS.has(k)) || f.properties.brunnel === 'tunnel') continue;
      const g = f.geometry, lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      for (const line of lines) for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        if (Math.min(Math.abs(a[0] - c[0]), Math.abs(b[0] - c[0])) > 0.009 || Math.min(Math.abs(a[1] - c[1]), Math.abs(b[1] - c[1])) > 0.009) continue;
        const s = [a, b, car, k === 'service']; count++;
        const n = Math.min(60, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / (CELL * 0.8))) || 1; let last = '';
        for (let j = 0; j <= n; j++) { const key = `${Math.floor((a[0] + ((b[0] - a[0]) * j) / n) / CELL)},${Math.floor((a[1] + ((b[1] - a[1]) * j) / n) / CELL)}`; if (key !== last) { last = key; const l = grid.get(key); if (l) l.push(s); else grid.set(key, [s]); } }
      }
    }
  }
  function near(p, c = p) {
    build(c);
    if (!count) return null;
    const cos = Math.cos((p[1] * Math.PI) / 180), gx = Math.floor(p[0] / CELL), gy = Math.floor(p[1] / CELL); let best = null, score = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b, car, lane] of grid.get(`${gx + i},${gy + j}`) || []) {
      const ax = (a[0] - p[0]) * cos * M_LAT, ay = (a[1] - p[1]) * M_LAT, dx = (b[0] - a[0]) * cos * M_LAT, dy = (b[1] - a[1]) * M_LAT, L = dx * dx + dy * dy;
      if (L < 1) continue;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)), x = ax + dx * t, y = ay + dy * t, d = Math.hypot(x, y), s = d * (car ? (lane ? 1.35 : 1) : 2) + (car ? 0 : 6);
      if (s < score) { score = s; best = { x, y, d, tx: dx / Math.sqrt(L), ty: dy / Math.sqrt(L) }; }
    }
    if (!best || best.d > 75) return false;
    // 面向馬路＝和路垂直的方向（n：從地點指向馬路）；剛好在路上就朝南，預設鏡頭看得到正面
    let nx = -best.ty, ny = best.tx; const side = best.d > 1.5 ? nx * best.x + ny * best.y : -ny;
    if (side < 0) { nx = -nx; ny = -ny; }
    return { d: best.d, nx, ny, x: best.x, y: best.y };
  }
  let stopAt = null, stopWhen = 0, stopList = [];
  function stops(c, r) {
    const now = performance.now(), cos = Math.cos((c[1] * Math.PI) / 180);
    if (!stopAt || Math.abs(stopAt[0] - c[0]) > 0.002 || Math.abs(stopAt[1] - c[1]) > 0.002 || (!stopList.length && now - stopWhen > 700) || now - stopWhen > 6000) {
      stopAt = c; stopWhen = now; const seen = new Set(); stopList = [];
      for (const f of map.querySourceFeatures('openmaptiles', { sourceLayer: 'poi' })) {
        const p = f.properties, bus = p.class === 'bus';
        if ((!bus && !/^post_(office|box)$/.test(p.subclass)) || f.geometry.type !== 'Point') continue;
        const at = f.geometry.coordinates, id = `stop|${at.map((v) => v.toFixed(5)).join(',')}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const w = near(at, c);
        stopList.push({ f: { properties: { id, k: 'stop', s: bus ? 'bus' : p.subclass, n: String(p.name || '') }, geometry: { coordinates: at } }, kind: bus ? 'd_bus' : 'd_post', ry: w ? Math.atan2(w.nx, -w.ny) : 0 });
      }
    }
    return stopList.filter(({ f: { geometry: { coordinates: [x, y] } } }) => Math.hypot((x - c[0]) * cos, y - c[1]) * M_LAT < r);
  }
  function decor(c, r) {
    const cos = Math.cos((c[1] * Math.PI) / 180), rx = r / M_LAT / cos, ry = r / M_LAT, out = [];
    if (kept.size > 1500) kept = new Map();
    for (let i = Math.floor((c[0] - rx) / STEP); i <= (c[0] + rx) / STEP; i++) for (let j = Math.floor((c[1] - ry) / STEP); j <= (c[1] + ry) / STEP; j++) {
      const key = `${i},${j}`; let o = kept.get(key);
      if (o === undefined) {
        o = null;
        if (hash(i, j) < 0.62) {
          const p = [(i + 0.15 + hash(i, j, 1) * 0.7) * STEP, (j + 0.15 + hash(i, j, 2) * 0.7) * STEP], w = near(p, c);
          if (w === null) continue; // 圖磚還沒載入，等等再試
          if (w && w.d < 38) { // 移到路邊：離路中央 7 公尺
            const k = w.d - 7, q = [p[0] + (w.nx * k) / M_LAT / cos, p[1] + (w.ny * k) / M_LAT];
            o = { f: { properties: { id: `d|${key}`, k: 'decor' }, geometry: { coordinates: q } }, kind: KINDS[Math.floor(hash(i, j, 3) * KINDS.length)], ry: Math.atan2(w.nx, -w.ny) };
          }
        }
        kept.set(key, o);
      }
      if (o) out.push(o);
    }
    return out;
  }
  return { near, decor, stops };
}
