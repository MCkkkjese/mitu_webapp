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

const params = new URLSearchParams(location.search);
const MODE = params.get('mode') === 'free' ? 'free' : 'quest';
sessionStorage.setItem('mitu-game-mode', MODE);

// 馬上開始在背景載入遊戲本體（地圖會在大廳底下先建好）
const gameP = import('./game.js');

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
