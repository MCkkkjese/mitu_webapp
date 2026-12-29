/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  接任務視窗：點地圖上紅色的「地標任務」標誌就跳出來（js/game.js 發出 mitu-quest-open，detail 是任務代號）
  - 一個人：在起點附近（或展示模式）直接出發，不用再過一頁；未成年要家長同意，所以先到選玩法頁
  - 組隊：直接到 QR Code 房間（quest.html?way=team）；離起點還遠時，大按鈕改成帶路
*/
import { leave } from '../data/leave';
import { useEffect, useRef, useState } from 'react';
import { Btn, Card } from './book';
import { IconClose, IconPuzzle, QuestMark } from './icons';
import { QUESTS, RESUME_URL, distM, fmtM } from '../data/quest';
import { saveTrip, saveMine, questTrip } from '../../js/trip.js';
import { endParty } from '../../js/lion-rarity.js';
import { quitRoom } from '../../js/room.js';
import { track } from '../../js/cloud-content.js';

const START_M = 300; // 和 src/pages/Team.jsx 一樣
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || {}; } catch (e) { return {}; } };
const Star = ({ on }) => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.1l-5.7 3.2 1.2-6.4-4.7-4.4 6.4-.8Z" fill={on ? '#E9A93A' : 'rgba(35,48,42,.12)'} /></svg>;

export default function QuestCard() {
  const [id, setId] = useState(''), [busy, setBusy] = useState(false), [, tick] = useState(0), box = useRef(null), q = QUESTS.find((x) => x.id === id);
  useEffect(() => {
    const on = (e) => { setBusy(false); setId(String(e.detail || '')); };
    addEventListener('mitu-quest-open', on);
    return () => removeEventListener('mitu-quest-open', on);
  }, []);
  useEffect(() => {
    if (!id) return undefined;
    window.mituKeep?.sfx('unlock'); navigator.vibrate?.(25); box.current?.focus();
    const key = (e) => e.key === 'Escape' && setId(''), timer = setInterval(() => tick((n) => n + 1), 2000); // 邊走邊更新距離
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); clearInterval(timer); };
  }, [id]);
  if (!q) return null;
  const me = window.mituMe?.(), sim = !!window.mituIsSim?.(), d = me && !sim ? distM(me, q.stops[0].at) : null, here = sim || (d != null && d <= START_M);
  const hard = q.km > 2.2 ? 3 : q.km > 1.4 ? 2 : 1, cleared = !!read('mitu-game').questClear?.[q.id], minor = ['kid', 'teen'].includes(read('mitu-team-me').age);
  const solo = async () => {
    if (minor) { leave(`quest.html?id=${q.id}`); return; }
    setBusy(true);
    await Promise.race([quitRoom(), new Promise((r) => setTimeout(r, 1200))]); // 之前的房間先離開，不然會跟到別隊的路線
    endParty(); saveMine([], false); saveTrip(questTrip(q)); track('start', q.id);
    leave(RESUME_URL);
  };
  return (
    <div className="fixed inset-0 z-[62] grid place-items-center overflow-x-hidden overflow-y-auto bg-[#1c120c]/65 px-5 py-10" onClick={() => setId('')}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`地標任務：${q.name}`} onClick={(e) => e.stopPropagation()} className="qc-in relative w-full max-w-[350px] pt-[50px] outline-none">
        <span className="qc-rays" aria-hidden="true" />
        <span className="qc-mark absolute top-0 left-1/2 z-[2] -translate-x-1/2"><QuestMark size={96} /></span>
        <Card css tint={0.98} className="relative !rounded-[30px] !border-[3px] !border-[#B5482E] p-0 pb-4">
          <span className="absolute inset-0 rounded-[26px] bg-[#FFF9EC]" aria-hidden="true" />{/* 實色底：玻璃會透出後面的地圖，字看不清楚 */}
          <div className="relative h-[176px] overflow-hidden rounded-t-[26px] bg-[#7A3A26]">
            {q.stops[0].img && <img src={q.stops[0].img} alt="" className="qc-zoom size-full object-cover" />}
            <span className="absolute inset-0 bg-[linear-gradient(rgba(28,18,12,.35),transparent_40%,rgba(28,18,12,.86))]" />
            <button type="button" aria-label="關閉" onClick={() => setId('')} className="absolute top-2.5 right-2.5 grid size-11 place-items-center rounded-full border-0 bg-black/40 text-white"><IconClose size={20} /></button>
            <div className="absolute inset-x-4 bottom-3 text-center text-white"><h2 className="m-0 font-serif text-[25px] leading-tight font-black">{q.name}</h2><p className="m-0 mt-0.5 text-[14px]">{q.area}{cleared && '・完成過'}</p></div>
          </div>
          <div className="relative px-4 pt-3.5">
            <div className="flex items-center justify-between text-[15px] font-bold"><span className="flex items-center gap-1">難度<span className="flex" role="img" aria-label={`難度 ${hard}，最高 3`}>{[1, 2, 3].map((n) => <Star key={n} on={n <= hard} />)}</span></span><span>{q.km} 公里・約 {q.stops.length * 15 + q.minutes} 分鐘</span></div>
            {/* 闖關路線：每一站都是問號，最後是獅仔 */}
            <div className="mt-3 flex items-center" role="img" aria-label={`${q.stops.length} 站，走完會遇到獅仔`}>
              {q.stops.map((s, i) => <span key={s.n} className="contents"><b className="qc-node grid size-10 shrink-0 place-items-center rounded-full border-[3px] border-[#B5482E] bg-white font-serif text-[20px] font-black text-[#B5482E]" style={{ animationDelay: `${0.25 + i * 0.09}s` }}>?</b><i className="h-0 flex-1 border-t-[3px] border-dotted border-[#B5482E]/50" /></span>)}
              <span className="qc-node grid size-14 shrink-0 place-items-center rounded-full bg-[#F6D58B]" style={{ animationDelay: `${0.25 + q.stops.length * 0.09}s` }}><img src="icons/game/lions/kinmen.webp" alt="" className="size-12 object-contain brightness-0 opacity-60" /></span>
            </div>
            <p className="m-0 mt-2.5 text-center text-[15px] leading-snug">解開 {q.stops.length} 個線索，找到迷路的獅仔！</p>
            <div className="mt-3 flex justify-center gap-2 text-[14px] font-bold">
              <span className="flex items-center gap-1.5 rounded-full bg-[#F6D58B]/60 px-3 py-1.5"><IconPuzzle size={18} />最多 {q.stops.length * 100 + (q.final ? 100 : 0)} 分</span>
              <span className="flex items-center gap-1.5 rounded-full bg-[#F6D58B]/60 px-3 py-1.5"><img src="icons/game/food/kueh.png" alt="" className="size-5 object-contain" />支線送紅龜粿</span>
            </div>
            {here ? <Btn css tone="coral" disabled={busy} onClick={solo} className="qc-go mt-4 !h-[60px] w-full !rounded-[20px] !bg-[#B5482E] !text-[21px] !font-black">{busy ? '出發中…' : '接下任務！'}</Btn>
              : <Btn css tone="coral" onClick={() => { setId(''); window.mituNavQuest?.(q.id); }} className="qc-go mt-4 !h-[60px] w-full !rounded-[20px] !bg-[#B5482E] !text-[19px] !font-black">帶我去起點{d != null ? `（${fmtM(d)}）` : ''}</Btn>}
            {!here && <p className="m-0 mt-1.5 text-center text-[14px] text-line-soft">走到起點 {START_M} 公尺內，就能接下任務</p>}
            <Btn css tone="cream" size="md" className="mt-2 w-full" onClick={() => { leave(`quest.html?id=${q.id}&way=team`); }}>約朋友一起解</Btn>
          </div>
        </Card>
      </div>
    </div>
  );
}
