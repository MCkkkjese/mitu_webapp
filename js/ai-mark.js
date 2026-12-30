/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  「謎途 AI」的標誌：一隻獅仔的頭，方塊鬃毛、奶油色的臉，額頭上的星光代表 AI；鬃毛是稜鏡的藍、白、琥珀色。看到牠就是 AI 功能
  前台（src/ui/AiReport.jsx 的 AiLion）和兩個後台（js/ai-chat.js）都用這一個，要改樣子只改這裡
  小尺寸（30 以下）細節會糊掉，只畫鬃毛、臉、眼睛和鼻子
*/
// 鬃毛的顏色：右邊琥珀、左邊藍，上下是白光
const mix = (a, b, t) => `#${[0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t).toString(16).padStart(2, '0')).join('')}`;
const hue = (deg) => { const s = Math.sin((deg * Math.PI) / 180), t = Math.min(1, Math.abs(s) * 1.15); return mix(Math.cos((deg * Math.PI) / 180) > 0 ? [224, 228, 255] : [255, 240, 220], s > 0 ? [255, 160, 78] : [58, 150, 255], t); };
export const aiLionSvg = (size = 48) => {
  const small = size < 30, n = small ? 10 : 12, mane = Array.from({ length: n }, (_, i) => `<rect x="${small ? 24.5 : 25.5}" y="1.500" width="${small ? 15 : 13}" height="20" rx="5" transform="rotate(${(360 / n) * i} 32 33)" fill="${hue((360 / n) * i)}"/>`).join('');
  return `<svg viewBox="0 0 64 66" width="${size}" height="${Math.round(size * 1.03)}" aria-hidden="true"><circle cx="32" cy="33" r="32" fill="#14161C"/><g transform="translate(2.24 2.31) scale(.93)">${mane}</g>`
    + '<circle cx="18.500" cy="17.500" r="5.500" fill="#FFE9C9"/><circle cx="45.500" cy="17.500" r="5.500" fill="#FFE9C9"/><circle cx="18.500" cy="17.800" r="2.600" fill="#F0B48E"/><circle cx="45.500" cy="17.800" r="2.600" fill="#F0B48E"/>'
    + '<path d="M32 14.500c10.500 0 17 7 17 17.500 0 11-7 18-17 18s-17-7-17-18c0-10.500 6.500-17.500 17-17.500Z" fill="#FFF3DC"/>'
    + (small ? '<circle cx="24.500" cy="32" r="3.600" fill="#3A1802"/><circle cx="39.500" cy="32" r="3.600" fill="#3A1802"/><path d="M28.500 38.500h7L32 42.500Z" fill="#8A3A0C" stroke="#8A3A0C" stroke-width="1.500" stroke-linejoin="round"/>'
      : '<path d="M20.500 26.200q3.300-2.400 6.600-.6M43.500 26.200q-3.300-2.400-6.600-.6" stroke="#8A5A3A" stroke-width="2.400" stroke-linecap="round" fill="none"/><ellipse cx="24.200" cy="33" rx="3.900" ry="4.600" fill="#3A1802"/><ellipse cx="39.800" cy="33" rx="3.900" ry="4.600" fill="#3A1802"/><circle cx="25.600" cy="31.200" r="1.500" fill="#fff"/><circle cx="41.200" cy="31.200" r="1.500" fill="#fff"/><circle cx="18.800" cy="39" r="2.500" fill="#FFB49A"/><circle cx="45.200" cy="39" r="2.500" fill="#FFB49A"/><path d="M29 38.300h6l-3 3.200Z" fill="#8A3A0C" stroke="#8A3A0C" stroke-width="1.600" stroke-linejoin="round"/><path d="M32 41.800v1.400M32 43.200q-2.800 2.800-5.600.6M32 43.200q2.800 2.800 5.600.6" stroke="#8A3A0C" stroke-width="1.700" stroke-linecap="round" fill="none"/>')
    + `<path d="${small ? 'M32 9.500c.9 5 2.300 6.500 7.300 7.400-5 .9-6.400 2.400-7.300 7.400-.9-5-2.300-6.500-7.300-7.400 5-.9 6.400-2.400 7.300-7.400Z' : 'M32 11.800c.8 4.300 2 5.600 6.300 6.400-4.300.8-5.500 2.100-6.300 6.400-.8-4.300-2-5.600-6.300-6.400 4.300-.8 5.500-2.100 6.300-6.400Z'}" fill="#EAF4FF" stroke="#2F8CFF" stroke-width="${small ? 1.4 : 1.1}" stroke-linejoin="round"/></svg>`;
};
