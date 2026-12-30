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
  skin: [['#FFF0E4', '瓷白'], ['#FBE5D0', '粉白'], ['#F7DCC0', '白皙'], ['#F5D2B0', '暖白'], ['#F2C9A0', '自然'], ['#EDC29A', '橄欖'], ['#E8B88E', '小麥'], ['#E0AC80', '暖黃'],
         ['#D9A276', '蜜色'], ['#C98E64', '古銅'], ['#B57A52', '焦糖'], ['#9C6644', '可可'], ['#8F5E3E', '深棕'], ['#6E4530', '黑巧克力'], ['#4E3022', '深可可']],
  hair: [['#1E1E22', '黑'], ['#2E2A3A', '藍黑'], ['#4A2E18', '深棕'], ['#7A4E2D', '栗色'], ['#B07A45', '淺棕'], ['#D8B878', '金色'], ['#F0D9A0', '奶茶金'],
         ['#B5462E', '紅棕'], ['#E06A3A', '橘色'], ['#8A8A86', '銀灰'], ['#E4E2DC', '白髮'], ['#F2A7BE', '粉紅'], ['#9A7BC9', '紫色'], ['#4F7FA8', '藍色'], ['#5A9E7A', '綠色']],
  shirt: [['#3E6B4F', '墨綠'], ['#D9A04A', '金黃'], ['#7A4E2D', '咖啡'], ['#8CC08A', '草綠'], ['#4F7FA8', '湖水藍'], ['#B5643C', '磚紅'],
          ['#BF4733', '珊瑚紅'], ['#C9BCE3', '薰衣草'], ['#F2C661', '芥末黃'], ['#2B2F3A', '黑'], ['#FBF7EE', '白'], ['#E8A0B4', '粉紅']],
  lip: [['#5A2E22', '自然'], ['#B97A66', '裸色'], ['#D97F86', '淡粉'], ['#E06A5A', '珊瑚'], ['#C2303A', '正紅'], ['#8E2F4F', '莓果'], ['#6B3A2E', '深棕']],
  eyeColor: [['#23302A', '黑'], ['#4A2E18', '深棕'], ['#8A5A2B', '琥珀'], ['#3F6E9E', '藍'], ['#3D7A55', '綠'], ['#7A7F88', '灰'], ['#7A4F9E', '紫']],
};

function loadProfile() {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null') || { name: '偵探' }; } catch (e) { return { name: '偵探' }; }
}
const profile = loadProfile();
const look = Object.assign({}, DEFAULT_LOOK, profile.look || {});

// 從遊戲進來就回遊戲
const from = new URLSearchParams(location.search).get('from');
if (new URLSearchParams(location.search).get('ai')) $('amAi').classList.add('is-ai'); // 從個人頁的「AI 照片捏臉」來的：照片那一格打亮
if (from === 'profile') $('amBack').href = 'profile.html';
else if (from === 'game') { // 主頁玩的回主頁；遊戲頁（關卡）回遊戲頁
  const gm = sessionStorage.getItem('mitu-game-mode');
  $('amBack').href = gm === 'home' ? 'index.html' : 'game.html?resume=1' + (gm === 'free' ? '&mode=free' : '');
}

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
  $('amToggles').innerHTML = [['bangs', '瀏海'], ['glasses', '眼鏡'], ['hat', '偵探帽'], ['blush', '腮紅'], ['freckles', '雀斑']].map(([k, name]) =>
    `<button class="am-chip" type="button" aria-pressed="${k === 'blush' ? look[k] !== false : !!look[k]}" data-toggle="${k}">${name}</button>`).join('');
}
document.addEventListener('click', (e) => {
  const sw = e.target.closest('[data-part] [data-v]');
  if (sw) {
    const part = sw.parentElement.dataset.part;
    look[part] = sw.dataset.v;
    // 手動改了就不要再用照片量到的細節，選的樣子才看得出差別
    if (part === 'brows') { delete look.browThick; delete look.browTilt; delete look.browArch; }
    if (part === 'hair') { delete look.browColor; }
    if (part === 'hairStyle') { delete look.hairVol; delete look.hairTop; delete look.hairLen; }
    refresh(); return;
  }
  const tg = e.target.closest('[data-toggle]');
  if (tg) { const k = tg.dataset.toggle; look[k] = k === 'blush' ? look[k] === false : !look[k]; refresh(); }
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

/* ---------- CLIP（OpenAI 開源，看圖對文字的模型）：判斷髮型、瀏海、鬍子、眼鏡 ----------
  執行：transformers.js 4.3.2（Hugging Face，Apache-2.0）＋ onnxruntime-web（MIT），從 jsDelivr CDN 載入
  模型：Xenova/clip-vit-base-patch32 的影像部分（量化版 88 MB），從 Hugging Face 下載，之後存在瀏覽器快取
  為什麼選它：2026-12-09 用 5 張測試臉比較，Apple MobileCLIP-S0（12 MB）髮型幾乎全錯、ViT-B/16 也較差，B/32 最準。
  文字部分（「綁馬尾的人」「妹妹頭」…）已在電腦上先算好：js/vendor/clip/text-embeds.json，手機不用載文字模型。
  描述句在 js/vendor/clip/prompts.json；改了描述要用 js/vendor/clip/make-embeds.mjs 重新算（方法見 ai.md）。
  照片只在手機上分析，不上傳；只會「下載」模型。 */
const CLIP_MODEL = 'Xenova/clip-vit-base-patch32';
const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
let clipPromise = null;
function getClip() {
  clipPromise ||= (async () => {
    const T = await import(TRANSFORMERS_URL);
    T.env.allowLocalModels = false;
    T.env.backends.onnx.wasm.numThreads = 1;
    const [model, processor, embeds] = await Promise.all([
      T.CLIPVisionModelWithProjection.from_pretrained(CLIP_MODEL, { dtype: 'q8', device: 'wasm' }),
      T.AutoProcessor.from_pretrained(CLIP_MODEL),
      fetch(new URL('./vendor/clip/text-embeds.json', import.meta.url)).then((r) => r.json()),
    ]);
    return { T, model, processor, embeds };
  })();
  clipPromise.catch(() => (clipPromise = null));
  return clipPromise;
}
// 傳入頭到胸口的正方形裁切，回傳每一組（髮型、瀏海、眼鏡、鬍子）各類別的機率
async function clipScores(canvas) {
  const { T, model, processor, embeds } = await getClip();
  const { image_embeds } = await model(await processor(T.RawImage.fromCanvas(canvas)));
  const v = Array.from(image_embeds.data), n = Math.hypot(...v), u = v.map((x) => x / n);
  const out = {};
  for (const [grp, classes] of Object.entries(embeds)) {
    const sims = Object.entries(classes).map(([c, t]) => [c, 100 * t.reduce((s2, x, i) => s2 + x * u[i], 0)]);
    const mx = Math.max(...sims.map((x) => x[1]));
    const ex = sims.map(([c, s2]) => [c, Math.exp(s2 - mx)]), z = ex.reduce((a, b) => a + b[1], 0);
    out[grp] = Object.fromEntries(ex.map(([c, e]) => [c, e / z]));
  }
  return out;
}
const argmax = (o) => Object.entries(o).sort((a, b) => b[1] - a[1])[0][0];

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

    getClip().catch(() => {}); // 同時下載髮型模型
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
      // 照片多半偏暗（室內光、陰影、背光），直接用會把人變深膚色：
      // 亮度往明亮的膚色（0.84）拉近一半，最低不低於 0.6；飽和度壓低一點，色相固定在膚色範圍
      const ll = Math.min(0.9, Math.max(0.6, l + (0.84 - l) * 0.5));
      look.skin = toHex(hslToRgb([Math.min(0.1, Math.max(0.04, h > 0.5 ? 0.06 : h)), Math.min(0.55, Math.max(0.3, sat * 0.9)), ll]));
    }
    // ---- 頭髮：整張照片的頭髮像素 ----
    const hairAll = whole(1);
    const hairPx = hairAll.k * 4; // step 2 → 約略像素數
    const faceArea = faceW * faceH;
    const hairRGB = trimmedColor(hairAll.rgb);
    if (hairRGB) {
      const [h, sat, l] = rgbToHsl(hairRGB);
      // 照片的光線常把頭髮照亮、照灰，壓暗一點比較接近本人看到的髮色
      look.hair = toHex(hslToRgb([h, Math.min(0.6, sat * 1.1), Math.min(0.7, Math.max(0.07, l * 0.75))]));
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
    // 眉毛細節：粗細（連續）、顏色（眉毛裡暗的像素）、傾斜（眉頭到眉尾）、眉峰（中間比兩端高多少）
    const browThick = Math.max(0.6, Math.min(1.8, 0.55 + brow * 2.4));
    const browPix = [];
    for (const i of [105, 334, 66, 296, 52, 282]) {
      const [x0, y0] = P(i);
      for (let y = Math.floor(y0 - bh / 2); y <= y0 + bh / 2; y++) for (let x = Math.floor(x0 - bw / 4); x <= x0 + bw / 4; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const k = (y * W + x) * 4, c = [pix[k], pix[k + 1], pix[k + 2]];
        if (lum(c) < skinL * 0.75) browPix.push(c);
      }
    }
    const browRGB = browPix.length > 20 ? median(browPix) : null;
    // 影像左邊那條眉毛：眉尾 70、眉峰 105、眉頭 107；右邊：眉頭 336、眉峰 334、眉尾 300
    const tiltOf = (outer, inner) => { const a = P(outer), b = P(inner); return Math.atan2(a[1] - b[1], Math.abs(a[0] - b[0])); };
    const browTilt = Math.max(-0.35, Math.min(0.45, -((tiltOf(70, 107) + tiltOf(300, 336)) / 2) * 1.4));
    const archOf = (outer, peak, inner) => { const a = P(outer), m = P(peak), b = P(inner); return ((a[1] + b[1]) / 2 - m[1]) / Math.abs(a[0] - b[0]); };
    const browArch = Math.max(0, Math.min(1, ((archOf(70, 105, 107) + archOf(300, 334, 336)) / 2) * 5));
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

    // ---- 用 CLIP 看「頭到胸口」的裁切，判斷髮型／瀏海／眼鏡／鬍子；人像分割的量測當輔助 ----
    let finalHair = hairStyle, finalBangs = bangs, finalGlasses = glasses, finalBeard = beard, clip = null;
    try {
      status.textContent = '分析髮型中…（第一次要下載髮型模型，約 90 MB，之後就不用）';
      // 裁切不超出照片底部：超出的地方會補白，頭髮看起來像被剪斷（長髮會被當成妹妹頭）
      const side = Math.min(faceH * 3.2, Math.max(faceH * 2.2, H - (topY - faceH * 0.95))), sx = cx - side / 2, sy = Math.max(topY - faceH * 0.95, Math.min(topY - faceH * 0.95, H - side));
      const crop = document.createElement('canvas');
      crop.width = crop.height = 256;
      const cg = crop.getContext('2d', { willReadFrequently: true });
      cg.fillStyle = '#ffffff'; cg.fillRect(0, 0, 256, 256);
      cg.drawImage(cv, sx, sy, side, side, 0, 0, 256, 256);
      clip = await clipScores(crop);
      // 人像分割的量測：頭髮明顯比下巴低很多 → 長髮比較可能；頭髮很少 → 平頭比較可能
      const prior = { buzz: 1, short: 1, side: 1, bob: 1, long: 1, ponytail: 1, bun: 1, curly: 1 };
      const hairToBottom = hy1 > H * 0.97; // 頭髮一路到照片底部（照片切到肩膀以上）
      const sidesCovered = sideL > 0.5 && sideR > 0.5, sidesOpen = sideL < 0.2 && sideR < 0.2;
      if (hairToBottom && below > 0.05 && sidesCovered) { prior.long *= 8; prior.bob *= 0.4; prior.ponytail *= 0.2; prior.bun *= 0.2; prior.buzz *= 0.1; prior.short *= 0.2; }
      else if (below > 0.45 || (hairToBottom && below > 0.05)) { prior.long *= 3; prior.bob *= 0.5; prior.buzz *= 0.2; prior.short *= 0.3; prior.side *= 0.4; }
      else if (below < -0.35) { prior.bob *= 0.3; prior.long *= 0.2; } // 頭髮連下巴都沒到 → 不會是妹妹頭、長髮
      else if (sideL > 0.3 && sideR > 0.3) prior.bob *= 1.5;
      if (hairPx < faceArea * 0.15) { prior.buzz *= 1.8; prior.long *= 0.3; prior.bob *= 0.4; }
      else if (hairPx > faceArea * 0.6) prior.buzz *= 0.3;
      // 男生／女生常見髮型不同（CLIP 判斷）
      if (clip.who?.woman > 0.7) { prior.buzz *= 0.3; prior.short *= 0.5; prior.side *= 0.5; if (sidesOpen) { prior.ponytail *= 1.6; prior.bun *= 1.3; } }
      if (sidesCovered) { prior.ponytail *= 0.4; prior.bun *= 0.4; } // 兩側有頭髮蓋住 → 不是綁起來
      else if (clip.who?.man > 0.7) { prior.ponytail *= 0.3; prior.bun *= 0.3; prior.bob *= 0.4; prior.long *= 0.5; }
      const hp = Object.fromEntries(Object.entries(clip.hair).map(([k, v]) => [k, v * (prior[k] || 1)]));
      finalHair = argmax(hp);
      finalBangs = clip.bangs.yes > 0.6 || (clip.bangs.yes > 0.4 && fh.frac > 0.35);
      finalGlasses = eyeBox.frac > 0.06 || clip.glasses.yes > 0.9; // CLIP 對眼鏡容易誤判，主要看人像分割
      const bt = argmax(clip.beard);
      finalBeard = bt !== 'none' && clip.beard[bt] > 0.5 ? bt : 'none';
    } catch (e) { console.warn('髮型模型無法使用，改用人像分割的判斷', e); }
    look.face = face; look.eye = eye; look.eyeShape = eyeShape; look.brows = brows; look.mouth = mouth;
    look.beard = finalBeard; look.bangs = finalBangs; look.hairStyle = finalHair; look.glasses = finalGlasses;
    // 照片量到的細節：讓同一種髮型也有不同的蓬度、長度、分線；眉毛照實際的顏色、粗細、角度
    look.browThick = +browThick.toFixed(2); look.browTilt = +browTilt.toFixed(3); look.browArch = +browArch.toFixed(2);
    if (browRGB) { const [h, sat, l] = rgbToHsl(browRGB); look.browColor = toHex(hslToRgb([h, Math.min(0.5, sat), Math.min(0.45, Math.max(0.1, l))])); }
    else delete look.browColor;
    look.hairVol = +Math.max(0.9, Math.min(1.45, wide / 1.2)).toFixed(2);
    look.hairTop = +Math.max(0, Math.min(0.45, above - 0.2)).toFixed(2);
    look.hairLen = +Math.max(0, Math.min(2, below + (hy1 > H * 0.97 ? 0.4 : 0))).toFixed(2);
    look.part = Math.abs(fl - fr) < 0.15 ? 'center' : fl > fr ? 'left' : 'right';
    lastAnalysis = { clip, hairBottom: hy1 / H, hairPx, faceArea: Math.round(faceArea), below, above, wide, sideL, sideR, fh: fh.frac, fl, fr, eyeBox: eyeBox.frac, brow, mustA, mustD, chinA, chinD, jawA, open, ratio, jawW, smileS };
    refresh();

    $('amPhoto').src = url;
    $('amPhoto').hidden = false;
    const name = (list, v) => (list.find((x) => x[0] === v) || [, ''])[1];
    status.textContent = `完成！看起來是${name(FACES, face)}、${name(HAIR_STYLES, look.hairStyle)}${look.bangs ? '有瀏海' : ''}、${name(EYE_SHAPES, eyeShape)}、${name(BROWS, brows)}${look.beard !== 'none' ? '、' + name(BEARDS, look.beard) : ''}${look.glasses ? '、戴眼鏡' : ''}，膚色、髮色、衣服顏色直接取自照片。不像的地方可以在下面調整。`;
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
