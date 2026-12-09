/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  底部導覽列（照繪本風原型 01）：奶油白玻璃，選中的那頁圖示和字變珊瑚紅（沒有底色塊），其他深棕。地圖、任務、▶ 開始遊戲、好友、個人。全部是 Liquid Glass：
  外框 GlassCard、頁籤 GlassTabs（選中的那個有玻璃透鏡）、中間 ▶ 是珊瑚紅 GlassButton。
  中間 ▶ 打開「開始遊戲」選單（PlayMenu）。還沒做的頁面（任務）點了只提示。
*/
import { GlassTabs } from '../components/liquid-glass';
import { Card, RoundBtn } from './book';
import { IconMe, IconMission, IconFriends, IconMap, IconPlay } from './icons';
import { toast } from './Toast';
import { openPlayMenu } from './PlayMenu';

const HREF = { map: 'index.html', mission: null, friends: 'friends.html', me: 'profile.html' };
const tab = (value, label, Icon) => ({
  value, 'aria-label': label,
  label: <span className="flex flex-col items-center gap-0.5 text-xs font-bold leading-none"><Icon size={21} />{label}</span>,
});
const LEFT = [tab('map', '地圖', IconMap), tab('mission', '任務', IconMission)];
const RIGHT = [tab('friends', '好友', IconFriends), tab('me', '個人', IconMe)];

function go(v) {
  if (!HREF[v]) { toast('任務頁（尚未實作）'); return; }
  location.href = HREF[v];
}

export default function TabBar({ active }) {
  const group = (opts, label) => (
    <GlassTabs aria-label={label} options={opts} value={opts.some((o) => o.value === active) ? active : null} onValueChange={go}
      size="lg" className="!h-14 flex-1 !bg-transparent [&_[role=radio]]:!h-12 [&_[role=radio]]:flex-1 [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral"
      highlightClassName="bg-transparent" />
  );
  return (
    <nav aria-label="主導覽" className="fixed inset-x-4 z-30 mx-auto max-w-[452px]" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
      <Card tint={0.9} className="flex items-center gap-1 rounded-[26px] p-1 text-line">
        {group(LEFT, '主導覽（左）')}
        <RoundBtn tone="coral" label="開始遊戲" onClick={openPlayMenu} className="-mt-8 !h-16 shrink-0 !rounded-full">
          <IconPlay size={26} />
        </RoundBtn>
        {group(RIGHT, '主導覽（右）')}
      </Card>
    </nav>
  );
}
