/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  共用圖示（線條圖示：stroke 畫線，跟著文字顏色）
*/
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
