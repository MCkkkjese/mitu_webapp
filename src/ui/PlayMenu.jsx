/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  02 開始遊戲選單（照繪本風原型）：整頁鼠尾草綠，上面「LET'S GO SOMEWHERE／誰先找到出口？」＋插畫位置，
  下面一張「開始遊戲」卡片列出選項，最下面深棕 ✕ 關閉。元件全部是 Liquid Glass。
  別的元件要打開選單：import { openPlayMenu } from './PlayMenu'
*/
import { useEffect, useState } from 'react';
import { Card, RoundBtn } from './book';
import { IconClose, Logo } from './icons';
import { toast } from './Toast';
import { runSummary } from '../data/quest';

// 企劃書的兩種玩法：平常探索（一個人也能玩，也可以組隊）、地標任務（組隊每一關）。任務玩到一半時，最上面多一個「繼續任務」
const RESUME = { title: '繼續任務', primary: true, href: 'quest.html#puzzle', dot: 'bg-mustard',
  icon: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5Z" /></> };
const OPTIONS = [
  { title: '平常探索', sub: '一個人也能玩。聽故事、答題，幫迷路的獅仔找到家', href: 'index.html?start=team', dot: 'bg-mustard',
    icon: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></> },
  { title: '組隊探索', sub: '兩個人以上一起走，才遇得到非常稀有的獅仔', href: 'quest.html?for=explore#team', dot: 'bg-lavender',
    icon: <><circle cx="8.5" cy="8.5" r="3" /><circle cx="16.5" cy="9.5" r="2.5" /><path d="M3 19c0-3.2 2.4-5.3 5.5-5.3S14 15.8 14 19M15.5 14.3c3 0 5.5 1.7 5.5 4.7" /></> },
  { title: '地標任務', sub: '和家人朋友組隊，分頭找線索，最後會合', href: 'quest.html#team', dot: 'bg-[#F4C9BF]',
    icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M19 8v6M16 11h6" /></> },
  { title: '玩家登入 / 商家註冊', sub: '切換身份、雲端同步等級或申請合作商家', href: 'login.html', dot: 'bg-[#F5E6CC]',
    icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></> },
  { title: '附近的謎題', sub: '找出你身邊的關卡和 YouBike', href: 'nearby.html', dot: 'bg-sage',
    icon: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></> },
  { title: '掃描 QR Code', sub: '在活動現場掃碼開局', dot: 'bg-lavender',
    icon: <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" /> },
];

let openFn = null;
export const openPlayMenu = () => openFn?.();

export default function PlayMenu() {
  const [open, setOpen] = useState(false);
  const [cover, setCover] = useState(false);

  useEffect(() => {
    openFn = () => setOpen(true);
    window.mituOpenPlay = openFn; // 給主頁上方「開始遊戲」按鈕用
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onShow = () => { setCover(false); }; // 從下一頁按返回（頁面從快取還原）時拿掉轉場畫面
    addEventListener('keydown', onKey);
    addEventListener('pageshow', onShow);
    return () => { openFn = null; removeEventListener('keydown', onKey); removeEventListener('pageshow', onShow); };
  }, []);

  useEffect(() => {
    document.body.classList.toggle('playmenu-open', open);
    return () => document.body.classList.remove('playmenu-open');
  }, [open]);

  const run = open ? runSummary() : null;
  const options = run ? [{ ...RESUME, sub: `${run.name}・${run.text}${run.demo ? '（示範）' : ''}` }, ...OPTIONS] : OPTIONS.map((o, i) => ({ ...o, primary: i === 0 }));

  const pick = (o) => {
    if (!o.href) { toast(`${o.title}（尚未實作）`); return; }
    // 先蓋上轉場畫面，按下去馬上有反應（iPhone 載入新頁面期間會停在這一頁）
    setCover(true);
    requestAnimationFrame(() => requestAnimationFrame(() => { location.href = o.href; }));
  };

  return (
    <>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="開始遊戲" data-glass-backdrop="" data-glass-skip=""
          className="paper-dots fixed inset-0 z-50 flex flex-col overflow-y-auto bg-sage px-5"
          style={{ paddingTop: 'calc(env(safe-area-inset-top) + 28px)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
          <p className="m-0 text-center text-xs font-bold tracking-[4px] text-forest">LET'S GO SOMEWHERE</p>
          <h2 className="m-0 mt-1 text-center text-2xl font-bold">誰先找到出口？</h2>
          {/* 插畫位置（素材 A04 小鹿揮手，做好後放這裡） */}
          <div className="mx-auto my-5 grid h-32 w-44 place-items-center text-forest"><Logo className="h-24 w-auto" /></div>

          <Card className="p-4">
            <p className="m-0 mb-3 text-lg font-bold text-forest">開始遊戲</p>
            <div className="flex flex-col gap-2.5">
              {options.map((o) => (
                <button key={o.title} type="button" onClick={() => pick(o)}
                  className={`flex w-full items-center justify-start gap-3 rounded-2xl border border-white/70 px-3 py-2.5 text-left font-bold text-line transition-transform active:scale-[0.98] ${o.primary ? 'bg-mustard/90 shadow-[0_6px_18px_rgba(242,198,97,.35),inset_0_1px_0_rgba(255,255,255,.5)]' : 'bg-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,.75)]'}`}>
                  <span className={`grid size-10 shrink-0 place-items-center rounded-full ${o.primary ? 'bg-cream/80' : o.dot}`}>
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{o.icon}</svg>
                  </span>
                  <span className="flex flex-col">
                    <strong className="text-base">{o.title}</strong>
                    <small className="text-xs font-normal text-line-soft">{o.sub}</small>
                  </span>
                </button>
              ))}
            </div>
          </Card>

          <div className="mt-6 flex justify-center">
            <RoundBtn tone="ink" label="關閉" onClick={() => setOpen(false)} className="!h-14 !rounded-full"><IconClose size={24} strokeWidth={2.6} /></RoundBtn>
          </div>
        </div>
      )}

      {cover && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-sage">
          <b className="text-2xl font-bold text-line">謎途 <span className="font-sans text-forest">MiTu</span></b>
        </div>
      )}
    </>
  );
}
