/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 好友資訊卡的 3D 合照：好友站中間，稀有度最高的幾隻獅仔圍在身邊
  - 全部卡片共用一個隱藏的 WebGL 畫布，一張一張拍成圖片；拍完 5 秒沒事就把記憶體還給手機
  - 獅仔沒有另外存稀有度，用「多難遇到」分：節日、機場限定（特定日子或地點才有）＞縣市限定（到當地才有）＞全台通用
  - 好友頁（src/pages/Friends.jsx）需要時才載入這支
*/
import * as THREE from './vendor/three/three.module.js';
import { buildAvatar, buildBuddy, buddyStyle, COUNTY_NAMES } from './avatar3d.js';
import { isBaked, dropLion } from './lions3d.js';
import { petLv } from './my-lions.js';

export const MAX_AROUND = 6;
const W = 420, H = 480;

const rankOf = (st) => (st.county === 'festival' || st.county === 'airport' ? 3 : st.county === 'community' ? 1 : 2);
export function lionInfo(id) {
  const st = buddyStyle(id);
  if (!st) return null;
  const rank = rankOf(st);
  return { id, rank, name: st.name.replace(/^[^・]+・/, ''),
    from: st.county === 'festival' ? '節日限定' : st.county === 'airport' ? '機場限定' : rank === 2 ? `${COUNTY_NAMES[st.county]}限定` : '全台通用' };
}
// 稀有的排前面；一樣稀有的，等級高的、比較晚遇到的在前
export function topLions(list, pets = {}, n = MAX_AROUND) {
  return [...new Set(list || [])].map((id, i) => ({ id, i, r: buddyStyle(id) ? rankOf(buddyStyle(id)) : 0, lv: petLv(pets?.[id]) }))
    .filter((x) => x.r).sort((a, b) => b.r - a.r || b.lv - a.lv || b.i - a.i).slice(0, n).map((x) => x.id);
}

// 最稀有的站最前面中間，其他依序往兩旁、後面排：[x, z, 大小]
const SPOTS = [[0, 1.0, 0.92], [-0.62, 0.72, 0.84], [0.62, 0.72, 0.84], [-0.84, 0.02, 0.84], [0.84, 0.02, 0.84], [-0.66, -0.7, 0.84]];

let rig = null, idle = 0;
function getRig() {
  clearTimeout(idle);
  if (!rig) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#FFF8EA', '#9BAF9F', 1.6));
    const sun = new THREE.DirectionalLight('#FFFFFF', 1.5);
    sun.position.set(2, 4, 3);
    scene.add(sun);
    const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 30);
    cam.position.set(0, 1.8, 5.35);
    cam.lookAt(0, 0.74, 0);
    rig = { renderer, scene, cam };
  }
  return rig;
}
function restSoon() {
  clearTimeout(idle);
  idle = setTimeout(() => { rig?.renderer.dispose(); rig?.renderer.forceContextLoss(); rig = null; }, 5000);
}

const cache = new Map();
let line = Promise.resolve();
const breathe = () => new Promise((r) => setTimeout(r, 16)); // 每做一隻就讓手機喘一下，滑動才不會卡

export function friendScene(look, lions) {
  const key = JSON.stringify([look, lions]);
  if (!cache.has(key)) {
    const job = line.then(() => shoot(look, lions));
    line = job.catch(() => {});
    cache.set(key, job);
    job.catch(() => cache.delete(key));
  }
  return cache.get(key);
}

async function shoot(look, lions) {
  const group = new THREE.Group(), drop = [];
  const me = buildAvatar(Object.assign({ hat: false }, look));
  group.add(me);
  try {
    for (const [i, id] of lions.slice(0, SPOTS.length).entries()) {
      await breathe();
      const [x, z, s] = SPOTS[i];
      if (!isBaked(id, true)) drop.push(id);
      const m = buildBuddy(id, true);
      m.position.set(x, 0, z);
      m.rotation.y = -x * 0.35;
      m.scale.setScalar(s);
      group.add(m);
    }
    await breathe();
    const { renderer, scene, cam } = getRig();
    scene.add(group);
    try {
      renderer.render(scene, cam);
      const url = renderer.domElement.toDataURL('image/webp', 0.86);
      return url.startsWith('data:image/webp') ? url : renderer.domElement.toDataURL('image/png');
    } finally { scene.remove(group); }
  } finally {
    drop.forEach((id) => dropLion(id, true));
    me.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    restSoon();
  }
}
