/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊戲中，主頁最上面的「下一站」：老照片、往哪走多遠、線索和提示、放棄這一站、退出遊戲
  平常探索和地標任務共用；資料來自 window.mituTrip（js/trip-play.js），內容變了會收到 mitu-trip 事件
  過關後的故事、最後的拼字謎題在 QuestEnd.jsx
*/
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Card, Btn } from './book';
import { StoryPanel, FinalPanel } from './QuestEnd';

const fmt = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} 公尺` : `${(m / 1000).toFixed(1)} 公里`);
const TURN = { 北: 0, 東北: 45, 東: 90, 東南: 135, 南: 180, 西南: 225, 西: 270, 西北: 315 };
const Arrow = ({ dir }) => <svg viewBox="0 0 24 24" width="18" height="18" style={{ transform: `rotate(${TURN[dir] || 0}deg)` }} className="shrink-0" fill="currentColor" aria-hidden="true"><path d="M12 3 5 20l7-4 7 4Z" /></svg>;
const NoPhoto = ({ size = 40 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9.5 12 4l9 5.5M5 10v8M10 10v8M14 10v8M19 10v8M3 20.5h18" /></svg>;
const openCamera = () => dispatchEvent(new Event('mitu-open-photo'));

export function Sheet({ label, onClose, children }) { // 從下面滑上來的整塊
  const box = useRef(null);
  useEffect(() => { box.current?.focus(); const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end bg-black/40" onClick={onClose}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()} className="mx-auto max-h-[88%] w-full max-w-[520px] touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-[28px] bg-cream px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)] text-line outline-none">{children}</div>
    </div>, document.body);
}
function Sure({ text, yes, no, onYes, onNo }) {
  return (
    <div className="mt-3 rounded-2xl bg-mustard/25 p-3.5 text-center"><p className="m-0 text-base leading-relaxed">{text}</p>
      <div className="mt-2.5 flex gap-2"><Btn css tone="cream" size="md" className="flex-1" onClick={onNo}>{no}</Btn><Btn css tone="mustard" size="md" className="flex-1" onClick={onYes}>{yes}</Btn></div></div>
  );
}
const exitText = (room) => (room > 1 ? '退出後會離開隊伍，這一趟的進度不會留著。' : '退出後，這一趟的進度不會留著。拿到的分數和獅仔都還在。');

function Detail({ v, onClose }) {
  const [ask, setAsk] = useState(''), s = v.stop, t = window.mituTrip, quest = v.kind === 'quest';
  return (
    <Sheet label="下一站" onClose={onClose}>
      <div className="mb-3 flex items-center justify-between"><b className="font-serif text-lg font-black">第 {v.no} 站，共 {v.total} 站</b><button type="button" aria-label="關閉" onClick={onClose} className="grid size-11 place-items-center rounded-full border-0 bg-sage text-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
      {s.img ? <><img src={s.img} alt={v.known ? s.n : '下一站的照片'} className="block max-h-[34vh] w-full rounded-2xl bg-sage object-contain" /><p className="m-0 mt-1 text-right text-[13px] text-line-soft">{s.label}・{s.credit}</p></>
        : <span className="grid h-32 w-full place-items-center rounded-2xl bg-sage text-forest"><NoPhoto size={54} /></span>}
      <h2 className="m-0 mt-1 font-serif text-xl font-black">{v.name}</h2>
      {v.way && <p className="m-0 mt-1 flex items-center gap-1.5 text-base font-bold text-forest"><Arrow dir={v.way.dir} />往{v.way.dir}方走 {fmt(v.way.d)}</p>}
      {v.clues.map((c) => <div key={c.k} className="mt-2.5"><b className="text-[14px] text-[#8A5D19]">{c.label}</b><p className="m-0 text-base leading-relaxed">{c.text}</p></div>)}
      {!quest && v.known && s.d && <p className="m-0 mt-2 text-base leading-relaxed">{s.d}{s.d.length >= 260 ? '…' : ''}</p>}
      {quest && v.room > 1 && <p className="m-0 mt-2 text-[14px] text-line-soft">每個人的線索不一樣，說出來一起找。</p>}
      <div className="mt-3 rounded-2xl bg-sage p-3">
        {v.hint ? <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-base leading-relaxed">{v.hints.map((h, i) => <li key={i}>{h}</li>)}</ol>
          : <button type="button" onClick={() => t.seeHint()} className="min-h-11 w-full border-0 bg-transparent text-base font-bold text-forest">給我一點提示{quest ? '（這一站少 20 分）' : ''}</button>}
      </div>
      <div className="mt-4 flex gap-2">
        <Btn css tone="cream" className="flex-1" onClick={() => { t.go(); onClose(); }}>帶我去</Btn>
        <Btn css className="flex-1" onClick={() => { onClose(); openCamera(); }}>我到了，拍照</Btn>
      </div>
      {v.side.length > 0 && (
        <section className="mt-4 rounded-2xl bg-[#E0982B]/15 p-3.5">
          <h3 className="m-0 flex items-baseline justify-between text-[17px] font-black">支線：認識沿途店家<span className="text-[15px]">{v.side.filter((x) => x.done).length} / {v.side.length}</span></h3>
          <p className="m-0 mt-0.5 text-[14px] text-line-soft">到店裡拍照、答一題。全部認識就送紅龜粿 2 個</p>
          {v.side.map((x) => <button key={x.id} type="button" onClick={() => { onClose(); window.mituSideOpen(x.id); }} className="mt-2 flex min-h-12 w-full items-center gap-2 rounded-xl border-0 bg-white/70 px-3 text-left text-line"><span className="min-w-0 flex-1"><b className="block truncate text-base">{x.n}</b><small className="text-[13px] text-line-soft">{x.t}</small></span><span className={`shrink-0 text-[14px] font-bold ${x.done ? 'text-forest' : ''}`}>{x.done ? '認識了' : x.d != null ? fmt(x.d) : ''}</span></button>)}
        </section>
      )}
      <Btn css tone="cream" size="md" className="mt-2 w-full" onClick={() => { window.mituTripOverview?.(); onClose(); }}>看整條路線</Btn>
      {ask === 'skip' ? <Sure text={quest ? `跳過這一站就沒有這站的分數，直接往下一站。${v.room > 1 ? '全隊會一起跳過。' : ''}` : `放棄後，剩下的路會變遠，還會多走一站，也不會先告訴你地名。${v.room > 1 ? '全隊的路線都會換。' : ''}`} no="再找找看" yes={quest ? '跳過這一站' : '放棄這一站'} onNo={() => setAsk('')} onYes={() => { t.skip(); onClose(); }} />
        : ask === 'exit' ? <Sure text={exitText(v.room)} no="繼續玩" yes="退出遊戲" onNo={() => setAsk('')} onYes={() => window.mituExit?.()} />
        : <div className="mt-3 flex justify-center gap-2 text-[15px] font-bold"><button type="button" onClick={() => setAsk('skip')} className="min-h-11 flex-1 border-0 bg-transparent text-line-soft">找不到，{quest ? '跳過' : '放棄'}這一站</button><button type="button" onClick={() => setAsk('exit')} className="min-h-11 flex-1 border-0 bg-transparent text-[#A33A22]">退出遊戲</button></div>}
    </Sheet>
  );
}

export default function NextStop() {
  const [v, setV] = useState(null), [open, setOpen] = useState(false), [final, setFinal] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    let key = '';
    const on = () => { const x = window.mituTrip?.view(), n = x ? { ...x, side: (window.mituSide?.() || []).map((o) => ({ ...o, d: o.d == null ? null : Math.round(o.d / 10) * 10 })) } : null, k = JSON.stringify(n && { ...n, way: n.way && [n.way.dir, Math.round(n.way.d / 10)] }); if (k !== key) { key = k; setV(n); } };
    const show = () => setOpen(true); // 點地圖上「下一站」的號碼
    on(); addEventListener('mitu-trip', on); addEventListener('pageshow', on); addEventListener('mitu-trip-open', show);
    return () => { removeEventListener('mitu-trip', on); removeEventListener('pageshow', on); removeEventListener('mitu-trip-open', show); };
  }, []);
  useEffect(() => { // 右上角的圖層按鈕要排在這張卡片下面
    const ro = new ResizeObserver(() => document.body.style.setProperty('--next-h', `${box.current?.offsetHeight || 0}px`));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const t = window.mituTrip, note = (title, text, btn) => <Card css tint={0.78} className="flex items-center gap-3 p-3.5"><span className="min-w-0 flex-1"><b className="block text-base">{title}</b>{text && <span className="block text-sm text-line-soft">{text}</span>}</span>{btn}</Card>;
  const exit = <Btn css tone="cream" size="sm" onClick={() => window.mituExit?.()}>退出</Btn>;
  let body;
  if (!v || v.state === 'wait') body = note('正在幫你找下一站…', '需要知道你的位置，請允許定位', exit);
  else if (v.state === 'host') body = note('等房主的手機排好路線…', '', exit);
  else if (v.state === 'none') body = v.kind === 'quest' ? note('這個任務已經結束了', '退出後可以重新選一條路線', exit) : note('附近沒有適合的古蹟', '走到熱鬧一點的地方再試', <Btn css size="sm" onClick={() => t.again()}>再找一次</Btn>);
  else if (v.state === 'end') body = v.final ? note('每一站都走完了！', '最後一題，把碎片拼起來', <Btn css size="sm" onClick={() => setFinal(true)}>去解謎</Btn>)
    : note(v.kind === 'quest' ? `${v.title}完成！` : '這一趟走完了！', `拿到 ${v.score} 分`, v.kind === 'quest' ? <Btn css size="sm" onClick={() => window.mituExit?.()}>完成</Btn> : <span className="flex shrink-0 gap-1.5">{exit}<Btn css size="sm" onClick={() => t.again()}>再走一趟</Btn></span>);
  else body = (
    <Card css tint={0.78} className="flex gap-3 p-2.5">
      <button type="button" onClick={() => setOpen(true)} aria-label="看照片和線索" className="relative grid size-[104px] shrink-0 place-items-center overflow-hidden rounded-2xl border-0 bg-sage p-0 text-forest">{v.stop.img ? <img src={v.stop.img} alt="" className="size-full object-cover" /> : <NoPhoto />}{v.stop.old && <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[12px] text-white">老照片</span>}</button>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] font-bold text-line-soft">{v.kind === 'quest' ? '主線' : '下一站'}・第 {v.no} / {v.total} 站{v.level ? `・難度 ${v.level + 1}` : ''}{v.room > 1 ? `・${v.room} 人` : ''}</span>
        <b className="truncate font-serif text-[19px] leading-tight font-black">{v.name}</b>
        <span className="mt-0.5 flex items-center gap-1 truncate text-[15px] font-bold text-forest">{v.way ? <><Arrow dir={v.way.dir} />{v.way.d < 60 ? '就在附近，對照照片找找看' : `往${v.way.dir} ${fmt(v.way.d)}`}</> : '定位中…'}</span>
        <div className="mt-auto flex gap-2 pt-1"><Btn css size="sm" className="flex-1" onClick={() => t.go()}>帶我去</Btn><Btn css tone="cream" size="sm" className="flex-1" onClick={() => setOpen(true)}>{v.kind === 'quest' ? '看線索' : '看提示'}</Btn></div>
      </div>
    </Card>
  );
  const sides = v?.side || [];
  return (
    <div ref={box} className="min-w-0 flex-1">{body}
      {v?.state === 'on' && sides.length > 0 && <button type="button" onClick={() => setOpen(true)} className="mt-1.5 flex min-h-9 items-center gap-1.5 rounded-full border-0 bg-[#E0982B] px-3.5 text-[14px] font-black text-[#3A2606] shadow-[0_3px_10px_rgba(35,48,42,.2)]">支線・沿途店家 {sides.filter((x) => x.done).length} / {sides.length}</button>}
      {v?.story && <StoryPanel key={v.story.name} s={v.story} onClose={() => t.closeStory()} />}
      {open && !v?.story && v?.state === 'on' && <Detail v={v} onClose={() => setOpen(false)} />}
      {final && v?.final && <FinalPanel f={v.final} onClose={() => setFinal(false)} onDone={(ok) => { setFinal(false); t.solve(ok); }} />}
    </div>
  );
}
