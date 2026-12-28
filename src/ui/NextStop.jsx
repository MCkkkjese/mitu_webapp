/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊戲中，主頁最上面的「下一站」：老照片、這是什麼地方、往哪走多遠、提示、放棄這一站
  資料來自 window.mituTrip（js/trip-play.js）；地標任務時改顯示這一關的線索，按「看線索」回 quest.html
*/
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Card, Btn, Tag } from './book';

const fmt = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} 公尺` : `${(m / 1000).toFixed(1)} 公里`);
const TURN = { 北: 0, 東北: 45, 東: 90, 東南: 135, 南: 180, 西南: 225, 西: 270, 西北: 315 };
const Arrow = ({ dir }) => <svg viewBox="0 0 24 24" width="18" height="18" style={{ transform: `rotate(${TURN[dir] || 0}deg)` }} className="shrink-0" fill="currentColor" aria-hidden="true"><path d="M12 3 5 20l7-4 7 4Z" /></svg>;
const openCamera = () => dispatchEvent(new Event('mitu-open-photo'));

function Detail({ v, onClose }) {
  const [sure, setSure] = useState(false), s = v.stop, t = window.mituTrip;
  const box = useRef(null);
  useEffect(() => { box.current?.focus(); const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end bg-black/40" onClick={onClose}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="下一站" onClick={(e) => e.stopPropagation()} className="mx-auto max-h-[88%] w-full max-w-[520px] overflow-y-auto rounded-t-[28px] bg-cream px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)] text-line outline-none">
        <div className="mb-3 flex items-center justify-between"><b className="font-serif text-lg font-black">第 {v.no} 站，共 {v.total} 站</b><button type="button" aria-label="關閉" onClick={onClose} className="grid size-11 place-items-center rounded-full border-0 bg-sage text-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
        <img src={s.img} alt={v.known ? s.n : '下一站的照片'} className="block max-h-[38vh] w-full rounded-2xl bg-sage object-contain" />
        <p className="m-0 mt-1 text-right text-[13px] text-line-soft">{s.label}・{s.credit}</p>
        <h2 className="m-0 mt-1 font-serif text-xl font-black">{v.name}</h2>
        {v.way && <p className="m-0 mt-1 flex items-center gap-1.5 text-base font-bold text-forest"><Arrow dir={v.way.dir} />往{v.way.dir}方走 {fmt(v.way.d)}</p>}
        {v.known && s.d && <p className="m-0 mt-2 text-base leading-relaxed">{s.d}{s.d.length >= 260 ? '…' : ''}</p>}
        <div className="mt-3 rounded-2xl bg-sage p-3">
          {v.hint ? <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-base leading-relaxed">{v.hints.map((h, i) => <li key={i}>{h}</li>)}</ol>
            : <button type="button" onClick={() => t.seeHint()} className="min-h-11 w-full border-0 bg-transparent text-base font-bold text-forest">給我一點提示</button>}
        </div>
        <div className="mt-4 flex gap-2">
          {v.known && <Btn css tone="cream" className="flex-1" onClick={() => { t.go(); onClose(); }}>帶我去</Btn>}
          <Btn css className="flex-1" onClick={() => { onClose(); openCamera(); }}>我到了，拍照</Btn>
        </div>
        <div className="mt-3 text-center">
          {sure ? (
            <div className="rounded-2xl bg-mustard/25 p-3"><p className="m-0 text-base">放棄後，剩下的路會變遠，還會多走一站，也不會先告訴你地名。{v.room > 1 ? '全隊的路線都會換。' : ''}</p>
              <div className="mt-2 flex gap-2"><Btn css tone="cream" size="md" className="flex-1" onClick={() => setSure(false)}>再找找看</Btn><Btn css tone="mustard" size="md" className="flex-1" onClick={() => { t.skip(); onClose(); }}>放棄這一站</Btn></div></div>
          ) : <button type="button" onClick={() => setSure(true)} className="min-h-11 border-0 bg-transparent px-4 text-sm font-bold text-line-soft">真的找不到，放棄這一站</button>}
        </div>
      </div>
    </div>, document.body);
}

export default function NextStop() {
  const [v, setV] = useState(null), [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    let key = '';
    const on = () => { const n = window.mituTrip?.view() || null, k = JSON.stringify(n && { ...n, way: n.way && [n.way.dir, Math.round(n.way.d / 10)] }); if (k !== key) { key = k; setV(n); } };
    on(); addEventListener('mitu-trip', on); addEventListener('pageshow', on);
    return () => { removeEventListener('mitu-trip', on); removeEventListener('pageshow', on); };
  }, []);
  useEffect(() => { // 右上角的圖層按鈕要排在這張卡片下面
    const ro = new ResizeObserver(() => document.body.style.setProperty('--next-h', `${box.current?.offsetHeight || 0}px`));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const t = window.mituTrip, note = (title, text, btn) => <Card css tint={0.72} className="flex items-center gap-3 p-3.5"><span className="min-w-0 flex-1"><b className="block text-base">{title}</b>{text && <span className="block text-sm text-line-soft">{text}</span>}</span>{btn}</Card>;
  let body;
  if (!v || v.state === 'wait') body = note('正在幫你找下一站…', '需要知道你的位置，請允許定位');
  else if (v.state === 'host') body = note('等房主的手機排好路線…');
  else if (v.state === 'none') body = v.kind === 'quest' ? note('還沒有進行中的任務', '按右邊的齒輪可以退出遊戲') : note('附近沒有適合的古蹟', '走到熱鬧一點的地方再試', <Btn css size="sm" onClick={() => t.again()}>再找一次</Btn>);
  else if (v.state === 'end') body = v.kind === 'quest' ? note('全部關卡都走完了', '和隊友會合，解開最後的謎題', <Btn css size="sm" onClick={() => { location.href = 'quest.html#result'; }}>去解謎</Btn>) : note('這一趟走完了！', `拿到 ${v.score} 分`, <Btn css size="sm" onClick={() => t.again()}>再走一趟</Btn>);
  else if (v.kind === 'quest') body = (
    <Card css tint={0.72} className="p-3.5">
      <div className="flex items-center justify-between gap-2"><b className="font-serif text-lg leading-tight font-black">{v.name}</b><Tag tone="mustard" className="shrink-0">第 {v.no} / {v.total} 站</Tag></div>
      <p className="m-0 mt-1 line-clamp-2 text-sm leading-snug"><b>{v.clueLabel}：</b>{v.clue}</p>
      <div className="mt-2 flex gap-2"><Btn css tone="cream" size="sm" className="flex-1" onClick={() => { location.href = 'quest.html#puzzle'; }}>看線索和提示</Btn><Btn css size="sm" className="flex-1" onClick={openCamera}>我到了，拍照</Btn></div>
    </Card>
  );
  else body = (
    <Card css tint={0.72} className="flex gap-3 p-2.5">
      <button type="button" onClick={() => setOpen(true)} aria-label="放大照片，看這是什麼地方" className="relative size-[92px] shrink-0 overflow-hidden rounded-2xl border-0 bg-sage p-0"><img src={v.stop.img} alt="" className="size-full object-cover" />{v.stop.old && <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[12px] text-white">老照片</span>}</button>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="text-[13px] font-bold text-line-soft">下一站・第 {v.no} / {v.total} 站{v.level ? `・難度 ${v.level + 1}` : ''}{v.room > 1 ? `・${v.room} 人` : ''}</span>
        <b className="truncate font-serif text-lg leading-tight font-black">{v.name}</b>
        <span className="mt-0.5 flex items-center gap-1 truncate text-sm font-bold text-forest">{v.way ? <><Arrow dir={v.way.dir} />{v.way.d < 60 ? '就在附近，對照照片找找看' : `往${v.way.dir} ${fmt(v.way.d)}`}</> : '定位中…'}</span>
        <div className="mt-auto flex gap-2 pt-1">{v.known && <Btn css size="sm" className="flex-1" onClick={() => t.go()}>帶我去</Btn>}<Btn css tone="cream" size="sm" className="flex-1" onClick={() => setOpen(true)}>看提示</Btn></div>
      </div>
    </Card>
  );
  return <div ref={box} className="min-w-0 flex-1">{body}{open && v?.state === 'on' && v.stop && <Detail v={v} onClose={() => setOpen(false)} />}</div>;
}
