/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  按「開始」先在按鈕上面跳出兩個小框，選了才進去：
    開始遊戲：顯示現在的模式（平常走路就是平常探索），可以切換到地標任務；選了模式就到 quest.html 選一個人或組隊
    加入遊戲：直接開相機掃朋友的 QR Code，下面可以改成輸入 6 碼代碼（js/room.js）
  別的元件要打開選單：import { openPlayMenu } from './PlayMenu'
*/
import { leave } from '../data/leave';
import { useEffect, useState } from 'react';
import { Card, Btn, RoundBtn } from './book';
import { IconClose, QuestMark } from './icons';
import QrScan from './QrScan';
import { runSummary, RESUME_URL } from '../data/quest';
import { cleanRoomCode, codeFrom } from '../../js/room.js';

const MODES = [
  { id: 'explore', title: '平常探索', sub: '跟著老照片找附近的古蹟，一站一站拍照過關', href: 'quest.html?for=explore',
    icon: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></> },
  { id: 'quest', title: '地標任務', sub: '地圖上的紅色標誌，跟著設計好的路線解謎', href: 'quest.html',
    icon: <path d="M3 9.5 12 4l9 5.5M5 10v8M10 10v8M14 10v8M19 10v8M3 20.5h18" /> },
];

let openFn = null;
export const openPlayMenu = () => openFn?.();

function Join({ go }) { // 一進來就開相機；掃不了再輸入代碼
  const [code, setCode] = useState(''), [typing, setTyping] = useState(false);
  const enter = (c) => go(`quest.html?join=${c}#team`);
  return (
    <>
      {!typing && <Card className="p-5"><QrScan hint="把朋友手機上的條碼對準框框" onText={(t) => { const c = codeFrom(t); if (c.length !== 6) return '這不是謎途的遊戲條碼'; enter(c); return true; }} /></Card>}
      {typing ? (
        <Card className="p-5">
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (code.length === 6) enter(code); }}>
            <label htmlFor="joinCode" className="text-base font-bold">輸入 6 碼房間代碼（隊友畫面右上角看得到）</label>
            <input id="joinCode" autoFocus value={code} onChange={(e) => setCode(cleanRoomCode(e.target.value))} placeholder="ABC234" autoComplete="off" autoCapitalize="characters" spellCheck="false" inputMode="text"
              className="h-16 w-full min-w-0 rounded-2xl border border-line/15 bg-white/85 px-3 text-center text-[30px] font-black tracking-[8px] text-line placeholder:text-line/25" />
            <Btn css type="submit" disabled={code.length !== 6}>加入</Btn>
          </form>
        </Card>
      ) : null}
      <Btn css tone="cream" className="w-full" onClick={() => setTyping(!typing)}>{typing ? '改用掃描 QR Code' : '改用輸入代碼'}</Btn>
    </>
  );
}
const Pop = ({ icon, label, onClick, tone }) => (
  <Btn css tone={tone} onClick={onClick} className="!h-16 w-[190px] !justify-start gap-3 !rounded-[24px] !px-5 !text-lg shadow-[0_10px_28px_rgba(35,48,42,.28)]"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>{label}</Btn>
);

export default function PlayMenu() {
  const [open, setOpen] = useState(''), [cover, setCover] = useState(false), [mode, setMode] = useState('explore');

  useEffect(() => {
    openFn = () => { setMode(runSummary() ? 'quest' : 'explore'); setOpen((o) => (o ? '' : 'ask')); };
    window.mituOpenPlay = openFn; // 給主頁上方「開始遊戲」按鈕用
    const onKey = (e) => { if (e.key === 'Escape') setOpen(''); };
    const onShow = () => { setCover(false); }; // 從下一頁按返回（頁面從快取還原）時拿掉轉場畫面
    addEventListener('keydown', onKey);
    addEventListener('pageshow', onShow);
    return () => { openFn = null; removeEventListener('keydown', onKey); removeEventListener('pageshow', onShow); };
  }, []);
  useEffect(() => {
    document.body.classList.toggle('playmenu-open', open === 'play' || open === 'join'); document.body.classList.toggle('playask-open', open === 'ask');
    return () => document.body.classList.remove('playmenu-open');
  }, [open]);

  const run = open === 'play' ? runSummary() : null, now = MODES.find((m) => m.id === mode);
  const go = (href) => { // 先蓋上轉場畫面，按下去馬上有反應（iPhone 載入新頁面期間會停在這一頁）
    setCover(true);
    requestAnimationFrame(() => requestAnimationFrame(() => { leave(href); }));
  };

  return (
    <>
      {open === 'ask' && (
        <div className="fixed inset-0 z-[29] bg-black/20" onClick={() => setOpen('')}>
          <div role="dialog" aria-label="開始或加入" onClick={(e) => e.stopPropagation()} className="mitu-ask absolute flex flex-col gap-2.5">
            <Pop tone="cream" label="加入遊戲" onClick={() => setOpen('join')} icon={<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" />} />
            <Pop tone="coral" label="開始遊戲" onClick={() => setOpen('play')} icon={<path d="M8 5.5v13l11-6.5Z" />} />
          </div>
        </div>
      )}
      {(open === 'play' || open === 'join') && (
        <div role="dialog" aria-modal="true" aria-label={open === 'join' ? '加入遊戲' : '開始遊戲'} data-glass-backdrop="" data-glass-skip=""
          className="paper-dots fixed inset-0 z-50 overflow-x-hidden overflow-y-auto bg-sage"
          style={{ paddingTop: 'calc(env(safe-area-inset-top) + 16px)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}>
          <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4">
            <div className="flex items-center justify-between">
              <h2 className="m-0 font-serif text-2xl font-black">{open === 'join' ? '加入遊戲' : '選擇模式'}</h2>
              <RoundBtn css label="關閉" onClick={() => setOpen('')}><IconClose size={22} /></RoundBtn>
            </div>
            {open === 'join' ? <Join go={go} /> : (
              <>
                <div className="px-1"><p className="m-0 text-sm font-bold text-line-soft">現在的模式</p><h2 className="m-0 font-serif text-2xl font-black">{now.title}</h2></div>
                <div className="flex flex-col gap-3" role="radiogroup" aria-label="切換模式">
                  {MODES.map((m) => {
                    const on = m.id === mode;
                    return (
                      <button key={m.id} type="button" role="radio" aria-checked={on} onClick={() => setMode(m.id)} className="block w-full border-0 bg-transparent p-0 text-left transition-transform active:scale-[.98]">
                        <Card css className={`flex items-center gap-3.5 p-4 ${on ? '!shadow-[0_0_0_3px_var(--color-forest)]' : 'opacity-80'}`}>
                          {m.id === 'quest' ? <span className="grid w-13 shrink-0 place-items-center"><QuestMark size={42} /></span> : <span className={`grid size-13 shrink-0 place-items-center rounded-full ${on ? 'bg-forest text-cream' : 'bg-sky text-forest'}`}><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{m.icon}</svg></span>}
                          <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">{m.title}</b><span className="block text-sm leading-snug text-line-soft">{m.sub}</span></span>
                        </Card>
                      </button>
                    );
                  })}
                </div>
                {mode === 'quest' && run && <Btn css tone="mustard" className="w-full" onClick={() => go(RESUME_URL)}>繼續「{run.name}」（{run.text}）</Btn>}
                <Btn css className="w-full" onClick={() => go(now.href)}>{mode === 'quest' && run ? '重新選任務' : '下一步'}</Btn>
              </>
            )}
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
