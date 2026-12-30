/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  速度太快（走路模式卻超過 25 km/h）：地圖變黑白、不能點，上方告訴玩家「你好像在開車」，請他選真正的交通方式
  - 搭捷運：從剛才經過的車站開始算；搭公車：去拍車內照片；開車：只能看地圖，沒有獎勵、不能互動
  - 停下來可以改回走路；慢下來一分鐘也會自動恢復（規則在 js/game.js 的 setFast、backToWalk）
  開車模式中：玩家卡片下面一條小提示，隨時可以改回走路
*/
import { useEffect, useState } from 'react';
import { Btn, Card } from './book';
import { IconMetro, IconBus, IconBike, IconCar, IconSteps } from './icons';

const Pick = ({ Icon, name, note, onClick }) => (
  <button type="button" onClick={onClick} className="flex min-h-[60px] w-full items-center gap-3 rounded-2xl border-0 bg-sage px-3 text-left text-line active:scale-[.98]">
    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-forest"><Icon size={24} /></span>
    <span className="min-w-0 flex-1 leading-tight"><b className="block text-[17px]">{name}</b><small className="text-[13.5px] text-line-soft">{note}</small></span>
  </button>
);

export default function SpeedLock({ onBus }) {
  const [, redraw] = useState(0), [msg, setMsg] = useState(''), mv = window.mituMove, fast = !!mv?.fast(), car = mv?.get() === 'car', bike = mv?.get() === 'bike';
  useEffect(() => {
    const on = () => redraw((n) => n + 1);
    addEventListener('mitu-move', on);
    return () => removeEventListener('mitu-move', on);
  }, []);
  useEffect(() => {
    setMsg('');
    if (!fast) return undefined;
    const t = setInterval(() => redraw((n) => n + 1), 1500); // 時速一直更新
    return () => clearInterval(t);
  }, [fast, car]);
  const run = (fn) => { const r = fn(); setMsg(r?.no || ''); };
  const top = { top: 'calc(env(safe-area-inset-top) + var(--next-h, 110px) + 22px)' };
  if (fast) return (
    <div role="alertdialog" aria-label={bike ? '騎慢一點' : '你好像在開車'} className="fixed inset-x-3 z-20 mx-auto max-w-[420px]" style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}>
      <Card css blur={12} tint={0.96} className="relative !rounded-[26px] p-4 text-line">
        <span className="absolute inset-0 -z-[1] rounded-[26px] bg-[#FBF6EA]" />
        <div className="flex items-center gap-3">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[#BF4733] text-white">{bike ? <IconBike size={32} /> : <IconCar size={32} />}</span>
          <div className="min-w-0"><h2 className="m-0 font-serif text-[21px] leading-tight font-black">{bike ? '騎慢一點' : '你好像在開車或騎機車'}</h2><p className="m-0 mt-0.5 text-[15px] text-line-soft">{bike ? `時速 ${mv.kmh()} 公里，降到 20 以下就能繼續` : mv.kmh() < 12 ? '現在慢下來了，可以改回走路' : `時速 ${mv.kmh()} 公里，遊戲先暫停`}</p></div>
        </div>
        <p className="m-0 mt-3 mb-2 text-[16px] font-bold">你現在怎麼移動？</p>
        <div className="flex flex-col gap-2">
          <Pick Icon={IconMetro} name="搭捷運" note="算減碳，出站時再按一次" onClick={() => run(mv.metroNow)} />
          <Pick Icon={IconBus} name="搭公車" note="拍一張車內照片就能算" onClick={onBus} />
          {!bike && <Pick Icon={IconBike} name="騎單車" note="時速 25 公里以內才算" onClick={() => run(mv.bike)} />}
          <Pick Icon={IconCar} name="開車或騎機車" note="只能看地圖，不會累積獎勵" onClick={() => run(mv.car)} />
        </div>
        <Btn css tone="cream" size="md" className="mt-2.5 w-full" onClick={() => run(mv.walk)}>我停下來了，改回走路</Btn>
        {msg && <p role="alert" className="m-0 mt-2 rounded-2xl bg-[#BF4733]/12 px-3.5 py-2.5 text-[15px] font-bold text-[#8F2F1F]">{msg}</p>}
      </Card>
    </div>
  );
  if (car) return (
    <div className="gm-carbar fixed left-3 z-10 flex max-w-[calc(100%-86px)] flex-col gap-1" style={top}>
      <button type="button" onClick={() => run(mv.walk)} className="flex min-h-11 items-center gap-2 rounded-full border-0 bg-[#4A4F4C] px-4 text-left text-[14.5px] leading-tight font-bold text-white shadow-[0_4px_14px_rgba(35,48,42,.3)]"><IconCar size={20} /><span>開車中，不累積獎勵</span><span className="flex shrink-0 items-center gap-1 rounded-full bg-white/20 px-2.5 py-1"><IconSteps size={15} />改回走路</span></button>
      {msg && <p role="alert" className="m-0 w-fit rounded-2xl bg-cream px-3 py-2 text-[14px] font-bold text-[#8F2F1F] shadow-[0_4px_14px_rgba(35,48,42,.2)]">{msg}</p>}
    </div>
  );
  return null;
}
