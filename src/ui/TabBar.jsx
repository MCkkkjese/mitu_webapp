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

// 導航列外框玻璃：純淨透明、無白邊、無紫色色散、沉穩不跳動；跳動與流動感集中在內層分頁玻璃透鏡與中間圓鈕
const NAV_GLASS_OPTICS = {
  bendMode: 'bezel',
  tintColor: '#FFFFFF',
  borderAlpha: 0,
  outlineAlpha: 0,
  frostMix: 0.32,
  frostEdge: 0.55,
  saturation: 1.35,
  refraction: 2.1,
  bendDepth: 0.48,
  dispersion: 0.05,
  zoom: 1.05,
  rimShine: 0,
  light: 0.85,
  rim: 0.28,
  rimWidth: 0.5,
  bevel: 0.5,
  fresnel: 0.8,
  inner: 0.25,
  reflection: 1.0,
  caustic: 0.55,
  mirror: 0.18,
  cursorLight: true,
  shadow: 1.1,
};

const IconCamera = ({ size = 28 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" />
  </svg>
);

const HREF = { map: 'index.html', mission: 'index.html#tab=mission', friends: 'index.html#tab=friends', me: 'index.html#tab=me' };
const IS_EMBED = typeof window !== 'undefined' && (window.self !== window.top || new URLSearchParams(location.search).get('embed') === '1');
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

export default function TabBar({ active, onPlay = openPlayMenu, onSwitch }) {
  // 嵌入在主頁常駐殼層時，由父層統一顯示常駐 Liquid Glass 導覽列，避免重複繪製
  if (IS_EMBED) return null;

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

  const handlePick = (v) => {
    if (onSwitch) { onSwitch(v); return; }
    go(v);
  };

  const group = (opts, label) => (
    <GlassTabs aria-label={label} options={opts} value={opts.some((o) => o.value === active) ? active : null} onValueChange={handlePick}
      size="lg"
      className="col-span-2 !grid !h-full grid-cols-2 !gap-0 !bg-transparent !p-1.5 [&_[role=radio]]:!h-full [&_[role=radio]]:!px-0 [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral [&_svg]:!size-6"
      highlightClassName="bg-coral/15 shadow-[inset_0_1px_0_rgba(255,255,255,.7)]" />
  );
  return (
    <nav aria-label="主導覽" data-glass-skip="" className="mitu-tabbar fixed left-1/2 z-30 w-[calc(100%-28px)] max-w-[452px] -translate-x-1/2 transition-opacity duration-200"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
      <GlassCard live swell={false} blur={2.2} tint={0.34} optics={NAV_GLASS_OPTICS}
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
