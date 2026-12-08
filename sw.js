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

const VERSION = '2026.12.08-4';
const CACHE = `mitu-${VERSION}`;

// App 外殼：新增頁面 / 檔案時記得加進來
const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './manifest.webmanifest',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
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

// 啟用：刪除所有舊版本快取，並立刻接管頁面
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 頁面按下「立即更新」時會傳這個訊息過來
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

// 讀取：快取優先，沒有才上網抓（抓到的也存一份，例如 Google 字型）
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  // 開頁面（導覽）一律回傳快取裡的 index.html，離線也能開
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.match('./index.html').then((cached) => cached || fetch(req))
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
