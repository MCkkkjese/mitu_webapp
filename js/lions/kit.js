/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 獅仔的雕塑工具箱（所有獅仔共用）
    1. 雕塑工具：無接縫曲面、變粗細的管子、車床、倒角板、貼著曲面的色塊、Clay（收集零件、同色合併）
    2. Lion：身體、臉、耳朵、鬃毛、尾巴、領巾的做法（座標：腳底 y=0，面向 +z，總高約 0.8）
    3. 共用服飾
  常用小道具（燈塔、碗、燈籠、魚、廟頂…）在 js/lions/props.js。
*/
import * as THREE from '../vendor/three/three.module.js';

const { PI, sin, cos, sqrt, exp, abs, max, min, pow, hypot } = Math;
const TAU = PI * 2;
const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
const dir = (az, el) => new THREE.Vector3(sin(az) * cos(el), sin(el), cos(az) * cos(el)); // az 往左右、el 往上下，(0,0) 是正前方

/* ---------- 顏色與材質 ---------- */
const INK = '#2B2320', WHITE = '#FFFDF7', GOLD = '#F0BE4E', GOLD_D = '#C98F2B', PINK = '#F4A09C', TONGUE = '#F0808C', RED = '#C8402F';
function tint(hex, k) { // k>0 變亮、k<0 變暗
  const c = new THREE.Color(hex), h = {};
  c.getHSL(h, THREE.SRGBColorSpace);
  c.setHSL(h.h, h.s, min(0.97, max(0.04, h.l + k)), THREE.SRGBColorSpace);
  return '#' + c.getHexString();
}
let ramp = null;
const mats = new Map();
function material(color, flat) {
  const key = color + (flat ? 'f' : '');
  if (mats.has(key)) return mats.get(key);
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([168, 168, 168, 255, 216, 216, 216, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  const m = flat ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshToonMaterial({ color, gradientMap: ramp });
  mats.set(key, m);
  return m;
}

/* ---------- 1. 雕塑工具 ---------- */
// 細緻度：1 全細節（收藏庫、解鎖、合照）；地圖上獅仔只有幾十像素，用 0.6 省 GPU
let Q = 1;
const lod = (n, least) => (Q === 1 ? n : max(least, Math.round(n * Q)));
function geoFrom(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// 一圈一圈的點接成曲面；wrap 頭尾相接，沒有接縫
function skin(idx, a, b, n) {
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(a + i, b + i, b + j, a + i, b + j, a + j); }
}
// 封閉曲面：surf(方向) 回傳表面上的點
function surfaceGeo(surf, w = 28, h = 20) {
  w = lod(w, 6); h = lod(h, 4);
  const pos = [], idx = [];
  const push = (d) => { const p = surf(d); pos.push(p.x, p.y, p.z); };
  push(new THREE.Vector3(0, 1, 0));
  for (let j = 1; j < h; j++) for (let i = 0; i < w; i++) push(dir((i / w) * TAU, PI / 2 - (j / h) * PI));
  push(new THREE.Vector3(0, -1, 0));
  for (let i = 0; i < w; i++) idx.push(0, 1 + i, 1 + (i + 1) % w);
  for (let j = 0; j < h - 2; j++) skin(idx, 1 + j * w, 1 + (j + 1) * w, w);
  const last = 1 + (h - 1) * w, r = 1 + (h - 2) * w;
  for (let i = 0; i < w; i++) idx.push(last, r + (i + 1) % w, r + i);
  return geoFrom(pos, idx);
}
// 橢球加上鼓起／凹陷：bumps = [[az, el, 幅度, 範圍], …]
function blobSurf(a, b, c, bumps = []) {
  const bs = bumps.map(([az, el, amp, sig]) => ({ d: dir(az, el), amp, k: 2 / (sig * sig) }));
  return (d) => {
    let r = 1 / sqrt((d.x / a) ** 2 + (d.y / b) ** 2 + (d.z / c) ** 2), m = 1;
    for (const q of bs) m += q.amp * exp((d.dot(q.d) - 1) * q.k);
    return d.clone().multiplyScalar(r * m);
  };
}
const ballGeos = new Map();
function ballGeo(w, h) {
  const k = w + ',' + h + ',' + Q;
  if (!ballGeos.has(k)) ballGeos.set(k, surfaceGeo((d) => d.clone(), w, h));
  return ballGeos.get(k);
}
// 沿曲線的管子：rad 可以是數字或 t→粗細；flat 壓扁比例；hint 壓扁的方向
function tubeGeo(pts, rad, { seg = 10, sides = 8, flat = 1, hint = null, closed = false } = {}) {
  seg = lod(seg, min(seg, 3)); sides = lod(sides, 4);
  const curve = new THREE.CatmullRomCurve3(pts.map(V), closed);
  const R = typeof rad === 'function' ? rad : () => rad;
  const fr = curve.computeFrenetFrames(seg, closed);
  const pos = [], idx = [];
  let rings = 0;
  const ring = (P, T, N, B, r) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * TAU, x = cos(a) * r, y = sin(a) * r * flat;
      pos.push(P.x + B.x * x + N.x * y, P.y + B.y * x + N.y * y, P.z + B.z * x + N.z * y);
    }
    if (rings++) skin(idx, (rings - 2) * sides, (rings - 1) * sides, sides);
  };
  const n = closed ? seg : seg + 1;
  for (let s = 0; s < n; s++) {
    const t = s / seg, P = curve.getPointAt(t), T = fr.tangents[s];
    let N = fr.normals[s], B = fr.binormals[s];
    if (hint) { N = V(hint); N.addScaledVector(T, -N.dot(T)).normalize(); B = T.clone().cross(N); }
    const r = max(R(t), 0.0004);
    if (!closed && s === 0) for (const q of [1.45, 0.75]) ring(P.clone().addScaledVector(T, -sin(q) * r * min(1, flat + 0.2)), T, N, B, r * cos(q));
    ring(P, T, N, B, r);
    if (!closed && s === seg) for (const q of [0.75, 1.45]) ring(P.clone().addScaledVector(T, sin(q) * r * min(1, flat + 0.2)), T, N, B, r * cos(q));
  }
  if (closed) skin(idx, (rings - 1) * sides, 0, sides);
  return geoFrom(pos, idx);
}
// 車床：profile = [[半徑, 高度], …] 由下往上；hard 保留稜角；mod(角度, 高度比例) 讓斷面變花瓣、方形、皺褶
function turnGeo(profile, { seg = 20, hard = true, mod = null } = {}) {
  seg = Q === 1 ? seg : max(8, Math.round(seg * Q / 4) * 4);
  const pos = [], idx = [];
  const n = profile.length;
  const ring = (k) => {
    const start = pos.length / 3, [r, y] = profile[k];
    for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, q = r * (mod ? mod(a, k / (n - 1)) : 1); pos.push(sin(a) * q, y, cos(a) * q); }
    return start;
  };
  if (hard) for (let k = 0; k < n - 1; k++) { const a = ring(k), b = ring(k + 1); skin(idx, b, a, seg); }
  else { let a = ring(0); for (let k = 1; k < n; k++) { const b = ring(k); skin(idx, b, a, seg); a = b; } }
  return geoFrom(pos, idx);
}
const squareMod = (a) => { const c = abs(cos(a)), s = abs(sin(a)); return 1 / pow(pow(c, 8) + pow(s, 8), 1 / 8); };
// 有厚度的倒角板：pts 是平面外框
function plateGeo(pts, depth = 0.01, bevel = 0.003) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}
const polar = (n, f) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, r = f(a); return [cos(a) * r, sin(a) * r]; });
function roundRect(w, h, r, n = 4) {
  const out = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, PI * 1.5]])
    for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * PI / 2; out.push([sx * (w / 2 - r) + cos(a) * r, sy * (h / 2 - r) + sin(a) * r]); }
  return out;
}
// 花瓣：從原點往 +y 長；notch 是櫻花瓣尖的缺口
function petal(w, h, notch = 0, n = 7) {
  const L = [], R = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = w / 2 * pow(sin(PI * pow(t, 0.72) * 0.93 + 0.04), 0.8), y = t * h; R.push([x, y]); L.unshift([-x, y]); }
  return notch ? [...R, [0, h * (1 - notch)], ...L] : [...R, ...L];
}
const star = (n, r1, r2) => Array.from({ length: n * 2 }, (_, i) => { const a = PI / 2 + (i / (n * 2)) * TAU, r = i % 2 ? r2 : r1; return [cos(a) * r, sin(a) * r]; });

// 曲面上某個角度的位置和法線
function spot(surf, az, el, lift = 0) {
  const e = 0.01, p = surf(dir(az, el));
  const n = surf(dir(az + e, el)).sub(surf(dir(az - e, el))).cross(surf(dir(az, el + e)).sub(surf(dir(az, el - e)))).normalize();
  if (n.dot(p) < 0) n.negate();
  return { p: p.clone().addScaledVector(n, lift), n };
}
// 貼著曲面的色塊：shape(θ) 回傳邊緣的 [左右, 上下] 弧度；dome 讓中間鼓起來
function patchGeo(surf, az, el, shape, { rings = 4, segs = 26, lift = 0.0016, dome = 0 } = {}) {
  const f = typeof shape === 'function' ? shape : (a) => [cos(a) * shape[0], sin(a) * shape[1]];
  rings = lod(rings, 2); segs = lod(segs, 10);
  const pos = [], idx = [], ce = max(0.35, cos(el));
  const push = (u, v, q) => { const { p } = spot(surf, az + u / ce, el + v, lift + dome * (1 - q * q)); pos.push(p.x, p.y, p.z); };
  push(0, 0, 0);
  for (let j = 1; j <= rings; j++) for (let i = 0; i < segs; i++) { const q = j / rings, [u, v] = f((i / segs) * TAU); push(u * q, v * q, q); }
  for (let i = 0; i < segs; i++) idx.push(0, 1 + i, 1 + (i + 1) % segs);
  for (let j = 0; j < rings - 1; j++) skin(idx, 1 + j * segs, 1 + (j + 1) * segs, segs);
  return geoFrom(pos, idx);
}

// 一團黏土：把零件依顏色收集起來，最後同色合併
class Clay {
  constructor() { this.bins = new Map(); this.M = new THREE.Matrix4(); }
  // 擺位：p 位置、r 旋轉、s 縮放；grow 讓 +y 朝某方向長（back 決定 z）；face 讓 +z 朝外
  put(geo, color, { p = [0, 0, 0], r, s = 1, grow, back = [0, 0, -1], face, roll = 0, flat = false } = {}) {
    const q = new THREE.Quaternion();
    if (grow) {
      const y = V(grow).normalize(); let x = y.clone().cross(V(back));
      if (x.lengthSq() < 1e-5) x = y.clone().cross(new THREE.Vector3(1, 0, 0));
      x.normalize(); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    } else if (face) {
      const z = V(face).normalize(); let x = new THREE.Vector3(0, 1, 0).cross(z);
      if (x.lengthSq() < 1e-5) x.set(1, 0, 0);
      x.normalize(); q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z));
    }
    if (r) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])));
    if (roll) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...(grow ? [0, 1, 0] : [0, 0, 1])), roll));
    const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : V(s);
    const m = new THREE.Matrix4().compose(V(p), q, sc).premultiply(this.M);
    const key = color + (flat ? 'f' : '');
    if (!this.bins.has(key)) this.bins.set(key, { color, flat, items: [] });
    this.bins.get(key).items.push({ geo, m });
    return this;
  }
  // 在某個局部座標裡面做一組零件
  at(o, fn) {
    const keep = this.M.clone(), probe = new Clay();
    probe.put(null, '', o);
    this.M.multiply(probe.bins.get('').items[0].m);
    fn(this);
    this.M.copy(keep);
    return this;
  }
  ball(color, s, p, o = {}) { return this.put(ballGeo(o.w || 14, o.h || 10), color, { ...o, p, s }); }
  tube(color, pts, rad, o = {}) { return this.put(tubeGeo(pts, rad, o), color, { flat: o.glow }); }
  turn(color, profile, o = {}) { return this.put(turnGeo(profile, o), color, { ...o, flat: o.glow }); }
  plate(color, pts, depth, o = {}) { return this.put(plateGeo(pts, depth, o.bevel ?? 0.003), color, o); }
  bake() {
    const out = [], v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const { color, flat, items } of this.bins.values()) {
      let nv = 0, ni = 0;
      for (const { geo } of items) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
      const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let o = 0, k = 0;
      for (const { geo, m } of items) {
        const p = geo.attributes.position, n = geo.attributes.normal, flip = m.determinant() < 0;
        nm.getNormalMatrix(m);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, (o + i) * 3);
          v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, (o + i) * 3);
        }
        const c = geo.index ? geo.index.count : p.count, at = geo.index ? (i) => geo.index.getX(i) : (i) => i;
        for (let i = 0; i < c; i += 3) { I[k++] = o + at(i); I[k++] = o + at(i + (flip ? 2 : 1)); I[k++] = o + at(i + (flip ? 1 : 2)); }
        o += p.count;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      g.setIndex(new THREE.BufferAttribute(I, 1));
      out.push({ geo: g, color, flat });
    }
    return out;
  }
}

/* ---------- 2. 獅仔的共用做法 ---------- */
const HEAD_AT = [0, 0.442, 0.055], TAIL_AT = [0, 0.245, -0.215], BODY_AT = [0, 0.2, -0.04];
const leafR = (w, peak = 0.35) => (t) => w * (t < peak ? 0.55 + 0.45 * sin((t / peak) * PI / 2) : cos(((t - peak) / (1 - peak)) * PI / 2 * 0.97));

// 角度跨很大的線先補中間點，才會貼著曲面走而不是切過去
function dense(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) { const [a, e] = pts[i - 1], [b, f] = pts[i], n = max(1, Math.ceil(hypot(b - a, f - e) / 0.4)); for (let k = 1; k <= n; k++) out.push([a + (b - a) * k / n, e + (f - e) * k / n]); }
  return out;
}

class Lion {
  constructor(st) {
    this.st = st;
    this.coat = st.body; this.belly = st.belly; this.mane = st.mane;
    this.B = new Clay(); this.H = new Clay(); this.T = new Clay();
    this.hs = blobSurf(0.172, 0.155, 0.15, [
      [0.2, -0.24, 0.13, 0.3], [-0.2, -0.24, 0.13, 0.3], [0, -0.55, 0.06, 0.35], // 吻部、下巴
      [0.9, -0.3, 0.09, 0.45], [-0.9, -0.3, 0.09, 0.45], [0, 0.7, 0.03, 0.5],    // 臉頰、額頭
      [0.44, 0.1, -0.025, 0.22], [-0.44, 0.1, -0.025, 0.22],                     // 眼窩
    ]);
    const bs = blobSurf(0.153, 0.135, 0.18, [[0, 0.2, 0.09, 0.6], [PI, -0.15, 0.07, 0.6], [0.9, -0.5, 0.05, 0.5], [-0.9, -0.5, 0.05, 0.5]]);
    this.bs = (d) => bs(d).add(V(BODY_AT));
    this.bsLocal = bs;
  }
  // 身體表面某處（世界座標）
  onBody(az, el, lift = 0) { const s = spot(this.bsLocal, az, el, lift); s.p.add(V(BODY_AT)); return s; }
  onHead(az, el, lift = 0) { return spot(this.hs, az, el, lift); }
  bodyPatch(color, az, el, shape, o = {}) { this.B.put(patchGeo(this.bsLocal, az, el, shape, o), color, { p: BODY_AT, flat: o.glow }); return this; }
  headPatch(color, az, el, shape, o = {}) { this.H.put(patchGeo(this.hs, az, el, shape, o), color, { flat: o.glow }); return this; }
  headLine(color, pts, r, o = {}) { this.H.tube(color, (o.closed ? pts : dense(pts)).map(([a, e]) => this.onHead(a, e, o.lift ?? 0.001).p), r, { seg: 10, sides: 6, ...o }); return this; }
  bodyLine(color, pts, r, o = {}) { this.B.tube(color, (o.closed ? pts : dense(pts)).map(([a, e]) => this.onBody(a, e, o.lift ?? 0.001).p), r, { seg: 10, sides: 6, ...o }); return this; }

  body({ socks = this.belly, bib = true, fluff = this.belly } = {}) {
    const { B, coat, belly } = this;
    B.put(surfaceGeo(this.bsLocal, 30, 20), coat, { p: BODY_AT });
    if (bib) this.bodyPatch(belly, 0, -0.18, [0.62, 0.62], { rings: 5 });
    const paw = surfaceGeo(blobSurf(0.047, 0.036, 0.055, [[0, 0.1, 0.12, 0.26], [0.62, 0.05, 0.1, 0.26], [-0.62, 0.05, 0.1, 0.26], [0, -PI / 2, -0.12, 0.7]]), 16, 9);
    for (const s of [-1, 1]) {
      B.tube(coat, [[s * 0.08, 0.17, 0.06], [s * 0.084, 0.1, 0.073], [s * 0.086, 0.05, 0.075]], (t) => 0.046 - t * 0.008, { seg: 6, sides: 12 });
      B.put(paw, socks, { p: [s * 0.087, 0.034, 0.09] });
      B.ball(coat, [0.056, 0.072, 0.075], [s * 0.098, 0.125, -0.12], { w: 16, h: 12 }); // 後腿
      B.put(paw, socks, { p: [s * 0.108, 0.034, -0.105], r: [0, s * 0.25, 0] });
    }
    if (fluff) for (const [az, el, w] of [[-0.3, 0.32, 0.03], [0.3, 0.32, 0.03], [0, 0.26, 0.034], [-0.16, 0.12, 0.024], [0.16, 0.12, 0.024]]) { // 胸前軟毛
      const { p, n } = this.onBody(az, el, -0.006);
      B.put(tubeGeo([[0, 0.012, 0], [0, -0.03, 0.01], [0, -0.066, 0.004]], leafR(w, 0.3), { seg: 6, sides: 8, flat: 0.5, hint: [0, 0, 1] }), fluff, { p, face: n });
    }
    return this;
  }

  // 臉：eyes round/happy/calm/wide/cool/wink；brow soft/up/worry/long/none；mouth smile/open/smirk/none
  face({ eyes = 'round', brow = 'soft', mouth = 'smile', muzzle = this.belly, iris = '#8A5A34', blush = PINK, dot = GOLD, browColor = tint(this.mane, -0.1), nose = this.st.nose, tongue = this.st.tongue, fangs = false, skull = this.coat } = {}) {
    const { H } = this;
    H.put(surfaceGeo(this.hs, 36, 26), skull);
    // 吻部：兩團連在一起的雲朵形
    this.headPatch(muzzle, 0, -0.3, (a) => { const k = 1 - 0.2 * exp(-((a - PI / 2) ** 2) / 0.12); return [cos(a) * 0.43 * k, sin(a) * 0.245 * k]; }, { rings: 6, segs: 36 });
    const ink = INK;
    for (const s of [-1, 1]) {
      const az = s * 0.48, el = 0.04;
      if (eyes === 'happy' || (eyes === 'wink' && s === 1)) {
        this.headLine(ink, [[az - 0.16, el - 0.04], [az - 0.09, el + 0.075], [az, el + 0.11], [az + 0.09, el + 0.075], [az + 0.16, el - 0.04]], (t) => 0.0062 * (0.6 + 0.4 * sin(t * PI)));
      } else if (eyes === 'calm') { // 半閉的慈眉善目
        this.headLine(ink, [[az - 0.17, el + 0.03], [az - 0.09, el - 0.05], [az, el - 0.075], [az + 0.09, el - 0.05], [az + 0.17, el + 0.03]], (t) => 0.0058 * (0.55 + 0.45 * sin(t * PI)));
      } else {
        const [rx, ry] = eyes === 'wide' ? [0.2, 0.225] : eyes === 'cool' ? [0.195, 0.175] : [0.2, 0.245];
        if (eyes === 'wide') this.headPatch(WHITE, az, el, [rx + 0.045, ry + 0.045], { dome: 0.004 });
        this.headPatch(ink, az, el, [rx, ry], { lift: 0.003, dome: 0.0075 });
        this.headPatch(iris, az, el - ry * 0.42, (a) => [cos(a) * rx * 0.66, sin(a) * ry * 0.42], { lift: 0.0085, dome: 0.0015, rings: 3 });
        this.headPatch('#FFFFFF', az + 0.055, el + ry * 0.4, [0.068, 0.08], { lift: 0.0095, dome: 0.001, rings: 2, segs: 14, glow: true });
        this.headPatch('#FFFFFF', az - 0.065, el - ry * 0.32, [0.032, 0.034], { lift: 0.0105, rings: 2, segs: 10, glow: true });
      }
      if (blush) this.headPatch(blush, s * 0.86, -0.17, [0.13, 0.078], { rings: 3, segs: 18, lift: 0.0018 });
      const B = { soft: [[-0.1, 0.35], [0, 0.4], [0.11, 0.37]], up: [[-0.13, 0.31], [0, 0.4], [0.15, 0.47]], worry: [[-0.11, 0.42], [0, 0.41], [0.11, 0.34]], long: [[-0.14, 0.38], [0.02, 0.42], [0.2, 0.31], [0.33, 0.12]] }[brow];
      if (B) this.headLine(browColor, B.map(([u, v]) => [az + s * u, v]), leafR(brow === 'long' ? 0.015 : 0.0125, 0.45), { flat: 0.6, lift: 0.002, seg: 8 });
      if (fangs) { const f = this.onHead(s * 0.2, -0.43, 0.002); H.tube(WHITE, [f.p, f.p.clone().add(V([s * 0.002, 0.014, 0.004])), f.p.clone().add(V([s * 0.004, 0.032, 0.006]))], (t) => 0.0085 * (1 - t * 0.85), { seg: 5, sides: 7 }); }
    }
    // 鼻子：圓角倒三角
    const ns = this.onHead(0, -0.13, 0.006);
    H.put(surfaceGeo(blobSurf(0.03, 0.021, 0.018, [[0.9, 0.35, 0.12, 0.6], [-0.9, 0.35, 0.12, 0.6], [0, -1.1, 0.1, 0.5]]), 16, 12), nose, { p: ns.p, face: ns.n });
    this.H.ball(tint(nose, 0.22), [0.009, 0.0045, 0.003], ns.p.clone().add(V([-0.008, 0.011, 0.0155])), { w: 8, h: 6 });
    if (mouth !== 'none') {
      this.headLine(ink, [[0, -0.2], [0, -0.29]], 0.0031, { seg: 3 });
      if (mouth === 'smirk') this.headLine(ink, [[-0.15, -0.32], [-0.02, -0.35], [0.12, -0.32], [0.24, -0.22]], 0.0036);
      else {
        for (const s of [-1, 1]) this.headLine(ink, [[0, -0.29], [s * 0.07, -0.355], [s * 0.16, -0.345], [s * 0.235, -0.26]], 0.0034);
        if (mouth === 'open') {
          this.headPatch('#8C3A34', 0, -0.45, (a) => [cos(a) * 0.145, sin(a) * (sin(a) > 0 ? 0.085 : 0.15)], { lift: 0.002, segs: 24 });
          this.headPatch(TONGUE, 0, -0.52, [0.092, 0.07], { lift: 0.0035, dome: 0.004, rings: 3, segs: 18 });
        }
      }
    }
    if (tongue && mouth !== 'open') { // 吐舌頭：中間有一道溝
      const t = this.onHead(0.05, -0.36, -0.004);
      H.put(tubeGeo([[0, 0.006, -0.004], [0, -0.014, 0.008], [0.001, -0.04, 0.008]], (q) => 0.0165 * (0.85 + 0.2 * sin(q * PI)), { seg: 6, sides: 12, flat: 0.38, hint: [0, 0, 1] }), TONGUE, { p: t.p, face: t.n, r: [0.25, 0, -0.1] });
      H.put(tubeGeo([[0, -0.008, 0.0125], [0.001, -0.032, 0.0155]], 0.0018, { seg: 3, sides: 5 }), '#CF5F70', { p: t.p, face: t.n, r: [0.25, 0, -0.1] });
    }
    if (dot) { const d = this.onHead(0, 0.45, -0.002); H.ball(dot, [0.015, 0.018, 0.008], d.p, { face: d.n }); }
    return this;
  }

  ears({ kind = 'round', color = this.coat, inner = '#E6A590', x = 0.125, y = 0.128, z = 0.03, size = 1, tilt = 0.5 } = {}) {
    for (const s of [-1, 1]) this.H.at({ p: [s * x, y, z], r: [-0.12, s * 0.25, -s * tilt], s: size }, (H) => {
      if (kind === 'round') {
        H.put(surfaceGeo(blobSurf(0.046, 0.05, 0.026, [[0, 0.1, -0.35, 0.7]]), 18, 14), color, { p: [0, 0.022, 0] });
        H.ball(inner, [0.029, 0.032, 0.008], [0, 0.022, 0.0135]);
      } else { // 尖耳
        H.put(surfaceGeo(blobSurf(0.044, 0.05, 0.022, [[0, PI / 2, 0.55, 0.55], [0, 0.1, -0.3, 0.6]]), 18, 14), color, { p: [0, 0.015, 0] });
        H.put(surfaceGeo(blobSurf(0.026, 0.032, 0.007, [[0, PI / 2, 0.5, 0.55]]), 12, 10), inner, { p: [0, 0.018, 0.013] });
      }
    });
    return this;
  }

  // 鬃毛的底：包住後腦勺，縫隙不會透光
  cap(color = this.mane, k = 1.07) {
    this.H.put(surfaceGeo((d) => { const p = this.hs(d).multiplyScalar(k); p.z = min(p.z, 0.045) - 0.016; return p; }, 26, 18), color);
    return this;
  }
  // 沿著臉的外圈到後腦勺，一圈一圈種東西。rings: [[離正前方的角度, 數量, 大小], …]
  around(rings, fn, { skipTop = 0, skipBottom = 0, skipAbove = 9 } = {}) { // skipAbove：根部高過這個高度就不種（戴安全帽、帽子時用）
    rings.forEach(([po, n, size], ri) => {
      for (let k = 0; k < n; k++) {
        const a = ((k + (ri % 2) * 0.5) / n) * TAU + PI / 2; // a = 90° 是頭頂
        const up = sin(a);
        if ((skipTop && po < 1.9 && up > 1 - skipTop) || (skipBottom && up < -1 + skipBottom)) continue;
        const d = new THREE.Vector3(sin(po) * cos(a), sin(po) * up, cos(po));
        const p = this.hs(d), n2 = d.clone();
        if (p.y > skipAbove) continue;
        const chin = po < 1.9 && up < -0.45 ? 0.72 : 1; // 下巴的鬃毛短一點，胸前配件才看得到
        fn({ p, d: n2, a, k, ri, up, size: size * chin });
      }
    });
    return this;
  }
  // 毛要往哪長：臉旁邊往外放射，後腦勺順著頭往下疊（像屋瓦），從背後看才蓬
  comb(p, d, { sweep = 0.3, base = 0.9, wind = 0 } = {}) {
    const k = min(1, max(0, (-d.z - 0.12) / 0.4));
    const out = d.clone(); out.z -= sweep; out.x += wind;
    const down = new THREE.Vector3(d.x * 0.35, -1, 0); down.addScaledVector(d, -down.dot(d)).normalize().addScaledVector(d, 0.42);
    return { p: p.clone().multiplyScalar(base + (1.04 - base) * k), grow: out.normalize().lerp(down, k), back: k > 0.4 ? d.toArray() : [0, 0, 1] };
  }
  // 一撮一撮的毛：len 長、w 寬、curl 往旁邊勾、sweep 往後倒
  locks({ rings = [[1.32, 15, 1], [1.62, 14, 1.05], [1.98, 13, 1.05], [2.36, 10, 1.05], [2.78, 6, 1.05]], len = 0.115, w = 0.036, curl = 0.25, sweep = 0.35, colors = [this.mane, tint(this.mane, -0.07)], wind = 0, flat = 0.62, ...skip } = {}) {
    const mk = (c) => tubeGeo([[0, -0.012, 0], [c * len * 0.12, len * 0.42, 0.004], [c * len * 0.9, len, 0.012]], leafR(w, 0.4), { seg: 5, sides: 6, flat, hint: [0, 0, 1] });
    const L = mk(curl), R = mk(-curl);
    return this.around(rings, ({ p, d, k, ri, up, size }) => {
      this.H.put((d.x > 0) === (curl > 0) ? R : L, colors[(k + ri) % colors.length], { ...this.comb(p, d, { sweep, wind }), s: size });
    }, skip);
  }
  puffs({ rings = [[1.36, 11, 1], [1.75, 11, 1.12], [2.25, 8, 1.15], [2.8, 4, 1.1]], r = 0.056, out = 1.07, colors = [this.mane], ...skip } = {}) {
    return this.around(rings, ({ p, k, ri, size }) => this.H.ball(colors[(k + ri) % colors.length], r * size * (k % 2 ? 0.92 : 1.06), p.multiplyScalar(out), { w: 14, h: 10 }), skip);
  }
  // 石獅的螺旋捲毛：圓餅＋浮雕漩渦
  swirls({ rings = [[1.36, 11, 1], [1.8, 10, 1.1], [2.3, 7, 1.15], [2.85, 3, 1.15]], r = 0.054, color = this.mane, line = tint(this.mane, -0.13), out = 1.08, turns = 1.6, ...skip } = {}) {
    const mk = (s) => tubeGeo(Array.from({ length: 13 }, (_, i) => { const t = i / 12, a = s * t * turns * TAU, q = r * (0.1 + t * 0.66); return [cos(a) * q, sin(a) * q, sqrt(max(0, 1 - (q / r) ** 2)) * r * 0.78]; }), r * 0.085, { seg: 16, sides: 4 });
    const L = mk(1), R = mk(-1);
    return this.around(rings, ({ p, d, size }) => {
      const f = d.clone(); f.z += d.z > -0.3 ? 0.75 : 0;
      const o = { p: p.multiplyScalar(out), face: f, s: size };
      this.H.ball(color, [r * size, r * size, r * 0.78 * size], o.p, { face: f, w: 14, h: 9 });
      this.H.put(d.x > 0 ? R : L, line, o);
    }, skip);
  }
  // 花瓣或葉片當鬃毛
  blades(geo, color, { rings, sweep = 0.25, base = 0.92, tilt = 0, ...skip }) {
    return this.around(rings, ({ p, d, k, ri, size }) => {
      this.H.put(geo, typeof color === 'function' ? color(k, ri) : color, { ...this.comb(p, d, { sweep, base }), s: size, r: [tilt, 0, 0] });
    }, skip);
  }

  // 尾巴：curve 往上翹的毛尾巴，尾端一團毛
  tail({ color = this.coat, tip = this.mane, kind = 'tuft' } = {}) {
    const { T } = this;
    T.tube(color, [[0, -0.03, 0.03], [0, 0, -0.03], [0, 0.05, -0.065], [0, 0.11, -0.06]], (t) => 0.024 - t * 0.008, { seg: 10, sides: 10 });
    if (kind === 'tuft') {
      const g = tubeGeo([[0, -0.01, 0], [0, 0.035, 0.012], [0, 0.085, -0.004]], leafR(0.027, 0.4), { seg: 7, sides: 8 });
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; T.put(g, k % 2 ? tip : tint(tip, -0.07), { p: [0, 0.1, -0.06], grow: [cos(a) * 0.55, 1, sin(a) * 0.55 - 0.1], back: [cos(a), 0, sin(a)] }); }
      T.put(g, tip, { p: [0, 0.105, -0.06], grow: [0, 1, -0.1], s: 1.12 });
    } else if (kind === 'ball') {
      T.ball(tip, 0.044, [0, 0.135, -0.055]);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; T.ball(tip, 0.026, [cos(a) * 0.034, 0.13 + sin(k * 2.1) * 0.014, -0.055 + sin(a) * 0.034], { w: 10, h: 8 }); }
    } else if (kind === 'swirl') {
      T.ball(tip, [0.05, 0.05, 0.036], [0, 0.145, -0.05]);
      for (const s of [-1, 1]) T.tube(tint(tip, -0.13), Array.from({ length: 11 }, (_, i) => { const t = i / 10, a = t * 1.5 * TAU, q = 0.05 * (0.1 + t * 0.7); return [s * cos(a) * q, 0.145 + sin(a) * q, -0.05 + s * sqrt(1 - (q / 0.05) ** 2) * 0.037]; }), 0.0042, { seg: 18, sides: 5 });
    }
    return this;
  }

  // 圍在脖子上的一圈：貼著身體，前低後高
  collar(color, r = 0.017, { front = 0.4, back = 0.95, lift = 0.004, n = 18, flat = 1, seg = 36 } = {}) {
    this.B.tube(color, this.neck(n, { front, back, lift }), r, { closed: true, seg, sides: 8, flat, hint: null });
    return this;
  }
  neck(n, { front = 0.4, back = 0.95, lift = 0.004 } = {}) {
    return Array.from({ length: n }, (_, i) => { const az = (i / n) * TAU, q = (1 - cos(az)) / 2; return this.onBody(az, front + (back - front) * q, lift).p; });
  }
  // 三角領巾
  bandana(color, { w = 0.62, drop = 0.62, edge } = {}) {
    const shape = (k) => (a) => { const x = cos(a), y = sin(a); return y > 0 ? [x * w * k, y * 0.1 * k] : [x * w * k * (1 - 0.25 * abs(y)) * (1 + y * 0.72 * (1 - abs(x) * 0.2)), y * drop * k]; };
    if (edge) this.bodyPatch(edge, 0, 0.38, shape(1), { lift: 0.007, rings: 6, segs: 40 });
    this.bodyPatch(color, 0, 0.38, shape(edge ? 0.88 : 1), { lift: edge ? 0.0095 : 0.007, rings: 6, segs: 40 });
    this.collar(edge || color, 0.012);
    return this;
  }
  // 掛在胸口前面的小東西
  chest(fn, { el = 0.14, lift = 0.012, r = [0, 0, 0], s = 1 } = {}) { const { p } = this.onBody(0, el, lift); this.B.at({ p, r, s }, fn); return this; }
  // 筆畫：在曲面上寫字，lines = [[x1,y1,x2,y2], …]（-1～1）
  write(where, color, az, el, size, lines, r = 0.0032, lift = 0.002) {
    for (const [a, b, c, d] of lines) this[where + 'Line'](color, [[az + a * size, el + b * size], [az + (a + c) / 2 * size, el + (b + d) / 2 * size], [az + c * size, el + d * size]], r, { seg: 5, sides: 6, lift });
    return this;
  }
}
const CH_WANG = [[-0.75, 0.8, 0.75, 0.8], [-0.6, 0, 0.6, 0], [-0.85, -0.85, 0.85, -0.85], [0, 0.8, 0, -0.85]];
const CH_JI = [[-0.8, 0.62, 0.8, 0.62], [0, 1, 0, 0.18], [-0.55, 0.18, 0.55, 0.18], [-0.5, -0.2, 0.5, -0.2], [-0.5, -0.2, -0.45, -0.9], [0.5, -0.2, 0.45, -0.9], [-0.45, -0.9, 0.45, -0.9]];

/* 會重複用到的小零件 */
// 五瓣花（朝 +z 開）
function flower(C, color, core, { r = 0.03, n = 5, w = 0.9, notch = 0, stamen = null } = {}) {
  const g = plateGeo(petal(r * w, r, notch), 0.003, 0.0018);
  for (let k = 0; k < n; k++) C.put(g, color, { r: [0.22, 0, 0], grow: [cos(PI / 2 + (k / n) * TAU), sin(PI / 2 + (k / n) * TAU), 0], back: [0, 0, 1] });
  C.ball(core, [r * 0.24, r * 0.24, r * 0.2], [0, 0, 0.003], { w: 10, h: 8 });
  if (stamen) for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.3; C.ball(stamen, r * 0.075, [cos(a) * r * 0.4, sin(a) * r * 0.4, 0.008], { w: 6, h: 5 }); }
}
// 有蓋緣的杯子：r1 底、r2 口、h 高
function cup(C, color, r1, r2, h, seg = 22) { C.turn(color, [[0, 0], [r1 * 0.94, 0], [r1, h * 0.05], [r2, h]], { seg }); }
const disc = (C, color, r, y, o = {}) => C.turn(color, [[r, y - (o.t || 0.004)], [r, y], [0, y]], { seg: o.seg || 22, ...o });

/* 共用服飾 */
function apron(L, color, trim) {
  const sh = (k) => (a) => { const c = cos(a), s = sin(a), q = 1 / pow(pow(abs(c), 5) + pow(abs(s), 5), 0.2); return [c * q * 0.42 * k * (s > 0 ? 0.85 : 1), s * q * 0.43 * k]; };
  L.bodyPatch(trim, 0, 0.0, sh(1), { lift: 0.006, rings: 6, segs: 44 }).bodyPatch(color, 0, 0.0, sh(0.91), { lift: 0.0085, rings: 6, segs: 44 });
  L.bodyPatch(trim, 0, -0.17, (a) => { const c = cos(a), s = sin(a), q = 1 / pow(pow(abs(c), 5) + pow(abs(s), 5), 0.2); return [c * q * 0.2, s * q * 0.13]; }, { lift: 0.0105, segs: 32 }).bodyPatch(color, 0, -0.18, (a) => { const c = cos(a), s = sin(a), q = 1 / pow(pow(abs(c), 5) + pow(abs(s), 5), 0.2); return [c * q * 0.175, s * q * 0.105]; }, { lift: 0.012, segs: 32 });
  for (const s of [-1, 1]) L.bodyLine(color, [[s * 0.3, 0.38], [s * 0.7, 0.68], [s * 1.6, 0.98], [s * 2.6, 1.05]], 0.0085, { lift: 0.006, flat: 0.5 }).bodyLine(color, [[s * 0.4, 0], [s * 1.2, 0.08], [s * 2.2, 0.15], [s * 3.1, 0.18]], 0.005, { lift: 0, flat: 0.6, seg: 24 });
}
function towel(L, color, stripe) {
  L.collar(color, 0.02);
  for (const s of [-1, 1]) {
    const pts = [[s * 0.42, 0.44], [s * 0.36, 0.25], [s * 0.34, 0.02], [s * 0.35, -0.16]];
    L.bodyLine(color, pts, 0.03, { flat: 0.24, lift: 0.007, seg: 12, sides: 10 });
    for (const e of [-0.02, -0.09]) L.bodyLine(stripe, [[s * 0.345 - 0.165, e], [s * 0.345, e], [s * 0.345 + 0.165, e]], 0.0048, { lift: 0.0135, seg: 6 });
  }
}
function sailor(L, color, tie) {
  // 水手領：前面 V、後面方形
  for (const s of [-1, 1]) L.bodyPatch(color, s * 0.42, 0.42, (a) => { const x = cos(a) * 0.17, y = sin(a) * 0.34; return [s * (x + y * 0.75), y]; }, { lift: 0.006, rings: 5 }).bodyLine(WHITE, [[s * 0.1, 0.02], [s * 0.38, 0.12], [s * 0.66, 0.42]], 0.0035, { lift: 0.009 });
  L.bodyPatch(color, PI, 0.62, (a) => { const c = cos(a), s = sin(a), q = 1 / pow(pow(abs(c), 6) + pow(abs(s), 6), 1 / 6); return [c * q * 0.5, s * q * 0.34]; }, { lift: 0.007, rings: 5, segs: 40 });
  L.bodyLine(WHITE, [[PI - 0.55, 0.4], [PI - 0.25, 0.35], [PI + 0.25, 0.35], [PI + 0.55, 0.4]], 0.0035, { lift: 0.01, seg: 14 });
  L.collar(color, 0.017);
  L.chest((C) => {
    for (const s of [-1, 1]) { C.put(surfaceGeo(blobSurf(0.032, 0.02, 0.012, [[-s * PI / 2, 0, -0.4, 0.6]]), 14, 10), tie, { p: [s * 0.028, 0.003, 0], r: [0, 0, s * 0.18] }); C.plate(tie, [[-0.008, 0], [0.008, 0], [0.014, -0.062], [-0.01, -0.054]], 0.005, { p: [s * 0.009, -0.006, 0], r: [0, 0, s * 0.28] }); }
    C.ball(tint(tie, -0.07), [0.0115, 0.0125, 0.011], [0, 0.002, 0.003]);
  }, { el: 0.17, lift: 0.014 });
}
function cape(L, color, trim) {
  const N = 26, R = 9, pos = [], idx = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) { // 從脖子披到背後，下襬有波浪
    const u = i / N, v = j / R, az = PI + (u - 0.5) * 4.0, q = (1 - cos(az)) / 2, top = L.onBody(az, 0.42 + 0.53 * q, 0.012).p;
    const flare = 0.185 + 0.012 * sin(u * TAU * 5), low = V([sin(az) * flare, 0.075, cos(az) * (flare + 0.07) - 0.04]);
    const p = top.lerp(low, v); const puff = 0.062 * sin(pow(v, 0.8) * PI); p.x += sin(az) * puff; p.z += cos(az) * puff; pos.push(p.x, p.y, p.z);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const back = idx.slice(); for (let i = 0; i < back.length; i += 3) [back[i], back[i + 1]] = [back[i + 1], back[i]];
  L.B.put(geoFrom(pos, idx), color).put(geoFrom(pos.slice(), back), tint(color, -0.1));
  const at = (i, j) => { const k = (j * (N + 1) + i) * 3; return [pos[k], pos[k + 1], pos[k + 2]]; };
  L.B.tube(trim, Array.from({ length: N + 1 }, (_, i) => at(i, R)), 0.0055, { seg: 52, sides: 6 }); for (const i of [0, N]) L.B.tube(trim, Array.from({ length: R + 1 }, (_, j) => at(i, j)), 0.0048, { seg: 14, sides: 6 });
  L.collar(color, 0.016);
  L.chest((C) => { for (const s of [-1, 1]) { C.put(surfaceGeo(blobSurf(0.036, 0.023, 0.014, [[-s * PI / 2, 0, -0.4, 0.6]]), 14, 10), color, { p: [s * 0.034, 0.004, 0], r: [0, 0, s * 0.2] }); C.plate(color, [[-0.009, 0], [0.009, 0], [0.014, -0.066], [0, -0.056], [-0.014, -0.066]], 0.005, { p: [s * 0.011, -0.006, 0], r: [0, 0, s * 0.3] }); } C.ball(trim, 0.0135, [0, 0.002, 0.004]); }, { el: 0.16, lift: 0.014 });
}
function ingot(C, s) { // 金元寶
  C.at({ s }, (D) => {
    D.put(surfaceGeo((d) => { const x = d.x * 0.056, u = abs(d.x); return V([x * (1 + 0.12 * max(0, d.y)), d.y * (d.y > 0 ? 0.012 : 0.026) + 0.026 * pow(u, 2.4), d.z * 0.028 * (1 - 0.25 * u)]); }, 28, 16), GOLD);
    D.ball('#F7D27A', [0.025, 0.021, 0.02], [0, 0.011, 0]);
  });
}
function gourd(C, p, s) {
  C.at({ p, s }, (D) => {
    D.turn('#D98E3A', [[0, -0.042], [0.018, -0.04], [0.029, -0.026], [0.029, -0.01], [0.017, 0.006], [0.012, 0.011], [0.018, 0.02], [0.019, 0.029], [0.011, 0.04], [0.004, 0.045]], { hard: false, seg: 20 });
    D.tube('#7A5A32', [[0, 0.043, 0], [0.002, 0.056, 0], [0.008, 0.063, 0]], 0.0035, { seg: 4, sides: 6 }); D.turn(RED, [[0.0125, 0.005], [0.0165, 0.009], [0.0125, 0.014]], { hard: false, seg: 16 });
  });
}
function train(C) { // 阿里山小火車頭（沿 z 前進）
  const red = '#B8372B', blk = '#33302F';
  C.plate(blk, roundRect(0.066, 0.012, 0.003), 0.145, { p: [0, 0.018, 0], bevel: 0.002 });
  C.at({ p: [0, 0.047, 0.022], r: [PI / 2, 0, 0] }, (D) => { D.turn(red, [[0, -0.05], [0.026, -0.05], [0.026, 0.042], [0.022, 0.048], [0, 0.048]], { seg: 22 }); for (const y of [-0.02, 0.01, 0.036]) D.turn(GOLD, [[0.026, y - 0.002], [0.0275, y], [0.026, y + 0.002]], { hard: false, seg: 22 }); });
  C.turn(blk, [[0.0095, 0.066], [0.0095, 0.084], [0.0145, 0.096], [0.0145, 0.1], [0, 0.1]], { p: [0, 0, 0.05], seg: 14 }); C.turn(GOLD, [[0.01, 0.068], [0.012, 0.075], [0.006, 0.083], [0, 0.084]], { hard: false, p: [0, 0, 0.018], seg: 14 });
  C.plate(red, roundRect(0.07, 0.048, 0.004), 0.05, { p: [0, 0.052, -0.048], bevel: 0.002 }); C.plate(blk, roundRect(0.08, 0.009, 0.004), 0.062, { p: [0, 0.083, -0.048], bevel: 0.002 });
  for (const s of [-1, 1]) { C.plate('#FCE9B8', roundRect(0.026, 0.022, 0.003), 0.002, { p: [s * 0.0375, 0.06, -0.048], r: [0, PI / 2, 0], bevel: 0 }); C.plate('#FCE9B8', roundRect(0.017, 0.016, 0.003), 0.002, { p: [s * 0.0195, 0.0635, -0.0205], bevel: 0 }); for (const z of [-0.05, -0.015, 0.02, 0.05]) { C.turn(blk, [[0, -0.004], [0.0145, -0.004], [0.0145, 0.004], [0, 0.004]], { p: [s * 0.037, 0.0145, z], r: [0, 0, PI / 2], seg: 16 }); C.ball(GOLD, [0.003, 0.005, 0.005], [s * 0.0415, 0.0145, z], { w: 7, h: 6 }); } C.tube(GOLD, [[s * 0.044, 0.0125, -0.05], [s * 0.044, 0.0125, 0.05]], 0.0024, { seg: 1, sides: 5 }); }
  C.ball('#FFE58A', [0.0095, 0.0095, 0.006], [0, 0.05, 0.0715], { flat: true, w: 10, h: 8 }); C.plate(GOLD, [[-0.032, 0.012], [0.032, 0.012], [0.024, -0.008], [-0.024, -0.008]], 0.005, { p: [0, 0.015, 0.078], r: [-0.3, 0, 0], bevel: 0.0015 });
  for (const [x, y, z, r] of [[0, 0.112, 0.045, 0.0105], [0.008, 0.121, 0.03, 0.0125], [-0.004, 0.127, 0.012, 0.0095]]) C.ball(WHITE, r, [x, y, z], { w: 10, h: 8 });
}
function setDetail(q) { Q = q; }

export { THREE, V, dir, PI, TAU, INK, WHITE, GOLD, GOLD_D, PINK, TONGUE, RED, tint, material, geoFrom, surfaceGeo, blobSurf, ballGeo, tubeGeo, turnGeo, plateGeo, patchGeo, squareMod, polar, roundRect, petal, star, spot, Clay, Lion, HEAD_AT, TAIL_AT, BODY_AT, leafR, flower, cup, disc, CH_WANG, CH_JI, apron, towel, sailor, cape, ingot, gourd, train, setDetail };
