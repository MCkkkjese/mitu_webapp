/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  任務頁（底部導覽「任務」分頁）：
  1. 綠色環保成果（累積減碳 kg CO₂e、撿菸蒂數、獅仔圖鑑收集進度）
  2. 今日每日任務（與 js/game.js 的 mitu-game.daily 同步）
  3. 村里實境解謎關卡（src/data/quest.js）
*/
import { useEffect, useState } from 'react';
import TabBar from '../ui/TabBar';
import { Card, Btn, Tag } from '../ui/book';
import { QUESTS, runSummary } from '../data/quest';

const CO2_PER_KM = 0.21;
const today = () => new Date().toISOString().slice(0, 10);

const MISSION_POOL = [
  { id: 'walk', name: '走 800 公尺', key: 'meters', goal: 800 },
  { id: 'walk2', name: '走 1.5 公里', key: 'meters', goal: 1500 },
  { id: 'co2', name: '減碳 0.20 kg CO₂e', key: 'co2', goal: 0.2 },
  { id: 'audio', name: '聽 1 次在地語音故事', key: 'audio', goal: 1 },
  { id: 'safenav', name: '開啟 1 次安全大字導航', key: 'safenav', goal: 1 },
  { id: 'items', name: '撿 3 個老物件', key: 'items', goal: 3 },
  { id: 'butts', name: '撿 5 根菸蒂', key: 'butts', goal: 5 },
  { id: 'stamp', name: '蓋 1 個紀念章', key: 'stamps', goal: 1 },
  { id: 'stamp2', name: '蓋 2 個紀念章', key: 'stamps', goal: 2 },
  { id: 'pieces', name: '拿到 2 個記憶碎片', key: 'pieces', goal: 2 },
  { id: 'clues', name: '收集 2 張線索卡', key: 'clues', goal: 2 },
];

function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

function todayMissions() {
  const r = rng('mission|' + today());
  const pool = MISSION_POOL.slice();
  const out = [];
  while (out.length < 3 && pool.length) {
    const m = pool.splice(Math.floor(r() * pool.length), 1)[0];
    if (!out.some((x) => x.key === m.key)) out.push(m);
  }
  return out;
}

function readGame() {
  try { return JSON.parse(localStorage.getItem('mitu-game') || 'null') || {}; } catch (e) { return {}; }
}

const fmtDist = (m) => (m < 1000 ? `${Math.round(m)} 公尺` : `${(m / 1000).toFixed(1)} 公里`);

export default function Missions() {
  // 主頁在背景先載好這一頁，每次切過來再重讀一次進度
  const [save, setSave] = useState(readGame);
  useEffect(() => {
    const onShow = (e) => { if (e.origin === location.origin && e.data?.type === 'mitu-tab-show') setSave(readGame()); };
    addEventListener('message', onShow);
    return () => removeEventListener('message', onShow);
  }, []);
  const dd = save.daily?.d === today() ? save.daily : { meters: 0, co2: 0, audio: 0, safenav: 0, items: 0, butts: 0, stamps: 0, pieces: 0, clues: 0, done: {} };
  const missions = todayMissions();
  const run = runSummary();
  const meters = save.meters || 0;
  const co2 = ((meters / 1000) * CO2_PER_KM).toFixed(2);
  const buddiesN = Array.isArray(save.buddyList) ? save.buddyList.length : (save.buddies || 0);

  return (
    <div data-glass-backdrop="" className="paper-dots fixed inset-0 overflow-x-hidden overflow-y-auto bg-sage text-line pb-[calc(env(safe-area-inset-bottom)+124px)]">
      <header className="mx-auto max-w-[520px] px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-2">
        <p className="m-0 text-xs font-bold tracking-widest text-line-soft">綠色微旅・永續共遊</p>
        <h1 className="m-0 mt-0.5 text-2xl font-black text-line">任務與關卡</h1>
      </header>

      <main className="mx-auto max-w-[520px] space-y-4 px-4 pt-2">
        {/* 環保與收藏里程碑 */}
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-base font-bold">低碳環保成果</h2>
            <Tag tone="sage">汽車基準 0.21 kg/km</Tag>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-paper/70 px-2 py-2.5">
              <b className="block text-lg font-black text-forest">{co2} kg</b>
              <span className="text-[11px] text-line-soft">累積減碳 CO₂e</span>
            </div>
            <div className="rounded-2xl bg-paper/70 px-2 py-2.5">
              <b className="block text-lg font-black text-coral">{save.buttsTotal || 0} 根</b>
              <span className="text-[11px] text-line-soft">撿起菸蒂</span>
            </div>
            <div className="rounded-2xl bg-paper/70 px-2 py-2.5">
              <b className="block text-lg font-black text-line">{buddiesN} / {__LION_TOTAL__}</b>
              <span className="text-[11px] text-line-soft">獅仔收藏庫</span>
            </div>
          </div>
        </Card>

        {/* 今日每日任務 */}
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="m-0 text-base font-bold">今日每日任務</h2>
              <p className="m-0 mt-0.5 text-xs text-line-soft">每天換一組，完成一項 +100 分</p>
            </div>
            <Btn tone="coral" size="sm" onClick={() => {
              if (window.self !== window.top) window.parent.postMessage({ type: 'mitu-switch-tab', tab: 'map' }, '*');
              else location.href = 'index.html';
            }}>去地圖解</Btn>
          </div>
          <ul className="mt-3 space-y-2.5 list-none p-0 m-0">
            {missions.map((m) => {
              const v = Math.min(m.goal, dd[m.key] || 0);
              const done = !!dd.done?.[m.id];
              const pct = Math.min(100, (v / m.goal) * 100);
              const txt = m.key === 'meters' ? `${fmtDist(v)} / ${fmtDist(m.goal)}`
                : m.key === 'co2' ? `${v.toFixed(2)} / ${m.goal.toFixed(2)} kg`
                : `${Math.floor(v)} / ${m.goal}`;
              return (
                <li key={m.id} className={`rounded-2xl px-3.5 py-2.5 ${done ? 'bg-sage/55' : 'bg-paper/70'}`}>
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span>{m.name}</span>
                    <span className={`text-xs ${done ? 'text-forest' : 'text-line-soft'}`}>{done ? '完成 +100' : txt}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-line/10">
                    <div className={`h-full rounded-full ${done ? 'bg-forest' : 'bg-mustard'}`} style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* 村里實境解謎關卡 */}
        <section className="space-y-2.5">
          <h2 className="m-0 px-1 text-base font-bold">地標任務</h2>
          {QUESTS.map((q) => (
            <Card key={q.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="m-0 text-base font-bold">{q.name}</h3>
                    <Tag tone={q.ready ? 'mustard' : 'cream'}>{!q.ready ? '製作中' : run?.id === q.id ? run.text : '可以玩'}</Tag>
                  </div>
                  <p className="m-0 mt-1 text-xs text-line-soft">{q.area}・{q.stops.length} 關・{q.km} 公里・約 {q.minutes} 分鐘</p>
                </div>
                {q.ready && (
                  <Btn tone="coral" size="sm" onClick={() => ((window.top || window).location.href = run?.id === q.id ? 'quest.html#puzzle' : `quest.html?id=${q.id}#team`)}>{run?.id === q.id ? '繼續任務' : '組隊出發'}</Btn>
                )}
              </div>
            </Card>
          ))}
        </section>
      </main>

      <TabBar active="mission" />
    </div>
  );
}
