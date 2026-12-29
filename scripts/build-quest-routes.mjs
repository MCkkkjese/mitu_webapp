/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  產生全台範例地標任務 → js/quest-routes.js（不要手改產生的檔案，要改規則改這裡再重跑：node scripts/build-quest-routes.mjs）
  - 每個縣市 2～3 條，赤嵌樓附近 4 條；每條 4 站，站和站之間走得到，照片都能做輪廓比對（文化資產局）
  - 線索、故事只用文化資產局的官方介紹改寫（把答案遮起來）和算出來的方向距離，不自己編內容；每站附出處
  - 走路路線：FOSSGIS 的 OSRM（OpenStreetMap），一秒一次，慢慢抓
*/
import fs from 'node:fs';
import { distM } from '../js/quests.js';
import { COUNTY, KIND, tidy, usable, makeStops, round } from '../js/quest-maker.js';

const items = JSON.parse(fs.readFileSync('data/game/heritage.json')).items;
const ok = usable(items);

let seed = 20261229;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const used = new Set();
function build(pool, start, step = 750, want = 4) { // 從起點往外找
  const out = [start], near = (p) => out.every((q) => distM(q.at, p.at) > 95);
  while (out.length < want) {
    const c = out.at(-1), list = pool.filter((x) => !used.has(x.id) && !out.includes(x) && distM(c.at, x.at) < step && near(x));
    if (!list.length) return null;
    list.sort((a, b) => (distM(c.at, a.at) + (out.some((o) => o.kind === a.kind) ? 160 : 0)) - (distM(c.at, b.at) + (out.some((o) => o.kind === b.kind) ? 160 : 0)));
    out.push(list[Math.floor(rnd() * Math.min(2, list.length))]);
  }
  return out;
}
const len = (s) => s.slice(1).reduce((a, x, i) => a + distM(s[i].at, x.at), 0);
function choose(pool, n, center = null, within = 1e9, step = 750, want = 4) {
  const out = [];
  while (out.length < n) {
    let best = null;
    for (const s of pool.filter((x) => !used.has(x.id) && (!center || distM(center, x.at) < within))) for (let k = 0; k < 3; k++) {
      const r = build(pool, s, step, want);
      if (!r) continue;
      const L = len(r), score = new Set(r.map((x) => x.kind)).size * 260 - Math.abs(L - 1150) * 0.35 + rnd() * 120 - (out.some((o) => distM(o[0].at, r[0].at) < 900) && !center ? 700 : 0);
      if (!best || score > best.score) best = { r, score };
    }
    if (!best) break;
    best.r.forEach((x) => used.add(x.id)); out.push(best.r);
  }
  return out;
}
const names = new Set();
const RARE = ['lighthouse', 'theater', 'station', 'gate', 'church', 'bridge', 'fort', 'factory', 'school', 'shophouse', 'japanese', 'hall', 'temple', 'courtyard', 'mansion', 'museum', 'monument']; // 越前面越有特色，拿來取名
function nameOf(r, county) {
  const town = (tidy(r[0].a).match(/^.{2}[市縣](.{1,3}?[區鄉鎮市])/) || [])[1] || county, city = county.replace(/[市縣]$/, '');
  const t = town === '中西區' ? '府城' : town.length < 3 ? city + town : town.replace(/[區鄉鎮市]$/, ''), kinds = RARE.filter((k) => r.some((x) => x.kind === k));
  for (const theme of [...kinds.map((k) => KIND[k][2]), '古蹟散步', '老城探險', '時光散步', '舊時光尋寶']) if (!names.has(t + theme)) { names.add(t + theme); return [t + theme, town]; }
  return [`${t}古蹟散步 ${names.size}`, town];
}
async function walk(s) {
  await new Promise((r) => setTimeout(r, 1050));
  try {
    const j = await (await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${s.map((x) => x.at.join()).join(';')}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(15000) })).json(), r = j.routes[0], c = r.geometry.coordinates, k = Math.max(1, Math.ceil(c.length / 45));
    return { route: c.filter((_, i) => i % k === 0 || i === c.length - 1).map(round), m: r.distance };
  } catch (e) { return { route: s.map((x) => round(x.at)), m: len(s) * 1.3 }; }
}
const routes = [];
const jobs = [['chihkan', '台南市', choose(ok.filter((x) => x.a.startsWith('臺南市')), 4, [120.2026, 22.9975], 700)]];
for (const [id, name, full] of COUNTY) {
  const pool = ok.filter((x) => tidy(x.a).replace(/^台/, '臺').startsWith(full)), list = choose(pool, 3);
  if (list.length < 2) list.push(...choose(pool, 2 - list.length, null, 1e9, 1500, 3)); // 古蹟比較分散的縣市：站少一點、走遠一點
  if (list.length < 2) list.push(...choose(pool, 2 - list.length, null, 1e9, 2600, 3));
  jobs.push([id, name, list]);
}
for (const [id, county, list] of jobs) for (const [i, r] of list.entries()) {
  const [name, town] = nameOf(r, county), w = await walk(r);
  if (w.m > 9000) continue; // 直線近但要繞很遠
  routes.push({ id: `${id}-${i + 1}`, ready: true, auto: true, name, area: `${county}${town}`, km: +(w.m / 1000).toFixed(1), minutes: Math.round(w.m / 72), color: '#B5482E',
    stops: makeStops(r, town), route: w.route });
}
fs.writeFileSync('js/quest-routes.js', `/*\n  ⚠️ 這個檔案是產生出來的，不要手改：node scripts/build-quest-routes.mjs\n  全台範例地標任務 ${routes.length} 條。地點、照片、介紹：文化部文化資產局（政府資料開放授權）；路線：© OpenStreetMap 貢獻者（ODbL）\n*/\nexport default [\n${routes.map((r) => JSON.stringify(r)).join(',\n')}\n];\n`);
console.log(routes.length, '條', Math.round(fs.statSync('js/quest-routes.js').size / 1024), 'KB');
const by = {}; for (const r of routes) (by[r.area.slice(0, 3)] ||= []).push(`${r.name} ${r.km}km`); for (const [k, v] of Object.entries(by)) console.log(k, v.join('、'));
