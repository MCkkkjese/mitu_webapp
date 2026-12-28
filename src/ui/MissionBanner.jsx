/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地圖上方的任務提示：從活動頁按「去地圖解」過來時，告訴玩家現在在解哪個任務、怎麼完成、做到哪裡
  進度由 js/game.js 的 mitu-daily 事件即時更新；完成後 6 秒自動收起來
*/
import { useEffect, useState } from 'react';
import { Card } from './book';
import { MISSION_ICON } from './icons';
import { getNow, setNow, progressOf, MISSION_POINTS } from '../../js/daily.js';

const saved = () => { try { return JSON.parse(localStorage.getItem('mitu-game') || 'null')?.daily || {}; } catch (e) { return {}; } };

export default function MissionBanner({ className = '' }) {
  const [m, setM] = useState(getNow), [daily, setDaily] = useState(saved);
  useEffect(() => {
    const pick = () => { setM(getNow()); setDaily(saved()); };
    const bump = (e) => setDaily({ ...e.detail, done: { ...e.detail.done } });
    addEventListener('mitu-now-mission', pick); addEventListener('mitu-daily', bump);
    return () => { removeEventListener('mitu-now-mission', pick); removeEventListener('mitu-daily', bump); };
  }, []);
  const p = m && progressOf(m, daily), close = () => { setNow(''); setM(null); };
  useEffect(() => { if (!p?.done) return undefined; const t = setTimeout(close, 6000); return () => clearTimeout(t); }, [p?.done, m?.id]);
  if (!m) return null;
  const Icon = MISSION_ICON[m.icon];
  return (
    <div role="status" className={className}>
      <Card css tint={0.72} className="flex items-center gap-3 py-2.5 pr-2 pl-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-full ${p.done ? 'bg-forest text-cream' : 'bg-mustard text-line'}`}><Icon size={24} /></span>
        <div className="min-w-0 flex-1">
          <p className="m-0 flex items-baseline justify-between gap-2"><b className="truncate text-base leading-tight">{p.done ? '任務完成！' : m.name}</b><span className="shrink-0 text-[13px] font-bold text-forest tabular-nums">{p.done ? `+${MISSION_POINTS} 分` : p.text}</span></p>
          <div className="my-1.5 h-1.5 overflow-hidden rounded-full bg-line/12"><div className={`h-full rounded-full transition-[width] duration-500 ${p.done ? 'bg-forest' : 'bg-mustard'}`} style={{ width: `${p.done ? 100 : p.pct}%` }} /></div>
          <p className="m-0 text-[13px] leading-snug text-line-soft">{p.done ? m.name : m.how}</p>
        </div>
        <button type="button" aria-label="不解這個任務了" onClick={close} className="grid size-11 shrink-0 place-items-center rounded-full border-0 bg-transparent text-line-soft"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </Card>
    </div>
  );
}
