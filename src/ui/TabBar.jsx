/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  底部導覽列：▶ 開始、地圖、活動（任務、官方活動、通知）、好友、個人。主頁和舊頁面（好友、個人、設定，經 src/nav.jsx）用同一個，大小樣式每頁一樣。
  樣子照使用者 2026-12-09 指定的好友頁版本：
    - 底：奶油白半透明（背景模糊、白色亮邊、柔和陰影），不是每顆按鈕各自一塊玻璃
    - 只有「現在這一頁」那一格是 Liquid Glass 透鏡（GlassTabs 的選取透鏡，暖珊瑚色，不用綠色），圖示和字珊瑚紅；其他深棕
    - 中間「開始」：浮起來的珊瑚紅玻璃圓鈕，下面寫「開始」
  活動右上角的小點：今天的任務還沒做完（body.quest-todo），或有沒看過的通知（body.has-notice，紅色）。
*/
import { useEffect, useState } from 'react';
import { GlassTabs, GlassButton, GlassCard } from '../components/liquid-glass';
import { IconMe, IconActivity, IconFriends, IconMap, IconPlay } from './icons';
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
  label: <span className="flex flex-col items-center gap-1 text-[11.5px] font-bold leading-none"><span className="relative"><Icon size={22} />{value === 'mission' && <i className="mission-dot" aria-hidden="true" />}</span>{label}</span>,
});
const TABS = [
  tab('map', '地圖', IconMap),
  tab('mission', '活動', IconActivity),
  tab('friends', '好友', IconFriends),
  tab('me', '個人', IconMe),
];

function go(v) {
  if (!HREF[v]) { (window.mituToast || toast)('這一頁還沒做好'); return; }
  location.href = HREF[v];
}

export default function TabBar({ active, onPlay = openPlayMenu, onSwitch, warm = null }) {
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
    if (onSwitch) return undefined; // 主頁自己會把其他分頁載好（src/main.jsx）
    const t = setTimeout(() => {
      Object.entries(HREF).forEach(([k, href]) => { if (k !== active) prefetchPage(href); });
    }, 900);
    return () => clearTimeout(t);
  }, [active]);

  const handlePick = (v) => {
    if (onSwitch) { onSwitch(v); return; }
    go(v);
  };

  return (
    <nav aria-label="主導覽" data-glass-skip="" className="mitu-tabbar fixed left-1/2 z-30 flex w-[calc(100%-24px)] max-w-[452px] -translate-x-1/2 flex-row items-center gap-2.5 transition-opacity duration-200"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
      {/* 左側獨立圓形主要遊戲鈕（開始／拍照驗證）：與右側 4 分頁條同高對齊、不擋分頁滑動 */}
      <div className="shrink-0">
        {playing ? (
          <GlassButton id="gmStamp" material="tinted" aria-label="拍照驗證" onClick={() => window.dispatchEvent(new Event('mitu-open-photo'))}
            className="!h-[62px] !w-[62px] flex-col !gap-0.5 !rounded-full !px-0 bg-coral text-cream shadow-[0_10px_24px_rgba(62,107,79,.38),inset_0_1px_0_rgba(255,255,255,.45)]">
            <IconCamera size={23} />
            <span className="text-[10.5px] font-black leading-none tracking-wide">拍照</span>
          </GlassButton>
        ) : (
          <GlassButton material="tinted" aria-label="開始遊戲" onClick={onPlay}
            className="!h-[62px] !w-[62px] flex-col !gap-0.5 !rounded-full !px-0 bg-coral text-cream shadow-[0_10px_24px_rgba(62,107,79,.38),inset_0_1px_0_rgba(255,255,255,.45)]">
            <IconPlay size={23} />
            <span className="text-[10.5px] font-black leading-none tracking-wide">開始</span>
          </GlassButton>
        )}
      </div>

      {/* 右側 4 分頁 Liquid Glass 滑動條（flex-1 自適應各種手機寬度，四顆按鈕完全連續順暢滑動） */}
      <GlassCard css blur={10} tint={0.62} optics={NAV_GLASS_OPTICS}
        className="h-[62px] min-w-0 flex-1 !rounded-full text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line">
        <GlassTabs aria-label="主導覽分頁" options={TABS} value={warm || (TABS.some((o) => o.value === active) ? active : null)} onValueChange={handlePick}
          size="lg"
          className="touch-none !grid !h-full w-full grid-cols-4 !gap-0 !bg-transparent !p-1.5 [&_[role=radio]]:!h-full [&_[role=radio]]:!min-w-0 [&_[role=radio]]:!px-0 [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral [&_svg]:!size-[22px]"
          highlightClassName="bg-white/65 shadow-[0_2px_10px_rgba(35,48,42,.08)]" />
      </GlassCard>
    </nav>
  );
}
