/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 3D 獅仔總機：把各區的造型集合起來，組成可以動的模型
    js/lions/kit.js     雕塑工具、身體臉鬃毛尾巴
    js/lions/props.js   小道具庫（燈塔、碗、魚、廟頂…）
    js/lions/first28.js 最早的 28 款
    js/lions/street.js  全台街頭款；north／central／south／east.js 各縣市款（一個主題一隻）
    js/lions/festival.js 節日限定；js/lions/airport.js 機場限定（出沒規則在 js/lion-special.js）
    js/lions/legend.js  傳說款（全台通用、非常稀有，組隊才遇得到；稀有度在 js/lion-rarity.js）
  要改哪一隻就到該檔案找牠的 ID。
*/
import { THREE, Lion, material, setDetail, HEAD_AT, TAIL_AT } from './lions/kit.js';
import { SCULPT } from './lions/first28.js';
import street from './lions/street.js';
import north from './lions/north.js';
import central from './lions/central.js';
import south from './lions/south.js';
import east from './lions/east.js';
import festival from './lions/festival.js';
import airport from './lions/airport.js';
import legend from './lions/legend.js';

// 除了最早 28 款以外的所有款式：{ id, county, name, mane, nose, bio, body, belly, sculpt }；county 是縣市代號，街頭款是 'community'，節日 'festival'、機場 'airport'
export const EXTRA_STYLES = [street, north, central, south, east, festival, airport, legend].flatMap((pack) =>
  Object.entries(pack).flatMap(([county, list]) => Object.entries(list).map(([id, st]) => ({ id, county, ...st }))));

/* ---------- 組裝 ---------- */
const baked = new Map();
export function buildLion(st, lite = false) {
  const key = st.id + (lite ? ':lite' : '');
  if (!baked.has(key)) {
    setDetail(lite ? 0.6 : 1);
    try {
      const L = new Lion(st);
      (st.sculpt || SCULPT[st.id] || SCULPT.classic)(L);
      baked.set(key, { body: L.B.bake(), head: L.H.bake(), tail: L.T.bake() });
    } finally { setDetail(1); }
  }
  const data = baked.get(key), root = new THREE.Group(), head = new THREE.Group(), tail = new THREE.Group();
  const fill = (g, parts) => parts.forEach(({ geo, color, flat }) => { const m = new THREE.Mesh(geo, material(color, flat)); m.name = color; g.add(m); });
  fill(root, data.body); fill(head, data.head); fill(tail, data.tail);
  head.position.set(...HEAD_AT); tail.position.set(...TAIL_AT);
  root.add(head, tail);
  root.userData = { head, tail }; // 動畫（avatar3d.js 的 updateBuddies）會轉頭、搖尾巴
  return root;
}
// 不再用到的模型把記憶體還給手機（款式很多，全部留著會吃掉好幾百 MB）；下次要用會再重做
export const isBaked = (id, lite = false) => baked.has(id + (lite ? ':lite' : ''));
export function dropLion(id, lite = false) {
  const key = id + (lite ? ':lite' : ''), d = baked.get(key);
  if (!d) return;
  baked.delete(key);
  for (const parts of Object.values(d)) for (const { geo } of parts) geo.dispose();
}
export const SCULPTED_IDS = [...Object.keys(SCULPT), ...EXTRA_STYLES.map((s) => s.id)];
