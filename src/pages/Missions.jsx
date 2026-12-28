/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  任務與活動頁（底部導覽「活動」分頁），上面三顆切換：
    任務：今日成果（步數、派獅仔收集、撿菸蒂、解謎、走的路線）→ 今日任務 → 地標任務
    活動：官方在後台設計的活動，全部玩家一起累積；分全台灣和你所在的地區
    通知：每日提醒與總結、新活動、好友超越你、好友的好消息（規則在 js/notices.js）
  今日成果讀 js/week.js 的每天紀錄；活動和通知由 js/social.js 同步
*/
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GlassTabs } from '../components/liquid-glass';
import TabBar from '../ui/TabBar';
import BookMap from '../ui/BookMap';
import { Card, Btn, Tag } from '../ui/book';
import { Panel } from '../ui/friend-parts';
import { IconChevron, IconMission, IconMap, IconFriends, IconActivity, IconBell } from '../ui/icons';
import { QUESTS, runSummary } from '../data/quest';
import { dayStats, readRoute, co2Of } from '../../js/week.js';
import { activities, myScore, METRICS, notices, unreadCount, readAll, sync, account, areaName } from '../../js/social.js';

const today = () => new Date().toISOString().slice(0, 10); // 每日任務跟 js/game.js 用同一個日期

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
const num = (v) => Math.floor(v).toLocaleString('en-US');
const toTab = (tab) => { if (window.self !== window.top) window.parent.postMessage({ type: 'mitu-switch-tab', tab }, location.origin); else location.href = tab === 'map' ? 'index.html' : `index.html#tab=${tab}`; };

/* ---------- 任務：今日成果 ---------- */
// 小預覽只畫線，不開地圖（多開一張 3D 地圖手機會卡）；點下去才看真的地圖
function RouteLine({ pts }) {
  const k = Math.cos((pts[0][1] * Math.PI) / 180), xs = pts.map((p) => p[0] * k), ys = pts.map((p) => -p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, s = Math.min(134 / (w || 1e-9), 60 / (h || 1e-9), 4e5);
  const at = pts.map((_, i) => [75 + (xs[i] - x0 - w / 2) * s, 38 + (ys[i] - y0 - h / 2) * s].map((v) => v.toFixed(1)));
  const end = at[at.length - 1];
  return (
    <svg viewBox="0 0 150 76" className="block h-[76px] w-full" aria-hidden="true">
      <polyline points={at.map((p) => p.join()).join(' ')} fill="none" stroke="var(--color-forest)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={at[0][0]} cy={at[0][1]} r="4" fill="var(--color-cream)" stroke="var(--color-forest)" strokeWidth="2.5" />
      <circle cx={end[0]} cy={end[1]} r="5" fill="var(--color-mustard)" stroke="var(--color-cream)" strokeWidth="2" />
    </svg>
  );
}
const cell = 'rounded-2xl bg-paper/70 px-1.5 py-2.5 text-center';
function Today({ save, route, onRoute }) {
  const d = dayStats(save);
  return (
    <Card className="p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 font-serif text-lg font-black">今日成果</h2>
        <span className="text-[13px] text-line-soft">省下 {co2Of(d.m).toFixed(2)} kg 碳排</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[['步數', d.steps, `${(d.m / 1000).toFixed(1)} 公里`], ['派獅仔收集', d.send, d.lion ? `新獅仔 ${d.lion} 隻` : '叼回來的東西'], ['撿菸蒂', d.butts, '根']].map(([t, v, s]) => (
          <div key={t} className={cell}>
            <span className="block text-[13px] font-bold">{t}</span>
            <b className="block text-xl leading-tight font-black text-forest tabular-nums">{num(v)}</b>
            <small className="text-[12px] text-line-soft">{s}</small>
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-[1fr_2fr] gap-2">
        <div className={`${cell} flex flex-col justify-center`}>
          <span className="block text-[13px] font-bold">今日解謎</span>
          <b className="block text-xl leading-tight font-black text-forest tabular-nums">{num(d.puz)}</b>
          <small className="text-[12px] text-line-soft">題</small>
        </div>
        {route.length > 1 ? (
          <button type="button" onClick={onRoute} className="min-w-0 rounded-2xl border-0 bg-paper/70 px-2 py-2.5">
            <span className="flex items-center justify-center gap-0.5 text-[13px] font-bold">今日走的路線<IconChevron size={14} /></span>
            <RouteLine pts={route} />
          </button>
        ) : (
          <div className={`${cell} flex flex-col justify-center`}>
            <span className="block text-[13px] font-bold">今日走的路線</span>
            <small className="mt-1 text-[13px] text-line-soft">走一小段路，路線就會畫在這裡</small>
          </div>
        )}
      </div>
    </Card>
  );
}

function Tasks({ save, route, onRoute }) {
  const dd = save.daily?.d === today() ? save.daily : { done: {} };
  const missions = todayMissions(), run = runSummary();
  return (
    <>
      <Today save={save} route={route} onRoute={onRoute} />
      <Card className="p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="m-0 font-serif text-lg font-black">今日任務</h2>
            <p className="m-0 mt-0.5 text-[13px] text-line-soft">每天換一組，完成一項 +100 分</p>
          </div>
          <Btn tone="coral" size="sm" onClick={() => toTab('map')}>去地圖解</Btn>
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
      <section className="flex flex-col gap-2.5">
        <h2 className="m-0 px-1 font-serif text-lg font-black">地標任務</h2>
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
    </>
  );
}

/* ---------- 活動 ---------- */
function Activity({ a, here }) {
  const now = Date.now(), m = METRICS[a.metric], pct = Math.min(100, (a.n / a.target) * 100), goal = a.n >= a.target, mine = Math.floor(myScore(a));
  const md = (ms) => { const d = new Date(ms); return `${d.getMonth() + 1}/${d.getDate()}`; }, days = Math.ceil((a.toMs - now) / 864e5);
  const state = goal ? '達標了' : now < a.fromMs ? `${md(a.fromMs)} 開始` : now > a.toMs ? '已結束' : days <= 1 ? '最後一天' : `剩 ${days} 天`;
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex gap-1.5"><Tag tone={a.area === 'all' ? 'forest' : 'sky'}>{a.areaName}</Tag>{here && <Tag tone="cream">你在這裡</Tag>}</span>
        <Tag tone={goal ? 'mustard' : 'cream'}>{state}</Tag>
      </div>
      <h3 className="m-0 mt-2 font-serif text-lg leading-snug font-black">{a.title}</h3>
      {a.desc && <p className="m-0 mt-1 text-sm whitespace-pre-line">{a.desc}</p>}
      <div className="mt-3 flex items-baseline justify-between gap-2 text-sm"><span><b className="text-lg text-forest tabular-nums">{num(a.n)}</b> / {num(a.target)} {m.unit}</span><span className="text-line-soft tabular-nums">{pct < 1 && a.n ? '不到 1' : Math.floor(pct)}%</span></div>
      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-line/10" role="progressbar" aria-valuenow={Math.floor(pct)} aria-valuemin="0" aria-valuemax="100" aria-label={`${a.title}的進度`}><div className={`h-full rounded-full ${goal ? 'bg-forest' : 'bg-mustard'}`} style={{ width: `${pct}%` }} /></div>
      <p className="m-0 mt-2.5 flex justify-between gap-2 text-[13px] text-line-soft"><span>你累積了 {num(mine)} {m.unit}</span><span>{num(a.people)} 人參加・到 {md(a.toMs)}</span></p>
    </Card>
  );
}
function Activities({ list, county }) {
  const near = county && list.filter((a) => a.area === county), all = list.filter((a) => a.area === 'all'), rest = list.filter((a) => a.area !== 'all' && a.area !== county);
  const group = (title, l, here, empty) => (l.length > 0 || empty) && (
    <section className="flex flex-col gap-2.5"><h2 className="m-0 px-1 font-serif text-lg font-black">{title}</h2>
      {l.length ? l.map((a) => <Activity key={a.id} a={a} here={here} />) : <Card className="p-4 text-sm">{empty}</Card>}</section>
  );
  return (
    <>
      {!account() && <Card className="p-4 text-sm">登入之後，你走的路才會加進大家的進度。<a href="login.html" className="ml-1 font-bold text-forest">去登入</a></Card>}
      {group('全台灣一起', all, false, '現在沒有全台灣的活動，有新的會通知你。')}
      {county ? group(`${areaName(county)}限定`, near, true, `${areaName(county)}現在沒有地區活動。`) : group('你所在的地區', [], false, '到地圖開啟定位，就知道你在哪個縣市。')}
      {group('其他地區', rest, false)}
    </>
  );
}

/* ---------- 通知 ---------- */
const N_ICON = { walk: IconMap, sum: IconMission, act: IconActivity, goal: IconActivity, rank: IconFriends, pair: IconFriends, friend: IconFriends };
function when(t) {
  const m = (Date.now() - t) / 6e4, d = new Date(t);
  return m < 1 ? '剛剛' : m < 60 ? `${Math.floor(m)} 分鐘前` : m < 1440 ? `${Math.floor(m / 60)} 小時前` : `${d.getMonth() + 1}/${d.getDate()}`;
}
function Notices({ list, fresh, onGo }) {
  if (!list.length) return <Card className="p-6 text-center text-base">還沒有通知。<br /><span className="text-sm text-line-soft">新活動、每日總結、好友超越你都會出現在這裡。</span></Card>;
  return (
    <>
      {list.map((x) => {
        const Icon = N_ICON[x.k] || IconBell;
        return (
          <button key={x.id} type="button" onClick={() => onGo(x.go)} className="block w-full border-0 bg-transparent p-0 text-left transition-transform active:scale-[.98]">
            <Card css className="flex items-start gap-3 p-3.5">
              <span className={`relative grid size-11 shrink-0 place-items-center rounded-full ${x.k === 'goal' || x.k === 'rank' ? 'bg-mustard' : 'bg-sky text-forest'}`}><Icon size={22} />{fresh.has(x.id) && <i className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-cream bg-[#C0492F]" aria-label="新的" />}</span>
              <span className="min-w-0 flex-1"><b className="block text-base leading-snug">{x.title}</b><span className="block text-sm leading-snug">{x.text}</span><small className="text-[13px] text-line-soft">{when(x.t)}</small></span>
            </Card>
          </button>
        );
      })}
      <p className="m-0 text-center text-[13px] text-line-soft">不想收到哪一種，可以到<a href="settings.html" className="font-bold text-forest">設定</a>關掉。</p>
    </>
  );
}

/* ---------- 整頁 ---------- */
export default function Missions() {
  const [ver, setVer] = useState(0), refresh = useCallback(() => setVer((v) => v + 1), []);
  const [tab, setTab] = useState('task'), [map, setMap] = useState(false), [fresh, setFresh] = useState(() => new Set());
  const save = useMemo(readGame, [ver]), route = useMemo(readRoute, [ver]), acts = useMemo(activities, [ver]), notes = useMemo(notices, [ver]), badge = useMemo(unreadCount, [ver]);
  const county = useMemo(() => { try { return localStorage.getItem('mitu-county') || ''; } catch (e) { return ''; } }, [ver]);

  // 主頁在背景先載好這一頁，每次切過來、或同步完，再重讀一次
  useEffect(() => {
    const onMsg = (e) => { if (e.origin === location.origin && ['mitu-tab-show', 'mitu-social'].includes(e.data?.type)) refresh(); };
    addEventListener('message', onMsg);
    if (window.self === window.top) sync().then(refresh).catch(() => {}); // 單獨打開這一頁時自己同步
    return () => removeEventListener('message', onMsg);
  }, [refresh]);
  // 看到通知分頁才算讀過；這次新的紅點留到離開分頁
  const seen = tab === 'note' && badge > 0;
  useEffect(() => {
    if (!seen || window.frameElement?.style.visibility === 'hidden') return;
    setFresh((s) => new Set([...s, ...notes.filter((x) => !x.read).map((x) => x.id)]));
    readAll(); refresh();
  }, [seen, notes, refresh]);
  const pick = (t) => { if (tab === 'note') setFresh(new Set()); setTab(t); };
  const go = (to) => { if (to === 'feed') { try { sessionStorage.setItem('mitu-friends-tab', 'feed'); } catch (e) {} } if (to === 'act') pick('act'); else if (to === 'today') pick('task'); else toTab(to === 'feed' ? 'friends' : to); };

  const tabs = [{ value: 'task', label: '任務' }, { value: 'act', label: '活動' },
    { value: 'note', 'aria-label': badge ? `通知，${badge} 則新的` : '通知', label: <span className="flex items-center gap-1.5">通知{badge > 0 && <i className="grid h-5 min-w-5 place-items-center rounded-full bg-[#C0492F] px-1 text-[12px] leading-none font-black text-white not-italic">{badge > 9 ? '9+' : badge}</i>}</span> }];
  return (
    <>
      <div data-glass-backdrop="" inert={map} className="paper-dots fixed inset-0 overflow-x-hidden overflow-y-auto bg-sage text-line pb-[calc(env(safe-area-inset-bottom)+124px)]">
        <header className="mx-auto max-w-[520px] px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-1">
          <h1 className="m-0 font-serif text-2xl font-black text-line">任務與活動</h1>
        </header>
        <main className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-2">
          <GlassTabs aria-label="任務與活動分頁" value={tab} onValueChange={pick} options={tabs} size="lg"
            className="!grid w-full grid-cols-3 !bg-white/55 [&_[role=radio]]:!px-1 [&_[role=radio]]:!text-base [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral" highlightClassName="bg-white shadow-[0_2px_10px_rgba(35,48,42,.1)]" />
          {tab === 'task' ? <Tasks save={save} route={route} onRoute={() => setMap(true)} /> : tab === 'act' ? <Activities list={acts} county={county} /> : <Notices list={notes} fresh={fresh} onGo={go} />}
        </main>
        <TabBar active="mission" />
      </div>
      <Panel title="今日走的路線" open={map} onClose={() => setMap(false)}>
        {route.length > 1 && <BookMap quest={{ id: 'today', route, stops: [] }} live={{ trail: route, me: route[route.length - 1], fit: 'trail' }} interactive className="h-[58vh] rounded-[22px]" />}
        <p className="m-0 text-center text-sm text-line-soft">今天走了 {num(dayStats(save).steps)} 步。路線只存在這支手機，明天會重新開始。</p>
      </Panel>
    </>
  );
}
