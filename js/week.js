/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 每天走多少、步數與減碳換算、好友動態的紀錄（遊戲地圖 js/game.js 寫，好友頁 src/pages/Friends.jsx 讀）
  存檔（都在 mitu-game 裡，會跟著雲端同步）：
    save.walkLog  { '2026-12-29': 公尺 }，只留最近 35 天
    save.news     [{ t 時間, k 種類, x 名稱 }]，新的在前面，最多 30 筆
  換算方式（要調整只改這兩個數字）：
    步數：網頁讀不到手機的計步器，所以用 GPS 走的距離換算
    減碳：這段路如果改開小型汽車會排多少，走路就是少排多少
*/
export const STEPS_PER_KM = 1000;
export const CAR_KG_PER_KM = 0.21; // 和 js/game.js 的 CO2_PER_KM 一樣
const KEEP_DAYS = 35, KEEP_NEWS = 30;

export const stepsOf = (m) => Math.round((m / 1000) * STEPS_PER_KM);
export const co2Of = (m) => (m / 1000) * CAR_KG_PER_KM;

const two = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; // 手機當地的日期
// 這一週（週一到週日）七天的日期
export function weekKeys(now = new Date()) {
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => dayKey(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)));
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function addWalk(save, m, now = new Date()) {
  if (!(m > 0)) return;
  if (!isObj(save.walkLog)) save.walkLog = {};
  const k = dayKey(now), fresh = !(k in save.walkLog);
  save.walkLog[k] = (Number(save.walkLog[k]) || 0) + m;
  if (fresh) for (const old of Object.keys(save.walkLog).sort().slice(0, -KEEP_DAYS)) delete save.walkLog[old];
}
export function weekWalk(save, now = new Date()) {
  const log = isObj(save?.walkLog) ? save.walkLog : {};
  return { week: weekKeys(now).reduce((a, k) => a + (Number(log[k]) || 0), 0), today: Number(log[dayKey(now)]) || 0 };
}

export function addNews(save, k, x = '') {
  save.news = [{ t: Date.now(), k, x }, ...(Array.isArray(save.news) ? save.news : [])].slice(0, KEEP_NEWS);
}
