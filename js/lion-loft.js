/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 獅仔的家：台灣頂樓的賽鴿舍（獅仔頁上半部，畫面在 src/pages/Keep.jsx）
  - 賽鴿場等級 1～5（js/my-lions.js 的 LOFTS）：每升一級多一樣用保特瓶做的東西
  - 最多 6 隻住在格子裡探頭；選到的那隻會跳到前面的紅磚頂樓，鏡頭跟著靠近
  - 裝備（鈴鐺、領巾、披風）是另外做好掛上去的，所有獅仔共用
  - 只有獅仔頁打開時才畫；離開就 destroy，把記憶體還給手機
*/
import * as THREE from './vendor/three/three.module.js';
import { buildBuddy } from './avatar3d.js';
import { isBaked, dropLion } from './lions3d.js';
import { maker } from './city3d-kit.js';

const CELL_X = [-1.16, 0, 1.16], CELL_Y = [0.5, 1.56], CELL_Z = -0.62; // 六個格子：左右、上下
export const LOFT_ROOMS = 6;
const seat = (i) => new THREE.Vector3(CELL_X[[1, 0, 2][i % 3]], CELL_Y[i < 3 ? 0 : 1], CELL_Z);
const FRONT = new THREE.Vector3(0, 0, 1.75);
const VIEW = { home: { p: [0, 1.75, 7.6], t: [0, 1.42, 0] }, front: { p: [0.5, 0.78, 4.75], t: [0, 0.5, 1.55] } };

function buildLoft(lv = 1) {
  const k = maker(10, 8), wood = '#4F8A8B', dark = '#3B6E70', inner = '#EAD9B5', roof = lv >= 5 ? '#D9982B' : '#B5482E';
  // 頂樓：紅磚地、女兒牆、水塔、盆栽
  k.box('#C98A67', 13, 0.2, 8.4, 0, -0.2, 0.8);
  for (let x = -6; x <= 6; x += 0.75) k.box('#B87857', 0.025, 0.006, 8.4, x, 0, 0.8);
  for (let z = -3; z <= 4.8; z += 0.75) k.box('#B87857', 13, 0.006, 0.025, 0, 0, z);
  k.box('#E4D6B8', 13, 0.72, 0.22, 0, 0, -2.6); k.box('#CDBB97', 13.1, 0.1, 0.34, 0, 0.72, -2.6);
  for (const [x, w, h] of [[-5, 1.6, 2.2], [-3.4, 1.2, 1.5], [3.3, 1.5, 2.6], [4.9, 1.7, 1.8], [2.2, 1, 1.4], [-2.3, 1, 1.9]]) { k.box('#D9D3BC', w, h, 0.4, x, 0, -4.6); for (let y = 0.9; y < h - 0.2; y += 0.42) for (const dx of [-0.28, 0.12]) k.box('#B9C4BC', 0.2, 0.2, 0.02, x + dx * w, y, -4.38); }
  k.cyl('#B9C2C6', 0.5, 0.5, 1.05, 2.75, 0.55, -1.5, 18); k.cyl('#D5DCDF', 0.52, 0.2, 0.2, 2.75, 1.6, -1.5, 18); for (const y of [0.8, 1.08, 1.36]) k.cyl('#9FA9AE', 0.515, 0.515, 0.04, 2.75, y, -1.5, 18);
  for (const [dx, dz] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) k.box('#7A8488', 0.07, 0.55, 0.07, 2.75 + dx, 0, -1.5 + dz);
  for (const [x, z, s] of [[-2.35, -0.35, 1], [-2.75, 0.35, 0.8], [2.35, 0.1, 0.85]]) { k.cyl('#A8573B', 0.17 * s, 0.23 * s, 0.32 * s, x, 0, z, 12); for (const [a, b, c, r] of [[0, 0.5, 0, 0.24], [0.17, 0.42, 0.05, 0.17], [-0.16, 0.44, 0.04, 0.18]]) k.ball(r > 0.2 ? '#5C9560' : '#77AD6B', r * s, x + a * s, b * s, z + c * s); }
  // 鴿舍本體
  for (const x of [-1.68, 1.68]) for (const z of [-0.2, -1.1]) k.box(dark, 0.12, 0.46, 0.12, x, 0, z);
  k.box(dark, 3.62, 0.08, 1.16, 0, 0.42, -0.66);
  k.box(inner, 3.5, 2.12, 0.06, 0, 0.5, -1.16);
  for (const x of [-1.74, -0.58, 0.58, 1.74]) k.box(wood, 0.08, 2.14, 1.06, x, 0.5, -0.66);
  k.box(wood, 3.56, 0.07, 1.06, 0, 1.49, -0.66); k.box(wood, 3.56, 0.08, 1.1, 0, 2.6, -0.66);
  for (const y of [0.5, 1.56]) for (const x of CELL_X) { // 每一格前面的踏板、稻草、矮欄杆
    k.box('#D8B36A', 1.0, 0.05, 0.3, x, y - 0.06, 0.02); k.box('#E3C27B', 0.9, 0.035, 0.7, x, y, -0.68);
    for (const dx of [-0.46, -0.38, 0.38, 0.46]) k.cyl('#F4EAD2', 0.012, 0.012, 0.9, x + dx, y, -0.15, 6);
  }
  // 波浪鐵皮屋頂（前高後低）
  for (let i = 0; i < 25; i++) k.box(i % 2 ? roof : lv >= 5 ? '#F0B93C' : '#CC5E41', 0.168, 0.06 + (i % 2) * 0.03, 1.72, -2.02 + i * 0.168, 2.7, -0.6);
  k.box('#8E3521', 4.2, 0.1, 0.06, 0, 2.66, 0.27);
  k.cyl('#C9A56A', 0.03, 0.03, 1.15, 1.75, 2.7, -0.9, 8); // 旗竿：養鴿人家都有一支紅旗
  if (lv >= 2) for (const s of [-1, 1]) for (const [y, leaf] of [[0.95, '#77AD6B'], [1.6, '#5C9560'], [2.2, '#8CBF6A']]) { // 保特瓶花盆，掛在兩邊柱子
    const x = s * 1.93; k.cyl('#A9D8E4', 0.1, 0.1, 0.24, x, y, 0, 10); k.cyl('#6F4B33', 0.085, 0.085, 0.02, x, y + 0.24, 0, 10); k.ball(leaf, 0.15, x, y + 0.36, 0, 1.1, 0.8, 1); k.ball(s > 0 ? '#E0596A' : '#F0B429', 0.05, x + 0.05, y + 0.45, 0.1);
  }
  if (lv >= 3) for (const x of [-1.15, -0.35]) { k.add(new THREE.BoxGeometry(0.72, 0.05, 0.95), '#2F4F73', x, 3.0, -0.5, 0, 0.42); for (const d of [-0.18, 0, 0.18]) k.add(new THREE.BoxGeometry(0.015, 0.055, 0.95), '#9FC3DA', x + d, 3.003, -0.5, 0, 0.42); k.box('#7A8488', 0.05, 0.3, 0.05, x, 2.75, -0.75); } // 太陽能板
  if (lv >= 4) { // 保特瓶做的風車
    k.cyl('#E9E4D4', 0.035, 0.03, 0.95, 0.85, 2.72, -0.5, 8); k.ball('#D9503F', 0.07, 0.85, 3.68, -0.44);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.add(new THREE.CylinderGeometry(0.055, 0.08, 0.34, 8), i % 2 ? '#A9D8E4' : '#8CC98F', 0.85 + Math.sin(a) * 0.24, 3.68 + Math.cos(a) * 0.24, -0.42, 0, 0, -a); }
  }
  if (lv >= 5) { // 屋簷一排燈籠
    for (const x of [-1.6, -1.25, -0.9, 0.9, 1.25, 1.6]) { k.ball('#D13B35', 0.1, x, 2.46, 0.3, 1, 1.15, 1); k.cyl('#F0B93C', 0.045, 0.045, 0.03, x, 2.56, 0.3, 8); k.cyl('#F0B93C', 0.02, 0.02, 0.1, x, 2.26, 0.3, 6); }
    k.box('#F0B93C', 4.3, 0.12, 0.09, 0, 2.7, 0.3); for (const s of [-1, 1]) k.ball('#F0B93C', 0.12, s * 2.1, 2.84, 0.28);
  }
  return k.done();
}
function sign(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 512; c.height = 128;
  g.fillStyle = '#7A4A2A'; g.beginPath(); g.roundRect(2, 2, 508, 124, 26); g.fill();
  g.fillStyle = '#FBF3DF'; g.beginPath(); g.roundRect(12, 12, 488, 104, 18); g.fill();
  g.fillStyle = '#8A3422'; g.font = '900 70px "Noto Serif TC", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.34), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  m.position.set(0, 2.56, 0.32);
  return m;
}

/* ---------- 裝備：座標和獅仔一樣（腳底 y=0、面向 +z、頭在 y≈0.44） ---------- */
const paint = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, side: THREE.DoubleSide, ...o });
export function buildGear(id) {
  const g = new THREE.Group(), add = (geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); g.add(m); return m; };
  const ring = (c, tube, y = 0.315) => add(new THREE.TorusGeometry(0.128, tube, 10, 36), paint(c), [0, y, 0.022], [Math.PI / 2 + 0.24, 0, 0]);
  if (id === 'bell') {
    ring('#B5482E', 0.017);
    const gold = paint('#EDB240', { metalness: 0.35, roughness: 0.35 });
    add(new THREE.SphereGeometry(0.045, 20, 16), gold, [0, 0.247, 0.168]); add(new THREE.TorusGeometry(0.045, 0.006, 8, 24), paint('#A8721E'), [0, 0.247, 0.168], [Math.PI / 2, 0, 0]); add(new THREE.SphereGeometry(0.011, 10, 8), paint('#5C3D12'), [0, 0.224, 0.207]);
  } else if (id === 'scarf') {
    ring('#E0596A', 0.026);
    const s = new THREE.Shape(); s.moveTo(-0.115, 0); s.quadraticCurveTo(0, -0.03, 0.115, 0); s.lineTo(0.008, -0.15); s.lineTo(-0.008, -0.15); s.closePath();
    add(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), paint('#C23B4B'), [0, 0.302, 0.14], [-0.2, 0, 0]);
    for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(0.014, 10, 8), paint('#FFE3E0'), [Math.sin(i * 1.257) * 0.02, 0.247 + Math.cos(i * 1.257) * 0.02, 0.176], [0, 0, 0], [1, 1, 0.4]);
    add(new THREE.SphereGeometry(0.012, 10, 8), paint('#F0B429'), [0, 0.247, 0.18], [0, 0, 0], [1, 1, 0.5]);
  } else if (id === 'cape') {
    const open = 2.5, from = Math.PI - open / 2; // 只包住背後
    add(new THREE.CylinderGeometry(0.135, 0.265, 0.27, 30, 1, true, from, open), paint('#B3372B'), [0, 0.195, -0.045]);
    add(new THREE.CylinderGeometry(0.262, 0.275, 0.028, 30, 1, true, from, open), paint('#E9B23F'), [0, 0.066, -0.045]);
    ring('#E9B23F', 0.019);
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.014, 20), paint('#FFF1C9'), [0, 0.268, 0.158], [Math.PI / 2 - 0.2, 0, 0]);
  } else if (id === 'amulet') {
    ring('#B5482E', 0.014);
    const gold = paint('#E9B23F', { metalness: 0.25, roughness: 0.4 });
    add(new THREE.BoxGeometry(0.082, 0.098, 0.022), paint('#C23528'), [0, 0.222, 0.168], [-0.14, 0, 0]);
    add(new THREE.BoxGeometry(0.088, 0.104, 0.014), gold, [0, 0.222, 0.165], [-0.14, 0, 0]);
    add(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 18), gold, [0, 0.222, 0.179], [Math.PI / 2 - 0.14, 0, 0]);
    add(new THREE.SphereGeometry(0.011, 10, 8), gold, [0, 0.276, 0.16]);
    add(new THREE.ConeGeometry(0.015, 0.042, 12), paint('#E69B38'), [0, 0.15, 0.178], [-0.14, 0, 0]);
  } else if (id === 'gaji') {
    add(new THREE.TorusGeometry(0.168, 0.013, 8, 36), paint('#DFC293'), [0.02, 0.245, 0.01], [0.22, 0.18, -0.68]);
    const bag = new THREE.Group(); bag.position.set(0.168, 0.165, 0.035); bag.rotation.set(0, -0.25, 0.18);
    const put = (geo, mat, p = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...p); bag.add(m); };
    const cols = ['#C94238', '#3467B0', '#3F8A52', '#C94238', '#3467B0', '#3F8A52'];
    cols.forEach((c, i) => put(new THREE.BoxGeometry(0.054, 0.018, 0.115), paint(c), [0, 0.045 - i * 0.018, 0]));
    put(new THREE.BoxGeometry(0.06, 0.014, 0.12), paint('#DFC293'), [0, 0.056, 0]);
    put(new THREE.TorusGeometry(0.028, 0.007, 8, 18, Math.PI), paint('#DFC293'), [0.022, 0.062, 0]);
    put(new THREE.TorusGeometry(0.028, 0.007, 8, 18, Math.PI), paint('#DFC293'), [-0.022, 0.062, 0]);
    g.add(bag);
  } else if (id === 'camera') {
    ring('#7A4B2A', 0.013);
    const metal = paint('#D6CBB8', { metalness: 0.4, roughness: 0.35 });
    const leather = paint('#9C5E35', { roughness: 0.8 });
    add(new THREE.BoxGeometry(0.115, 0.072, 0.042), leather, [0, 0.224, 0.176], [-0.12, 0, 0]);
    add(new THREE.BoxGeometry(0.118, 0.022, 0.044), metal, [0, 0.254, 0.172], [-0.12, 0, 0]);
    add(new THREE.BoxGeometry(0.118, 0.01, 0.044), metal, [0, 0.188, 0.18], [-0.12, 0, 0]);
    add(new THREE.CylinderGeometry(0.028, 0.031, 0.028, 22), metal, [0.008, 0.22, 0.205], [Math.PI / 2 - 0.12, 0, 0]);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.008, 18), paint('#2A4A54', { metalness: 0.5, roughness: 0.2 }), [0.008, 0.218, 0.219], [Math.PI / 2 - 0.12, 0, 0]);
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 12), metal, [-0.036, 0.269, 0.17], [-0.12, 0, 0]);
    add(new THREE.BoxGeometry(0.018, 0.012, 0.008), paint('#2D363D'), [0.038, 0.254, 0.194], [-0.12, 0, 0]);
  }
  return g;
}

export function createLoft(canvas, { onPick, level = 1 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 0.1, 40), sun = new THREE.DirectionalLight(0xfff1d6, 1.5);
  sun.position.set(2.4, 5, 5); scene.add(new THREE.HemisphereLight(0xfff7e6, 0x8a7d66, 1.55), sun);
  const loft = new THREE.Mesh(buildLoft(level), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 })), board = sign(`賽鴿場 Lv.${level}`);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36, 10, 1), new THREE.MeshStandardMaterial({ color: '#C8402F', side: THREE.DoubleSide, roughness: 0.9 }));
  flag.geometry.translate(0.31, 0, 0); flag.position.set(1.77, 3.64, -0.9);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(0.27, 28), new THREE.MeshBasicMaterial({ color: 0x4a2c1a, transparent: true, opacity: 0.22, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.visible = false;
  scene.add(loft, board, flag, shade);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, ray = new THREE.Raycaster();
  let guests = [], star = null, raf = 0, dead = false, spin = 0, drag = null, act = '', actT = 0, t0 = 0;
  const eye = new THREE.Vector3(...VIEW.home.p), look = new THREE.Vector3(...VIEW.home.t);
  const put = (id, lite) => { const kept = isBaked(id, lite), m = buildBuddy(id, lite); scene.add(m); return { id, lite, kept, m, seed: Math.random() * 6.28 }; };
  const take = (x) => { if (!x) return; scene.remove(x.m); if (!x.kept) dropLion(x.id, x.lite); };
  const wide = () => Math.max(1, 1.08 / cam.aspect); // 畫面比較窄時鏡頭退後，兩邊才不會切到

  function setLions(ids) {
    const want = ids.slice(0, LOFT_ROOMS);
    if (want.join() === guests.map((x) => x.id).join()) return;
    guests.forEach(take);
    guests = want.map((id, i) => { const x = put(id, true); x.at = seat(i); x.m.position.copy(x.at); x.m.scale.setScalar(1.02); return x; });
  }
  function wear(gear) {
    if (!star || star.gear === gear) return;
    if (star.gm) { star.m.remove(star.gm); star.gm.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); star.gm = null; }
    star.gear = gear;
    if (gear) star.m.add((star.gm = buildGear(gear)));
  }
  function focus(id, { gear = '', size = 1 } = {}) {
    if (star?.id === id) { wear(gear); star.sizeTo = size; return; }
    if (star) { star.gm?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); take(star); star = null; }
    if (!id) return;
    const home = guests.find((x) => x.id === id);
    star = put(id, false);
    star.from = home ? home.at.clone() : new THREE.Vector3(-2.2, 0, 1.6);
    star.size = star.sizeTo = size; t0 = performance.now() - (still ? 9999 : 0); spin = 0.2; act = '';
    wear(gear);
  }
  function setLevel(lv) { // 升級：換上新的樣子
    loft.geometry.dispose(); loft.geometry = buildLoft(lv);
    level = lv; hang();
  }
  function hang() { // 招牌
    const lv = level, b = sign(`賽鴿場 Lv.${lv}`); board.material.map.dispose(); board.material.map = b.material.map; board.material.needsUpdate = true; b.geometry.dispose(); b.material.dispose();
  }
  document.fonts?.load('900 70px "Noto Serif TC"', '賽鴿場Lv.12345').then(() => { if (!dead) hang(); }).catch(() => {}); // 「鴿」的字型比較晚下載好，好了再畫一次
  function play(what) { act = what; actT = performance.now(); }

  const aim = new THREE.Vector2();
  const down = (e) => { drag = { x: e.clientX, y: e.clientY, s: spin, moved: false }; canvas.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!drag) return; if (Math.abs(e.clientX - drag.x) > 6) drag.moved = true; if (star) spin = drag.s + (e.clientX - drag.x) * 0.013; };
  const up = (e) => {
    const d = drag; drag = null;
    if (!d || d.moved) return;
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(aim.set(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam);
    const hit = ray.intersectObjects(guests.filter((x) => x.m.visible).map((x) => x.m), true)[0];
    if (!hit) return;
    const g = guests.find((x) => { let o = hit.object; while (o && o !== x.m) o = o.parent; return !!o; });
    if (g) onPick?.(g.id);
  };
  const cancel = () => { drag = null; };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel);
  const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(fit); ro.observe(canvas); fit();

  const flagP = flag.geometry.attributes.position, goal = new THREE.Vector3();
  function tick(now) {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    if (document.hidden) return;
    const s = still ? 0 : now / 1000, v = star ? VIEW.front : VIEW.home, ease = still ? 1 : 0.09;
    eye.lerp(goal.set(...v.p).multiplyScalar(1), ease); look.lerp(goal.set(...v.t), ease);
    cam.position.copy(look).add(goal.copy(eye).sub(look).multiplyScalar(wide())); cam.lookAt(look);
    if (!still) { for (let i = 0; i < flagP.count; i++) flagP.setZ(i, Math.sin(s * 5 - flagP.getX(i) * 7) * 0.09 * flagP.getX(i) * 1.6); flagP.needsUpdate = true; }
    for (const x of guests) {
      x.m.visible = x.id !== star?.id;
      const { head, tail } = x.m.userData;
      x.m.rotation.y = Math.sin(s * 0.5 + x.seed) * 0.35; x.m.position.y = x.at.y + 0.035 + Math.abs(Math.sin(s * 1.6 + x.seed)) * 0.02;
      if (head) head.rotation.z = Math.sin(s * 1.1 + x.seed) * 0.1; if (tail) tail.rotation.z = Math.sin(s * 5 + x.seed) * 0.2;
    }
    shade.visible = !!star;
    if (star) {
      const m = star.m, k = Math.min(1, (now - t0) / 850), { head, tail } = m.userData, q = act ? Math.min(1, (now - actT) / (act === 'eat' ? 1000 : 1150)) : 1;
      m.position.lerpVectors(star.from, FRONT, k); // 從格子裡跳出來
      m.position.y = star.from.y * (1 - k) + Math.abs(Math.sin(k * Math.PI * 2)) * 0.35 * (1 - k * 0.4) + (k === 1 ? Math.abs(Math.sin(s * 2.4)) * 0.012 : 0);
      m.rotation.y = spin + (k === 1 && !drag ? Math.sin(s * 0.8) * 0.16 : 0);
      if (head) { head.rotation.z = Math.sin(s * 1.4) * 0.07; head.rotation.x = 0; }
      if (tail) tail.rotation.z = Math.sin(s * 6) * 0.22;
      star.size += (star.sizeTo - star.size) * 0.08;
      let sc = star.size;
      if (q >= 1) act = '';
      else if (act === 'eat') { if (head) head.rotation.x = Math.abs(Math.sin(q * Math.PI * 4)) * 0.2 * (1 - q * 0.4); m.position.y += Math.abs(Math.sin(q * Math.PI * 4)) * 0.02; }
      else { m.position.y += Math.sin(q * Math.PI) * 0.24; m.rotation.y += (1 - (1 - q) ** 3) * Math.PI * (act === 'level' ? 4 : 2); sc *= 1 + Math.sin(q * Math.PI) * 0.1; }
      m.scale.setScalar(sc);
      shade.position.set(m.position.x, 0.012, m.position.z); shade.scale.setScalar(sc * Math.max(0.5, 1 - m.position.y)); 
    }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(tick);
  return {
    setLions, focus, wear, play, setLevel,
    destroy() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); focus(''); guests.forEach(take); loft.geometry.dispose(); board.material.map.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
