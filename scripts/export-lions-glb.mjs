/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 將全部 3D 獅仔匯出成 Blender 可直接匯入的 .glb (glTF 2.0) 檔案
  用法：node scripts/export-lions-glb.mjs
  輸出：exports/lions/縣市名/編號_名稱.glb（全台通用款在「全台通用」資料夾）
  加上 --all 會多做一個全部排排站的總檔（用簡化版模型，檔案很大）
*/
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from '../js/vendor/three/three.module.js';
import { BUDDY_STYLES, COUNTY_NAMES, buildBuddy, countyBuddies } from '../js/avatar3d.js';

const OUT_DIR = path.resolve('exports/lions');
fs.mkdirSync(OUT_DIR, { recursive: true });

// 將 THREE.Object3D 轉成標準 glTF 2.0 二進位 (.glb)，保留每個幾何物件的層級與顏色
function toGLB(root) {
  root.updateMatrixWorld(true);

  const materials = [];
  const matMap = new Map();
  const meshes = [];
  const nodes = [];
  const bufferViews = [];
  const accessors = [];
  const binChunks = [];
  let byteOffset = 0;

  function pad4(buf) {
    const rem = buf.length % 4;
    if (!rem) return buf;
    return Buffer.concat([buf, Buffer.alloc(4 - rem)]);
  }

  function addAccessor(typedArr, componentType, type, target, computeMinMax) {
    const raw = Buffer.from(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
    const padded = pad4(raw);
    const bvIdx = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: raw.length,
      target,
    });
    binChunks.push(padded);
    byteOffset += padded.length;

    const acc = {
      bufferView: bvIdx,
      componentType,
      count: type === 'SCALAR' ? typedArr.length : typedArr.length / 3,
      type,
    };
    if (computeMinMax) {
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < typedArr.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          if (typedArr[i + k] < min[k]) min[k] = typedArr[i + k];
          if (typedArr[i + k] > max[k]) max[k] = typedArr[i + k];
        }
      }
      acc.min = min;
      acc.max = max;
    }
    const idx = accessors.length;
    accessors.push(acc);
    return idx;
  }

  function getMatIndex(mat) {
    const c = mat?.color || new THREE.Color(0xffffff);
    const key = `${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)}`;
    if (matMap.has(key)) return matMap.get(key);
    const idx = materials.length;
    materials.push({
      name: `mat_${c.getHexString()}`,
      pbrMetallicRoughness: {
        baseColorFactor: [c.r, c.g, c.b, 1.0],
        metallicFactor: 0.0,
        roughnessFactor: 0.78,
      },
    });
    matMap.set(key, idx);
    return idx;
  }

  const rootChildren = [];
  let partIdx = 0;

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    const geo = obj.geometry.clone(); // 保留共用頂點（index），檔案小很多
    geo.applyMatrix4(obj.matrixWorld);
    if (!geo.attributes.normal) geo.computeVertexNormals();

    const posAttr = geo.attributes.position;
    const normAttr = geo.attributes.normal;
    if (!posAttr || !normAttr) return;

    const pos = new Float32Array(posAttr.array);
    const norm = new Float32Array(normAttr.array);
    const posAcc = addAccessor(pos, 5126, 'VEC3', 34962, true);
    const normAcc = addAccessor(norm, 5126, 'VEC3', 34962, false);

    const idxAcc = geo.index ? addAccessor(new Uint32Array(geo.index.array), 5125, 'SCALAR', 34963, false) : undefined;

    const meshIdx = meshes.length;
    meshes.push({
      name: `part_${partIdx++}`,
      primitives: [{
        attributes: { POSITION: posAcc, NORMAL: normAcc },
        ...(idxAcc === undefined ? {} : { indices: idxAcc }),
        material: getMatIndex(obj.material),
      }],
    });
    const nodeIdx = nodes.length;
    nodes.push({ name: `part_${partIdx}`, mesh: meshIdx });
    rootChildren.push(nodeIdx);
  });

  const sceneNodeIdx = nodes.length;
  nodes.push({ name: root.name || 'Lion', children: rootChildren });

  const gltf = {
    asset: { version: '2.0', generator: 'MiTu-3D-Exporter' },
    scene: 0,
    scenes: [{ nodes: [sceneNodeIdx] }],
    nodes,
    meshes,
    materials,
    bufferViews,
    accessors,
    buffers: [{ byteLength: byteOffset }],
  };

  const jsonBuf = pad4(Buffer.from(JSON.stringify(gltf), 'utf8'));
  // glTF JSON chunk must be padded with spaces (0x20), not 0x00
  const rawJson = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonRem = rawJson.length % 4;
  const jsonChunk = jsonRem ? Buffer.concat([rawJson, Buffer.alloc(4 - jsonRem, 0x20)]) : rawJson;
  const binBuf = Buffer.concat(binChunks);

  const totalLen = 12 + 8 + jsonChunk.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546C67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonChunk.length, 0);
  jsonHdr.writeUInt32LE(0x4E4F534A, 4); // 'JSON'

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binBuf.length, 0);
  binHdr.writeUInt32LE(0x004E4942, 4); // 'BIN\0'

  return Buffer.concat([header, jsonHdr, jsonChunk, binHdr, binBuf]);
}

const clean = (s) => s.replace(/[・\/\\:*?"<>|]/g, '_');
for (const county of ['community', 'festival', 'airport', ...Object.keys(COUNTY_NAMES)]) {
  const dir = path.join(OUT_DIR, COUNTY_NAMES[county] || { community: '全台通用', festival: '節日限定', airport: '機場限定' }[county]);
  fs.mkdirSync(dir, { recursive: true });
  countyBuddies(county).forEach((st, i) => {
    const lion = buildBuddy(st.id);
    lion.name = st.name;
    fs.writeFileSync(path.join(dir, `${String(i + 1).padStart(2, '0')}_${clean(st.name.replace(/^[^・]+・/, ''))}.glb`), toGLB(lion));
  });
}
console.log(`Exported ${BUDDY_STYLES.length} lions to ${OUT_DIR}`);

if (process.argv.includes('--all')) {
  const allGroup = new THREE.Group();
  allGroup.name = 'MiTu_All_Lions';
  BUDDY_STYLES.forEach((st, i) => { // 18 欄
    const lion = buildBuddy(st.id, true);
    lion.name = st.name;
    lion.position.set((i % 18 - 8.5) * 0.9, 0, (Math.floor(i / 18) - 5.5) * 0.9);
    allGroup.add(lion);
  });
  fs.writeFileSync(path.join(OUT_DIR, 'ALL_獅仔排排站.glb'), toGLB(allGroup));
}
