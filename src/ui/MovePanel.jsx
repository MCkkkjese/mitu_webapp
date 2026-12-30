/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  交通方式：按主頁右下角「交通」，從按鈕上方冒出一個對話框（尾巴指著按鈕），點外面或再按一次就收起來
  - 走路：不用按什麼，走就會算
  - 捷運：顯示離你最近的車站，在站旁邊按「進站」、下車出站後按「出站」，和官方行車時間比對（js/ride.js 的 judge）
  - 單車：按「開始騎」，時速 25 公里以內照距離算；照樣能探索，但不算步數
  - 開車：只能看地圖，不累積、不能互動；點「走路」就回來
  - 公車：在車上拍一張車內照片（只在手機上檢查，不上傳），下車按「下車了」
  資料和動作都在 window.mituMove（js/game.js）
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GlassTabs } from '../components/liquid-glass';
import { Btn, Card } from './book';
import { IconSteps, IconMetro, IconBus, IconBike, IconCar } from './icons';
import { co2Of, rideCo2 } from '../../js/week.js';
import PhotoCheck from '../pages/PhotoCheck';

export const MOVES = { walk: { name: '走路', Icon: IconSteps }, bike: { name: '單車', Icon: IconBike }, mrt: { name: '捷運', Icon: IconMetro }, bus: { name: '公車', Icon: IconBus }, car: { name: '開車', Icon: IconCar } };
const TABS = Object.entries(MOVES).map(([value, { name }]) => ({ value, label: name }));
const fmt = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} 公尺` : `${(m / 1000).toFixed(1)} 公里`), g = (kg) => Math.round(kg * 1000);
const Dots = ({ colors }) => <span className="flex shrink-0 gap-1">{colors.map((c) => <i key={c} className="size-4 rounded-full border-2 border-white" style={{ background: c }} />)}</span>;
const Row = ({ colors, name, note }) => <div className="flex min-h-14 items-center gap-2.5 rounded-2xl bg-sage px-3.5"><Dots colors={colors} /><b className="min-w-0 flex-1 truncate text-[18px]">{name}</b><span className="shrink-0 text-[14px] font-bold text-line-soft">{note}</span></div>;

export default function MovePanel({ start, onClose }) {
  const mv = window.mituMove, box = useRef(null), [at, setAt] = useState(null), [photo, setPhoto] = useState(start === 'photo'), [msg, setMsg] = useState(''), [how, setHow] = useState(false), [, redraw] = useState(0);
  const [tab, setTab] = useState(() => mv?.get() || 'walk');
  useLayoutEffect(() => { // 貼在按鈕上面，尾巴對準按鈕中間
    const put = () => { const r = document.querySelector('[data-move-btn]')?.getBoundingClientRect(); if (r?.width) setAt({ bottom: innerHeight - r.top + 14, tail: r.left + r.width / 2 - 12 }); };
    put(); addEventListener('resize', put);
    return () => removeEventListener('resize', put);
  }, []);
  useEffect(() => { // 站到哪、搭了幾分鐘：開著的時候一直更新
    const on = () => redraw((n) => n + 1), t = setInterval(on, 2000);
    addEventListener('mitu-move', on);
    return () => { clearInterval(t); removeEventListener('mitu-move', on); };
  }, []);
  useEffect(() => {
    if (photo) return undefined;
    const out = (e) => { if (!box.current?.contains(e.target) && !e.target.closest?.('[data-move-btn]')) onClose(); }, esc = (e) => { if (e.key === 'Escape') onClose(); };
    addEventListener('pointerdown', out, true); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc); };
  }, [photo]);
  const okNow = tab === 'mrt' && mv?.near()?.ok;
  useEffect(() => setMsg(''), [okNow]); // 走到站旁邊了：拿掉「還差幾公尺」
  if (!mv) return null;
  if (photo) return createPortal(
    <div data-glass-backdrop="" data-glass-skip="" className="paper-dots fixed inset-0 z-[62] overflow-x-hidden overflow-y-auto bg-sage pb-[calc(env(safe-area-inset-bottom)+110px)]">
      <PhotoCheck title="拍車內照片" gpsLabel="有抓到你的位置" tip="坐好或站穩再拍。拍得到座位、拉環或車窗就可以，別拍到別人的臉。" passLabel="開始算這一趟" demo={mv.sim()} gps={() => mv.gps()} back={() => (start === 'photo' ? onClose() : setPhoto(false))} onPass={() => { onClose(); mv.bus(); }} />
    </div>, document.body);
  if (!at) return null;
  const ride = mv.ride(), near = tab === 'mrt' ? mv.near() : null, d = mv.today(), run = (fn) => { const r = fn(); if (r?.no) setMsg(r.no); else onClose(); };
  const other = ride && ride.k !== tab; // 正在搭另一種車
  // 點「走路」就直接改回走路；捷運搭到一半的先問，才不會不小心把這一趟弄丟
  const pick = (v) => { setTab(v); setMsg(v === 'walk' && ride?.k !== 'mrt' ? mv.walk()?.no || '' : ''); };
  return createPortal(
    <div ref={box} role="dialog" aria-label="交通方式" className="mv-box fixed inset-x-3 z-30 mx-auto max-w-[420px]" style={{ bottom: at.bottom, '--tail': `${at.tail}px` }}>
      <Card css blur={12} tint={0.96} className="relative z-[1] !rounded-[26px] p-3.5 text-line">
        <span className="absolute inset-0 -z-[1] rounded-[26px] bg-[#FBF6EA]" />
        <GlassTabs aria-label="交通方式" value={tab} onValueChange={pick} options={TABS} size="lg"
          className="!grid w-full grid-cols-5 !bg-sage [&_[role=radio]]:!px-1 [&_[role=radio]]:!text-[16px] [&_[role=radio]]:!font-bold [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-forest" highlightClassName="bg-white shadow-[0_2px_10px_rgba(35,48,42,.12)]" />
        <div className="mt-3">
          {ride && tab === 'walk' ? (
            <><p className="m-0 text-center text-[16px]">{ride.k === 'mrt' ? `從「${ride.from}」進站，還沒按出站` : <>你現在是<b>{MOVES[ride.k].name}</b>模式</>}</p>{ride.k === 'mrt' && <Btn css size="lg" className="mt-2.5 w-full" onClick={() => run(mv.exit)}>出站，算完這一趟</Btn>}<Btn css tone={ride.k === 'mrt' ? 'cream' : 'forest'} size="lg" className="mt-2 w-full" onClick={() => run(mv.walk)}>{ride.k === 'mrt' ? '這趟不算，改回走路' : '改回走路'}</Btn></>
          ) : other ? (
            <><p className="m-0 text-center text-[16px] font-bold">你現在是{MOVES[ride.k].name}模式</p><Btn css size="md" className="mt-2.5 w-full" onClick={() => { setTab(ride.k); setMsg(''); }}>看{MOVES[ride.k].name}這一趟</Btn></>
          ) : tab === 'walk' ? (
            <p className="m-0 text-center text-[16px] leading-relaxed">帶著謎途走就會算，不用按什麼。<br />每走 1 公里，省 <b className="text-forest">{g(co2Of(1000))} 公克</b>碳。</p>
          ) : tab === 'mrt' ? (ride ? (
            <>
              <Row colors={ride.colors} name={`${ride.from} 進站`} note={`${ride.mins} 分鐘`} />
              <div className="mt-2.5 flex gap-2"><Btn css tone="cream" size="lg" className="flex-1" onClick={() => run(mv.stop)}>取消</Btn><Btn css size="lg" className="flex-[2]" onClick={() => run(mv.exit)}>出站</Btn></div>
              <p className="m-0 mt-2 text-center text-[14px] text-line-soft">下車、走出車站後再按「出站」</p>
            </>
          ) : (
            <>
              <small className="mb-1 block text-[14px] font-bold text-line-soft">離你最近的捷運站</small>
              {near ? <Row colors={near.colors} name={near.name} note={near.ok ? '就在旁邊' : fmt(near.d)} /> : <p className="m-0 rounded-2xl bg-sage px-3.5 py-4 text-[15px]">還在找你的位置…</p>}
              <Btn css size="lg" tone={near?.ok ? 'forest' : 'cream'} className="mt-2.5 w-full" onClick={() => run(mv.enter)}>進站，開始搭車</Btn>
              <p className="m-0 mt-2 text-center text-[14px] text-line-soft">每公里省 {g(rideCo2('mrt', 1000))} 公克碳</p>
            </>
          )) : tab === 'bike' ? (ride ? (
            <>
              <Row colors={['#3E6B4F']} name={`已經騎了 ${ride.m > 5 ? fmt(ride.m) : '0 公尺'}`} note={`${ride.mins} 分鐘`} />
              <Btn css size="lg" className="mt-2.5 w-full" onClick={() => run(mv.walk)}>騎完了，改回走路</Btn>
            </>
          ) : (
            <>
              <p className="m-0 text-center text-[16px] leading-relaxed">YouBike 或自己的單車都可以。<br />時速 25 公里以內才算，不算步數。</p>
              <Btn css size="lg" className="mt-2.5 w-full" onClick={() => run(mv.bike)}>開始騎</Btn>
              <p className="m-0 mt-2 text-center text-[14px] text-line-soft">每公里省 {g(rideCo2('bike', 1000))} 公克碳・要看手機先停下來</p>
            </>
          )) : tab === 'car' ? (
            <>
              <p className="m-0 text-center text-[16px] leading-relaxed">只能看地圖，<br />不會累積獎勵，也不能點地點或撿東西。</p>
              {ride ? <Btn css size="lg" className="mt-2.5 w-full" onClick={() => run(mv.walk)}>停好車，改回走路</Btn> : <Btn css tone="cream" size="lg" className="mt-2.5 w-full" onClick={() => run(mv.car)}>切換成開車模式</Btn>}
            </>
          ) : ride ? (
            <>
              <Row colors={['#3E6B4F']} name={`已經坐了 ${ride.m > 5 ? fmt(ride.m) : '0 公尺'}`} note={`${ride.mins} 分鐘`} />
              <Btn css size="lg" className="mt-2.5 w-full" onClick={() => run(mv.stop)}>下車了</Btn>
            </>
          ) : (
            <>
              <p className="m-0 text-center text-[16px] leading-relaxed">上車後拍一張車內照片，<br />接下來 90 分鐘坐的路都會算。</p>
              <Btn css size="lg" className="mt-2.5 w-full" onClick={() => setPhoto(true)}>拍車內照片</Btn>
              <p className="m-0 mt-2 text-center text-[14px] text-line-soft">每公里省 {g(rideCo2('bus', 1000))} 公克碳</p>
            </>
          )}
          {msg && <p role="alert" className="m-0 mt-2.5 rounded-2xl bg-[#BF4733]/12 px-3.5 py-2.5 text-[15px] leading-snug font-bold text-[#8F2F1F]">{msg}</p>}
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 border-0 border-t border-solid border-line/12 pt-2.5 text-[14px]">
          <span>今天省 <b className="text-[17px] text-forest tabular-nums">{g(d.kg)} 公克</b>碳</span>
          <button type="button" aria-expanded={how} onClick={() => setHow(!how)} className="min-h-9 border-0 bg-transparent px-1 text-[14px] font-bold text-line-soft underline">怎麼算的？</button>
        </div>
        {how && <p className="m-0 text-[13.5px] leading-relaxed text-line-soft">和開車比少排多少。每人每公里：開車 {g(mv.carKg)} 公克、公車 {(mv.rides.bus.kg * 1000).toFixed(1)}、捷運 {g(mv.rides.mrt.kg)}、走路和單車 0（只算騎的時候）。開車和公車是環境部的係數，捷運是台北捷運的碳足跡標籤。車站來自 OpenStreetMap，行車時間來自交通部 TDX。</p>}
      </Card>
    </div>, document.body);
}
