/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 獅仔的小道具庫：房子、廟頂、燈塔、碗、魚、鳥、船、燈籠、山、雲、水果…
  每個函式第一個參數 C 是 Clay（在哪個局部座標裡做），底部在 y=0、置中、高約 0.1～0.18。
  後半段替 Lion 加上快捷做法：go（一次做好身體臉鬃毛尾巴）、hat 頭上、badge 胸前、side 身旁、pack 背上、shirt 衣服。
*/
import { THREE, V, PI, TAU, INK, WHITE, GOLD, GOLD_D, RED, tint, geoFrom, surfaceGeo, blobSurf, tubeGeo, turnGeo, plateGeo, squareMod, polar, roundRect, petal, star, Lion, leafR, BODY_AT } from './kit.js';
const { sin, cos, sqrt, abs, max, min, pow } = Math;

/* ---------- 基本形 ---------- */
export const box = (C, c, w, h, d, p = [0, 0, 0], o = {}) => C.plate(c, roundRect(w - 0.003, h - 0.003, min(w, h) * (o.round ?? 0.14), 2), max(0.001, d - 0.003), { bevel: 0.0015, ...o, p }); // p 是中心
export const cyl = (C, c, r1, r2, h, p = [0, 0, 0], o = {}) => C.turn(c, [[0, 0], [r1, 0], [r2, h], [0, h]], { seg: 18, ...o, p });
export const dome = (C, c, r, h, p = [0, 0, 0], o = {}) => C.turn(c, Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * PI / 2; return [r * cos(a), h * sin(a)]; }), { hard: false, seg: 24, ...o, p });
export const ring = (C, c, R, r, p = [0, 0, 0], o = {}) => C.put(new THREE.TorusGeometry(R, r, 7, 22), c, { ...o, p });
export const coin = (C, c, r, t, p = [0, 0, 0], o = {}) => C.at({ p }, (D) => D.turn(c, [[0, -t / 2], [r - t * 0.3, -t / 2], [r, 0], [r - t * 0.3, t / 2], [0, t / 2]], { seg: 20, r: [PI / 2, 0, 0], ...o })); // 面向 +z 的圓餅
export const rod = (C, c, a, b, r = 0.003, o = {}) => C.tube(c, [a, b], r, { seg: 1, sides: 6, ...o });
export const glyph = (C, c, lines, s, p = [0, 0, 0], r = 0.0032) => { for (const [a, b, d, e] of lines) rod(C, c, [p[0] + a * s, p[1] + b * s, p[2]], [p[0] + d * s, p[1] + e * s, p[2]], r); };
export const CH = {
  大: [[-0.8, 0.35, 0.8, 0.35], [0, 0.95, -0.1, 0.2], [-0.1, 0.2, -0.75, -0.85], [0.02, 0.25, 0.75, -0.85]],
  米: [[-0.85, 0.05, 0.85, 0.05], [0, 0.95, 0, -0.95], [-0.55, 0.75, -0.25, 0.35], [0.55, 0.75, 0.25, 0.35], [-0.1, 0, -0.75, -0.75], [0.1, 0, 0.75, -0.75]],
  中: [[-0.65, 0.5, 0.65, 0.5], [-0.65, -0.2, 0.65, -0.2], [-0.65, 0.5, -0.65, -0.2], [0.65, 0.5, 0.65, -0.2], [0, 0.95, 0, -0.95]],
  平: [[-0.7, 0.75, 0.7, 0.75], [-0.85, -0.05, 0.85, -0.05], [0, 0.75, 0, -0.95], [-0.4, 0.5, -0.25, 0.2], [0.4, 0.5, 0.25, 0.2]],
  日: [[-0.5, 0.85, 0.5, 0.85], [-0.5, 0, 0.5, 0], [-0.5, -0.85, 0.5, -0.85], [-0.5, 0.85, -0.5, -0.85], [0.5, 0.85, 0.5, -0.85]],
  山: [[0, 0.9, 0, -0.65], [-0.75, 0.25, -0.75, -0.65], [0.75, 0.25, 0.75, -0.65], [-0.75, -0.65, 0.75, -0.65]],
  豆: [[-0.7, 0.85, 0.7, 0.85], [-0.45, 0.5, 0.45, 0.5], [-0.45, 0, 0.45, 0], [-0.45, 0.5, -0.45, 0], [0.45, 0.5, 0.45, 0], [-0.3, -0.25, -0.2, -0.6], [0.3, -0.25, 0.2, -0.6], [-0.85, -0.85, 0.85, -0.85]],
  油: [[-0.8, 0.7, -0.6, 0.5], [-0.85, 0.2, -0.65, 0], [-0.85, -0.8, -0.6, -0.35], [-0.35, 0.4, 0.8, 0.4], [-0.35, -0.8, 0.8, -0.8], [-0.35, 0.4, -0.35, -0.8], [0.8, 0.4, 0.8, -0.8], [0.22, 0.9, 0.22, -0.8], [-0.35, -0.2, 0.8, -0.2]],
};
export const steam = (C, p = [0, 0, 0], s = 1, c = WHITE) => { for (const [x, k] of [[-0.018, 1], [0.012, -1]]) C.tube(c, [0, 1, 2, 3, 4].map((i) => [p[0] + (x + sin(i * 1.6) * 0.008 * k) * s, p[1] + (i * 0.013 + abs(x) * 0.3) * s, p[2]]), (t) => 0.0052 * s * (1 - t * 0.6), { seg: 10, sides: 6 }); };
export const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---------- 建築 ---------- */
// 閩南廟頂：弧形屋面＋燕尾脊
export function roof(C, { w = 0.13, d = 0.09, h = 0.032, c = '#C8552F', ridge = GOLD, p = [0, 0, 0], tail = 0.02, ribs = 9 } = {}) {
  C.at({ p }, (D) => {
    const prof = [[-d / 2 - 0.006, 0.006], [-d / 2, 0], [d / 2, 0], [d / 2 + 0.006, 0.006], [d * 0.28, h * 0.42], [0, h], [-d * 0.28, h * 0.42]];
    D.plate(c, prof, w, { r: [0, PI / 2, 0], bevel: 0.0015 });
    for (let k = 0; k < ribs; k++) { const x = (k / (ribs - 1) - 0.5) * (w - 0.004); for (const s of [-1, 1]) D.tube(tint(c, -0.07), [[x, 0.007, s * (d / 2 + 0.006)], [x, h * 0.45, s * d * 0.28], [x, h, 0]], 0.0028, { seg: 4, sides: 5 }); }
    D.tube(ridge, [[-w / 2 - 0.012, h + tail, 0], [-w / 2 + 0.008, h + 0.005, 0], [0, h + 0.002, 0], [w / 2 - 0.008, h + 0.005, 0], [w / 2 + 0.012, h + tail, 0]], (t) => 0.0055 - abs(t - 0.5) * 0.004, { seg: 14, sides: 6 });
  });
}
// 八角／多角屋頂
export const polyRoof = (C, c, n, r, h, y, top = GOLD) => { const m = (a) => 1 / max(cos(((a + PI / n) % (TAU / n)) - PI / n), 0.7); C.turn(c, [[r * 0.86, y - 0.002], [r, y], [r * 0.55, y + h * 0.45], [r * 0.12, y + h], [0, y + h]], { seg: n * 4, mod: m }); if (top) C.ball(top, [r * 0.1, r * 0.16, r * 0.1], [0, y + h + r * 0.1, 0], { w: 8, h: 6 }); };
export const polyMod = (n) => (a) => 1 / max(cos(((a + PI / n) % (TAU / n)) - PI / n), 0.7);
export function house(C, { w = 0.06, h = 0.045, d = 0.05, wall = WHITE, top = RED, rh = 0.025, door = '#6B4A2E', win = '#F9DE8C', p = [0, 0, 0] } = {}) {
  C.at({ p }, (D) => {
    box(D, wall, w, h, d, [0, h / 2, 0], { round: 0.03 });
    D.plate(top, [[-d / 2 - 0.006, 0], [d / 2 + 0.006, 0], [0, rh]], w + 0.01, { p: [0, h, 0], r: [0, PI / 2, 0], bevel: 0.0015 });
    if (door) box(D, door, w * 0.24, h * 0.55, 0.004, [-w * 0.18, h * 0.28, d / 2]);
    if (win) box(D, win, w * 0.24, h * 0.3, 0.004, [w * 0.2, h * 0.55, d / 2]);
  });
}
export function lighthouse(C, { h = 0.13, r = 0.032, c = WHITE, band = null, cap = '#3A3F47', n = 3, sides = 0 } = {}) {
  const mod = sides ? polyMod(sides) : null, seg = sides ? sides * 4 : 20, R = (t) => r * (1 - t * 0.28), H = h * 0.72;
  for (let k = 0; k < n * 2; k++) { const a = k / (n * 2), b = (k + 1) / (n * 2); C.turn(k % 2 && band ? band : c, [[R(a), H * a], [R(b), H * b]], { seg, mod }); }
  C.turn(cap, [[R(1), H - 0.002], [r * 0.98, H + 0.003], [r * 0.98, H + 0.008], [0, H + 0.008]], { seg, mod });
  C.turn('#FFE58A', [[r * 0.5, H + 0.008], [r * 0.5, H + 0.026]], { seg: 14, glow: true });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; rod(C, cap, [sin(a) * r * 0.54, H + 0.008, cos(a) * r * 0.54], [sin(a) * r * 0.54, H + 0.026, cos(a) * r * 0.54], 0.0016); }
  dome(C, cap, r * 0.7, h * 0.13, [0, H + 0.025, 0], { seg: 16 }); C.ball(cap, 0.0042, [0, H + 0.028 + h * 0.13, 0], { w: 8, h: 6 });
}
export function pagoda(C, { n = 4, r = 0.04, h = 0.034, wall = '#F2D27A', c = '#C8552F', sides = 8, top = GOLD } = {}) {
  for (let k = 0; k < n; k++) { const q = 1 - k * 0.13, y = k * h; C.turn(wall, [[r * 0.72 * q, y], [r * 0.72 * q, y + h * 0.66]], { seg: sides * 4, mod: polyMod(sides) }); C.turn(c, [[r * 0.72 * q, y + h * 0.6], [r * 1.08 * q, y + h * 0.66], [r * 0.6 * q, y + h]], { seg: sides * 4, mod: polyMod(sides) }); }
  polyRoof(C, c, sides, r * (1 - n * 0.11), h * 0.8, n * h - 0.004, top);
}
export function arches(C, { n = 3, w = 0.16, h = 0.05, d = 0.03, c = WHITE, deck = null } = {}) { // 連拱
  const s = w / n, sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(-w / 2, h); sh.lineTo(w / 2, h); sh.lineTo(w / 2, 0);
  for (let k = n - 1; k >= 0; k--) { const x = -w / 2 + s * (k + 0.5); sh.lineTo(x + s * 0.36, 0); for (let i = 0; i <= 8; i++) { const a = (i / 8) * PI; sh.lineTo(x + cos(a) * s * 0.36, h * 0.28 + sin(a) * min(s * 0.36, h * 0.56)); } sh.lineTo(x - s * 0.36, 0); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 2 }); g.translate(0, 0, -d / 2); C.put(g, c);
  if (deck) box(C, deck, w + 0.008, 0.007, d + 0.008, [0, h + 0.003, 0]);
}
export function turbine(C, { h = 0.13, c = WHITE, a0 = 0.3, r = 0.055 } = {}) { C.tube(c, [[0, 0, 0], [0, h, 0]], (t) => 0.0068 - t * 0.003, { seg: 2, sides: 8 }); C.ball(c, [0.007, 0.007, 0.012], [0, h, 0.004], { w: 8, h: 6 }); const g = plateGeo([[-0.004, 0], [0.004, 0], [0.007, r * 0.3], [0.001, r], [-0.003, r * 0.4]], 0.002, 0.001); for (let k = 0; k < 3; k++) C.put(g, c, { p: [0, h, 0.014], r: [0, 0, a0 + (k / 3) * TAU] }); }

/* ---------- 吃的 ---------- */
export function bowl(C, { c = WHITE, band = null, r = 0.095, h = 0.058, soup = '#D9A766', level = 0.82 } = {}) {
  C.turn(c, [[0, 0], [r * 0.42, 0], [r * 0.44, h * 0.14], [r * 0.74, h * 0.38], [r * 0.95, h * 0.78], [r, h], [r * 1.02, h * 1.02], [r * 0.98, h * 1.03], [r * 0.9, h * level]], { hard: false, seg: 28 });
  if (band) C.turn(band, [[r * 0.968, h * 0.82], [r * 0.99, h * 0.9], [r * 1.0, h * 0.9]], { seg: 28 });
  if (soup) C.turn(soup, [[r * 0.94, h * level], [0, h * level + 0.002]], { seg: 24 });
}
export const chopsticks = (C, p, c = '#B5452F') => { for (const s of [0, 1]) C.tube(c, [[p[0], p[1], p[2] - s * 0.014], [p[0] + 0.055, p[1] + 0.075, p[2] - 0.01 - s * 0.018]], (t) => 0.003 + t * 0.0015, { seg: 2, sides: 6 }); };
export const dish = (C, c = WHITE, r = 0.09, trim = null) => { C.turn(c, [[0, 0], [r * 0.55, 0], [r, 0.012], [r, 0.015], [r * 0.6, 0.006], [0, 0.005]], { seg: 28 }); if (trim) C.turn(trim, [[r * 0.97, 0.0145], [r * 1.005, 0.0165], [r * 1.005, 0.013]], { hard: false, seg: 28 }); };
export const lump = (r, k = 0, a = 0.1) => surfaceGeo(blobSurf(r, r * 0.85, r * 0.95, [[k, 0.5, a, 0.5], [k + 2, -0.2, a, 0.5], [k + 4, 0.4, a * 0.9, 0.45], [k + 1, 1.2, -a * 0.6, 0.4]]), 12, 9);
export const leaf = (C, c, w, h, o = {}) => C.plate(c, petal(w, h), 0.0025, { bevel: 0.0014, ...o });
export function fruit(C, c, r, p = [0, 0, 0], { sy = 0.95, stem = '#6B4A2E', green = '#5D9A4E', leaves = 1 } = {}) { C.ball(c, [r, r * sy, r], [p[0], p[1] + r * sy, p[2]], { w: 18, h: 13 }); C.tube(stem, [[p[0], p[1] + r * sy * 1.9, p[2]], [p[0] + r * 0.08, p[1] + r * sy * 2.3, p[2]]], r * 0.07, { seg: 2, sides: 5 }); for (let k = 0; k < leaves; k++) leaf(C, green, r * 0.55, r * 1.05, { p: [p[0], p[1] + r * sy * 2, p[2]], r: [-0.35, k * 2.6, -1.0] }); }
export function bottle(C, { c = '#D5402B', label = WHITE, cap = GOLD, r = 0.03, h = 0.15, neck = 0.38 } = {}) {
  const b = h * 0.6; C.turn(c, [[0, 0], [r * 0.92, 0], [r, 0.004], [r, b], [r * 0.75, b + h * 0.08], [r * neck, b + h * 0.16], [r * neck, h * 0.88]], { seg: 20 });
  if (label) C.turn(label, [[r * 1.01, b * 0.22], [r * 1.04, b * 0.22], [r * 1.04, b * 0.82], [r * 1.01, b * 0.82]], { seg: 20 });
  C.turn(cap, [[r * neck * 1.3, h * 0.86], [r * neck * 1.3, h * 0.97], [r * neck * 0.7, h], [0, h]], { seg: 14 });
}
export function jar(C, { c = '#7A4A2E', lid = RED, r = 0.05, h = 0.09, tag = null } = {}) { C.turn(c, [[0, 0], [r * 0.7, 0], [r * 0.95, h * 0.3], [r, h * 0.55], [r * 0.8, h * 0.84], [r * 0.58, h * 0.92], [r * 0.62, h]], { hard: false, seg: 24 }); C.turn(lid, [[r * 0.6, h * 0.93], [r * 0.78, h * 0.98], [r * 0.7, h * 1.08], [r * 0.3, h * 1.17], [0, h * 1.18]], { hard: false, seg: 22 }); C.turn(GOLD, [[r * 0.6, h * 0.9], [r * 0.68, h * 0.93], [r * 0.62, h * 0.97]], { hard: false, seg: 20 }); if (tag) { C.plate(tag, [[0, 0.024], [0.024, 0], [0, -0.024], [-0.024, 0]], 0.003, { p: [0, h * 0.5, r * 0.99], r: [0.05, 0, 0], bevel: 0.001 }); } }
export function teapot(C, { c = '#9A4E32', s = 1 } = {}) { C.at({ s }, (D) => { D.turn(c, [[0, 0], [0.03, 0], [0.046, 0.022], [0.044, 0.04], [0.026, 0.055], [0, 0.056]], { hard: false, seg: 22 }); D.turn(tint(c, 0.06), [[0.026, 0.053], [0.022, 0.06], [0.006, 0.065], [0, 0.066]], { hard: false, seg: 16 }); D.ball(c, 0.0062, [0, 0.07, 0], { w: 8, h: 6 }); D.tube(c, [[0.036, 0.022, 0], [0.058, 0.032, 0], [0.068, 0.052, 0]], (t) => 0.0095 * (1 - t * 0.45), { seg: 7, sides: 8 }); D.tube(c, [[-0.038, 0.044, 0], [-0.066, 0.045, 0], [-0.066, 0.02, 0], [-0.042, 0.014, 0]], 0.0046, { seg: 12, sides: 6 }); }); }
export function teacup(C, { c = WHITE, tea = '#C97A35', r = 0.05, h = 0.045, saucer = null } = {}) { if (saucer) dish(C, saucer, r * 1.45); C.at({ p: [0, saucer ? 0.006 : 0, 0] }, (D) => { D.turn(c, [[0, 0], [r * 0.5, 0], [r * 0.82, h * 0.45], [r, h], [r * 0.93, h], [r * 0.85, h * 0.8]], { hard: false, seg: 24 }); D.turn(tea, [[r * 0.9, h * 0.8], [0, h * 0.81]], { seg: 20 }); }); }

/* ---------- 動物 ---------- */
export function fish(C, { c = '#5C87A0', belly = WHITE, len = 0.17, fat = 1, fin = null, eye = WHITE, lo = false } = {}) { // 頭朝 +x；lo：一大群小魚用的簡化版
  const L = len / 2, f = fin || tint(c, -0.08);
  C.put(surfaceGeo((d) => V([d.x * L * 0.8, d.y * L * 0.36 * fat * (1 - max(0, -d.x) * 0.45), d.z * L * 0.27 * fat * (1 - max(0, -d.x) * 0.5)]), lo ? 10 : 20, lo ? 7 : 14), c, { r: [0, 0, 0] });
  C.put(surfaceGeo((d) => V([d.x * L * 0.72 + L * 0.03, d.y * L * 0.26 * fat - L * 0.12 * fat, d.z * L * 0.235 * fat]), lo ? 9 : 18, lo ? 6 : 12), belly);
  C.plate(f, [[0, -0.02], [0.3, 0], [0, 0.02], [-0.42, 0.42], [-0.26, 0], [-0.42, -0.42]].map(([x, y]) => [x * L, y * L]), L * 0.06, { p: [-L * 0.82, 0, 0], bevel: 0.001 });
  if (lo) { for (const s of [-1, 1]) C.ball(INK, [L * 0.07, L * 0.07, L * 0.04], [L * 0.52, L * 0.08 * fat, s * L * 0.21 * fat], { w: 5, h: 4 }); return; }
  C.plate(f, [[-0.3, 0], [0.22, 0], [-0.12, 0.26], [-0.34, 0.22]].map(([x, y]) => [x * L, y * L]), L * 0.05, { p: [0, L * 0.32 * fat, 0], bevel: 0.001 });
  for (const s of [-1, 1]) { C.plate(f, [[0, 0.05], [0, -0.05], [-0.3, -0.16], [-0.26, 0.02]].map(([x, y]) => [x * L, y * L]), L * 0.04, { p: [L * 0.22, -L * 0.06, s * L * 0.25 * fat], r: [0, -s * 0.5, 0], bevel: 0.001 }); C.ball(eye, [L * 0.075, L * 0.075, L * 0.04], [L * 0.52, L * 0.08 * fat, s * L * 0.2 * fat], { w: 10, h: 8 }); C.ball(INK, [L * 0.045, L * 0.045, L * 0.03], [L * 0.535, L * 0.08 * fat, s * L * 0.225 * fat], { w: 8, h: 6 }); }
}
export function bird(C, { c = WHITE, wing = null, head = null, beak = '#F2A33C', bl = 0.02, crest = null, s = 1, legs = null } = {}) { // 面向 +z，站著
  C.at({ s }, (D) => {
    D.put(surfaceGeo(blobSurf(0.032, 0.03, 0.044, [[PI, 0.4, 0.28, 0.5]]), 16, 12), c, { p: [0, 0.034, -0.004] }); D.ball(head || c, [0.023, 0.023, 0.024], [0, 0.072, 0.026], { w: 14, h: 10 });
    D.tube(beak, [[0, 0.07, 0.044], [0, 0.067, 0.048 + bl]], (t) => 0.0065 * (1 - t * 0.75), { seg: 3, sides: 7 });
    for (const q of [-1, 1]) { D.ball(INK, 0.0038, [q * 0.0165, 0.077, 0.041], { w: 7, h: 5 }); D.put(surfaceGeo(blobSurf(0.009, 0.02, 0.036, [[PI, -0.2, 0.3, 0.5]]), 12, 9), wing || tint(c, -0.08), { p: [q * 0.031, 0.038, -0.01], r: [0.25, 0, q * 0.12] }); if (legs) rod(D, legs, [q * 0.01, 0.01, 0], [q * 0.012, -0.012, 0.004], 0.002); }
    if (crest) for (const a of [-0.35, 0, 0.35]) D.tube(crest, [[0, 0.088, 0.018], [sin(a) * 0.01, 0.104, -0.002], [sin(a) * 0.022, 0.11, -0.022]], leafR(0.0052, 0.4), { seg: 5, sides: 5 });
  });
}
export function shell(C, { c = '#6B8A4A', plate = '#8FAE62', rim = '#4E6B3A', r = 0.07, h = 0.05 } = {}) { // 龜殼
  dome(C, c, r, h, [0, 0, 0], { mod: null }); C.turn(rim, [[r * 0.95, -0.006], [r * 1.12, -0.004], [r * 1.1, 0.006], [r * 0.95, 0.008]], { hard: false, seg: 26 });
  const hex = (n) => polar(6, () => n); C.plate(plate, hex(r * 0.32), 0.004, { p: [0, h * 0.985, 0], r: [-PI / 2, 0, 0] }); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, d = V([sin(a) * 0.72, 0.62, cos(a) * 0.72]); C.plate(plate, hex(r * 0.27), 0.004, { p: [sin(a) * r * 0.7, h * 0.7, cos(a) * r * 0.7], face: d }); }
}

/* ---------- 其他 ---------- */
export function lantern(C, { c = RED, r = 0.026, p = [0, 0, 0], tassel = GOLD, sy = 0.85, ribs = true, glow = false } = {}) { // p 是頂端吊點
  C.at({ p }, (D) => { const h = r * sy; D.ball(c, [r, h, r], [0, -h - r * 0.25, 0], { w: 16, h: 10, flat: glow }); for (const y of [-r * 0.22, -h * 2 - r * 0.28]) D.turn(GOLD, [[0, y - r * 0.09], [r * 0.5, y - r * 0.09], [r * 0.5, y + r * 0.09], [0, y + r * 0.09]], { seg: 12 }); if (ribs) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; D.tube(tint(c, -0.08), [-1, -0.5, 0, 0.5, 1].map((t) => { const q = sqrt(max(0, 1 - t * t * 0.86)) * r * 1.01; return [sin(a) * q, -h - r * 0.25 + t * h * 0.94, cos(a) * q]; }), r * 0.035, { seg: 6, sides: 4 }); } if (tassel) D.turn(tassel, [[r * 0.2, -h * 2 - r * 1.15], [r * 0.12, -h * 2 - r * 0.4], [0, -h * 2 - r * 0.35]], { seg: 8 }); });
}
export function flag(C, { h = 0.3, c = RED, trim = GOLD, w = 0.09, fh = 0.1, tri = true, pole = '#8A5A34' } = {}) { C.tube(pole, [[0, 0, 0], [0, h, 0]], 0.005, { seg: 2, sides: 7 }); C.ball(GOLD, [0.007, 0.013, 0.007], [0, h + 0.01, 0], { w: 9, h: 7 }); const f = (k, t) => C.plate(k, tri ? [[0, h - 0.012], [w, h - 0.012 - fh / 2], [0, h - 0.012 - fh]].map(([x, y]) => [x * t, (y - (h - 0.012 - fh / 2)) * t + (h - 0.012 - fh / 2)]) : [[0, h - 0.012], [w, h - 0.02], [w, h - 0.02 - fh], [0, h - 0.012 - fh]].map(([x, y]) => [w / 2 + (x - w / 2) * t, (y - (h - 0.016 - fh / 2)) * t + (h - 0.016 - fh / 2)]), t === 1 ? 0.003 : 0.0055, { bevel: 0.001 }); f(trim, 1); f(c, 0.78); }
export function mountain(C, { c = '#5E8A62', r = 0.09, h = 0.1, snow = null, k = 1, p = [0, 0, 0], n = 5 } = {}) { const m = (a, t) => 1 + 0.12 * cos(a * n + k) * (1 - t * 0.6) + 0.06 * cos(a * (n + 4) + k * 2); C.turn(c, [[r, 0], [r * 0.72, h * 0.3], [r * 0.4, h * 0.65], [r * 0.08, h], [0, h]], { seg: 26, mod: m, p }); if (snow) C.turn(snow, [[r * 0.46, h * 0.6], [r * 0.36, h * 0.72], [r * 0.1, h * 1.015], [0, h * 1.015]], { seg: 26, mod: (a, t) => m(a, 0.6) + 0.06 * cos(a * 7), p }); }
export const cloud = (C, p, s = 1, c = WHITE) => { for (const [x, y, r] of [[0, 0.004, 0.02], [-0.022, 0, 0.015], [0.022, 0, 0.0155], [0.009, 0.011, 0.0145], [-0.012, 0.01, 0.0135]]) C.ball(c, r * s, [p[0] + x * s, p[1] + y * s, p[2]], { w: 11, h: 8 }); };
export function boat(C, { c = RED, trim = WHITE, L = 0.16, w = 0.05, h = 0.034, up = 0.024, deck = '#B98A55' } = {}) { // 船頭朝 +z
  const hull = (k, y0) => surfaceGeo((d) => { const z = Math.sign(d.z) * pow(abs(d.z), 0.8); return V([d.x * w / 2 * k * sqrt(max(0, 1 - z * z * 0.55)), (d.y < y0 ? d.y * h : y0 * h) + h + up * z * z, z * L / 2 * k]); }, 22, 14);
  C.put(hull(1, 0.12), c); C.put(hull(1.04, -0.1), c); C.tube(trim, Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * TAU, z = cos(a); return [sin(a) * w * 0.51 * sqrt(max(0.05, 1 - z * z * 0.55)), h * 1.08 + up * z * z, z * L / 2 * 1.02]; }), 0.0035, { closed: true, seg: 34, sides: 5 });
  if (deck) C.put(hull(0.88, 0.2), deck);
}
export const water = (C, r = 0.1, c = '#5FAFC8', foam = '#CDEAF0') => { C.turn(c, [[r * 0.9, -0.006], [r, 0], [r * 0.98, 0.006], [0, 0.007]], { seg: 28, hard: false, mod: (a) => 1 + 0.03 * cos(a * 6) }); for (const k of [0.55, 0.8]) C.tube(foam, Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU; return [sin(a) * r * k, 0.0075, cos(a) * r * k]; }), 0.0014, { closed: true, seg: 30, sides: 4 }); };
export const pine = (C, p, s = 1, c = '#3E6B4F') => { C.turn('#7A5232', [[0.004 * s, 0], [0.004 * s, 0.014 * s]], { p, seg: 6 }); C.turn(c, [[0.017, 0.01], [0.006, 0.026], [0.013, 0.026], [0.004, 0.041], [0.009, 0.041], [0, 0.058]].map(([a, b]) => [a * s, b * s]), { p, seg: 9 }); };
export const tree = (C, p, s = 1, c = '#5D9A4E') => { C.tube('#7A5232', [[p[0], p[1], p[2]], [p[0], p[1] + 0.03 * s, p[2]]], 0.004 * s, { seg: 1, sides: 6 }); for (const [x, y, z, r] of [[0, 0.042, 0, 0.02], [-0.012, 0.034, 0.006, 0.014], [0.013, 0.035, 0.004, 0.0145]]) C.ball(c, r * s, [p[0] + x * s, p[1] + y * s, p[2] + z * s], { w: 10, h: 8 }); };
export function umbrella(C, { cs = [RED, WHITE], r = 0.11, h = 0.05, y = 0.075, pole = '#8A5A34', n = 8 } = {}) {
  C.tube(pole, [[0, 0, 0], [0, y + h + 0.012, 0]], 0.0035, { seg: 2, sides: 6 });
  for (let k = 0; k < n; k++) { const pos = [], idx = []; for (let j = 0; j <= 5; j++) for (let i = 0; i <= 3; i++) { const t = j / 5, a = ((k + i / 3) / n) * TAU, q = r * sin(t * PI / 2) * (1 - 0.07 * t * sin((i / 3) * PI)); pos.push(sin(a) * q, y + h * cos(t * PI / 2 * 0.96), cos(a) * q); } for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) { const a = j * 4 + i, b = a + 4; idx.push(a, b, b + 1, a, b + 1, a + 1); } const back = []; for (let i = 0; i < idx.length; i += 3) back.push(idx[i], idx[i + 2], idx[i + 1]); C.put(geoFrom(pos, idx), cs[k % cs.length]); C.put(geoFrom(pos.slice(), back), tint(cs[k % cs.length], -0.08)); }
}
export const sun = (C, { c = '#F5A33B', r = 0.04, ray = '#F7C55B', n = 12, p = [0, 0, 0], face = false } = {}) => C.at({ p }, (D) => { coin(D, c, r, 0.014); const g = plateGeo([[-r * 0.17, r * 1.1], [r * 0.17, r * 1.1], [0, r * 1.55]], 0.006, 0.0015); for (let k = 0; k < n; k++) D.put(g, ray, { r: [0, 0, (k / n) * TAU] }); if (face) { for (const s of [-1, 1]) D.ball(INK, [r * 0.09, r * 0.12, 0.003], [s * r * 0.32, r * 0.12, 0.008], { w: 7, h: 5 }); D.tube(INK, [[-r * 0.25, -r * 0.16, 0.0085], [0, -r * 0.34, 0.0085], [r * 0.25, -r * 0.16, 0.0085]], r * 0.05, { seg: 6, sides: 5 }); } });
export const heart = (s) => Array.from({ length: 24 }, (_, i) => { const t = (i / 24) * TAU; return [s * pow(sin(t), 3), s * (0.8125 * cos(t) - 0.3125 * cos(2 * t) - 0.125 * cos(3 * t) - 0.0625 * cos(4 * t))]; }).reverse();
export const flame = (C, p, s = 1) => { C.turn('#F0702E', [[0, 0], [0.017, 0.012], [0.015, 0.03], [0.004, 0.05], [0, 0.058]].map(([a, b]) => [a * s, b * s]), { hard: false, p, seg: 12 }); C.turn('#FFD76B', [[0, 0.002], [0.0135, 0.012], [0.009, 0.026], [0, 0.038]].map(([a, b]) => [a * s, b * s]), { hard: false, p: [p[0], p[1], p[2] + 0.006 * s], seg: 10, glow: true }); };
export const wheel = (C, r, p, c = '#2F3136', hub = '#C9CED2', o = {}) => C.at({ p, ...o }, (D) => { D.turn(c, [[r * 0.62, -r * 0.2], [r * 0.95, -r * 0.2], [r, 0], [r * 0.95, r * 0.2], [r * 0.62, r * 0.2]], { r: [0, 0, PI / 2], seg: 18 }); D.turn(hub, [[0, -r * 0.13], [r * 0.64, -r * 0.13], [r * 0.64, r * 0.13], [0, r * 0.13]], { r: [0, 0, PI / 2], seg: 14 }); }); // 輪軸沿 x
export const hatCone = (C, c = '#E0C080', r = 0.135, h = 0.075, line = '#B8924E') => { C.turn(c, [[r * 0.97, -0.004], [r, 0], [r * 0.5, h * 0.55], [0.004, h], [0, h]], { hard: false, seg: 28 }); for (const t of [0.3, 0.6, 0.86]) { const q = r * (1 - t) * 1.0, y = t < 0.5 ? h * 1.1 * t : h * (0.55 + (t - 0.5) * 0.9); C.tube(line, Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU; return [sin(a) * q, y + 0.001, cos(a) * q]; }), 0.0016, { closed: true, seg: 28, sides: 4 }); } for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; C.tube(line, [[sin(a) * r, 0.001, cos(a) * r], [sin(a) * r * 0.5, h * 0.56, cos(a) * r * 0.5], [0, h + 0.001, 0]], 0.0013, { seg: 4, sides: 4 }); } };

/* ---------- Lion 的快捷做法 ---------- */
const RINGS = [[1.32, 15, 1], [1.62, 14, 1.05], [1.98, 13, 1.05], [2.36, 10, 1.05], [2.78, 6, 1.05]];
const A = (c) => (Array.isArray(c) ? c : [c]);
Object.assign(Lion.prototype, {
  // 任意形狀當鬃毛：geo 從原點往 +y 長
  fur(geo, colors, { rings = RINGS, ...o } = {}) { const c = A(colors); return this.blades(geo, (k, ri) => c[(k + ri) % c.length], { rings, ...o }); },
  // 一顆一顆貼在外圈：fn(C, 編號) 在朝外的局部座標裡做
  studs(fn, { rings = [[1.4, 12, 1], [1.78, 12, 1.05], [2.18, 10, 1.05], [2.62, 6, 1.05]], out = 1.1, ...skip } = {}) {
    return this.around(rings, ({ p, d, k, ri, a, size }) => { const f = d.clone(); f.z += d.z > -0.3 ? 0.7 : 0; this.H.at({ p: p.multiplyScalar(out), face: f, s: size }, (C) => fn(C, k + ri, a)); }, skip);
  },
  // 鬃毛樣式：c 顏色（可多色輪流）、w 寬、len 長
  hair(kind, o = {}) {
    const c = A(o.c || [this.mane, tint(this.mane, -0.07)]), len = o.len || 0.11, w = o.w;
    switch (kind) {
      case 'none': return this;
      case 'locks': return this.locks({ ...o, colors: c });
      case 'puffs': return this.puffs({ ...o, colors: c });
      case 'swirls': return this.swirls({ ...o, color: c[0], line: o.line || tint(c[0], -0.14) });
      case 'wool': return this.puffs({ r: 0.036, out: 1.06, rings: [[1.32, 17, 1], [1.54, 18, 1.05], [1.82, 17, 1.05], [2.12, 15, 1.05], [2.46, 11, 1.05], [2.82, 6, 1.05]], ...o, colors: c });
      case 'petals': return this.fur(plateGeo(petal(w || 0.08, len, o.notch || 0), 0.006, 0.004), c, { tilt: 0.08, ...o });
      case 'leaves': { const g = plateGeo(petal(w || 0.055, len), 0.005, 0.0035), v = tubeGeo([[0, 0.01, 0.0065], [0, len * 0.5, 0.007], [0, len * 0.92, 0.0065]], 0.0022, { seg: 3, sides: 4 }); this.fur(g, c, o); return this.fur(v, o.vein || tint(c[0], 0.2), o); }
      case 'spikes': return this.fur(tubeGeo([[0, -0.01, 0], [0, len, 0]], (t) => (w || 0.022) * (1 - t * 0.93), { seg: 4, sides: 8 }), c, o);
      case 'rolls': return this.fur(tubeGeo([[0, -0.01, 0], [0, len, 0]], (w || 0.036) / 2, { seg: 2, sides: 9 }), c, o); // 圓棍
      case 'bricks': return this.fur(plateGeo(roundRect(w || 0.056, len, 0.006, 2).map(([x, y]) => [x, y + len / 2]), o.t || 0.03, 0.003), c, o);
      case 'drops': return this.fur(turnGeo([[0, len * 1.02], [0.18, len * 0.93], [0.72, len * 0.72], [1, len * 0.45], [0.8, len * 0.15], [0, 0]].map(([r, y]) => [r * (w || 0.056) / 2, y]).reverse(), { hard: false, seg: 10 }), c, o);
      case 'chili': return this.fur(tubeGeo([[0, -0.01, 0], [0.004, len * 0.5, 0.004], [0.022, len, 0.012]], (t) => (w || 0.036) / 2 * (t < 0.2 ? 0.8 + t : 1 - pow((t - 0.2) / 0.8, 1.6) * 0.92), { seg: 7, sides: 8 }), c, o);
      case 'rays': return this.fur(plateGeo([[-(w || 0.05) / 2, 0], [(w || 0.05) / 2, 0], [0, len]], 0.008, 0.003), c, o);
      case 'ribbons': return this.fur(tubeGeo([[0, -0.01, 0], [0.012, len * 0.35, 0.006], [-0.012, len * 0.7, 0], [0.008, len * 1.05, 0.008]], (t) => (w || 0.028) / 2 * (1 - t * 0.45), { seg: 9, sides: 6, flat: o.flat ?? 0.45, hint: [0, 0, 1] }), c, o);
      case 'feathers': { this.fur(plateGeo(petal(w || 0.045, len), 0.004, 0.003), c, o); return this.fur(tubeGeo([[0, 0, 0.0055], [0, len * 0.95, 0.0055]], 0.0018, { seg: 1, sides: 4 }), o.vein || tint(c[0], -0.16), o); }
      case 'straw': return this.fur(tubeGeo([[0, -0.01, 0], [0.006, len * 0.5, 0.006], [0.02, len, 0]], (t) => (w || 0.014) / 2 * (1 - t * 0.5), { seg: 4, sides: 5 }), c, { rings: [[1.3, 30, 1], [1.5, 30, 1.05], [1.75, 28, 1.05], [2.05, 24, 1.1], [2.4, 19, 1.1], [2.78, 11, 1.1]], ...o });
      default: throw new Error('沒有這種鬃毛：' + kind);
    }
  },
  // 一次做完：鬃毛樣式＋表情。o：e 眼睛、m 嘴、b 眉、i 眼珠色、ears、tail、body、face
  go(kind, mo = {}, o = {}) {
    if (o.coat) this.coat = o.coat; if (o.belly) this.belly = o.belly;
    this.body({ fluff: null, ...o.body });
    this.face({ eyes: o.e || 'round', mouth: o.m || 'smile', brow: o.b || 'soft', ...(o.i ? { iris: o.i } : {}), ...o.face });
    if (o.ears !== false) this.ears(o.ears || {});
    this.cap(o.cap || A(mo.c || this.mane)[0]);
    this.hair(kind, { skipTop: 0.1, ...mo });
    if (o.tail !== false) this.tail({ kind: 'tuft', tip: A(mo.c || this.mane)[0], ...o.tail });
    return this;
  },
  hat(fn, { x = 0, y = 0.158, z = -0.004, r = [-0.05, 0, 0.04], s = 1 } = {}) { this.H.at({ p: [x, y, z], r, s }, fn); return this; },
  badge(fn, o = {}) { return this.chest(fn, { el: 0.1, lift: 0.014, r: [-0.05, 0, 0], ...o }); },
  side(fn, { x = 0.19, y = 0, z = 0.075, r = [0, 0, 0], s = 1 } = {}) { this.B.at({ p: [x, y, z], r, s }, fn); return this; },
  pack(fn, { y = 0.315, z = -0.13, r = [-0.5, 0, 0], s = 1 } = {}) { this.B.at({ p: [0, y, z], r, s }, fn); return this; },
  shirt(color, trim = null, { k = 1.036, hem = -0.36 } = {}) { // 衣服：從脖子包到肚子，下襬收平
    this.B.put(surfaceGeo((d) => { const t = (PI / 2 - Math.asin(max(-1, min(1, d.y)))) / PI; if (t > 0.99) return V([0, -0.03, 0]); const e = PI / 2 - min(1, t / 0.93) * (PI / 2 - hem); return this.bsLocal(V([d.x, 0, d.z]).normalize().multiplyScalar(cos(e)).setY(sin(e))).multiplyScalar(k); }, 32, 18), color, { p: BODY_AT });
    if (trim) this.bodyLine(trim, Array.from({ length: 24 }, (_, i) => [(i / 24) * TAU, hem + 0.02]), 0.0062, { closed: true, seg: 40, lift: 0.007 });
    return this;
  },
  spots(color, list = [[1.05, 0.5, 0.1], [1.45, 0.15, 0.11], [1.85, 0.55, 0.1], [2.25, 0.12, 0.11], [2.6, 0.5, 0.1]], both = true) { for (const s of both ? [-1, 1] : [1]) for (const [a, e, r] of list) this.bodyPatch(color, s * a, e, [r * 1.2, r], { rings: 2, segs: 14, lift: 0.0025 }); return this; },
  scarf(color, r = 0.018) { this.collar(color, r); this.B.tube(color, [[-0.075, 0.27, 0.12], [-0.092, 0.22, 0.14], [-0.086, 0.165, 0.147]], r, { seg: 8, sides: 8, flat: 0.34, hint: [0, 0, 1] }); return this; },
  beads(colors, r = 0.0095, n = 19, o = {}) { const c = A(colors); this.neck(n, { front: 0.4, back: 0.96, lift: 0.006, ...o }).forEach((p, i) => this.B.ball(c[i % c.length], r, p, { w: 9, h: 7 })); return this; },
  onFace(az, el, lift, fn, s = 1) { const q = this.onHead(az, el, lift); this.H.at({ p: q.p, face: q.n, s }, fn); return this; },
  horns(color, { len = 0.09, r = 0.017, x = 0.085, curl = 0.05, y = 0.135, z = 0.02, tip = null } = {}) { for (const s of [-1, 1]) this.H.tube(color, [[s * x, y, z], [s * (x + curl * 0.8), y + len * 0.5, z - 0.005], [s * (x + curl * 0.55), y + len, z + 0.004]], (t) => r * (1 - t * 0.82), { seg: 10, sides: 9 }); return this; },
  goggles(c = '#3F78C6', glass = '#8FD0EE') { this.H.at({ p: [0, 0.128, 0.112], r: [-0.72, 0, 0] }, (C) => { for (const s of [-1, 1]) { ring(C, c, 0.036, 0.0085, [s * 0.043, 0, 0.008], { r: [0, s * 0.3, 0] }); C.ball(glass, [0.033, 0.033, 0.013], [s * 0.043, 0, 0.008], { r: [0, s * 0.3, 0], w: 16, h: 10 }); C.tube(tint(c, -0.1), [[s * 0.078, 0, 0], [s * 0.132, -0.018, -0.055], [s * 0.168, -0.06, -0.12]], 0.008, { seg: 7, sides: 6, flat: 0.5 }); } }); return this; },
  shades(frame = '#262A35', glass = '#262A35', shine = '#8FB3D9') { this.H.at({ p: [0, 0.012, 0.16] }, (C) => { for (const s of [-1, 1]) { C.at({ p: [s * 0.056, 0, -0.002], r: [0, s * 0.42, -s * 0.05] }, (D) => { D.plate(frame, roundRect(0.092, 0.068, 0.025), 0.006); D.plate(glass, roundRect(0.08, 0.056, 0.021), 0.01, { p: [0, 0, 0.002] }); D.plate(shine, [[-0.004, -0.017], [0.007, -0.017], [0.019, 0.018], [0.008, 0.018]], 0.001, { p: [-0.01, 0, 0.0108], bevel: 0, flat: true }); }); C.tube(frame, [[s * 0.098, 0.014, -0.026], [s * 0.15, 0.018, -0.07], [s * 0.172, 0.02, -0.14]], 0.0045, { seg: 7, sides: 5 }); } C.tube(frame, [[-0.018, 0.012, 0.012], [0, 0.018, 0.018], [0.018, 0.012, 0.012]], 0.0045, { seg: 5, sides: 5 }); }); return this; },
  boots(c, trim) { for (const [x, z] of [[0.086, 0.076], [-0.086, 0.076], [0.106, -0.112], [-0.106, -0.112]]) { this.B.turn(c, [[0.043, 0.03], [0.045, 0.07], [0.047, 0.088], [0.05, 0.1], [0.043, 0.1]], { hard: false, p: [x, 0, z], seg: 16 }); this.B.turn(trim, [[0.049, 0.0895], [0.0525, 0.096], [0.049, 0.102]], { hard: false, p: [x, 0, z], seg: 16 }); } return this; },
});
export const E = (name, mane, nose, bio, sculpt, extra = {}) => ({ name, mane, nose, bio, body: '#F5E4C8', belly: '#FFF9EC', sculpt, ...extra });
