/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  主頁入口（常駐導覽列殼層）：
    - 地圖（GameScreen home 模式）與底部 Liquid Glass 導覽列常駐不重載。
    - 切換「任務」「好友」「個人」時只切換背景頁面層（keep-alive iframe + embed=1），
      導覽列不會重新載入、不會閃爍，切回地圖與已開啟過的分頁皆為 0ms 秒切。
*/
import { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import './theme.css';
import GameScreen from './pages/GameScreen';
import TabBar from './ui/TabBar';
import PlayMenu from './ui/PlayMenu';
import ToastHost from './ui/Toast';
import UpdateBanner from './ui/UpdateBanner';
import Tour from './ui/Tour';
import { startSocial, unreadCount } from '../js/social.js';

const TAB_PAGES = {
  mission: { src: 'missions.html?embed=1', title: '任務與活動' },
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

  const frames = useRef({});
  const [warm, setWarm] = useState(null);       // 正在地圖底下先畫一次的分頁
  const [warmNav, setWarmNav] = useState(null); // 開場動畫後面先滑一輪的導覽列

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

  // 切換分頁：地圖那層先停下來（js/game.js、js/fog.js 看 body.tab-away），再通知要顯示的那一頁更新數字
  useLayoutEffect(() => {
    document.body.classList.toggle('tab-away', tab !== 'map');
    window.dispatchEvent(new Event('mitu-tab-change'));
    frames.current[tab]?.contentWindow?.postMessage({ type: 'mitu-tab-show' }, location.origin);
  }, [tab]);

  // 開場動畫播放時先把一切準備好，進去第一次點就順：
  //   1. 任務／好友／個人一頁一頁載好  2. 每頁在地圖底下先畫一次（玻璃、3D 小人第一次畫最慢）
  //   3. 導覽列的玻璃鏡片先滑一輪     4. 通知開場動畫可以收了（src/index.html 會等這個，最多等到第 8 秒）
  // 開場動畫收了還沒做完的，等手指沒在動才繼續
  useEffect(() => {
    let stop = false, lastTouch = -9999;
    const splash = () => !!document.getElementById('splash');
    const touch = () => { lastTouch = performance.now(); };
    addEventListener('pointerdown', touch, { capture: true, passive: true });
    addEventListener('touchmove', touch, { capture: true, passive: true });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const once = (name, max) => new Promise((r) => { addEventListener(name, r, { once: true }); setTimeout(r, max); });
    const calm = async () => { while (!stop && !splash() && performance.now() - lastTouch < 1200) await wait(300); };
    const mapReady = once('mitu-map-ready', 12000);
    const loaded = async (k) => {
      for (let i = 0; i < 40 && !stop; i++) {
        const f = frames.current[k];
        try { if (f && f.contentWindow.location.href !== 'about:blank' && f.contentDocument.readyState === 'complete') return; } catch (e) { return; }
        await wait(100);
      }
    };
    (async () => {
      await mapReady; // 地圖先好：同時載會互相搶，慢的手機反而更久
      await wait(splash() ? 0 : 500);
      for (const k of Object.keys(TAB_PAGES)) {
        await calm();
        if (stop) return;
        if (document.body.classList.contains('gm-playing')) break; // 遊戲中：分頁點了才載，記憶體留給地圖
        setMounted((prev) => (prev[k] ? prev : { ...prev, [k]: true }));
        await loaded(k);
        await calm();
        if (stop) return;
        setWarm(k);
        await wait(350);
        setWarm(null);
      }
      for (const v of ['mission', 'me', 'map']) {
        if (stop || !splash() || document.body.classList.contains('tab-away')) break; // 只在開場動畫後面做，看得到時不亂動
        setWarmNav(v);
        await wait(320);
      }
      setWarmNav(null);
      window.mituAppReady = true;
      dispatchEvent(new Event('mitu-app-ready'));
    })();
    return () => {
      stop = true;
      removeEventListener('pointerdown', touch, { capture: true });
      removeEventListener('touchmove', touch, { capture: true });
    };
  }, []);

  // 遊戲中回到地圖一分鐘後，把沒在看的分頁收掉（下次點會再載）
  useEffect(() => {
    if (tab !== 'map') return undefined;
    const t = setInterval(() => { if (document.body.classList.contains('gm-playing')) setMounted((m) => (Object.keys(m).length ? {} : m)); }, 60000);
    return () => clearInterval(t);
  }, [tab]);

  // 好友、官方活動、通知：地圖和各分頁都準備好才開始同步，不搶開場的時間
  useEffect(() => {
    const badge = () => document.body.classList.toggle('has-notice', unreadCount() > 0);
    const onMsg = (e) => {
      if (e.origin !== location.origin || e.data?.type !== 'mitu-social') return;
      badge();
      for (const f of Object.values(frames.current)) if (f && e.source !== f.contentWindow) f.contentWindow?.postMessage({ type: 'mitu-social' }, location.origin);
    };
    badge();
    addEventListener('message', onMsg);
    let on = true;
    const start = () => { if (on) { on = false; startSocial(); } };
    if (window.mituAppReady) start(); else addEventListener('mitu-app-ready', start, { once: true });
    return () => { on = false; removeEventListener('message', onMsg); removeEventListener('mitu-app-ready', start); };
  }, []);

  useEffect(() => {
    const onMsg = (e) => {
      if (e.origin !== location.origin) return;
      if (e.data?.type === 'mitu-switch-tab' && e.data.tab) switchTab(e.data.tab);
      if (e.data?.type === 'mitu-show-quest' && e.data.id) { switchTab('map'); setTimeout(() => window.mituShowQuest?.(String(e.data.id)), 250); } // 活動頁的地標任務總覽按「看地圖」
      if (e.data?.type === 'mitu-do-mission') { switchTab('map'); window.dispatchEvent(new Event('mitu-now-mission')); } // 活動頁按「去地圖解」
    };
    const onCustom = (e) => {
      if (e.detail) switchTab(e.detail);
    };
    const onHash = () => switchTab(readInitialTab());
    window.addEventListener('message', onMsg);
    const onPush = (e) => { if (e.data?.type === 'mitu-switch-tab' && e.data.tab) switchTab(e.data.tab); }; // 點了手機通知（sw.js）
    navigator.serviceWorker?.addEventListener('message', onPush);
    window.addEventListener('mitu-switch-tab', onCustom);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('message', onMsg);
      navigator.serviceWorker?.removeEventListener('message', onPush);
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
            ref={(el) => { frames.current[k] = el; }}
            src={TAB_PAGES[k].src}
            title={TAB_PAGES[k].title}
            aria-hidden={!active}
            className={`tab-frame fixed inset-0 z-20 h-full w-full border-0 bg-[#F3EEE2] ${active ? 'pointer-events-auto' : 'pointer-events-none'}`}
            style={{ visibility: active || warm === k ? 'visible' : 'hidden', zIndex: !active && warm === k ? -1 : undefined }}
          />
        );
      })}

      <PlayMenu />
      <TabBar active={tab} onSwitch={switchTab} warm={warmNav} />
      <ToastHost />
      <UpdateBanner />
      <Tour />
    </>
  );
}

createRoot(document.getElementById('root')).render(<AppShell />);
