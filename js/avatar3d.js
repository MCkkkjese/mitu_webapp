/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 原創 Q 版 3D 小人＋小夥伴「獅仔」（Three.js，MIT 授權，js/vendor/three/）
  遊戲地圖（js/game.js）和做我的小人頁（js/avatar-maker.js）共用。

  外觀參數 look（存在 localStorage 的 mitu-profile.look，和 2D 小人 js/avatar.js 共用 skin/hair/shirt/hat）：
    skin 膚色、hair 髮色、shirt 衣服色、hat 偵探帽(true/false)、
    hairStyle 髮型（short 短髮／long 長髮／ponytail 馬尾／bun 包頭／curly 捲髮）、
    face 臉型（round 圓臉／oval 鵝蛋臉／long 長臉／square 方臉）、eye 眼睛大小（0.8～1.25）、glasses 眼鏡(true/false)
    eyeShape 眼型（round 圓眼／narrow 細長眼）、brows 眉毛（thin／normal／thick）、mouth 嘴巴（smile／grin／small／flat）
    beard 鬍子（none／mustache 八字鬍／goatee 山羊鬍／full 落腮鬍）、bangs 瀏海(true/false)
    顏色可以是任何 #RRGGBB（照片分析會直接用照片裡的顏色）

  用法：
    const stage = createAvatarStage(canvas, { look, companions: 2, camera: 'map' | 'studio' });
    stage.setWalking(true); stage.setHeading(角度); stage.setPitch(地圖傾斜角度); stage.setLook(look);
*/
import * as THREE from './vendor/three/three.module.js';

export const DEFAULT_LOOK = {
  skin: '#F2C9A0', hair: '#4A2E18', shirt: '#3E6B4F', hat: true,
  hairStyle: 'short', face: 'round', eye: 1, glasses: false,
  eyeShape: 'round', brows: 'normal', mouth: 'smile', beard: 'none', bangs: false,
};
export const HAIR_STYLES = [['short', '短髮'], ['buzz', '平頭'], ['side', '旁分'], ['bob', '妹妹頭'], ['long', '長髮'], ['ponytail', '馬尾'], ['bun', '包頭'], ['curly', '捲髮']];
export const FACES = [['round', '圓臉'], ['oval', '鵝蛋臉'], ['long', '長臉'], ['square', '方臉']];
export const EYE_SHAPES = [['round', '圓眼'], ['narrow', '細長眼']];
export const BROWS = [['thin', '細眉'], ['normal', '一般'], ['thick', '濃眉']];
export const MOUTHS = [['smile', '微笑'], ['grin', '開心大笑'], ['small', '小嘴'], ['flat', '酷酷的']];
export const BEARDS = [['none', '沒有'], ['mustache', '八字鬍'], ['goatee', '山羊鬍'], ['full', '落腮鬍']];

/* ---------- 卡通質感：三階明暗 ---------- */
let toonRamp = null;
function ramp() {
  if (toonRamp) return toonRamp;
  const data = new Uint8Array([165, 165, 165, 255, 215, 215, 215, 255, 255, 255, 255, 255]); // 暗部不要太暗，膚色才不會看起來變深
  toonRamp = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter;
  toonRamp.needsUpdate = true;
  return toonRamp;
}
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: ramp() });
const flat = (color) => new THREE.MeshBasicMaterial({ color });

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/* ---------- 小人 ---------- */
// 座標：腳底在 y=0，面向 +z；總高約 1.7
export function buildAvatar(lookIn) {
  const look = Object.assign({}, DEFAULT_LOOK, lookIn || {});
  const root = new THREE.Group();
  const skin = toon(look.skin), hair = toon(look.hair), shirt = toon(look.shirt);
  const pants = toon('#3A3F3B'), shoe = toon('#24342A');

  // 身體（衣服）
  const body = new THREE.Group();
  body.position.y = 0.42;
  root.add(body);
  const torso = mesh(new THREE.CapsuleGeometry(0.22, 0.22, 6, 16), shirt, 0, 0.17, 0);
  torso.scale.set(1, 1, 0.82);
  body.add(torso);

  // 腳（擺動用的關節在髖部）
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, 0.02, 0);
    hip.add(mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.3, 12), pants, 0, -0.17, 0));
    const foot = mesh(new THREE.SphereGeometry(0.09, 14, 10), shoe, 0, -0.33, 0.03);
    foot.scale.set(1, 0.6, 1.35);
    hip.add(foot);
    body.add(hip);
    legs.push(hip);
  }
  // 手（關節在肩膀）
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.25, 0.3, 0);
    shoulder.rotation.z = side * 0.18;
    shoulder.add(mesh(new THREE.CapsuleGeometry(0.06, 0.18, 4, 10), shirt, 0, -0.13, 0));
    shoulder.add(mesh(new THREE.SphereGeometry(0.065, 12, 10), skin, 0, -0.29, 0));
    body.add(shoulder);
    arms.push(shoulder);
  }

  // 頭（Q 版大頭）
  const head = new THREE.Group();
  head.position.y = 0.95;
  root.add(head);
  const faceScale = { round: [1, 0.97, 0.98], oval: [0.93, 1.04, 0.95], long: [0.88, 1.1, 0.92], square: [1.02, 0.98, 0.96] }[look.face] || [1, 1, 1];
  const skull = mesh(new THREE.SphereGeometry(0.42, 32, 24), skin);
  skull.scale.set(...faceScale);
  head.add(skull);
  const fz = 0.4 * faceScale[2];
  if (look.face === 'square') { // 方臉：下巴兩側寬一點
    const jaw = mesh(new THREE.SphereGeometry(0.3, 24, 16), skin, 0, -0.16, 0.03);
    jaw.scale.set(1.3, 0.72, 1.12);
    head.add(jaw);
  }
  // 鼻子
  const nose = mesh(new THREE.SphereGeometry(0.032, 12, 10), skin, 0, -0.065, fz + 0.005);
  nose.scale.set(1, 0.85, 0.9);
  head.add(nose);

  // 眼睛（黑眼珠＋白色反光）
  const es = Math.max(0.8, Math.min(1.25, Number(look.eye) || 1));
  const narrow = look.eyeShape === 'narrow';
  const browMat = toon(new THREE.Color(look.hair).multiplyScalar(0.8));
  const browH = { thin: 0.011, normal: 0.019, thick: 0.03 }[look.brows] || 0.019;
  for (const side of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.055 * es, 16, 12), flat('#23302A'), side * 0.14, -0.02, fz - 0.02);
    eye.scale.set(narrow ? 1.05 : 0.85, narrow ? 0.62 : 1.15, 0.5);
    head.add(eye);
    if (!narrow) head.add(mesh(new THREE.SphereGeometry(0.018 * es, 8, 6), flat('#FFFFFF'), side * 0.14 + 0.018, 0.02 * es, fz + 0.01));
    // 眉毛
    const brow = mesh(new THREE.BoxGeometry(0.1, browH, 0.02), browMat, side * 0.14, 0.085 + (narrow ? -0.01 : 0) + (es - 1) * 0.05, fz - 0.025);
    brow.rotation.z = side * -0.12;
    brow.rotation.x = -0.25;
    head.add(brow);
    const blush = mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: '#F0A8A0', transparent: true, opacity: 0.6 }), side * 0.22, -0.11, fz - 0.07);
    blush.lookAt(side * 0.6, -0.2, 2);
    head.add(blush);
  }
  // 嘴巴
  const lip = flat('#5A2E22');
  if (look.mouth === 'grin') {
    const open = mesh(new THREE.CircleGeometry(0.055, 20, Math.PI, Math.PI), lip, 0, -0.115, fz - 0.005);
    head.add(open);
    head.add(mesh(new THREE.BoxGeometry(0.08, 0.016, 0.01), flat('#FFFFFF'), 0, -0.123, fz - 0.0));
  } else if (look.mouth === 'flat') {
    head.add(mesh(new THREE.BoxGeometry(0.07, 0.012, 0.012), lip, 0, -0.135, fz - 0.015));
  } else {
    const r = look.mouth === 'small' ? 0.028 : 0.045;
    const smile = mesh(new THREE.TorusGeometry(r, 0.011, 6, 16, Math.PI), lip, 0, -0.12, fz - 0.01);
    smile.rotation.z = Math.PI;
    head.add(smile);
  }
  // 鬍子
  const beardMat = toon(new THREE.Color(look.hair).multiplyScalar(0.85));
  if (look.beard === 'mustache' || look.beard === 'full') {
    for (const side of [-1, 1]) {
      const m = mesh(new THREE.CapsuleGeometry(0.018, 0.05, 4, 8), beardMat, side * 0.038, -0.092, fz + 0.0);
      m.rotation.z = Math.PI / 2 + side * 0.35;
      head.add(m);
    }
  }
  if (look.beard === 'goatee') {
    // 山羊鬍：下巴下面一個往下的小尖角（圓的會看起來像張開的嘴）
    const g = mesh(new THREE.ConeGeometry(0.055, 0.1, 14), toon(new THREE.Color(look.hair).lerp(new THREE.Color(look.skin), 0.25)), 0, -0.36, fz - 0.16);
    g.rotation.x = Math.PI + 0.35;
    head.add(g);
  }
  if (look.beard === 'full') { // 下半臉一圈
    const shell = mesh(new THREE.SphereGeometry(0.43, 32, 16, Math.PI / 2 - 1.3, 2.6, Math.PI * 0.66, Math.PI * 0.3), beardMat);
    shell.scale.set(faceScale[0] * 1.02, faceScale[1], faceScale[2] * 1.02);
    head.add(shell);
  }

  // 頭髮
  const hairCap = mesh(new THREE.SphereGeometry(0.445, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.02, -0.02);
  hairCap.scale.set(faceScale[0] * 1.02, faceScale[1] * 1.02, faceScale[2] * 1.02);
  hairCap.rotation.x = -0.28; // 前面瀏海低一點
  head.add(hairCap);
  if (look.bangs) { // 瀏海：額頭前一排
    const fringe = mesh(new THREE.SphereGeometry(0.45, 32, 8, Math.PI / 2 - 0.85, 1.7, Math.PI * 0.2, Math.PI * 0.16), hair, 0, 0.02, 0.005);
    fringe.scale.set(faceScale[0] * 1.02, faceScale[1] * 1.02, faceScale[2] * 1.04);
    head.add(fringe);
  }
  if (look.hairStyle === 'buzz') {
    hairCap.scale.multiplyScalar(0.975);
    hairCap.rotation.x = -0.05;
  } else if (look.hairStyle === 'side') {
    const swoop = mesh(new THREE.SphereGeometry(0.2, 18, 12), hair, 0.16, 0.3, 0.2);
    swoop.scale.set(1.3, 0.55, 0.9);
    swoop.rotation.z = -0.3;
    head.add(swoop);
  } else if (look.hairStyle === 'bob') { // 妹妹頭：兩側和後面到下巴
    const bob = mesh(new THREE.SphereGeometry(0.465, 32, 16, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.68), hair);
    bob.scale.set(faceScale[0] * 1.03, faceScale[1] * 1.03, faceScale[2] * 1.03);
    head.add(bob);
  } else if (look.hairStyle === 'long') {
    const back = mesh(new THREE.CapsuleGeometry(0.36, 0.32, 6, 16), hair, 0, -0.22, -0.13);
    back.scale.set(faceScale[0] * 1.05, 1, 0.55);
    head.add(back);
  } else if (look.hairStyle === 'ponytail') {
    head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), toon('#D9A04A'), 0, 0.12, -0.42));
    const tail = mesh(new THREE.CapsuleGeometry(0.1, 0.26, 6, 12), hair, 0, -0.08, -0.5);
    tail.rotation.x = 0.5;
    head.add(tail);
  } else if (look.hairStyle === 'bun') {
    head.add(mesh(new THREE.SphereGeometry(0.17, 18, 14), hair, 0, 0.42, -0.12));
  } else if (look.hairStyle === 'curly') {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      head.add(mesh(new THREE.SphereGeometry(0.11, 12, 10), hair, Math.cos(a) * 0.33 * faceScale[0], 0.2 + Math.sin(i * 1.7) * 0.05, Math.sin(a) * 0.3 - 0.04));
    }
    head.add(mesh(new THREE.SphereGeometry(0.2, 16, 12), hair, 0, 0.36, -0.04));
  }

  // 眼鏡
  if (look.glasses) {
    const frame = flat('#2B2B2B');
    for (const side of [-1, 1]) {
      const ring = mesh(new THREE.TorusGeometry(0.085, 0.013, 8, 24), frame, side * 0.14, -0.02, fz + 0.03);
      head.add(ring);
    }
    head.add(mesh(new THREE.BoxGeometry(0.1, 0.018, 0.018), frame, 0, 0, fz + 0.04));
  }

  // 偵探帽
  if (look.hat) {
    const brown = toon('#7A4E2D');
    const hat = new THREE.Group();
    hat.position.set(0, 0.3 * faceScale[1], -0.02);
    hat.rotation.x = -0.12;
    hat.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 32), brown));
    hat.add(mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.24, 32), brown, 0, 0.13, 0));
    hat.add(mesh(new THREE.CylinderGeometry(0.365, 0.365, 0.06, 32), toon('#4A2E18'), 0, 0.04, 0));
    head.add(hat);
  }

  root.userData = { legs, arms, head, body };
  return root;
}

/* ---------- 小夥伴：獅仔（參考台灣劍獅、風獅爺的原創造型） ---------- */
const BUDDY_COLORS = ['#D9A04A', '#3E6B4F', '#B07A45', '#8CC08A', '#7A5437', '#C9B48A'];
export function buildBuddy(i = 0) {
  const g = new THREE.Group();
  const mane = toon(BUDDY_COLORS[i % BUDDY_COLORS.length]);
  const stone = toon('#E9E2D2');
  const bodyM = mesh(new THREE.SphereGeometry(0.2, 18, 14), stone, 0, 0.2, -0.05);
  bodyM.scale.set(1, 0.9, 1.15);
  g.add(bodyM);
  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.06);
  g.add(head);
  // 一圈捲捲的鬃毛
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    head.add(mesh(new THREE.SphereGeometry(0.075, 10, 8), mane, Math.cos(a) * 0.17, Math.sin(a) * 0.17, -0.04));
  }
  head.add(mesh(new THREE.SphereGeometry(0.16, 18, 14), stone));
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.028, 10, 8), flat('#23302A'), s * 0.06, 0.03, 0.14));
    head.add(mesh(new THREE.SphereGeometry(0.03, 8, 6), stone, s * 0.1, 0.2, 0));
  }
  const nose = mesh(new THREE.SphereGeometry(0.035, 10, 8), toon('#B5643C'), 0, -0.02, 0.16);
  nose.scale.set(1.3, 0.8, 0.8);
  head.add(nose);
  // 額頭上的小金點（呼應 Logo）
  head.add(mesh(new THREE.SphereGeometry(0.025, 8, 6), flat('#D9A04A'), 0, 0.1, 0.15));
  for (const s of [-1, 1]) for (const zz of [0.08, -0.16]) g.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), stone, s * 0.11, 0.05, zz));
  const tail = mesh(new THREE.SphereGeometry(0.07, 10, 8), mane, 0, 0.28, -0.29);
  g.add(tail);
  g.userData = { head };
  return g;
}

/* ---------- 舞台：一個 canvas 畫小人（＋獅仔） ---------- */
export function createAvatarStage(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#FFF8EA', '#9BAF9F', 1.6));
  const sun = new THREE.DirectionalLight('#FFFFFF', 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(opts.camera === 'studio' ? 30 : 26, 1, 0.1, 50);
  const world = new THREE.Group(); // 小人＋夥伴，跟著前進方向轉
  scene.add(world);

  // 腳下影子
  const shadow = mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: '#24342A', transparent: true, opacity: 0.18 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);

  let avatar = null, buddies = [];
  let walking = false, heading = 0, mapBearing = 0, pitch = 50, spin = 0;
  let walkT = 0, last = performance.now(), raf = 0;

  function setLook(look) {
    if (avatar) world.remove(avatar);
    avatar = buildAvatar(look);
    world.add(avatar);
  }
  function setCompanions(n) {
    for (const b of buddies) world.remove(b);
    buddies = [];
    for (let i = 0; i < Math.min(n, 6); i++) {
      const b = buildBuddy(i);
      // 排在小人後面兩排
      b.position.set((i % 2 ? 1 : -1) * (0.38 + Math.floor(i / 2) * 0.05), 0, -0.55 - Math.floor(i / 2) * 0.45);
      b.scale.setScalar(0.85);
      b.userData.phase = i * 0.9;
      world.add(b);
      buddies.push(b);
    }
  }
  function resize() {
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function placeCamera() {
    if (opts.camera === 'studio') {
      camera.position.set(0, 1.1, 4.3);
      camera.lookAt(0, 0.86, 0);
      return;
    }
    // 跟地圖傾斜角度一致：pitch 0 = 從正上方看，60 = 斜斜看
    const tilt = THREE.MathUtils.degToRad(Math.max(25, Math.min(70, pitch)));
    const dist = 7.5;
    camera.position.set(0, 0.6 + Math.cos(tilt) * dist, Math.sin(tilt) * dist);
    camera.lookAt(0, 0.55, 0);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (avatar) {
      const u = avatar.userData;
      walkT += dt * (walking ? 9 : 0);
      const swing = walking ? Math.sin(walkT) * 0.6 : 0;
      u.legs[0].rotation.x = swing; u.legs[1].rotation.x = -swing;
      u.arms[0].rotation.x = -swing * 0.8; u.arms[1].rotation.x = swing * 0.8;
      const bob = walking ? Math.abs(Math.sin(walkT)) * 0.05 : Math.sin(now / 600) * 0.012;
      u.body.position.y = 0.42 + bob;
      u.head.position.y = 0.95 + bob;
      u.head.rotation.z = walking ? Math.sin(walkT) * 0.05 : 0;
    }
    buddies.forEach((b) => {
      const p = walkT * 1.3 + b.userData.phase;
      b.position.y = walking ? Math.abs(Math.sin(p)) * 0.12 : Math.abs(Math.sin(now / 500 + b.userData.phase)) * 0.03;
      b.userData.head.rotation.z = Math.sin(now / 700 + b.userData.phase) * 0.12;
    });
    // 面向：螢幕上的前進方向 = 地理方位 − 地圖旋轉
    if (opts.camera === 'studio') world.rotation.y = spin;
    else {
      const target = Math.PI - THREE.MathUtils.degToRad(heading - mapBearing);
      let d = target - world.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      world.rotation.y += d * Math.min(1, dt * 8);
    }
    placeCamera();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }

  resize();
  setLook(opts.look);
  setCompanions(opts.companions || 0);
  raf = requestAnimationFrame(frame);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);

  return {
    setLook,
    setCompanions,
    setWalking: (v) => { walking = !!v; },
    setHeading: (deg) => { heading = deg; },
    setMapBearing: (deg) => { mapBearing = deg; },
    setPitch: (deg) => { pitch = deg; },
    setSpin: (rad) => { spin = rad; },
    getSpin: () => spin,
    destroy: () => { cancelAnimationFrame(raf); renderer.dispose(); },
  };
}
