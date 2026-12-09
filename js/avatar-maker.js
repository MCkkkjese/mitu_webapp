/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 做我的小人（avatar.html）
  - 3D 預覽：js/avatar3d.js（Three.js）
  - 用照片做：Google MediaPipe Face Landmarker（Apache-2.0，js/vendor/mediapipe/），第一次選照片才載入（約 19 MB，之後快取）
    從 478 個臉部特徵點＋表情分數推算：臉型、眼睛大小與眼型、眉毛粗細、嘴型、鬍子、
    膚色（多點中位數＋曝光修正，直接用照片的顏色，不再對到 5 個固定色票）、髮色（排除皮膚和背景色）、
    髮型（耳下／下巴／肩膀是不是頭髮色、頭頂高度、左右對稱）、瀏海。照片只在手機上分析，不上傳、不保存。
    2026-12-09 以前的版本：色票吸附＋陰影太深，導致大家都變深膚色、看起來都一樣。
*/
import { createAvatarStage, DEFAULT_LOOK, HAIR_STYLES, FACES, EYE_SHAPES, BROWS, MOUTHS, BEARDS } from './avatar3d.js';

const $ = (id) => document.getElementById(id);
const PROFILE_KEY = 'mitu-profile';
// 色票和設定頁（js/settings.js）相同，2D 小人也看得懂
const PALETTE = {
  skin: [['#FBE5D0', '粉白'], ['#F7DCC0', '白皙'], ['#F2C9A0', '自然'], ['#E8B88E', '小麥'], ['#D9A276', '蜜色'], ['#C98E64', '古銅'], ['#8F5E3E', '深棕']],
  hair: [['#1E1E22', '黑'], ['#4A2E18', '深棕'], ['#7A4E2D', '栗色'], ['#B07A45', '淺棕'], ['#D8B878', '金色'], ['#8A8A86', '銀灰'], ['#E4E2DC', '白髮']],
  shirt: [['#3E6B4F', '墨綠'], ['#D9A04A', '金黃'], ['#7A4E2D', '咖啡'], ['#8CC08A', '草綠'], ['#4F7FA8', '湖水藍'], ['#B5643C', '磚紅']],
};

function loadProfile() {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null') || { name: '偵探' }; } catch (e) { return { name: '偵探' }; }
}
const profile = loadProfile();
const look = Object.assign({}, DEFAULT_LOOK, profile.look || {});

// 從遊戲進來就回遊戲
const from = new URLSearchParams(location.search).get('from');
if (from === 'profile') $('amBack').href = 'profile.html';
else if (from === 'game') $('amBack').href = 'game.html?resume=1' + (sessionStorage.getItem('mitu-game-mode') === 'free' ? '&mode=free' : '');

let toastTimer;
function toast(msg) {
  const t = $('amToast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2600);
}

/* ========== 3D 預覽 ========== */
const stage = createAvatarStage($('amCanvas'), { look, camera: 'studio' });
stage.setSpin(-0.35);
let drag = null;
$('amCanvas').addEventListener('pointerdown', (e) => { drag = { x: e.clientX, s: stage.getSpin() }; $('amCanvas').setPointerCapture(e.pointerId); });
$('amCanvas').addEventListener('pointermove', (e) => { if (drag) stage.setSpin(drag.s + (e.clientX - drag.x) * 0.012); });
$('amCanvas').addEventListener('pointerup', () => (drag = null));
$('amCanvas').addEventListener('pointercancel', () => (drag = null));
const refresh = () => { stage.setLook(look); renderControls(); };

/* ========== 手動微調 ========== */
function renderControls() {
  document.querySelectorAll('.st-swatches[data-part]').forEach((box) => {
    const part = box.dataset.part;
    const list = PALETTE[part].slice();
    // 照片取到的顏色不在色票裡：放在第一個，標「照片」
    if (!list.some(([c]) => c.toLowerCase() === String(look[part]).toLowerCase())) list.unshift([look[part], '照片取色']);
    box.innerHTML = list.map(([c, name]) =>
      `<button class="st-swatch${name === '照片取色' ? ' is-photo' : ''}" type="button" role="radio" aria-checked="${String(look[part]).toLowerCase() === c.toLowerCase()}" aria-label="${name}" data-v="${c}" style="background:${c}"></button>`).join('');
  });
  const chipSet = (part, list) => {
    document.querySelector(`.am-chips[data-part="${part}"]`).innerHTML = list.map(([v, name]) =>
      `<button class="am-chip" type="button" role="radio" aria-checked="${look[part] === v}" data-v="${v}">${name}</button>`).join('');
  };
  chipSet('face', FACES);
  chipSet('hairStyle', HAIR_STYLES);
  chipSet('eyeShape', EYE_SHAPES);
  chipSet('brows', BROWS);
  chipSet('mouth', MOUTHS);
  chipSet('beard', BEARDS);
  $('amEye').value = look.eye;
  $('amToggles').innerHTML = [['bangs', '瀏海'], ['glasses', '眼鏡'], ['hat', '偵探帽']].map(([k, name]) =>
    `<button class="am-chip" type="button" aria-pressed="${!!look[k]}" data-toggle="${k}">${name}</button>`).join('');
}
document.addEventListener('click', (e) => {
  const sw = e.target.closest('[data-part] [data-v]');
  if (sw) { look[sw.parentElement.dataset.part] = sw.dataset.v; refresh(); return; }
  const tg = e.target.closest('[data-toggle]');
  if (tg) { look[tg.dataset.toggle] = !look[tg.dataset.toggle]; refresh(); }
});
$('amEye').addEventListener('input', (e) => { look.eye = Number(e.target.value); stage.setLook(look); });
renderControls();

$('amSave').addEventListener('click', () => {
  const p = loadProfile();
  p.look = Object.assign({}, p.look || {}, look);
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (e) {}
  toast('已套用！遊戲地圖上的小人也換成這個樣子');
});

/* ========== 用照片做 ========== */
let landmarkerPromise = null;
function getLandmarker() {
  landmarkerPromise ||= (async () => {
    const { FilesetResolver, FaceLandmarker } = await import('./vendor/mediapipe/vision_bundle.mjs');
    const fileset = await FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe/wasm', import.meta.url).href);
    const make = (delegate) => FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: new URL('./vendor/mediapipe/face_landmarker.task', import.meta.url).href, delegate },
      runningMode: 'IMAGE', numFaces: 1, outputFaceBlendshapes: true,
    });
    try { return await make('GPU'); } catch (e) { return make('CPU'); }
  })();
  landmarkerPromise.catch(() => (landmarkerPromise = null));
  return landmarkerPromise;
}

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const colorDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb([h, s, l]) {
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
// 中位數比平均數不怕反光、陰影
const median = (list) => { list = list.filter(Boolean); if (!list.length) return null; return [0, 1, 2].map((k) => { const v = list.map((c) => c[k]).sort((x, y) => x - y); return v[v.length >> 1]; }); };

async function analyse(file) {
  const status = $('amStatus');
  const btn = document.querySelector('.am-photo-btn');
  status.classList.remove('is-error');
  btn.classList.add('is-busy');
  $('amFileLabel').textContent = '分析中…';
  status.textContent = '第一次使用要下載臉部辨識模型，請稍等一下…';
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(1, 720 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * s);
    cv.height = Math.round(img.naturalHeight * s);
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const W = cv.width, H = cv.height;
    const pix = ctx.getImageData(0, 0, W, H).data; // 先整張讀出來，之後取色都從這裡拿

    const lm = await getLandmarker();
    status.textContent = '分析臉部中…';
    const res = lm.detect(cv);
    const pts = res.faceLandmarks?.[0];
    if (!pts) throw new Error('noface');
    const blend = {};
    for (const c of res.faceBlendshapes?.[0]?.categories || []) blend[c.categoryName] = c.score;

    const P = (i) => [pts[i].x * W, pts[i].y * H];
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const faceW = dist(P(234), P(454)), faceH = dist(P(10), P(152));
    const R = Math.max(2, Math.round(faceW * 0.025));
    function sample(x, y, r = R) {
      x = Math.round(x); y = Math.round(y);
      if (x - r < 0 || y - r < 0 || x + r >= W || y + r >= H) return null;
      const list = [];
      for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) {
        const i = (yy * W + xx) * 4;
        list.push([pix[i], pix[i + 1], pix[i + 2]]);
      }
      return median(list);
    }
    const at = (i, dx = 0, dy = 0) => sample(P(i)[0] + dx * faceW, P(i)[1] + dy * faceH);

    // ---- 膚色：兩頰、額頭、鼻樑、下巴，多點取中位數，再修正照片曝光 ----
    let skinRGB = median([at(50), at(280), at(101), at(330), at(151), at(9), at(4), at(199), at(205), at(425)]);
    let skinHex = null;
    if (skinRGB) {
      const [h, sat, l] = rgbToHsl(skinRGB);
      // 室內光常讓照片偏暗偏黃：亮度拉回正常範圍、飽和度不要太高，色相限制在膚色範圍
      const hh = Math.min(0.11, Math.max(0.02, h > 0.5 ? 0.04 : h));
      const ll = Math.min(0.86, Math.max(0.36, 0.2 + l * 0.85));
      const ss = Math.min(0.6, Math.max(0.25, sat));
      skinHex = toHex(hslToRgb([hh, ss, ll]));
    }
    const skinL = skinRGB ? lum(skinRGB) : 150;

    // ---- 背景色（照片兩側上方），用來分辨頭髮和背景 ----
    const bg = median([sample(W * 0.05, H * 0.08, 4), sample(W * 0.95, H * 0.08, 4), sample(W * 0.04, H * 0.4, 4), sample(W * 0.96, H * 0.4, 4)]);
    const isHairish = (c) => c && colorDist(c, skinRGB || [0, 0, 0]) > 38 && (!bg || colorDist(c, bg) > 30);

    // ---- 髮色：額頭髮際線往上一圈取樣，排除像皮膚、像背景的點 ----
    const hairPts = [];
    for (const i of [10, 109, 338, 67, 297, 103, 332]) for (const up of [0.06, 0.12]) hairPts.push(at(i, 0, -up));
    for (const i of [234, 454]) hairPts.push(at(i, i === 234 ? -0.04 : 0.04, -0.15));
    const hairC = hairPts.filter(isHairish);
    const hairRGB = median(hairC);
    const bald = hairC.length < 3;

    // ---- 頭髮長度：耳朵下方、下巴兩側、肩膀上方是不是頭髮色 ----
    const like = (c) => c && hairRGB && colorDist(c, hairRGB) < 48;
    const sideHits = [at(172, -0.12, 0), at(397, 0.12, 0), at(172, -0.12, 0.15), at(397, 0.12, 0.15)].filter(like).length;
    const lowHits = [at(152, -0.55, 0.3), at(152, 0.55, 0.3), at(152, -0.5, 0.5), at(152, 0.5, 0.5)].filter(like).length;
    const earHits = [at(234, -0.06, 0.05), at(454, 0.06, 0.05)].filter(like).length;
    // ---- 瀏海：額頭上半部顏色比較像頭髮還是皮膚 ----
    const foreheadTop = [sample(...mid(P(10), P(151), 0.35)), sample(...mid(P(109), P(108), 0.5)), sample(...mid(P(338), P(337), 0.5))];
    const bangs = foreheadTop.filter((c) => like(c) && colorDist(c, skinRGB || [0, 0, 0]) > 40).length >= 2;
    // ---- 頭頂高度：頭頂上方很多頭髮 → 包頭／捲髮 ----
    const crown = [at(10, 0, -0.3), at(10, 0, -0.38)].filter(like).length;

    let hairStyle = 'short';
    if (bald) hairStyle = 'buzz';
    else if (lowHits >= 2) hairStyle = 'long';
    else if (sideHits >= 2) hairStyle = 'bob';
    else if (crown >= 2) hairStyle = 'bun';
    else if (earHits === 0 && hairC.length < 7) hairStyle = 'buzz';
    else if (!bangs && hairRGB) {
      // 左右額頭頭髮不對稱 → 旁分
      const l = at(67, 0, -0.04), r = at(297, 0, -0.04);
      if ((like(l) ? 1 : 0) !== (like(r) ? 1 : 0)) hairStyle = 'side';
    }

    // ---- 臉型 ----
    const ratio = faceH / faceW;
    const jawW = dist(P(172), P(397)) / faceW;
    const face = jawW > 0.86 && ratio < 1.25 ? 'square' : ratio < 1.12 ? 'round' : ratio > 1.3 ? 'long' : 'oval';
    // ---- 眼睛：大小、眼型（張開高度 ÷ 寬度） ----
    const eyeW = (dist(P(33), P(133)) + dist(P(362), P(263))) / 2;
    const eye = Math.round(Math.max(0.8, Math.min(1.25, 0.8 + (eyeW / faceW - 0.17) * 5)) * 20) / 20;
    const open = (dist(P(159), P(145)) + dist(P(386), P(374))) / 2 / eyeW;
    const eyeShape = open < 0.26 ? 'narrow' : 'round';
    // ---- 眉毛粗細：眉毛上緣到下緣 ÷ 臉高 ----
    const browT = (dist(P(105), P(52)) + dist(P(334), P(282))) / 2 / faceH;
    const browDark = median([at(105, 0, 0.005), at(334, 0, 0.005)]);
    const browContrast = browDark ? skinL - lum(browDark) : 40;
    const brows = browT > 0.05 && browContrast > 45 ? 'thick' : browT < 0.032 || browContrast < 22 ? 'thin' : 'normal';
    // ---- 嘴巴：用表情分數（笑、張嘴） ----
    const smileS = ((blend.mouthSmileLeft || 0) + (blend.mouthSmileRight || 0)) / 2;
    const mouth = smileS > 0.5 && (blend.jawOpen || 0) > 0.12 ? 'grin' : smileS > 0.25 ? 'smile' : dist(P(61), P(291)) / faceW < 0.33 ? 'small' : 'flat';
    // ---- 鬍子：上唇、下巴比膚色暗很多 ----
    const darker = (c) => c && lum(c) < skinL * 0.72 && colorDist(c, skinRGB || [0, 0, 0]) > 40;
    const lipUp = [sample(...mid(P(2), P(0), 0.5)), sample(...mid(P(2), P(0), 0.5).map((v, k) => (k ? v : v - faceW * 0.06))), sample(...mid(P(2), P(0), 0.5).map((v, k) => (k ? v : v + faceW * 0.06)))].filter(darker).length;
    const chin = [at(152, 0, -0.04), at(148, 0, -0.03), at(377, 0, -0.03)].filter(darker).length;
    const jaw = [at(172, 0.03, 0), at(397, -0.03, 0)].filter(darker).length;
    const beard = lipUp >= 2 && chin >= 2 && jaw >= 1 ? 'full' : chin >= 2 ? 'goatee' : lipUp >= 2 ? 'mustache' : 'none';

    look.face = face; look.eye = eye; look.eyeShape = eyeShape; look.brows = brows; look.mouth = mouth;
    look.beard = beard; look.bangs = bangs; look.hairStyle = hairStyle;
    if (skinHex) look.skin = skinHex;
    if (hairRGB) {
      // 頭髮也做一點曝光修正，但保留原本的深淺
      const [h, sat, l] = rgbToHsl(hairRGB);
      look.hair = toHex(hslToRgb([h, Math.min(0.55, sat), Math.min(0.72, Math.max(0.1, l * 1.1))]));
    }
    refresh();

    $('amPhoto').src = url;
    $('amPhoto').hidden = false;
    const name = (list, v) => (list.find((x) => x[0] === v) || [, ''])[1];
    status.textContent = `完成！看起來是${name(FACES, face)}、${name(HAIR_STYLES, hairStyle)}${bangs ? '有瀏海' : ''}、${name(EYE_SHAPES, eyeShape)}、${name(BROWS, brows)}${beard !== 'none' ? '、' + name(BEARDS, beard) : ''}，膚色和髮色直接取自照片。不像的地方可以在下面調整。`;
  } catch (e) {
    status.classList.add('is-error');
    status.textContent = e.message === 'noface'
      ? '找不到臉，換一張正面、光線清楚的照片試試看。'
      : '分析失敗，請確認網路後再試一次。';
    console.error(e);
    URL.revokeObjectURL(url);
  } finally {
    btn.classList.remove('is-busy');
    $('amFileLabel').textContent = '換一張照片';
    $('amFile').value = '';
  }
}
$('amFile').addEventListener('change', (e) => { const f = e.target.files?.[0]; if (f) analyse(f); });
