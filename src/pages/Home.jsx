/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 主畫面（繪本風，React）
  - 精選輪播：改 HERO_SLIDES 就好
  - 段位／勝率目前是示範資料
  - 我的足跡：用舊的 js/footprint.js（window.MITU_FOOTPRINT）畫台灣 22 縣市
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { IconMap, IconChevron, Logo } from '../ui/icons';
import { toast } from '../ui/Toast';

const HERO_SLIDES = [
  { eyebrow: '本週主打謎題', title: '府城暗號', sub: '台南・限時 7 天', cta: '開始解謎', bg: '#3D6B55', ink: '#FBF7EE', tile: '#F2C661', art: 'magnifier' },
  { eyebrow: '冬季限定活動', title: '湖畔失蹤案', sub: '日月潭・雙人合作', cta: '查看活動', bg: '#BFDCEB', ink: '#4A3B32', tile: '#FBF7EE', art: 'lake' },
  { eyebrow: '好友對決', title: '誰先找到出口？', sub: '邀請好友即時對戰', cta: '邀請好友', bg: '#F2C661', ink: '#4A3B32', tile: '#FBF7EE', art: 'duel' },
  { eyebrow: '新城市解鎖', title: '太魯閣密道', sub: '花蓮・即將開放', cta: '搶先預約', bg: '#C9BCE3', ink: '#4A3B32', tile: '#FBF7EE', art: 'mountain' },
];
const HERO_SECONDS = 5;

const ART = {
  magnifier: <><circle cx="43" cy="43" r="24" /><path d="M61 61 80 80" /><path d="M43 32c-6 0-10 4.5-10 10 0 7.5 10 16 10 16s10-8.5 10-16c0-5.5-4-10-10-10Z" /><circle cx="43" cy="42" r="3.5" fill="currentColor" /></>,
  lake: <><circle cx="70" cy="28" r="10" fill="currentColor" /><path d="M14 56c8-6 14-6 22 0s14 6 22 0 14-6 22 0" /><path d="M14 70c8-6 14-6 22 0s14 6 22 0 14-6 22 0" /><path d="M24 84c6-4 10-4 16 0s10 4 16 0 10-4 16 0" /></>,
  duel: <><circle cx="30" cy="34" r="10" /><path d="M14 74c0-11 7-18 16-18s16 7 16 18" /><circle cx="70" cy="34" r="10" /><path d="M54 74c0-11 7-18 16-18s16 7 16 18" /><path d="M44 18l6 10 6-10" /></>,
  mountain: <><path d="M8 80 36 34l14 22 10-14 32 38Z" /><path d="M30 44l6-10 6 10" /><path d="M50 80c0-8 8-10 8-18" strokeDasharray="3 6" /><circle cx="58" cy="60" r="3.5" fill="currentColor" /></>,
};

function Hero() {
  const track = useRef(null);
  const [cur, setCur] = useState(0);
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0); // 換一張就重跑進度條

  const goTo = (i) => {
    track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' });
    setCur(i); setRound((r) => r + 1);
  };
  // 手滑之後依位置更新目前是哪一張
  useEffect(() => {
    const el = track.current;
    let t;
    const onScroll = () => { clearTimeout(t); t = setTimeout(() => {
      const i = Math.round(el.scrollLeft / el.clientWidth);
      setCur((c) => { if (c !== i) setRound((r) => r + 1); return i; });
    }, 80); };
    el.addEventListener('scroll', onScroll, { passive: true });
    const onVis = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => { el.removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', onVis); };
  }, []);

  return (
    <section aria-roledescription="carousel" aria-label="精選活動" className="relative">
      <div ref={track} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerCancel={() => setPaused(false)}
        onTouchStart={() => setPaused(true)} onTouchEnd={() => setPaused(false)}>
        {HERO_SLIDES.map((s, i) => (
          <article key={s.title} role="group" aria-label={`${i + 1} / ${HERO_SLIDES.length}：${s.title}`} className="w-full shrink-0 snap-center px-4 pb-2">
            <div className="book-card relative flex h-[218px] items-center gap-3 overflow-hidden p-5" style={{ background: s.bg, color: s.ink }}>
              <div className="flex flex-1 flex-col gap-1">
                <span className="text-xs font-bold tracking-widest opacity-90">{s.eyebrow}</span>
                <h2 className="m-0 font-serif text-2xl font-black leading-tight">{s.title}</h2>
                <span className="text-xs font-bold opacity-90">{s.sub}</span>
                <button type="button" onClick={() => toast(`${s.title}（尚未實作）`)}
                  className="book-btn mt-3 self-start bg-coral px-4 py-2 text-base text-cream">{s.cta}</button>
              </div>
              <div className={`grid size-28 shrink-0 place-items-center rounded-[28px] border-[2.5px] border-line text-line shadow-[0_4px_0_#4A3B32] ${i === cur ? 'animate-[mitu-bob_3s_ease-in-out_infinite]' : ''}`} style={{ background: s.tile }}>
                <svg viewBox="0 0 100 100" width="76" height="76" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ART[s.art]}</svg>
              </div>
            </div>
          </article>
        ))}
      </div>
      <div role="tablist" aria-label="切換精選" className="flex justify-center gap-2 pt-1">
        {HERO_SLIDES.map((s, i) => (
          <button key={s.title} type="button" role="tab" aria-selected={i === cur} aria-label={`第 ${i + 1} 張：${s.title}`} onClick={() => goTo(i)}
            className={`relative h-2.5 overflow-hidden rounded-full border-2 border-line bg-cream transition-all ${i === cur ? 'w-9' : 'w-2.5'}`}>
            {i === cur && (
              <span key={round} className="absolute inset-y-0 left-0 bg-coral"
                style={{ animation: `mitu-fill ${HERO_SECONDS}s linear forwards`, animationPlayState: paused ? 'paused' : 'running' }}
                onAnimationEnd={() => goTo((cur + 1) % HERO_SLIDES.length)} />
            )}
          </button>
        ))}
      </div>
    </section>
  );
}

function Stats() {
  return (
    <section className="grid grid-cols-2 gap-3 px-4">
      {/* 點段位卡 → 設定頁的「段位一覽」；分級表在 js/levels.js */}
      <a href="settings.html#levels" className="book-card block p-4 text-line no-underline transition-transform active:translate-y-0.5" aria-label="段位 Lv.8 巷弄偵探，查看段位一覽">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-line-soft">段位</span>
          <span className="book-chip bg-mustard">Lv.8</span>
        </div>
        <div className="mt-1 font-serif text-lg font-black">巷弄偵探</div>
        <div className="mt-2 h-3 overflow-hidden rounded-full border-2 border-line bg-paper">
          <div className="h-full rounded-full bg-forest" style={{ width: '70%' }} />
        </div>
        <div className="mt-1.5 text-xs text-line-soft">再解 3 題升級</div>
      </a>
      <article className="book-card flex items-center gap-3 p-4">
        <svg viewBox="0 0 64 64" width="62" height="62" aria-hidden="true">
          <circle cx="32" cy="32" r="25" fill="none" stroke="#4A3B32" strokeWidth="12" />
          <circle cx="32" cy="32" r="25" fill="none" stroke="#F4EFE3" strokeWidth="8" />
          <circle cx="32" cy="32" r="25" fill="none" stroke="#BF4733" strokeWidth="8" strokeLinecap="round" pathLength="100" strokeDasharray="68 100" transform="rotate(-90 32 32)" />
        </svg>
        <div className="flex flex-col leading-tight">
          <span className="text-xs font-bold text-line-soft">勝率</span>
          <span className="text-xl font-black">68%</span>
          <span className="text-xs text-line-soft">17／25 場</span>
        </div>
      </article>
    </section>
  );
}

function Footprint() {
  const fp = window.MITU_FOOTPRINT;
  const svg = useMemo(() => (fp ? fp.taiwanSvg() : ''), [fp]);
  const t = fp ? fp.totals() : { lit: 0, all: 22 };
  return (
    <section className="book-card mx-4 p-4">
      <div className="flex items-center justify-between">
        <h2 className="m-0 font-serif text-lg font-black">我的足跡</h2>
        <span className="book-chip bg-sage">已點亮 {t.lit}／{t.all} 縣市</span>
      </div>
      {/* 台灣 22 縣市：完成＝芥末黃、去過＝淺黃、沒去＝奶油白；點地圖進足跡地圖頁 */}
      <a href="map.html" aria-label="打開足跡地圖" className="mt-2 block text-line no-underline">
        <div className="mx-auto max-w-[300px] [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <span className="mt-1 flex items-center justify-center gap-1 text-xs font-bold text-forest">點地圖看完整足跡<IconChevron size={16} /></span>
      </a>
    </section>
  );
}

export default function Home() {
  const h = new Date().getHours();
  const word = h < 5 ? '晚安' : h < 11 ? '早安' : h < 18 ? '午安' : '晚安';
  return (
    <div className="paper-dots min-h-dvh pb-[calc(env(safe-area-inset-bottom)+190px)]">
      <header className="flex items-center justify-between px-4 pb-3" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 14px)' }}>
        <div className="flex items-center gap-2 text-forest">
          <Logo className="h-8 w-auto" />
          <div className="flex flex-col leading-none">
            <span className="text-base font-black">MiTu</span>
            <span className="font-serif text-xs font-black tracking-[4px] text-line">謎 途</span>
          </div>
        </div>
        <button type="button" onClick={() => { location.href = 'nearby.html'; }} className="book-btn bg-cream px-3.5 py-2 text-xs">
          <IconMap size={18} />地圖
        </button>
      </header>

      <Hero />

      <section className="px-5 pb-3 pt-4">
        <p className="m-0 text-base font-bold text-forest">{word}，偵探</p>
        <h1 className="m-0 mt-0.5 font-serif text-2xl font-black">今天想往哪裡迷路？</h1>
      </section>

      <div className="flex flex-col gap-4">
        <Stats />
        <Footprint />
      </div>
    </div>
  );
}
