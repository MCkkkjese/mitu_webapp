/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務的標誌：磚紅色大水滴、廟宇圖案、奶油色布條寫「地標任務」。看到它就是地標任務
  地圖（js/game.js）和所有頁面（src/ui/icons.jsx 的 QuestMark）都用這一個，要改樣子只改這裡
*/
export const QUEST_RED = '#B5482E';
// 小尺寸（44 以下）字會看不清楚，只畫圖案
export const questMarkSvg = (size = 66) => {
  const small = size < 44, temple = '<path d="M24 24 40 13l16 11ZM28.5 29.5v9M36.2 29.5v9M43.8 29.5v9M51.5 29.5v9"/>';
  return `<svg viewBox="0 0 80 82" width="${size}" height="${Math.round(size * 1.025)}" aria-hidden="true"><path d="M40 79C34 68 10 55 10 32a30 30 0 0 1 60 0c0 23-24 36-30 47Z" fill="${QUEST_RED}" stroke="#FBF8F0" stroke-width="4" stroke-linejoin="round"/><g fill="none" stroke="#FBF8F0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"${small ? ' transform="translate(0 6)"' : ''}>${temple}${small ? '<path d="M24.5 43.5h31"/>' : ''}</g>${small ? '' : `<path d="M2 44h76l-5 9.5 5 9.5H2l5-9.5Z" fill="#8A3422"/><rect x="7" y="41" width="66" height="20" rx="5" fill="#FFF3D6" stroke="${QUEST_RED}" stroke-width="2"/><text x="40" y="56.3" text-anchor="middle" font-size="14.5" font-weight="900" fill="#8A2C16" font-family="'Noto Sans TC', sans-serif">地標任務</text>`}</svg>`;
};
