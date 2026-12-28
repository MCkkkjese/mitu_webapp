/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  附近的地標任務清單：由近到遠；活動頁的「地標任務」總覽、選玩法頁換任務都用這個
  onPick(任務) 開始玩；onMap(任務) 在地圖上看（不給就沒有這顆按鈕）
*/
import { useMemo, useState } from 'react';
import { Card, Btn, Tag } from './book';
import { QUESTS, distM, fmtM, runSummary, RESUME_URL } from '../data/quest';

const last = () => { try { const a = JSON.parse(localStorage.getItem('mitu-at') || 'null'); if (Array.isArray(a) && a.every(Number.isFinite)) return a; const t = JSON.parse(localStorage.getItem('mitu-trail') || '[]').at(-1); return t ? [t[0], t[1]] : null; } catch (e) { return null; } };
export const nearQuests = (at) => QUESTS.filter((q) => q.ready).map((q) => ({ q, d: at ? distM(at, q.stops[0].at) : null })).sort((a, b) => a.d - b.d);

const cleared = () => { try { return JSON.parse(localStorage.getItem('mitu-game') || '{}').questClear || {}; } catch (e) { return {}; } };
const START_M = 300; // 和 src/pages/Team.jsx 一樣：走到起點附近才能開始

export default function QuestList({ at, onPick, onMap }) {
  const [n, setN] = useState(8), [find, setFind] = useState(''), here = at || last(), done = cleared();
  const all = useMemo(() => nearQuests(here), [here?.[0], here?.[1]]), run = runSummary(), key = find.trim().replaceAll('臺', '台');
  const list = key ? all.filter(({ q }) => `${q.name}${q.area}`.replaceAll('臺', '台').includes(key)) : all;
  return (
    <div className="flex flex-col gap-3">
      {run && <Btn css tone="mustard" className="w-full" onClick={() => { (window.top || window).location.href = RESUME_URL; }}>繼續「{run.name}」（{run.text}）</Btn>}
      <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="找縣市或任務名稱" aria-label="找地標任務" className="h-12 w-full min-w-0 rounded-2xl border border-line/15 bg-white/85 px-4 text-base text-line" />
      {list.slice(0, n).map(({ q, d }) => (
        <Card key={q.id} css className="flex gap-3 p-3">
          {q.stops[0].img ? <img src={q.stops[0].img} alt="" loading="lazy" className="size-[92px] shrink-0 rounded-2xl bg-sage object-cover" /> : <span className="grid size-[92px] shrink-0 place-items-center rounded-2xl bg-forest text-cream"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9.5 12 4l9 5.5M5 10v8M10 10v8M14 10v8M19 10v8M3 20.5h18" /></svg></span>}
          <div className="flex min-w-0 flex-1 flex-col">
            <b className="truncate font-serif text-lg leading-tight font-black">{q.name}{done[q.id] && <Tag tone="forest" className="ml-1.5 align-middle font-sans">完成過</Tag>}</b>
            <span className="truncate text-sm text-line-soft">{q.area}</span>
            <span className="text-sm">{q.stops.length} 站・{q.km} 公里{d != null && <b className="ml-1.5 text-forest">離你 {fmtM(d)}</b>}</span>
            {d != null && d <= START_M && <span className="text-[13px] font-bold text-[#A3522A]">你就在起點附近，現在就能玩</span>}
            <div className="mt-auto flex gap-2 pt-1.5">{onMap && <Btn css tone="cream" size="sm" className="flex-1" onClick={() => onMap(q)}>看地圖</Btn>}<Btn css size="sm" className="flex-1" onClick={() => onPick(q)}>{onMap ? '開始玩' : '選這個'}</Btn></div>
          </div>
        </Card>
      ))}
      {!list.length && <p className="m-0 py-6 text-center text-base text-line-soft">找不到「{find.trim()}」的任務</p>}
      {list.length > n && <Btn css tone="cream" className="w-full" onClick={() => setN(n + 12)}>看更多（還有 {list.length - n} 個）</Btn>}
      {QUESTS.some((q) => q.auto) && <p className="m-0 text-center"><Tag tone="cream">範例路線</Tag><span className="mt-1.5 block text-[13px] text-line-soft">地點、照片和介紹來自文化部文化資產局</span></p>}
    </div>
  );
}
