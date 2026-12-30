/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地圖上立起來的東西：特色地標（22 縣市共 169 個，清單在 js/landmarks/list.js）＋店家、廟、YouBike 站的公版模型（js/poi3d.js）；全平面模式不會載入
  - 路邊普通的房子不立起來，維持地圖原本的平面色塊，重要的地方才看得清楚
  - 地標：Three.js 手刻，一個一個函式（js/landmarks/），單位是公尺（示意大小，不是真實比例）；每個合併成一個模型，一次畫完
    模型的 +z 朝南（地圖預設從南往北看，看到的就是正面）；走到附近才載入那一區的模型檔，太久沒看到的會釋放記憶體
  - 地圖拉遠、地標擠在一起時，清單排前面的先留著，其他的縮小不見，拉近再冒出來
  - 地標會從迷霧裡露出來：js/fog.js 用 peeks() 知道要擦掉哪裡
*/
import * as THREE from './vendor/three/three.module.js';
import { viewOf } from './look.js';
import { LANDMARKS } from './landmarks/list.js';
import { poiLayer } from './poi3d.js';

/* ---------- 特色地標的模型檔 ---------- */
const REGION = { 台北市: 'north', 新北市: 'north', 基隆市: 'north', 桃園市: 'north', 新竹市: 'north', 新竹縣: 'north', 苗栗縣: 'central', 台中市: 'central', 彰化縣: 'central', 南投縣: 'central', 雲林縣: 'central', 嘉義市: 'south', 嘉義縣: 'south', 台南市: 'south', 高雄市: 'south', 屏東縣: 'south' }; // 其他縣市在 east.js
const FILES = {
  north: () => import('./landmarks/north.js').then((m) => m.NORTH), central: () => import('./landmarks/central.js').then((m) => m.CENTRAL), south: () => import('./landmarks/south.js').then((m) => m.SOUTH),
  east: () => import('./landmarks/east.js').then((m) => m.EAST), more: () => import('./landmarks/more.js').then((m) => m.MORE),
};
const loaded = {}, asked = {};
let lm = null;
// 模型檔還沒載好就先回傳 null，載好再叫 again 重畫；載入失敗（沒網路）隔 8 秒才再試
function geometryOf(o, again) {
  for (const f of [o.file, 'more']) {
    if (loaded[f]?.[o.id] && lm) { const k = lm(); loaded[f][o.id](k); return k.done(); }
    if (!loaded[f] && !asked[f]) asked[f] = Promise.all([FILES[f](), import('./landmarks/kit.js')]).then(([t, kit]) => { loaded[f] = t; lm = kit.lm; again(); }).catch(() => setTimeout(() => { asked[f] = null; again(); }, 8000));
  }
  return null;
}

const MIN_ZOOM = 11; // 再拉遠地標會擠在一起
const CROWD_ZOOM = 16; // 比這個近就照真實位置全部放，不挑
const KEEP = globalThis.mituLite ? 8 : 24; // 最多留幾個做好的模型在記憶體
// 拉遠時放大，才看得到
const grow = (z) => 0.95 * Math.min(34, Math.max(1, 2 ** ((16.6 - z) * 0.92)));

export function addCity3d(map, maplibregl, pois = null) {
  const before = map.getLayer('highway-name-path') ? 'highway-name-path' : undefined;
  let on = false, ren = null;
  const scene = new THREE.Scene(), cam = new THREE.Camera(), rotX = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  scene.add(new THREE.HemisphereLight(0xfff6e2, 0x8a7a5c, 1.9));
  const sun = new THREE.DirectionalLight(0xffecc8, 2.2); sun.position.set(-0.6, 1, 0.8); scene.add(sun);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  // rank：同一縣市排越前面越重要；up：現在有沒有立著；k：冒出來的程度 0–1
  const items = Object.entries(LANDMARKS).flatMap(([county, list]) => list.map(([name, lng, lat, id, tall, half], rank) => ({ county, name, lng, lat, id, tall, half, rank, file: REGION[county] || 'east', mesh: null, up: false, k: 0, used: 0, at: maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0) }))).sort((a, b) => a.rank - b.rank);
  // 畫面附近的地標
  const near = () => {
    if (!on || map.getZoom() < MIN_ZOOM) return [];
    const b = map.getBounds(), dx = (b.getEast() - b.getWest()) * 0.3 + 0.002, dy = (b.getNorth() - b.getSouth()) * 0.3 + 0.002;
    return items.filter((o) => (!pois?.only || pois.only([o.lng, o.lat])) && o.lng > b.getWest() - dx && o.lng < b.getEast() + dx && o.lat > b.getSouth() - dy && o.lat < b.getNorth() + dy);
  };
  // 拉遠時誰先立起來：重要的先放，和已經放的在螢幕上疊到就先不放；已經立著的寬鬆一點，才不會閃來閃去
  let stood = [];
  const crowd = (list, v, g) => {
    if (map.getZoom() >= CROWD_ZOOM) { for (const o of list) o.up = true; return; }
    const tilt = Math.sin((map.getPitch() * Math.PI) / 180), put = [];
    for (const o of list) {
      if (!o.y) { o.up = false; continue; }
      const p = map.project([o.lng, o.lat]), s = (o.y * g) / v.mpp, e = o.up ? 0.74 : 0.92, w = o.half * s * e, h = o.tall * s * tilt * e, d = o.half * 0.5 * s * v.cos * e;
      const box = [p.x - w, p.y - h, p.x + w, p.y + d];
      o.up = !put.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1]);
      if (o.up) put.push(box);
    }
  };
  // 其他景點的公版模型；特色地標旁邊 90 公尺內不重複放
  const poi = pois && poiLayer({ map, scene, mat: mat.clone(), getItems: pois.getItems, onShow: pois.onShow, shrink: pois.shrink, street: pois.street, hero: pois.hero, plain: pois.plain, must: pois.must,
    taken: ([lng, lat], n) => items.some((o) => { const r = n.includes(o.name) ? 6 : 1; return Math.abs(o.lat - lat) < 0.0008 * r && Math.abs(o.lng - lng) < 0.0009 * r; }) });
  // 特色地標擋到小人也變半透明
  const thin = mat.clone(), solid = new THREE.MeshBasicMaterial({ colorWrite: false }); thin.transparent = true; thin.depthWrite = false;
  let seen = 0;
  const alphaOf = (o, v, g, dt) => {
    const h = pois?.hero?.(), was = o.a ?? 1; let to = 1;
    if (h) { const p = map.project([o.lng, o.lat]), s = (o.y * g) / v.mpp, w = o.half * s * 0.8, top = p.y - o.tall * s * Math.sin((map.getPitch() * Math.PI) / 180), ox = Math.min(p.x + w, h.x + h.w) - Math.max(p.x - w, h.x - h.w), oy = Math.min(p.y + w * v.cos, h.y + 6) - Math.max(top, h.y - h.h); if (ox > 0 && oy > 0 && (ox * oy) / (2 * h.w * h.h) > (was < 1 ? 0.12 : 0.2)) to = 0.55; }
    o.a = Math.abs(to - was) < 0.02 ? to : was + (to - was) * Math.min(1, dt * 9);
    if (o.a !== to) map.triggerRepaint();
    return o.a;
  };
  const custom = {
    id: 'b3-landmarks', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) { ren = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true }); ren.autoClear = false; },
    render(gl, a) {
      const list = near(), some = poi?.pick(on);
      if (!list.length) stood = [];
      if (!list.length && !some) return;
      const P = new THREE.Matrix4().fromArray(a.defaultProjectionData.mainMatrix), g = grow(map.getZoom());
      for (const o of items) if (o.mesh) o.mesh.visible = false;
      if (some) {
        const c = maplibregl.MercatorCoordinate.fromLngLat(poi.anchor(), 0), s = c.meterInMercatorCoordinateUnits();
        cam.projectionMatrix.copy(P).multiply(new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).scale(new THREE.Vector3(s, -s, s)).multiply(rotX));
        poi.show(true);
        ren.resetState(); ren.clearDepth(); ren.render(scene, cam);
        poi.show(false);
      }
      // 遠的先畫；每個都先清掉深度，近的才會蓋在遠的上面
      const v = viewOf(map), now = performance.now(), dt = Math.min(0.1, (now - seen) / 1000); seen = now;
      for (const o of list) o.y = v.scale([o.lng, o.lat]); // 0 = 在鏡頭後面
      crowd(list, v, g);
      let built = false, moving = false;
      for (const o of items) if (o.k && !list.includes(o)) { o.k = 0; o.up = false; }
      stood = [];
      for (const o of list.sort((x, y) => x.y - y.y)) {
        if (!o.y || (!o.up && !o.k)) continue;
        if (!o.mesh) { // 一格只做一個模型，畫面才不會頓
          if (built) { moving = true; continue; }
          const geo = geometryOf(o, () => map.triggerRepaint());
          if (!geo) continue;
          built = true; o.mesh = new THREE.Mesh(geo, mat); o.mesh.frustumCulled = false; scene.add(o.mesh);
        }
        o.used = now;
        if (o.k !== +o.up) { o.k = o.up ? Math.min(1, o.k + Math.max(dt, 0.016) * 3.2) : Math.max(0, o.k - Math.max(dt, 0.016) * 5); moving = true; }
        if (!o.k) continue;
        if (o.up) stood.push(o);
        const pop = o.up ? 1 + 2.2 * (o.k - 1) ** 3 + 1.2 * (o.k - 1) ** 2 : o.k; // 冒出來時稍微彈一下
        const s = o.at.meterInMercatorCoordinateUnits() * g * Math.max(0.01, pop);
        cam.projectionMatrix.copy(P).multiply(new THREE.Matrix4().makeTranslation(o.at.x, o.at.y, o.at.z).scale(new THREE.Vector3(s, -s, s)).multiply(rotX));
        o.mesh.visible = true;
        const a = alphaOf(o, v, g, dt);
        ren.resetState(); ren.clearDepth();
        if (a < 1) { o.mesh.material = solid; ren.render(scene, cam); o.mesh.material = thin; thin.opacity = a; }
        ren.render(scene, cam);
        o.mesh.material = mat; o.mesh.visible = false;
      }
      if (moving) map.triggerRepaint();
      const made = items.filter((o) => o.mesh);
      if (made.length > KEEP) for (const o of made.filter((x) => x.used !== now).sort((x, y) => x.used - y.used).slice(0, made.length - KEEP)) { scene.remove(o.mesh); o.mesh.geometry.dispose(); o.mesh = null; }
    },
  };
  return {
    set(next) {
      on = next;
      if (on && !map.getLayer('b3-landmarks')) map.addLayer(custom, before);
      if (!map.getLayer('b3-landmarks')) return;
      map.setLayoutProperty('b3-landmarks', 'visibility', on ? 'visible' : 'none');
      if (!on) poi?.pick(false);
      map.triggerRepaint();
    },
    // 點到哪個模型：店家、路邊的小東西先算，再來是地標（回傳 { landmark, at }）
    hit(pt) {
      if (!on) return null;
      const small = poi?.hit(pt);
      if (small) return small;
      const v = viewOf(map), g = grow(map.getZoom()), tilt = Math.sin((map.getPitch() * Math.PI) / 180);
      let best = null, low = -Infinity;
      for (const o of stood) {
        const s = (v.scale([o.lng, o.lat]) * g) / v.mpp, p = map.project([o.lng, o.lat]);
        if (s && Math.abs(pt.x - p.x) <= Math.max(22, o.half * s * 0.8) && pt.y <= p.y + Math.max(12, o.half * 0.45 * s * v.cos) && pt.y >= p.y - Math.max(40, o.tall * s * tilt) && p.y > low) { low = p.y; best = o; }
      }
      return best && { landmark: best, at: [best.lng, best.lat] };
    },
    // 給地標任務的標誌用：這個座標上的建築在哪、屋頂離地幾個像素
    roof(at) {
      if (!on) return null;
      const o = stood.find((x) => Math.abs(x.lng - at[0]) < 0.0005 && Math.abs(x.lat - at[1]) < 0.0005), r = o ? { at: [o.lng, o.lat], h: o.tall * grow(map.getZoom()) } : poi?.roof(at);
      if (!r) return null;
      const v = viewOf(map);
      return { at: r.at, up: (r.h * v.scale(r.at) / v.mpp) * Math.sin((map.getPitch() * Math.PI) / 180) };
    },
    // 給迷霧用：哪些地方要讓地標露出來
    peeks: () => { const g = grow(map.getZoom()); return stood.map((o) => ({ p: [o.lng, o.lat], tall: o.tall * g * o.k, half: o.half * g * o.k })); },
  };
}
