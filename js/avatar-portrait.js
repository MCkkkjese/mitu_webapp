/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 3D 小人大頭照（好友、隊伍、排行榜、設定等小頭像共用）
  js/avatar.js 的 mituAvatar() 先畫一個 2D 小人當備用，並在外層標上 data-mitu-look（小人外觀）；
  這支程式（ES module，由 js/avatar.js 自動載入）用 js/avatar3d.js 的 buildAvatar 把同樣外觀的 3D 小人
  拍成大頭照（PNG），換掉 2D 的備用圖。
  - 只開一個隱藏的 WebGL 畫布，所有頭像輪流拍，同樣外觀拍過就直接用快取
  - 頁面之後新增的頭像（例如切換隊伍、新加好友）也會自動換掉（MutationObserver）
  - 手機不支援 WebGL 時就維持 2D 小人
*/
import * as THREE from './vendor/three/three.module.js';
import { buildAvatar } from './avatar3d.js';

const PX = 192; // 拍照解析度（顯示時再縮小，兼顧清晰度與快取體積）
const STORAGE_KEY = 'mitu-portrait-cache:v1';
const MAX_CACHE = 24;
let renderer = null, scene, camera;
const cache = new Map();

// 啟動時先從 localStorage 還原快取，切換分頁時免重啟 WebGL 即可 0ms 顯示 3D 頭像
(function hydrateCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) return;
    for (const item of entries.slice(-MAX_CACHE)) {
      if (Array.isArray(item) && typeof item[0] === 'string' && typeof item[1] === 'string') {
        cache.set(item[0], item[1]);
      }
    }
  } catch (e) {}
})();

let persistTimer = 0;
function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = 0;
    let entries = Array.from(cache.entries()).slice(-MAX_CACHE);
    while (entries.length) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
        return;
      } catch (e) {
        // QuotaExceededError：自動裁半重存
        if (entries.length <= 1) return;
        entries = entries.slice(Math.ceil(entries.length / 2));
        cache.clear();
        for (const [k, v] of entries) cache.set(k, v);
      }
    }
  }, 400);
}

function encodePortrait(canvas) {
  try {
    const webp = canvas.toDataURL('image/webp', 0.82);
    if (webp.startsWith('data:image/webp')) return webp;
  } catch (e) {}
  return canvas.toDataURL('image/png');
}

function setup() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(PX, PX, false);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#FFF8EA', '#9BAF9F', 1.6));
  const sun = new THREE.DirectionalLight('#FFFFFF', 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  // 大頭照取景：頭＋肩膀，稍微俯視
  camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  camera.position.set(0, 1.22, 3.3);
  camera.lookAt(0, 0.98, 0);
}

export function portraitOf(lookIn) { return shoot(lookIn); }

function shoot(lookIn) {
  // 2D 小人沒寫 hat 就是沒戴帽子（3D 預設會戴），這裡照 2D 的意思補上
  const look = Object.assign({ hat: false }, lookIn);
  const key = JSON.stringify(look);
  if (cache.has(key)) {
    const hit = cache.get(key);
    cache.delete(key);
    cache.set(key, hit); // LRU：更新近期使用順序
    return hit;
  }
  if (!renderer) setup();
  const avatar = buildAvatar(look);
  avatar.rotation.y = -0.18; // 微微側身比較有立體感
  scene.add(avatar);
  renderer.render(scene, camera);
  const url = encodePortrait(renderer.domElement);
  scene.remove(avatar);
  avatar.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  cache.set(key, url);
  while (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value);
  schedulePersist();
  return url;
}

function upgrade(el) {
  if (el.dataset.mitu3d === 'done') return;
  let look;
  try { look = JSON.parse(el.dataset.mituLook || '{}'); } catch (e) { return; }
  try {
    const img = new Image();
    img.src = shoot(look);
    img.alt = '';
    img.className = 'avatar-3d-img';
    el.replaceChildren(img);
    el.dataset.mitu3d = 'done';
  } catch (e) {
    el.dataset.mitu3d = 'fail'; // 不支援 WebGL：留著 2D 小人
  }
}

// 一次處理一小批，不卡住畫面
let queue = new Set(), scheduled = false;
function flush() {
  scheduled = false;
  const t0 = performance.now();
  for (const el of queue) {
    queue.delete(el);
    if (el.isConnected) upgrade(el);
    if (performance.now() - t0 > 24) break;
  }
  if (queue.size) schedule();
}
function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(flush);
}
function scan(root) {
  if (root.nodeType !== 1) return;
  if (root.matches && root.matches('[data-mitu-look]')) queue.add(root);
  root.querySelectorAll && root.querySelectorAll('[data-mitu-look]:not([data-mitu3d])').forEach((el) => queue.add(el));
  if (queue.size) schedule();
}

scan(document.body);
new MutationObserver((list) => {
  for (const m of list) m.addedNodes.forEach(scan);
}).observe(document.body, { childList: true, subtree: true });
