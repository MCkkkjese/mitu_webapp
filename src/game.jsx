/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊戲頁入口（game.html）：遊戲地圖畫面（src/pages/GameScreen.jsx 的 game 模式）
*/
import { createRoot } from 'react-dom/client';
import './theme.css';
import GameScreen from './pages/GameScreen';
import ToastHost from './ui/Toast';
import UpdateBanner from './ui/UpdateBanner';

createRoot(document.getElementById('root')).render(<><GameScreen mode="game" /><ToastHost /><UpdateBanner bottom={118} /></>);
