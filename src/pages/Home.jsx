/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  01 首頁（迷霧地圖）— 照繪本風原型
  整頁是真實道路的地圖，還沒走過的地方起霧；上面是目前關卡卡片，下面是「第 3 關在霧裡」＋出發。
  元件全部是 Liquid Glass（src/ui/book.jsx）。
*/
import BookMap from '../ui/BookMap';
import { Card, Btn } from '../ui/book';
import { QUEST } from '../data/quest';

export default function Home() {
  const cur = QUEST.stops.find((s) => s.current);
  return (
    <div className="fixed inset-0 bg-paper">
      <BookMap quest={QUEST} fog labels interactive padding={{ top: 150, bottom: 260, left: 50, right: 50 }} className="absolute inset-0" />

      {/* 目前關卡 */}
      <div className="absolute inset-x-4" style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}>
        <Card className="p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="m-0 font-serif text-xl font-black leading-tight">{QUEST.name}</h1>
              <p className="m-0 mt-1 text-xs text-line-soft">{QUEST.area}・{QUEST.stops.length} 關・{QUEST.km} km</p>
            </div>
            <div className="flex items-center gap-2 pt-1 text-xs font-bold">
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-coral" />我</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-full bg-[#8B7BC0]" />阿公</span>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#E6DDCB]">
              <div className="h-full rounded-full bg-forest" style={{ width: `${QUEST.lit}%` }} />
            </div>
            <span className="text-xs font-bold">已點亮 {QUEST.lit}%</span>
          </div>
        </Card>
      </div>

      {/* 下一關 */}
      <div className="absolute inset-x-4" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 96px)' }}>
        <Card className="flex items-center gap-3 p-4">
          <div className="flex-1">
            <p className="m-0 text-base font-black">第 {cur.n} 關在霧裡</p>
            <p className="m-0 mt-0.5 text-xs text-line-soft">往埤塘的方向走，邊走邊點亮</p>
          </div>
          <Btn tone="coral" onClick={() => { location.href = 'quest.html'; }}>出發</Btn>
        </Card>
      </div>
    </div>
  );
}
