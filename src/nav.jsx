/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  舊頁面（好友、個人、設定）的底部導覽列換成和主頁同一個 React 元件（src/ui/TabBar.jsx），
  每一頁的導覽列大小、樣式完全一樣。建置後是固定檔名 assets/mitu-nav.js，舊頁面用
  <script type="module" src="assets/mitu-nav.js"></script> 載入；它會把頁面上的 <nav class="tabbar"> 換掉
  （選中哪一頁看原本 nav 裡 .tab.is-active 的 data-tab），也一併放「有新版本」提示。
*/
import { createRoot } from 'react-dom/client';
import css from './nav.css?inline';
import TabBar from './ui/TabBar';
import PlayMenu, { openPlayMenu } from './ui/PlayMenu';
import ToastHost from './ui/Toast';
import UpdateBanner from './ui/UpdateBanner';

const IS_EMBED = window.self !== window.top || new URLSearchParams(location.search).get('embed') === '1';
const old = document.querySelector('nav.tabbar');
if (IS_EMBED) {
  // 嵌入主頁常駐殼層：移除重複導覽列，並讓一般連結（如設定、改造型、登入）在最上層開啟
  if (old) old.remove();
  if (!document.querySelector('base[target="_top"]')) {
    const base = document.createElement('base');
    base.target = '_top';
    document.head.appendChild(base);
  }
} else if (old) {
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  const active = old.querySelector('.tab.is-active')?.dataset.tab || null;
  const root = document.createElement('div');
  root.className = 'mitu-nav';
  old.replaceWith(root);
  // 舊頁面統一改用 React 版全螢幕 PlayMenu，避免舊版浮動小選單與新導覽列重疊
  createRoot(root).render(<><TabBar active={active} onPlay={openPlayMenu} /><PlayMenu /><ToastHost /><UpdateBanner /></>);
}
