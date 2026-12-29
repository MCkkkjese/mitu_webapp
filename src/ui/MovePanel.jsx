/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  選交通方式：走路、捷運、公車（主頁右下角「交通」鈕打開），下面是今天省下的碳從哪裡來
  - 捷運靠定位判斷；公車要在車上拍一張車內照片（只在手機上檢查，不上傳）。規則在 js/ride.js，計算在 js/week.js
*/
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Sheet } from './NextStop';
import { Btn, Card } from './book';
import { IconSteps, IconMetro, IconBus, IconClose } from './icons';
import { co2Of, rideCo2 } from '../../js/week.js';
import PhotoCheck from '../pages/PhotoCheck';

export const MOVES = { walk: { name: '走路', Icon: IconSteps }, mrt: { name: '捷運', Icon: IconMetro }, bus: { name: '公車', Icon: IconBus } };
const HOW = { walk: '走到哪算到哪，還能撿東西', mrt: '進站和出站時打開謎途就好', bus: '上車後拍一張車內照片' };
const km = (m) => (m / 1000).toFixed(1);

export default function MovePanel({ onClose }) {
  const mv = window.mituMove, [now, setNow] = useState(mv?.get() || 'walk'), [photo, setPhoto] = useState(false);
  if (!mv) return null;
  const d = mv.today(), save = { walk: co2Of(1000), mrt: rideCo2('mrt', 1000), bus: rideCo2('bus', 1000) };
  const go = (k) => { setNow(k); onClose(); setTimeout(() => mv.set(k), 90); }; // 面板收起來之後，提示才會亮在上方狀態列
  const rows = [['walk', d.m, co2Of(d.m)], ['mrt', d.mrt, rideCo2('mrt', d.mrt)], ['bus', d.bus, rideCo2('bus', d.bus)]];
  if (photo) return createPortal(
    <div data-glass-backdrop="" data-glass-skip="" className="paper-dots fixed inset-0 z-[62] overflow-x-hidden overflow-y-auto bg-sage pb-[calc(env(safe-area-inset-bottom)+110px)]">
      <PhotoCheck title="拍車內照片" gpsLabel="有抓到你的位置" tip="坐好或站穩再拍。拍得到座位、拉環或車窗就可以，別拍到別人的臉。" passLabel="開始算這一趟" demo={!!window.mituIsSim?.()} gps={() => mv.gps()} back={() => setPhoto(false)} onPass={() => go('bus')} />
    </div>, document.body);
  return (
    <Sheet label="交通方式" onClose={onClose}>
      <div className="mb-3 flex items-center justify-between"><h2 className="m-0 font-serif text-[22px] font-black">現在怎麼移動？</h2><button type="button" aria-label="關閉" onClick={onClose} className="grid size-11 place-items-center rounded-full border-0 bg-sage text-line"><IconClose size={20} /></button></div>
      <div className="flex flex-col gap-2.5" role="group" aria-label="交通方式">
        {Object.entries(MOVES).map(([k, { name, Icon }]) => (
          <Card key={k} css flat blur={0} tint={now === k ? 0.95 : 0.7} className={now === k ? 'ring-[2.5px] ring-forest' : ''}>
            <button type="button" aria-pressed={now === k} onClick={() => (k === 'bus' && now !== 'bus' ? setPhoto(true) : go(k))} className="flex min-h-[72px] w-full items-center gap-3 rounded-[22px] border-0 bg-transparent px-3.5 text-left text-line">
              <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${now === k ? 'bg-forest text-cream' : 'bg-sage text-forest'}`}><Icon size={27} /></span>
              <span className="min-w-0 flex-1"><b className="block text-[18px] leading-tight">{name}{now === k && <small className="ml-2 rounded-full bg-forest px-2 py-0.5 text-[12px] text-cream">現在</small>}</b><small className="text-[14px] leading-snug text-line-soft">{HOW[k]}</small></span>
              <span className="shrink-0 text-right leading-tight"><b className="block text-[17px] text-forest">省 {Math.round(save[k] * 1000)} 公克</b><small className="text-[12px] text-line-soft">每公里</small></span>
            </button>
          </Card>
        ))}
      </div>
      {now === 'bus' && <Btn css tone="cream" size="md" className="mt-2.5 w-full" onClick={() => go('walk')}>下車了</Btn>}
      <h3 className="m-0 mt-5 flex items-baseline justify-between text-[18px] font-black">今天省下的碳<span className="text-[20px] text-forest tabular-nums">{Math.round(d.kg * 1000)} 公克</span></h3>
      <ul className="m-0 mt-1.5 list-none rounded-2xl bg-sage px-3.5 py-1.5 text-[15px]">
        {rows.map(([k, m, kg]) => <li key={k} className={`flex min-h-10 items-center gap-2 ${m ? '' : 'opacity-55'}`}><b className="w-12">{MOVES[k].name}</b><span className="flex-1 text-line-soft tabular-nums">{km(m)} 公里</span><b className="text-forest tabular-nums">{Math.round(kg * 1000)} 公克</b></li>)}
      </ul>
      <details className="mt-2 text-[14px] text-line-soft">
        <summary className="min-h-11 cursor-pointer py-2.5 font-bold">怎麼算的？</summary>
        <p className="m-0 leading-relaxed">和開車比，少排多少碳。每人每公里：開車 {Math.round(mv.car * 1000)} 公克、公車 {(mv.rides.bus.kg * 1000).toFixed(1)} 公克、捷運 {Math.round(mv.rides.mrt.kg * 1000)} 公克（含車站用電）、走路 0。開車和公車是環境部的碳足跡係數，捷運是台北捷運 2025 年的碳足跡標籤，其他縣市的捷運也先用這個數字。</p>
        <p className="m-0 mt-2 leading-relaxed">捷運站的位置來自 OpenStreetMap。沒選「捷運」時，搭地下路段也會自動算；高架路段要先選。</p>
      </details>
    </Sheet>
  );
}
