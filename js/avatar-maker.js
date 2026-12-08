/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 做我的小人（avatar.html）
  - 3D 預覽：js/avatar3d.js（Three.js）
  - 用照片做：Google MediaPipe Face Landmarker（Apache-2.0，js/vendor/mediapipe/），第一次選照片才載入（約 19 MB，之後快取）
    從 478 個臉部特徵點推算：臉型（長寬比）、眼睛大小、膚色（臉頰取色）、髮色（額頭上方取色）、頭髮長短（下巴兩側是不是頭髮的顏色）
    顏色會對到最接近的色票，避免光線影響太大。照片只在手機上分析，不上傳、不保存。
*/
import { createAvatarStage, DEFAULT_LOOK, HAIR_STYLES, FACES } from './avatar3d.js';

const $ = (id) => document.getElementById(id);
const PROFILE_KEY = 'mitu-profile';
// 色票和設定頁（js/settings.js）相同，2D 小人也看得懂
const PALETTE = {
  skin: [['#F7DCC0', '白皙'], ['#F2C9A0', '自然'], ['#E8B88E', '小麥'], ['#C98E64', '古銅'], ['#8F5E3E', '深棕']],
  hair: [['#23302A', '黑'], ['#4A2E18', '深棕'], ['#7A4E2D', '栗色'], ['#B07A45', '淺棕'], ['#8A8A86', '銀灰']],
  shirt: [['#3E6B4F', '墨綠'], ['#D9A04A', '金黃'], ['#7A4E2D', '咖啡'], ['#8CC08A', '草綠'], ['#4F7FA8', '湖水藍'], ['#B5643C', '磚紅']],
};

function loadProfile() {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null') || { name: '偵探' }; } catch (e) { return { name: '偵探' }; }
}
const profile = loadProfile();
const look = Object.assign({}, DEFAULT_LOOK, profile.look || {});

// 從遊戲進來就回遊戲
const from = new URLSearchParams(location.search).get('from');
if (from === 'game') $('amBack').href = 'game.html?resume=1' + (sessionStorage.getItem('mitu-game-mode') === 'free' ? '&mode=free' : '');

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
    box.innerHTML = PALETTE[part].map(([c, name]) =>
      `<button class="st-swatch" type="button" role="radio" aria-checked="${look[part].toLowerCase() === c.toLowerCase()}" aria-label="${name}" data-v="${c}" style="background:${c}"></button>`).join('');
  });
  const chipSet = (part, list) => {
    document.querySelector(`.am-chips[data-part="${part}"]`).innerHTML = list.map(([v, name]) =>
      `<button class="am-chip" type="button" role="radio" aria-checked="${look[part] === v}" data-v="${v}">${name}</button>`).join('');
  };
  chipSet('face', FACES);
  chipSet('hairStyle', HAIR_STYLES);
  $('amEye').value = look.eye;
  $('amToggles').innerHTML = [['glasses', '眼鏡'], ['hat', '偵探帽']].map(([k, name]) =>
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
      runningMode: 'IMAGE', numFaces: 1,
    });
    try { return await make('GPU'); } catch (e) { return make('CPU'); }
  })();
  landmarkerPromise.catch(() => (landmarkerPromise = null));
  return landmarkerPromise;
}

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;
const colorDist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function nearest(rgb, list) {
  let best = list[0][0], bd = Infinity;
  for (const [hex] of list) { const d = colorDist(rgb, hexToRgb(hex)); if (d < bd) { bd = d; best = hex; } }
  return best;
}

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
    // 縮小到 640px 內再分析，比較快
    const s = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * s);
    cv.height = Math.round(img.naturalHeight * s);
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, cv.width, cv.height);

    const lm = await getLandmarker();
    status.textContent = '分析臉部中…';
    const res = lm.detect(cv);
    const pts = res.faceLandmarks?.[0];
    if (!pts) throw new Error('noface');

    const W = cv.width, H = cv.height;
    const P = (i) => [pts[i].x * W, pts[i].y * H];
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const faceW = dist(P(234), P(454)), faceH = dist(P(10), P(152));
    function sample(x, y, r = Math.max(3, faceW * 0.03)) {
      x = Math.round(x); y = Math.round(y); r = Math.round(r);
      if (x - r < 0 || y - r < 0 || x + r >= W || y + r >= H) return null;
      const d = ctx.getImageData(x - r, y - r, r * 2 + 1, r * 2 + 1).data;
      let R = 0, G = 0, B = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
      return [R / n, G / n, B / n];
    }
    const avg = (list) => { list = list.filter(Boolean); return list.length ? [0, 1, 2].map((k) => list.reduce((s, c) => s + c[k], 0) / list.length) : null; };

    // 臉型：長寬比
    const ratio = faceH / faceW;
    const face = ratio < 1.12 ? 'round' : ratio > 1.3 ? 'long' : 'oval';
    // 眼睛大小：眼睛寬度佔臉寬的比例
    const eyeW = (dist(P(33), P(133)) + dist(P(362), P(263))) / 2;
    const eye = Math.round(Math.max(0.8, Math.min(1.25, 0.8 + (eyeW / faceW - 0.17) * 5)) * 20) / 20;
    // 膚色：兩頰＋額頭
    const skinRGB = avg([sample(...P(50)), sample(...P(280)), sample(...P(151))]);
    // 髮色：額頭上方（頭頂再往上一點），取最暗的那塊（頭髮通常比背景暗）
    const top = P(10), up = faceH * 0.12;
    const hairCands = [sample(top[0], top[1] - up), sample(...P(103).map((v, i) => (i ? v - up : v))), sample(...P(332).map((v, i) => (i ? v - up : v)))].filter(Boolean);
    const hairRGB = hairCands.sort((a, b) => lum(a) - lum(b))[0];
    // 頭髮長短：下巴兩側往外一點，顏色接近髮色就是長髮
    let long = false;
    if (hairRGB) {
      const side = faceW * 0.14;
      const l = sample(P(172)[0] - side, P(172)[1]), r = sample(P(397)[0] + side, P(397)[1]);
      long = [l, r].filter(Boolean).some((c) => colorDist(c, hairRGB) < 45);
    }

    look.face = face;
    look.eye = eye;
    if (skinRGB) look.skin = nearest(skinRGB, PALETTE.skin);
    if (hairRGB && colorDist(hairRGB, skinRGB || [0, 0, 0]) > 40) look.hair = nearest(hairRGB, PALETTE.hair);
    look.hairStyle = long ? 'long' : 'short';
    refresh();

    $('amPhoto').src = url;
    $('amPhoto').hidden = false;
    const name = (list, v) => (list.find((x) => x[0] === v) || [, ''])[1];
    status.textContent = `完成！${name(FACES, face)}、${name(PALETTE.skin, look.skin)}膚色、${name(PALETTE.hair, look.hair)}${name(HAIR_STYLES, look.hairStyle)}。不像的地方可以在下面調整。`;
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
