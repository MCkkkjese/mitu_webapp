/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務組隊時，三個角色各自的畫面（角色怎麼分在 js/roles.js；資料是 window.mituTrip.view() 的 roles）
  - RoleIntro  進遊戲馬上告訴你：你是誰、要做什麼、隊友各是誰；關掉縮進「i」，點「i」再看
  - RoleHead   上方卡片：你是誰、小方塊進度（RoleSteps）、現在要做什麼、積分
  - Quiz       解謎師到站答題（題目在 js/trip.js 的 quizOf），答對尋寶師才能拍照
  - RolePage   解謎師、尋寶師整頁蓋住地圖：這一站的故事／這一站和附近的照片、拍照。引路師看的是地圖，沒有這一頁
  - 一個人兼兩個角色時，兩段都有；兼引路師的，用上方按鈕打開另一段
*/
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Btn, Card } from './book';
import RoomCode from './RoomCode';
import { ROLES, maskName, roleNames } from '../../js/roles.js';
import { useSpeech } from './speak';
import { fmtM } from '../data/quest';

const PIC = { // 小圖示：地圖、翻開的書、寶箱（大圖在 icons/game/roles/）
  nav: <><path d="M9 4.500 3.500 7v13L9 17.500l6 2.500 5.500-2.500v-13L15 7 9 4.500Z" /><path d="M9 4.500v13M15 7v13" /></>,
  memory: <><path d="M4 5.500C6.500 4 9.500 4 12 6c2.500-2 5.500-2 8-.5V19c-2.500-1.500-5.500-1.500-8 .5-2.500-2-5.500-2-8-.5Z" /><path d="M12 6v13.500" /></>,
  observe: <><path d="M3.500 11V9a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4v2M3.500 11h17v8.500h-17Z" /><path d="M10 9.500h4v4.500h-4Z" /></>,
};
export const RolePic = ({ role, size = 24 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PIC[role]}</svg>;
export const RoleTag = ({ role }) => <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[14px] leading-none font-black whitespace-nowrap text-white" style={{ background: ROLES[role].color }}><RolePic role={role} size={16} />{ROLES[role].name}</span>;
const who = (v, role) => (v.team || []).filter((m) => m.roles?.includes(role)).map((m) => (m.me ? '你' : m.name)).join('、') || '隊友';
const NEAR = 100; // 和拍照驗證一樣
const openCamera = () => dispatchEvent(new Event('mitu-open-photo'));

/* 抽角色：六張牌圍成一圈立體旋轉，越轉越慢，抽到的停在正前方；接著翻牌、發光 */
const EASE = 'cubic-bezier(.12,.66,.08,1)', calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function Wheel({ role, onStop }) {
  const ring = useRef(null), all = Object.keys(ROLES), cards = [...all, ...all], at = all.indexOf(role);
  useEffect(() => {
    const el = ring.current, end = -(360 * 4 + at * 60), stop = () => { if (!done) { done = true; onStop(); } };
    let done = false, last = 0, raf = 0;
    if (!el?.animate || calm()) { stop(); return undefined; }
    const run = el.animate([{ transform: 'translateZ(-230px) rotateX(-7deg) rotateY(0deg)' }, { transform: `translateZ(-230px) rotateX(-7deg) rotateY(${end}deg)` }], { duration: 2900, easing: EASE, fill: 'forwards' });
    const tick = () => { const p = run.effect.getComputedTiming().progress ?? 1, i = Math.round((p * -end) / 60); if (i !== last) { last = i; window.mituKeep?.sfx('tap'); } if (!done) raf = requestAnimationFrame(tick); }; // 每過一張牌「嗒」一聲
    raf = requestAnimationFrame(tick);
    run.finished.then(() => setTimeout(stop, 260), () => {}); const t = setTimeout(stop, 3500);
    return () => { done = true; cancelAnimationFrame(raf); clearTimeout(t); run.cancel(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="rw-stage" role="status" aria-label="正在抽角色"><i className="rw-mark" aria-hidden="true" />
      <div ref={ring} className="rw-ring" aria-hidden="true">{cards.map((r, i) => (
        <div key={i} className="rw-slot" style={{ transform: `rotateY(${i * 60}deg) translateZ(230px)` }}>
          <div className="rw-face" style={{ '--c': ROLES[r].color }}><span><img src={`icons/game/roles/${r}.webp`} alt="" /></span><b>{ROLES[r].name}</b></div><div className="rw-back">謎</div>
        </div>))}</div>
    </div>
  );
}
const Won = ({ role, two, i }) => (
  <div className={`rw-won ${two ? 'is-two' : ''}`} style={{ '--c': ROLES[role].color, animationDelay: `${i * 0.16}s` }}>
    <span className="rw-pic"><img src={`icons/game/roles/${role}.webp`} alt="" /></span>
    <b>{ROLES[role].name}</b><p>{ROLES[role].job}</p>
  </div>
);

/* 你是誰：進遊戲馬上抽，每過一關重抽；按「我知道了」縮進上方的「i」，點「i」再看 */
export function RoleIntro({ v, again, onClose, onOpen }) {
  const key = 'mitu-role-seen', now = `${v.code}|${v.turn || 0}|${v.roles.join()}`, [seen, setSeen] = useState(() => { try { return sessionStorage.getItem(key); } catch (e) { return ''; } }), [got, setGot] = useState(''), box = useRef(null), back = useRef(null), busy = useRef(false);
  const open = again || seen !== now, turnOf = (x) => String(x || '').split('|').slice(0, 2).join('|'), spin = open && !again && !!v.turn && got !== now && turnOf(seen) !== turnOf(now) && turnOf(got) !== turnOf(now); // 同一輪只抽一次：隊友離開、多當一個角色時直接說
  useEffect(() => { if (open) { box.current?.focus({ preventScroll: true }); if (!again && !spin && got !== now) { window.mituKeep?.sfx('unlock'); navigator.vibrate?.(30); } } }, [open, now]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { onOpen(open && !again); return () => onOpen(false); }, [open, again]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const done = () => { busy.current = false; try { sessionStorage.setItem(key, now); } catch (e) {} setSeen(now); onClose(); };
  const ok = async () => {
    if (busy.current || spin) return;
    const to = [...document.querySelectorAll('[data-role-i]')].find((x) => x.offsetWidth), el = box.current;
    if (!to || !el?.animate || calm()) { done(); return; }
    busy.current = true;
    const a = el.getBoundingClientRect(), b = to.getBoundingClientRect(), x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
    back.current?.classList.add('is-out');
    const run = el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x * 0.3}px,${y * 0.15}px) scale(.62)`, opacity: 1, offset: 0.42 }, { transform: `translate(${x}px,${y}px) scale(.04)`, opacity: 0.4 }], { duration: 480, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
    await Promise.race([run.finished.catch(() => {}), new Promise((r) => setTimeout(r, 720))]);
    to.classList.remove('role-i-pop'); void to.offsetWidth; to.classList.add('role-i-pop');
    done();
  };
  const mates = v.team.filter((m) => !m.me && !m.local), two = v.roles.length > 1, won = !again && !!v.turn;
  return createPortal(
    <div ref={back} className={`rw ${spin ? 'is-spin' : ''}`} style={{ '--c': ROLES[v.roles[0]].color }}>
      <div className="rw-bg" aria-hidden="true">{!spin && !again && <><i className="rw-rays" /><i className="rw-flash" />{Array.from({ length: 16 }, (_, i) => <i key={i} className="rw-bit" style={{ '--a': `${i * 22.5 + (i % 3) * 5}deg`, '--d': `${150 + (i % 4) * 34}px`, '--k': i % 3 ? '#F2C661' : '#FFF4D2' }} />)}</>}</div>
      <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="你的角色" className="rw-box">
        <p className="rw-top">{spin ? (v.turn > 1 ? '過關了！重新抽角色' : '抽出你的角色') : won ? '你抽到' : '你現在是'}</p>
        {spin ? <Wheel key={now} role={v.roles[0]} onStop={() => { setGot(now); window.mituKeep?.sfx('unlock'); navigator.vibrate?.([30, 40, 70]); }} /> : <>
          <div className={`rw-cards ${again ? 'is-still' : ''}`}>{v.roles.map((r, i) => <Won key={r} role={r} two={two} i={i} />)}</div>
          <ul className="rw-mates" aria-label="隊友的角色">{mates.map((m) => <li key={m.id}><b>{m.name}</b><span>{(m.roles || []).map((r) => <RoleTag key={r} role={r} />)}</span></li>)}</ul>
          <Btn css tone="mustard" className="rw-ok !h-[58px] w-full !text-[20px]" onClick={ok}>{again ? '繼續玩' : '我知道了'}</Btn></>}
      </div>
    </div>, document.body);
}

/* 小方塊：每一站一塊，走過打勾；現在這一站拆成三格：走過去、答題、拍照 */
const Tick = () => <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500" /></svg>;
const DO = [['走過去', <><circle cx="13" cy="4.500" r="2" /><path d="m9 21 2.500-6.500L9.500 12l1-4.500 3.500 2 3 .5M11.500 14.500 15 17l1 4M7 12l1-3.500 2.500-1" /></>], ['解謎師答題', <><path d="M9 9a3.200 3.200 0 1 1 4.600 2.900c-1 .5-1.600 1.200-1.600 2.400" /><path d="M12 18.500v.1" /></>], ['尋寶師拍照', <><path d="M4 8h3l2-3h6l2 3h3v11H4Z" /><circle cx="12" cy="13" r="3.300" /></>]];
export function RoleSteps({ v, onClick }) {
  const at = v.quiz ? 2 : v.arrived ? 1 : 0;
  return (
    <button type="button" onClick={onClick} data-steps={`${v.no}-${at}`} aria-label={`第 ${v.no} 站，共 ${v.total} 站，現在：${DO[at][0]}`} className="flex min-h-11 w-full items-center gap-1.5 border-0 bg-transparent p-0 text-line">
      {v.list.map((x) => (x.st === 'now' ? (
        <span key={x.no} className="flex h-9 flex-[3] gap-[3px] rounded-[12px] bg-[#D8703F]/22 p-[3px]">{DO.map(([t, icon], i) => (
          <i key={t} className={`grid min-w-0 flex-1 place-items-center rounded-[9px] ${i < at ? 'bg-forest text-cream' : i === at ? 'rs-now bg-[#D8703F] text-white' : 'bg-white/70 text-line-soft'}`}>{i < at ? <Tick /> : <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icon}</svg>}</i>))}</span>
      ) : <i key={x.no} className={`grid h-9 min-w-0 flex-1 place-items-center rounded-[12px] text-[16px] font-black not-italic ${x.st === 'done' ? 'bg-forest text-cream' : x.st === 'skip' ? 'bg-line/25 text-cream' : 'bg-line/10 text-line-soft'}`}>{x.st === 'done' ? <Tick /> : x.st === 'skip' ? '–' : x.no}</i>))}
      {v.finalPts > 0 && <i className="grid h-9 min-w-0 flex-1 place-items-center rounded-[12px] bg-mustard/35 text-[16px] font-black not-italic">謎</i>}
    </button>
  );
}

const now = (v) => { // 上方那一句：照角色說現在要做什麼
  const r = v.roles, d = v.way?.d, shoot = r.includes('observe');
  if (v.arrived) return !v.quiz ? (r.includes('memory') ? '到了！換你答題' : '到了！等解謎師答題') : shoot ? '答對了，拍照過關！' : '答對了！等尋寶師拍照';
  if (d == null) return '正在抓你的位置…';
  if (r.includes('nav')) return `往${v.way.dir}走 ${fmtM(d)}`;
  if (shoot) return d < 250 ? '快到了，提醒大家！' : `還有 ${fmtM(d)}`;
  return '說故事給大家聽';
};
const Act = ({ icon, label, main, onClick }) => <Btn css tone={main ? 'forest' : 'cream'} size="md" onClick={onClick} className="!h-[50px] !min-w-0 flex-1 !rounded-[14px] !px-0 !text-[13px]"><span className="flex flex-col items-center gap-1 leading-none">{icon}{label}</span></Btn>;
const I = ({ children }) => <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.100" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
export function RoleHead({ v, far, onPage, onTeam, onTasks, onInfo, onRoute }) {
  const title = now(v), map = v.roles.includes('nav'), extra = map ? v.roles.filter((r) => r !== 'nav') : [];
  return (
    <Card css tint={0.92} className="overflow-hidden">
      <div data-tip-area="" className="px-3.5 pt-1.5 pb-2.5">
        <div className="flex items-center justify-between gap-1.5"><button type="button" onClick={onInfo} aria-label={`你是${roleNames(v.roles)}，看說明`} className="flex min-h-11 min-w-0 items-center gap-1.5 border-0 bg-transparent p-0 text-line">{v.roles.map((r) => <RoleTag key={r} role={r} />)}<span data-role-i="" className="grid size-[30px] shrink-0 place-items-center rounded-full bg-line font-serif text-[19px] leading-none font-black text-cream italic" aria-hidden="true">i</span></button>{v.code && <RoomCode code={v.code} />}</div>
        <RoleSteps v={v} onClick={onRoute} />
        <b className="mt-1.5 block font-serif text-[23px] leading-tight font-black" role="status">{title}</b>
      </div>
      <div className="flex gap-1.5 px-2 pb-2">
        {map && <Act main icon={<I><path d="M20.500 3.500 3.500 10.500l7 3 3 7Z" /></I>} label="導航" onClick={() => window.mituTrip.go()} />}
        {map && <Act main={far} icon={<I><circle cx="5.500" cy="18.500" r="2.500" /><circle cx="18.500" cy="5.500" r="2.500" /><path d="M8 18.500h7a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h7" /></I>} label={far ? '回來' : '整條路線'} onClick={() => window.mituTripOverview?.()} />}
        {extra.map((r) => <Act key={r} icon={<RolePic role={r} size={19} />} main={(r === 'memory' && v.arrived && !v.quiz) || (r === 'observe' && v.arrived && !!v.quiz)} label={r === 'memory' ? (v.arrived && !v.quiz ? '答題' : '看故事') : '看照片'} onClick={() => onPage(r)} />)}
        <Act icon={<I><path d="M5 20V11M12 20V4M19 20v-6" /></I>} label={`${v.score} 分`} onClick={onTeam} />
        <Act icon={<I><path d="M5 7h14M5 12h14M5 17h9" /></I>} label="更多" onClick={onTasks} />
      </div>
    </Card>
  );
}

/* 解謎師的題目：走到才打開，答錯可以再答，答對全隊都看得到地名 */
function Quiz({ v }) {
  const [miss, setMiss] = useState([]), q = v.ask, left = v.way?.d;
  useEffect(() => setMiss([]), [v.no]);
  if (!q) return null;
  return (
    <section aria-label="解謎師的題目">
      <Card css tint={0.95} className="overflow-hidden p-0">
        <p className={`m-0 px-4 py-3 text-center text-[19px] font-black ${v.quiz ? 'bg-forest text-cream' : v.arrived ? 'bg-[#D8703F] text-white' : 'bg-sage text-line'}`} role="status">{v.quiz ? '答對了！換尋寶師拍照' : v.arrived ? '到了！這裡是哪裡？' : '走到了，題目就會打開'}</p>
        {v.quiz ? <p className="m-0 p-4 text-center font-serif text-[25px] leading-tight font-black">{q.ok}</p>
          : v.arrived ? <div className="flex flex-col gap-2.5 p-4"><p className="m-0 mb-0.5 text-[17px] leading-relaxed">把題目唸給大家聽，一起決定答案。</p>
            {q.options.map((n) => { const no = miss.includes(n); return <Btn css key={n} tone="cream" disabled={no} className={`!h-auto min-h-[58px] w-full !text-[18px] !whitespace-normal ${no ? 'line-through' : ''}`} onClick={() => { if (n === q.ok) { window.mituKeep?.sfx('unlock'); navigator.vibrate?.(40); window.mituTrip.solveQuiz(); } else { navigator.vibrate?.([30, 40, 30]); setMiss([...miss, n]); } }}>{n}</Btn>; })}
            {miss.length > 0 && <p className="m-0 text-center text-[16px] font-bold text-[#A33A22]" role="alert">不是這裡，再看一次故事</p>}</div>
            : <p className="m-0 px-4 py-3 text-center text-[16px]">{left == null ? '先把故事說給大家聽' : `還有 ${fmtM(left)}，先把故事說給大家聽`}</p>}
      </Card>
    </section>
  );
}
function Story({ v }) {
  const s = v.stop, { speaking, paused, speak, pause, resume } = useSpeech(), text = useMemo(() => maskName(s.d, s.n), [s.id]), bare = (t) => t.replace(/○○|這裡|[「」『』\s]/g, '').slice(0, 14), clues = v.clues.filter((c) => bare(c.text) !== bare(text)); // 有些任務的記憶線索就是故事本身，不用再說一次
  return (
    <section aria-label="這一站的故事">
      <Card css tint={0.95} className="p-4.5">
        <p className="m-0 text-[15px] font-bold text-line-soft">第 {v.no} 站的故事</p>
        <h2 className="m-0 mt-0.5 font-serif text-[25px] leading-tight font-black">{v.known ? s.n : s.t}</h2>
        <p className="m-0 mt-3 text-[18px] leading-[1.75]">{v.known ? s.d : text}</p>
        {!v.known && text.includes('○○') && <p className="m-0 mt-2 text-[15px] text-line-soft">○○ 就是這一站的名字，一起猜猜看。</p>}
        <Btn css tone="cream" size="lg" className="mt-3 w-full" onClick={() => (speaking ? (paused ? resume() : pause()) : speak('role', text.replaceAll('○○', '這裡')))}>{speaking ? (paused ? '繼續念' : '暫停') : '唸給大家聽'}</Btn>
      </Card>
      <Card css tint={0.95} className="mt-3 p-4.5">
        <h3 className="m-0 text-[18px] font-black">線索</h3>
        {clues.map((c) => <div key={c.k} className="mt-2.5"><b className="text-[15px] text-[#8A4E12]">{c.label}</b><p className="m-0 text-[17px] leading-relaxed">{c.text}</p></div>)}
        {v.hint ? <p className="m-0 mt-3 rounded-2xl bg-mustard/25 p-3.5 text-[17px] leading-relaxed font-bold">{v.hints[0]}</p>
          : <Btn css tone="mustard" size="lg" className="mt-3.5 w-full" onClick={() => window.mituTrip.seeHint()}>猜不到，看答案（少 20 分）</Btn>}
      </Card>
    </section>
  );
}
function Photos({ v, onLost }) {
  const s = v.stop, d = v.way?.d, near = d != null && d <= NEAR, ready = near && !!v.quiz, wait = v.roles.includes('memory') ? '先答題，再拍照' : '等解謎師答題', around = useMemo(() => window.mituAround?.(s.at, s.n) || [], [s.id]), [bad, setBad] = useState({}), list = around.filter((x) => !bad[x.id]);
  const tell = d == null ? '正在抓你的位置…' : ready ? '答對了！找到這個角度，拍照過關' : near ? `到了！${wait}` : d < 250 ? `快到了，還有 ${fmtM(d)}，跟大家說！` : `還有 ${fmtM(d)}`;
  return (
    <section aria-label="這一站的照片">
      <Card css tint={0.95} className="overflow-hidden p-0">
        <p className={`m-0 px-4 py-3 text-center text-[19px] font-black ${near ? 'bg-[#D8703F] text-white' : d != null && d < 250 ? 'bg-mustard text-line' : 'bg-sage text-line'}`} role="status">{tell}</p>
        {s.img ? <><img src={s.img} alt="下一站的照片" className="block max-h-[46vh] w-full bg-sage object-contain" /><p className="m-0 px-3 py-1 text-right text-[13px] text-line-soft">{s.label}・{s.credit}</p></>
          : <div className="p-4"><b className="text-[17px]">這一站沒有照片，照這句話找</b><p className="m-0 mt-1 text-[18px] leading-relaxed">{v.clues.find((c) => c.k === 'observe')?.text}</p></div>}
        <div className="flex gap-2 p-3 pt-2"><Btn css tone="cream" size="lg" className="shrink-0" onClick={onLost}>找不到</Btn><Btn css size="lg" className={`flex-1 !text-[18px] ${ready ? 'qc-go' : ''}`} disabled={!ready} onClick={openCamera}>{ready ? '拍照過關' : near ? wait : '走到附近才能拍照'}</Btn></div>
      </Card>
      {list.length > 0 && <Card css tint={0.95} className="mt-3 p-4">
        <h3 className="m-0 text-[18px] font-black">附近看得到</h3><p className="m-0 text-[15px] text-line-soft">看到這些，就快到了</p>
        <ul className="m-0 mt-2.5 grid list-none grid-cols-2 gap-2.5 p-0">{list.map((x) => (
          <li key={x.id} className="min-w-0 overflow-hidden rounded-2xl bg-sage"><img src={x.img} alt="" loading="lazy" onError={() => setBad((o) => ({ ...o, [x.id]: 1 }))} className="block h-[104px] w-full object-cover" /><span className="block px-2.5 py-2"><b className="line-clamp-2 text-[15px] leading-snug">{x.n}</b><small className="block text-[14px] text-line-soft">在它的{x.dir}邊 {fmtM(x.d)}</small></span></li>
        ))}</ul>
      </Card>}
    </section>
  );
}
export default function RolePage({ v, only = '', onClose, onLost }) { // only：兼引路師的人從上方按鈕打開的那一段
  const roles = only ? [only] : v.roles;
  const box = useRef(null);
  useEffect(() => { box.current?.scrollTo(0, 0); }, [v.no, v.quiz]); // 換站、答對了：回到最上面，接著要做的事就在那裡
  return createPortal(
    <div ref={box} className="role-page paper-dots fixed inset-0 overflow-x-hidden overflow-y-auto overscroll-contain bg-sage px-3.5 text-line" data-role-page={roles.join()}>
      <div className="mx-auto flex max-w-[520px] flex-col gap-3">
        {roles.includes('memory') && !(v.quiz && roles.includes('observe')) && <Quiz v={v} />}
        {roles.includes('observe') && <Photos v={v} onLost={onLost} />}
        {roles.includes('memory') && <Story v={v} />}
        {only && <Btn css size="lg" className="w-full" onClick={onClose}>回到地圖</Btn>}
      </div>
    </div>, document.body);
}

/* 全隊積分：大家分工，分數是一起的 */
export function RoleTeam({ v, stateOf, face }) {
  return (
    <ul className="m-0 mt-1 flex list-none flex-col gap-2 p-0">
      {v.team.map((m) => (
        <li key={m.id} className="flex min-h-[70px] items-center gap-3 rounded-[22px] bg-white px-3 py-2">{face(m, 50)}
          <span className="min-w-0 flex-1"><b className="block truncate text-[18px]">{m.name}{m.me ? '（你）' : ''}</b><small className="block text-[14px] text-line-soft">{stateOf(m)}</small></span>
          <span className="flex flex-col items-end gap-1">{(m.roles || []).map((r) => <RoleTag key={r} role={r} />)}</span></li>
      ))}
    </ul>
  );
}
export { roleNames };
