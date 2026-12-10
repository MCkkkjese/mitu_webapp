/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  關卡流程頁入口（quest.html）
*/
import { createRoot } from 'react-dom/client';
import './theme.css';
import Quest from './pages/Quest';
import ToastHost from './ui/Toast';
import UpdateBanner from './ui/UpdateBanner';

createRoot(document.getElementById('root')).render(<><Quest /><ToastHost /><UpdateBanner /></>);
