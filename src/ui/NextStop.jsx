/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊戲中，主頁最上面的「下一站」：老照片、往哪走多遠、線索和提示、放棄這一站、退出遊戲
  卡片最上面一句話直接說「現在要做什麼」（stepOf）；右下角「任務」鈕打開 TaskPanel：主線、支線、這一步要做什麼
  平常探索和地標任務共用；資料來自 window.mituTrip（js/trip-play.js），內容變了會收到 mitu-trip 事件
  過關後的故事、最後的拼字謎題在 QuestEnd.jsx
*/
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Card, Btn } from './book';
import { QuestMark } from './icons';
import { StoryPanel, FinalPanel } from './QuestEnd';
import TeamPanel, { RoutePanel } from './TeamPanel';
import QuestResult from './QuestResult';
import RoomCode from './RoomCode';
import RolePage, { RoleHead, RoleIntro } from './RolePage';
import { ROLES, holders } from '../../js/roles.js';
import { crewNow } from '../../js/trip-play.js';

const fmt = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} 公尺` : `${(m / 1000).toFixed(1)} 公里`);
const TURN = { 北: 0, 東北: 45, 東: 90, 東南: 135, 南: 180, 西南: 225, 西: 270, 西北: 315 };
const Arrow = ({ dir, size = 18 }) => <svg viewBox="0 0 24 24" width={size} height={size} style={{ transform: `rotate(${TURN[dir] || 0}deg)` }} className="shrink-0" fill="currentColor" aria-hidden="true"><path d="M12 3 5 20l7-4 7 4Z" /></svg>;
const NoPhoto = ({ size = 40 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9.5 12 4l9 5.5M5 10v8M10 10v8M14 10v8M19 10v8M3 20.5h18" /></svg>;
const openCamera = () => dispatchEvent(new Event('mitu-open-photo'));

export function Sheet({ label, onClose, children }) { // 從下面滑上來的整塊
  const box = useRef(null);
  useEffect(() => { box.current?.focus(); const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end bg-black/40" onClick={onClose}>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()} className="mx-auto max-h-[88%] w-full max-w-[520px] touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-[28px] bg-cream px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)] text-line outline-none">{children}</div>
    </div>, document.body);
}
function Sure({ text, yes, no, onYes, onNo }) {
  return (
    <div className="mt-3 rounded-2xl bg-mustard/25 p-3.5 text-center"><p className="m-0 text-base leading-relaxed">{text}</p>
      <div className="mt-2.5 flex gap-2"><Btn css tone="cream" size="md" className="flex-1" onClick={onNo}>{no}</Btn><Btn css tone="mustard" size="md" className="flex-1" onClick={onYes}>{yes}</Btn></div></div>
  );
}
const exitText = (room) => (room > 1 ? '退出後會離開隊伍。隊友還在玩的話，輸入房間代碼可以回來。' : '退出後，這一趟的進度不會留著。拿到的分數和獅仔都還在。');

/* ---------- 現在要做什麼：走過去 → 找到它 → 拍照 ---------- */
const NEAR = 100; // 和拍照驗證的距離一樣
const STEPS = ['走過去', '找到它', '拍照過關'];
export function stepOf(v) {
  const what = v.kind === 'quest' ? v.name : v.known ? `到「${v.name}」` : '找照片裡的地方';
  if (!v.way) return { at: 0, title: '正在抓你的位置…', tip: '到空曠一點的地方會比較快' };
  if (v.way.d > NEAR) return { at: 0, title: `往${v.way.dir}走 ${fmt(v.way.d)}，${what}`, tip: v.way.d > 6000 ? '有點遠，先搭車到附近再走' : '沿著地圖上的橘色線走' };
  return { at: v.way.d > 35 ? 1 : 2, near: true, title: v.way.d > 35 ? '快到了！找到照片裡的地方' : '就是這裡，拍一張照過關', tip: v.stop.img ? '站到和照片一樣的角度再拍' : '看線索找到它，把它拍下來' };
}
const Tick = () => <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
// 三個箭頭框一個接一個：走過去 → 找到它 → 拍照過關
function StepBar({ at, pts }) {
  return (
    <ol className="m-0 flex list-none p-0" aria-label={`第 ${at + 1} 步：${STEPS[at]}`}>
      {STEPS.map((t, i) => (
        <li key={t} aria-current={i === at ? 'step' : undefined} style={{ clipPath: `polygon(0 0, calc(100% - 11px) 0, 100% 50%, calc(100% - 11px) 100%, 0 100%${i ? ', 11px 50%' : ''})` }}
          className={`flex h-8 min-w-0 items-center justify-center gap-1 text-[13.5px] font-bold whitespace-nowrap ${i ? '-ml-[7px] pr-2 pl-4' : 'rounded-l-[10px] pr-3 pl-2'} ${i === 2 ? 'flex-[1.5]' : 'flex-1'} ${i === at ? 'bg-[#D8703F] text-white' : i < at ? 'bg-[#C5D5C4] text-forest' : 'bg-[#E3DCCB] text-line-soft'}`}>{i < at && <Tick />}{t}{i === 2 && pts ? <b className="text-[12.5px]">+{pts} 分</b> : null}</li>
      ))}
    </ol>
  );
}

// 卡片下排的按鈕：圖示在上、字在下，四顆一樣大
const Act = ({ icon, label, main, onClick }) => (
  <Btn css tone={main ? 'forest' : 'cream'} size="md" onClick={onClick} className="!h-[48px] !min-w-0 !rounded-[14px] !px-0 !text-[12.5px]"><span className="flex flex-col items-center gap-0.5 leading-none"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>{label}</span></Btn>
);

/* ---------- 任務面板：主線、支線、現在這一步 ---------- */
function TaskPanel({ v, onClose, onClue }) {
  const [ask, setAsk] = useState(false), t = window.mituTrip, on = v?.state === 'on', st = on ? stepOf(v) : null, quest = v?.kind === 'quest', roles = on ? v.roles : null;
  const side = roles ? [] : v?.side || [], left = side.filter((x) => !x.done);
  return (
    <Sheet label="任務" onClose={onClose}>
      <div className="mb-3 flex items-center justify-between gap-3"><h2 className="m-0 flex min-w-0 items-center gap-2 font-serif text-[22px] font-black">{quest && <QuestMark size={34} />}<span className="truncate">{v?.title || '任務'}</span></h2><button type="button" aria-label="關閉" onClick={onClose} className="grid size-11 shrink-0 place-items-center rounded-full border-0 bg-sage text-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
      <section className="rounded-[22px] bg-[#D8703F]/14 p-4">
        <b className="text-[15px] text-[#A3441A]">現在要做的事</b>
        <p className="m-0 mt-0.5 font-serif text-[21px] leading-snug font-black">{roles ? roles.map((r) => ROLES[r].name).join('、') : on ? st.title : v?.state === 'end' ? (v.final ? '每一站都走完了，解最後一題' : '這一趟走完了，做得好！') : '等路線準備好'}</p>
        {roles && roles.map((r) => <p key={r} className="m-0 mt-1 text-[16px] leading-relaxed">{ROLES[r].job}</p>)}
        {on && !roles && <><p className="m-0 mt-1 mb-2.5 text-[15px] text-line-soft">{st.tip}</p><StepBar at={st.at} />
          <div className="mt-3 flex gap-2"><Btn css tone="cream" size="md" className="flex-1" onClick={onClue}>{quest ? '看線索' : '看提示'}</Btn>{st.near ? <Btn css size="md" className="flex-1" onClick={() => { onClose(); openCamera(); }}>拍照</Btn> : <Btn css size="md" className="flex-1" onClick={() => { t.go(); onClose(); }}>帶我去</Btn>}</div></>}
      </section>
      <h3 className="m-0 mt-5 flex items-baseline justify-between text-[18px] font-black">主線：{quest ? '找到每一個地標' : '拍下每一站'}<span className="text-[15px] text-line-soft">{(v?.list || []).filter((x) => x.st === 'done' || x.st === 'skip').length} / {v?.list?.length || 0}</span></h3>
      <ol className="m-0 mt-2 list-none p-0">
        {(v?.list || []).map((x, i, all) => (
          <li key={x.no} className="relative flex min-h-13 items-center gap-3">
            {i < all.length - 1 && <i className={`absolute top-1/2 left-[17px] h-full w-[3px] ${x.st === 'done' || x.st === 'skip' ? 'bg-forest/40' : 'bg-line/12'}`} aria-hidden="true" />}
            <span className={`relative z-[1] grid size-9 shrink-0 place-items-center rounded-full text-[16px] font-black ${x.st === 'done' ? 'bg-forest text-cream' : x.st === 'now' ? 'bg-[#D8703F] text-white' : 'bg-sage text-line-soft'}`}>{x.st === 'done' ? <Tick /> : x.no}</span>
            <span className="min-w-0 flex-1"><b className={`block truncate text-[17px] ${x.st === 'next' ? 'text-line-soft' : ''}`}>{x.name}</b></span>
            <span className={`shrink-0 text-[14px] font-bold ${x.st === 'now' ? 'text-[#A3441A]' : 'text-line-soft'}`}>{x.st === 'skip' ? '跳過 0 分' : x.st === 'done' ? `+${x.pts} 分` : `找到 +${x.pts} 分`}</span>
          </li>
        ))}
      </ol>
      <p className="m-0 mt-1 rounded-2xl bg-sage px-3.5 py-2.5 text-[15px]">{quest ? `走完 ${v?.list?.length || 4} 站、拿到 ${v?.goal || 160} 分就過關，獅仔會跟你回家` : '每拍到一站就有 100 分，還可能遇到獅仔'}</p>
      {side.length > 0 && (
        <section className="mt-5">
          <h3 className="m-0 flex items-baseline justify-between text-[18px] font-black">支線：認識沿途店家<span className="text-[15px] text-line-soft">{side.length - left.length} / {side.length}</span></h3>
          <p className="m-0 mt-0.5 text-[15px] text-line-soft">路過時順便去，拍照、答一題。全部認識送紅龜粿 2 個</p>
          {side.map((x) => <button key={x.id} type="button" onClick={() => { onClose(); window.mituSideOpen(x.id); }} className="mt-2 flex min-h-13 w-full items-center gap-3 rounded-2xl border-0 bg-[#E0982B]/16 px-3 text-left text-line"><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${x.done ? 'bg-forest text-cream' : 'bg-[#E0982B] text-[#3A2606]'}`}>{x.done ? <Tick /> : <b className="text-[15px]">店</b>}</span><span className="min-w-0 flex-1"><b className="block truncate text-base">{x.n}</b><small className="text-[13px] text-line-soft">{x.t}</small></span><span className={`shrink-0 text-[14px] font-bold ${x.done ? 'text-forest' : ''}`}>{x.done ? '認識了' : x.d != null ? fmt(x.d) : ''}</span></button>)}
        </section>
      )}
      {on && (!roles || roles.includes('nav')) && <Btn css tone="cream" size="md" className="mt-4 w-full" onClick={() => { window.mituTripOverview?.(true); onClose(); }}>在地圖上看整條路線</Btn>}
      {ask ? <Sure text={exitText(v?.room || 0)} no="繼續玩" yes="退出遊戲" onNo={() => setAsk(false)} onYes={() => window.mituExit?.()} /> : <button type="button" onClick={() => setAsk(true)} className="mt-2 min-h-11 w-full border-0 bg-transparent text-[15px] font-bold text-[#A33A22]">退出遊戲</button>}
    </Sheet>
  );
}

/* ---------- 找不到：先給提示，再決定要不要跳過 ---------- */
function LostPanel({ v, onClose }) {
  const [sure, setSure] = useState(false), t = window.mituTrip, quest = v.kind === 'quest';
  return (
    <Sheet label="找不到" onClose={onClose}>
      <h2 className="m-0 font-serif text-[22px] font-black">找不到這一站嗎？</h2>
      {v.hint ? <div className="mt-3 rounded-2xl bg-sage p-3.5"><b className="text-[15px] text-[#A3441A]">提示</b><ol className="m-0 mt-1 flex list-none flex-col gap-1.5 p-0 text-base leading-relaxed">{v.hints.map((h, i) => <li key={i}>{h}</li>)}</ol></div>
        : <Btn css className="mt-4 w-full" onClick={() => t.seeHint()}>給我提示{quest ? '（這一站少 20 分）' : ''}</Btn>}
      {sure ? <Sure text={quest ? `跳過就沒有這一站的分數，直接往下一站。${v.room > 1 ? '全隊會一起跳過。' : ''}` : `放棄後，剩下的路會變遠，還會多走一站，也不會先告訴你地名。${v.room > 1 ? '全隊的路線都會換。' : ''}`} no="再找找看" yes={quest ? '跳過這一站' : '放棄這一站'} onNo={() => setSure(false)} onYes={() => { t.skip(); onClose(); }} />
        : <Btn css tone="cream" className="mt-2.5 w-full" onClick={() => setSure(true)}>{quest ? '跳過這一站' : '放棄這一站'}</Btn>}
      <button type="button" onClick={onClose} className="mt-1 min-h-11 w-full border-0 bg-transparent text-[15px] font-bold text-line-soft">繼續找</button>
    </Sheet>
  );
}
function Detail({ v, onClose }) {
  const s = v.stop, t = window.mituTrip, quest = v.kind === 'quest';
  return (
    <Sheet label="線索" onClose={onClose}>
      <div className="mb-3 flex items-center justify-between"><b className="font-serif text-lg font-black">第 {v.no} 站的{quest ? '線索' : '介紹'}</b><button type="button" aria-label="關閉" onClick={onClose} className="grid size-11 place-items-center rounded-full border-0 bg-sage text-line"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
      {s.img ? <><img src={s.img} alt={v.known ? s.n : '下一站的照片'} className="block max-h-[34vh] w-full rounded-2xl bg-sage object-contain" /><p className="m-0 mt-1 text-right text-[13px] text-line-soft">{s.label}・{s.credit}</p></>
        : <span className="grid h-32 w-full place-items-center rounded-2xl bg-sage text-forest"><NoPhoto size={54} /></span>}
      <h2 className="m-0 mt-1 font-serif text-xl font-black">{v.name}</h2>
      {v.way && <p className="m-0 mt-1 flex items-center gap-1.5 text-base font-bold text-forest"><Arrow dir={v.way.dir} />往{v.way.dir}方走 {fmt(v.way.d)}</p>}
      {v.clues.map((c) => <div key={c.k} className="mt-2.5"><b className="text-[14px] text-[#8A5D19]">{c.label}</b><p className="m-0 text-base leading-relaxed">{c.text}</p></div>)}
      {!quest && v.known && s.d && <p className="m-0 mt-2 text-base leading-relaxed">{s.d}{s.d.length >= 260 ? '…' : ''}</p>}
      {quest && v.room > 1 && <p className="m-0 mt-2 text-[14px] text-line-soft">每個人的線索不一樣，說出來一起找。</p>}
      <div className="mt-3 rounded-2xl bg-sage p-3">
        {v.hint ? <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-base leading-relaxed">{v.hints.map((h, i) => <li key={i}>{h}</li>)}</ol>
          : <button type="button" onClick={() => t.seeHint()} className="min-h-11 w-full border-0 bg-transparent text-base font-bold text-forest">給我一點提示{quest ? '（這一站少 20 分）' : ''}</button>}
      </div>
      <Btn css className="mt-4 w-full" onClick={onClose}>知道了，去找</Btn>
    </Sheet>
  );
}

// 地圖還在準備：先用出發時記下的隊伍，馬上告訴玩家自己是誰
function early() {
  const r = crewNow(), who = r?.mode === 'quest' && r.members.filter((m) => !m.local).length > 1 ? holders(r.members) : null;
  return who?.[r.uid]?.length < 3 ? { state: 'wait', code: r.code, turn: r.who?.k || 0, roles: who[r.uid], team: r.members.map((m) => ({ ...m, roles: who[m.id] || null })) } : null;
}
export default function NextStop() {
  const [v, setV] = useState(null), [open, setOpen] = useState(false), [final, setFinal] = useState(false), [tasks, setTasks] = useState(false), [lost, setLost] = useState(false), [team, setTeam] = useState(false), [route, setRoute] = useState(false), [page, setPage] = useState(''), [far, setFar] = useState(false), [info, setInfo] = useState(false), [first] = useState(early), [drawing, setDrawing] = useState(false); // drawing：正在抽角色，過關故事等抽完再出來；far：正在看整條路線
  const box = useRef(null);
  useEffect(() => {
    let key = '';
    const on = () => { const x = window.mituTrip?.view(), n = x ? { ...x, side: (window.mituSide?.() || []).map((o) => ({ ...o, d: o.d == null ? null : Math.round(o.d / 10) * 10 })) } : null, k = JSON.stringify(n && { ...n, way: n.way && [n.way.dir, Math.round(n.way.d / 10)] }); if (k !== key) { key = k; setV(n); } };
    const show = () => setOpen(true); // 點地圖上「下一站」的號碼
    on(); addEventListener('mitu-trip', on); addEventListener('pageshow', on); addEventListener('mitu-trip-open', show);
    const onFar = (e) => setFar(!!e.detail); addEventListener('mitu-overview', onFar);
    const showTasks = () => setTasks(true); // 右下角「任務」鈕
    addEventListener('mitu-tasks-open', showTasks);
    return () => { removeEventListener('mitu-trip', on); removeEventListener('pageshow', on); removeEventListener('mitu-trip-open', show); removeEventListener('mitu-tasks-open', showTasks); removeEventListener('mitu-overview', onFar); };
  }, []);
  useEffect(() => { // 右上角的圖層按鈕要排在這張卡片下面
    const ro = new ResizeObserver(() => { const s = document.body.style, h = box.current?.offsetHeight || 0; s.setProperty('--next-h', `${h}px`); s.setProperty('--tip-h', `${box.current?.querySelector('[data-tip-area]')?.offsetHeight || h}px`); }); // --tip-h：提示蓋住按鈕以上的部分
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const t = window.mituTrip, note = (title, text, btn) => <Card css tint={0.78} className="flex items-center gap-3 p-3.5"><span className="min-w-0 flex-1"><b className="block text-base">{title}</b>{text && <span className="block text-sm text-line-soft">{text}</span>}</span>{btn}</Card>;
  const exit = <Btn css tone="cream" size="sm" onClick={() => window.mituExit?.()}>退出</Btn>;
  let body;
  if (!v) body = note('地圖準備中…', '馬上就能開始'); else if (v.state === 'wait') body = note('正在幫你找下一站…', '需要知道你的位置，請允許定位', exit);
  else if (v.state === 'host') body = note('等房主的手機排好路線…', '', exit);
  else if (v.state === 'none') body = v.kind === 'quest' ? note('這個任務已經結束了', '退出後可以重新選一條路線', exit) : note('附近沒有適合的古蹟', '走到熱鬧一點的地方再試', <Btn css size="sm" onClick={() => t.again()}>再找一次</Btn>);
  else if (v.state === 'end') body = v.final && v.roles && !v.roles.includes('memory') ? note('每一站都走完了！', '最後一題交給解謎師，大家一起想')
    : v.final ? note('每一站都走完了！', '最後一題，把碎片拼起來', <Btn css size="sm" onClick={() => setFinal(true)}>去解謎</Btn>)
    : note(v.kind === 'quest' ? `${v.title}完成！` : '這一趟走完了！', `${v.room > 1 ? '小組' : ''}拿到 ${v.score} / ${v.max} 分`, v.kind === 'quest' ? <Btn css size="sm" onClick={() => window.mituExit?.()}>完成</Btn> : <span className="flex shrink-0 gap-1.5">{exit}<Btn css size="sm" onClick={() => t.again()}>再走一趟</Btn></span>);
  else if (v.roles) body = <RoleHead v={v} far={far} onPage={setPage} onTeam={() => setTeam(true)} onTasks={() => setTasks(true)} onInfo={() => setInfo(true)} onRoute={() => setRoute(true)} />;
  else {
    const st = stepOf(v);
    body = (
      <Card css tint={0.86} className={`overflow-hidden ${st.near ? 'gm-near' : ''}`}>
        <div data-tip-area="" className="px-3 pt-2.5 pb-2.5">
          {v.goal > 0 && <div className="mb-2" role="img" aria-label={`過關要 ${v.goal} 分，現在 ${v.score} 分`}>
            <div className="flex items-baseline justify-between text-[13.5px] font-bold"><span className={v.score >= v.goal ? 'text-forest' : ''}>{v.score >= v.goal ? '已經達到過關分數，走完就過關' : `拿到 ${v.goal} 分就過關`}</span><span className="text-line-soft">現在 <b className="text-[15px] text-line tabular-nums">{v.score}</b> 分</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line/12"><i className={`block h-full rounded-full transition-[width] duration-700 ${v.score >= v.goal ? 'bg-forest' : 'bg-[#D8703F]'}`} style={{ width: `${Math.min(100, (v.score / v.goal) * 100)}%` }} /></div>
          </div>}
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => setRoute(true)} aria-label={`第 ${v.no} 站，總共 ${v.total} 站，看每一站幾分`} className="flex h-[62px] w-[50px] shrink-0 flex-col items-center justify-center rounded-xl border-0 bg-[#D8703F]/16 p-0 leading-none text-line active:scale-95"><b className="text-[22px] font-black text-[#B4481F] tabular-nums">{v.no}</b><small className="mt-0.5 text-[12px] font-bold whitespace-nowrap">共 {v.total} 站</small><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#B4481F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg></button>
            <button type="button" onClick={() => setOpen(true)} aria-label="看照片和線索" className="relative grid size-[62px] shrink-0 place-items-center overflow-hidden rounded-xl border-0 bg-sage p-0 text-forest">{v.stop.img ? <img src={v.stop.img} alt="" className="size-full object-cover" /> : <NoPhoto />}{v.stop.old && <span className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-center text-[12px] text-white">老照片</span>}</button>
            <p className="m-0 flex min-w-0 flex-1 items-start gap-1.5 font-serif text-[19px] leading-[1.3] font-black" role="status">{v.way && !st.near && <span className="mt-1 text-[#D8703F]"><Arrow dir={v.way.dir} size={19} /></span>}<span className="min-w-0">{st.title}</span></p>
          </div>
          <div className="mt-2.5"><StepBar at={st.at} pts={v.list[v.no - 1]?.pts} /></div>
        </div>
        <div className="grid grid-cols-5 gap-1.5 px-2 pb-2">
          {st.near ? <Act main icon={<><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.5" /></>} label="拍照" onClick={openCamera} /> : <Act main icon={<path d="M20.5 3.5 3.5 10.5l7 3 3 7Z" />} label="帶我去" onClick={() => t.go()} />}
          <Act icon={<><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>} label={v.kind === 'quest' ? '看線索' : '看介紹'} onClick={() => setOpen(true)} />
          <Act icon={<><circle cx="5.5" cy="18.5" r="2.5" /><circle cx="18.5" cy="5.5" r="2.5" /><path d="M8 18.5h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7" /></>} label={far ? '回來' : '整條路線'} main={far} onClick={() => window.mituTripOverview?.()} />
          <Act icon={<><circle cx="12" cy="12" r="9" /><path d="M9.2 9.3a2.9 2.9 0 1 1 4 2.7c-.8.4-1.2 1-1.2 2M12 17.3v.1" /></>} label="找不到" onClick={() => setLost(true)} />
          <button type="button" onClick={() => setTeam(true)} aria-label={`${v.room > 1 ? '小組' : '我的'}積分 ${v.score} 分，滿分 ${v.max} 分${v.room > 1 ? '，看隊友狀態' : ''}`} className="flex h-[48px] min-w-0 flex-col items-center justify-center gap-1 rounded-[14px] border-0 bg-gradient-to-b from-[#FBDD8C] to-[#EDB94C] p-0 leading-none text-[#3A2606] shadow-[0_3px_0_#B98423,0_5px_10px_rgba(35,48,42,.16)] active:translate-y-0.5 active:shadow-none"><span className="flex items-center gap-1"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M9 4h6v16H9zM2 10h6v10H2zM16 13h6v7h-6z" /></svg><b key={v.score} className="pc-bump text-[17px] font-black tabular-nums">{v.score}</b></span><span className="text-[12.5px] font-bold whitespace-nowrap">{v.room > 1 ? '看排名' : '看積分'}</span></button>
        </div>
      </Card>
    );
  }
  const roles = v?.state === 'on' ? v.roles : null;
  // 引路師：每一站自動開始導航；換站時把打開的頁面收掉
  useEffect(() => { setPage(''); }, [v?.no, roles?.join()]);
  const quizNow = !!roles?.includes('nav') && roles.includes('memory') && v.arrived && !v.quiz;
  useEffect(() => { if (quizNow) setPage('memory'); }, [quizNow]); // 引路師兼解謎師：到了自動打開題目
  useEffect(() => { if (roles?.includes('nav') && v.way && v.way.d > NEAR) t.go(); }, [roles?.join(), v?.no, !!v?.way]); // eslint-disable-line react-hooks/exhaustive-deps
  const near = v?.state === 'on' && !!v.way && v.way.d <= NEAR && (!roles || (roles.includes('observe') && !!v.quiz)), stopNo = v?.no;
  useEffect(() => { // 走到附近：震一下、響一聲，「拍照」鈕會閃，提醒可以拍了
    document.body.classList.toggle('gm-can-shoot', near);
    if (near) { navigator.vibrate?.([40, 60, 40]); window.mituKeep?.sfx('unlock'); }
    return () => document.body.classList.remove('gm-can-shoot');
  }, [near, stopNo]);
  const sides = v?.side || [];
  return (
    <div ref={box} className="min-w-0 flex-1">{body}
      {(roles || (!v && first)) && <RoleIntro key="intro" v={roles ? v : first} again={info} onClose={() => setInfo(false)} onOpen={setDrawing} />}
      {roles && (!roles.includes('nav') || page) && <RolePage v={v} only={roles.includes('nav') ? page : ''} onClose={() => setPage('')} onLost={() => setLost(true)} />}
      {v?.state === 'on' && !roles && v.room > 1 && v.code && <div className="mt-1.5 flex justify-end"><RoomCode code={v.code} /></div>}
      {v?.state === 'on' && !roles && sides.length > 0 && <button type="button" onClick={() => setTasks(true)} className="mt-1.5 flex min-h-8 items-center gap-1.5 rounded-full border-0 bg-[#E0982B] px-3 text-[13px] font-black text-[#3A2606] shadow-[0_3px_10px_rgba(35,48,42,.2)]">支線・沿途店家 {sides.filter((x) => x.done).length} / {sides.length}</button>}
      {v?.state === 'end' && v.result && !v.final && !v.story && <QuestResult key={v.result.t} v={v} onAgain={() => t.again()} />}
      {v?.story && !drawing && <StoryPanel key={v.story.name} s={v.story} onClose={() => t.closeStory()} />}
      {lost && !v?.story && v?.state === 'on' && <LostPanel v={v} onClose={() => setLost(false)} />}
      {team && !v?.story && v?.list && <TeamPanel v={v} onClose={() => setTeam(false)} onRoute={() => { setTeam(false); setRoute(true); }} />}
      {route && !v?.story && v?.list && <RoutePanel v={v} onClose={() => setRoute(false)} onMap={v.state === 'on' && (!roles || roles.includes('nav')) ? () => { setRoute(false); window.mituTripOverview?.(true); } : null} />}
      {tasks && !v?.story && <TaskPanel v={v} onClose={() => setTasks(false)} onClue={() => { setTasks(false); setOpen(true); }} />}
      {open && !roles && !v?.story && v?.state === 'on' && <Detail v={v} onClose={() => setOpen(false)} />}
      {final && v?.final && <FinalPanel f={v.final} onClose={() => setFinal(false)} onDone={(ok) => { setFinal(false); t.solve(ok); }} />}
    </div>
  );
}
