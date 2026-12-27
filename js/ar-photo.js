/*
  MiTu 謎途 — AR 相機與 3D 獅仔合照（getUserMedia ＋ 透明 3D 畫布合成）
  支援在手機相機實景上疊加 3D 獅仔／3D 小人（拖曳移動、縮放、旋轉），按下快門合成合照並儲存／分享。
*/
import * as THREE from './vendor/three/three.module.js';
import { buildBuddy, buildAvatar, BUDDY_STYLES, DEFAULT_LOOK } from './avatar3d.js';
import { playSfx } from './sfx.js';

const AR_PHOTOS_KEY = 'mitu-ar-photos';

export function getSavedArPhotos() {
  try { return JSON.parse(localStorage.getItem(AR_PHOTOS_KEY) || '[]') || []; } catch (e) { return []; }
}

function saveArPhotoRecord(spotName, buddyName, dataUrl) {
  const list = getSavedArPhotos();
  list.unshift({ spot: spotName || '台灣街角', buddy: buddyName || '小夥伴獅仔', at: new Date().toLocaleDateString('zh-TW'), img: dataUrl });
  try { localStorage.setItem(AR_PHOTOS_KEY, JSON.stringify(list.slice(0, 8))); } catch (e) {}
}

export function openArPhotoModal({ spotName = '台灣探險', buddyIds = ['classic'], look = DEFAULT_LOOK, onToast } = {}) {
  const choices = (Array.isArray(buddyIds) && buddyIds.length ? [...buddyIds].reverse() : ['classic']) // 最新抓到的排前面
    .map((id) => BUDDY_STYLES.find((b) => b.id === id) || BUDDY_STYLES[0]);

  const modal = document.createElement('div');
  modal.className = 'gm-ar-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'AR 相機與 3D 獅仔合照');
  modal.innerHTML = `
    <div class="gm-ar-stage">
      <video class="gm-ar-video" autoplay playsinline muted></video>
      <div class="gm-ar-fallback" hidden><span>模擬街景背景（未開啟鏡頭時可直接預覽 AR 合成）</span></div>
      <canvas class="gm-ar-3d"></canvas>
      <div class="gm-ar-top">
        <span class="gm-ar-badge">${spotName}・AR 合照</span>
        <button type="button" class="gm-ar-close" aria-label="關閉">✕</button>
      </div>
      <div class="gm-ar-controls">
        <div class="gm-ar-picks">
          ${choices.map((b, idx) => `<button type="button" data-ar-buddy="${b.id}" class="${idx === 0 ? 'is-on' : ''}">${b.name.replace(/^[^・]+・/, '')}</button>`).join('')}
          <button type="button" data-ar-buddy="__me__">我的 3D 小人</button>
        </div>
        <div class="gm-ar-bar">
          <label>大小 <input type="range" min="0.55" max="1.65" step="0.05" value="1" class="gm-ar-scale"></label>
          <button type="button" class="gm-ar-shutter">拍下合照</button>
        </div>
      </div>
      <div class="gm-ar-preview" hidden>
        <img alt="AR 合照預覽" />
        <div class="gm-ar-preview-acts">
          <button type="button" class="gm-btn gm-btn-primary" data-ar-act="share">分享／儲存</button>
          <button type="button" class="gm-btn" data-ar-act="retake">重拍</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);

  const video = modal.querySelector('.gm-ar-video');
  const fallback = modal.querySelector('.gm-ar-fallback');
  const cv = modal.querySelector('.gm-ar-3d');
  const preview = modal.querySelector('.gm-ar-preview');
  const previewImg = preview.querySelector('img');
  const scaleInput = modal.querySelector('.gm-ar-scale');

  let stream = null, raf = 0, stopped = false;
  let currentId = choices[0].id;
  let yaw = 0.25, posX = 0, posY = -0.15, scaleVal = 1, lastDataUrl = '';

  // Three.js 透明 AR 畫布（preserveDrawingBuffer: true 才能直接截圖合成）
  const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
  camera.position.set(0, 0.7, 3.3);
  scene.add(new THREE.HemisphereLight('#FFFDF7', '#B8C4A8', 1.25));
  const dir = new THREE.DirectionalLight('#FFF7E6', 0.95);
  dir.position.set(2, 4, 3);
  scene.add(dir);

  let model = null;
  function setSubject(id) {
    currentId = id;
    if (model) scene.remove(model);
    if (id === '__me__') {
      model = buildAvatar(Object.assign({}, DEFAULT_LOOK, look || {}));
    } else {
      model = buildBuddy(id);
      model.scale.setScalar(1.35);
    }
    scene.add(model);
  }
  setSubject(currentId);

  function resize() {
    const r = cv.getBoundingClientRect();
    const w = Math.max(1, r.width || window.innerWidth);
    const h = Math.max(1, r.height || window.innerHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(cv);

  // 啟動相機
  if (navigator.mediaDevices?.getUserMedia) {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false })
      .then((s) => {
        if (stopped) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        video.srcObject = s;
      })
      .catch(() => { video.hidden = true; fallback.hidden = false; });
  } else {
    video.hidden = true; fallback.hidden = false;
  }

  // 拖曳移動／轉動 3D 夥伴
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, px: posX, py: posY, yaw };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    posX = Math.max(-1.1, Math.min(1.1, drag.px + dx * 0.004));
    posY = Math.max(-0.9, Math.min(0.9, drag.py - dy * 0.004));
    yaw = drag.yaw + dx * 0.012;
  });
  cv.addEventListener('pointerup', () => { drag = null; });
  scaleInput.addEventListener('input', () => { scaleVal = Number(scaleInput.value) || 1; });

  modal.querySelector('.gm-ar-picks').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ar-buddy]');
    if (!b) return;
    modal.querySelectorAll('[data-ar-buddy]').forEach((x) => x.classList.remove('is-on'));
    b.classList.add('is-on');
    playSfx('tap');
    setSubject(b.dataset.arBuddy);
  });

  function loop(now) {
    if (stopped) return;
    if (model) {
      const baseScale = currentId === '__me__' ? 0.95 : 1.35;
      model.scale.setScalar(baseScale * scaleVal);
      model.position.set(posX, posY + Math.sin(now / 520) * 0.03, 0);
      model.rotation.y = yaw + Math.sin(now / 1400) * 0.12;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  // 快門合成合照
  modal.querySelector('.gm-ar-shutter').addEventListener('click', () => {
    playSfx('shutter');
    const outW = 720, outH = 960;
    const out = document.createElement('canvas');
    out.width = outW; out.height = outH;
    const ctx = out.getContext('2d');

    if (video.videoWidth && !video.hidden) {
      const vw = video.videoWidth, vh = video.videoHeight;
      const scale = Math.max(outW / vw, outH / vh);
      const dw = vw * scale, dh = vh * scale;
      ctx.drawImage(video, (outW - dw) / 2, (outH - dh) / 2, dw, dh);
    } else {
      const g = ctx.createLinearGradient(0, 0, 0, outH);
      g.addColorStop(0, '#CFE3EE'); g.addColorStop(0.65, '#F3EEE2'); g.addColorStop(1, '#D8CEB8');
      ctx.fillStyle = g; ctx.fillRect(0, 0, outW, outH);
    }
    // 疊加 3D 畫布
    const cw = cv.width, ch = cv.height;
    const cScale = Math.max(outW / cw, outH / ch);
    ctx.drawImage(cv, (outW - cw * cScale) / 2, (outH - ch * cScale) / 2, cw * cScale, ch * cScale);

    // 繪本風浮水印條
    ctx.fillStyle = 'rgba(36, 52, 42, 0.78)';
    ctx.fillRect(0, outH - 86, outW, 86);
    ctx.fillStyle = '#F7DF9C';
    ctx.font = 'bold 24px "Noto Sans TC", sans-serif';
    ctx.fillText(`MiTu 謎途 AR・${spotName}`, 28, outH - 46);
    ctx.fillStyle = '#FBF8F0';
    ctx.font = '16px "Noto Sans TC", sans-serif';
    ctx.fillText(new Date().toLocaleDateString('zh-TW'), 28, outH - 18);

    lastDataUrl = out.toDataURL('image/jpeg', 0.9);
    const bName = currentId === '__me__' ? '3D 小人' : (BUDDY_STYLES.find((x) => x.id === currentId)?.name || '獅仔');
    saveArPhotoRecord(spotName, bName, lastDataUrl);
    previewImg.src = lastDataUrl;
    preview.hidden = false;
    onToast?.('已拍下 AR 合照！');
  });

  preview.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-ar-act]')?.dataset.arAct;
    if (act === 'retake') { preview.hidden = true; return; }
    if (act === 'share' && lastDataUrl) {
      const res = await fetch(lastDataUrl);
      const blob = await res.blob();
      if (navigator.canShare) {
        try {
          const f = new File([blob], `mitu-ar-${Date.now()}.jpg`, { type: 'image/jpeg' });
          if (navigator.canShare({ files: [f] })) {
            await navigator.share({ files: [f], title: `MiTu AR 合照・${spotName}` });
            return;
          }
        } catch (err) {}
      }
      const a = document.createElement('a');
      a.href = lastDataUrl; a.download = `mitu-ar-${Date.now()}.jpg`;
      document.body.appendChild(a); a.click(); a.remove();
      onToast?.('已下載 AR 合照！');
    }
  });

  function close() {
    stopped = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    if (stream) stream.getTracks().forEach((t) => t.stop());
    renderer.dispose();
    modal.remove();
  }
  modal.querySelector('.gm-ar-close').addEventListener('click', close);
}
