/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 原創 Q 版 3D 小人＋小夥伴「獅仔」（Three.js，MIT 授權，js/vendor/three/）
  遊戲地圖（js/game.js）和做我的小人頁（js/avatar-maker.js）共用。

  外觀參數 look（存在 localStorage 的 mitu-profile.look，和 2D 小人 js/avatar.js 共用 skin/hair/shirt/hat）：
    skin 膚色、hair 髮色、shirt 衣服色、hat 偵探帽(true/false)、
    hairStyle 髮型（short 短髮／long 長髮／ponytail 馬尾／bun 包頭／curly 捲髮）、
    face 臉型（round 圓臉／oval 鵝蛋臉／long 長臉／square 方臉）、eye 眼睛大小（0.8～1.25）、glasses 眼鏡(true/false)
    eyeShape 眼型（round／narrow／sparkle 閃亮大眼／cat 貓眼／smile 笑眼／sleepy 瞇瞇眼）、eyeColor 眼睛顏色
    brows 眉毛（thin／normal／thick／straight／arched／angry／sad／short／dot，見 BROW_PRESET）
    mouth 嘴巴（smile／grin／small／flat／smirk／cat／tongue／o／pout／lips／sad）、lip 唇色、blush 腮紅、freckles 雀斑
    髮型見 HAIR_STYLES（2026-12-10 擴充到 17 種：大波浪、雙馬尾、麻花辮、雙丸子、爆炸頭、刺蝟頭、飛機頭、龐克頭、光頭…）
    beard 鬍子（none／mustache 八字鬍／goatee 山羊鬍／full 落腮鬍）、bangs 瀏海(true/false)
    顏色可以是任何 #RRGGBB（照片分析會直接用照片裡的顏色）
    照片量到的細節（沒有就用預設，手動調整時不會用到）：
      browColor 眉毛顏色、browTilt 眉毛傾斜（弧度，正＝眉尾往上）、browArch 眉峰（0～1）、browThick 眉毛粗細（0.6～1.8）
      hairVol 頭髮蓬度（0.9～1.45）、hairTop 頭頂高度（0～0.45）、hairLen 頭髮長度（下巴以下幾個臉高，0～2）、part 分線（left／right／center）

  用法：
    const stage = createAvatarStage(canvas, { look, companions: 2, camera: 'map' | 'studio' });
    stage.setWalking(true); stage.setHeading(角度); stage.setPitch(地圖傾斜角度); stage.setLook(look);
    stage.gather()：獅仔全部跑回小人身後集合（回傳 Promise，集合好才 resolve）
  獅仔（opts.roam＝true 時，遊戲地圖用）：小人站著時牠們在附近到處跑、翻滾、跳、轉圈、追球踢球；
    小人走路或按「派獅仔」時跑回小人身後排好。roam 時畫布要大一點（css .gm-me3d.is-roam），鏡頭視角同比例放大，小人大小不變。
*/
import * as THREE from './vendor/three/three.module.js';

export const DEFAULT_LOOK = {
  skin: '#F2C9A0', hair: '#4A2E18', shirt: '#3E6B4F', hat: true,
  hairStyle: 'short', face: 'round', eye: 1, glasses: false,
  eyeShape: 'round', brows: 'normal', mouth: 'smile', beard: 'none', bangs: false,
  lip: '#5A2E22', eyeColor: '#23302A', blush: true, freckles: false,
};
export const HAIR_STYLES = [['short', '短髮'], ['buzz', '平頭'], ['side', '旁分'], ['bob', '妹妹頭'], ['long', '長髮'], ['wavy', '大波浪'], ['ponytail', '馬尾'], ['twintails', '雙馬尾'], ['braid', '麻花辮'], ['bun', '包頭'], ['sidebuns', '雙丸子'], ['curly', '捲髮'], ['afro', '爆炸頭'], ['spiky', '刺蝟頭'], ['pompadour', '飛機頭'], ['mohawk', '龐克頭'], ['bald', '光頭']];
export const FACES = [['round', '圓臉'], ['oval', '鵝蛋臉'], ['long', '長臉'], ['square', '方臉']];
export const EYE_SHAPES = [['round', '圓眼'], ['narrow', '細長眼'], ['sparkle', '閃亮大眼'], ['cat', '貓眼'], ['smile', '笑眼'], ['sleepy', '瞇瞇眼']];
export const BROWS = [['thin', '細眉'], ['normal', '一般'], ['thick', '濃眉'], ['straight', '平眉'], ['arched', '柳葉眉'], ['angry', '劍眉'], ['sad', '八字眉'], ['short', '短眉'], ['dot', '麻呂眉']];
export const MOUTHS = [['smile', '微笑'], ['grin', '開心大笑'], ['small', '小嘴'], ['flat', '酷酷的'], ['smirk', '歪嘴笑'], ['cat', '貓咪嘴'], ['tongue', '吐舌頭'], ['o', '驚訝'], ['pout', '嘟嘴'], ['lips', '豐唇'], ['sad', '難過']];
// 眉毛樣式：粗細 h、傾斜 tilt（正＝眉尾往上）、眉峰 arch、長度 w（照片量到的 browThick／browTilt／browArch 優先）
const BROW_PRESET = {
  thin: { h: 0.6, tilt: 0.12, arch: 0.3, w: 1 }, normal: { h: 1, tilt: 0.12, arch: 0.3, w: 1 }, thick: { h: 1.55, tilt: 0.12, arch: 0.3, w: 1 },
  straight: { h: 1.1, tilt: 0, arch: 0, w: 1.08 }, arched: { h: 0.8, tilt: 0.16, arch: 1, w: 1.05 }, angry: { h: 1.3, tilt: 0.42, arch: 0.15, w: 1 },
  sad: { h: 1, tilt: -0.32, arch: 0.2, w: 1 }, short: { h: 1.1, tilt: 0.08, arch: 0.2, w: 0.62 }, dot: { h: 1.9, tilt: 0, arch: 0, w: 0.32 },
};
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

  // 眼睛（眼型＋眼睛顏色）
  const es = Math.max(0.8, Math.min(1.25, Number(look.eye) || 1));
  const shape = look.eyeShape || 'round';
  const narrow = shape === 'narrow' || shape === 'cat';
  const eyeMat = flat(look.eyeColor || '#23302A');
  const browMat = toon(look.browColor ? new THREE.Color(look.browColor) : new THREE.Color(look.hair).multiplyScalar(0.8));
  const bp = BROW_PRESET[look.brows] || BROW_PRESET.normal;
  const browH = (Number(look.browThick) || bp.h) * 0.019;
  const browTilt = Number.isFinite(look.browTilt) ? look.browTilt : bp.tilt;
  const browArch = Number.isFinite(look.browArch) ? look.browArch : bp.arch;
  for (const side of [-1, 1]) {
    const ex = side * 0.14, ey = -0.02;
    if (shape === 'smile') { // 笑眼：彎彎的 ∩
      const arc = mesh(new THREE.TorusGeometry(0.042 * es, 0.012, 6, 16, Math.PI), flat('#23302A'), ex, ey - 0.012, fz - 0.005);
      head.add(arc);
    } else if (shape === 'sleepy') { // 瞇瞇眼：一條線
      const ln = mesh(new THREE.CapsuleGeometry(0.008, 0.06 * es, 4, 8), flat('#23302A'), ex, ey, fz - 0.005);
      ln.rotation.z = Math.PI / 2 + side * 0.08;
      head.add(ln);
    } else {
      const big = shape === 'sparkle' ? 1.25 : 1;
      const eye = mesh(new THREE.SphereGeometry(0.055 * es * big, 16, 12), eyeMat, ex, ey, fz - 0.02);
      eye.scale.set(narrow ? 1.05 : 0.85, narrow ? 0.62 : 1.15, 0.5);
      if (shape === 'cat') eye.rotation.z = side * 0.35; // 貓眼：眼尾往上
      head.add(eye);
      if (!narrow) head.add(mesh(new THREE.SphereGeometry(0.018 * es * big, 8, 6), flat('#FFFFFF'), ex + 0.018, 0.02 * es * big, fz + 0.01));
      if (shape === 'sparkle') head.add(mesh(new THREE.SphereGeometry(0.01 * es, 8, 6), flat('#FFFFFF'), ex - 0.016, -0.04 * es, fz + 0.01));
      if (shape === 'cat') { // 眼線
        const liner = mesh(new THREE.CapsuleGeometry(0.006, 0.03, 4, 6), flat('#23302A'), ex + side * 0.065, ey + 0.02, fz - 0.01);
        liner.rotation.z = Math.PI / 2 - side * 0.5;
        head.add(liner);
      }
    }
    // 眉毛：圓角的一條，粗細、傾斜、眉峰、長度看樣式（或照片量的）
    const brow = new THREE.Group();
    brow.position.set(side * 0.14, 0.085 + (narrow ? -0.01 : 0) + (es - 1) * 0.05, fz - 0.025);
    brow.rotation.x = -0.25;
    brow.rotation.z = side * browTilt;
    const segs = 3, bw = 0.105 * bp.w;
    for (let k = 0; k < segs; k++) { // 三段接起來，中間（眉峰）高一點
      const t = (k - (segs - 1) / 2) / ((segs - 1) / 2); // -1..1
      const seg = mesh(new THREE.CapsuleGeometry(browH / 2, bw / segs, 4, 8), browMat, side * t * bw / 3, (1 - t * t) * browArch * 0.018, 0);
      seg.rotation.z = Math.PI / 2 - side * t * browArch * 0.35;
      seg.scale.z = 0.5;
      brow.add(seg);
    }
    head.add(brow);
    if (look.blush !== false) {
      const blush = mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: '#F0A8A0', transparent: true, opacity: 0.6 }), side * 0.22, -0.11, fz - 0.07);
      blush.lookAt(side * 0.6, -0.2, 2);
      head.add(blush);
    }
    if (look.freckles) { // 雀斑：臉頰上幾個小點
      const fm = flat(new THREE.Color(look.skin).multiplyScalar(0.62));
      [[0.17, -0.07], [0.2, -0.085], [0.23, -0.065], [0.19, -0.05]].forEach(([fx, fy]) => {
        const d = mesh(new THREE.CircleGeometry(0.008, 8), fm, side * fx, fy, fz - 0.05);
        d.lookAt(side * 0.5, -0.1, 2);
        head.add(d);
      });
    }
  }
  // 嘴巴（lip 唇色）
  const lip = flat(look.lip || '#5A2E22');
  const my = -0.12, mz = fz - 0.01;
  const arc = (r, t, x, y, rotZ) => { const m = mesh(new THREE.TorusGeometry(r, t, 6, 16, Math.PI), lip, x, y, mz); m.rotation.z = rotZ; head.add(m); return m; };
  const m = look.mouth;
  if (m === 'grin') {
    head.add(mesh(new THREE.CircleGeometry(0.055, 20, Math.PI, Math.PI), lip, 0, my + 0.005, fz - 0.005));
    head.add(mesh(new THREE.BoxGeometry(0.08, 0.016, 0.01), flat('#FFFFFF'), 0, my - 0.003, fz));
  } else if (m === 'flat') {
    head.add(mesh(new THREE.BoxGeometry(0.07, 0.012, 0.012), lip, 0, my - 0.015, fz - 0.015));
  } else if (m === 'smirk') { // 歪嘴笑：一邊翹起來
    const a = arc(0.04, 0.011, 0.02, my, Math.PI + 0.35);
    a.scale.x = 1.1;
  } else if (m === 'cat') { // ω
    arc(0.022, 0.009, -0.022, my, Math.PI);
    arc(0.022, 0.009, 0.022, my, Math.PI);
  } else if (m === 'tongue') {
    arc(0.045, 0.011, 0, my, Math.PI);
    const tg = mesh(new THREE.SphereGeometry(0.024, 12, 8), flat('#E8808A'), 0.008, my - 0.048, mz - 0.005);
    tg.scale.set(1, 1.2, 0.5);
    head.add(tg);
  } else if (m === 'o') { // 驚訝：小圓嘴
    head.add(mesh(new THREE.CircleGeometry(0.026, 16), flat('#5A2E22'), 0, my - 0.012, fz - 0.002));
    head.add(mesh(new THREE.TorusGeometry(0.027, 0.008, 6, 18), lip, 0, my - 0.012, fz - 0.002));
  } else if (m === 'pout') { // 嘟嘴
    const pu = mesh(new THREE.SphereGeometry(0.028, 14, 10), lip, 0, my - 0.01, fz - 0.01);
    pu.scale.set(1.1, 0.8, 0.8);
    head.add(pu);
  } else if (m === 'lips') { // 豐唇：上下兩片
    const up = mesh(new THREE.SphereGeometry(0.04, 16, 10), lip, 0, my - 0.003, fz - 0.02);
    up.scale.set(1.25, 0.38, 0.5);
    head.add(up);
    const lo = mesh(new THREE.SphereGeometry(0.04, 16, 10), lip, 0, my - 0.026, fz - 0.025);
    lo.scale.set(1.1, 0.48, 0.5);
    head.add(lo);
  } else if (m === 'sad') { // 難過：倒過來的弧
    arc(0.04, 0.011, 0, my - 0.03, 0);
  } else {
    arc(m === 'small' ? 0.028 : 0.045, 0.011, 0, my, Math.PI);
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

  // 頭髮（hairVol 蓬度、hairTop 頭頂高度、hairLen 長度、part 分線：照片量到的就照著做）
  const close = look.hairStyle === 'buzz'; // 平頭貼著頭皮，不加蓬度和頭頂
  const vol = close ? 1 : Math.max(0.9, Math.min(1.4, Number(look.hairVol) || 1));
  const crown = close ? 0 : Math.max(0, Math.min(0.45, Number(look.hairTop) || 0));
  const partX = look.part === 'left' ? -1 : look.part === 'right' ? 1 : look.hairStyle === 'side' ? 1 : 0;
  const hairCap = mesh(new THREE.SphereGeometry(0.445, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, 0, 0.02, -0.02);
  // 蓬度只往左右撐（不往下蓋住眼睛）；頭頂高度另外加一團在頭頂
  hairCap.scale.set(faceScale[0] * 1.02 * vol, faceScale[1] * 1.02, faceScale[2] * 1.02 * Math.min(1 + (vol - 1) * 0.5, 1.15));
  if (crown > 0.04) {
    const puff = mesh(new THREE.SphereGeometry(0.34, 24, 14), hair, 0, 0.2 + crown * 0.25, -0.04);
    puff.scale.set(faceScale[0] * vol, 0.45 + crown, faceScale[2] * 0.95);
    head.add(puff);
  }
  hairCap.rotation.x = -0.28; // 前面瀏海低一點
  const noCap = look.hairStyle === 'bald' || look.hairStyle === 'mohawk';
  if (!noCap) head.add(hairCap);
  if (look.bangs && !noCap) { // 瀏海：額頭前一排（有分線就往那邊偏一點）
    const fringe = mesh(new THREE.SphereGeometry(0.45, 32, 8, Math.PI / 2 - 0.85 - partX * 0.25, 1.7, Math.PI * 0.2, Math.PI * 0.16), hair, 0, 0.02, 0.005);
    fringe.scale.set(faceScale[0] * 1.02, faceScale[1] * 1.02, faceScale[2] * 1.04);
    head.add(fringe);
  }
  if (look.hairStyle === 'buzz') {
    hairCap.scale.multiplyScalar(0.975);
    hairCap.rotation.x = 0.12; // 髮際線往後，露出額頭和眉毛
  } else if (look.hairStyle === 'side') {
    const sx = partX || 1;
    const swoop = mesh(new THREE.SphereGeometry(0.2, 18, 12), hair, sx * 0.16, 0.3 + crown * 0.15, 0.2);
    swoop.scale.set(1.3 * vol, 0.55 + crown * 0.5, 0.9);
    swoop.rotation.z = -sx * 0.3;
    head.add(swoop);
  } else if (look.hairStyle === 'bob') { // 妹妹頭：兩側和後面到下巴
    const bob = mesh(new THREE.SphereGeometry(0.465, 32, 16, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.68), hair);
    bob.scale.set(faceScale[0] * 1.03 * vol, faceScale[1] * 1.03, faceScale[2] * 1.03 * Math.min(vol, 1.2));
    head.add(bob);
  } else if (look.hairStyle === 'long') {
    // 長度跟著 hairLen：越長，後面那片越往下
    const len = Math.max(0.2, Math.min(2, Number(look.hairLen) || 0.6));
    const backLen = 0.18 + len * 0.3;
    const back = mesh(new THREE.CapsuleGeometry(0.36, backLen, 6, 16), hair, 0, -0.05 - backLen / 2, -0.13);
    back.scale.set(faceScale[0] * 1.05 * vol, 1, 0.55);
    head.add(back);
    // 兩側垂到肩膀的頭髮（框住臉）
    for (const sd of [-1, 1]) {
      const strand = mesh(new THREE.CapsuleGeometry(0.09, backLen * 0.85, 4, 10), hair, sd * 0.36 * faceScale[0] * vol, -0.08 - backLen * 0.4, 0.02);
      strand.scale.z = 0.7;
      head.add(strand);
    }
  } else if (look.hairStyle === 'ponytail') {
    head.add(mesh(new THREE.SphereGeometry(0.06, 10, 8), toon('#D9A04A'), 0, 0.12, -0.42));
    const tail = mesh(new THREE.CapsuleGeometry(0.1, 0.26, 6, 12), hair, 0, -0.08, -0.5);
    tail.rotation.x = 0.5;
    head.add(tail);
  } else if (look.hairStyle === 'bun') {
    head.add(mesh(new THREE.SphereGeometry(0.17, 18, 14), hair, 0, 0.42, -0.12));
  } else if (look.hairStyle === 'wavy') { // 大波浪：長髮＋一顆顆捲
    const len = Math.max(0.4, Math.min(2, Number(look.hairLen) || 0.8));
    const backLen = 0.18 + len * 0.3;
    const back = mesh(new THREE.CapsuleGeometry(0.37, backLen, 6, 16), hair, 0, -0.05 - backLen / 2, -0.13);
    back.scale.set(faceScale[0] * 1.08 * vol, 1, 0.58);
    head.add(back);
    for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) {
      head.add(mesh(new THREE.SphereGeometry(0.1, 12, 10), hair, sd * (0.36 + (k % 2) * 0.05) * faceScale[0] * vol, -0.05 - k * backLen * 0.28, 0.0 - k * 0.02));
    }
  } else if (look.hairStyle === 'twintails') { // 雙馬尾：兩側綁起來垂下
    for (const sd of [-1, 1]) {
      head.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), toon('#BF4733'), sd * 0.4, 0.12, -0.12));
      const tail = mesh(new THREE.CapsuleGeometry(0.1, 0.34, 6, 12), hair, sd * 0.5, -0.12, -0.14);
      tail.rotation.z = sd * 0.25;
      head.add(tail);
    }
  } else if (look.hairStyle === 'braid') { // 麻花辮：後面一條一節一節往下
    for (let k = 0; k < 6; k++) {
      const b = mesh(new THREE.SphereGeometry(0.085 - k * 0.006, 12, 10), hair, (k % 2 ? 0.02 : -0.02), -0.05 - k * 0.11, -0.4 - k * 0.02);
      b.scale.set(1, 0.85, 0.9);
      head.add(b);
    }
    head.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), toon('#BF4733'), 0, -0.68, -0.5));
  } else if (look.hairStyle === 'sidebuns') { // 雙丸子
    for (const sd of [-1, 1]) head.add(mesh(new THREE.SphereGeometry(0.14, 16, 12), hair, sd * 0.28, 0.36, -0.05));
  } else if (look.hairStyle === 'afro') { // 爆炸頭：一大團蓬蓬的
    // 中心放在頭的後上方，臉要露出來
    const af = mesh(new THREE.SphereGeometry(0.56, 24, 18), hair, 0, 0.2, -0.2);
    af.scale.set(faceScale[0] * 1.08, 0.95, 0.78);
    head.add(af);
    for (let i = 0; i < 14; i++) { // 外圈蓬蓬的小球（只在上半圈和兩側）
      const a = -0.35 + (i / 13) * (Math.PI + 0.7);
      head.add(mesh(new THREE.SphereGeometry(0.15, 10, 8), hair, Math.cos(a) * 0.55, 0.2 + Math.sin(a) * 0.42, -0.2));
    }
  } else if (look.hairStyle === 'spiky') { // 刺蝟頭：頭頂一根根尖尖的
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      const r = i % 2 ? 0.18 : 0.26;
      const c = mesh(new THREE.ConeGeometry(0.09, 0.26, 8), hair, Math.cos(a) * r, 0.42, Math.sin(a) * r - 0.04);
      c.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      head.add(c);
    }
    head.add(mesh(new THREE.ConeGeometry(0.1, 0.3, 8), hair, 0, 0.52, -0.02));
  } else if (look.hairStyle === 'pompadour') { // 飛機頭：前面頭頂一大坨往前翹
    const pf = mesh(new THREE.SphereGeometry(0.3, 20, 14), hair, 0, 0.38, 0.12);
    pf.scale.set(faceScale[0] * 1.05, 0.62, 1.05);
    pf.rotation.x = -0.35;
    head.add(pf);
  } else if (look.hairStyle === 'mohawk') { // 龐克頭：兩側剃光、中間一排豎起來
    for (let k = 0; k < 6; k++) { // 從額頭上方往後腦一排（a：0＝頭頂，正＝前，負＝後）
      const a = 0.5 - k * 0.36;
      const c = mesh(new THREE.ConeGeometry(0.075, 0.24, 8), hair, 0, Math.cos(a) * 0.45, Math.sin(a) * 0.45 - 0.02);
      c.rotation.x = a;
      head.add(c);
    }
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
  g.userData = { head, tail };
  return g;
}

// 獅仔玩的小球（紅白相間）
function buildBall() {
  const g = new THREE.Group();
  const b = mesh(new THREE.SphereGeometry(0.09, 16, 12), toon('#BF4733'), 0, 0.09, 0);
  g.add(b);
  const band = mesh(new THREE.TorusGeometry(0.09, 0.018, 6, 20), toon('#FBF7EE'), 0, 0.09, 0);
  band.rotation.y = Math.PI / 2;
  g.add(band);
  g.userData = { spin: b, band };
  return g;
}

/* ---------- 舞台：一個 canvas 畫小人（＋獅仔） ---------- */
export function createAvatarStage(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  // iPhone 螢幕是 3 倍，畫 2 倍已經很清楚；再高只會吃 GPU、讓按鈕反應變慢
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#FFF8EA', '#9BAF9F', 1.6));
  const sun = new THREE.DirectionalLight('#FFFFFF', 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);

  // roam：畫布從 190px 放大到 320px，視角同比例放大，小人在畫面上大小不變，多出來的空間給獅仔跑
  const ROAM = !!opts.roam;
  const FOV = opts.camera === 'studio' ? 30 : ROAM ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(13)) * 320 / 190)) : 26;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  const world = new THREE.Group(); // 小人＋夥伴，跟著前進方向轉
  scene.add(world);

  // 腳下影子
  const shadow = mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: '#24342A', transparent: true, opacity: 0.18 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  scene.add(shadow);

  let avatar = null, buddies = [];
  let walking = false, heading = 0, mapBearing = 0, pitch = 50, spin = 0;
  let walkT = 0, last = performance.now(), raf = 0, lastDraw = 0, busyUntil = 0;
  const poke = () => { busyUntil = performance.now() + 600; }; // 有變動 → 接下來 0.6 秒畫滿格

  function setLook(look) {
    poke();
    if (avatar) world.remove(avatar);
    avatar = buildAvatar(look);
    world.add(avatar);
  }
  // 小人身後排隊的位置（走路、集合時）
  const slot = (i) => ({ x: (i % 2 ? 1 : -1) * (0.38 + Math.floor(i / 2) * 0.05), z: -0.55 - Math.floor(i / 2) * 0.45 });
  const ball = ROAM ? buildBall() : null;
  const ballV = { x: 0, z: 0 };
  if (ball) { ball.position.set(0.7, 0, 0.5); ball.visible = false; world.add(ball); }
  let gatherUntil = 0, gatherWait = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function setCompanions(n) {
    for (const b of buddies) world.remove(b);
    buddies = [];
    for (let i = 0; i < Math.min(n, 6); i++) {
      const b = buildBuddy(i);
      const p = slot(i);
      b.position.set(p.x, 0, p.z);
      b.scale.setScalar(0.85);
      // 每隻獅仔自己的狀態：mode follow 跟隨／wander 亂跑／act 做動作／ball 追球；next 什麼時候換下一件事
      b.userData.phase = i * 0.9;
      b.userData.ai = { mode: 'follow', tx: p.x, tz: p.z, act: '', t0: 0, next: 0 };
      world.add(b);
      buddies.push(b);
    }
  }
  // 選下一件事：去附近亂跑、翻滾、跳、轉圈、坐著搖尾巴、追球
  function nextThing(b, now) {
    const ai = b.userData.ai;
    const r = Math.random();
    if (ball && r < 0.3) { ai.mode = 'ball'; ai.next = now + 6000; return; }
    if (r < 0.65) {
      const a = rnd(0, Math.PI * 2), d = rnd(0.55, 1.45);
      ai.mode = 'wander'; ai.tx = Math.cos(a) * d; ai.tz = Math.sin(a) * d; ai.next = now + 5000;
      return;
    }
    ai.mode = 'act'; ai.act = ['roll', 'jump', 'spin', 'sit'][Math.floor(Math.random() * 4)]; ai.t0 = now;
    ai.next = now + (ai.act === 'sit' ? rnd(1500, 3000) : ai.act === 'roll' ? 900 : 1000);
  }
  // 朝目標跑過去（會跳著跑），到了回傳 true
  function runTo(b, tx, tz, speed, dt, now) {
    const dx = tx - b.position.x, dz = tz - b.position.z, d = Math.hypot(dx, dz);
    if (d < 0.04) return true;
    const step = Math.min(d, speed * dt);
    b.position.x += (dx / d) * step; b.position.z += (dz / d) * step;
    let want = Math.atan2(dx, dz), cur = b.rotation.y;
    let diff = Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
    b.rotation.y = cur + diff * Math.min(1, dt * 10);
    b.position.y = Math.abs(Math.sin(now / 90 + b.userData.phase)) * 0.08;
    return false;
  }
  function updateBuddies(now, dt) {
    const gathering = now < gatherUntil;
    const playing = ROAM && !walking && !gathering;
    if (ball) ball.visible = playing && buddies.length > 0;
    let allHome = true;
    buddies.forEach((b, i) => {
      const ai = b.userData.ai, u = b.userData;
      u.head.rotation.z = Math.sin(now / 700 + u.phase) * 0.12;
      if (u.tail) u.tail.position.x = Math.sin(now / 140 + u.phase) * 0.04;
      b.rotation.x = 0; b.rotation.z = 0;
      if (!playing) { // 走路／集合：跑回小人身後，到了面向前方
        const p = slot(i);
        if (!ROAM) { b.position.set(p.x, b.position.y, p.z); }
        const home = !ROAM || runTo(b, p.x, p.z, gathering ? 3.2 : 2.4, dt, now);
        if (home) {
          b.rotation.y += Math.atan2(Math.sin(-b.rotation.y), Math.cos(-b.rotation.y)) * Math.min(1, dt * 8);
          b.position.y = walking ? Math.abs(Math.sin(walkT * 1.3 + u.phase)) * 0.12 : Math.abs(Math.sin(now / 500 + u.phase)) * 0.03;
        } else allHome = false;
        ai.mode = 'follow'; ai.next = now + rnd(300, 1500);
        return;
      }
      if (now > ai.next && ai.mode !== 'wander') nextThing(b, now);
      if (ai.mode === 'follow') { b.position.y = Math.abs(Math.sin(now / 500 + u.phase)) * 0.03; return; }
      if (ai.mode === 'wander') { if (runTo(b, ai.tx, ai.tz, 1.6, dt, now) || now > ai.next) { ai.mode = 'act'; ai.act = 'sit'; ai.t0 = now; ai.next = now + rnd(600, 2000); } return; }
      if (ai.mode === 'ball') {
        const bx = ball.position.x, bz = ball.position.z;
        if (runTo(b, bx - Math.sin(b.rotation.y) * 0.12, bz - Math.cos(b.rotation.y) * 0.12, 2.2, dt, now) || Math.hypot(bx - b.position.x, bz - b.position.z) < 0.2) {
          // 踢球：往隨機方向踢出去（大致往前），然後換別的事
          const a = b.rotation.y + rnd(-0.9, 0.9), f = rnd(1.4, 2.4);
          ballV.x = Math.sin(a) * f; ballV.z = Math.cos(a) * f;
          ai.mode = 'act'; ai.act = 'jump'; ai.t0 = now; ai.next = now + 700;
        }
        return;
      }
      // 動作
      const k = Math.min(1, (now - ai.t0) / (ai.next - ai.t0));
      if (ai.act === 'roll') { b.rotation.x = k * Math.PI * 2; b.position.y = Math.sin(k * Math.PI) * 0.12; b.position.x += Math.sin(b.rotation.y) * dt * 0.6; b.position.z += Math.cos(b.rotation.y) * dt * 0.6; }
      else if (ai.act === 'jump') b.position.y = Math.sin(k * Math.PI) * 0.35;
      else if (ai.act === 'spin') { b.rotation.y += dt * 9; b.position.y = Math.sin(k * Math.PI) * 0.1; }
      else { b.position.y = 0; u.head.rotation.z = Math.sin(now / 200) * 0.2; } // 坐著東張西望、搖尾巴
    });
    // 球：滾動、摩擦力慢下來、不跑出範圍
    if (ball && ball.visible) {
      ball.position.x += ballV.x * dt; ball.position.z += ballV.z * dt;
      const sp = Math.hypot(ballV.x, ballV.z);
      ball.userData.spin.rotation.x += ballV.z * dt / 0.09; ball.userData.spin.rotation.z -= ballV.x * dt / 0.09;
      ball.userData.band.rotation.copy(ball.userData.spin.rotation);
      const f = Math.max(0, 1 - dt * 1.6); ballV.x *= f; ballV.z *= f;
      const r = Math.hypot(ball.position.x, ball.position.z);
      if (r > 1.5) { ball.position.x *= 1.5 / r; ball.position.z *= 1.5 / r; ballV.x *= -0.6; ballV.z *= -0.6; }
      if (r < 0.35 && sp < 0.05) { ball.position.x += 0.4; } // 不要停在小人腳下
    }
    if (gatherWait && allHome && buddies.length) { const w = gatherWait; gatherWait = null; w(); }
    if (gatherWait && !buddies.length) { const w = gatherWait; gatherWait = null; w(); }
  }
  // 集合：所有獅仔跑回小人身後（最多等 2.5 秒）
  function gather() {
    poke(); busyUntil = performance.now() + 2600;
    gatherUntil = performance.now() + 2600;
    if (!ROAM || !buddies.length) return Promise.resolve();
    return new Promise((r) => { gatherWait = r; setTimeout(() => { if (gatherWait === r) { gatherWait = null; r(); } }, 2500); });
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
    raf = requestAnimationFrame(frame);
    // 站著不動時只要每秒 15 張（呼吸的小動作看不出差別），把手機的運算留給點擊和地圖
    // 獅仔在旁邊玩的時候每秒 30 張
    const minGap = ROAM && buddies.length ? 33 : 66;
    if (!walking && now > busyUntil && now - lastDraw < minGap) return;
    if (!canvas.clientWidth) return; // 看不到（被隱藏）就不畫
    lastDraw = now;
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
    updateBuddies(now, dt);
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
  }

  resize();
  setLook(opts.look);
  setCompanions(opts.companions || 0);
  raf = requestAnimationFrame(frame);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);

  return {
    setLook,
    setCompanions,
    gather,
    setWalking: (v) => { walking = !!v; },
    setHeading: (deg) => { if (deg !== heading) poke(); heading = deg; },
    setMapBearing: (deg) => { if (deg !== mapBearing) poke(); mapBearing = deg; },
    setPitch: (deg) => { if (deg !== pitch) poke(); pitch = deg; },
    setSpin: (rad) => { poke(); spin = rad; },
    getSpin: () => spin,
    destroy: () => { cancelAnimationFrame(raf); renderer.dispose(); },
  };
}
