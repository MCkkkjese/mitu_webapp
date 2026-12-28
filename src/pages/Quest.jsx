/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  選玩法、組隊（quest.html）：出發後都回主頁地圖玩，這裡沒有遊戲畫面（下一站、拍照、結算在 src/ui/NextStop.jsx）
    ?for=explore 平常探索   ?id=任務代號 地標任務   ?join=代碼 加入朋友的房間
*/
import { useState } from 'react';
import Team from './Team';
import { questById, QUESTS } from '../data/quest';

export default function Quest() {
  const [q, setQ] = useState(() => { const x = questById(new URLSearchParams(location.search).get('id')); return x?.ready ? x : QUESTS.find((y) => y.ready); });
  return (
    // 整頁 fixed 貼滿螢幕、裡面自己捲動（不靠 dvh／innerHeight，iPhone 底部才不會空白）
    <div data-glass-backdrop="" className="paper-dots fixed inset-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-sage pb-[calc(env(safe-area-inset-bottom)+120px)] text-line"><Team q={q} setQ={setQ} /></div>
  );
}
