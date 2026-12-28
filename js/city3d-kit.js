/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  立體地圖做模型的共用工具和顏色：特色地標（js/city3d.js）、景點公版（js/poi3d.js）都用這一套
*/
import * as THREE from './vendor/three/three.module.js';

/* ---------- 做模型的小工具 ---------- */
export const C = { red: '#A8412F', tile: '#C96A3C', brick: '#B8694A', cream: '#F0E4C8', white: '#F6F1E4', stone: '#CFC4AC', grey: '#A9A79C', dark: '#4A4A44', green: '#2F5A43', jade: '#5FA08D', deep: '#3F7566', gold: '#D9A04A', blue: '#6E9FB8', glass: '#8FBBC4', sand: '#C9A673', wood: '#8A5A3A', bronze: '#5E4C3A' };
export function maker(ballW = 14, ballH = 10) { // 球的細緻度：公版一次畫很多個，用粗一點的
  const pos = [], col = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const add = (geo, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color);
    g.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    const p = g.attributes.position.array;
    for (let i = 0; i < p.length; i++) pos.push(p[i]);
    for (let i = 0; i < p.length / 3; i++) col.push(c.r, c.g, c.b);
  };
  const k = {
    add,
    // y 都是「底部」的高度
    box: (c, w, h, d, x = 0, y = 0, z = 0, ry = 0, rz = 0) => add(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, ry, 0, rz),
    cyl: (c, r0, r1, h, x = 0, y = 0, z = 0, n = 12, ry = 0) => add(new THREE.CylinderGeometry(r1, r0, h, n), c, x, y + h / 2, z, ry),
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
      for (let i = 0; i < n; i++) { k.cyl(wall, rr, rr, h * 0.72, x, yy, z, 8); k.cyl(C.cream, rr + 0.1, rr + 0.1, h * 0.16, x, yy + h * 0.3, z, 8); k.cyl(tile, rr * 1.42, rr * 0.92, h * 0.28, x, yy + h * 0.72, z, 8); yy += h; rr *= shrink; }
      k.cyl(C.gold, rr * 0.5, 0.15, h * 0.9, x, yy, z, 8); k.ball(C.gold, rr * 0.35, x, yy + h * 0.35, z);
      return yy;
    },
    done: () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; },
  };
  return k;
}
export const archHole = (x, w, y0, h) => { const p = new THREE.Path(); p.moveTo(x - w / 2, y0); p.lineTo(x - w / 2, y0 + h); p.absarc(x, y0 + h, w / 2, Math.PI, 0, true); p.lineTo(x + w / 2, y0); p.closePath(); return p; };
