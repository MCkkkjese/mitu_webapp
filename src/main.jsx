/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  主頁入口（常駐導覽列殼層）：
    - 地圖（GameScreen home 模式）與底部 Liquid Glass 導覽列常駐不重載。
    - 切換「任務」「好友」「個人」時只切換背景頁面層（keep-alive iframe + embed=1），
      導覽列不會重新載入、不會閃爍，切回地圖與已開啟過的分頁皆為 0ms 秒切。
*/
import { useEffect, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import './theme.css';
import GameScreen from './pages/GameScreen';
import TabBar from './ui/TabBar';
import PlayMenu from './ui/PlayMenu';
import ToastHost from './ui/Toast';
import UpdateBanner from './ui/UpdateBanner';

const TAB_PAGES = {
  mission: { src: 'missions.html?embed=1', title: '任務' },
  friends: { src: 'friends.html?embed=1', title: '好友' },
  me:      { src: 'profile.html?embed=1', title: '個人' },
};

function readInitialTab() {
  const m = (location.hash || '').match(/tab=(map|mission|friends|me)/);
  return m ? m[1] : 'map';
}

function AppShell() {
  const [tab, setTab] = useState(readInitialTab);
  const [mounted, setMounted] = useState(() => {
    const t = readInitialTab();
    return t !== 'map' ? { [t]: true } : {};
  });

  const switchTab = useCallback((next) => {
    const target = next === 'map' || TAB_PAGES[next] ? next : 'map';
    setTab(target);
    if (target !== 'map') {
      setMounted((prev) => (prev[target] ? prev : { ...prev, [target]: true }));
    }
    try {
      const nextHash = target === 'map' ? '' : `#tab=${target}`;
      if (location.hash !== nextHash) {
        history.replaceState(null, '', location.pathname + location.search + nextHash);
      }
    } catch (e) {}
  }, []);

  useEffect(() => {
    const onMsg = (e) => {
      if (e.origin !== location.origin) return;
      if (e.data?.type === 'mitu-switch-tab' && e.data.tab) switchTab(e.data.tab);
    };
    const onCustom = (e) => {
      if (e.detail) switchTab(e.detail);
    };
    const onHash = () => switchTab(readInitialTab());
    window.addEventListener('message', onMsg);
    window.addEventListener('mitu-switch-tab', onCustom);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('message', onMsg);
      window.removeEventListener('mitu-switch-tab', onCustom);
      window.removeEventListener('hashchange', onHash);
    };
  }, [switchTab]);

  return (
    <>
      {/* 底層地圖常駐不重載 */}
      <GameScreen mode="home" />

      {/* 其他分頁採 keep-alive 內嵌層，只切換顯示不重載導覽列 */}
      {Object.keys(TAB_PAGES).map((k) => {
        if (!mounted[k]) return null;
        const active = tab === k;
        return (
          <iframe
            key={k}
            src={TAB_PAGES[k].src}
            title={TAB_PAGES[k].title}
            aria-hidden={!active}
            className={`fixed inset-0 z-20 h-full w-full border-0 bg-[#F3EEE2] transition-opacity duration-200 ${active ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
            style={{ visibility: active ? 'visible' : 'hidden' }}
          />
        );
      })}

      <PlayMenu />
      <TabBar active={tab} onSwitch={switchTab} />
      <ToastHost />
      <UpdateBanner />
    </>
  );
}

createRoot(document.getElementById('root')).render(<AppShell />);
