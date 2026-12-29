/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  好友頁（底部導覽「好友」分頁）：上面兩顆切換
    好友：本週低碳排行（步數、公里、省下的碳排）→ 左右滑的好友資訊卡 →「顯示所有好友」
    好友動態：完成任務、遇到獅仔、蓋章時系統自動貼；成就可以自己分享
  子頁：所有好友、好友資料、邀請一起出發、分享成就、QR Code 加好友
  資料在 src/data/friends.js，換算在 js/week.js，卡片裡的 3D 合照在 js/friend-scene.js
*/
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GlassTabs } from '../components/liquid-glass';
import TabBar from '../ui/TabBar';
import { Card, Btn, RoundBtn, Tag } from '../ui/book';
import { toast } from '../ui/Toast';
import { IconChevron, IconMission, IconMap } from '../ui/icons';
import { Head, Scene, Panel, useLions } from '../ui/friend-parts';
import AddFriend from '../ui/AddFriend';
import { stepsOf, co2Of, CAR_KG_PER_KM, STEPS_PER_KM } from '../../js/week.js';
import { sync, syncAgain, account, removeFriend } from '../../js/social.js';
import { dropAdded, loadFriends, loadMe, loadPosts, postText, ago, achievements, sharedIds, share, parseFriendCode, read, write, LIKES_KEY } from '../data/friends';

const steps = (m) => stepsOf(m).toLocaleString();
const km = (m) => (m / 1000).toFixed(1);
const kg = (m) => co2Of(m).toFixed(2);
const rankName = (lv) => (window.mituRank ? window.mituRank(lv) : `Lv.${lv}`);
const Line = ({ children, size = 22 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
const IconQr = () => <Line><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 18h2" /></Line>;
const IconTrophy = () => <Line><path d="M7 4h10v5a5 5 0 0 1-10 0ZM7 6H4c0 3 1 4.5 3 5M17 6h3c0 3-1 4.5-3 5M12 14v4M8 20h8" /></Line>;
const IconStamp = () => <Line><path d="M9 14c1-3-1-4-1-6a4 4 0 0 1 8 0c0 2-2 3-1 6M5 14h14v4H5ZM6 21h12" /></Line>;
const IconPaw = () => <Line><circle cx="6" cy="11" r="1.6" /><circle cx="10" cy="6.5" r="1.8" /><circle cx="14.5" cy="6.5" r="1.8" /><circle cx="18" cy="11" r="1.6" /><path d="M12 11.500c-3 0-5 3-5 5.3 0 2.4 2.8 2 5 2s5 .4 5-2c0-2.3-2-5.3-5-5.300Z" /></Line>;
const POST_ICON = { quest: IconMission, daily: IconMission, lion: IconPaw, county: IconMap, stamp: IconStamp, share: IconTrophy };

/* ---------- 本週低碳排行 ---------- */
function Nums({ m }) {
  return (
    <div className="grid grid-cols-3 gap-2 text-center">
      {[[steps(m), '步數'], [km(m), '公里'], [kg(m), '減碳（kg）']].map(([v, t]) => (
        <div key={t} className="rounded-2xl bg-paper/70 px-1 py-2.5">
          <b className="block text-lg leading-tight font-black text-forest tabular-nums">{v}</b>
          <span className="text-[12px] text-line-soft">{t}</span>
        </div>
      ))}
    </div>
  );
}
function Ranking({ me, friends, onPick }) {
  const [all, setAll] = useState(false);
  const rows = [me, ...friends.filter((f) => f.weekM != null)].sort((a, b) => b.weekM - a.weekM).map((f, i) => ({ ...f, no: i + 1 }));
  const mine = rows.find((r) => r.me);
  const top = all ? rows : rows.slice(0, 3);
  const list = top.includes(mine) ? top : [...top, mine]; // 沒進前三名也看得到自己
  return (
    <Card className="p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="m-0 font-serif text-lg font-black">本週低碳排行</h2>
        <span className="text-xs text-line-soft">週一重新開始</span>
      </div>
      <p className="m-0 mt-2 mb-1.5 text-sm font-bold">你這週走了<span className="ml-2 font-normal text-line-soft">今天 {steps(me.todayM)} 步</span></p>
      <Nums m={me.weekM} />
      <ol className="m-0 mt-3 list-none space-y-1 p-0">
        {list.map((f) => (
          <li key={f.id}>
            <button type="button" disabled={f.me} onClick={() => onPick(f)}
              className={`flex w-full items-center gap-2.5 rounded-2xl border-0 px-2 py-2 text-left disabled:cursor-default ${f.me ? 'bg-lavender' : 'bg-transparent'}`}>
              <span className={`grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-black ${['bg-mustard', 'bg-[#C4BDAE]', 'bg-[#CC9466]'][f.no - 1] || 'bg-sage-deep'}`}>{f.no}</span>
              <Head look={f.look} size={38} />
              <span className="min-w-0 flex-1"><b className="block truncate text-base leading-tight">{f.name}</b><small className="text-[13px] text-line-soft tabular-nums">{steps(f.weekM)} 步・{km(f.weekM)} 公里</small></span>
              <span className="shrink-0 text-right leading-tight"><b className="block text-base text-forest tabular-nums">{kg(f.weekM)} kg</b><small className="text-[12px] text-line-soft">省下碳排</small></span>
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-2 flex items-start justify-between gap-3">
        <details className="min-w-0 flex-1 text-[13px] text-line-soft">
          <summary className="cursor-pointer py-1.5 font-bold">怎麼算的？</summary>
          <p className="m-0 pb-1 leading-relaxed">用手機定位量你走了多遠，{STEPS_PER_KM.toLocaleString()} 步算 1 公里。同一段路開車，每公里約排 {CAR_KG_PER_KM} 公斤二氧化碳，走路就省下來了。排行只比走路，搭捷運、公車省下的看「活動」頁。</p>
        </details>
        {rows.length > 3 && <button type="button" className="shrink-0 border-0 bg-transparent py-1.5 text-[13px] font-bold text-forest" onClick={() => setAll(!all)}>{all ? '收起來' : `看全部 ${rows.length} 名`}</button>}
      </div>
    </Card>
  );
}

/* ---------- 好友資訊卡 ---------- */
// css 玻璃：卡片會一直左右滑，WebGL 玻璃每一格都要重拍背景，手機會卡
function FriendCard({ f, onClick, className = '' }) {
  return (
    <button type="button" onClick={onClick} aria-label={`${f.name}，${rankName(f.lv)}`} className={`block border-0 bg-transparent p-0 text-left transition-transform active:scale-[.97] ${className}`}>
      <Card css className="p-1.5"><Scene friend={f} /></Card>
      <b className="mt-2 block truncate px-1.5 text-base leading-tight">{f.name}</b>
      <small className="block truncate px-1.5 text-[13px] text-line-soft">{rankName(f.lv)}</small>
    </button>
  );
}
function Carousel({ friends, onPick }) {
  const row = useRef(null);
  const [more, setMore] = useState(false);
  const check = useCallback(() => { const r = row.current; if (r) setMore(r.scrollLeft + r.clientWidth < r.scrollWidth - 24); }, []);
  useEffect(() => {
    row.current.scrollLeft = 0; // 剛加的好友排最前面，要看得到
    check();
    const ro = new ResizeObserver(check);
    ro.observe(row.current);
    return () => ro.disconnect();
  }, [friends.length, check]);
  const next = () => { const r = row.current; r.scrollBy({ left: Math.max(166, Math.floor(r.clientWidth / 166) * 166 - 166), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  return (
    <div className="relative -mx-4">
      <div ref={row} onScroll={check} className="flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {friends.map((f) => <FriendCard key={f.id} f={f} onClick={() => onPick(f)} className="w-[154px] shrink-0 snap-start" />)}
      </div>
      {more && <div className="absolute top-[74px] right-2"><RoundBtn label="看後面的好友" onClick={next}><IconChevron size={22} /></RoundBtn></div>}
    </div>
  );
}

/* ---------- 好友動態 ---------- */
function Feed({ posts, people, onShare }) {
  const [likes, setLikes] = useState(() => read(LIKES_KEY, {}) || {});
  const like = (id) => { const next = { ...likes }; if (next[id]) delete next[id]; else next[id] = 1; setLikes(next); write(LIKES_KEY, next); };
  return (
    <>
      <Btn className="w-full" onClick={onShare}><IconTrophy />分享我的成就</Btn>
      {posts.map((p) => {
        const f = people[p.who], Icon = POST_ICON[p.k] || IconMission, on = !!likes[p.id], n = p.likes + (on ? 1 : 0);
        if (!f) return null;
        return (
          <Card key={p.id} css className="p-4">
            <div className="flex items-start gap-3">
              <Head look={f.look} size={44} />
              <div className="min-w-0 flex-1">
                <p className="m-0 text-base leading-snug"><b>{f.name}</b> {postText(p)}</p>
                <small className="text-[13px] text-line-soft">{ago(p.t)}・{p.k === 'share' ? '分享成就' : '系統自動'}</small>
              </div>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky text-forest"><Icon size={22} /></span>
            </div>
            {f.demo && (
              <button type="button" aria-pressed={on} aria-label={`按讚，${n} 個讚`} onClick={() => like(p.id)}
                className={`-mb-2 ml-[48px] inline-flex min-h-11 items-center gap-1.5 border-0 bg-transparent px-2 text-sm font-bold ${on ? 'text-[#B5643C]' : 'text-line-soft'}`}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.600A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>{n}
              </button>
            )}
          </Card>
        );
      })}
    </>
  );
}
function ShareSheet({ me, onShared }) {
  const { done, next } = achievements(me.save), had = sharedIds();
  return (
    <>
      <p className="m-0 text-sm text-line-soft">{account() ? '挑一個成就貼到動態，好友都看得到。' : '挑一個成就貼到動態。登入之後，好友才看得到。'}</p>
      {done.length ? done.map((a) => (
        <Card key={a.id} css className="flex items-center gap-3 p-3.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mustard"><IconTrophy /></span>
          <b className="flex-1 text-base">{a.name}</b>
          <Btn size="sm" disabled={had.has(a.id)} onClick={() => { if (share(a)) onShared(a); else toast('手機空間不夠，沒有存成功'); }}>{had.has(a.id) ? '分享過了' : '分享'}</Btn>
        </Card>
      )) : <Card css className="p-5 text-center text-base">還沒有成就。去地圖走 1 公里，就會拿到第一個！</Card>}
      {next.length > 0 && <h3 className="m-0 px-1 pt-2 -mb-1 text-base font-bold">接下來的目標</h3>}
      {next.map((a) => (
        <div key={a.id} className="px-1">
          <div className="flex justify-between text-sm"><span>{a.name}</span><span className="text-line-soft tabular-nums">{Math.floor(a.v * 10) / 10} / {a.to}</span></div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line/10"><div className="h-full rounded-full bg-mustard" style={{ width: `${(a.v / a.to) * 100}%` }} /></div>
        </div>
      ))}
    </>
  );
}

/* ---------- 子頁 ---------- */
const search = 'h-12 w-full min-w-0 rounded-2xl border border-line/15 bg-white/80 px-4 text-base text-line';
function AllFriends({ friends, onPick, onAdd }) {
  const [q, setQ] = useState('');
  const list = friends.filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <input className={search} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜尋名字" aria-label="搜尋好友名字" />
      {list.length ? <div className="grid grid-cols-2 gap-x-3 gap-y-5 min-[460px]:grid-cols-3">{list.map((f) => <FriendCard key={f.id} f={f} onClick={() => onPick(f)} className="w-full" />)}</div>
        : <p className="m-0 py-6 text-center text-base text-line-soft">找不到「{q.trim()}」</p>}
      <Btn tone="cream" className="w-full" onClick={onAdd}><IconQr />加好友</Btn>
    </>
  );
}
const WAIT = { old: '這是舊條碼加的好友。請對方登入並更新，再掃一次新條碼，就看得到步數和動態。', login: '登入之後，就看得到彼此的步數和動態。', net: '正在連線，有網路時會自動完成。', bad: '連不上這位好友，請對方打開新的條碼再掃一次。' };
function Remove({ f, onRemoved }) { // 按兩次才解除
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false);
  const go = async () => {
    if (!sure) { setSure(true); return; }
    setBusy(true);
    try { if (f.cloud) await removeFriend(f.id); else dropAdded(f.id); onRemoved(); } catch (e) { toast('沒有解除成功，請檢查網路'); setBusy(false); setSure(false); }
  };
  return (
    <div className="flex flex-col items-center gap-1 pt-2 text-center">
      {sure && <p className="m-0 text-sm">解除後，你們就看不到彼此的步數和動態。</p>}
      <div className="flex gap-2">{sure && <Btn tone="cream" size="md" disabled={busy} onClick={() => setSure(false)}>取消</Btn>}
        <button type="button" disabled={busy} onClick={go} className="min-h-11 border-0 bg-transparent px-4 text-sm font-bold text-[#A33A22]">{busy ? '解除中…' : sure ? `確定解除${f.name}` : '解除好友'}</button></div>
    </div>
  );
}
function Detail({ f, lib, onInvite, onRemoved }) {
  const lions = lib ? lib.topLions(f.lions, f.pets).map(lib.lionInfo) : [];
  return (
    <>
      <Card css className="flex items-center gap-4 p-2">
        <Scene friend={f} className="w-[46%] shrink-0" />
        <div className="min-w-0"><b className="block truncate font-serif text-xl font-black">{f.name}</b><span className="block text-sm">{rankName(f.lv)}</span>
          <span className="block text-sm text-line-soft">{f.days == null ? '剛加的好友' : f.days < 1 ? '今天成為好友' : `好友 ${f.days} 天`}</span></div>
      </Card>
      <Btn className="w-full" onClick={onInvite}>邀請一起出發</Btn>
      <Card className="p-4">
        <h3 className="m-0 mb-2.5 text-base font-bold">本週低碳</h3>
        {f.weekM == null ? <p className="m-0 text-sm text-line-soft">{WAIT[f.waiting]}</p> : <Nums m={f.weekM} />}
      </Card>
      <Card className="p-4">
        <h3 className="m-0 text-base font-bold">最稀有的獅仔</h3>
        {lions.length ? <ul className="m-0 mt-2 list-none space-y-2 p-0">{lions.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-2 text-base"><span className="min-w-0 truncate">{l.name}</span><Tag tone={l.rarity === 'very' ? 'mustard' : l.rarity === 'rare' ? 'sky' : 'cream'} className="shrink-0">{l.label}</Tag></li>
        ))}</ul> : <p className="m-0 mt-2 text-sm text-line-soft">{lib ? '還沒有獅仔' : '讀取中…'}</p>}
      </Card>
      {f.cities.length > 0 && (
        <Card className="p-4">
          <h3 className="m-0 text-base font-bold">我們一起去過 {f.cities.length} 個城市</h3>
          <img src="icons/taiwan-cities.svg" alt="" loading="lazy" className="mx-auto my-3 block w-[220px]" />
          <div className="flex flex-wrap justify-center gap-2">{f.cities.map((c) => <Tag key={c} tone="forest">{c}</Tag>)}</div>
        </Card>
      )}
      {!f.demo && <Remove f={f} onRemoved={onRemoved} />}
    </>
  );
}
const ROUTES = [{ id: 'pitang', name: '埤塘暗號', meta: '中原大學周邊・4 關・1.6 公里・約 21 分鐘' }, { id: 'walk', name: '組隊探索', meta: '邊走邊找獅仔，兩人以上才遇得到最稀有的' }];
const TIMES = ['今天下午', '週六上午 10:00', '週日下午 2:00'];
const Pick = ({ on, className = '', ...rest }) => <Btn tone={on ? 'forest' : 'cream'} aria-pressed={on} className={className} {...rest} />;
function Invite({ friends, first, onSent }) {
  const [who, setWho] = useState([first]), [route, setRoute] = useState(ROUTES[0].id), [time, setTime] = useState(TIMES[1]);
  const send = async () => {
    const text = `${time}一起玩謎途「${ROUTES.find((r) => r.id === route).name}」吧！`, url = new URL('index.html', location.href).href;
    try {
      if (navigator.share) await navigator.share({ title: 'MiTu 謎途', text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); toast('邀請文字已複製，貼給好友就好'); }
      onSent();
    } catch (e) { if (e?.name !== 'AbortError') toast('沒有傳成功，再試一次'); }
  };
  return (
    <>
      <h3 className="m-0 -mb-1 text-base font-bold">1. 選好友</h3>
      <div className="grid grid-cols-4 gap-2">{friends.map((f) => {
        const on = who.includes(f.id);
        return <button key={f.id} type="button" aria-pressed={on} onClick={() => setWho(on ? who.filter((x) => x !== f.id) : [...who, f.id])} className="flex min-w-0 flex-col items-center gap-1 border-0 bg-transparent p-1">
          <span className={`rounded-full border-[3px] ${on ? 'border-forest' : 'border-transparent opacity-60'}`}><Head look={f.look} size={54} /></span><span className="w-full truncate text-center text-sm font-bold">{f.name}</span></button>;
      })}</div>
      <h3 className="m-0 -mb-1 pt-1 text-base font-bold">2. 選玩法</h3>
      <div className="space-y-2">{ROUTES.map((r) => <Pick key={r.id} on={r.id === route} onClick={() => setRoute(r.id)} className="!h-auto w-full !justify-start py-3 text-left"><span><b className="block text-base">{r.name}</b><small className="text-[13px] font-normal opacity-80">{r.meta}</small></span></Pick>)}</div>
      <h3 className="m-0 -mb-1 pt-1 text-base font-bold">3. 選時間</h3>
      <div className="flex flex-wrap gap-2">{TIMES.map((t) => <Pick key={t} size="md" on={t === time} onClick={() => setTime(t)}>{t}</Pick>)}</div>
      <Btn className="w-full" disabled={!who.length} onClick={send}>{who.length ? `邀請 ${who.length} 位好友` : '先選好友'}</Btn>
      <p className="m-0 text-center text-sm text-line-soft">會打開手機的分享選單，用 LINE 或訊息傳給好友。</p>
    </>
  );
}

/* ---------- 整頁 ---------- */
const TABS = [{ value: 'friends', label: '好友' }, { value: 'feed', label: '好友動態' }];
const scanned = (() => { // 用手機相機掃到條碼，直接打開 friends.html?addfriend=…
  if (!new URLSearchParams(location.search).has('addfriend')) return null;
  const f = parseFriendCode(location.href);
  history.replaceState(null, '', location.pathname);
  return f || 'bad';
})();

export default function Friends() {
  const [ver, setVer] = useState(0), refresh = useCallback(() => setVer((v) => v + 1), []);
  const [tab, setTab] = useState('friends');
  const [stack, setStack] = useState(() => (scanned && scanned !== 'bad' ? [{ name: 'qr', first: scanned }] : [])); // 打開中的子頁，最後一個在最上面
  const lib = useLions();
  const me = useMemo(loadMe, [ver]), friends = useMemo(loadFriends, [ver]), posts = useMemo(() => loadPosts(me, friends), [me, friends]);
  const people = useMemo(() => Object.fromEntries([me, ...friends].map((f) => [f.id, f])), [me, friends]);

  useEffect(() => { // 主頁在背景先載好這一頁，每次切過來再重讀
    if (scanned === 'bad') setTimeout(() => toast('這不是謎途的好友條碼'), 300); // 等提示元件先掛好
    const sub = () => { try { if (sessionStorage.getItem('mitu-friends-tab') === 'feed') { sessionStorage.removeItem('mitu-friends-tab'); setTab('feed'); setStack([]); } } catch (e) {} }; // 從通知點過來
    const onShow = (e) => { if (e.origin !== location.origin) return; if (e.data?.type === 'mitu-tab-show') { sub(); refresh(); } else if (e.data?.type === 'mitu-social') refresh(); };
    if (window.self === window.top) sync().then(refresh).catch(() => {}); // 單獨打開這一頁（例如掃條碼進來）時自己同步
    const onBack = () => { if (!document.hidden) refresh(); };
    addEventListener('message', onShow); document.addEventListener('visibilitychange', onBack);
    return () => { removeEventListener('message', onShow); document.removeEventListener('visibilitychange', onBack); };
  }, [refresh]);

  const open = (name, x = {}) => setStack((s) => [...s, { name, ...x }]);
  const back = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  useEffect(() => { const k = (e) => e.key === 'Escape' && back(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [back]);
  const pick = (f) => open('detail', { id: f.id });

  const last = useRef({}); // 關閉的動畫播完之前，子頁內容要留著
  stack.forEach((p) => { last.current[p.name] = p; });
  const isOpen = (n) => stack.some((p) => p.name === n), info = (n) => last.current[n] || {};
  const who = people[info('detail').id];

  return (
    <>
      <div data-glass-backdrop="" inert={stack.length > 0} className="paper-dots fixed inset-0 overflow-x-hidden overflow-y-auto bg-sage pb-[calc(env(safe-area-inset-bottom)+124px)] text-line">
        <header className="mx-auto flex max-w-[520px] items-center justify-between px-4 pt-[calc(env(safe-area-inset-top)+16px)] pb-1">
          <h1 className="m-0 font-serif text-2xl font-black">好友</h1>
          <RoundBtn label="用 QR Code 加好友" onClick={() => open('qr')}><IconQr /></RoundBtn>
        </header>
        <main className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-2">
          <GlassTabs aria-label="好友頁分頁" value={tab} onValueChange={setTab} options={TABS} size="lg"
            className="self-start !bg-white/55 [&_[role=radio]]:!px-6 [&_[role=radio]]:!text-base [&_[role=radio]]:!text-line [&_[role=radio][aria-checked=true]]:!text-coral" highlightClassName="bg-white shadow-[0_2px_10px_rgba(35,48,42,.1)]" />
          {tab === 'friends' ? (
            <>
              <Ranking me={me} friends={friends} onPick={pick} />
              <section>
                <div className="mb-1 flex items-center justify-between">
                  <h2 className="m-0 font-serif text-lg font-black">我的好友</h2>
                  <button type="button" onClick={() => open('all')} className="-mr-1 inline-flex min-h-11 items-center gap-0.5 border-0 bg-transparent px-1 text-sm font-bold text-forest">顯示所有好友<IconChevron size={16} /></button>
                </div>
                <Carousel friends={friends} onPick={pick} />
              </section>
            </>
          ) : <Feed posts={posts} people={people} onShare={() => open('share')} />}
          {friends[0].demo && <Card css className="flex items-center gap-3 p-4"><p className="m-0 flex-1 text-sm">現在看到的是示範好友。加了真的好友，這裡就會換成他們。</p><Btn size="sm" onClick={() => open('qr')}>加好友</Btn></Card>}
        </main>
        <TabBar active="friends" />
      </div>

      <Panel title={`所有好友（${friends.length}）`} open={isOpen('all')} onClose={back}><AllFriends friends={friends} onPick={pick} onAdd={() => open('qr')} /></Panel>
      <Panel title="好友資料" open={isOpen('detail')} onClose={back}>{who && <Detail key={who.id} f={who} lib={lib} onInvite={() => open('invite', { id: who.id })} onRemoved={() => { back(); setTimeout(refresh, 320); toast(`已解除${who.name}`); }} />}</Panel>
      <Panel title="邀請一起出發" open={isOpen('invite')} onClose={back}><Invite key={info('invite').id} friends={friends} first={info('invite').id} onSent={back} /></Panel>
      <Panel title="分享我的成就" open={isOpen('share')} onClose={back}><ShareSheet me={me} onShared={(a) => { refresh(); back(); toast(`已分享「${a.name}」`); syncAgain().catch(() => {}); }} /></Panel>
      <Panel title="加好友" open={isOpen('qr')} onClose={back}><AddFriend me={me} friends={friends} first={info('qr').first || null} onAdded={(f) => { refresh(); back(); toast(`已加「${f.name}」為好友`); syncAgain().then(refresh).catch(() => {}); }} /></Panel>
    </>
  );
}
