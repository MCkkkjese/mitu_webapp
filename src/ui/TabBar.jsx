/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  底部導覽列：地圖、任務、▶ 開始、好友、個人。主頁和舊頁面（好友、個人、設定，經 src/nav.jsx）用同一個，大小樣式每頁一樣。
  樣子照使用者 2026-12-09 指定的好友頁版本：
    - 底：奶油白半透明（背景模糊、白色亮邊、柔和陰影），不是每顆按鈕各自一塊玻璃
    - 只有「現在這一頁」那一格是 Liquid Glass 透鏡（GlassTabs 的選取透鏡，暖珊瑚色，不用綠色），圖示和字珊瑚紅；其他深棕
    - 中間「開始」：浮起來的珊瑚紅玻璃圓鈕，下面寫「開始」
  任務頁還沒做，點了只提示。
*/
import { useEffect, useState } from 'react';
import { GlassTabs, GlassButton, GlassCard } from '../components/liquid-glass';
import { IconMe, IconMission, IconFriends, IconMap, IconPlay } from './icons';
import { toast } from './Toast';
import { openPlayMenu } from './PlayMenu';

// 導航列專屬極致厚玻璃光學參數：高透明、強厚邊折射、強反射與即時環境鏡射
const NAV_GLASS_OPTICS = {
  bendMode: 'bezel',
  tintColor: '#FFFFFF',
  borderAlpha: 0,
  outlineAlpha: 0,
  frostMix: 0.22,
  frostEdge: 0.75,
  saturation: 2.0,
  refraction: 3.8,
  bendDepth: 0.85,
  dispersion: 1.15,
  zoom: 1.1,
  rimShine: 1.0,
  light: 2.0,
  rim: 2.0,
  rimWidth: 1.8,
  bevel: 2.0,
  fresnel: 2.0,
  inner: 1.6,
  reflection: 2.2,
  caustic: 2.0,
  mirror: 2.0,
  cursorLight: true,
  shadow: 1.4,
};

const IconCamera = ({ size = 28 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" />
  </svg>
);

const HREF = { map: 'index.html', mission: 'missions.html', friends: 'friends.html', me: 'profile.html' };
const prefetched = new Set();
function prefetchPage(href) {
  if (!href || prefetched.has(href)) return;
  prefetched.add(href);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.href = href;
  link.as = 'document';
  document.head.appendChild(link);
}
const tab = (value, label, Icon) => ({
  value, 'aria-label': label,
  label: <span className="flex flex-col items-center gap-1 text-[12px] font-bold leading-none"><Icon size={24} />{label}</span>,
});
const LEFT = [tab('map', '地圖', IconMap), tab('mission', '任務', IconMission)];
const RIGHT = [tab('friends', '好友', IconFriends), tab('me', '個人', IconMe)];

function go(v) {
  if (!HREF[v]) { (window.mituToast || toast)('任務頁（尚未實作）'); return; }
  location.href = HREF[v];
}

export default function TabBar({ active, onPlay = openPlayMenu }) {
  const [playing, setPlaying] = useState(() => active === 'map' && (
    sessionStorage.getItem('mitu-playing') === '1' || document.body.classList.contains('gm-playing')
  ));

  useEffect(() => {
    if (active !== 'map') { setPlaying(false); return; }
    const sync = () => setPlaying(sessionStorage.getItem('mitu-playing') === '1' || document.body.classList.contains('gm-playing'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    addEventListener('mitu-playing-change', sync);
    return () => { obs.disconnect(); removeEventListener('mitu-playing-change', sync); };
  }, [active]);

  // 畫面穩定後背景預載其他主分頁 HTML，切換分頁體感更接近原生 App
  useEffect(() => {
    const t = setTimeout(() => {
      Object.entries(HREF).forEach(([k, href]) => { if (k !== active) prefetchPage(href); });
    }, 900);
    return () => clearTimeout(t);
  }, [active]);

  const group = (opts, label) => (
    <GlassTabs aria-label={label} options={opts} value={opts.some((o) => o.value === active) ? active : null} onValueChange={go}
      size="lg"
      className="col-span-2 !grid !h-full grid-cols-2 !gap-0 !bg-transparent !p-1.5 [&_[role=radio]]:!h-full [&_[role=radio]]:!px-0 [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral [&_svg]:!size-6"
      highlightClassName="bg-coral/15 shadow-[inset_0_1px_0_rgba(255,255,255,.7)]" />
  );
  return (
    <nav aria-label="主導覽" data-glass-skip="" className="mitu-tabbar fixed left-1/2 z-30 w-[calc(100%-28px)] max-w-[452px] -translate-x-1/2 transition-opacity duration-200"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
      <GlassCard live blur={1.4} tint={0.16} optics={NAV_GLASS_OPTICS}
        className="grid h-[68px] grid-cols-5 items-stretch !rounded-full text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line">
        {group(LEFT, '主導覽（左）')}
        <div className="relative flex flex-col items-center justify-end pb-2.5">
          {playing ? (
            <>
              <GlassButton id="gmStamp" material="tinted" aria-label="拍照驗證" onClick={() => window.dispatchEvent(new Event('mitu-open-photo'))}
                className="absolute -top-8 left-1/2 !h-[66px] !w-[66px] -translate-x-1/2 !rounded-full !px-0 bg-coral text-cream shadow-[0_8px_22px_rgba(62,107,79,.35),inset_0_1px_0_rgba(255,255,255,.45)] [&_svg]:!size-7">
                <IconCamera size={28} />
              </GlassButton>
              <span className="text-[12px] font-bold leading-none">拍照驗證</span>
            </>
          ) : (
            <>
              <GlassButton material="tinted" aria-label="開始遊戲" onClick={onPlay}
                className="absolute -top-8 left-1/2 !h-[66px] !w-[66px] -translate-x-1/2 !rounded-full !px-0 bg-coral text-cream shadow-[0_8px_22px_rgba(62,107,79,.35),inset_0_1px_0_rgba(255,255,255,.45)] [&_svg]:!size-7">
                <IconPlay size={28} />
              </GlassButton>
              <span className="text-[12px] font-bold leading-none">開始</span>
            </>
          )}
        </div>
        {group(RIGHT, '主導覽（右）')}
      </GlassCard>
    </nav>
  );
}
