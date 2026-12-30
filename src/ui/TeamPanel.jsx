/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊戲中從上方卡片打開的兩塊：
  - TeamPanel「積分排名」：每個人一張方形卡片，左右滑，看得到名次、幾分、找到幾站、在哪個狀態，還有照現在的分數會遇到哪種獅仔
  - RoutePanel「整條路線」：點「第幾站・共幾站」打開，每一站找到了沒、誰找到的、拿幾分
  資料是 window.mituTrip.view()（js/trip-play.js）；隊友只看得到「在路上／到附近了」，不會看到對方的位置
*/
import { Sheet } from './NextStop';
import { Btn } from './book';
import { face, Rar } from './QuestResult';
import { RoleTeam } from './RolePage';

const ago = (t) => { const m = Math.floor((Date.now() - t) / 60000); return m < 2 ? '剛剛' : m < 60 ? `${m} 分鐘前` : '一小時以上'; };
export const stateOf = (m) => (m.local ? '和房主一起走' : m.me ? (m.k === 'near' ? '到附近了' : '在路上') : !m.t ? '還沒連上' : `${m.k === 'near' ? '到附近了' : '在路上'}・${ago(m.t)}`);
const Top = ({ title, onClose }) => <div className="flex items-center justify-between gap-3"><h2 className="m-0 min-w-0 truncate font-serif text-[23px] font-black">{title}</h2><button type="button" aria-label="關閉" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full border-0 bg-sage text-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>;
const Bar = ({ v }) => (
  <div className="relative mt-3 mb-7 h-3.5 rounded-full bg-line/10" role="img" aria-label={`現在 ${v.score} 分${v.goal ? `，過關要 ${v.goal} 分` : ''}`}><i className={`qr-bar block h-full rounded-full ${v.goal && v.score >= v.goal ? 'bg-forest' : 'bg-[#D8703F]'}`} style={{ width: `${Math.min(100, (v.score / Math.max(1, v.max)) * 100)}%` }} />
    {v.goal > 0 && <><span className="absolute -top-1 h-5.5 w-[3px] rounded bg-line" style={{ left: `${(v.goal / v.max) * 100}%` }} /><small className="absolute top-5 -translate-x-1/2 text-[13px] font-bold whitespace-nowrap" style={{ left: `${(v.goal / v.max) * 100}%` }}>過關 {v.goal} 分</small></>}</div>
);
const MEDAL = ['bg-[#F2C766] text-[#3A2606]', 'bg-[#D5D2C6] text-line', 'bg-[#DDB08A] text-[#3A2606]'];

function Tile({ m, i, quest }) {
  const first = m.place === 1 && m.score > 0;
  return (
    <div className={`pc-tile relative flex w-[156px] shrink-0 snap-start flex-col items-center rounded-[26px] px-3 pt-4 pb-3.5 text-center ${first ? 'bg-gradient-to-b from-[#FFF0C4] to-[#F6D58B]' : 'bg-white'} ${m.me ? 'shadow-[0_0_0_3px_#D8703F,0_8px_20px_rgba(35,48,42,.14)]' : 'shadow-[0_8px_20px_rgba(35,48,42,.12)]'}`} style={{ animationDelay: `${i * 0.07}s` }}>
      {!m.local && <b className={`absolute top-2.5 left-2.5 grid size-8 place-items-center rounded-full text-[17px] font-black ${MEDAL[m.place - 1] || 'bg-sage text-line-soft'}`} aria-label={`第 ${m.place} 名`}>{m.place}</b>}
      {m.me && <span className="absolute top-3 right-2.5 rounded-full bg-[#B4481F] px-2 py-0.5 text-[12.5px] font-black text-white">你</span>}
      {face(m, 68)}
      <b className="mt-2 max-w-full truncate text-[17px]">{m.name}</b>
      {m.local ? <span className="mt-1 text-[14px] text-line-soft">沒帶手機<br />和大家一起走</span> : <>
        <span className="leading-none"><b className="text-[36px] font-black tabular-nums">{m.score}</b><small className="ml-0.5 text-[15px] font-bold">分</small></span>
        <small className="mt-1 text-[14px]">找到 {m.found} 站</small>
        <small className={`mt-0.5 text-[13px] ${m.k === 'near' ? 'font-bold text-[#A3441A]' : 'text-line-soft'}`}>{stateOf(m)}</small>
        {quest && <span className="mt-2"><Rar t={m.tier} /></span>}</>}
    </div>
  );
}

export default function TeamPanel({ v, onClose, onRoute }) {
  if (v.kind === 'quest' && (v.team || []).filter((m) => !m.local).length > 1) return ( // 地標任務組隊：分工一起走，不排名
    <Sheet label="全隊積分" onClose={onClose}>
      <Top title="全隊積分" onClose={onClose} />
      <p className="m-0 mt-1 flex items-baseline gap-1.5"><b className="text-[42px] leading-none font-black text-forest tabular-nums">{v.score}</b><span className="text-[16px] text-line-soft">/ {v.max} 分</span></p>
      <Bar v={v} />
      <RoleTeam v={v} stateOf={stateOf} face={face} />
      <p className="m-0 mt-3 text-center text-[15px] leading-relaxed text-line-soft">分數是大家一起的。過關後每個人都有獅仔，拿到八成以上的分數，就是非常稀有的。</p>
      <div className="mt-4 flex gap-2.5"><Btn css tone="cream" className="flex-1 !h-13" onClick={onRoute}>每一站幾分</Btn><Btn css className="flex-1 !h-13" onClick={onClose}>繼續走</Btn></div>
    </Sheet>
  );
  const quest = v.kind === 'quest', raw = (v.team || []).length ? v.team : [{ id: 'me', name: '你', me: true, score: v.score, found: v.list.filter((x) => x.st === 'done').length, k: 'way', t: 1 }];
  const phones = raw.filter((m) => !m.local), many = phones.length > 1, top = Math.max(0, ...phones.map((m) => m.score));
  const team = raw.map((m) => ({ ...m, place: 1 + phones.filter((x) => x.score > m.score).length, tier: many ? (m.score && m.score === top ? 'very' : m.score ? 'rare' : 'common') : v.score >= v.max * 0.8 ? 'rare' : 'common' })).sort((a, b) => !!a.local - !!b.local || b.score - a.score);
  const me = team.find((m) => m.me), gap = me && top - me.score;
  return (
    <Sheet label="積分排名" onClose={onClose}>
      <Top title={many ? '積分排名' : '我的積分'} onClose={onClose} />
      <p className="m-0 mt-1 flex items-baseline gap-1.5">{many && <span className="text-[16px] font-bold">全隊一共</span>}<b className="text-[42px] leading-none font-black text-forest tabular-nums">{v.score}</b><span className="text-[16px] text-line-soft">/ {v.max} 分</span></p>
      <Bar v={v} />
      {many && <p className="m-0 mb-2 text-[17px] font-black" role="status">{!top ? '還沒有人得分，快去找第一站！' : gap ? `再拿 ${gap} 分就追上第一名` : team.filter((m) => m.place === 1 && !m.local).length > 1 ? '並列第一，下一站見真章！' : '你現在是第一名！'}</p>}
      <div className={`-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pt-1.5 pb-4 [scrollbar-width:none] [touch-action:pan-x_pan-y] [&::-webkit-scrollbar]:hidden ${team.length < 3 ? 'justify-center' : ''}`}>{team.map((m, i) => <Tile key={m.id} m={m} i={i} quest={quest} />)}</div>
      {quest && <p className="m-0 text-center text-[15px] leading-relaxed text-line-soft">卡片下面是照現在的分數會遇到的獅仔。{many ? '誰拍照過關，分數就算誰的；分數最高的人遇到最稀有的。' : '拿到八成以上的分數，會遇到稀有獅仔。'}</p>}
      <div className="mt-4 flex gap-2.5"><Btn css tone="cream" className="flex-1 !h-13" onClick={onRoute}>每一站幾分</Btn><Btn css className="flex-1 !h-13" onClick={onClose}>繼續找</Btn></div>
    </Sheet>
  );
}

export function RoutePanel({ v, onClose, onMap }) {
  const quest = v.kind === 'quest', nameOf = (id) => v.team?.find((m) => m.id === id)?.name, many = (v.team || []).length > 1, last = v.list.length - 1;
  return (
    <Sheet label="整條路線" onClose={onClose}>
      <Top title={v.title} onClose={onClose} />
      <p className="m-0 mt-1 flex items-baseline gap-1.5"><b className="text-[42px] leading-none font-black text-forest tabular-nums">{v.score}</b><span className="text-[16px] text-line-soft">/ {v.max} 分</span></p>
      <Bar v={v} />
      <ol className="m-0 list-none p-0">
        {v.list.map((x, i) => {
          const done = x.st === 'done', skip = x.st === 'skip', now = x.st === 'now';
          return (
            <li key={x.no} className="pc-tile relative flex items-center gap-3 pb-3" style={{ animationDelay: `${i * 0.06}s` }}>
              {(i < last || v.finalPts > 0) && <i className={`absolute top-9 left-[21px] h-full w-1 ${done || skip ? 'bg-forest/45' : 'bg-line/12'}`} aria-hidden="true" />}
              <span className={`relative z-[1] grid size-[46px] shrink-0 place-items-center rounded-full border-[3px] border-cream text-[19px] font-black ${done ? 'bg-forest text-cream' : now ? 'bg-[#D8703F] text-white' : 'bg-sage text-line-soft'}`}>{x.no}</span>
              <div className={`flex min-h-[62px] min-w-0 flex-1 items-center gap-2 rounded-[18px] px-3.5 py-2 ${now ? 'bg-[#D8703F]/16' : 'bg-white'}`}>
                <span className="min-w-0 flex-1"><b className="block truncate text-[17px]">{x.name}</b><small className={`block truncate text-[14px] ${now ? 'font-bold text-[#A3441A]' : 'text-line-soft'}`}>{done ? (many && !quest && nameOf(x.by) ? `${nameOf(x.by)} 找到的` : '找到了') : skip ? '跳過了' : now ? '現在要找這一站' : '還沒到'}</small></span>
                <b className={`shrink-0 text-right text-[20px] leading-none tabular-nums ${done ? 'text-forest' : 'text-line-soft'}`}>{skip ? '0' : `+${x.pts}`}<small className="ml-0.5 text-[13px]">分</small></b>
              </div>
            </li>);
        })}
        {v.finalPts > 0 && <li className="flex items-center gap-3 pb-3"><span className={`relative z-[1] grid size-[46px] shrink-0 place-items-center rounded-full border-[3px] border-cream text-[18px] font-black ${v.finalDone === 'ok' ? 'bg-forest text-cream' : 'bg-[#F6D58B] text-[#3A2606]'}`}>謎</span><div className="flex min-h-[62px] flex-1 items-center rounded-[18px] bg-white px-3.5"><b className="flex-1 text-[17px]">最後的謎題</b><b className="text-[20px] text-line-soft">{v.finalDone === 'skip' ? 0 : `+${v.finalPts}`}<small className="ml-0.5 text-[13px]">分</small></b></div></li>}
      </ol>
      <p className="m-0 rounded-2xl bg-sage px-3.5 py-2.5 text-[15px] leading-relaxed">拍照過關 100 分{quest ? '，看過提示 80 分' : ''}，照片對不上先過關 40 分，跳過 0 分。</p>
      <div className="mt-4 flex gap-2.5">{onMap && <Btn css tone="cream" className="flex-1 !h-13" onClick={onMap}>在地圖上看</Btn>}<Btn css className="flex-1 !h-13" onClick={onClose}>繼續找</Btn></div>
    </Sheet>
  );
}
