/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  個人頁（底部導覽「個人」分頁），上面三顆切換：
    個人：自己和獅仔走在今天的路線圖上（js/route-map.js 拍的地圖）＋名字 → 等級、數量 → 成就
    歷史戰績：讀 mitu-game-history，分平常／組隊／地標任務三類，點開看每天（每條任務），再點開看每一場
    收藏：紀念章冊、獅仔稀有度、老物件
  右上角「修改基本資料」：暱稱（好友看得到）、名字（只存在手機）、改造型、登入的帳號
*/
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GlassTabs } from '../components/liquid-glass';
import TabBar from '../ui/TabBar';
import { Card, Btn, RoundBtn, Tag } from '../ui/book';
import { Panel } from '../ui/friend-parts';
import { toast } from '../ui/Toast';
import { AiCard, AiChip, AiReport, ThinkText } from '../ui/AiReport';
import { meReport } from '../../js/ai-day.js';
import { IconSettings, IconPawPrint, IconPuzzle, IconStampMark, IconSteps, IconLeaf, IconMap, IconChevron, IconFriends, IconLandmark } from '../ui/icons';
import { achievements, read, write } from '../data/friends';
import { readRoute, dayStats, allCo2 } from '../../js/week.js';
import { RARITIES, rarityOf } from '../../js/lion-rarity.js';
import { routeShot } from '../../js/route-map.js';

const size = (o) => Object.keys(o || {}).length, num = (v) => Math.round(v || 0).toLocaleString('en-US');
const km = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.round(m)} 公尺`);
const field = 'h-12 w-full min-w-0 rounded-2xl border border-line/15 bg-white/85 px-3 text-base text-line';
const lib = (f) => import(/* @vite-ignore */ new URL(f, new URL('.', location.href)).href); // 3D 相關的程式和地圖共用同一份
const hidden = () => { try { return window.frameElement?.style.visibility === 'hidden'; } catch (e) { return false; } };
function load() {
  const game = read('mitu-game', {}) || {}, prof = read('mitu-profile', {}) || {}, lv = read('mitu-level', {}) || {};
  return { game, prof, lv: Math.max(1, Math.min(50, Number(lv.lv) || 1)), xp: Math.max(0, Number(lv.xp) || 0), history: read('mitu-game-history', []) || [], auth: read('mitu-auth-user', null) };
}

/* ---------- 上方大圖：人站在今天的路線圖前面，面對使用者，獅仔在旁邊玩 ---------- */
const S = 320, FOOT = 0.62; // 小人畫布的大小、腳的位置
function Hero({ me, shown, onEdit }) {
  const box = useRef(null), walker = useRef(null), cv = useRef(null), stage = useRef(null);
  const [shot, setShot] = useState(null), [wait, setWait] = useState(true);
  const route = useMemo(readRoute, [me]), d = dayStats(me.game), key = `${route[0] || ''}|${Math.floor(route.length / 12)}`;
  useEffect(() => {
    if (!shown) return undefined;
    let on = true;
    const r = box.current.getBoundingClientRect(), last = read('mitu-trail', []).at?.(-1);
    routeShot({ pts: route, at: route[0] || (last ? [last[0], last[1]] : null), w: Math.round(r.width), h: Math.round(r.height) }).then((s) => on && setShot(s)).catch(() => {}).finally(() => on && setWait(false));
    return () => { on = false; };
  }, [shown, key]);
  const look = JSON.stringify(me.prof.look || {}), lions = JSON.stringify(me.game.buddyList || []);
  useEffect(() => {
    if (!shown) return undefined;
    let on = true;
    lib('js/avatar3d.js').then((m) => {
      if (!on) return;
      const L = { ...m.DEFAULT_LOOK, ...JSON.parse(look) }, party = JSON.parse(lions).slice(-5);
      if (!stage.current) { stage.current = m.createAvatarStage(cv.current, { look: L, companions: party, roam: true }); stage.current.setPitch(80); stage.current.setHeading(180); } else { stage.current.setLook(L); stage.current.setCompanions(party); }
    }).catch(() => {});
    return () => { on = false; };
  }, [shown, look, lions]);
  useEffect(() => { // 切走時停下來
    const f = () => stage.current?.setPaused(document.hidden || hidden());
    f(); document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  });
  // 站在畫面中間，正面對著使用者（以前沿著路線來回走，常常只看得到背影）
  useEffect(() => {
    const r = box.current.getBoundingClientRect();
    walker.current.style.transform = `translate3d(${r.width / 2 - S / 2}px, ${r.height * 0.84 - S * FOOT}px, 0)`;
  }, []);
  const wave = () => stage.current?.triggerAction();
  const rank = window.mituRank ? window.mituRank(me.lv) : `Lv.${me.lv}`;
  return (
    <Card css className="overflow-hidden p-0">
      <div ref={box} className="relative h-[340px] overflow-hidden bg-sky">
        <button type="button" aria-label="跟我打招呼" onClick={wave} className="absolute inset-x-[25%] top-[22%] bottom-0 z-[1] border-0 bg-transparent" />
        {shot && <img src={shot.url} alt={route.length > 1 ? '今天走的路線地圖' : '附近的地圖'} className="absolute inset-0 size-full object-cover" />}
        <div ref={walker} aria-hidden="true" className="pointer-events-none absolute top-0 left-0 will-change-transform" style={{ width: S, height: S, transform: `translate3d(24px, 12px, 0)` }}><canvas ref={cv} width={S} height={S} style={{ width: S, height: S }} /></div>
        <button type="button" onClick={onEdit} className="absolute top-3 right-3 min-h-11 rounded-full border-0 bg-forest px-4 text-sm font-bold text-cream shadow-[0_4px_12px_rgba(35,48,42,.25)]">修改基本資料</button>
        <span className="absolute bottom-1.5 left-2 rounded-full bg-cream/85 px-2 text-[11px] text-line">© OpenStreetMap</span>
        {wait && !shot && <span className="absolute inset-x-0 top-5 text-center text-sm text-line-soft">正在畫地圖…</span>}
      </div>
      <div className="flex items-center justify-between gap-3 p-4">
        <div className="min-w-0"><b className="block truncate font-serif text-2xl leading-tight font-black">{me.prof.name || '偵探'}</b><span className="text-sm text-line-soft">{rank}</span></div>
        <div className="shrink-0 text-right">{route.length > 1 || d.steps ? <><b className="block text-lg leading-tight text-forest tabular-nums">{num(d.steps)} 步</b><span className="text-[13px] text-line-soft">今天走了 {km(d.m)}，省 {d.kg.toFixed(2)} 公斤碳排</span></> : <span className="block max-w-[150px] text-[13px] text-line-soft">今天還沒出門，走一走路線就會畫上去</span>}</div>
      </div>
    </Card>
  );
}

/* ---------- 個人 ---------- */
function Mine({ me, shown, onEdit }) {
  const g = me.game, need = window.MITU_LEVELS?.xpToNext(me.lv) || 100, { done, next } = achievements(g), [busy, setBusy] = useState(false), [ai, setAi] = useState(false);
  const cells = [[IconPawPrint, '獅仔', `${(g.buddyList || []).length}`, `共 ${__LION_TOTAL__} 款`], [IconPuzzle, '解謎', num(g.puzzles), '題'], [IconStampMark, '紀念章', num(size(g.stamps)), '個'],
    [IconSteps, '累積步行', ((g.meters || 0) / 1000).toFixed(1), '公里'], [IconLeaf, '累積減碳', allCo2(g).toFixed(2), '公斤'], [IconMap, '點亮縣市', num(size(g.litCounties)), '／22']];
  const shareCard = async () => {
    setBusy(true);
    try {
      const [{ shareOrDownloadCard }, { DEFAULT_LOOK }] = await Promise.all([lib('js/share-card.js'), lib('js/avatar3d.js')]);
      const r = await shareOrDownloadCard({ name: me.prof.name || '偵探', look: { ...DEFAULT_LOOK, ...(me.prof.look || {}) }, co2Kg: allCo2(g), trash: (g.buttsTotal || 0) + (g.bottlesTotal || 0), counties: size(g.litCounties), buddies: (g.buddyList || []).length, maxBuddies: __LION_TOTAL__, meters: g.meters || 0, stamps: size(g.stamps) });
      if (r?.method === 'download') toast('圖卡已經下載好了');
    } catch (e) { toast('圖卡沒有做成功，再試一次'); }
    setBusy(false);
  };
  return (
    <>
      <Hero me={me} shown={shown} onEdit={onEdit} />
      <AiCard on={ai} className="p-3.5" make={() => meReport(g, next)}>{({ report, thinking }) => (<>
        <div className="grid grid-cols-2 gap-2.5">
          <AiChip aria-expanded={ai} onClick={() => setAi(!ai)} className="w-full">{thinking ? <ThinkText /> : ai ? '收起分析' : 'AI 分析今天'}</AiChip>
          <AiChip onClick={() => { (window.top || window).location.href = 'avatar.html?from=profile&ai=1'; }} className="w-full">AI 照片捏臉</AiChip>
        </div>
        {report ? <AiReport title="謎途 AI：你今天的探險" r={report} /> : <p className="m-0 mt-2 text-center text-[14px] leading-snug text-line-soft">拍一張臉，AI 照你的眼睛、臉型和髮型做出 3D 小人</p>}
      </>)}</AiCard>
      <Card className="p-4">
        <div className="flex items-baseline justify-between gap-2"><h2 className="m-0 font-serif text-lg font-black">等級 {me.lv}</h2><span className="text-[13px] text-line-soft tabular-nums">{me.lv >= 50 ? '滿級了' : `再 ${num(Math.max(0, need - me.xp))} 經驗升級`}</span></div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-line/10"><div className="h-full rounded-full bg-mustard" style={{ width: `${me.lv >= 50 ? 100 : Math.min(100, (me.xp / need) * 100)}%` }} /></div>
        <div className="mt-3 grid grid-cols-3 gap-2">{cells.map(([Icon, t, v, u]) => (
          <div key={t} className="flex flex-col items-center rounded-2xl bg-paper/70 px-1 py-3 text-center"><span className="grid size-10 place-items-center rounded-full bg-sky text-forest"><Icon size={23} /></span><span className="mt-1.5 text-[13px] font-bold">{t}</span><b className="text-xl leading-tight font-black text-forest tabular-nums">{v}</b><small className="text-[13px] text-line-soft">{u}</small></div>
        ))}</div>
      </Card>
      <Card className="p-4">
        <h2 className="m-0 font-serif text-lg font-black">成就</h2>
        {done.length ? <div className="mt-2.5 flex flex-wrap gap-2">{done.map((a) => <Tag key={a.id} tone="mustard" className="!px-3 !py-1.5 !text-sm">{a.name}</Tag>)}</div> : <p className="m-0 mt-2 text-sm text-line-soft">走 1 公里，就會拿到第一個成就。</p>}
        {next.slice(0, 3).map((a) => <div key={a.id} className="mt-3"><div className="flex justify-between text-sm"><span>下一個：{a.name}</span><span className="text-line-soft tabular-nums">{Math.floor(a.v * 10) / 10} / {a.to}</span></div><div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line/10"><div className="h-full rounded-full bg-forest" style={{ width: `${(a.v / a.to) * 100}%` }} /></div></div>)}
      </Card>
      <Btn className="w-full" disabled={busy} onClick={shareCard}>{busy ? '製作中…' : '分享我的減碳圖卡'}</Btn>
    </>
  );
}

/* ---------- 歷史戰績 ---------- */
const dayName = (t) => {
  const d = new Date(t), n = new Date(), day = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  return day === 0 ? '今天' : day === 1 ? '昨天' : `${d.getMonth() + 1}/${d.getDate()}`;
};
const clock = (t) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
const mins = (r) => Math.max(1, Math.round(((r.end || r.t) - r.t) / 60000));
const span = (m) => (m < 60 ? `${m} 分鐘` : `${Math.floor(m / 60)} 小時${m % 60 ? ` ${m % 60} 分` : ''}`);
const total = (l) => l.reduce((a, r) => ({ score: a.score + (r.score || 0), min: a.min + mins(r), m: a.m + (r.m || 0), bk: a.bk + (r.bk || 0), st: a.st + (r.st || 0), pc: a.pc + (r.pc || 0), pz: a.pz + (r.pz || 0) }), { score: 0, min: 0, m: 0, bk: 0, st: 0, pc: 0, pz: 0 });
const keep = (s) => [...s.replace(/ /g, '\u00A0')].join('\u2060'); // 一項不要斷成兩行
const facts = (r) => [r.m >= 1 && `走了 ${km(r.m)}`, r.bk >= 1 && `騎車 ${km(r.bk)}`, r.st > 0 && `蓋章 ${r.st}`, r.pc > 0 && `碎片 ${r.pc}`, r.pz > 0 && `解謎 ${r.pz}`].filter(Boolean).map(keep); // 0 的不列
// 三類：平常探索、組隊探索（game.js 記的 party 人數）、地標任務（標題是「地標任務・路線名」）
const KINDS = [{ id: 'explore', name: '平常探索', Icon: IconSteps, tone: 'bg-sage' }, { id: 'team', name: '組隊探索', Icon: IconFriends, tone: 'bg-sky' }, { id: 'quest', name: '地標任務', Icon: IconLandmark, tone: 'bg-mustard/30' }];
const kindOf = (r) => (r.mode === 'quest' ? 'quest' : r.party > 1 ? 'team' : 'explore');
const group = (list, by) => { const m = new Map(); for (const r of list) { const k = by(r); m.has(k) ? m.get(k).push(r) : m.set(k, [r]); } return [...m]; };
const Score = ({ n, big }) => <span className="shrink-0 text-right whitespace-nowrap text-forest"><b className={`${big ? 'text-xl' : 'text-base'} tabular-nums`}>{num(n)}</b><small className="ml-1 text-[13px] text-line-soft">分</small></span>;
const Arrow = ({ open }) => <IconChevron size={18} className={`shrink-0 text-line-soft transition-transform duration-200 motion-reduce:transition-none ${open ? '-rotate-90' : 'rotate-90'}`} />;
const ROW = 'flex min-h-12 w-full items-center gap-2.5 border-0 bg-transparent p-0 py-2 text-left text-line';

// 同一天（或同一條任務）合成一列；玩超過一場才需要再點開
function Bunch({ name, list, quest }) {
  const [open, setOpen] = useState(false), t = total(list), one = list.length === 1, r = list[0];
  const text = <span className="min-w-0 flex-1"><b className="block truncate text-[15px]">{name}{one && !quest ? ` ${clock(r.t)}` : ''}</b><span className="block text-[13px] text-line-soft">{[one ? (quest ? `${dayName(r.t)} ${clock(r.t)}` : '') : `${list.length} 場`, span(t.min), ...facts(t)].filter(Boolean).join('・')}</span></span>;
  if (one) return <li className={ROW}>{text}<Score n={t.score} /><i className="w-[18px] shrink-0" /></li>;
  return (
    <li>
      <button type="button" className={ROW} aria-expanded={open} onClick={() => setOpen(!open)}>{text}<Score n={t.score} /><Arrow open={open} /></button>
      {open && <ul className="m-0 mb-2 list-none rounded-2xl bg-line/5 px-3 py-1">{list.map((x) => <li key={x.t} className="flex items-center gap-2.5 py-1.5 text-sm"><span className="min-w-0 flex-1">{quest ? `${dayName(x.t)} ` : ''}{clock(x.t)}<span className="text-[13px] text-line-soft">・{[span(mins(x)), ...facts(x)].join('・')}</span></span><Score n={x.score} /></li>)}</ul>}
    </li>
  );
}
function Kind({ kind: { id, name, Icon, tone }, list, first }) {
  const [open, setOpen] = useState(first), t = total(list), quest = id === 'quest';
  const rows = group(list, quest ? (r) => String(r.title || '').replace(/^地標任務・/, '') || '地標任務' : (r) => dayName(r.t));
  return (
    <Card css className="px-4 py-1.5">
      <h2 className="m-0"><button type="button" className={`${ROW} min-h-16 gap-3`} aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className={`grid size-11 shrink-0 place-items-center rounded-full ${tone}`}><Icon size={22} /></span>
        <span className="min-w-0 flex-1"><b className="block text-base">{name}</b><span className="block text-[13px] font-normal text-line-soft">{list.length} 場・最近 {dayName(list[0].t)}</span></span>
        <Score n={t.score} big /><Arrow open={open} />
      </button></h2>
      {open && <div className="mb-2 border-0 border-t border-solid border-line/10 pt-1"><p className="m-0 py-1.5 text-sm">{['一共玩了 ' + span(t.min), ...facts(t)].join('・')}</p><ul className="m-0 list-none divide-y divide-line/10 p-0">{rows.map(([k, l]) => <Bunch key={k} name={k} list={l} quest={quest} />)}</ul></div>}
    </Card>
  );
}
function History({ list }) {
  if (!list.length) return <Card className="p-6 text-center text-base">還沒有戰績。<br /><span className="text-sm text-line-soft">按「開始」玩一場，結束後會記在這裡。</span></Card>;
  const all = [...list].sort((a, b) => b.t - a.t), kinds = KINDS.map((k) => ({ k, l: all.filter((r) => kindOf(r) === k.id) })).filter((x) => x.l.length);
  return <>{kinds.map(({ k, l }) => <Kind key={k.id} kind={k} list={l} first={kinds.length === 1} />)}{list.length >= 60 && <p className="m-0 text-center text-[13px] text-line-soft">只保留最近 60 場</p>}</>;
}

/* ---------- 收藏 ---------- */
const KIND_COLOR = { heritage: '#7A5437', culture: '#3E6B4F', landmark: '#C08A2E', oldshop: '#2C4F3A' };
function Collection({ g }) {
  const [icon, setIcon] = useState(null), lions = g.buddyList || [], items = Object.entries(g.items || {}).filter(([, n]) => n > 0);
  useEffect(() => { let on = true; lib('js/game-icons.js').then((m) => on && setIcon(() => m.stampIcon)).catch(() => {}); return () => { on = false; }; }, []);
  const stamps = Object.values(g.stamps || {}).sort((a, b) => String(b.d).localeCompare(String(a.d)));
  return (
    <>
      <Card className="p-4">
        <div className="flex items-baseline justify-between"><h2 className="m-0 font-serif text-lg font-black">紀念章冊</h2><span className="text-[13px] text-line-soft">{stamps.length} 個</span></div>
        {stamps.length ? <div className="mt-3 grid grid-cols-4 gap-x-1.5 gap-y-2.5">{stamps.slice(0, 40).map((s, i) => <figure key={i} className="m-0 text-center">{icon && <img src={icon(s.n, KIND_COLOR[s.k] || '#3E6B4F', s.d || undefined)} alt="" className="mx-auto block aspect-square w-full max-w-[68px]" />}<figcaption className="line-clamp-2 text-[12px] leading-tight">{s.n}</figcaption></figure>)}</div>
          : <p className="m-0 mt-2 text-sm text-line-soft">還沒蓋過章。走到古蹟、老店旁邊，點開它拍一張照就能收集。</p>}
        {stamps.length > 40 && <p className="m-0 mt-2 text-center text-[13px] text-line-soft">還有 {stamps.length - 40} 個</p>}
      </Card>
      <Card className="p-4">
        <div className="flex items-baseline justify-between"><h2 className="m-0 font-serif text-lg font-black">獅仔</h2><span className="text-[13px] text-line-soft">{lions.length} / {__LION_TOTAL__}</span></div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">{RARITIES.map((r) => <div key={r.id} className={`rounded-2xl py-3 ${r.id === 'very' ? 'bg-mustard/30' : r.id === 'rare' ? 'bg-sky' : 'bg-paper/70'}`}><b className="block text-xl leading-tight font-black tabular-nums">{lions.filter((id) => rarityOf(id) === r.id).length}</b><span className="text-[13px]">{r.name}</span></div>)}</div>
      </Card>
      <Card className="p-4">
        <h2 className="m-0 font-serif text-lg font-black">老物件</h2>
        {items.length ? <div className="mt-2.5 flex flex-wrap gap-2">{items.map(([n, c]) => <Tag key={n} tone="cream" className="!px-3 !py-1.5 !text-sm">{n} ×{c}</Tag>)}</div> : <p className="m-0 mt-2 text-sm text-line-soft">走在路上會看到彈珠汽水瓶、老火車票，靠近就能撿起來。</p>}
      </Card>
    </>
  );
}

/* ---------- 修改基本資料 ---------- */
function Edit({ me, onSaved }) {
  const [name, setName] = useState(me.prof.name || ''), [real, setReal] = useState(me.prof.realName || ''), a = me.auth, n = name.trim();
  const acct = !a ? '還沒登入' : a.role === 'merchant' ? (a.merchantStatus === 'approved' ? '合作商家' : a.merchantStatus === 'rejected' ? '商家需補件' : '商家審查中') : '玩家';
  const save = () => { if (write('mitu-profile', { ...read('mitu-profile', {}), name: n, realName: real.trim() })) onSaved(); else toast('手機空間不夠，沒有存成功'); };
  return (
    <>
      <Card className="flex flex-col gap-4 p-4">
        <label className="flex flex-col gap-1.5 text-base font-bold">暱稱<input className={`${field} font-normal`} value={name} maxLength={12} autoComplete="nickname" onChange={(e) => setName(e.target.value)} /><small className="text-[13px] font-normal text-line-soft">好友和隊友看得到</small></label>
        <label className="flex flex-col gap-1.5 text-base font-bold">名字<input className={`${field} font-normal`} value={real} maxLength={20} autoComplete="name" placeholder="可以不填" onChange={(e) => setReal(e.target.value)} /><small className="text-[13px] font-normal text-line-soft">不會給好友看到</small></label>
        <Btn disabled={!n || (n === (me.prof.name || '') && real.trim() === (me.prof.realName || ''))} onClick={save}>儲存</Btn>
      </Card>
      <Card css className="flex items-center gap-3 p-4"><span className="flex-1"><b className="block text-base">我的造型</b><span className="text-sm text-line-soft">臉型、髮型、衣服、配件</span></span><Btn css size="md" onClick={() => { (window.top || window).location.href = 'avatar.html?from=profile'; }}>改造型</Btn></Card>
      <Card css className="flex items-center gap-3 p-4"><span className="min-w-0 flex-1"><b className="block text-base">帳號</b><span className="block truncate text-sm text-line-soft">{acct}{a?.email ? `・${a.email}` : ''}</span></span><Btn css tone="cream" size="md" onClick={() => { (window.top || window).location.href = a ? (a.role === 'merchant' ? 'login.html' : 'settings.html') : 'login.html'; }}>{a ? '管理' : '登入'}</Btn></Card>
    </>
  );
}

/* ---------- 整頁 ---------- */
const TABS = [{ value: 'me', label: '個人' }, { value: 'history', label: '歷史戰績' }, { value: 'box', label: '收藏' }];
export default function Me() {
  const [ver, setVer] = useState(0), refresh = useCallback(() => setVer((v) => v + 1), []);
  const [tab, setTab] = useState('me'), [edit, setEdit] = useState(false), [shown, setShown] = useState(() => !hidden()), cloud = useRef(false);
  const me = useMemo(load, [ver]);
  useEffect(() => { // 主頁在背景先載好這一頁，真的切過來才畫地圖、連雲端
    const on = (e) => { if (e.origin === location.origin && e.data?.type === 'mitu-tab-show') { setShown(true); refresh(); } };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [refresh]);
  useEffect(() => { // 登入的人：拉最新的等級和數值（含後台調整）
    if (!shown || cloud.current || !me.auth?.uid) return;
    cloud.current = true;
    import('../../js/firebase-app.js').then((fb) => fb.readyUser().then((u) => u && fb.ensureUserDoc(u))).then((d) => d && refresh()).catch(() => {});
  }, [shown, me, refresh]);
  return (
    <>
      <div data-glass-backdrop="" inert={edit} className="paper-dots fixed inset-0 overflow-x-hidden overflow-y-auto bg-sage pb-[calc(env(safe-area-inset-bottom)+124px)] text-line">
        <header className="mx-auto flex max-w-[520px] items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-1">
          <h1 className="m-0 font-serif text-2xl font-black">個人</h1>
          <RoundBtn label="設定" onClick={() => { (window.top || window).location.href = 'settings.html'; }}><IconSettings size={22} /></RoundBtn>
        </header>
        <main className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-2">
          <GlassTabs aria-label="個人頁分頁" value={tab} onValueChange={setTab} options={TABS} size="lg"
            className="!grid w-full grid-cols-3 !bg-white/55 [&_[role=radio]]:!px-1 [&_[role=radio]]:!text-base [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral" highlightClassName="bg-white shadow-[0_2px_10px_rgba(35,48,42,.1)]" />
          {tab === 'me' ? <Mine me={me} shown={shown} onEdit={() => setEdit(true)} /> : tab === 'history' ? <History list={me.history} /> : <Collection g={me.game} />}
        </main>
        <TabBar active="me" />
      </div>
      <Panel title="修改基本資料" open={edit} onClose={() => setEdit(false)}><Edit key={ver} me={me} onSaved={() => { refresh(); setEdit(false); toast('存好了'); }} /></Panel>
    </>
  );
}
