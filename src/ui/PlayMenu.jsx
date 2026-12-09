/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  「開始遊戲」右下角浮動鍵＋選單（React 版；舊頁面還在用 js/playmenu.js）
  別的元件要打開選單：import { openPlayMenu } from './PlayMenu'
*/
import { useEffect, useRef, useState } from 'react';
import { IconPlay, IconClose } from './icons';
import { toast } from './Toast';

const OPTIONS = [
  { title: '繼續冒險', sub: '府城暗號・第 3 關', primary: true, href: 'game.html', bg: 'bg-mustard',
    icon: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5Z" /></> },
  { title: '新遊戲', sub: '自由探索，邊走邊收集', href: 'game.html?mode=free', bg: 'bg-sage',
    icon: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><path d="M12 7v6M9 10h6" /></> },
  { title: '附近的謎題', sub: '找出你身邊的關卡和 YouBike', href: 'nearby.html', bg: 'bg-sky',
    icon: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></> },
  { title: '掃描 QR Code', sub: '在活動現場掃碼開局', bg: 'bg-lavender',
    icon: <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" /> },
  { title: '組隊解謎', sub: '邀請隊友，一起出發', href: 'friends.html', bg: 'bg-[#F4C9BF]',
    icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M19 8v6M16 11h6" /></> },
];

let openFn = null;
export const openPlayMenu = () => openFn?.();

export default function PlayMenu() {
  const [open, setOpen] = useState(false);
  const [cover, setCover] = useState(false);
  const firstRef = useRef(null);

  useEffect(() => {
    openFn = () => setOpen(true);
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    // 從遊戲按上一頁回來（頁面從快取還原）時，把米色畫面拿掉
    const onShow = () => setCover(false);
    addEventListener('keydown', onKey);
    addEventListener('pageshow', onShow);
    return () => { openFn = null; removeEventListener('keydown', onKey); removeEventListener('pageshow', onShow); };
  }, []);
  useEffect(() => { if (open) firstRef.current?.focus({ preventScroll: true }); }, [open]);

  const pick = (o) => {
    setOpen(false);
    if (!o.href) { setTimeout(() => toast(`${o.title}（尚未實作）`), 230); return; }
    // 進遊戲：先蓋上和遊戲開場一樣的畫面，按下去馬上有反應（iPhone 載入新頁面期間會停在這一頁）
    if (o.href.startsWith('game.html')) {
      setCover(true);
      requestAnimationFrame(() => requestAnimationFrame(() => { location.href = o.href; }));
      return;
    }
    location.href = o.href;
  };

  return (
    <>
      <div onClick={() => setOpen(false)} aria-hidden="true"
        className={`fixed inset-0 z-40 bg-line/30 transition-opacity duration-200 ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />

      <div role="menu" aria-label="開始遊戲" hidden={!open}
        className="book-card fixed right-4 z-50 w-[min(340px,calc(100%-32px))] p-3"
        style={{ bottom: 'calc(env(safe-area-inset-bottom) + 172px)' }}>
        <p className="m-0 px-2 pb-2 pt-1 text-lg font-black text-forest">開始遊戲</p>
        <div className="flex flex-col gap-2">
          {OPTIONS.map((o, i) => (
            <button key={o.title} ref={i === 0 ? firstRef : null} type="button" role="menuitem" onClick={() => pick(o)}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-transform active:scale-[.98] ${o.primary ? 'book-btn bg-mustard' : 'border-2 border-transparent bg-paper'}`}>
              <span className={`grid size-10 shrink-0 place-items-center rounded-full border-2 border-line ${o.primary ? 'bg-cream' : o.bg}`}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{o.icon}</svg>
              </span>
              <span className="flex flex-col">
                <strong className="text-base">{o.title}</strong>
                <small className="text-xs text-line-soft">{o.sub}</small>
              </span>
            </button>
          ))}
        </div>
      </div>

      <button type="button" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}
        aria-label={open ? '關閉選單' : '開始遊戲'}
        className="book-btn fixed right-4 z-50 h-14 rounded-full bg-coral px-5 text-base text-cream"
        style={{ bottom: 'calc(env(safe-area-inset-bottom) + 100px)' }}>
        {open ? <IconClose size={22} strokeWidth={2.6} /> : <><IconPlay size={22} />開始遊戲</>}
      </button>

      {cover && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-sage">
          <b className="font-serif text-2xl font-black text-line">謎途 <span className="font-sans text-forest">MiTu</span></b>
        </div>
      )}
    </>
  );
}
