/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊玩模式（quest.html#team）：先選一個人或組隊，寫清楚各能遇到哪些獅仔；選組隊才出現房間
  - 組隊：房主一鍵開房間 → QR Code、6 碼代碼、分享；朋友加入後自己選角色，房主也能幫別人改（js/room.js）
  - 沒帶手機的人（小孩、長輩）：房主直接加，線索在房主的手機上輪流看
  - 出發後回到主頁地圖（index.html?start=team），每支手機同時出發
*/
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BookMap from '../ui/BookMap';
import { Card, Btn, Tag } from '../ui/book';
import { Header, Footer } from '../ui/quest-parts';
import { QrImage } from '../ui/QrScan';
import QuestList from '../ui/QuestList';
import { toast } from '../ui/Toast';
import { recordConsent, track as logEvent } from '../../js/cloud-content.js';
import { startParty, endParty, ODDS } from '../../js/lion-rarity.js';
import { saveTrip } from '../../js/trip.js';
import { account } from '../../js/social.js';
import { ROLES, cleanRoomCode, joinUrl, myRoom, openRoom, enterRoom, watchRoom, setMember, patchRoom, quitRoom } from '../../js/room.js';
import { QUESTS, AGES, MAX_TEAM, dealClues, teamProblem, distM, fmtM, newRun, saveRun } from '../data/quest';

const params = new URLSearchParams(location.search), JOIN = cleanRoomCode(params.get('join'));
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const field = 'h-12 min-w-0 rounded-2xl border border-line/15 bg-white/85 px-3 text-base text-line';
const MAP_BOX = 'rounded-2xl shadow-[inset_0_0_0_1px_rgba(255,255,255,.7)]';
const loginUrl = () => `login.html?next=${encodeURIComponent(location.href)}`;
const meNow = () => ({ name: String(read('mitu-profile', {})?.name || '偵探').slice(0, 8), age: 'adult', role: 'nav', ...read('mitu-team-me', {}) });

/* ---------- 一個人／組隊 ---------- */
function Way({ on, onClick, title, sub, rows }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="block w-full border-0 bg-transparent p-0 text-left transition-transform active:scale-[.98]">
      <Card css className={`h-full p-4 ${on ? '!shadow-[0_0_0_3px_var(--color-forest)]' : ''}`}>
        <b className="block font-serif text-lg font-black">{title}</b><span className="block text-sm text-line-soft">{sub}</span>
        <span className="mt-3 block text-[13px] font-bold">會遇到的獅仔</span>
        <span className="mt-1 flex flex-col gap-1.5">{rows.map(([name, text, ok]) => <span key={name} className={`rounded-xl px-2.5 py-1.5 ${ok ? 'bg-sky' : 'bg-line/5 text-line-soft'}`}><b className="block text-sm">{name}</b><span className="block text-[13px] leading-snug">{text}</span></span>)}</span>
      </Card>
    </button>
  );
}
const pct = (k, r) => `機率 ${ODDS[k][r]}%`;

/* ---------- 隊員 ---------- */
function Member({ m, edit, onChange, onRemove }) {
  const [name, setName] = useState(m.name);
  useEffect(() => setName(m.name), [m.name]);
  const save = () => { const n = name.trim().slice(0, 8); if (!n) setName(m.name); else if (n !== m.name) onChange({ ...m, name: n }); };
  return (
    <Card css className="p-3.5">
      <div className="flex items-center gap-2">
        {edit && (m.me || m.local) ? <input className={`${field} flex-1 font-bold`} value={name} maxLength={8} aria-label="稱呼" onChange={(e) => setName(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }} />
          : <b className="min-w-0 flex-1 truncate text-lg">{m.name}</b>}
        {m.host && <Tag tone="mustard" className="shrink-0">房主</Tag>}{m.me && <Tag tone="forest" className="shrink-0">你</Tag>}{m.local && <Tag tone="cream" className="shrink-0">沒帶手機</Tag>}
        {onRemove && <button type="button" aria-label={`移除${m.name}`} onClick={onRemove} className="grid size-11 shrink-0 place-items-center rounded-full border-0 bg-transparent text-line-soft"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>}
      </div>
      {edit ? (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <select className={field} value={m.role} aria-label={`${m.name}的角色`} onChange={(e) => onChange({ ...m, role: e.target.value })}>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <select className={field} value={m.age} aria-label={`${m.name}的年齡`} onChange={(e) => onChange({ ...m, age: e.target.value })}>{Object.entries(AGES).map(([k, v]) => <option key={k} value={k}>{v.label}（{v.note}）</option>)}</select>
        </div>
      ) : <p className="m-0 mt-1 text-sm">{ROLES[m.role].label}・{AGES[m.age].label}</p>}
      <p className="m-0 mt-1.5 text-[13px] text-line-soft">{ROLES[m.role].note}</p>
    </Card>
  );
}

/* ---------- 房間代碼 ---------- */
function Invite({ code }) {
  const url = joinUrl(code);
  const copy = async (text, ok) => { try { await navigator.clipboard.writeText(text); toast(ok); } catch (e) { toast('沒辦法複製，請長按代碼自己選取'); } };
  const share = async () => {
    try { if (navigator.share) await navigator.share({ title: 'MiTu 謎途', text: `一起玩謎途！代碼 ${code}`, url }); else await copy(`一起玩謎途！代碼 ${code}\n${url}`, '邀請文字複製好了，貼給朋友吧'); } catch (e) { if (e?.name !== 'AbortError') toast('沒有分享成功，再試一次'); }
  };
  return (
    <Card className="flex flex-col items-center gap-3 p-5">
      <QrImage text={url} label={`加入房間 ${code} 的 QR Code`} />
      <button type="button" onClick={() => copy(code, '代碼複製好了')} aria-label={`代碼 ${code.split('').join(' ')}，按一下複製`} className="border-0 bg-transparent p-1 text-center text-line"><span className="block text-[13px] text-line-soft">代碼（按一下複製）</span><b className="block pl-[8px] text-[34px] leading-tight font-black tracking-[8px]">{code}</b></button>
      <Btn css className="w-full" onClick={share}>分享給朋友</Btn>
    </Card>
  );
}

export default function Team({ q, setQ, startDemo }) {
  const [room, setRoom] = useState(null), [code, setCode] = useState(() => JOIN || myRoom()?.code || '');
  const [way, setWay] = useState(code ? 'team' : 'solo'), [me, setMe] = useState(meNow);
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [consent, setConsent] = useState(false), [far, setFar] = useState(''), [swap, setSwap] = useState(() => !JOIN && !params.get('id') && params.get('for') !== 'explore' && params.get('demo') !== '1' && !myRoom());
  const quest = room ? room.mode === 'quest' : params.get('for') !== 'explore', login = !account();
  const left = useRef(false);
  useEffect(() => write('mitu-team-me', { age: me.age, role: me.role }), [me.age, me.role]);

  /* 房間 */
  useEffect(() => {
    if (!code || login) return undefined;
    let stop = null, dead = false;
    (async () => {
      try {
        if (JOIN && myRoom()?.code !== JOIN) await quitRoom(); // 換到新的房間
        await enterRoom(code, me);
        const f = await watchRoom(code, (r) => { if (!dead) setRoom(r); }, () => { if (!dead && !left.current) { quitRoom(); setRoom(null); setCode(''); setErr('房間已經關閉，或你被請出了房間。'); } });
        if (dead) f(); else stop = f;
      } catch (e) { if (!dead) { quitRoom(); setCode(''); setErr(e.message || '連不上房間，請檢查網路'); } }
    })();
    return () => { dead = true; stop?.(); };
  }, [code, login]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = async () => {
    setBusy('open'); setErr('');
    try { setCode(await openRoom(quest ? 'quest' : 'explore', quest ? q.id : '', me)); } catch (e) { setErr(e.login ? e.message : '開不了房間，請檢查網路再試一次'); }
    setBusy('');
  };
  const change = async (m) => { if (m.me) setMe({ name: m.name, age: m.age, role: m.role }); try { await setMember(code, m.id, m); } catch (e) { toast('沒有改成功，請檢查網路'); } };
  const addLocal = () => { const used = room.members.map((m) => m.id), id = ['x1', 'x2', 'x3', 'x4'].find((x) => !used.includes(x)); setMember(code, id, { name: `隊員${room.members.length + 1}`, age: 'kid', role: 'observe', local: true }).catch(() => toast('沒有加成功，請檢查網路')); };
  const leave = async () => { left.current = true; await quitRoom(); if (JOIN) location.href = 'index.html'; else { setRoom(null); setCode(''); left.current = false; } };

  /* 出發 */
  const team = room ? room.members : [{ ...me, id: 'me', me: true }], minors = team.some((m) => m.age === 'kid' || m.age === 'teen');
  const theQuest = room?.quest ? QUESTS.find((x) => x.id === room.quest) || q : q;
  const depart = useCallback((list, together, demo = false) => {
    const deal = dealClues(list), full = list.map((m, i) => ({ name: m.name, age: m.age, role: m.role, clues: deal[i], away: together && !m.me && !(m.local && list.find((x) => x.me)?.host) }));
    if (demo) { startDemo(full); return; }
    if (together && list.length > 1) startParty(list); else endParty();
    saveTrip(null);
    if (quest) saveRun(newRun(theQuest, full, false));
    left.current = true;
    location.href = `index.html?start=team&mode=${quest ? 'quest' : 'explore'}${together && list.length > 1 ? '&with=party' : ''}`;
  }, [quest, theQuest, startDemo]);
  // 隊員：房主按了出發，跟著出發
  useEffect(() => { if (room?.state === 'go' && !left.current) depart(room.members, true); }, [room?.state, depart]); // eslint-disable-line react-hooks/exhaustive-deps
  const problem = way === 'team' && !room ? '先開房間，或改成一個人' : way === 'team' && team.length < 2 ? '等朋友加入，至少要兩個人' : way === 'solo' && quest === false && me.age === 'kid' ? '未滿 12 歲要和大人一起玩，請選組隊' : teamProblem(team, consent);
  const launch = async (demo = false) => {
    if (problem) { toast(problem); return; }
    if (minors && !demo) recordConsent(quest ? theQuest.id : 'explore', team);
    if (quest && !demo) logEvent('start', theQuest.id);
    if (way === 'solo') { depart(team, false, demo); return; }
    setBusy('go');
    try { await patchRoom(code, { state: 'go' }); } catch (e) { setBusy(''); toast('沒有出發成功，請檢查網路'); }
  };
  const go = () => {
    if (problem || !quest) { launch(); return; }
    if (params.get('demo') === '1' && way === 'solo') { launch(true); return; }
    if (!navigator.geolocation) { setFar('這台裝置不支援定位。'); return; }
    setBusy('gps');
    navigator.geolocation.getCurrentPosition((p) => {
      setBusy('');
      const d = Math.min(...theQuest.stops.map((s) => distM([p.coords.longitude, p.coords.latitude], s.at)));
      if (d < 3000) launch(); else setFar(`你現在離「${theQuest.name}」的起點大約 ${fmtM(d)}。`);
    }, () => { setBusy(''); setFar('現在拿不到你的位置。真的要出發，請先允許定位。'); }, { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 });
  };
  const guest = room && !room.isHost;
  const rows = useMemo(() => ({ solo: [['普通', pct('solo', 'common'), true], ['稀有', `${pct('solo', 'rare')}，只有一半的款式`, true], ['非常稀有', '遇不到', false]], team: [['普通', pct('team', 'common'), true], ['稀有', `${pct('team', 'rare')}，全部款式`, true], ['非常稀有', `${pct('team', 'very')}，只有組隊才有`, true]] }), []);

  if (swap) return ( // 還沒選路線：先挑一條
    <>
      <Header title="選地標任務" sub={<p className="m-0 mt-0.5 text-sm text-line-soft">離你近的排前面</p>} onBack={() => { if (params.get('id')) setSwap(false); else location.href = 'index.html'; }} />
      <div className="mx-auto max-w-[520px] px-4 pt-3"><QuestList onPick={(x) => { setQ(x); setSwap(false); const u = new URL(location.href); u.searchParams.set('id', x.id); history.replaceState(null, '', u); }} /></div>
    </>
  );
  return (
    <>
      <Header title={guest || JOIN ? '加入遊戲' : '遊玩模式'} sub={<p className="m-0 mt-0.5 text-sm text-line-soft">{quest ? '地標任務' : '平常探索'}</p>} onBack={() => { location.href = 'index.html'; }} />
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-3">
        {err && <Card css tone="mustard" className="p-3.5 text-base font-bold">{err}</Card>}
        {quest && !JOIN && !guest && (
          <>
            <Card className="p-3"><BookMap quest={theQuest} padding={26} className={`h-36 ${MAP_BOX}`} /><h2 className="m-0 mt-2.5 text-lg font-bold">{theQuest.name}・{theQuest.area}</h2><p className="m-0 mt-0.5 text-sm text-line-soft">{theQuest.stops.length} 站・步行 {theQuest.km} 公里，加上找線索和拍照約 1 到 2 小時</p>
              {!room && <Btn css tone="cream" size="md" className="mt-2.5 w-full" onClick={() => setSwap(true)}>換一條路線</Btn>}</Card>
          </>
        )}
        {!JOIN && !guest && (
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="一個人或組隊">
            <Way on={way === 'solo'} onClick={() => { if (room) toast('要改成一個人，請先關閉房間'); else setWay('solo'); }} title="一個人" sub="自己慢慢玩" rows={rows.solo} />
            <Way on={way === 'team'} onClick={() => setWay('team')} title="組隊" sub={`2 到 ${MAX_TEAM} 個人`} rows={rows.team} />
          </div>
        )}
        {way === 'solo' && !JOIN && (
          <Card css className="flex items-center gap-3 p-3.5"><label htmlFor="myAge" className="flex-1 text-base font-bold">你的年齡</label>
            <select id="myAge" className={field} value={me.age} onChange={(e) => setMe({ ...me, age: e.target.value })}>{Object.entries(AGES).map(([k, v]) => <option key={k} value={k}>{v.label}（{v.note}）</option>)}</select></Card>
        )}
        {way === 'team' && login && <Card className="flex flex-col gap-3 p-5 text-center"><p className="m-0 text-base">{JOIN ? `登入之後就能加入房間 ${JOIN}。` : '登入之後才能開房間，和朋友的手機連線。'}</p><Btn css onClick={() => { location.href = loginUrl(); }}>去登入</Btn></Card>}
        {way === 'team' && !login && !code && !JOIN && <Card className="flex flex-col gap-3 p-5 text-center"><p className="m-0 text-base">開一個房間，朋友掃 QR Code 或輸入代碼就能加入。</p><Btn css disabled={busy === 'open'} onClick={open}>{busy === 'open' ? '開房間中…' : '產生 QR Code 和代碼'}</Btn></Card>}
        {way === 'team' && !login && code && !room && <Card className="p-5 text-center text-base">正在連上房間 {code}…</Card>}
        {way === 'team' && room && (
          <>
            {room.isHost ? <Invite code={code} /> : <Card css className="p-4 text-center text-base"><b>已加入房間 {code}</b><br />選好你的角色，等房主按出發。</Card>}
            <div className="flex items-baseline justify-between px-1"><h2 className="m-0 font-serif text-lg font-black">隊員 {room.members.length}／{MAX_TEAM}</h2><span className="text-[13px] text-line-soft">{room.isHost ? '你可以幫大家改角色' : '房主也能幫你改'}</span></div>
            {room.members.map((m) => <Member key={m.id} m={m} edit={room.isHost || m.me} onChange={change} onRemove={room.isHost && !m.me ? () => setMember(code, m.id, null).catch(() => toast('沒有移除成功')) : null} />)}
            {room.isHost && room.members.length < MAX_TEAM && <Btn css tone="cream" onClick={addLocal}>加一位沒帶手機的隊員</Btn>}
            <button type="button" onClick={leave} className="min-h-11 border-0 bg-transparent text-sm font-bold text-[#A33A22]">{room.isHost ? '關閉房間' : '離開房間'}</button>
          </>
        )}
        {!guest && minors && (way === 'solo' || room) && (
          <label className="flex items-start gap-3 rounded-2xl bg-white/60 p-3.5 text-sm leading-relaxed">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[var(--color-forest)]" />
            <span>我是未成年隊員的家長或監護人，同意他們一起玩。位置只用來判斷有沒有走到，不會上傳。登入時會留一筆同意紀錄（幾位未成年、日期），不含姓名。</span>
          </label>
        )}
      </div>
      {far && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/35 px-4 pb-[calc(env(safe-area-inset-bottom)+18px)]" onClick={() => setFar('')}>
          <div role="dialog" aria-modal="true" className="mx-auto w-full max-w-[488px] rounded-[24px] bg-cream p-5 text-line" onClick={(e) => e.stopPropagation()}>
            <h2 className="m-0 text-lg font-bold">你還不在現場</h2><p className="m-0 mt-1 text-base leading-relaxed">{far}</p>
            {way === 'solo' && <p className="m-0 mt-1 text-sm leading-relaxed text-line-soft">可以先用示範模式走一遍：小人會沿著真實路線自己走，照片也有示範的。示範的分數不會算進你的紀錄。</p>}
            <div className="mt-4 flex gap-2"><Btn css tone="cream" className="flex-1" onClick={() => setFar('')}>到了再玩</Btn>{way === 'solo' ? <Btn css className="flex-1" onClick={() => launch(true)}>示範走一遍</Btn> : <Btn css className="flex-1" onClick={() => { setFar(''); launch(); }}>還是要出發</Btn>}</div>
          </div>
        </div>
      )}
      {!far && !(way === 'team' && !room) && <Footer>{guest ? <Btn tone="cream" className="flex-1" disabled>等房主出發…</Btn> : <Btn tone="coral" className="flex-1" disabled={!!busy} onClick={go}>{busy === 'gps' ? '確認位置…' : busy === 'go' ? '出發中…' : '出發！'}</Btn>}</Footer>}
    </>
  );
}
