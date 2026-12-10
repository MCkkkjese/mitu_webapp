/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  主頁入口：遊戲地圖（有小人、附近地點、迷霧，src/pages/GameScreen.jsx 的 home 模式）＋底部導覽、開始遊戲選單、提示、版本更新
*/
import { createRoot } from 'react-dom/client';
import './theme.css';
import GameScreen from './pages/GameScreen';
import TabBar from './ui/TabBar';
import PlayMenu from './ui/PlayMenu';
import ToastHost from './ui/Toast';
import UpdateBanner from './ui/UpdateBanner';

createRoot(document.getElementById('root')).render(
  <>
    <GameScreen mode="home" />
    <PlayMenu />
    <TabBar active="map" />
    <ToastHost />
    <UpdateBanner />
  </>
);
