# MiTu 謎途 — AI 開發紀錄（ai.md）

> ⚠️ **規則：每次修改專案（不論是人或 AI），都必須在下方「修改紀錄」新增一筆。**
> ⚠️ **發新版：改 `sw.js` 的 `VERSION`，並在同檔 `CHANGES` 最上面加一筆更新內容（App 的「有新版本」提示會顯示）。**
> 程式碼檔案開頭也有相同提醒。

## 專案概要

- 形式：Web App（純 HTML / CSS / JS，無框架、無建置步驟）
- 目前呈現方式：iPhone 用 Safari 開啟 → 分享 → 「加入主畫面」，以全螢幕 standalone 模式執行
- 設計風格：米色點點底、墨綠主色 `#3E6B4F`、金色強調 `#D9A04A`、標題用襯線字（Noto Serif TC）
- Logo：墨綠漸層底上的米白一筆畫「M」，左下空心圓、右下金點；頁首 Logo 是同造型的 SVG（在 `index.html` 的 `.brand-logo`）

## 檔案結構

| 檔案 | 用途 |
|---|---|
| `README.md` | 專案簡介與三個預覽網址（給人快速查看） |
| `index.html` | 主畫面（個人頁）：頂部沉浸式輪播、問候、段位卡、勝率卡、台灣足跡地圖、底部導覽 |
| `friends.html` | 好友頁：隊伍切換、邀請一起出發、好友求救、本週低碳排行榜、好友動態、所有好友；子頁面（邀請一起出發、建立新隊伍、共同足跡、QR Code 加好友）是滑進來的面板。⚠️ 底部導覽和 `index.html` 各一份，改選單兩邊都要改 |
| `css/friends.css` | 好友頁專用樣式（共用部分仍在 `css/style.css`） |
| `js/friends.js` | 好友頁互動與假資料（`PEOPLE`、`TEAMS`、`RANKING`、`FEED`、`FRIENDS`），之後接資料庫只要換這裡 |
| `js/avatar.js` | 共用的卡通小人 `mituAvatar()`，好友／任務／個人頁都用它畫小人 |
| `css/style.css` | 全部樣式；顏色等設計變數集中在 `:root` |
| `js/app.js` | 主畫面互動（頂部輪播、問候語依時間、底部導覽切換、按鈕暫時提示）＋ Service Worker 註冊與「有新版本」提示 |
| `sw.js` | Service Worker：快取優先秒開、版本管理、清舊快取 |
| `.github/workflows/pages.yml` | GitHub Pages 自動部署（main ＋ 兩個分支預覽） |
| `manifest.webmanifest` | PWA 設定（名稱、圖示、standalone） |
| `icons/` | App 圖示：`icon-1024.png` 為官方 Logo 原檔，其他尺寸由它縮出（`apple-touch-icon.png` 180px 給 iOS 主畫面、`icon-192/512.png` 給 manifest、`favicon-32.png` 給瀏覽器分頁）。換 Logo 時用 `sips -z <尺寸> <尺寸> icon-1024.png --out <檔名>` 重新產生 |
| `game.html` | 遊戲地圖頁（「開始遊戲」選單的「繼續冒險」進入）：全螢幕謎途風格地圖，標出古蹟、文化地點、地標、老店家四類地點，可篩選、點地點看卡片（照片、介紹、距離、導航），玩家位置用卡通小人顯示 |
| `css/game.css` | 遊戲地圖頁樣式（含大廳、計分板、遊戲選單） |
| `js/game.js` | 遊戲地圖頁程式：MapLibre 地圖、`data/game/` 地點、3D 小人＋定位、腳印、路邊收集、地圖內步行導航（FOSSGIS OSRM）、計分板、遊戲選單、AI 隊員加分、離線地圖下載。`game.html` = 繼續冒險（關卡），`?mode=free` = 新遊戲（自由探索），`&demo=1` 示範模式，`&resume=1` 跳過大廳 |
| `js/game-lobby.js` | 遊戲大廳：開場動畫（金色台灣＋綠色 Logo 腳印走成 M）→ 選 2 位 AI 隊員（原創角色 `ROSTER`）→ 匹配，同時下載離線地圖並顯示進度；下方輪播小提示 |
| `js/avatar3d.js` | 3D 小人與小夥伴獅仔（Three.js），遊戲地圖和做小人頁共用 |
| `avatar.html`＋`css/avatar-maker.css`＋`js/avatar-maker.js` | 做我的 3D 小人：用照片分析（MediaPipe Face Landmarker＋多類別人像分割 selfie_multiclass＋CLIP ViT-B/32 判斷髮型，照片只在手機分析不上傳）或手動調整臉型、髮型、顏色、眼鏡、帽子，存進 `mitu-profile.look` |
| `profile.html`＋`css/profile.css`＋`js/profile.js` | 個人頁（底部導覽「個人」）：3D 小人（點「改造型」到 avatar.html）、暱稱、名字（只存手機）、段位、累積成績、紀念章冊、歷史戰績（讀 `mitu-game-history`） |
| `js/game-boot.js` | 遊戲頁啟動檔：一打開就播開場動畫，同時在背景載入 `js/game.js`（地圖、3D、地點資料、離線地圖），選好隊員呼叫 `beginGame()` |
| `js/game-icons.js` | 遊戲小圖示（腳印、收集物、紀念章），大廳、遊戲、個人頁共用 |
| `js/vendor/three/` | Three.js 0.187.0（MIT） |
| `js/vendor/mediapipe/` | MediaPipe Tasks Vision 1.3.0（Apache-2.0）＋臉部模型 `face_landmarker.task`，第一次選照片才載入 |
| `js/vendor/maplibre/` | 地圖引擎 MapLibre GL JS 6.21.0（BSD-3，授權在同資料夾 `LICENSE.txt`）。ES module 版，`maplibre-gl-worker.mjs` 必須和主檔放在一起 |
| `data/game/` | 遊戲地點資料與地圖樣式（由 `scripts/build-game-data.mjs` 產生，⚠️ 不要手改）：`heritage.json` 古蹟／歷史建築／紀念建築／史蹟（文化部文化資產局）、`places.json` 文化地點與地標（交通部觀光署景點）、`oldshops.json` 老店家（OpenStreetMap，用店名關鍵字「老店、百年、古早…」或 1979 年以前開業篩選）、`map-style.json` 謎途配色的地圖樣式（OpenFreeMap positron 改色） |
| `scripts/build-game-data.mjs` | 整理遊戲資料的腳本，在自己電腦執行 `node scripts/build-game-data.mjs`；政府資料更新時重跑再推上去 |
| `scripts/osm-oldshops.py` | 產生老店家 `data/game/oldshops.json`：公開的 OSM 查詢伺服器（Overpass）常塞車，所以改下載 Geofabrik 台灣資料檔（約 330 MB，`*.osm.pbf` 已列入 `.gitignore`）在本機篩選，需要 `pip install osmium`；用法寫在檔案開頭。政府資料可用 `node scripts/build-game-data.mjs --skip-osm` 單獨更新 |

## 啟動動畫（模擬 App 開啟）

1. 點主畫面圖示 → iOS 先顯示 `icons/splash/launch-*.jpg`（純墨綠漸層，與 Logo 底色相同），避免白畫面閃一下
2. 網頁載入後，全螢幕墨綠漸層上的 Logo「M」一筆畫出來 → 左下空心圓、右下金點彈出 → 整個放大淡出，露出主畫面（約 2 秒）
3. 同一次開啟只播一次（用 `sessionStorage` 記錄），所以按「立即更新」重新整理後不會再播
- 程式碼：`index.html` 的 `<style>`（寫在 HTML 裡，第一個畫面就能顯示）和 `#splash` 區塊；結束時發出 `mitu:splashdone` 事件，輪播會重播第一張的進場動畫
- 啟動圖是用 Chrome 無頭模式依各 iPhone 尺寸截圖產生（10 種尺寸，見 `index.html` 的 `apple-touch-startup-image`）；啟動圖要等重新「加入主畫面」才會生效

## 頂部沉浸式輪播

- 版面參考 App Store 首頁：滿版漸層背景延伸到狀態列底下，中間是浮動圖示＋旋轉呼吸的點狀光環，下方小標／標題／副標＋可按的按鈕，最下面是頁碼點。
- **修改內容只要改 `js/app.js` 最上面的 `HERO_SLIDES` 陣列**（每張的文字、按鈕字、顏色 `c1`/`c2`/`accent`、圖示 `art`）。圖示畫在 `HERO_ART`。
- 每張停留 `HERO_DURATION` 秒（預設 5 秒），目前那顆頁碼點會跑進度條，跑完自動換下一張，最後一張回到第一張。
- 可左右滑動、點頁碼點切換；手指按住時暫停。
- 按鈕目前只跳「尚未實作」提示。
- 狀態列設為 `black-translucent`（白字），所以往下捲離開輪播後，`statusbar-shade` 會補上深綠底色讓時間、電量看得清楚。
- 下方內容是一張蓋在輪播上的米色圓角卡片（`.app`）。

## 分工與預覽網址（GitHub Pages）

兩個人各自在自己的分支開發，之後再合併回 `main`：

| 分支 | 負責人 | 預覽網址 |
|---|---|---|
| `main` | 合併後的正式版 | https://mckkkjese.github.io/mitu_webapp/ |
| `陳威中` | 陳威中 | https://mckkkjese.github.io/mitu_webapp/preview/chen/ |
| `何彥緻` | 何彥緻 | https://mckkkjese.github.io/mitu_webapp/preview/ho/ |
| `遊戲` | 遊戲開發 | https://mckkkjese.github.io/mitu_webapp/preview/game/ |

- 部署由 `.github/workflows/pages.yml`（GitHub Actions）負責：任何一個分支 push，就把所有分支最新的內容組成一個網站重新部署，約 1～2 分鐘。部署進度在 GitHub 的 Actions 分頁看。
- GitHub Pages 設定的來源（Source）是「GitHub Actions」，不是「Deploy from a branch」。
- 每個網址各有自己的 Service Worker 和快取（快取名稱帶網址範圍），互不干擾；在手機上可以分別「加入主畫面」成不同的 App。
- **分支要包含 `.github/workflows/pages.yml` 和新版 `sw.js`**（從 `main` 合併過來即可），否則推那個分支不會觸發部署，預覽也可能清掉別人的快取。
- 要新增分支預覽：在 `pages.yml` 的 `PREVIEWS` 和 `on.push.branches` 各加一行。

## 如何在 iPhone 上測試

1. 在電腦專案資料夾執行：`python3 -m http.server 8000`
2. iPhone 與電腦連同一個 Wi‑Fi，用 Safari 開 `http://<電腦的區網 IP>:8000`
3. 點分享 → 「加入主畫面」，從主畫面圖示開啟即為全螢幕 App

## 版本更新機制（快取秒開 + 跳出更新）

1. 打開 App → Service Worker 直接從快取回傳所有檔案，**瞬間啟動**（離線也能開）
2. 頁面一載入就馬上檢查 `sw.js` 有沒有變；從背景切回 App 時也會再檢查一次（iOS 主畫面 App 常是切回來而非重開）
3. 發現新版 → 背景下載新檔案到新快取 → 畫面底部跳出「有新版本囉｜稍後｜立即更新」
4. 按「立即更新」→ 新版接手、**刪除所有舊快取**、自動重新整理成新版；按「稍後」則下次開 App 會再提示

### ⚠️ 每次發布到 GitHub Pages 前必做

- **把 `sw.js` 最上面的 `VERSION` 改掉**（例如 `'2026.12.08-1'` → `'2026.12.08-2'`）。
  沒改的話瀏覽器判定沒有新版，使用者會一直停在舊快取。
- 有新增檔案（新頁面、圖片、JS）時，加進 `sw.js` 的 `ASSETS` 清單。
- 推上去後 GitHub Pages 約需 1 分鐘部署，之後打開 App 就會跳出更新提示。

## 待辦 / 尚未實作

- [ ] 任務、設定、地圖頁
- [x] 好友頁（`friends.html`，2026-12-08）
- [ ] 中間「開始遊戲」按鈕的遊戲流程（`遊戲` 分支進行中）
- [ ] 國家文化記憶庫老照片：API 金鑰必須綁固定 IP（伺服器才有），網頁 App 無法直接用，2026-12-09 決定先不接；之後有自己的伺服器再考慮
- [ ] 遊戲真人連線匹配（目前是 AI 隊員，需要後端）
- [ ] 段位、勝率、足跡改由真實資料驅動（目前為寫死的假資料）
- [x] 台灣地圖改用真實地圖資料繪製（2026-12-08）

## 修改紀錄

| 日期 | 修改者 | 內容 |
|---|---|---|
| 2026-12-07 | Claude | 依主畫面構思圖建立初版：`index.html`、`css/style.css`、`js/app.js`、`manifest.webmanifest`、`icons/`；加入 iOS「加入主畫面」相關 meta 與安全區域（瀏海／Home 條）處理；建立本紀錄檔 |
| 2026-12-08 | Claude | 新增版本更新機制：`sw.js`（快取優先秒開、`VERSION` 版本號、更新時刪舊快取）、`js/app.js` 註冊 SW 並在開啟／切回前景時檢查更新、`index.html` + `css/style.css` 新增「有新版本」提示卡片；目前 `VERSION = 2026.12.08-1` |
| 2026-12-08 | Claude | 換上官方 App Logo：以 `icons/icon-1024.png` 產生主畫面圖示、manifest 圖示與 favicon，移除舊的 `icons/icon.svg`；頁首 Logo 改畫成同造型 SVG；manifest 啟動底色改墨綠；`sw.js` 的 `VERSION` 升到 `2026.12.08-2` |
| 2026-12-08 | Claude | 主畫面頂部改成沉浸式輪播（參考 App Store 首頁排版）：4 張精選投影片、浮動圖示＋點狀光環動畫、可按的按鈕、會跑進度的頁碼點與自動播放；Logo 與地圖按鈕移進輪播頂部；狀態列改 `black-translucent` 並加捲動後的底色；下方內容改成圓角卡片；`sw.js` 的 `VERSION` 升到 `2026.12.08-3` |
| 2026-12-08 | Claude | 新增啟動動畫：全螢幕墨綠漸層＋Logo 一筆畫出、圓點彈出、放大淡出，同一次開啟只播一次；新增 iOS 啟動圖 `icons/splash/`（10 種 iPhone 尺寸）避免白畫面；動畫結束後重播輪播進場；manifest 底色改 `#2E6A4D`；`sw.js` 的 `VERSION` 升到 `2026.12.08-4` |
| 2026-12-08 | Claude | 兩人分支分工：新增 `.github/workflows/pages.yml`，Pages 改用 GitHub Actions 部署，main 在根網址、`陳威中`／`何彥緻` 分支在 `/preview/chen/`、`/preview/ho/`；`sw.js` 快取改成依網址範圍命名、只刪自己範圍的舊快取、根目錄不攔截 `/preview/`；`VERSION` 升到 `2026.12.08-5` |
| 2026-12-08 | Claude | 新增 `README.md`：列出 `陳威中`、`何彥緻` 分支與 `main` 的預覽網址、部署說明、發布新版方式（先推到 `main`） |
| 2026-12-08 | 何彥緻＋Claude | 啟動動畫改版（`何彥緻` 分支）：改成米色點點背景，腳印沿 Logo 的 m 路線走到終點 → 放大鏡出現搖一搖 → 變回金點 → Logo 跳一下 → 浮出「MiTu 謎途」與標語「讓迷路，成為一種樂趣。」→ 淡出；點一下可跳過、保險關閉時間改 7 秒，仍保留同一次開啟只播一次與 `mitu:splashdone` 事件；`icons/splash/` 10 張 iOS 啟動圖改成米色點點底；manifest `background_color` 改 `#F4ECDA`；`sw.js` 的 `VERSION` 升到 `2026.12.08-6` |
| 2026-12-08 | 何彥緻＋Claude | 「我的足跡」地圖改版（`何彥緻` 分支）：改用真實地圖資料（taiwan-atlas）繪製台灣輪廓；標出台北、桃園、新竹、苗栗、台中、彰化、南投、雲林、嘉義、台南、高雄、宜蘭、花蓮、台東、澎湖，金門與馬祖放左上小框，綠島、蘭嶼、小琉球只畫輪廓；移除舊的路線虛線、三個地標圖示與圖例；`sw.js` 的 `VERSION` 升到 `2026.12.08-7` |
| 2026-12-08 | 何彥緻＋Claude | 新增好友頁（`何彥緻` 分支）：獨立的 `friends.html`＋`css/friends.css`＋`js/friends.js`，新增共用卡通小人 `js/avatar.js`；功能有隊伍切換（家人隊／大學朋友隊）、邀請一起出發（選好友／路線／時間）、好友求救送提示、本週低碳排行榜（公里數／減碳量）、好友動態（按讚）、所有好友 → 共同足跡（共同城市與合照）、QR Code 加好友；`index.html` 的「好友」連到 `friends.html`，`js/app.js` 只攔截還沒做的頁籤；`sw.js` 加入新檔案到 `ASSETS`，`VERSION` 升到 `2026.12.08-8` |
| 2026-12-08 | 何彥緻＋Claude | 好友頁新增「建立新隊伍」：點「＋ 新隊伍」滑出建立頁，輸入隊伍名稱、選隊員（自己自動加入），建立後切換到新隊伍並顯示提示；自建隊伍存在瀏覽器 `localStorage`（key：`mitu-custom-teams`），重開 App 還在；同名隊伍會擋下；`sw.js` 的 `VERSION` 升到 `2026.12.08-9` |
| 2026-12-08 | 何彥緻＋Claude | 修正 `sw.js` 換頁 bug（`何彥緻` 分支）：原本開任何頁面都從快取回 `index.html`，導致 GitHub Pages 上點「好友」仍顯示主畫面；改成先找點的那一頁，網址是資料夾結尾才回 `index.html`，都沒有就上網抓；`VERSION` 升到 `2026.12.08-10` |
| 2026-12-08 | 何彥緻＋Claude | 新增設定頁（`何彥緻` 分支）：獨立的 `settings.html`＋`css/settings.css`＋`js/settings.js`，面板樣式沿用 `css/friends.css`；每一列點下去都有內容：編輯個人資料（暱稱）、我的卡通小人（膚色／髮色／衣服／偵探帽，即時預覽）、謎題難度（4 種）、YouBike／音效（開音效會播示範音）、位置分享／兒童安全模式／模糊路人開關、通知（4 種＋安靜時段）、語言（繁中，其他即將推出）、關於謎途（版本號、清除示範資料）、登出（確認視窗，示範）；設定存在 `localStorage`（`mitu-settings`、`mitu-profile`），好友頁會讀 `mitu-profile` 換成自己的暱稱與小人；`index.html`、`friends.html` 的「設定」連到 `settings.html`；`sw.js` 加入新檔案到 `ASSETS`，`VERSION` 升到 `2026.12.08-11` |
| 2026-12-08 | 何彥緻＋Claude | 段位分級＋QR Code 相機掃描（`何彥緻` 分支）：新增 `js/levels.js` 共用段位表（50 等、10 段位各 5 等：見習／巷弄／社區／街區／城鎮／城市／山海／環島／傳說偵探、謎途大師，含解鎖獎勵與經驗公式）；設定頁「編輯個人資料」新增「段位一覽」（目前段位與經驗進度、10 段位可展開看每一等），主畫面段位卡改成 Lv.8 並可點進 `settings.html#levels`；好友頁假資料改用等級數字換算段位；「我的條碼」改用 `js/vendor/qrcode.js`（MIT）產生真的 QR Code（內容是 `friends.html?addfriend=ID&n=暱稱&lk=小人樣子` 的網址，手機內建相機掃也能開），每支手機自動產生示範 ID（`mitu-my-id`）；「掃描好友」可開後鏡頭即時辨識（`js/vendor/jsQR.js`，Apache-2.0，第一次掃描才載入）或從相簿選照片，掃到後可加為好友並存在 `mitu-added-friends`；`sw.js` 加入新檔案，`VERSION` 升到 `2026.12.08-12` |
| 2026-12-08 | 何彥緻＋Claude | 新增附近頁 `nearby.html`＋`css/nearby.css`＋`js/youbike.js`（`何彥緻` 分支）：主畫面右上角「地圖」改成進入附近頁；用手機定位找最近 8 個 YouBike 站，顯示可借車輛（含電輔車）／可還空位、距離與步行時間，點站點開 Google 地圖步行導航；資料來源為 YouBike 官網全台站點 JSON（`apis.youbike.com.tw/json/station-yb2.json`），讀不到時改用臺北市開放資料；每 60 秒自動更新、可手動重新整理、可搜尋站名、沒定位權限時可選常用地點；`sw.js` 不再快取別的網站的資料（只留 Google 字型），避免 YouBike 數字被快取住，加入新檔案，`VERSION` 升到 `2026.12.08-13` |
| 2026-12-08 | 何彥緻＋Claude | 足跡地圖改成 22 縣市分區（`何彥緻` 分支）：新增 `js/counties.js`（taiwan-atlas 縣市邊界，MIT）與 `js/footprint.js`（足跡示範資料＋畫地圖，主畫面與地圖頁共用）；完成的縣市金黃色、去過還沒完成淺黃色、沒去過綠色；主畫面「我的足跡」改用新地圖並顯示「已點亮 N／22 縣市」，點地圖進新頁 `map.html`＋`css/map.css`＋`js/map.js`：點亮進度與低碳里程、可點的縣市地圖（下方滑出面板：去過的看解過的謎題與里程，沒去過的看推薦路線、低碳交通與加入想去清單 `mitu-wishlist`）、用 canvas 產生 IG 限動分享卡（可分享或下載）；徽章暫不做；`css/style.css` 加上地圖共用樣式（fp-）；`sw.js` 加入新檔案，`VERSION` 升到 `2026.12.08-14` |
| 2026-12-08 | 何彥緻＋Claude | 底部導覽改版（`何彥緻` 分支）：中間的金色圓鈕從「開始遊戲」改成「主頁」，圖示換成廟宇（符合在地主題），下方加「主頁」文字，`index.html`、`friends.html`、`settings.html` 三份導覽都改；「個人」分頁先變成尚未實作（之後做獨立個人頁）；主畫面移除勝率卡，原位置改成金色「開始遊戲」卡片（沿用 `playBtn`，遊戲流程尚未實作）；`js/app.js` 尚未實作的分頁改成跳提示；`css/style.css` 新增 `.home-tab`、`.card-play`，移除 `.play`；`sw.js` 的 `VERSION` 升到 `2026.12.08-15` |
| 2026-12-08 | 何彥緻＋Claude | 開始遊戲改成右下角浮動鍵＋選單（`何彥緻` 分支，參考 `陳威中` 分支的設計）：新增共用 `js/playmenu.js`，在主頁、好友、設定三頁自動加上金色「開始遊戲」浮動鍵（會上下浮動、外圈呼吸光暈），點開是選單：繼續冒險、附近的謎題（→ `nearby.html`）、掃描 QR Code、組隊解謎（→ `friends.html`），沒做的先提示尚未實作；主畫面的開始遊戲卡片改成打開同一個選單；`css/style.css` 加上浮動鍵與選單樣式；`sw.js` 加入新檔案，`VERSION` 升到 `2026.12.08-16` |
| 2026-12-08 | 何彥緻＋Claude | 主畫面的「開始遊戲」卡片改回原本的勝率卡（開始遊戲只留右下角浮動鍵）；`css/style.css` 移除 `.card-play` 樣式；`sw.js` 的 `VERSION` 升到 `2026.12.08-17` |
| 2026-12-08 | Claude | 新增 `遊戲` 分支預覽網址 https://mckkkjese.github.io/mitu_webapp/preview/game/：`pages.yml` 的 `PREVIEWS` 加上 `遊戲:game`、`on.push.branches` 加上 `遊戲`；GitHub Pages 環境開放 `遊戲` 分支部署；README 與本檔網址表同步更新（在 `遊戲` 分支） |
| 2026-12-08 | 陳威中＋Claude | 遊戲地圖頁（`遊戲` 分支）：主畫面頂部輪播高度從 `min(600px, 76svh)` 縮小到 `min(540px, 68svh)`；新增 `game.html`＋`css/game.css`＋`js/game.js`，用 MapLibre GL JS（放在 `js/vendor/maplibre/`）＋ OpenFreeMap 免費圖磚，地圖改成謎途配色（米色底、墨綠公園、金色主要道路）；標出四類地點：古蹟（文資局開放資料）、文化地點與地標（觀光署景點）、老店家（OpenStreetMap），點太密會合併成數量泡泡，上方可篩選類別，點地點從下方滑出卡片（照片、介紹、距離、Google 地圖步行導航、詳細資料連結、資料來源標示）；玩家位置用自己的卡通小人，沒定位權限時停在台南赤崁樓一帶；新增資料整理腳本 `scripts/build-game-data.mjs`（政府資料＋地圖樣式）與 `scripts/osm-oldshops.py`（老店家，從 Geofabrik 台灣 OSM 資料檔篩選）產生 `data/game/`，`.gitignore` 排除 `*.osm.pbf`；「開始遊戲」選單的「繼續冒險」與足跡地圖頁的開始遊戲按鈕都改成進入 `game.html`；`sw.js` 加入新檔案，`VERSION` 升到 `2026.12.08-18` |
| 2026-12-08 | 陳威中＋Claude | 修正 GitHub Pages 部署失敗（`遊戲` 分支的 `.github/workflows/pages.yml`）：GitHub 近期的問題會讓部署步驟找不到剛上傳的網站檔案（Found 0 artifact(s)），改成先等檔案出現在清單裡再部署，失敗時等 30 秒自動重試一次，並加上 `actions: read` 權限。⚠️ 每個分支用的是自己的 `pages.yml`，`main`、`陳威中`、`何彥緻` 合併前仍可能偶爾遇到同樣失敗 |
| 2026-12-09 | 陳威中＋Claude | 遊戲大改版（`遊戲` 分支）：① 3D 小人（`js/avatar3d.js`，Three.js）在地圖上走、面向行進方向，撿到的獅仔會跟著走；② 腳印改成金色台灣＋綠色 Logo 一步一步交替；③ 地圖內步行導航（FOSSGIS OSRM，免金鑰），導航面板顯示「幾公尺後左轉」，不再跳 Google 地圖；④ 路邊每天隨機出現老物件、謎題線索卡（集 5 張解一題）、小夥伴獅仔，走近自動撿，走到地點 30 公尺內拿記憶碎片；⑤ 離線地圖：`sw.js` 把看過的圖磚存進 `map-tiles:v1`（最多 4000 塊），可下載方圓 3 公里；⑥ 新頁 `avatar.html` 做我的 3D 小人（MediaPipe 照片分析＋手動微調），設定頁加入口；⑦ 開始遊戲選單新增「新遊戲」（自由探索 `game.html?mode=free`）；⑧ 國家文化記憶庫因 API 金鑰要綁固定 IP，決定不接老照片 |
| 2026-12-09 | 陳威中＋Claude | 遊戲化（`遊戲` 分支）：新增大廳 `js/game-lobby.js`：開場動畫 → 選 2 位 AI 隊員 → 匹配畫面（同時下載離線地圖、顯示進度）→ 出發，下方輪播小提示；拿掉返回鍵和「自由探索」標題，上方改成計分板（隊伍總分＋你和隊員各自分數，點開看排名、互動過的古蹟、解開幾題、收藏），右上齒輪是遊戲選單（繼續、地點篩選、下載離線地圖、做小人、退出、投降，退出／投降要按兩次確認）；AI 隊員在你走路時每 20～40 秒於附近「找到東西」加分；腳印改版：鏡頭拉近到 zoom 18.3、每 8 公尺一步，最近 60 步是圖示（越舊越淡）、更早的變成小圓點，走回同一處會取代舊腳印不再疊在一起，走過的導航路線會收掉；修正畫面很順（60fps）時每格移動太小被忽略、導致腳印／撿東西／導航都不動的 bug，存檔改成最多每 0.8 秒一次並在離開頁面時補存；`sw.js` 加入新檔案，`VERSION` 升到 `2026.12.09-2` |
| 2026-12-09 | 陳威中＋Claude | iPhone 主畫面 App 版面修正＋下方遊戲按鍵（`遊戲` 分支）：iOS 主畫面 Web App 的 `100vh`／`svh` 會算錯導致底部留白，改由 `game.js` 的 `fitScreen()` 量實際螢幕高度寫進 `--app-h`（standalone 時用 `screen.height`），地圖、大廳都用它；大廳原本用 flex 置中、內容太高時上半部被切掉，改成 `margin:auto` 可捲動，選隊員改兩欄、矮螢幕自動精簡；計分板往下移避開 Safari 頂部霧影。新增下方按鍵列：探索器（掃描 200 公尺、找出藏起來的東西並指出方向，冷卻 30 秒；每格路邊多 1 個隱藏物）、派獅仔（獅仔幫你叼回 150 公尺內最近的東西，獅仔越多冷卻越短）、蓋章（中間金色鈕，古蹟／老店 40 公尺內蓋紀念章 +30 分，可蓋時會發光，章冊在圖鑑）、圖鑑（計分板＋收藏）、任務（每日 3 項，完成 +100 分）；路邊東西改從圖磚道路資料貼路，鏡頭拉近也找得到；`sw.js` 的 `VERSION` 升到 `2026.12.09-3` |
| 2026-12-09 | 陳威中＋Claude | iPhone 修正＋個人頁＋照片小人改良（`遊戲` 分支）：① 所有頁面狀態列從 `black-translucent` 改成 `default`（不透明，theme-color 米色），解決 iOS 26 主畫面 App 頂部霧影和底部少一截留白；**已加到主畫面的要刪掉重新加入才會生效**；`fitScreen()` 改回用 `innerHeight`。② 遊戲頁改由 `js/game-boot.js` 啟動：開場動畫立刻出現，地圖引擎、3D、地點資料、離線地圖在播動畫和選隊員時背景載入，按出發後馬上進地圖（以前要等全部下載完才有畫面）；圖示拆到 `js/game-icons.js`；載入失敗時大廳會顯示錯誤和重新整理鍵。③ 新增個人頁 `profile.html`，底部導覽「個人」（index／friends／settings 都改連過去）；遊戲每一場記錄到 `mitu-game-history`（分數、距離、蓋章、碎片、隊員這場的分數、是否投降）。④ 照片做小人：原本膚色吸附到 5 個固定色票＋卡通陰影太深，導致大家都變深膚色、結果都一樣；改成直接取照片顏色（多點中位數、曝光修正）、排除背景色找髮色，並分析髮型（耳下／下巴／肩膀、頭頂、左右不對稱）、瀏海、眼型、眉毛粗細、嘴型（表情分數）、鬍子、方臉；3D 小人新增平頭、旁分、妹妹頭、方臉、鼻子、眉毛、4 種嘴型、3 種鬍子、瀏海，陰影調亮；色票增加。`sw.js` 加入新檔，`VERSION` 升到 `2026.12.09-4` |
| 2026-12-09 | 陳威中＋Claude | 依 iPhone 錄影修正（`遊戲` 分支）：① 錄影證實已安裝的 App 仍是透明狀態列（iOS 在加入主畫面時記住設定），所以改成兩種安裝都能填滿：`js/game-boot.js` 的 `fitScreen()` 偵測「主畫面 App＋頂部安全區>0＋螢幕高度−innerHeight≈安全區」就用全螢幕高度，遊戲頁所有 `position:fixed` 改成 `absolute`（iOS 畫不進底部那條），頁面 `overflow:clip` 並在被捲動時拉回（之前點按鈕會把整頁捲上去 249px）；② 頂部霧影：計分板上方那段改純色（霧影模糊純色看不出來）、計分板往下移到模糊範圍外；③ 按「新遊戲」卡 4 秒：iPhone 換頁會停在舊頁直到新頁畫出內容，新頁的字一開始全透明又同時編譯地圖引擎 → 選單點下立刻蓋上米色開場畫面（`js/playmenu.js`），大廳 HTML 先放標題，地圖引擎等第一格畫完才載入；④ 開場動畫下方顯示地圖準備百分比，動畫和地圖誰慢就等誰，選完隊員匹配動畫後直接進遊戲（拿掉進度條和出發鈕）；⑤ 照片做小人改用 MediaPipe 多類別人像分割（`js/vendor/mediapipe/selfie_multiclass_256x256.tflite`，16 MB，Google 官方，Apache-2.0）：從頭髮／皮膚／衣服像素取色，判斷髮型長短、瀏海、旁分、眼鏡、鬍子，也會帶入衣服顏色；`sw.js` 的 `VERSION` 升到 `2026.12.09-5` |
| 2026-12-09 | 陳威中＋Claude | ① iPhone 底部空白（不透明狀態列安裝）：從使用者截圖量出 iOS 26 在不透明狀態列模式下 innerHeight 少了一個狀態列（螢幕高度−innerHeight≈2 個狀態列），`fitScreen()` 加上這種情況（補回差距的一半）；遊戲選單最下面顯示實際畫面數字（內／螢幕／頂部安全區／採用高度）方便在手機上確認。② 照片小人：膚色亮度往明亮拉近一半、最低 0.6，不再變深；髮型／瀏海／鬍子改用開源 CLIP ViT-B/32（transformers.js 4.3.2 從 jsDelivr 載入、模型 `Xenova/clip-vit-base-patch32` 量化版 88 MB 從 Hugging Face 下載後快取；用 5 張測試臉比較過，Apple MobileCLIP-S0 幾乎全錯、ViT-B/16 較差），並判斷男女、配合人像分割（兩側有沒有頭髮、頭髮到不到下巴／照片底部）加權；文字向量預先算好放 `js/vendor/clip/text-embeds.json`，描述句在 `prompts.json`，改描述後在任一資料夾 `npm i @huggingface/transformers@4.3.2` 再 `node js/vendor/clip/make-embeds.mjs`（讀同資料夾的 prompts.json、輸出 text-embeds.json）。眼鏡改以人像分割為主。山羊鬍改成下巴尖角（圓球看起來像張嘴）。`sw.js` 的 `VERSION` 升到 `2026.12.09-6` |
| 2026-12-09 | 陳威中＋Claude | ① iPhone 遊戲頁底部空白：使用者截圖實測主畫面 App 回報 innerHeight 955、螢幕 874、頂部安全區 62，innerHeight 不可信，用它鎖高度才造成底部空白。改回和主頁一樣的排法：拿掉 JS 量高度（`--app-h`）、`overflow:hidden/clip` 和捲動重設，地圖與按鈕改回 `position:fixed; inset:0`，主畫面模式根元素 `min-height:100vh`；`game-boot.js` 只把數字（內／可視／螢幕／頂／地圖高度）顯示在遊戲選單最下面。② 小人更像本人：照片量眉毛顏色、粗細、傾斜、眉峰（`browColor/browThick/browTilt/browArch`），頭髮蓬度、頭頂高度、長度、分線（`hairVol/hairTop/hairLen/part`），3D 眉毛改成三段圓角弧形、長髮加兩側垂髮、平頭貼頭皮露出額頭、髮色壓暗；手動改眉毛／髮型時清掉對應的照片量測值。`sw.js` 的 `VERSION` 升到 `2026.12.09-7` |
| 2026-12-09 | 陳威中＋Claude | 點擊反應變慢：① 3D 小人（`avatar3d.js`）原本每秒 60 張持續重畫，改成站著不動時每秒 15 張、有轉動／走路／換造型才畫滿格，畫面被隱藏就不畫，解析度上限 2→1.75 倍；② 遊戲地圖收集物光暈原本每 0.12 秒改一次半徑、讓整張地圖不停重畫，拿掉呼吸動畫；③ 全站 `touch-action: manipulation`（不等點兩下放大的判斷），底部頁籤按下立刻縮小回饋。`sw.js` 的 `VERSION` 升到 `2026.12.09-8` |
| 2026-12-09 | 陳威中＋Claude | 全站改 React＋繪本風原型＋Liquid Glass：① 架構改成 React 19＋Vite＋Tailwind v4，原始碼在 `src/`（`src/index.html` 首頁、`src/quest.html` 關卡流程），**改完要先 `npm install`（第一次）再 `npm run build`**，會輸出到根目錄 `index.html`、`quest.html`、`assets/`，並自動把新檔名寫進 `sw.js` 的 ASSETS（`// @build-assets-start/end` 之間），建置結果要一起 commit。② **規則（使用者指定、最優先）：所有元件一律用 Liquid Glass**（bilalgursen/liquid-glass，MIT，複製在 `src/components/liquid-glass/`），共用包裝在 `src/ui/book.jsx`（`Btn`、`RoundBtn`、`Card`、`Tag`，用 `material="tinted"`＋原型色）。③ 配色照原型：鼠尾草綠 #CFE0D3、奶油白 #FBF7EE、深棕線 #4A3B32、珊瑚紅 #BF4733、森林綠 #3D6B55、芥末黃 #F2C661、薰衣草 #C9BCE3、天空藍 #BFDCEB（`src/theme.css`）。④ 畫面照原型 01～06：01 首頁迷霧地圖（`src/pages/Home.jsx`）、02 開始遊戲選單（`src/ui/PlayMenu.jsx`）、03 組隊與角色／04 解謎任務／05 拍照驗證／06 會合與結算（`src/pages/Quest.jsx`，網址 `quest.html#team/#puzzle/#photo/#result`）；底部導覽列改成 地圖／任務／▶／好友／個人。⑤ 繪本風地圖 `src/ui/BookMap.jsx`＋`data/game/book-style.json`（OpenStreetMap 真實道路改成奶油底、深棕描邊）；示範關卡「埤塘暗號」`src/data/quest.js` 用中原大學周邊真實地點，路線是 OSRM 算好的真實步行路線 1.62 km。插畫素材（A04、A06、A08、A09）還沒做，先放虛線位置。`sw.js` 的 `VERSION` 升到 `2026.12.09-9` |
| 2026-12-09 | 陳威中＋Claude | 新版（React）頁面在部分 iPhone 底部空白：沿用遊戲頁的修法，不用 `dvh`／innerHeight 算高度。`src/theme.css` 在主畫面 App 模式（`display-mode: standalone`）把 html、body 設 `min-height:100vh`；關卡流程頁（`src/pages/Quest.jsx`）外層改成 `position:fixed; inset:0` 貼滿螢幕、裡面自己捲動（原本 `min-h-dvh`）；首頁與開始遊戲選單本來就是 fixed 貼滿。`sw.js` 的 `VERSION` 升到 `2026.12.09-10` |
| 2026-12-09 | 陳威中＋Claude | 整個專案照繪本風原型重構（第一輪）：① **字體**全站換成 jf open 粉圓（Huninn，OFL，Google Fonts），原型用的圓體；所有 html 的字體連結、`src/theme.css`、`css/style.css`、`js/game-icons.js`、`js/map.js` 都改。② **配色**：舊頁面共用變數（`css/style.css` 的 `:root`）值換成原型色，並在檔尾加一段「繪本風＋玻璃」：卡片奶油白半透明玻璃＋深棕 2.5px 描邊＋底下實心厚度、主要按鈕珊瑚紅、小標籤選中芥末黃；React 的 Liquid Glass 元件（`src/ui/book.jsx`）也加上同樣的描邊和厚度、按鈕改圓角方形、按下會往下沉。③ **地圖**照素材圖「中原大學周邊：真實道路繪本風地圖」重調 `data/game/book-style.json`（底色淺鼠尾草、大路淺杏色、鐵路深棕白虛線、水和公園加描邊），遊戲頁 `js/game.js` 也改用這套。④ **主頁＝大地圖**（`src/pages/Home.jsx`）：全螢幕地圖＋迷霧（`src/ui/BookMap.jsx` 用 canvas 畫霧，走過的路、完成的關卡、自己附近、其他關卡路線才透出來），地圖上有多個關卡，進行中的「埤塘暗號」畫完整路線和阿公的紫色路線，其他關卡是旗子，點了跳出關卡卡片「加入這個關卡」；GPS 在關卡 3 公里內才用真實位置。⑤ **關卡資料**（`src/data/quest.js`）改成 `QUESTS` 陣列，地點全部是 OpenStreetMap 真實地點：埤塘暗號＝舊校門→普忠里福德祠→中原埤塘生態公園→恩惠堂（1.6 km），另有示範關卡「三口埤塘」「土地公巡禮」（謎題製作中），路線都是 OSRM 真實步行路線。⑥ 舊頁面（好友、個人、設定）的底部導覽改成和原型一樣：地圖／任務／開始／好友／個人，設定頁改從個人頁右上角進入；「繼續冒險」改進 `quest.html#puzzle`。尚未完成：好友、個人、設定、附近、足跡地圖、捏臉、遊戲頁還是舊的 HTML，只套了繪本風玻璃 CSS，之後逐頁改成 React＋Liquid Glass 元件。`sw.js` 的 `VERSION` 升到 `2026.12.09-11` |
| 2026-12-09 | 陳威中＋Claude | 重構第二輪：① **主頁＝遊戲地圖**：有 3D 小人、附近古蹟老店和可撿的東西，可以直接走（`src/main.jsx` 改放 `src/pages/GameScreen.jsx` 的 home 模式，遊戲引擎 `js/game.js` 加 `MITU_MODE='home'`：沒有大廳、不下載離線地圖）。② **迷霧**（新檔 `js/fog.js`）：主頁和遊戲頁共用，走過的地方存在 localStorage `mitu-fog`，霧外只看得到自己附近。③ **流程**：開始選單的「新遊戲」「組隊解謎」→ 組隊畫面（`quest.html?next=game#team`，照原型 03）→ 出發 → 原本的載入畫面（不再選隊員，`js/game-lobby.js` 的 `skipPick`）→ 遊戲地圖。④ 遊戲頁改成 React（`src/game.html`、`src/game.jsx`，建置輸出根目錄 `game.html`），畫面按鈕／卡片全部換 Liquid Glass 元件，id 不變讓遊戲引擎照常運作；舊的遊戲樣式放進 CSS layer `legacy`，優先權低於玻璃元件。⑤ 下方中間「蓋章」改成「**拍照驗證**」（原型 05 的畫面，通過後在附近地點蓋章，事件 `mitu-photo-ok`）。⑥ 地圖底色從綠色改**天空藍**（`data/game/book-style.json`）。尚未完成：好友、個人、設定、附近、足跡地圖、捏臉頁還是舊 HTML（只套繪本風 CSS），舊的 `css/style.css` 因為這些頁面還在用暫時不能整個刪。`sw.js` 的 `VERSION` 升到 `2026.12.09-12` |
| 2026-12-09 | 陳威中＋Claude | 拿掉所有元件的深棕黑框和底下實心厚度（使用者：黑框沒有玻璃感）。`src/ui/book.jsx`：奶油白／鼠尾草／天空藍的卡片和按鈕改用 Liquid Glass 的 clear 材質（透光、看得到後面模糊的地圖，染一層淡淡的顏色），珊瑚紅、芥末黃等彩色按鈕保留彩色玻璃，改成柔和同色陰影＋上緣亮光；`src/pages/GameScreen.jsx`（計分板、下方按鍵、各卡片）、`src/ui/PlayMenu.jsx`、`src/pages/Quest.jsx`（小地圖框、色塊、虛線框變淡）同步改；`src/theme.css` 的 book-card／book-btn／book-chip 與地圖標記（關卡旗子、地名牌、「我」）改成白色細亮邊＋柔和陰影；舊頁面共用的 `css/style.css`「繪本風＋玻璃」區塊同樣去黑框、改半透明模糊玻璃、按下改微縮。`sw.js` 的 `VERSION` 升到 `2026.12.09-13` |
| 2026-12-09 | 陳威中＋Claude | 導覽列照原型 01 改回奶油白：上一版的透光玻璃太透明，透出後面的鼠尾草綠，導覽列看起來是綠色。`src/ui/TabBar.jsx` 導覽列玻璃染 90% 奶油白、拿掉選中頁籤的底色塊，選中的那頁圖示和字是珊瑚紅、其他深棕；`src/ui/book.jsx` 奶油白卡片染色 50%→80%、奶油白按鈕 45%→75%（`Card` 可另外傳 `tint`）；遊戲頁下方按鍵列、計分板、各卡片（`src/pages/GameScreen.jsx`）和舊頁面的導覽列、卡片、按鈕（`css/style.css`）同樣加重奶油白。`sw.js` 的 `VERSION` 升到 `2026.12.09-14` |
| 2026-12-09 | 陳威中＋Claude | 導覽列統一＋只有目前頁籤是玻璃＋畫面降亮（使用者：主頁和好友頁的導覽列大小不一樣，偏好好友頁那種，但要加 Liquid Glass；不要每顆按鈕各自是玻璃；玻璃不要綠色；畫面太亮）。① `src/ui/TabBar.jsx` 重寫成好友頁的樣子：奶油白半透明底（模糊、白色亮邊、柔和陰影）、五格等寬、圖示＋字、中間浮起來的珊瑚紅「開始」圓鈕下面寫「開始」；只有目前那一頁是 Liquid Glass 透鏡（GlassTabs 選取透鏡，暖珊瑚色 `bg-coral/15`），圖示和字珊瑚紅，其他深棕。② 舊頁面（好友、個人、設定）改用同一個 React 導覽列：新增 `src/nav.jsx`（建置成固定檔名 `assets/mitu-nav.js`，會把頁面上的 `<nav class="tabbar">` 換掉）、`src/nav.css`（只有 Tailwind 變數和 class，不含基礎重設，不影響舊頁面排版）、顏色字體抽到 `src/tokens.css` 共用；`vite.config.js` 加 nav 入口。③ 遊戲頁下方按鍵列（`src/pages/GameScreen.jsx`）改成和導覽列同一種底，按鍵不再各自是玻璃，只有中間「拍照驗證」是珊瑚紅玻璃。④ 降亮：`data/game/book-style.json` 底色、住宅區、建物、水、公園、大路都加深一階；`js/fog.js` 迷霧從近白色改灰藍色。`sw.js` 的 `VERSION` 升到 `2026.12.09-15` |
| 2026-12-10 | 陳威中＋Claude | 「有新版本」提示改到畫面下方（導覽列和中間「開始」鈕上面），並列出改了什麼：`sw.js` 新增 `CHANGES` 更新內容清單（每版一筆，新的在最上面）和 `GET_INFO` 訊息；`src/ui/UpdateBanner.jsx` 問新版和目前版本的 sw，列出比目前版本新的每一筆（跳過好幾版會一次列出來；舊版 sw 不會回答時列最新一筆）。提示也加到遊戲頁（`src/game.jsx`）、關卡頁（`src/quest.jsx`）和舊頁面（好友、個人、設定，經 `src/nav.jsx`）。⚠️ 之後每次發新版：改 `VERSION`，並在 `CHANGES` 最上面加一筆使用者看得懂的更新內容。`sw.js` 的 `VERSION` 升到 `2026.12.10-1` |
| 2026-12-10 | 陳威中＋Claude | 遊戲改在主頁玩（使用者：開始遊戲後應該回主頁，遊戲按鍵放在主頁側邊）。`src/pages/GameScreen.jsx` 主頁模式：探索器、派獅仔、拍照驗證、圖鑑、任務改成右側直排（定位鈕上面，和導覽列同樣的奶油白半透明底，中間拍照驗證是珊瑚紅玻璃鈕），隨時可用；組隊頁按「出發」改到 `index.html?start=team`：主頁先跑原本的載入畫面（`js/game-boot.js` 看 `window.MITU_HOME_START`，不選隊員），之後進入「遊戲中」（sessionStorage `mitu-playing`）：上方「附近探索」卡片換成計分板和遊戲選單，底部導覽列照常；遊戲選單「退出遊戲」清掉遊戲中狀態回主頁（`js/game.js`）。`src/theme.css` 加主頁右側欄位置、載入畫面時藏起導覽列。大廳提示「按下方「探索器」」改成「按「探索器」」。`game.html`（遊戲頁）保留給關卡模式。`sw.js` 的 `VERSION` 升到 `2026.12.10-2`，`CHANGES` 加一筆 |
| 2026-12-10 | 陳威中＋Claude | ① 獅仔在小人旁邊玩：`js/avatar3d.js` 的 `createAvatarStage` 加 `roam` 選項（遊戲地圖用），小人站著時每隻獅仔自己決定下一件事：到附近亂跑、翻滾、跳、轉圈、坐著搖尾巴、追紅白小球並踢出去（球會滾、慢慢停、不跑出範圍）；小人走路時跑回身後排隊；新增 `stage.gather()` 讓所有獅仔跑回小人身後集合（Promise）。roam 時畫布從 190px 放大到 320px（`css/game.css` 的 `.gm-me3d.is-roam`），鏡頭視角同比例放大，小人大小和位置不變；有獅仔時每秒畫 30 張。`js/game.js` 派獅仔改成先集合、再衝出去叼東西。② 捏臉多樣性（這次不管照片準確度）：`js/avatar3d.js` 髮型 8→17（大波浪、雙馬尾、麻花辮、雙丸子、爆炸頭、刺蝟頭、飛機頭、龐克頭、光頭）、眉毛 3→9（平眉、柳葉眉、劍眉、八字眉、短眉、麻呂眉，`BROW_PRESET`）、嘴巴 4→11（歪嘴笑、貓咪嘴、吐舌頭、驚訝、嘟嘴、豐唇、難過）、眼型 2→6（閃亮大眼、貓眼、笑眼、瞇瞇眼），新增 `lip` 唇色、`eyeColor` 眼睛顏色、`blush` 腮紅、`freckles` 雀斑；`js/avatar-maker.js`／`avatar.html` 膚色 7→15、髮色 7→15（含粉紅、紫、藍、綠、橘）、衣服 6→12，加眼睛顏色、唇色兩排色票和腮紅、雀斑開關；從主頁遊戲選單進捏臉，返回回主頁。`sw.js` 的 `VERSION` 升到 `2026.12.10-3`，`CHANGES` 加一筆 |
| 2026-12-10 | 何彥緻＋Claude | `何彥緻` 分支改成「遊戲分支內容＋原本主題配色」版（和 `遊戲` 分支的繪本風做對照）：以 `遊戲` 分支 729fea7 為基礎，配色換回原本的米色點點底 `#F3EEE2`、墨綠 `#3E6B4F`、金 `#D9A04A`、文字 `#23302A`（`src/tokens.css` 的 sage／cream／line／coral／mustard 等改值，`css/*.css`、各頁 HTML、`src/` 內寫死的繪本色一起換；珊瑚紅主要按鈕改墨綠），字體換回 Noto Sans TC＋Noto Serif TC，遊戲地圖改用 `data/game/map-style.json`（原本謎途配色）、`js/fog.js` 迷霧改米色；`js/avatar3d.js`、`js/avatar-maker.js` 的角色顏色不動；重新 `npm run build`；`sw.js` 的 `VERSION` 升到 `2026.12.10-4` |
| 2026-12-10 | 何彥緻＋Claude | 地圖改回繪本風畫法並換成主題色（`何彥緻` 分支，所有地圖：組隊路線小地圖、主頁大地圖、遊戲中地圖）：`js/game.js`、`src/ui/BookMap.jsx` 改回用 `data/game/book-style.json`，該檔描邊 `#4A3B32`→墨綠 `#2F5A43`、地面 `#CBDFEA`→米色 `#F3EEE2`、住宅區→`#ECE4D2`、大路 `#F1CF93`→`#E8C887`、高速公路 `#F2C661`→金 `#D9A04A`，水維持淺藍；路線維持墨綠虛線、迷霧維持米色；重新 build；`sw.js` 的 `VERSION` 升到 `2026.12.10-5` |
| 2026-12-10 | 何彥緻＋Claude | 小頭像換成 3D 小人（`何彥緻` 分支）：新增 `js/avatar-portrait.js`，用 `js/avatar3d.js` 的 `buildAvatar` 在一個隱藏的 WebGL 畫布把小人拍成頭＋肩膀的大頭照（PNG，同外觀快取），自動換掉 `mituAvatar()` 的 2D 圖（好友頁隊伍、求救、排行榜、動態、設定、遊戲大廳等都適用，之後新增的頭像用 MutationObserver 自動換）；`js/avatar.js` 外層改成 `<span class="avatar avatar-wrap" data-mitu-look>`、2D 圖保留當備用（不支援 WebGL 時顯示）、並自動載入 `js/avatar-portrait.js`；2D 資料沒寫 hat 時 3D 也不戴帽子；`css/style.css` 加頭像樣式；`sw.js` 加入新檔案，`VERSION` 升到 `2026.12.10-6` |
| 2026-12-10 | 何彥緻＋Antigravity | 台灣主題「煙蒂」收集與環保兌換（`何彥緻` 分支）：① `js/game-icons.js` 新增 `sp-butt` 煙蒂圖示；② `js/game.js` 在每格道路上固定產生 2 根煙蒂（`t: 'butt'`），走近自動撿起（+15 環保分）、點按或派獅仔也能叼回、探索器也能偵測到，AI 隊友走路時也會偶爾撿煙蒂；③ 每日任務 `MISSION_POOL` 新增「撿 5 根煙蒂」；④ 圖鑑／計分板（`openBag`、`css/game.css`）新增「煙蒂環保兌換所」，可用撿到的煙蒂兌換「探索器＆獅仔立刻充能（2 根）」「謎題線索卡（3 根）」「召喚小夥伴獅仔（5 根）」「古早味冬瓜茶（6 根，+50 分）」「台味環保飲料提袋（10 根，+100 分）」；`sw.js` 的 `VERSION` 升到 `2026.12.10-7` 並加上 `CHANGES` |
| 2026-12-10 | 何彥緻＋Antigravity | 套用手繪淡彩去背插畫（`何彥緻` 分支）：將手繪速寫＋水彩淡彩版「地上煙蒂」「古早味冬瓜茶」「台味茄芷袋」去背縮圖存至 `icons/game/butt.png`、`tea.png`、`bag.png`（`160×160` 透明 PNG）；`js/game.js` 地圖上的 `sp-butt` 改載入 `icons/game/butt.png`（像直接躺在路面上），彈出提示與圖鑑「煙蒂環保兌換所」同步顯示三張手繪圖示並將環保袋改名為「台味茄芷袋」；`css/game.css` 新增 `.gm-redeem-ic` 縮圖樣式；`sw.js` 加入新圖檔到 `ASSETS`、`VERSION` 升至 `2026.12.10-8` |
| 2026-12-10 | 何彥緻＋Antigravity | 腳印簡化改版（`何彥緻` 分支，方案 A）：① `js/game-icons.js` 將原本的金色台灣＋綠底 M 方塊腳印，改為極簡淡墨綠左右小鞋印（無白邊）；② `js/game.js` 移除 `trail-old` 舊圓點圖層，地圖上只顯示最近 15 步（`RECENT_STEPS = 15`）並漸層淡出（0.58→0.05），左右腳步距縮小為 `0.45m`（圖鑑仍保留總腳印計數）；`sw.js` 的 `VERSION` 升至 `2026.12.10-9` 並加上 `CHANGES` |
| 2026-12-10 | 何彥緻＋Antigravity | 12 款 3D 小夥伴獅仔（`何彥緻` 分支）：① `js/avatar3d.js` 保留原版小獅仔與立體鈴鐺金獅仔，並新增 10 種台灣主題 3D 造型（安平劍獅、金門風獅爺、草帽探險獅、文青眼鏡獅、竹蜻蜓獅仔、台灣黑熊獅、珍珠奶茶獅、玉山小花獅、夜市墨鏡獅、茄芷環保獅），`BUDDY_STYLES` 共 12 款、`setCompanions` 上限改為 12；② `js/game.js` `MAX_BUDDIES` 改為 `BUDDY_STYLES.length`（12），撿到或兌換獅仔時顯示對應款式名稱；③ `sw.js` 的 `VERSION` 升至 `2026.12.10-10` 並加上 `CHANGES` |
| 2026-12-10 | 何彥緻＋Antigravity | 強化獅仔造型辨識度（`何彥緻` 分支）：`js/avatar3d.js` 將「珍珠奶茶獅」頭頂改為完整 3D 珍奶杯（杯身＋白色杯蓋緣＋一圈黑珍珠＋粗吸管），「茄芷環保獅」新增正面紅綠藍條紋領巾＋側背立體梯形茄芷托特包（含提把），並放大七星寶劍、黑熊 V 字胸毛、玉山大雛菊與竹蜻蜓等配件；`sw.js` 的 `VERSION` 升至 `2026.12.10-11` |
| 2026-12-10 | 何彥緻＋Antigravity | 獅仔全面在地化（`何彥緻` 分支）：`js/avatar3d.js` 將竹蜻蜓／眼鏡／草帽／小花／夜市墨鏡換成 5 款台灣代表造型——「原住民勇士獅」（紅黑圖騰頭帶＋雙白羽＋山豬牙項鍊）、「客家桐花獅」（藍衫＋大紅花布領巾＋油桐花）、「台中消波塊獅」（四腳水泥消波塊頭飾＋海線藍圍巾）、「東泉辣椒醬獅」（紅白綠瓶身＋尖嘴蓋＋紅白圍兜）、「台灣穿山甲獅」（層層棕鱗甲＋寬扁鱗片長尾＋尖吻），連同保留的原版／鈴鐺版與劍獅／風獅爺／台灣黑熊／珍奶／茄芷共 12 款；`sw.js` 的 `VERSION` 升至 `2026.12.10-12` |
| 2026-12-10 | 何彥緻＋Antigravity | 全台 22 縣市代表 3D 獅仔（`何彥緻` 分支）：`js/avatar3d.js` 的 `BUDDY_STYLES` 擴充至 24 款（保留原版小獅仔與鈴鐺金獅仔，並為全台 22 縣市各設計 1 款專屬 3D 造型：台北 101、新北天燈、基隆船長、桃園機師、新竹市貢丸、新竹縣客家桐花、苗栗草莓、台中消波塊＋東泉辣醬、彰化珍奶、南投玉山黑熊、雲林布袋戲、嘉義市火雞肉飯、嘉義縣阿里山櫻花、台南安平劍獅、高雄港都墨鏡、屏東茄芷環保、宜蘭三星蔥、花蓮原住民勇士、台東熱氣球、澎湖仙人掌天人菊、金門風獅爺、連江藍眼淚穿山甲），`MAX_BUDDIES` 同步為 24；`sw.js` 的 `VERSION` 升至 `2026.12.10-13` |
| 2026-12-10 | 何彥緻＋Antigravity | 社區常見款 vs 縣市限定款機制（`何彥緻` 分支）：① `js/avatar3d.js` 新增 4 款一般社區獅仔（超商小店員獅、巷口土地公獅、藍白拖環保獅、早餐店大冰奶獅），連同原版與鈴鐺版共 6 款社區款（`COMMUNITY_IDS`），加上 22 縣市限定款共 28 款，`setCompanions` 改支援依獅仔 ID 清單顯示；② `js/game.js` 新增 `COUNTY_CENTERS` 依玩家位置判斷所在縣市，路邊撿獅仔時優先出社區款、35% 機率解鎖當地縣市限定獅仔，收集清單存進 `save.buddyList` 並於圖鑑顯示；③ `sw.js` 的 `VERSION` 升至 `2026.12.10-14` |
| 2026-12-10 | 何彥緻＋Antigravity | 獅仔呆萌升級＋俏皮吐舌頭（`何彥緻` 分支）：`js/avatar3d.js` 放大雙眼並加上雙白色高光點、加重粉嫩大腮紅與圓潤臉頰，並為 10 款獅仔（鈴鐺金獅、藍白拖、早餐店、新竹貢丸、苗栗草莓、彰化珍奶、嘉義火雞肉飯、嘉義櫻花、屏東茄芷、宜蘭三星蔥、台東熱氣球等）加上粉紅小舌頭（`tongue: true`）；`sw.js` 的 `VERSION` 升至 `2026.12.10-15` |
| 2026-12-10 | 何彥緻＋Antigravity | 新增 Blender `.glb` 匯出腳本（`何彥緻` 分支）：新增 `scripts/export-lions-glb.mjs`（純 Node 執行 `node scripts/export-lions-glb.mjs`），可將 `js/avatar3d.js` 的 28 款 3D 獅仔匯出成標準 glTF 2.0 `.glb` 檔（含個別 28 隻與 `ALL_28_獅仔排排站.glb`）至 `exports/lions/`（`.gitignore` 排除 `exports/`） |
| 2026-12-10 | 何彥緻＋Antigravity | 新增「獅仔收藏庫」與影子剪影（`何彥緻` 分支）：① `js/avatar3d.js` 新增 `renderBuddyThumbnails()` 用單一離屏 WebGL 畫布拍出 28 款 3D 獅仔縮圖並快取；② `src/pages/GameScreen.jsx` 新增 `#gmLionDex` 收藏庫面板（含全部 28／一般社區 6／縣市限定 22 分頁篩選）；③ `js/game.js` 與 `css/game.css` 在圖鑑加入「打開獅仔收藏庫」入口，已收集顯示 3D 彩色縮圖與名稱，未解鎖的縣市／社區款先以黑色剪影＋「？」代替並提示前往對應縣市解鎖；④ 重新 `vite build` 輸出至根目錄並自動更新 `sw.js` 建置資源，`VERSION` 升至 `2026.12.10-16` |
| 2026-12-10 | 何彥緻＋Antigravity | 新增 25 km/h 測速安全保護機制（`何彥緻` 分支）：`js/game.js` 於 `startGps()` 即時計算平滑移動時速（優先讀 `coords.speed`，無則由前後定位距離／時間推算），超過 `SPEED_LIMIT_KMH = 25` km/h（考量 YouBike 電輔車 25～30 km/h 與防範汽機車騎乘事故）即顯示紅色安全警告橫幅（`css/game.css` `.gm-speed-warn`），並暫停計步、迷霧點亮、腳印、路邊煙蒂／老物件／獅仔自動撿取及探索器／派獅仔／蓋章操作；降回 25 km/h 以下穩定 2 秒後自動恢復；`sw.js` 的 `VERSION` 升至 `2026.12.10-17` |
| 2026-12-10 | 何彥緻＋Antigravity | 對齊育秀盃企劃書新增四大功能（`何彥緻` 分支）：① **減碳換算（kg CO₂e）**：`js/game.js` 與 `js/profile.js` 以同距離改開汽車 `0.21 kg CO₂e/km` 為基準，於計分板（累積／本趟減碳）與個人頁顯示；② **20 秒在地語音導覽**：`src/pages/GameScreen.jsx` 地點卡片新增 `#gmAudio`「聽在地故事」按鈕，`js/game.js` 以 `window.speechSynthesis`（`zh-TW`）朗讀介紹，蓋章／拍照過關亦自動播報；③ **步行安全大字導航**：`#gmNav` 新增 `#gmSafeNav`「大字安全」開關（`css/game.css` `body.is-safe-nav`），放大轉彎箭頭與距離字體、淡化地圖並顯示「步行中請注意路況，少低頭看手機」；④ **任務欄位擴充**：`MISSION_POOL` 新增「減碳 0.20 kg CO₂e」「聽 1 次在地語音故事」「開啟 1 次安全大字導航」；重新 `vite build` 並將 `sw.js` `VERSION` 升至 `2026.12.10-18` |
| 2026-12-10 | 何彥緻＋Antigravity | 新增底部導覽列「任務」分頁（`何彥緻` 分支）：新增 `src/missions.html`、`src/missions.jsx`、`src/pages/Missions.jsx`，於 `vite.config.js` 加入 `missions` 入口並於 `src/ui/TabBar.jsx` 連往 `missions.html`；頁面顯示低碳環保成果（累積減碳 kg CO₂e、撿煙蒂數、獅仔收藏 `N / 28`）、與 `mitu-game.daily` 同步的今日每日任務進度條，以及村里實境解謎關卡清單（`QUESTS`）；重新 `vite build` 輸出 `missions.html` 並將 `sw.js` 加入 `./missions.html`、`VERSION` 升至 `2026.12.10-19` |
| 2026-12-10 | 何彥緻＋Antigravity | 新增「解鎖新獅仔 3D 慶祝動畫頁」（`何彥緻` 分支）：① `js/avatar3d.js` 為全部 28 款 `BUDDY_STYLES` 加上台灣味短介紹（`bio`），並新增 `createBuddyUnlockStage()`：前 0.7 秒以黑色 3D 剪影旋轉、隨後爆開光芒與星星粒子切換全彩並跳躍轉圈（支援手指 360° 拖曳）；② `src/pages/GameScreen.jsx`、`js/game.js`、`css/game.css` 新增 `#gmUnlock` 慶祝彈層（含縣市／社區標籤、收藏庫進度條 `N / 28`、「收進隊伍」／「打開收藏庫」按鈕、Web Audio 音效與震動），僅首次解鎖播大動畫、重複遇到維持輕量小彈窗；③ 重新 `vite build`，`sw.js` `VERSION` 升至 `2026.12.10-20` |
| 2026-12-10 | Antigravity | 全面修復液態玻璃重疊破圖與頁籤／導覽列遮擋，並同步 `何彥緻` 與 `陳威中` 分支：① `src/components/liquid-glass/glass-layer.tsx`：玻璃 `<canvas>` 加 `data-glass-skip` 防止互相拍進快照，並自動以最近 `[data-glass-backdrop]` 為背景根節點，避免全螢幕覆蓋層（`PlayMenu`、`Photo`、`Missions`、`Quest`）拍到上一頁或底層導覽列；② `src/ui/TabBar.jsx` 加 `data-glass-skip` 與淡出過渡；③ `src/ui/book.jsx` 的 `Tag`、`src/ui/PlayMenu.jsx` 選項鈕、`src/pages/GameScreen.jsx` 面板內關閉／操作鈕與 `src/pages/Quest.jsx` 卡片內小格移除巢狀玻璃疊加；④ `css/style.css` 移除全螢幕容器 `.fr-panel`、`.mp-sheet` 的半透明毛玻璃與圓角（改套 `.mp-sheet-box`），徹底解決跨頁透出破圖；⑤ 統一全站 z-index 與避讓：`css/friends.css` `.fr-panel` 提至 `z-index: 45`（蓋過導覽列 `z-30` 與狀態列）、`.fr-main` 底部留白加高；`css/game.css` 與 `src/theme.css` 將 `.gm-sheet` 提至 `z-index: 40`（`.gm-menu: 42`）並改外框 `overflow: hidden`＋`.gm-body` 內捲（液態玻璃不再隨內容捲動錯位），開啟面板或 `PlayMenu` 時自動淡出導覽列與右側按鈕，主頁 `.gm-nav` 抬高至 `118px` 避開凸起開始鈕；⑥ `js/game.js` 補齊所有面板互關（含 `closeDex()`）並在滑入完成後派發 `glass-measure` 重測玻璃；⑦ `src/missions.jsx` 補掛 `<PlayMenu />`，`src/nav.jsx` 舊頁統一改用 React 全螢幕 `<PlayMenu />`；⑧ `vite build` 重建並將 `sw.js` `VERSION` 升至 `2026.12.10-21` |
| 2026-12-10 | 何彥緻＋Antigravity | 新增五合一慶祝與角色互動動畫（`何彥緻` 分支）：① `js/avatar3d.js` 新增 `triggerAction()`、`js/profile.js` 個人頁點擊 3D 小人／獅仔會跳躍、轉圈或揮手；② `src/pages/GameScreen.jsx`、`js/game.js`、`css/game.css` 新增 `#gmCelebrate` 慶祝彈層支援：**蓋章砰蓋下**（`celebrateStamp`）、**煙蒂兌換手繪好禮開箱**（`celebrateRedeem`）、**首次踏入新縣市點亮通知**（`celebrateCounty`）、以及遊戲選單「**本趟結算慶祝**」（`celebrateSummary`，3D 小人與獅仔排排站跳躍＋減碳／分數數字滾動＋一至三星）；③ 重新 `vite build`、`sw.js` `VERSION` 升至 `2026.12.10-22` |
| 2026-12-10 | 何彥緻＋Antigravity | 新增大眾運輸辨識與 Web 體感活動偵測（企劃書 2-3、3-4）：① 新增 `js/transit.js` 實作 `DeviceMotionEvent` 3 秒滑動視窗步頻／震動判讀、交通部 TDX OAuth2 公車即時位置（`Bus/RealTimeByFrequency`）與台灣主要捷運走廊比對、以及評審 Demo 模擬模式；② `js/game.js`、`css/game.css`、`src/pages/GameScreen.jsx` 整合四態移動判讀（步行／單車／大眾運輸／超速鎖定）、綠色大眾運輸減碳護航條（依實際搭乘距離累積 `transitCo2`）與「大眾運輸與體感辨識」設定彈窗；③ `sw.js` 快取 `js/transit.js` 並升至 `2026.12.10-23` |
| 2026-12-10 | 何彥緻＋Antigravity | 新增四大純前端互動功能：① `js/ar-photo.js` 實作 AR 相機與 3D 獅仔／小人實景合照合成（`getUserMedia`＋透明 Three.js 畫布拖曳縮放＋浮水印下載／分享），並於地點卡片與遊戲選單加入入口；② `js/share-card.js` 實作「謎途減碳戰報」720×960 Canvas 圖卡生成與 `navigator.share()`，串接個人頁（`profile.html`、`js/profile.js`）與結算慶祝；③ `js/game.js` 串接 YouBike 2.0 即時站點圖層（方圓 2.5 km 顯示可借車輛與電輔車數量，點選可導航）；④ `js/sfx.js` 實作全站繪本風 Web Audio 合成音效庫並於 `js/settings.js` 開啟預設總開關；`sw.js` 升至 `2026.12.10-24` |
| 2026-12-10 | 何彥緻＋Antigravity | 修復 `js/avatar-portrait.js` 匯出 `portraitOf` 供 `js/share-card.js` 使用並將 `sw.js` 升至 `2026.12.10-25`（已實機瀏覽器驗證 6 項功能全數通過、0 JS 錯誤） |
| 2026-12-10 | 何彥緻＋Antigravity | 移除新增介面、按鈕、AR 合照、大眾運輸提示與減碳戰報圖卡中的所有 emoji（`src/pages/GameScreen.jsx`、`profile.html`、`js/game.js`、`js/ar-photo.js`、`js/share-card.js`、`js/transit.js`），統一維持原本謎途模板風格；`sw.js` 升至 `2026.12.10-26` |
| 2026-12-10 | 何彥緻＋Antigravity | 修復手機版全站實測發現的破圖與排版問題：① `css/game.css` 修正 `.gm-board li > span:not(.avatar)` 解決計分板 3D 頭像被拉成橢圓、`.gm-actions` 換行與按鈕內距解決「聽在地故事」貼邊、`.gm-dock` 與 `.maplibregl-ctrl-bottom-right` 避讓；② `css/profile.css`、`profile.html`、`css/friends.css` 改為 3×3 整齊戰績格、套用 `.pf-share-btn` 圓角主色按鈕並上移 toast；③ `js/game.js` 修正 `navigator.vibrate` 未互動前呼叫警告、AR 選單顯示中文縣市名稱、語音導覽加入提示；`sw.js` 升至 `2026.12.10-27` |
| 2026-12-10 | 何彥緻＋Antigravity | 修復 js/game.js 在地語音導覽（speakStory）無聲問題：預載並挑選 zh-TW/中文語音、避開 Chrome 同幀 cancel() 吞音 bug、保留 currentUtterance 並補上停止／錯誤提示；sw.js 升至 2026.12.10-28 |
| 2026-12-11 | Antigravity | 合併 `陳威中` 與最新 `何彥緻` 分支並大幅擴充本地快取加速換頁：① `sw.js` 升級為三層持久化快取架構：新增跨版本保留的 `STATIC_CACHE`（MapLibre、Three.js、全台地點 JSON、Google Fonts 字型，不隨 `VERSION` 更新刪除，其中地點 JSON 與 Google Fonts CSS 採 Stale-While-Revalidate）、`IMG_CACHE`（外部古蹟／景點照片，上限 120 張）、`TILE_CACHE` 上限提至 6,000 塊且 OpenFreeMap `/planet` 改為 Stale-While-Revalidate 秒開地圖；新增 `WARM_CACHE` 背景預熱指令；② `src/ui/UpdateBanner.jsx` 在 SW 就緒後主動申請 `navigator.storage.persist()` 並在瀏覽器閒置時派送 `WARM_CACHE` 預抓大型資源；③ `src/ui/TabBar.jsx` 掛載後自動以 `<link rel="prefetch">` 預載其餘主分頁 HTML；④ `js/avatar-portrait.js` 將拍好的 3D 小人頭像（WebP 優先，192px，最多 24 張）持久化至 `localStorage`（`mitu-portrait-cache:v1`），換頁免重啟 WebGL 立即顯示；⑤ `vite build` 重建並將 `sw.js` `VERSION` 升至 `2026.12.11-1`，同步推送至 `何彥緻` 與 `陳威中` 分支 |
| 2026-12-12 | Antigravity | 整併 `陳威中`／`何彥緻` 為 `探險風` 分支（刪除舊分支、更新 `.github/workflows/pages.yml` 部署 `/preview/explore/` 與 `README.md`），並完整串接 Firebase（專案 `mitu-webapp-tw`）：① 啟用 Firebase Auth（Google 登入＋Email/密碼）與 Cloud Firestore（`asia-east1`）並部署安全規則 `firestore.rules`（`.firebaserc`、`firebase.json`、`js/firebase-app.js`）；② 新增玩家／商家登入與註冊頁（`login.html`、`css/login.css`、`js/login.js`）：詢問身份，玩家直接進遊戲，商家需填寫負責人／商店資料／在地故事／綠色友善與優惠意願，並上傳 1～2 張商店所有權佐證證明送後台審查（支援審核狀態追蹤與退回補件）；③ 新增隱藏管理員後台（`admin.html`、`css/admin.css`、`js/admin.js`），入口藏在「個人 → 設定 → 關於謎途 → 版本連按 5 下」（`settings.html`、`js/settings.js`），預設帳密 `admin` / `password`，支援調整本機與雲端玩家所有遊戲物品數量與等級（Lv.1～50、經驗、煙蒂、12 種老物件、線索、謎題、28 款獅仔圖鑑、紀念章、記憶碎片、里程）及審查商家申請；④ `js/levels.js` 改讀 `mitu-level`、`profile.html`/`js/profile.js`/`js/game.js`/`src/ui/PlayMenu.jsx` 串接登入狀態與雲端同步；⑤ `vite build` 重建，`sw.js` 加入新檔並升至 `2026.12.12-1` |
| 2026-12-12 | Antigravity | 登入流程與設定頁帳號管理優化（`探險風` 分支）：① `js/firebase-app.js` 登入成功時同步寫入 90 天瀏覽器 Cookie（`mitu_account`），登出時清除；② `src/index.html` 於 Logo 進場動畫結束後檢查 `mitu_account` Cookie：已有帳號則直接進遊戲（未核准商家導向審查狀態頁），首次進入無帳號則自動導向 `login.html`（支援訪客試玩 `?guest=1`）；③ `settings.html`、`js/settings.js` 新增「帳號管理」子頁面（顯示帳號信箱、玩家／商家身份、自動登入 Cookie 狀態、手動雲端同步、切換帳號與登出）；④ `vite build` 重建，`sw.js` 升至 `2026.12.12-2` |
| 2026-12-12 | Antigravity | 修復手機端 Web App 重複要求登入無法進入的問題（`探險風` 分支）：① `js/firebase-app.js` 明確啟用 `browserLocalPersistence`、修正 Google 登入避免在手機跨網域下誤觸 `signInWithRedirect` 被 iOS ITP 封鎖，並於 `ensureUserDoc()` 優先寫入本機快取與 `mitu_account` Cookie；② `js/login.js` 於 `watchAuth()` 偵測到既有 Firebase 登入狀態時自動補寫 Cookie 並導向遊戲／商家審查頁（加 `routing` 鎖防重複觸發），若瀏覽器阻擋跨站跳轉則給予改用 Email 登入之明確提示；③ 同步修正 `firestore.rules` 相容數字時間戳與商家完整欄位並部署；`sw.js` 升至 `2026.12.12-3` |
| 2026-12-12 | Antigravity | 強化手機 PWA 登入體驗與自動更新（`探險風` 分支）：① `js/login.js` 載入時主動偵測新版 Service Worker 並自動 `SKIP_WAITING` 重載，解決手機端停在舊版快取登入頁無法更新的問題；② 偵測 iOS 主畫面 App（`standalone`）提示 Google 彈窗受限改用 Email 登入；③ `css/login.css` 補上 `[hidden] { display: none !important; }` 修正切換登入分頁時暱稱欄未隱藏；`sw.js` 升至 `2026.12.12-4` |
| 2026-12-12 | Antigravity | 修復管理員後台（`css/admin.css`）`.ad-panel` 的 `display: flex` 蓋過 `[hidden]` 導致無法切換「商家審查」「會員清單」分頁：補上 `.ad-page [hidden] { display: none !important; }`；`sw.js` 升至 `2026.12.12-5` |
| 2026-12-12 | Antigravity | 主頁上方改為玩家資料卡（`src/pages/GameScreen.jsx`）：移除原本「附近探索／霧裡還沒去過」提示條，改由 `PlayerTopCard` 顯示玩家 3D 頭像、名稱、等級與段位（同步 `mitu-level`）、持有獅仔數（`N/28`）、已解謎題、蓋章數與累積減碳量，點擊卡片可直達個人頁；`vite build` 重建並將 `sw.js` 升至 `2026.12.12-6` |
| 2026-12-12 | Antigravity | 完整玩家存檔雲端上傳＋管理員一鍵恢復修改前數據（`探險風` 分支）：① `js/firebase-app.js` 新增 `collectLocalSaveBundle()` 完整打包 `level`/`xp`/`profile`/`game`/`history`/`settings`/`customTeams`/`addedFriends`/`wishlist` 上傳並雙向同步 Firestore `users/{uid}`；② `admin.html`、`css/admin.css`、`js/admin.js` 調整本機或雲端存檔時自動將完整存檔上傳雲端，並先備份修改前快照至雲端 `backupBeforeAdmin` 與本機，新增「恢復修改前數據」按鈕可一鍵還原；③ 更新並部署 `firestore.rules` 允許完整存檔欄位並保護 `backupBeforeAdmin` 僅管理員可寫；`sw.js` 升至 `2026.12.12-7` |
| 2026-12-12 | Antigravity | 新增探險背包系統＋全站改為「香檳金屬漸變（Champagne Slate）」並保留原始配色可一鍵切換（`探險風` 分支）：① 新增 `js/theme.js` 與 `css/theme-champagne.css`（同步整合至 `src/theme.css`、`src/nav.css` 及全站 12 個 HTML 頁面），採用附圖香檳金屬絲綢漸變色票（`#F9F5EB` → `#E2D4B7` → `#8B8780` → `#242321`），所有覆寫皆限定於 `html[data-theme="champagne"]`，原始經典配色完整保留；於 `settings.html`/`js/settings.js` 新增「外觀配色」子頁可一鍵在香檳金屬漸變與經典繪本探險風間切換；② `src/pages/GameScreen.jsx`、`css/game.css`、`js/game.js` 新增「背包」按鈕與 `#gmBackpackSheet` 四分頁背包面板（道具／老物件／裝備好禮／章冊碎片），實作新手補給、消耗道具使用（探索雷達充能器、雙倍經驗香氛 15 分鐘 2× 加成、幸運探險羅盤召喚 2 個附近寶盒與線索、線索放大鏡、古早味冬瓜茶）、台味茄芷袋裝備 +10% 積分加成、老物件重複鑑定換經驗與寶盒 45% 機率掉落道具，存檔自動隨 `mitu-game` 同步至雲端；③ `vite build` 重建並將 `sw.js` 升至 `2026.12.12-8` |
| 2026-12-12 | Antigravity | 全站預設配色切換為「京都抹茶漸變（Kyoto Matcha）」（`探險風` 分支）：更新 `js/theme.js`、`css/theme-champagne.css`、`src/theme.css`、`src/nav.css`、`js/settings.js`，以附圖色票 `#F5F3E8` → `#C9CFAF` → `#68734A` → `#252A18` 建立抹茶晨光漸層並設為預設，同時於「設定 → 外觀配色」完整保留「香檳金屬漸變」與「經典繪本探險風」三款主題可隨時一鍵切換；`vite build` 重建並將 `sw.js` 升至 `2026.12.12-9` |
| 2026-12-12 | Antigravity | 主頁拍照驗證按鈕位置調整（`探險風` 分支）：① `src/pages/GameScreen.jsx` 移除主頁右側直排的「拍照驗證」按鈕（僅 `game.html` 下方橫排保留），並監聽 `mitu-open-photo` 開啟拍照驗證視窗；② `src/ui/TabBar.jsx` 偵測主頁開始遊戲狀態（`mitu-playing`／`body.gm-playing`），未開始時中間維持「開始」按鈕，開始遊戲後自動變身為「拍照驗證」（含 `#gmStamp` 脈動提示與相機圖示）；③ `js/game.js` 加上 `$('gmStamp')?.classList.toggle` 防呆、`src/theme.css` 補上 `.mitu-tabbar #gmStamp.is-ready` 動畫；`vite build` 重建並將 `sw.js` 升至 `2026.12.12-10` |
| 2026-12-12 | Antigravity | 重構手機端與 PWA Web App Google 登入流程（`探險風` 分支）：① 新增 `hosting-bridge/auth-bridge.html` 並透過 `firebase.json` 部署至 Firebase Hosting（`https://mitu-webapp-tw.firebaseapp.com/auth-bridge.html`），採同源 `signInWithRedirect`＋`getRedirectResult` 取得 Google `idToken`/`accessToken` 後僅導回白名單來源（`mckkkjese.github.io`、`localhost`）並以 URL `#hash` 傳遞；② `js/firebase-app.js` 新增 `startGoogleBridgeLogin()` 與 `consumeBridgeGoogleLogin()`（立即以 `history.replaceState` 清除 hash 並呼叫 `signInWithCredential` 登入 Firebase），手機／PWA 預設走同源橋接頁、桌機彈窗被封鎖時亦自動降級至橋接頁，徹底解決 Safari ITP 跨站封鎖與 iOS 主畫面 PWA 彈窗隔離問題；③ `js/login.js` 優先消費橋接憑證並自動分流進入遊戲；`sw.js` 升至 `2026.12.12-11` |
