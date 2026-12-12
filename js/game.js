/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 遊戲地圖（game.html）

  模式：game.html = 繼續冒險（府城暗號關卡）；game.html?mode=free = 新遊戲（自由探索）；加 &demo=1 = 示範模式
  - 地圖：MapLibre GL JS（js/vendor/maplibre/）＋ OpenFreeMap 圖磚，樣式 data/game/book-style.json（何彥緻分支：繪本風畫法＋主題色）
  - 地點：data/game/ 的 heritage.json（古蹟）、places.json（文化地點／地標）、oldshops.json（老店家）
  - 3D 小人＋小夥伴獅仔：js/avatar3d.js（Three.js），外觀讀 localStorage 的 mitu-profile.look
  - 大廳：js/game-lobby.js（開場動畫 → 選 AI 隊員 → 匹配，順便下載離線地圖）；網址有 resume=1 就跳過
  - 計分板：分數由收藏算出來（scoreOf），AI 隊員每隔一陣子在附近「找到東西」加分
  - 腳印：每走約 8 公尺留一個，台灣形狀（金）和 Logo M（綠）交替，存在 localStorage 的 mitu-trail
    最近 60 步是完整圖示（越舊越淡），更早的變成小圓點；走回同一個地方會取代舊腳印，不會疊在一起
  - 路邊收集：記憶碎片（走到地點 30 公尺內）、老物件／謎題線索卡／小夥伴（路上隨機出現，每天換一批）
    收藏存在 localStorage 的 mitu-game
  - 導航：FOSSGIS 的 OSRM 步行路線（routing.openstreetmap.de，免費、不用金鑰），路線畫在我們的地圖上
  - 離線：sw.js 會把看過的地圖圖磚存起來；「下載這一區」預先抓周圍 3 公里；繼續冒險會自動下載關卡範圍
  - 沒有定位（或 demo=1）時是示範模式：點地圖任一處，小人會自己沿著路走過去
*/
import * as maplibregl from './vendor/maplibre/maplibre-gl.mjs';
import { createAvatarStage, BUDDY_STYLES, COMMUNITY_IDS, renderBuddyThumbnails, createBuddyUnlockStage } from './avatar3d.js';
import { addFog, markVisited } from './fog.js';
import { ROSTER } from './game-lobby.js';
import { ICONS, iconUrl, stampIcon, GOLD, GREEN, CREAM } from './game-icons.js';
import { getTransitConfig, saveTransitConfig, startMotionSensor, requestMotionPermission, getMotionState, refreshTdxBuses, classifyMovement } from './transit.js';
import { playSfx } from './sfx.js';
import { shareOrDownloadCard } from './share-card.js';
import { openArPhotoModal } from './ar-photo.js';

const $ = (id) => document.getElementById(id);

/* ========== 螢幕高度 ========== */
// 量高度的 fitScreen() 在 js/game-boot.js（大廳一打開就要對）；這裡只在高度變了之後讓地圖重新量一次
let fitTarget = null;
addEventListener('mitu-fit', () => fitTarget?.resize());
const params = new URLSearchParams(location.search);
// home＝主頁（沒有大廳，一打開就是小人＋附近地點＋迷霧，和自由探索一樣用 GPS）；free＝新遊戲；quest＝關卡
const MODE = window.MITU_MODE === 'home' ? 'home' : (params.get('mode') === 'free' ? 'free' : 'quest');
const FREE = MODE !== 'quest';
sessionStorage.setItem('mitu-game-mode', MODE);
const QUEST = { id: 'fucheng', name: '府城暗號', sub: '第 3 關', center: [120.2025, 22.9975] };
const DEFAULT_CENTER = QUEST.center; // 台南 赤崁樓
const inTaiwan = ([lng, lat]) => lat > 21.8 && lat < 26.5 && lng > 118 && lng < 122.2;

const KINDS = {
  heritage: { label: '古蹟', glyph: '古', color: '#7A5437', source: '資料：文化部文化資產局（政府資料開放授權）' },
  culture:  { label: '文化地點', glyph: '文', color: '#3E6B4F', source: '資料：交通部觀光署 觀光資訊資料庫（政府資料開放授權）' },
  landmark: { label: '地標', glyph: '標', color: '#C08A2E', source: '資料：交通部觀光署 觀光資訊資料庫（政府資料開放授權）' },
  oldshop:  { label: '老店家', glyph: '店', color: '#2C4F3A', source: '資料：© OpenStreetMap 貢獻者（ODbL）' },
};
// 路邊撿到的老物件（原創清單，可以自己增加）
const OLD_ITEMS = ['彈珠汽水瓶', '鐵皮糖果罐', '老火車票', '花磚碎片', '竹蜻蜓', '紅龜粿印模', '布袋戲偶', '黑膠唱片', '老郵票', '搪瓷杯', '麥芽糖罐', '古早味汽水蓋'];
const OLD_ITEM_ICONS = {
  '彈珠汽水瓶': 'icons/game/items/marble-soda.png',
  '鐵皮糖果罐': 'icons/game/items/candy-tin.png',
  '老火車票': 'icons/game/items/train-ticket.png',
  '花磚碎片': 'icons/game/items/floral-tile.png',
  '竹蜻蜓': 'icons/game/items/bamboo-copter.png',
  '紅龜粿印模': 'icons/game/items/turtle-mold.png',
  '布袋戲偶': 'icons/game/items/glove-puppet.png',
  '黑膠唱片': 'icons/game/items/vinyl-record.png',
  '老郵票': 'icons/game/items/old-stamp.png',
  '搪瓷杯': 'icons/game/items/enamel-mug.png',
  '麥芽糖罐': 'icons/game/items/maltose-jar.png',
  '古早味汽水蓋': 'icons/game/items/bottle-cap.png',
};
const CLUES_PER_PUZZLE = 5;
const MAX_BUDDIES = BUDDY_STYLES.length;
const STEP_M = 8;              // 每幾公尺留一個腳印
const RECENT_STEPS = 15;       // 只顯示最近 15 步極簡鞋印，越舊越淡（不留滿地舊點）
const STEP_CELL_M = 4;         // 同一個 4 公尺方格只留一個腳印
const PICK_AUTO_M = 22;        // 走到多近自動撿起
const PICK_TAP_M = 45;         // 點一下可以撿的距離
const PIECE_M = 30;            // 走到地點多近拿到記憶碎片
const SPEED_LIMIT_KMH = 25;    // 時速上限 25 km/h（超過視為汽機車或高速騎乘，暫停收集與計步以策安全）
const CO2_PER_KM = 0.21;       // 減碳換算基準：以同距離改開小型汽車（約 0.21 kg CO2e / km）為參考
const co2Kg = (m) => (m / 1000) * CO2_PER_KM;

/* ========== 存檔 ========== */
const SAVE_KEY = 'mitu-game', TRAIL_KEY = 'mitu-trail';
function load(key, fb) { try { return Object.assign(fb, JSON.parse(localStorage.getItem(key) || 'null') || {}); } catch (e) { return fb; } }
const save = load(SAVE_KEY, { pieces: {}, pk: {}, items: {}, clues: 0, puzzles: 0, buddies: 0, buddyList: [], litCounties: {}, meters: 0, transitMeters: 0, transitCo2: 0, taken: {}, team: [], mates: {}, stamps: {}, bonus: 0, daily: {}, butts: 0, buttsTotal: 0, redeemed: {} });
save.litCounties ||= {};
save.transitMeters ||= 0;
save.transitCo2 ||= 0;
// 背包道具、狀態加成與裝備欄（初次開啟自動配發新手探險補給）
if (!save.backpack || typeof save.backpack !== 'object') {
  save.backpack = { radar_charge: 2, xp_boost: 1, lucky_compass: 1, clue_lens: 1 };
}
save.buffs ||= { xpBoostUntil: 0 };
save.equipped ||= { charm: '' };
// 相容舊存檔：若只有 buddies 數字沒有 buddyList，補齊社區款清單
if (!Array.isArray(save.buddyList)) save.buddyList = [];
while (save.buddyList.length < (save.buddies || 0) && save.buddyList.length < BUDDY_STYLES.length) {
  save.buddyList.push(BUDDY_STYLES[save.buddyList.length].id);
}
save.buddies = save.buddyList.length;

// 22 縣市中心經緯度：判斷玩家目前在哪個縣市，決定可遇見哪一款縣市限定獅仔
const COUNTY_CENTERS = [
  ['taipei',    121.565, 25.033], ['newtaipei', 121.465, 25.012], ['keelung',   121.741, 25.128],
  ['taoyuan',   121.301, 24.993], ['hsinchuc',  120.968, 24.803], ['hsinchux',  121.012, 24.756],
  ['miaoli',    120.821, 24.560], ['taichung',  120.673, 24.147], ['changhua',  120.516, 24.051],
  ['nantou',    120.684, 23.960], ['yunlin',    120.531, 23.709], ['chiayic',   120.447, 23.480],
  ['chiayix',   120.255, 23.458], ['tainan',    120.227, 22.999], ['kaohsiung', 120.301, 22.627],
  ['pingtung',  120.488, 22.668], ['yilan',     121.753, 24.757], ['hualien',   121.601, 23.987],
  ['taitung',   121.143, 22.758], ['penghu',    119.579, 23.571], ['kinmen',    118.318, 24.436],
  ['matsu',     119.951, 26.158],
];
function nearestCounty(pos) {
  if (!pos) return 'tainan';
  let best = 'tainan', bd = Infinity;
  for (const [id, lng, lat] of COUNTY_CENTERS) {
    const d = meters(pos, [lng, lat]);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}
function addBuddyFromPool(allowLocal) {
  const have = new Set(save.buddyList);
  const localId = nearestCounty(me || DEFAULT_CENTER);
  const unownedComm = COMMUNITY_IDS.filter((id) => !have.has(id));
  let pickId;
  // 35% 機率（或社區款都集滿時）遇見所在縣市限定獅仔；否則優先給一般社區款
  if (allowLocal && !have.has(localId) && (Math.random() < 0.35 || !unownedComm.length)) {
    pickId = localId;
  } else if (unownedComm.length) {
    pickId = unownedComm[Math.floor(Math.random() * unownedComm.length)];
  } else if (!have.has(localId)) {
    pickId = localId;
  } else {
    pickId = COMMUNITY_IDS[Math.floor(Math.random() * COMMUNITY_IDS.length)];
  }
  const isNew = !have.has(pickId);
  if (isNew) save.buddyList.push(pickId);
  save.buddies = save.buddyList.length;
  stage.setCompanions(save.buddyList);
  const st = BUDDY_STYLES.find((x) => x.id === pickId) || BUDDY_STYLES[0];
  return { st, isLocal: pickId === localId && !COMMUNITY_IDS.includes(pickId), isNew };
}
let trail = (() => { try { return JSON.parse(localStorage.getItem(TRAIL_KEY) || '[]'); } catch (e) { return []; } })();
let saveTimer;
// 走路時每一格畫面都會呼叫，所以用「最多每 0.8 秒存一次」，離開頁面時再補存
let lastCloudSync = 0;
function syncCloudSoon() {
  if (!localStorage.getItem('mitu-auth-user')) return;
  const now = Date.now();
  if (now - lastCloudSync < 15000) return;
  lastCloudSync = now;
  import('./firebase-app.js').then((fb) => fb.syncLocalToCloud()).catch(() => {});
}
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    localStorage.setItem(TRAIL_KEY, JSON.stringify(trail.slice(-1500)));
  } catch (e) {}
  recordSession();
  syncCloudSoon();
}
function persist() {
  if (!saveTimer) saveTimer = setTimeout(saveNow, 800);
}
addEventListener('pagehide', () => { if (saveTimer) saveNow(); });

/* ========== 歷史戰績：每一場記一筆，個人頁會讀 mitu-game-history ========== */
const HISTORY_KEY = 'mitu-game-history';
let session = null;
const tally = () => ({ score: scoreOf(), m: save.meters, st: Object.keys(save.stamps).length, pc: Object.keys(save.pieces).length, pz: save.puzzles });
function startSession() {
  session = { t: Date.now(), mode: MODE, title: FREE ? '自由探索' : `${QUEST.name}・${QUEST.sub}`, team: save.team.slice(), b: tally(), mb: Object.assign({}, save.mates) };
}
function recordSession() {
  if (!session) return;
  const now = tally(), b = session.b;
  const rec = { t: session.t, end: Date.now(), mode: session.mode, title: session.title, team: session.team,
    score: now.score - b.score, m: Math.round(now.m - b.m), st: now.st - b.st, pc: now.pc - b.pc, pz: now.pz - b.pz,
    mates: session.team.map((id) => (save.mates[id] || 0) - (session.mb[id] || 0)), gaveUp: !!session.gaveUp };
  if (rec.m < 5 && rec.score <= 0 && !rec.gaveUp) return; // 進來就走的不記
  let list = [];
  try { list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch (e) {}
  list = [rec, ...list.filter((x) => x.t !== rec.t)].slice(0, 60);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) saveNow(); });
const today = () => new Date().toISOString().slice(0, 10);
// 只留今天撿過的紀錄（每天路邊會換一批）
for (const k of Object.keys(save.taken)) if (!k.startsWith(today())) delete save.taken[k];

/* ========== 小工具 ========== */
let toastTimer;
function toast(msg, ms = 2600) {
  const t = $('gmToast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), ms);
}
const popQueue = [];
let popBusy = false;
function pop(label, title, sub, icon) {
  popQueue.push({ label, title, sub, icon });
  if (!popBusy) nextPop();
}
function nextPop() {
  const p = popQueue.shift();
  const el = $('gmPop');
  if (!p) { popBusy = false; return; }
  popBusy = true;
  el.innerHTML = `${p.icon ? `<img src="${p.icon}" alt="">` : ''}<small></small><strong></strong><span></span>`;
  el.querySelector('small').textContent = p.label;
  el.querySelector('strong').textContent = p.title;
  el.querySelector('span').textContent = p.sub || '';
  el.classList.add('is-show');
  $('gmScore').classList.remove('is-bump'); void $('gmScore').offsetWidth; $('gmScore').classList.add('is-bump');
  setTimeout(() => { el.classList.remove('is-show'); setTimeout(nextPop, 250); }, 1900);
}
function meters([aLng, aLat], [bLng, bLat]) {
  const dy = (aLat - bLat) * 111320, dx = (aLng - bLng) * 111320 * Math.cos((aLat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}
function bearingOf([aLng, aLat], [bLng, bLat]) {
  const dx = (bLng - aLng) * Math.cos((aLat * Math.PI) / 180), dy = bLat - aLat;
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}
function offsetM([lng, lat], east, north) {
  return [lng + east / (111320 * Math.cos((lat * Math.PI) / 180)), lat + north / 111320];
}
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const fmtDist = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} 公尺` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} 公里`);
function myLook() {
  try { return Object.assign({}, (JSON.parse(localStorage.getItem('mitu-profile') || 'null') || {}).look || {}); } catch (e) { return {}; }
}
function rng(seedStr) { // 固定種子的亂數：同一天同一格，大家看到的路邊東西一樣
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

/* ========== 篩選鍵、數字 ========== */
const shown = new Set(Object.keys(KINDS));
let allPoints = [];
let counts = null;
function renderChips() {
  $('gmChips').innerHTML = Object.entries(KINDS).map(([k, v]) => `
    <button class="gm-chip" type="button" data-kind="${k}" aria-pressed="${shown.has(k)}" style="--c:${v.color}">
      <i aria-hidden="true">${v.glyph}</i>${v.label}${counts ? `<small>${counts[k].toLocaleString()}</small>` : ''}
    </button>`).join('');
}
$('gmChips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-kind]');
  if (!b) return;
  const k = b.dataset.kind;
  if (shown.has(k)) shown.delete(k); else shown.add(k);
  b.setAttribute('aria-pressed', shown.has(k));
  refreshPois();
});
renderChips();
/* ========== 計分 ========== */
// 分數全部由收藏算出來，不另外存，不會對不上
const POINTS = { piece: 50, item: 10, clue: 20, puzzle: 100, buddy: 30, stamp: 30, mission: 100, per100m: 5, butt: 15 };
function scoreOf() {
  const items = Object.values(save.items).reduce((a, b) => a + b, 0);
  return Object.keys(save.pieces).length * POINTS.piece + items * POINTS.item + save.clues * POINTS.clue +
    save.puzzles * POINTS.puzzle + save.buddies * POINTS.buddy + Object.keys(save.stamps).length * POINTS.stamp +
    (save.buttsTotal || 0) * POINTS.butt + (save.bonus || 0) + Math.floor(save.meters / 100) * POINTS.per100m;
}
const mates = () => save.team.map((id) => ROSTER.find((r) => r.id === id)).filter(Boolean);
const avatarHtml = (look, size, label) => (window.mituAvatar ? window.mituAvatar(Object.assign({}, look, { size, label })) : '');
function renderStats() {
  const mine = scoreOf();
  const team = mine + mates().reduce((a, m) => a + (save.mates[m.id] || 0), 0);
  $('gmTeamScore').textContent = team.toLocaleString();
  $('gmMates').innerHTML = [{ look: myLook(), name: '你', s: mine }, ...mates().map((m) => ({ look: m.look, name: m.name, s: save.mates[m.id] || 0 }))]
    .map((x) => `<span class="gm-mate">${avatarHtml(x.look, 26, x.name)}<b>${x.s.toLocaleString()}</b></span>`).join('');
  $('gmScore').setAttribute('aria-label', `計分板：隊伍 ${team} 分，你 ${mine} 分`);
  if ($('gmBuddyN')) $('gmBuddyN').textContent = save.buddies;
  renderBackpackBadge();
}
$('gmTitle').textContent = FREE ? '自由探索・隊伍分數' : `${QUEST.name}・${QUEST.sub}`;
renderStats();

/* ========== 地圖 ========== */
let mapReady;
const mapReadyP = new Promise((r) => (mapReady = r)); // 地圖和地點資料都好了
const map = new maplibregl.Map({
  container: 'gmMap',
  style: 'data/game/book-style.json', // 何彥緻分支：繪本風畫法（描邊＋藍水），顏色改成主題色（墨綠描邊、金色大路、米色地面）
  center: DEFAULT_CENTER,
  zoom: 18.3,
  minZoom: 6,
  maxZoom: 19.5,
  pitch: 55,
  maxPitch: 65,
  attributionControl: { compact: true },
  localIdeographFontFamily: "'Noto Sans TC', 'PingFang TC', 'Heiti TC', sans-serif",
});
fitTarget = map;
const emptyFC = () => ({ type: 'FeatureCollection', features: [] });

function refreshPois() {
  const src = map.getSource('pois');
  if (src) src.setData({ type: 'FeatureCollection', features: allPoints.filter((f) => shown.has(f.properties.k)) });
  updateCount();
}
function updateCount() {
  if (!allPoints.length) return;
  const b = map.getBounds();
  let n = 0;
  for (const f of allPoints) if (shown.has(f.properties.k) && b.contains(f.geometry.coordinates)) n++;
  $('gmMenuTitle').dataset.count = n;
}

async function loadPoints() {
  const get = (f) => fetch(`data/game/${f}.json`).then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] }));
  const [heritage, places, oldshops] = await Promise.all([get('heritage'), get('places'), get('oldshops')]);
  if (!heritage.items.length && !places.items.length) throw new Error('沒有地點資料');
  const feat = (x, k, t) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [x.lng, x.lat] },
    properties: { id: x.id, k, n: x.n, a: x.a || '', img: x.img || '', url: x.url || '', d: x.d || '', t, c: save.pieces[x.id] ? 1 : 0 },
  });
  allPoints = [
    ...heritage.items.map((x) => feat(x, 'heritage', [x.c, x.t].filter(Boolean).join('・'))),
    ...places.items.map((x) => feat(x, x.k, '')),
    ...oldshops.items.map((x) => feat(x, 'oldshop', [x.t, x.y && `${x.y} 年開業`].filter(Boolean).join('・'))),
  ];
  counts = { heritage: 0, culture: 0, landmark: 0, oldshop: 0 };
  for (const f of allPoints) counts[f.properties.k]++;
  renderChips();
}

/* ========== Google Maps 風格地圖圖層切換（經典繪本／荒野雜草／幽秘森林／沙漠風／台灣風） ========== */
const MAP_STYLE_KEY = 'mitu-map-style';
const MAP_STYLES = {
  classic: {
    name: '經典繪本',
    pattern: null, patternOpacity: 0,
    bg: '#F3EEE2', landuse: '#ECE4D2', park: '#BFD9C7', wood: '#BFD9C7',
    water: '#8BBEDB', waterway: '#74AFD2', building: '#E0CBA6',
    outline: '#2F5A43', minorRoad: '#FBF8F0', majorRoad: '#E8C887', motorway: '#D9A04A',
    label: '#2F5A43', halo: '#FBF8F0',
  },
  weeds: {
    name: '荒野雜草',
    pattern: 'mitu-dark-weeds', patternOpacity: 0.96,
    bg: '#344736', landuse: '#2D3F30', park: '#243628', wood: '#1E2E22',
    water: '#5D889E', waterway: '#4C778E', building: '#BDA884',
    outline: '#162419', minorRoad: '#E5DFCE', majorRoad: '#CFAF72', motorway: '#B8843B',
    label: '#18291D', halo: '#EDE8DA',
  },
  forest: {
    name: '幽秘森林',
    pattern: 'mitu-forest-canopy', patternOpacity: 0.92,
    bg: '#6C946B', landuse: '#5D865D', park: '#477249', wood: '#375E3B',
    water: '#4F8FA8', waterway: '#3F7D96', building: '#B9986B',
    outline: '#173321', minorRoad: '#EAE2CC', majorRoad: '#D4BC84', motorway: '#BE934B',
    label: '#12291B', halo: '#E8F0E2',
  },
  desert: {
    name: '沙漠風',
    pattern: 'mitu-desert-sand', patternOpacity: 0.92,
    bg: '#EED49F', landuse: '#E4C282', park: '#CFAF6E', wood: '#B99B58',
    water: '#4E9FA3', waterway: '#3E8F93', building: '#CE8E4C',
    outline: '#76461B', minorRoad: '#FAF0D4', majorRoad: '#E4B45E', motorway: '#C6852D',
    label: '#5A3411', halo: '#FCF3DF',
  },
  taiwan: {
    name: '台灣風',
    pattern: 'mitu-taiwan-street', patternOpacity: 0.92,
    bg: '#DDD8CB', landuse: '#D3CEC0', park: '#A6C4A3', wood: '#89AF88',
    water: '#76ACC7', waterway: '#639AB6', building: '#D8C5B0',
    outline: '#2E3A36', minorRoad: '#F2EFE8', majorRoad: '#E8C674', motorway: '#D6893B',
    label: '#242F2B', halo: '#F7F5EF',
  },
  game: {
    name: '遊戲風',
    pattern: null, patternOpacity: 0,
    bg: '#CBDFEA', landuse: '#D6E6EE', park: '#BFD9C7', wood: '#BFD9C7',
    water: '#8BBEDB', waterway: '#74AFD2', building: '#E0CBA6',
    outline: '#4A3B32', minorRoad: '#FBF7EE', majorRoad: '#F1CF93', motorway: '#F2C661',
    label: '#4A3B32', halo: '#FBF7EE',
  },
};

function registerMapPatterns(m) {
  const S = 256;

  // 1. 荒野雜草紋理：全覆蓋滿版深色雜草叢、茂密草皮與野草葉片
  {
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    let seed = 9371;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    // 深綠底草叢鋪滿整個地面
    g.fillStyle = '#2B3E2E';
    g.fillRect(0, 0, S, S);
    const bushCols = ['#223325', '#324835', '#1C2B1F', '#3A523D', '#273A2B'];
    for (let i = 0; i < 95; i++) {
      const cx = rand() * S, cy = rand() * S, r = 10 + rand() * 18;
      g.fillStyle = bushCols[Math.floor(rand() * bushCols.length)];
      g.globalAlpha = 0.55;
      for (let ox = -S; ox <= S; ox += S) {
        for (let oy = -S; oy <= S; oy += S) {
          const px = cx + ox, py = cy + oy;
          if (px < -24 || py < -24 || px > S + 24 || py > S + 24) continue;
          g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
        }
      }
    }
    // 145 叢凌亂深色雜草葉片覆蓋全圖
    const bladeCols = ['#142117', '#1B2D1F', '#243A28', '#3F5A41', '#101A12'];
    for (let i = 0; i < 145; i++) {
      const cx = rand() * S, cy = rand() * S;
      const blades = 4 + Math.floor(rand() * 5);
      const scale = 0.85 + rand() * 0.95;
      const col = bladeCols[Math.floor(rand() * bladeCols.length)];
      for (let ox = -S; ox <= S; ox += S) {
        for (let oy = -S; oy <= S; oy += S) {
          const bx = cx + ox, by = cy + oy;
          if (bx < -26 || by < -26 || bx > S + 26 || by > S + 26) continue;
          g.strokeStyle = col; g.globalAlpha = 0.65 + rand() * 0.3; g.lineCap = 'round';
          for (let b = 0; b < blades; b++) {
            const ang = -Math.PI * 0.5 + (rand() - 0.5) * 1.55;
            const len = (6 + rand() * 11) * scale, bend = (rand() - 0.5) * 8 * scale;
            g.lineWidth = (1.3 + rand() * 1.2) * scale;
            g.beginPath();
            g.moveTo(bx + (rand() - 0.5) * 5, by + (rand() - 0.5) * 3);
            g.quadraticCurveTo(bx + Math.cos(ang) * len * 0.55 + bend, by + Math.sin(ang) * len * 0.55, bx + Math.cos(ang) * len + bend * 1.35, by + Math.sin(ang) * len);
            g.stroke();
          }
        }
      }
    }
    const img = g.getImageData(0, 0, S, S);
    if (m.hasImage('mitu-dark-weeds')) m.removeImage('mitu-dark-weeds');
    m.addImage('mitu-dark-weeds', { width: S, height: S, data: img.data }, { pixelRatio: 2 });
  }

  // 2. 幽秘森林紋理：濃密層疊樹冠＋搭配下方真實 3D 巨大立體樹叢
  {
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    let seed = 3141;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    g.fillStyle = '#4B744E';
    g.fillRect(0, 0, S, S);
    const greens = ['#1E4229', '#2A5836', '#173620', '#396E45', '#244E30'];
    for (let i = 0; i < 48; i++) {
      const cx = rand() * S, cy = rand() * S, r = 13 + rand() * 18;
      const col = greens[Math.floor(rand() * greens.length)];
      for (let ox = -S; ox <= S; ox += S) {
        for (let oy = -S; oy <= S; oy += S) {
          const px = cx + ox, py = cy + oy;
          if (px < -30 || py < -30 || px > S + 30 || py > S + 30) continue;
          g.globalAlpha = 0.35; g.fillStyle = '#0F2415';
          g.beginPath(); g.arc(px + 4, py + 5, r, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 0.78; g.fillStyle = col;
          g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 0.42; g.fillStyle = '#7FBC7B';
          g.beginPath(); g.arc(px - r * 0.28, py - r * 0.28, r * 0.48, 0, Math.PI * 2); g.fill();
        }
      }
    }
    const img = g.getImageData(0, 0, S, S);
    if (m.hasImage('mitu-forest-canopy')) m.removeImage('mitu-forest-canopy');
    m.addImage('mitu-forest-canopy', { width: S, height: S, data: img.data }, { pixelRatio: 2 });
  }

  // 3. 沙漠風紋理：風吹沙丘波紋、仙人掌、大片金字塔遺跡與滾草元素（再疊加 3D 大金字塔與動態滾球）
  {
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    let seed = 7717;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    g.fillStyle = '#EED49F';
    g.fillRect(0, 0, S, S);
    // 沙丘波紋
    g.strokeStyle = '#BC8339'; g.lineWidth = 1.8;
    for (let y = 14; y < S; y += 22) {
      g.globalAlpha = 0.3;
      g.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const wy = y + Math.sin((x / S) * Math.PI * 4 + y * 0.08) * 5;
        if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
      }
      g.stroke();
    }
    // 較大的沙漠金字塔剪影
    for (let i = 0; i < 6; i++) {
      const cx = rand() * S, cy = rand() * S, sz = 16 + rand() * 14;
      for (let ox = -S; ox <= S; ox += S) {
        for (let oy = -S; oy <= S; oy += S) {
          const px = cx + ox, py = cy + oy;
          if (px < -36 || py < -36 || px > S + 36 || py > S + 36) continue;
          g.globalAlpha = 0.22; g.fillStyle = '#6E4114';
          g.beginPath(); g.moveTo(px + sz * 0.2, py + sz * 0.72); g.lineTo(px + sz * 1.45, py + sz * 0.38); g.lineTo(px + sz, py + sz * 0.5); g.closePath(); g.fill();
          g.globalAlpha = 0.62; g.fillStyle = '#DCA24F';
          g.beginPath(); g.moveTo(px, py - sz); g.lineTo(px - sz, py + sz * 0.52); g.lineTo(px, py + sz * 0.76); g.closePath(); g.fill();
          g.fillStyle = '#9D6222';
          g.beginPath(); g.moveTo(px, py - sz); g.lineTo(px + sz, py + sz * 0.52); g.lineTo(px, py + sz * 0.76); g.closePath(); g.fill();
        }
      }
    }
    // 沙漠仙人掌與枯草
    for (let i = 0; i < 14; i++) {
      const cx = rand() * S, cy = rand() * S;
      g.globalAlpha = 0.65; g.strokeStyle = '#567847'; g.lineWidth = 2.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - 11); g.moveTo(cx, cy - 5); g.lineTo(cx - 4, cy - 5); g.lineTo(cx - 4, cy - 9); g.moveTo(cx, cy - 7); g.lineTo(cx + 4, cy - 7); g.lineTo(cx + 4, cy - 10); g.stroke();
    }
    const img = g.getImageData(0, 0, S, S);
    if (m.hasImage('mitu-desert-sand')) m.removeImage('mitu-desert-sand');
    m.addImage('mitu-desert-sand', { width: S, height: S, data: img.data }, { pixelRatio: 2 });
  }

  // 4. 台灣風紋理：地上珍珠奶茶、垃圾（紙團／空罐／菸蒂）與彩色街頭塗鴉
  {
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    let seed = 8861;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    g.fillStyle = '#DDD8CB';
    g.fillRect(0, 0, S, S);
    // 台灣磨石子／柏油細點質感
    for (let i = 0; i < 160; i++) {
      g.fillStyle = rand() > 0.5 ? '#B8B2A3' : '#EFECE3';
      g.globalAlpha = 0.35;
      g.beginPath(); g.arc(rand() * S, rand() * S, 1 + rand() * 1.4, 0, Math.PI * 2); g.fill();
    }
    // 彩色街頭塗鴉（噴漆弧線、閃電、星星、TW/MITU 塗鴉）
    const sprayCols = ['#E84A73', '#2BB3A8', '#F2B134', '#4B7BE5', '#FF6B35'];
    for (let i = 0; i < 14; i++) {
      const cx = rand() * S, cy = rand() * S;
      g.strokeStyle = sprayCols[Math.floor(rand() * sprayCols.length)];
      g.globalAlpha = 0.55; g.lineWidth = 2.4 + rand() * 1.8; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(cx - 10, cy + 4);
      g.bezierCurveTo(cx - 4, cy - 10, cx + 6, cy + 12, cx + 14, cy - 6);
      g.stroke();
    }
    // 塗鴉文字 Tag
    g.save();
    g.globalAlpha = 0.48;
    g.font = '900 13px sans-serif';
    g.fillStyle = '#E84A73'; g.fillText('TW!', 26, 62);
    g.fillStyle = '#2BB3A8'; g.fillText('MITU', 152, 188);
    g.fillStyle = '#F2B134'; g.fillText('★', 202, 54);
    g.restore();

    // 地上珍珠奶茶杯（10 杯：奶茶＋底部黑珍珠＋粗吸管）
    for (let i = 0; i < 10; i++) {
      const cx = 18 + rand() * (S - 36), cy = 18 + rand() * (S - 36);
      const rot = (rand() - 0.5) * 1.1;
      g.save();
      g.translate(cx, cy);
      g.rotate(rot);
      g.globalAlpha = 0.9;
      // 粗吸管
      g.strokeStyle = '#2A2A2A'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(1, -11); g.lineTo(4, -2); g.stroke();
      // 杯身（奶茶色）
      g.fillStyle = '#D7A876';
      g.strokeStyle = '#4B3A2A'; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(-6, -4); g.lineTo(6, -4); g.lineTo(4.5, 9); g.lineTo(-4.5, 9); g.closePath();
      g.fill(); g.stroke();
      // 封口膜亮白邊
      g.fillStyle = '#FFFDF8';
      g.fillRect(-6.5, -5.5, 13, 2.2);
      // 底部黑珍珠
      g.fillStyle = '#231A14';
      for (const [px, py] of [[-2.4, 6.8], [0, 7.2], [2.4, 6.8], [-1.3, 4.6], [1.4, 4.8]]) {
        g.beginPath(); g.arc(px, py, 1.15, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }

    // 地上垃圾（皺紙團、扁鋁罐、菸蒂）
    for (let i = 0; i < 18; i++) {
      const cx = rand() * S, cy = rand() * S;
      const kind = i % 3;
      g.save(); g.translate(cx, cy); g.rotate(rand() * Math.PI); g.globalAlpha = 0.82;
      if (kind === 0) {
        // 皺紙團
        g.fillStyle = '#F8F6F0'; g.strokeStyle = '#9E998E'; g.lineWidth = 0.9;
        g.beginPath(); g.moveTo(-4, -2); g.lineTo(-1, -4.5); g.lineTo(4, -2.5); g.lineTo(3.5, 3); g.lineTo(-2.5, 4); g.closePath(); g.fill(); g.stroke();
      } else if (kind === 1) {
        // 鋁罐
        g.fillStyle = '#D64545'; g.fillRect(-5, -2.6, 10, 5.2);
        g.fillStyle = '#E5E7EB'; g.fillRect(-5, -2.6, 2, 5.2); g.fillRect(3, -2.6, 2, 5.2);
      } else {
        // 菸蒂
        g.fillStyle = '#D9913B'; g.fillRect(-4, -1.2, 3.2, 2.4);
        g.fillStyle = '#FAF8F2'; g.fillRect(-0.8, -1.2, 4.8, 2.4);
      }
      g.restore();
    }

    const img = g.getImageData(0, 0, S, S);
    if (m.hasImage('mitu-taiwan-street')) m.removeImage('mitu-taiwan-street');
    m.addImage('mitu-taiwan-street', { width: S, height: S, data: img.data }, { pixelRatio: 2 });
  }

  if (!m.getSource('mitu-style-world')) {
    m.addSource('mitu-style-world', {
      type: 'geojson',
      data: {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]]] },
      },
    });
  }
  const beforeId = m.getLayer('water') ? 'water' : undefined;
  if (!m.getLayer('mitu-ground-pattern')) {
    m.addLayer({
      id: 'mitu-ground-pattern',
      type: 'fill',
      source: 'mitu-style-world',
      minzoom: 11,
      paint: { 'fill-pattern': 'mitu-dark-weeds', 'fill-opacity': 0 },
    }, beforeId);
  }

  // 3D 立體地景圖層（森林風：巨大 3D 樹叢；沙漠風：巨大 3D 金字塔）
  if (!m.getSource('mitu-3d-props')) {
    m.addSource('mitu-3d-props', { type: 'geojson', data: emptyFC() });
  }
  if (!m.getLayer('mitu-3d-extrude')) {
    m.addLayer({
      id: 'mitu-3d-extrude',
      type: 'fill-extrusion',
      source: 'mitu-3d-props',
      minzoom: 13.5,
      paint: {
        'fill-extrusion-color': ['get', 'color'],
        'fill-extrusion-height': ['get', 'h'],
        'fill-extrusion-base': ['get', 'base'],
        'fill-extrusion-opacity': 0.94,
      },
    });
  }
}

// 在視窗周圍程序化生成 3D 立體巨大樹叢（森林風）或 3D 巨大金字塔（沙漠風）
function makeCirclePoly(lng, lat, rMeters, sides = 8) {
  const cos = Math.cos((lat * Math.PI) / 180);
  const ring = [];
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    ring.push([lng + (Math.cos(a) * rMeters) / (111320 * cos), lat + (Math.sin(a) * rMeters) / 111320]);
  }
  return [ring];
}
function makeSquarePoly(lng, lat, halfMeters) {
  const cos = Math.cos((lat * Math.PI) / 180);
  const dx = halfMeters / (111320 * cos), dy = halfMeters / 111320;
  return [[[lng - dx, lat - dy], [lng + dx, lat - dy], [lng + dx, lat + dy], [lng - dx, lat + dy], [lng - dx, lat - dy]]];
}
function propHash(ix, iy) {
  let n = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function refresh3DStyleProps() {
  const src = map.getSource('mitu-3d-props');
  if (!src) return;
  if (currentMapStyle !== 'forest' && currentMapStyle !== 'desert') {
    src.setData(emptyFC());
    return;
  }
  if (map.getZoom() < 13.5) { src.setData(emptyFC()); return; }
  const b = map.getBounds();
  const cell = currentMapStyle === 'forest' ? 0.00075 : 0.0014;
  const ix0 = Math.floor(b.getWest() / cell), ix1 = Math.ceil(b.getEast() / cell);
  const iy0 = Math.floor(b.getSouth() / cell), iy1 = Math.ceil(b.getNorth() / cell);
  const feats = [];
  for (let iy = iy0; iy <= iy1; iy++) {
    for (let ix = ix0; ix <= ix1; ix++) {
      const h1 = propHash(ix, iy), h2 = propHash(ix + 37, iy - 71), h3 = propHash(ix - 19, iy + 53);
      if (currentMapStyle === 'forest' && h1 > 0.62) continue;
      if (currentMapStyle === 'desert' && h1 > 0.38) continue;
      const lng = (ix + 0.15 + h2 * 0.7) * cell;
      const lat = (iy + 0.15 + h3 * 0.7) * cell;
      if (me && meters([lng, lat], me) < 28) continue;

      if (currentMapStyle === 'forest') {
        // 巨大 3D 立體多層樹叢（樹幹＋寬大下層樹冠＋高聳上層樹頂，高度達 22～40 公尺）
        const rBase = 9 + h3 * 9;
        const h1m = 10 + h2 * 8;
        const h2m = h1m + 10 + h3 * 12;
        const h3m = h2m + 6 + h1 * 8;
        feats.push(
          { type: 'Feature', properties: { base: 0, h: h1m, color: '#4E3724' }, geometry: { type: 'Polygon', coordinates: makeCirclePoly(lng, lat, rBase * 0.35, 6) } },
          { type: 'Feature', properties: { base: h1m * 0.65, h: h2m, color: '#1F4D2D' }, geometry: { type: 'Polygon', coordinates: makeCirclePoly(lng, lat, rBase, 9) } },
          { type: 'Feature', properties: { base: h2m * 0.85, h: h3m, color: '#337544' }, geometry: { type: 'Polygon', coordinates: makeCirclePoly(lng, lat, rBase * 0.65, 8) } },
        );
      } else {
        // 沙漠巨大 3D 階梯金字塔（3 層堆疊，底座寬達 32～48 公尺，高 24～38 公尺）
        const half = 15 + h3 * 10;
        const stepH = 8 + h2 * 4.5;
        feats.push(
          { type: 'Feature', properties: { base: 0, h: stepH, color: '#C68A3E' }, geometry: { type: 'Polygon', coordinates: makeSquarePoly(lng, lat, half) } },
          { type: 'Feature', properties: { base: stepH, h: stepH * 2, color: '#D89F4E' }, geometry: { type: 'Polygon', coordinates: makeSquarePoly(lng, lat, half * 0.66) } },
          { type: 'Feature', properties: { base: stepH * 2, h: stepH * 2.95, color: '#E8B86A' }, geometry: { type: 'Polygon', coordinates: makeSquarePoly(lng, lat, half * 0.32) } },
        );
      }
      if (feats.length > 210) break;
    }
    if (feats.length > 210) break;
  }
  src.setData({ type: 'FeatureCollection', features: feats });
}

// 沙漠風專屬：動態滾草／滾球（Tumbleweeds）隨風滾過畫面
let desertOverlay = null;
function ensureDesertTumbleweeds() {
  if (desertOverlay) return desertOverlay;
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2';
  map.getCanvasContainer().appendChild(cv);
  const ctx = cv.getContext('2d');
  const balls = Array.from({ length: 6 }, (_, i) => ({
    x: (i * 180) % 700,
    y: 80 + i * 95,
    r: 12 + (i % 3) * 5,
    vx: 1.15 + (i % 3) * 0.45,
    vy: 0.22 + (i % 2) * 0.16,
    rot: i * 1.1,
    phase: i * 1.4,
  }));
  let raf = 0;
  const drawBall = (b) => {
    const bounce = Math.abs(Math.sin(b.phase)) * 7;
    ctx.save();
    // 地面影子
    ctx.fillStyle = 'rgba(110, 68, 22, 0.26)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y + b.r + 3, b.r * 0.9, b.r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
    // 滾動草球本體
    ctx.translate(b.x, b.y - bounce);
    ctx.rotate(b.rot);
    ctx.strokeStyle = '#7C5427';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 7; k++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, b.r, b.r * (0.45 + (k % 3) * 0.22), (k * Math.PI) / 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#A8783E';
    ctx.lineWidth = 1.1;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * b.r * 0.3, Math.sin(a) * b.r * 0.3); ctx.lineTo(Math.cos(a + 0.5) * b.r * 1.05, Math.sin(a + 0.5) * b.r * 1.05); ctx.stroke();
    }
    ctx.restore();
  };
  const tick = () => {
    raf = 0;
    if (currentMapStyle !== 'desert' || document.hidden) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      return;
    }
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const mc = map.getCanvas();
    const w = mc.clientWidth, h = mc.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    }
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const b of balls) {
      b.x += b.vx;
      b.y += b.vy;
      b.rot += b.vx * 0.065;
      b.phase += 0.085;
      if (b.x > w + b.r * 2) { b.x = -b.r * 2; b.y = 60 + Math.random() * (h - 140); }
      if (b.y > h + b.r * 2) { b.y = -b.r * 2; }
      drawBall(b);
    }
    raf = requestAnimationFrame(tick);
  };
  desertOverlay = {
    sync() {
      if (currentMapStyle === 'desert') {
        cv.hidden = false;
        if (!raf) raf = requestAnimationFrame(tick);
      } else {
        cv.hidden = true;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
      }
    },
  };
  return desertOverlay;
}

let currentMapStyle = (() => {
  try {
    const s = localStorage.getItem(MAP_STYLE_KEY);
    if (s === 'pyramid') return 'desert';
    return s && MAP_STYLES[s] ? s : 'weeds';
  } catch (e) { return 'weeds'; }
})();

function applyMapStyle(styleId, quiet = false) {
  const normalized = styleId === 'pyramid' ? 'desert' : styleId;
  const cfg = MAP_STYLES[normalized] || MAP_STYLES.classic;
  currentMapStyle = MAP_STYLES[normalized] ? normalized : 'classic';
  try { localStorage.setItem(MAP_STYLE_KEY, currentMapStyle); } catch (e) {}

  document.querySelectorAll('[data-map-style]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.mapStyle === currentMapStyle);
  });

  if (!map || !map.isStyleLoaded()) return;
  const setP = (id, prop, val) => { if (map.getLayer(id)) try { map.setPaintProperty(id, prop, val); } catch (e) {} };
  setP('background', 'background-color', cfg.bg);
  setP('landuse_residential', 'fill-color', cfg.landuse);
  setP('park', 'fill-color', cfg.park);
  setP('park', 'fill-outline-color', cfg.outline);
  setP('landcover_wood', 'fill-color', cfg.wood);
  setP('water', 'fill-color', cfg.water);
  setP('water', 'fill-outline-color', cfg.outline);
  setP('waterway', 'line-color', cfg.waterway);
  setP('building', 'fill-color', cfg.building);
  setP('building', 'fill-outline-color', cfg.outline);
  ['park_line', 'water_line', 'highway_minor_casing', 'highway_major_casing', 'highway_motorway_casing', 'highway_motorway_bridge_casing', 'tunnel_motorway_casing', 'railway', 'railway_service', 'railway_transit']
    .forEach((id) => setP(id, 'line-color', cfg.outline));
  ['highway_path', 'highway_minor', 'road_pier'].forEach((id) => setP(id, 'line-color', cfg.minorRoad));
  ['highway_major_inner', 'highway_major_subtle'].forEach((id) => setP(id, 'line-color', cfg.majorRoad));
  ['highway_motorway_inner', 'highway_motorway_bridge_inner', 'tunnel_motorway_inner'].forEach((id) => setP(id, 'line-color', cfg.motorway));
  ['highway-name-path', 'highway-name-minor', 'highway-name-major', 'label_other', 'label_village', 'label_town', 'label_state', 'label_city', 'label_city_capital']
    .forEach((id) => { setP(id, 'text-color', cfg.label); setP(id, 'text-halo-color', cfg.halo); });

  if (map.getLayer('mitu-ground-pattern')) {
    if (cfg.pattern) {
      map.setPaintProperty('mitu-ground-pattern', 'fill-pattern', cfg.pattern);
      map.setPaintProperty('mitu-ground-pattern', 'fill-opacity', ['interpolate', ['linear'], ['zoom'], 11, 0.35, 14, cfg.patternOpacity]);
    } else {
      map.setPaintProperty('mitu-ground-pattern', 'fill-opacity', 0);
    }
  }
  // 森林風與沙漠風微傾視角，讓 3D 巨大樹叢與 3D 大金字塔立體感瞬間跳出來
  if (!quiet && (currentMapStyle === 'forest' || currentMapStyle === 'desert') && map.getPitch() < 35) {
    map.easeTo({ pitch: 46, duration: 500 });
  }
  refresh3DStyleProps();
  ensureDesertTumbleweeds().sync();
  if (!quiet) toast(`地圖已切換為「${cfg.name}」`);
}

// 綁定右上角圖層按鈕與選擇彈窗
$('gmLayerBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  const popEl = $('gmLayerPop');
  if (!popEl) return;
  popEl.hidden = !popEl.hidden;
  document.querySelectorAll('[data-map-style]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.mapStyle === currentMapStyle);
  });
});
$('gmLayerGrid')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-map-style]');
  if (!b) return;
  applyMapStyle(b.dataset.mapStyle, false);
  const popEl = $('gmLayerPop');
  if (popEl) popEl.hidden = true;
});
document.addEventListener('click', (e) => {
  const popEl = $('gmLayerPop');
  if (!popEl || popEl.hidden) return;
  if (!e.target.closest('#gmLayerWrap')) popEl.hidden = true;
});

map.on('load', async () => {
  registerMapPatterns(map);
  applyMapStyle(currentMapStyle, true);
  map.on('moveend', refresh3DStyleProps);
  // YouBike 2.0 即時站點圖層（方圓 2.5 公里內）
  map.addSource('youbike', { type: 'geojson', data: emptyFC() });
  map.addLayer({
    id: 'youbike-pt', type: 'circle', source: 'youbike', minzoom: 13.5,
    paint: {
      'circle-color': ['case', ['==', ['get', 'bikes'], 0], '#8A8A86', ['<=', ['get', 'bikes'], 3], '#D9A04A', '#3E6B4F'],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 13.5, 6, 16.5, 11],
      'circle-stroke-width': 2, 'circle-stroke-color': CREAM,
    },
  });
  map.addLayer({
    id: 'youbike-lbl', type: 'symbol', source: 'youbike', minzoom: 15,
    layout: { 'text-field': ['concat', 'YB ', ['to-string', ['get', 'bikes']]], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-offset': [0, 1.35], 'text-optional': true },
    paint: { 'text-color': '#24342A', 'text-halo-color': '#F8F4EA', 'text-halo-width': 1.5 },
  });
  addFog(map, () => me); // 迷霧（js/fog.js）
  for (const [name, make] of Object.entries(ICONS)) map.addImage(name, make(), { pixelRatio: 2 });
  // 用手繪去背煙蒂圖示替換預設 sp-butt，讓地圖上的煙蒂像直接躺在路面上
  fetch('icons/game/butt.png').then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? createImageBitmap(b) : null))
    .then((bmp) => { if (bmp) { if (map.hasImage('sp-butt')) map.removeImage('sp-butt'); map.addImage('sp-butt', bmp, { pixelRatio: 3.5 }); } })
    .catch(() => {});

  // 導航路線
  map.addSource('route', { type: 'geojson', data: emptyFC() });
  map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': CREAM, 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 6, 18, 14] } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': GREEN, 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 3, 18, 8], 'line-dasharray': [1, 1.6] } });

  // 腳印（貼在地面上，只留最近 15 步淡出，走過的路交給迷霧散開記錄）
  map.addSource('trail', { type: 'geojson', data: trailFC() });
  map.addLayer({
    id: 'trail', type: 'symbol', source: 'trail',
    layout: {
      'icon-image': ['get', 'k'], 'icon-rotate': ['get', 'b'], 'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'map',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 15, 0.22, 18, 0.36, 19.5, 0.55],
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
    },
    // 越舊越淡，15 步後完全消失
    paint: { 'icon-opacity': ['interpolate', ['linear'], ['get', 'age'], 0, 0.58, RECENT_STEPS - 1, 0.05] },
  });

  try { await loadPoints(); }
  catch (e) { toast('地點資料讀取失敗，請稍後再試'); console.error(e); }

  map.addSource('pois', { type: 'geojson', data: emptyFC(), cluster: true, clusterRadius: 44, clusterMaxZoom: 14 });
  map.addSource('sel', { type: 'geojson', data: emptyFC() });
  const color = ['match', ['get', 'k'], ...Object.entries(KINDS).flatMap(([k, v]) => [k, v.color]), GREEN];
  const glyph = ['match', ['get', 'k'], ...Object.entries(KINDS).flatMap(([k, v]) => [k, v.glyph]), ''];
  map.addLayer({
    id: 'pois-cluster', type: 'circle', source: 'pois', filter: ['has', 'point_count'],
    paint: { 'circle-color': '#24342A', 'circle-opacity': .88, 'circle-radius': ['step', ['get', 'point_count'], 17, 20, 21, 100, 26], 'circle-stroke-width': 3, 'circle-stroke-color': GOLD },
  });
  map.addLayer({
    id: 'pois-count', type: 'symbol', source: 'pois', filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true },
    paint: { 'text-color': CREAM },
  });
  map.addLayer({ id: 'sel-ring', type: 'circle', source: 'sel', paint: { 'circle-radius': 21, 'circle-color': 'rgba(217,160,74,.28)', 'circle-stroke-width': 2.5, 'circle-stroke-color': GOLD } });
  map.addLayer({
    id: 'pois-pt', type: 'circle', source: 'pois', filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': color,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 9, 16, 14],
      // 已經拿到記憶碎片的地點：金色外框
      'circle-stroke-width': ['case', ['==', ['get', 'c'], 1], 4, 2.5],
      'circle-stroke-color': ['case', ['==', ['get', 'c'], 1], GOLD, CREAM],
    },
  });
  map.addLayer({
    id: 'pois-glyph', type: 'symbol', source: 'pois', filter: ['!', ['has', 'point_count']], minzoom: 13,
    layout: { 'text-field': glyph, 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true, 'text-ignore-placement': true },
    paint: { 'text-color': CREAM },
  });
  map.addLayer({
    id: 'pois-label', type: 'symbol', source: 'pois', filter: ['!', ['has', 'point_count']], minzoom: 15.5,
    layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-anchor': 'top', 'text-offset': [0, 1.3], 'text-max-width': 8, 'text-optional': true },
    paint: { 'text-color': '#24342A', 'text-halo-color': '#F8F4EA', 'text-halo-width': 1.6 },
  });

  // 探索器的掃描波
  map.addSource('scan', { type: 'geojson', data: emptyFC() });
  map.addLayer({ id: 'scan', type: 'circle', source: 'scan', paint: { 'circle-color': GREEN, 'circle-opacity': 0, 'circle-radius': 0, 'circle-stroke-width': 3, 'circle-stroke-color': GOLD, 'circle-pitch-alignment': 'map' } });

  // 路邊收集物：底下一圈會呼吸的光暈＋圖示
  map.addSource('spawns', { type: 'geojson', data: emptyFC() });
  map.addLayer({ id: 'spawn-glow', type: 'circle', source: 'spawns', paint: { 'circle-color': ['match', ['get', 't'], 'clue', GREEN, 'butt', '#BF5B46', GOLD], 'circle-opacity': 0.22, 'circle-radius': 18, 'circle-pitch-alignment': 'map' } });
  map.addLayer({
    id: 'spawns', type: 'symbol', source: 'spawns',
    layout: { 'icon-image': ['concat', 'sp-', ['get', 't']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.45, 18, 0.9], 'icon-allow-overlap': true, 'icon-anchor': 'bottom' },
  });
  // 光暈不再做呼吸動畫：每 0.12 秒改一次會讓整張地圖一直重畫，iPhone 點按鈕會變慢

  refreshPois();
  map.on('moveend', updateCount);
  mapReady();
  map.on('idle', () => refreshSpawns());

  map.on('click', 'pois-cluster', async (e) => {
    const f = e.features[0];
    const zoom = await map.getSource('pois').getClusterExpansionZoom(f.properties.cluster_id);
    map.easeTo({ center: f.geometry.coordinates, zoom: zoom + 0.3 });
  });
  map.on('click', 'pois-pt', (e) => openSheet(e.features[0]));
  map.on('click', 'youbike-pt', (e) => {
    const f = e.features[0];
    const p = f.properties;
    playSfx('tap');
    openSheet({
      geometry: f.geometry,
      properties: {
        id: `yb-${p.id}`, k: 'culture', n: `YouBike ${p.name}`,
        t: `可借 ${p.bikes} 台${p.ebikes ? `（電輔車 ${p.ebikes}）` : ''}`,
        a: `可還空位 ${p.empty} 位`,
        d: `綠色微移動站點：步行前往借車後，可在時速 25 km/h 以下邊騎邊探索街區！`,
        c: 0,
      },
    });
  });
  map.on('click', 'spawns', (e) => tapSpawn(e.features[0]));
  for (const id of ['pois-cluster', 'pois-pt', 'youbike-pt', 'spawns']) {
    map.on('mouseenter', id, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', id, () => (map.getCanvas().style.cursor = ''));
  }
  map.on('click', (e) => {
    if (map.queryRenderedFeatures(e.point, { layers: ['pois-pt', 'pois-cluster', 'youbike-pt', 'spawns'] }).length) return;
    if (document.querySelector('.gm-sheet.is-show')) { closeSheet(); closeBag(); closeMenu(); closeQuest(); closeDex(); return; }
    // 示範模式：點地圖任一處，小人走過去
    if (sim) navigateTo([e.lngLat.lng, e.lngLat.lat], '這裡');
  });

  lobbyDoneP.then(() => { startPlayer(); refreshYouBikeLayer(); setInterval(() => refreshYouBikeLayer(), 60000); setTimeout(updateStampReady, 600); }); // 大廳結束才開始定位，提示才不會被大廳蓋住
});

// YouBike 2.0 站點即時載入與方圓 2.5 km 篩選
let ybStationsCache = [];
let ybFetchedAt = 0;
async function refreshYouBikeLayer() {
  const src = map.getSource('youbike');
  if (!src) return;
  try {
    const cfg = JSON.parse(localStorage.getItem('mitu-settings') || 'null');
    if (cfg && cfg.bike === false) { src.setData(emptyFC()); return; }
  } catch (e) {}
  if (!ybStationsCache.length || Date.now() - ybFetchedAt > 55000) {
    const sources = [
      {
        url: 'https://apis.youbike.com.tw/json/station-yb2.json',
        map: (s) => ({ id: s.station_no, name: String(s.name_tw || '').replace(/^YouBike2\.0_/, ''), lat: +s.lat, lng: +s.lng, bikes: s.available_spaces || 0, ebikes: s.available_spaces_detail?.eyb || 0, empty: s.empty_spaces || 0, open: s.status === 1 }),
      },
      {
        url: 'https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json',
        map: (s) => ({ id: s.sno, name: String(s.sna || '').replace(/^YouBike2\.0_/, ''), lat: +s.latitude, lng: +s.longitude, bikes: s.available_rent_bikes || 0, ebikes: 0, empty: s.available_return_bikes || 0, open: s.act === '1' }),
      },
    ];
    for (const s of sources) {
      try {
        const res = await fetch(s.url, { cache: 'no-store' });
        if (!res.ok) continue;
        const raw = await res.json();
        const list = raw.map(s.map).filter((x) => x.open && Number.isFinite(x.lat) && Number.isFinite(x.lng));
        if (list.length) { ybStationsCache = list; ybFetchedAt = Date.now(); break; }
      } catch (e) {}
    }
  }
  const center = me || map.getCenter().toArray();
  const near = ybStationsCache.filter((x) => meters(center, [x.lng, x.lat]) <= 2500).slice(0, 80);
  src.setData({
    type: 'FeatureCollection',
    features: near.map((x) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lng, x.lat] }, properties: x })),
  });
}

/* ========== 地點卡片 ========== */
let sheetFeature = null;
function openSheet(f) {
  closeBag(); closeMenu(); closeQuest(); closeDex();
  sheetFeature = f;
  const p = f.properties, k = KINDS[p.k];
  const [lng, lat] = f.geometry.coordinates;
  const sheet = $('gmSheet');
  sheet.style.setProperty('--c', k.color);
  $('gmKind').textContent = k.label + (p.c ? '・已拿到記憶碎片' : '');
  $('gmName').textContent = p.n;
  $('gmMeta').textContent = [p.t, me && `距離 ${fmtDist(meters(me, [lng, lat]))}`, p.a].filter(Boolean).join('・');
  $('gmDesc').textContent = p.d;
  $('gmSource').textContent = k.source;
  stopSpeech();
  const photo = $('gmPhoto');
  photo.removeAttribute('style');
  if (p.img) {
    const url = p.img.replace(/^http:\/\//, 'https://');
    const img = new Image();
    img.onload = () => { if (sheetFeature === f) photo.style.backgroundImage = `url("${url.replace(/"/g, '%22')}")`; };
    img.src = url;
  }
  const more = $('gmMore');
  more.hidden = !p.url;
  if (p.url) more.href = p.url;
  map.getSource('sel').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: f.geometry, properties: {} }] });
  showSheet(sheet);
}
function syncSheetOpen() {
  if (!document.querySelector('.gm-sheet.is-show')) document.body.classList.remove('sheet-open');
}
function showSheet(sheet) {
  sheet.hidden = false;
  requestAnimationFrame(() => {
    sheet.classList.add('is-show');
    document.body.classList.add('sheet-open');
    document.body.style.setProperty('--sheet-h', sheet.offsetHeight + 'px');
    sheet.dispatchEvent(new Event('glass-measure'));
  });
  setTimeout(() => { if (sheet.classList.contains('is-show')) sheet.dispatchEvent(new Event('glass-measure')); }, 340);
}
function closeSheet() {
  stopSpeech();
  const sheet = $('gmSheet');
  if (!sheet.classList.contains('is-show')) return;
  sheet.classList.remove('is-show');
  syncSheetOpen();
  map.getSource('sel')?.setData(emptyFC());
  setTimeout(() => { if (!sheet.classList.contains('is-show')) sheet.hidden = true; }, 320);
}
$('gmClose').addEventListener('click', closeSheet);
$('gmGo').addEventListener('click', () => {
  if (!sheetFeature) return;
  const f = sheetFeature;
  closeSheet();
  navigateTo(f.geometry.coordinates, f.properties.n);
});

/* ========== 20 秒在地語音導覽（Web Speech API） ========== */
let speaking = false;
let currentUtterance = null;
let speakTimer = null;
function pickZhVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  return voices.find((v) => /zh[-_]?TW/i.test(v.lang))
    || voices.find((v) => /zh|cmn|taiwan|國語|中文/i.test(`${v.lang} ${v.name}`))
    || null;
}
if ('speechSynthesis' in window) {
  window.speechSynthesis.getVoices?.();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices?.();
}
function stopSpeech() {
  clearTimeout(speakTimer);
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  currentUtterance = null;
  speaking = false;
  const btn = $('gmAudio');
  if (btn) btn.textContent = '聽在地故事';
}
function speakStory(title, desc, quiet = false) {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    if (!quiet) toast('這台裝置不支援語音導覽');
    return;
  }
  if (speaking && !quiet) {
    stopSpeech();
    toast('已停止在地語音導覽');
    return;
  }
  const wasBusy = window.speechSynthesis.speaking || window.speechSynthesis.pending;
  clearTimeout(speakTimer);
  if (wasBusy) window.speechSynthesis.cancel();
  const text = `${title}。${(desc || '').slice(0, 110)}`;
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickZhVoice();
  if (voice) u.voice = voice;
  u.lang = voice?.lang || 'zh-TW';
  u.volume = 1;
  u.rate = 0.98;
  u.onend = () => {
    currentUtterance = null;
    speaking = false;
    const btn = $('gmAudio');
    if (btn) btn.textContent = '聽在地故事';
  };
  u.onerror = (ev) => {
    currentUtterance = null;
    speaking = false;
    const btn = $('gmAudio');
    if (btn) btn.textContent = '聽在地故事';
    if (!quiet && ev?.error && ev.error !== 'interrupted' && ev.error !== 'canceled') {
      toast('此瀏覽器目前無可用中文語音，請確認系統語音包或改用 Chrome／Safari');
    }
  };
  currentUtterance = u;
  speaking = true;
  const btn = $('gmAudio');
  if (btn && !quiet) btn.textContent = '停止語音';
  if (!quiet) toast(`正在播放「${title}」在地故事導覽…`);
  speakTimer = setTimeout(() => {
    try {
      window.speechSynthesis.resume();
      window.speechSynthesis.speak(u);
    } catch (e) { stopSpeech(); }
  }, wasBusy ? 70 : 0);
  bumpDaily('audio');
  persist();
}
$('gmAudio')?.addEventListener('click', () => {
  if (!sheetFeature) return;
  const p = sheetFeature.properties;
  speakStory(p.n, p.d || `${KINDS[p.k]?.label || '在地'}景點介紹`);
});
$('gmArBtn')?.addEventListener('click', () => {
  playSfx('tap');
  const spotName = sheetFeature?.properties?.n || '台灣街角';
  closeSheet();
  openArPhotoModal({ spotName, buddyIds: save.buddyList, look: myLook(), onToast: toast });
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeBag(); closeMenu(); closeQuest(); closeDex(); closeBackpack(); } });

/* ========== 煙蒂環保兌換所 ========== */
const REDEEM_ITEMS = [
  { id: 'cooldown', name: '探索器＆獅仔立刻充能', cost: 2, desc: '清除冷卻時間，馬上再用一次' },
  { id: 'clue', name: '謎題線索卡 ×1', cost: 3, desc: `集滿 ${CLUES_PER_PUZZLE} 張可解開一道謎題` },
  { id: 'buddy', name: '召喚小夥伴獅仔', cost: 5, desc: `多 1 隻獅仔跟著你走（上限 ${MAX_BUDDIES} 隻）` },
  { id: 'drink', name: '古早味冬瓜茶（台灣好禮）', cost: 6, desc: '街角環保獎勵・額外 +50 環保分', gift: '古早味冬瓜茶', bonus: 50, icon: 'icons/game/tea.png' },
  { id: 'bag', name: '台味茄芷袋（台灣好禮）', cost: 10, desc: '經典紅綠藍編織袋・額外 +100 環保分', gift: '台味茄芷袋', bonus: 100, icon: 'icons/game/bag.png' },
];
function redeemButt(id) {
  const item = REDEEM_ITEMS.find((x) => x.id === id);
  if (!item) return;
  const have = save.butts || 0;
  if (have < item.cost) { toast(`煙蒂不夠（還差 ${item.cost - have} 根），多走走撿煙蒂吧！`); return; }
  if (item.id === 'buddy' && save.buddies >= MAX_BUDDIES) { toast(`已經有 ${MAX_BUDDIES} 隻獅仔滿編囉！`); return; }
  if (item.id === 'cooldown' && !cooling.gmScan && !cooling.gmSend) { toast('探索器和獅仔都已經準備好了，不用充能'); return; }
  save.butts = have - item.cost;
  if (item.id === 'cooldown') {
    clearCool('gmScan');
    clearCool('gmSend');
    pop('充能完成', '探索器＆獅仔就緒', `花費 ${item.cost} 根煙蒂`, 'icons/game/butt.png');
  } else if (item.id === 'clue') {
    save.clues++;
    bumpDaily('clues');
    const left = CLUES_PER_PUZZLE - (save.clues % CLUES_PER_PUZZLE);
    if (save.clues % CLUES_PER_PUZZLE === 0) { save.puzzles++; pop('兌換線索卡', `解開第 ${save.puzzles} 道謎題！`, `集滿 ${CLUES_PER_PUZZLE} 張線索卡`, iconUrl('sp-clue')); }
    else pop('兌換線索卡', `第 ${save.clues} 張`, `再 ${left} 張就能解開一道謎題`, iconUrl('sp-clue'));
  } else if (item.id === 'buddy') {
    const { st, isLocal, isNew } = addBuddyFromPool(false);
    if (isNew) showUnlockLion(st, isLocal);
    else pop('召喚成功', `${st.name}加入了！`, isLocal ? '當地縣市限定夥伴！' : `一般社區夥伴・共有 ${save.buddies} 隻獅仔`, iconUrl('sp-buddy'));
  } else if (item.gift) {
    save.redeemed ||= {};
    save.redeemed[item.gift] = (save.redeemed[item.gift] || 0) + 1;
    save.bonus = (save.bonus || 0) + item.bonus;
    celebrateRedeem(item);
  }
  renderStats();
  persist();
  if ($('gmBag').classList.contains('is-show')) openBag();
}

/* ========== 計分板（點上方分數打開） ========== */
function openBag() {
  closeSheet(); closeMenu(); closeQuest(); closeDex(); closeBackpack();
  const mine = scoreOf();
  const rows = [{ look: myLook(), name: '你', role: '隊長', s: mine, me: true }, ...mates().map((m) => ({ look: m.look, name: m.name, role: m.role, s: save.mates[m.id] || 0 }))]
    .sort((a, b) => b.s - a.s);
  $('gmBoard').innerHTML = rows.map((r, i) => `<li class="${r.me ? 'is-me' : ''}"><i>${i + 1}</i>${avatarHtml(r.look, 34, r.name)}<span><b>${r.name}</b><small>${r.role}</small></span><strong>${r.s.toLocaleString()}</strong></li>`).join('') +
    `<li class="is-total"><span><b>隊伍總分</b></span><strong>${rows.reduce((a, r) => a + r.s, 0).toLocaleString()}</strong></li>`;
  const pieces = Object.entries(save.pieces);
  const heritage = pieces.filter(([id]) => save.pk[id] === 'heritage').map(([, n]) => n);
  const items = Object.entries(save.items);
  const itemN = items.reduce((a, [, n]) => a + n, 0);
  const redeemed = Object.entries(save.redeemed || {});
  const redeemedN = redeemed.reduce((a, [, n]) => a + n, 0);
  const cell = (n, label) => `<div class="gm-bag-cell"><b>${n}</b><span>${label}</span></div>`;
  const sessionMeters = session ? Math.max(0, save.meters - session.b.m) : 0;
  const totalCo2 = co2Kg(save.meters) + (save.transitCo2 || 0);
  $('gmBagGrid').innerHTML =
    cell(save.butts || 0, `煙蒂（累積 ${save.buttsTotal || 0}）`) + cell(redeemedN, '已兌換好禮') +
    cell(`${totalCo2.toFixed(2)} kg`, '累積減碳 CO₂e') + cell(`${co2Kg(sessionMeters).toFixed(2)} kg`, '本趟減碳') +
    cell(`${moveState.icon} ${moveState.label}`, '移動狀態辨識') + cell(`${(save.transitCo2 || 0).toFixed(2)} kg`, '大眾運輸減碳') +
    cell(heritage.length, '互動過的古蹟') + cell(save.puzzles, `解開的謎題（線索卡 ${save.clues} 張）`) +
    cell(pieces.length, '記憶碎片') + cell(itemN, '老物件') +
    cell(Object.keys(save.stamps).length, '紀念章') + cell(save.buddies, '小夥伴獅仔') +
    cell(fmtDist(save.meters).replace(' ', ''), '總共走了') + cell(trail.length, '腳印');
  const list = $('gmBagList');
  list.className = 'gm-bag-list';
  const haveButts = save.butts || 0;
  const redeemHtml = REDEEM_ITEMS.map((it) => {
    const maxed = it.id === 'buddy' && save.buddies >= MAX_BUDDIES;
    const ok = haveButts >= it.cost && !maxed;
    return `<div class="gm-redeem-item">
      ${it.icon ? `<img class="gm-redeem-ic" src="${it.icon}" alt="">` : ''}
      <div class="gm-redeem-info"><b>${it.name}</b><small>${it.desc}</small></div>
      <button type="button" class="gm-redeem-btn" data-redeem="${it.id}" ${ok ? '' : 'data-low="1"'}>${maxed ? '已滿編' : `${it.cost} 根兌換`}</button>
    </div>`;
  }).join('');
  list.innerHTML =
    `<h3>煙蒂環保兌換所（目前 ${haveButts} 根）</h3><div class="gm-redeem-list">${redeemHtml}</div>` +
    `<h3>獅仔收藏庫（${save.buddies}／${BUDDY_STYLES.length}）</h3><p id="bagBuddies"></p><button type="button" class="gm-btn gm-dex-open" id="gmOpenDex">打開獅仔收藏庫（查看影子圖鑑）</button>` +
    '<h3>已兌換的台灣好禮</h3><p id="bagRedeemed"></p>' +
    '<h3>紀念章冊</h3><p id="bagStamps"></p><h3>互動過的古蹟</h3><p id="bagHeritage"></p><h3>其他記憶碎片</h3><p id="bagPieces"></p><h3>老物件圖鑑</h3><p id="bagItems"></p>' +
    `<p class="gm-bag-rule">計分：每日任務 ${POINTS.mission}、記憶碎片 ${POINTS.piece}、紀念章 ${POINTS.stamp}、謎題 ${POINTS.puzzle}、獅仔 ${POINTS.buddy}、線索卡 ${POINTS.clue}、煙蒂 ${POINTS.butt}、老物件 ${POINTS.item}、每走 100 公尺 ${POINTS.per100m} 分｜減碳換算：以同距離改開汽車（0.21 kg CO₂e／公里）為參考基準</p>`;
  $('bagBuddies').textContent = save.buddyList.length
    ? save.buddyList.map((id) => BUDDY_STYLES.find((x) => x.id === id)?.name || id).join('、')
    : '還沒撿到獅仔，走在社區或各縣市街道留意金色獅仔圖示！';
  $('bagRedeemed').textContent = redeemed.length ? redeemed.map(([n, c]) => `${n} ×${c}`).join('、') : '走在路上撿起煙蒂，就能在上面兌換台灣好禮！';
  const st = Object.values(save.stamps);
  $('bagStamps').textContent = st.length ? st.slice(-30).reverse().map((x) => x.n).join('、') : '走到古蹟、老店 40 公尺內，按下方金色「蓋章」。';
  $('bagHeritage').textContent = heritage.length ? heritage.slice(-30).reverse().join('、') : '走到古蹟 30 公尺內，就算互動過。';
  const others = pieces.filter(([id]) => save.pk[id] !== 'heritage').map(([, n]) => n);
  $('bagPieces').textContent = others.length ? others.slice(-30).reverse().join('、') : '文化地點、地標、老店家也有記憶碎片。';
  $('bagItems').textContent = items.length ? items.map(([n, c]) => `${n} ×${c}`).join('、') : '還沒撿到，走在路上留意金色寶盒！';
  showSheet($('gmBag'));
}
function closeBag() {
  const bag = $('gmBag');
  if (!bag.classList.contains('is-show')) return;
  bag.classList.remove('is-show');
  syncSheetOpen();
  setTimeout(() => { if (!bag.classList.contains('is-show')) bag.hidden = true; }, 320);
}
$('gmScore').addEventListener('click', () => ($('gmBag').classList.contains('is-show') ? closeBag() : openBag()));
document.querySelector('[data-close-bag]').addEventListener('click', closeBag);
$('gmBagList').addEventListener('click', (e) => {
  if (e.target.closest('#gmOpenDex')) { openDex(); return; }
  const b = e.target.closest('[data-redeem]');
  if (b) redeemButt(b.dataset.redeem);
});

/* ========== 探險背包系統（道具使用、裝備、老物件鑑定、收藏章冊） ========== */
const BACKPACK_ITEMS = [
  { id: 'radar_charge', name: '探索雷達充能器', img: 'icons/game/tools/radar.svg', desc: '立即清除「探索器」與「派獅仔」冷卻時間' },
  { id: 'xp_boost',     name: '雙倍經驗香氛',   img: 'icons/game/tools/incense.svg', desc: '15 分鐘內探索、撿拾與使用道具獲得 2 倍經驗與額外積分' },
  { id: 'lucky_compass',name: '幸運探險羅盤',   img: 'icons/game/tools/compass.svg', desc: '立刻在附近地圖召喚 2 個黃金寶盒與線索點' },
  { id: 'clue_lens',    name: '線索放大鏡',     img: 'icons/game/tools/magnifier.svg', desc: `直接獲得 1 張謎題線索卡（滿 ${CLUES_PER_PUZZLE} 張自動解謎）` },
  { id: 'tea',          name: '古早味冬瓜茶',   desc: '恢復探險體力，立即 +80 經驗值與 +50 環保積分', fromRedeemed: '古早味冬瓜茶', img: 'icons/game/tea.png' },
];
const EQUIP_CHARMS = [
  { id: 'bag', gift: '台味茄芷袋', name: '台味茄芷袋', img: 'icons/game/bag.png', desc: '裝備後每次探索收集額外 +10% 環保積分加成' },
];
let bpTab = 'items';

function getBackpackCount(item) {
  if (item.fromRedeemed) return Math.max(0, Number(save.redeemed?.[item.fromRedeemed]) || 0);
  return Math.max(0, Number(save.backpack?.[item.id]) || 0);
}
function totalUsableBackpack() {
  const bp = save.backpack || {};
  const base = ['radar_charge', 'xp_boost', 'lucky_compass', 'clue_lens']
    .reduce((sum, k) => sum + Math.max(0, Number(bp[k]) || 0), 0);
  const tea = Math.max(0, Number(save.redeemed?.['古早味冬瓜茶']) || 0);
  return base + tea;
}
function renderBackpackBadge() {
  const el = $('gmBagCount');
  if (!el) return;
  const n = totalUsableBackpack();
  el.textContent = n > 99 ? '99+' : String(n);
  el.hidden = n <= 0;
}
function isXpBoostActive() {
  return Number(save.buffs?.xpBoostUntil || 0) > Date.now();
}
function grantLevelXp(amount) {
  const mult = isXpBoostActive() ? 2 : 1;
  const gained = Math.max(0, Math.round(amount * mult));
  if (!gained) return 0;
  try {
    const raw = JSON.parse(localStorage.getItem('mitu-level') || 'null') || { lv: 8, xp: 266 };
    let lv = Math.max(1, Math.min(50, Number(raw.lv) || 8));
    let xp = Math.max(0, Number(raw.xp) || 0) + gained;
    while (lv < 50) {
      const need = 250 + (lv - 1) * 80;
      if (xp < need) break;
      xp -= need;
      lv++;
    }
    localStorage.setItem('mitu-level', JSON.stringify({ lv, xp }));
  } catch (e) {}
  return gained;
}
function awardExploreBonus(basePts, baseXp = 0) {
  let mult = isXpBoostActive() ? 2 : 1;
  if (save.equipped?.charm === 'bag') mult += 0.1;
  const pts = Math.round(basePts * mult);
  if (pts > 0) save.bonus = (save.bonus || 0) + pts;
  const xp = baseXp > 0 ? grantLevelXp(baseXp) : 0;
  return { pts, xp };
}
function spawnCompassTreasures() {
  const center = me || DEFAULT_CENTER;
  const key = 'compass_bonus';
  const existing = spawnCache.get(key) || [];
  const now = Date.now();
  const added = [0, 1].map((idx) => {
    const ang = Math.random() * Math.PI * 2;
    const distM = 18 + Math.random() * 24;
    const dLat = (distM * Math.cos(ang)) / 111320;
    const dLng = (distM * Math.sin(ang)) / (111320 * Math.cos((center[1] * Math.PI) / 180));
    return {
      id: `compass:${now}:${idx}`,
      t: idx === 0 ? 'item' : 'clue',
      pos: [center[0] + dLng, center[1] + dLat],
      pick: Math.floor(Math.random() * OLD_ITEMS.length),
    };
  });
  spawnCache.set(key, existing.slice(-6).concat(added));
  refreshSpawns();
}
function useBackpackItem(id) {
  const item = BACKPACK_ITEMS.find((x) => x.id === id);
  if (!item) return;
  const have = getBackpackCount(item);
  if (have <= 0) { toast(`背包裡沒有「${item.name}」囉`); return; }

  if (id === 'radar_charge') {
    if (!cooling.gmScan && !cooling.gmSend) { toast('探索器和獅仔都已經就緒，先留著備用吧！'); return; }
    save.backpack.radar_charge = have - 1;
    clearCool('gmScan');
    clearCool('gmSend');
    pop('使用道具成功', '探索器＆獅仔已立刻充能！', `剩餘 ${save.backpack.radar_charge} 個`, iconUrl('sp-item'));
  } else if (id === 'xp_boost') {
    save.backpack.xp_boost = have - 1;
    const base = Math.max(Date.now(), Number(save.buffs?.xpBoostUntil || 0));
    save.buffs.xpBoostUntil = base + 15 * 60 * 1000;
    const mins = Math.ceil((save.buffs.xpBoostUntil - Date.now()) / 60000);
    pop('雙倍經驗香氛生效', `持續時間 ${mins} 分鐘`, '探索撿拾與道具獎勵全面 2 倍！', iconUrl('sp-item'));
  } else if (id === 'lucky_compass') {
    save.backpack.lucky_compass = have - 1;
    spawnCompassTreasures();
    pop('幸運羅盤發動', '附近出現 2 個新發現！', '已在地圖周圍標出黃金寶盒與線索卡', iconUrl('sp-item'));
  } else if (id === 'clue_lens') {
    save.backpack.clue_lens = have - 1;
    save.clues++;
    bumpDaily('clues');
    const left = CLUES_PER_PUZZLE - (save.clues % CLUES_PER_PUZZLE);
    if (save.clues % CLUES_PER_PUZZLE === 0) {
      save.puzzles++;
      grantLevelXp(60);
      pop('線索放大鏡', `解開第 ${save.puzzles} 道謎題！`, `集滿 ${CLUES_PER_PUZZLE} 張線索卡`, iconUrl('sp-clue'));
    } else {
      grantLevelXp(20);
      pop('線索放大鏡', `獲得第 ${save.clues} 張線索卡`, `再 ${left} 張就能解開一道謎題`, iconUrl('sp-clue'));
    }
  } else if (id === 'tea') {
    save.redeemed['古早味冬瓜茶'] = Math.max(0, have - 1);
    if (save.redeemed['古早味冬瓜茶'] === 0) delete save.redeemed['古早味冬瓜茶'];
    const { pts, xp } = awardExploreBonus(50, 80);
    pop('暢飲古早味冬瓜茶', `+${xp} 經驗・+${pts} 積分`, '清涼回甘，繼續探索吧！', 'icons/game/tea.png');
  }
  playSfx('unlock');
  renderStats();
  persist();
  renderBackpack();
}
function toggleEquipCharm(charmId) {
  const charm = EQUIP_CHARMS.find((c) => c.id === charmId);
  if (!charm) return;
  const owned = Number(save.redeemed?.[charm.gift]) || 0;
  if (owned <= 0) { toast(`請先到煙蒂兌換所兌換「${charm.name}」`); return; }
  const isOn = save.equipped?.charm === charmId;
  save.equipped.charm = isOn ? '' : charmId;
  persist();
  renderBackpack();
  toast(isOn ? `已卸下「${charm.name}」` : `已裝備「${charm.name}」（探索積分 +10%）`);
}
function appraiseRelic(name) {
  const count = Number(save.items?.[name]) || 0;
  if (count <= 1) { toast('最後 1 件會留在圖鑑收藏，收集到重複時就能鑑定換經驗！'); return; }
  save.items[name] = count - 1;
  const { pts, xp } = awardExploreBonus(50, 30);
  renderStats();
  persist();
  renderBackpack();
  toast(`鑑定重複的「${name}」：+${xp} 經驗、+${pts} 積分`);
}
function renderBackpack() {
  const content = $('gmBpContent');
  if (!content) return;
  const totalItems = totalUsableBackpack()
    + Object.values(save.items || {}).reduce((a, b) => a + b, 0)
    + Object.values(save.redeemed || {}).reduce((a, b) => a + b, 0);
  if ($('gmBpTotal')) $('gmBpTotal').textContent = `共 ${totalItems} 件`;

  // 狀態加成條
  const buffEl = $('gmBpBuff');
  if (buffEl) {
    const parts = [];
    if (isXpBoostActive()) {
      const mins = Math.max(1, Math.ceil((save.buffs.xpBoostUntil - Date.now()) / 60000));
      parts.push(`雙倍經驗香氛作用中（剩約 ${mins} 分鐘）`);
    }
    if (save.equipped?.charm === 'bag') parts.push('👜 已裝備台味茄芷袋（探索積分 +10%）');
    buffEl.hidden = parts.length === 0;
    buffEl.textContent = parts.join(' ｜ ');
  }

  document.querySelectorAll('[data-bp-tab]').forEach((b) => b.classList.toggle('is-active', b.dataset.bpTab === bpTab));

  if (bpTab === 'items') {
    content.innerHTML = BACKPACK_ITEMS.map((it) => {
      const cnt = getBackpackCount(it);
      const ic = it.img ? `<img src="${it.img}" alt="">` : it.icon;
      return `<div class="gm-bp-card">
        <div class="gm-bp-ic">${ic}</div>
        <div class="gm-bp-info">
          <b>${it.name}<span class="gm-bp-qty">×${cnt}</span></b>
          <small>${it.desc}</small>
        </div>
        <button type="button" class="gm-bp-act" data-bp-use="${it.id}" ${cnt > 0 ? '' : 'disabled'}>${cnt > 0 ? '使用' : '用完'}</button>
      </div>`;
    }).join('');
  } else if (bpTab === 'relics') {
    const list = Object.entries(save.items || {}).filter(([, c]) => c > 0);
    if (!list.length) {
      content.innerHTML = '<div class="gm-bp-empty">背包裡還沒有老物件。<br>走在街道上撿取黃金寶盒，或使用「幸運探險羅盤」就能發現老物件！</div>';
    } else {
      content.innerHTML = list.map(([name, cnt]) => `<div class="gm-bp-card">
        <div class="gm-bp-ic"><img src="${OLD_ITEM_ICONS[name] || iconUrl('sp-item')}" alt="${name}"></div>
        <div class="gm-bp-info">
          <b>${name}<span class="gm-bp-qty">×${cnt}</span></b>
          <small>${cnt > 1 ? '有重複收藏，可鑑定兌換 +30 經驗與 +50 積分（會保留 1 件）' : '已收錄於老物件圖鑑（保留珍藏）'}</small>
        </div>
        <button type="button" class="gm-bp-act" data-bp-appraise="${name.replace(/"/g, '&quot;')}" ${cnt > 1 ? '' : 'disabled'}>${cnt > 1 ? '鑑定' : '珍藏'}</button>
      </div>`).join('');
    }
  } else if (bpTab === 'gifts') {
    const charmCards = EQUIP_CHARMS.map((c) => {
      const owned = Number(save.redeemed?.[c.gift]) || 0;
      const on = save.equipped?.charm === c.id;
      return `<div class="gm-bp-card">
        <div class="gm-bp-ic"><img src="${c.img}" alt=""></div>
        <div class="gm-bp-info">
          <b>${c.name}<span class="gm-bp-qty">×${owned}</span></b>
          <small>${c.desc}</small>
        </div>
        <button type="button" class="gm-bp-act ${on ? 'is-equipped' : ''}" data-bp-equip="${c.id}" ${owned > 0 ? '' : 'disabled'}>${on ? '卸下' : (owned > 0 ? '裝備' : '未擁有')}</button>
      </div>`;
    }).join('');
    const otherRedeemed = Object.entries(save.redeemed || {}).filter(([n, c]) => c > 0 && n !== '台味茄芷袋');
    const giftRows = otherRedeemed.map(([n, c]) => `<div class="gm-bp-card">
      <div class="gm-bp-ic"><img src="${n === '古早味冬瓜茶' ? 'icons/game/tea.png' : 'icons/game/bag.png'}" alt=""></div>
      <div class="gm-bp-info"><b>${n}<span class="gm-bp-qty">×${c}</span></b><small>環保兌換台灣好禮</small></div>
    </div>`).join('');
    content.innerHTML = `<div class="gm-bp-sec">可裝備探索飾品</div>${charmCards}`
      + `<div class="gm-bp-sec">已兌換好禮（目前煙蒂：${save.butts || 0} 根）</div>`
      + (giftRows || '<div class="gm-bp-empty">撿起路上的煙蒂後，可點下方「計分板／煙蒂兌換」換取台灣好禮！</div>');
  } else {
    const stamps = Object.values(save.stamps || {});
    const pieces = Object.values(save.pieces || {});
    content.innerHTML =
      `<div class="gm-bp-sec">紀念章冊（${stamps.length}）</div>` +
      (stamps.length ? `<div class="gm-bp-chips">${stamps.slice(-24).reverse().map((x) => `<span class="gm-bp-chip"><img src="${stampIcon(x.n, KINDS[x.k]?.color || '#3E6B4F')}" alt="" style="width:18px;height:18px;vertical-align:middle;margin-right:4px">${x.n}</span>`).join('')}</div>` : '<div class="gm-bp-empty">尚未收集紀念章，走到古蹟或老店 40 公尺內按「拍照驗證」。</div>') +
      `<div class="gm-bp-sec">記憶碎片（${pieces.length}）</div>` +
      (pieces.length ? `<div class="gm-bp-chips">${pieces.slice(-24).reverse().map((n) => `<span class="gm-bp-chip">${n}</span>`).join('')}</div>` : '<div class="gm-bp-empty">尚未收集記憶碎片，多在街道探索即可點亮！</div>');
  }
}
function openBackpack() {
  closeSheet(); closeBag(); closeMenu(); closeQuest(); closeDex();
  renderBackpack();
  showSheet($('gmBackpackSheet'));
}
function closeBackpack() {
  const el = $('gmBackpackSheet');
  if (!el || !el.classList.contains('is-show')) return;
  el.classList.remove('is-show');
  syncSheetOpen();
  setTimeout(() => { if (!el.classList.contains('is-show')) el.hidden = true; }, 320);
}
document.querySelector('[data-close-backpack]')?.addEventListener('click', closeBackpack);
$('gmBpTabs')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-bp-tab]');
  if (!b) return;
  bpTab = b.dataset.bpTab;
  renderBackpack();
});
$('gmBpContent')?.addEventListener('click', (e) => {
  const useBtn = e.target.closest('[data-bp-use]');
  if (useBtn) { useBackpackItem(useBtn.dataset.bpUse); return; }
  const eqBtn = e.target.closest('[data-bp-equip]');
  if (eqBtn) { toggleEquipCharm(eqBtn.dataset.bpEquip); return; }
  const apBtn = e.target.closest('[data-bp-appraise]');
  if (apBtn) { appraiseRelic(apBtn.dataset.bpAppraise); return; }
});
document.querySelectorAll('[data-bp-nav]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const to = btn.dataset.bpNav;
    closeBackpack();
    if (to === 'dex') openDex();
    else if (to === 'score') openBag();
  });
});

/* ========== 獅仔收藏庫（未解鎖縣市先用影子剪影代替） ========== */
let dexTab = 'all';
function renderDex() {
  const thumbs = renderBuddyThumbnails();
  const have = new Set(save.buddyList);
  const commSet = new Set(COMMUNITY_IDS);
  $('gmDexCount').textContent = `${save.buddyList.length} / ${BUDDY_STYLES.length}`;
  document.querySelectorAll('[data-dex-tab]').forEach((b) => b.classList.toggle('is-active', b.dataset.dexTab === dexTab));
  const list = BUDDY_STYLES.filter((st) => dexTab === 'all' || (dexTab === 'community' ? commSet.has(st.id) : !commSet.has(st.id)));
  $('gmDexGrid').innerHTML = list.map((st, idx) => {
    const unlocked = have.has(st.id);
    const isComm = commSet.has(st.id);
    const county = isComm ? '一般社區' : st.name.split('・')[0];
    const title = unlocked ? st.name.replace(/^[^・]+・/, '') : '？？？';
    const sub = unlocked ? (isComm ? '一般社區' : `${county}限定`) : (isComm ? '社區街道可遇見' : `前往「${county}」解鎖`);
    const img = thumbs[st.id] || '';
    return `<button type="button" class="gm-dex-card ${unlocked ? '' : 'is-locked'}" data-dex-id="${st.id}">
      <span class="gm-dex-tag ${isComm ? '' : 'is-local'}">${isComm ? '社區' : county}</span>
      <div class="gm-dex-img-wrap">${img ? `<img class="gm-dex-img" src="${img}" alt="">` : ''}${unlocked ? '' : '<i class="gm-dex-q">?</i>'}</div>
      <b>${title}</b>
      <small>${sub}</small>
    </button>`;
  }).join('');
}
function openDex() {
  closeSheet(); closeBag(); closeMenu(); closeQuest();
  renderDex();
  showSheet($('gmLionDex'));
}
function closeDex() {
  const d = $('gmLionDex');
  if (!d || !d.classList.contains('is-show')) return;
  d.classList.remove('is-show');
  syncSheetOpen();
  setTimeout(() => { if (!d.classList.contains('is-show')) d.hidden = true; }, 320);
}
document.querySelector('[data-close-dex]')?.addEventListener('click', closeDex);
$('gmDexTabs')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-dex-tab]');
  if (!b) return;
  dexTab = b.dataset.dexTab;
  renderDex();
});
$('gmDexGrid')?.addEventListener('click', (e) => {
  const c = e.target.closest('[data-dex-id]');
  if (!c) return;
  const st = BUDDY_STYLES.find((x) => x.id === c.dataset.dexId);
  if (!st) return;
  if (save.buddyList.includes(st.id)) {
    toast(`已收集「${st.name}」！`);
  } else {
    const isComm = COMMUNITY_IDS.includes(st.id);
    const county = st.name.split('・')[0];
    toast(isComm ? '這隻社區獅仔還沒遇見，在巷口街道走走看吧！' : `還沒去過「${county}」，走到當地街道就有機會遇見牠！`);
  }
});

/* ========== 解鎖新獅仔 3D 動畫頁 ========== */
let unlockStage = null;
function playUnlockChime() {
  playSfx('unlock');
}
function closeUnlockLion() {
  const el = $('gmUnlock');
  if (!el || el.hidden) return;
  el.classList.remove('is-show', 'is-revealed');
  unlockStage?.stop();
  setTimeout(() => { if (!el.classList.contains('is-show')) el.hidden = true; }, 260);
}
function showUnlockLion(st, isLocal) {
  const el = $('gmUnlock'), cv = $('gmUnlockCv');
  if (!el || !cv) return;
  closeSheet(); closeBag(); closeMenu(); closeQuest(); closeDex();
  const county = st.name.split('・')[0];
  const tag = $('gmUnlockTag');
  tag.textContent = '發現新夥伴…';
  tag.className = 'gm-unlock-tag';
  $('gmUnlockName').textContent = '發現新夥伴…';
  $('gmUnlockBio').textContent = '神秘的影子正在靠近…';
  $('gmUnlockCount').textContent = `${save.buddyList.length} / ${BUDDY_STYLES.length}`;
  $('gmUnlockBar').style.width = `${(save.buddyList.length / BUDDY_STYLES.length) * 100}%`;
  el.classList.remove('is-revealed');
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('is-show'));
  if (!unlockStage) unlockStage = createBuddyUnlockStage(cv);
  unlockStage.start(st.id, () => {
    el.classList.add('is-revealed');
    tag.textContent = isLocal ? `【${county}限定】` : '【一般社區夥伴】';
    tag.classList.toggle('is-local', isLocal);
    $('gmUnlockName').textContent = st.name;
    $('gmUnlockBio').textContent = st.bio || '新的台灣小夥伴加入你的探索隊伍！';
    playUnlockChime();
    navigator.vibrate?.([30, 40, 60]);
  });
}
$('gmUnlockOk')?.addEventListener('click', closeUnlockLion);
$('gmUnlockDex')?.addEventListener('click', () => { closeUnlockLion(); openDex(); });

/* ========== 四合一慶祝動畫（蓋章／煙蒂開箱／點亮縣市／本趟結算） ========== */
let sumStage = null;
function closeCelebrate() {
  const el = $('gmCelebrate');
  if (!el || el.hidden) return;
  el.classList.remove('is-show', 'is-revealed', 'is-slam', 'is-box');
  setTimeout(() => { if (!el.classList.contains('is-show')) el.hidden = true; }, 260);
}
$('gmCelOk')?.addEventListener('click', closeCelebrate);

function openCelebrate({ tag, isLocal, title, sub, imgSrc, mode, stars, statsHtml }) {
  const el = $('gmCelebrate');
  if (!el) return;
  closeSheet(); closeBag(); closeMenu(); closeQuest(); closeDex();
  const tagEl = $('gmCelTag');
  tagEl.textContent = tag;
  tagEl.className = `gm-unlock-tag${isLocal ? ' is-local' : ''}`;
  $('gmCelTitle').textContent = title;
  $('gmCelSub').textContent = sub;
  const img = $('gmCelImg'), cv = $('gmCelCv'), stEl = $('gmCelStars'), statEl = $('gmCelStats');
  img.hidden = !imgSrc;
  if (imgSrc) img.src = imgSrc;
  cv.hidden = mode !== 'summary';
  stEl.hidden = !stars;
  if (stars) stEl.innerHTML = Array.from({ length: 3 }, (_, i) => `<i class="${i < stars ? 'is-lit' : ''}">★</i>`).join('');
  statEl.hidden = !statsHtml;
  if (statsHtml) statEl.innerHTML = statsHtml;
  const shareBtn = $('gmCelShare');
  if (shareBtn) shareBtn.hidden = mode !== 'summary';
  el.classList.remove('is-revealed', 'is-slam', 'is-box');
  el.hidden = false;
  requestAnimationFrame(() => {
    el.classList.add('is-show', 'is-revealed');
    if (mode === 'slam') el.classList.add('is-slam');
    if (mode === 'box') el.classList.add('is-box');
  });
  playSfx(mode === 'box' ? 'redeem' : mode === 'slam' ? 'stamp' : 'unlock');
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.([25, 35, 50]);
}
$('gmCelShare')?.addEventListener('click', async () => {
  playSfx('tap');
  const name = JSON.parse(localStorage.getItem('mitu-profile') || 'null')?.name || '偵探';
  const res = await shareOrDownloadCard({
    name,
    look: myLook(),
    co2Kg: co2Kg(save.meters) + (save.transitCo2 || 0),
    butts: save.buttsTotal || save.butts || 0,
    counties: Object.keys(save.litCounties || {}).length,
    buddies: save.buddies || 0,
    meters: save.meters || 0,
    stamps: Object.keys(save.stamps || {}).length,
  });
  if (res?.method === 'download') toast('已產生並下載減碳戰報圖卡！');
});

function celebrateStamp(p) {
  openCelebrate({
    tag: `${KINDS[p.k].label}紀念章`,
    isLocal: true,
    title: p.n,
    sub: `蓋章成功！+${POINTS.stamp} 分（第 ${Object.keys(save.stamps).length} 個章）`,
    imgSrc: stampIcon(p.n, KINDS[p.k].color),
    mode: 'slam',
  });
}

function celebrateRedeem(item) {
  openCelebrate({
    tag: '煙蒂環保開箱',
    isLocal: false,
    title: item.gift,
    sub: `街角又乾淨了一點！環保獎勵 +${item.bonus} 分`,
    imgSrc: item.icon || 'icons/game/butt.png',
    mode: 'box',
  });
}

function celebrateCounty(countyId) {
  const st = BUDDY_STYLES.find((x) => x.id === countyId);
  const cName = st ? st.name.split('・')[0] : countyId;
  const bName = st ? st.name : '當地限定獅仔';
  openCelebrate({
    tag: '點亮台灣新縣市',
    isLocal: true,
    title: `抵達「${cName}」！`,
    sub: `這區有「${bName}」出沒中，快在街道上找找牠！`,
    imgSrc: iconUrl('sp-buddy'),
    mode: 'slam',
  });
}

function celebrateSummary() {
  const sM = session ? Math.max(0, save.meters - session.b.m) : save.meters;
  const sScore = session ? Math.max(0, scoreOf() - session.b.score) : scoreOf();
  const stars = sScore >= 400 ? 3 : sScore >= 150 ? 2 : 1;
  openCelebrate({
    tag: '本趟探索結算',
    isLocal: true,
    title: '太棒了，隊伍完成探險！',
    sub: `帶著 ${save.buddies} 隻獅仔夥伴一起為台灣減碳！`,
    mode: 'summary',
    stars,
    statsHtml: `<div><b id="gmSumCo2">0.00 kg</b><span>減少碳排</span></div><div><b id="gmSumScore">0</b><span>本趟分數</span></div><div><b>${fmtDist(sM).replace(' ', '')}</b><span>移動距離</span></div>`,
  });
  const cv = $('gmCelCv');
  if (cv) {
    if (!sumStage) sumStage = createAvatarStage(cv, { look: myLook(), camera: 'studio', companions: save.buddyList });
    else { sumStage.setLook(myLook()); sumStage.setCompanions(save.buddyList); }
    sumStage.setSpin(-0.28);
    sumStage.triggerAction('jump');
  }
  const targetCo2 = co2Kg(sM), t0 = performance.now();
  const animNum = (now) => {
    const k = Math.min(1, (now - t0) / 900);
    if ($('gmSumCo2')) $('gmSumCo2').textContent = `${(targetCo2 * k).toFixed(2)} kg`;
    if ($('gmSumScore')) $('gmSumScore').textContent = Math.round(sScore * k).toLocaleString();
    if (k < 1) requestAnimationFrame(animNum);
  };
  requestAnimationFrame(animNum);
}

/* ========== 遊戲選單（齒輪）：退出、投降都在這裡，畫面上不放返回鍵 ========== */
let confirmAct = null;
function openMenu() {
  closeSheet(); closeBag(); closeQuest(); closeDex();
  confirmAct = null;
  document.querySelectorAll('[data-menu][data-label]').forEach((b) => { b.firstChild.textContent = b.dataset.label; b.classList.remove('is-confirm'); });
  showSheet($('gmMenu'));
}
function closeMenu() {
  const m = $('gmMenu');
  if (!m.classList.contains('is-show')) return;
  m.classList.remove('is-show');
  syncSheetOpen();
  setTimeout(() => { if (!m.classList.contains('is-show')) m.hidden = true; }, 320);
}
$('gmMenuBtn').addEventListener('click', () => ($('gmMenu').classList.contains('is-show') ? closeMenu() : openMenu()));
$('gmSurrender').hidden = MODE !== 'quest';
$('gmMenu').addEventListener('click', (e) => {
  const b = e.target.closest('[data-menu]');
  if (!b) return;
  const act = b.dataset.menu;
  if (act === 'resume') { closeMenu(); return; }
  if (act === 'summary') { closeMenu(); celebrateSummary(); return; }
  if (act === 'ar') {
    closeMenu();
    const cid = nearestCounty(me || DEFAULT_CENTER);
    const cName = BUDDY_STYLES.find((x) => x.id === cid)?.name.split('・')[0] || '台灣探險';
    openArPhotoModal({ spotName: cName, buddyIds: save.buddyList, look: myLook(), onToast: toast });
    return;
  }
  if (act === 'transit') { closeMenu(); openTransitModal(); return; }
  if (act === 'download') { closeMenu(); downloadArea(me || map.getCenter().toArray()); return; }
  // 退出、投降要按兩次確認
  if (confirmAct !== act) {
    document.querySelectorAll('[data-menu][data-label]').forEach((x) => { x.firstChild.textContent = x.dataset.label; x.classList.remove('is-confirm'); });
    b.dataset.label ||= b.firstChild.textContent;
    b.firstChild.textContent = act === 'exit' ? '再按一次，確定退出' : '再按一次，確定投降';
    b.classList.add('is-confirm');
    confirmAct = act;
    return;
  }
  if (act === 'surrender') { sessionStorage.setItem('mitu-game-surrender', QUEST.id); if (session) session.gaveUp = true; }
  saveNow();
  sessionStorage.removeItem('mitu-playing'); // 主頁回到「還沒開始遊戲」
  location.href = 'index.html';
});

/* ========== 玩家：3D 小人 ========== */
const meEl = document.createElement('div');
meEl.className = 'gm-me3d is-roam'; // 畫布大一點，獅仔在旁邊跑
const meCanvas = document.createElement('canvas');
meEl.appendChild(meCanvas);
const stage = createAvatarStage(meCanvas, { look: myLook(), companions: save.buddyList, roam: true });
// 小人腳底大約在畫布高度 62% 的地方，往上移一點讓腳踩在定位點
const meMarker = new maplibregl.Marker({ element: meEl, offset: [0, -24], pitchAlignment: 'viewport', rotationAlignment: 'viewport' });
map.on('rotate', () => stage.setMapBearing(map.getBearing()));
map.on('pitch', () => stage.setPitch(map.getPitch()));
stage.setPitch(55);

let me = null;            // 小人現在的位置
let following = true;     // 鏡頭跟著小人
let sim = params.get('demo') === '1';
let walkingTimer;
let speedKmh = 0, overSpeed = false, inTransit = false, lastGpsFix = null, slowSince = 0;
let moveState = classifyMovement({ speedKmh: 0 });
startMotionSensor();

// 測速安全警告條與大眾運輸辨識條
const speedWarn = document.createElement('div');
speedWarn.className = 'gm-speed-warn';
speedWarn.setAttribute('role', 'alert');
speedWarn.hidden = true;
document.body.appendChild(speedWarn);

function applyMovementState(ts = Date.now()) {
  const nextState = classifyMovement({ speedKmh, lng: me?.[0], lat: me?.[1] });
  const prevTransit = inTransit;
  moveState = nextState;
  const subEl = $('gmTransitSub');
  if (subEl) subEl.textContent = `目前：${nextState.icon} ${nextState.label}`;

  if (nextState.isTransit) {
    slowSince = 0;
    overSpeed = false;
    inTransit = true;
    document.body.classList.remove('is-overspeed');
    stage.setWalking(false);
    speedWarn.classList.add('is-transit');
    speedWarn.textContent = `${nextState.icon} ${nextState.label}｜${nextState.detail}`;
    speedWarn.hidden = false;
    if (!prevTransit) toast(`偵測到搭乘大眾運輸：${nextState.label}（持續累積減碳）`, 3200);
    return;
  }

  inTransit = false;
  speedWarn.classList.remove('is-transit');
  if (nextState.overSpeed) {
    slowSince = 0;
    if (!overSpeed) {
      overSpeed = true;
      document.body.classList.add('is-overspeed');
      stage.setWalking(false);
    }
    speedWarn.textContent = `時速 ${Math.round(speedKmh)} km/h（超過 ${SPEED_LIMIT_KMH} km/h 上限）— 已暫停收集與計分，請注意行車安全！`;
    speedWarn.hidden = false;
  } else if (overSpeed) {
    if (!slowSince) slowSince = ts;
    if (ts - slowSince >= 2000) {
      overSpeed = false;
      document.body.classList.remove('is-overspeed');
      speedWarn.hidden = true;
      toast(`車速已降至 ${SPEED_LIMIT_KMH} km/h 以下，恢復探索收集！`);
    }
  } else {
    speedWarn.hidden = true;
  }
}

// 大眾運輸與體感辨識設定彈窗
let transitModal = null;
function openTransitModal() {
  if (!transitModal) {
    transitModal = document.createElement('div');
    transitModal.className = 'gm-transit-modal';
    transitModal.hidden = true;
    transitModal.innerHTML = `
      <div class="gm-transit-card" role="dialog" aria-modal="true" aria-label="大眾運輸與體感辨識">
        <h3>大眾運輸與體感辨識</h3>
        <div class="gm-transit-status" id="gmTrStatus"></div>
        <button type="button" class="gm-btn w-full mb-2" id="gmTrSensorBtn">開啟手機動態感測（Activity / Core Motion）</button>
        <div style="font-size:12px;font-weight:700;color:#4A5A50;margin-top:6px;">示範模式（評審 Demo 可直接切換測試）</div>
        <div class="gm-transit-demos" id="gmTrDemos">
          <button type="button" data-demo="off">真實偵測</button>
          <button type="button" data-demo="bus">模擬公車</button>
          <button type="button" data-demo="metro">模擬捷運</button>
        </div>
        <label class="gm-transit-field">TDX Client ID（選填，即時公車比對）
          <input type="text" id="gmTrId" placeholder="填入交通部 TDX Client ID" autocomplete="off">
        </label>
        <label class="gm-transit-field">TDX Client Secret（選填）
          <input type="password" id="gmTrSec" placeholder="填入 TDX Client Secret" autocomplete="off">
        </label>
        <div style="display:flex;gap:8px;margin-top:12px;">
          <button type="button" class="gm-btn gm-btn-primary" style="flex:1" id="gmTrSave">儲存並套用</button>
          <button type="button" class="gm-btn" id="gmTrClose">關閉</button>
        </div>
      </div>`;
    document.body.appendChild(transitModal);
    transitModal.addEventListener('click', (e) => { if (e.target === transitModal) transitModal.hidden = true; });
    transitModal.querySelector('#gmTrClose').addEventListener('click', () => { transitModal.hidden = true; });
    transitModal.querySelector('#gmTrSensorBtn').addEventListener('click', async () => {
      const r = await requestMotionPermission();
      toast(r.ok ? '已開啟手機動態感測！' : r.reason);
      syncTransitModal();
    });
    transitModal.querySelector('#gmTrDemos').addEventListener('click', (e) => {
      const b = e.target.closest('[data-demo]');
      if (!b) return;
      saveTransitConfig({ demoMode: b.dataset.demo });
      applyMovementState();
      syncTransitModal();
    });
    transitModal.querySelector('#gmTrSave').addEventListener('click', () => {
      saveTransitConfig({
        clientId: transitModal.querySelector('#gmTrId').value,
        clientSecret: transitModal.querySelector('#gmTrSec').value,
      });
      if (me) refreshTdxBuses(nearestCounty(me));
      applyMovementState();
      toast('已儲存大眾運輸辨識設定！');
      transitModal.hidden = true;
    });
  }
  syncTransitModal();
  transitModal.hidden = false;
}
function syncTransitModal() {
  if (!transitModal) return;
  const cfg = getTransitConfig();
  const ms = getMotionState();
  transitModal.querySelector('#gmTrId').value = cfg.clientId || '';
  transitModal.querySelector('#gmTrSec').value = cfg.clientSecret || '';
  transitModal.querySelectorAll('#gmTrDemos [data-demo]').forEach((b) => b.classList.toggle('is-on', b.dataset.demo === (cfg.demoMode || 'off')));
  transitModal.querySelector('#gmTrStatus').innerHTML =
    `<b>移動判讀：</b>${moveState.icon} ${moveState.label}<br>` +
    `<b>動態感測：</b>${ms.active ? `運作中（${ms.label}）` : (ms.supported ? '待授權或尚未晃動' : '此瀏覽器不支援')}<br>` +
    `<b>TDX 即時公車：</b>${cfg.clientId ? '已設定金鑰' : '未設定（使用捷運走廊＋示範備援）'}`;
}

function updateSpeed(p, coords, ts) {
  if (sim) return;
  let raw = null;
  if (typeof coords?.speed === 'number' && coords.speed >= 0) {
    raw = coords.speed * 3.6;
  } else if (lastGpsFix) {
    const dt = (ts - lastGpsFix.ts) / 1000;
    const dist = meters(lastGpsFix.p, p);
    if (dt >= 0.8 && dist <= 250) raw = (dist / dt) * 3.6;
  }
  lastGpsFix = { p, ts };
  if (raw === null || !Number.isFinite(raw)) return;
  speedKmh = speedKmh ? speedKmh * 0.4 + raw * 0.6 : raw;
  if (speedKmh > 12) refreshTdxBuses(nearestCounty(p));
  applyMovementState(ts);
}
function checkSpeedLock() {
  if (!overSpeed) return false;
  toast(`車速過快（${Math.round(speedKmh)} km/h，限 ${SPEED_LIMIT_KMH} km/h 以下），請停妥後再操作`);
  return true;
}
function setFollow(v) {
  following = v;
  $('gmLocate').classList.toggle('is-follow', v);
}
map.on('dragstart', () => setFollow(false));
$('gmLocate').addEventListener('click', () => {
  if (!me) { startGps(); return; }
  setFollow(true);
  map.easeTo({ center: me, zoom: Math.max(map.getZoom(), 16.5), pitch: 55, duration: 700 });
});

// 小人移動（每次位置更新都從這裡進來）
let lastMoveAt = 0;
let stepFrom = null; // 上一次算進距離的位置（畫面很順時每格只移動幾公分，要累積起來才算）
function moveTo(next) {
  me = next;
  meMarker.setLngLat(next);
  if (!meMarker._map) meMarker.addTo(map);
  if (following) map.jumpTo({ center: next });
  if (inTransit) {
    if (stepFrom) {
      const td = meters(stepFrom, next);
      if (td >= 1 && td <= 500) {
        save.transitMeters = (save.transitMeters || 0) + td;
        save.transitCo2 = (save.transitCo2 || 0) + (td / 1000) * (moveState.co2Factor || 0.14);
        persist();
      }
    }
    stepFrom = next;
    stage.setWalking(false);
    return;
  }
  if (overSpeed) { stepFrom = next; stage.setWalking(false); return; } // 超過 25 km/h 時暫停計步、迷霧、腳印與收集
  markVisited(next); // 迷霧：走過的地方點亮
  const curCounty = nearestCounty(next);
  if (!sim && curCounty && !save.litCounties[curCounty]) {
    save.litCounties[curCounty] = 1;
    persist();
    celebrateCounty(curCounty);
  }
  const prev = stepFrom;
  if (!prev) { stepFrom = next; return; }
  const d = meters(prev, next);
  if (d < 0.3) return;
  stepFrom = next;
  if (d > 200) return; // GPS 亂跳就不算
  lastMoveAt = performance.now();
  stage.setHeading(bearingOf(prev, next));
  stage.setWalking(true);
  clearTimeout(walkingTimer);
  walkingTimer = setTimeout(() => stage.setWalking(false), sim ? 250 : 1600);
  const before = Math.floor(save.meters / 100);
  save.meters += d;
  daily().meters += d;
  bumpDaily('co2', co2Kg(d));
  if (Math.floor(save.meters / 100) !== before) { renderStats(); bumpDaily('meters', 0); } // 每走 100 公尺加分
  addFootprints(prev, next, d);
  checkPickups();
  if (nav) updateNav();
  persist();
}

// GPS：兩次定位之間用動畫補起來，看起來像在走路
let glide = null;
function glideTo(target) {
  if (!me) { moveTo(target); return; }
  const from = me, start = performance.now(), dur = Math.min(1200, Math.max(300, meters(from, target) * 120));
  glide = { target };
  const step = (now) => {
    if (!glide || glide.target !== target) return;
    const t = Math.min(1, (now - start) / dur);
    moveTo(lerp(from, target, t));
    if (t < 1) requestAnimationFrame(step); else glide = null;
  };
  requestAnimationFrame(step);
}

let watchId = null, firstFix = true;
function startGps() {
  if (sim) return;
  if (!('geolocation' in navigator)) { enterSim('這台裝置不支援定位'); return; }
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition((pos) => {
    const p = [pos.coords.longitude, pos.coords.latitude];
    if (!inTaiwan(p)) { if (firstFix) enterSim('你目前不在台灣'); firstFix = false; return; }
    if (pos.coords.accuracy > 80 && me) return; // 太不準的定位先不理
    $('gmLocate').classList.remove('is-off');
    updateSpeed(p, pos.coords, pos.timestamp || Date.now());
    if (firstFix) { firstFix = false; me = null; stepFrom = null; moveTo(p); map.jumpTo({ center: p }); refreshSpawns(); return; }
    glideTo(p);
  }, (err) => {
    $('gmLocate').classList.add('is-off');
    if (firstFix) enterSim(err.code === 1 ? '沒有定位權限' : '暫時抓不到位置');
    firstFix = false;
  }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 });
}
function enterSim(reason) {
  sim = true;
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  if (!me) moveTo(DEFAULT_CENTER);
  toast(`${reason ? reason + '，' : ''}先用示範模式：點地圖任一處，小人會走過去`, 4200);
  refreshSpawns();
}
function startPlayer() {
  setFollow(true);
  if (sim) enterSim('');
  else { moveTo(DEFAULT_CENTER); startGps(); }
}

/* ========== 腳印：左右極簡鞋印交替（只顯示最近 15 步） ========== */
let stepCarry = 0;
function trailFC() {
  const recent = trail.slice(-RECENT_STEPS);
  const n = recent.length;
  return { type: 'FeatureCollection', features: recent.map(([lng, lat, k, b], i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { k: k ? 'logo' : 'tw', b, age: n - 1 - i } })) };
}
// 腳印所在的 4 公尺方格：走回同一個地方時，把舊的拿掉換成新的，不會一層疊一層
const cellOf = ([lng, lat]) => `${Math.round((lng * 111320 * Math.cos((lat * Math.PI) / 180)) / STEP_CELL_M)}:${Math.round((lat * 111320) / STEP_CELL_M)}`;
let trailDirty = false;
function addFootprints(prev, next, d) {
  const b = bearingOf(prev, next);
  let along = STEP_M - stepCarry;
  while (along <= d) {
    const p = lerp(prev, next, along / d);
    const kind = trail.length ? 1 - trail[trail.length - 1][2] : 0; // 0 = 台灣、1 = Logo，一步一步交替
    const side = kind ? 1 : -1;    // 左右腳
    const rad = (b * Math.PI) / 180;
    const q = offsetM(p, Math.cos(rad) * side * 0.45, -Math.sin(rad) * side * 0.45);
    const c = cellOf(q);
    if (trail.length) trail = trail.filter((t) => cellOf(t) !== c);
    trail.push([+q[0].toFixed(6), +q[1].toFixed(6), kind, Math.round(b)]);
    along += STEP_M;
  }
  stepCarry = (stepCarry + d) % STEP_M;
  if (trail.length > 1500) trail = trail.slice(-1500);
  trailDirty = true;
}
setInterval(() => { if (trailDirty && map.getSource('trail')) { map.getSource('trail').setData(trailFC()); trailDirty = false; } }, 400);

/* ========== 路邊收集 ========== */
const CELL = 0.0015; // 約 160 公尺一格
const spawnCache = new Map(); // cellKey → [{id,t,pos}]
// 路邊的東西要放在路上：從已載入的圖磚資料找道路（不受畫面範圍限制，鏡頭拉很近也找得到）
const ROAD_CLASSES = new Set(['minor', 'service', 'track', 'path', 'tertiary', 'secondary', 'primary', 'pedestrian']);
let roadCache = null, roadCacheAt = 0;
function roadLines() {
  if (roadCache?.length && performance.now() - roadCacheAt < 8000) return roadCache;
  roadCache = [];
  for (const f of map.querySourceFeatures('openmaptiles', { sourceLayer: 'transportation' })) {
    if (!ROAD_CLASSES.has(f.properties.class) || f.properties.brunnel === 'tunnel') continue;
    const g = f.geometry;
    if (g.type === 'LineString') roadCache.push(g.coordinates);
    else if (g.type === 'MultiLineString') roadCache.push(...g.coordinates);
  }
  roadCacheAt = performance.now();
  return roadCache;
}
function snapToRoad(pos) {
  const lines = roadLines();
  if (!lines.length) return null; // 圖磚還沒載入，等等再試
  const k = Math.cos((pos[1] * Math.PI) / 180);
  let best = null, bd = Infinity;
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i];
    if (Math.abs(a[1] - pos[1]) > 0.0012 && Math.abs(b[1] - pos[1]) > 0.0012) continue;
    if (Math.abs(a[0] - pos[0]) > 0.0013 && Math.abs(b[0] - pos[0]) > 0.0013) continue;
    // 線段 a-b 上離 pos 最近的點
    const ax = (a[0] - pos[0]) * k, ay = a[1] - pos[1], bx = (b[0] - pos[0]) * k, by = b[1] - pos[1];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    const q = lerp(a, b, t), d = meters(pos, q);
    if (d < bd) { bd = d; best = q; }
  }
  return bd < 80 ? best : false; // false = 附近真的沒路（例如公園中間），這個就不放
}
function cellSpawns(cx, cy) {
  const key = `${cx},${cy}`;
  if (spawnCache.has(key)) return spawnCache.get(key);
  const r = rng(`${today()}|${key}`);
  const list = [];
  for (let i = 0; i < 3; i++) { // 第 3 個是藏起來的，要用探索器才看得到
    const raw = [(cx + r()) * CELL, (cy + r()) * CELL];
    const pos = snapToRoad(raw);
    const roll = r(), pick = Math.floor(r() * OLD_ITEMS.length);
    if (pos === null) return null; // 圖磚還沒載入，等等再試
    if (!pos) continue;
    const t = roll < 0.62 ? 'item' : roll < 0.88 ? 'clue' : 'buddy';
    list.push({ id: `${today()}|${key}|${i}`, t, pos, pick, hidden: i === 2 });
  }
  // 路邊煙蒂（像皮克敏沿路吸取的精華一樣，每格路上固定放 2 根，走過即可撿起兌換）
  for (let i = 0; i < 2; i++) {
    const raw = [(cx + r()) * CELL, (cy + r()) * CELL];
    const pos = snapToRoad(raw);
    if (pos === null) return null;
    if (!pos) continue;
    list.push({ id: `${today()}|${key}|b${i}`, t: 'butt', pos, pick: 0, hidden: false });
  }
  spawnCache.set(key, list);
  return list;
}
const revealed = new Set(); // 探索器找到的隱藏東西
const visibleSpawn = (s) => !save.taken[s.id] && !(s.t === 'buddy' && save.buddies >= MAX_BUDDIES) && (!s.hidden || revealed.has(s.id));
function refreshSpawns() {
  if (!me || !map.getSource('spawns') || map.getZoom() < 15) return;
  const cx = Math.floor(me[0] / CELL), cy = Math.floor(me[1] / CELL);
  const out = [];
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
    const list = cellSpawns(cx + dx, cy + dy);
    if (list) for (const s of list) if (visibleSpawn(s)) out.push(s);
  }
  map.getSource('spawns').setData({ type: 'FeatureCollection', features: out.map((s) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: s.pos }, properties: { id: s.id, t: s.t, pick: s.pick } })) });
}
let lastSpawnAt = null;
function checkPickups() {
  if (!lastSpawnAt || meters(lastSpawnAt, me) > 40) { lastSpawnAt = me; refreshSpawns(); }
  // 路邊東西：走近自動撿
  for (const list of spawnCache.values()) for (const s of list) {
    if (visibleSpawn(s) && meters(me, s.pos) < PICK_AUTO_M) collect(s);
  }
  // 記憶碎片：走近地點
  let changed = false;
  for (const f of allPoints) {
    const c = f.geometry.coordinates;
    if (Math.abs(c[1] - me[1]) > 0.0005 || Math.abs(c[0] - me[0]) > 0.0006) continue;
    if (f.properties.c || meters(me, c) > PIECE_M) continue;
    f.properties.c = 1;
    save.pieces[f.properties.id] = f.properties.n;
    save.pk[f.properties.id] = f.properties.k;
    bumpDaily('pieces');
    changed = true;
    pop('記憶碎片', f.properties.n, `${KINDS[f.properties.k].label}的回憶，收進收藏了`, null);
  }
  if (changed) { refreshPois(); renderStats(); }
  updateStampReady();
}
function collect(s) {
  if (save.taken[s.id]) return;
  save.taken[s.id] = 1;
  if (s.t === 'butt') {
    save.butts = (save.butts || 0) + 1;
    save.buttsTotal = (save.buttsTotal || 0) + 1;
    bumpDaily('butts');
    playSfx('butt');
    pop('撿到煙蒂', '街道更乾淨了 +1', `目前有 ${save.butts} 根煙蒂（可在圖鑑兌換）`, 'icons/game/butt.png');
  } else if (s.t === 'item') {
    const name = OLD_ITEMS[s.pick % OLD_ITEMS.length];
    save.items[name] = (save.items[name] || 0) + 1;
    bumpDaily('items');
    let extraNote = save.items[name] > 1 ? `已經有 ${save.items[name]} 個了（可在背包鑑定）` : '新的收藏！';
    if (Math.random() < 0.45) {
      const dropPool = ['radar_charge', 'xp_boost', 'lucky_compass', 'clue_lens'];
      const dropId = dropPool[Math.floor(Math.random() * dropPool.length)];
      save.backpack[dropId] = (save.backpack[dropId] || 0) + 1;
      const dropMeta = BACKPACK_ITEMS.find((x) => x.id === dropId);
      extraNote += `・額外掉落背包道具「${dropMeta?.name || dropId}」`;
    }
    if (isXpBoostActive() || save.equipped?.charm === 'bag') awardExploreBonus(POINTS.item, 15);
    pop('撿到老物件', name, extraNote, OLD_ITEM_ICONS[name] || iconUrl('sp-item'));
  } else if (s.t === 'clue') {
    save.clues++;
    bumpDaily('clues');
    const left = CLUES_PER_PUZZLE - (save.clues % CLUES_PER_PUZZLE);
    if (save.clues % CLUES_PER_PUZZLE === 0) { save.puzzles++; pop('謎題線索卡', `集滿 ${CLUES_PER_PUZZLE} 張！`, `解開第 ${save.puzzles} 道謎題`, iconUrl('sp-clue')); }
    else pop('謎題線索卡', `第 ${save.clues} 張`, `再 ${left} 張就能解開一道謎題`, iconUrl('sp-clue'));
  } else {
    const { st, isLocal, isNew } = addBuddyFromPool(true);
    if (isNew) showUnlockLion(st, isLocal);
    else pop(isLocal ? '縣市限定夥伴' : '社區新夥伴', `${st.name}加入了！`, `現在有 ${save.buddies} 隻獅仔跟著你走`, iconUrl('sp-buddy'));
  }
  renderStats();
  refreshSpawns();
  persist();
}
function tapSpawn(f) {
  if (checkSpeedLock()) return;
  const s = [...spawnCache.values()].flat().find((x) => x.id === f.properties.id);
  if (!s || !me) return;
  const d = meters(me, s.pos);
  if (d <= PICK_TAP_M) collect(s);
  else toast(`再走近一點才撿得到（還差 ${fmtDist(d - PICK_TAP_M)}）`);
}

/* ========== 地圖內導航（步行） ========== */
let nav = null;
const ROUTER = 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/';
const ARROWS = {
  left: '<path d="M15 19V11a3 3 0 0 0-3-3H6M9 5 6 8l3 3"/>', right: '<path d="M9 19V11a3 3 0 0 1 3-3h6M15 5l3 3-3 3"/>',
  straight: '<path d="M12 20V5M7 10l5-5 5 5"/>', uturn: '<path d="M8 20V9a4 4 0 0 1 8 0v4M13 10l3 3 3-3"/>',
  arrive: '<path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.8-6 10-6 10Z"/><circle cx="12" cy="11" r="2.2"/>',
};
function stepText(s) {
  const m = s.maneuver, mod = m.modifier || '', name = s.name ? `進入${s.name}` : '';
  const dir = /left/.test(mod) ? (mod.includes('slight') ? '靠左' : '左轉') : /right/.test(mod) ? (mod.includes('slight') ? '靠右' : '右轉') : mod === 'uturn' ? '迴轉' : '直走';
  const arrow = /left/.test(mod) ? 'left' : /right/.test(mod) ? 'right' : mod === 'uturn' ? 'uturn' : 'straight';
  if (m.type === 'arrive') return { text: '抵達目的地', arrow: 'arrive' };
  if (m.type === 'depart') return { text: `出發${s.name ? `，沿著${s.name}` : ''}`, arrow: 'straight' };
  if (m.type === 'end of road') return { text: `走到底${dir}${name}`, arrow };
  if (m.type === 'roundabout' || m.type === 'rotary') return { text: `進入圓環${name}`, arrow };
  if (m.type === 'fork') return { text: `岔路${dir}${name}`, arrow };
  return { text: `${dir}${name}`, arrow };
}
async function fetchRoute(from, to) {
  const res = await fetch(`${ROUTER}${from[0]},${from[1]};${to[0]},${to[1]}?overview=full&geometries=geojson&steps=true`);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const j = await res.json();
  if (j.code !== 'Ok' || !j.routes?.length) throw new Error(j.code);
  const r = j.routes[0];
  const coords = r.geometry.coordinates;
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + meters(coords[i - 1], coords[i]));
  const nearestIdx = (p) => { let bi = 0, bd = Infinity; coords.forEach((c, i) => { const d = meters(p, c); if (d < bd) { bd = d; bi = i; } }); return bi; };
  const steps = r.legs[0].steps.map((s) => ({ ...stepText(s), at: nearestIdx(s.maneuver.location) }));
  return { coords, cum, steps, total: cum[cum.length - 1] };
}
async function navigateTo(dest, name) {
  if (!me) { toast('還沒找到你的位置'); return; }
  stopWalk();
  $('gmNav').hidden = false;
  document.body.classList.add('nav-open');
  $('gmNavStep').textContent = '規劃路線中…';
  $('gmNavLeft').textContent = `前往 ${name}`;
  $('gmNavArrow').innerHTML = `<svg viewBox="0 0 24 24">${ARROWS.straight}</svg>`;
  try {
    const route = await fetchRoute(me, dest);
    nav = { dest, name, route, idx: 0, rerouteAt: performance.now() };
    map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: route.coords }, properties: {} });
    setFollow(true);
    updateNav();
    if (sim) simWalk(route.coords);
  } catch (e) {
    console.error(e);
    endNav();
    toast(navigator.onLine ? '路線規劃失敗，請稍後再試' : '沒有網路，暫時不能規劃路線');
  }
}
async function updateNav() {
  const r = nav.route;
  // 找出現在走到路線上的哪一點（往前找一段就好）
  let bi = nav.idx, bd = Infinity;
  for (let i = Math.max(0, nav.idx - 3); i < Math.min(r.coords.length, nav.idx + 40); i++) {
    const d = meters(me, r.coords[i]);
    if (d < bd) { bd = d; bi = i; }
  }
  if (bi !== nav.idx || !nav.drawn) { // 走過的那段路線收掉，只畫還沒走的
    nav.drawn = true;
    map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: [me, ...r.coords.slice(bi + 1)] }, properties: {} });
  }
  nav.idx = bi;
  const left = r.total - r.cum[bi] + bd;
  if (meters(me, nav.dest) < 20 || left < 15) {
    const name = nav.name;
    endNav();
    pop('抵達', name, '到了！看看附近有什麼', null);
    checkPickups();
    return;
  }
  // 走偏 35 公尺以上就重新規劃（15 秒最多一次）
  if (!sim && bd > 35 && performance.now() - nav.rerouteAt > 15000) {
    nav.rerouteAt = performance.now();
    try { const nr = await fetchRoute(me, nav.dest); if (nav) { nav.route = nr; nav.idx = 0; map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: nr.coords }, properties: {} }); } } catch (e) {}
    return;
  }
  const next = r.steps.find((s) => s.at > bi) || r.steps[r.steps.length - 1];
  const toNext = r.cum[next.at] - r.cum[bi];
  $('gmNavStep').textContent = next.arrow === 'arrive' ? `${fmtDist(toNext)}後抵達` : `${fmtDist(toNext)}後${next.text}`;
  $('gmNavLeft').textContent = `前往 ${nav.name}・還有 ${fmtDist(left)}，走路約 ${Math.max(1, Math.round(left / 75))} 分鐘`;
  $('gmNavArrow').innerHTML = `<svg viewBox="0 0 24 24">${ARROWS[next.arrow]}</svg>`;
}
function setSafeNav(on) {
  document.body.classList.toggle('is-safe-nav', on);
  const btn = $('gmSafeNav');
  if (btn) {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
  }
  const tip = $('gmNavSafeTip');
  if (tip) tip.hidden = !on;
  if (on) { bumpDaily('safenav'); persist(); }
}
$('gmSafeNav')?.addEventListener('click', () => setSafeNav(!document.body.classList.contains('is-safe-nav')));

function endNav() {
  nav = null;
  stopWalk();
  setSafeNav(false);
  $('gmNav').hidden = true;
  document.body.classList.remove('nav-open');
  map.getSource('route')?.setData(emptyFC());
}
$('gmNavEnd').addEventListener('click', endNav);

// 示範模式：小人沿著路線自己走（比真的走路快 4 倍）
let simRaf = 0;
function simWalk(coords) {
  let i = 1, pos = me, last = performance.now();
  const speed = 6; // 公尺／秒
  const step = (now) => {
    const dt = Math.min(1, (now - last) / 1000); last = now; // 畫面卡頓時也照實際時間前進
    let move = speed * dt;
    while (move > 0 && i < coords.length) {
      const d = meters(pos, coords[i]);
      if (d <= move) { pos = coords[i]; move -= d; i++; } else { pos = lerp(pos, coords[i], move / d); move = 0; }
    }
    moveTo(pos);
    if (i < coords.length && nav) simRaf = requestAnimationFrame(step);
  };
  simRaf = requestAnimationFrame(step);
}
function stopWalk() { cancelAnimationFrame(simRaf); }

/* ========== 離線地圖 ========== */
// 算出某個範圍內的圖磚編號（z8～14；OpenFreeMap 的向量圖磚到 z14，更近的畫面是用 z14 放大）
function tilesAround([lng, lat], radiusM) {
  const out = [];
  const [w, s] = offsetM([lng, lat], -radiusM, -radiusM), [e, n] = offsetM([lng, lat], radiusM, radiusM);
  const tx = (x, z) => Math.floor(((x + 180) / 360) * 2 ** z);
  const ty = (y, z) => { const r = (y * Math.PI) / 180; return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z); };
  for (let z = 8; z <= 14; z++) for (let x = tx(w, z); x <= tx(e, z); x++) for (let y = ty(n, z); y <= ty(s, z); y++) out.push([z, x, y]);
  return out;
}
let downloading = false;
async function downloadArea(center, { radius = 3000, quiet = false, onProgress = null } = {}) {
  if (downloading) return false;
  const src = map.getSource('openmaptiles');
  const tpl = src?.tiles?.[0];
  if (!tpl) { if (!quiet) toast('地圖還沒準備好，等一下再試'); return false; }
  const offline = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
  // 沒有 Service Worker（第一次打開、或不是從 App 開）時，大廳還是先抓一遍，至少這次開地圖比較快
  if (!offline && !onProgress) { if (!quiet) toast('這個瀏覽器不支援離線地圖（請從主畫面的 App 開啟）'); return false; }
  downloading = true;
  navigator.storage?.persist?.();
  const tiles = tilesAround(center, radius);
  let done = 0, fail = 0;
  const queue = tiles.slice();
  const worker = async () => {
    while (queue.length) {
      const [z, x, y] = queue.shift();
      try { const r = await fetch(tpl.replace('{z}', z).replace('{x}', x).replace('{y}', y)); if (!r.ok) fail++; } catch (e) { fail++; }
      done++;
      onProgress?.(done / tiles.length);
      if (!quiet && done % 5 === 0) toast(`下載離線地圖 ${done}/${tiles.length}`, 1500);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  downloading = false;
  if (!quiet) toast(fail ? `下載完成，但有 ${fail} 塊失敗，有網路時再試一次` : `這一區（方圓 ${radius / 1000} 公里）已存好，沒網路也能看地圖`, 3200);
  return offline && !fail;
}

/* ========== AI 隊員：你有在走，他們就會在附近找到東西加分 ========== */
let feedTimer;
function feed(msg) {
  const el = $('gmFeed');
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(feedTimer);
  feedTimer = setTimeout(() => el.classList.remove('is-show'), 3800);
}
let nextMateAt = 0;
function mateTick() {
  const now = performance.now();
  if (document.hidden || !me || now < nextMateAt || now - lastMoveAt > 60000) return; // 站著不動，隊員也休息
  nextMateAt = now + 18000 + Math.random() * 22000;
  const ms = mates();
  if (!ms.length) return;
  const m = ms[Math.floor(Math.random() * ms.length)];
  const r = Math.random();
  let text, pts;
  const near = r < 0.45 ? allPoints.filter((f) => Math.abs(f.geometry.coordinates[1] - me[1]) < 0.008 && meters(me, f.geometry.coordinates) < 800) : [];
  if (near.length) { const f = near[Math.floor(Math.random() * near.length)]; text = `${m.name} 在「${f.properties.n}」拿到記憶碎片`; pts = POINTS.piece; }
  else if (r < 0.65) { text = `${m.name} 撿到 1 根煙蒂，街道更乾淨了`; pts = POINTS.butt; }
  else if (r < 0.83) { text = `${m.name} 撿到一張謎題線索卡`; pts = POINTS.clue; }
  else { text = `${m.name} 撿到${OLD_ITEMS[Math.floor(Math.random() * OLD_ITEMS.length)]}`; pts = POINTS.item; }
  const got = Math.round(pts * m.rate);
  save.mates[m.id] = (save.mates[m.id] || 0) + got;
  feed(`${text}　+${got}`);
  renderStats();
  persist();
}


/* ========== 下方遊戲按鍵：探索器、派獅仔、蓋章、圖鑑、任務 ========== */
const SCAN_M = 200, SEND_M = 150, STAMP_M = 40;
const cooling = {}, coolTimers = {};
function clearCool(id) {
  clearInterval(coolTimers[id]);
  delete coolTimers[id];
  delete cooling[id];
  const btn = $(id);
  btn?.classList.remove('is-cool');
  btn?.querySelector('.gm-cd')?.style.removeProperty('--p');
}
function startCool(id, sec) {
  clearCool(id);
  const btn = $(id), cd = btn.querySelector('.gm-cd');
  const end = Date.now() + sec * 1000;
  cooling[id] = end;
  btn.classList.add('is-cool');
  coolTimers[id] = setInterval(() => {
    const left = (end - Date.now()) / (sec * 1000);
    if (left <= 0) { clearCool(id); return; }
    cd?.style.setProperty('--p', left.toFixed(3));
  }, 200);
}
const coolLeft = (id) => Math.ceil(((cooling[id] || 0) - Date.now()) / 1000);
const DIRS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
const dirOf = (from, to) => DIRS[Math.round((((bearingOf(from, to) % 360) + 360) % 360) / 45) % 8];
const SP_NAME = { item: '老物件', clue: '線索卡', buddy: '獅仔', butt: '煙蒂' };

// 探索器：掃描方圓 200 公尺，找出藏起來的東西
function scan() {
  if (!me || checkSpeedLock()) return;
  if (cooling.gmScan) { toast(`探索器充電中，${coolLeft('gmScan')} 秒後可以再用`); return; }
  startCool('gmScan', 30);
  // 地圖上一圈往外擴散的波
  const src = map.getSource('scan');
  src?.setData({ type: 'Feature', geometry: { type: 'Point', coordinates: me }, properties: {} });
  const mpp = (40075016.686 * Math.cos((me[1] * Math.PI) / 180)) / (512 * 2 ** map.getZoom());
  const full = SCAN_M / mpp, t0 = performance.now();
  const wave = (now) => {
    const k = Math.min(1, (now - t0) / 1100);
    map.setPaintProperty('scan', 'circle-radius', full * k);
    map.setPaintProperty('scan', 'circle-opacity', 0.25 * (1 - k));
    map.setPaintProperty('scan', 'circle-stroke-opacity', 1 - k * 0.8);
    if (k < 1) requestAnimationFrame(wave); else src?.setData(emptyFC());
  };
  requestAnimationFrame(wave);
  let found = 0;
  const near = [];
  for (const list of spawnCache.values()) for (const s of list) {
    if (save.taken[s.id] || (s.t === 'buddy' && save.buddies >= MAX_BUDDIES)) continue;
    const d = meters(me, s.pos);
    if (d > SCAN_M) continue;
    if (s.hidden && !revealed.has(s.id)) { revealed.add(s.id); found++; }
    near.push([d, s]);
  }
  setTimeout(() => {
    refreshSpawns();
    if (!near.length) { feed('附近 200 公尺內沒有東西，換個方向走走看'); return; }
    near.sort((a, b) => a[0] - b[0]);
    const [d, s] = near[0];
    const cnt = { butt: 0, item: 0, clue: 0, buddy: 0 };
    near.forEach(([, x]) => cnt[x.t]++);
    const parts = Object.entries(cnt).filter(([, n]) => n).map(([t, n]) => `${SP_NAME[t]} ${n}`).join('、');
    feed(`${found ? `找到 ${found} 個藏起來的東西！` : ''}附近有 ${parts}；最近的${SP_NAME[s.t]}在${dirOf(me, s.pos)}方 ${fmtDist(d)}`);
  }, 900);
}

// 派獅仔：獅仔跑去把 150 公尺內最近的東西叼回來
function sendBuddy() {
  if (!me || checkSpeedLock()) return;
  if (!save.buddies) { toast('還沒有獅仔！路邊撿到獅仔才能派牠出去'); return; }
  if (cooling.gmSend) { toast(`獅仔在休息，${coolLeft('gmSend')} 秒後再派`); return; }
  let best = null, bd = Infinity;
  for (const list of spawnCache.values()) for (const s of list) {
    if (!visibleSpawn(s) || s.t === 'buddy') continue;
    const d = meters(me, s.pos);
    if (d < bd) { bd = d; best = s; }
  }
  if (!best || bd > SEND_M) { stage.gather(); toast('獅仔集合了，但附近 150 公尺內沒有東西可以叼，先用探索器找找'); return; }
  startCool('gmSend', Math.max(20, 50 - save.buddies * 5)); // 獅仔越多，休息越短
  // 先全部集合回小人身後，再衝出去叼東西
  feed('獅仔集合！');
  stage.gather().then(() => {
    feed(`獅仔衝向${dirOf(me, best.pos)}方 ${fmtDist(bd)} 的${SP_NAME[best.t]}…`);
    setTimeout(() => { if (!save.taken[best.id]) { collect(best); feed('獅仔叼回來了！'); } }, 1500 + Math.min(4000, bd * 20));
  });
}

// 蓋章：走到古蹟、老店 40 公尺內就能蓋一個紀念章
function nearestPlace(maxM) {
  if (!me) return null;
  let best = null, bd = Infinity;
  for (const f of allPoints) {
    const c = f.geometry.coordinates;
    if (Math.abs(c[1] - me[1]) > maxM / 100000 || Math.abs(c[0] - me[0]) > maxM / 90000) continue;
    const d = meters(me, c);
    if (d < bd) { bd = d; best = f; }
  }
  return best && bd <= maxM ? { f: best, d: bd } : null;
}
function updateStampReady() {
  const n = nearestPlace(STAMP_M);
  $('gmStamp')?.classList.toggle('is-ready', !!(n && !save.stamps[n.f.properties.id]));
}
function stamp() {
  if (checkSpeedLock()) return;
  const n = nearestPlace(STAMP_M);
  if (!n) {
    const far = nearestPlace(600);
    toast(far ? `走到地點 40 公尺內就能蓋章（最近的「${far.f.properties.n}」在${dirOf(me, far.f.geometry.coordinates)}方 ${fmtDist(far.d)}）` : '附近沒有可以蓋章的地點，走去古蹟或老店看看', 3600);
    return;
  }
  const p = n.f.properties;
  if (save.stamps[p.id]) { toast(`「${p.n}」已經蓋過章了`); return; }
  save.stamps[p.id] = { n: p.n, k: p.k, d: today() };
  celebrateStamp(p);
  speakStory(p.n, p.d || `${p.n}，完成在地打卡！`, true);
  bumpDaily('stamps');
  renderStats();
  updateStampReady();
  persist();
}

/* ========== 每日任務 ========== */
const MISSION_POOL = [
  { id: 'walk', name: '走 800 公尺', key: 'meters', goal: 800 },
  { id: 'walk2', name: '走 1.5 公里', key: 'meters', goal: 1500 },
  { id: 'co2', name: '減碳 0.20 kg CO₂e', key: 'co2', goal: 0.2 },
  { id: 'audio', name: '聽 1 次在地語音故事', key: 'audio', goal: 1 },
  { id: 'safenav', name: '開啟 1 次安全大字導航', key: 'safenav', goal: 1 },
  { id: 'items', name: '撿 3 個老物件', key: 'items', goal: 3 },
  { id: 'butts', name: '撿 5 根煙蒂', key: 'butts', goal: 5 },
  { id: 'stamp', name: '蓋 1 個紀念章', key: 'stamps', goal: 1 },
  { id: 'stamp2', name: '蓋 2 個紀念章', key: 'stamps', goal: 2 },
  { id: 'pieces', name: '拿到 2 個記憶碎片', key: 'pieces', goal: 2 },
  { id: 'clues', name: '收集 2 張線索卡', key: 'clues', goal: 2 },
];
function daily() {
  if (save.daily?.d !== today()) save.daily = { d: today(), meters: 0, co2: 0, audio: 0, safenav: 0, items: 0, butts: 0, stamps: 0, pieces: 0, clues: 0, done: {} };
  save.daily.butts ||= 0;
  save.daily.co2 ||= 0;
  save.daily.audio ||= 0;
  save.daily.safenav ||= 0;
  return save.daily;
}
function todayMissions() { // 每天固定 3 項，不同種類
  const r = rng('mission|' + today()), pool = MISSION_POOL.slice(), out = [];
  while (out.length < 3 && pool.length) {
    const m = pool.splice(Math.floor(r() * pool.length), 1)[0];
    if (!out.some((x) => x.key === m.key)) out.push(m);
  }
  return out;
}
function bumpDaily(key, n = 1) {
  daily()[key] += n;
  for (const m of todayMissions()) {
    if (daily().done[m.id] || daily()[m.key] < m.goal) continue;
    daily().done[m.id] = 1;
    save.bonus = (save.bonus || 0) + POINTS.mission;
    pop('今日任務完成', m.name, `+${POINTS.mission} 分`, null);
    renderStats();
  }
  $('gmQuestDot').hidden = todayMissions().every((m) => daily().done[m.id]);
}
function openQuest() {
  closeSheet(); closeBag(); closeMenu(); closeDex();
  const dd = daily();
  $('gmMissions').innerHTML = todayMissions().map((m) => {
    const v = Math.min(m.goal, dd[m.key]), done = !!dd.done[m.id];
    const txt = m.key === 'meters' ? `${fmtDist(v)} / ${fmtDist(m.goal)}`
      : m.key === 'co2' ? `${v.toFixed(2)} / ${m.goal.toFixed(2)} kg`
      : `${Math.floor(v)} / ${m.goal}`;
    return `<li class="${done ? 'is-done' : ''}"><b>${m.name}<small>${done ? '' : txt}</small></b><div class="gm-prog"><i style="width:${(v / m.goal) * 100}%"></i></div></li>`;
  }).join('');
  showSheet($('gmQuestSheet'));
}
function closeQuest() {
  const q = $('gmQuestSheet');
  if (!q.classList.contains('is-show')) return;
  q.classList.remove('is-show');
  syncSheetOpen();
  setTimeout(() => { if (!q.classList.contains('is-show')) q.hidden = true; }, 320);
}
document.querySelector('[data-close-quest]').addEventListener('click', closeQuest);

// 中間的「拍照驗證」（React 的 src/pages/GameScreen.jsx 處理拍照）驗證通過後，在附近地點蓋章
addEventListener('mitu-photo-ok', () => stamp());
document.querySelector('.gm-dock')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act !== 'quest') closeQuest();
  if (act !== 'backpack') closeBackpack();
  if (act === 'scan') scan();
  else if (act === 'send') sendBuddy();
  else if (act === 'stamp') stamp();
  else if (act === 'backpack') ($('gmBackpackSheet')?.classList.contains('is-show') ? closeBackpack() : openBackpack());
  else if (act === 'book') ($('gmBag').classList.contains('is-show') ? closeBag() : openBag());
  else if (act === 'quest') ($('gmQuestSheet').classList.contains('is-show') ? closeQuest() : openQuest());
});
daily();
$('gmQuestDot').hidden = todayMissions().every((m) => daily().done[m.id]);

/* ========== 開始：先跑大廳（開場動畫 → 選隊員 → 匹配＋下載地圖） ========== */
async function lobbyLoad(progress) {
  progress(0.05, '載入地圖');
  await mapReadyP;
  progress(0.3, '地點資料讀好了');
  if (MODE === 'home') return; // 主頁不下載離線地圖（進遊戲時才下載）
  let center = QUEST.center;
  if (FREE) {
    progress(0.32, '確認你的位置');
    center = await new Promise((res) => {
      if (sim || !navigator.geolocation) { res(DEFAULT_CENTER); return; }
      navigator.geolocation.getCurrentPosition((p) => { const c = [p.coords.longitude, p.coords.latitude]; res(inTaiwan(c) ? c : DEFAULT_CENTER); }, () => res(DEFAULT_CENTER), { timeout: 6000, maximumAge: 60000 });
    });
  }
  const key = `mitu-offline-${QUEST.id}`;
  if (MODE === 'quest' && localStorage.getItem(key)) { progress(1, '離線地圖已經存好'); return; }
  progress(0.4, '下載離線地圖');
  const ok = await downloadArea(center, { quiet: true, onProgress: (f) => progress(0.4 + 0.6 * f, '下載離線地圖') });
  if (ok && MODE === 'quest') localStorage.setItem(key, today());
}
let lobbyDone;
const lobbyDoneP = new Promise((r) => (lobbyDone = r));
// 大廳（js/game-boot.js）選好隊員後呼叫：開始這一場
export function beginGame(team) {
  if (team?.length) {
    save.team = team;
    for (const id of team) save.mates[id] ||= 0;
  }
  startSession();
  persist();
  renderStats();
  lobbyDone();
  setInterval(mateTick, 4000);
}
export { lobbyLoad };
