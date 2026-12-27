/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 節日限定、機場限定獅仔的出沒規則（造型在 js/lions/festival.js、js/lions/airport.js）
    節日：台灣時間落在該節日的期間內，全台灣都遇得到
    機場：人在該機場附近才遇得到
*/
const DAY = 86400000;
// 台灣時間的「第幾天」；日期一律用這個整數比較，不受手機時區影響
export const twDay = (date = new Date()) => Math.floor((date.getTime() + 8 * 3600000) / DAY);
const solar = (y, m, d) => Date.UTC(y, m - 1, d) / DAY;

// 農曆 2026～2039 年：每年一個數字。第 5～16 位是 1～12 月（1＝30 天、0＝29 天），最後 4 位是閏幾月，第 17 位是閏月大小
// 不用瀏覽器內建農曆：有些版本把 2027 年春節算晚一天（朔在半夜 23:56）
const Y0 = 2026, NEW_YEAR_0 = solar(2026, 2, 17);
const LUNAR = [0x0a4e0, 0x0d260, 0x0ea65, 0x0d530, 0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45];
const monthLen = (c, m) => (c & (0x10000 >> m) ? 30 : 29);
const leapLen = (c) => (c & 15 ? (c & 0x10000 ? 30 : 29) : 0);
const yearLen = (c) => { let n = leapLen(c); for (let m = 1; m <= 12; m++) n += monthLen(c, m); return n; };
// 農曆 y 年 m 月 d 日是哪一天（平月；節日都過平月）。d 可以是負數或超過月底
export function lunar(y, m, d) {
  if (y < Y0 || y >= Y0 + LUNAR.length) return NaN;
  let n = NEW_YEAR_0;
  for (let i = 0; i < y - Y0; i++) n += yearLen(LUNAR[i]);
  const c = LUNAR[y - Y0], leap = c & 15;
  for (let k = 1; k < m; k++) n += monthLen(c, k) + (k === leap ? leapLen(c) : 0);
  return n + d - 1;
}

// 每個節日：名稱、當天（傳入年份）、提早幾天開始、過後幾天結束
export const FESTIVALS = {
  fs_spring:    { name: '春節',   on: (y) => lunar(y, 1, 1),   before: 3, after: 8 },
  fs_lantern:   { name: '元宵節', on: (y) => lunar(y, 1, 15),  before: 3, after: 2 },
  fs_qingming:  { name: '清明節', on: (y) => solar(y, 4, 5),   before: 4, after: 2 },
  fs_dragon:    { name: '端午節', on: (y) => lunar(y, 5, 5),   before: 4, after: 2 },
  fs_qixi:      { name: '七夕',   on: (y) => lunar(y, 7, 7),   before: 2, after: 1 },
  fs_ghost:     { name: '中元節', on: (y) => lunar(y, 7, 15),  before: 4, after: 2 },
  fs_moon:      { name: '中秋節', on: (y) => lunar(y, 8, 15),  before: 4, after: 2 },
  fs_national:  { name: '雙十國慶', on: (y) => solar(y, 10, 10), before: 2, after: 1 },
  fs_chongyang: { name: '重陽節', on: (y) => lunar(y, 9, 9),   before: 3, after: 1 },
  fs_dongzhi:   { name: '冬至',   on: (y) => solar(y, 12, 21), before: 2, after: 2 },
  fs_xmas:      { name: '耶誕節', on: (y) => solar(y, 12, 25), before: 1, after: 2 },
  fs_newyear:   { name: '跨年',   on: (y) => solar(y, 12, 31), before: 3, after: 2 },
  fs_weiya:     { name: '尾牙',   on: (y) => lunar(y, 12, 16), before: 3, after: 2 },
};
// 正在過的節日（可能同時有兩個，例如重陽遇到國慶）
export function festivalsOn(day = twDay()) {
  const y = new Date(day * DAY).getUTCFullYear();
  return Object.keys(FESTIVALS).filter((id) => { const f = FESTIVALS[id]; return [y - 1, y, y + 1].some((k) => { const d = f.on(k); return day >= d - f.before && day <= d + f.after; }); });
}
// 這個節日最近一次的期間：[開始, 結束]，已經過了就給下一次
export function nextFestival(id, day = twDay()) {
  const f = FESTIVALS[id], y = new Date(day * DAY).getUTCFullYear();
  for (let k = y - 1; k <= y + 2; k++) { const d = f.on(k); if (d + f.after >= day) return [d - f.before, d + f.after]; }
  return null;
}
export const fmtDay = (day) => { const d = new Date(day * DAY); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };

// 台灣 17 座民航機場：名稱、代碼、經緯度、範圍（公尺，含航廈和周邊）
export const AIRPORTS = {
  ap_tsa: ['松山機場', 'TSA', 121.5520, 25.0655, 2000], ap_tpe: ['桃園機場', 'TPE', 121.2320, 25.0780, 4000], ap_rmq: ['清泉崗機場', 'RMQ', 120.6130, 24.2590, 3500],
  ap_cyi: ['嘉義機場', 'CYI', 120.3950, 23.4600, 2500], ap_tnn: ['台南機場', 'TNN', 120.2090, 22.9500, 2500], ap_khh: ['小港機場', 'KHH', 120.3470, 22.5740, 2500],
  ap_hcn: ['恆春機場', 'HCN', 120.7300, 22.0390, 2000], ap_hun: ['花蓮機場', 'HUN', 121.6150, 24.0250, 2500], ap_ttt: ['豐年機場', 'TTT', 121.1020, 22.7545, 2000],
  ap_gni: ['綠島機場', 'GNI', 121.4660, 22.6740, 1500], ap_kyd: ['蘭嶼機場', 'KYD', 121.5300, 22.0285, 1500], ap_mzg: ['馬公機場', 'MZG', 119.6290, 23.5680, 2500],
  ap_cmj: ['七美機場', 'CMJ', 119.4175, 23.2130, 1500], ap_wot: ['望安機場', 'WOT', 119.5025, 23.3675, 1500], ap_knh: ['尚義機場', 'KNH', 118.3590, 24.4285, 2500],
  ap_mfk: ['北竿機場', 'MFK', 120.0030, 26.2240, 1500], ap_lzn: ['南竿機場', 'LZN', 119.9585, 26.1595, 1500],
};
const R = Math.PI / 180;
export function airportAt(pos) {
  if (!pos) return null;
  for (const [id, [, , lng, lat, r]] of Object.entries(AIRPORTS)) if (Math.hypot((pos[0] - lng) * Math.cos(lat * R), pos[1] - lat) * 111320 <= r) return id;
  return null;
}
