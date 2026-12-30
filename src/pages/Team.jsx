/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  遊玩模式（quest.html）：
    第一步 選一個人或組隊，看得到各會遇到哪些獅仔（圖在 icons/game/lions/，機率在 js/lion-rarity.js）
    第二步 組隊才有：一進來就開好房間，有 QR Code、6 碼代碼，朋友加入會出現在下面；房主也能幫別人改角色（js/room.js）
  - 按下去就回主頁地圖開始玩（index.html?start=team），每支手機同時出發
  - 地標任務要走到起點附近才能開始；手機沒有開放定位的是展示模式，不限制
*/
import { leave as goPage } from '../data/leave';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BookMap from '../ui/BookMap';
import { Card, Btn, Tag } from '../ui/book';
import { Header, Footer, IconCheck } from '../ui/quest-parts';
import { QrImage } from '../ui/QrScan';
import QuestList from '../ui/QuestList';
import { toast } from '../ui/Toast';
import { QuestMark } from '../ui/icons';
import { recordConsent, track as logEvent } from '../../js/cloud-content.js';
import { startParty, endParty, ODDS } from '../../js/lion-rarity.js';
import { saveTrip, saveMine, questTrip } from '../../js/trip.js';
import { account } from '../../js/social.js';
import { cleanRoomCode, joinUrl, myRoom, openRoom, enterRoom, watchRoom, setMember, patchRoom, quitRoom } from '../../js/room.js';
import { keepCrew } from '../../js/trip-play.js';
import { ROLES, seatsOf, moveSeat, drawRoles, lateRole } from '../../js/roles.js';
import { QUESTS, AGES, MAX_TEAM, teamProblem, distM, fmtM } from '../data/quest';

const params = new URLSearchParams(location.search), JOIN = cleanRoomCode(params.get('join')), TEAM = params.get('way') === 'team'; // way=team：從接任務視窗按「約朋友一起解」，直接開房間
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const field = 'h-12 min-w-0 rounded-2xl border border-line/15 bg-white/85 px-3 text-base text-line';
const MAP_BOX = 'rounded-2xl shadow-[inset_0_0_0_1px_rgba(255,255,255,.7)]';
const loginUrl = () => `login.html?next=${encodeURIComponent(location.href)}`;
const meNow = () => ({ age: 'adult', role: 'nav', ...read('mitu-team-me', {}), name: ([...String(read('mitu-profile', {})?.name || read('mitu-auth-user', {})?.displayName || '偵探').trim()].slice(0, 8).join('') || '偵探').slice(0, 8) }); // 暱稱一律用個人頁設定的
const groupOf = (n) => (n < 12 ? 'kid' : n < 18 ? 'teen' : n < 65 ? 'adult' : 'elder');

/* ---------- 一個人／組隊 ---------- */
const FACES = { common: ['tainan', 'taipei', 'pingtung'], rare: ['tn_chihkan', 'nu_sunmoon', 'kh_umbrella'], very: ['kinmen', 'pt_kingboat', 'lg_dance'] };
const Face = ({ id, className = '' }) => <img src={`icons/game/lions/${id}.webp`} alt="" className={`object-contain ${className}`} />;
const RARE = [{ id: 'common', name: '普通', color: '#5C8A6B' }, { id: 'rare', name: '稀有', color: '#3F7F9E' }, { id: 'very', name: '非常稀有', color: '#8A4FB0' }];
const NOTE = { solo: { common: '路上最常見', rare: '只遇得到一半的款式', very: '要組隊才會出現' }, team: { common: '路上最常見', rare: '全部款式都遇得到', very: '只有組隊才會出現' } };
function Way({ on, onClick, title, sub, faces }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="block w-full border-0 bg-transparent p-0 text-center transition-transform active:scale-[.97]">
      <Card css tint={on ? 0.95 : 0.6} className={`relative h-full px-3 pt-4 pb-3.5 ${on ? '!shadow-[0_0_0_3px_var(--color-forest),0_10px_24px_rgba(35,48,42,.16)]' : ''}`}>
        {on && <span className="absolute top-2.5 right-2.5 grid size-7 place-items-center rounded-full bg-forest text-cream"><IconCheck /></span>}
        <span className="flex h-[84px] items-end justify-center">{faces.map((id, i) => <Face key={id} id={id} className={faces.length === 1 ? 'size-[84px]' : i === 1 ? 'z-[1] size-[76px]' : `size-[58px] ${i ? '-ml-5' : '-mr-5'}`} />)}</span>
        <b className="mt-2 block font-serif text-[21px] font-black">{title}</b><span className="block text-[14px] text-line-soft">{sub}</span>
      </Card>
    </button>
  );
}
function Meet({ way }) { // 會遇到的獅仔
  return (
    <Card css tint={0.7} className="p-4">
      <h2 className="m-0 text-[17px] font-black">{way === 'solo' ? '一個人' : '組隊'}會遇到的獅仔</h2>
      <div className="mt-3 flex flex-col gap-3.5">
        {RARE.map((x) => {
          const p = ODDS[way][x.id];
          return (
            <div key={x.id} className="flex items-center gap-3">
              <span className="flex w-[108px] shrink-0">{FACES[x.id].map((id, i) => <Face key={id} id={id} className={`size-12 ${i ? '-ml-[18px]' : ''} ${p ? '' : 'opacity-30 brightness-0'}`} />)}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2"><b className="text-[16px]" style={{ color: p ? x.color : undefined }}>{x.name}</b><b className="text-[16px] tabular-nums">{p ? `${p}%` : '遇不到'}</b></span>
                <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-line/10"><i className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${p}%`, background: x.color }} /></span>
                <span className="mt-1 block text-[13px] text-line-soft">{NOTE[way][x.id]}</span>
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/* ---------- 隊員 ---------- */
const FACE = ['#3E6B4F', '#94561A', '#2C6783', '#8A4A6B', '#6B5B2A'];
function Head({ m, i, size = 44 }) { // 自己用自己的造型，別人用名字第一個字
  const html = m.me && window.mituAvatar ? window.mituAvatar({ ...(read('mitu-profile', {})?.look || {}), size, label: '' }) : '';
  return html ? <span className="grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#E4EFE6]" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: html }} />
    : <span className="grid shrink-0 place-items-center rounded-full font-black text-white" style={{ width: size, height: size, fontSize: size * 0.44, background: FACE[i % 5] }} aria-hidden="true">{[...m.name][0]}</span>;
}
function Member({ m, i, edit, onChange, onRemove }) {
  const [name, setName] = useState(m.name), [ages, setAges] = useState(false);
  useEffect(() => setName(m.name), [m.name]);
  const save = () => { const n = name.trim().slice(0, 8); if (!n) setName(m.name); else if (n !== m.name) onChange({ ...m, name: n }); };
  return (
    <li className="border-0 border-b border-solid border-line/10 py-2.5 last:border-b-0">
      <div className="flex items-center gap-2.5">
        <Head m={m} i={i} />
        <span className="min-w-0 flex-1">
          {edit && (m.me || m.local) ? <input className="h-11 w-full min-w-0 rounded-xl border border-line/15 bg-white/85 px-3 text-[17px] font-bold text-line" value={name} maxLength={8} aria-label="稱呼" onChange={(e) => setName(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur(); }} />
            : <b className="block truncate text-[18px]">{m.name}</b>}
        </span>
        {m.host && <Tag tone="mustard" className="shrink-0">房主</Tag>}{m.me && <Tag tone="forest" className="shrink-0">你</Tag>}{m.local && <Tag tone="cream" className="shrink-0">沒帶手機</Tag>}
        {edit ? <Btn css tone="cream" size="md" aria-expanded={ages} aria-label={`${m.name}的年齡，現在是${AGES[m.age].label}`} className="!h-11 shrink-0 !px-3 !text-[15px]" onClick={() => setAges(!ages)}>{AGES[m.age].label}</Btn> : <span className="shrink-0 text-[15px] text-line-soft">{AGES[m.age].label}</span>}
        {onRemove && <button type="button" aria-label={`移除${m.name}`} onClick={onRemove} className="grid size-11 shrink-0 place-items-center rounded-full border-0 bg-transparent text-line-soft"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>}
      </div>
      {ages && <div className="mt-2 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={`${m.name}幾歲`}>{Object.entries(AGES).map(([k, v]) => (
        <Btn css key={k} role="radio" aria-checked={m.age === k} tone={m.age === k ? 'forest' : 'cream'} size="md" className="!h-[54px] !min-w-0 !rounded-[16px] !px-0" onClick={() => { setAges(false); if (k !== m.age) onChange({ ...m, age: k }); }}><span className="flex flex-col items-center leading-tight"><b className="text-[15px]">{v.label}</b><small className="text-[12.5px] font-medium whitespace-nowrap">{v.note.replace('未滿 12 歲', '12 歲以下').replace('歲以上', '歲以上')}</small></span></Btn>
      ))}</div>}
    </li>
  );
}
/* 地標任務的三個角色：這裡只調每個角色幾個人，誰當什麼進遊戲才抽（js/roles.js） */
function Roles({ n, seats, host, onSeats }) {
  const many = n > 3, tip = n < 2 ? '朋友加入後，進遊戲抽角色' : '進遊戲抽角色，每過一關重抽';
  const step = (k, by, name) => { const next = moveSeat(seats, k, by); return <Btn css tone="cream" size="md" disabled={!next} aria-label={`${name}${by > 0 ? '多' : '少'}一個人`} className="!size-12 !min-w-0 !rounded-full !bg-[#FFFDF6] !px-0 !text-[24px] disabled:!opacity-35" onClick={() => onSeats(next)}>{by > 0 ? '＋' : '−'}</Btn>; };
  return (
    <section aria-label="角色">
      <div className="px-1"><h2 className="m-0 font-serif text-[21px] font-black">三個角色</h2><p className="m-0 mt-0.5 text-[15px] text-line-soft">{tip}</p></div>
      <div className="mt-2.5 flex flex-col gap-3">
        {Object.entries(ROLES).map(([k, r]) => (
          <div key={k} data-role={k} className="flex items-stretch overflow-hidden rounded-[26px] text-white shadow-[0_10px_24px_rgba(35,48,42,.18)]" style={{ background: r.color }}>
            <span className="grid w-[43%] shrink-0 place-items-center bg-[radial-gradient(circle_at_50%_45%,#FFF9EA,#F3E6C6)] py-2"><img src={`icons/game/roles/${k}.webp`} alt="" className="w-full object-contain" /></span>
            <span className="flex min-w-0 flex-1 flex-col justify-center px-3.5 py-3">
              <b className="font-serif text-[25px] leading-tight font-black">{r.name}</b>
              <span className="mt-0.5 text-[15px] leading-snug">{r.short}</span>
              {seats && <span className="mt-2 flex min-h-12 items-center gap-2.5">{host && many && step(k, -1, r.name)}<b className="min-w-[52px] text-center text-[22px] whitespace-nowrap tabular-nums" role="status">{seats[k]} 人</b>{host && many && step(k, 1, r.name)}</span>}
            </span>
          </div>
        ))}
      </div>
      {host && n === 3 && <p className="m-0 mt-2.5 px-1 text-[15px] text-line-soft">三個人剛好一人一個。四個人以上，可以調每個角色幾個人。</p>}
      {n === 2 && <p className="m-0 mt-2.5 px-1 text-[15px] text-line-soft">兩個人玩：一位帶路，另一位解謎和尋寶，每一關互換。</p>}
    </section>
  );
}

/* ---------- 進房間先填年齡：暱稱自動帶入；年齡只留在這支手機，隊友只看得到「大人、長輩…」 ---------- */
function AskAge({ me, onDone, onBack }) {
  const [n, setN] = useState(() => String(read('mitu-my-age', '') || '')), num = /^\d{1,3}$/.test(n) ? +n : 0, ok = num >= 3 && num <= 120, box = useRef(null);
  const set = (x) => setN(String(Math.max(3, Math.min(120, x)))), go = (e) => { e.preventDefault(); if (!ok) { toast('請填 3 到 120 之間的數字'); box.current?.focus(); return; } write('mitu-my-age', num); onDone(groupOf(num)); };
  return (
    <Card css tint={0.9} className="px-5 pt-6 pb-5">
      <form onSubmit={go} className="flex flex-col items-center text-center">
        <Head m={{ ...me, me: true }} i={0} size={84} />
        <h2 className="m-0 mt-2.5 font-serif text-[26px] leading-tight font-black">嗨，{me.name}</h2>
        <label htmlFor="askAge" className="mt-1 text-[18px]">你今年幾歲？</label>
        <div className="mt-4 flex items-center gap-3">
          <Btn css tone="cream" className="!size-[58px] !min-w-0 !rounded-full !px-0 !text-[28px]" aria-label="少一歲" onClick={() => set((num || 30) - 1)}>−</Btn>
          <input ref={box} id="askAge" onFocus={(e) => { const x = e.currentTarget; setTimeout(() => x.select(), 0); }} inputMode="numeric" autoComplete="off" value={n} placeholder="30" maxLength={3} onChange={(e) => setN(e.target.value.replace(/\D/g, ''))} className="h-[76px] w-[116px] rounded-[22px] border border-line/20 bg-white text-center text-[42px] font-black text-line tabular-nums placeholder:text-line/20" />
          <Btn css tone="cream" className="!size-[58px] !min-w-0 !rounded-full !px-0 !text-[28px]" aria-label="多一歲" onClick={() => set((num || 30) + 1)}>＋</Btn>
        </div>
        <span className="mt-3 h-8" role="status">{ok && <Tag tone="mustard" className="!px-4 !py-1.5 !text-[17px]">{AGES[groupOf(num)].label}</Tag>}</span>
        <p className="m-0 mt-2 text-[15px] leading-relaxed text-line-soft">用來決定線索的說法。數字只留在你的手機，隊友只看得到「{AGES[ok ? groupOf(num) : 'adult'].label}」。</p>
        <Btn css type="submit" className="mt-4 !h-14 w-full !text-[19px]">{JOIN ? '加入房間' : '好了'}</Btn>
        <button type="button" onClick={onBack} className="mt-1 min-h-11 border-0 bg-transparent text-[15px] font-bold text-line-soft">返回</button>
      </form>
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

const START_M = 300; // 離起點多近才能開始地標任務
export default function Team({ q, setQ }) {
  const [room, setRoom] = useState(null), [code, setCode] = useState(() => JOIN || (TEAM || !params.get('id') ? myRoom()?.code : '') || '');
  const [way, setWay] = useState(code || TEAM ? 'team' : 'solo'), [step, setStep] = useState(code || TEAM ? 'room' : 'mode'), [relog, setRelog] = useState(false), [me, setMe] = useState(meNow);
  const [busy, setBusy] = useState(''), [err, setErr] = useState(''), [consent, setConsent] = useState(false), [far, setFar] = useState(''), [swap, setSwap] = useState(() => !JOIN && !params.get('id') && params.get('for') !== 'explore' && !myRoom());
  const quest = room ? room.mode === 'quest' : params.get('for') !== 'explore', login = !account() || relog;
  const left = useRef(false), sending = useRef(false), last = useRef(null), opening = useRef(0); last.current = room; // opening：第幾次開房間，按了返回就不算數
  useEffect(() => { if (JOIN) return; const u = new URL(location.href); if (step === 'room') u.searchParams.set('way', 'team'); else u.searchParams.delete('way'); history.replaceState(null, '', u); }, [step]); // 重新整理時還在房間裡
  // 每次進房間都先填年齡，填好才開房間或加入；這一趟重新整理不用再填
  const [aged, setAged] = useState(() => { try { return sessionStorage.getItem('mitu-aged') === '1'; } catch (e) { return false; } });
  const setAgeOk = (v) => { try { if (v) sessionStorage.setItem('mitu-aged', '1'); else sessionStorage.removeItem('mitu-aged'); } catch (e) {} setAged(v); };
  useEffect(() => write('mitu-team-me', { age: me.age, role: me.role }), [me.age, me.role]);

  /* 房間 */
  useEffect(() => {
    if (!code || login || !aged) return undefined;
    let stop = null, dead = false;
    (async () => {
      try {
        if (JOIN && myRoom()?.code !== JOIN) await quitRoom(); // 換到新的房間
        await enterRoom(code, me);
        const f = await watchRoom(code, (r) => { if (!dead) setRoom(r); }, () => { if (!dead && !left.current) { quitRoom(); setRoom(null); setCode(''); setErr('房間已經關閉，或你被請出了房間。'); } });
        if (dead) f(); else stop = f;
      } catch (e) { if (dead) return; if (e.login) setRelog(true); else { quitRoom(); setCode(''); setErr(e.message || '連不上房間，請檢查網路'); } }
    })();
    return () => { dead = true; stop?.(); };
  }, [code, login, aged]); // eslint-disable-line react-hooks/exhaustive-deps
  const fresh = useRef('');
  useEffect(() => { // 本來就在房間裡的（重新打開）：年齡換成剛剛填的
    const m = room?.members.find((x) => x.me);
    if (!m || fresh.current === code) return;
    fresh.current = code;
    if (m.age !== me.age || m.name !== me.name) setMember(code, m.id, { ...m, age: me.age, name: me.name }).catch(() => {});
  }, [room, code]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = async () => {
    const k = ++opening.current, off = () => k !== opening.current;
    setBusy('open'); setErr('');
    try { const c = await openRoom(quest ? 'quest' : 'explore', quest ? q.id : '', me); if (off()) { quitRoom(); return; } setCode(c); } catch (e) { if (off()) return; if (e.login) setRelog(true); else setErr('開不了房間，請檢查網路再試一次'); }
    setBusy('');
  };
  // 組隊：一進來就把房間開好
  useEffect(() => { if (step === 'room' && aged && !JOIN && !code && !login && !err && !busy) open(); }, [step, code, login, err, aged]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = async (m) => { if (m.me) setMe({ name: m.name, age: m.age, role: m.role }); try { await setMember(code, m.id, m); } catch (e) { toast('沒有改成功，請檢查網路'); } };
  // 地標任務：每個角色幾個人，房主調，存在房間的進度那一格（還沒出發時是空的）；有人加入或離開會自動補齊
  const asRoom = quest && room, count = asRoom ? room.members.filter((m) => !m.local).length : 0;
  const seats = useMemo(() => { let w = null; try { w = JSON.parse(room?.trip || 'null')?.seats; } catch (e) {} return seatsOf(count, w); }, [room?.trip, count]);
  const setSeats = (x) => patchRoom(code, { trip: JSON.stringify({ seats: x }) }).catch(() => toast('沒有改成功，請檢查網路'));
  const addLocal = () => { const used = room.members.map((m) => m.id), id = ['x1', 'x2', 'x3', 'x4'].find((x) => !used.includes(x)); setMember(code, id, { name: `隊員${room.members.length + 1}`, age: 'kid', role: 'observe', local: true }).catch(() => toast('沒有加成功，請檢查網路')); };
  // 返回：畫面馬上回到「選擇玩法」，房間在背景關掉。不等網路，也不留下「忙碌中」，才能改選一個人繼續玩
  const leave = async () => { opening.current++; setBusy(''); setAgeOk(false); if (JOIN) { left.current = true; await Promise.race([quitRoom(), new Promise((r) => setTimeout(r, 1200))]); goPage('index.html'); return; } quitRoom(); setRoom(null); setCode(''); setErr(''); setRelog(false); setStep('mode'); };

  /* 出發 */
  const team = room ? room.members : [{ ...me, id: 'me', me: true }], minors = team.some((m) => m.age === 'kid' || m.age === 'teen');
  const theQuest = room?.quest ? QUESTS.find((x) => x.id === room.quest) || q : q;
  const depart = useCallback((list, together) => {
    saveMine(list.find((x) => x.me)?.age === 'kid');
    if (together && list.length > 1) startParty(list); else { endParty(); if (myRoom()) quitRoom(); } // 一個人玩：離開之前的房間，才不會收到隊友的消息
    saveTrip(quest ? questTrip(theQuest) : null);
    left.current = true; setAgeOk(false);
    let p = null; try { p = JSON.parse(last.current?.trip || 'null'); } catch (e) {}
    const mine = list.find((m) => m.me), out = p?.who?.off || []; list = list.filter((m) => m.me || !out.includes(m.id));
    if (p?.who?.m && mine && !p.who.m[mine.id]) p.who.m[mine.id] = lateRole(list, p.who.m, mine.id); // 退出又回來的
    keepCrew(together && list.length > 1 && last.current ? { ...last.current, seats: p?.seats, who: p?.who, members: list.map((m) => (p?.who?.m?.[m.id] ? { ...m, role: p.who.m[m.id] } : m)) } : null); // 抽到的角色先帶進遊戲
    goPage(`index.html?start=team&mode=${quest ? 'quest' : 'explore'}${together && list.length > 1 ? '&with=party' : ''}`);
  }, [quest, theQuest]);
  // 隊員：房主按了出發，跟著出發
  // ⚠️ 房主不能在這裡就走：Firestore 會先讓自己的手機看到「出發」，這時還沒真的送到雲端，一換頁就斷線，隊友永遠等不到
  useEffect(() => { if (room?.state === 'go' && !left.current && !sending.current) depart(room.members, true); }, [room?.state, depart]); // eslint-disable-line react-hooks/exhaustive-deps
  const problem = way === 'team' && !room ? '房間還沒開好，等一下' : way === 'team' && team.length < 2 ? '等朋友加入，至少要兩個人' : way === 'solo' && quest === false && me.age === 'kid' ? '未滿 12 歲要和大人一起玩，請選組隊' : teamProblem(team, consent);
  const launch = async () => {
    if (minors) recordConsent(quest ? theQuest.id : 'explore', team);
    if (quest) logEvent('start', theQuest.id);
    if (way === 'solo') { depart(team, false); return; }
    setBusy('go');
    sending.current = true;
    const slow = setTimeout(() => toast('網路有點慢，正在通知隊友…'), 6000);
    try { await patchRoom(code, { state: 'go', ...(quest ? { trip: JSON.stringify({ ...(seats ? { seats } : {}), who: { n: 1, by: room.uid, k: 1, off: [], m: drawRoles(room.members, seats) } }) } : {}) }); sending.current = false; if (!left.current) depart(last.current?.members || room.members, true); } // 雲端收到了才走
    catch (e) { sending.current = false; setBusy(''); toast('沒有出發成功，請檢查網路'); }
    clearTimeout(slow);
  };
  const go = () => {
    if (way === 'team' && step === 'mode') { setStep('room'); return; }
    if (problem) { toast(problem); return; }
    if (!quest || !navigator.geolocation) { launch(); return; }
    setBusy('gps'); // 地標任務要走到起點；沒給定位權限的是展示模式，直接開始
    navigator.geolocation.getCurrentPosition((p) => {
      setBusy('');
      const d = distM([p.coords.longitude, p.coords.latitude], theQuest.stops[0].at);
      if (d <= START_M) launch(); else setFar(fmtM(d));
    }, (e) => { setBusy(''); if (e.code === 1) launch(); else toast('還沒抓到你的位置，到空曠一點的地方再按一次'); }, { enableHighAccuracy: true, timeout: 9000, maximumAge: 4000 });
  };
  const guest = room && !room.isHost;
  const [, drawn] = useState(0);
  useEffect(() => { if (window.mituAvatar) return; const el = document.createElement('script'); el.src = new URL('js/avatar.js', new URL('.', location.href)).href; el.onload = () => drawn(1); document.head.append(el); }, []); // 自己的頭像

  if (swap) return ( // 還沒選路線：先挑一條
    <>
      <Header title="選地標任務" sub={<p className="m-0 mt-0.5 text-sm text-line-soft">離你近的排前面</p>} onBack={() => { if (params.get('id')) setSwap(false); else goPage('index.html'); }} />
      <div className="mx-auto max-w-[520px] px-4 pt-3"><QuestList onPick={(x) => { setQ(x); setSwap(false); const u = new URL(location.href); u.searchParams.set('id', x.id); history.replaceState(null, '', u); }} /></div>
    </>
  );
  const inRoom = step === 'room';
  return (
    <>
      <Header title={guest || JOIN ? '加入遊戲' : inRoom ? '組隊' : '選擇玩法'} sub={<p className="m-0 mt-0.5 text-sm text-line-soft">{quest ? (inRoom ? `地標任務・${theQuest.name}` : '地標任務') : '平常探索'}</p>} onBack={() => { if (inRoom && !JOIN) leave(); else if (inRoom && room) leave(); else goPage('index.html'); }} />
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4 pt-3">
        {err && <Card css tone="mustard" className="p-3.5 text-base font-bold">{err}{inRoom && !JOIN && <Btn css tone="cream" size="md" className="mt-2.5 w-full" onClick={() => setErr('')}>再試一次</Btn>}</Card>}
        {!inRoom && (
          <>
            {quest && (
              <Card css tint={0.7} className="flex items-center gap-3 p-3">
                {theQuest.stops[0].img ? <img src={theQuest.stops[0].img} alt="" className="size-[84px] shrink-0 rounded-2xl bg-sage object-cover" /> : <span className="w-[84px] shrink-0"><BookMap quest={theQuest} padding={12} className={`h-[84px] ${MAP_BOX}`} /></span>}
                <span className="min-w-0 flex-1"><b className="flex items-center gap-1.5 font-serif text-[19px] leading-tight font-black"><QuestMark size={26} />{theQuest.name}</b><span className="mt-0.5 block text-[14px] text-line-soft">{theQuest.area}・{theQuest.stops.length} 站・{theQuest.km} 公里</span></span>
                <Btn css tone="cream" size="sm" className="shrink-0" onClick={() => setSwap(true)}>換一條</Btn>
              </Card>
            )}
            <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="一個人或組隊">
              <Way on={way === 'solo'} onClick={() => setWay('solo')} title="一個人" sub="自己慢慢走" faces={['tainan']} />
              <Way on={way === 'team'} onClick={() => setWay('team')} title="組隊" sub={`2 到 ${MAX_TEAM} 個人`} faces={['taipei', 'kinmen', 'tn_chihkan']} />
            </div>
            <Meet way={way} />
            {way === 'solo' && (
              <Card css tint={0.7} className="flex items-center gap-3 p-3.5"><label htmlFor="myAge" className="flex-1 text-base font-bold">你的年齡</label>
                <select id="myAge" className={field} value={me.age} onChange={(e) => setMe({ ...me, age: e.target.value })}>{Object.entries(AGES).map(([k, v]) => <option key={k} value={k}>{v.label}（{v.note}）</option>)}</select></Card>
            )}
          </>
        )}
        {inRoom && login && <Card css tint={0.8} className="flex flex-col gap-3 p-5 text-center"><p className="m-0 text-base">{relog ? '登入已經過期了，重新登入一次就能繼續。' : JOIN ? `登入之後就能加入房間 ${JOIN}。` : '登入之後才能和朋友的手機連線。'}</p><Btn css onClick={() => { location.href = loginUrl(); }}>{relog ? '重新登入' : '去登入'}</Btn></Card>}
        {inRoom && !login && !aged && !err && <AskAge me={me} onDone={(age) => { setMe((o) => ({ ...o, age })); setAgeOk(true); }} onBack={leave} />}
        {inRoom && !login && aged && !room && !err && <Card css tint={0.8} className="flex flex-col items-center gap-3 p-6 text-base"><span className="grid size-[200px] animate-pulse place-items-center rounded-2xl bg-line/10 text-line-soft">{code ? '連上房間中…' : '正在開房間…'}</span></Card>}
        {inRoom && !login && room && (
          <>
            {room.isHost ? <Invite code={code} /> : <Card css className="p-4 text-center text-base"><b>已加入房間 {code}</b><br />{quest ? '等房主按出發，進遊戲就抽角色。' : '等房主按出發。'}</Card>}
            {quest && <Roles n={count} seats={seats} host={room.isHost} onSeats={setSeats} />}
            <Card css tint={0.8} className="px-4 py-3">
              <div className="flex items-baseline justify-between"><h2 className="m-0 font-serif text-[21px] font-black">房間裡 {room.members.length} 人</h2><span className="text-[14px] text-line-soft">{room.members.length < 2 ? '朋友加入會出現在這裡' : ''}</span></div>
              <ul className="m-0 mt-1 list-none p-0">{room.members.map((m, i) => <Member key={m.id} m={m} i={i} edit={room.isHost || m.me} onChange={change} onRemove={room.isHost && !m.me ? () => setMember(code, m.id, null).catch(() => toast('沒有移除成功')) : null} />)}</ul>
            </Card>
            {room.isHost && room.members.length < MAX_TEAM && <Btn css tone="cream" onClick={addLocal}>加一位沒帶手機的隊員</Btn>}
            <button type="button" onClick={leave} className="min-h-11 border-0 bg-transparent text-sm font-bold text-[#A33A22]">{room.isHost ? '關閉房間' : '離開房間'}</button>
          </>
        )}
        {!guest && minors && (way === 'solo' ? !inRoom : inRoom && room) && (
          <label className="flex items-start gap-3 rounded-2xl bg-white/60 p-3.5 text-sm leading-relaxed">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[var(--color-forest)]" />
            <span>我是未成年隊員的家長或監護人，同意他們一起玩。位置只用來判斷有沒有走到，不會上傳。登入時會留一筆同意紀錄（幾位未成年、日期），不含姓名。</span>
          </label>
        )}
      </div>
      {far && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/35 px-4 pb-[calc(env(safe-area-inset-bottom)+18px)]" onClick={() => setFar('')}>
          <div role="dialog" aria-modal="true" aria-label="還沒走到起點" className="mx-auto w-full max-w-[488px] rounded-[24px] bg-cream p-5 text-line" onClick={(e) => e.stopPropagation()}>
            <h2 className="m-0 font-serif text-xl font-black">走到起點就能開始</h2><p className="m-0 mt-1.5 text-base leading-relaxed">起點在{theQuest.stops[0].area}，離你 {far}。走到 {START_M} 公尺內就能開始玩。</p>
            <div className="mt-4 flex gap-2"><Btn css tone="cream" className="flex-1" onClick={() => setFar('')}>先不要</Btn><Btn css className="flex-1" onClick={async () => { left.current = true; if (room) await quitRoom(); goPage(`index.html?to=${theQuest.id}`); }}>帶我去起點</Btn></div>
          </div>
        </div>
      )}
      {!far && !(inRoom && !room) && <Footer>{guest ? <Btn css tone="cream" className="flex-1 !h-14" disabled>等房主出發…</Btn> : <Btn css tone="coral" className="flex-1 !h-14 !text-[18px]" disabled={!!busy} onClick={go}>{busy === 'gps' ? '確認位置…' : busy === 'go' ? '出發中…' : !inRoom && way === 'team' ? '確定，開房間' : inRoom ? '出發！' : '確定，開始玩'}</Btn>}</Footer>}
    </>
  );
}
