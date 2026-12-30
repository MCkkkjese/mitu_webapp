/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  立體地圖的景點公版：古蹟、文化地點、地標、老店依種類換成立體小模型（廟、三合院、洋樓、教堂、車站、大樓、公園…）
  - 一個種類一個模型（POI 裡一個函式），全台灣共用；像台北 101 這種特色地標是一棟一棟做的，在 js/city3d.js
  - 哪個地點用哪個模型：kindOf() 先看地點名稱，再看古蹟類別；要調整就改 BY_NAME、BY_TYPE
  - 只畫鏡頭附近最近的幾個，太擠的先跳過（還是看得到原本的圓點）；同一種模型一次畫完（InstancedMesh）
  - 模型會轉向最近的馬路，路邊再放一些小東西（js/street.js）；擋到小人的會變半透明（fade）
  單位是公尺（示意大小），+z 是正面
*/
import { shopGroup } from './shop-quiz.js';
import * as THREE from './vendor/three/three.module.js';
import { maker, archHole, C } from './city3d-kit.js';
import { viewOf } from './look.js';

const LEAF = '#6F9A6B', LEAF2 = '#86AE74', LAWN = '#A9C596', WATER = '#7FB2CA', SANDY = '#E2CFA0', TIN = '#B9B2A2', TERRA = '#B8694A';
const tree = (k, x, z, s = 1, c = LEAF) => { k.cyl(C.wood, 0.5 * s, 0.4 * s, 3 * s, x, 0, z, 6); k.ball(c, 2.6 * s, x, 4.6 * s, z, 1, 1.05, 1); k.ball(LEAF2, 1.7 * s, x + 1.2 * s, 5.8 * s, z + 0.5 * s); };
const person = (k, x, z, c) => { k.cyl(c, 0.45, 0.3, 1.3, x, 0, z, 6); k.ball('#F2C9A0', 0.36, x, 1.65, z); };
const gable = (k, c, w, d, h, y, x = 0, z = 0, ry = 0) => k.slab(c, [[-w / 2, 0], [w / 2, 0], [0, h]], d, x, y, z, ry); // 兩坡屋頂，山牆朝 z
const windows = (k, n, gap, y, z, w = 1.4, h = 2.2, c = C.dark) => { for (let i = 0; i < n; i++) k.box(c, w, h, 0.3, (i - (n - 1) / 2) * gap, y, z); };

export const POI = {
  // 廟：石階、紅柱、燕尾翹脊、屋頂龍珠、香爐、一對燈籠
  temple(k) {
    k.box(C.stone, 24, 1.4, 17); k.box(C.stone, 8, 0.8, 3, 0, 0, 9.6); k.box(C.red, 19, 7.5, 10, 0, 1.4, -1.5);
    for (const x of [-9, -3.4, 3.4, 9]) { k.cyl('#C04A34', 0.65, 0.65, 7.5, x, 1.4, 6, 8); k.cyl(C.stone, 0.95, 0.95, 0.7, x, 1.4, 6, 8); }
    k.box('#6B2A1E', 4, 5.4, 0.4, 0, 1.4, 3.6); for (const x of [-6.2, 6.2]) k.cyl(C.gold, 1.3, 1.3, 0.4, x, 5.2, 3.6, 12);
    k.roof(C.tile, 22, 15, 3.6, 9, 0, 0.5); k.box(C.red, 9, 2.4, 7, 0, 12.2, 0); k.roof(C.tile, 11, 9, 3, 14.6);
    k.ball('#E05A3C', 0.9, 0, 19.4); for (const s of [-1, 1]) { k.ball(C.jade, 0.8, s * 2.2, 19, 0, 1.7, 0.8, 0.8); k.ball(C.red, 1.1, s * 6.2, 7.4, 6.6, 0.85, 1.1, 0.85); }
    k.cyl(C.bronze, 1.3, 1.6, 1.6, 0, 1.4, 8.2, 10); k.cyl(C.gold, 1.8, 1.8, 0.3, 0, 3, 8.2, 10);
  },
  // 祠堂、書院：素雅的灰瓦白牆
  hall(k) {
    k.box(C.stone, 24, 1.2, 15); k.box(C.white, 20, 6.5, 9, 0, 1.2, -1); k.box(TERRA, 20.2, 1.8, 9.2, 0, 1.2, -1);
    for (const x of [-9, -3.2, 3.2, 9]) k.cyl(C.wood, 0.5, 0.5, 6.5, x, 1.2, 5.4, 8);
    k.box('#5B3A28', 4, 5, 0.4, 0, 1.2, 3.6); k.box(C.dark, 5.4, 1.5, 0.4, 0, 6.5, 5.6); k.box(C.gold, 4.4, 0.8, 0.2, 0, 6.85, 5.9);
    k.roof('#8C7A66', 22, 14, 3.6, 8.1, 0, 0.4); tree(k, -14, 3, 0.8); tree(k, 14, 3, 0.8);
  },
  // 三合院
  courtyard(k) {
    k.box('#D9C7A2', 26, 0.4, 20, 0, 0, 1); const wing = (x, z, w, d, ry) => { k.box('#C98D66', ry ? d : w, 5, ry ? w : d, x, 0.4, z); k.box(C.cream, (ry ? d : w) + 0.1, 1.4, (ry ? w : d) + 0.1, x, 0.4, z); k.slab('#A8573A', [[-d / 2 - 0.8, 0], [d / 2 + 0.8, 0], [0, 3.2]], w + 1.4, x, 5.4, z, ry ? 0 : Math.PI / 2); };
    wing(0, -6.5, 24, 6, false); wing(-9.5, 3.4, 13, 5.4, true); wing(9.5, 3.4, 13, 5.4, true);
    k.box('#5B3A28', 2.6, 3.8, 0.3, 0, 0.4, -3.4); for (const x of [-7, 7]) k.box(C.dark, 1.8, 1.8, 0.3, x, 2, -3.4); for (const s of [-1, 1]) k.box(C.dark, 0.3, 1.8, 1.8, s * 6.7, 2, 4);
    k.cyl(C.stone, 1.6, 1.5, 1.1, 3, 0.4, 5, 12); person(k, -2.4, 5.5, C.blue); tree(k, 15, -7, 1);
  },
  // 日式宿舍
  japanese(k) {
    k.box(LAWN, 26, 0.4, 19); k.box('#6F5038', 19, 1, 11, 0, 0.4, -1); k.box('#B08A5E', 18, 4.6, 10, 0, 1.4, -1); for (let i = -3; i <= 3; i++) k.box(i % 2 ? C.white : '#EAD9B4', 2.2, 3, 0.3, i * 2.5, 1.8, 4.1);
    k.slab('#5F6B6A', [[-7, 0], [7, 0], [1.6, 4], [-1.6, 4]], 21, 0, 6, -1, Math.PI / 2); k.box('#B08A5E', 6, 4, 5, 5, 0.4, 5); gable(k, '#6F7B7A', 8, 6, 2.6, 4.4, 5, 5); k.box(C.dark, 2.4, 3, 0.3, 5, 0.4, 7.6);
    tree(k, -11, 6, 0.9, '#D99AA0'); tree(k, 11.5, -7, 0.9); for (let i = 0; i < 9; i++) k.box(C.wood, 0.3, 1.6, 0.3, -12 + i * 1.6, 0.4, 9);
  },
  // 洋樓：衙署、官邸、銀行、醫院
  mansion(k) {
    k.box(C.stone, 24, 1.2, 15); k.slab(C.brick, [[-11, 0], [11, 0], [11, 12], [-11, 12]], 12, 0, 1.2, 0, 0, [-7.6, -3.8, 0, 3.8, 7.6].map((x) => archHole(x, 2.6, 0, 2.8)));
    k.box('#7A4534', 20, 4.8, 9, 0, 1.2, -0.4); for (const y of [6.8, 12.6]) k.box(C.cream, 23, 0.8, 13, 0, y, 0); windows(k, 5, 3.8, 8.4, 6.1, 1.7, 2.8, C.cream); windows(k, 5, 3.8, 8.7, 6.3, 1.1, 2.2);
    k.slab(C.cream, [[-4.5, 0], [4.5, 0], [4.5, 2], [0, 4.6], [-4.5, 2]], 1.2, 0, 13.4, 5.8); k.ball(C.gold, 0.8, 0, 15.6, 6.5); k.slab('#5F7F6E', [[-11, 0], [11, 0], [7, 3.4], [-7, 3.4]], 11, 0, 13.4, -1);
    tree(k, -14.5, 4, 0.8); tree(k, 14.5, 4, 0.8);
  },
  // 老街屋、老店：紅磚騎樓＋招牌＋遮陽棚
  shophouse(k) {
    for (const [x, c, a] of [[-7.4, C.brick, C.green], [0, '#C9805E', C.gold], [7.4, C.brick, '#6E9FB8']]) {
      k.slab(c, [[-3.6, 0], [3.6, 0], [3.6, 11], [-3.6, 11]], 11, x, 0, 0, 0, [archHole(x * 0, 5, 0, 2.6)]); k.box('#5B4030', 5.4, 5, 0.5, x, 0, -3); for (const d of [-1.7, 1.7]) k.box(C.cream, 1.7, 2.6, 0.3, x + d, 6.8, 5.6);
      k.slab(C.cream, [[-3.6, 0], [3.6, 0], [3.6, 1], [1.6, 1.6], [0, 3.2], [-1.6, 1.6], [-3.6, 1]], 1, x, 11, 5);
      for (let i = 0; i < 6; i++) k.add(new THREE.BoxGeometry(1.17, 0.25, 3), i % 2 ? C.white : a, x - 2.93 + i * 1.17, 5.3, 6.8, 0, 0.42);
    }
    k.box(C.red, 1.4, 4.4, 0.5, 3.7, 6.6, 6.4); k.box(C.gold, 0.8, 3.6, 0.2, 3.7, 7, 6.8); person(k, -4, 8.2, C.green); k.cyl(C.wood, 0.9, 0.7, 1, 1.4, 0, 8, 8);
  },
  // 單間老店：大招牌
  shop(k) {
    k.box(C.cream, 12, 9, 10); k.box('#6B4A35', 9.6, 4.4, 0.4, 0, 0, 5); for (const x of [-3.2, 3.2]) k.box('#F3D990', 2.6, 2.6, 0.3, x, 1.2, 5.2);
    k.box(C.red, 11, 2.2, 0.8, 0, 6, 5.4); for (const x of [-3, 0, 3]) k.box(C.gold, 1.5, 1.4, 0.3, x, 6.4, 5.9);
    for (let i = 0; i < 9; i++) k.add(new THREE.BoxGeometry(1.33, 0.25, 3.2), i % 2 ? C.white : C.green, -5.33 + i * 1.33, 5, 6.6, 0, 0.42);
    gable(k, C.tile, 13.4, 11.4, 3.6, 9); k.ball(C.red, 0.9, -5.6, 4, 7.4, 0.85, 1.1, 0.85); k.ball(C.red, 0.9, 5.6, 4, 7.4, 0.85, 1.1, 0.85); person(k, 2, 7.6, '#D9A04A');
  },
  church(k) {
    k.box(C.stone, 15, 0.8, 24, 0, 0, -1); k.box(C.white, 12, 8.5, 18, 0, 0.8, -3); gable(k, '#7E95A0', 14, 19, 6, 9.3, 0, -3); k.box(C.white, 6.4, 15, 6, 0, 0.8, 7); k.cyl('#7E95A0', 4.8, 0.1, 9, 0, 15.8, 7, 4, Math.PI / 4);
    k.box(C.gold, 0.5, 3.6, 0.5, 0, 24.4, 7); k.box(C.gold, 2.2, 0.5, 0.5, 0, 26, 7); k.slab('#6B4A35', [[-1.4, 0], [1.4, 0], [1.4, 3], [0, 4.4], [-1.4, 3]], 0.4, 0, 0.8, 10.1); k.cyl('#D98B6A', 1.3, 1.3, 0.1, 0, 0, 0, 12); k.add(new THREE.CylinderGeometry(1.4, 1.4, 0.4, 14), C.blue, 0, 11.4, 10.1, 0, Math.PI / 2);
    for (const s of [-1, 1]) for (const z of [-9, -5, -1]) k.box(C.blue, 0.3, 4, 1.5, s * 6.1, 3, z);
  },
  station(k) {
    k.box('#CDB891', 26, 8, 10); k.slab('#6F5E4B', [[-14, 0], [14, 0], [10, 4], [-10, 4]], 12, 0, 8, 0); k.box('#DCC9A0', 8, 12, 11.4, 0, 0, 0.4); gable(k, '#6F5E4B', 9.6, 12.6, 3.6, 12, 0, 0.4); k.add(new THREE.CylinderGeometry(1.7, 1.7, 0.4, 16), C.white, 0, 9.8, 6.3, 0, Math.PI / 2); k.box(C.dark, 0.3, 1.2, 0.3, 0, 9.8, 6.6); k.box(C.dark, 1, 0.3, 0.3, 0.4, 9.7, 6.6);
    k.box(C.dark, 4, 4.6, 0.4, 0, 0, 6.2); for (const x of [-10, -6.4, 6.4, 10]) k.box(C.blue, 2, 2.8, 0.3, x, 2.6, 5.1); k.box(TIN, 30, 0.5, 6, 0, 0, 10.5); for (const z of [9.4, 11.6]) k.box('#6B6B66', 30, 0.4, 0.4, 0, 0.5, z);
    k.box('#3E6B4F', 15, 4, 3, -5, 1.2, 10.5); for (let i = 0; i < 5; i++) k.box('#F3E3B8', 1.7, 1.4, 0.2, -10.6 + i * 2.8, 3, 12.1); k.box(C.gold, 15.1, 0.5, 3.1, -5, 2.1, 10.5);
  },
  gate(k) { // 牌坊
    k.box(C.stone, 25, 0.8, 8); for (const x of [-10, -4, 4, 10]) { k.box('#C4B79C', 1.6, Math.abs(x) > 5 ? 10 : 14, 1.6, x, 0.8); k.box(C.stone, 2.4, 1.8, 4, x, 0.8); }
    for (const s of [-1, 1]) { k.box('#CDBFA2', 7.4, 1.6, 1.4, s * 7, 7.6); k.roof('#8F9C8A', 8, 3.4, 1.8, 11.2, s * 7); } k.box('#CDBFA2', 9.4, 1.6, 1.4, 0, 9.4); k.box(C.red, 6, 2.2, 1, 0, 11.2); k.box(C.gold, 5, 1.2, 0.3, 0, 11.7, 0.6); k.roof('#8F9C8A', 11, 4, 2.4, 15.2);
  },
  fort(k) { // 城門、砲台
    k.slab(C.stone, [[-13, 0], [13, 0], [11.4, 10], [-11.4, 10]], 10, 0, 0, 0, 0, [archHole(0, 5, 0, 3.4)]); k.box(C.dark, 5, 6, 0.4, 0, 0, -4); for (let i = -4; i <= 4; i++) k.box(C.stone, 1.7, 1.7, 10, i * 2.7, 10, 0);
    k.box(C.white, 12, 4, 6, 0, 10); k.roof(C.tile, 14, 8.4, 2.6, 14.4); for (const s of [-1, 1]) { k.add(new THREE.CylinderGeometry(0.6, 0.9, 6, 10), C.dark, s * 9, 1.8, 8, 0, Math.PI / 2 - 0.22); for (const d of [-1, 1]) k.add(new THREE.CylinderGeometry(1.2, 1.2, 0.4, 12), C.wood, s * 9 + d, 1.2, 6.6, 0, 0, Math.PI / 2); }
  },
  school(k) {
    k.box(LAWN, 30, 0.4, 20, 0, 0, 1); k.box('#E3CFA4', 26, 10, 7, 0, 0.4, -4); for (const y of [0.4, 5.2]) for (let i = 0; i < 9; i++) if (i !== 4) k.box('#8A6B52', 1.7, 3, 0.3, -11 + i * 2.75, y + 1, -0.4);
    k.box('#B8694A', 6, 13, 8.4, 0, 0.4, -4); k.add(new THREE.CylinderGeometry(1.5, 1.5, 0.4, 14), C.white, 0, 11, 0.4, 0, Math.PI / 2); k.box(C.dark, 3, 4, 0.3, 0, 0.4, 0.3); k.box('#A8573A', 27, 0.8, 8, 0, 10.4, -4); k.cyl(C.grey, 0.2, 0.2, 13, -10, 0.4, 6, 6); k.box(C.red, 4, 2.4, 0.15, -8, 10.6, 6);
    k.cyl('#C9764F', 7, 7, 0.2, 6, 0.4, 6, 20); k.cyl(LAWN, 5, 5, 0.3, 6, 0.4, 6, 20); tree(k, -13, 9, 0.7);
  },
  factory(k) { // 糖廠、酒廠、文創園區
    for (let i = 0; i < 3; i++) k.slab('#B9805F', [[-4, 0], [4, 0], [4, 7], [-4, 10.6]], 14, -8 + i * 8, 0, -1); for (let i = 0; i < 3; i++) { k.box(C.glass, 0.3, 2.4, 12, -12.1 + i * 8, 7.6, -1); k.box(C.dark, 4, 4.4, 0.4, -8 + i * 8, 0, 6.1); }
    k.cyl(TERRA, 1.9, 1.2, 22, 13, 0, -4, 12); for (const y of [15, 18.5]) k.cyl(C.white, 1.7, 1.6, 1.2, 13, y, -4, 12); k.ball('#EFE9DC', 1.7, 13.6, 24, -4); k.ball('#EFE9DC', 2.3, 15.4, 26.6, -4); k.box(C.wood, 3, 2, 3, 9, 0, 9); k.box(C.wood, 2, 1.6, 2, 6, 0, 9.4);
  },
  museum(k) {
    k.box(C.stone, 28, 1.6, 18); k.box(C.stone, 14, 0.8, 4, 0, 0, 10.4); k.box(C.white, 24, 9, 12, 0, 1.6, -1.6); for (let i = 0; i < 6; i++) k.cyl('#EDE4CF', 0.95, 0.8, 9, -10 + i * 4, 1.6, 6.4, 10); k.box('#E3D7BA', 26, 1.6, 16, 0, 10.6, 0); k.slab('#E9DFC8', [[-13, 0], [13, 0], [0, 5]], 15, 0, 12.2, 0); k.box('#6B4A35', 3.6, 6, 0.4, 0, 1.6, 4.5); k.add(new THREE.CylinderGeometry(1.4, 1.4, 0.4, 14), C.gold, 0, 14, 7.6, 0, Math.PI / 2);
    for (const [x, c] of [[-13, C.red], [13, C.green]]) { k.cyl(C.grey, 0.15, 0.15, 9, x, 0, 9, 6); k.box(c, 1.8, 5, 0.15, x + 1, 3.6, 9); }
  },
  tower(k) { // 大樓
    k.box('#D8CFBC', 20, 4.6, 15); windows(k, 6, 3, 0.8, 7.6, 2, 3, C.glass); k.box('#9FB9BC', 12, 32, 10, -2, 4.6, -1); for (let i = 0; i < 9; i++) k.box(C.white, 12.4, 0.7, 10.4, -2, 7.6 + i * 3.3, -1); for (const x of [-6, -2, 2]) k.box(C.white, 0.5, 32, 10.5, x, 4.6, -1);
    k.box('#C9A673', 6, 22, 9, 6.6, 4.6, -1); for (let i = 0; i < 6; i++) k.box(C.dark, 4.6, 1.3, 9.2, 6.6, 7 + i * 3.4, -1); k.box(TIN, 6, 2, 5, -2, 36.6, -1); k.cyl(C.red, 0.25, 0.15, 6, -2, 38.6, -1, 6); tree(k, -12, 6, 0.7); tree(k, 12.5, 6, 0.7);
  },
  theater(k) {
    k.box('#A8574A', 22, 11, 14, 0, 0, -1); k.slab('#C98D66', [[-11, 0], [11, 0], [11, 3], [5, 3], [3, 7], [-3, 7], [-5, 3], [-11, 3]], 1.4, 0, 11, 5.4); k.box(C.cream, 17, 2.4, 3, 0, 5, 7.4); for (let i = 0; i < 9; i++) k.ball(C.gold, 0.42, -7.6 + i * 1.9, 5, 9); k.box('#6B2A1E', 12, 4.8, 0.4, 0, 0, 6.1);
    k.slab(C.red, [[-6, 0], [-4, 0], [-4.8, 4.6], [-6, 4.6]], 0.3, 0, 0, 6.5); k.slab(C.red, [[6, 0], [4, 0], [4.8, 4.6], [6, 4.6]], 0.3, 0, 0, 6.5); k.ball(C.gold, 1.4, 0, 15, 6.4, 1, 1, 0.3); for (const x of [-7.6, 7.6]) k.box(C.dark, 3, 3.4, 0.3, x, 7.8, 6.1);
  },
  market(k) { // 夜市、市場、商圈
    k.box('#C9BFA8', 26, 0.3, 18); const stall = (x, z, c) => { k.box(C.wood, 6, 2, 3.4, x, 0.3, z); for (const d of [-2.7, 2.7]) k.cyl(C.grey, 0.14, 0.14, 5, x + d, 0.3, z + 1.5, 6); for (let i = 0; i < 6; i++) k.add(new THREE.BoxGeometry(1.15, 0.25, 5), i % 2 ? C.white : c, x - 2.88 + i * 1.15, 5.6, z, 0, 0.24); k.ball('#F3D990', 0.5, x, 4.4, z + 1.8); for (const d of [-1.8, 0, 1.8]) k.ball([C.red, C.gold, LEAF][(d + 1.8) / 1.8 | 0], 0.55, x + d, 2.6, z); };
    stall(-8, -4, C.red); stall(0, -4, C.green); stall(8, -4, C.gold); stall(-5, 5, C.blue); stall(4, 5, C.red); person(k, -1, 0.5, C.blue); person(k, 6, 1, C.green); person(k, -7, 0.8, C.gold);
    for (const x of [-12.4, 12.4]) k.cyl(C.wood, 0.3, 0.3, 11, x, 0, 8, 6); for (let i = 0; i < 9; i++) k.ball(i % 2 ? C.red : '#F3D990', 0.75, -12 + i * 3, 10.6 - Math.sin((i / 8) * Math.PI) * 2, 8);
  },
  park(k) {
    k.cyl(LAWN, 14, 13.4, 0.6, 0, 0, 0, 18); k.cyl(C.stone, 4.4, 4.2, 0.6, 0, 0.6, 0, 6); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.cyl(C.red, 0.35, 0.35, 5, Math.cos(a) * 3.6, 1.2, Math.sin(a) * 3.6, 6); } k.cyl('#4F8F6B', 5.8, 0.4, 3.6, 0, 6.2, 0, 6); k.ball(C.gold, 0.6, 0, 10.2);
    tree(k, -9, -5, 1.3); tree(k, 8.5, -6.5, 1.5); tree(k, 10, 4, 1); tree(k, -8, 6, 1, '#D99AA0'); k.box(C.wood, 3.4, 0.3, 1, 2, 1.6, 9); for (const d of [-1.3, 1.3]) k.box(C.dark, 0.3, 1, 0.9, 2 + d, 0.6, 9); person(k, -2, 9, '#B8694A');
  },
  mountain(k) { // 步道、山
    k.cyl('#7FA076', 15, 1, 19, -2, 0, -3, 7); k.cyl('#93AF80', 10, 0.8, 12, 8, 0, 0, 7); k.cyl('#6F9068', 8, 0.6, 9, -10, 0, 3, 7); k.cyl('#E9E4D4', 3.4, 0.9, 4, -2, 15.2, -3, 7); for (const [x, z, s] of [[-6, 8, 0.8], [3, 9, 0.9], [11, 7, 0.7], [-12, 9, 0.7]]) { k.cyl(C.wood, 0.4 * s, 0.4 * s, 2, x, 0, z, 6); k.cyl('#4F7F5E', 2.4 * s, 0.1, 5 * s, x, 1.6, z, 7); }
    k.cyl(C.wood, 0.3, 0.3, 5, 0, 0, 12, 6); k.box('#C9A673', 4.4, 1.3, 0.3, 0.6, 3.4, 12.2); for (let i = 0; i < 4; i++) k.box('#D9C7A2', 2.6, 0.5, 1.2, -1.5 + i * 0.4, 0.2 + i * 1.1, 9.6 - i * 1.5);
  },
  waterfall(k) {
    k.slab('#8C8F80', [[-13, 0], [13, 0], [10, 17], [4, 20], [-5, 19], [-11, 14]], 8, 0, 0, -4); k.slab('#7FA076', [[-12, 0], [11, 0], [4, 4], [-5, 3]], 9, 0, 17, -4); k.box('#CFE6EC', 5, 18, 0.8, 0, 0.6, 0.6); k.box(C.white, 1.2, 17, 0.5, -1.2, 0.6, 1.2); k.box(C.white, 0.7, 16, 0.5, 1.5, 0.6, 1.2); k.cyl(WATER, 9, 8, 0.6, 0, 0, 5, 16);
    for (const [x, z] of [[-3, 2.5], [0, 3], [3, 2.5]]) k.ball(C.white, 1.3, x, 0.7, z, 1.2, 0.7, 1); for (const [x, z, r] of [[-7.5, 6, 1.7], [7, 8, 1.5], [-4, 10.5, 1.1]]) k.ball('#9A9C8E', r, x, 0.5, z, 1.2, 0.8, 1); tree(k, 12, 4, 0.9); tree(k, -12, 3, 0.9);
  },
  lake(k) { // 湖、水庫、濕地
    k.cyl(LAWN, 15, 14.4, 0.5, 0, 0, 0, 18); k.cyl(WATER, 11.5, 11.5, 0.2, 0, 0.5, 0, 18); k.slab('#B9805F', [[-3, 0.8], [3, 0.8], [2.2, -0.2], [-2.2, -0.2]], 2, -2, 0.7, 1); k.cyl(C.wood, 0.14, 0.14, 5.6, -2, 1.2, 1, 6); k.slab(C.white, [[0, 0], [3.2, 0], [0, 4.8]], 0.2, -1.8, 1.9, 1);
    k.box(C.wood, 2, 0.3, 7, 7, 0.9, 6); for (const [x, z] of [[-11, -7], [-12, -4], [11, -7]]) tree(k, x, z, 0.9); for (let i = 0; i < 7; i++) k.cyl('#7F9A5E', 0.12, 0.08, 2.6 + (i % 3) * 0.6, -9 + (i % 4) * 0.8, 0.5, 6 + (i % 3) * 0.8, 5); k.ball(C.white, 0.7, 4, 1, -3, 1.4, 0.9, 0.8); k.cyl(C.white, 0.18, 0.18, 1.3, 4.8, 1, -3, 5); k.ball(C.white, 0.3, 4.9, 2.4, -3);
  },
  beach(k) {
    k.box(SANDY, 28, 0.5, 18, 0, 0, -1); k.box(WATER, 28, 0.4, 7, 0, 0, 10); for (let i = 0; i < 5; i++) k.ball(C.white, 1.2, -11 + i * 5.5, 0.4, 7, 2, 0.35, 0.6);
    const umb = (x, z, c) => { k.cyl(C.white, 0.18, 0.18, 6, x, 0.5, z, 6); k.cyl(c, 3.6, 0.2, 1.9, x, 5.6, z, 8); k.box(C.white, 1.6, 0.5, 3.4, x + 2.6, 0.7, z + 1); }; umb(-7, 0, C.red); umb(3, 1.5, C.gold);
    for (const [x, z] of [[-11, -6], [10, -6]]) { k.add(new THREE.CylinderGeometry(0.4, 0.7, 10, 7), C.wood, x, 5.4, z, 0, 0, 0.1); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.ball('#5E9A6B', 2.2, x - 0.5 + Math.cos(a) * 2, 10, z + Math.sin(a) * 2, 0.9, 0.25, 0.9); } } k.ball(C.blue, 0.9, 9, 1.2, 3);
  },
  harbor(k) {
    k.box(WATER, 28, 0.4, 18, 0, 0, 2); k.box(C.stone, 28, 2, 6, 0, 0, -8); const boat = (x, z, c) => { k.slab(c, [[-5, 2.8], [5.6, 3.4], [4, 0], [-4, 0]], 3.6, x, 0.4, z); k.box(C.white, 3.6, 2.8, 2.6, x - 1.5, 3.2, z); k.box(C.blue, 2.6, 1, 2.7, x - 1.2, 4.6, z); k.cyl(C.wood, 0.16, 0.16, 6, x + 1.8, 3.2, z, 6); k.ball(C.gold, 0.5, x + 1.8, 9, z); };
    boat(-6, 1, '#2F6E8C'); boat(6, 6, C.red); k.box('#D9C7A2', 11, 5, 5, -6, 2, -8); gable(k, C.tile, 6.4, 12, 2.6, 7, -6, -8, Math.PI / 2); k.cyl(C.white, 1.3, 1, 7, 9, 2, -8, 10); k.cyl(C.red, 1.5, 1.3, 1.6, 9, 9, -8, 10);
  },
  bridge(k) { // 吊橋
    k.box(WATER, 30, 0.3, 13); for (const s of [-1, 1]) { for (const z of [-2, 2]) k.box(C.red, 1.2, 15, 1.2, s * 10, 0, z); k.box(C.red, 1.2, 1.2, 5, s * 10, 13, 0); k.box(C.stone, 5, 4.6, 7, s * 13.5, 0, 0); } k.box('#B08A5E', 30, 0.6, 4, 0, 4.6, 0);
    for (const z of [-2, 2]) for (let i = 0; i <= 12; i++) { const t = i / 12, x = -10 + t * 20, y = 14 - Math.sin(t * Math.PI) * 7.6; k.ball(C.dark, 0.32, x, y, z); k.box(C.dark, 0.16, y - 5, 0.16, x, 5, z); }
  },
  lighthouse(k) { k.cyl(LAWN, 12, 10, 2, 0, 0, 0, 12); k.box(C.white, 9, 5, 6, 5.5, 2, -3); gable(k, C.tile, 7.4, 10, 2.6, 7, 5.5, -3, Math.PI / 2); k.cyl(C.white, 3.4, 2.2, 18, -3, 2, 0, 14); for (const y of [7, 13]) k.cyl(C.red, 3, 2.7, 2.6, -3, y, 0, 14); k.cyl(C.dark, 3.2, 3.2, 0.7, -3, 20, 0, 14); k.cyl('#F3D990', 1.8, 1.8, 3, -3, 20.7, 0, 10); k.cyl(C.red, 2.5, 0.2, 2.4, -3, 23.7, 0, 12); },
  monument(k) { k.box(C.stone, 13, 1, 11); k.box('#BFB59C', 8.4, 1.2, 6.4, 0, 1); k.slab('#8F9189', [[-2.6, 0], [2.6, 0], [2.6, 9], [1.6, 11], [-1.6, 11], [-2.6, 9]], 1.6, 0, 2.2, 0); for (let i = 0; i < 4; i++) k.box(C.gold, 1.1, 1.1, 0.2, 0, 4 + i * 1.7, 0.9); for (const s of [-1, 1]) { k.ball('#A9A79C', 1.2, s * 4.8, 2.2, 3, 1, 1.2, 1); k.ball('#A9A79C', 0.8, s * 4.8, 3.9, 3.3); tree(k, s * 8.5, -2, 0.8); } },
  tomb(k) { k.cyl('#9DB48A', 9, 7.6, 3, 0, 0, -3, 16); k.ball('#8FAB7C', 6, 0, 3, -3.6, 1, 0.55, 0.9); k.box(C.stone, 15, 0.8, 9, 0, 0, 5); k.slab('#B9B2A2', [[-3.6, 0], [3.6, 0], [3.6, 4], [1.6, 5.6], [-1.6, 5.6], [-3.6, 4]], 1.2, 0, 0.8, 3); k.box(C.dark, 2, 3, 0.2, 0, 1.6, 3.7); for (const s of [-1, 1]) { k.box(C.stone, 1.2, 2.6, 1.2, s * 6, 0.8, 7.6); k.ball(C.stone, 0.9, s * 6, 4, 7.6); } tree(k, 11, -5, 0.9); tree(k, -11, -5, 0.9); },
  farm(k) { k.box('#C9B07A', 28, 0.4, 19); for (let i = 0; i < 6; i++) k.box(i % 2 ? '#8FB26E' : '#A9C57E', 12, 0.8, 1.5, 6.5, 0.4, -5 + i * 2.7); k.box('#B5503C', 10, 6.6, 9, -7, 0.4, -3); k.slab('#6B5547', [[-6, 0], [6, 0], [4.4, 3.2], [0, 5.2], [-4.4, 3.2]], 10, -7, 7, -3); k.box(C.white, 4, 4.6, 0.3, -7, 0.4, 1.6); k.cyl(C.white, 2.2, 2.2, 9, 0.6, 0.4, -6, 12); k.ball(C.blue, 2.2, 0.6, 9.4, -6, 1, 0.6, 1); k.ball(C.white, 1.5, -8, 2, 6, 1.4, 1, 1); k.ball(C.dark, 0.7, -5.8, 2.6, 6); tree(k, 12.5, -8, 0.8); },
  hotspring(k) { k.cyl('#A79F8C', 10, 9.6, 1.2, 0, 0, 1, 16); k.cyl('#8FC4C9', 8, 8, 0.4, 0, 1, 1, 16); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.ball('#8C8778', 1.5, Math.cos(a) * 9, 1.2, 1 + Math.sin(a) * 9, 1.2, 0.8, 1); } for (const [x, y, z, r] of [[-3, 5, 0, 1.2], [-2.4, 7.6, 0, 1.6], [2, 6, 2, 1.3], [2.8, 9, 2, 1.8]]) k.ball(C.white, r, x, y, z); k.box('#8A5A3A', 9, 5, 5, 0, 0, -11); gable(k, '#5F6B6A', 7, 11, 3, 5, 0, -11, Math.PI / 2); person(k, 3.5, -1, '#F2C9A0'); },
  tunnel(k) { k.slab('#7FA076', [[-14, 0], [14, 0], [10, 10], [2, 14.5], [-8, 11]], 13, 0, 0, -3, 0, [archHole(0, 8, 0, 4)]); k.slab(C.brick, [[-6, 0], [6, 0], [6, 10], [-6, 10]], 1.4, 0, 0, 3.8, 0, [archHole(0, 7.6, 0, 4)]); k.box(C.dark, 8, 8, 0.4, 0, 0, -7); for (const x of [-1.5, 1.5]) k.box('#6B6B66', 0.4, 0.4, 17, x, 0.2, 3); for (let i = 0; i < 7; i++) k.box(C.wood, 5, 0.25, 0.8, 0, 0, -3 + i * 2.4); tree(k, -11, 7, 0.8); },
  tribe(k) { k.box('#CDB98C', 26, 0.4, 18); const hut = (x, z, s) => { for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(C.wood, 0.3, 0.3, 2.4 * s, x + a * 3 * s, 0.4, z + b * 2.2 * s, 6); k.box('#B08A5E', 8 * s, 3.4 * s, 6 * s, x, 0.4 + 2.2 * s, z); k.slab('#8A6B45', [[-4.6 * s, 0], [4.6 * s, 0], [0, 5 * s]], 9.6 * s, x, 0.4 + 5.4 * s, z, Math.PI / 2); }; hut(-5, -3, 1.1); hut(8, 0, 0.8); for (let i = 0; i < 3; i++) { k.cyl(C.wood, 0.7, 0.7, 6 + i, -11 + i * 1.8, 0.4, 7, 8); k.box(C.red, 1.5, 0.8, 1.5, -11 + i * 1.8, 3, 7); } k.cyl('#6B4A35', 1.5, 0.8, 0.8, 2, 0.4, 7, 7); k.cyl('#E08A3C', 1, 0.1, 2.4, 2, 1.2, 7, 6); tree(k, 12, -7, 0.9); },
};

// YouBike 站：一排橘黃白的腳踏車、停車柱和站牌
POI.youbike = (k) => {
  const Y = '#F5B021', O = '#EE7A1A', W = '#FBF8F0', D = '#3B4240';
  k.box('#D8CFBC', 27, 0.7, 14); k.box('#8E9A97', 26, 0.3, 1.6, 0, 0.7, -5);
  k.box(W, 3.4, 12, 1.6, -11.6, 0.7, -4.6); k.box(Y, 3.9, 3.6, 2, -11.6, 11.6, -4.6); k.box(O, 3.9, 0.9, 2.1, -11.6, 10.8, -4.6); k.box(D, 2.2, 2.6, 0.3, -11.6, 6, -3.7); // 站牌
  k.add(new THREE.TorusGeometry(0.75, 0.2, 5, 12), W, -12.4, 13.4, -3.5); k.add(new THREE.TorusGeometry(0.75, 0.2, 5, 12), W, -10.8, 13.4, -3.5);
  const bar = (c, x, y1, z1, y2, z2, w = 0.55) => { const L = Math.hypot(y2 - y1, z2 - z1); k.add(new THREE.CylinderGeometry(w * 0.56, w * 0.56, L, 10), c, x, (y1 + y2) / 2, (z1 + z2) / 2, 0, Math.PI / 2 - Math.atan2(y2 - y1, z2 - z1)); };
  for (let i = 0; i < 4; i++) {
    const x = -6.6 + i * 5.6; k.rbox('#A9B3B0', 1.3, 3.6, 1.3, x, 0.9, -5, 0.3); k.box(O, 1.4, 0.7, 1.4, x, 4.4, -5); // 停車柱
    for (const z of [-2.7, 4]) { k.add(new THREE.TorusGeometry(2.1, 0.34, 8, 26), D, x, 3.3, z, Math.PI / 2); for (let a = 0; a < 6; a++) k.add(new THREE.CylinderGeometry(0.07, 0.07, 4, 4), '#C9CFCC', x, 3.3, z, 0, (a * Math.PI) / 6); k.add(new THREE.CylinderGeometry(0.45, 0.45, 0.8, 18), W, x, 3.3, z, 0, 0, Math.PI / 2); }
    k.add(new THREE.TorusGeometry(2.6, 0.3, 6, 16, Math.PI * 0.8), Y, x, 3.3, 4, Math.PI / 2, 0, 0.4); k.add(new THREE.TorusGeometry(2.6, 0.3, 6, 16, Math.PI * 0.8), Y, x, 3.3, -2.7, Math.PI / 2, 0, 0.4); // 擋泥板
    bar(W, x, 3.3, 4, 7.6, 2.6, 0.7); bar(W, x, 6.6, 2.8, 3, 0.5, 0.9); bar(W, x, 3, 0.5, 3.3, -2.7); bar(W, x, 3, 0.5, 7, -0.9, 0.7);
    k.ball(D, 0.95, x, 7.4, -1.2, 0.75, 0.4, 1.35); bar(D, x, 7.6, 2.6, 8.7, 2.2); k.box(D, 3.6, 0.5, 0.5, x, 8.6, 2.2); k.rbox(O, 2.3, 1.8, 1.9, x, 6.6, 4.6, 0.3); // 坐墊、龍頭、車籃
  }
};

/* 路邊撿得到的東西：做大一點才看得清楚，只在玩家身邊出現（js/game.js 的 SEE_M） */
const ring = (k, c) => { k.cyl('#FFF3D0', 4.4, 4.4, 0.2, 0, 0.05, 0, 40); k.add(new THREE.TorusGeometry(4.4, 0.3, 10, 48), c, 0, 0.35, 0, 0, Math.PI / 2); };
POI.p_butt = (k) => { // 菸蒂：濾嘴、金線、白紙、捻熄的菸頭
  ring(k, '#BF5B46'); const at = (c, r0, r1, h, t) => k.add(new THREE.CylinderGeometry(r1, r0, h, 28), c, Math.cos(0.5) * t, 1.35, -Math.sin(0.5) * t, 0.5, 0, -Math.PI / 2); // 沿著菸的方向排
  at('#E2A04A', 1.05, 1.05, 2.3, 2.1); at('#F0C98A', 0.72, 0.72, 0.12, 3.3); at('#D9B24A', 1.075, 1.075, 0.22, 0.86); at('#FBF8F0', 1.02, 1.03, 3, -0.7); at('#C9C2B4', 1.0, 1.01, 0.35, -2.35); at('#6B645A', 0.72, 0.98, 0.7, -2.85); at('#3E3A35', 0.4, 0.72, 0.35, -3.35);
  for (let i = 0; i < 5; i++) k.ball('#C98A3A', 0.13, Math.cos(0.5) * (1.4 + i * 0.4) + 0.2 * (i % 2 ? 1 : -1), 2.36, -Math.sin(0.5) * (1.4 + i * 0.4) + 0.25 * (i % 2 ? 1 : -1), 1, 0.35, 1);
  for (const [x, z, r] of [[-3.3, 2.5, 0.34], [-2.5, 2.9, 0.22], [-3.5, 1.3, 0.26], [-2.9, 3.3, 0.16]]) k.ball('#9A9388', r, x, 0.32, z, 1.2, 0.6, 1);
};
POI.p_bottle = (k) => { // 保特瓶：一條曲線轉出來的瓶身、標籤、瓶蓋的直紋
  ring(k, '#4F9A9E'); const B = '#BFE6F0';
  k.lathe(B, [[0, 0.3], [1.35, 0.3], [1.7, 0.6], [1.75, 1.1], [1.62, 1.35], [1.75, 1.6], [1.75, 4.6], [1.62, 4.85], [1.75, 5.1], [1.7, 5.6], [1.45, 6.3], [1, 7], [0.78, 7.5], [0.76, 8]], 0, 0, 0, 36);
  k.lathe('#3F9A63', [[1.8, 2], [1.83, 2.05], [1.83, 4.35], [1.8, 4.4]], 0, 0, 0, 36); k.lathe('#FBF8F0', [[1.85, 2.85], [1.86, 2.9], [1.86, 3.5], [1.85, 3.55]], 0, 0, 0, 36);
  for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(0.42, 0.11, 8, 14, Math.PI * 0.55), '#3F9A63', 0, 3.2, 1.87, 0, 0, (i * Math.PI * 2) / 3); // 回收標誌
  k.lathe('#E9F8FC', [[0.95, 7.55], [1, 7.6], [1, 7.75], [0.95, 7.8]], 0, 0, 0, 28); k.lathe('#2F7FC2', [[0.98, 7.95], [1.02, 8], [1.02, 8.9], [0.92, 9.05], [0, 9.05]], 0, 0, 0, 32); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; k.box('#4A97D6', 0.1, 0.8, 0.1, Math.cos(a) * 1.03, 8.05, Math.sin(a) * 1.03, -a); }
  k.box('#F4FCFE', 0.16, 0.9, 0.05, -0.75, 5.1, 1.52); k.box('#F4FCFE', 0.16, 0.55, 0.05, -0.78, 1.7, 1.55); // 反光
};
POI.p_item = (k) => { // 寶盒：圓角木箱、弧形箱蓋、金屬包角
  ring(k, '#D9A04A'); k.rbox('#B5482E', 5.2, 3, 3.8, 0, 0.3, 0, 0.3); const lid = new THREE.CylinderGeometry(1.9, 1.9, 5.2, 28, 1, false, 0, Math.PI); k.add(lid, '#A03E28', 0, 3.4, 0, 0, 0, Math.PI / 2, 0.95, 1, 1);
  k.rbox('#D9A04A', 5.4, 0.5, 4, 0, 3.05, 0, 0.16); for (const x of [-2.2, 0, 2.2]) { const b = new THREE.CylinderGeometry(1.98, 1.98, 0.6, 28, 1, false, 0, Math.PI); k.add(b, '#E9C46A', x, 3.4, 0, 0, 0, Math.PI / 2, 0.95, 1, 1); k.rbox('#E9C46A', 0.6, 3, 0.2, x, 0.3, 1.92, 0.08); }
  k.rbox('#FBE3A1', 1.5, 1.5, 0.45, 0, 2.3, 2.02, 0.2); k.cyl('#6B4A20', 0.2, 0.2, 0.1, 0, 3, 2.28, 16); k.box('#6B4A20', 0.16, 0.45, 0.06, 0, 2.6, 2.27);
};
POI.p_clue = (k) => { // 線索卷軸：攤開的紙、兩端木軸、問號
  ring(k, '#3E6B4F'); k.rbox('#FBF3DF', 4.2, 5, 0.35, 0, 1.4, 0, 0.12, 0.3); for (const y of [1.2, 6.5]) { k.add(new THREE.CylinderGeometry(0.55, 0.55, 5, 24), '#F0E1BC', 0, y, 0, 0.3, 0, Math.PI / 2); for (const s of [-1, 1]) { k.add(new THREE.CylinderGeometry(0.42, 0.42, 0.7, 20), '#B5482E', s * 2.8 * Math.cos(0.3), y, -s * 2.8 * Math.sin(0.3), 0.3, 0, Math.PI / 2); k.ball('#D9A04A', 0.5, s * 3.25 * Math.cos(0.3), y, -s * 3.25 * Math.sin(0.3)); } }
  k.add(new THREE.TorusGeometry(0.95, 0.25, 10, 28, Math.PI * 1.35), '#3E6B4F', 0.12, 4.75, 0.38, 0.3, 0, -0.55); k.add(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 14), '#3E6B4F', 0.12, 3.5, 0.36, 0.3); k.ball('#3E6B4F', 0.34, 0.12, 2.5, 0.4);
};
// 獅仔的點心：雞蛋糕、烤香腸、紅龜粿
POI.p_cake = (k) => { ring(k, '#E0982B'); k.box('#B5482E', 5.6, 1.6, 4.2, 0, 0.3); k.box('#FBF3DF', 5.8, 0.4, 4.4, 0, 1.8); for (const [x, y, z] of [[-1.5, 3, 0.8], [1.5, 3, 0.8], [-1.5, 3, -1], [1.5, 3, -1], [0, 4.6, 0]]) { k.ball('#F0B24C', 1.45, x, y, z, 1, 0.85, 0.9); k.ball('#FBDD93', 0.9, x, y + 0.65, z + 0.25, 1, 0.6, 1); } };
POI.p_sausage = (k) => { ring(k, '#C8402F'); for (const [x, y] of [[-1.5, 3.2], [1.5, 4]]) { k.cyl('#D9B27A', 0.25, 0.25, 7, x, 0.3, 0, 6); k.cyl('#B8402C', 1.05, 1.05, 3.4, x, y - 1.2, 0, 12); k.ball('#B8402C', 1.05, x, y - 1.2, 0); k.ball('#B8402C', 1.05, x, y + 2.2, 0); for (const h of [-0.6, 0.4, 1.4]) k.box('#6E2418', 1.5, 0.28, 0.4, x, y + h, 0.88); } };
POI.p_kueh = (k) => { ring(k, '#3E6B4F'); k.cyl('#4F8A55', 3.6, 3.6, 0.4, 0, 0.3, 0, 8); k.ball('#D1372F', 2.9, 0, 1.7, 0, 1, 0.55, 0.85); k.ball('#E4574B', 1.7, 0, 2.6, 0, 1, 0.5, 0.8); for (const [x, z] of [[0, 0], [1.1, 0], [-1.1, 0], [0.55, 0.85], [-0.55, 0.85], [0.55, -0.85], [-0.55, -0.85]]) k.ball('#F6C9A8', 0.26, x, 3.4 - Math.hypot(x, z) * 0.18, z); };
POI.p_buddy = (k) => { // 躲在路邊的小獅仔：露出半張臉
  ring(k, '#E0982B'); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; k.ball(i % 2 ? '#D9642F' : '#F0A93C', 1.25, Math.cos(a) * 2.35, 3.6 + Math.sin(a) * 2.35, -0.3); }
  k.ball('#F7E2B8', 2.35, 0, 3.6, 0.5); k.ball('#F7E2B8', 1.7, 0, 1.2, 0, 1.1, 0.9, 1); for (const s of [-1, 1]) { k.ball('#23302A', 0.36, s * 0.95, 4, 2.65); k.ball('#F2A49A', 0.42, s * 1.5, 3.1, 2.35, 1, 0.7, 0.5); k.ball('#F7E2B8', 0.7, s * 1.1, 0.5, 1.4); } k.ball('#8A3422', 0.42, 0, 3.4, 2.95, 1.3, 0.8, 0.8); k.ball('#D13B35', 0.4, 0, 5.2, 2.3);
};

// 小店：同一間店面，屋頂上放一個大招牌，看一眼就知道賣什麼（分組在 js/shop-quiz.js）
const SIGN = {
  noodle: (k) => { k.cyl('#D9503F', 3, 5, 3.6, 0, 9.6, 0, 16); k.cyl('#F6DFA6', 4.7, 4.7, 0.5, 0, 12.9, 0, 16); for (let i = 0; i < 5; i++) k.arc('#EBC36B', 1.3, 0.3, -2.4 + i * 1.2, 13.2, (i % 2) - 0.5, 0.5); for (const x of [1.2, 2.4]) k.add(new THREE.BoxGeometry(0.35, 9, 0.35), C.wood, x, 16, -1, 0, 0.3, -0.5); },
  tea: (k) => { k.cyl('#F6F1E4', 2.7, 3.8, 8, 0, 9.4, 0, 16); k.cyl('#B5763A', 3.2, 3.7, 4.4, 0, 11.4, 0.12, 16); k.cyl('#D9503F', 4.1, 4.1, 0.8, 0, 17.4, 0, 16); k.add(new THREE.CylinderGeometry(0.45, 0.45, 6, 8), '#3E6B4F', 1, 20, 0, 0, 0, -0.2); },
  cake: (k) => { k.cyl('#E9B870', 5, 5, 3, 0, 9.4, 0, 18); k.cyl('#FFF3E0', 5.1, 5.1, 1.1, 0, 12.4, 0, 18); k.cyl('#F0A0A8', 4, 4, 2.2, 0, 13.5, 0, 18); k.ball('#D13B35', 1.3, 0, 16.8); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; k.ball('#FFF3E0', 0.8, Math.cos(a) * 3, 15.9, Math.sin(a) * 3); } },
  herb: (k) => { k.cyl('#7A5437', 3, 4.4, 5, 0, 9.4, 0, 14); k.cyl('#5B3D28', 3.7, 3.7, 0.4, 0, 14.1, 0, 14); k.add(new THREE.CylinderGeometry(0.7, 1.1, 8, 8), '#C9A56A', 1.4, 16.6, 0, 0, 0, -0.4); k.ball(LEAF, 1.5, -2, 14.8, 1); k.ball('#77AD6B', 1.2, -0.4, 15, 1.6); },
  book: (k) => { k.box('#3F7F9E', 8, 1.9, 6, 0, 9.4); k.box('#F6F1E4', 7.6, 1.3, 5.6, 0.4, 9.7, 0.3); k.box('#D9503F', 7.4, 1.9, 5.6, 0.5, 11.3, 0, 0.25); k.box('#F6F1E4', 7, 1.3, 5.2, 0.9, 11.6, 0.3, 0.25); k.box('#E0982B', 6.6, 1.9, 5.2, -0.3, 13.2, 0, -0.2); },
  flower: (k) => { k.cyl('#C96A3C', 2.4, 3.4, 4, 0, 9.4, 0, 14); for (const [x, y, z, c] of [[-2.2, 15.2, 0, '#F0A0A8'], [2.2, 15.4, 0, '#F3D990'], [0, 17, 0, '#D13B35'], [0, 14.8, 2, '#FFF3E0']]) { k.ball(c, 1.7, x, y, z); k.ball(C.gold, 0.6, x, y, z + 1.4); } k.ball(LEAF, 2.4, 0, 14, -1); },
  fruit: (k) => { k.cyl('#C9A56A', 5, 4, 3, 0, 9.4, 0, 14); for (const [x, z, c] of [[-2.4, 0, '#D13B35'], [0, 1.8, '#F0A030'], [2.4, 0, '#7FB05C'], [0, -1.8, '#8A4FB0']]) k.ball(c, 1.9, x, 13.4, z); k.ball('#F0A030', 1.8, 0, 15.6, 0); },
  craft: (k) => { k.cyl('#D9A04A', 3.4, 2, 3, 0, 9.4, 0, 14); k.cyl('#C98A3A', 2, 3.8, 4, 0, 12.4, 0, 14); k.cyl('#E9C77D', 3.8, 2.2, 2.4, 0, 16.4, 0, 14); k.cyl('#3F7F9E', 3.5, 3.9, 0.9, 0, 13.6, 0, 14); },
};
for (const [id, make] of Object.entries(SIGN)) POI[`s_${id}`] = (k) => {
  k.box(C.cream, 12, 9, 9); k.box('#6B4A35', 9.6, 4.4, 0.4, 0, 0, 4.5); for (const x of [-3.2, 3.2]) k.box('#F3D990', 2.6, 2.6, 0.3, x, 1.2, 4.7); k.box('#8A5D19', 12.8, 0.7, 9.8, 0, 9);
  for (let i = 0; i < 9; i++) k.add(new THREE.BoxGeometry(1.4, 0.3, 3.4), i % 2 ? C.white : '#E0982B', -5.6 + i * 1.4, 6, 6, 0, 0.42);
  make(k);
};

/* 路邊的小東西（js/street.js 決定放哪裡）：正面 +z 朝馬路 */
POI.d_tree = (k) => { k.box(C.stone, 3.4, 0.5, 3.4); k.cyl(C.wood, 0.55, 0.42, 4.4, 0, 0.3, 0, 7); k.ball(LEAF, 2.9, 0, 6.2, 0, 1, 0.95, 1); k.ball(LEAF2, 2, 1.3, 7.7, 0.6); k.ball(LEAF, 1.8, -1.5, 7.1, -0.5); };
POI.d_scooter = (k) => { // 一排機車
  for (const [x, c] of [[-3, '#C8402F'], [0, '#5F8FA8'], [3, '#F0E4C8']]) {
    for (const z of [-1.5, 1.6]) k.add(new THREE.CylinderGeometry(0.72, 0.72, 0.45, 10), C.dark, x, 0.72, z, 0, 0, Math.PI / 2);
    k.box(c, 0.8, 0.5, 2.6, x, 0.8, 0); k.box(c, 0.95, 1.1, 1.5, x, 1, -1); k.box(C.dark, 0.9, 0.35, 1.8, x, 2.1, -0.8); k.box(c, 1.1, 1.9, 0.4, x, 0.9, 1.3, 0); k.box(C.dark, 1.9, 0.22, 0.22, x, 2.9, 1.2); k.ball('#FFF3C4', 0.3, x, 2.5, 1.6);
  }
};
POI.d_pole = (k) => { k.cyl('#B9B2A2', 0.42, 0.3, 13, 0, 0, 0, 8); for (let i = 0; i < 3; i++) k.cyl(i % 2 ? C.dark : '#E9C23F', 0.46, 0.46, 0.8, 0, 0.6 + i * 0.8, 0, 8); k.box('#8C8576', 5, 0.35, 0.35, 0, 11.6, 0); k.box('#8C8576', 3.4, 0.3, 0.3, 0, 10.2, 0); for (const x of [-2.2, 0, 2.2]) k.cyl(C.white, 0.22, 0.22, 0.6, x, 11.9, 0, 6); k.cyl('#7D8C88', 0.8, 0.8, 1.9, 1, 7.6, 0.4, 10); };
POI.d_stall = (k) => { // 小吃攤：帆布棚、烤台、紅燈籠
  k.box('#D8D2C2', 5.4, 2.4, 2.6, 0, 0.7, 0); k.box(C.red, 5.5, 1, 0.2, 0, 1.4, 1.35); k.box(C.dark, 4.8, 0.3, 2, 0, 3.1, 0); for (let i = 0; i < 5; i++) k.add(new THREE.CylinderGeometry(0.24, 0.24, 1.5, 7), '#B5482E', -1.6 + i * 0.8, 3.6, 0, 0, Math.PI / 2);
  for (const x of [-2.8, 2.8]) { k.cyl(C.wood, 0.14, 0.14, 6, x, 0, -1.2, 5); k.cyl(C.wood, 0.14, 0.14, 5.4, x, 0, 1.5, 5); k.add(new THREE.CylinderGeometry(0.75, 0.75, 0.35, 10), C.dark, x * 0.7, 0.75, 1.1, 0, 0, Math.PI / 2); }
  for (let i = 0; i < 6; i++) k.add(new THREE.BoxGeometry(1.15, 0.22, 4.4), i % 2 ? C.white : '#D9503F', -2.88 + i * 1.15, 5.9, 0.4, 0, 0.18); k.ball(C.red, 0.6, -2.4, 4.6, 2.2, 0.85, 1.1, 0.85); k.ball(C.red, 0.6, 2.4, 4.6, 2.2, 0.85, 1.1, 0.85); person(k, 0.6, -2.2, '#5F8FA8');
};
POI.d_bus = (k) => { // 公車站牌和候車亭
  k.box(C.stone, 8, 0.4, 3.4); for (const x of [-3.4, 3.4]) k.box(C.green, 0.35, 5, 0.35, x, 0.4, -1); k.box('#BFD9D6', 6.6, 3.2, 0.2, 0, 1.2, -1.1); k.add(new THREE.BoxGeometry(8, 0.35, 3.6), C.green, 0, 5.6, 0.1, 0, 0.08); k.box(C.wood, 5, 0.35, 1.1, 0, 1.7, -0.3); for (const x of [-2, 2]) k.box(C.dark, 0.3, 1.3, 0.8, x, 0.4, -0.3);
  k.cyl(C.dark, 0.16, 0.16, 6.4, 5, 0, 0.8, 6); k.add(new THREE.CylinderGeometry(1.1, 1.1, 0.3, 16), '#3F7F9E', 5, 6.4, 0.9, 0, Math.PI / 2); k.box(C.white, 1.5, 2.2, 0.25, 5, 2.8, 0.9);
};
POI.d_post = (k) => { for (const [x, c] of [[-1.3, '#2F7A4D'], [1.3, '#C8402F']]) { k.box(C.dark, 1.3, 0.8, 1.1, x, 0, 0); k.box(c, 1.9, 3, 1.7, x, 0.8, 0); k.add(new THREE.CylinderGeometry(0.95, 0.95, 1.7, 14, 1, false, 0, Math.PI), c, x, 3.8, 0, 0, Math.PI / 2, Math.PI / 2); k.box(C.dark, 1.2, 0.2, 0.1, x, 3.2, 0.88); k.box(C.white, 1, 0.8, 0.1, x, 1.7, 0.88); } }; // 綠紅兩個郵筒
POI.d_box = (k) => { k.box(C.stone, 4.6, 0.5, 2.8); k.box('#7FA08A', 4, 4, 2.2, 0, 0.5, 0); k.box('#8FB09A', 4.3, 0.35, 2.5, 0, 4.5, 0); k.box('#5F7F6B', 0.12, 3.6, 0.1, 0, 0.7, 1.12); k.ball('#F0A0A8', 0.7, -1, 2.9, 1.1, 1, 1, 0.2); k.ball('#F3D990', 0.5, 1, 2.2, 1.1, 1, 1, 0.2); k.ball('#D13B35', 0.45, 0.9, 3.5, 1.1, 1, 1, 0.2); k.box('#4F8F5E', 0.16, 1.6, 0.1, -1, 0.9, 1.14); }; // 彩繪變電箱
POI.d_bench = (k) => { // 大榕樹下的石桌椅
  k.cyl(C.stone, 4.6, 4.4, 0.6, 0, 0, -1, 16); k.cyl(C.wood, 1.1, 0.8, 4.4, 0, 0.4, -1.6, 8); for (const [x, z, r, y] of [[0, -1.6, 3.6, 6.8], [-2.6, -1, 2.4, 6], [2.6, -1.6, 2.6, 6.2], [0.4, 0.4, 2.2, 6.4]]) k.ball(x ? LEAF : '#5F8A5E', r, x, y, z, 1.1, 0.75, 1); for (const x of [-1, 0.2, 1.3]) k.cyl('#8A6A48', 0.09, 0.09, 2.4, x, 2.8, -0.6, 4);
  k.cyl('#D8CFBC', 1, 1.3, 1.5, 0, 0.6, 2.2, 10); for (const x of [-2.1, 2.1]) k.cyl('#D8CFBC', 0.6, 0.6, 0.9, x, 0.6, 2.2, 8); person(k, -2.1, 2.2, C.blue);
};
POI.d_claw = (k) => { for (const [x, c] of [[-1.5, '#E58FA3'], [1.5, '#6FB0C4']]) { k.box(c, 2.6, 2.2, 2.5, x, 0, 0); k.box('#DDEFF2', 2.3, 2.6, 2.2, x, 2.2, 0); k.box(c, 2.7, 1.1, 2.6, x, 4.8, 0); k.box('#FFF3C4', 1.9, 0.6, 0.1, x, 5.05, 1.35); for (const [a, b, d] of [[-0.6, 0.5, '#F2C766'], [0.5, 0.6, '#D9503F'], [0, -0.3, '#7FB05C']]) k.ball(d, 0.55, x + a, 2.8, b); k.box(C.dark, 1, 0.5, 0.5, x, 1.5, 1.4); } }; // 夾娃娃機
POI.d_lantern = (k) => { for (const x of [-3.4, 3.4]) { k.cyl(C.stone, 0.7, 0.6, 0.8, x, 0, 0, 8); k.cyl(C.red, 0.24, 0.24, 7.4, x, 0.6, 0, 7); } k.box(C.red, 7.6, 0.35, 0.35, 0, 7.8, 0); for (let i = 0; i < 4; i++) { const x = -2.4 + i * 1.6; k.ball(i % 2 ? '#E9A93A' : '#D9402F', 0.72, x, 6.5, 0, 0.85, 1.1, 0.85); k.box(C.gold, 0.3, 0.5, 0.1, x, 5.2, 0); } k.box(C.red, 3.6, 1.2, 0.3, 0, 8.2, 0); k.box(C.gold, 3, 0.6, 0.1, 0, 8.5, 0.2); }; // 廟口燈籠

/* ---------- 把模型拍成地圖上的標記 ---------- */
let studio = null, rest = 0;
// 奶油白底、分類顏色的邊，模型站在上面。景點是圓的；小店（shop）是有條紋遮雨棚的方招牌，有優惠券的（shop='coupon'）多一個紅色「券」
export function poiIcon(kind, color, shop = '') {
  const S = 128;
  if (!studio) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffecc8, 2.2);
    r.setSize(S, S, false); sun.position.set(-0.6, 1, 0.8); scene.add(new THREE.HemisphereLight(0xfff6e2, 0x8a7a5c, 1.9), sun);
    studio = { r, scene, cam: new THREE.PerspectiveCamera(26, 1, 1, 900), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }) };
  }
  clearTimeout(rest);
  rest = setTimeout(() => { studio?.r.dispose(); studio?.r.forceContextLoss(); studio = null; }, 6000);
  const { r, scene, cam, mat } = studio, geo = poiGeometry(kind), m = new THREE.Mesh(geo, mat), cv = document.createElement('canvas'), g = cv.getContext('2d', { willReadFrequently: true });
  geo.computeBoundingSphere();
  const c = geo.boundingSphere, d = c.radius * 4.5;
  cam.position.set(c.center.x + d * 0.36, c.center.y + d * 0.46, c.center.z + d * 0.81); cam.lookAt(c.center);
  scene.add(m); r.render(scene, cam); scene.remove(m);
  cv.width = cv.height = S;
  g.shadowColor = 'rgba(35,48,42,.35)'; g.shadowBlur = 7; g.shadowOffsetY = 3;
  if (shop) {
    g.fillStyle = color; g.beginPath(); g.roundRect(14, 20, 100, 90, 20); g.moveTo(52, 108); g.lineTo(64, 123); g.lineTo(76, 108); g.fill();
    g.shadowColor = 'transparent'; g.fillStyle = '#FBF8F0'; g.beginPath(); g.roundRect(21, 27, 86, 76, 14); g.fill();
    g.drawImage(r.domElement, 17, 18, 94, 94);
    for (let i = 0; i < 7; i++) { const x = 8 + i * 16; g.fillStyle = i % 2 ? '#FBF8F0' : color; g.beginPath(); g.moveTo(x + 1, 12); g.lineTo(x + 15, 12); g.lineTo(x + 16, 28); g.arc(x + 8, 28, 8, 0, Math.PI); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(110,70,15,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(8, 12); g.lineTo(120, 12); g.stroke();
    if (shop === 'coupon') { g.fillStyle = '#C8402F'; g.beginPath(); g.arc(103, 96, 21, 0, 7); g.fill(); g.strokeStyle = '#FBF8F0'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#fff'; g.font = '900 25px "Noto Sans TC", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('券', 103, 98); }
  } else {
    g.fillStyle = color; g.beginPath(); g.arc(64, 64, 55, 0, 7); g.fill();
    g.shadowColor = 'transparent'; g.fillStyle = '#FBF8F0'; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.fill();
    g.drawImage(r.domElement, 2, -2, 124, 124);
  }
  geo.dispose();
  return g.getImageData(0, 0, S, S);
}

/* ---------- 地點 → 模型 ---------- */
// 由上往下比對，先中先贏；名稱比類別準（「某某車站宿舍」要算宿舍）
const BY_NAME = [
  [/瀑布/, 'waterfall'], [/燈塔/, 'lighthouse'], [/隧道|坑道|山洞/, 'tunnel'], [/吊橋|大橋|景觀橋|天空之橋|拱橋|鐵橋|古橋|橋$/, 'bridge'], [/溫泉|湯屋|泡腳/, 'hotspring'], [/宿舍|日式|眷村|故居.*日/, 'japanese'],
  [/教堂|教會|天主堂|聖堂|修道院/, 'church'], [/[宮廟寺]$|[宮廟寺][)）(（]|禪寺|佛寺|精舍|佛堂|慈惠堂|代天府|城隍|媽祖|福德祠|土地公/, 'temple'], [/砲[台臺]|礮臺|城門|古堡|城牆|碉堡|營區|城$/, 'fort'],
  [/車站|驛站|火車頭|捷運站|機場$|轉運站/, 'station'], [/漁港|港口|碼頭|港$|遊艇/, 'harbor'], [/海水浴場|沙灘|海灘|沙洲|海岸|海灣|灣$/, 'beach'], [/水庫|濕地|埤塘|滯洪池|水圳|(湖|潭|埤|溪|池)$|(湖|潭)(風景|畔|濱|公園)/, 'lake'],
  [/老街|街屋|商圈.*老/, 'shophouse'], [/夜市|市場|市集|商圈|美食/, 'market'], [/糖廠|酒廠|菸廠|工廠|觀光工場|窯|鐵工|文創園區|文化創意|產業園區|機廠|電廠/, 'factory'], [/劇場|戲院|劇院|音樂廳|演藝|表演|影城|電影/, 'theater'],
  [/部落|原住民|文化健康站/, 'tribe'], [/農場|牧場|農園|茶園|果園|休閒農業|花海|梯田|莊園|酪農|花市/, 'farm'], [/國小|國中|高中|大學|學校|學院/, 'school'], [/步道|古道|山$|山區|登山|森林|風景區|景觀台|觀景|自然|峽谷|景點|保護區|車道|綠道|風車/, 'mountain'],
  [/公園|植物園|廣場|樂園|遊憩|綠地|花園|動物園/, 'park'], [/博物館|美術館|文化館|紀念館|文學館|展覽館|展示館|故事館|藝術館|圖書館|文物館|科學館|館$/, 'museum'], [/碑$|紀念碑/, 'monument'], [/墓/, 'tomb'], [/大樓|中心|酒店|飯店|百貨|會館|活動中心|旅館|商場|廣播|書店|工作室/, 'tower'],
];
const BY_TYPE = [[/寺廟/, 'temple'], [/教堂/, 'church'], [/祠堂|書院/, 'hall'], [/宅第/, 'courtyard'], [/車站/, 'station'], [/牌坊/, 'gate'], [/城郭|關塞|古戰場/, 'fort'], [/學校/, 'school'], [/產業/, 'factory'], [/墓葬/, 'tomb'], [/碑碣|災難/, 'monument'], [/橋樑/, 'bridge'],
  [/燈塔/, 'lighthouse'], [/堤閘/, 'lake'], [/商店/, 'shophouse'], [/市場/, 'market'], [/戲劇院|集會堂/, 'theater'], [/博物館/, 'museum'], [/衙署|機關|銀行|辦公|官邸|醫院/, 'mansion']];
export function kindOf({ n = '', k = '', t = '' }) {
  if (k === 'youbike') return k;
  if (k === 'spawn') return `p_${t}`; // 菸蒂、保特瓶、寶盒、線索、點心、獅仔
  if (k === 'oldshop' || k === 'shop') return `s_${shopGroup(t)}`;
  const name = String(n).replace(/\s/g, '').replace(/[(（][^)）]*[)）]/g, ''), hit = BY_NAME.find(([re]) => re.test(name)) || (k === 'heritage' && BY_TYPE.find(([re]) => re.test(t)));
  return hit ? hit[1] : k === 'heritage' ? 'mansion' : k === 'culture' ? 'museum' : 'park';
}
export function poiGeometry(kind) { const k = maker(16, 12); POI[kind](k); return k.done(); }

/* ---------- 畫在地圖上（js/city3d.js 的圖層呼叫） ---------- */
export const POI_ZOOM = 15.3;
const MAX = 60, PER_KIND = 70, MAX_BIKE = 24, MAX_DECOR = 34; // 近看時地圖上只有立體模型，沒立起來的就不畫，所以放多一點
const size = (z) => Math.min(2.1, Math.max(0.95, 2 ** ((17.4 - z) * 0.55))); // 拉遠時放大一點才看得清楚
// AI 推薦選中的店家：同一個模型，冷色變藍、暖色變琥珀、亮的地方變白，像稜鏡的光，一眼就和其他店不一樣
function aiPrism(mat) {
  const m = mat.clone();
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { float l = dot(diffuseColor.rgb, vec3(.3, .59, .11));
    float warm = smoothstep(.05, .42, diffuseColor.r - diffuseColor.b);
    vec3 ai = mix(vec3(.02, .05, .14), mix(vec3(.06, .32, 1.), vec3(1., .38, .08), warm), smoothstep(.0, .22, l)); float sh = sin((vViewPosition.x + vViewPosition.y) * .28) * .5 + .5;
    ai = mix(ai, mix(vec3(.62, .82, 1.), vec3(1., .80, .60), sh) + vec3(.10, .05, .12) * sin(sh * 3.14), smoothstep(.34, .78, l));
    diffuseColor.rgb = mix(diffuseColor.rgb, ai, .9); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * .42;');
  };
  m.customProgramCacheKey = () => 'mitu-ai';
  return m;
}
const GHOST = 0.26; // 擋到小人時剩多少（1 = 不透明）
export function poiLayer({ map, scene, mat, getItems, taken, onShow, shrink, street = null, hero = null, plain = () => false, must = () => false }) { // must：一定要立起來的（地標任務的標誌要放在它的屋頂上）
  const meshes = new Map(), kinds = new Map(), dummy = new THREE.Object3D(), M_LAT = 111320;
  let anchor = null, stood = [], squashed = false, key = '', shown = new Set(), src = null, g = 1, wait = 0;
  const aiMat = aiPrism(mat);
  const mesh = (kind, ai = false) => {
    const id = ai ? `${kind}|ai` : kind;
    if (!meshes.has(id)) { const geo = ai ? mesh(kind).geometry : poiGeometry(kind); geo.computeBoundingBox(); const m = new THREE.InstancedMesh(geo, ai ? aiMat : mat, PER_KIND); m.frustumCulled = false; m.visible = false; scene.add(m); meshes.set(id, m); }
    return meshes.get(id);
  };
  const tell = (next) => { if (next.size !== shown.size || [...next].some((id) => !shown.has(id))) { const old = shown; shown = next; onShow(next, old); } };
  /* 半透明：擋到小人的那幾個不跟大家一起畫，單獨畫成淡的。先只畫深度再上色，才不會看到模型裡面 */
  const fades = new Map(), ghosts = [], depth = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
  const blob = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), r = c.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(40,34,22,.5)'); r.addColorStop(0.55, 'rgba(40,34,22,.3)'); r.addColorStop(1, 'rgba(40,34,22,0)'); c.fillStyle = r; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }), 150); shade.frustumCulled = false; shade.visible = false; shade.renderOrder = -1; scene.add(shade);
  // AI 選中的：腳下一圈藍白的光和金色的圈
  const halo = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), r = c.createRadialGradient(64, 64, 6, 64, 64, 63); r.addColorStop(0, 'rgba(90,174,255,.8)'); r.addColorStop(0.62, 'rgba(90,174,255,.45)'); r.addColorStop(1, 'rgba(90,174,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#FFFFFF'; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.stroke(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const rings = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false }), 40); rings.frustumCulled = false; rings.visible = false; rings.renderOrder = -2; scene.add(rings);
  let last = 0;
  function ghost(i) {
    if (!ghosts[i]) { const m = mat.clone(); m.transparent = true; m.depthWrite = false; const a = new THREE.Mesh(undefined, depth), b = new THREE.Mesh(undefined, m); for (const x of [a, b]) { x.frustumCulled = false; x.visible = false; x.matrixAutoUpdate = false; scene.add(x); } a.renderOrder = 1; b.renderOrder = 2; ghosts[i] = { a, b, on: false, plain: m, ai: null }; }
    return ghosts[i];
  }
  const pose = (o, k) => { dummy.position.set(o.x, 0, -o.y); dummy.rotation.y = o.ry || 0; dummy.scale.setScalar((o.f.properties.k === 'spawn' ? g * 1.5 : g) * k); dummy.updateMatrix(); return dummy.matrix; };
  function place(small) { // small：專注模式染過去時，不在路邊的慢慢縮小
    for (const m of meshes.values()) m.count = 0;
    for (const x of ghosts) x.on = false;
    shade.count = 0; rings.count = 0;
    let n = 0;
    for (const o of stood) {
      const ai = !!o.f.properties.ai && (!small?.lit || small.lit(o.f)), m = mesh(o.kind, ai), k = (small ? small(o.f) : 1) * (ai ? 1.18 : 1), a = fades.get(o.f.properties.id) ?? 1;
      if (k <= 0.02) continue;
      if (ai && rings.count < 40) { pose(o, k); dummy.scale.set(13 * g * k, 1, 13 * g * k); dummy.position.y = 0.03; dummy.updateMatrix(); dummy.position.y = 0; rings.setMatrixAt(rings.count++, dummy.matrix); rings.instanceMatrix.needsUpdate = true; }
      if (shade.count < 150 && o.f.properties.k !== 'spawn') { const bb = m.geometry.boundingBox; pose(o, k); dummy.scale.set(Math.max(bb.max.x, -bb.min.x) * g * k * 1.28, 1, Math.max(bb.max.z, -bb.min.z) * g * k * 1.28); dummy.position.y = 0.05; dummy.updateMatrix(); dummy.position.y = 0; shade.setMatrixAt(shade.count++, dummy.matrix); shade.instanceMatrix.needsUpdate = true; }
      if (a < 0.995 && n < 10) { const x = ghost(n++); x.on = true; x.a.geometry = x.b.geometry = m.geometry; if (ai && !x.ai) { x.ai = aiMat.clone(); x.ai.onBeforeCompile = aiMat.onBeforeCompile; x.ai.customProgramCacheKey = aiMat.customProgramCacheKey; x.ai.transparent = true; x.ai.depthWrite = false; } x.b.material = ai ? x.ai : x.plain; x.a.matrix.copy(pose(o, k)); x.b.matrix.copy(dummy.matrix); x.a.matrixWorldNeedsUpdate = x.b.matrixWorldNeedsUpdate = true; x.b.material.opacity = a; continue; }
      if (m.count >= PER_KIND) continue;
      m.setMatrixAt(m.count++, pose(o, k)); m.instanceMatrix.needsUpdate = true;
    }
  }
  // 每一格看誰擋到小人：模型在螢幕上的範圍和小人重疊太多就慢慢變淡，離開再變回來
  function fade(small) {
    const h = hero?.(), now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!h) { if (fades.size) { fades.clear(); place(small); } return; }
    const v = viewOf(map), up = Math.sin((map.getPitch() * Math.PI) / 180); let moving = false, changed = false;
    for (const o of stood) {
      if (o.f.properties.k === 'spawn') continue;
      const id = o.f.properties.id, a = fades.get(id) ?? 1; let to = 1;
      if (Math.hypot(o.x - h.mx(anchor), o.y - h.my(anchor)) < 150) {
        const bb = mesh(o.kind).geometry.boundingBox, s = (v.scale(o.at) * g) / v.mpp;
        if (s) { const p = map.project(o.at), w = Math.max(bb.max.x, bb.max.z * 0.8) * s, top = p.y - bb.max.y * s * up, low = p.y + bb.max.z * s * v.cos * 0.8;
          const ox = Math.min(p.x + w, h.x + h.w) - Math.max(p.x - w, h.x - h.w), oy = Math.min(low, h.y + 6) - Math.max(top, h.y - h.h);
          if (ox > 0 && oy > 0 && (ox * oy) / (2 * h.w * h.h) > (a < 1 ? 0.05 : 0.1)) to = GHOST; }
      }
      if (a === to) continue;
      const next = Math.abs(to - a) < 0.02 ? to : a + (to - a) * Math.min(1, dt * 9);
      if (next === 1) fades.delete(id); else fades.set(id, next);
      changed = true; if (next !== to) moving = true;
    }
    if (changed) place(small);
    if (moving) map.triggerRepaint();
  }
  // 面向馬路；模型壓到馬路時往後退一點
  function face(o, c) {
    if (!street || o.f.properties.k === 'spawn') return true;
    const w = street.near(o.at, c);
    if (w === null) return false;
    if (w) { const back = Math.max(0, Math.min(8 * g, 9 * g + 3 - (w.nx * w.x + w.ny * w.y))); o.x -= w.nx * back; o.y -= w.ny * back; o.ry = Math.atan2(w.nx, -w.ny); }
    return true;
  }
  function pick(on) {
    const z = map.getZoom(), items = on && z >= POI_ZOOM ? getItems() : [];
    if (!items.length) { key = ''; stood = []; for (const m of meshes.values()) m.count = 0; for (const x of ghosts) x.on = false; tell(new Set()); return false; }
    const c = map.getCenter(), cos = Math.cos((c.lat * Math.PI) / 180), k = `${Math.round(c.lng * cos * 4000)},${Math.round(c.lat * 4000)},${Math.round(z * 5)}`; // 走約 25 公尺才重挑
    const small = shrink?.();
    if (!small && squashed) { squashed = false; key = ''; }
    if (wait && performance.now() > wait) { wait = 0; key = ''; } // 剛才圖磚還沒載好，再排一次
    if (k === key && src === items) { if (small) { squashed = true; place(small); } fade(small); return stood.length > 0; }
    key = k; src = items; anchor = [c.lng, c.lat]; g = size(z);
    const far = Math.min(900, 260 * 2 ** (17.6 - z)), near = [], xy = ([lng, lat]) => [(lng - c.lng) * M_LAT * cos, (lat - c.lat) * M_LAT];
    for (const f of items) {
      const [x, y] = xy(f.geometry.coordinates);
      if (Math.abs(x) < far && Math.abs(y) < far) near.push({ f, x, y, d: Math.hypot(x, y), at: f.geometry.coordinates });
    }
    const rank = (o) => (o.f.properties.ai ? 0.05 : must(o.at) ? 0 : 1) * o.d * ({ youbike: 0.55, heritage: 0.7 }[o.f.properties.k] || 1); // 太擠時，YouBike 站和古蹟先立起來
    near.sort((a, b) => rank(a) - rank(b));
    const put = [], gap = 25 * g; let bikes = 0, rest = 0, ready = true;
    for (const o of near) {
      const p = o.f.properties, bike = p.k === 'youbike';
      if (p.k === 'spawn') { o.kind = kindOf(p); put.push(o); continue; }
      if (bike ? bikes >= MAX_BIKE : rest >= MAX) continue;
      if (taken(o.at, p.n)) continue; // 那裡已經有特色地標
      if (put.some((q) => q.f.properties.k !== 'spawn' && Math.hypot(q.x - o.x, q.y - o.y) < (bike ? gap * 0.6 : gap * 0.8))) continue; // 太擠
      if (!face(o, anchor)) ready = false;
      if (put.some((q) => q.f.properties.k !== 'spawn' && Math.hypot(q.x - o.x, q.y - o.y) < (bike ? gap * 0.7 : gap))) continue;
      if (!kinds.has(p.id)) kinds.set(p.id, kindOf(p));
      o.kind = kinds.get(p.id);
      if (bike) bikes++; else rest++;
      put.push(o);
    }
    const names = new Set(put.map((o) => o.f.properties.id));
    if (street && z >= 16.2 && !plain()) { // 路邊的小東西：近看才有，擠到店家或撿得到的東西就不放
      const tag = (o) => { const [x, y] = xy(o.f.geometry.coordinates); return { ...o, x, y, at: o.f.geometry.coordinates, d: Math.hypot(x, y) }; };
      let real = 0; // 真的公車站牌、郵局先放，裝飾再補空位
      for (const o of street.stops(anchor, Math.min(far, 420)).map(tag).sort((a, b) => a.d - b.d)) { if (real >= 18) break; if (put.some((q) => Math.hypot(q.x - o.x, q.y - o.y) < (q.f.properties.k === 'spawn' ? 7 : 13) * g)) continue; put.push(o); real++; }
      let n = 0;
      const list = street.decor(anchor, Math.min(far, 230)).map((o) => { const [x, y] = xy(o.f.geometry.coordinates); return { ...o, x, y, at: o.f.geometry.coordinates, d: Math.hypot(x, y) }; }).sort((a, b) => a.d - b.d);
      for (const o of list) { if (n >= MAX_DECOR) break; if (taken(o.at, '') || put.some((q) => Math.hypot(q.x - o.x, q.y - o.y) < (q.f.properties.k === 'spawn' ? 9 : q.f.properties.k === 'decor' ? 11 : 16) * g)) continue; put.push(o); n++; }
    }
    if (!ready) wait = performance.now() + 900;
    stood = put; place(small); squashed = !!small; fade(small);
    tell(names);
    return put.length > 0;
  }
  // 點到哪一個模型：看模型在螢幕上的範圍（小東西至少留 44 像素好按），疊在一起時選最前面的
  function hit(pt) {
    if (!anchor || !stood.length) return null;
    const v = viewOf(map), up = Math.sin((map.getPitch() * Math.PI) / 180), cos = Math.cos((anchor[1] * Math.PI) / 180); let best = null, low = -Infinity;
    for (const o of stood) {
      const at = [anchor[0] + o.x / M_LAT / cos, anchor[1] + o.y / M_LAT], s = (v.scale(at) * g) / v.mpp;
      if (!s) continue;
      const bb = mesh(o.kind).geometry.boundingBox, p = map.project(at), w = Math.max(22, bb.max.x * s), h = Math.max(44, bb.max.y * s * up + 10);
      if (Math.abs(pt.x - p.x) <= w && pt.y <= p.y + 14 && pt.y >= p.y - h && p.y > low) { low = p.y; best = o; }
    }
    return best;
  }
  // 這個座標上的模型：真正站的位置（可能為了讓開馬路往後退過）和屋頂多高（公尺）；沒立起來就回傳 null
  function roof([lng, lat]) {
    const o = anchor && stood.find((s) => !['spawn', 'decor', 'youbike'].includes(s.f.properties.k) && Math.abs(s.at[0] - lng) < 0.0001 && Math.abs(s.at[1] - lat) < 0.0001);
    return o ? { at: [anchor[0] + o.x / (M_LAT * Math.cos((anchor[1] * Math.PI) / 180)), anchor[1] + o.y / M_LAT], h: mesh(o.kind).geometry.boundingBox.max.y * g } : null;
  }
  return { pick, hit, roof, anchor: () => anchor, show: (v) => { for (const m of meshes.values()) m.visible = v && m.count > 0; shade.visible = v && shade.count > 0; rings.visible = v && rings.count > 0; for (const x of ghosts) x.a.visible = x.b.visible = v && x.on; }, stood: () => stood, fades };
}
