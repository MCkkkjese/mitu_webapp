/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 今日任務：每天三項，遊戲地圖（js/game.js）、活動頁（Missions.jsx）、地圖上方的任務提示（MissionBanner.jsx）共用
  key 對應 save.daily 的欄位；how 是在地圖上怎麼完成；icon 是活動頁和提示用的圖示（src/ui/icons.jsx 的 MISSION_ICON）
*/
import { dayKey } from './week.js';

export const MISSION_POINTS = 100;
export const MISSION_POOL = [
  { id: 'walk', name: '走 800 公尺', key: 'meters', goal: 800, icon: 'walk', how: '帶著手機走路就會累積' },
  { id: 'walk2', name: '走 1.5 公里', key: 'meters', goal: 1500, icon: 'walk', how: '帶著手機走路就會累積' },
  { id: 'co2', name: '減碳 0.10 公斤', key: 'co2', goal: 0.1, icon: 'leaf', how: '走路大約 900 公尺，或搭捷運、公車 2.5 公里' },
  { id: 'audio', name: '聽 1 個在地故事', key: 'audio', goal: 1, icon: 'sound', how: '點地圖上的地點，按「聽介紹」' },
  { id: 'safenav', name: '導航走到 1 個地點', key: 'safenav', goal: 1, icon: 'nav', how: '點一個店家或景點，按「導航到這裡」，走到就完成' },
  { id: 'items', name: '撿 3 個老物件', key: 'items', goal: 3, icon: 'item', how: '走近路邊的老物件，或派獅仔叼回來' },
  { id: 'butts', name: '撿 5 個垃圾', key: 'trash', goal: 5, icon: 'butt', how: '走近路邊的菸蒂或保特瓶，或派獅仔叼回來' },
  { id: 'stamp', name: '蓋 1 個紀念章', key: 'stamps', goal: 1, icon: 'stamp', how: '走到古蹟、老店旁邊，點開它拍一張照' },
  { id: 'stamp2', name: '蓋 2 個紀念章', key: 'stamps', goal: 2, icon: 'stamp', how: '走到古蹟、老店旁邊，點開它拍一張照' },
  { id: 'pieces', name: '拿到 2 個記憶碎片', key: 'pieces', goal: 2, icon: 'piece', how: '走近地圖上的地點就會拿到' },
  { id: 'clues', name: '收集 2 張線索卡', key: 'clues', goal: 2, icon: 'clue', how: '點地圖上的地點，聽完故事答對題' },
];
function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
export function todayMissions(day = dayKey()) { // 每天固定 3 項，不同種類
  const r = rng(`mission|${day}`), pool = MISSION_POOL.slice(), out = [];
  while (out.length < 3 && pool.length) {
    const m = pool.splice(Math.floor(r() * pool.length), 1)[0];
    if (!out.some((x) => x.key === m.key)) out.push(m);
  }
  return out;
}
const dist = (m) => (m < 1000 ? `${Math.round(m)} 公尺` : `${(m / 1000).toFixed(1)} 公里`);
// 進度：{ v 目前, pct 百分比, text 文字, done }
export function progressOf(m, daily, day = dayKey()) {
  const dd = daily?.d === day ? daily : {}, v = Math.min(m.goal, Number(dd[m.key]) || 0);
  return { v, pct: Math.min(100, (v / m.goal) * 100), done: !!dd.done?.[m.id],
    text: m.key === 'meters' ? `${dist(v)} / ${dist(m.goal)}` : m.key === 'co2' ? `${v.toFixed(2)} / ${m.goal.toFixed(2)} 公斤` : `${Math.floor(v)} / ${m.goal}` };
}

/* ---------- 正在地圖上解的任務 ---------- */
const NOW = 'mitu-now-mission';
export function setNow(id) { try { if (id) sessionStorage.setItem(NOW, JSON.stringify({ id, d: dayKey() })); else sessionStorage.removeItem(NOW); } catch (e) {} }
export function getNow() {
  try { const x = JSON.parse(sessionStorage.getItem(NOW) || 'null'); return x?.d === dayKey() ? todayMissions().find((m) => m.id === x.id) || null : null; } catch (e) { return null; }
}
