/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 遊戲頁的啟動檔（game.html 只載入這一支）
  為什麼要分開：地圖引擎（MapLibre）＋3D 引擎（Three.js）＋地點資料加起來好幾 MB，
  以前要全部下載完開場動畫才出得來，按「開始遊戲」會卡很久。
  現在這支很小，一打開就播開場動畫；同時在背景 import('./game.js') 把引擎、地圖、地點資料、離線地圖都載好，
  播動畫、選隊員的時間剛好拿來載入。
*/
import { runLobby } from './game-lobby.js';
import { iconUrl } from './game-icons.js';

/* ---------- 螢幕高度 ----------
  不再用 JS 量高度：iPhone 主畫面 App 回報的 innerHeight 不可信（2026-12-09 實測 955，螢幕才 874），
  用它鎖高度反而讓底部畫不出來。現在和主頁一樣交給 CSS（position:fixed＋inset:0）。
  這裡只把數字記下來，顯示在遊戲選單最下面，方便之後在手機上排查。 */
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top,0px)';
document.documentElement.appendChild(safeProbe);
window.mituScreenInfo = '';
function screenInfo() {
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const map = document.getElementById('gmMap');
  const mapH = map ? Math.round(map.getBoundingClientRect().height) : 0;
  window.mituScreenInfo = `畫面：內 ${innerHeight}／可視 ${Math.round(visualViewport?.height || 0)}／螢幕 ${screen.height}／頂 ${safeProbe.offsetHeight}／地圖 ${mapH}${standalone ? '（主畫面）' : ''}`;
  const el = document.getElementById('gmScreenInfo');
  if (el) el.textContent = window.mituScreenInfo;
  dispatchEvent(new Event('mitu-fit'));
}
screenInfo();
addEventListener('resize', screenInfo);
addEventListener('orientationchange', () => setTimeout(screenInfo, 300));
addEventListener('pageshow', screenInfo);
document.addEventListener('click', (e) => { if (e.target.closest('#gmMenuBtn')) screenInfo(); });

const params = new URLSearchParams(location.search);
const MODE = window.MITU_MODE === 'home' ? 'home' : (params.get('mode') === 'free' ? 'free' : 'quest');
sessionStorage.setItem('mitu-game-mode', MODE);
// 從「組隊」頁按出發進來（?from=team）：已經選好隊伍，大廳只播載入畫面，不再選隊員
const FROM_TEAM = params.get('from') === 'team';

// 在背景載入遊戲本體（地圖會在大廳底下先建好）。
// 等開場畫面先畫出第一格再開始：地圖引擎很大，一開始就編譯會拖慢第一個畫面
const gameP = new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60))).then(() => import('./game.js'));

const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const profile = readJSON('mitu-profile') || {};
const savedTeam = (readJSON('mitu-game') || {}).team || [];

function fail(e) {
  console.error(e);
  const tip = document.querySelector('.lb-tip');
  if (tip) tip.textContent = '遊戲載入失敗，請確認網路後重新整理';
}

if (MODE === 'home' && !window.MITU_HOME_START) {
  // 主頁：沒有大廳，地圖載好就直接開始（小人、附近地點、迷霧）
  document.getElementById('gmLobby').hidden = true;
  document.body.classList.remove('lobby-open');
  gameP.then(async (g) => { await g.lobbyLoad(() => {}); g.beginGame(savedTeam); }).catch(fail);
} else if (params.get('resume') === '1' && savedTeam.length) {
  // 從做小人頁回來：不用再跑大廳
  document.getElementById('gmLobby').hidden = true;
  document.body.classList.remove('lobby-open');
  gameP.then((g) => g.beginGame(savedTeam)).catch(fail);
} else {
  // 主頁從組隊頁出發（MITU_HOME_START）、遊戲頁：開場動畫 → 載入 → 開始
  runLobby({
    title: MODE === 'quest' ? '府城暗號' : '自由探索',
    sub: MODE === 'quest' ? '第 3 關' : '新遊戲',
    me: { name: profile.name || '你', look: profile.look || {} },
    team: savedTeam,
    skipPick: FROM_TEAM || !!window.MITU_HOME_START,
    footIcons: { tw: iconUrl('tw'), logo: iconUrl('logo') },
    load: async (progress) => {
      progress(0.02, '載入遊戲引擎');
      const g = await gameP;
      await g.lobbyLoad(progress);
    },
  })
    .then(async (team) => (await gameP).beginGame(team))
    .catch(fail);
}
