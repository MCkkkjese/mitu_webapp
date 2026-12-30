/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 遊戲地圖（game.html）

  模式：這裡只有「平常探索」（主頁和 game.html 都是）；選模式、組隊在 quest.html（src/pages/Team.jsx），出發後都回主頁玩（js/trip-play.js）；加 ?demo=1 = 示範模式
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
  - 沒有定位權限時是展示模式：點地圖任一處，小人會自己沿著路走過去
*/
import * as maplibregl from './vendor/maplibre/maplibre-gl.mjs';
import { FESTIVALS, twDay, festivalsOn, nextFestival, fmtDay, AIRPORTS, airportAt } from './lion-special.js';
import { createAvatarStage, BUDDY_STYLES, COUNTY_NAMES, MAX_PARTY, buddyStyle, countyBuddies, buddyThumb, createBuddyUnlockStage } from './avatar3d.js';
import { addFog, markVisited, fogLevel, setFogHush } from './fog.js';
import { pickPlaces, pickQuests, sortPlace, cleanLikes, readWish } from './ai-pick.js';
import { getWeather, navTip } from './ai-nav.js';
import { aiWash, aiThink } from './ai-wash.js';
import { addBirds } from './birds.js';
import { createTrip } from './trip-play.js';
import { kindOf, poiIcon } from './poi3d.js';
import { attach3DScenery } from './map-scenery3d.js';
import { createStreet } from './street.js';
import { ROSTER } from './game-lobby.js';
import { createFindPop } from './find-pop.js';
import { ICONS, iconUrl, stampIcon, GOLD, GREEN, CREAM } from './game-icons.js';
import { getTransitConfig, saveTransitConfig, startMotionSensor, requestMotionPermission, getMotionState, refreshTdxBuses, classifyMovement } from './transit.js';
import { playSfx, isSoundOn, aiBeep } from './sfx.js';
import { say, hush, read, reading, pause, resume, sentences, canSpeak } from './speech.js';
import { fullStory } from './story-full.js';
import STORIES from './lions/stories.js';
import { cloud, loadCloud, cloudQuiz, cloudStory, track, flush, checkIn, redeem } from './cloud-content.js';
import { shareOrDownloadCard } from './share-card.js';
import { openArPhotoModal } from './ar-photo.js';
import { QUESTS, REWARD_KEY, RESUME_URL, PHOTO_M, runSummary, questById } from './quests.js';
import { addWalk, addNews, addDay, addRoute, dayKey, dayStats, co2Of, rideCo2, allCo2, CAR_KG_PER_KM, RIDES } from './week.js';
import { getRide, setRide, metroNet, metroWatch, judge, busLeg, bikeLeg, STATION_M } from './ride.js';
import { todayMissions, progressOf } from './daily.js';
import { buildQuiz, storyText } from './place-quiz.js';
import { shopQuiz } from './shop-quiz.js';
import { questMarkSvg } from './quest-mark.js';
import { isHome } from './lion-home.js';
import { addLook, closeness, PITCH } from './look.js';
import { addVeil } from './veil.js';
import { onLeave } from './release.js';
import { RARITIES, rarityOf, rarityName, teamOnly, pickByRarity, partyNow, endParty } from './lion-rarity.js';
import { LOFTS, BUTT_COINS, loftLv, growth, upLoft, fixSave, careFor, careInfo, levelUp, feed as feedPet, dress, FOODS, GEARS, foodOf, gearOf, petLv, petSize } from './my-lions.js';
import { createLoft } from './lion-loft.js';
import { loadOldPhotos, overlayFor } from './old-photos.js';
loadOldPhotos();

const $ = (id) => document.getElementById(id);

/* ========== 螢幕高度 ========== */
// 量高度的 fitScreen() 在 js/game-boot.js（大廳一打開就要對）；這裡只在高度變了之後讓地圖重新量一次
let fitTarget = null;
addEventListener('mitu-fit', () => fitTarget?.resize());
const params = new URLSearchParams(location.search);
// home＝主頁（沒有大廳，一打開就是小人＋附近地點＋迷霧）；free＝game.html
const MODE = window.MITU_MODE === 'home' ? 'home' : 'free';
sessionStorage.setItem('mitu-game-mode', MODE);
const DEFAULT_CENTER = [120.2025, 22.9975]; // 台南 赤崁樓（抓不到位置時）
const inTaiwan = ([lng, lat]) => lat > 21.8 && lat < 26.5 && lng > 118 && lng < 122.2;

const KINDS = {
  heritage: { label: '古蹟', glyph: '古', color: '#7A5437', source: '資料：文化部文化資產局（政府資料開放授權）' },
  culture:  { label: '文化地點', glyph: '文', color: '#3E6B4F', source: '資料：交通部觀光署 觀光資訊資料庫（政府資料開放授權）' },
  landmark: { label: '地標', glyph: '標', color: '#C08A2E', source: '資料：交通部觀光署 觀光資訊資料庫（政府資料開放授權）' },
  oldshop:  { label: '在地小店', glyph: '店', color: '#E0982B', source: '資料：© OpenStreetMap 貢獻者（ODbL）' },
  shop:     { label: '合作店家', glyph: '合', color: '#E0982B', source: '資料：店家自己提供' },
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
const SEE_M = 100, SEE_MIN = 3, SEE_MAX_M = 200; // 菸蒂、保特瓶、獅仔…100 公尺內看得到，引玩家走過去；不到 3 個就補最近的（最遠 200 公尺）；再遠的不顯示，才不會有人搭車直接衝過去撿
const PICK_TAP_M = 45;         // 點一下可以撿的距離
const PIECE_M = 30;            // 走到地點多近拿到記憶碎片
const SPEED_LIMIT_KMH = 25;    // 時速上限 25 km/h（超過視為汽機車或高速騎乘，暫停收集與計步以策安全）

/* ========== 存檔 ========== */
const SAVE_KEY = 'mitu-game', TRAIL_KEY = 'mitu-trail';
function load(key, fb) { try { return Object.assign(fb, JSON.parse(localStorage.getItem(key) || 'null') || {}); } catch (e) { return fb; } }
const save = load(SAVE_KEY, { pieces: {}, pk: {}, items: {}, clues: 0, puzzles: 0, buddies: 0, buddyList: [], litCounties: {}, meters: 0, transitMeters: 0, transitCo2: 0, taken: {}, team: [], mates: {}, stamps: {}, bonus: 0, daily: {}, butts: 0, buttsTotal: 0, coins: 0, bottles: 0, bottlesTotal: 0, redeemed: {} });
save.litCounties ||= {};
save.transitMeters ||= 0;
save.transitCo2 ||= 0;
save.bikeMeters ||= 0;
// 背包道具、狀態加成與裝備欄（初次開啟自動配發新手探險補給）
if (!save.backpack || typeof save.backpack !== 'object') {
  save.backpack = { radar_charge: 2, xp_boost: 1, lucky_compass: 1, clue_lens: 1 };
}
save.buffs ||= { xpBoostUntil: 0 };
save.equipped ||= { charm: '' };
// 相容舊存檔：若只有 buddies 數字沒有 buddyList，照款式順序補齊（跳過已經有的，才不會重複）
if (!Array.isArray(save.buddyList)) save.buddyList = [];
for (const st of BUDDY_STYLES) {
  if (save.buddyList.length >= (save.buddies || 0)) break;
  if (!save.buddyList.includes(st.id)) save.buddyList.push(st.id);
}
save.buddies = save.buddyList.length;
fixSave(save); // 獅仔的等級、三條進度、點心、裝備（js/my-lions.js）
const giveSnack = (id, n = 1) => { save.snacks[id] = (save.snacks[id] || 0) + n; return `${foodOf(id).name} ×${n}`; };

// 22 縣市中心經緯度：判斷玩家目前在哪個縣市，決定可遇見哪些縣市限定獅仔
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
// 各縣市其他鄉鎮的參考點：只看縣市中心的話，九份會被算成基隆、阿里山會被算成南投，抓不到當地的獅仔
const COUNTY_TOWNS = {
  taipei: [[121.525, 25.093], [121.500, 25.132], [121.545, 25.170], [121.585, 24.975], [121.607, 25.054], [121.500, 25.037], [121.512, 25.060], [121.535, 25.017], [121.590, 25.080]],
  newtaipei: [[121.515, 25.005], [121.486, 25.064], [121.470, 25.087], [121.443, 25.172], [121.537, 25.293], [121.636, 25.222], [121.689, 25.205], [121.658, 25.066], [121.845, 25.109], [121.738, 25.026], [121.920, 25.020], [122.002, 25.008], [121.369, 24.934], [121.350, 24.955], [121.541, 24.957], [121.551, 24.865], [121.711, 24.937], [121.382, 25.078]],
  keelung: [[121.713, 25.095], [121.795, 25.142]],
  taoyuan: [[121.288, 24.883], [121.234, 25.077], [121.225, 24.957], [121.080, 25.035], [121.352, 24.820], [121.146, 24.908], [121.216, 24.864], [121.345, 24.995]],
  hsinchuc: [[120.930, 24.775], [120.930, 24.848]],
  hsinchux: [[121.005, 24.838], [120.980, 24.900], [121.045, 24.903], [121.177, 24.790], [121.090, 24.735], [121.182, 24.705], [121.058, 24.700], [121.335, 24.578], [121.073, 24.825]],
  miaoli: [[120.873, 24.685], [120.680, 24.490], [120.650, 24.440], [120.865, 24.420], [120.765, 24.385], [121.000, 24.597], [120.970, 24.440]],
  taichung: [[120.550, 24.310], [120.622, 24.349], [120.710, 24.305], [120.828, 24.259], [121.005, 24.205], [121.250, 24.255], [120.700, 24.060]],
  changhua: [[120.434, 24.057], [120.374, 23.900], [120.320, 23.965], [120.520, 23.872], [120.574, 23.959], [120.580, 23.860], [120.617, 23.807]],
  nantou: [[120.970, 23.964], [120.915, 23.860], [120.785, 23.829], [120.680, 23.757], [120.755, 23.745], [121.160, 24.060], [121.280, 24.140], [120.855, 23.810], [120.920, 23.560], [120.957, 23.470]],
  yunlin: [[120.432, 23.708], [120.478, 23.680], [120.302, 23.575], [120.466, 23.800], [120.562, 23.643], [120.695, 23.590], [120.250, 23.755], [120.180, 23.585]],
  chiayix: [[120.430, 23.555], [120.455, 23.603], [120.155, 23.455], [120.155, 23.378], [120.550, 23.523], [120.695, 23.505], [120.800, 23.510], [120.400, 23.430], [120.520, 23.425], [120.590, 23.300]],
  tainan: [[120.165, 23.000], [120.310, 23.038], [120.248, 23.182], [120.100, 23.150], [120.460, 23.124], [120.490, 23.040], [120.317, 23.310], [120.266, 23.320], [120.360, 23.366], [120.500, 23.340]],
  kaohsiung: [[120.270, 22.610], [120.295, 22.685], [120.395, 22.605], [120.395, 22.505], [120.295, 22.797], [120.183, 22.906], [120.483, 22.888], [120.540, 22.898], [120.633, 22.998], [120.660, 22.886], [120.590, 23.085], [120.760, 23.160]],
  pingtung: [[120.454, 22.466], [120.540, 22.550], [120.567, 22.572], [120.650, 22.714], [120.600, 22.827], [120.370, 22.340], [120.593, 22.366], [120.710, 22.073], [120.745, 22.002], [120.852, 21.903], [120.838, 22.021], [120.885, 22.195]],
  yilan: [[121.770, 24.827], [121.823, 24.859], [121.925, 24.965], [121.950, 24.842], [121.767, 24.677], [121.843, 24.595], [121.650, 24.668], [121.530, 24.495], [121.800, 24.465]],
  hualien: [[121.620, 24.155], [121.495, 24.180], [121.750, 24.300], [121.450, 23.745], [121.420, 23.670], [121.520, 23.600], [121.375, 23.498], [121.315, 23.335], [121.250, 23.180]],
  taitung: [[121.135, 22.915], [121.160, 23.047], [121.220, 23.122], [121.375, 23.100], [121.450, 23.315], [121.000, 22.615], [120.890, 22.340], [121.490, 22.660], [121.550, 22.050]],
  penghu: [[119.510, 23.600], [119.610, 23.740], [119.500, 23.360], [119.430, 23.208]],
  kinmen: [[118.240, 24.430], [118.410, 24.490], [119.450, 24.990]],
  matsu: [[119.990, 26.225], [120.490, 26.367], [119.940, 25.970]],
};
for (const [id, list] of Object.entries(COUNTY_TOWNS)) for (const [lng, lat] of list) COUNTY_CENTERS.push([id, lng, lat]);
function nearestCounty(pos) {
  if (!pos) return 'tainan';
  let best = 'tainan', bd = Infinity;
  for (const [id, lng, lat] of COUNTY_CENTERS) {
    const d = meters(pos, [lng, lat]);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}
// 今天的日期（台灣時間）。展示模式可以在網址加 ?day=2027-02-06 試別的節日
function lionDay() {
  const d = window.mituIsSim?.() && /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') || '') ? new Date(`${params.get('day')}T12:00:00+08:00`) : new Date();
  return twDay(isNaN(d) ? new Date() : d);
}
// 這隻獅仔的分類名稱：春節限定／機場限定／台北市限定／全台通用
const buddyGroup = (st) => (st.county === 'festival' ? `${FESTIVALS[st.id].name}限定` : st.county === 'airport' ? '機場限定' : st.county === 'community' ? '全台通用' : `${COUNTY_NAMES[st.county]}限定`);
// 有沒有組隊：f 是地標任務的獎勵時看那次任務有幾個人，其他看現在的探索隊伍（js/lion-rarity.js）
const inTeam = (f) => f?.properties.team ?? partyNow().length > 1;
// 新獅仔加進收藏
function keepLion(st) { save.buddyList.push(st.id); save.newLions.push(st.id); careFor(save, st.id); addNews(save, 'lion', st.name.replace(/^[^・]+・/, '')); addDay(save, 'lion', 1); petBadge(); }
// f：玩家聽完故事、答對題的地點，獅仔在這裡想起自己的家；沒給就是兌換所換的，只會來全台通用款
// 單人只遇得到普通和一半的稀有；另一半稀有和非常稀有要組隊
function addBuddyFromPool(f = null) {
  const have = new Set(save.buddyList), at = f ? f.geometry.coordinates : me || DEFAULT_CENTER, allowLocal = !!f, team = inTeam(f);
  const missing = (list) => list.filter((st) => !have.has(st.id) && (team || !teamOnly(st.id)));
  const local = missing(countyBuddies(nearestCounty(at))); // 這個縣市還沒收集到的限定款
  const comm = missing(countyBuddies('community'));                          // 還沒收集到的全台通用款
  // 70% 機率遇見所在縣市的限定獅仔，其他時候是全台通用款；其中一邊收集完了就只出另一邊
  let pool = allowLocal && local.length && (Math.random() < 0.7 || !comm.length) ? local : comm.length ? comm : local;
  // 限定款優先：人在機場附近 50% 遇見機場獅仔；節日期間全台灣 40% 遇見節日獅仔（兌換所換的也算）
  const air = missing([buddyStyle(allowLocal && airportAt(at))].filter(Boolean));
  const fest = missing(festivalsOn(lionDay()).map(buddyStyle));
  // 路上遇見、還跟著玩家找家的獅仔：聽完故事一定先輪到牠
  save.strays = (save.strays || []).filter((id) => !have.has(id) && buddyStyle(id)?.id === id);
  const stray = f && save.strays.length ? buddyStyle(save.strays.shift()) : null;
  const home = f ? local.filter((st) => isHome(st.id, f.properties.n)) : []; // 這裡就是牠的家（js/lion-home.js）：一定先遇到牠
  if (stray) pool = [stray];
  else if (home.length) pool = home;
  else if (air.length && Math.random() < 0.5) pool = air;
  else if (fest.length && Math.random() < 0.4) pool = fest;
  else if (!pool.length) pool = air.length ? air : fest;
  if (!pool.length) pool = countyBuddies('community').filter((st) => have.has(st.id)); // 這裡能遇見的都收集完了：老朋友來打招呼
  const st = pickByRarity(pool, true) || pool[0] || buddyStyle('classic');
  const isNew = !have.has(st.id);
  if (isNew) keepLion(st);
  save.buddies = save.buddyList.length;
  stage.setCompanions(save.buddyList);
  // 單人時，家就在這裡、但要組隊才肯出來的獅仔
  const hidden = f && !team ? countyBuddies(nearestCounty(at)).filter((x) => !have.has(x.id) && teamOnly(x.id) && isHome(x.id, f.properties.n)) : [];
  return { st, isLocal: st.county !== 'community', isNew, hidden, team };
}
// 路上隨機遇見的獅仔：不管有沒有收集過都會出現（沒收集過、又要組隊才肯出來的，單人遇不到）
function roadLion(at) {
  const have = new Set(save.buddyList), stray = new Set(save.strays || []), team = partyNow().length > 1;
  const ok = (list) => list.filter((st) => st && !stray.has(st.id) && (have.has(st.id) || team || !teamOnly(st.id)));
  const local = ok(countyBuddies(nearestCounty(at))), comm = ok(countyBuddies('community')), air = ok([buddyStyle(airportAt(at))].filter(Boolean)), fest = ok(festivalsOn(lionDay()).map(buddyStyle));
  const pool = air.length && Math.random() < 0.3 ? air : fest.length && Math.random() < 0.25 ? fest : local.length && Math.random() < 0.6 ? local : comm.length ? comm : local;
  return pickByRarity(pool, true) || buddyStyle('classic');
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
let puzSeen = save.puzzles || 0;
function saveNow() {
  clearTimeout(saveTimer); saveTimer = null;
  if (save.puzzles > puzSeen) addDay(save, 'puz', save.puzzles - puzSeen); // 今天解了幾題
  puzSeen = save.puzzles;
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

/* ========== 舊版關卡頁玩完的分數：放在 mitu-quest-reward，回到地圖時加進來 ========== */
function takeQuestReward() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem(REWARD_KEY) || '[]'); } catch (e) {}
  if (!Array.isArray(list)) return;
  save.questDone ||= {};
  const fresh = list.filter((x) => x?.t && !save.questDone[x.t]);
  if (!fresh.length) return;
  for (const x of fresh) {
    save.questDone[x.t] = 1;
    if (x.at) (save.lionsWait ||= []).push({ n: x.n || '', at: x.at, team: x.team > 1 }); // 任務解開了：回到地圖時獅仔現身
    save.puzzles += x.puzzles || 0;
    save.bonus = (save.bonus || 0) + (x.bonus || 0);
    save.meters += x.walk || 0;
    addWalk(save, x.walk || 0);
    addDay(save, 'm', x.walk || 0, x.at ? nearestCounty(x.at) : '');
    addNews(save, 'quest', x.n || '地標任務');
    addDay(save, 'quest', 1);
    save.transitMeters += x.transit || 0;
    save.transitCo2 += x.transitCo2 || 0;
  }
  saveNow();
  renderStats();
  lobbyDoneP.then(() => setTimeout(() => toast('地標任務的分數和里程已經加進來了', 3600), 1500));
}
addEventListener('pageshow', (e) => { if (e.persisted) takeQuestReward(); });

/* ========== 歷史戰績：每一場記一筆，個人頁會讀 mitu-game-history ========== */
const HISTORY_KEY = 'mitu-game-history';
let session = null;
const tally = () => ({ score: scoreOf(), m: save.meters, bk: save.bikeMeters, kg: allCo2(save), st: Object.keys(save.stamps).length, pc: Object.keys(save.pieces).length, pz: save.puzzles });
function startSession() {
  session = { t: Date.now(), mode: MODE, title: '平常探索', team: save.team.slice(), party: partyNow().length, b: tally(), mb: Object.assign({}, save.mates) };
}
function recordSession() {
  if (!session) return;
  const now = tally(), b = session.b;
  const rec = { t: session.t, end: Date.now(), mode: session.mode, title: session.title, team: session.team, party: session.party, // party：真的一起組隊的人數，個人頁分「組隊探索」用
    score: now.score - b.score, m: Math.round(now.m - b.m), bk: Math.round(now.bk - b.bk), st: now.st - b.st, pc: now.pc - b.pc, pz: now.pz - b.pz,
    mates: session.team.map((id) => (save.mates[id] || 0) - (session.mb[id] || 0)), gaveUp: !!session.gaveUp };
  if (rec.m < 5 && rec.bk < 5 && rec.score <= 0 && !rec.gaveUp) return; // 進來就走的不記
  let list = [];
  try { list = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); } catch (e) {}
  list = [rec, ...list.filter((x) => x.t !== rec.t)].slice(0, 60);
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list)); } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.hidden && saveTimer) saveNow(); });
const today = () => dayKey(); // 手機當地的日期（以前用英國時間，早上 8 點才會換一天）
// 只留今天撿過的紀錄（每天路邊會換一批）
for (const k of Object.keys(save.taken)) if (!k.startsWith(today())) delete save.taken[k];

/* ========== 小工具 ========== */
// 提示：平常顯示在上方的狀態列（src/ui/StatusTip.jsx），亮一下、換成提示的字，不擋住地圖中間。
// 狀態列被別的頁面、面板蓋住時，改用一行小膠囊（#gmToast）
//   pop   撿到東西、過關：排隊一個一個來
//   toast 按了按鈕的回應：馬上顯示
//   feed  隊友、獅仔的消息：不搶別人的位置，也不亮
let tipQ = [], tipNow = null, tipAt = 0, tipTimer = 0, tipN = 0;
const barOpen = () => {
  const r = [...document.querySelectorAll('[data-status]')].map((e) => e.getBoundingClientRect()).find((x) => x.width);
  return !!r && !!document.elementFromPoint(r.left + 40, r.top + 30)?.closest('[data-status]');
};
function nextTip() {
  clearTimeout(tipTimer);
  // 蓋章、解鎖的慶祝畫面開著時，撿東西的提示先等它關掉
  if (tipQ[0]?.kind === 'pop' && ['gmCelebrate', 'gmUnlock'].some((id) => $(id) && !$(id).hidden)) { tipNow = null; tipTimer = setTimeout(nextTip, 400); return; }
  const t = tipNow = tipQ.shift() || null, bar = !!t && barOpen(), pill = $('gmToast');
  tipAt = performance.now();
  if (t && tipQ.length) t.ms = Math.min(2200, t.ms); // 後面還有的話快一點
  dispatchEvent(new CustomEvent('mitu-tip', { detail: bar ? { ...t, n: ++tipN } : null }));
  if (t && !bar) {
    pill.innerHTML = '<span></span><button type="button" aria-label="關閉提示"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
    pill.firstChild.textContent = t.label ? `${t.label}：${t.title}` : t.title;
    if (t.act) { const b = document.createElement('button'); b.type = 'button'; b.className = 'st-go'; b.textContent = t.act.label; b.addEventListener('click', () => t.act.go()); pill.firstChild.after(b); }
  }
  if (t?.kind === 'pop') navigator.vibrate?.(35);
  pill.classList.toggle('is-show', !!t && !bar);
  tipTimer = t ? setTimeout(nextTip, t.ms) : 0;
}
// 叉叉：馬上收掉，排在後面的也不播了
const closeTip = () => { tipQ = []; nextTip(); };
addEventListener('mitu-tip-close', closeTip);
$('gmToast').addEventListener('click', (e) => { if (e.target.closest('button')) closeTip(); });
function toast(msg, ms = 3000, act = null) { // act：{ label, go } 右邊多一顆按鈕
  if (tipNow?.kind === 'pop' && performance.now() - tipAt < 900) tipQ.unshift(tipNow); // 剛跳出來就被打斷的，等一下再播一次
  tipQ = [{ kind: 'toast', title: msg, ms, act }, ...tipQ.filter((t) => t.kind !== 'toast')];
  nextTip();
}
const popNow = (label, title, sub) => { tipQ = [{ kind: 'pop', label, title, sub, icon: null, ms: 3800 }, ...tipQ]; nextTip(); }; // 按了按鈕的結果：不用排隊
function pop(label, title, sub, icon) {
  const t = { kind: 'pop', label, title, sub, icon, ms: 3800 }, same = tipQ.findIndex((x) => x.label === label && /^撿到(菸蒂|保特瓶)$/.test(label));
  if (same >= 0) tipQ[same] = t; else tipQ.push(t); // 一次撿好幾個同樣的垃圾，只說最新的數量
  if (!tipTimer) tipTimer = setTimeout(nextTip, 0);
  $('gmScore').classList.remove('is-bump'); void $('gmScore').offsetWidth; $('gmScore').classList.add('is-bump');
}
// 路上撿到東西、遇見獅仔：畫面中間跳出來的動畫（js/find-pop.js）
const finds = createFindPop({
  free: () => !document.hidden && barOpen() && !$('gmToast').classList.contains('is-show') && ['gmCelebrate', 'gmUnlock'].every((id) => !$(id) || $(id).hidden),
  onShow: (t) => { navigator.vibrate?.(t.lion ? [30, 40, 60] : 35); if (t.lion) playSfx('unlock'); },
});
function feed(msg) {
  tipQ = [...tipQ.filter((t) => t.kind !== 'feed'), { kind: 'feed', title: msg, ms: 3200 }];
  if (!tipTimer) tipTimer = setTimeout(nextTip, 0); else if (tipNow?.kind === 'feed') nextTip();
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
const POINTS = { piece: 50, item: 10, clue: 20, puzzle: 100, buddy: 30, petLv: 10, stamp: 30, mission: 100, per100m: 5, butt: 15 };
function scoreOf() {
  const items = Object.values(save.items).reduce((a, b) => a + b, 0);
  return Object.keys(save.pieces).length * POINTS.piece + items * POINTS.item + save.clues * POINTS.clue +
    save.puzzles * POINTS.puzzle + save.buddies * POINTS.buddy + Object.values(save.pets).reduce((a, xp) => a + petLv(xp) - 1, 0) * POINTS.petLv + Object.keys(save.stamps).length * POINTS.stamp +
    ((save.buttsTotal || 0) + (save.bottlesTotal || 0)) * POINTS.butt + (save.bonus || 0) + Math.floor(save.meters / 100) * POINTS.per100m;
}
const mates = () => save.team.map((id) => ROSTER.find((r) => r.id === id)).filter(Boolean);
const avatarHtml = (look, size, label) => (window.mituAvatar ? window.mituAvatar(Object.assign({}, look, { size, label })) : '');
function renderStats() {
  const mine = scoreOf();
  const team = mine + mates().reduce((a, m) => a + (save.mates[m.id] || 0), 0);
  $('gmTeamScore').textContent = team.toLocaleString();
  $('gmMates').innerHTML = [{ look: myLook(), name: '你', s: mine }, ...mates().map((m) => ({ look: m.look, name: m.name, s: save.mates[m.id] || 0 }))]
    .map((x) => `<span class="gm-mate">${avatarHtml(x.look, 26, x.name)}<b>${x.s.toLocaleString()}</b></span>`).join('');
  $('gmScore').setAttribute('aria-label', `隊伍 ${team} 分，你 ${mine} 分，打開圖鑑`);
  if ($('gmBuddyN')) $('gmBuddyN').textContent = save.buddies;
  renderBackpackBadge();
}
$('gmTitle').textContent = partyNow().length ? `組隊探索・${partyNow().length} 人` : '平常探索・隊伍分數';
renderStats();

/* ========== 地圖 ========== */
let mapReady;
const mapReadyP = new Promise((r) => (mapReady = r)); // 地圖和地點資料都好了
const map = new maplibregl.Map({
  container: 'gmMap',
  style: 'data/game/book-style.json', // 何彥緻分支：繪本風畫法（描邊＋藍水），顏色改成主題色（墨綠描邊、金色大路、米色地面）
  center: DEFAULT_CENTER,
  zoom: 17.2, // 和 js/look.js 的 HOME_ZOOM 一樣
  minZoom: 6,
  maxZoom: 21.2,
  maxTileCacheZoomLevels: window.mituLite ? 1 : 2, maxTileCacheSize: window.mituLite ? 6 : 24, // 看過的地圖只留一點點，省記憶體
  pitch: PITCH.home,
  maxPitch: PITCH.max,
  canvasContextAttributes: { antialias: true }, // 立體模型的邊緣才不會有鋸齒
  pixelRatio: Math.min(window.devicePixelRatio || 1, window.mituLite ? 1.4 : 2), // iPhone 是 3 倍，畫 2 倍已經清楚，像素少一半多，滑動才順
  attributionControl: { compact: false }, // 資料來源一定要標；位置在導覽列下面（src/theme.css）
  localIdeographFontFamily: "'Noto Sans TC', 'PingFang TC', 'Heiti TC', sans-serif",
});
fitTarget = map;
onLeave(() => { if (saveTimer) saveNow(); nav = null; stopWalk(); map.remove(); stage.destroy(); finds.destroy(); clearInterval(trashTimer); allPoints = []; shownPoints = []; modelPoints = []; bikePoints = []; roadCache = null; spawnCache.clear(); });
const emptyFC = () => ({ type: 'FeatureCollection', features: [] });

let street = null;
// 小人在螢幕上占的範圍（js/poi3d.js 用來判斷哪個模型擋到小人）
function heroBox() { if (!me || !meMarker._map) return null; const p = map.project(me), at = me; return { x: p.x, y: p.y, w: 30, h: 78, mx: (a) => (at[0] - a[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180), my: (a) => (at[1] - a[1]) * 111320 }; }
let shownPoints = [], bikePoints = [], spawnPoints = [], modelPoints = []; // modelPoints：可以立成模型的（地點＋YouBike 站），換篩選或站點更新時重排
const mixModels = () => { modelPoints = [...spawnPoints, ...(focusPath ? bikePoints.filter((f) => nearPath(f.geometry.coordinates, 70)) : aiLit() ? [] : bikePoints).filter(() => !plainMap()), ...shownPoints]; };
// 立體模式：有模型的景點不畫圓點，改成點模型；名稱照樣顯示（js/poi3d.js 挑好後呼叫）
function markModels(now, old) {
  if (!map.getSource('pois')) return;
  const set = (id, m) => { if (id.startsWith('sp|')) return; const bike = id.startsWith('yb-'); map.setFeatureState({ source: bike ? 'youbike' : 'pois', id: bike ? id.slice(3) : id }, { m }); };
  for (const id of old) if (!now.has(id)) set(id, false);
  for (const id of now) if (!old.has(id)) set(id, true);
}
/* ---------- 專注模式：有目標時，地圖刷成淡色，只留要走的路和沿路的店家 ---------- */
let focusPath = null, focusBox = null, focusKey = '', focusId = '', quietText = null;
const boxOf = (path) => path.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]);
function nearPath([x, y], m, path = focusPath, b = focusBox) { // 離要走的路多近
  const pad = m / 100000;
  if (!b || x < b[0] - pad || x > b[2] + pad || y < b[1] - pad || y > b[3] + pad) return false;
  const kx = 111320 * Math.cos((y * Math.PI) / 180), ky = 111320;
  for (let i = 1; i < path.length; i++) {
    const ax = (path[i - 1][0] - x) * kx, ay = (path[i - 1][1] - y) * ky, dx = (path[i][0] - x) * kx - ax, dy = (path[i][1] - y) * ky - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    if (Math.hypot(ax + dx * t, ay + dy * t) < m) return true;
  }
  return false;
}
// 從小人腳下往外把地面染成淡色（js/veil.js）：只動地圖，介面不動。染完才換店家、地名，再轉鏡頭
let veil = null, wiping = null, wipeAfter = [];
const whenWiped = (fn) => { if (wiping) wipeAfter.push(fn); else fn(); };
function wiped() { const w = wiping; wiping = null; w?.change(); for (const fn of wipeAfter.splice(0)) fn(); }
function wipe(next) {
  if (wiping) { wiping = next; return; } // 還在染：只換最新的那個
  wiping = next;
  if (document.body.matches('.lobby-open, .tab-away, .page-open, .role-cover') || matchMedia('(prefers-reduced-motion: reduce)').matches) wiped();
  else veil.wave(me || map.getCenter().toArray(), wiped, false, next.ai ? 1 : plainMap() ? 2 : 0);
}
// 染過的地方，不在路邊的店家跟著縮小不見（js/poi3d.js、js/city3d.js 每一格來問）
const waveSize = (at, m, id) => { const d = wiping && veil.passed(at);
  if (ai?.ids.has(id) && (wiping?.ai || ai.popping)) { // AI 選中的：光圈掃到先收掉，輪到它再彈出來
    const t = ai.pops.get(id); if (t !== undefined) { const p = Math.min(1, (performance.now() - t) / 480); return p >= 1 ? 1 : 1 - Math.exp(-7 * p) * Math.cos(11 * p); }
    return d > 0 && !ai.swept ? 1 : 0;
  }
  return d == null || d === false || id === wiping.id || nearPath(at, m, wiping.path, wiping.box) ? 1 : Math.max(0, Math.min(1, d / 25 + 0.5)); };
function quietNames(on, road = 0.5) { // 其他地名先收起來，路名留淡淡的
  if (on && !quietText) {
    quietText = [];
    for (const l of map.getStyle().layers) if (l.type === 'symbol' && l['source-layer']) { quietText.push([l.id, map.getPaintProperty(l.id, 'text-opacity')]); map.setPaintProperty(l.id, 'text-opacity', l.id.startsWith('highway-name') ? road : 0); }
  } else if (on) { for (const [i] of quietText) if (i.startsWith('highway-name')) map.setPaintProperty(i, 'text-opacity', road); }
  else if (quietText) { for (const [i, v] of quietText) map.setPaintProperty(i, 'text-opacity', v ?? 1); quietText = null; }
}
// path：現在要走的路；key：目標（換了目標才刷一次）；id：目的地
function setFocus(path, key = '', id = '') {
  if (!veil) return;
  const on = path?.length > 1, fresh = on && key !== focusKey && focusKey !== 'play'; // 一開始已經刷過了，路線排好時不用再刷一次
  if (!on && !focusPath && (!wiping || wiping.ai)) return; // 正在刷 AI 推薦：沒有要帶路就別打斷
  focusKey = on ? key : '';
  const change = () => {
    focusPath = on ? path : null; focusId = on ? id : '';
    focusBox = on ? boxOf(path) : null;
    document.body.classList.toggle('is-focus', on);
    if (on) veil.full(plainMap() ? 2 : 0); else if (ai) { ai.lit = true; veil.full(1); } else if (document.body.matches('.tab-away, .page-open, .role-cover') || matchMedia('(prefers-reduced-motion: reduce)').matches) veil.off(); else setTimeout(() => { if (!focusPath) veil.clear(me || map.getCenter().toArray()); }, 40); // 從小人腳下刷回原本的顏色
    quietNames(on || !!ai);
    refreshPois(); spawnsShown = null; refreshSpawns();
  };
  if (!on) { wiping = null; change(); for (const fn of wipeAfter.splice(0)) fn(); } // 結束：馬上收，顏色慢慢回來
  else if (fresh || wiping) wipe({ change, path, id, box: boxOf(path) });
  else change();
}
// 現在該專注在哪一段：導航中的路最優先，再來是這一趟的下一站
function focusNow() {
  if (ai && !nav && ['on', 'wait', 'host'].includes(trip?.view()?.state)) dropAi(); // 開始玩一趟了，推薦先收掉
  if (nav?.route) setFocus(nav.route.coords, `nav|${nav.dest}`, nav.place?.properties.id || '');
  else if (tripLeg.length > 1) setFocus(tripLeg, tripKey, tripNext);
  else if (me && ['on', 'wait', 'host'].includes(trip?.view()?.state)) setFocus([me, me], 'play', tripNext); // 剛開始、路線還沒排好或離起點很遠：也先進入尋找的畫面
  else if (trip?.view()?.state === 'end' && !doneShown) return; // 走完了，等故事看完、慶祝開始才刷回來
  else setFocus(null);
}
// 地標任務組隊的角色（js/roles.js）：引路師的地圖只留路線，店家、古蹟、YouBike、路邊的東西都不出現；另外兩個角色整張地圖蓋掉
let roleNow = null;
const plainMap = () => !!roleNow;
addEventListener('mitu-trip', () => {
  const r = trip?.roles?.() || null, key = r ? r.join() : '';
  if (key === (roleNow ? roleNow.join() : '')) return;
  roleNow = r;
  document.body.classList.toggle('role-map', !!r?.includes('nav')); document.body.classList.toggle('role-cover', !!r && !r.includes('nav')); document.body.classList.toggle('role-noshoot', !!r && !r.includes('observe'));
  if (r) endNav();
  onTabChange(); spawnsShown = null; refreshSpawns(); refreshPois(); focusKey = ''; focusNow(); // 換成（或離開）純白地圖
});
// 尋寶師：這個地方附近還有什麼，有照片的才算
window.mituAround = (at, name = '') => allPoints.filter((f) => f.properties.img && f.properties.n !== name).map((f) => ({ f, d: meters(at, f.geometry.coordinates) })).filter((o) => o.d > 15 && o.d < 600).sort((a, b) => a.d - b.d).slice(0, 6)
  .map(({ f, d }) => ({ id: f.properties.id, n: f.properties.n, img: f.properties.img, d, dir: dirOf(at, f.geometry.coordinates) }));
function refreshPois() {
  const src = map.getSource('pois');
  shownPoints = plainMap() ? [] : aiLit() ? ai.feats : allPoints.filter((f) => shown.has(f.properties.k) && (!focusPath || f.properties.id === focusId || nearPath(f.geometry.coordinates, 55))); // 專注模式：只留沿路的
  if (ai && !aiLit()) { const mine = focusPath ? ai.feats.filter((f) => f.properties.id === focusId) : ai.feats; shownPoints = [...mine, ...shownPoints.filter((f) => !mine.some((x) => x.properties.id === f.properties.id))]; } // 正在刷、或正在帶路去其中一間
  map.getSource('ai')?.setData({ type: 'FeatureCollection', features: ai && !focusPath ? ai.marks.filter((f) => ai.pops.has(f.properties.id)) : [] });
  for (const id of ['pois-cluster', 'pois-count']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', aiLit() ? 'none' : 'visible');
  mixModels();
  if (src) src.setData({ type: 'FeatureCollection', features: shownPoints });
  updateCount();
}
/* ---------- AI 推薦（主頁左下角的 AI 按鈕，src/ui/AiPanel.jsx）：挑法在 js/ai-pick.js ----------
  刷一圈金色的光（js/veil.js 的 tone 1）→ 只留選中的地方，模型變金色 → 按「結束推薦」刷回來
  ai.lit：刷完了；帶路去其中一間時（focusPath）先用平常的專注畫面，走到了再回到推薦 */
const AI_KEY = 'mitu-ai-likes';
let ai = null, makePoiIcon = () => {};
const aiLit = () => !!ai?.lit && !focusPath;
const aiTell = () => { document.body.classList.toggle('is-ai', !!ai); dispatchEvent(new Event('mitu-ai')); };
let localReady; const localP = new Promise((r) => { localReady = r; }); // 在地小店載好了
function dropAi() { if (!ai) return; ai = null; if (wiping?.ai) wiping = null; setFogHush(false); aiTell(); }
function stopAi() {
  if (!ai) return;
  const busy = !!focusPath;
  dropAi();
  if (!busy) { quietNames(false); if (document.body.matches('.tab-away, .page-open, .role-cover') || matchMedia('(prefers-reduced-motion: reduce)').matches) veil.off(); else veil.clear(me || map.getCenter().toArray()); }
  refreshPois(); syncQuestPins();
  if (!busy) $('gmLocate').click(); // 鏡頭回到小人背後
}
// 看得到一整個範圍的鏡頭：先把小人的偏移（keepSeen、look.js 的 pad）當成沒有再算，不然兩邊的留白加起來會超過畫面，算出壞掉的位置
const FLAT = { top: 0, bottom: 0, left: 0, right: 0 };
function fitCam(bounds, opts) {
  const was = map.getPadding(), center = map.getCenter();
  map.stop(); map.jumpTo({ padding: FLAT });
  const c = map.cameraForBounds(bounds, opts);
  map.jumpTo({ padding: was, center });
  cam.want = cam.shift = 0; look.shift(0);
  return c && Number.isFinite(c.center?.lng ?? c.center?.[0]) ? c : null;
}
// 光圈刷到哪裡，那裡的店家、任務就一個接一個彈出來，每個都有一聲「嘟」
function popLoop(mine, from) {
  const wait = mine.marks.map((f) => ({ f, d: meters(from, f.geometry.coordinates) })).sort((a, b) => a.d - b.d); let last = 0, n = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pop = (o) => {
    const id = o.f.properties.id; mine.pops.set(id, calm ? -1e6 : performance.now());
    if (id.startsWith?.('q|')) questPops.add(id.slice(2)); syncQuestPins();
    map.getSource('ai')?.setData({ type: 'FeatureCollection', features: ai && !focusPath ? ai.marks.filter((f) => ai.pops.has(f.properties.id)) : [] });
    if (!calm) { aiBeep(n++); navigator.vibrate?.(8); }
  };
  const step = () => {
    if (ai !== mine) return;
    const now = performance.now();
    if (calm || focusPath) while (wait.length) pop(wait.shift());
    else if (wait.length && now - last > 85) { const d = mine.swept ? -1 : wiping?.ai ? veil.passed(wait[0].f.geometry.coordinates) : 1; if (d !== null && d < 0) { last = now; pop(wait.shift()); } }
    map.triggerRepaint();
    if (wait.length || now - last < 520) { requestAnimationFrame(step); return; }
    mine.popping = false; refreshPois(); // 都到齊了，之後不用每一格都算大小
  };
  questPops.clear(); syncQuestPins();
  requestAnimationFrame(step);
}
const questPops = new Set();
// mode：shop 找店家、quest 找地標任務（分開推薦，不混在一起）；likes 選的種類；text 使用者打的字
async function startAi({ mode = 'shop', likes: list = [], text = '' }) {
  const quest = mode === 'quest', likes = cleanLikes(list, mode), wish = readWish(text, mode);
  if (!veil || checkSpeedLock()) return { no: 'busy' };
  if (!quest && !likes.length && !wish.text) return { no: 'empty' };
  try { localStorage.setItem(AI_KEY, JSON.stringify({ ...aiSaved(), [mode]: likes })); } catch (e) {}
  if (!quest) await Promise.race([localP, new Promise((r) => setTimeout(r, 6000))]);
  const at = me || map.getCenter().toArray(), seen = new Set([...Object.keys(save.stamps), ...Object.keys(save.quiz)]), taste = {};
  let places = [], quests = [];
  if (quest) quests = pickQuests(QUESTS, { at, likes, wish, done: save.questClear || {} });
  else {
    for (const f of allPoints) if (seen.has(f.properties.id)) for (const id of sortPlace(f.properties)) taste[id] = (taste[id] || 0) + 1;
    places = pickPlaces(allPoints, { at, likes, wish, seen, taste });
  }
  if (!places.length && !quests.length) return { no: 'none' };
  closeSheet(); closeQuest(); closeMenu();
  if (nav) endNav();
  if (wiping?.ai) wiping = null;
  const feats = places.map((o) => ({ ...o.f, properties: { ...o.f.properties, i: 'aishop', ai: 1 } }));
  const marks = quest ? quests.map((o) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: pinAt(o.q) }, properties: { n: o.q.name, id: `q|${o.q.id}` } })) : feats; // 地圖上要寫名字的
  ai = { mode, likes, text: wish.text, places, quests, feats, marks, ids: new Set(feats.map((f) => f.properties.id)), lit: false, pops: new Map(), popping: true, swept: false };
  for (const f of feats) makePoiIcon(`poi|${f.properties.m}|aishop|${f.properties.c}`); // 圖示先做好，刷完才不會有的還沒出來
  setFogHush(true); refreshPois(); aiTell(); syncQuestPins();
  // 先把鏡頭拉高，看得到一整片，再從腳下刷出去
  const spots = (quest ? quests.map((o) => [o.d, pinAt(o.q)]) : (places.some((o) => o.hit) ? places.filter((o) => o.hit) : places).map((o) => [o.d, o.f.geometry.coordinates])).sort((x, y) => x[0] - y[0]);
  const close = quest ? spots.filter((o, i) => !i || o[0] < Math.max(12000, spots[0][0] * 1.3)).slice(0, 4) : spots.slice(0, places.some((o) => o.hit) ? 6 : 10), mine = ai, box = boxOf([at, ...close.map((o) => o[1])]);
  const cam0 = fitCam([[box[0], box[1]], [box[2], box[3]]], { padding: { top: 230, bottom: 210, left: 60, right: 70 }, bearing: map.getBearing(), pitch: quest ? 30 : 48, maxZoom: 16.3 });
  const zoom = Math.max(!quest && close.at(-1)[0] < 900 ? 15.4 : 6.5, cam0?.zoom ?? 15.5); // 走得到的店就拉近一點，看得到立體的店
  setFollow(false); map.stop();
  map.easeTo({ center: cam0?.center || at, zoom, pitch: quest ? 30 : 48, padding: FLAT, duration: 850 });
  playSfx('unlock'); navigator.vibrate?.([20, 40, 30]);
  setTimeout(() => {
    if (ai !== mine || focusPath) return;
    popLoop(mine, at);
    wipe({ ai: true, change: () => { if (!ai) return; ai.lit = true; ai.swept = true; if (!focusPath) { veil.full(1); quietNames(true); } refreshPois(); aiTell(); } });
  }, 880);
  return { n: places.length || quests.length };
}
const aiSaved = () => { try { const v = JSON.parse(localStorage.getItem(AI_KEY) || '{}'); return Array.isArray(v) || !v ? {} : v; } catch (e) { return {}; } };
window.mituAiPops = () => ai?.pops.size ?? 0; // 已經跳出來幾個（測試用）
window.mituAi = {
  likes: (mode) => cleanLikes(aiSaved()[mode], mode),
  total: () => ({ shop: allPoints.reduce((n, f) => n + isShop(f.properties), 0), quest: QUESTS.filter((q) => q.ready).length }),
  start: startAi, stop: stopAi,
  view: () => ai && { mode: ai.mode, lit: ai.lit, likes: ai.likes, text: ai.text, quests: ai.quests, places: ai.places.map((o) => ({ id: o.f.properties.id, n: o.f.properties.n, d: o.d, like: o.like, why: o.why })) },
  open(id) { const f = ai?.feats.find((x) => x.properties.id === id); if (!f) return; setFollow(false); map.easeTo({ center: f.geometry.coordinates, zoom: Math.max(16.6, map.getZoom()), duration: 800 }); setTimeout(() => openSheet(f), 850); },
};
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
    properties: { id: x.id, k, n: x.n, a: x.a || '', img: x.img || '', url: x.url || '', d: x.d || '', t, c: save.pieces[x.id] ? 1 : 0, m: kindOf({ n: x.n, k, t }), i: x.coupon ? 'shopc' : k, o: x.o ? 1 : 0 },
  });
  allPoints = [
    ...heritage.items.map((x) => feat(x, 'heritage', [x.c, x.t].filter(Boolean).join('・'))),
    ...places.items.map((x) => feat(x, x.k, '')),
    ...oldshops.items.map((x) => feat({ ...x, o: 1 }, 'oldshop', [x.t, x.y && `${x.y} 年開業`].filter(Boolean).join('・'))),
  ];
  countKinds();
  // 在地小店有好幾千間：地圖開好、手閒下來再補，不拖慢開場
  const more = () => get('localshops').then((d) => {
    if (!d.rows) return;
    for (const [id, n, t, lng, lat, a, y] of d.rows) allPoints.push(feat({ id: `o${id}`, n, lng, lat, a, o: y && +y < 1980, url: `https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[id[0]]}/${id.slice(1)}` }, 'oldshop', [d.kinds[t], y && `${y} 年開業`].filter(Boolean).join('・')));
    countKinds(); refreshPois(); drawSide();
  }).finally(localReady);
  lobbyDoneP.then(() => setTimeout(() => (window.requestIdleCallback || setTimeout)(more), 2500));
  // 後台的老照片、謎題、合作店家：晚一點到也沒關係，到了再補上地圖
  loadCloud().then(() => {
    if (!cloud.shops.length) return;
    allPoints.push(...cloud.shops.map((s) => feat({ id: `shop-${s.id}`, n: s.name, a: s.address, img: s.photo, url: s.link, lat: s.lat, lng: s.lng,
      d: s.intro, coupon: !!s.coupon }, 'shop', [s.category, s.hours, s.closed && `公休：${s.closed}`].filter(Boolean).join('・'))));
    countKinds();
    refreshPois();
  });
  flush();
}
function countKinds() {
  counts = Object.fromEntries(Object.keys(KINDS).map((k) => [k, 0]));
  for (const f of allPoints) counts[f.properties.k]++;
  renderChips();
}
const realPlay = () => !sim; // 示範模式不打卡、不送數據
const realCounty = () => (!sim && me ? nearestCounty(me) : ''); // 官方的地區活動用；示範模式不算在任何縣市

/* ========== Google Maps 風格地圖圖層切換（經典繪本／荒野雜草／幽秘森林／沙漠風／台灣風／遊戲風） ========== */
const MAP_STYLE_KEY = 'mitu-map-style';
const MAP_STYLES = {
  classic: {
    name: '經典繪本', hideBuildings: false,
    pattern: null, patternOpacity: 0,
    bg: '#F3EEE2', landuse: '#ECE4D2', park: '#BFD9C7', wood: '#BFD9C7',
    water: '#8BBEDB', waterway: '#74AFD2', building: '#E0CBA6',
    outline: '#2F5A43', minorRoad: '#FBF8F0', majorRoad: '#E8C887', motorway: '#D9A04A',
    label: '#2F5A43', halo: '#FBF8F0',
  },
  weeds: {
    name: '荒野草原', hideBuildings: false,
    pattern: 'mitu-dark-weeds', patternOpacity: 0.16,
    bg: '#DCE4D3', landuse: '#D1DCC6', park: '#B6C9AE', wood: '#9EB896',
    water: '#7EAEC0', waterway: '#6A9CB0', building: '#E2D6BD',
    outline: '#3A533E', minorRoad: '#FAF7EE', majorRoad: '#E5CF95', motorway: '#D3A657',
    label: '#2A402E', halo: '#F7F4EC',
  },
  forest: {
    name: '幽秘森林', hideBuildings: false,
    pattern: 'mitu-forest-floor', patternOpacity: 0.18,
    bg: '#C7D6CB', landuse: '#B9CBBE', park: '#99B3A1', wood: '#7FA08B',
    water: '#77A4B5', waterway: '#6290A3', building: '#D4C3AA',
    outline: '#294435', minorRoad: '#F6F2E7', majorRoad: '#DEC797', motorway: '#C5974E',
    label: '#1F382A', halo: '#EFF4EE',
  },
  desert: {
    name: '沙漠風', hideBuildings: false,
    pattern: 'mitu-desert-sand', patternOpacity: 0.18,
    bg: '#F3E5C8', landuse: '#EBD9B7', park: '#DEC596', wood: '#CEB480',
    water: '#6DA8AE', waterway: '#5B969C', building: '#DDB081',
    outline: '#7A5028', minorRoad: '#FCF7EC', majorRoad: '#E9C074', motorway: '#CD8C3B',
    label: '#5E3B1A', halo: '#FDF8EE',
  },
  taiwan: {
    name: '台灣風', hideBuildings: false,
    pattern: 'mitu-taiwan-street', patternOpacity: 0.16,
    bg: '#ECE5D7', landuse: '#E2D9C7', park: '#B5CCB0', wood: '#9AB896',
    water: '#7FB2CA', waterway: '#699EB8', building: '#DEB9A2',
    outline: '#493E34', minorRoad: '#FBF8F1', majorRoad: '#ECCB82', motorway: '#D79248',
    label: '#3A3128', halo: '#FAF6EE',
  },
  game: {
    name: '遊戲風', hideBuildings: false,
    pattern: null, patternOpacity: 0,
    bg: '#CBDFEA', landuse: '#D6E6EE', park: '#BFD9C7', wood: '#BFD9C7',
    water: '#8BBEDB', waterway: '#74AFD2', building: '#E0CBA6',
    outline: '#4A3B32', minorRoad: '#FBF7EE', majorRoad: '#F1CF93', motorway: '#F2C661',
    label: '#4A3B32', halo: '#FBF7EE',
  },
};

function registerMapPatterns(m) {
  const S = 256;
  const makeTile = (name, drawFn) => {
    const cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    drawFn(g);
    const img = g.getImageData(0, 0, S, S);
    if (m.hasImage(name)) m.removeImage(name);
    m.addImage(name, { width: S, height: S, data: img.data }, { pixelRatio: 2 });
  };

  // 1. 荒野草原：柔和水彩草地光影＋極細草葉點綴（透明底疊加，乾淨耐看）
  makeTile('mitu-dark-weeds', (g) => {
    let seed = 9371;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 55; i++) {
      const cx = rand() * S, cy = rand() * S, r = 10 + rand() * 16;
      const gr = g.createRadialGradient(cx, cy, 1, cx, cy, r);
      gr.addColorStop(0, 'rgba(92, 124, 90, 0.42)');
      gr.addColorStop(1, 'rgba(92, 124, 90, 0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(58, 83, 62, 0.5)'; g.lineWidth = 1.1; g.lineCap = 'round';
    for (let i = 0; i < 42; i++) {
      const x = rand() * S, y = rand() * S;
      g.beginPath();
      g.moveTo(x, y); g.quadraticCurveTo(x - 2, y - 5, x - 4, y - 8);
      g.moveTo(x, y); g.quadraticCurveTo(x + 2, y - 6, x + 4, y - 8);
      g.stroke();
    }
  });

  // 2. 幽秘森林：北歐林間光斑與柔和松影水彩肌理（透明底疊加，清爽不陰森）
  makeTile('mitu-forest-floor', (g) => {
    let seed = 3141;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 36; i++) {
      const cx = rand() * S, cy = rand() * S, r = 16 + rand() * 26;
      const col = i % 3 === 0 ? 'rgba(244, 248, 236, 0.45)' : 'rgba(46, 79, 58, 0.34)';
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy, r);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(46, 79, 58, 0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    }
  });

  // 3. 沙漠風：優雅細緻的風吹沙丘柔波紋
  makeTile('mitu-desert-sand', (g) => {
    g.strokeStyle = 'rgba(176, 122, 58, 0.42)'; g.lineWidth = 1.4;
    for (let y = 16; y < S; y += 26) {
      g.beginPath();
      for (let x = 0; x <= S; x += 8) {
        const wy = y + Math.sin((x / S) * Math.PI * 4 + y * 0.08) * 4.5;
        if (x === 0) g.moveTo(x, wy); else g.lineTo(x, wy);
      }
      g.stroke();
    }
  });

  // 4. 台灣風：溫潤復古磨石子細點肌理
  makeTile('mitu-taiwan-street', (g) => {
    let seed = 8861;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const cols = ['rgba(122, 84, 55, 0.28)', 'rgba(62, 107, 79, 0.25)', 'rgba(255, 252, 244, 0.45)'];
    for (let i = 0; i < 180; i++) {
      g.fillStyle = cols[i % cols.length];
      g.beginPath(); g.arc(rand() * S, rand() * S, 0.9 + rand() * 1.4, 0, Math.PI * 2); g.fill();
    }
  });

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
}

let scenery3d = null;
let currentMapStyle = (() => {
  try {
    const s = localStorage.getItem(MAP_STYLE_KEY);
    if (s === 'pyramid') return 'desert';
    return s && MAP_STYLES[s] ? s : 'classic';
  } catch (e) { return 'classic'; }
})();

/* 混搭／全平面：混搭＝路邊普通房子是平面，店家、廟、YouBike 站、地標是立體模型（js/city3d.js，另外載入）；預設混搭 */
const MAP_3D_KEY = 'mitu-map-mix';
let map3d = localStorage.getItem(MAP_3D_KEY) !== '0', city3d = null;
function markDim() {
  document.querySelectorAll('[data-map-dim]').forEach((b) => {
    const now = (b.dataset.mapDim === '3d') === map3d;
    b.classList.toggle('is-active', now); b.setAttribute('aria-pressed', String(now));
  });
}
// 混搭：近看時全部都是立體模型，平面圖示整個不畫；拉遠或全平面才用圖示
function flatIcons() {
  if (!map.getLayer('spawns')) return;
  const m = ['boolean', ['feature-state', 'm'], false], near = (far, close) => (map3d ? ['step', ['zoom'], far, 15.3, close] : far);
  map.setPaintProperty('pois-pt', 'icon-opacity', near(1, 0));
  if (map.getLayer('ai-pin')) map.setPaintProperty('ai-pin', 'icon-opacity', near(1, 0));
  map.setPaintProperty('pois-label', 'text-opacity', map3d ? ['case', m, 1, 0] : 1);
  map.setPaintProperty('youbike-pt', 'icon-opacity', map3d ? 0 : 1);
  map.setPaintProperty('youbike-lbl', 'text-opacity', map3d ? ['case', m, 1, 0] : 1);
  map.setPaintProperty('spawns', 'icon-opacity', map3d ? 0 : 1);
  map.setPaintProperty('spawn-glow', 'circle-opacity', map3d ? 0 : 0.16);
}
// 看不見的圖示不能點（點模型另外有 pois-body、youbike-body）
const iconSeen = (f) => !map3d || (f.layer.id === 'pois-pt' && map.getZoom() < 15.3);
async function setMap3d(next, quiet = false) {
  map3d = next;
  try { localStorage.setItem(MAP_3D_KEY, next ? '1' : '0'); } catch (e) {}
  markDim();
  try {
    if (next && !city3d) {
      const { addCity3d } = await import('./city3d.js');
      city3d ||= addCity3d(map, maplibregl, { only: (at) => !aiLit() && !plainMap() && (!focusPath || nearPath(at, 150)) && waveSize(at, 150) > 0.5, shrink: () => (wiping || (ai && (!ai.lit || ai.popping)) ? Object.assign((f) => waveSize(f.geometry.coordinates, 70, f.properties.id), { lit: (f) => !!focusPath || !!ai?.pops.has(f.properties.id) }) : null), getItems: () => modelPoints, onShow: markModels, street: (street ||= createStreet(map)), hero: heroBox, plain: () => !!focusPath || aiLit(), must: (at) => pinSpots.has(at.join()) });
    }
    city3d?.set(map3d);
    flatIcons();
    for (const id of ['trip-next', 'trip-casing', 'trip-line', 'route-casing', 'route']) if (map.getLayer(id) && map.getLayer('pois-cluster')) map.moveLayer(id, 'pois-cluster'); // 路線畫在模型上面，視角低也看得到
    // 等載入時又切回平面的話，以最後一次為準
    if (!quiet) toast(map3d ? '店家、廟、YouBike 站立起來了' : '整張地圖都是平面');
  } catch (e) {
    console.error(e);
    map3d = false; markDim(); flatIcons();
    toast('立體模型載入失敗，先用平面地圖');
  }
}

// 壓低視角時看得到的天空和地平線；地面顏色跟著地圖風格
function setSky() {
  const cfg = MAP_STYLES[currentMapStyle] || MAP_STYLES.classic;
  map.setSky({ 'sky-color': '#9CC8D8', 'horizon-color': '#F6EFDC', 'fog-color': cfg.bg, 'sky-horizon-blend': 0.45, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.55, 'atmosphere-blend': 0 });
}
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
  const setVis = (id, vis) => { if (map.getLayer(id)) try { map.setLayoutProperty(id, 'visibility', vis); } catch (e) {} };

  // 荒野雜草／幽秘森林／沙漠風隱藏城市建築，只保留道路與水系讓自然地景與 3D 模型完整展現
  setVis('building', cfg.hideBuildings ? 'none' : 'visible');
  setVis('landuse_residential', cfg.hideBuildings ? 'none' : 'visible');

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
      map.setPaintProperty('mitu-ground-pattern', 'fill-opacity', ['interpolate', ['linear'], ['zoom'], 11, 0.45, 14, cfg.patternOpacity]);
    } else {
      map.setPaintProperty('mitu-ground-pattern', 'fill-opacity', 0);
    }
  }
  setSky();
  scenery3d?.setStyle('classic'); // 改採低飽和高級水彩地圖質感，不疊加擋路 3D 雜物
  if (!quiet) toast(`地圖已切換為「${cfg.name}」`);
}

// 綁定右上角圖層按鈕與選擇彈窗
$('gmLayerBtn')?.addEventListener('click', (e) => {
  e.stopPropagation();
  const popEl = $('gmLayerPop');
  if (!popEl) return;
  popEl.hidden = !popEl.hidden;
  markDim();
  document.querySelectorAll('[data-map-style]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.mapStyle === currentMapStyle);
  });
});
$('gmLayerDim')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-map-dim]');
  if (!b || (b.dataset.mapDim === '3d') === map3d || !scenery3d) return; // 地圖還沒載完先不動
  setMap3d(b.dataset.mapDim === '3d');
  $('gmLayerPop').hidden = true;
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
  scenery3d = attach3DScenery(map, maplibregl, () => me);
  applyMapStyle(currentMapStyle, true);
  setSky();
  if (map3d) setMap3d(true, true); // 沒選過全平面，打開就是混搭
  // YouBike 2.0 即時站點圖層（方圓 2.5 公里內）
  addFog(map, () => me, () => [...(city3d?.peeks() || []), ...tripPts.map((p) => ({ p, tall: 0, half: 22 }))]); // 這一趟的路線也從霧裡露出來
  addBirds(map, () => fogLevel(map), () => me); // 霧裡的麻雀、鴿子（js/birds.js）
  for (const [name, make] of Object.entries(ICONS)) map.addImage(name, make(), { pixelRatio: 2 });
  // 每種地點一個模型標（js/poi3d.js 的公版拍成圖）：要用到才畫
  makePoiIcon = (id) => {
    const [, kind, k, got] = /^poi\|(\w+)\|(\w+)\|(\d)$/.exec(id) || [];
    if (kind && !map.hasImage(id)) map.addImage(id, poiIcon(kind, k === 'aishop' ? '#D3972B' : /shop/.test(k) ? (got === '1' ? '#B97A1C' : '#E0982B') : got === '1' ? GOLD : ({ ybok: GREEN, yblow: GOLD, ybempty: '#8A8A86' }[k] || KINDS[k]?.color || GREEN), k === 'shopc' ? 'coupon' : /shop/.test(k) ? 'shop' : ''), { pixelRatio: 2 });
  };
  map.on('styleimagemissing', (e) => makePoiIcon(e.id));
  map.addSource('youbike', { type: 'geojson', data: emptyFC(), promoteId: 'id' });
  const flat = (v) => ['case', ['boolean', ['feature-state', 'm'], false], 0, v]; // 有立體模型就不畫圓點
  map.addLayer({
    id: 'youbike-pt', type: 'symbol', source: 'youbike', minzoom: 13.5,
    layout: {
      'icon-image': ['case', ['==', ['get', 'bikes'], 0], 'poi|youbike|ybempty|0', ['<=', ['get', 'bikes'], 3], 'poi|youbike|yblow|0', 'poi|youbike|ybok|0'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 13.5, 0.44, 16.5, 0.62],
      'icon-allow-overlap': false, 'icon-padding': 10,
    },
    paint: { 'icon-opacity': flat(1) },
  });
  map.addLayer({ id: 'youbike-body', type: 'circle', source: 'youbike', minzoom: 15,
    paint: { 'circle-opacity': 0, 'circle-translate': [0, -16], 'circle-translate-anchor': 'viewport', 'circle-radius': ['case', ['boolean', ['feature-state', 'm'], false], 26, 0] } });
  map.addLayer({
    id: 'youbike-lbl', type: 'symbol', source: 'youbike', minzoom: 17,
    layout: { 'text-field': ['concat', 'YB ', ['to-string', ['get', 'bikes']]], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': [0, 1.9], 'text-optional': true },
    paint: { 'text-color': '#24342A', 'text-halo-color': '#F8F4EA', 'text-halo-width': 1.5 },
  });
  // 用手繪去背菸蒂圖示替換預設 sp-butt，讓地圖上的菸蒂像直接躺在路面上
  fetch('icons/game/butt.png').then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? createImageBitmap(b) : null))
    .then((bmp) => { if (bmp) { if (map.hasImage('sp-butt')) map.removeImage('sp-butt'); map.addImage('sp-butt', bmp, { pixelRatio: 3.5 }); } })
    .catch(() => {});

  // 保特瓶、點心：先畫到畫布上，收集物的圖層才用得到
  const bottleP = Promise.all([['bottle', 'icons/game/bottle.png'], ...FOODS.map((f) => [f.id, f.img])].map(([id, src]) => {
    const pic = new Image();
    pic.src = src;
    return pic.decode().then(() => {
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 144;
      g.drawImage(pic, 0, 0, 144, 144); map.addImage(`sp-${id}`, g.getImageData(0, 0, 144, 144), { pixelRatio: 2.6 });
    }).catch(() => {});
  }));

  // 導航路線
  map.addSource('route', { type: 'geojson', data: emptyFC() });
  // 專注模式：一層淡色蓋在地圖底圖上，模型、路線、店名在它上面（setFocus）
  veil = addVeil(map, maplibregl, map.getLayer('b3-landmarks') ? 'b3-landmarks' : 'highway-name-path');
  // AI 推薦的地方：拉遠看圖示時，底下一圈金光（近看時的光圈在 js/poi3d.js，跟著模型）
  map.addSource('ai', { type: 'geojson', data: emptyFC() });
  const under = map.getLayer('b3-landmarks') ? 'b3-landmarks' : 'highway-name-path', wide = (a, b) => ['interpolate', ['exponential', 2], ['zoom'], 13, a, 18, b];
  map.addLayer({ id: 'ai-glow', type: 'circle', source: 'ai', maxzoom: 15.3, paint: { 'circle-color': '#F0B93C', 'circle-opacity': 0.5, 'circle-blur': 0.75, 'circle-radius': wide(13, 120), 'circle-pitch-alignment': 'map' } }, under);
  // 再後面幾站的路：淡淡的細線
  map.addSource('trip-next', { type: 'geojson', data: emptyFC() });
  map.addLayer({ id: 'trip-next', type: 'line', source: 'trip-next', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#E9BFA3', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 2.5, 17, 6, 19.5, 12] } });
  // 這一趟接下來的路線（下面的 drawTrip）
  map.addSource('trip-line', { type: 'geojson', data: emptyFC() });
  map.addLayer({ id: 'trip-casing', type: 'line', source: 'trip-line', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': CREAM, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 6, 17, 15, 19.5, 30] } });
  map.addLayer({ id: 'trip-line', type: 'line', source: 'trip-line', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#D8703F', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 4, 17, 11, 19.5, 24] } });
  map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 7, 17, 18, 19.5, 36] } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#D8703F', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 4, 17, 11, 19.5, 24] } });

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

  try { await loadPoints(); await bottleP; }
  catch (e) { toast('地點資料讀取失敗，請稍後再試'); console.error(e); }

  map.addSource('pois', { type: 'geojson', data: emptyFC(), promoteId: 'id', cluster: true, clusterRadius: 70, clusterMaxZoom: 14 });
  map.addSource('sel', { type: 'geojson', data: emptyFC() });
  map.addLayer({
    id: 'pois-cluster', type: 'circle', source: 'pois', filter: ['has', 'point_count'],
    paint: { 'circle-color': CREAM, 'circle-opacity': .92, 'circle-radius': ['step', ['get', 'point_count'], 11, 20, 14, 100, 18], 'circle-stroke-width': 1.5, 'circle-stroke-color': '#C9A56A' } // 淡一點、小一點，紅色地標才是主角
  });
  map.addLayer({
    id: 'pois-count', type: 'symbol', source: 'pois', filter: ['has', 'point_count'],
    layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-allow-overlap': true },
    paint: { 'text-color': '#5C4A2E' },
  });
  map.addLayer({ id: 'sel-ring', type: 'circle', source: 'sel', paint: { 'circle-radius': 21, 'circle-color': 'rgba(217,160,74,.28)', 'circle-stroke-width': 2.5, 'circle-stroke-color': GOLD } });
  map.addLayer({
    id: 'pois-pt', type: 'symbol', source: 'pois', filter: ['all', ['!', ['has', 'point_count']], ['!', ['has', 'ai']]],
    layout: { 'icon-image': ['concat', 'poi|', ['get', 'm'], '|', ['get', 'i'], '|', ['to-string', ['get', 'c']]], 'icon-size': ['interpolate', ['linear'], ['zoom'], 11, 0.46, 14, 0.58, 17, 0.74], 'icon-allow-overlap': false, 'icon-padding': 14, 'symbol-sort-key': ['match', ['get', 'i'], 'shopc', 0, 'heritage', 1, 'landmark', 2, 'culture', 3, 4] }, // 太擠就先不畫，有優惠券的店和古蹟優先
    paint: { 'icon-opacity': flat(1) },
  });
  // 看不見的點按範圍：點模型的屋身也算點到這個地點
  map.addLayer({ id: 'pois-body', type: 'circle', source: 'pois', filter: ['!', ['has', 'point_count']], minzoom: 15,
    paint: { 'circle-opacity': 0, 'circle-translate': [0, -22], 'circle-translate-anchor': 'viewport', 'circle-radius': ['case', ['boolean', ['feature-state', 'm'], false], 30, 0] } });
  map.addLayer({
    id: 'pois-label', type: 'symbol', source: 'pois', filter: ['all', ['!', ['has', 'point_count']], ['!', ['has', 'ai']]], minzoom: 16.8,
    layout: { 'text-padding': 14, 'text-field': ['case', ['==', ['get', 'c'], 1], ['concat', '★ ', ['get', 'n']], ['get', 'n']], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-anchor': 'top', 'text-offset': [0, 1.9], 'text-max-width': 8, 'text-optional': true },
    paint: { 'text-color': '#24342A', 'text-halo-color': '#F8F4EA', 'text-halo-width': 1.6 },
  });

  // 看圖示的時候（平面地圖、或拉遠）：推薦的店一定要看得到，不和別的圖示搶位置
  map.addLayer({ id: 'ai-pin', type: 'symbol', source: 'ai', filter: ['has', 'm'], layout: { 'icon-image': ['concat', 'poi|', ['get', 'm'], '|', ['get', 'i'], '|', ['to-string', ['get', 'c']]], 'icon-size': 0.66, 'icon-allow-overlap': true, 'icon-ignore-placement': true } });
  map.addLayer({ id: 'ai-label', type: 'symbol', source: 'ai', minzoom: 6,
    layout: { 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-anchor': 'top', 'text-offset': [0, 1.5], 'text-max-width': 7, 'text-padding': 4 },
    paint: { 'text-color': '#5C3A08', 'text-halo-color': '#FFFDF6', 'text-halo-width': 2 } });

  // 路邊收集物：底下一圈會呼吸的光暈＋圖示
  map.addSource('spawns', { type: 'geojson', data: emptyFC() });
  map.addLayer({ id: 'spawn-glow', type: 'circle', source: 'spawns', minzoom: 16.9, paint: { 'circle-color': ['match', ['get', 't'], 'clue', GREEN, 'butt', '#BF5B46', 'bottle', '#4F9A9E', GOLD], 'circle-opacity': 0.16, 'circle-radius': 13, 'circle-pitch-alignment': 'map' } });
  map.addLayer({
    id: 'spawns', type: 'symbol', source: 'spawns', minzoom: 16.9,
    layout: { 'icon-image': ['concat', 'sp-', ['get', 't']], 'icon-size': ['interpolate', ['linear'], ['zoom'], 14, 0.45, 18, 0.72], 'icon-allow-overlap': true, 'icon-anchor': 'bottom' },
  });
  // 光暈不再做呼吸動畫：每 0.12 秒改一次會讓整張地圖一直重畫，iPhone 點按鈕會變慢

  flatIcons();
  refreshPois();
  addQuestPins();
  map.on('moveend', updateCount);
  mapReady();
  map.once('idle', () => dispatchEvent(new Event('mitu-map-ready'))); // 主頁開始在背景載其他分頁（src/main.jsx）
  map.on('idle', () => refreshSpawns());

  map.on('click', 'pois-cluster', async (e) => {
    const f = e.features[0];
    const zoom = await map.getSource('pois').getClusterExpansionZoom(f.properties.cluster_id);
    map.easeTo({ center: f.geometry.coordinates, zoom: zoom + 0.3 });
  });
  map.on('click', 'pois-pt', (e) => { if (iconSeen(e.features[0])) openSheet(e.features[0]); });
  map.on('click', 'ai-pin', (e) => { if (!map3d || map.getZoom() < 15.3) openSheet(e.features[0]); });
  map.on('click', 'pois-body', (e) => { if (map3d ? !map.queryRenderedFeatures(e.point, { layers: ['spawns'] }).length : !map.queryRenderedFeatures(e.point, { layers: ['pois-pt', 'spawns', 'youbike-pt'] }).length) openSheet(e.features[0]); });
  const openBike = (f) => {
    const p = f.properties;
    playSfx('tap');
    openSheet({
      geometry: f.geometry,
      properties: {
        id: `yb-${p.id}`, k: 'culture', kind: 'YouBike 站', src: '資料：YouBike 2.0 即時站點資料', n: p.name,
        t: `可借 ${p.bikes} 台${p.ebikes ? `（電輔車 ${p.ebikes}）` : ''}`,
        a: `可還空位 ${p.empty} 位`,
        d: `綠色微移動站點：步行前往借車後，可在時速 25 km/h 以下邊騎邊探索街區！`,
        c: 0,
      },
    });
  };
  // 真的公車站牌、郵局（js/street.js 的 stops）
  const openStop = (o) => {
    const { s, n, id } = o.f.properties, bus = s === 'bus';
    playSfx('tap');
    openSheet({ geometry: { type: 'Point', coordinates: o.at }, properties: { id, k: 'culture', c: 0, t: '', a: '', src: '地點：© OpenStreetMap 貢獻者',
      kind: bus ? '公車站牌' : s === 'post_box' ? '郵筒' : '郵局', n: n || (bus ? '公車站牌' : s === 'post_box' ? '郵筒' : '郵局'),
      d: bus ? `${n ? '' : '地圖資料沒有寫這一站的站名。'}要在這裡搭車的話，上車後先按「交通」換成公車，省下的碳才會算進來。` : s === 'post_box' ? '綠色郵筒寄平信，紅色郵筒寄限時信和航空信。寫一張明信片寄給朋友吧。' : '可以在這裡買郵票、寄明信片，把今天的探險寄給朋友。' } });
  };
  // 路邊的裝飾：點了說一句話
  const SAY = { d_tree: '行道樹：走在樹蔭下比較涼', d_scooter: '路邊停了一排機車，走路小心', d_pole: '電線桿：抬頭看看，常常有鳥停在上面', d_stall: '小吃攤：聞起來好香', d_box: '彩繪變電箱：很多街角都有', d_bench: '大樹下的石桌椅：坐下來休息一下吧', d_claw: '夾娃娃機：今天手氣好嗎？', d_lantern: '廟口的燈籠：附近可能有廟' };
  // 特色地標的介紹：先找附近同名的地點，沒有就只寫名字，才不會開到別的地方
  function landmarkPlace(o) {
    const at = [o.lng, o.lat], plain = (n) => n.replace(/臺/g, '台').replace(/國立|老街|公園|[（(].*$/g, ''), name = plain(o.name);
    const near = allPoints.filter((f) => !['oldshop', 'shop'].includes(f.properties.k)).map((f) => ({ f, d: meters(at, f.geometry.coordinates), n: plain(f.properties.n) })).filter((x) => x.d < 700).sort((x, y) => x.d - y.d);
    const same = near.find((x) => x.n === name) || near.find((x) => x.n.includes(name) || (x.n.length > 2 && name.includes(x.n)));
    if (same) return same.f;
    return { geometry: { type: 'Point', coordinates: at }, properties: { id: `stop|lm-${o.id}`, k: 'landmark', kind: '特色地標', c: 0, t: o.county, a: '', n: o.name, d: '地圖上的模型是示意大小，走到現場看看它真正的樣子。', src: '地點：© OpenStreetMap 貢獻者' } };
  }
  function tapModel(pt) {
    const o = map3d && city3d?.hit(pt), p = o?.f?.properties;
    if (!o) return false;
    if (o.landmark) { playSfx('tap'); openSheet(landmarkPlace(o.landmark)); return true; }
    if (p.k === 'spawn') tapSpawn(o.f);
    else if (p.k === 'stop') openStop(o);
    else if (p.k === 'decor') { if (checkSpeedLock()) return true; playSfx('tap'); feed(SAY[o.kind] || '路邊的小風景'); }
    else if (p.k === 'youbike') { const f = map.querySourceFeatures('youbike', { filter: ['==', ['get', 'id'], p.id.slice(3)] })[0]; if (!f) return false; openBike({ geometry: { type: 'Point', coordinates: o.at }, properties: f.properties }); }
    else openSheet(o.f);
    return true;
  }
  map.on('click', 'youbike-pt', (e) => { if (!map3d) openBike(e.features[0]); });
  map.on('click', 'youbike-body', (e) => { if (!map.queryRenderedFeatures(e.point, { layers: ['pois-body', 'spawns'] }).length) openBike(e.features[0]); });
  map.on('click', 'spawns', (e) => tapSpawn(e.features[0]));
  for (const id of ['pois-cluster', 'pois-pt', 'pois-body', 'youbike-pt', 'youbike-body', 'spawns']) {
    map.on('mouseenter', id, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', id, () => (map.getCanvas().style.cursor = ''));
  }
  map.on('click', (e) => {
    // 立體模式看不見的圖示（iconSeen）不算點到
    if (map.queryRenderedFeatures(e.point, { layers: ['pois-pt', 'pois-body', 'pois-cluster', 'youbike-pt', 'youbike-body', 'spawns'] }).some((f) => !['pois-pt', 'youbike-pt'].includes(f.layer.id) || iconSeen(f))) return;
    if (document.querySelector('.gm-sheet.is-show')) { closeSheet(); closeMenu(); closeQuest(); return; }
    if ((!map3d || map.getZoom() < 15.3) && map.queryRenderedFeatures(e.point, { layers: ['ai-pin'] }).length) return;
    if (tapModel(e.point)) return; // 公車站牌、郵局、路邊的東西，或模型比較高的地方
    // 示範模式：點地圖任一處，小人走過去
    if (sim && !trip?.following?.()) navigateTo([e.lngLat.lng, e.lngLat.lat], '這裡');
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
    if (cfg && cfg.bike === false) { bikePoints = []; mixModels(); src.setData(emptyFC()); return; }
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
  const near = ybStationsCache.map((x) => [meters(center, [x.lng, x.lat]), x]).filter(([d]) => d <= 2500).sort((a, b) => a[0] - b[0]).slice(0, 80).map(([, x]) => x); // 市區站很多：留最近的 80 個
  bikePoints = near.map((x) => ({ geometry: { coordinates: [x.lng, x.lat] }, properties: { id: `yb-${x.id}`, k: 'youbike', n: x.name } }));
  mixModels();
  src.setData({
    type: 'FeatureCollection',
    features: near.map((x) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.lng, x.lat] }, properties: x })),
  });
}

/* ========== 地點卡片 ========== */
let sheetFeature = null;
function openSheet(f) {
  if (checkSpeedLock()) return;
  closeMenu(); closeQuest();
  sheetFeature = f;
  const p = f.properties, k = KINDS[p.k];
  const [lng, lat] = f.geometry.coordinates;
  const sheet = $('gmSheet');
  sheet.style.setProperty('--c', k.color);
  $('gmKind').textContent = p.quest ? '地標任務' : p.kind ? p.kind : k.label + (p.c ? '・已拿到記憶碎片' : '');
  $('gmName').textContent = p.n;
  $('gmMeta').textContent = [p.t, me && `距離 ${fmtDist(meters(me, [lng, lat]))}`, p.a].filter(Boolean).join('・');
  const place = isPlace(p);
  $('gmSource').firstChild.textContent = p.quest ? '地點：© OpenStreetMap 貢獻者' : p.src || k.source;
  stopSpeech();
  setStory(p, place ? placeStory(p) : p.d);
  closeQuiz();
  $('gmPlayBox').hidden = !place; $('gmStepStory').hidden = !place; $('gmGo').hidden = place;
  $('gmQuestGo').hidden = !(p.quest && p.ready);
  if (place) renderSteps();
  renderCoupon(p);
  const photo = $('gmPhoto');
  photo.removeAttribute('style');
  if (p.img) {
    const url = p.img.replace(/^http:\/\//, 'https://'); // 商家照片是 data: 圖片，safeImg 檢查過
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

/* ========== 平常探索三步驟（企劃書）：聽故事 → 答題 → 蓋章 ==========
  聽故事隨時都可以；答題要走到 100 公尺內、而且先聽過故事；蓋章要走到 40 公尺內 */
const QUIZ_M = 100, STAMP_M = 40;
save.heard ||= {}; save.quiz ||= {};
const isPlace = (p) => !p.quest && !/^(yb-|stop\|)/.test(String(p.id));
const isShop = (p) => p.k === 'oldshop' || p.k === 'shop';
const farFrom = (f) => (me ? meters(me, f.geometry.coordinates) : Infinity);
let quiz = null;
const placeStory = (p) => cloudStory(p.id) || storyText(p);
const quizFor = (f) => {
  const p = f.properties, c = f.geometry.coordinates;
  const own = cloudQuiz(p.id); // 後台出的題目優先
  if (own) return own;
  if (isShop(p) && !p.d) return shopQuiz(p.t); // 小店沒有介紹：問這一行的常識（js/shop-quiz.js）
  // 其他選項用附近同類的地點，看起來才像
  const near = allPoints.filter((o) => o.properties.k === p.k && o.properties.id !== p.id && Math.abs(o.geometry.coordinates[1] - c[1]) < 0.35 && Math.abs(o.geometry.coordinates[0] - c[0]) < 0.4)
    .map((o) => [meters(c, o.geometry.coordinates), o.properties]).sort((a, b) => a[0] - b[0]).slice(0, 40).map((x) => x[1]);
  return buildQuiz(p, near.length >= 6 ? near : allPoints.filter((o) => o.properties.k === p.k).slice(0, 60).map((o) => o.properties));
};
function renderSteps() { // 大按鈕、進度、可以得到什麼
  const f = sheetFeature;
  if (!f || !isPlace(f.properties)) return;
  const p = f.properties, d = farFrom(f), shot = !!save.stamps[p.id], ok = !!save.quiz[p.id], near = d <= PHOTO_M, shop = isShop(p);
  const c = p.k === 'shop' ? cloud.shops.find((s) => `shop-${s.id}` === p.id)?.coupon : null;
  const b = $('gmPlay');
  const here = nav && meters(nav.dest, f.geometry.coordinates) < 5, far = d > (shot ? QUIZ_M : PHOTO_M); // 不在附近：先導航過去；走到了才叫玩家拍照
  $('gmPlayBox').classList.toggle('is-far', far && !ok);
  b.dataset.go = far && !ok ? (here ? 'stop' : 'nav') : '';
  b.textContent = ok ? '這裡解完了' : far ? (here ? '停止導航' : '導航到這裡') : shot ? '回答問題' : '拍照，開始解謎';
  b.disabled = ok;
  $('gmGo').hidden = !(ok && d > 40); $('gmGo').textContent = here ? '停止導航' : '導航到這裡';
  $('gmPlayTip').textContent = ok ? (c && !save.coupons?.[c.salt] ? '下面可以兌換優惠券' : '去下一個地方看看吧') : far ? (d === Infinity ? '走到了就能拍照解謎' : `離你 ${fmtDist(d)}，走路約 ${Math.max(1, Math.round((d * 1.3) / 75))} 分鐘。到了就能${shot ? '答題' : '拍照解謎'}`) : shot ? '答對就能拿到獎勵' : near ? '先拍照證明你在這裡，再回答一題' : `走到 ${PHOTO_M} 公尺內就能解謎${d === Infinity ? '' : `，離你 ${fmtDist(d)}`}`;
  $('gmSteps').innerHTML = [['拍照', shot], ['答題', ok], ['拿獎勵', ok]].map(([t, on], i) => `<li class="${on ? 'is-done' : ''}"><i>${on ? '' : i + 1}</i>${t}</li>`).join('');
  $('gmGains').innerHTML = [
    ...(c ? [['', '', '拍照、答對題就能兌換', !!save.coupons?.[c.salt], 1]] : []),
    [iconUrl('sp-buddy'), shop ? '有機會遇到獅仔' : '一隻迷路的獅仔', '答對題', ok],
    [foodOf('sausage').img, '烤香腸 ×1', '答對題', ok],
    ['icons/game/tools/medal.png', '紀念章', '拍照就有', shot],
  ].map(([img, t, how, on, ticket]) => `<li class="${on ? 'is-done' : ''}">${ticket ? '<em>券</em>' : `<img src="${img}" alt="">`}<span><b></b><small>${on ? (shop && img === iconUrl('sp-buddy') ? '答過了' : '拿到了') : how}</small></span></li>`).join('');
  $('gmGains').querySelectorAll('b').forEach((el, i) => { el.textContent = [...(c ? [c.title] : []), shop ? '有機會遇到獅仔' : '一隻迷路的獅仔', '烤香腸 ×1', '紀念章'][i]; }); // 店家寫的字不能當成 HTML
}
/* ---------- 合作店家的優惠：蓋過章 → 請店員給優惠碼 → 輸入（雲端比對，一人一次） ---------- */
function renderCoupon(p) {
  const box = $('gmCoupon'), c = p.k === 'shop' ? cloud.shops.find((s) => `shop-${s.id}` === p.id)?.coupon : null;
  box.hidden = !c;
  if (!c) return;
  const used = !!save.coupons?.[c.salt], here = !!save.stamps[p.id] && !!save.quiz[p.id];
  $('gmCouponName').textContent = c.title;
  $('gmCouponDesc').textContent = [c.desc, `${c.until.replaceAll('-', '.')} 前有效，每人一次`].filter(Boolean).join('\n');
  $('gmCouponForm').hidden = used || !here;
  $('gmCouponMsg').textContent = used ? '已經兌換過了' : here ? '請店員告訴你優惠碼' : '拍照、答對題，就能兌換';
}
$('gmCouponForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const p = sheetFeature?.properties, s = cloud.shops.find((x) => `shop-${x.id}` === p?.id), code = $('gmCouponCode').value;
  if (!s?.coupon) return;
  if (!code.trim()) { toast('先輸入優惠碼'); return; }
  if (!realPlay()) { toast('展示模式不能兌換'); return; }
  $('gmCouponMsg').textContent = '確認中…';
  const r = await redeem(s.id, s.coupon.salt, code);
  if (r.ok) { (save.coupons ||= {})[s.coupon.salt] = today(); persist(); $('gmCouponCode').value = ''; playSfx('redeem'); }
  if (sheetFeature?.properties.id !== p.id) return;
  if (r.ok) renderCoupon(p);
  $('gmCouponMsg').textContent = r.text;
});
function markHeard(id) { if (!save.heard[id]) { save.heard[id] = 1; persist(); } renderSteps(); }
function closeQuiz() {
  quiz = null;
  $('gmQuiz').hidden = true;
  $('gmSheet').classList.remove('is-quiz');
}
function openQuiz() {
  const f = sheetFeature;
  if (!f || checkSpeedLock()) return;
  const p = f.properties, d = farFrom(f);
  if (save.quiz[p.id]) { toast(save.quiz[p.id] === 2 ? '這裡資料不夠，沒有題目' : '這裡的題目已經答對了'); return; }
  if (d > QUIZ_M) { toast(`走到 ${QUIZ_M} 公尺內就能答題${d === Infinity ? '' : `，還有 ${fmtDist(d)}`}`); return; }
  if (!save.stamps[p.id]) { toast('先拍照，證明你在這裡'); return; }
  quiz = quizFor(f);
  if (!quiz) { save.quiz[p.id] = 2; persist(); renderSteps(); meetLion(f); return; }
  stopSpeech();
  $('gmQuizQ').textContent = quiz.q;
  $('gmQuizMsg').textContent = isShop(p) && !p.d ? '' : '答案就在介紹裡，忘了可以回去看';
  $('gmQuizOpts').replaceChildren(...quiz.options.map((t, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'gm-quiz-opt'; b.dataset.i = i; b.textContent = t; return b; }));
  $('gmQuiz').hidden = false;
  $('gmSheet').classList.add('is-quiz'); // 答題時先把故事收起來
}
$('gmQuizOpts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]');
  if (!b || !quiz || !sheetFeature || quiz.done) return;
  quiz.done = true;
  const p = sheetFeature.properties, ok = +b.dataset.i === quiz.a;
  b.classList.add(ok ? 'is-right' : 'is-wrong');
  if (!ok) { // 答錯不扣分：回去再聽一次故事，下次換一題
    $('gmQuizMsg').textContent = '不是這個。再看一次故事，可以重新答題。';
    playSfx('tap');
    setTimeout(closeQuiz, 1700);
    return;
  }
  $('gmQuizMsg').textContent = `答對了！${quiz.why}`;
  save.quiz[p.id] = 1;
  addDay(save, 'puz', 1);
  if (realPlay()) track('quiz', p.id);
  addClue('答對了');
  toast(`獅仔的點心：${giveSnack('sausage')}`);
  sideDone(p.id);
  renderStats(); persist(); renderSteps();
  const f = sheetFeature;
  // 古蹟、文化地點一定有獅仔；小店很多，三次大約遇到一次
  setTimeout(() => { closeQuiz(); renderCoupon(p); if (!isShop(p) || save.strays?.length || Math.random() < 0.35) meetLion(f); }, 1900);
});
/* ---------- 迷路的守護獅：聽完故事、答對題（沒有題目的地方是蓋章），獅仔才想起自己的家 ---------- */
let lionFrom = null; // 看完獅仔後回到這張地點卡片，才能接著蓋章
function meetLion(f) {
  if (save.buddies >= MAX_BUDDIES) return;
  const { st, isLocal, isNew, hidden, team } = addBuddyFromPool(f);
  if (isNew) { showUnlockLion(st, isLocal, false, f.properties.n); lionFrom = isPlace(f.properties) ? f : null; }
  else pop('老朋友來了', st.name, team ? '這一帶的獅仔都找到家了，到別的縣市看看' : '一個人遇得到的都找到了，組隊再來，還有更稀有的', iconUrl('sp-buddy'));
  if (hidden.length) pop('霧裡還有動靜', `還躲著一隻${rarityName(hidden[0].id)}獅仔`, '組隊在這個縣市聽故事，牠才肯出來', iconUrl('sp-buddy'));
  renderStats(); persist();
}

$('gmQuizBack').addEventListener('click', closeQuiz);
$('gmPlay').addEventListener('click', () => { // 一顆大按鈕：帶路 → 拍照 → 答題
  const f = sheetFeature;
  if (!f) return;
  const id = f.properties.id, go = $('gmPlay').dataset.go;
  if (go) { closeSheet(); if (go === 'stop') endNav(); else navigateTo(f.geometry.coordinates, f.properties.n, f); return; }
  if (save.stamps[id] && !save.quiz[id]) { openQuiz(); return; }
  if (save.stamps[id]) return;
  dispatchEvent(new CustomEvent('mitu-open-photo', { detail: { place: f.properties.n, overlay: overlayFor(id) } }));
});
window.mituPlaceGps = () => {
  const d = sheetFeature ? farFrom(sheetFeature) : Infinity;
  return d === Infinity ? { ok: false, text: '還沒抓到位置' } : d <= PHOTO_M ? { ok: true, text: sim ? '通過（展示位置）' : '通過' } : { ok: false, text: `還差 ${fmtDist(d - PHOTO_M)}` };
};
addEventListener('mitu-place-photo', () => { const f = sheetFeature; if (f) { stamp(PHOTO_M, f, true); renderSteps(); setTimeout(() => { if (sheetFeature === f) openQuiz(); }, 500); } });
// 線索卡 +1，集滿就解開一道謎題
function addClue(label) {
  save.clues++;
  bumpDaily('clues');
  const left = CLUES_PER_PUZZLE - (save.clues % CLUES_PER_PUZZLE);
  if (save.clues % CLUES_PER_PUZZLE === 0) { save.puzzles++; pop(label, `集滿 ${CLUES_PER_PUZZLE} 張線索卡！`, `解開第 ${save.puzzles} 道謎題`, iconUrl('sp-clue')); }
  else pop(label, `拿到第 ${save.clues} 張線索卡`, `再 ${left} 張就能解開一道謎題`, iconUrl('sp-clue'));
}

/* ========== 地標任務入口：地圖上的旗子、任務面板 ========== */
// 標誌放在哪一站：預設第 1 站；路線裡有大家都認得的特色地標，就放在那一站（要在起點 300 公尺內，走到標誌那裡才接得了任務）
const PIN_STOP = { 'chihkan-2': 1 }; // 赤嵌樓
const pinAt = (q) => q.stops[PIN_STOP[q.id] || 0].at, pinSpots = new Set(QUESTS.filter((q) => q.ready).map((q) => pinAt(q).join()));
const openQuestCard = (q) => { if (checkSpeedLock()) return; closeSheet(); closeQuest(); closeMenu(); dispatchEvent(new CustomEvent('mitu-quest-open', { detail: q.id })); }; // 接任務視窗（src/ui/QuestCard.jsx）
window.mituNavQuest = (id) => { const q = questById(id); if (q) navigateTo(q.stops[0].at, `${q.name}的起點`); };
let syncQuestPins = () => {};
function addQuestPins() {
  // 磚紅色大標（js/quest-mark.js），名字點開才看得到。只放畫面附近的，全台灣幾十個才不會拖慢地圖
  const pins = new Map();
  const make = (q) => {
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'gm-quest-pin'; el.setAttribute('aria-label', `地標任務：${q.name}`);
    el.innerHTML = questMarkSvg(); el.classList.toggle('is-pick', !!ai?.quests.some((o) => o.q.id === q.id)); el.classList.toggle('is-pop', questPops.has(q.id));
    el.addEventListener('click', (e) => { e.stopPropagation(); playSfx('tap'); openQuestCard(q); });
    return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(pinAt(q));
  };
  // 近看時建築是立體的：標誌浮在屋頂正上方，跟著建築走；拉遠或全平面就放回地面的位置
  const lift = () => {
    for (const [id, m] of pins) {
      const at = pinAt(questById(id)), r = city3d?.roof(at), to = r?.at || at, up = r ? Math.round(r.up) + 4 : 0, now = m.getLngLat();
      if (Math.abs(now.lng - to[0]) > 1e-7 || Math.abs(now.lat - to[1]) > 1e-7) m.setLngLat(to);
      if (m.getOffset().y !== -up) m.setOffset([0, -up]);
    }
  };
  const sync = () => {
    const z = map.getZoom(), b = map.getBounds(), px = (b.getEast() - b.getWest()) * 0.2, py = (b.getNorth() - b.getSouth()) * 0.2;
    document.body.classList.toggle('quest-far', z < 13);
    for (const q of QUESTS) {
      if (!q.ready) continue;
      const [x, y] = pinAt(q), on = x > b.getWest() - px && x < b.getEast() + px && y > b.getSouth() - py && y < b.getNorth() + py, m = pins.get(q.id);
      if (on && !m) pins.set(q.id, make(q).addTo(map)); else if (!on && m) { m.remove(); pins.delete(q.id); }
    }
  };
  map.on('moveend', sync);
  map.on('render', lift);
  sync();
  syncQuestPins = () => { for (const [id, m] of pins) { const c = m.getElement().classList; c.toggle('is-pick', !!ai?.quests.some((o) => o.q.id === id)); c.toggle('is-pop', questPops.has(id)); } }; // AI 推薦的任務換成金色
}
window.mituWeather = async () => (me && (sim || !firstFix) ? getWeather(me) : null); // 玩家卡下面的小天氣（src/ui/WeatherChip.jsx）
window.mituMe = () => (sim || !firstFix ? me : null);
window.mituShowQuest = (id) => { // 任務清單按「看地圖」
  const q = QUESTS.find((x) => x.id === id);
  setFollow(false);
  map.easeTo({ center: pinAt(q), zoom: 15.6, duration: 1200 });
  setTimeout(() => openQuestCard(q), 1300);
};
const nearestQuest = () => QUESTS.filter((q) => q.ready).map((q) => [me ? meters(me, q.stops[0].at) : Infinity, q]).sort((a, b) => a[0] - b[0])[0];
let questTold = false;
function tellQuestNearby() {
  if (questTold) return;
  const [d, q] = nearestQuest() || [Infinity];
  if (d < 400) { questTold = true; feed(`附近有地標任務「${q.name}」，點地圖上紅色的「地標任務」看看`); }
}
$('gmQuestGo').addEventListener('click', () => { const id = sheetFeature?.properties.quest; if (id) { saveNow(); window.mituLeave(`quest.html?id=${id}`); } });
$('gmLandQuest').addEventListener('click', (e) => {
  const b = e.target.closest('[data-land]');
  if (!b) return;
  if (b.dataset.land === 'resume') { saveNow(); window.mituLeave(RESUME_URL); return; }
  const [, q] = nearestQuest();
  closeQuest();
  setFollow(false);
  map.easeTo({ center: pinAt(q), zoom: 15.5, duration: 900 });
  setTimeout(() => openQuestCard(q), 350);
});
$('gmGo').addEventListener('click', () => {
  if (!sheetFeature) return;
  const f = sheetFeature;
  closeSheet();
  if (nav && meters(nav.dest, f.geometry.coordinates) < 5) endNav(); else navigateTo(f.geometry.coordinates, f.properties.n, f);
});

/* ========== 地點介紹：先看前幾句，「看更多」展開全文；「聽介紹」一句一句唸，可以暫停、繼續（語音在 js/speech.js） ========== */
let story = null; // 現在這張卡片的介紹 { id, title, short, full, wait, open }
const storyText2 = () => story.full || story.short;
function drawStory() {
  const text = story.open ? storyText2() : story.short, parts = sentences(text);
  $('gmDesc').replaceChildren(...parts.map((t, i) => Object.assign(document.createElement('span'), { textContent: t, className: 'gm-say', id: `gmSay${i}` })));
  const more = $('gmDescMore');
  more.hidden = !story.full; more.textContent = story.open ? '收起來' : '看更多'; more.setAttribute('aria-expanded', story.open);
}
function setStory(p, text) {
  const me = (story = { id: p.id, title: p.n, short: text || '', full: '', open: false });
  drawStory(); storyButtons();
  me.wait = !/…$/.test(me.short) ? Promise.resolve() : fullStory(p.id).then((t) => { if (!t || story !== me) return; me.full = t; if (!reading() || reading().id !== 'story') drawStory(); });
}
function storyButtons(state = '') {
  $('gmAudio').textContent = state === 'play' ? '暫停' : state === 'pause' ? '繼續念' : '聽介紹';
  $('gmStepStory').classList.toggle('is-on', state === 'play');
  $('gmStoryStop').hidden = state !== 'pause';
}
function stopSpeech() { if (reading()?.id === 'story') hush(); }
// 唸到哪一句就標哪一句，跟著捲過去
function followStory(s) {
  storyButtons(s.state);
  for (const x of $('gmDesc').querySelectorAll('.is-now')) x.classList.remove('is-now');
  if (s.state === 'end' || s.state === 'stop') { if (s.error) toast('這支手機的中文語音唸不出來，請到手機設定下載中文語音'); return; }
  const at = $(`gmSay${s.i - 1}`); // 第 0 句是地名
  if (at) { at.classList.add('is-now'); if (s.state === 'play') at.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
}
async function playStory() {
  if (!canSpeak()) { toast('這台裝置不支援朗讀，請用看的'); return; }
  const me = story;
  await Promise.race([me.wait, new Promise((r) => setTimeout(r, 1500))]); // 全文還在載就等一下，才不會唸一半
  if (story !== me || !$('gmSheet').classList.contains('is-show')) return;
  if (me.full) me.open = true;
  drawStory();
  read('story', [`${me.title}。`, ...sentences(storyText2()).filter((t, i, a) => !(i && i === a.length - 1 && /…$/.test(t)))], followStory);
  bumpDaily('audio');
  persist();
}
$('gmStepStory').addEventListener('click', () => {
  if (!sheetFeature) return;
  const now = reading();
  if (now?.id === 'story') { if (now.state === 'play') pause(); else resume(); return; }
  closeQuiz();
  playStory();
  markHeard(sheetFeature.properties.id); // 沒有中文語音的手機，看過文字也算
});
$('gmStoryStop').addEventListener('click', playStory);
$('gmDescMore').addEventListener('click', () => { story.open = !story.open; drawStory(); const r = reading(); if (r?.id === 'story') $(`gmSay${r.i - 1}`)?.classList.add('is-now'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeSheet(); closeMenu(); closeQuest(); } });

/* ========== 兌換所：菸蒂換金幣，金幣買東西（畫面在 src/pages/Keep.jsx） ========== */
const REDEEM_ITEMS = [
  { id: 'cake', group: '獅仔點心', name: '雞蛋糕 ×3', cost: 20, desc: '每個吃飽 +10', snack: 'cake', n: 3, icon: foodOf('cake').img },
  { id: 'sausage', group: '獅仔點心', name: '烤香腸', cost: 20, desc: '吃飽 +25', snack: 'sausage', n: 1, icon: foodOf('sausage').img },
  { id: 'kueh', group: '獅仔點心', name: '紅龜粿', cost: 40, desc: '吃飽 +60', snack: 'kueh', n: 1, icon: foodOf('kueh').img },
  { id: 'bell', group: '獅仔裝備', name: '平安鈴鐺', cost: 20, desc: '裝備 +10', gear: 'bell', icon: gearOf('bell').img },
  { id: 'amulet', group: '獅仔裝備', name: '平安香火袋', cost: 30, desc: '裝備 +15', gear: 'amulet', icon: gearOf('amulet').img },
  { id: 'scarf', group: '獅仔裝備', name: '花布領巾', cost: 40, desc: '裝備 +25', gear: 'scarf', icon: gearOf('scarf').img },
  { id: 'gaji', group: '獅仔裝備', name: '茄芷袋斜背包', cost: 50, desc: '裝備 +35', gear: 'gaji', icon: gearOf('gaji').img },
  { id: 'cape', group: '獅仔裝備', name: '廟會披風', cost: 80, desc: '裝備 +60', gear: 'cape', icon: gearOf('cape').img },
  { id: 'camera', group: '獅仔裝備', name: '復古小相機', cost: 120, desc: '裝備 +100', gear: 'camera', icon: gearOf('camera').img },
  { id: 'cooldown', group: '探險幫手', name: '獅仔立刻充能', cost: 20, desc: '不用等、不用走 50 公尺，馬上能再派', icon: 'icons/game/tools/radar.png' },
  { id: 'clue', group: '探險幫手', name: '謎題線索卡', cost: 30, desc: `${CLUES_PER_PUZZLE} 張解開一題`, icon: iconUrl('sp-clue') },
  { id: 'buddy', group: '探險幫手', name: '清出回家的路', cost: 50, desc: '一隻獅仔會走出來', icon: iconUrl('sp-buddy') },
  { id: 'drink', group: '台灣好禮', name: '古早味冬瓜茶', cost: 60, desc: '環保分 +50', gift: '古早味冬瓜茶', bonus: 50, icon: 'icons/game/tea.png' },
  { id: 'bag', group: '台灣好禮', name: '台味茄芷袋', cost: 100, desc: '環保分 +100', gift: '台味茄芷袋', bonus: 100, icon: 'icons/game/bag.png' },
];
// 菸蒂全部換成金幣
function sellButts() {
  const n = save.butts || 0;
  if (!n) { toast('還沒有菸蒂，走路時留意路邊'); return; }
  save.butts = 0; save.coins += n * BUTT_COINS;
  playSfx('redeem'); toast(`${n} 根菸蒂換到 ${n * BUTT_COINS} 金幣`);
}
// 回收保特瓶，賽鴿場升一級
function growLoft() {
  const next = LOFTS[loftLv(save)], lv = upLoft(save);
  if (!lv) toast(next ? `再撿 ${next.need - (save.bottles || 0)} 個保特瓶就能升級` : '賽鴿場已經滿級了');
  return lv;
}
function buyItem(id) {
  const item = REDEEM_ITEMS.find((x) => x.id === id);
  if (!item) return;
  const have = save.coins || 0;
  if (have < item.cost) { toast(`還差 ${item.cost - have} 金幣，${save.butts ? '先把菸蒂換成金幣' : '走路撿菸蒂可以換'}`); return; }
  if (item.id === 'buddy' && save.buddies >= MAX_BUDDIES) { toast(`${MAX_BUDDIES} 款獅仔全部收集完成囉！`); return; }
  if (item.id === 'cooldown' && !cooling.gmSend) { toast('獅仔已經準備好了，不用充能'); return; }
  save.coins = have - item.cost;
  if (item.id === 'cooldown') {
    clearCool('gmSend');
    pop('充能完成', '獅仔可以再出發了', `花了 ${item.cost} 金幣`, 'icons/game/coin.svg');
  } else if (item.snack) {
    playSfx('redeem'); toast(`換到${giveSnack(item.snack, item.n)}，去餵獅仔吧`);
  } else if (item.gear) {
    save.gears[item.gear] = (save.gears[item.gear] || 0) + 1;
    playSfx('redeem'); toast(`換到${item.name}，去幫獅仔穿上吧`);
  } else if (item.id === 'clue') {
    save.clues++;
    bumpDaily('clues');
    const left = CLUES_PER_PUZZLE - (save.clues % CLUES_PER_PUZZLE);
    if (save.clues % CLUES_PER_PUZZLE === 0) { save.puzzles++; pop('兌換線索卡', `解開第 ${save.puzzles} 道謎題！`, `集滿 ${CLUES_PER_PUZZLE} 張線索卡`, iconUrl('sp-clue')); }
    else pop('兌換線索卡', `第 ${save.clues} 張`, `再 ${left} 張就能解開一道謎題`, iconUrl('sp-clue'));
  } else if (item.id === 'buddy') {
    const { st, isLocal, isNew } = addBuddyFromPool();
    if (isNew) showUnlockLion(st, isLocal);
    else pop('獅仔走出來了', `${st.name}加入了！`, isLocal ? `${buddyGroup(st)}夥伴！` : `全台通用夥伴・共有 ${save.buddies} 隻獅仔`, iconUrl('sp-buddy'));
  } else if (item.gift) {
    save.redeemed ||= {};
    save.redeemed[item.gift] = (save.redeemed[item.gift] || 0) + 1;
    save.bonus = (save.bonus || 0) + item.bonus;
    celebrateRedeem(item);
  }
}
$('gmScore').addEventListener('click', () => window.mituPage?.('dex'));

/* ========== 探險背包系統（道具使用、裝備、老物件鑑定、收藏章冊） ========== */
const BACKPACK_ITEMS = [
  { id: 'radar_charge', name: '獅仔充能器', img: 'icons/game/tools/radar.png', desc: '不用等、不用走 50 公尺，馬上能再派獅仔' },
  { id: 'xp_boost',     name: '雙倍經驗香氛',   img: 'icons/game/tools/incense.png', desc: '15 分鐘內探索、撿拾與使用道具獲得 2 倍經驗與額外積分' },
  { id: 'lucky_compass',name: '幸運探險羅盤',   img: 'icons/game/tools/compass.png', desc: '立刻在附近地圖召喚 2 個黃金寶盒與線索點' },
  { id: 'clue_lens',    name: '線索放大鏡',     img: 'icons/game/tools/magnifier.png', desc: `直接獲得 1 張謎題線索卡（滿 ${CLUES_PER_PUZZLE} 張自動解謎）` },
  { id: 'tea',          name: '古早味冬瓜茶',   desc: '恢復探險體力，立即 +80 經驗值與 +50 環保積分', fromRedeemed: '古早味冬瓜茶', img: 'icons/game/tea.png' },
];
const EQUIP_CHARMS = [
  { id: 'bag', gift: '台味茄芷袋', name: '台味茄芷袋', img: 'icons/game/bag.png', desc: '裝備後每次探索收集額外 +10% 環保積分加成' },
];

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
    const raw = JSON.parse(localStorage.getItem('mitu-level') || 'null') || { lv: 1, xp: 0 };
    let lv = Math.max(1, Math.min(50, Number(raw.lv) || 1));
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
    if (!cooling.gmSend) { toast('獅仔已經準備好了，先留著備用吧！'); return; }
    save.backpack.radar_charge = have - 1;
    clearCool('gmSend');
    pop('使用道具成功', '獅仔可以再出發了！', `剩餘 ${save.backpack.radar_charge} 個`, iconUrl('sp-item'));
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
}
function toggleEquipCharm(charmId) {
  const charm = EQUIP_CHARMS.find((c) => c.id === charmId);
  if (!charm) return;
  const owned = Number(save.redeemed?.[charm.gift]) || 0;
  if (owned <= 0) { toast(`請先到兌換所換「${charm.name}」`); return; }
  const isOn = save.equipped?.charm === charmId;
  save.equipped.charm = isOn ? '' : charmId;
  persist();
  toast(isOn ? `已卸下「${charm.name}」` : `已裝備「${charm.name}」（探索積分 +10%）`);
}
function appraiseRelic(name) {
  const count = Number(save.items?.[name]) || 0;
  if (count <= 1) { toast('最後 1 件會留在圖鑑收藏，收集到重複時就能鑑定換經驗！'); return; }
  save.items[name] = count - 1;
  const { pts, xp } = awardExploreBonus(50, 30);
  renderStats();
  persist();
  toast(`鑑定重複的「${name}」：+${xp} 經驗、+${pts} 積分`);
}
/* ========== 獅仔收藏庫（未解鎖縣市先用影子剪影代替） ========== */
// 縮圖捲到才拍，每一格畫面只拍幾毫秒，捲動才不會卡
let dexQueue = [], dexRaf = 0;
const dexIO = 'IntersectionObserver' in window ? new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) { dexIO.unobserve(e.target); queueDexThumb(e.target.querySelector('[data-thumb]')); }
}, { rootMargin: '240px 0px' }) : null;
function queueDexThumb(img) {
  dexQueue.push(img);
  if (!dexRaf) dexRaf = requestAnimationFrame(pumpDexThumbs);
}
function pumpDexThumbs() {
  const t0 = performance.now();
  while (dexQueue.length && performance.now() - t0 < 8) {
    const img = dexQueue.shift();
    if (!img.isConnected) continue; // 已經換分頁了
    const url = buddyThumb(img.dataset.thumb);
    if (url) { img.src = url; img.hidden = false; }
  }
  dexRaf = dexQueue.length ? requestAnimationFrame(pumpDexThumbs) : 0;
}
// 還沒收集到的獅仔要去哪裡、什麼時候找
function dexHint(st, day) {
  if (st.county === 'community') return '街上就可能遇見';
  if (st.county === 'airport') return `到${AIRPORTS[st.id][0]}找找`;
  if (st.county !== 'festival') return `到${COUNTY_NAMES[st.county]}找找`;
  const [a, b] = nextFestival(st.id, day);
  return a <= day ? `出沒中！到 ${fmtDay(b)}` : `${fmtDay(a)}～${fmtDay(b)} 出沒`;
}
function tapDexLion(id) { // 圖鑑裡點一隻獅仔
  const st = buddyStyle(id);
  if (!st) return;
  if (save.buddyList.includes(st.id)) showUnlockLion(st, st.county !== 'community', true);
  else if (teamOnly(st.id)) toast(`這隻是${rarityName(st.id)}，要組隊才遇得到。${dexHint(st, lionDay())}`, 3600);
  else if (st.county === 'festival') {
    const day = lionDay(), [a, b] = nextFestival(st.id, day);
    toast(a <= day ? `${FESTIVALS[st.id].name}限定獅仔出沒到 ${fmtDay(b)} 為止，在任何地方聽故事、答對題都有機會遇見！` : `${FESTIVALS[st.id].name}限定，${fmtDay(a)}～${fmtDay(b)} 在全台灣都有機會遇見！`);
  } else if (st.county === 'airport') toast(`牠只在${AIRPORTS[st.id][0]}附近出沒，到那裡聽故事、答對題就有機會遇見！`);
  else toast(st.county === 'community' ? '牠還沒想起自己的家。到任何地方聽故事、答對題，都有機會遇見！' : `牠的家在${COUNTY_NAMES[st.county]}，去當地聽故事、答對題就有機會遇見！`);
}

/* ========== 獅仔的家、兌換所、背包、圖鑑：全螢幕頁面（src/pages/Keep.jsx）用的資料和動作 ========== */
function petBadge() {
  save.newLions = save.newLions.filter((id) => save.buddyList.includes(id));
  const n = save.newLions.length;
  if ($('gmPetNew')) $('gmPetNew').hidden = !n;
  document.body.classList.toggle('has-new-lion', n > 0);
}
// 圖鑑要記得「曾經拿到過」的東西，用完了也算收集到
function markGot() {
  for (const box of [save.snacks, save.gears, save.backpack, save.redeemed]) for (const [k, n] of Object.entries(box || {})) if (n > 0) save.got[k] = 1;
  for (const c of Object.values(save.care)) for (const g of c?.own || []) save.got[g] = 1;
}
const act = (fn) => (...a) => { markGot(); const v = fn(...a); markGot(); renderStats(); persist(); dispatchEvent(new Event('mitu-keep')); return v; };
// 新玩家的兩隻獅仔（src/ui/Tour.jsx）：先送原版小獅仔，教學完再抽一隻。save.starter：1 拿到原版、2 抽過了；一個存檔只有一次
function giveStarter() {
  if (save.starter) return false;
  save.starter = 1;
  const st = buddyStyle('classic'), isNew = !save.buddyList.includes(st.id);
  if (isNew) { keepLion(st); save.buddies = save.buddyList.length; stage.setCompanions(save.buddyList); showUnlockLion(st, false); }
  saveNow();
  return isNew;
}
function drawStarter() {
  if (save.starter >= 2) return false;
  save.starter = 2;
  const { st, isLocal, isNew } = addBuddyFromPool(); // 全台通用款和正在過的節日款
  if (isNew) showUnlockLion(st, isLocal);
  saveNow();
  return isNew;
}
window.mituKeep = {
  needTour: () => !save.tour && (!!save.starter || (!save.buddyList.length && save.meters < 300 && !save.puzzles)),
  starter: () => save.starter || 0, giveStarter: act(giveStarter), drawStarter: act(drawStarter),
  tourDone: () => { save.tour = 1; saveNow(); setTimeout(persist, 16000); }, // 雲端 15 秒才收一次，過一會再存一次才不會漏
  unlockStage: createBuddyUnlockStage, lionPic: buddyThumb,
  save, styles: BUDDY_STYLES, style: buddyStyle, counties: COUNTY_NAMES, byCounty: countyBuddies, rarities: RARITIES, rarityOf, rarityName, teamOnly,
  foods: FOODS, gears: GEARS, shop: REDEEM_ITEMS, tools: BACKPACK_ITEMS, charms: EQUIP_CHARMS, relics: OLD_ITEM_ICONS,
  got: (id) => { markGot(); return !!save.got[id]; }, toolCount: getBackpackCount, group: buddyGroup, hint: (st) => dexHint(st, lionDay()),
  here: () => nearestCounty(me || DEFAULT_CENTER), inParty: () => partyNow().length, walking: () => save.buddyList.slice(-MAX_PARTY), today: () => { const d = dayStats(save); return { steps: d.steps, g: Math.round(d.kg * 1000) }; },
  boostMins: () => (isXpBoostActive() ? Math.max(1, Math.ceil((save.buffs.xpBoostUntil - Date.now()) / 60000)) : 0),
  care: (id) => careInfo(save, id), size: (id) => 1 + (petLv(save.pets[id]) - 1) * 0.014, makeLoft: createLoft, sfx: playSfx, toast,
  thumb: (img) => (dexIO ? dexIO.observe(img.parentNode) : queueDexThumb(img)),
  redeem: act(buyItem), sell: act(sellButts), upLoft: act(growLoft), loft: () => loftLv(save), lofts: LOFTS, buttCoins: BUTT_COINS, boost: (pt) => Math.round(pt * growth(save)), useTool: act(useBackpackItem), equip: act(toggleEquipCharm), appraise: act(appraiseRelic), tapLion: tapDexLion,
  feed: act((id, f) => feedPet(save, id, f)), dress: act((id, g) => dress(save, id, g)),
  levelUp: act((id) => { const lv = levelUp(save, id); if (lv) stage.resizeCompanions(); return lv; }),
  seen: act((id) => { save.newLions = save.newLions.filter((x) => x !== id); petBadge(); }),
};
petBadge();
dispatchEvent(new Event('mitu-keep-ready'));

/* ========== 解鎖新獅仔 3D 動畫頁 ========== */
let unlockStage = null;
function playUnlockChime() {
  playSfx('unlock');
}
function closeUnlockLion() {
  const el = $('gmUnlock');
  if (!el || el.hidden) return;
  el.classList.remove('is-show', 'is-revealed');
  hush();
  if (!el.classList.contains('is-again')) setTimeout(() => stage.welcome(save.buddyList[save.buddyList.length - 1]), 300); // 回到地圖：從霧裡跳出來
  unlockStage?.stop();
  setTimeout(() => { if (!el.classList.contains('is-show')) el.hidden = true; }, 260);
}
// 獅仔自我介紹（js/lions/stories.js）：有開音效就自動唸，按喇叭可以重聽或停
let lionLine = '';
function tellStory() {
  const b = $('gmUnlockSay');
  const on = say(lionLine, () => b.classList.remove('is-on'));
  b.classList.toggle('is-on', on);
  return on;
}
$('gmUnlockSay')?.addEventListener('click', () => {
  if ($('gmUnlockSay').classList.contains('is-on')) hush();
  else if (!tellStory()) toast('這支手機沒有內建語音，請看文字介紹');
});
// again：從收藏庫點開已經有的獅仔，再聽一次介紹
// from：在哪個地方聽完故事遇到牠
function showUnlockLion(st, isLocal, again = false, from = '') {
  const el = $('gmUnlock'), cv = $('gmUnlockCv');
  if (!el || !cv) return;
  closeSheet(); closeMenu(); closeQuest();
  lionFrom = null;
  const tag = $('gmUnlockTag');
  tag.textContent = again ? '再聽一次' : '迷霧散開了…';
  tag.className = 'gm-unlock-tag';
  $('gmUnlockName').textContent = again ? st.name : '牠好像想起了什麼…';
  $('gmUnlockBio').textContent = from ? `「${from}」的故事有人聽了，迷路的守護獅正從霧裡走出來…` : '迷路的守護獅正從霧裡走出來…';
  $('gmUnlockFact').hidden = true;
  el.classList.toggle('is-again', again);
  el.dataset.rar = rarityOf(st.id); // 光芒顏色
  $('gmUnlockRar').hidden = true;
  $('gmUnlockCount').textContent = `${save.buddyList.length} / ${BUDDY_STYLES.length}`;
  $('gmUnlockBar').style.width = `${(save.buddyList.length / BUDDY_STYLES.length) * 100}%`;
  el.classList.remove('is-revealed');
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('is-show'));
  if (!unlockStage) unlockStage = createBuddyUnlockStage(cv);
  unlockStage.start(st.id, () => {
    el.classList.add('is-revealed');
    tag.textContent = isLocal ? `【${buddyGroup(st)}】` : '【全台通用夥伴】';
    tag.classList.toggle('is-local', isLocal);
    $('gmUnlockName').textContent = st.name;
    $('gmUnlockRar').textContent = rarityName(st.id);
    $('gmUnlockRar').className = `gm-rar is-${rarityOf(st.id)}`;
    $('gmUnlockRar').hidden = false;
    const [fact, story] = STORIES[st.id] || ['', st.bio];
    $('gmUnlockBio').textContent = (again ? '' : '我想起來了！') + story;
    $('gmUnlockFactText').textContent = fact;
    $('gmUnlockFact').hidden = !fact;
    lionLine = `${again ? '' : '我想起來了！'}我是${st.name.split('・').pop()}。${fact}。${story}`;
    if (!again) playUnlockChime();
    if (isSoundOn()) setTimeout(() => { if (el.classList.contains('is-revealed') && !el.hidden) tellStory(); }, again ? 200 : 700);
    navigator.vibrate?.([30, 40, 60]);
  });
}
$('gmUnlockOk')?.addEventListener('click', () => {
  const again = $('gmUnlock').classList.contains('is-again');
  closeUnlockLion();
  if (!again && lionFrom) openSheet(lionFrom);
});
$('gmUnlockDex')?.addEventListener('click', () => { closeUnlockLion(); window.mituPage?.('dex'); });

/* ========== 慶祝動畫（蓋章／好禮開箱／本趟結算） ========== */
let sumStage = null;
function closeCelebrate() {
  const el = $('gmCelebrate');
  if (!el || el.hidden) return;
  el.classList.remove('is-show', 'is-revealed', 'is-slam', 'is-box');
  setTimeout(() => { if (!el.classList.contains('is-show')) el.hidden = true; }, 260);
}
$('gmCelOk')?.addEventListener('click', () => { closeCelebrate(); setTimeout(meetWaiting, 350); });
// 在別的畫面賺到的獅仔（地標任務、沒有題目的地方蓋章），等畫面空下來再現身，一次一隻
function meetWaiting() {
  const w = save.lionsWait?.[0];
  if (!w || !$('gmUnlock').hidden || !$('gmCelebrate').hidden) return;
  save.lionsWait.shift();
  meetLion({ geometry: { type: 'Point', coordinates: w.at }, properties: { id: 'quest-', quest: 1, n: w.n, team: w.team } });
}

function openCelebrate({ tag, isLocal, title, sub, imgSrc, mode, stars, statsHtml }) {
  const el = $('gmCelebrate');
  if (!el) return;
  closeSheet(); closeMenu(); closeQuest();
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
    co2Kg: allCo2(save),
    trash: (save.buttsTotal || 0) + (save.bottlesTotal || 0),
    counties: Object.keys(save.litCounties || {}).length,
    buddies: save.buddies || 0,
    maxBuddies: MAX_BUDDIES,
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
    tag: '台灣好禮開箱',
    isLocal: false,
    title: item.gift,
    sub: `街角又乾淨了一點！環保獎勵 +${item.bonus} 分`,
    imgSrc: item.icon,
    mode: 'box',
  });
}

function tellCounty(countyId) { // 走路途中發生的，只在狀態列說，不擋路
  pop('點亮新縣市', `抵達「${COUNTY_NAMES[countyId] || countyId}」！`, `這裡有 ${countyBuddies(countyId).length} 隻獅仔忘了自己的家，去聽故事幫牠們想起來`, iconUrl('sp-buddy'));
}

function celebrateSummary() {
  const sM = session ? Math.max(0, save.meters - session.b.m) : save.meters, sCo2 = Math.max(0, allCo2(save) - (session?.b.kg || 0));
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
    if (!sumStage) sumStage = createAvatarStage(cv, { look: myLook(), camera: 'studio', companions: save.buddyList, sizeOf: (id) => petSize(save.pets[id]) });
    else { sumStage.setLook(myLook()); sumStage.setCompanions(save.buddyList); }
    sumStage.setSpin(-0.28);
    sumStage.triggerAction('jump');
  }
  const targetCo2 = sCo2, t0 = performance.now();
  const animNum = (now) => {
    const k = Math.min(1, (now - t0) / 900);
    if ($('gmSumCo2')) $('gmSumCo2').textContent = `${(targetCo2 * k).toFixed(2)} kg`;
    if ($('gmSumScore')) $('gmSumScore').textContent = Math.round(sScore * k).toLocaleString();
    if (k < 1) requestAnimationFrame(animNum);
  };
  requestAnimationFrame(animNum);
}

/* ========== 遊戲選單（齒輪）：退出在這裡，畫面上不放返回鍵 ========== */
let confirmAct = null;
function openMenu() {
  closeSheet(); closeQuest();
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
$('gmMenu').addEventListener('click', (e) => {
  const b = e.target.closest('[data-menu]');
  if (!b) return;
  const act = b.dataset.menu;
  if (act === 'resume') { closeMenu(); return; }
  if (act === 'summary') { closeMenu(); celebrateSummary(); return; }
  if (act === 'ar') {
    closeMenu();
    const cid = nearestCounty(me || DEFAULT_CENTER);
    const cName = COUNTY_NAMES[cid] || '台灣探險';
    openArPhotoModal({ spotName: cName, buddyIds: save.buddyList, look: myLook(), onToast: toast });
    return;
  }
  if (act === 'transit') { closeMenu(); openTransitModal(); return; }
  if (act === 'download') { closeMenu(); downloadArea(me || map.getCenter().toArray()); return; }
  // 退出要按兩次確認
  if (confirmAct !== act) {
    document.querySelectorAll('[data-menu][data-label]').forEach((x) => { x.firstChild.textContent = x.dataset.label; x.classList.remove('is-confirm'); });
    b.dataset.label ||= b.firstChild.textContent;
    b.firstChild.textContent = '再按一次，確定退出';
    b.classList.add('is-confirm');
    confirmAct = act;
    return;
  }
  exitGame();
});
function exitGame() {
  saveNow();
  sessionStorage.removeItem('mitu-playing'); // 主頁回到「還沒開始遊戲」
  endParty(); // 隊伍也解散
  if (MODE !== 'home') { Promise.resolve(trip?.quit()).finally(() => { window.mituLeave('index.html'); }); return; }
  // 主頁：原地結束，不用整頁重新載入（地圖、3D 都留著繼續用）
  const old = trip, code = old?.view()?.state === 'on' && (old.view().team || []).filter((m) => !m.local).length > 1 ? old.view().code : '';
  trip = window.mituTrip = null;
  old?.quit()?.catch?.(() => {});
  closeMenu(); closeSheet(); closeTip(); endNav();
  drawTrip(null); focusNow();
  document.body.classList.remove('gm-playing');
  $('gmTitle').textContent = '平常探索・隊伍分數';
  startSession();
  setFollow(true);
  dispatchEvent(new Event('mitu-trip')); dispatchEvent(new Event('mitu-playing-change'));
  toast(code ? `退出了。想回來：按開始 → 加入遊戲，輸入 ${code}` : '結束了，進度都存好了', code ? 9000 : undefined);
}
window.mituExit = exitGame; // 「下一站」卡片的退出按鈕

/* ========== 玩家：3D 小人 ========== */
const meEl = document.createElement('div');
meEl.className = 'gm-me3d is-roam'; // 畫布大一點，獅仔在旁邊跑
const meCanvas = document.createElement('canvas');
meEl.appendChild(meCanvas);
const stage = createAvatarStage(meCanvas, { look: myLook(), companions: save.buddyList, roam: true, sizeOf: (id) => petSize(save.pets[id]) });
// 小人腳底大約在畫布高度 62% 的地方，往上移一點讓腳踩在定位點
const meMarker = new maplibregl.Marker({ element: meEl, offset: [0, -24], pitchAlignment: 'viewport', rotationAlignment: 'viewport' });
map.on('rotate', () => stage.setMapBearing(map.getBearing()));
map.on('pitch', () => {
  stage.setPitch(map.getPitch());
  meCanvas.style.transform = `scale(${(1 + closeness(map.getPitch()) * 0.35).toFixed(3)})`; // 壓低時鏡頭靠近小人
});
stage.setPitch(55);

let me = null;            // 小人現在的位置
let following = true;     // 鏡頭跟著小人
let sim = false; // 展示模式：只有沒開定位權限（或人不在台灣）才會進來，見 enterSim
let walkingTimer;
let speedKmh = 0, overSpeed = false, inTransit = false, lastGpsFix = null, slowSince = 0;
let moveState = classifyMovement({ speedKmh: 0 });
startMotionSensor();

// 走路模式卻跑得比 25 km/h 還快：當成在開車或騎機車，地圖變黑白、不能互動，請玩家選真正的交通方式（畫面在 src/ui/SpeedLock.jsx）
let fastSince = 0;
const nowKmh = () => (lastGpsFix && Date.now() - lastGpsFix.ts > 20000 ? 0 : speedKmh); // 太久沒有新定位就當作停下來了
function setFast(on) {
  if (overSpeed === on) return;
  overSpeed = on; fastSince = slowSince = 0;
  document.body.classList.toggle('is-overspeed', on);
  if (on) { stage.setWalking(false); closeTip(); closeSheet(); navigator.vibrate?.([60, 60, 60]); }
  refreshSpawns();
  dispatchEvent(new Event('mitu-move'));
}
const locked = () => overSpeed || inTransit || (!sim && getRide().k === 'car') || simRide?.k === 'car';

function applyMovementState(ts = Date.now()) {
  const nextState = classifyMovement({ speedKmh, lng: me?.[0], lat: me?.[1], ride: sim ? 'walk' : getRide().k });
  const prevTransit = inTransit;
  moveState = nextState;
  const subEl = $('gmTransitSub');
  if (subEl) subEl.textContent = `目前：${nextState.icon} ${nextState.label}`;

  if (nextState.isTransit) {
    inTransit = true;
    setFast(false);
    stage.setWalking(false);
    if (!prevTransit) refreshSpawns();
    if (!prevTransit && getRide().k === 'walk') pop('搭車中', nextState.label, nextState.detail, null);
    return;
  }

  inTransit = false;
  if (rideNow().k === 'car') { setFast(false); return; } // 已經說自己在開車了
  if (nextState.overSpeed) {
    fastSince ||= ts; slowSince = 0;
    if (ts - fastSince >= 4000) { // 連續 4 秒才算，定位跳一下不會誤判
      setFast(true);
      if (speedKmh > 35 && getRide().k === 'bike') { startRide(null); toast('這個速度不像單車，先改回走路'); }
    }
  } else {
    fastSince = 0;
    const bike = rideNow().k === 'bike'; // 單車本來就騎得比 12 快：降到 20 以下 15 秒就恢復
    if (overSpeed && speedKmh < (bike ? 20 : 12)) { slowSince ||= ts; if (ts - slowSince >= (bike ? 15000 : 60000)) { setFast(false); toast(bike ? '慢下來了，繼續騎吧' : '慢下來了，繼續走路探險吧'); } } // 停紅燈不算，慢一分鐘才恢復
    else slowSince = 0;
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
  transitModal.querySelector('#gmTrStatus').innerHTML =
    `<b>移動判讀：</b>${moveState.icon} ${moveState.label}<br>` +
    `<b>動態感測：</b>${ms.active ? `運作中（${ms.label}）` : (ms.supported ? '待授權或尚未晃動' : '此瀏覽器不支援')}<br>` +
    `<b>TDX 即時公車：</b>${cfg.clientId ? '已設定金鑰' : '未設定（公車用車內照片判斷）'}`;
}

function updateSpeed(p, coords, ts) {
  if (sim) return;
  let raw = null; const wait = lastGpsFix ? ts - lastGpsFix.ts : 0;
  if (typeof coords?.speed === 'number' && coords.speed >= 0) {
    raw = coords.speed * 3.6;
  } else if (lastGpsFix) {
    const dt = (ts - lastGpsFix.ts) / 1000;
    const dist = meters(lastGpsFix.p, p);
    if (dt >= 0.8 && dist <= 250) raw = (dist / dt) * 3.6;
  }
  lastGpsFix = { p, ts };
  setTimeout(() => watchRide(p, coords, ts), 0); // 等這次的速度算好
  if (raw === null || !Number.isFinite(raw)) return;
  speedKmh = speedKmh && wait < 4000 ? speedKmh * 0.4 + raw * 0.6 : raw; // 隔很久才有新定位：舊的時速不算數
  if (speedKmh > 12) refreshTdxBuses(nearestCounty(p));
  applyMovementState(ts);
}
/* ---------- 搭捷運、公車（規則在 js/ride.js，畫面在 src/ui/MovePanel.jsx） ---------- */
let net = null, metro = null, simRide = null, rideWalk = 0, seenStop = null;
let bikeSince = 0, bikeTold = 0;
const bus = { m: 0, slow: 0, at: null, t: 0 }; // 這一趟公車（單車也用這個）坐了多遠、從什麼時候開始像在走路、上一次的定位
fetch('data/game/metro.json').then((r) => r.json()).then((d) => { net = metroNet(d); metro = metroWatch(net); dispatchEvent(new Event('mitu-move')); }).catch(() => {}); // 沒抓到就先不判斷捷運
{ const x = getRide(); if ((x.k === 'bus' && Date.now() - (x.last || x.t) > 10 * 60000) || (x.k === 'bike' && Date.now() - (x.last || x.t) > 60 * 60000)) setRide(null); } // 重新打開時，公車超過 10 分鐘、單車超過 1 小時沒在動：當作下車了
const rideNow = () => (sim ? simRide || { k: 'walk' } : getRide()); // 展示模式的搭車只留在這個畫面，不存檔
function startRide(x) {
  if (sim) simRide = x; else setRide(x);
  bus.m = 0; bus.slow = 0; bus.at = null; rideWalk = 0; seenStop = null;
  metro?.reset();
  applyMovementState();
  dispatchEvent(new Event('mitu-move'));
}
function addRide(k, m) {
  if (!(m > 0)) return;
  const kg = rideCo2(k, m);
  save.transitMeters += m; save.transitCo2 += kg;
  addDay(save, k, m);
  bumpDaily('co2', kg);
  if (k === 'bike') save.bikeMeters += m;
  if (k === 'bus' || k === 'bike') { bus.m += m; const x = getRide(); if (x.k === k) setRide({ ...x, last: Date.now() }); }
  persist();
  dispatchEvent(new Event('mitu-move'));
}
const rideText = (k, m) => `${sim ? '展示不計算，' : ''}比開車少 ${Math.round(rideCo2(k, m) * 1000)} 公克碳`;
// 離我最近的捷運站；展示模式固定在西門站
function nearStop() {
  if (!net) return null;
  const i = sim ? net.find('西門') : -1, x = sim ? { i, d: 80 } : me && !firstFix ? net.nearest(me) : null;
  return x && { ...x, name: net.name(x.i), colors: net.colors(x.i), ok: x.d <= STATION_M };
}
function enterMetro() {
  const s = nearStop();
  if (!s?.ok) return { no: s ? `「${s.name}」還有 ${fmtDist(s.d)}，走到車站旁邊再按` : '還沒抓到你的位置' };
  startRide({ k: 'mrt', t: Date.now(), from: s.i });
  playSfx('unlock');
  setTimeout(() => popNow('進站', `從「${s.name}」出發`, '下車出站後，按「捷運」再按「出站」'), 90);
  return {};
}
// 出站：和官方行車時間比對，對得上才算
function exitMetro(at = null, t = Date.now()) {
  const ride = rideNow();
  if (ride.k !== 'mrt' || !net) return { no: '還沒進站' };
  let r;
  if (sim) { const to = net.hop(ride.from, 4), x = net.trip(ride.from, to); r = judge(net, ride.from, to, x.sec + 180); }
  else {
    const s = at ?? nearStop();
    if (!s) return { no: '還沒抓到你的位置' };
    if (!at && !s.ok) return { no: `最近的「${s.name}」還有 ${fmtDist(s.d)}。要在下車的站旁邊按` };
    r = judge(net, ride.from, s.i, (t - ride.t) / 1000, rideWalk);
  }
  if (r.no) return r;
  startRide(null);
  if (!sim) addRide('mrt', r.m);
  setTimeout(() => popNow('搭捷運', `${r.from} → ${r.to}`, `${fmtDist(r.m)}・${r.real} 分鐘，${rideText('mrt', r.m)}`), 90);
  return {};
}
function startCar() { startRide({ k: 'car', t: Date.now() }); setFast(false); refreshSpawns(); setTimeout(() => toast('開車模式：可以看地圖，不會累積獎勵'), 90); }
function backToWalk() { // 改回走路：現在還很快就先不行
  if (!sim && nowKmh() > (rideNow().k === 'bike' ? 25 : 15)) return { no: `現在時速 ${Math.round(nowKmh())} 公里，停下來再改回走路` };
  if (rideNow().k === 'walk') { setFast(false); dispatchEvent(new Event('mitu-move')); return {}; }
  stopRide(); setFast(false); refreshSpawns();
  return {};
}
// 被判成開車，其實是在搭捷運：從剛才最後經過的車站開始算
function rideMetroNow() {
  const last = metro?.last(), s = last && Date.now() - last.t < 40 * 60000 ? last : nearStop();
  if (!s) return { no: '還沒抓到你的位置' };
  const from = s.i, t = s.t || Date.now();
  startRide({ k: 'mrt', t, from }); setFast(false);
  setTimeout(() => popNow('搭捷運中', `從「${net.name(from)}」開始算`, '下車出站後，按「捷運」再按「出站」'), 90);
  return {};
}
function startBus() { startRide({ k: 'bus', t: Date.now() }); setTimeout(() => toast('開始算這一趟公車，下車再按一次'), 90); }
function startBike() { // 時速太快就先不行，免得開車的人選單車繼續玩
  if (!sim && nowKmh() > 25) return { no: `現在時速 ${Math.round(nowKmh())} 公里，太快了。慢下來再選單車` };
  startRide({ k: 'bike', t: Date.now() }); setFast(false); refreshSpawns();
  setTimeout(() => toast('開始算單車，要看手機先停下來'), 90);
  return {};
}
function stopRide() { // 公車下車、單車騎完，或取消這一趟捷運
  const was = rideNow().k, m = sim ? 2000 : bus.m;
  startRide(null);
  setTimeout(() => (was === 'bus' && m > 50 ? popNow('下車了', `搭公車 ${fmtDist(m)}`, rideText('bus', m)) : was === 'bike' && m > 50 ? popNow('騎完了', `騎單車 ${fmtDist(m)}`, rideText('bike', m)) : toast(was === 'mrt' ? '這一趟捷運取消了' : '改成走路')), 90);
}
function watchRide(p, coords, ts) { // 每次真的收到定位
  const ride = getRide();
  if (ride.k === 'bus') {
    if (bus.at) addRide('bus', busLeg(meters(bus.at, p), (ts - bus.t) / 1000, bus.m));
    bus.at = p; bus.t = ts;
    // 走路的速度連續 3 分鐘：應該下車了
    if (speedKmh > 1.5 && speedKmh < 7) { bus.slow ||= ts; if (bus.m > 200 && ts - bus.slow > 180000) stopRide(); } else if (speedKmh >= 7) bus.slow = 0;
    return;
  }
  if (ride.k === 'bike') {
    if (bus.at && !overSpeed) addRide('bike', bikeLeg(meters(bus.at, p), (ts - bus.t) / 1000));
    bus.at = p; bus.t = ts;
    // 走路的速度連續 3 分鐘：應該還車了
    if (speedKmh > 1.5 && speedKmh < 7) { bus.slow ||= ts; if (bus.m > 200 && ts - bus.slow > 180000) stopRide(); } else if (speedKmh >= 7) bus.slow = 0;
    return;
  }
  // 走路模式卻一直是單車的速度：提醒改一下，不自己改（可能是慢慢開的車或在跑步）
  if (ride.k === 'walk' && speedKmh > 12 && speedKmh <= 25 && !['walking', 'running'].includes(getMotionState().kind)) {
    bikeSince ||= ts;
    if (ts - bikeSince > 20000 && ts - bikeTold > 15 * 60000) { bikeTold = ts; toast('在騎單車嗎？按「走路」換成「單車」，減碳會分開記'); }
  } else if (speedKmh < 8) bikeSince = 0;
  if (ride.k === 'car') { // 停好車、走了兩分鐘：自動改回走路
    if (speedKmh > 1.5 && speedKmh < 7) { bus.slow ||= ts; if (ts - bus.slow > 120000) backToWalk(); } else if (speedKmh >= 7) bus.slow = 0;
    return;
  }
  if (ride.k === 'mrt') { // 忘了按出站：已經從別的站走出去一段路了，就用那一站算
    const x = net?.nearest(p);
    if (!x) return;
    if (x.i !== ride.from && x.d <= STATION_M) seenStop = { i: x.i, t: seenStop?.i === x.i ? seenStop.t : ts, ok: true };
    else if (seenStop && x.d > STATION_M && speedKmh > 1 && speedKmh < 7) { const at = seenStop; seenStop = null; if (exitMetro(at, at.t).no) stopRide(); }
    return;
  }
  const r = metro?.fix(p, ts, speedKmh, coords?.accuracy || 0);
  if (!r) return;
  addRide('mrt', r.m);
  pop('搭捷運', `${r.from} → ${r.to}`, `${fmtDist(r.m)}，${rideText('mrt', r.m)}`, null);
}
window.mituMove = { get: () => rideNow().k, near: nearStop, enter: enterMetro, exit: () => exitMetro(), bus: startBus, bike: startBike, car: startCar, walk: backToWalk, metroNow: rideMetroNow, stop: stopRide, fast: () => overSpeed, kmh: () => Math.round(nowKmh()), locked: checkSpeedLock, sim: () => sim,
  ride: () => { const r = rideNow(); return r.k === 'walk' ? null : { k: r.k, mins: Math.floor((Date.now() - r.t) / 60000), m: bus.m, from: r.k === 'mrt' && net ? net.name(r.from) : '', colors: r.k === 'mrt' && net ? net.colors(r.from) : [] }; },
  today: () => dayStats(save), carKg: CAR_KG_PER_KM, rides: RIDES,
  gps: () => (sim ? { ok: true, text: '展示模式' } : me && !firstFix ? { ok: true, text: '有' } : { ok: false, text: '還沒抓到' }) };
dispatchEvent(new Event('mitu-move'));
function checkSpeedLock() {
  if (rideNow().k === 'car') { toast('開車模式只能看地圖，停好車、改回走路再玩'); return true; }
  if (!overSpeed) return false;
  toast(`車速過快（${Math.round(speedKmh)} km/h，限 ${SPEED_LIMIT_KMH} km/h 以下），請停妥後再操作`);
  return true;
}
let overview = null; // 正在看整條路線：記住原本的視角
const tellOverview = (v) => { overview = v; dispatchEvent(new CustomEvent('mitu-overview', { detail: !!v })); };
function setFollow(v) {
  if (v && overview) tellOverview(null);
  if (v && !following && me) { cam.centering = meters(map.getCenter().toArray(), me) < 1500; camRun(); }
  if (!v) { cam.aim = cam.settle = null; cam.bv = 0; }
  following = v;
  $('gmLocate').classList.toggle('is-follow', v);
}
// 視角：單指左右拖轉方向、兩指上下調仰角、兩指開合縮放（js/look.js）；右側按鈕可換成拖動地圖
const look = addLook(map, {
  onChange: (on) => {
    const b = $('gmLook');
    b.classList.toggle('is-pan', !on);
    b.setAttribute('aria-pressed', String(!on));
    b.setAttribute('aria-label', on ? '改成拖動地圖' : '改成環視');
    $('gmLookText').textContent = on ? '環視' : '移動';
  },
});
look.set(true);
$('gmLook').addEventListener('click', () => {
  look.set(!look.isOn());
  toast(look.isOn() ? '環視：單指轉方向，兩指上下調高低' : '移動地圖：單指拖動，兩指上下調高低', 2600);
});
map.on('dragstart', () => { setFollow(false); stage.setMapMoving(true); });
map.on('zoomstart', (e) => { if (e.originalEvent) stage.setMapMoving(true); });
map.on('moveend', () => stage.setMapMoving(false));
// 主頁切到任務／好友／個人（src/main.jsx）：地圖和 3D 小人停下來，並先把進度存好讓那一頁讀到最新數字
function onTabChange() {
  const away = document.body.matches('.tab-away, .page-open, .role-cover'); // page-open：獅仔、兌換所、背包、圖鑑蓋住地圖時
  stage.setPaused(away);
  if (away && saveTimer) saveNow();
}
addEventListener('mitu-tab-change', onTabChange);
onTabChange();
$('gmLocate').addEventListener('click', () => {
  if (!me) { startGps(); return; }
  if (sim && !trip?.view()?.demo && navigator.geolocation) navigator.geolocation.getCurrentPosition((p) => { if (inTaiwan([p.coords.longitude, p.coords.latitude])) { saveNow(); location.reload(); } }, () => toast('現在是展示模式。到手機設定打開定位，就能真的玩', 4200), { timeout: 8000 });
  setFollow(true);
  look.set(true);
  cam.free = false; cam.aim = aimOf() ?? cam.face; // 回到小人背後，往前看
  cam.settle = look.home(true); cam.centering = true;
  camRun();
});

/* ---------- 鏡頭跟在小人背後往前看 ----------
  有路線：照路線前方 22 公尺的方向（轉彎前就先慢慢轉，也不受定位飄移影響）；沒有路線、或走的方向和路線差很多：照實際走的方向。
  玩家自己轉過畫面就先聽玩家的，再走 5 公尺才慢慢轉回背後。 */
const cam = { shift: 0, want: 0, aim: null, bv: 0, pv: 0, zv: 0, settle: null, centering: false, at: 0, moved: 0, raf: 0, free: false, freeAt: 0, from: null, last: null, dir: null, dirAt: 0, face: 0 };
const turnBy = (from, to) => ((((to - from) % 360) + 540) % 360) - 180;
// 有慣性的靠近：慢慢開始、慢慢停
function damp(x, to, v, T, dt) { const w = 2 / T, e = Math.exp(-w * dt), d = x - to, n = (v + w * d) * dt; return [to + (d + n) * e, (v - w * n) * e]; }
function pathAhead(path, far = 22) {
  const kx = 111320 * Math.cos((me[1] * Math.PI) / 180), ky = 111320;
  let best = null, bd = 45;
  for (let i = 1; i < path.length; i++) {
    const ax = (path[i - 1][0] - me[0]) * kx, ay = (path[i - 1][1] - me[1]) * ky, dx = (path[i][0] - path[i - 1][0]) * kx, dy = (path[i][1] - path[i - 1][1]) * ky, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, d = Math.hypot(ax + dx * t, ay + dy * t);
    if (d < bd) { bd = d; best = [i, t]; }
  }
  if (!best) return null;
  let [i, t] = best, at = lerp(path[i - 1], path[i], t), left = far;
  for (; i < path.length; i++) { const d = meters(at, path[i]); if (d >= left) { at = lerp(at, path[i], left / d); break; } left -= d; at = path[i]; }
  return meters(me, at) > 4 ? bearingOf(me, at) : null;
}
function aimOf() {
  const path = nav?.route ? nav.route.coords : tripLeg, road = me && path.length > 1 ? pathAhead(path) : null, walk = performance.now() - cam.dirAt < 9000 ? cam.dir : null;
  return road !== null && (walk === null || Math.abs(turnBy(road, walk)) < 75) ? road : walk ?? road;
}
function camPose(now) {
  const dt = matchMedia('(prefers-reduced-motion: reduce)').matches ? 9 : Math.min(0.05, Math.max(0, (now - cam.at) / 1000)), o = {};
  cam.at = now;
  if (cam.aim !== null) {
    const b = map.getBearing(), d = turnBy(b, cam.aim);
    [o.bearing, cam.bv] = damp(b, b + d, cam.bv, 0.6, dt);
    if (Math.abs(d) < 0.25 && Math.abs(cam.bv) < 1.5) { o.bearing = cam.aim; cam.aim = null; cam.bv = 0; }
  }
  if (cam.settle) {
    const p = map.getPitch(), z = map.getZoom(), s = cam.settle;
    [o.pitch, cam.pv] = damp(p, s.pitch, cam.pv, 0.55, dt); [o.zoom, cam.zv] = damp(z, s.zoom, cam.zv, 0.55, dt);
    if (Math.abs(p - s.pitch) < 0.1 && Math.abs(z - s.zoom) < 0.005) { o.pitch = s.pitch; o.zoom = s.zoom; cam.settle = null; cam.pv = cam.zv = 0; }
    o.padding = look.pad(o.pitch);
  }
  if (cam.want !== cam.shift) { // 有卡片跳出來或收起來：小人慢慢移到看得到的範圍中間
    cam.shift += (cam.want - cam.shift) * (1 - Math.exp(-dt / 0.13)); if (Math.abs(cam.want - cam.shift) < 0.6) cam.shift = cam.want;
    look.shift(cam.shift); o.padding = look.pad(o.pitch ?? map.getPitch());
  }
  if (following && me) {
    o.center = me;
    if (cam.centering) { const c = map.getCenter().toArray(); if (meters(c, me) < 0.4) cam.centering = false; else o.center = lerp(c, me, 1 - Math.exp(-dt / 0.2)); }
  }
  return o;
}
function camRun() { // 站著不動時也要把鏡頭轉完
  if (cam.raf) return;
  const step = (now) => {
    cam.raf = 0;
    if (cam.aim === null && !cam.settle && !cam.centering && cam.want === cam.shift) return;
    if (now - cam.moved > 40) map.jumpTo(camPose(now)); // 正在走：moveTo 每一格都會順便轉
    cam.raf = requestAnimationFrame(step);
  };
  cam.raf = requestAnimationFrame(step);
}
/* 卡片擋到小人時，把小人帶回看得到的範圍中間：地點卡片、導航、交通、AI 對話框…；都收起來就回到原本的位置 */
const CARDS = '.gm-sheet.is-show, #gmNav:not([hidden]), .mv-box', TOPS = '.gm-home-top > [data-status], .gm-top .gm-bar';
let cardsWere = '';
function keepSeen() {
  if (document.hidden || document.body.matches('.tab-away, .page-open, .role-cover, .lobby-open') || (!following && map.isMoving())) return;
  const H = map.getCanvas().clientHeight, seen = (el) => { const r = el.getBoundingClientRect(); return r.height && getComputedStyle(el).visibility !== 'hidden' ? r : null; };
  const cards = [...document.querySelectorAll(CARDS)].map(seen).filter((r) => r && r.top > 60 && r.top < H), navOn = document.body.classList.contains('nav-open'), side = navOn && document.querySelector('.gm-home .gm-side'), sr = side && seen(side);
  const top = Math.max(0, ...[...document.querySelectorAll(TOPS)].map(seen).filter((r) => r && r.bottom < H * 0.4).map((r) => r.bottom)), low = Math.min(H, ...cards.map((r) => r.top), ...(cards.length && sr ? [sr.top] : []));
  let want = 0;
  if (cards.length && low - top > 95) {
    const was = cam.shift; look.shift(0); const p = look.pad(map.getPitch()); look.shift(was); // 沒有卡片時小人的腳會在哪
    want = Math.round(Math.min((top + low) / 2 + 36, low - 14) - (H + p.top - p.bottom) / 2);
    if (Math.abs(want - cam.want) < 5) want = cam.want; // 差一點點就不要動來動去
  }
  const key = cards.length ? `${cards.length}|${navOn}` : '';
  if (key && key !== cardsWere && !following && !ai && me && !overview) { // 地圖拖走了，小人剛好被卡片蓋住：帶回來
    const h = map.project(me); if (h.x > 0 && h.x < innerWidth && h.y > low - 10 && h.y < H + 40) setFollow(true);
  }
  cardsWere = key;
  if (want !== cam.want) { cam.want = want; camRun(); }
}
setInterval(keepSeen, 200);
function camFollow() { // 小人每動一下
  const now = document.timeline.currentTime ?? performance.now();
  if (cam.last && meters(cam.last, me) > 6) { cam.from = me; cam.dir = null; } // 一下子跳過去的（剛抓到定位、剛搭完車）不是走路，不能當成方向
  cam.last = me;
  if (!cam.from) cam.from = me;
  else if (meters(cam.from, me) >= 5) {
    cam.dir = bearingOf(cam.from, me); cam.dirAt = performance.now(); cam.from = me;
    if (cam.free && performance.now() - cam.freeAt > 3500) cam.free = false;
  }
  if (!following) return;
  if (!cam.free && !wiping && look.isOn()) {
    const a = aimOf();
    if (a !== null && (cam.aim !== null || Math.abs(turnBy(map.getBearing(), a)) > 5)) { cam.aim = a; camRun(); }
  }
  cam.moved = now;
  map.jumpTo(camPose(now));
}
{ // 手指真的在轉畫面才算（點店家不算）
  const box = map.getCanvasContainer(); let down = null;
  box.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  addEventListener('pointerup', () => { down = null; });
  addEventListener('pointercancel', () => { down = null; });
  addEventListener('pointermove', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7) return;
    cam.free = true; cam.freeAt = performance.now(); cam.from = me; cam.aim = cam.settle = null; cam.bv = 0;
  });
}

// 小人移動（每次位置更新都從這裡進來）
let lastMoveAt = 0, seenCounty = '';
let stepFrom = null; // 上一次算進距離的位置（畫面很順時每格只移動幾公分，要累積起來才算）
let savedAt = null;
function moveTo(next) {
  me = next;
  meMarker.setLngLat(next);
  if (!meMarker._map) meMarker.addTo(map);
  camFollow();
  if (!sim && !firstFix && (!savedAt || meters(savedAt, next) > 30)) { savedAt = next; try { localStorage.setItem('mitu-at', JSON.stringify(next)); } catch (e) {} } // 活動頁的地標任務總覽：由近到遠
  if (inTransit) {
    stepFrom = next;
    stage.setWalking(false);
    trip?.moved(0);
    return;
  }
  if (overSpeed || fastSince || rideNow().k === 'car') { stepFrom = next; stage.setWalking(false); trip?.moved(0); return; } // 超過 25 km/h 時暫停計步、迷霧、腳印與收集
  markVisited(next); // 迷霧：走過的地方點亮
  const curCounty = nearestCounty(next);
  if (!sim && !firstFix && curCounty !== seenCounty) { seenCounty = curCounty; try { localStorage.setItem('mitu-county', curCounty); } catch (e) {} } // 活動頁：你所在的地區
  if (!sim && !firstFix && curCounty && !save.litCounties[curCounty]) {
    save.litCounties[curCounty] = 1;
    addNews(save, 'county', COUNTY_NAMES[curCounty] || '');
    persist();
    tellCounty(curCounty);
  }
  const prev = stepFrom;
  if (!prev) { stepFrom = next; trip?.moved(0); return; }
  const d = meters(prev, next);
  if (d < 0.3) return;
  stepFrom = next;
  if (d > 200) return; // GPS 亂跳就不算
  lastMoveAt = performance.now();
  stage.setHeading(cam.face = bearingOf(prev, next));
  stage.setWalking(true);
  clearTimeout(walkingTimer);
  walkingTimer = setTimeout(() => stage.setWalking(false), sim ? 250 : 1600);
  const before = Math.floor(save.meters / 100), bike = rideNow().k === 'bike'; // 騎單車：照樣點亮迷霧、撿東西，但不算走路和步數（里程在 watchRide 算）
  if (bike) { if (!sim) addRoute(next); } else {
  save.meters += d; rideWalk += d;
  if (!sim) { addWalk(save, d); addDay(save, 'm', d, curCounty); addRoute(next); } // 排行、活動、今天的路線只算真的走的，示範模式不算
  daily().meters += d;
  bumpDaily('co2', co2Of(d));
  if (Math.floor(save.meters / 100) !== before) { renderStats(); bumpDaily('meters', 0); } // 每走 100 公尺加分
  addFootprints(prev, next, d);
  }
  checkPickups();
  if (!nav && tripLeg.length > 1 && (!legAt || meters(legAt, me) > 6)) drawLeg();
  if (nav) updateNav();
  if (!sim) trip?.moved(d); else trip?.moved(0);
  persist();
}

// GPS：兩次定位之間用動畫補起來，看起來像在走路
let glide = null;
let fixAt = 0;
function glideTo(target) {
  const wait = performance.now() - fixAt; fixAt = performance.now();
  if (!me) { moveTo(target); return; }
  const from = me, start = performance.now(), dur = Math.min(1600, Math.max(400, wait * 1.08)); // 剛好走到下一次定位進來，才不會走一下停一下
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
    const ts = pos.timestamp || Date.now(), was = lastGpsFix, far = was ? meters(was.p, p) : 0;
    updateSpeed(p, pos.coords, ts);
    if (firstFix) { firstFix = false; me = null; stepFrom = null; moveTo(p); map.jumpTo({ center: p }); veil?.move(p); roadCache = null; refreshSpawns(); redrawTrip(); refreshYouBikeLayer(); return; }
    if (far > 150 && far / Math.max(1, (ts - was.ts) / 1000) > 2.5) { glide = null; stepFrom = null; moveTo(p); roadCache = null; refreshSpawns(); return; } // 一下子跳很遠、又比走路快：剛搭完車，不能算成走路
    glideTo(p);
  }, (err) => {
    $('gmLocate').classList.add('is-off');
    if (err.code === 1) { if (firstFix) enterSim('沒有定位權限'); firstFix = false; } // 只有沒給權限才是展示模式
    else if (firstFix) toast('還在找你的位置，到空曠一點的地方會比較快', 4200);
  }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 });
}
function enterSim(reason) {
  sim = true;
  setRide(null); simRide = null; dispatchEvent(new Event('mitu-move')); // 展示模式一律從走路開始，之前留下的公車、捷運紀錄清掉，按鈕也要跟著變
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  if (!me) moveTo(DEFAULT_CENTER);
  simAtQuest();
  toast(partyNow().length ? `${reason ? reason + '，' : ''}先用展示模式玩` : `${reason ? reason + '，' : ''}先用展示模式：點地圖任一處，小人會走過去。打開定位就能真的玩`, 5200);
  refreshSpawns();
}
// 房主沒有開定位（js/trip-play.js 的 demo）：全隊都換成展示模式，站到同一個地方一起走。這一趟都不計分、不用真的定位
function joinDemo(p, first) {
  const was = sim, jump = !was || !me || meters(me, p) > 60;
  if (!was) {
    sim = true; firstFix = false; simRide = null; setRide(null); dispatchEvent(new Event('mitu-move'));
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    $('gmLocate').classList.remove('is-off');
  }
  if (first) toast('房主沒有開定位，現在是展示模式：大家都到房主這裡，一起走', 5200);
  if (!jump) { glideTo(p); return; }
  endNav(); glide = null; me = null; stepFrom = null; setFollow(true); moveTo(p); map.jumpTo({ center: p }); veil?.move(p); roadCache = null; refreshSpawns(); redrawTrip();
  setTimeout(() => { if (trip?.roles?.()?.includes('nav')) trip.go(); }, 700); // 引路師：從新的位置重新導航
}
// 玩家後來打開或關掉定位權限：直接換成真的玩或展示模式
navigator.permissions?.query({ name: 'geolocation' }).then((p) => { p.onchange = () => { if (p.state === 'granted' && sim && !trip?.view()?.demo) { saveNow(); location.reload(); } else if (p.state === 'denied' && !sim) enterSim('定位關掉了'); }; }).catch(() => {});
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
  for (let i = 0; i < 3; i++) { // 第 3 個是藏起來的，地圖上看不到，派獅仔才聞得到
    const raw = [(cx + r()) * CELL, (cy + r()) * CELL];
    const pos = snapToRoad(raw);
    const roll = r(), pick = Math.floor(r() * OLD_ITEMS.length);
    if (pos === null) return null; // 圖磚還沒載入，等等再試
    if (!pos) continue;
    const t = roll < 0.45 || (i === 2 && roll >= 0.65) ? 'item' : roll < 0.65 ? 'clue' : 'buddy'; // 藏起來的那個不會是獅仔
    list.push({ id: `${today()}|${key}|${i}`, t, pos, pick, hidden: i === 2 });
  }
  // 獅仔的點心：大約每三格有兩格會有一份，走過去就撿得到
  const has = r() < 0.65, kind = r(), snack = has ? snapToRoad([(cx + r()) * CELL, (cy + r()) * CELL]) : false;
  if (snack === null) return null;
  if (snack) list.push({ id: `${today()}|${key}|s`, t: kind < 0.62 ? 'cake' : kind < 0.9 ? 'sausage' : 'kueh', pos: snack, pick: 0, hidden: false });
  if (list.length) spawnCache.set(key, list); // 一個都放不下：可能是道路還沒載好，下次再試
  return list;
}
// 菸蒂（每格 2 根）、保特瓶（每格 1 個）：每 90 秒換一批位置，同一時間大家看到的一樣
const TRASH_MS = 90e3, trashNow = () => Math.floor(Date.now() / TRASH_MS);
let trashAt = trashNow();
function trashSpawns(cx, cy) {
  const key = `t|${cx},${cy}`;
  if (spawnCache.has(key)) return spawnCache.get(key);
  const id = `${today()}|t${trashAt}|${cx},${cy}`, r = rng(id), list = [];
  for (let i = 0; i < 3; i++) {
    const pos = snapToRoad([(cx + r()) * CELL, (cy + r()) * CELL]);
    if (pos === null) return null;
    if (pos && meters(me, pos) > PICK_AUTO_M + 8) list.push({ id: `${id}|${i}`, t: i < 2 ? 'butt' : 'bottle', pos, pick: 0, hidden: false }); // 不會直接掉在腳邊：站著不動撿不到，要走過去
  }
  spawnCache.set(key, list);
  return list;
}
const trashTimer = setInterval(() => {
  if (!me || trashNow() === trashAt) return;
  trashAt = trashNow();
  const near = []; // 快走到的先留著，才不會在眼前消失
  for (const [key, list] of spawnCache) if (key.startsWith('t|') || key === 'keep') { near.push(...list.filter((s) => !save.taken[s.id] && meters(me, s.pos) < PICK_TAP_M)); spawnCache.delete(key); }
  spawnCache.set('keep', near);
  const kept = new Set(near.map((s) => s.id)), pre = `${today()}|t`;
  for (const k of Object.keys(save.taken)) if (k.startsWith(pre) && !k.startsWith(`${pre}${trashAt}|`) && !kept.has(k)) delete save.taken[k]; // 舊的那一批不用再記
  refreshSpawns();
}, 3000);
const visibleSpawn = (s) => !save.taken[s.id] && !s.hidden;
let spawnsShown = null, spawnTry = 0, spawnTimer = 0;
function refreshSpawns() {
  if (!me || !map.getSource('spawns')) return;
  const cx = Math.floor(me[0] / CELL), cy = Math.floor(me[1] / CELL);
  let out = []; const idle = locked() || plainMap(); let loaded = false; // 開車、搭車時路邊的東西都不出現
  const lists = idle ? [] : [spawnCache.get('keep'), spawnCache.get('compass_bonus')];
  if (!idle) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { // 只放身邊的，走過去才會出現，地圖才不會滿滿都是
    const list = cellSpawns(cx + dx, cy + dy);
    if (list?.length) loaded = true;
    lists.push(list, trashSpawns(cx + dx, cy + dy));
  }
  for (const list of lists) {
    if (list) for (const s of list) { const d = visibleSpawn(s) ? meters(me, s.pos) : Infinity; if (d < SEE_MAX_M) if (d < 40 || !focusPath || nearPath(s.pos, 45)) out.push({ s, d }); }
  }
  out = out.sort((a, b) => a.d - b.d).filter((x, i) => x.d < SEE_M || i < SEE_MIN).map((x) => x.s);
  if (!idle && !loaded && spawnTry < 12) { spawnTry++; clearTimeout(spawnTimer); spawnTimer = setTimeout(() => { roadCache = null; refreshSpawns(); }, 1200); } else if (loaded) spawnTry = 0; // 剛到一個新地方，道路可能還在下載
  // 內容沒變就不要重放：setData 會讓地圖重畫，畫完又觸發 idle 回到這裡，地圖就永遠停不下來
  const key = out.map((s) => s.id).join();
  if (key === spawnsShown) return;
  spawnsShown = key;
  spawnPoints = out.map((s) => ({ geometry: { coordinates: s.pos }, properties: { id: `sp|${s.id}`, k: 'spawn', t: s.t } }));
  mixModels();
  map.getSource('spawns').setData({ type: 'FeatureCollection', features: out.map((s) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: s.pos }, properties: { id: s.id, t: s.t, pick: s.pick } })) });
}
let lastSpawnAt = null;
function checkPickups() {
  if (!lastSpawnAt || meters(lastSpawnAt, me) > 4) { lastSpawnAt = me; refreshSpawns(); }
  if (plainMap()) return; // 三個角色一起解任務時，路邊的東西先不出現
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
  tellQuestNearby();
  if (sheetFeature && $('gmSheet').classList.contains('is-show')) renderSteps();
}
const found = (o) => finds.add({ tag: '你撿到了', to: '[aria-controls="gmGroupBag"]', ...o });
// 路上遇見獅仔：老朋友送一份點心；沒收集過的會跟著玩家，到下一個地方聽完故事就想起自己的家
function meetRoadLion(at) {
  const st = roadLion(at), have = save.buddyList.includes(st.id), name = st.name.split('・').pop();
  const card = { lion: true, name, img: buddyThumb(st.id) || iconUrl('sp-buddy'), rar: rarityOf(st.id), rarName: rarityName(st.id), to: '[aria-controls="gmGroupLion"]' };
  if (have) {
    const snack = Math.random() < 0.7 ? 'cake' : 'sausage';
    finds.add({ ...card, tag: '老朋友來找你了', sub: `牠送你${giveSnack(snack)}`, ms: 3600 });
    return;
  }
  save.strays = [...(save.strays || []), st.id].slice(-5);
  let to = null, bd = Infinity;
  for (const f of allPoints) {
    const p = f.properties;
    if (!isPlace(p) || save.quiz[p.id] || save.stamps[p.id]) continue;
    const d = meters(me, f.geometry.coordinates);
    if (d < bd) { bd = d; to = f; }
  }
  const go = to && !nav && !focusPath; // 正在導航或解任務時不打斷
  finds.add({ ...card, tag: '你遇見了迷路的獅仔', ms: go ? 7000 : 4600,
    sub: to ? `牠跟著你了！到「${to.properties.n}」（${dirOf(me, to.geometry.coordinates)}方 ${fmtDist(bd)}）聽故事、答對題，牠就會想起自己的家` : '牠跟著你了！到下一個地方聽故事、答對題，牠就會想起自己的家',
    btn: go ? '帶牠去聽故事' : '', onBtn: () => navigateTo(to.geometry.coordinates, to.properties.n, to) });
}
function collect(s) {
  if (save.taken[s.id]) return;
  save.taken[s.id] = 1;
  if (s.t === 'butt') {
    save.butts = (save.butts || 0) + 1;
    save.buttsTotal = (save.buttsTotal || 0) + 1;
    bumpDaily('trash');
    addDay(save, 'b', 1, realCounty());
    playSfx('butt');
    found({ key: 'butt', name: '菸蒂', sub: `現在有 ${save.butts} 根，可以換 ${save.butts * BUTT_COINS} 金幣`, img: 'icons/game/butt.png' });
  } else if (s.t === 'bottle') {
    save.bottles = (save.bottles || 0) + 1;
    save.bottlesTotal = (save.bottlesTotal || 0) + 1;
    bumpDaily('trash');
    addDay(save, 'p', 1, realCounty());
    playSfx('butt');
    const next = LOFTS[loftLv(save)];
    found({ key: 'bottle', name: '保特瓶', img: 'icons/game/bottle.png', sub: !next ? '街道更乾淨了' : save.bottles >= next.need ? '夠了！去獅仔的家升級賽鴿場' : `再 ${next.need - save.bottles} 個，賽鴿場就能升級` });
  } else if (foodOf(s.t)) {
    const food = foodOf(s.t);
    giveSnack(s.t);
    playSfx('redeem');
    found({ key: s.t, name: food.name, sub: `餵獅仔吃飽 +${food.pt}，現在有 ${save.snacks[s.t]} 份`, img: food.img });
  } else if (s.t === 'item') {
    const name = OLD_ITEMS[s.pick % OLD_ITEMS.length];
    save.items[name] = (save.items[name] || 0) + 1;
    bumpDaily('items');
    giveSnack('cake');
    let extraNote = save.items[name] > 1 ? `已經有 ${save.items[name]} 個了（可在背包鑑定）` : '新的收藏！';
    if (Math.random() < 0.45) {
      const dropPool = ['radar_charge', 'xp_boost', 'lucky_compass', 'clue_lens'];
      const dropId = dropPool[Math.floor(Math.random() * dropPool.length)];
      save.backpack[dropId] = (save.backpack[dropId] || 0) + 1;
      const dropMeta = BACKPACK_ITEMS.find((x) => x.id === dropId);
      extraNote += `・額外掉落背包道具「${dropMeta?.name || dropId}」`;
    }
    extraNote += '・雞蛋糕 ×1';
    if (isXpBoostActive() || save.equipped?.charm === 'bag') awardExploreBonus(POINTS.item, 15);
    playSfx('redeem');
    found({ name, sub: extraNote, img: OLD_ITEM_ICONS[name] || iconUrl('sp-item'), ms: 3000 });
  } else if (s.t === 'clue') {
    save.clues++;
    bumpDaily('clues');
    const left = CLUES_PER_PUZZLE - (save.clues % CLUES_PER_PUZZLE);
    if (left === CLUES_PER_PUZZLE) save.puzzles++;
    playSfx('redeem');
    found({ name: '謎題線索卡', sub: left === CLUES_PER_PUZZLE ? `集滿 ${CLUES_PER_PUZZLE} 張，解開第 ${save.puzzles} 道謎題！` : `第 ${save.clues} 張，再 ${left} 張就能解開一道謎題`, img: iconUrl('sp-clue') });
  } else meetRoadLion(s.pos);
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
  else toast(`太遠了，還差 ${fmtDist(d - PICK_TAP_M)}才撿得到`, 7000, { label: '帶我去', go: () => navigateTo(s.pos, { butt: '菸蒂', bottle: '保特瓶', clue: '線索卷軸', lion: '獅仔' }[s.t] || '寶物') });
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
async function navigateTo(dest, name, place = null) { // place：從地點卡片來的，走到了就打開它
  if (!me) { toast('還沒找到你的位置'); return; }
  stopWalk();
  $('gmNav').hidden = false;
  document.body.classList.add('nav-open');
  $('gmNavTo').textContent = name;
  drawNav({ dist: '找路中…', step: '正在找好走的路' });
  try {
    const route = await fetchRoute(me, dest);
    nav = { dest, name, place, route, idx: 0, rerouteAt: performance.now() };
    map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: route.coords }, properties: {} });
    setFollow(true);
    drawLeg(); focusNow();
    aiNav(route.total);
    updateNav();
    whenWiped(() => { if (nav?.route === route) faceTo(route.coords.find((c) => meters(me, c) > 25) || dest); }); // 按「帶我去」：面向要走的那條路
    if (sim && !trip?.following?.()) simWalk(route.coords);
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
    const { name, place } = nav, todo = place && isPlace(place.properties) && !save.quiz[place.properties.id];
    endNav();
    bumpDaily('safenav'); // 每日任務「導航走到 1 個地點」
    pop('抵達', name, todo ? '到了！拍一張照，開始解謎' : '到了！看看附近有什麼', null);
    if (todo) setTimeout(() => { if (!nav && !document.querySelector('.gm-sheet.is-show') && !document.body.matches('.tab-away, .page-open, .role-cover')) openSheet(place); }, 1500);
    checkPickups();
    return;
  }
  // 走偏 35 公尺以上就重新規劃（15 秒最多一次）
  if (!sim && bd > 35 && performance.now() - nav.rerouteAt > 15000) {
    nav.rerouteAt = performance.now();
    try { const nr = await fetchRoute(me, nav.dest); if (nav) { nav.route = nr; nav.idx = 0; focusNow(); map.getSource('route').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: nr.coords }, properties: {} }); } } catch (e) {}
    return;
  }
  const next = r.steps.find((s) => s.at > bi) || r.steps[r.steps.length - 1];
  const toNext = r.cum[next.at] - r.cum[bi];
  const ni = r.steps.indexOf(next), then = r.steps[ni + 1], close = toNext <= 25, arrive = next.arrow === 'arrive', short = (t) => t.split('進入')[0].replace(/，.*/, '');
  drawNav({
    arrow: next.arrow, dist: close && arrive ? '快到了' : toNext <= 12 ? '就是現在' : fmtDist(toNext), step: arrive ? '目的地就在前面' : next.text.replace(/(左轉|右轉|直走|靠左|靠右|迴轉)進入/, '$1，走'),
    now: close, done: Math.max(0, Math.min(100, (1 - left / Math.max(1, nav.whole ||= r.total)) * 100)),
    left: `${fmtDist(left)}・走路 ${Math.max(1, Math.round(left / 75))} 分鐘`, then: then && !arrive ? { arrow: then.arrow, text: then.arrow === 'arrive' ? '就到了' : short(then.text) } : null,
  });
  if (close && nav.told !== next.at) { nav.told = next.at; navigator.vibrate?.(arrive ? [40, 60, 40] : 60); } // 快轉彎時震一下，不用一直盯著看
}
const navIcon = (a) => `<svg viewBox="0 0 24 24">${ARROWS[a] || ARROWS.straight}</svg>`;
function drawNav({ arrow = 'straight', dist = '', step = '', left = '', then = null, now = false, done = 0 }) {
  $('gmNavArrow').innerHTML = navIcon(arrow);
  $('gmNavDist').textContent = dist; $('gmNavStep').textContent = step; $('gmNavLeft').textContent = left;
  $('gmNavBar').style.width = `${done}%`;
  $('gmNavThen').hidden = !then;
  if (then) { $('gmNavThen').innerHTML = `接著${navIcon(then.arrow)}<b></b>`; $('gmNavThen').lastChild.textContent = then.text; }
  $('gmNav').classList.toggle('is-now', now);
  document.body.style.setProperty('--nav-h', `${$('gmNav').offsetHeight}px`); // 右下角的按鈕排在它上面
}

// 導航卡片最下面一行的 AI 提示（js/ai-nav.js）：平常只露一行，點了展開全部
async function aiNav(m) {
  const box = $('gmNavAi'), show = (t) => { $('gmNavAiLine').textContent = t.line; $('gmNavAiSky').textContent = t.sky; };
  if (!box) return;
  const mine = nav, w = getWeather(me);
  aiWash(box, false).catch(() => {}); box.querySelector('.ai-wash').hidden = true;
  box.setAttribute('aria-expanded', 'false'); box.hidden = false; show({ line: '幫你算這段路…', sky: '' });
  const [sky] = await Promise.all([Promise.race([w, new Promise((r) => setTimeout(() => r(null), 2500))]), aiThink(box, 1000)]);
  if (!nav || nav !== mine) return;
  show(navTip(m, sky)); updateNav(); aiWash(box, true, { from: box.querySelector('.nav-ai-tag') });
  if (!sky) { const late = await w; if (late && nav === mine) show(navTip(m, late)); } // 天氣比較慢才查到
}
$('gmNavAi')?.addEventListener('click', (e) => { const b = e.currentTarget, on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(on)); document.body.style.setProperty('--nav-h', `${$('gmNav').offsetHeight}px`); });
function endNav() {
  nav = null; if ($('gmNavAi')) $('gmNavAi').hidden = true;
  stopWalk();
  $('gmNav').hidden = true;
  document.body.classList.remove('nav-open');
  map.getSource('route')?.setData(emptyFC());
  drawLeg(); focusNow();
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

/* ========== 遊戲按鍵：派獅仔、集合、背包、圖鑑（主頁在右側，game.html 在下方） ========== */
// 獅仔等級越高聞得越遠：200 公尺起，最高等級那隻每升一級多 10 公尺
const sendRange = () => 200 + (Math.max(1, ...save.buddyList.map((id) => petLv(save.pets[id]))) - 1) * 10;
const cooling = {}, coolTimers = {};
function clearCool(id) {
  clearInterval(coolTimers[id]);
  delete coolTimers[id];
  delete cooling[id];
  if (id === 'gmSend' && save.sendFrom) { save.sendFrom = null; persist(); }
  const btn = $(id);
  btn?.classList.remove('is-cool');
  btn?.querySelector('.gm-cd')?.style.removeProperty('--p');
}
// 派一次獅仔，要離開那個地方 50 公尺才能再派：站在原地不能一直收（算直線距離，不算里程，定位飄來飄去才不會也算走路）
const SEND_WALK_M = 50;
function sendWalkLeft() {
  if (!save.sendFrom) return 0;
  if (!me || (!sim && firstFix)) return SEND_WALK_M; // 還沒抓到定位，不知道走了多遠
  const left = SEND_WALK_M - meters(save.sendFrom, me);
  if (left <= 0) { save.sendFrom = null; persist(); return 0; } // 走到過就算，走回來也可以派
  return left;
}
function startCool(id, sec, from = null) {
  clearCool(id);
  if (from) { save.sendFrom = from; persist(); }
  const btn = $(id), cd = btn?.querySelector('.gm-cd');
  if (!btn) return;
  const end = Date.now() + sec * 1000;
  cooling[id] = end;
  btn.classList.add('is-cool');
  coolTimers[id] = setInterval(() => {
    const left = Math.max(sec ? (end - Date.now()) / (sec * 1000) : 0, id === 'gmSend' ? sendWalkLeft() / SEND_WALK_M : 0); // 休息時間和走路都要夠
    if (left <= 0) { clearCool(id); return; }
    cd?.style.setProperty('--p', left.toFixed(3));
  }, 200);
}
const coolLeft = (id) => Math.ceil(((cooling[id] || 0) - Date.now()) / 1000);
const DIRS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
const dirOf = (from, to) => DIRS[Math.round((((bearingOf(from, to) % 360) + 360) % 360) / 45) % 8];
const SP_NAME = { item: '老物件', clue: '線索卡', buddy: '獅仔', butt: '菸蒂', bottle: '保特瓶', cake: '雞蛋糕', sausage: '烤香腸', kueh: '紅龜粿' };

// 平常只準備身邊 3×3 格（約 150 公尺），獅仔聞得更遠，派出去時多看一圈（5×5 格，約 300 公尺）；多看的用完就丟，走近時再重算
function spawnsInReach() {
  const cx = Math.floor(me[0] / CELL), cy = Math.floor(me[1] / CELL), had = new Set(spawnCache.keys());
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { cellSpawns(cx + dx, cy + dy); trashSpawns(cx + dx, cy + dy); }
  const all = [...spawnCache.values()].flat();
  for (const key of [...spawnCache.keys()]) if (!had.has(key)) spawnCache.delete(key);
  return all;
}
// 派獅仔：獅仔跑去把 200 公尺內最近的東西叼回來
function sendBuddy() {
  if (!me || checkSpeedLock()) return;
  if (!save.buddies) { toast('還沒有獅仔！先到附近的地方聽故事、答對題，牠才會現身'); return; }
  const walk = sendWalkLeft();
  if (walk) { toast(`獅仔剛跑完一趟，再往前走 ${Math.ceil(walk)} 公尺就能再派`); return; }
  if (coolLeft('gmSend') > 0) { toast(`獅仔在休息，${coolLeft('gmSend')} 秒後再派`); return; }
  let best = null, bd = Infinity;
  for (const s of spawnsInReach()) {
    if (save.taken[s.id] || s.t === 'buddy') continue; // 藏起來的（hidden）東西獅仔也聞得到
    const d = meters(me, s.pos);
    if (d < bd) { bd = d; best = s; }
  }
  if (!best || bd > sendRange()) { stage.gather(); toast(`獅仔集合了，但附近 ${sendRange()} 公尺內沒有東西可以叼，換個方向走走看`); return; }
  startCool('gmSend', Math.max(20, 50 - save.buddies * 5), me.slice()); // 獅仔越多，休息越短；另外要再走 50 公尺
  // 先全部集合回小人身後，再衝出去叼東西
  feed('獅仔集合！');
  stage.gather().then(() => {
    feed(`${best.hidden ? '獅仔聞到藏起來的東西！' : ''}獅仔衝向${dirOf(me, best.pos)}方 ${fmtDist(bd)} 的${SP_NAME[best.t]}…`);
    setTimeout(() => { if (!save.taken[best.id]) { addDay(save, 'send', 1); collect(best); feed('獅仔叼回來了！'); } }, 1500 + Math.min(4000, bd * 20));
  });
}

// 集合：把到處玩的獅仔叫回小人身邊
function gatherBuddies() {
  if (!save.buddies) { toast('還沒有獅仔！先到附近的地方聽故事、答對題，牠才會現身'); return; }
  feed('嗶！獅仔集合！');
  stage.gather().then(() => feed('獅仔都到齊了'));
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
// 拍照驗證通過時放寬到 100 公尺（照片已經證明在現場）；從地點卡片按的話只蓋那一個地點
function stamp(maxM = STAMP_M, only = null, quiet = false) { // quiet：接著要答題，不要跳出整頁慶祝
  if (checkSpeedLock()) return;
  if (only && farFrom(only) > maxM) { toast(`走到 ${maxM} 公尺內就能蓋章${me ? `，還有 ${fmtDist(farFrom(only))}` : ''}`); return; }
  const n = only ? { f: only } : nearestPlace(maxM);
  if (!n) {
    const far = nearestPlace(600);
    toast(far ? `走到地點 ${maxM} 公尺內就能蓋章（最近的「${far.f.properties.n}」在${dirOf(me, far.f.geometry.coordinates)}方 ${fmtDist(far.d)}）` : '附近沒有可以蓋章的地點，走去古蹟或老店看看', 3600);
    return;
  }
  const p = n.f.properties;
  if (save.stamps[p.id]) {
    if (p.k === 'shop' && realPlay()) { checkIn(p.id.slice(5)).then((ok) => toast(ok ? `今天也來「${p.n}」打卡了！` : `「${p.n}」今天已經打過卡了`)); return; }
    toast(`「${p.n}」已經蓋過章了`); return;
  }
  save.stamps[p.id] = { n: p.n, k: p.k, d: today() };
  addNews(save, 'stamp', p.n);
  addDay(save, 's', 1, realCounty());
  if (!quiet && save.quiz[p.id] === 2) (save.lionsWait ||= []).push({ n: p.n, at: n.f.geometry.coordinates }); // 沒有題目的地方：蓋章後獅仔現身
  if (realPlay()) { track('stamp', p.id); if (p.k === 'shop') checkIn(p.id.slice(5)); }
  if (quiet) { playSfx('stamp'); pop('拍到了！', p.n, `拿到紀念章・+${POINTS.stamp} 分`, stampIcon(p.n, KINDS[p.k].color)); }
  else { celebrateStamp(p); say(`${p.n}。${p.d || '完成在地打卡！'}`); }
  bumpDaily('stamps');
  renderStats();
  updateStampReady();
  persist();
}

/* ========== 每日任務 ========== */
function daily() {
  if (save.daily?.d !== today()) save.daily = { d: today(), meters: 0, co2: 0, audio: 0, safenav: 0, items: 0, trash: 0, stamps: 0, pieces: 0, clues: 0, done: {} };
  save.daily.trash ??= save.daily.butts || 0;
  save.daily.co2 ||= 0;
  save.daily.audio ||= 0;
  save.daily.safenav ||= 0;
  return save.daily;
}
function bumpDaily(key, n = 1) {
  daily()[key] += n;
  for (const m of todayMissions()) {
    if (daily().done[m.id] || daily()[m.key] < m.goal) continue;
    daily().done[m.id] = 1;
    save.bonus = (save.bonus || 0) + POINTS.mission;
    pop('今日任務完成', m.name, `+${POINTS.mission} 分・${giveSnack('kueh')}`, null);
    if (todayMissions().every((x) => daily().done[x.id])) addNews(save, 'daily');
    renderStats();
  }
  markQuest();
  dispatchEvent(new CustomEvent('mitu-daily', { detail: daily() })); // 地圖上方的任務提示
}
// 今天還有任務沒做完：主導覽列的「任務」亮小點（src/theme.css 的 .mission-dot）
function markQuest() { document.body.classList.toggle('quest-todo', !todayMissions().every((m) => daily().done[m.id])); }
function openQuest() {
  closeSheet(); closeMenu();
  const dd = daily();
  $('gmMissions').innerHTML = todayMissions().map((m) => {
    const p = progressOf(m, dd);
    return `<li class="${p.done ? 'is-done' : ''}"><b>${m.name}<small>${p.done ? '' : `+${POINTS.mission} 分・${p.text}`}</small></b><div class="gm-prog"><i style="width:${p.pct}%"></i></div></li>`;
  }).join('');
  const run = runSummary(), [d, q] = nearestQuest() || [];
  $('gmLandQuest').innerHTML = run
    ? `<div><b>${run.name}・${run.text}</b><small>上次玩到一半，接著解</small></div><button type="button" class="gm-btn gm-btn-primary" data-land="resume">繼續</button>`
    : q ? `<div><b>${q.name}</b><small>${q.stops.length} 關・${q.km} 公里${d < Infinity ? `・離你 ${fmtDist(d)}` : ''}</small></div><button type="button" class="gm-btn gm-btn-primary" data-land="see">去看看</button>` : '';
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
addEventListener('mitu-photo-ok', () => stamp(PHOTO_M));
window.mituPhotoGps = () => {
  if (!me) return { ok: false, text: '還沒抓到位置' };
  const n = nearestPlace(PHOTO_M);
  return n ? { ok: true, text: `${n.f.properties.n}${sim ? '（展示位置）' : ''}` } : { ok: false, text: '附近沒有地點' };
};
// 拍照時半透明疊在鏡頭上的老照片（這個地點有收錄才會有）
window.mituPhotoOverlay = () => {
  const p = me && nearestPlace(PHOTO_M)?.f.properties;
  return p ? overlayFor(p.id) : null;
};
window.mituIsSim = () => sim;
document.querySelector(MODE === 'home' ? '.gm-side' : '.gm-dock')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act !== 'quest') closeQuest();
  if (act === 'send') sendBuddy();
  else if (act === 'gather') gatherBuddies();
  else if (act === 'pets') window.mituPage?.('lions');
  else if (act === 'shop') window.mituPage?.('shop');
  else if (act === 'stamp') stamp();
  else if (act === 'backpack') window.mituPage?.('bag');
  else if (act === 'book') window.mituPage?.('dex');
  else if (act === 'quest') ($('gmQuestSheet').classList.contains('is-show') ? closeQuest() : openQuest());
});
daily();
markQuest();

/* ========== 開始：先跑大廳（開場動畫 → 選隊員 → 匹配＋下載地圖） ========== */
async function lobbyLoad(progress) {
  progress(0.05, '載入地圖');
  await mapReadyP;
  progress(0.3, '地點資料讀好了');
  if (MODE === 'home') return; // 主頁不下載離線地圖（進遊戲時才下載）
  progress(0.32, '確認你的位置');
  const center = await new Promise((res) => {
    if (sim || !navigator.geolocation) { res(DEFAULT_CENTER); return; }
    navigator.geolocation.getCurrentPosition((p) => { const c = [p.coords.longitude, p.coords.latitude]; res(inTaiwan(c) ? c : DEFAULT_CENTER); }, () => res(DEFAULT_CENTER), { timeout: 6000, maximumAge: 60000 });
  });
  progress(0.4, '下載離線地圖');
  await downloadArea(center, { quiet: true, onProgress: (f) => progress(0.4 + 0.6 * f, '下載離線地圖') });
}
let lobbyDone;
const lobbyDoneP = new Promise((r) => (lobbyDone = r));
// 大廳（js/game-boot.js）選好隊員後呼叫：開始這一場
/* ========== 下一站（js/trip-play.js）：遊戲中才有 ========== */
let trip = null;
// 任務獎勵：照稀有度挑一隻還沒有的，先找這個縣市的，再找全台通用的；那種稀有度都有了就換下一種
function tierLion(at, tier, team) {
  const have = new Set(save.buddyList), pools = [countyBuddies(nearestCounty(at)), countyBuddies('community')], order = { very: ['very', 'rare', 'common'], rare: ['rare', 'common', 'very'], common: ['common', 'rare', 'very'] }[tier];
  let st = null;
  for (const t of order) for (const p of pools) { if (st) break; const l = p.filter((x) => !have.has(x.id) && rarityOf(x.id) === t && (team || !teamOnly(x.id))); if (l.length) st = l[Math.floor(Math.random() * l.length)]; }
  const isNew = !!st;
  st ||= pools.flat().find((x) => have.has(x.id)) || buddyStyle('classic');
  if (isNew && !sim) { save.buddyList.push(st.id); save.newLions.push(st.id); careFor(save, st.id); addNews(save, 'lion', st.name.replace(/^[^・]+・/, '')); addDay(save, 'lion', 1); petBadge(); save.buddies = save.buddyList.length; stage.setCompanions(save.buddyList); }
  return { id: st.id, name: st.name, tier: rarityOf(st.id), isNew, demo: sim };
}
// 結算畫面打開：地圖從小人腳下刷回原本的顏色
let doneShown = false;
window.mituTripDone = () => { doneShown = true; focusNow(); };
addEventListener('mitu-result-closed', () => setTimeout(meetWaiting, 1200));
function startTrip() {
  doneShown = false;
  trip = window.mituTrip = createTrip({
    getMe: () => (sim || !firstFix ? me : null), // 還沒抓到定位前是預設位置，不能拿來排路線
    places: () => allPoints.filter((f) => f.properties.k === 'heritage' || overlayFor(f.properties.id)), oldOf: overlayFor, navigateTo, endNav, toast,
    isSim: () => sim, onDemo: joinDemo,
    onRoute: (t) => { if (t && t.idx < t.stops.length) doneShown = false; drawTrip(t); }, onEvent: (t, k) => { if (k && realPlay()) track(t, k); }, // 後台「卡在哪一關」用，不含姓名和位置
    onFinal: () => { if (!sim) save.bonus = (save.bonus || 0) + 100; playSfx('unlock'); pop('最後的謎題解開了！', '你們太厲害了', sim ? '展示不計分' : '+100 分', iconUrl('sp-clue')); renderStats(); persist(); },
    onAward: (s, pts, quest) => {
      if (quest) { // 地標任務：解開一題算 100 分（save.puzzles），看過提示、用回報的少一點
        if (!sim) { if (pts >= 80) { save.puzzles++; save.bonus = (save.bonus || 0) + pts - 100; } else save.bonus = (save.bonus || 0) + pts; }
        playSfx('unlock'); pop('過關！', s.n, sim ? '展示不計分' : `+${pts} 分`, iconUrl('sp-clue')); renderStats(); persist();
        return;
      }
      const f = allPoints.find((x) => x.properties.id === s.id);
      save.bonus = (save.bonus || 0) + pts;
      addDay(save, 'puz', 1);
      if (f && !save.stamps[s.id]) { save.stamps[s.id] = { n: s.n, k: f.properties.k, d: today() }; addNews(save, 'stamp', s.n); addDay(save, 's', 1, realCounty()); bumpDaily('stamps'); }
      playSfx('unlock');
      pop('過關！', s.n, `+${pts} 分${f ? '・拿到紀念章' : ''}`, iconUrl('sp-clue'));
      if (f && pts >= 100) setTimeout(() => { if (trip?.view()?.state === 'end') { (save.lionsWait ||= []).push({ n: s.n, at: s.at }); persist(); } else meetLion(f); }, 1800); // 最後一站：等結算畫面關掉再出來
      renderStats(); persist();
    },
    onEnd: (t) => { if (t.q) return; addNews(save, 'trip', String(t.log.filter((x) => x.r !== 'skip').length)); persist(); },
    onDone: (r, t) => { // 結算（src/ui/QuestResult.jsx）：過關才有獅仔，稀有度看貢獻
      if (!t.q || !r.won) return null;
      const q = questById(t.q);
      if (!sim) { addNews(save, 'quest', q.name); addDay(save, 'quest', 1); (save.questClear ||= {})[q.id] = today(); }
      const lion = tierLion(q.stops[0].at, r.team.find((m) => m.me)?.tier || 'common', r.team.filter((m) => !m.local).length > 1);
      persist(); renderStats();
      return lion;
    },
  });
  trip.begin();
  focusNow(); // 一回到地圖就刷
  const v = trip.view();
  if (v?.kind === 'quest' && session) { session.mode = 'quest'; session.title = `地標任務・${v.title}`; }
  if (sim) simAtQuest();
}
// 示範模式（沒有定位）玩地標任務：不用真的到現場，小人直接站到起點附近
function simAtQuest() {
  const s = sim && trip?.view()?.kind === 'quest' && trip.target();
  if (!s || (me && meters(me, s.at) < 1500)) return;
  const p = offsetM(s.at, -110, -80);
  me = null; stepFrom = null; setFollow(true); moveTo(p); refreshSpawns(); redrawTrip();
}

/* ---------- 鏡頭轉向下一站：走的方向就是畫面的前方 ---------- */
let facing = false;
function faceTo(at) {
  if (!me || !at || meters(me, at) < 12) return;
  cam.free = false; cam.aim = aimOf() ?? bearingOf(me, at);
  if (!lastMoveAt || performance.now() - lastMoveAt > 1500) stage.setHeading(cam.face = cam.aim); // 站著：人也轉過去，看到的是背影
  if (map.getPitch() < PITCH.home - 3 || map.getZoom() < 16.4 || map.getZoom() > 19.4) cam.settle = look.home(true); // 剛看完整張地圖：回到背後
  camRun();
}
let playState = '';
addEventListener('mitu-trip', () => {
  const st = trip?.view()?.state || '';
  if (st !== playState || (focusKey === 'play' && focusPath && me && meters(focusPath[0], me) > 40)) { playState = st; focusNow(); }
});
addEventListener('mitu-trip', () => { if (facing && me && (sim || !firstFix) && !document.body.matches('.lobby-open')) { facing = false; whenWiped(() => faceTo(trip?.target()?.at)); } });

/* ---------- 把接下來的路線畫在地圖上：現在這一段是粗實線、後面幾站淡色細線＋每一站的號碼 ---------- */
let tripPins = [], tripKey = '', tripPts = [], tripLeg = [], tripNext = '', legAt = null;
const lineOf = (c) => (c.length > 1 ? { type: 'Feature', geometry: { type: 'LineString', coordinates: c }, properties: {} } : emptyFC());
// 現在這一段：走過的收掉；導航中有自己的線，就不重複畫
function drawLeg() {
  let c = tripLeg;
  if (c.length > 1 && me && (sim || !firstFix)) {
    let bi = 0, bd = Infinity;
    c.forEach((p, i) => { const d = meters(me, p); if (d < bd) { bd = d; bi = i; } });
    if (bd < 45) c = [me, ...c.slice(bi + 1)];
    else if (bd > 70 && Date.now() - offAt > 20000) { offAt = Date.now(); setTimeout(redrawTrip, 0); }
  }
  legAt = me;
  map.getSource('trip-line')?.setData(lineOf(nav ? [] : c));
}
let tripOf = null, offAt = 0, lastTurn = '';
// 剛抓到定位、或走偏了：從現在的位置重新排這一段
function redrawTrip() { if (tripOf) { tripKey = ''; drawTrip(tripOf); } }
async function drawTrip(t) {
  tripOf = t;
  const left = t ? t.stops.slice(t.idx) : [], key = t ? `${t.t}:${t.idx}:${left.map((s) => s.id).join()}` : '';
  if (key === tripKey) return;
  tripKey = key;
  if (key !== lastTurn) { lastTurn = key; facing = !!left.length; } // 換了一站：鏡頭轉向下一站
  startSide(t);
  tripPins.forEach((m) => m.remove());
  tripPins = (t?.stops || []).map((s, i) => {
    const r = t.log.find((x) => x.id === s.id)?.r, el = document.createElement('button'), done = i < t.idx;
    el.type = 'button'; el.className = `gm-stop-pin ${done ? (r === 'skip' ? 'is-skip' : 'is-done') : i === t.idx ? 'is-next' : ''}`;
    el.innerHTML = `<b>${done && r !== 'skip' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : i + 1}</b>${i === t.idx ? '<span>下一站</span>' : ''}`;
    el.setAttribute('aria-label', `第 ${i + 1} 站${done ? '，走過了' : i === t.idx ? '，下一站' : ''}`);
    el.addEventListener('click', (e) => { e.stopPropagation(); if (i === t.idx) dispatchEvent(new Event('mitu-trip-open')); });
    return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(s.at).addTo(map);
  });
  const show = (line) => {
    tripPts = line.filter((_, i) => i % Math.max(1, Math.ceil(line.length / 70)) === 0);
    const to = left[0]?.at; let cut = 0, bd = Infinity; // 切成「現在這一段」和「後面幾站」
    if (to) line.forEach((p, i) => { const d = meters(to, p); if (d < bd - 1) { bd = d; cut = i; } });
    tripLeg = line.slice(0, cut + 1); tripNext = left[0]?.id || '';
    map.getSource('trip-next')?.setData(lineOf(line.slice(cut)));
    drawLeg(); focusNow();
  };
  const from = sim || !firstFix ? me : null, pts = [...(from && left.length && meters(from, left[0].at) < 6000 ? [from] : []), ...left.map((s) => s.at)];
  show(pts); // 先用直線，真正的走路路線算好再換
  if (pts.length < 2) return;
  try {
    const j = await (await fetch(`${ROUTER}${pts.map((p) => p.join()).join(';')}?overview=full&geometries=geojson`)).json();
    if (key === tripKey && j.code === 'Ok') { show(j.routes[0].geometry.coordinates); if (!nav && !cam.free && following) whenWiped(() => faceTo(trip?.target()?.at)); } // 真正的路和直線方向不一樣：重新轉到背後
  } catch (e) {} // 沒網路：留著直線
}
/* ---------- 支線：認識沿途的店家（最多 3 間，離路線 160 公尺內） ---------- */
const SIDE_KEY = 'mitu-trip-side';
let side = null, sidePins = [];
function sideShops(stops) {
  const [x0, y0] = stops[0].at, kx = 111320 * Math.cos((y0 * Math.PI) / 180), xy = ([a, b]) => [(a - x0) * kx, (b - y0) * 111320], line = stops.map((s) => xy(s.at));
  const off = (p) => { let best = Infinity; for (let i = 1; i < line.length; i++) { const [ax, ay] = line[i - 1], dx = line[i][0] - ax, dy = line[i][1] - ay, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)); } return best; };
  const list = allPoints.filter((f) => isShop(f.properties) && !save.quiz[f.properties.id]).map((f) => ({ f, p: xy(f.geometry.coordinates) })).filter((o) => Math.abs(o.p[0]) < 9000 && Math.abs(o.p[1]) < 9000)
    .map((o) => ({ ...o, s: off(o.p) })).filter((o) => o.s < 160).map((o) => ({ ...o, s: o.s - (o.f.properties.i === 'shopc' ? 400 : 0) - (o.f.properties.o ? 90 : 0) })).sort((a, b) => a.s - b.s);
  const out = [];
  for (const o of list) if (out.length < 3 && out.every((q) => Math.hypot(q.p[0] - o.p[0], q.p[1] - o.p[1]) > 130)) out.push(o);
  return out.map((o) => o.f.properties.id);
}
function drawSide() {
  sidePins.forEach((m) => m.remove()); sidePins = [];
  if (!side) return;
  if (!side.ids.length && allPoints.length) { side.ids = sideShops(side.stops); if (side.ids.length) try { localStorage.setItem(SIDE_KEY, JSON.stringify({ t: side.t, ids: side.ids })); } catch (e) {} }
  side.list = side.ids.map((id) => allPoints.find((f) => f.properties.id === id)).filter(Boolean);
  for (const f of side.list) {
    if (save.quiz[f.properties.id]) continue;
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'gm-side-pin'; el.textContent = '支線'; el.setAttribute('aria-label', `支線：${f.properties.n}`);
    el.addEventListener('click', (e) => { e.stopPropagation(); openSheet(f); });
    sidePins.push(new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -20] }).setLngLat(f.geometry.coordinates).addTo(map));
  }
  dispatchEvent(new Event('mitu-trip'));
}
function startSide(t) {
  if (!t) { side = null; drawSide(); return; }
  if (side?.t === t.t) return;
  let old = null;
  try { old = JSON.parse(localStorage.getItem(SIDE_KEY) || 'null'); } catch (e) {}
  side = { t: t.t, ids: old?.t === t.t ? old.ids : [], stops: t.stops, list: [] };
  drawSide();
}
function sideDone(id) {
  if (!side?.ids.includes(id)) return;
  drawSide();
  const n = side.list.filter((f) => save.quiz[f.properties.id]).length;
  if (n === side.list.length) pop('支線完成！', '沿途的店家都認識了', sim ? '展示不計分' : `${giveSnack('kueh', 2)}`, foodOf('kueh').img);
  else pop('支線', `認識了 ${n} / ${side.list.length} 間店`, '沿路繼續找', iconUrl('sp-clue'));
}
window.mituSide = () => (side?.list.length ? side.list.map((f) => ({ id: f.properties.id, n: f.properties.n, t: f.properties.t, done: !!save.quiz[f.properties.id], d: me ? farFrom(f) : null })) : []);
window.mituSideOpen = (id) => { const f = side?.list.find((x) => x.properties.id === id); if (f) { setFollow(false); map.easeTo({ center: f.geometry.coordinates, zoom: Math.max(16.8, map.getZoom()), duration: 700 }); setTimeout(() => openSheet(f), 750); } };
// 看整條路線；再按一次回到原本的視角（小人背後、原本的遠近和高低）。only：只打開，不切回來
window.mituTripOverview = (only) => {
  if (overview && only !== true) {
    const { pitch, zoom, bearing } = overview;
    map.stop(); look.set(true); setFollow(true); // setFollow 會把 overview 清掉
    cam.free = false; cam.aim = aimOf() ?? bearing; cam.settle = { pitch, zoom }; cam.centering = true;
    camRun();
    return;
  }
  const list = tripPins.map((m) => m.getLngLat().toArray());
  if (!list.length) return;
  if (me && meters(me, list[0]) < 8000) list.push(me);
  const b = new maplibregl.LngLatBounds();
  list.forEach((p) => b.extend(p));
  const back = overview || { pitch: Math.max(PITCH.home - 7, map.getPitch()), zoom: Math.max(16.5, map.getZoom()), bearing: map.getBearing() };
  setFollow(false);
  tellOverview(back);
  const all = fitCam(b, { padding: { top: 250, bottom: 220, left: 60, right: 80 }, maxZoom: 17, pitch: 0, bearing: 0 });
  if (all) map.easeTo({ ...all, pitch: 0, padding: FLAT, duration: 900 });
};
window.mituTripGps = () => {
  const v = trip?.view();
  if (!v?.way) return { ok: false, text: '還沒抓到位置' };
  return v.way.d <= PHOTO_M ? { ok: true, text: sim ? '通過（展示位置）' : '通過' } : { ok: false, text: `還差 ${fmtDist(v.way.d - PHOTO_M)}` };
};
export function beginGame(team) {
  if (MODE === 'home') save.team = []; // 主頁沒有電腦隊友，只有真的一起組隊的人（js/room.js）
  else if (team?.length) {
    save.team = team;
    for (const id of team) save.mates[id] ||= 0;
  }
  startSession();
  persist();
  renderStats();
  lobbyDone();
  if (save.sendFrom) startCool('gmSend', 0, save.sendFrom); // 上次派完還沒走夠，重新打開也一樣
  if (MODE === 'home' && sessionStorage.getItem('mitu-playing') === '1') startTrip();
  // 還沒走到任務起點：從選模式那頁按「帶我去起點」回來，直接開始導航
  const q = MODE === 'home' && params.get('to') ? questById(params.get('to')) : null;
  if (q) {
    history.replaceState(null, '', location.pathname);
    let n = 0;
    const wait = setInterval(() => { if ((sim || !firstFix) && me) { clearInterval(wait); navigateTo(q.stops[0].at, `${q.name}的起點`); } else if (++n > 30) clearInterval(wait); }, 500);
  }
}
export { lobbyLoad };
takeQuestReward();
if (save.lionsWait?.length) lobbyDoneP.then(() => setTimeout(meetWaiting, 5500)); // 還有獅仔在等：抵達新縣市的畫面關掉後也會叫牠出來
