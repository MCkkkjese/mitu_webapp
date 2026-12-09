/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  主頁＝一張大地圖（照繪本風原型 01 首頁迷霧地圖）
  - 整頁是真實道路的繪本風地圖，沒走過的地方起霧
  - 地圖上有好幾個「關卡」：進行中的畫完整路線，其他關卡是一面小旗子，點了下面跳出關卡卡片可以加入
  - 上面卡片：進行中的關卡＋點亮進度；下面卡片：下一關／選到的關卡；右邊：回到我的位置
  元件全部是 Liquid Glass（src/ui/book.jsx）。
*/
import { useEffect, useState } from 'react';
import BookMap from '../ui/BookMap';
import { Card, Btn, RoundBtn, Tag } from '../ui/book';
import { QUESTS } from '../data/quest';
import { toast } from '../ui/Toast';

const IconLocate = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </svg>
);

// 兩點距離（公尺）
function dist([a, b], [c, d]) {
  const r = Math.PI / 180, x = (c - a) * r * Math.cos(((b + d) / 2) * r), y = (d - b) * r;
  return Math.hypot(x, y) * 6371000;
}

export default function Home() {
  const active = QUESTS[0];
  const cur = active.stops.find((s) => s.current);
  const [picked, setPicked] = useState(null);   // 點到的其他關卡
  const [focus, setFocus] = useState(null);
  const [gps, setGps] = useState(null);         // 真的 GPS 位置

  // GPS：在關卡附近（3 公里內）才用真的位置當「我」，不然維持示範位置
  useEffect(() => {
    if (!navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (p) => setGps([p.coords.longitude, p.coords.latitude]),
      () => {}, { enableHighAccuracy: true, maximumAge: 10000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);
  const near = gps && dist(gps, active.stops[0].at) < 3000;

  const locate = () => {
    if (!gps) { toast('還沒拿到你的位置（請允許定位）'); setFocus([...active.me]); return; }
    if (!near) { toast(`你離${active.name}約 ${(dist(gps, active.stops[0].at) / 1000).toFixed(1)} km，先顯示示範位置`); setFocus([...active.me]); return; }
    setFocus([...gps]);
  };
  const back = () => { setPicked(null); setFocus({ ...active }); };

  return (
    <div className="fixed inset-0 bg-[#DFE8DC]">
      <BookMap quests={QUESTS} active={active.id} fog labels interactive me={near ? gps : null}
        onPick={(q) => { setPicked(q); setFocus({ ...q }); }} focus={focus}
        padding={{ top: 150, bottom: 270, left: 50, right: 50 }} className="absolute inset-0" />

      {/* 進行中的關卡 */}
      <div className="absolute inset-x-4" style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}>
        <Card className="p-4" onClick={back}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="m-0 text-xl font-bold leading-tight">{active.name}</h1>
              <p className="m-0 mt-1 text-xs text-line-soft">{active.area}・{active.stops.length} 關・{active.km} km</p>
            </div>
            <div className="flex items-center gap-2 pt-1 text-xs">
              <span className="flex items-center gap-1"><i className="size-2.5 rounded-full bg-coral" />我</span>
              <span className="flex items-center gap-1"><i className="size-2.5 rounded-full" style={{ background: active.mate.color }} />{active.mate.name}</span>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E6DDCB]">
              <div className="h-full rounded-full bg-forest" style={{ width: `${active.lit}%` }} />
            </div>
            <span className="text-xs">已點亮 {active.lit}%</span>
          </div>
        </Card>
      </div>

      {/* 回到我的位置 */}
      <div className="absolute right-4" style={{ bottom: `calc(env(safe-area-inset-bottom) + ${picked ? 250 : 200}px)` }}>
        <RoundBtn label="回到我的位置" onClick={locate}><IconLocate /></RoundBtn>
      </div>

      {/* 下一關／選到的關卡 */}
      <div className="absolute inset-x-4" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 96px)' }}>
        {picked ? (
          <Card className="p-4">
            <div className="flex items-start gap-3">
              <span className="mt-1 h-10 w-1.5 shrink-0 rounded-full" style={{ background: picked.color }} />
              <div className="flex-1">
                <p className="m-0 text-base font-bold">{picked.name}</p>
                <p className="m-0 mt-0.5 text-xs text-line-soft">{picked.area}・{picked.stops.length} 關・{picked.km} km・約 {picked.minutes} 分</p>
                <p className="m-0 mt-1 text-xs text-line-soft">{picked.stops.map((s) => s.name).join(' → ')}</p>
              </div>
              {!picked.ready && <Tag tone="lavender">製作中</Tag>}
            </div>
            <div className="mt-3 flex gap-2">
              <Btn tone="cream" size="md" className="flex-1" onClick={back}>關閉</Btn>
              <Btn tone="coral" size="md" className="flex-[2]"
                onClick={() => (picked.ready ? (location.href = `quest.html?id=${picked.id}`) : toast(`「${picked.name}」的謎題還在製作中`))}>
                加入這個關卡
              </Btn>
            </div>
          </Card>
        ) : (
          <Card className="flex items-center gap-3 p-4">
            <div className="flex-1">
              <p className="m-0 text-base font-bold">第 {cur.n} 關在霧裡</p>
              <p className="m-0 mt-0.5 text-xs text-line-soft">往埤塘的方向走，邊走邊點亮</p>
            </div>
            <Btn tone="coral" onClick={() => { location.href = 'quest.html#puzzle'; }}>出發</Btn>
          </Card>
        )}
      </div>
    </div>
  );
}
