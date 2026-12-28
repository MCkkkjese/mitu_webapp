/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務的標誌：磚紅色大水滴、廟宇圖案、小字「地標」。看到它就是地標任務
  地圖（js/game.js）和所有頁面（src/ui/icons.jsx 的 QuestMark）都用這一個，要改樣子只改這裡
*/
export const QUEST_RED = '#B5482E';
export const questMarkSvg = (size = 58) => `<svg viewBox="0 0 60 72" width="${size}" height="${Math.round(size * 1.2)}" aria-hidden="true"><path d="M30 69C25 60 4 49 4 29a26 26 0 0 1 52 0c0 20-21 31-26 40Z" fill="${QUEST_RED}" stroke="#FBF8F0" stroke-width="4" stroke-linejoin="round"/><g fill="none" stroke="#FBF8F0" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17 19 30 10l13 9ZM20.5 23.5v6.5M26.8 23.5v6.5M33.2 23.5v6.5M39.5 23.5v6.5M17.5 33.5h25"/></g><text x="30" y="48.5" text-anchor="middle" font-size="12.5" font-weight="900" letter-spacing=".5" fill="#FBF8F0" font-family="'Noto Sans TC', sans-serif">地標</text></svg>`;
