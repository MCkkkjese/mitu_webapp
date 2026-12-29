/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  立體地圖做模型的共用工具和顏色：特色地標（js/city3d.js）、景點公版（js/poi3d.js）都用這一套
*/
import * as THREE from './vendor/three/three.module.js';

/* ---------- 做模型的小工具 ---------- */
export const C = { red: '#A8412F', tile: '#C96A3C', brick: '#B8694A', cream: '#F0E4C8', white: '#F6F1E4', stone: '#CFC4AC', grey: '#A9A79C', dark: '#4A4A44', green: '#2F5A43', jade: '#5FA08D', deep: '#3F7566', gold: '#D9A04A', blue: '#6E9FB8', glass: '#8FBBC4', sand: '#C9A673', wood: '#8A5A3A', bronze: '#5E4C3A' };
// 圓的東西（球、圓柱、圓環）用平滑的光影，方的、四角錐、八角塔保持一面一面
export function maker(ballW = 20, ballH = 14) {
  const pos = [], col = [], nor = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const add = (geo, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), sides = geo.parameters?.radialSegments;
    if (/Cylinder|Cone/.test(geo.type) && sides <= 8 && !geo.smooth) g.computeVertexNormals();
    g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) col.push(c.r, c.g, c.b);
  };
  const k = {
    add,
    // y 都是「底部」的高度
    box: (c, w, h, d, x = 0, y = 0, z = 0, ry = 0, rz = 0) => add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, ry, 0, rz),
    cyl: (c, r0, r1, h, x = 0, y = 0, z = 0, n = 12, ry = 0) => { const m = n < 5 ? n : n < 8 ? 12 : Math.max(24, n), g = new THREE.CylinderGeometry(r1, r0, h, m); g.smooth = m > 8; add(g, c, x, y + h / 2, z, ry); },
    oct: (c, r0, r1, h, x = 0, y = 0, z = 0, ry = 0) => add(new THREE.CylinderGeometry(r1, r0, h, 8), c, x, y + h / 2, z, ry), // 八角形
    // 圓角方塊：撿得到的小東西用，近看邊緣才柔和
    rbox: (c, w, h, d, x = 0, y = 0, z = 0, r = 0.3, ry = 0) => {
      const e = Math.min(r, w / 2.2, h / 2.2, d / 2.2), a = w / 2 - e, b = h / 2 - e, s = new THREE.Shape(); s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelSize: e, bevelThickness: e, bevelSegments: 3 }); g.translate(0, 0, -(d - e * 2) / 2); add(g, c, x, y + h / 2, z, ry);
    },
    // 轉一圈做出來的形狀（瓶子、杯子）：pts 是 [半徑, 高度]
    lathe: (c, pts, x = 0, y = 0, z = 0, n = 32) => add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n), c, x, y, z),
    ball: (c, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => add(new THREE.SphereGeometry(r, ballW, ballH), c, x, y, z, 0, 0, 0, sx, sy, sz),
    arc: (c, R, r, x = 0, y = 0, z = 0, ry = 0, sy = 1) => add(new THREE.TorusGeometry(R, r, 6, 18, Math.PI), c, x, y, z, ry, 0, 0, 1, sy, 1),
    // 側面剪影拉出厚度；pts 是 [x,y]，前後置中
    slab: (c, pts, d, x = 0, y = 0, z = 0, ry = 0, holes = []) => {
      const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
      for (const h of holes) s.holes.push(h);
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, -d / 2);
      add(g, c, x, y, z, ry);
    },
    // 燕尾翹脊屋頂
    roof: (c, w, d, h, y, x = 0, z = 0) => {
      const s = new THREE.Shape(), a = w / 2; s.moveTo(-a - 1.8, 1.5); s.quadraticCurveTo(-a * 0.6, 0.1, -a * 0.45, h); s.lineTo(a * 0.45, h); s.quadraticCurveTo(a * 0.6, 0.1, a + 1.8, 1.5); s.lineTo(a, -0.4); s.lineTo(-a, -0.4);
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -d / 2); add(g, c, x, y, z);
      add(new THREE.BoxGeometry(w * 0.5, 0.8, 1.2), C.green, x, y + h + 0.3, z);
    },
    // 八角寶塔：n 層
    pagoda: (n, r, h, wall, tile, x = 0, y = 0, z = 0, shrink = 0.9) => {
      let yy = y, rr = r;
      for (let i = 0; i < n; i++) { k.oct(wall, rr, rr, h * 0.72, x, yy, z); k.oct(C.cream, rr + 0.1, rr + 0.1, h * 0.16, x, yy + h * 0.3, z); k.oct(tile, rr * 1.42, rr * 0.92, h * 0.28, x, yy + h * 0.72, z); yy += h; rr *= shrink; }
      k.cyl(C.gold, rr * 0.5, 0.15, h * 0.9, x, yy, z, 8); k.ball(C.gold, rr * 0.35, x, yy + h * 0.35, z);
      return yy;
    },
    // 合成一個模型；越靠近地面顏色越深一點、朝下的面也暗一點，看起來有份量
    done: () => {
      let H = 0; for (let i = 1; i < pos.length; i += 3) H = Math.max(H, pos[i]);
      const soft = Math.min(7, Math.max(1.5, H * 0.45));
      for (let i = 0; i < pos.length; i += 3) { const f = (0.78 + 0.22 * Math.min(1, Math.max(0, pos[i + 1]) / soft)) * (nor[i + 1] < -0.4 ? 0.84 : 1); col[i] *= f; col[i + 1] *= f; col[i + 2] *= f; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
    },
  };
  return k;
}
export const archHole = (x, w, y0, h) => { const p = new THREE.Path(); p.moveTo(x - w / 2, y0); p.lineTo(x - w / 2, y0 + h); p.absarc(x, y0 + h, w / 2, Math.PI, 0, true); p.lineTo(x + w / 2, y0); p.closePath(); return p; };
