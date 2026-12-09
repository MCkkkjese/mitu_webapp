/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  底部導覽列：浮在畫面上，用 Liquid Glass 玻璃卡片（src/components/liquid-glass）。
  中間「主頁」是芥末黃圓鈕（繪本風厚度）。還沒做的頁面（任務）點了只提示。
*/
import { GlassCard } from '../components/liquid-glass';
import { IconMe, IconMission, IconHome, IconFriends, IconSettings } from './icons';
import { toast } from './Toast';

const TABS = [
  { id: 'me', label: '個人', href: 'profile.html', Icon: IconMe },
  { id: 'mission', label: '任務', href: null, Icon: IconMission },
  { id: 'home', label: '主頁', href: 'index.html', Icon: IconHome, center: true },
  { id: 'friends', label: '好友', href: 'friends.html', Icon: IconFriends },
  { id: 'settings', label: '設定', href: 'settings.html', Icon: IconSettings },
];

export default function TabBar({ active }) {
  return (
    <nav aria-label="主導覽" className="fixed inset-x-0 z-30 mx-auto w-[calc(100%-28px)] max-w-[452px]"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
      <GlassCard className="rounded-full px-2 py-1.5" tint={0.7}
        optics={{ borderColor: '#4A3B32', borderAlpha: 0.55, borderWidth: 1.5 }}>
        <ul className="m-0 flex list-none items-end justify-around p-0">
          {TABS.map(({ id, label, href, Icon, center }) => {
            const on = id === active;
            const onClick = (e) => { if (!href) { e.preventDefault(); toast(`${label}頁（尚未實作）`); } };
            if (center) {
              return (
                <li key={id}>
                  <a href={href} onClick={onClick} aria-current={on ? 'page' : undefined}
                    className="flex flex-col items-center gap-0.5 text-xs font-bold text-line no-underline">
                    <span className="book-btn -mt-6 size-14 rounded-full bg-mustard text-line"><Icon size={26} /></span>
                    {label}
                  </a>
                </li>
              );
            }
            return (
              <li key={id}>
                <a href={href || '#'} onClick={onClick} aria-current={on ? 'page' : undefined}
                  className={`flex min-w-14 flex-col items-center gap-0.5 rounded-2xl px-2 py-1 text-xs font-bold no-underline transition-transform active:scale-90 ${on ? 'text-coral' : 'text-line'}`}>
                  <Icon size={23} />
                  {label}
                </a>
              </li>
            );
          })}
        </ul>
      </GlassCard>
    </nav>
  );
}
