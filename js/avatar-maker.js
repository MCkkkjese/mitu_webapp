/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 做我的小人（avatar.html）
  - 3D 預覽：js/avatar3d.js（Three.js）
  - 用照片做：Google MediaPipe（Apache-2.0，js/vendor/mediapipe/），第一次選照片才載入，之後快取
    ① Face Landmarker（face_landmarker.task）：478 個臉部特徵點＋表情分數 → 臉型、眼睛大小與眼型、眉毛、嘴型
    ② 多類別人像分割（selfie_multiclass_256x256.tflite，16 MB）：每個像素標成頭髮／臉皮膚／身體皮膚／衣服／配件／背景
       → 膚色、髮色、衣服顏色（取該類像素中間 50% 的中位數）、髮型（頭髮比下巴低多少、頭頂高度、寬度、兩側）、
         瀏海（額頭被頭髮蓋住的比例）、眼鏡（眼睛周圍是「配件」）、鬍子（上唇／下巴是頭髮類或很暗）
    照片只在手機上分析，不上傳、不保存。除錯：在主控台打 mituAvatarDebug() 看最近一次的數值。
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
let lastAnalysis = null; // 除錯用：最近一次分析的數值（window.mituAvatarDebug()）
window.mituAvatarDebug = () => lastAnalysis;
// 兩個模型共用同一套 MediaPipe：臉部特徵點（臉型、五官）＋多類別人像分割（每個像素是頭髮／臉皮膚／身體皮膚／衣服／配件／背景）
function getModels() {
  landmarkerPromise ||= (async () => {
    const { FilesetResolver, FaceLandmarker, ImageSegmenter } = await import('./vendor/mediapipe/vision_bundle.mjs');
    const fileset = await FilesetResolver.forVisionTasks(new URL('./vendor/mediapipe/wasm', import.meta.url).href);
    const asset = (f) => new URL('./vendor/mediapipe/' + f, import.meta.url).href;
    const withFallback = async (make) => { try { return await make('GPU'); } catch (e) { return make('CPU'); } };
    const [landmarker, segmenter] = await Promise.all([
      withFallback((delegate) => FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: asset('face_landmarker.task'), delegate },
        runningMode: 'IMAGE', numFaces: 1, outputFaceBlendshapes: true,
      })),
      withFallback((delegate) => ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: asset('selfie_multiclass_256x256.tflite'), delegate },
        runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false,
      })),
    ]);
    return { landmarker, segmenter };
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

    const { landmarker, segmenter } = await getModels();
    status.textContent = '分析臉部中…';
    const res = landmarker.detect(cv);
    const pts = res.faceLandmarks?.[0];
    if (!pts) throw new Error('noface');
    const blend = {};
    for (const c of res.faceBlendshapes?.[0]?.categories || []) blend[c.categoryName] = c.score;

    // ---- 人像分割：0 背景、1 頭髮、2 身體皮膚、3 臉部皮膚、4 衣服、5 其他（眼鏡、帽子等配件） ----
    const seg = segmenter.segment(cv);
    const cm = seg.categoryMask;
    const MW = cm.width, MH = cm.height, mask = cm.getAsUint8Array().slice();
    cm.close?.();
    const cls = (x, y) => { // 照片座標 → 分割類別
      const mx = Math.min(MW - 1, Math.max(0, Math.floor((x / W) * MW))), my = Math.min(MH - 1, Math.max(0, Math.floor((y / H) * MH)));
      return mask[my * MW + mx];
    };

    const P = (i) => [pts[i].x * W, pts[i].y * H];
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const faceW = dist(P(234), P(454)), faceH = dist(P(10), P(152));
    const cx = (P(234)[0] + P(454)[0]) / 2, topY = P(10)[1], chinY = P(152)[1];

    // 某個區域（照片座標）裡各類別的像素：回傳 { n: 總數, k: 該類數量, rgb: [顏色...] }
    function region(x0, y0, x1, y1, want, step = 2) {
      x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W - 1, Math.ceil(x1)); y1 = Math.min(H - 1, Math.ceil(y1));
      let n = 0, k = 0; const rgb = [];
      for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
        n++;
        if (cls(x, y) !== want) continue;
        k++;
        const i = (y * W + x) * 4;
        rgb.push([pix[i], pix[i + 1], pix[i + 2]]);
      }
      return { n, k, frac: n ? k / n : 0, rgb };
    }
    // 去掉最亮和最暗的 25%（反光、陰影），取中間的中位數
    function trimmedColor(list) {
      if (list.length < 12) return null;
      const sorted = list.slice().sort((a, b) => lum(a) - lum(b));
      return median(sorted.slice(Math.floor(sorted.length * 0.25), Math.ceil(sorted.length * 0.75)));
    }
    const whole = (want) => region(0, 0, W - 1, H - 1, want, 2);

    // ---- 膚色 ----
    const faceSkin = region(cx - faceW / 2, topY, cx + faceW / 2, chinY, 3);
    let skinRGB = trimmedColor(faceSkin.rgb);
    if (skinRGB) {
      const [h, sat, l] = rgbToHsl(skinRGB);
      // 只做輕微曝光修正：保留每個人原本的深淺
      look.skin = toHex(hslToRgb([Math.min(0.12, Math.max(0.015, h > 0.5 ? 0.04 : h)), Math.min(0.62, Math.max(0.18, sat)), Math.min(0.88, Math.max(0.28, l * 1.06 + 0.03))]));
    }
    // ---- 頭髮：整張照片的頭髮像素 ----
    const hairAll = whole(1);
    const hairPx = hairAll.k * 4; // step 2 → 約略像素數
    const faceArea = faceW * faceH;
    const hairRGB = trimmedColor(hairAll.rgb);
    if (hairRGB) {
      const [h, sat, l] = rgbToHsl(hairRGB);
      look.hair = toHex(hslToRgb([h, Math.min(0.6, sat), Math.min(0.8, Math.max(0.08, l))]));
    }
    // 頭髮的範圍：最低點、最高點、最寬
    let hy0 = H, hy1 = 0, hx0 = W, hx1 = 0;
    for (let my = 0; my < MH; my++) for (let mx = 0; mx < MW; mx++) if (mask[my * MW + mx] === 1) {
      const x = ((mx + 0.5) / MW) * W, y = ((my + 0.5) / MH) * H;
      if (Math.abs(x - cx) > faceW * 1.6) continue; // 太遠的不是這個人的頭髮
      hy0 = Math.min(hy0, y); hy1 = Math.max(hy1, y); hx0 = Math.min(hx0, x); hx1 = Math.max(hx1, x);
    }
    const below = (hy1 - chinY) / faceH;           // 頭髮比下巴低多少（臉高的倍數）
    const above = (topY - hy0) / faceH;            // 頭頂上方的頭髮高度
    const wide = (hx1 - hx0) / faceW;              // 頭髮寬度
    // 耳朵到下巴之間的兩側有沒有頭髮（妹妹頭、長髮會遮住）
    const sideL = region(P(234)[0] - faceW * 0.25, P(234)[1], P(234)[0], chinY, 1).frac;
    const sideR = region(P(454)[0], P(454)[1], P(454)[0] + faceW * 0.25, chinY, 1).frac;
    // 瀏海：眉毛到額頭頂端之間，頭髮佔多少
    const browY = Math.min(P(105)[1], P(334)[1]);
    const fh = region(cx - faceW * 0.3, topY, cx + faceW * 0.3, browY - faceH * 0.03, 1);
    const bangs = fh.frac > 0.35;
    const fl = region(cx - faceW * 0.35, topY - faceH * 0.05, cx, browY - faceH * 0.05, 1).frac;
    const fr = region(cx, topY - faceH * 0.05, cx + faceW * 0.35, browY - faceH * 0.05, 1).frac;

    let hairStyle;
    if (hairPx < faceArea * 0.12) hairStyle = 'buzz';
    else if (below > 0.45) hairStyle = 'long';
    else if (below > 0.05 || (sideL > 0.35 && sideR > 0.35)) hairStyle = 'bob';
    else if (above > 0.42 && wide < 1.4) hairStyle = 'bun';
    else if (wide > 1.55 && above > 0.25) hairStyle = 'curly';
    else if (above < 0.1 && hairPx < faceArea * 0.35) hairStyle = 'buzz';
    else if (!bangs && Math.abs(fl - fr) > 0.25) hairStyle = 'side';
    else hairStyle = 'short';

    // ---- 衣服顏色 ----
    const shirt = region(cx - faceW * 1.2, chinY + faceH * 0.2, cx + faceW * 1.2, H - 1, 4);
    const shirtRGB = trimmedColor(shirt.rgb);
    if (shirtRGB && shirt.k > 40) {
      const [h, sat, l] = rgbToHsl(shirtRGB);
      look.shirt = toHex(hslToRgb([h, Math.min(0.7, sat), Math.min(0.78, Math.max(0.16, l * 1.08))]));
    }
    // ---- 眼鏡：眼睛周圍被分成「配件」的比例 ----
    const eyeBox = region(P(33)[0] - faceW * 0.05, browY, P(263)[0] + faceW * 0.05, P(4)[1] - faceH * 0.05, 5);
    const glasses = eyeBox.frac > 0.06;

    // ---- 臉型 ----
    const ratio = faceH / faceW;
    const jawW = dist(P(172), P(397)) / faceW;
    const face = jawW > 0.86 && ratio < 1.25 ? 'square' : ratio < 1.12 ? 'round' : ratio > 1.3 ? 'long' : 'oval';
    // ---- 眼睛 ----
    const eyeW = (dist(P(33), P(133)) + dist(P(362), P(263))) / 2;
    const eye = Math.round(Math.max(0.8, Math.min(1.25, 0.8 + (eyeW / faceW - 0.17) * 5)) * 20) / 20;
    const open = (dist(P(159), P(145)) + dist(P(386), P(374))) / 2 / eyeW;
    const eyeShape = open < 0.26 ? 'narrow' : 'round';
    // ---- 眉毛：眉毛區域裡比膚色暗很多的像素比例 ----
    const skinL = skinRGB ? lum(skinRGB) : 150;
    function darkFrac(x0, y0, x1, y1) {
      let n = 0, d = 0;
      for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const i = (y * W + x) * 4; n++;
        if (lum([pix[i], pix[i + 1], pix[i + 2]]) < skinL * 0.68) d++;
      }
      return n ? d / n : 0;
    }
    const bw = faceW * 0.18, bh = faceH * 0.07;
    const brow = (darkFrac(P(105)[0] - bw / 2, P(105)[1] - bh / 2, P(105)[0] + bw / 2, P(105)[1] + bh / 2)
      + darkFrac(P(334)[0] - bw / 2, P(334)[1] - bh / 2, P(334)[0] + bw / 2, P(334)[1] + bh / 2)) / 2;
    const brows = brow > 0.42 ? 'thick' : brow < 0.16 ? 'thin' : 'normal';
    // ---- 嘴巴：表情分數 ----
    const smileS = ((blend.mouthSmileLeft || 0) + (blend.mouthSmileRight || 0)) / 2;
    const mouth = smileS > 0.5 && (blend.jawOpen || 0) > 0.12 ? 'grin' : smileS > 0.25 ? 'smile' : dist(P(61), P(291)) / faceW < 0.33 ? 'small' : 'flat';
    // ---- 鬍子：上唇、下巴區域，不是皮膚而是頭髮類，或明顯比膚色暗 ----
    const lipTop = P(0)[1], noseB = P(2)[1], mouthB = P(17)[1];
    const mustA = region(P(61)[0], noseB, P(291)[0], lipTop, 1).frac;
    const mustD = darkFrac(P(61)[0], noseB + (lipTop - noseB) * 0.2, P(291)[0], lipTop - (lipTop - noseB) * 0.1);
    const chinA = region(cx - faceW * 0.2, mouthB, cx + faceW * 0.2, chinY, 1).frac;
    const chinD = darkFrac(cx - faceW * 0.15, mouthB + (chinY - mouthB) * 0.2, cx + faceW * 0.15, chinY - (chinY - mouthB) * 0.1);
    const jawA = region(P(172)[0], P(172)[1] - faceH * 0.05, P(172)[0] + faceW * 0.12, P(172)[1] + faceH * 0.08, 1).frac
      + region(P(397)[0] - faceW * 0.12, P(397)[1] - faceH * 0.05, P(397)[0], P(397)[1] + faceH * 0.08, 1).frac;
    const hasMust = mustA > 0.25 || mustD > 0.45, hasChin = chinA > 0.25 || chinD > 0.45;
    const beard = hasMust && hasChin && jawA > 0.3 ? 'full' : hasChin ? 'goatee' : hasMust ? 'mustache' : 'none';

    look.face = face; look.eye = eye; look.eyeShape = eyeShape; look.brows = brows; look.mouth = mouth;
    look.beard = beard; look.bangs = bangs; look.hairStyle = hairStyle; look.glasses = glasses;
    lastAnalysis = { hairPx, faceArea: Math.round(faceArea), below, above, wide, sideL, sideR, fh: fh.frac, fl, fr, eyeBox: eyeBox.frac, brow, mustA, mustD, chinA, chinD, jawA, open, ratio, jawW, smileS };
    refresh();

    $('amPhoto').src = url;
    $('amPhoto').hidden = false;
    const name = (list, v) => (list.find((x) => x[0] === v) || [, ''])[1];
    status.textContent = `完成！看起來是${name(FACES, face)}、${name(HAIR_STYLES, hairStyle)}${bangs ? '有瀏海' : ''}、${name(EYE_SHAPES, eyeShape)}、${name(BROWS, brows)}${beard !== 'none' ? '、' + name(BEARDS, beard) : ''}${glasses ? '、戴眼鏡' : ''}，膚色、髮色、衣服顏色直接取自照片。不像的地方可以在下面調整。`;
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
