/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 遊戲地圖資料整理腳本（在自己電腦上跑，不會放進 App 裡執行）

  用法（在專案根目錄）：
    node scripts/build-game-data.mjs              全部重抓
    node scripts/build-game-data.mjs --skip-osm   老店家不重抓（公開的 OSM 伺服器常塞車；
                                                  老店家改用 scripts/osm-oldshops.py 從台灣資料檔產生）

  會產生：
    data/game/heritage.json    古蹟／歷史建築／紀念建築／史蹟（文化部文化資產局開放資料）
    data/game/places.json      文化地點＋地標（交通部觀光署 觀光資訊資料庫・景點）
    data/game/oldshops.json    老地方店家（OpenStreetMap，用店名關鍵字＋開業年份篩選）
    data/game/map-style.json   謎途風格的地圖樣式（以 OpenFreeMap positron 為底改色）

  政府資料更新時，重新跑一次再推上 GitHub 即可。需要 Node 18 以上與 macOS 內建的 unzip。
*/
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';

const OUT = path.resolve('data/game');
const TMP = path.join(tmpdir(), 'mitu-game-data');
await mkdir(OUT, { recursive: true });
await mkdir(TMP, { recursive: true });

const r5 = (n) => Math.round(Number(n) * 1e5) / 1e5;
const short = (s, n = 90) => {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n) + '…' : s;
};
const inTaiwan = (lat, lng) => lat > 21.8 && lat < 26.5 && lng > 118 && lng < 122.2;

async function getJson(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(240000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = (await res.text()).replace(/^﻿/, '');
      return JSON.parse(text);
    } catch (e) {
      if (i >= tries) throw new Error(`${url}：${e.message}`);
      console.log(`  重試 ${url}（${e.message}）`);
    }
  }
}

/* ========== 1. 文化資產局：古蹟類 ========== */
const BOCH = [
  ['1.1', '古蹟'],
  ['1.2', '歷史建築'],
  ['1.4', '紀念建築'],
  ['3.2', '史蹟'],
];
const heritage = [];
for (const [code, label] of BOCH) {
  console.log(`下載 文資局 ${label}…`);
  const list = await getJson(`https://data.boch.gov.tw/opendata/v2/assetsCase/${code}.json`);
  for (const c of list) {
    const lat = Number(c.latitude), lng = Number(c.longitude);
    if (!inTaiwan(lat, lng)) continue;
    const ad = (c.addresses || [])[0] || {};
    heritage.push({
      id: 'h' + c.caseId,
      n: c.caseName,
      c: c.assetsClassifyName || label,
      t: (c.assetsTypes || []).map((t) => t.name).join('、'),
      a: [ad.cityName, ad.distName, ad.address].filter(Boolean).join(''),
      lat: r5(lat), lng: r5(lng),
      img: c.representImage?.transform?.c || c.representImage?.original || '',
      url: c.caseUrl || '',
      d: short(c.pastHistory),
    });
  }
}
console.log(`  古蹟類共 ${heritage.length} 筆`);

/* ========== 2. 觀光署：景點 → 文化地點／地標 ========== */
// 觀光資料標準的景點分類代碼（AttractionClasses）
const CULTURE = new Set([1, 4, 5, 22, 25]);   // 文化、廟宇、藝術、客家／老街、文化館
const LANDMARK = new Set([2, 6, 8, 11, 12, 18, 20, 23]); // 林業文化、特產、國家風景區、自然風景、遊憩、其他、主題樂園、鐵道
console.log('下載 觀光署 景點…');
const zip = path.join(TMP, 'attraction.zip');
const res = await fetch('https://media.taiwan.net.tw/XMLReleaseAll_public/v2.0/Zh_tw/Attraction-json.zip', { signal: AbortSignal.timeout(240000) });
if (!res.ok) throw new Error('觀光署景點下載失敗 HTTP ' + res.status);
await writeFile(zip, Buffer.from(await res.arrayBuffer()));
execFileSync('unzip', ['-o', '-q', zip, '-d', path.join(TMP, 'attraction')]);
const attr = JSON.parse((await readFile(path.join(TMP, 'attraction', 'AttractionList.json'), 'utf8')).replace(/^﻿/, '')).Attractions;

// 跟古蹟重複的（80 公尺內）就不再標，避免同一個地方兩個標記
const grid = new Map();
const key = (lat, lng) => `${Math.floor(lat * 200)},${Math.floor(lng * 200)}`;
for (const h of heritage) {
  const k = key(h.lat, h.lng);
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k).push(h);
}
function meters(aLat, aLng, bLat, bLng) {
  const dy = (aLat - bLat) * 111320, dx = (aLng - bLng) * 111320 * Math.cos((aLat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}
function nearHeritage(lat, lng) {
  const gy = Math.floor(lat * 200), gx = Math.floor(lng * 200);
  for (let y = gy - 1; y <= gy + 1; y++)
    for (let x = gx - 1; x <= gx + 1; x++)
      for (const h of grid.get(`${y},${x}`) || []) if (meters(lat, lng, h.lat, h.lng) < 80) return true;
  return false;
}

const places = [];
for (const a of attr) {
  const lat = Number(a.PositionLat), lng = Number(a.PositionLon);
  if (!inTaiwan(lat, lng)) continue;
  const cls = a.AttractionClasses || [];
  const kind = cls.some((c) => CULTURE.has(c)) ? 'culture' : cls.some((c) => LANDMARK.has(c)) ? 'landmark' : '';
  if (!kind) continue;
  if (nearHeritage(lat, lng)) continue;
  const p = a.PostalAddress || {};
  places.push({
    id: 'p' + a.AttractionID.replace(/^Attraction_/, ''),
    n: a.AttractionName,
    k: kind,
    a: [p.City, p.Town, p.StreetAddress].filter(Boolean).join(''),
    lat: r5(lat), lng: r5(lng),
    img: (a.Images || [])[0]?.URL || '',
    url: a.WebsiteURL || '',
    d: short(a.Description),
  });
}
console.log(`  文化地點 ${places.filter((p) => p.k === 'culture').length} 筆、地標 ${places.filter((p) => p.k === 'landmark').length} 筆`);

/* ========== 3. OpenStreetMap：老地方店家 ========== */
// OSM 沒有「老店」分類：用店名關鍵字（老店、百年、古早…）或開業年份（1979 年以前）篩選
const KW = '老店|百年|古早|老字號|老牌|本舖|本鋪|老舖|創始|祖傳|傳統|老味道';
const OLD = '^(1[0-8][0-9]{2}|19[0-7][0-9])';
const FOOD = 'restaurant|cafe|fast_food|ice_cream|food_court|bar|pub';
// 全台一次查容易逾時：切成小格子一格一格查，結果再合併
const TILES = [];
for (let lat = 21.8; lat < 26.5; lat += 0.6)
  for (const [w, e] of [[118, 120], [120, 121], [121, 122.2]])
    TILES.push(`${lat.toFixed(1)},${w},${Math.min(lat + 0.6, 26.5).toFixed(1)},${e}`);
const QUERIES = TILES.map((BB) => `
  nwr["shop"]["name"~"${KW}"](${BB});
  nwr["amenity"~"${FOOD}"]["name"~"${KW}"](${BB});
  nwr["shop"]["start_date"~"${OLD}"](${BB});
  nwr["amenity"~"${FOOD}"]["start_date"~"${OLD}"](${BB});`);
const OVERPASS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
async function overpass(q) {
  const body = new URLSearchParams({ data: `[out:json][timeout:90];(${q});out center tags;` });
  // 免費伺服器很忙：失敗就等久一點再換下一台重試（最多 3 輪）
  for (const [i, url] of [...OVERPASS, ...OVERPASS, ...OVERPASS].entries()) {
    await new Promise((ok) => setTimeout(ok, i < 1 ? 2000 : 15000));
    try {
      const r = await fetch(url, { method: 'POST', body, headers: { 'User-Agent': 'MiTu-game-data/1.0' }, signal: AbortSignal.timeout(240000) });
      const text = await r.text();
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = JSON.parse(text);
      if (Array.isArray(j.elements)) return j.elements;
      console.log(`  ${new URL(url).host} 失敗：`, j.error || j.remark || '沒有資料');
    } catch (e) { console.log(`  ${new URL(url).host} 失敗：`, e.message.slice(0, 80)); }
  }
  return null;
}
const osm = [];
const failed = [];
// 加 --skip-osm 就不查 Overpass，保留現有的 oldshops.json（例如改用 scripts/osm-oldshops.py 產生）
const SKIP_OSM = process.argv.includes('--skip-osm');
for (const [i, q] of (SKIP_OSM ? [] : QUERIES.entries())) {
  console.log(`下載 OSM 老店家（${i + 1}/${QUERIES.length}）…`);
  const got = await overpass(q);
  if (got) osm.push(...got); else failed.push(TILES[i]);
}
if (failed.length) console.log(`⚠️ 有 ${failed.length} 個區塊抓不到（${failed.join(' / ')}），之後重跑一次腳本就會補上`);
const SHOP_ZH = {
  restaurant: '餐廳', cafe: '咖啡・茶', fast_food: '小吃', ice_cream: '冰品', food_court: '美食街', bar: '酒吧', pub: '酒館',
  bakery: '餅舖', pastry: '糕餅', confectionery: '糖果・甜點', tea: '茶行', coffee: '咖啡', beverages: '飲料',
  convenience: '雜貨', clothes: '服飾', tailor: '裁縫', hardware: '五金', herbalist: '中藥', chemist: '藥房',
  books: '書店', stationery: '文具', craft: '工藝', seafood: '海產', butcher: '肉舖', deli: '熟食', greengrocer: '蔬果',
};
const oldshops = [];
const seen = new Set();
for (const e of osm) {
  const t = e.tags || {};
  const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
  if (!t.name || !inTaiwan(lat, lng)) continue;
  const k = t.name + key(lat, lng);
  if (seen.has(k)) continue;
  seen.add(k);
  const kind = t.shop || t.amenity;
  oldshops.push({
    id: 'o' + e.type[0] + e.id,
    n: t['name:zh'] || t.name,
    t: SHOP_ZH[kind] || '店家',
    y: (t.start_date || '').slice(0, 4),
    a: [t['addr:city'], t['addr:district'], t['addr:street'], t['addr:housenumber'] && t['addr:housenumber'] + '號'].filter(Boolean).join(''),
    lat: r5(lat), lng: r5(lng),
    url: `https://www.openstreetmap.org/${e.type}/${e.id}`,
  });
}
console.log(`  老店家 ${oldshops.length} 筆`);

/* ========== 4. 地圖樣式：OpenFreeMap positron 改成謎途配色 ========== */
console.log('下載 OpenFreeMap 樣式…');
const style = await getJson('https://tiles.openfreemap.org/styles/positron');
const C = {
  bg: '#F3EEE2', park: '#DCE6DE', wood: '#D3DFD3', water: '#BCD5D0', resi: '#EEE8DA',
  building: '#E6DECB', buildingLine: '#D9CFB8', minor: '#FBF8F0', majorIn: '#FFFDF7', casing: '#E2DACA',
  motorIn: '#F4E4C4', motorCase: '#E3CDA0', rail: '#CDC3AE', boundary: '#C4B89C',
  text: '#5E625C', place: '#24342A', waterText: '#4E7A74', halo: '#F8F4EA',
};
const NAME = ['coalesce', ['get', 'name:zh-Hant'], ['get', 'name'], ['get', 'name_en']];
const DROP = /shield|^aeroway|label_country|airport/;
style.layers = style.layers.filter((l) => !DROP.test(l.id) && l.source !== 'ne2_shaded');
delete style.sources.ne2_shaded;
for (const l of style.layers) {
  const p = (l.paint ||= {});
  const id = l.id;
  if (id === 'background') p['background-color'] = C.bg;
  else if (id === 'park') { p['fill-color'] = C.park; p['fill-opacity'] = 1; }
  else if (id === 'water') p['fill-color'] = C.water;
  else if (id === 'landcover_wood') { p['fill-color'] = C.wood; p['fill-opacity'] = 0.8; }
  else if (id === 'landuse_residential') p['fill-color'] = C.resi;
  else if (id === 'building') { p['fill-color'] = C.building; p['fill-outline-color'] = C.buildingLine; }
  else if (id === 'waterway') p['line-color'] = C.water;
  else if (/motorway.*inner/.test(id)) p['line-color'] = C.motorIn;
  else if (/motorway.*casing/.test(id)) p['line-color'] = C.motorCase;
  else if (/major_inner/.test(id)) p['line-color'] = C.majorIn;
  else if (/casing/.test(id)) p['line-color'] = C.casing;
  else if (/highway_minor|highway_path|subtle|road_pier/.test(id)) p['line-color'] = C.minor;
  else if (/^railway/.test(id) && !/dashline/.test(id)) p['line-color'] = C.rail;
  else if (/^boundary/.test(id)) p['line-color'] = C.boundary;
  if (l.type === 'symbol' && l.layout?.['text-field']) {
    l.layout['text-field'] = NAME;
    p['text-halo-color'] = C.halo;
    p['text-halo-width'] = 1.4;
    p['text-color'] = /^label_/.test(id) ? C.place : /water/.test(id) ? C.waterText : C.text;
  }
}
await writeFile(path.join(OUT, 'map-style.json'), JSON.stringify(style));

/* ========== 寫檔 ========== */
const meta = { updated: new Date().toISOString().slice(0, 10) };
await writeFile(path.join(OUT, 'heritage.json'), JSON.stringify({ ...meta, source: '文化部文化資產局（政府資料開放授權條款第 1 版）', items: heritage }));
await writeFile(path.join(OUT, 'places.json'), JSON.stringify({ ...meta, source: '交通部觀光署 觀光資訊資料庫（政府資料開放授權條款第 1 版）', items: places }));
// 全部抓不到（或 --skip-osm）就保留舊檔，不要用空資料蓋掉
if (!SKIP_OSM && failed.length < TILES.length)
  await writeFile(path.join(OUT, 'oldshops.json'), JSON.stringify({ ...meta, source: '© OpenStreetMap 貢獻者（ODbL）', items: oldshops }));
else console.log('  保留現有的 oldshops.json（OSM 伺服器很忙時，可改用 python3 scripts/osm-oldshops.py）');
await rm(TMP, { recursive: true, force: true });
console.log('完成！檔案在 data/game/');
