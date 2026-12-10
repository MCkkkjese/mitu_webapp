/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  ⚠️ 發布提醒：每次推新版到 GitHub Pages，一定要把下面的 VERSION 改掉（例如 +1），
     瀏覽器才會發現有新版本並跳出「更新」畫面。沒改 VERSION = 使用者永遠停在舊版快取。

  MiTu 謎途 — Service Worker
  策略：
    1. 快取優先（cache-first）：開 App 時全部直接從快取讀，瞬間啟動。
    2. 頁面載入後馬上檢查 sw.js 有沒有變（見 js/app.js），有新版就先在背景下載好。
    3. 新版下載完會停在 waiting，等使用者在畫面上點「立即更新」才接手、清掉舊快取、重新整理。
*/

const VERSION = '2026.12.11-1';

// 更新內容：「有新版本」提示會列出比使用者目前版本新的每一筆（新的放最上面）。
// ⚠️ 發新版時在最上面加一筆，version 要和上面的 VERSION 一樣；items 寫使用者看得懂的話，一句一件事。
const CHANGES = [
  { version: '2026.12.11-1', items: [
    '本地離線快取升級為三層持久化架構（外殼／大型靜態資源／跨站景點照片＋6,000 塊地圖圖磚），換版不再重抓地圖引擎與地點資料',
    '新增背景預熱、分頁預載與 3D 小人頭像本地快取，手機切換分頁與載入地圖更快速流暢',
  ] },
  { version: '2026.12.10-12', items: [
    '修復「聽在地故事」20 秒在地語音導覽無聲問題：自動挑選中文語音、避開 Chrome 同幀 cancel 吞音問題，並支援正常暫停與異常提示。',
  ] },
  { version: '2026.12.10-11', items: [
    '修復手機版破圖與排版問題：計分板 3D 頭像恢復正圓、個人頁戰績改為整齊 3×3 格與圓角主色分享按鈕、調整地點卡片按鈕與地圖浮水印位置，並移除自動震動警告。',
  ] },
  { version: '2026.12.10-10', items: [
    '移除新增按鈕與畫面的 emoji，統一維持簡潔的謎途繪本風格介面。',
  ] },
  { version: '2026.12.10-9', items: [
    '修復個人頭像匯出 portraitOf 導致部分頁面無法啟動的問題，並更新離線快取。',
  ] },
  { version: '2026.12.10-8', items: [
    '新增四大無後端互動體驗：①「AR 相機與 3D 獅仔合照」可開鏡頭把 3D 獅仔／小人放進實景拍照；②「謎途減碳戰報」一鍵生成圖卡分享；③ 遊戲地圖串接 YouBike 2.0 即時站點；④ 全站繪本風 Web Audio 合成音效庫與設定頁總開關！',
  ] },
  { version: '2026.12.10-7', items: [
    '新增「大眾運輸與體感辨識」：支援手機動態感測（步行節奏／乘車平穩判讀）、交通部 TDX 公車即時位置與台灣捷運走廊比對，以及「模擬公車／捷運」Demo 切換；搭乘大眾運輸時改為綠色減碳護航條並持續累積大眾運輸減碳量！',
  ] },
  { version: '2026.12.10-6', items: [
    '新增 5 種慶祝與互動動畫：本趟結算 3D 隊伍歡呼＋減碳滾動＋星等印章、蓋章砰蓋下、煙蒂兌換手繪好禮開箱、踏入新縣市點亮通知，以及個人頁點一下 3D 小人與獅仔會跳躍揮手！',
  ] },
  { version: '2026.12.10-5', items: [
    '首次解鎖新獅仔加入 3D 慶祝動畫：先以神秘黑色影子旋轉，0.7 秒後爆出光芒切換全彩 3D 獅仔（支援 360° 拖曳轉動）、播放提示音與震動，顯示縣市／社區標籤、台灣味短介紹與收藏進度條！',
  ] },
  { version: '2026.12.10-4', items: [
    '保留繪本風配色與粉圓字體，同步加入何彥緻版完整內容：',
    '路邊煙蒂收集＋手繪冬瓜茶／茄芷袋環保兌換所、極簡 15 步小鞋印',
    '28 款 3D 台灣獅仔（社區 6 款＋22 縣市限定）＋獅仔收藏庫（未解鎖顯示影子）',
    '25 km/h 行車安全測速鎖定、減碳量（kg CO₂e）換算、20 秒在地語音導覽、安全大字導航',
    '底部導覽列「任務」分頁上線，小頭像換成 3D 小人',
  ] },
  { version: '2026.12.10-3', items: [
    '抓到的獅仔會在你的小人旁邊到處跑、翻滾、跳、轉圈、追著小球踢',
    '按「派獅仔」，所有獅仔會先跑回來集合，再衝出去叼東西',
    '做小人：髮型 17 種（雙馬尾、麻花辮、爆炸頭、刺蝟頭、飛機頭、龐克頭…）',
    '做小人：眉毛 9 種、嘴巴 11 種、眼型 6 種，新增眼睛顏色、唇色、腮紅、雀斑',
    '做小人：膚色 15 種、髮色 15 種（含粉紅、紫、藍、綠），衣服顏色更多',
  ] },
  { version: '2026.12.10-2', items: [
    '遊戲就在主頁玩：組隊按「出發」後回到主頁，載入完就開始',
    '探索器、派獅仔、拍照驗證、圖鑑、任務改成主頁右側一排，隨時都能用',
    '遊戲中主頁上方會顯示隊伍分數，從右上角的選單可以退出遊戲',
  ] },
  { version: '2026.12.10-1', items: [
    '「有新版本」提示改到畫面下方，並列出這次改了什麼',
  ] },
  { version: '2026.12.09-15', items: [
    '每一頁的導覽列都一樣大，現在在哪一頁，那一格就是玻璃',
    '遊戲下方按鍵列和導覽列同一種樣子',
    '地圖和迷霧調暗一點，不會整片太亮',
  ] },
  { version: '2026.12.09-14', items: ['導覽列改回奶油白，選中的頁面是珊瑚紅'] },
  { version: '2026.12.09-13', items: ['按鈕和卡片拿掉黑框，改成透光的玻璃'] },
  { version: '2026.12.09-12', items: [
    '主頁就是遊戲地圖：有你的小人、附近地點和迷霧，可以直接走',
    '新遊戲 → 組隊 → 出發 → 載入 → 開始玩',
    '遊戲中間的「蓋章」改成「拍照驗證」',
    '地圖改成天空藍',
  ] },
];

// 快取名稱帶「網址範圍」：main（網站根目錄）和 /preview/xxx/ 分支預覽各用各的快取，互不刪除
// 例：mitu:/mitu_webapp/:2026.12.08-5、mitu:/mitu_webapp/preview/chen/:2026.12.08-6
const SCOPE_PATH = new URL(self.registration.scope).pathname;
const PREFIX = `mitu:${SCOPE_PATH}:`;
const CACHE = PREFIX + VERSION;

// 跨版本永久快取（不會隨 VERSION 升級被清除）
const STATIC_CACHE = `mitu-static:${SCOPE_PATH}:v1`;
const IMG_CACHE = `mitu-img:${SCOPE_PATH}:v1`;
const TILE_CACHE = 'map-tiles:v1';
const MAX_TILES = 6000;
const MAX_IMAGES = 120;

// 背景預熱清單（存入 STATIC_CACHE，已存在就跳過）
const WARM_LIST = [
  './js/vendor/maplibre/maplibre-gl.mjs',
  './js/vendor/maplibre/maplibre-gl-worker.mjs',
  './js/vendor/maplibre/maplibre-gl.css',
  './js/vendor/three/three.module.js',
  './js/vendor/three/three.core.js',
  './data/game/heritage.json',
  './data/game/places.json',
  './data/game/oldshops.json',
  './data/game/book-style.json',
  './data/game/map-style.json',
  'https://fonts.googleapis.com/css2?family=Huninn&display=swap',
  'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@500;700&family=Noto+Serif+TC:wght@700;900&display=swap',
];

// App 外殼：新增頁面 / 檔案時記得加進來
const ASSETS = [
  './',
  './index.html',
  './friends.html',
  './css/style.css',
  './js/app.js',
  './css/friends.css',
  './js/avatar.js',
  './js/friends.js',
  './settings.html',
  './css/settings.css',
  './js/settings.js',
  './js/levels.js',
  './nearby.html',
  './css/nearby.css',
  './js/youbike.js',
  './map.html',
  './css/map.css',
  './js/map.js',
  './js/counties.js',
  './js/footprint.js',
  './js/playmenu.js',
  './js/vendor/qrcode.js',
  './js/vendor/jsQR.js',
  './game.html',
  './css/game.css',
  './js/game.js',
  './js/fog.js',
  './js/game-lobby.js',
  './js/game-boot.js',
  './js/game-icons.js',
  './js/transit.js',
  './js/sfx.js',
  './js/share-card.js',
  './js/ar-photo.js',
  './profile.html',
  './quest.html',
  './missions.html',
  './js/avatar-portrait.js',
  './data/game/book-style.json',
  './js/profile.js',
  './css/profile.css',
  './data/game/map-style.json',
  './js/avatar3d.js',
  './avatar.html',
  './css/avatar-maker.css',
  './js/avatar-maker.js',
  // 地圖引擎與地點資料比較大，不預先下載：第一次進遊戲頁時才抓，抓到後一樣存進快取
  './manifest.webmanifest',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/game/butt.png',
  './icons/game/tea.png',
  './icons/game/bag.png',
  // React 建置出來的檔案（npm run build 自動填）
  // @build-assets-start
  './assets/GameScreen-D5Vi3Kgk.js',
  './assets/Quest-BlrS5mY8.js',
  './assets/TabBar-B60EOb8f.js',
  './assets/UpdateBanner-DJCN9JgY.js',
  './assets/announce-Bgi2X_K2.js',
  './assets/game-cNJ8sVYJ.js',
  './assets/index-BdVOn3_P.js',
  './assets/missions-DxCvcgMZ.js',
  './assets/mitu-nav.js',
  './assets/quest-BBIjuHWt.css',
  './assets/quest-ChlrBfNd.js',
  './assets/quest-CmiMG9Vc.js',
  // @build-assets-end
];

// 安裝：把新版檔案全部抓下來放進新的快取
// cache: 'reload' 會略過瀏覽器 HTTP 快取（GitHub Pages 預設快取 10 分鐘），確保拿到真正的新檔
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))
    )
  );
  // 不呼叫 skipWaiting()：讓新版停在 waiting，由使用者決定何時更新
});

// 啟用：刪除「自己範圍內」的舊版本外殼快取（＋古早數字命名 mitu-2026...），
// 明確保留 CACHE、STATIC_CACHE、TILE_CACHE、IMG_CACHE，絕不誤刪跨版本永久快取
self.addEventListener('activate', (event) => {
  const keep = new Set([CACHE, STATIC_CACHE, TILE_CACHE, IMG_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => !keep.has(k) && ((k.startsWith(PREFIX) && k !== CACHE) || /^mitu-\d/.test(k)))
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 頁面訊息：
// - SKIP_WAITING：使用者按下「立即更新」時接管頁面
// - GET_INFO：回傳這一版的 VERSION 和更新內容，給「有新版本」提示顯示
// - WARM_CACHE：非阻塞背景預熱大型靜態資源與遊戲地點資料至 STATIC_CACHE
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data === 'GET_INFO' && event.ports[0]) event.ports[0].postMessage({ version: VERSION, changes: CHANGES });
  if (event.data === 'WARM_CACHE') event.waitUntil(warmStaticCache());
});

// 讀取：三層持久化快取分流（版本化外殼 CACHE / 永久靜態 STATIC_CACHE / 景點圖 IMG_CACHE / 圖磚 TILE_CACHE）
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // 不屬於自己範圍的網址不處理：根目錄的 SW 不能攔到 /preview/ 底下的分支預覽
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  if (sameOrigin &&
      (!url.pathname.startsWith(SCOPE_PATH) || url.pathname.startsWith(SCOPE_PATH + 'preview/'))) return;

  // 1. OpenFreeMap 遊戲地圖圖磚：TILE_CACHE（上限 6,000 塊）
  //    /planet 圖磚目錄採 Stale-While-Revalidate（有快取 0ms 秒開＋背景更新）；其餘採 Cache-First
  if (url.hostname === 'tiles.openfreemap.org') {
    event.respondWith(url.pathname === '/planet' ? tileSwr(req, event) : tileCacheFirst(req));
    return;
  }

  // 2. Google Fonts：存入永久快取 STATIC_CACHE（CSS 採 SWR，字型檔採 Cache-First）
  if (url.hostname === 'fonts.googleapis.com') {
    event.respondWith(staleWhileRevalidate(req, STATIC_CACHE, event));
    return;
  }
  if (url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(req, STATIC_CACHE));
    return;
  }

  // 3. 跨站資源：只快取圖片（古蹟／景點照片，上限 120 張）；YouBike／TDX／OSRM 等即時 API 一律直接上網抓
  if (!sameOrigin) {
    if (req.destination === 'image') event.respondWith(imageFetch(req));
    return;
  }

  // 4. 同源大型靜態資源與遊戲地點資料：存入永久快取 STATIC_CACHE（不隨發版清空）
  const relPath = url.pathname.slice(SCOPE_PATH.length);
  if (relPath.startsWith('data/game/') && relPath.endsWith('.json')) {
    event.respondWith(staleWhileRevalidate(req, STATIC_CACHE, event, CACHE));
    return;
  }
  if (relPath.startsWith('js/vendor/maplibre/') || relPath.startsWith('js/vendor/three/')) {
    event.respondWith(cacheFirst(req, STATIC_CACHE));
    return;
  }

  // 5. 頁面導覽（HTML）：優先從 CACHE（ignoreSearch）秒回，未命中則上網抓並補存進 CACHE
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req, { ignoreSearch: true })
          || (url.pathname.endsWith('/') ? await cache.match('./index.html') : null);
        if (hit) return hit;
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  // 6. 其他同源 App 外殼檔案：CACHE 快取優先
  event.respondWith(cacheFirst(req, CACHE, { ignoreSearch: true }));
});

// ===== 通用快取策略 =====
async function cacheFirst(req, cacheName, matchOpts) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req, matchOpts);
  if (cached) return cached;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, cacheName, event, fallbackCacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req)
    || (fallbackCacheName ? await (await caches.open(fallbackCacheName)).match(req) : null);
  const netP = fetch(req).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  if (cached) {
    event.waitUntil(netP);
    return cached;
  }
  const res = await netP;
  if (res) return res;
  return fetch(req);
}

// ===== 背景預熱（STATIC_CACHE） =====
let warming = false;
async function warmStaticCache() {
  if (warming) return;
  warming = true;
  try {
    const cache = await caches.open(STATIC_CACHE);
    for (const url of WARM_LIST) {
      try {
        const hit = await cache.match(url);
        if (hit) continue;
        const res = await fetch(url);
        if (res && (res.ok || res.type === 'opaque')) await cache.put(url, res);
      } catch (e) {
        // 單一資源失敗不中斷其餘預熱
      }
    }
  } finally {
    warming = false;
  }
}

// ===== 跨站圖片快取（IMG_CACHE，上限 120 張） =====
let imgCount = -1;
async function imageFetch(req) {
  const cache = await caches.open(IMG_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) {
      await cache.put(req, res.clone());
      trimImages(cache);
    }
    return res;
  } catch (e) {
    throw e;
  }
}
async function trimImages(cache) {
  if (imgCount >= 0 && ++imgCount % 20) return;
  const keys = await cache.keys();
  imgCount = keys.length;
  if (keys.length > MAX_IMAGES) {
    for (const k of keys.slice(0, keys.length - MAX_IMAGES)) await cache.delete(k);
    imgCount = MAX_IMAGES;
  }
}

// ===== 離線地圖圖磚（TILE_CACHE，上限 6,000 塊） =====
let tileCount = -1;
async function tileCacheFirst(req) {
  const cache = await caches.open(TILE_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) {
    await cache.put(req, res.clone());
    trimTiles(cache);
  }
  return res;
}
async function tileSwr(req, event) {
  const cache = await caches.open(TILE_CACHE);
  const hit = await cache.match(req);
  const netP = fetch(req).then(async (res) => {
    if (res && res.ok) {
      await cache.put(req, res.clone());
      trimTiles(cache);
    }
    return res;
  }).catch(() => null);
  if (hit) {
    event.waitUntil(netP);
    return hit;
  }
  const res = await netP;
  if (res) return res;
  return fetch(req);
}
async function trimTiles(cache) {
  if (tileCount >= 0 && ++tileCount % 100) return; // 每存 100 塊才檢查一次
  const keys = await cache.keys();
  tileCount = keys.length;
  if (keys.length > MAX_TILES) {
    for (const k of keys.slice(0, keys.length - MAX_TILES)) await cache.delete(k);
    tileCount = MAX_TILES;
  }
}
