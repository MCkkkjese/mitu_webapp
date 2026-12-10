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
import UpdateBanner from './ui/UpdateBanner';

const old = document.querySelector('nav.tabbar');
if (old) {
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  const active = old.querySelector('.tab.is-active')?.dataset.tab || null;
  const root = document.createElement('div');
  root.className = 'mitu-nav';
  old.replaceWith(root);
  // 中間「開始」：舊頁面用 js/playmenu.js 的開始遊戲選單（沒載入的頁面就先載入）
  const openPlay = () => {
    if (window.mituPlayMenu) return window.mituPlayMenu.open();
    const sc = document.createElement('script');
    sc.src = 'js/playmenu.js';
    sc.onload = () => window.mituPlayMenu?.open();
    document.body.appendChild(sc);
  };
  createRoot(root).render(<><TabBar active={active} onPlay={openPlay} /><UpdateBanner /></>); // 有新版本的提示也一起放
}
