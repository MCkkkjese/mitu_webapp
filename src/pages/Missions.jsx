/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  任務與活動頁（底部導覽「活動」分頁），上面四顆切換：
    地標任務：全台灣地標任務的總覽，由近到遠；選一條去玩，或在地圖上看位置
    今日：今日成果（步數、碳排、派獅仔、撿垃圾、解謎、地標任務）→ 今日任務（每項都能「去地圖解」）。今天走的路線在個人頁
    活動：官方在後台設計的活動，全部玩家一起累積；顯示全台灣的，和你所在縣市的
    通知：每日提醒與總結、新活動、好友超越你、好友的好消息（規則在 js/notices.js）
  今日成果讀 js/week.js 的每天紀錄；活動和通知由 js/social.js 同步
*/
import { leave } from '../data/leave';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { GlassTabs } from '../components/liquid-glass';
import TabBar from '../ui/TabBar';
import QuestList from '../ui/QuestList';
import { QUESTS } from '../data/quest';
import { Card, Btn, Tag } from '../ui/book';
import { IconMission, IconMap, IconFriends, IconActivity, IconBell, IconSteps, IconLeaf, IconPawPrint, IconTrash, IconMetro, IconBus, IconBike, IconPuzzle, IconLandmark, MISSION_ICON, QuestMark } from '../ui/icons';
import { dayStats, co2Of, rideCo2 } from '../../js/week.js';
import { todayMissions, progressOf, setNow, MISSION_POINTS } from '../../js/daily.js';
import { SAMPLE_NOTICES } from '../data/samples';
import { pushState, enablePush, disablePush } from '../../js/push.js';
import { toast } from '../ui/Toast';
import { AiCard, AiChip, AiReport, ThinkText } from '../ui/AiReport';
import { dayReport } from '../../js/ai-day.js';
import { readRoute } from '../../js/week.js';
import { activities, myScore, METRICS, notices, unreadCount, readAll, sync, account, areaName } from '../../js/social.js';

function readGame() {
  try { return JSON.parse(localStorage.getItem('mitu-game') || 'null') || {}; } catch (e) { return {}; }
}
const num = (v) => Math.floor(v).toLocaleString('en-US');
const toTab = (tab) => { if (window.self !== window.top) window.parent.postMessage({ type: 'mitu-switch-tab', tab }, location.origin); else location.href = tab === 'map' ? 'index.html' : `index.html#tab=${tab}`; };

/* ---------- 任務 ---------- */
const placesOf = () => fetch('data/game/heritage.json').then((r) => r.json()).then((x) => x.items).catch(() => []);
function Today({ save }) {
  const d = dayStats(save), [ai, setAi] = useState(false);
  const cells = [
    [IconSteps, '步數', num(d.steps), `${(d.m / 1000).toFixed(1)} 公里`], [IconLeaf, '省下碳排', d.kg.toFixed(2), '公斤'], [IconPawPrint, '派獅仔收集', num(d.send), d.lion ? `新獅仔 ${d.lion} 隻` : '個'],
    [IconTrash, '撿垃圾', num(d.trash), `菸蒂 ${num(d.butts)}・瓶 ${num(d.bottles)}`], [IconPuzzle, '今日解謎', num(d.puz), '題'], [IconLandmark, '地標任務', num(d.quest), '個完成'],
  ];
  return (
    <AiCard on={ai} className="p-4" make={async () => { const route = readRoute(); return dayReport(save, route, route.length > 1 ? await placesOf() : []); }}>{({ report, thinking }) => (<>
      <div className="flex min-h-11 items-center justify-between gap-2"><h2 className="m-0 font-serif text-lg font-black">今日成果</h2><AiChip aria-expanded={ai} onClick={() => setAi(!ai)}>{thinking ? <ThinkText /> : ai ? '收起來' : 'AI 幫我整理'}</AiChip></div>
      {report && <AiReport title="謎途 AI：你今天走的路" r={report} />}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {cells.map(([Icon, t, v, u]) => (
          <div key={t} className="flex flex-col items-center rounded-2xl bg-paper/70 px-1 py-3 text-center">
            <span className="grid size-10 place-items-center rounded-full bg-sky text-forest"><Icon size={23} /></span>
            <span className="mt-1.5 text-[13px] font-bold">{t}</span>
            <b className="text-xl leading-tight font-black text-forest tabular-nums">{v}</b>
            <small className="text-[13px] text-line-soft">{u}</small>
          </div>
        ))}
      </div>
      {/* 省下的碳從哪裡來 */}
      <ul className="m-0 mt-2 list-none rounded-2xl bg-paper/70 px-3.5 py-2 text-[14px]" aria-label="省下的碳從哪裡來">
        {[[IconSteps, '走路', d.m, co2Of(d.m)], [IconBike, '單車', d.bike, rideCo2('bike', d.bike)], [IconMetro, '捷運', d.mrt, rideCo2('mrt', d.mrt)], [IconBus, '公車', d.bus, rideCo2('bus', d.bus)]].map(([Icon, t, m, kg]) => (
          <li key={t} className={`flex min-h-9 items-center gap-2.5 ${m ? '' : 'opacity-55'}`}><span className="text-forest"><Icon size={20} /></span><b className="w-10">{t}</b><span className="flex-1 text-line-soft tabular-nums">{(m / 1000).toFixed(1)} 公里</span><b className="text-forest tabular-nums">省 {Math.round(kg * 1000)} 公克</b></li>
        ))}
      </ul>
    </>)}</AiCard>
  );
}
function solve(id) { // 去地圖解：地圖上方會出現這個任務的提示（src/ui/MissionBanner.jsx）
  setNow(id);
  if (window.self !== window.top) window.parent.postMessage({ type: 'mitu-do-mission' }, location.origin); else leave('index.html');
}
function Tasks({ save }) {
  return (
    <>
      <Today save={save} />
      <Card className="p-4">
        <h2 className="m-0 font-serif text-lg font-black">今日任務</h2>
        <ul className="m-0 mt-3 flex list-none flex-col gap-2.5 p-0">
          {todayMissions().map((m) => {
            const p = progressOf(m, save.daily), Icon = MISSION_ICON[m.icon];
            return (
              <li key={m.id} className={`flex items-center gap-3 rounded-2xl py-3 pr-2.5 pl-3 ${p.done ? 'bg-lavender' : 'bg-paper/70'}`}>
                <span className={`grid size-11 shrink-0 place-items-center rounded-full ${p.done ? 'bg-forest text-cream' : 'bg-mustard/30 text-line'}`}><Icon size={24} /></span>
                <div className="min-w-0 flex-1">
                  <b className="block text-base leading-tight">{m.name}</b>
                  <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-[13px]"><b className="text-[#8A5A12]">+{MISSION_POINTS} 分</b><span className="text-line-soft tabular-nums">{p.done ? '已拿到' : p.text}</span></span>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line/10"><div className={`h-full rounded-full ${p.done ? 'bg-forest' : 'bg-mustard'}`} style={{ width: `${p.done ? 100 : p.pct}%` }} /></div>
                </div>
                {p.done ? <span className="shrink-0 px-2 text-sm font-bold text-forest">完成</span> : <Btn tone="coral" size="sm" className="shrink-0" aria-label={`去地圖解：${m.name}`} onClick={() => solve(m.id)}>去地圖解</Btn>}
              </li>
            );
          })}
        </ul>
      </Card>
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
        <span className="flex gap-1.5"><Tag tone={a.area === 'all' ? 'forest' : 'sky'}>{a.areaName}</Tag>{here && <Tag tone="cream">你在這裡</Tag>}{a.id.startsWith('sample-') && <Tag tone="cream">範例</Tag>}</span>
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
  const near = county && list.filter((a) => a.area === county), all = list.filter((a) => a.area === 'all');
  const group = (title, l, here, empty) => (l.length > 0 || empty) && (
    <section className="flex flex-col gap-2.5"><h2 className="m-0 px-1 font-serif text-lg font-black">{title}</h2>
      {l.length ? l.map((a) => <Activity key={a.id} a={a} here={here} />) : <Card className="p-4 text-sm">{empty}</Card>}</section>
  );
  return (
    <>
      {!account() && <Card className="p-4 text-sm">登入之後，你走的路才會加進大家的進度。<a href="login.html" className="ml-1 font-bold text-forest">去登入</a></Card>}
      {group('全台灣一起', all, false, '現在沒有全台灣的活動，有新的會通知你。')}
      {county ? group(`${areaName(county)}限定`, near, true, `${areaName(county)}現在沒有地區活動。`) : group('你所在的地區', [], false, '到地圖開啟定位，就知道你在哪個縣市。')}
    </>
  );
}

/* ---------- 地標任務總覽 ---------- */
function Quests() {
  const go = leave, n = QUESTS.filter((q) => q.ready).length;
  const see = (q) => { if (window.self !== window.top) window.parent.postMessage({ type: 'mitu-show-quest', id: q.id }, location.origin); else leave('index.html'); };
  return (
    <>
      <Card className="flex items-center gap-3.5 p-4"><QuestMark size={64} />
        <span className="min-w-0 flex-1"><b className="block font-serif text-lg leading-tight font-black">全台灣 {n} 條地標任務</b><span className="block text-sm leading-snug text-line-soft">地圖上看到這個標誌，走到起點就能開始</span></span></Card>
      <QuestList onPick={(q) => go(`quest.html?id=${q.id}`)} onMap={see} />
    </>
  );
}

/* ---------- 通知 ---------- */
const N_ICON = { walk: IconMap, sum: IconMission, act: IconActivity, goal: IconActivity, rank: IconFriends, pair: IconFriends, friend: IconFriends };
function when(t) {
  const m = (Date.now() - t) / 6e4, d = new Date(t);
  return m < 1 ? '剛剛' : m < 60 ? `${Math.floor(m)} 分鐘前` : m < 1440 ? `${Math.floor(m / 60)} 小時前` : `${d.getMonth() + 1}/${d.getDate()}`;
}
function Notice({ x, isNew, sample, onGo }) {
  const Icon = N_ICON[x.k] || IconBell;
  return (
    <button type="button" onClick={() => onGo(x.go)} className="block w-full border-0 bg-transparent p-0 text-left transition-transform active:scale-[.98]">
      <Card css className="flex items-start gap-3 p-3.5">
        <span className={`relative grid size-11 shrink-0 place-items-center rounded-full ${x.k === 'goal' || x.k === 'rank' ? 'bg-mustard' : 'bg-sky text-forest'}`}><Icon size={22} />{isNew && <i className="absolute -top-0.5 -right-0.5 size-3 rounded-full border-2 border-cream bg-[#C0492F]" aria-label="新的" />}</span>
        <span className="min-w-0 flex-1"><b className="block text-base leading-snug">{x.title}</b><span className="block text-sm leading-snug">{x.text}</span><small className="text-[13px] text-line-soft">{sample ? '範例' : when(x.t)}</small></span>
      </Card>
    </button>
  );
}
function PushCard() { // App 關著也能收到的手機通知
  const [st, setSt] = useState(pushState), [busy, setBusy] = useState(false);
  if (st === 'none') return null;
  const run = async (fn, ok) => { setBusy(true); try { const s = await fn(); setSt(s); if (s === ok) toast(ok === 'on' ? '手機通知開好了' : '手機通知關掉了'); } catch (e) { console.warn(e); toast('沒有設定成功，請檢查網路再試'); } setBusy(false); };
  const text = { on: 'App 關著也會通知你', off: 'App 關著的時候，也能收到提醒', login: '登入之後才能開啟', install: '請先用 Safari 的「分享」把謎途加到主畫面，再從主畫面打開', denied: '通知被關掉了，請到手機設定裡允許謎途通知' }[st];
  return (
    <Card className="flex items-center gap-3 p-4"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-forest text-cream"><IconBell size={23} /></span>
      <span className="min-w-0 flex-1"><b className="block text-base">手機通知{st === 'on' ? '：已開啟' : ''}</b><span className="block text-sm leading-snug text-line-soft">{text}</span></span>
      {st === 'off' && <Btn size="sm" disabled={busy} onClick={() => run(enablePush, 'on')}>{busy ? '設定中…' : '開啟'}</Btn>}
      {st === 'on' && <Btn tone="cream" size="sm" disabled={busy} onClick={() => run(disablePush, 'off')}>關閉</Btn>}
      {st === 'login' && <Btn size="sm" onClick={() => { (window.top || window).location.href = 'login.html'; }}>登入</Btn>}
    </Card>
  );
}
function Notices({ list, fresh, onGo }) {
  return (
    <>
      <PushCard />
      {list.map((x) => <Notice key={x.id} x={x} isNew={fresh.has(x.id)} onGo={onGo} />)}
      {list.length < 5 && ( // 真的通知還不多時，先看看會收到什麼
        <>
          <h2 className="m-0 px-1 pt-1 font-serif text-lg font-black">你會收到這些通知</h2>
          {SAMPLE_NOTICES.map((x) => <Notice key={x.id} x={x} sample onGo={onGo} />)}
        </>
      )}
      <p className="m-0 text-center text-[13px] text-line-soft">不想收到哪一種，可以到<a href="settings.html" className="font-bold text-forest">設定</a>關掉。</p>
    </>
  );
}

/* ---------- 整頁 ---------- */
export default function Missions() {
  const [ver, setVer] = useState(0), refresh = useCallback(() => setVer((v) => v + 1), []);
  const [tab, setTab] = useState('task'), [fresh, setFresh] = useState(() => new Set());
  const save = useMemo(readGame, [ver]), acts = useMemo(activities, [ver]), notes = useMemo(notices, [ver]), badge = useMemo(unreadCount, [ver]);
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

  const tabs = [{ value: 'task', label: '今日' }, { value: 'quest', label: '地標任務' }, { value: 'act', label: '活動' },
    { value: 'note', 'aria-label': badge ? `通知，${badge} 則新的` : '通知', label: <span className="flex items-center gap-1.5">通知{badge > 0 && <i className="grid h-5 min-w-5 place-items-center rounded-full bg-[#C0492F] px-1 text-[12px] leading-none font-black text-white not-italic">{badge > 9 ? '9+' : badge}</i>}</span> }];
  return (
    <>
      <div data-glass-backdrop="" className="paper-dots fixed inset-0 overflow-x-hidden overflow-y-auto bg-sage text-line pb-[calc(env(safe-area-inset-bottom)+124px)]">
        <header className="mx-auto max-w-[520px] px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-1">
          <h1 className="m-0 font-serif text-2xl font-black text-line">任務與活動</h1>
        </header>
        <main className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-2">
          <GlassTabs aria-label="任務與活動分頁" value={tab} onValueChange={pick} options={tabs} size="lg"
            className="!grid w-full grid-cols-[1fr_1.35fr_1fr_1fr] !bg-white/55 [&_[role=radio]]:!px-1 [&_[role=radio]]:!text-base [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral" highlightClassName="bg-white shadow-[0_2px_10px_rgba(35,48,42,.1)]" />
          {tab === 'task' ? <Tasks save={save} /> : tab === 'quest' ? <Quests /> : tab === 'act' ? <Activities list={acts} county={county} /> : <Notices list={notes} fresh={fresh} onGo={go} />}
        </main>
        <TabBar active="mission" />
      </div>
    </>
  );
}
