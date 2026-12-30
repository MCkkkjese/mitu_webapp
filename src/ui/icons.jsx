/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  共用圖示（線條圖示：stroke 畫線，跟著文字顏色）
*/
import { questMarkSvg } from '../../js/quest-mark.js';

const Line = ({ children, size = 24, className = '', strokeWidth = 2 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor"
    strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const IconMe = (p) => <Line {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></Line>;
export const IconMission = (p) => <Line {...p}><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4V3h6v1M9 13l2 2 4-4" /></Line>;
// 活動：旗子上有一顆星
export const IconActivity = (p) => <Line {...p}><path d="M5 21V4M5 4.5h13.5l-2.6 4.75 2.6 4.75H5" /><path d="M10.5 7l.75 1.5 1.65.25-1.2 1.15.28 1.65-1.48-.78-1.48.78.28-1.65-1.2-1.15 1.65-.25Z" fill="currentColor" stroke="none" /></Line>;
export const IconBell = (p) => <Line {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 21h4" /></Line>;
export const IconFriends = (p) => <Line {...p}><circle cx="9" cy="9" r="3.5" /><circle cx="17" cy="10" r="2.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M15.5 15c3 0 6 1.6 6 5" /></Line>;
export const IconSettings = (p) => <Line {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></Line>;
export const IconMap = (p) => <Line {...p}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14" /></Line>;
export const IconChevron = (p) => <Line {...p}><path d="M9 6l6 6-6 6" /></Line>;
export const IconPlay = (p) => (
  <svg viewBox="0 0 24 24" width={p.size || 24} height={p.size || 24} className={p.className} aria-hidden="true"><path d="M8 5.5v13l11-6.5Z" fill="currentColor" /></svg>
);
export const IconClose = (p) => <Line {...p}><path d="M6 6l12 12M18 6 6 18" /></Line>;
export const IconRefresh = (p) => <Line {...p}><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5" /></Line>;
// 主頁：廟宇屋頂（實心）
export const IconHome = ({ size = 26, className = '' }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true" fill="currentColor">
    <circle cx="12" cy="4.4" r="1.4" />
    <path d="M2.6 9.8C5.8 9.5 8.2 8.1 9.6 5.9h4.8c1.4 2.2 3.8 3.6 7 3.9l-.7 1.6H3.3Z" />
    <path fillRule="evenodd" d="M5 11.4h14v8.2H5ZM10 14.2h4v5.4h-4ZM7.2 12.8h1.2v6.8H7.2ZM15.6 12.8h1.2v6.8h-1.2Z" />
    <path d="M3.4 19.6h17.2v1.9H3.4Z" />
  </svg>
);
// 品牌 Logo：一筆畫的 M＋左下空心圓＋右下金點
export const Logo = ({ className = '' }) => (
  <svg className={className} viewBox="170 230 684 570" aria-hidden="true">
    <path d="M212 657 V367 A100 100 0 0 1 412 367 V467 A100 100 0 0 0 612 467 V367 A100 100 0 0 1 812 367 V657"
      fill="none" stroke="currentColor" strokeWidth="58" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="212" cy="757" r="22" fill="none" stroke="currentColor" strokeWidth="16" />
    <circle cx="812" cy="757" r="26" fill="var(--color-mustard)" stroke="var(--color-line)" strokeWidth="8" />
  </svg>
);

/* ---------- 活動頁：今日成果、今日任務 ---------- */
export const IconSteps = (p) => <Line {...p}><path d="M7.5 13.5c-1.8 0-3-2.2-3-5s1.1-4.7 2.8-4.7 2.7 1.9 2.7 4.400c0 2-.6 2.7-.6 3.800M7 13.400l.2 1.800a1.9 1.9 0 0 0 3.8-.3l-.4-2.9" /><path d="M16.5 17.500c1.8 0 3-2.2 3-5s-1.1-4.7-2.8-4.7-2.7 1.9-2.7 4.400c0 2 .6 2.7.6 3.800M17 17.400l-.2 1.800a1.9 1.9 0 0 1-3.8-.3l.4-2.9" /></Line>;
export const IconLeaf = (p) => <Line {...p}><path d="M5 19C4 10 9 4.5 20 4c.5 10-4.5 15.5-12 14.500M5 19c2-5 5-8 9.5-10M4 21l1-2" /></Line>;
export const IconPawPrint = (p) => <Line {...p}><circle cx="5.8" cy="11" r="1.7" /><circle cx="9.8" cy="6.5" r="1.9" /><circle cx="14.2" cy="6.5" r="1.9" /><circle cx="18.2" cy="11" r="1.7" /><path d="M12 11.500c-2.9 0-5 3-5 5.3 0 2.5 2.8 2.1 5 2.100s5 .4 5-2.100c0-2.3-2.1-5.3-5-5.300Z" /></Line>;
export const IconButt = (p) => <Line {...p}><path d="M3 15h13v4H3ZM7.5 15v4M18.5 15v4M21 15v4" /><path d="M18.5 12c0-2.5-3-2-3-4.5 0-1.7 1.5-2 1.5-3.500M21.5 12c0-2-1.3-2.7-2.2-3.5" /></Line>;
export const IconBottle = (p) => <Line {...p}><path d="M10 2.500h4v3h-4ZM10 5.500v1.500c0 1.500-3 2-3 5v7.500a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V12c0-3-3-3.500-3-5V5.500M7 13h10M7 17.500h10" /></Line>;
export const IconCoin = (p) => <Line {...p}><circle cx="12" cy="12" r="9" /><path d="M12 6.800v10.400M14.800 9.200c-.5-.8-1.500-1.200-2.800-1.200-1.700 0-2.900.7-2.900 2s1.200 1.800 2.900 2 2.900.8 2.900 2.100-1.200 2-2.900 2c-1.400 0-2.500-.5-3-1.400" /></Line>;
export const IconMetro = (p) => <Line {...p}><path d="M8 3.500h8a3 3 0 0 1 3 3V15a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6.500a3 3 0 0 1 3-3ZM5 11.500h14M9 3.500v8M8.500 14.800v.1M15.500 14.800v.1M8 18l-2 3M16 18l2 3" /></Line>;
export const IconBus = (p) => <Line {...p}><path d="M6 4h12a2 2 0 0 1 2 2v11H4V6a2 2 0 0 1 2-2ZM4 11.500h16M12 4v7.500M6.500 17v2.500M17.500 17v2.500M7.800 14.300v.1M16.200 14.300v.1M2 8v3M22 8v3" /></Line>;
export const IconBike = (p) => <Line {...p}><circle cx="5.8" cy="16" r="3.8" /><circle cx="18.2" cy="16" r="3.8" /><path d="M5.8 16l3.700-7h6.200l2.500 7M9.500 9l3 7h-6.700M12.500 16l3.200-7M8 9h3M15.700 9l-.8-3h2.600" /></Line>;
export const IconCar = (p) => <Line {...p}><path d="M4 16.500v-4l2.200-5.500a2 2 0 0 1 1.900-1.300h7.800a2 2 0 0 1 1.900 1.300L20 12.500v4ZM4.600 12h14.800M5 16.500v2h2.500v-2M16.500 16.500v2H19v-2M7.500 14.300v.1M16.500 14.300v.1" /></Line>;
// 撿垃圾：菸蒂和保特瓶的統稱
export const IconTrash = (p) => <Line {...p}><path d="M4 7h16M9 7V4.500h6V7M6 7l1 13.500h10L18 7M10 11v5.500M14 11v5.500" /></Line>;
export const IconPuzzle = (p) => <Line {...p}><path d="M9 5a2 2 0 1 1 4 0h5v5a2 2 0 1 0 0 4v5h-5a2 2 0 1 0-4 0H4v-5a2 2 0 1 0 0-4V5Z" /></Line>;
export const IconLandmark = (p) => <Line {...p}><path d="M3 9.5 12 4l9 5.500M5 10v8M10 10v8M14 10v8M19 10v8M3 20.500h18" /></Line>;
export const IconSound = (p) => <Line {...p}><path d="M4 9.500v5h3.500L12 18.500v-13L7.5 9.500ZM15.5 9a4 4 0 0 1 0 6M18 6.500a7.5 7.5 0 0 1 0 11" /></Line>;
export const IconNavigate = (p) => <Line {...p}><path d="M20.5 3.5 3.5 10.500l7 3 3 7Z" /></Line>;
export const IconJar = (p) => <Line {...p}><path d="M8 3.500h8v3H8ZM8.5 6.500C6 8.5 5.5 10 5.5 13v5a2.5 2.5 0 0 0 2.5 2.500h8a2.5 2.5 0 0 0 2.5-2.500v-5c0-3-.5-4.5-3-6.500M5.5 13h13" /></Line>;
export const IconStampMark = (p) => <Line {...p}><path d="M9.5 14c1-3-1.5-4-1.5-6.500a4 4 0 0 1 8 0C16 10 13.5 11 14.5 14M5 14h14v4H5ZM6 21h12" /></Line>;
export const IconPiece = (p) => <Line {...p}><path d="M5 4h14v11.500l-3-1.5-3.5 3-3-2.500L5 17ZM5 20.500h14M9 8.500h6" /></Line>;
export const IconClue = (p) => <Line {...p}><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21M9 9.200c.2-1 .9-1.5 1.7-1.5 1 0 1.7.6 1.7 1.5 0 1.2-1.7 1.3-1.7 2.500M10.7 13.600v.1" /></Line>;
export const MISSION_ICON = { walk: IconSteps, leaf: IconLeaf, sound: IconSound, nav: IconNavigate, item: IconJar, butt: IconTrash, stamp: IconStampMark, piece: IconPiece, clue: IconClue };
// 地標任務的標誌（和地圖上的一樣）
export const QuestMark = ({ size = 48, className = '' }) => <span className={`inline-block shrink-0 leading-none ${className}`} dangerouslySetInnerHTML={{ __html: questMarkSvg(size) }} />;
