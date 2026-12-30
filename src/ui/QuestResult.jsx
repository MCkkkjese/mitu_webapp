/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  走完最後一站之後：地圖刷回原本的顏色＋全畫面慶祝（彩紙、光芒、大字）→ 第一頁 總分、排名、誰可以拿哪種獅仔 → 第二頁 獅仔登場（黑影抖動、放大、現身）
  - 資料是 window.mituTrip.view().result（js/trip.js 的 resultOf）；分數不夠時不放彩紙，告訴玩家還差幾分
  - 點一下可以跳過慶祝；手機設定「減少動態效果」時直接看結算
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Btn } from './book';
import { RESUME_URL, questById } from '../data/quest';
import { saveTrip, questTrip } from '../../js/trip.js';
import { leave } from '../data/leave';
import { roleNames } from '../../js/roles.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// 稀有度三種，顏色和圖鑑一樣（css/game.css 的 .gm-rar）：普通灰棕、稀有藍、非常稀有紫紅
const RAR = { very: '非常稀有', rare: '稀有', common: '普通' };
export const Rar = ({ t, big }) => (RAR[t] ? <span className={`gm-rar is-${t} ${big ? '!px-5 !py-1.5 !text-[17px]' : '!px-2.5 !py-1 !text-[13px]'}`}>{RAR[t]}{big ? '獅仔' : ''}</span> : null);

// 彩紙：從兩邊往中間噴，再慢慢飄下來。只有一塊畫布，4 秒後就停
export function Confetti() {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), W = innerWidth, H = innerHeight, k = Math.min(devicePixelRatio || 1, 2); cv.width = W * k; cv.height = H * k; g.scale(k, k);
    const C = ['#D8703F', '#F2C766', '#3E6B4F', '#C8402F', '#7FB2C4', '#FBF8F0'], R = Math.random, bits = Array.from({ length: 130 }, (_, i) => {
      const left = i % 2, late = i > 80 ? 0.5 : 0, a = (left ? -1 : -Math.PI + 1) + (R() - 0.5) * 0.7, v = 520 + R() * 560;
      return { x: left ? -10 : W + 10, y: H * 0.62, vx: Math.cos(a) * v * (W / 402), vy: Math.sin(a) * v, w: 7 + R() * 8, h: 5 + R() * 8, r: R() * 6, s: (R() - 0.5) * 12, c: C[i % C.length], t: late, round: R() < 0.25 };
    });
    let raf = 0, last = performance.now(), t = 0;
    const step = (now) => {
      const dt = Math.min(0.034, (now - last) / 1000); last = now; t += dt;
      g.clearRect(0, 0, W, H); g.globalAlpha = Math.max(0, Math.min(1, (4 - t) / 0.8));
      for (const b of bits) {
        if (t < b.t) continue;
        b.vx *= 1 - 1.5 * dt; b.vy = Math.min(190, b.vy * (1 - 1.1 * dt) + 900 * dt); b.x += b.vx * dt + Math.sin(t * 3 + b.r) * 0.7; b.y += b.vy * dt; b.r += b.s * dt;
        g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(b.r * 1.7)); g.fillStyle = b.c;
        if (b.round) { g.beginPath(); g.arc(0, 0, b.w / 2, 0, 7); g.fill(); } else g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        g.restore();
      }
      if (t < 4) raf = requestAnimationFrame(step); else g.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[3] size-full" />;
}

// 數字往上跑
function Count({ to, run }) {
  const [n, setN] = useState(still() ? to : 0);
  useEffect(() => {
    if (!run || still()) { if (run) setN(to); return undefined; }
    let raf = 0; const t0 = performance.now(), f = (t) => { const k = Math.min(1, (t - t0) / 900); setN(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [to, run]);
  return <>{n}</>;
}

/* 第二頁：獅仔登場。只有一個黑影在暗暗的舞台上，抖一下就放大一點，抖三次後光一閃才現身 */
const HOLD = 3.4;
function LionPage({ lion, why, mates, many, onExit }) {
  const k = window.mituKeep, cv = useRef(null), stage = useRef(null), box = useRef(null), [open, setOpen] = useState(false);
  useEffect(() => {
    box.current?.focus();
    const inst = still();
    try { stage.current = k.unlockStage(cv.current); stage.current.start(lion.id, null, inst ? { instant: true } : { hold: HOLD, calm: true }); } catch (e) { console.warn(e); }
    const l = inst ? [] : [0, 1.1, 2.2].map((s) => setTimeout(() => { k?.sfx('butt'); navigator.vibrate?.(s > 2 ? [50, 40, 90] : 45); }, s * 1000));
    l.push(setTimeout(() => { setOpen(true); k?.sfx(lion.tier === 'common' ? 'unlock' : 'level'); navigator.vibrate?.(lion.tier === 'very' ? [50, 50, 50, 50, 200] : 90); }, inst ? 0 : HOLD * 1000));
    return () => { l.forEach(clearTimeout); stage.current?.destroy(); stage.current = null; };
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="獲得獅仔" className={`ln-page is-${lion.tier} ${open ? 'is-open' : ''} absolute inset-0 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain text-center outline-none`}>
      {open && !still() && <Confetti />}
      <div className="relative mx-auto flex min-h-full max-w-[520px] flex-col items-center px-4 pt-[calc(env(safe-area-inset-top)+34px)] pb-[calc(env(safe-area-inset-bottom)+22px)]">
        <p className={`m-0 font-serif text-[28px] leading-tight font-black ${open ? 'text-line' : 'text-[#F6E3B8]'}`} role="status">{!open ? '是誰要跟你回家？' : lion.isNew ? '獅仔跟你回家了！' : '老朋友又來找你'}</p>
        <div className="relative my-auto grid h-[min(48vh,400px)] w-full place-items-center">
          <span className="ln-floor" aria-hidden="true" />
          {open && <><span className="ln-rays" aria-hidden="true" /><span className={`qr-glow is-${lion.tier} !size-[340px]`} aria-hidden="true" /></>}
          <span className={`relative z-[2] block ${open ? 'qr-pop' : 'ln-egg'}`}><canvas ref={cv} className="block size-[min(78vw,330px)] touch-none" aria-hidden="true" /></span>
          {open && <span className="ln-flash" aria-hidden="true" />}
        </div>
        {open ? <div className="qr-name"><Rar t={lion.tier} big /><h2 className="m-0 mt-2.5 font-serif text-[32px] leading-tight font-black">{lion.name}</h2><p className="m-0 mt-1.5 text-[16px]">{why}</p>
          {lion.demo && <p className="m-0 mt-1.5 text-[14px] font-bold text-[#A3441A]">示範模式：不會真的收進圖鑑</p>}</div> : <div className="h-[128px]" />}
        {open && many && mates.length > 0 && <section className="qr-name mt-6 w-full"><h3 className="m-0 mb-2 text-[18px] font-black">隊友的獅仔</h3><div className={`grid gap-2.5 ${mates.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>{mates.map((m, i) => <MateLion key={m.id} m={m} i={i} />)}</div></section>}
        {open && <Btn css className="qr-name mt-6 !h-15 w-full !text-[19px]" onClick={onExit}>帶牠回家</Btn>}
      </div>
    </div>
  );
}
// 隊友的：小一號，一隻接一隻從黑影變出來。還沒收到牠是誰之前，一直是黑影
function MateLion({ m, i }) {
  const k = window.mituKeep, st0 = m.lion && k?.style(m.lion), [st, setSt] = useState('wait'), open = st === 'open', tier = st0 ? k.rarityOf(m.lion) : m.tier, pic = useMemo(() => k?.lionPic(st0 ? m.lion : 'classic') || '', [m.lion]);
  useEffect(() => { if (!st0) return undefined; if (still()) { setSt('open'); return undefined; } const a = setTimeout(() => setSt('shake'), 700 + i * 700), b = setTimeout(() => { setSt('open'); k.sfx('unlock'); }, 700 + i * 700 + 2600); return () => { clearTimeout(a); clearTimeout(b); }; }, [!!st0]);
  return (
    <div className="flex min-w-0 flex-col items-center rounded-3xl bg-white/85 px-2 pt-3 pb-3.5 text-center shadow-[0_6px_20px_rgba(35,48,42,.1)]">
      <b className="max-w-full truncate text-[16px]">{m.name}</b>
      <span className="relative my-1 grid size-[104px] place-items-center">
        {open && <span className={`qr-glow is-${tier} !size-[116px]`} aria-hidden="true" />}
        <img src={pic} alt="" className={`relative z-[1] size-[100px] ${st === 'shake' ? 'qr-egg' : open ? 'qr-pop' : 'scale-75'}`} style={open ? undefined : { filter: 'brightness(0) opacity(.85)' }} />
      </span>
      {open ? <span className="qr-name flex max-w-full flex-col items-center gap-1"><Rar t={tier} /><small className="max-w-full truncate text-[14px] font-bold">{st0.name.replace(/^[^・]+・/, '')}</small></span> : <small className="flex h-[52px] items-center text-[14px] text-line-soft">{st0 ? '快出來了…' : '等牠登場'}</small>}
    </div>
  );
}

const Crown = () => <svg viewBox="0 0 24 24" width="30" height="30" fill="#E0982B" stroke="#8A5D19" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true"><path d="M3 8l4.500 4L12 5l4.500 7L21 8l-1.800 10.500H4.800Z" /></svg>;
export const face = (m, size) => {
  const html = m.me && window.mituAvatar ? window.mituAvatar({ ...((JSON.parse(localStorage.getItem('mitu-profile') || 'null') || {}).look || {}), size, label: '' }) : '';
  return html ? <span className="grid place-items-center overflow-hidden rounded-full border-[3px] border-white bg-[#E4EFE6]" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: html }} />
    : <span className="grid place-items-center rounded-full border-[3px] border-white bg-forest font-black text-cream" style={{ width: size, height: size, fontSize: size * 0.42 }}>{[...m.name][0]}</span>;
};

// 頒獎台：第一名在中間
function Podium({ list }) {
  const top = list.slice(0, 3), order = top.length === 3 ? [1, 0, 2] : top.length === 2 ? [0, 1] : [0], tall = [104, 74, 54], tone = ['bg-[#F2C766]', 'bg-[#D9D5C8]', 'bg-[#DDB08A]'];
  return (
    <div className="flex items-end justify-center gap-2 px-1" aria-hidden="true">
      {order.map((i) => { const m = top[i], place = m.place - 1; return (
        <div key={m.id} className="flex w-[31%] max-w-[118px] flex-col items-center">
          {place === 0 ? <Crown /> : <span className="h-[30px]" />}
          {face(m, place === 0 ? 62 : 50)}
          <b className="mt-1 max-w-full truncate text-[15px]">{m.name}</b>
          <div className={`qr-rise mt-1 flex w-full flex-col items-center justify-start rounded-t-2xl pt-2 ${tone[Math.min(2, place)]}`} style={{ height: tall[Math.min(2, place)], animationDelay: `${0.25 + (2 - Math.min(2, place)) * 0.18}s` }}><b className="text-[24px] leading-none font-black">{m.place}</b><small className="mt-1 text-[14px] font-bold">{m.score} 分</small></div>
        </div>); })}
    </div>
  );
}

export default function QuestResult({ v, onAgain }) {
  const r = v.result, quest = v.kind === 'quest', many = r.team.filter((m) => !m.local).length > 1, party = r.won || !quest;
  const [page, setPage] = useState(false), [prize, setPrize] = useState(false), box = useRef(null), short = Math.max(0, r.goal - r.score);
  useEffect(() => {
    window.mituTripDone?.(party); // 地圖刷回原本的顏色
    if (party) window.mituKeep?.sfx('level');
    navigator.vibrate?.(party ? [60, 60, 60, 60, 160] : 60);
    const t = setTimeout(() => setPage(true), still() ? 0 : party ? 2900 : 1300);
    document.body.classList.add('qr-open');
    return () => { clearTimeout(t); document.body.classList.remove('qr-open'); dispatchEvent(new Event('mitu-result-closed')); };
  }, []);
  useEffect(() => { if (page) box.current?.focus(); }, [page]);
  const lion = r.lion, me = r.team.find((m) => m.me), mates = r.team.filter((m) => !m.me && !m.local);
  const why = r.together ? (lion?.tier === 'very' ? '全隊拿到八成以上的分數' : '大家一起走完了') : !many ? (lion?.tier === 'rare' ? '你拿到八成以上的分數，稀有獅仔想跟你回家' : '拿到八成以上的分數，會遇到稀有獅仔') : me?.tier === 'very' ? '你是這一隊的最高分' : me?.tier === 'rare' ? `你找到 ${me.found} 站` : '這次隊友找得比較快，還是有獅仔想跟你走';
  return createPortal(
    <div className="fixed inset-0 z-[65] overflow-hidden text-line" onClick={() => !page && setPage(true)} data-page={prize ? 2 : 1}>
      {party && !still() && <Confetti />}
      {!page && (
        <div className="absolute inset-0 z-[4] grid place-items-center" role="status">
          {party && <span className="qr-rays" aria-hidden="true" />}
          <div className="qr-title relative z-[4] text-center">
            <b className={`block font-serif text-[54px] leading-tight font-black ${party ? 'text-[#C2481F]' : 'text-line'}`}>{!quest ? '走完了！' : r.won ? '恭喜過關！' : '走完了'}</b>
            <span className="mt-2 inline-block rounded-full bg-cream px-5 py-1.5 text-[18px] font-black shadow-[0_6px_18px_rgba(35,48,42,.2)]">{v.title}</span>
          </div>
        </div>
      )}
      {prize && <LionPage lion={lion} why={why} mates={mates} many={many} onExit={() => window.mituExit?.()} />}
      {page && !prize && (
        <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="結算" className="qr-page paper-dots absolute inset-0 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain bg-cream outline-none">
          <div className="mx-auto max-w-[520px] px-4 pt-[calc(env(safe-area-inset-top)+22px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
            <header className="text-center">
              <p className="m-0 text-[15px] font-bold text-line-soft">{v.title}</p>
              <h2 className={`m-0 font-serif text-[34px] leading-tight font-black ${party ? 'text-[#C2481F]' : ''}`}>{!quest ? '這一趟走完了！' : r.won ? '恭喜過關！' : `還差 ${short} 分過關`}</h2>
              <p className="m-0 mt-3 flex items-baseline justify-center gap-1.5"><b className="text-[64px] leading-none font-black text-forest tabular-nums"><Count to={r.score} run={page} /></b><span className="text-[18px] font-bold text-line-soft">/ {r.max} 分</span></p>
              {quest && <div className="relative mx-auto mt-3 h-3.5 w-full max-w-[340px] rounded-full bg-line/12" role="img" aria-label={`過關分數 ${r.goal} 分`}><i className="qr-bar block h-full rounded-full bg-[#D8703F]" style={{ width: `${Math.min(100, (r.score / r.max) * 100)}%` }} /><span className="absolute -top-1 h-5.5 w-[3px] rounded bg-line" style={{ left: `${(r.goal / r.max) * 100}%` }} /><small className="absolute top-5 -translate-x-1/2 text-[13px] font-bold whitespace-nowrap" style={{ left: `${(r.goal / r.max) * 100}%` }}>過關 {r.goal} 分</small></div>}
            </header>

            {many && <section className={quest ? 'mt-12' : 'mt-7'}>
              {!r.together && <Podium list={r.team.filter((m) => !m.local)} />}
              <div className="rounded-3xl bg-white/80 px-4 py-1 shadow-[0_6px_20px_rgba(35,48,42,.1)]">
                {r.team.map((m) => (
                  <div key={m.id} className="flex min-h-14 items-center gap-3 border-0 border-b border-solid border-line/10 last:border-b-0">
                    {r.together ? face(m, 42) : <b className="w-6 shrink-0 text-center text-[17px]">{m.local ? '' : m.place}</b>}
                    <span className="min-w-0 flex-1"><b className="block truncate text-[17px]">{m.name}{m.me ? '（你）' : ''}</b><small className="text-[13.5px] text-line-soft">{m.local ? '沒帶手機，一起走完' : r.together ? roleNames(m.roles) : `找到 ${m.found} 站`}</small></span>
                    {!m.local && !r.together && <b className="shrink-0 text-[18px] tabular-nums">{m.score} 分</b>}
                    <Rar t={m.tier} />
                  </div>
                ))}
              </div>
              {r.won && quest && <p className="m-0 mt-3 rounded-2xl bg-[#F2C766]/35 px-3.5 py-2.5 text-center text-[16px] leading-relaxed font-bold">{r.team[0]?.tier === 'very' ? '全隊拿到八成以上的分數，每個人都有非常稀有獅仔' : '每個人都有稀有獅仔。拿到八成以上的分數，會是非常稀有'}</p>}
            </section>}

            {quest && !r.won && <section className="mt-12 rounded-[28px] bg-white/80 p-5 text-center shadow-[0_6px_20px_rgba(35,48,42,.1)]"><b className="text-[18px]">獅仔還在等你</b><p className="m-0 mt-1.5 text-[16px] leading-relaxed">每到一站拍照就有 100 分；照片對不上，按「我在這裡，先過關」也有 40 分。只要每一站都不跳過，就一定會過關。</p></section>}

            {lion && !many && <p className="m-0 mt-12 flex items-center justify-center gap-2 rounded-2xl bg-[#F2C766]/35 px-3.5 py-3 text-[17px] font-bold">你可以拿到一隻<Rar t={me?.tier} />獅仔</p>}
            <section className="mt-5 rounded-3xl bg-white/80 px-4 py-2 shadow-[0_6px_20px_rgba(35,48,42,.1)]">
              {v.list.map((x) => <div key={x.no} className="flex min-h-11 items-center gap-3 border-0 border-b border-solid border-line/10 last:border-b-0"><b className="grid size-7 shrink-0 place-items-center rounded-full bg-sage text-[14px]">{x.no}</b><span className="min-w-0 flex-1 truncate text-[16px]">{x.name}</span><b className={`shrink-0 text-[16px] ${x.pts ? 'text-forest' : 'text-line-soft'}`}>{x.pts ? `+${x.pts}` : '跳過'}</b></div>)}
              {v.finalPts > 0 && <div className="flex min-h-11 items-center gap-3"><b className="grid size-7 shrink-0 place-items-center rounded-full bg-[#F6D58B] text-[14px]">謎</b><span className="flex-1 text-[16px]">最後的謎題</span><b className={`text-[16px] ${v.finalDone === 'ok' ? 'text-forest' : 'text-line-soft'}`}>{v.finalDone === 'ok' ? `+${v.finalPts}` : '沒有解'}</b></div>}
            </section>
            <div className="mt-6 flex flex-col gap-2.5">
              {quest && !r.won && v.room < 2 && <Btn css className="w-full" onClick={() => { saveTrip(questTrip(questById(v.quest))); leave(RESUME_URL); }}>再挑戰一次</Btn>}
              {!quest && <Btn css className="w-full" onClick={onAgain}>再走一趟</Btn>}
              {lion ? <div className="sticky bottom-0"><Btn css className="qc-next !h-15 w-full !text-[19px]" onClick={() => setPrize(true)}>下一頁：獲得獅仔</Btn></div> : <Btn css tone="cream" className="w-full" onClick={() => window.mituExit?.()}>回到地圖</Btn>}
            </div>
          </div>
        </div>
      )}
    </div>, document.body);
}
