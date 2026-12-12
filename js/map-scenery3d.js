/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — Three.js 真實 3D 地景圖層（MapLibre Custom WebGL Layer）
  支援四款風格的真實 3D 立體模型：
    - forest  ：3 種有機建模 3D 巨大樹叢（多層松柏、濃密闊葉巨樹、林間雙生古樹＋灌木）
    - desert  ：真實四面三角錐大金字塔（含金色塔頂）、3D 巨柱仙人掌、沙漠岩丘與 3D 動態滾草球
    - weeds   ：3D 立體深色荒野灌木與高草叢
    - taiwan  ：3D 手搖珍珠奶茶、3D 街頭塗鴉變電箱、3D 台灣紅椅、三角錐與街邊鋁罐／紙團垃圾
*/
import * as THREE from './vendor/three/three.module.js';

function hash2(ix, iy) {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

// 讓球體／圓錐頂點帶自然有機凹凸，避免死板幾何感
function jitterGeometry(geo, amount, seed = 1) {
  const pos = geo.attributes.position;
  let s = seed * 9973;
  const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const k = 1 + (rnd() - 0.5) * amount;
    pos.setXYZ(i, x * k, y * (1 + (rnd() - 0.5) * amount * 0.5), z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// 建立共用基礎材質與幾何體（大幅提升效能、零卡頓）
function createAssetFactory() {
  const shadowGeo = new THREE.CircleGeometry(1, 18);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x0f1a12, transparent: true, opacity: 0.24, depthWrite: false });
  const desertShadowMat = new THREE.MeshBasicMaterial({ color: 0x5c3610, transparent: true, opacity: 0.24, depthWrite: false });

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x543a24, roughness: 0.92, metalness: 0.02 });
  const darkBarkMat = new THREE.MeshStandardMaterial({ color: 0x3e2a1a, roughness: 0.95 });
  const pineMats = [
    new THREE.MeshStandardMaterial({ color: 0x1a4227, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x245633, roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ color: 0x326e3f, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x45844c, roughness: 0.78 }),
  ];
  const oakMats = [
    new THREE.MeshStandardMaterial({ color: 0x1f4c2b, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x2d663a, roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ color: 0x3d7d47, roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ color: 0x559656, roughness: 0.78 }),
  ];
  const weedMats = [
    new THREE.MeshStandardMaterial({ color: 0x1b2e1f, roughness: 0.9, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x263f2b, roughness: 0.88, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x335036, roughness: 0.85, side: THREE.DoubleSide }),
  ];

  // 沙漠材質
  const pyramidMat = new THREE.MeshStandardMaterial({ color: 0xdca452, roughness: 0.86, flatShading: true });
  const pyramidDarkMat = new THREE.MeshStandardMaterial({ color: 0xc68b3b, roughness: 0.88, flatShading: true });
  const goldCapMat = new THREE.MeshStandardMaterial({ color: 0xf4cb5c, roughness: 0.35, metalness: 0.55, flatShading: true });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x4a7b45, roughness: 0.8 });
  const tumbleMat = new THREE.MeshStandardMaterial({ color: 0x8b6232, roughness: 0.95, wireframe: true });
  const tumbleCoreMat = new THREE.MeshStandardMaterial({ color: 0x6f4b23, roughness: 0.95 });

  // 台灣街頭塗鴉貼圖（真實多層街頭噴漆塗鴉牆／變電箱）
  const makeGraffitiTexture = () => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    // 台電綠／水泥底色
    g.fillStyle = '#4B6B56';
    g.fillRect(0, 0, 256, 256);
    // 噴漆背景漸層潑墨
    const blobs = [
      [60, 80, 70, 'rgba(255,72,126,0.75)'],
      [190, 95, 65, 'rgba(42,209,198,0.75)'],
      [130, 175, 72, 'rgba(255,200,55,0.72)'],
      [65, 200, 50, 'rgba(84,132,255,0.68)'],
    ];
    for (const [x, y, r, col] of blobs) {
      const gr = g.createRadialGradient(x, y, 6, x, y, r);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // 粗黑描邊街頭泡泡字塗鴉
    g.save();
    g.translate(128, 128);
    g.rotate(-0.14);
    g.font = '900 58px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = '#181818'; g.strokeText('MITU', 0, -18);
    g.fillStyle = '#FFE14D'; g.fillText('MITU', 0, -18);
    g.font = '900 42px sans-serif';
    g.lineWidth = 8; g.strokeStyle = '#181818'; g.strokeText('TW!', 10, 44);
    g.fillStyle = '#FF4B82'; g.fillText('TW!', 10, 44);
    g.restore();
    // 白色高光飛濺點與滴漆
    g.fillStyle = '#FFFFFF';
    for (let i = 0; i < 28; i++) {
      g.beginPath();
      g.arc((i * 37) % 240 + 8, (i * 61) % 230 + 12, 1.5 + (i % 3), 0, Math.PI * 2);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const graffitiMat = new THREE.MeshStandardMaterial({ map: makeGraffitiTexture(), roughness: 0.72 });
  const boxTopMat = new THREE.MeshStandardMaterial({ color: 0x3c5746, roughness: 0.85 });
  const milkTeaMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.35 });
  const cupRimMat = new THREE.MeshStandardMaterial({ color: 0xfdfaf4, roughness: 0.25 });
  const bobaMat = new THREE.MeshStandardMaterial({ color: 0x1d140f, roughness: 0.2 });
  const strawMat = new THREE.MeshStandardMaterial({ color: 0x1f2421, roughness: 0.4 });
  const redPlasticMat = new THREE.MeshStandardMaterial({ color: 0xd93b30, roughness: 0.38 });
  const coneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf06529, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf5f3ed, roughness: 0.65 });
  const canBlueMat = new THREE.MeshStandardMaterial({ color: 0x3b7dd8, roughness: 0.3, metalness: 0.5 });

  // 預先建立有機葉團幾何體
  const leafBall1 = jitterGeometry(new THREE.IcosahedronGeometry(1, 2), 0.26, 11);
  const leafBall2 = jitterGeometry(new THREE.IcosahedronGeometry(1, 2), 0.28, 29);
  const pineCone1 = jitterGeometry(new THREE.ConeGeometry(1, 1.35, 11, 2), 0.14, 7);
  const pineCone2 = jitterGeometry(new THREE.ConeGeometry(1, 1.4, 11, 2), 0.16, 19);

  // 1. 森林巨樹 A：多層立體針葉松柏（18～38m）
  function buildPineTree(scale, seed) {
    const g = new THREE.Group();
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.scale.set(scale * 0.62, 1, scale * 0.62); sh.position.y = 0.06;
    g.add(sh);

    const trunkH = scale * 0.55;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.06, scale * 0.13, trunkH, 8), darkBarkMat);
    trunk.position.y = trunkH * 0.5;
    g.add(trunk);

    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const r = scale * (0.48 - t * 0.24);
      const h = scale * (0.44 - t * 0.08);
      const cone = new THREE.Mesh(i % 2 === 0 ? pineCone1 : pineCone2, pineMats[Math.min(3, i)]);
      cone.scale.set(r, h, r);
      cone.position.y = trunkH * 0.65 + i * scale * 0.27;
      cone.rotation.y = seed * 6.28 + i * 1.1;
      g.add(cone);
    }
    return g;
  }

  // 2. 森林巨樹 B：濃密有機闊葉大樹（榕樹／橡樹，由 6～7 團凹凸樹冠組成）
  function buildOakTree(scale, seed) {
    const g = new THREE.Group();
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.scale.set(scale * 0.72, 1, scale * 0.72); sh.position.y = 0.06;
    g.add(sh);

    const trunkH = scale * 0.62;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.08, scale * 0.17, trunkH, 9), barkMat);
    trunk.position.y = trunkH * 0.5;
    g.add(trunk);

    const puffs = [
      [0, trunkH + scale * 0.26, 0, scale * 0.42, 2],
      [scale * 0.28, trunkH + scale * 0.14, scale * 0.16, scale * 0.34, 1],
      [-scale * 0.28, trunkH + scale * 0.16, scale * 0.14, scale * 0.33, 0],
      [scale * 0.12, trunkH + scale * 0.12, -scale * 0.28, scale * 0.35, 1],
      [-scale * 0.16, trunkH + scale * 0.14, -scale * 0.24, scale * 0.31, 2],
      [0, trunkH + scale * 0.44, 0, scale * 0.3, 3],
    ];
    for (let i = 0; i < puffs.length; i++) {
      const [px, py, pz, pr, mi] = puffs[i];
      const m = new THREE.Mesh(i % 2 === 0 ? leafBall1 : leafBall2, oakMats[mi]);
      m.scale.set(pr, pr * 0.82, pr);
      m.position.set(px, py, pz);
      m.rotation.set(seed * 3 + i, seed * 5 + i, 0);
      g.add(m);
    }
    return g;
  }

  // 3. 沙漠真實四面三角錐大金字塔（ConeGeometry 4 邊＝標準埃及金字塔！）
  function buildGreatPyramid(baseRadius, height, hasGoldTip = true) {
    const g = new THREE.Group();
    const sh = new THREE.Mesh(shadowGeo, desertShadowMat);
    sh.scale.set(baseRadius * 1.15, 1, baseRadius * 1.15); sh.position.set(baseRadius * 0.18, 0.08, baseRadius * 0.12);
    g.add(sh);

    const bodyGeo = new THREE.ConeGeometry(baseRadius, height, 4);
    bodyGeo.rotateY(Math.PI / 4);
    const body = new THREE.Mesh(bodyGeo, hasGoldTip ? pyramidMat : pyramidDarkMat);
    body.position.y = height * 0.5;
    g.add(body);

    if (hasGoldTip) {
      const tipH = height * 0.17;
      const tipR = baseRadius * 0.175;
      const tipGeo = new THREE.ConeGeometry(tipR, tipH, 4);
      tipGeo.rotateY(Math.PI / 4);
      const tip = new THREE.Mesh(tipGeo, goldCapMat);
      tip.position.y = height - tipH * 0.48;
      g.add(tip);
    }
    return g;
  }

  // 4. 沙漠 3D 巨柱仙人掌
  function buildCactus(scale) {
    const g = new THREE.Group();
    const h = scale * 1.15;
    const r = scale * 0.16;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, h, 9), cactusMat);
    stem.position.y = h * 0.5;
    g.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 8), cactusMat);
    cap.position.y = h;
    g.add(cap);
    // 左臂
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.76, h * 0.36, 8), cactusMat);
    arm1.position.set(-r * 1.7, h * 0.56, 0);
    g.add(arm1);
    const j1 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 0.7, r * 1.7, 8), cactusMat);
    j1.rotation.z = Math.PI / 2; j1.position.set(-r * 0.85, h * 0.42, 0);
    g.add(j1);
    // 右臂
    const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.72, h * 0.32, 8), cactusMat);
    arm2.position.set(r * 1.6, h * 0.66, 0);
    g.add(arm2);
    const j2 = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.66, r * 1.6, 8), cactusMat);
    j2.rotation.z = Math.PI / 2; j2.position.set(r * 0.8, h * 0.54, 0);
    g.add(j2);
    return g;
  }

  // 5. 沙漠 3D 動態滾草球（Tumbleweed）
  function buildTumbleweed(r) {
    const g = new THREE.Group();
    const outer = new THREE.Mesh(jitterGeometry(new THREE.IcosahedronGeometry(r, 1), 0.32, 41), tumbleMat);
    const inner = new THREE.Mesh(jitterGeometry(new THREE.IcosahedronGeometry(r * 0.62, 0), 0.35, 13), tumbleCoreMat);
    g.add(outer, inner);
    return g;
  }

  // 6. 荒野 3D 茂密深色雜草與灌木叢
  function buildWeedClump(scale, seed) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const bush = new THREE.Mesh(i % 2 === 0 ? leafBall1 : leafBall2, weedMats[i % weedMats.length]);
      const r = scale * (0.34 + (i % 2) * 0.14);
      bush.scale.set(r * 1.15, r * 0.7, r * 1.15);
      const a = seed * 6.28 + (i / 4) * Math.PI * 2;
      bush.position.set(Math.cos(a) * scale * 0.28, r * 0.45, Math.sin(a) * scale * 0.28);
      g.add(bush);
    }
    return g;
  }

  // 7. 台灣風 3D 物件：珍奶、街頭塗鴉變電箱、紅椅、三角錐、街邊垃圾
  function buildTaiwanBoba(scale) {
    const g = new THREE.Group();
    const h = scale * 1.1;
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.38, scale * 0.27, h, 14), milkTeaMat);
    cup.position.y = h * 0.5;
    g.add(cup);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.41, scale * 0.41, scale * 0.08, 14), cupRimMat);
    lid.position.y = h + scale * 0.02;
    g.add(lid);
    // 底部黑珍珠
    const bobaGeo = new THREE.SphereGeometry(scale * 0.09, 8, 8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(bobaGeo, bobaMat);
      b.position.set(Math.cos(a) * scale * 0.2, scale * 0.15, Math.sin(a) * scale * 0.2);
      g.add(b);
    }
    // 粗黑吸管
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.06, scale * 0.06, h * 0.85, 8), strawMat);
    straw.position.set(scale * 0.08, h * 1.18, 0);
    straw.rotation.z = -0.22;
    g.add(straw);
    return g;
  }

  function buildTaiwanGraffitiBox(scale) {
    const g = new THREE.Group();
    const w = scale * 1.05, h = scale * 1.25, d = scale * 0.72;
    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.scale.set(w * 0.75, 1, d * 0.85); sh.position.y = 0.06;
    g.add(sh);
    const mats = [graffitiMat, graffitiMat, boxTopMat, boxTopMat, graffitiMat, graffitiMat];
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    box.position.y = h * 0.5;
    g.add(box);
    return g;
  }

  function buildTaiwanStreetJunk(scale, variant) {
    const g = new THREE.Group();
    if (variant === 0) {
      // 台灣紅色塑膠圓凳
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.42, scale * 0.44, scale * 0.14, 12), redPlasticMat);
      seat.position.y = scale * 0.58;
      g.add(seat);
      const legGeo = new THREE.CylinderGeometry(scale * 0.06, scale * 0.05, scale * 0.58, 6);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const leg = new THREE.Mesh(legGeo, redPlasticMat);
        leg.position.set(Math.cos(a) * scale * 0.3, scale * 0.29, Math.sin(a) * scale * 0.3);
        g.add(leg);
      }
    } else if (variant === 1) {
      // 台灣路邊三角錐
      const base = new THREE.Mesh(new THREE.BoxGeometry(scale * 0.72, scale * 0.1, scale * 0.72), coneOrangeMat);
      base.position.y = scale * 0.05;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(scale * 0.28, scale * 0.95, 12), coneOrangeMat);
      cone.position.y = scale * 0.52;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.15, scale * 0.2, scale * 0.2, 12), whiteMat);
      stripe.position.y = scale * 0.58;
      g.add(base, cone, stripe);
    } else {
      // 地上鋁罐＋白色皺紙團垃圾組
      const can = new THREE.Mesh(new THREE.CylinderGeometry(scale * 0.18, scale * 0.18, scale * 0.52, 10), canBlueMat);
      can.rotation.z = Math.PI / 2; can.position.set(-scale * 0.25, scale * 0.18, 0);
      const trash = new THREE.Mesh(jitterGeometry(new THREE.IcosahedronGeometry(scale * 0.28, 1), 0.4, 5), whiteMat);
      trash.position.set(scale * 0.3, scale * 0.24, scale * 0.15);
      g.add(can, trash);
    }
    return g;
  }

  return { buildPineTree, buildOakTree, buildGreatPyramid, buildCactus, buildTumbleweed, buildWeedClump, buildTaiwanBoba, buildTaiwanGraffitiBox, buildTaiwanStreetJunk };
}

export function attach3DScenery(map, maplibregl, getMe) {
  let renderer = null;
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  // 真實太陽光＋天空半球光
  scene.add(new THREE.HemisphereLight(0xfffaf0, 0x3b4f3d, 1.05));
  const sun = new THREE.DirectionalLight(0xfff2d2, 1.4);
  sun.position.set(0.65, 1.15, 0.55);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x8bb6db, 0.38);
  fill.position.set(-0.7, 0.5, -0.6);
  scene.add(fill);

  const factory = createAssetFactory();
  let activeStyle = 'classic';
  let originMerc = null;
  let originScale = 1;
  let tumbleweeds = [];
  let lastCenterKey = '';

  function clearGroup() {
    while (rootGroup.children.length) rootGroup.remove(rootGroup.children[0]);
    tumbleweeds = [];
  }

  function metersDist([a, b], [c, d]) {
    const r = Math.PI / 180, x = (c - a) * r * Math.cos(((b + d) / 2) * r), y = (d - b) * r;
    return Math.hypot(x, y) * 6371000;
  }

  function rebuildProps(force = false) {
    if (!['forest', 'desert', 'weeds', 'taiwan'].includes(activeStyle)) {
      if (rootGroup.children.length) clearGroup();
      return;
    }
    const z = map.getZoom();
    if (z < 14.2) {
      if (rootGroup.children.length) clearGroup();
      return;
    }
    const center = map.getCenter();
    const key = `${activeStyle}:${Math.round(center.lng * 250)}:${Math.round(center.lat * 250)}`;
    if (!force && key === lastCenterKey && rootGroup.children.length) return;
    lastCenterKey = key;

    clearGroup();
    originMerc = maplibregl.MercatorCoordinate.fromLngLat([center.lng, center.lat], 0);
    originScale = originMerc.meterInMercatorCoordinateUnits();

    const b = map.getBounds();
    const cell = activeStyle === 'forest' ? 0.00052
      : activeStyle === 'desert' ? 0.00088
      : activeStyle === 'weeds' ? 0.00055
      : 0.00068;

    const ix0 = Math.floor(b.getWest() / cell) - 1;
    const ix1 = Math.ceil(b.getEast() / cell) + 1;
    const iy0 = Math.floor(b.getSouth() / cell) - 1;
    const iy1 = Math.ceil(b.getNorth() / cell) + 1;
    const me = getMe?.();
    const cosLat = Math.cos((center.lat * Math.PI) / 180);

    let count = 0;
    const MAX_PROPS = activeStyle === 'forest' ? 110 : activeStyle === 'weeds' ? 95 : 70;

    for (let iy = iy0; iy <= iy1; iy++) {
      for (let ix = ix0; ix <= ix1; ix++) {
        if (count >= MAX_PROPS) break;
        const h1 = hash2(ix, iy);
        const h2 = hash2(ix + 59, iy - 41);
        const h3 = hash2(ix - 23, iy + 89);

        const density = activeStyle === 'forest' ? 0.72 : activeStyle === 'weeds' ? 0.65 : activeStyle === 'desert' ? 0.52 : 0.55;
        if (h1 > density) continue;

        const lng = (ix + 0.12 + h2 * 0.76) * cell;
        const lat = (iy + 0.12 + h3 * 0.76) * cell;
        if (me && metersDist([lng, lat], me) < 22) continue;

        const dx = (lng - center.lng) * 111320 * cosLat;
        const dz = -(lat - center.lat) * 111320; // Mercator Y 朝南，Three.js Z 朝北取反

        let obj = null;
        if (activeStyle === 'forest') {
          const sz = 16 + h3 * 22; // 巨大 3D 樹叢（16～38 公尺高）
          obj = h2 > 0.46 ? factory.buildOakTree(sz, h1) : factory.buildPineTree(sz * 1.15, h1);
        } else if (activeStyle === 'desert') {
          if (h2 < 0.34) {
            // 巨大真實 4 面三角金字塔（底座半徑 16～30m，高 22～42m）
            const r = 16 + h3 * 15;
            obj = factory.buildGreatPyramid(r, r * 1.38, h1 < 0.25);
          } else {
            obj = factory.buildCactus(5.5 + h3 * 5);
          }
        } else if (activeStyle === 'weeds') {
          obj = factory.buildWeedClump(5.5 + h3 * 6.5, h1);
        } else if (activeStyle === 'taiwan') {
          if (h2 < 0.34) obj = factory.buildTaiwanBoba(4.2 + h3 * 2.5);
          else if (h2 < 0.62) obj = factory.buildTaiwanGraffitiBox(4.8 + h3 * 2.8);
          else obj = factory.buildTaiwanStreetJunk(4.2 + h3 * 2.2, Math.floor(h3 * 3) % 3);
        }

        if (obj) {
          obj.position.set(dx, 0, dz);
          obj.rotation.y = h1 * Math.PI * 2;
          rootGroup.add(obj);
          count++;
        }
      }
      if (count >= MAX_PROPS) break;
    }

    // 沙漠風：加入 10 顆真實 3D 滾草球在沙地上滾動彈跳
    if (activeStyle === 'desert') {
      for (let i = 0; i < 10; i++) {
        const r = 2.6 + (i % 3) * 1.1;
        const tw = factory.buildTumbleweed(r);
        const startX = -150 + (i * 34) % 300;
        const startZ = -140 + ((i * 57) % 280);
        tw.position.set(startX, r, startZ);
        rootGroup.add(tw);
        tumbleweeds.push({ mesh: tw, r, vx: 0.32 + (i % 3) * 0.14, vz: 0.08 + (i % 2) * 0.06, phase: i * 1.3 });
      }
    }
    map.triggerRepaint();
  }

  const customLayer = {
    id: 'mitu-scenery-3d',
    type: 'custom',
    renderingMode: '3d',
    onAdd(m, gl) {
      renderer = new THREE.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
    },
    render(gl, matrix) {
      if (!renderer || !originMerc || !rootGroup.children.length) return;

      // 更新沙漠 3D 滾草球滾動與微彈跳動畫
      if (tumbleweeds.length && !document.hidden) {
        for (const t of tumbleweeds) {
          t.mesh.position.x += t.vx;
          t.mesh.position.z += t.vz;
          t.phase += 0.09;
          t.mesh.position.y = t.r + Math.abs(Math.sin(t.phase)) * t.r * 0.65;
          t.mesh.rotation.z -= t.vx / t.r;
          t.mesh.rotation.x += t.vz / t.r;
          if (t.mesh.position.x > 170) t.mesh.position.x = -170;
          if (t.mesh.position.z > 170) t.mesh.position.z = -170;
        }
        map.triggerRepaint();
      }

      const rotX = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      const m = new THREE.Matrix4().fromArray(matrix);
      const l = new THREE.Matrix4()
        .makeTranslation(originMerc.x, originMerc.y, originMerc.z)
        .scale(new THREE.Vector3(originScale, -originScale, originScale))
        .multiply(rotX);

      camera.projectionMatrix = m.multiply(l);
      renderer.resetState();
      renderer.render(scene, camera);
    },
  };

  if (!map.getLayer('mitu-scenery-3d')) {
    map.addLayer(customLayer);
  }
  map.on('moveend', () => rebuildProps(false));

  return {
    setStyle(styleId) {
      activeStyle = styleId;
      lastCenterKey = '';
      rebuildProps(true);
    },
  };
}
