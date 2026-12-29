/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  積分面板：小組總積分、每個隊友現在的狀態和找到幾站、每一站可以拿幾分（一個人玩時只有自己的）
  - 從「現在要做」卡片的積分鈕、「隊友」鈕打開；資料是 window.mituTrip.view() 的 team、list、score、max（js/trip-play.js）
  - 隊友只看得到「在路上／到附近了」和多久前更新，不會看到對方的位置
*/
import { Sheet } from './NextStop';
import { Btn } from './book';

const ago = (t) => { const m = Math.floor((Date.now() - t) / 60000); return m < 2 ? '剛剛' : m < 60 ? `${m} 分鐘前` : '一小時以上'; };
export const stateOf = (m) => (m.local ? '沒帶手機，和房主一起走' : m.me ? (m.k === 'near' ? '到附近了' : '在路上') : !m.t ? '還沒連上' : `${m.k === 'near' ? '到附近了' : '在路上'}・${ago(m.t)}`);

export default function TeamPanel({ v, onClose }) {
  const team = v.team || [], many = team.length > 1, quest = v.kind === 'quest', nameOf = (id) => team.find((m) => m.id === id)?.name;
  return (
    <Sheet label={many ? '隊友和積分' : '積分'} onClose={onClose}>
      <div className="flex items-center justify-between gap-3"><h2 className="m-0 font-serif text-[22px] font-black">{many ? '小組積分' : '我的積分'}</h2><button type="button" aria-label="關閉" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full border-0 bg-sage text-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
      <p className="m-0 mt-1 flex items-baseline gap-1.5"><b className="text-[44px] leading-none font-black text-forest tabular-nums">{v.score}</b><span className="text-[17px] text-line-soft">/ {v.max} 分</span></p>
      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-line/10" aria-hidden="true"><i className="block h-full rounded-full bg-[#D8703F]" style={{ width: `${Math.min(100, (v.score / Math.max(1, v.max)) * 100)}%` }} /></div>
      <p className="m-0 mt-3 rounded-2xl bg-[#D8703F]/14 px-3.5 py-2.5 text-[15px] leading-relaxed">{quest ? <><b>怎樣算過關：</b>走完 {v.list.length} 站，而且拿到 {v.goal} 分。每一站都有到現場就一定夠。{many ? '過關後，分數最高的人會遇到非常稀有的獅仔，有找到站的人是稀有，其他人是普通。' : '過關就有獅仔；拿到八成以上的分數，會是稀有的。'}</> : <>每拍到一站就有 100 分，走完 {v.list.length} 站看結算。</>}</p>

      {many && <section className="mt-5">
        <h3 className="m-0 text-[18px] font-black">隊友現在</h3>
        {team.map((m) => (
          <div key={m.id} className="mt-2 flex min-h-15 items-center gap-3 rounded-2xl bg-sage px-3 py-2">
            <span className={`grid size-10 shrink-0 place-items-center rounded-full text-[17px] font-black ${m.k === 'near' ? 'bg-[#D8703F] text-white' : 'bg-forest text-cream'}`} aria-hidden="true">{[...m.name][0]}</span>
            <span className="min-w-0 flex-1"><b className="block truncate text-[17px]">{m.name}{m.me ? '（你）' : ''}</b><small className="block truncate text-[14px] text-line-soft">{stateOf(m)}</small></span>
            <span className="shrink-0 text-right"><b className="block text-[19px] leading-tight tabular-nums">{m.score} 分</b><small className="text-[13px] text-line-soft">找到 {m.found} 站</small></span>
          </div>
        ))}
        <p className="m-0 mt-2 text-[14px] text-line-soft">誰拍照過關，那一站就算誰找到的；分數是全隊一起的。</p>
      </section>}

      <section className="mt-5">
        <h3 className="m-0 text-[18px] font-black">每一站幾分</h3>
        <ol className="m-0 mt-1 list-none p-0">
          {v.list.map((x) => (
            <li key={x.no} className="flex min-h-12 items-center gap-3 border-0 border-b border-solid border-line/10">
              <span className={`grid size-8 shrink-0 place-items-center rounded-full text-[15px] font-black ${x.st === 'done' ? 'bg-forest text-cream' : x.st === 'now' ? 'bg-[#D8703F] text-white' : 'bg-sage text-line-soft'}`}>{x.no}</span>
              <span className="min-w-0 flex-1"><b className="block truncate text-[16px]">{x.name}</b>{x.st === 'done' && many && nameOf(x.by) && <small className="text-[13px] text-line-soft">{nameOf(x.by)} 找到的</small>}</span>
              <b className={`shrink-0 text-[16px] ${x.st === 'done' ? 'text-forest' : x.st === 'now' ? 'text-[#A3441A]' : 'text-line-soft'}`}>{x.st === 'skip' ? '跳過 0 分' : x.st === 'done' ? `+${x.pts} 分` : `找到 +${x.pts} 分`}</b>
            </li>
          ))}
          {v.finalPts > 0 && <li className="flex min-h-12 items-center gap-3"><span className={`grid size-8 shrink-0 place-items-center rounded-full text-[15px] font-black ${v.finalDone === 'ok' ? 'bg-forest text-cream' : 'bg-[#F6D58B] text-[#3A2606]'}`}>謎</span><b className="min-w-0 flex-1 text-[16px]">最後的謎題</b><b className="shrink-0 text-[16px] text-line-soft">{v.finalDone === 'ok' ? `+${v.finalPts} 分` : v.finalDone === 'skip' ? '跳過 0 分' : `解開 +${v.finalPts} 分`}</b></li>}
        </ol>
        <p className="m-0 mt-2 text-[14px] leading-relaxed text-line-soft">拍照過關 100 分{quest ? '，看過提示 80 分' : ''}，照片對不上改用回報 40 分，跳過 0 分。</p>
      </section>
      <Btn css className="mt-4 w-full" onClick={onClose}>繼續找</Btn>
    </Sheet>
  );
}
