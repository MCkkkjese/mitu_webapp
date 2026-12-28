/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  立體地圖：立起來的樓房＋特色地標（22 縣市各一個，再加幾個大家都認得的）＋其他景點的公版模型（js/poi3d.js）；平面模式不會載入
  - 樓房：用地圖資料的樓高（render_height），太高的壓矮才不會擋住小人；很多縣市只有預設高度，看起來會差不多高
  - 地標：Three.js 手刻，一個一個函式，單位是公尺（示意大小，不是真實比例）；每個合併成一個模型，一次畫完
    模型的 +z 朝南（地圖預設從南往北看，看到的就是正面）；要加新地標就在 LANDMARKS 加一行
  - 地標會從迷霧裡露出來：js/fog.js 用 peeks() 知道要擦掉哪裡
*/
import * as THREE from './vendor/three/three.module.js';
import { viewOf } from './look.js';
import { maker, archHole, C } from './city3d-kit.js';
import { poiLayer } from './poi3d.js';

/* ---------- 特色地標 ---------- */
const M = {
  taipei101(k) { k.cyl(C.deep, 21, 15, 20, 0, 0, 0, 4, Math.PI / 4); for (let i = 0; i < 8; i++) { k.cyl(C.jade, 11, 15, 7.4, 0, 20 + i * 8, 0, 4, Math.PI / 4); k.cyl(C.gold, 15.6, 15.6, 0.7, 0, 27.3 + i * 8, 0, 4, Math.PI / 4); } k.cyl(C.deep, 9, 8, 6, 0, 84, 0, 4, Math.PI / 4); k.cyl(C.jade, 5.5, 3.6, 6, 0, 90, 0, 4, Math.PI / 4); k.cyl(C.gold, 1, 0.3, 15, 0, 96, 0, 6); },
  queenhead(k) { k.cyl(C.sand, 15, 9, 5, 0, 0, 0, 9); k.cyl(C.sand, 7, 3.4, 9, 0, 5, 0, 9); k.cyl(C.sand, 3.4, 4.4, 9, 0.4, 14, 0, 9); k.ball('#A98455', 8, -0.5, 28, 0, 1.15, 0.92, 0.95); k.ball('#A98455', 6.5, -6.5, 33, 0, 1.15, 0.8, 0.85); k.cyl('#A98455', 2.6, 0.6, 6, 8, 25, 0, 7); k.ball('#94714A', 3, -11, 37, 0); },
  fortgate(k) { k.slab(C.stone, [[-21, 0], [21, 0], [18.5, 20], [-18.5, 20]], 12, 0, 0, 0, 0, [archHole(0, 9, 0, 6.5)]); for (let i = -4; i <= 4; i++) k.box(C.stone, 3, 3.2, 12, i * 4.3, 20, 0); k.box(C.cream, 11, 3.4, 0.6, 0, 14, 6.2); k.box(C.dark, 8, 1.4, 0.3, 0, 15, 6.6); k.box(C.dark, 9, 0.4, 11, 0, 0, 0); k.cyl(C.wood, 0.4, 0.4, 14, 14, 23, 0, 6); k.box(C.red, 7, 4.5, 0.4, 17.8, 32, 0); },
  controltower(k) { k.box(C.white, 30, 8, 18); k.box(C.glass, 28, 3, 18.4, 0, 3, 0); k.cyl(C.white, 5.5, 4.4, 30, 0, 8, 0, 12); k.cyl(C.blue, 5, 5, 1.2, 0, 26, 0, 12); k.cyl(C.white, 5, 9, 4, 0, 38, 0, 12); k.cyl(C.glass, 9, 10.4, 5.5, 0, 42, 0, 12); k.cyl(C.white, 10.8, 8, 2, 0, 47.5, 0, 12); k.cyl(C.red, 0.4, 0.3, 9, 0, 49.5, 0, 6); k.add(new THREE.ConeGeometry(1.7, 5, 8), C.white, 21.5, 24, 13, 0, 0, -Math.PI / 2); k.add(new THREE.CylinderGeometry(1.7, 1.7, 14, 10), C.white, 12, 24, 13, 0, 0, Math.PI / 2); k.box(C.blue, 4, 0.5, 17, 12, 24, 13, 0.25); k.box(C.blue, 3, 5, 0.6, 6, 25, 13); },
  station(k) { k.box('#C9B48E', 48, 13, 16); for (let i = -5; i <= 5; i++) if (Math.abs(i) > 1) { k.box(C.dark, 2.2, 6, 0.4, i * 4.2, 4, 8.1); } k.slab('#7C6A55', [[-25, 0], [25, 0], [20, 8], [-20, 8]], 18, 0, 13, 0); k.box('#D6C39E', 14, 22, 18, 0, 0, 1); k.slab(C.dark, [[-3, 0], [3, 0], [3, 7], [-3, 7]], 0.5, 0, 0, 10.2); k.slab('#7C6A55', [[-8, 0], [8, 0], [0, 9]], 19, 0, 22, 1); k.box('#D6C39E', 8, 12, 8, 0, 24, 1); k.add(new THREE.CylinderGeometry(2.8, 2.8, 0.5, 18), C.white, 0, 31, 5.3, 0, Math.PI / 2); k.box(C.dark, 0.5, 2.2, 0.3, 0, 31, 5.7); k.box(C.dark, 1.8, 0.5, 0.3, 0.8, 30.8, 5.7); k.cyl('#5C6E63', 6, 0.4, 11, 0, 36, 1, 4, Math.PI / 4); },
  oldstreet(k) { for (let i = 0; i < 4; i++) { const x = -21 + i * 14; k.slab(C.brick, [[-7, 0], [7, 0], [7, 15], [-7, 15]], 14, x, 0, 0, 0, [archHole(0, 8.6, 0, 5)]); k.box(C.dark, 9, 9, 0.6, x, 0, -5); for (const d of [-3.4, 0, 3.4]) k.box(C.cream, 2, 3, 0.4, x + d, 10.4, 7.1); const s = new THREE.Shape(); s.moveTo(-7, 0); s.lineTo(7, 0); s.lineTo(7, 3); s.quadraticCurveTo(4, 3, 3.4, 6); s.quadraticCurveTo(0, 9.5, -3.4, 6); s.quadraticCurveTo(-4, 3, -7, 3); const g = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false }); k.add(g, i % 2 ? C.cream : '#A65B3F', x, 15, 5.6); k.ball(C.gold, 1.5, x, 19.6, 7.4, 1, 1, 0.4); k.box(C.stone, 1, 15, 1.4, x - 7, 0, 7); } },
  brokenbridge(k) { const pier = (x, h, w = 7) => { k.box(C.brick, w, h, 7, x); k.box('#D2B08E', w + 1.4, 1.6, 8.2, x, h * 0.62, 0); }; const span = (x) => k.slab(C.brick, [[-7, 0], [7, 0], [7, 13], [-7, 13]], 7, x, 20, 0, 0, [archHole(0, 9.6, 0, 3)]); for (const x of [-35, -21, -7]) pier(x, 33); span(-28); span(-14); k.slab(C.brick, [[0, 0], [5, 6], [3, 13], [0, 13]], 7, -3.5, 20, 0); pier(12, 26); k.slab(C.brick, [[-3.5, 0], [3.5, 0], [1, 5], [-3.5, 3]], 7, 12, 26, 0); pier(28, 31); k.slab(C.brick, [[0, 0], [-6, 6], [-4, 11], [0, 13]], 7, 28, 18, 0); for (const [x, z] of [[-14, 9], [4, 8], [20, 9]]) k.ball('#6F9169', 4.5, x, 2, z, 1.3, 0.8, 1); },
  opera(k) { const vase = (x, w) => { const p = new THREE.Path(); p.moveTo(x - w, 0); p.bezierCurveTo(x - w * 0.5, 7, x - w * 0.35, 11, x - w * 0.95, 24); p.lineTo(x + w * 0.95, 24); p.bezierCurveTo(x + w * 0.35, 11, x + w * 0.5, 7, x + w, 0); p.closePath(); return p; }; const holes = [vase(-13, 7), vase(5, 8), vase(21, 5)]; k.box(C.glass, 56, 26, 18, 0, 0, -1); k.slab(C.white, [[-29, 0], [29, 0], [29, 28], [-29, 28]], 1.6, 0, 0, 9, 0, holes); k.slab(C.white, [[-29, 0], [29, 0], [29, 28], [-29, 28]], 1.6, 0, 0, -11); for (const x of [-28.4, 28.4]) k.box(C.white, 1.4, 28, 20, x, 0, -1); k.box('#E6E0D0', 58, 1, 21.6, 0, 27, -1); k.cyl(C.white, 4.5, 6.5, 6, -10, 28, -2, 14); k.cyl(C.white, 3.6, 5, 5, 11, 28, -3, 14); for (let i = 0; i < 4; i++) k.ball('#7FA37C', 2.2, -20 + i * 13, 2, 14); },
  buddha(k) { k.cyl(C.stone, 17, 15, 4, 0, 0, 0, 16); k.cyl('#C98B7A', 13, 16, 4, 0, 4, 0, 16); const b = C.bronze; k.ball(b, 13, 0, 11, 1.5, 1.12, 0.42, 0.85); k.cyl(b, 10, 7.2, 16, 0, 10, 0, 14); k.ball(b, 7.6, 0, 25, 0, 1.12, 0.6, 0.8); for (const s of [-1, 1]) { k.add(new THREE.CylinderGeometry(2.4, 2.8, 14, 9), b, s * 8.6, 19, 2, 0, -0.35, s * 0.2); k.ball(b, 1.1, s * 5, 33, 0, 0.6, 1.9, 0.8); } k.ball('#6E5A45', 3.6, 0, 13.4, 9, 1.3, 0.6, 0.8); k.cyl(b, 2.8, 2.8, 3, 0, 27.5, 0, 10); k.ball(b, 5, 0, 34, 0, 1, 1.12, 1); k.ball('#40362C', 5.3, 0, 36, -0.6, 1, 0.85, 1); k.ball('#40362C', 2.4, 0, 41, -0.4); k.ball(C.gold, 0.6, 0, 36.2, 5); },
  cien(k) { k.box(C.stone, 26, 4, 26); k.box(C.white, 24, 1, 24, 0, 4, 0); k.pagoda(9, 7.6, 5.4, C.red, '#5E7F6B', 0, 5, 0, 0.955); },
  chaotian(k) { k.box(C.stone, 46, 2.4, 26); k.box(C.red, 40, 10, 18, 0, 2.4, 0); for (const x of [-18, -11, -4.5, 4.5, 11, 18]) k.cyl(C.stone, 0.9, 0.9, 10, x, 2.4, 11, 8); for (const x of [-14.5, 0, 14.5]) k.box(C.dark, 5, 7, 0.4, x, 2.4, 9.1); k.roof(C.tile, 13, 25, 4.5, 12.6, -16, 0); k.roof(C.tile, 13, 25, 4.5, 12.6, 16, 0); k.roof(C.tile, 22, 26, 6, 15, 0, 0); k.box(C.red, 13, 5, 9, 0, 20, 0); k.roof(C.tile, 18, 13, 5.5, 25, 0, 0); for (const s of [-1, 1]) { k.ball(C.jade, 1.3, s * 5, 33, 0, 2.4, 0.8, 0.8); k.cyl(C.stone, 1.6, 1.2, 4, s * 9, 0, 17, 8); k.ball(C.stone, 1.8, s * 9, 5, 17); } k.ball(C.gold, 1.4, 0, 33.4, 0); k.cyl(C.gold, 2, 2.6, 3, 0, 0, 18, 10); },
  suntower(k) { k.cyl(C.stone, 14, 13, 3, 0, 0, 0, 16); k.box('#A9744E', 13, 50, 13, 0, 3, 0); for (let i = 1; i < 10; i++) k.box('#8B5B3B', 13.4, 0.6, 13.4, 0, 3 + i * 5, 0); k.slab('#5A3B28', [[-2.2, 0], [1.8, 6], [-0.8, 12], [2.4, 20], [-1.2, 28], [1.4, 35], [0, 42], [-2.6, 35], [-3.8, 27], [-0.8, 20], [-3.6, 12], [-1.4, 6], [-3.4, 0]], 0.6, 0.6, 6, 6.7); k.box(C.glass, 12, 4, 12, 0, 53, 0); k.box('#8B5B3B', 14.5, 1.2, 14.5, 0, 57, 0); k.cyl(C.gold, 0.3, 0.3, 6, 0, 58, 0, 6); },
  shoe(k) { const s = new THREE.Shape(); s.moveTo(-17, 30); s.bezierCurveTo(-10, 31, -6, 24, 0, 13); s.bezierCurveTo(5, 6, 12, 5, 19, 5); s.quadraticCurveTo(25, 4.5, 25, 0); s.lineTo(9, 0); s.bezierCurveTo(-1, 2, -7, 11, -11.5, 16); s.lineTo(-13.6, 0); s.lineTo(-16.4, 0); s.bezierCurveTo(-16, 12, -20, 22, -17, 30); const g = new THREE.ExtrudeGeometry(s, { depth: 11, bevelEnabled: true, bevelSize: 0.8, bevelThickness: 1.4, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -5.5); k.cyl(C.stone, 30, 29, 1.6, 3, 0, 0, 24); k.add(g, '#5FA9CC', 0, 1.6, 0); for (let i = 0; i < 6; i++) k.box('#BFE0EA', 0.5, 0.6, 14.4, -14 + i * 2.6, 28 - i * i * 0.62, 0); k.ball(C.white, 2, 17, 8, 0, 1.6, 0.8, 1.6); },
  chihkan(k) { k.box(C.brick, 38, 6, 28); k.box(C.stone, 9, 3, 6, 0, 0, 16); k.box(C.white, 27, 9, 18, 0, 6, 0); for (const x of [-13.5, -8, -3, 3, 8, 13.5]) for (const z of [-11.5, 11.5]) k.cyl(C.red, 0.7, 0.7, 9, x, 6, z, 8); for (const x of [-9, 0, 9]) k.box(C.red, 4, 6.5, 0.4, x, 6, 9.1); k.roof(C.tile, 32, 26, 5, 15.4); k.box(C.white, 18, 7, 12, 0, 20, 0); k.box(C.green, 19.4, 1.8, 13.6, 0, 20.4, 0); for (const x of [-9, -3, 3, 9]) k.cyl(C.red, 0.6, 0.6, 7, x, 20, 6.8, 8); k.roof(C.tile, 23, 17, 6, 27.4); },
  dragontiger(k) { for (const s of [-1, 1]) { k.box(C.stone, 17, 2, 17, s * 15, 0, -4); k.pagoda(7, 5.6, 5.4, '#D9A04A', '#BF5B46', s * 15, 2, -4, 0.96); } k.box(C.stone, 50, 1.4, 5, 0, 0, 8); const g = '#4F8F5E'; for (let i = 0; i < 6; i++) k.ball(g, 3 - i * 0.22, -13 - i * 3, 4 + Math.sin(i * 1.4) * 1.6, 10, 1.2, 1, 1); k.ball(g, 4, -9, 6.5, 12, 1.1, 1, 1.2); k.box(C.red, 4, 1.6, 2.4, -8.6, 4.2, 16); for (const s of [-1, 1]) { k.ball(C.white, 0.9, -9 + s * 2, 9, 15); k.cyl(C.gold, 0.5, 0.1, 4, -9 + s * 2, 9.5, 11, 6); } const o = '#E0A03C'; k.ball(o, 4, 21, 5, 10, 1.8, 1, 1); k.ball(o, 4, 12, 7, 12); k.box(C.red, 3.6, 1.6, 2, 12, 4.4, 15.4); for (const s of [-1, 1]) { k.ball(o, 1.3, 12 + s * 2.8, 10.6, 11); k.ball(C.dark, 0.7, 12 + s * 1.6, 8.4, 15.4); } for (let i = 0; i < 4; i++) k.box(C.dark, 0.8, 5, 8.3, 17 + i * 3, 3.4, 10); },
  lighthouse(k) { k.box(C.white, 34, 7, 15, 9, 0, -6); k.box('#8F8A7E', 36, 1, 17, 9, 7, -6); for (const x of [2, 9, 16, 22]) k.box(C.dark, 2.4, 3, 0.4, x, 2.4, 1.7); k.cyl(C.stone, 11, 10.5, 2.4, -10, 0, 2, 16); k.cyl(C.white, 6, 4.2, 30, -10, 2.4, 2, 16); k.cyl(C.dark, 6, 6, 1, -10, 32.4, 2, 16); k.cyl(C.glass, 3.4, 3.4, 5, -10, 33.4, 2, 12); k.cyl(C.dark, 4.4, 0.6, 4, -10, 38.4, 2, 12); k.ball(C.gold, 1.7, -10, 36, 2); k.cyl(C.dark, 0.25, 0.25, 3, -10, 42, 2, 6); },
  lanyang(k) { k.box(C.blue, 60, 0.6, 26, 0, 0, 8); k.slab('#8E8A7E', [[-26, 0], [24, 0], [24, 31], [16, 33]], 20, 0, 0, -3); k.slab('#A9A494', [[-20, 0], [2, 0], [2, 12]], 24, 14, 0, -1); k.slab(C.glass, [[-16, 0], [14, 0], [14, 24]], 20.6, 4, 0.4, -3); for (let i = 0; i < 6; i++) k.slab('#6F6B61', [[-16 + i * 5, 2 + i * 4.6], [-15 + i * 5, 2 + i * 4.6], [14, 28 - i], [14, 27 - i]], 0.4, 4, 0, 7.6); for (const [x, z] of [[-23, 14], [-14, 17], [12, 16]]) k.ball(C.stone, 1.8, x, 1, z, 1.6, 0.7, 1); },
  tarokogate(k) { for (const x of [-20, -8, 8, 20]) { k.cyl(C.stone, 2, 1.8, 3, x, 0, 0, 10); k.cyl(C.red, 1.4, 1.4, Math.abs(x) > 10 ? 18 : 23, x, 2, 0, 10); } for (const s of [-1, 1]) { k.box(C.green, 13, 3, 2.4, s * 14, 16, 0); k.roof('#4F8F6B', 16, 8, 4, 20.4, s * 14, 0); } k.box(C.green, 18, 5, 2.6, 0, 19.5, 0); k.box(C.white, 13, 3, 0.4, 0, 20.5, 1.5); k.box(C.dark, 9.5, 1.2, 0.3, 0, 21.4, 1.8); k.roof('#4F8F6B', 21, 10, 5.4, 25.4); for (const [x, y, r] of [[-31, 7, 12], [32, 9, 14], [27, 4, 9]]) k.ball('#93A08E', r, x, y * 0.4, -10, 1, 1.4, 0.8); },
  eightarch(k) { k.box('#7FB2CA', 92, 0.5, 26); for (let i = 0; i < 8; i++) { const x = -35 + i * 10, h = 1 + 0.35 * Math.sin((i / 7) * Math.PI); k.arc('#D8CBB0', 5, 1.5, x, 0.6, 0, 0, h * 1.2); k.arc('#C9674A', 5.2, 0.7, x, 1.8, 2, 0, h * 1.2); k.arc('#C9674A', 5.2, 0.7, x, 1.8, -2, 0, h * 1.2); k.box('#B9A98B', 2.4, 3, 5, x - 5, 0, 0); } k.ball('#77906F', 9, 48, 2, -4, 1.1, 1.2, 1); k.ball('#8A8672', 7, 56, 1, 2, 1, 1.5, 1); k.ball('#8A8672', 5, 43, 1, 5); },
  penghubridge(k) { k.box('#7FB2CA', 80, 0.5, 26); k.box(C.stone, 78, 1.6, 9, 0, 6, 0); for (let i = -4; i <= 4; i++) k.box(C.grey, 2, 6, 7, i * 9, 0, 0); for (const s of [-1, 1]) { k.box('#E6DEC8', 78, 1, 0.5, 0, 7.6, s * 4.2); k.box(C.white, 3, 24, 3, s * 10, 7, 0); } const a = new THREE.Shape(); a.absarc(0, 0, 14, 0, Math.PI, false); a.absarc(0, 0, 10.4, Math.PI, 0, true); const g = new THREE.ExtrudeGeometry(a, { depth: 5, bevelEnabled: false, curveSegments: 18 }); g.translate(0, 0, -2.5); k.add(g, '#4F93B5', 0, 24, 0); k.box('#4F93B5', 3.6, 17, 5, -12.2, 7, 0); k.box('#4F93B5', 3.6, 17, 5, 12.2, 7, 0); k.box(C.white, 15, 4, 0.6, 0, 29, 3); k.box(C.dark, 11, 1.4, 0.3, 0, 30.3, 3.4); },
  juguang(k) { k.box(C.stone, 42, 9, 28); k.slab(C.dark, [[-3, 0], [3, 0], [3, 6], [-3, 6]], 0.5, 0, 0, 14.2); for (const s of [-1, 1]) k.box('#BFB59C', 5, 1.6, 20, s * 12, 9, 5); k.box(C.white, 30, 8, 18, 0, 9, 0); for (const x of [-14, -7, 0, 7, 14]) k.cyl(C.red, 0.8, 0.8, 8, x, 9, 10.6, 8); k.roof('#4F8F6B', 34, 24, 4, 17.4); k.box(C.white, 22, 7, 13, 0, 20.6, 0); for (const x of [-10, -3.5, 3.5, 10]) k.cyl(C.red, 0.7, 0.7, 7, x, 20.6, 7.6, 8); k.roof('#4F8F6B', 26, 18, 6, 28); },
  mazu(k) { k.cyl('#8FA08A', 20, 13, 7, 0, 0, 0, 12); k.cyl(C.stone, 10, 9, 5, 0, 7, 0, 12); k.cyl(C.white, 7.2, 4.6, 24, 0, 12, 0, 14); k.ball(C.white, 5.4, 0, 34, 0, 1.15, 0.9, 0.9); for (const s of [-1, 1]) k.add(new THREE.CylinderGeometry(1.6, 3, 13, 9), C.white, s * 5.2, 29, 1.6, 0, -0.3, s * 0.28); k.box('#E3D9BF', 1.6, 7, 1, 0, 28, 5.6); k.ball(C.cream, 3.2, 0, 41, 0, 1, 1.1, 1); k.box(C.white, 8.4, 1, 5.4, 0, 44, 0.4); k.cyl(C.white, 3.4, 2.8, 2.6, 0, 42.6, -0.3, 10); for (let i = -3; i <= 3; i++) k.cyl('#E9DDBE', 0.22, 0.22, 3, i * 1.2, 41, 3, 5); },
  ckshall(k) { for (let i = 0; i < 3; i++) k.box(C.white, 46 - i * 7, 4, 46 - i * 7, 0, i * 4, 0); k.box('#D9A9A0', 8, 12.2, 14, 0, 0, 17); k.box(C.white, 24, 15, 24, 0, 12, 0); k.slab(C.dark, [[-3.6, 0], [3.6, 0], [3.6, 7], [0, 10], [-3.6, 7]], 0.5, 0, 12, 12.2); k.cyl('#2F5FA8', 20, 14, 5, 0, 27, 0, 8, Math.PI / 8); k.cyl(C.white, 12, 12, 4, 0, 32, 0, 8, Math.PI / 8); k.cyl('#2F5FA8', 16, 1.4, 11, 0, 36, 0, 8, Math.PI / 8); k.ball(C.gold, 1.6, 0, 48.6, 0, 1, 1.4, 1); },
  grandhotel(k) { k.box(C.stone, 56, 4, 26); k.box('#C24A35', 48, 32, 18, 0, 4, 0); for (let i = 0; i < 8; i++) { k.box('#E8C98A', 49, 0.8, 19.4, 0, 7.4 + i * 4, 0); for (let j = 0; j < 11; j++) k.box('#7A2A1E', 2.4, 2.2, 0.4, -20 + j * 4, 8.6 + i * 4 - 4, 9.1); } for (let j = 0; j < 12; j++) k.cyl('#D9543C', 0.7, 0.7, 32, -22 + j * 4, 4, 9.8, 8); k.roof('#E0A23C', 54, 26, 6, 38); k.box('#C24A35', 32, 5, 13, 0, 42, 0); k.roof('#E0A23C', 36, 18, 6, 48.6); },
  palace(k) { k.box(C.stone, 60, 5, 26); k.box('#E9DCB8', 52, 11, 18, 0, 5, 0); for (let j = 0; j < 9; j++) k.box(C.dark, 2.6, 4, 0.4, -20 + j * 5, 8, 9.1); k.roof('#4F9C94', 24, 22, 4, 18, -17, 0); k.roof('#4F9C94', 24, 22, 4, 18, 17, 0); k.box('#E9DCB8', 18, 8, 16, 0, 16, 0); k.roof('#4F9C94', 24, 20, 6, 25.6); for (const x of [-9, 9]) k.cyl(C.stone, 0.8, 0.8, 7, x, 0, 18, 8); k.box('#8FC4BC', 20, 1.6, 2, 0, 7, 18); k.box(C.stone, 14, 3, 8, 0, 0, 16); },
  presidential(k) { k.box('#B5543E', 64, 17, 18); for (const y of [5.4, 11, 16.6]) k.box(C.cream, 65, 0.8, 18.8, 0, y, 0); for (let j = 0; j < 15; j++) if (j !== 7) for (const y of [1.4, 7, 12.4]) k.box(C.cream, 2, 3, 0.4, -28 + j * 4, y, 9.1); for (const s of [-1, 1]) { k.box('#B5543E', 9, 22, 21, s * 29, 0, 0); k.cyl('#7F9A8C', 6.6, 0.6, 5, s * 29, 22, 0, 4, Math.PI / 4); } k.box('#B5543E', 11, 38, 13, 0, 0, 3); for (let i = 0; i < 7; i++) k.box(C.cream, 11.6, 0.8, 13.6, 0, 4 + i * 5, 3); k.box(C.cream, 8, 6, 9, 0, 38, 3); k.cyl('#7F9A8C', 6, 0.5, 6, 0, 44, 3, 4, Math.PI / 4); k.cyl(C.grey, 0.25, 0.2, 8, 0, 50, 3, 6); k.box(C.red, 4, 2.6, 0.2, 2, 55, 3); },
  sky85(k) { const g = '#7FA3A8'; for (const s of [-1, 1]) { k.box(g, 11, 48, 17, s * 11, 0, 0); for (let i = 0; i < 9; i++) k.box(C.cream, 11.5, 0.8, 17.5, s * 11, 5 + i * 5, 0); } k.box(C.cream, 11, 6, 15, 0, 24, 0); k.box(g, 15, 62, 14, 0, 30, 0); for (let i = 0; i < 11; i++) k.box(C.cream, 15.5, 0.8, 14.5, 0, 34 + i * 5, 0); k.cyl(g, 10, 4, 9, 0, 92, 0, 4, Math.PI / 4); k.cyl(C.gold, 3, 0.4, 14, 0, 101, 0, 6); },
  weiwuying(k) { const s = new THREE.Shape(); s.moveTo(-40, 6); s.bezierCurveTo(-30, 20, -16, 21, -4, 17); s.bezierCurveTo(10, 13, 26, 22, 40, 7); s.lineTo(37, 0); s.lineTo(29, 0); s.quadraticCurveTo(24, 9, 17, 8); s.quadraticCurveTo(11, 7, 9, 0); s.lineTo(-3, 0); s.quadraticCurveTo(-8, 10, -16, 9); s.quadraticCurveTo(-24, 8, -26, 0); s.lineTo(-37, 0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 34, bevelEnabled: false, curveSegments: 14 }); g.translate(0, 0, -17); k.add(g, '#F1ECE0'); k.box(C.glass, 60, 6.5, 22, 0, 0, -2); for (const x of [-46, 46]) { k.cyl(C.wood, 0.8, 0.7, 6, x, 0, 6, 7); k.ball('#6F9A6B', 5, x, 9, 6); } },
  windmills(k) { k.box('#9FC4CC', 76, 0.4, 32); const mill = (x, z, h) => { k.cyl(C.white, 1.7, 0.9, h, x, 0.4, z, 10); k.box(C.white, 2.4, 2.2, 5, x, h, z + 0.6); k.ball(C.white, 1.3, x, h + 1.1, z + 3.4); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + x; k.add(new THREE.BoxGeometry(1.2, 15, 0.4), C.white, x + Math.sin(a) * 7.6, h + 1.1 + Math.cos(a) * 7.6, z + 3.4, 0, 0, -a); } }; mill(-26, -6, 36); mill(2, -10, 42); mill(28, -5, 34); k.box('#B08A5E', 62, 0.7, 3, 0, 1.8, 10); for (let i = 0; i < 16; i++) k.cyl('#8A6B45', 0.2, 0.2, 2, -30 + i * 4, 0, 11, 5); },
  ferriswheel(k) { k.box('#D8CFBC', 46, 14, 22); for (let i = 0; i < 8; i++) k.box(C.glass, 4, 7, 0.4, -18 + i * 5.1, 3, 11.1); k.box(C.red, 47, 1.4, 23, 0, 13.4, 0); for (const s of [-1, 1]) k.add(new THREE.BoxGeometry(1.6, 34, 1.6), C.white, s * 7, 30, -2, 0, 0, s * 0.42); k.add(new THREE.TorusGeometry(24, 0.8, 8, 40), C.white, 0, 45, 1); k.add(new THREE.TorusGeometry(20, 0.5, 6, 40), '#E8C98A', 0, 45, 1); k.ball(C.gold, 2.4, 0, 45, 1.4); const col = [C.red, C.gold, C.blue, C.green]; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; if (i % 2 === 0) k.add(new THREE.BoxGeometry(0.4, 24, 0.4), C.white, Math.sin(a) * 12, 45 + Math.cos(a) * 12, 1, 0, 0, -a); k.ball(col[i % 4], 2.1, Math.sin(a) * 24, 44 + Math.cos(a) * 24, 1.6); } },
  foguang(k) { k.box(C.stone, 72, 3, 40); k.box('#C9A673', 26, 12, 20, 0, 3, -6); k.box('#D8BE8C', 18, 5, 14, 0, 15, -6); const b = '#A9824A'; k.ball(b, 9, 0, 24, -6, 1.1, 0.5, 0.85); k.cyl(b, 7, 5.2, 12, 0, 23, -6, 14); k.ball(b, 5.4, 0, 34, -6, 1.1, 0.6, 0.8); k.ball(b, 3.6, 0, 39.6, -5.6, 0.9, 1.1, 0.9); k.ball('#6B5233', 3.3, 0, 41.6, -6.2, 0.95, 0.75, 0.95); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.pagoda(5, 2.8, 3.6, '#E3CFA4', '#B8754A', s * (15 + i * 0.1) + s * i * 6.4, 3, 10 - i * 1.5, 0.93); },
};
// 縣市、名稱、位置、模型、高度（公尺，迷霧要擦多高）、半寬、放大倍數（真實建築很大時才要，不寫就是 1）
export const LANDMARKS = [
  ['台北市', '台北101', 121.56476, 25.03361, 'taipei101', 108, 20], ['新北市', '野柳女王頭', 121.69313, 25.20878, 'queenhead', 40, 15],
  ['基隆市', '二沙灣砲台', 121.75757, 25.13759, 'fortgate', 38, 22], ['桃園市', '桃園國際機場', 121.23198, 25.07701, 'controltower', 57, 18],
  ['新竹市', '新竹火車站', 120.97183, 24.80171, 'station', 47, 25], ['新竹縣', '湖口老街', 121.05519, 24.87657, 'oldstreet', 25, 28],
  ['苗栗縣', '龍騰斷橋', 120.77379, 24.35838, 'brokenbridge', 34, 38], ['台中市', '臺中國家歌劇院', 120.6403, 24.16265, 'opera', 34, 29, 1.7],
  ['彰化縣', '八卦山大佛', 120.54877, 24.07847, 'buddha', 44, 17], ['南投縣', '慈恩塔', 120.92084, 23.84202, 'cien', 62, 14],
  ['雲林縣', '北港朝天宮', 120.30463, 23.56772, 'chaotian', 35, 23], ['嘉義市', '射日塔', 120.46906, 23.48131, 'suntower', 64, 13],
  ['嘉義縣', '高跟鞋教堂', 120.14876, 23.37779, 'shoe', 32, 27], ['台南市', '赤嵌樓', 120.20262, 22.99746, 'chihkan', 34, 20],
  ['高雄市', '龍虎塔', 120.29238, 22.68051, 'dragontiger', 46, 26], ['屏東縣', '鵝鑾鼻燈塔', 120.85266, 21.90224, 'lighthouse', 45, 24],
  ['宜蘭縣', '蘭陽博物館', 121.83274, 24.86866, 'lanyang', 33, 30], ['花蓮縣', '太魯閣牌樓', 121.62163, 24.15548, 'tarokogate', 31, 32],
  ['台東縣', '三仙台', 121.41104, 23.12316, 'eightarch', 18, 46], ['澎湖縣', '澎湖跨海大橋', 119.5546, 23.65803, 'penghubridge', 38, 40],
  // 大家都認得的地標：最後一格是「拉到多近才出現」，避免整個台北擠成一團
  ['台北市', '中正紀念堂', 121.52181, 25.03462, 'ckshall', 50, 24, 1, 13], ['台北市', '圓山大飯店', 121.52629, 25.07861, 'grandhotel', 58, 28, 1, 13], ['台北市', '國立故宮博物院', 121.54849, 25.10236, 'palace', 36, 30, 1, 13],
  ['台北市', '總統府', 121.51248, 25.03997, 'presidential', 60, 33, 1, 13], ['台北市', '美麗華摩天輪', 121.5575, 25.0834, 'ferriswheel', 72, 26, 1, 13], ['高雄市', '高雄85大樓', 120.3003, 22.6117, 'sky85', 116, 18, 1, 13],
  ['高雄市', '衛武營', 120.34244, 22.623, 'weiwuying', 24, 42, 1.3, 13], ['高雄市', '佛陀紀念館', 120.44032, 22.75729, 'foguang', 46, 36, 1.2, 13], ['台中市', '高美濕地', 120.54981, 24.31195, 'windmills', 62, 40, 1, 13],
  ['金門縣', '莒光樓', 118.31872, 24.42478, 'juguang', 35, 21], ['連江縣', '媽祖巨神像', 119.91688, 26.16087, 'mazu', 45, 18],
];
export function landmarkGeometry(id) { const k = maker(); M[id](k); return k.done(); }

/* ---------- 樓房的牆面貼圖 ---------- */
const mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
function wall(base, win, line) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d', { willReadFrequently: true }); g.scale(2, 2);
  g.fillStyle = base; g.fillRect(0, 0, 64, 64); g.fillStyle = win; g.strokeStyle = line; g.lineWidth = 2.5;
  for (const x of [9, 39]) { g.fillRect(x, 16, 17, 26); g.strokeRect(x, 16, 17, 26); g.beginPath(); g.moveTo(x + 8.5, 16); g.lineTo(x + 8.5, 42); g.stroke(); }
  g.globalAlpha = 0.5; g.beginPath(); g.moveTo(0, 62); g.lineTo(64, 62); g.stroke();
  return g.getImageData(0, 0, 128, 128);
}

const MIN_ZOOM = 11; // 再拉遠地標會擠在一起
// 拉遠時放大，才看得到
const grow = (z) => 1.25 * Math.min(42, Math.max(1, 2 ** ((16.6 - z) * 0.96)));

export function addCity3d(map, maplibregl, pois = null) {
  const before = map.getLayer('highway-name-path') ? 'highway-name-path' : undefined;
  let on = false, ren = null, cfg = null;
  function images() {
    const b = cfg.building, w = { 'b3-w0': wall(mix(b, '#FFFFFF', 0.35), '#9FBCB4', '#4C6B57'), 'b3-w1': wall(mix(b, '#D99A6C', 0.35), '#F3E3B8', '#7A5638'), 'b3-w2': wall(mix(b, '#B9CDBB', 0.6), '#88AAA6', '#3E5E50') };
    for (const [k, v] of Object.entries(w)) { if (map.hasImage(k)) map.updateImage(k, v); else map.addImage(k, v); }
  }
  const h0 = ['coalesce', ['get', 'render_height'], 5], kind = ['%', ['round', h0], 3];
  // 太高的樓壓矮，才不會擋住小人和街道
  const h = (add) => ['interpolate', ['linear'], h0, 0, 4 + add, 5, 9 + add, 20, 18 + add, 60, 30 + add, 200, 48 + add, 520, 60 + add];
  const rise = (add) => ['interpolate', ['linear'], ['zoom'], 14.5, 0, 16, h(add)];
  const layer = { type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14.5, filter: ['!=', ['get', 'hide_3d'], true], layout: { visibility: 'none' } };
  const roofs = () => ['match', kind, 0, mix(cfg.building, '#B25F3A', 0.75), 1, mix(cfg.building, '#5E8A72', 0.7), mix(cfg.building, '#A98A55', 0.45)];

  const scene = new THREE.Scene(), cam = new THREE.Camera(), rotX = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  scene.add(new THREE.HemisphereLight(0xfff6e2, 0x8a7a5c, 1.9));
  const sun = new THREE.DirectionalLight(0xffecc8, 2.2); sun.position.set(-0.6, 1, 0.8); scene.add(sun);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide });
  const items = LANDMARKS.map(([, name, lng, lat, id, tall, half, big = 1, from = MIN_ZOOM]) => ({ name, from, lng, lat, id, tall: tall * big, half: half * big, big, mesh: null, at: maplibregl.MercatorCoordinate.fromLngLat([lng, lat], 0) }));
  // 畫面附近的地標；第一次靠近才做模型
  const near = () => {
    if (!on || map.getZoom() < MIN_ZOOM) return [];
    const b = map.getBounds(), dx = (b.getEast() - b.getWest()) * 0.3 + 0.002, dy = (b.getNorth() - b.getSouth()) * 0.3 + 0.002;
    const z = map.getZoom();
    return items.filter((o) => z >= o.from && o.lng > b.getWest() - dx && o.lng < b.getEast() + dx && o.lat > b.getSouth() - dy && o.lat < b.getNorth() + dy);
  };
  // 其他景點的公版模型；特色地標旁邊 90 公尺內不重複放
  const poi = pois && poiLayer({ map, scene, mat: mat.clone(), getItems: pois.getItems, onShow: pois.onShow,
    taken: ([lng, lat], n) => items.some((o) => { const r = n.includes(o.name) ? 6 : 1; return Math.abs(o.lat - lat) < 0.0008 * r && Math.abs(o.lng - lng) < 0.0009 * r; }) });
  const custom = {
    id: 'b3-landmarks', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) { ren = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true }); ren.autoClear = false; },
    render(gl, a) {
      const list = near(), some = poi?.pick(on);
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
      // 遠的先畫；每個都先清掉深度，地標才不會被埋在同一塊地的真實樓房裡
      const v = viewOf(map);
      for (const o of list) o.y = v.scale([o.lng, o.lat]); // 0 = 在鏡頭後面
      for (const o of list.sort((x, y) => x.y - y.y)) {
        if (!o.y) continue;
        if (!o.mesh) { o.mesh = new THREE.Mesh(landmarkGeometry(o.id), mat); o.mesh.frustumCulled = false; scene.add(o.mesh); }
        const s = o.at.meterInMercatorCoordinateUnits() * g * o.big;
        cam.projectionMatrix.copy(P).multiply(new THREE.Matrix4().makeTranslation(o.at.x, o.at.y, o.at.z).scale(new THREE.Vector3(s, -s, s)).multiply(rotX));
        o.mesh.visible = true;
        ren.resetState(); ren.clearDepth(); ren.render(scene, cam);
        o.mesh.visible = false;
      }
    },
  };
  const ids = ['b3-wall', 'b3-roof', 'b3-landmarks'];
  // 視角壓到最低時鏡頭會跑到別的樓房後面：樓房變半透明，才看得到小人和街道
  let see = 1;
  const fade = () => {
    const o = 1 - Math.round(Math.max(0, Math.min(1, (map.getPitch() - 76) / 4)) * 8) / 8 * 0.62; // 平常走路的視角（75 度）樓房是實心的，街道才分明
    if (o === see || !map.getLayer('b3-wall')) return;
    see = o;
    map.setPaintProperty('b3-wall', 'fill-extrusion-opacity', o);
    map.setPaintProperty('b3-roof', 'fill-extrusion-opacity', o);
  };
  map.on('pitch', fade);

  return {
    set(next, style) {
      on = next; cfg = style;
      if (on) images();
      if (on && !map.getLayer('b3-wall')) {
        map.addLayer({ ...layer, id: 'b3-wall', paint: { 'fill-extrusion-pattern': ['match', kind, 0, 'b3-w1', 1, 'b3-w2', 'b3-w0'], 'fill-extrusion-height': rise(0) } }, before);
        map.addLayer({ ...layer, id: 'b3-roof', paint: { 'fill-extrusion-color': roofs(), 'fill-extrusion-height': rise(0.9), 'fill-extrusion-base': rise(0), 'fill-extrusion-vertical-gradient': false } }, before);
        map.addLayer(custom, before);
        map.setLight({ anchor: 'map', position: [1.3, 210, 40], intensity: 0.32, color: '#FFF3DC' });
      }
      if (!map.getLayer('b3-wall')) return;
      for (const id of ids) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
      if (on) map.setPaintProperty('b3-roof', 'fill-extrusion-color', roofs());
      if (!on) poi?.pick(false);
      fade();
      map.triggerRepaint();
    },
    // 給迷霧用：哪些地方要讓地標露出來
    peeks: () => { const g = grow(map.getZoom()); return near().map((o) => ({ p: [o.lng, o.lat], tall: o.tall * g, half: o.half * g })); },
  };
}
