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

/* ---------- 螢幕高度（iPhone 主畫面 App） ----------
  iOS 26 主畫面 App 回報的高度（innerHeight）比實際能畫的區域短，遊戲頁鎖死高度，底部就會空一條。兩種安裝：
  ① 透明狀態列（black-translucent，舊安裝）：頁面從螢幕最上面開始、頂部安全區 > 0，innerHeight 少一個狀態列
     → 實際高度 = 螢幕高度
  ② 不透明狀態列（default，2026-12-09 之後重新加入主畫面）：頁面從狀態列下方開始、頂部安全區 = 0，
     innerHeight 又再少一個狀態列（螢幕高度 − innerHeight ≈ 2 個狀態列）→ 實際高度 = innerHeight + 差距的一半
     若差距只有一個狀態列（iOS 修好了），innerHeight 就是對的，不動。
  實際數字會顯示在遊戲選單最下面（mituScreenInfo），方便在手機上確認。 */
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:absolute;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top,0px)';
document.documentElement.appendChild(safeProbe);
window.mituScreenInfo = '';
function fitScreen() {
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  let h = innerHeight, how = '一般';
  const top = safeProbe.offsetHeight;
  const full = innerHeight >= innerWidth ? Math.max(screen.height, screen.width) : Math.min(screen.height, screen.width);
  const gap = full - innerHeight;
  if (standalone && gap > 0) {
    if (top > 0 && Math.abs(gap - top) <= 8) { h = full; how = '透明狀態列補高'; }
    else if (top === 0 && gap > 80 && gap < 170) { h = innerHeight + Math.round(gap / 2); how = '不透明狀態列補高'; }
  }
  document.documentElement.style.setProperty('--app-h', h + 'px');
  document.body && (document.body.scrollTop = 0);
  document.documentElement.scrollTop = 0;
  window.mituScreenInfo = `畫面 ${how}：內 ${innerHeight}／螢幕 ${full}／頂 ${top}／用 ${h}${standalone ? '（主畫面）' : ''}`;
  const el = document.getElementById('gmScreenInfo');
  if (el) el.textContent = window.mituScreenInfo;
  dispatchEvent(new Event('mitu-fit'));
}
fitScreen();
addEventListener('resize', fitScreen);
addEventListener('orientationchange', () => setTimeout(fitScreen, 300));
addEventListener('pageshow', fitScreen);
// 保險：頁面不應該捲動，被捲了就拉回來
addEventListener('scroll', () => { if (document.body.scrollTop || document.documentElement.scrollTop) { document.body.scrollTop = 0; document.documentElement.scrollTop = 0; } }, true);
setTimeout(fitScreen, 1200); // iOS 有時開啟後一秒才把高度調對
document.addEventListener('click', (e) => { if (e.target.closest('#gmMenuBtn')) { const el = document.getElementById('gmScreenInfo'); if (el) el.textContent = window.mituScreenInfo; } });

const params = new URLSearchParams(location.search);
const MODE = params.get('mode') === 'free' ? 'free' : 'quest';
sessionStorage.setItem('mitu-game-mode', MODE);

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

if (params.get('resume') === '1' && savedTeam.length) {
  // 從做小人頁回來：不用再跑大廳
  document.getElementById('gmLobby').hidden = true;
  document.body.classList.remove('lobby-open');
  gameP.then((g) => g.beginGame(savedTeam)).catch(fail);
} else {
  runLobby({
    title: MODE === 'free' ? '自由探索' : '府城暗號',
    sub: MODE === 'free' ? '新遊戲' : '第 3 關',
    me: { name: profile.name || '你', look: profile.look || {} },
    team: savedTeam,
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
