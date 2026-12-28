/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊戲地圖畫面（主頁和遊戲頁共用）：地圖、3D 小人、附近地點、迷霧都是 js/game.js（遊戲引擎，原生 JS）畫的；
  這個元件只負責畫面上的按鈕和卡片，全部是 Liquid Glass 元件（src/ui/book.jsx、src/components/liquid-glass）。
  ⚠️ 遊戲引擎是用 id 找元素（gmScore、gmStamp、gmSheet…），這裡的 id／class／data-act 不能隨便改。
    React 畫好之後（useEffect）才載入 js/game-boot.js，引擎才找得到這些元素。

  mode="home"：主頁＝遊戲畫面。右下角兩顆大圓鈕：獅仔（我的獅仔、派獅仔、集合）、背包（背包、圖鑑），點開往上展開；右上角是圖層、環視、定位。任務在主導覽列的「活動」，按「去地圖解」過來時上方會有任務提示（MissionBanner）。
    還沒開始遊戲：上方「附近探索」卡片；從組隊頁出發（index.html?start=team）：先跑載入畫面，之後上方是計分板和遊戲選單（遊戲中，sessionStorage mitu-playing）。
  mode="game"：遊戲頁。大廳（載入畫面）→ 計分板＋下方遊戲按鍵，中間是「拍照驗證」（原本的蓋章）。
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { GlassButton, GlassCard } from '../components/liquid-glass';
import { Card, Btn, RoundBtn } from '../ui/book';
import MissionBanner from '../ui/MissionBanner';
import NextStop from '../ui/NextStop';
import { getNow } from '../../js/daily.js';
import { dayStats, co2Of } from '../../js/week.js';
import { IconPawPrint, IconPuzzle, IconStampMark, IconButt, IconLandmark } from '../ui/icons';
import QuestList from '../ui/QuestList';
import PhotoCheck from './PhotoCheck';

const TIER_NAMES = ['見習偵探', '巷弄偵探', '社區偵探', '街區偵探', '城鎮偵探', '城市偵探', '山海偵探', '環島偵探', '傳說偵探', '謎途大師'];
const rankOf = (lv) => `Lv.${lv} ${TIER_NAMES[Math.min(TIER_NAMES.length - 1, Math.floor((Math.max(1, lv) - 1) / 5))]}`;
const readLS = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };

function readPlayerSummary() {
  const prof = readLS('mitu-profile', {}) || {};
  const auth = readLS('mitu-auth-user', null);
  const lvObj = readLS('mitu-level', { lv: 8, xp: 266 }) || { lv: 8, xp: 266 };
  const game = readLS('mitu-game', {}) || {};
  const lv = Math.max(1, Math.min(50, Math.round(Number(lvObj.lv) || 8)));
  const buddies = Array.isArray(game.buddyList) ? game.buddyList.length : (Number(game.buddies) || 0);
  const puzzles = Number(game.puzzles) || 0;
  const stamps = Object.keys(game.stamps || {}).length;
  const butts = Number(game.butts) || 0;
  return {
    name: prof.name || auth?.displayName || '探險偵探',
    look: prof.look || { hat: true },
    lv,
    rank: rankOf(lv),
    buddies,
    puzzles,
    stamps,
    butts,
    today: dayStats(game),
  };
}

function PlayerTopCard({ avatarReady }) {
  const [info, setInfo] = useState(readPlayerSummary);
  useEffect(() => {
    // 內容沒變就沿用舊的，不重畫
    const sync = () => setInfo((old) => { const next = readPlayerSummary(); return JSON.stringify(old) === JSON.stringify(next) ? old : next; });
    addEventListener('mitu-tab-change', sync);
    sync();
    const id = setInterval(sync, 2500);
    addEventListener('focus', sync);
    addEventListener('storage', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(id);
      removeEventListener('mitu-tab-change', sync);
      removeEventListener('focus', sync);
      removeEventListener('storage', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [avatarReady]);

  const avatarHtml = typeof window !== 'undefined' && window.mituAvatar
    ? window.mituAvatar(Object.assign({}, info.look, { size: 54, label: info.name }))
    : '';

  const d = info.today;
  return (
    <a href="profile.html" onClick={(e) => { e.preventDefault(); window.dispatchEvent(new CustomEvent('mitu-switch-tab', { detail: 'me' })); }} className="block no-underline" aria-label={`${info.name}，今天走了 ${d.steps} 步，獅仔 ${info.buddies} 隻。查看個人資料`}>
      <Card css tint={0.66} className="grid grid-cols-[1.12fr_1fr] gap-3 p-3.5 text-line">
        {/* 左半：自己和今天累積的 */}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="size-[54px] shrink-0 overflow-hidden rounded-full border-2 border-white/80 bg-[#E4EFE6]" dangerouslySetInnerHTML={{ __html: avatarHtml }} />
            <div className="min-w-0"><strong className="block truncate text-[17px] leading-tight font-black">{info.name}</strong><span className="block truncate text-[13px] font-bold text-[#7A4E2D]">{info.rank}</span></div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5"><span className="text-[13px] font-bold">今天</span><b className="text-[25px] leading-none font-black text-forest tabular-nums">{d.steps.toLocaleString('en-US')}</b><span className="text-[13px] font-bold">步</span></div>
          <span className="mt-1 block truncate text-[13px] text-line-soft">{(d.m / 1000).toFixed(1)} 公里・省 {co2Of(d.m).toFixed(2)} 公斤碳</span>
        </div>
        {/* 右半：擁有的 */}
        <div className="grid grid-cols-2 gap-1.5">
          {[[IconPawPrint, '獅仔', info.buddies], [IconPuzzle, '解謎', info.puzzles], [IconStampMark, '蓋章', info.stamps], [IconButt, '菸蒂', info.butts]].map(([Icon, t, v]) => (
            <span key={t} className="flex min-w-0 items-center gap-1.5 rounded-2xl bg-white/50 px-2 py-1.5"><span className="shrink-0 text-forest"><Icon size={21} /></span><span className="min-w-0 leading-none"><b className="block text-[18px] leading-tight font-black tabular-nums">{v}</b><small className="text-[12px] text-line-soft">{t}</small></span></span>
          ))}
        </div>
      </Card>
    </a>
  );
}

const base = new URL('.', document.baseURI).href;
const Svg = ({ children, size = 24, sw = 1.9 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const IconClose = () => <Svg size={20} sw={2.4}><path d="M6 6l12 12M18 6 6 18" /></Svg>;

// 卡片右上角的關閉鈕（放在 GlassCard 裡面，用純 CSS 玻璃亮邊避免玻璃疊玻璃破圖）
const CloseBtn = (props) => (
  <button type="button" aria-label="關閉"
    className="gm-sheet-close grid size-9 place-items-center rounded-full border border-white/75 bg-cream/85 text-line shadow-[0_4px_12px_rgba(35,48,42,.12)] transition-transform active:scale-90"
    {...props}>
    <IconClose />
  </button>
);

// 下方遊戲按鍵
// 下方遊戲按鍵：和主導覽列同一種樣子（奶油白半透明底、深棕圖示），不是每顆各自一塊玻璃；
// 只有中間「拍照驗證」是浮起來的珊瑚紅玻璃鈕
function DockBtn({ id, act, label, children, main, extra, v }) {
  if (main) return (
    <GlassButton id={id} data-act={act} material="tinted"
      className={`gm-dock-btn gm-dock-main !h-auto flex-1 flex-col !gap-0.5 !rounded-2xl !px-1 !py-1.5 ${v ? 'w-full my-0.5 !text-[11px]' : '-mt-7 text-xs'} font-bold bg-coral text-cream shadow-[0_8px_22px_rgba(62,107,79,.35),inset_0_1px_0_rgba(255,255,255,.45)]`}>
      <span className="gm-dock-ic">{children}{extra}</span>
      <span className="gm-dock-label">{label}</span>
    </GlassButton>
  );
  return (
    <button type="button" id={id} data-act={act}
      className={`gm-dock-btn flex flex-1 flex-col items-center gap-1 rounded-2xl py-1.5 font-bold text-line transition-transform active:scale-90 ${v ? 'text-[11px]' : 'text-xs'}`}>
      <span className="gm-dock-ic">{children}{extra}</span>
      <span className="gm-dock-label">{label}</span>
    </button>
  );
}

const IconLion = ({ size }) => (
  <Svg size={size}><path d="M12 2.6c1.3 0 1.7 1.1 2.8 1.4s2-.5 3 .4.4 2 1.1 2.9 1.9.9 2.2 2.1-.7 1.8-.7 2.9.9 1.8.5 3-1.6 1.2-2.3 2.1-.3 2-1.4 2.7-2-.1-3 .3-1.2 1.2-2.4 1.2-1.4-.9-2.4-1.2-1.9.4-3-.3-.7-1.8-1.4-2.7-1.9-1-2.3-2.1.5-1.9.5-3-1-1.7-.7-2.9 1.5-1.2 2.2-2.1.1-2 1.1-2.9 1.9-.1 3-.4 1.5-1.4 2.8-1.4Z" /><circle cx="12" cy="12" r="5.2" /><path d="M10.2 11.2v.1M13.8 11.2v.1M10.6 14q1.4 1 2.8 0" /></Svg>
);
const IconBackpack = ({ size }) => (
  <Svg size={size}><path d="M6 10a6 6 0 0 1 12 0v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" /><path d="M6 14h12" /><path d="M10 14v2.5h4V14" /></Svg>
);
// 集合：吹哨子叫大家集合的警察
const IconPolice = ({ size }) => (
  <Svg size={size}><path d="M6.5 7.5C6 5.5 8.5 3 12 3s6 2.500 5.500 4.500Z" /><path d="M7.500 7.500h9l.5 2H7Z" /><path d="M8.300 9.500v1.300a3.700 3.700 0 0 0 7.400 0V9.500" /><path d="M4.500 21c0-3.600 3.200-5.500 7.500-5.500s7.500 1.900 7.500 5.500" /><path d="m12 15.500-1.300 2L12 20l1.300-2.500Z" /></Svg>
);
const IconMyLion = ({ size }) => (
  <Svg size={size}><path d="M12 20.500C6 16.200 3.300 12.900 3.300 9.300A4.500 4.500 0 0 1 12 7.300a4.500 4.500 0 0 1 8.700 2c0 3.600-2.700 6.900-8.700 11.200Z" /><path d="M8.800 11.200v.1M12 10.200v.1M15.200 11.200v.1" /><path d="M10.200 14.600q1.800-2.200 3.600 0-1.800 1.300-3.600 0Z" /></Svg>
);
const IconBook = ({ size }) => (
  <Svg size={size}><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z" /><path d="M12 6v13.5" /></Svg>
);

function SideGroup({ id, label, icon, badge, open, onToggle, children }) {
  return (
    <div className="gm-group">
      <span className="relative">
        <RoundBtn css label={label} aria-expanded={open} aria-controls={id} onClick={onToggle} className={`gm-group-btn ${open ? 'is-open' : ''}`}>{icon}<small>{label}</small></RoundBtn>
        {badge}
      </span>
      {/* 收起來時也留在畫面裡：遊戲引擎用 id 找裡面的按鍵 */}
      <div id={id} className="gm-group-box" hidden={!open}>{children}</div>
    </div>
  );
}

// 主頁的「遊戲中」狀態：從組隊頁按出發（index.html?start=team）開始，退出遊戲時清掉（js/game.js）
const START = new URLSearchParams(location.search).get('start') === 'team';
if (START) {
  sessionStorage.setItem('mitu-playing', '1');
  sessionStorage.setItem('mitu-play', new URLSearchParams(location.search).get('mode') === 'quest' ? 'quest' : 'explore'); // 平常探索或地標任務（js/trip-play.js）
  // 從「平常探索」出發是單人；從組隊頁來的網址多一個 with=party（隊伍資料：js/lion-rarity.js 的 mitu-party）
  if (new URLSearchParams(location.search).get('with') !== 'party') localStorage.removeItem('mitu-party');
}

export default function GameScreen({ mode = 'game' }) {
  const [photo, setPhoto] = useState(false);
  const next = useMemo(() => { const v = photo && window.mituTrip?.view(); return v?.kind === 'explore' && v.state === 'on' ? v : null; }, [photo]); // 正在找下一站：拍的是那一站
  const [avatarReady, setAvatarReady] = useState(false);
  const [fogHint, setFogHint] = useState(() => sessionStorage.getItem('mitu-fog-hint-off') !== '1');
  const home = mode === 'home';
  const [fog, setFog] = useState(false); // 縮小地圖、迷霧出現後才提示（js/fog.js）
  useEffect(() => { const on = () => setFog(document.body.classList.contains('fog-on')); addEventListener('mitu-fog', on); return () => removeEventListener('mitu-fog', on); }, []);
  const [quests, setQuests] = useState(null); // 地標任務清單；開著時是目前位置
  useEffect(() => { const k = (e) => e.key === 'Escape' && setQuests(null); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  const [mission, setMission] = useState(() => !!getNow()); // 有任務提示時，迷霧提示先讓位
  useEffect(() => { const on = () => setMission(!!getNow()); addEventListener('mitu-now-mission', on); return () => removeEventListener('mitu-now-mission', on); }, []);
  const playing = home && sessionStorage.getItem('mitu-playing') === '1';
  // 主頁右下：獅仔、背包兩顆圓鈕，點開往上展開（一次只開一組，點地圖收起來）
  const [group, setGroup] = useState(null);
  const cardBox = useRef(null);
  useEffect(() => { // 右上角的按鈕排在玩家卡下面
    if (!cardBox.current) return undefined;
    const ro = new ResizeObserver(() => document.body.style.setProperty('--next-h', `${cardBox.current?.offsetHeight || 0}px`));
    ro.observe(cardBox.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!group) return undefined;
    const shut = (e) => { if (!e.target.closest?.('.gm-side')) setGroup(null); };
    addEventListener('pointerdown', shut, true);
    return () => removeEventListener('pointerdown', shut, true);
  }, [group]);
  // 遊戲按鍵：遊戲頁（game.html）的下方一排；主頁用右側兩顆展開鈕（SideGroup）
  const dockButtons = (v) => (
    <>
        <DockBtn v={v} id="gmSend" act="send" label="派獅仔" extra={<><i className="gm-cd" /><b className="gm-badge" id="gmBuddyN">0</b></>}>
          <Svg><circle cx="12" cy="13" r="6.5" /><path d="M8.5 7.5 7 4M15.5 7.5 17 4" /><path d="M10.5 15.5q1.5 1 3 0" /></Svg>
        </DockBtn>
        {/* 遊戲頁（下方橫排）才把「拍照驗證」放在中間；主頁（右側直排）不放，開始遊戲後改由底部導覽列中間的「開始」鈕變身成「拍照驗證」 */}
        {!v && (
          <span className="relative flex-1" onClick={() => setPhoto(true)}>
            <DockBtn v={v} id="gmStamp" act="photo" label="拍照驗證" main>
              <Svg size={28}><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" /></Svg>
            </DockBtn>
          </span>
        )}
        <DockBtn v={v} id="gmBackpackBtn" act="backpack" label="背包" extra={<b className="gm-badge" id="gmBagCount" hidden />}>
          <Svg><path d="M6 10a6 6 0 0 1 12 0v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" /><path d="M9 10V7a3 3 0 0 1 6 0v3" /><path d="M6 14h12" /><path d="M10 14v2.5h4V14" /></Svg>
        </DockBtn>
        <DockBtn v={v} id="gmBook" act="book" label="圖鑑">
          <Svg><path d="M4 5.5C6.5 4 9.5 4 12 6c2.5-2 5.5-2 8-.5V19c-2.5-1.5-5.5-1.5-8 .5-2.5-2-5.5-2-8-.5z" /><path d="M12 6v13.5" /></Svg>
        </DockBtn>
        <DockBtn v={v} id="gmQuest" act="quest" label="任務">
          <Svg><rect x="5" y="3.5" width="14" height="17" rx="2.5" /><path d="m8.5 9 1.5 1.5L13 7.5M8.5 15l1.5 1.5L13 13.5" /></Svg>
        </DockBtn>
          </>
  );

  useEffect(() => {
    const onOpenPhoto = () => { if (window.mituTrip?.view()?.kind === 'quest') location.href = 'quest.html#photo'; else setPhoto(true); }; // 地標任務在任務頁拍
    addEventListener('mitu-open-photo', onOpenPhoto);
    return () => removeEventListener('mitu-open-photo', onOpenPhoto);
  }, []);

  useEffect(() => {
    window.MITU_MODE = mode;
    document.body.classList.add('gm-page');
    if (home) {
      document.body.classList.add('gm-home');
      if (playing) document.body.classList.add('gm-playing');
      // 從組隊頁出發：主頁先跑載入畫面（js/game-boot.js 看 MITU_HOME_START），網址改回 index.html
      if (START) { window.MITU_HOME_START = true; document.body.classList.add('lobby-open'); history.replaceState(null, '', location.pathname); }
    } else document.body.classList.add('lobby-open');
    // 遊戲引擎的舊樣式放進 CSS layer（legacy）：比 Tailwind 的基礎重設優先、比玻璃元件和 class 低（舊 CSS 沒有 layer 的話會蓋過所有 Tailwind 樣式）
    if (!document.getElementById('gameCss')) {
      const st = document.createElement('style');
      st.id = 'gameCss';
      // 層的順序：Tailwind 的 theme、base（基礎重設）→ legacy（舊樣式）→ components、utilities（玻璃元件、class）
      st.textContent = '@layer theme, base, legacy, components, utilities;\n' + ['js/vendor/maplibre/maplibre-gl.css', 'css/style.css', 'css/game.css', 'css/theme-champagne.css']
        .map((h) => `@import url("${base + h}") layer(legacy);`).join('\n');
      document.head.prepend(st);
    }
    const sc = document.createElement('script');
    sc.src = base + 'js/avatar.js';
    sc.onload = sc.onerror = () => {
      setAvatarReady(true);
      import(/* @vite-ignore */ base + 'js/game-boot.js');
    };
    document.head.appendChild(sc);
  }, [mode]);

  return (
    <>
      <div id="gmMap" className="gm-map" aria-label="遊戲地圖" />

      {/* 上方：計分板＋遊戲選單（主頁藏起來） */}
      <header className="gm-top">
        <div className="gm-bar">
          {home && playing && <NextStop />}
          <GlassButton css id="gmScore" material="clear" tint={0.22} aria-label="計分板"
            className="gm-score !h-auto flex-1 !justify-between !rounded-[20px] !px-4 !py-2 text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line">
            <span className="gm-score-team"><small id="gmTitle">謎途探索</small><b id="gmTeamScore">0</b></span>
            <span className="gm-score-mates" id="gmMates" />
          </GlassButton>
          <RoundBtn css id="gmMenuBtn" label="遊戲選單" className="gm-gear">
            <Svg><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></Svg>
          </RoundBtn>
        </div>
        {home && playing && <MissionBanner className="mt-2 mr-[62px]" />}
        <div className="gm-feed" id="gmFeed" aria-live="polite" />
      </header>

      {/* 主頁上方：顯示玩家頭像、暱稱、等級段位、持有獅仔／解謎／蓋章／菸蒂等即時資料（點卡片進個人頁） */}
      {home && !playing && (
        <div className="gm-home-top fixed inset-x-3 z-10 flex flex-col items-start gap-2" style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}>
          <div className="w-full" ref={cardBox}><PlayerTopCard avatarReady={avatarReady} /></div>
          <MissionBanner className="w-[calc(100%-62px)]" />
          {fogHint && fog && !mission && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-cream/90 px-3 py-1 text-[11.5px] font-bold text-line shadow-[0_4px_14px_rgba(35,48,42,.12)]">
              <Svg size={14} sw={2}><path d="M6.5 18h10a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 6.5 11a3.5 3.5 0 0 0 0 7Z" /></Svg>
              <span>迷霧覆蓋中・移動腳步撥開雲霧探索未知地標</span>
              <button type="button" aria-label="關閉迷霧提示"
                onClick={() => { setFogHint(false); sessionStorage.setItem('mitu-fog-hint-off', '1'); }}
                className="ml-0.5 grid size-4 place-items-center rounded-full bg-line/10 text-[11px] leading-none text-line-soft">
                ×
              </button>
            </div>
          )}
        </div>
      )}

      {/* 右上角：圖層、環視、定位，由上往下 */}
      <div className="gm-layer-wrap" id="gmLayerWrap">
        <RoundBtn css id="gmLayerBtn" label="切換地圖模式與風格" className="gm-layer-btn">
          <Svg size={21}><path d="m12 3 9 4.5-9 4.5-9-4.5Z" /><path d="m3 12 9 4.5 9-4.5" /><path d="m3 16.5 9 4.5 9-4.5" /></Svg>
        </RoundBtn>
        {/* 單指手勢：環視（左右轉方向）或移動地圖；仰角、縮放都用兩指（js/look.js） */}
        <RoundBtn css id="gmLook" label="改成拖動地圖" className="gm-look">
          <span className="is-eye"><Svg size={22}><path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.8" /></Svg></span>
          <span className="is-hand"><Svg size={22}><path d="M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5" /></Svg></span>
          <small id="gmLookText">環視</small>
        </RoundBtn>
        <RoundBtn css id="gmLocate" label="回到我的位置" className="gm-locate">
          <Svg><circle cx="12" cy="12" r="3.2" /><circle cx="12" cy="12" r="7.5" /><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" /></Svg>
        </RoundBtn>
        <div className="gm-layer-pop" id="gmLayerPop" role="dialog" aria-label="地圖模式與風格" hidden>
          <div className="gm-layer-title">地圖模式</div>
          <div className="gm-layer-dim" id="gmLayerDim">
            <button type="button" data-map-dim="2d">平面</button>
            <button type="button" data-map-dim="3d">立體</button>
          </div>
          <div className="gm-layer-title">地圖風格</div>
          <div className="gm-layer-grid" id="gmLayerGrid">
            <button type="button" className="gm-layer-opt" data-map-style="classic">
              <span className="gm-layer-thumb is-classic" />
              <b>經典繪本</b>
            </button>
            <button type="button" className="gm-layer-opt" data-map-style="weeds">
              <span className="gm-layer-thumb is-weeds" />
              <b>荒野草原</b>
            </button>
            <button type="button" className="gm-layer-opt" data-map-style="forest">
              <span className="gm-layer-thumb is-forest" />
              <b>幽秘森林</b>
            </button>
            <button type="button" className="gm-layer-opt" data-map-style="desert">
              <span className="gm-layer-thumb is-desert" />
              <b>沙漠風</b>
            </button>
            <button type="button" className="gm-layer-opt" data-map-style="taiwan">
              <span className="gm-layer-thumb is-taiwan" />
              <b>台灣風</b>
            </button>
            <button type="button" className="gm-layer-opt" data-map-style="game">
              <span className="gm-layer-thumb is-game" />
              <b>遊戲風</b>
            </button>
          </div>
        </div>
      </div>

      {/* 右下角、導覽列上方：獅仔、背包兩顆大按鈕，點開往上展開 */}
      <div className="gm-side">
        {home && (
          <>
            {!playing && <div className="gm-group"><RoundBtn css label="附近的地標任務" onClick={() => { setGroup(null); setQuests(window.mituMe?.() || true); }} className="gm-group-btn gm-quest-btn"><IconLandmark size={34} /><small>任務</small></RoundBtn></div>}
            <SideGroup id="gmGroupLion" label="獅仔" open={group === 'lion'} onToggle={() => setGroup((g) => (g === 'lion' ? null : 'lion'))}
              icon={<IconLion size={34} />} badge={<b className="gm-badge" id="gmBuddyN">0</b>}>
              <span onClick={() => setGroup(null)}><DockBtn v id="gmPetsBtn" act="pets" label="我的獅仔" extra={<b className="gm-badge" id="gmPetNew" hidden>新</b>}><IconMyLion size={26} /></DockBtn></span>
              <DockBtn v id="gmSend" act="send" label="派獅仔" extra={<i className="gm-cd" />}><IconLion size={26} /></DockBtn>
              <DockBtn v id="gmGather" act="gather" label="集合"><IconPolice size={26} /></DockBtn>
            </SideGroup>
            <SideGroup id="gmGroupBag" label="背包" open={group === 'bag'} onToggle={() => setGroup((g) => (g === 'bag' ? null : 'bag'))}
              icon={<IconBackpack size={32} />} badge={<b className="gm-badge" id="gmBagCount" hidden />}>
              <span onClick={() => setGroup(null)}><DockBtn v id="gmBackpackBtn" act="backpack" label="背包"><IconBackpack size={25} /></DockBtn></span>
              <span onClick={() => setGroup(null)}><DockBtn v id="gmBook" act="book" label="圖鑑"><IconBook size={25} /></DockBtn></span>
            </SideGroup>
          </>
        )}
      </div>

      {/* 遊戲頁：下方一排遊戲按鍵（純淨沉穩外框玻璃，互動時僅內層按鍵跳動） */}
      {!home && (
        <GlassCard css blur={10} tint={0.6} optics={{ tintColor: '#FFFFFF', refraction: 2.0, bendDepth: 0.45, dispersion: 0.05, zoom: 1.05, rimShine: 0, light: 0.85, rim: 0.28, bevel: 0.5, inner: 0.25, reflection: 0.95, fresnel: 0.8, caustic: 0.55, mirror: 0.18 }}
          className="gm-dock !fixed inset-x-3 z-20 flex items-end gap-1 px-1.5 py-1.5 !rounded-[28px] text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" aria-label="遊戲動作" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 10px)' }}>
          {dockButtons(false)}
        </GlassCard>
      )}

      {/* 每日任務 */}
      <GlassCard data-glass-skip="" tint={0.88} optics={{ tintColor: '#FBF8F0' }} className="gm-sheet gm-quest !fixed text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" id="gmQuestSheet" role="dialog" aria-labelledby="gmQuestTitle" hidden>
        <CloseBtn data-close-quest="" />
        <div className="gm-body">
          <h2 id="gmQuestTitle">今日任務</h2>
          <ul className="gm-missions" id="gmMissions" />
          <h3 className="gm-land-title">地標任務</h3>
          <div className="gm-land" id="gmLandQuest" />
        </div>
      </GlassCard>

      {/* 導航面板 */}
      <GlassCard data-glass-skip="" tint={0.88} optics={{ tintColor: '#FBF8F0' }} className="gm-nav !fixed text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" id="gmNav" hidden>
        <div className="gm-nav-arrow" id="gmNavArrow" aria-hidden="true" />
        <div className="gm-nav-text">
          <strong id="gmNavStep">規劃路線中…</strong>
          <span id="gmNavLeft" />
          <small className="gm-nav-safe-tip" id="gmNavSafeTip" hidden>步行中請注意路況，少低頭看手機</small>
        </div>
        <button type="button" id="gmSafeNav" className="gm-nav-safe-btn" aria-pressed="false">大字安全</button>
        <CloseBtn id="gmNavEnd" aria-label="結束導航" />
      </GlassCard>

      {/* 地點卡片 */}
      <GlassCard data-glass-skip="" tint={0.88} optics={{ tintColor: '#FBF8F0' }} className="gm-sheet !fixed text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" id="gmSheet" role="dialog" aria-labelledby="gmName" hidden>
        <CloseBtn id="gmClose" />
        <div className="gm-photo" id="gmPhoto" />
        <div className="gm-body">
          <p className="gm-kind" id="gmKind" />
          <h2 id="gmName" />
          <p className="gm-meta" id="gmMeta" />
          <p className="gm-desc" id="gmDesc" />
          {/* 平常探索三步驟：聽故事 → 答題 → 蓋章（js/game.js 的 renderSteps） */}
          <div className="gm-steps" id="gmSteps">
            <button type="button" className="gm-step" id="gmStepStory"><i>1</i><b id="gmAudio">聽故事</b><small /></button>
            <button type="button" className="gm-step" id="gmStepQuiz"><i>2</i><b>答題</b><small /></button>
            <button type="button" className="gm-step" id="gmStepStamp"><i>3</i><b>蓋章</b><small /></button>
          </div>
          {/* 合作店家的優惠券（js/game.js 的 renderCoupon） */}
          <div className="gm-coupon" id="gmCoupon" hidden>
            <b id="gmCouponName" />
            <p id="gmCouponDesc" />
            <form id="gmCouponForm">
              <input id="gmCouponCode" aria-label="優惠碼" placeholder="優惠碼" autoComplete="off" autoCapitalize="characters" maxLength={12} />
              <button type="submit" className="gm-btn gm-btn-primary">兌換</button>
            </form>
            <small id="gmCouponMsg" role="status" />
          </div>
          <div className="gm-quiz" id="gmQuiz" hidden>
            <h3 id="gmQuizQ" />
            <div className="gm-quiz-opts" id="gmQuizOpts" />
            <p id="gmQuizMsg" role="status" />
            <button type="button" className="gm-quiz-back" id="gmQuizBack">先回去看故事</button>
          </div>
          <div className="gm-actions">
            <button type="button" id="gmQuestGo" className="gm-btn gm-btn-primary" hidden>進入地標任務</button>
            <button type="button" id="gmGo" className="gm-btn gm-btn-primary">走路過去</button>
            <button type="button" id="gmArBtn" className="gm-btn">AR 合照</button>
            <a id="gmMore" target="_blank" rel="noopener" className="gm-btn">詳細資料</a>
          </div>
          <p className="gm-source" id="gmSource" />
        </div>
      </GlassCard>

      {/* 探險背包（道具使用、老物件鑑定、裝備好禮、收藏章冊） */}
      <GlassCard data-glass-skip="" tint={0.9} optics={{ tintColor: '#FBF8F0' }} className="gm-sheet gm-backpack !fixed text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" id="gmBackpackSheet" role="dialog" aria-labelledby="gmBackpackTitle" hidden>
        <CloseBtn data-close-backpack="" />
        <div className="gm-body">
          <div className="gm-bp-head">
            <h2 id="gmBackpackTitle">探險背包</h2>
            <span className="gm-dex-count" id="gmBpTotal">0 件</span>
          </div>
          <div className="gm-bp-buff" id="gmBpBuff" hidden />
          <div className="gm-bp-tabs" id="gmBpTabs" role="tablist" aria-label="背包分類">
            <button type="button" className="gm-bp-tab is-active" data-bp-tab="items">道具</button>
            <button type="button" className="gm-bp-tab" data-bp-tab="relics">老物件</button>
            <button type="button" className="gm-bp-tab" data-bp-tab="gifts">裝備好禮</button>
            <button type="button" className="gm-bp-tab" data-bp-tab="keepsakes">章冊碎片</button>
          </div>
          <div className="gm-bp-content" id="gmBpContent" />
          <div className="gm-bp-foot">
            <button type="button" className="gm-btn" data-bp-nav="dex">獅仔收藏庫</button>
            <button type="button" className="gm-btn gm-btn-primary" data-bp-nav="score">計分板／菸蒂兌換</button>
          </div>
        </div>
      </GlassCard>

      {/* 計分板詳細 */}
      <GlassCard data-glass-skip="" tint={0.88} optics={{ tintColor: '#FBF8F0' }} className="gm-sheet gm-bag !fixed text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" id="gmBag" role="dialog" aria-labelledby="gmBagTitle" hidden>
        <CloseBtn data-close-bag="" />
        <div className="gm-body">
          <h2 id="gmBagTitle">計分板</h2>
          <ol className="gm-board" id="gmBoard" />
          <div className="gm-bag-grid" id="gmBagGrid" />
          <div id="gmBagList" />
        </div>
      </GlassCard>

      {/* 獅仔收藏庫（未解鎖縣市／社區款先以影子剪影顯示） */}
      <GlassCard data-glass-skip="" tint={0.88} optics={{ tintColor: '#FBF8F0' }} className="gm-sheet gm-dex !fixed text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" id="gmLionDex" role="dialog" aria-labelledby="gmDexTitle" hidden>
        <CloseBtn data-close-dex="" />
        <div className="gm-body">
          <div className="gm-dex-head">
            <h2 id="gmDexTitle">獅仔收藏庫</h2>
            <span className="gm-dex-count" id="gmDexCount">0</span>
          </div>
          <p className="gm-meta">牠們原本守護著各地，因為故事沒人聽，在霧裡忘了自己的家。到當地聽完故事、答對題，獅仔就會想起來，跟你一起走</p>
          <div className="gm-dex-party" id="gmDexParty" />
          <div className="gm-dex-rar" id="gmDexRar" role="group" aria-label="稀有度" />
          <div className="gm-dex-tabs" id="gmDexTabs" role="tablist" aria-label="獅仔分類" />
          <div className="gm-dex-grid" id="gmDexGrid" />
        </div>
      </GlassCard>

      {/* 我的獅仔：看現在的獅仔、餵點心升等（js/my-lions.js） */}
      <GlassCard data-glass-skip="" tint={0.94} optics={{ tintColor: '#FBF8F0' }} className="gm-sheet gm-pets !fixed text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" id="gmPets" role="dialog" aria-labelledby="gmPetsTitle" hidden>
        <CloseBtn data-close-pets="" />
        <div className="gm-body">
          <div className="gm-dex-head">
            <h2 id="gmPetsTitle">我的獅仔</h2>
            <span className="gm-dex-count" id="gmPetCount">0 隻</span>
          </div>
          <div className="gm-pet-main" id="gmPetMain">
            <div className="gm-pet-top">
              <div className="gm-pet-stage" id="gmPetStage">
                <div className="gm-unlock-glow" aria-hidden="true" />
                <div className="gm-unlock-stars" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
                <canvas className="gm-unlock-cv" id="gmPetCv" aria-label="3D 獅仔，可以左右拖著看" />
                <div className="gm-pet-fog" aria-hidden="true"><i /><i /><i /><i /></div>
              </div>
              <div className="gm-pet-info" aria-live="polite">
                <span className="gm-pet-lv" id="gmPetLv">Lv.1</span>
                <h3 id="gmPetName" />
                <p id="gmPetTag" />
                <div className="gm-pet-bar"><i id="gmPetXp" /></div>
                <small id="gmPetXpText" />
              </div>
            </div>
            <div className="gm-pet-foods" id="gmPetFoods" />
            <div className="gm-dex-grid gm-pet-grid" id="gmPetGrid" />
          </div>
          <div className="gm-bp-empty" id="gmPetEmpty" hidden>還沒有獅仔。<br />走近一個地方、聽完故事、答對題，迷路的獅仔就會從霧裡走出來！</div>
        </div>
      </GlassCard>

      {/* 遊戲選單 */}
      <GlassCard data-glass-skip="" tint={0.88} optics={{ tintColor: '#FBF8F0' }} className="gm-sheet gm-menu !fixed text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line" id="gmMenu" role="dialog" aria-modal="true" aria-labelledby="gmMenuTitle" hidden>
        <div className="gm-body">
          <h2 id="gmMenuTitle">遊戲選單</h2>
          <button type="button" data-menu="resume" className="gm-btn gm-btn-primary w-full">繼續遊戲</button>
          <h3>地圖上顯示</h3>
          <div className="gm-chips" role="group" aria-label="顯示的地點類別" id="gmChips" />
          <div className="gm-menu-list">
            <button type="button" data-menu="download" className="gm-menu-item">下載這一區的離線地圖<small>方圓 3 公里，沒網路也能看</small></button>
            <button type="button" data-menu="ar" className="gm-menu-item">AR 相機與 3D 獅仔合照<small>開啟相機把 3D 夥伴放進實景拍紀念照</small></button>
            <button type="button" data-menu="transit" className="gm-menu-item">大眾運輸與體感辨識<small id="gmTransitSub">TDX 公車／捷運比對、手機動態感測與 Demo 切換</small></button>
            <a className="gm-menu-item" href="avatar.html?from=game">做我的 3D 小人<small>用照片或手動調整外觀</small></a>
            <button type="button" data-menu="summary" className="gm-menu-item">本趟結算慶祝<small>看 3D 隊伍歡呼、減碳量與星等印章</small></button>
            <button type="button" data-menu="exit" className="gm-menu-item">退出遊戲<small>進度會自動保存</small></button>
          </div>
          <p className="gm-screen-info" id="gmScreenInfo" />
        </div>
      </GlassCard>

      {/* 大廳：開場動畫 → 載入（主頁只有從組隊頁出發時才有） */}
      <div className="gm-lobby" id="gmLobby" hidden={home && !START}>
        <div className="lb-stage"><div className="lb-boot"><h1 className="lb-word">謎途 <span>MiTu</span></h1></div></div>
        <p className="lb-tip" />
      </div>

      <div className="gm-pop" id="gmPop" role="status" aria-live="polite" />
      <div className="gm-toast" id="gmToast" role="status" aria-live="polite" />

      {/* 解鎖新獅仔 3D 動畫頁（神秘影子 → 光芒閃耀現身） */}
      <div className="gm-unlock" id="gmUnlock" data-glass-skip="" role="dialog" aria-modal="true" aria-labelledby="gmUnlockName" hidden>
        <div className="gm-unlock-card">
          <span className="gm-unlock-tag" id="gmUnlockTag">迷霧散開了…</span>
          <div className="gm-unlock-stage">
            <div className="gm-unlock-glow" aria-hidden="true" />
            <div className="gm-unlock-stars" aria-hidden="true">
              <i /><i /><i /><i /><i /><i />
            </div>
            <canvas className="gm-unlock-cv" id="gmUnlockCv" aria-label="3D 新獅仔" />
          </div>
          <span className="gm-rar" id="gmUnlockRar" hidden />
          <h2 className="gm-unlock-name" id="gmUnlockName">牠好像想起了什麼…</h2>
          <div className="gm-unlock-fact" id="gmUnlockFact" hidden>
            <b id="gmUnlockFactText" />
            <button type="button" id="gmUnlockSay" aria-label="聽牠介紹">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" /><path className="gm-say-wave" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" /><rect className="gm-say-stop" x="7" y="7" width="10" height="10" rx="2" /></svg>
            </button>
          </div>
          <p className="gm-unlock-bio" id="gmUnlockBio">準備好迎接新的旅行小夥伴了嗎？</p>
          <div className="gm-unlock-prog-wrap">
            <div className="gm-unlock-prog-head"><span>獅仔收藏庫</span><b id="gmUnlockCount">0</b></div>
            <div className="gm-unlock-prog"><i id="gmUnlockBar" /></div>
          </div>
          <div className="gm-unlock-actions">
            <Btn tone="coral" size="md" id="gmUnlockOk" className="flex-1"><span className="gm-when-new">收進隊伍</span><span className="gm-when-again">回收藏庫</span></Btn>
            <GlassButton material="clear" tint={0.75} size="md" id="gmUnlockDex" className="!rounded-[18px] font-bold text-line data-[glass-tone=dark]:text-line data-[glass-tone=light]:text-line">打開收藏庫</GlassButton>
          </div>
        </div>
      </div>

      {/* 通用慶祝動畫彈層（蓋章／菸蒂開箱／點亮縣市／本趟結算） */}
      <div className="gm-unlock gm-cel" id="gmCelebrate" role="dialog" aria-modal="true" aria-labelledby="gmCelTitle" hidden>
        <div className="gm-unlock-card gm-cel-card">
          <span className="gm-unlock-tag" id="gmCelTag">成就達成</span>
          <div className="gm-unlock-stage gm-cel-stage">
            <div className="gm-unlock-glow" aria-hidden="true" />
            <div className="gm-unlock-stars" aria-hidden="true">
              <i /><i /><i /><i /><i /><i />
            </div>
            <img className="gm-cel-img" id="gmCelImg" alt="" hidden />
            <canvas className="gm-cel-cv" id="gmCelCv" aria-label="3D 隊伍慶祝" hidden />
          </div>
          <div className="gm-cel-stars" id="gmCelStars" hidden />
          <h2 className="gm-unlock-name" id="gmCelTitle" />
          <p className="gm-unlock-bio" id="gmCelSub" />
          <div className="gm-cel-stats" id="gmCelStats" hidden />
          <div className="gm-unlock-actions">
            <button type="button" id="gmCelShare" className="gm-btn" hidden>分享戰報</button>
            <Btn tone="coral" size="md" id="gmCelOk" className="flex-1">太棒了！</Btn>
          </div>
        </div>
      </div>

      {/* 附近的地標任務 */}
      {quests && (
        <div className="fixed inset-0 z-[60] flex items-end bg-black/40" onClick={() => setQuests(null)}>
          <div role="dialog" aria-modal="true" aria-label="附近的地標任務" onClick={(e) => e.stopPropagation()} className="mx-auto max-h-[86%] w-full max-w-[520px] overflow-y-auto rounded-t-[28px] bg-sage px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)] text-line">
            <div className="mb-3 flex items-center justify-between"><div><h2 className="m-0 font-serif text-xl font-black">附近的地標任務</h2><p className="m-0 text-sm text-line-soft">挑一條路線，一個人或約朋友一起玩</p></div><CloseBtn onClick={() => setQuests(null)} className="grid size-11 place-items-center rounded-full border-0 bg-cream text-line" /></div>
            <QuestList at={Array.isArray(quests) ? quests : null} onPick={(q) => { location.href = `quest.html?id=${q.id}#team`; }} onMap={(q) => { setQuests(null); window.mituShowQuest?.(q.id); }} />
          </div>
        </div>
      )}

      {/* 拍照驗證（照繪本風原型 05）：通過後在附近地點蓋章 */}
      {photo && (
        <div data-glass-backdrop="" data-glass-skip="" className="paper-dots fixed inset-0 z-[60] overflow-y-auto bg-sage pb-[calc(env(safe-area-inset-bottom)+110px)]">
          {next ? <PhotoCheck key={next.stop.id} demo={!!window.mituIsSim?.()} back={() => setPhoto(false)} title={next.name} passLabel="過關" tip="站到和照片一樣的角度，讓輪廓重疊再拍。"
            overlay={{ src: next.stop.img.startsWith('http') ? `${next.stop.img}?mitu=1` : next.stop.img, label: next.stop.label, credit: next.stop.credit }}
            gps={() => window.mituTripGps?.() || { ok: false, text: '地圖還沒載好' }}
            onPass={() => { setPhoto(false); window.mituTrip.pass('pass'); }} onReport={() => { setPhoto(false); window.mituTrip.pass('report'); }} />
          : <PhotoCheck demo={!!window.mituIsSim?.()} back={() => setPhoto(false)} passLabel="蓋紀念章" tip="走到古蹟、老店或景點附近，把它拍下來就能蓋紀念章。"
            overlay={window.mituPhotoOverlay?.() || null}
            gps={() => window.mituPhotoGps?.() || { ok: false, text: '地圖還沒載好' }}
            onPass={() => { setPhoto(false); dispatchEvent(new Event('mitu-photo-ok')); }} />}
        </div>
      )}
    </>
  );
}
