/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  好友頁入口（friends.html）
*/
import { createRoot } from 'react-dom/client';
import './theme.css';
import Friends from './pages/Friends';
import PlayMenu from './ui/PlayMenu';
import ToastHost from './ui/Toast';
import UpdateBanner from './ui/UpdateBanner';

const isEmbed = window.self !== window.top || new URLSearchParams(location.search).get('embed') === '1';
createRoot(document.getElementById('root')).render(
  isEmbed ? <><Friends /><ToastHost /></> : <><Friends /><PlayMenu /><ToastHost /><UpdateBanner /></>
);
