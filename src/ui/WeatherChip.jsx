/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  主頁玩家卡正下方的小天氣：圖示＋溫度。資料在 js/ai-nav.js 的 getWeather（Open-Meteo，20 分鐘一次），查不到就不顯示
*/
import { useEffect, useState } from 'react';

const S = ({ children }) => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const Sun = ({ x = 12, y = 12, r = 4.6 }) => <g stroke="#D98A12" fill="#F6B93B"><circle cx={x} cy={y} r={r} />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180); return <path key={a} d={`M${x + c * (r + 2.2)} ${y + s * (r + 2.2)}L${x + c * (r + 4)} ${y + s * (r + 4)}`} />; })}</g>;
const Moon = () => <path d="M19.500 14.500A8 8 0 1 1 9.500 4.500a6.500 6.500 0 0 0 10 10Z" fill="#F4DC94" stroke="#A8811F" />;
const Cloud = ({ y = 0, c = '#EEF3F5' }) => <path transform={`translate(0 ${y})`} d="M7 18.500h10a4 4 0 0 0 .7-7.900A5.700 5.700 0 0 0 6.700 10 4.300 4.300 0 0 0 7 18.500Z" fill={c} stroke="#5E7480" />;
const Drops = ({ c = '#2F7FB5' }) => <path d="M8.500 18.500l-1 3M12.500 18.500l-1 3M16.500 18.500l-1 3" stroke={c} />;
// WMO 天氣代碼
const kindOf = ({ code, day }) => (code >= 95 ? ['雷雨', <><Cloud y={-3.5} c="#C9D3D9" /><path d="M12.500 14l-2.500 4h3.500l-2 4" stroke="#D98A12" /></>] : code >= 71 && code <= 77 ? ['下雪', <><Cloud y={-3.5} /><path d="M8 19v.1M12 21v.1M16 19v.1" stroke="#5E9CC0" strokeWidth="2.800" /></>]
  : code >= 51 ? ['下雨', <><Cloud y={-3.5} c="#D5DFE4" /><Drops /></>] : code >= 45 ? ['起霧', <><Cloud y={-4} /><path d="M5 18h14M7.500 21h9" stroke="#7C8F99" /></>] : code === 3 ? ['陰天', <Cloud c="#D9E1E5" />]
    : code === 2 ? ['多雲', <>{day ? <Sun x={16} y={8} r={3.2} /> : <g transform="translate(9 -1) scale(.6)"><Moon /></g>}<Cloud y={2} /></>] : day ? ['晴天', <Sun />] : ['晴朗', <Moon />]);

export default function WeatherChip() {
  const [w, setW] = useState(null);
  useEffect(() => {
    let on = true, t = 0;
    const look = async () => { const x = document.hidden ? null : await window.mituWeather?.(); if (!on) return; if (x) setW(x); t = setTimeout(look, x ? 20 * 60e3 : 6000); }; // 還沒定位到就等一下再查
    look();
    return () => { on = false; clearTimeout(t); };
  }, []);
  if (!w) return null;
  const [name, pic] = kindOf(w);
  return <div className="wx-chip" role="img" aria-label={`現在天氣：${name}，${w.t} 度`}><S>{pic}</S><b>{w.t}°</b></div>;
}
