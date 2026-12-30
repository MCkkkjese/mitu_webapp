/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  特色地標專用的建模工具：在 js/city3d-kit.js 的 maker() 上多加曲面、飛簷屋頂、有粗細的管子、分層塔身、樹、廟、摩天輪
  - 單位公尺（示意大小），+z 朝南是正面，y 是底部高度；每個地標寬約 40～60
  - 新地標寫在 js/landmarks/ 的 north／central／south／east.js，一個函式一個；先抓外形輪廓，再加看得出是誰的細節
*/
import * as THREE from '../vendor/three/three.module.js';
import { maker, archHole, C } from '../city3d-kit.js';
export { THREE, archHole, C };
export const PI = Math.PI, sin = Math.sin, cos = Math.cos;
export const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const G = { glass: '#6FA3B5', sky: '#A9D0D8', night: '#3D5563', win: '#54463A', warm: '#F0C268', brick: '#B25A41', brick2: '#8E4433', cream: '#F1E6CD', white: '#F7F3E8', conc: '#C9C4B6', conc2: '#A9A496', stone: '#CDBFA2', rock: '#9A9384', rock2: '#7E786B', sand: '#D2AE78', grass: '#8DB07A', leaf: '#5F9160', leaf2: '#7BAA6C', pine: '#3F6E50', water: '#7FB6CC', foam: '#EAF4F4', wood: '#8A5A3A', wood2: '#5E4030', steel: '#8C9A9E', black: '#3A3B3A', tile: '#CB6A3A', tile2: '#D9A03E', jade: '#3F8F7B', blue: '#3C6EA5', red: '#B8402F', red2: '#D9543C', gold: '#E2AE45', pink: '#E59AA6' };
const dim = (c, f) => { const x = new THREE.Color(c); return '#' + x.multiplyScalar(f).getHexString(); };
export function lm() {
  const k = maker(20, 14), V = (p) => new THREE.Vector3(...p);
  // 小圓球用少一點面，手機比較順
  k.ball = (c, r, x, y, z, sx = 1, sy = 1, sz = 1) => k.add(new THREE.SphereGeometry(r, r < 1.3 ? 9 : r < 3.2 ? 14 : 22, r < 1.3 ? 6 : r < 3.2 ? 10 : 15), c, x, y, z, 0, 0, 0, sx, sy, sz);
  // 曲面：f(u,v) 回傳 [x,y,z]，u、v 都是 0～1；c 可以是函式 (i,j) 做出瓦溝、玻璃分割。out：外側的參考點，法線才會朝外
  k.surf = (c, f, nu = 12, nv = 8, { flat = false, out = null } = {}) => {
    const P = range(nv + 1, (j) => range(nu + 1, (i) => { const p = f(i / nu, j / nv); return [p[0], Math.max(0, p[1]), p[2]]; })), all = P.flat(), mid = out || [0, 1, 2].map((a) => all.reduce((s, p) => s + p[a], 0) / all.length - (a === 1 ? 30 : 0));
    const pos = []; for (const p of all) pos.push(...p);
    const idx = [], W = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    let s = 0; const n = g.attributes.normal; for (let i = 0; i < all.length; i++) s += n.getX(i) * (all[i][0] - mid[0]) + n.getY(i) * (all[i][1] - mid[1]) + n.getZ(i) * (all[i][2] - mid[2]);
    if (s < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
    const h = g.toNonIndexed(); if (flat) h.computeVertexNormals();
    if (typeof c !== 'function') { k.add(h, c); return; }
    const by = new Map(), p = h.attributes.position.array, m = h.attributes.normal.array; // 同一種顏色的格子一起加
    for (let q = 0; q < nu * nv; q++) { const col = c(q % nu, Math.floor(q / nu)); if (!col) continue; if (!by.has(col)) by.set(col, [[], []]); const [a, b] = by.get(col); for (let i = q * 18; i < q * 18 + 18; i++) { a.push(p[i]); b.push(m[i]); } }
    for (const [col, [a, b]] of by) { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(b, 3)); k.add(e, col); }
  };
  // 沿著一串點走的管子，粗細可以變；pts 是 [x,y,z] 或 [x,y,z,半徑]
  k.tube = (c, pts, r = 0.5, n = 0, sides = 7, close = false) => {
    const cur = new THREE.CatmullRomCurve3(pts.map(V.bind(null)).map((v) => v), close, 'centripetal'), N = n || Math.max(6, pts.length * 5), fr = cur.computeFrenetFrames(N, close);
    const rad = (t) => { if (pts[0].length < 4) return typeof r === 'function' ? r(t) : r; const q = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(q)), a = q - i, e = a * a * (3 - 2 * a); return pts[i][3] * (1 - e) + pts[i + 1][3] * e; };
    const at = range(N + 1, (i) => cur.getPoint(i / N)), mk = (i, a) => { const q = rad(i / N), A = fr.normals[i], B = fr.binormals[i], p = at[i]; return [p.x + (A.x * cos(a) + B.x * sin(a)) * q, p.y + (A.y * cos(a) + B.y * sin(a)) * q, p.z + (A.z * cos(a) + B.z * sin(a)) * q]; };
    const pos = [], nor = [], idx = [], W = sides + 1;
    for (let i = 0; i <= N; i++) for (let s = 0; s <= sides; s++) { const a = (s / sides) * PI * 2, A = fr.normals[i], B = fr.binormals[i]; pos.push(...mk(i, a)); nor.push(A.x * cos(a) + B.x * sin(a), A.y * cos(a) + B.y * sin(a), A.z * cos(a) + B.z * sin(a)); }
    for (let i = 0; i < N; i++) for (let s = 0; s < sides; s++) { const a = i * W + s; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    if (typeof c === 'string') { k.add(g, c); return at; }
    const h = g.toNonIndexed(), P = h.attributes.position.array, Q = h.attributes.normal.array, step = sides * 18;
    for (let i = 0; i < N; i++) { const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(P.slice(i * step, (i + 1) * step), 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(Q.slice(i * step, (i + 1) * step), 3)); k.add(e, c(i, N)); }
    return at;
  };
  // 兩點之間的直桿
  k.rod = (c, a, b, r = 0.3, n = 6) => { const A = V(a), B = V(b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.smooth = true; const m = A.add(B).multiplyScalar(0.5); k.add(g, c, m.x, m.y, m.z); };
  // 平面圖往上長：pts 是 [x,z]，levels 是 [縮放,高度]（可以外擴內縮，做分層塔身）
  k.loft = (c, pts, levels, x = 0, y = 0, z = 0) => {
    const n = pts.length; for (let j = 0; j < levels.length - 1; j++) { const [s0, y0] = levels[j], [s1, y1] = levels[j + 1], pos = [];
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], q = [[a[0] * s0, y0, a[1] * s0], [b[0] * s0, y0, b[1] * s0], [b[0] * s1, y1, b[1] * s1], [a[0] * s1, y1, a[1] * s1]]; pos.push(...q[0], ...q[2], ...q[1], ...q[0], ...q[3], ...q[2]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); k.add(g, typeof c === 'function' ? c(j) : c, x, y, z); }
    const [s, top] = levels[levels.length - 1]; if (s > 0.01) k.plan(typeof c === 'function' ? c(levels.length - 2) : c, pts.map((p) => [p[0] * s, p[1] * s]), 0.05, x, y + top, z);
  };
  // 平面圖拉高：pts 是 [x,z]
  k.plan = (c, pts, h, x = 0, y = 0, z = 0, holes = [], ry = 0) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1]))); for (const q of holes) s.holes.push(new THREE.Path(q.map((p) => new THREE.Vector2(p[0], -p[1])))); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 12 }); g.rotateX(-PI / 2); k.add(g, c, x, y, z, ry); };
  k.pad = (c, w, d, h = 1, x = 0, y = 0, z = 0, r = 4) => { const a = w / 2 - r, b = d / 2 - r, p = []; for (const [sx, sz, q] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 5; i++) { const t = ((q + i / 5) * PI) / 2; p.push([sx * a + r * cos(t), sz * b + r * sin(t)]); } k.plan(c, p, h, x, y, z); };
  k.disc = (c, r, h = 1, x = 0, y = 0, z = 0) => k.cyl(c, r, r, h, x, y, z, 40);
  k.ring = (c, R, r, x = 0, y = 0, z = 0, rx = 0, ry = 0, n = 40) => k.add(new THREE.TorusGeometry(R, r, 8, n), c, x, y, z, ry, rx);
  // 每一圈是橢圓：rings 是 [y, x偏移, rx, rz, z偏移]，做人像、石頭
  k.blob = (c, rings, n = 24, x = 0, y = 0, z = 0) => { const N = rings.length - 1; k.surf(c, (u, v) => { const q = v * N * 3, a = Math.min(N - 1, Math.floor(q / 3)), t = q / 3 - a, e = t * t * (3 - 2 * t), A = rings[a], B = rings[a + 1], m = (i) => (A[i] || 0) * (1 - e) + (B[i] || 0) * e, w = u * PI * 2; return [x + m(1) + cos(w) * m(2), y + A[0] * (1 - t) + B[0] * t, z + m(4) + sin(w) * m(3)]; }, n, N * 3, { out: [x + rings[N >> 1][1], y + rings[N >> 1][0], z] }); };
  // 窗戶：貼在方塊四面（nx、nz 是每面幾扇，ny 幾層）
  k.wins = (c, w, d, y, dy, nx, nz, ny, ww, wh, x = 0, z = 0, t = 0.35) => { for (let j = 0; j < ny; j++) { const Y = y + j * dy; for (let i = 0; i < nx; i++) { const X = x + ((i + 0.5) / nx - 0.5) * w; k.box(c, ww, wh, t, X, Y, z + d / 2); k.box(c, ww, wh, t, X, Y, z - d / 2); } for (let i = 0; i < nz; i++) { const Z = z + ((i + 0.5) / nz - 0.5) * d; k.box(c, t, wh, ww, x + w / 2, Y, Z); k.box(c, t, wh, ww, x - w / 2, Y, Z); } } };
  k.arch = (c, w, h, d, x, y, z, ry = 0) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(-r, h - r); s.absarc(0, h - r, r, PI, 0, true); s.lineTo(r, 0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: w < 3 ? 4 : 7 }); g.translate(0, 0, -d / 2); k.add(g, c, x, y, z, ry); };
  k.cols = (c, r, h, xs, y, zs) => { for (const x of xs) for (const z of zs) k.cyl(c, r, r, h, x, y, z, 8); };
  k.gable = (c, w, d, h, y, x = 0, z = 0, over = 1) => { const a = d / 2 + over; k.slab(c, [[-a, -0.5], [a, -0.5], [a, 0], [0, h], [-a, 0]], w + over * 2, x, y, z, PI / 2); }; // 屋脊左右向的雙斜屋頂
  k.steps = (c, w, n, dy, dz, x, y, z) => { for (let i = 0; i < n; i++) k.box(c, w, dy * (n - i), dz, x, y, z + i * dz); };
  // 飛簷屋頂（廡殿、攢尖）：n 邊形，R 到角的距離，r 頂端剩多少；sx、sz 拉長；四角翹起，瓦溝一深一淺
  k.eave = (c, w, d, h, y, x = 0, z = 0, { top = 0.45, lift = h * 0.28, rim = null, rc = null, thick = 0.7 } = {}) => {
    const a = w / 2, b = d / 2, ta = a * top, c2 = dim(c, 0.84), hh = (t) => h * t ** 1.45, up = (s, t) => lift * Math.abs(s) ** 4 * (1 - t) ** 2;
    const P = [(s, t) => [x + s * (a + (ta - a) * t), y + hh(t) + up(s, t), z + b * (1 - t)], (s, t) => [x + (a + (ta - a) * t), y + hh(t) + up(s, t), z - s * b * (1 - t)]];
    P.push((s, t) => { const p = P[0](s, t); return [p[0], p[1], 2 * z - p[2]]; }, (s, t) => { const p = P[1](s, t); return [2 * x - p[0], p[1], p[2]]; });
    P.forEach((f, q) => { const n = Math.max(6, Math.round((q % 2 ? d : w) / 1.7)); k.surf((i) => (i % 2 ? c : c2), (u, v) => f(u * 2 - 1, v), n, w < 14 ? 3 : 5, { out: [x, y - h * 2, z] }); k.surf(rim || G.cream, (u, v) => { const p = f(u * 2 - 1, 0); return [p[0], p[1] - thick * v, p[2]]; }, n, 1, { out: [x, y, z] }); });
    const e = rc || dim(c, 1.12); for (const sx of [-1, 1]) for (const f of [P[0], P[2]]) k.tube(e, range(6, (i) => { const p = f(sx, i / 5); return [p[0], p[1] + 0.25, p[2]]; }), w < 14 ? 0.26 : 0.42, w < 14 ? 4 : 8, w < 14 ? 4 : 6);
    if (ta > 0.6) { k.box(e, ta * 2 + 0.6, 1.1, 0.9, x, y + h - 0.2, z); for (const s of [-1, 1]) k.box(e, 0.9, 1.9, 0.9, x + s * ta, y + h, z); }
  };
  // 多邊形飛簷（八角塔、六角亭）
  k.tier = (c, n, R, r, h, y, x = 0, z = 0, { lift = h * 0.35, rim = G.cream, rot = 0 } = {}) => { const c2 = dim(c, 0.84), at = (i) => [sin((i / n) * PI * 2 + PI / n + rot), cos((i / n) * PI * 2 + PI / n + rot)]; for (let i = 0; i < n; i++) { const A = at(i), B = at(i + 1), f = (s, t) => { const q = R + (r - R) * t, e = Math.abs(2 * s - 1) ** 3; return [x + (A[0] * (1 - s) + B[0] * s) * q, y + h * t ** 1.4 + lift * e * (1 - t) ** 2, z + (A[1] * (1 - s) + B[1] * s) * q]; }; k.surf((u) => (u % 2 ? c : c2), f, 6, 3, { out: [x, y - 20, z] }); k.surf(rim, (u, v) => { const p = f(u, 0); return [p[0], p[1] - 0.5 * v, p[2]]; }, 6, 1, { out: [x, y, z] }); k.tube(dim(c, 1.1), range(4, (q) => { const p = f(0, q / 3); return [p[0], p[1] + 0.15, p[2]]; }), 0.26, 4, 4); } };
  k.ngon = (c, n, R, h, x = 0, y = 0, z = 0, rot = 0) => k.plan(c, range(n, (i) => [sin((i / n) * PI * 2 + PI / n + rot) * R, cos((i / n) * PI * 2 + PI / n + rot) * R]), h, x, y, z);
  // 閩南廟的燕尾脊屋頂：屋脊兩端往上翹、有剪黏的彩色屋脊；dragon 放雙龍搶珠
  k.swallow = (c, w, d, h, y, x = 0, z = 0, { lift = h * 0.45, ridge = G.jade, wall = G.red, dragon = false } = {}) => {
    const a = w / 2, b = d / 2, c2 = dim(c, 0.82), Y = (s, t) => y + h * t ** 1.3 + lift * Math.abs(s) ** 3 * (0.45 + 0.55 * t), n = Math.max(6, Math.round(w / 1.5));
    for (const q of [1, -1]) { k.surf((i) => (i % 2 ? c : c2), (u, v) => [x + (u * 2 - 1) * a, Y(u * 2 - 1, v), z + q * b * (1 - v)], n, 6, { out: [x, y - h * 3, z] }); k.surf(G.gold, (u, v) => [x + (u * 2 - 1) * a, Y(u * 2 - 1, 0) - 0.6 * v, z + q * b], n, 1, { out: [x, y, z] }); }
    for (const q of [1, -1]) k.surf(wall, (u, v) => [x + q * a * 0.93, y - 0.4 + v * (Y(0.93, 1 - Math.abs(u * 2 - 1)) - y), z + (u * 2 - 1) * b * 0.96], 8, 1, { out: [x, y, z] });
    const R = (s) => [x + s * a, y + h + lift * Math.abs(s) ** 3 + 0.4, z]; k.tube(ridge, range(13, (i) => R((i / 6 - 1) * 1.02)), 0.75, 26, 6); k.tube(G.red2, range(13, (i) => { const p = R((i / 6 - 1) * 1.14); return [p[0], p[1] + 0.85, p[2]]; }), (t) => 0.42 * (1 - Math.abs(2 * t - 1) ** 6 * 0.7), 28, 6);
    if (dragon) { const s = Math.min(1.5, w / 15); k.ball(G.gold, 0.9 * s, x, y + h + 3 * s, z); k.cyl(G.gold, 0.5 * s, 0.1, 1.5 * s, x, y + h + 3.6 * s, z, 6); for (const q of [-1, 1]) { k.tube((i) => (i % 2 ? '#4E9A78' : '#3E7F69'), [[8, 1.2, 0.25], [6.6, 3.2, 0.5], [5.2, 1.6, 0.65], [3.8, 3, 0.65], [2.6, 2.4, 0.5]].map((p) => [x + q * p[0] * s, y + h + p[1] * s, z, p[2] * s]), 0.5, 16, 6); k.ball('#4E9A78', 0.8 * s, x + q * 2.2 * s, y + h + 2.7 * s, z, 1.3, 1, 1); k.cyl(G.red2, 0.16 * s, 0.05, 1.3 * s, x + q * 2.8 * s, y + h + 3.3 * s, z, 5); } }
  };
  k.tree = (x, z, s = 1, c = G.leaf, y = 0) => { k.cyl(G.wood, 0.55 * s, 0.4 * s, 3.4 * s, x, y, z, 7); k.ball(c, 2.7 * s, x, y + 5 * s, z, 1, 0.95, 1); k.ball(dim(c, 1.14), 1.9 * s, x + 1.5 * s, y + 6.1 * s, z + 0.8 * s); k.ball(dim(c, 0.9), 1.9 * s, x - 1.5 * s, y + 4.4 * s, z - 0.6 * s); };
  k.pine = (x, z, s = 1, y = 0) => { k.cyl(G.wood, 0.5 * s, 0.35 * s, 2.4 * s, x, y, z, 6); for (let i = 0; i < 3; i++) k.cyl(i % 2 ? G.pine : '#4B7D5B', (3 - i * 0.7) * s, 0.2, 3.4 * s, x, y + (2 + i * 2.1) * s, z, 9); };
  k.palm = (x, z, s = 1, y = 0) => { k.tube(G.wood, [[x, y, z], [x + 0.4 * s, y + 4 * s, z], [x + 0.2 * s, y + 8 * s, z]], 0.35 * s); for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; k.tube(G.leaf, [[x + 0.2 * s, y + 8 * s, z, 0.45 * s], [x + cos(a) * 2 * s, y + 8.9 * s, z + sin(a) * 2 * s, 0.6 * s], [x + cos(a) * 3.8 * s, y + 7.4 * s, z + sin(a) * 3.8 * s, 0.1 * s]], 0.4, 7, 5); } };
  k.rock = (c, r, x, y, z, sx = 1, sy = 0.7, sz = 1) => { const g = new THREE.IcosahedronGeometry(r, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + 0.16 * sin(p.getX(i) * 3.1 / r + p.getY(i) * 5.3 / r + p.getZ(i) * 4.1 / r + x); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); } g.computeVertexNormals(); k.add(g, c, x, y, z, 0, 0, 0, sx, sy, sz); };
  k.hill = (c, w, d, h, x = 0, z = 0) => k.surf(c, (u, v) => { const a = u * PI * 2, r = 1 - v; return [x + cos(a) * r * w / 2 * (1 + 0.07 * sin(a * 3)), h * (1 - r * r) ** 1.15, z + sin(a) * r * d / 2 * (1 + 0.06 * cos(a * 4))]; }, 28, 8, { out: [x, -h * 2, z] });
  k.boat = (c, x, z, s = 1, ry = 0) => { const p = [[-5, 0], [-3.6, 1.5], [3.4, 1.5], [6, 0], [3.4, -1.5], [-3.6, -1.5]].map((q) => { const a = q[0] * s, b = q[1] * s; return [a * cos(ry) + b * sin(ry), -a * sin(ry) + b * cos(ry)]; }); k.loft(c, p, [[0.8, 0], [1, 1.6 * s]], x, 0.3, z); k.box(G.white, 3 * s, 1.7 * s, 1.9 * s, x - s * cos(ry), 1.8 * s, z + s * sin(ry), ry); k.rod(G.wood2, [x + 1.5 * s * cos(ry), 1.8 * s, z - 1.5 * s * sin(ry)], [x + 1.5 * s * cos(ry), 6 * s, z - 1.5 * s * sin(ry)], 0.14 * s); };
  k.lantern = (x, y, z, r = 0.8, c = G.red2) => { k.ball(c, r, x, y, z, 1, 0.85, 1); k.cyl(G.gold, r * 0.45, r * 0.45, r * 0.3, x, y + r * 0.7, z, 6); k.cyl(G.gold, r * 0.4, r * 0.4, r * 0.3, x, y - r * 1.0, z, 6); };
  k.flag = (c, x, y, z, h = 10) => { k.cyl(G.steel, 0.22, 0.18, h, x, y, z, 6); k.box(c, 4, 2.4, 0.2, x + 2.1, y + h - 2.6, z); };
  k.wheel = (R, y, z, n, cols, rim = G.white, x = 0) => { for (const q of [-1.2, 1.2]) k.ring(rim, R, 0.55, x, y, z + q, 0, 0, 56); k.ring(rim, R * 0.62, 0.32, x, y, z, 0, 0, 40); k.add(new THREE.CylinderGeometry(2, 2, 5, 20), G.gold, x, y, z, 0, PI / 2); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, X = x + sin(a) * R, Y = y + cos(a) * R; k.rod(rim, [x, y, z], [X, Y, z], 0.2, 5); const c = cols[i % cols.length]; k.ball(c, 1.7, X, Y - 1.5, z, 1, 1.05, 1); k.cyl(G.sky, 1.72, 1.72, 0.9, X, Y - 1.7, z, 12); } };
  // 塔架吊橋：兩座塔、主纜、吊索、橋面
  k.suspend = (L, y, { tower = 16, sag = 9, c = G.red, deck = G.wood, w = 4, span = 0.62, draw = null } = {}) => { const a = (L * span) / 2, b = L / 2; k.box(deck, L, 0.8, w, 0, y, 0); for (const s of [-1, 1]) { for (const q of [-1, 1]) { if (!draw) k.box(c, 1.3, tower + y, 1.3, s * a, 0, q * w * 0.6); k.rod(G.steel, [s * a, y + tower, q * w * 0.6], [s * b, y + 0.6, q * w * 0.6], 0.22); } if (draw) draw(s * a); else { k.box(c, 1.1, 1.2, w * 1.4, s * a, y + tower - 1.4, 0); k.box(c, 1.1, 1, w * 1.4, s * a, y + tower * 0.55, 0); } } for (const q of [-1, 1]) { const f = (t) => y + tower - sag * (1 - (2 * t - 1) ** 2); k.tube(G.steel, range(13, (i) => [-a + (i / 12) * 2 * a, f(i / 12), q * w * 0.6]), 0.26, 24, 6); for (let i = 1; i < 16; i++) { const t = i / 16, X = -a + t * 2 * a; k.rod(G.steel, [X, f(t), q * w * 0.6], [X, y, q * w * 0.6], 0.1, 4); } k.box(c, L, 0.3, 0.2, 0, y + 1.9, q * w * 0.5); } };
  // 廟：三川殿（中間高、兩邊低）＋後面的正殿；o 可換瓦色、牆色、鐘鼓樓、樓層
  k.temple = (o = {}) => { const t = o.tile || G.tile, w = o.wall || G.red, W = o.w || 40, s = W / 40, rg = o.ridge || G.jade; k.box(G.stone, W + 6, 1.6, 34 * s, 0, 0, -3 * s); k.steps(G.stone, 12 * s, 3, 0.5, 1, 0, 0, 14.4 * s);
    k.box(w, W * 0.9, 8 * s, 10 * s, 0, 1.6, 5 * s); for (const x of [-15, -9.5, -4, 4, 9.5, 15]) { k.cyl(o.col || G.stone, 0.85 * s, 0.85 * s, 8 * s, x * s, 1.6, 11.6 * s, 10); if (Math.abs(x) < 5) k.tube(G.jade, range(9, (i) => [x * s + sin(i * 1.5) * 1.05 * s, 1.8 + i * 0.95 * s, 11.6 * s + cos(i * 1.5) * 1.05 * s]), 0.32 * s, 24, 5); } for (const x of [-12.2, 0, 12.2]) { k.box('#6E2A20', 5 * s, 6 * s, 0.4, x * s, 1.6, 10.1 * s); k.box(G.gold, 0.3, 6 * s, 0.6, x * s, 1.6, 10.1 * s); k.box(G.gold, 5.4 * s, 0.9 * s, 0.6, x * s, 7.8 * s, 10.2 * s); }
    for (const q of [-1, 1]) { k.swallow(t, 13.5 * s, 16 * s, 4.4 * s, 9.8 * s, q * 13.8 * s, 5 * s, { ridge: rg, wall: w }); k.lantern(q * 6.8 * s, 7.4 * s, 13 * s, 1.1 * s); }
    k.box(w, 13 * s, 3.4 * s, 9 * s, 0, 9.4 * s, 5 * s); k.box(G.gold, 6 * s, 1.8 * s, 0.4, 0, 10.4 * s, 9.7 * s); k.swallow(t, 18 * s, 17 * s, 5.4 * s, 12.8 * s, 0, 5 * s, { ridge: rg, wall: w, dragon: true });
    k.box(w, W * 0.62, 11 * s, 11 * s, 0, 1.6, -12 * s); if (o.palace) { k.eave(t, W * 0.76, 18 * s, 4 * s, 12 * s, 0, -12 * s, { top: 0.7 }); k.box(w, W * 0.46, 4.4 * s, 8 * s, 0, 14.4 * s, -12 * s); k.swallow(t, W * 0.6, 14 * s, 6 * s, 19 * s, 0, -12 * s, { ridge: rg, wall: w, dragon: true }); } else { k.swallow(t, W * 0.74, 18 * s, 6.4 * s, 12.8 * s, 0, -12 * s, { ridge: rg, wall: w, dragon: true }); }
    if (o.towers !== 0) for (const q of [-1, 1]) { const X = q * (W * 0.5 + 0.6), Z = -5 * s; k.ngon(w, 6, 3.8 * s, 12 * s, X, 1.6, Z); k.tier(t, 6, 6.4 * s, 3 * s, 2.4 * s, 12.6 * s, X, Z); k.ngon(o.wall2 || G.cream, 6, 3 * s, 4 * s, X, 14.4 * s, Z); k.tier(t, 6, 5.6 * s, 0.4, 4.6 * s, 18 * s, X, Z); k.ball(G.gold, 0.8 * s, X, 23 * s, Z); }
    k.cyl(G.gold, 1.5 * s, 2 * s, 2.4 * s, 0, 0.2, 21 * s, 12); for (const q of [-1, 1]) { k.box(G.stone, 2.2 * s, 2 * s, 2.6 * s, q * 9 * s, 0, 17.5 * s); k.ball(G.conc, 1.4 * s, q * 9 * s, 3.2 * s, 17.4 * s, 1, 1.1, 1.2); k.ball(G.conc, 1 * s, q * 9 * s, 4.8 * s, 18.2 * s); } };
  k.lighthouse = (c, h, r, { x = 0, y = 0, z = 0, top = G.black, bands = null, n = 20 } = {}) => { const R = (t) => r * (1 - 0.32 * t); const N = bands ? bands.length : 1; for (let i = 0; i < N; i++) k.cyl(bands ? bands[i] : c, R(i / N), R((i + 1) / N), h / N, x, y + (i * h) / N, z, n); k.cyl(top, r * 0.95, r * 0.95, 0.9, x, y + h, z, 20); k.ring(top, r * 0.92, 0.14, x, y + h + 2, z, PI / 2); for (let i = 0; i < 10; i++) k.cyl(top, 0.1, 0.1, 1.4, x + cos(i * 0.628) * r * 0.92, y + h + 0.7, z + sin(i * 0.628) * r * 0.92, 4); k.cyl(G.sky, r * 0.55, r * 0.55, r * 0.95, x, y + h + 0.9, z, 12); k.ball(G.warm, r * 0.3, x, y + h + 0.9 + r * 0.5, z); k.lathe(top, [[r * 0.72, 0], [r * 0.6, r * 0.2], [r * 0.3, r * 0.5], [0.01, r * 0.62]], x, y + h + 0.9 + r * 0.95, z, 18); k.cyl(top, 0.14, 0.1, r * 0.6, x, y + h + 0.9 + r * 1.5, z, 5); };
  k.train = (c, x, y, z, n = 2, c2 = G.cream) => { for (let i = 0; i < n; i++) { const X = x + i * 11; k.box(c, 10, 3.6, 3.6, X, y + 0.9, z); k.box(c2, 10.1, 0.6, 3.7, X, y + 1.7, z); k.box(G.night, 8.6, 1.2, 3.8, X, y + 2.7, z); k.box(dim(c, 0.8), 9.6, 0.5, 3, X, y + 4.5, z); for (const q of [-3, 3]) k.box(G.black, 2.4, 1, 3.4, X + q, y, z); } };
  k.rail = (L, x, y, z) => { for (let i = 0; i < L / 2; i++) k.box(G.wood2, 0.9, 0.3, 5.4, x - L / 2 + 1 + i * 2, y, z); for (const q of [-1.5, 1.5]) k.box(G.steel, L, 0.4, 0.35, x, y + 0.3, z + q); };
  return k;
}
