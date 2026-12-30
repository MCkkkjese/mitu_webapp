/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 導航卡片最下面那一行「AI 提示」：這段路大約走幾步、消耗幾大卡、省多少碳，加上現在的天氣
  - 步數、減碳用 js/week.js 同一套換算；熱量＝60 公斤的人用平常速度走（3.5 MET、時速 4.5 公里），每公里約 47 大卡
  - 天氣：Open-Meteo（免費、不用金鑰）。只傳到小數點一位的位置（約 10 公里內），20 分鐘查一次；查不到就不說天氣
*/
import { stepsOf, co2Of } from './week.js';
export const KCAL_PER_KM = (3.5 * 60) / 4.5;
let last = null;
export async function getWeather([lng, lat]) {
  const key = `${lat.toFixed(1)},${lng.toFixed(1)}`;
  if (last?.key === key && Date.now() - last.t < 20 * 60e3) return last.w;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lng.toFixed(1)}&current=temperature_2m,apparent_temperature,precipitation,weather_code,is_day&hourly=precipitation_probability&forecast_hours=2&timezone=Asia%2FTaipei`, { signal: AbortSignal.timeout(6000) });
    const j = await r.json(), c = j.current, w = { t: Math.round(c.temperature_2m), feel: c.apparent_temperature, code: c.weather_code ?? 3, day: c.is_day !== 0, rain: c.precipitation > 0, soon: Math.max(0, ...(j.hourly?.precipitation_probability || [])) };
    if (!Number.isFinite(w.t)) return null;
    last = { key, t: Date.now(), w };
    return w;
  } catch (e) { return null; }
}
const round = (v, n) => (v < n ? Math.max(1, Math.round(v)) : Math.round(v / n) * n);
export function navTip(m, w = null, hour = new Date().getHours()) {
  const steps = round(stepsOf(m), 10).toLocaleString('en-US'), kcal = round(m / 1000 * KCAL_PER_KM, 1), g = round(co2Of(m) * 1000, 1);
  const sky = !w ? '' : w.rain ? `現在 ${w.t}°，正在下雨，帶把傘、慢慢走` : w.soon >= 50 ? `現在 ${w.t}°，等一下可能下雨，帶把傘` : w.feel >= 32 ? `現在 ${w.t}°，有點熱，記得帶水、走陰影下` : w.feel <= 14 ? `現在 ${w.t}°，有點冷，加件外套再走` : `現在 ${w.t}°，很適合走路`;
  return { line: `約 ${steps} 步・${kcal} 大卡・省 ${g} 公克碳`, sky: sky || (hour >= 18 || hour < 5 ? '天黑了，走亮一點的路' : '慢慢走，注意來車') };
}
