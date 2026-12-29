/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  走完最後一站之後：地圖刷回原本的顏色＋全畫面慶祝（彩紙、光芒、大字）→ 結算畫面（總分、排名、每個人拿到的獅仔）
  - 資料是 window.mituTrip.view().result（js/trip.js 的 resultOf）；分數不夠時不放彩紙，告訴玩家還差幾分
  - 點一下可以跳過慶祝；手機設定「減少動態效果」時直接看結算
*/
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Btn } from './book';
import { RESUME_URL, questById } from '../data/quest';
import { saveTrip, questTrip } from '../../js/trip.js';
import { leave } from '../data/leave';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// 稀有度三種，顏色和圖鑑一樣（css/game.css 的 .gm-rar）：普通灰棕、稀有藍、非常稀有紫紅
const RAR = { very: '非常稀有', rare: '稀有', common: '普通' };
const Rar = ({ t, big }) => (RAR[t] ? <span className={`gm-rar is-${t} ${big ? '!px-5 !py-1.5 !text-[17px]' : '!px-2.5 !py-1 !text-[13px]'}`}>{RAR[t]}{big ? '獅仔' : ''}</span> : null);

// 彩紙：從兩邊往中間噴，再慢慢飄下來。只有一塊畫布，4 秒後就停
function Confetti() {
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

/* 獅仔登場：黑影＋問號，抖一下、放大一點，抖三次之後光一閃才現身。捲到看得見的時候才開始演 */
const HOLD = 2.6;
function useReveal(delay = 0, ready = true) {
  const ref = useRef(null), [st, setSt] = useState('wait'); // wait → shake → open
  useEffect(() => {
    if (st !== 'wait' || !ready) return undefined;
    let t = 0;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); t = setTimeout(() => setSt(still() ? 'open' : 'shake'), delay); } }, { threshold: 0.8 });
    io.observe(ref.current);
    return () => { io.disconnect(); clearTimeout(t); };
  }, [st, ready, delay]);
  useEffect(() => { if (st !== 'shake') return undefined; const t = setTimeout(() => setSt('open'), HOLD * 1000); return () => clearTimeout(t); }, [st]);
  return [ref, st];
}
function MyLion({ lion, why }) {
  const [ref, st] = useReveal(250), cv = useRef(null), stage = useRef(null), open = st === 'open';
  useEffect(() => { // 立體的：舞台一直是黑影，時間到自己換成彩色、跳一圈
    if (st === 'wait' || stage.current) return;
    try { stage.current = window.mituKeep.unlockStage(cv.current); stage.current.start(lion.id, null, st === 'open' ? { instant: true } : { hold: HOLD }); } catch (e) { console.warn(e); }
  }, [st, lion.id]);
  useEffect(() => () => { stage.current?.destroy(); stage.current = null; }, []);
  useEffect(() => {
    const k = window.mituKeep;
    if (st === 'shake') { const l = [0, 0.85, 1.7].map((s) => setTimeout(() => { k?.sfx('butt'); navigator.vibrate?.(40); }, s * 1000)); return () => l.forEach(clearTimeout); }
    if (open) { k?.sfx(lion.tier === 'common' ? 'unlock' : 'level'); navigator.vibrate?.(lion.tier === 'very' ? [50, 50, 50, 50, 200] : 90); }
    return undefined;
  }, [st]);
  return (
    <div ref={ref} role="status">
      <p className="m-0 text-[17px] font-black">{!open ? '是誰要跟你回家？' : lion.isNew ? '獅仔跟你回家了！' : '老朋友又來找你'}</p>
      <div className="relative grid h-[230px] place-items-center">
        {open && <><span className={`qr-glow is-${lion.tier}`} aria-hidden="true" /><span className={`qr-burst is-${lion.tier}`} aria-hidden="true" /></>}
        <span className={`relative z-[1] grid place-items-center ${st === 'shake' ? 'qr-egg' : open ? 'qr-pop' : 'scale-[.62]'}`}>
          <canvas ref={cv} className="block size-[210px] touch-none" aria-hidden="true" />
          {!open && <b className="absolute font-serif text-[84px] leading-none font-black text-[#F6D58B]" aria-hidden="true">？</b>}
        </span>
      </div>
      {open ? <div className="qr-name"><Rar t={lion.tier} big /><h3 className="m-0 mt-2 font-serif text-[26px] font-black">{lion.name}</h3><p className="m-0 mt-1 text-[15px] text-line-soft">{why}</p>
        {lion.demo && <p className="m-0 mt-2 text-[14px] font-bold text-[#A3441A]">展示模式：不會真的收進圖鑑</p>}</div> : <div className="h-[104px]" />}
    </div>
  );
}
// 隊友的：小一號，一隻接一隻登場。還沒收到牠是誰之前，一直是問號
function MateLion({ m, i }) {
  const k = window.mituKeep, st0 = m.lion && k?.style(m.lion), [ref, st] = useReveal(400 + i * 700, !!st0), open = st === 'open', tier = st0 ? k.rarityOf(m.lion) : m.tier, pic = useMemo(() => k?.lionPic(st0 ? m.lion : 'classic') || '', [m.lion]);
  return (
    <div ref={ref} className="flex min-w-0 flex-col items-center rounded-3xl bg-white/80 px-2 pt-3 pb-3.5 text-center shadow-[0_6px_20px_rgba(35,48,42,.1)]">
      <b className="max-w-full truncate text-[16px]">{m.name}</b>
      <span className="relative my-1 grid size-[104px] place-items-center">
        {open && <span className={`qr-glow is-${tier} !size-[116px]`} aria-hidden="true" />}
        <span className={`relative z-[1] grid place-items-center ${st === 'shake' ? 'qr-egg' : open ? 'qr-pop' : 'scale-75'}`}><img src={pic} alt="" className="size-[100px]" style={open ? undefined : { filter: 'brightness(0) opacity(.85)' }} />{!open && <b className="absolute font-serif text-[42px] leading-none font-black text-[#F6D58B]" aria-hidden="true">？</b>}</span>
      </span>
      {open ? <span className="qr-name flex max-w-full flex-col items-center gap-1"><Rar t={tier} /><small className="max-w-full truncate text-[14px] font-bold">{st0.name.replace(/^[^・]+・/, '')}</small></span> : <small className="flex h-[52px] items-center text-[14px] text-line-soft">{st0 ? '快出來了…' : '等牠登場'}</small>}
    </div>
  );
}

const Crown = () => <svg viewBox="0 0 24 24" width="30" height="30" fill="#E0982B" stroke="#8A5D19" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true"><path d="M3 8l4.500 4L12 5l4.500 7L21 8l-1.800 10.500H4.800Z" /></svg>;
const face = (m, size) => {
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
  const [page, setPage] = useState(false), box = useRef(null), short = Math.max(0, r.goal - r.score);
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
  const why = !many ? (lion?.tier === 'rare' ? '你拿到八成以上的分數，稀有獅仔想跟你回家' : '拿到八成以上的分數，會遇到稀有獅仔') : me?.tier === 'very' ? '你是這一隊的最高分' : me?.tier === 'rare' ? `你找到 ${me.found} 站` : '這次隊友找得比較快，還是有獅仔想跟你走';
  return createPortal(
    <div className="fixed inset-0 z-[65] overflow-hidden text-line" onClick={() => !page && setPage(true)}>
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
      {page && (
        <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="結算" className="qr-page paper-dots absolute inset-0 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-contain bg-cream outline-none">
          <div className="mx-auto max-w-[520px] px-4 pt-[calc(env(safe-area-inset-top)+22px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
            <header className="text-center">
              <p className="m-0 text-[15px] font-bold text-line-soft">{v.title}</p>
              <h2 className={`m-0 font-serif text-[34px] leading-tight font-black ${party ? 'text-[#C2481F]' : ''}`}>{!quest ? '這一趟走完了！' : r.won ? '恭喜過關！' : `還差 ${short} 分過關`}</h2>
              <p className="m-0 mt-3 flex items-baseline justify-center gap-1.5"><b className="text-[64px] leading-none font-black text-forest tabular-nums"><Count to={r.score} run={page} /></b><span className="text-[18px] font-bold text-line-soft">/ {r.max} 分</span></p>
              {quest && <div className="relative mx-auto mt-3 h-3.5 w-full max-w-[340px] rounded-full bg-line/12" role="img" aria-label={`過關分數 ${r.goal} 分`}><i className="qr-bar block h-full rounded-full bg-[#D8703F]" style={{ width: `${Math.min(100, (r.score / r.max) * 100)}%` }} /><span className="absolute -top-1 h-5.5 w-[3px] rounded bg-line" style={{ left: `${(r.goal / r.max) * 100}%` }} /><small className="absolute top-5 -translate-x-1/2 text-[13px] font-bold whitespace-nowrap" style={{ left: `${(r.goal / r.max) * 100}%` }}>過關 {r.goal} 分</small></div>}
            </header>

            {many && <section className={quest ? 'mt-12' : 'mt-7'}>
              <Podium list={r.team.filter((m) => !m.local)} />
              <div className="rounded-3xl bg-white/80 px-4 py-1 shadow-[0_6px_20px_rgba(35,48,42,.1)]">
                {r.team.map((m) => (
                  <div key={m.id} className="flex min-h-14 items-center gap-3 border-0 border-b border-solid border-line/10 last:border-b-0">
                    <b className="w-6 shrink-0 text-center text-[17px]">{m.local ? '' : m.place}</b>
                    <span className="min-w-0 flex-1"><b className="block truncate text-[17px]">{m.name}{m.me ? '（你）' : ''}</b><small className="text-[13.5px] text-line-soft">{m.local ? '沒帶手機，一起走完' : `找到 ${m.found} 站`}</small></span>
                    {!m.local && <b className="shrink-0 text-[18px] tabular-nums">{m.score} 分</b>}
                    <Rar t={m.tier} />
                  </div>
                ))}
              </div>
              <p className="m-0 mt-2 text-center text-[14px] text-line-soft">分數越高，遇到的獅仔越稀有</p>
            </section>}

            {lion && <section className={`relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#FFF6DC] to-[#F6E3B8] px-4 pt-4 pb-5 text-center ${many ? 'mt-5' : 'mt-12'}`}><MyLion lion={lion} why={why} /></section>}
            {lion && many && <section className="mt-5"><h3 className="m-0 mb-2 text-[18px] font-black">隊友的獅仔</h3><div className={`grid gap-2.5 ${mates.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>{mates.map((m, i) => <MateLion key={m.id} m={m} i={i} />)}</div></section>}
            {quest && !r.won && <section className="mt-12 rounded-[28px] bg-white/80 p-5 text-center shadow-[0_6px_20px_rgba(35,48,42,.1)]"><b className="text-[18px]">獅仔還在等你</b><p className="m-0 mt-1.5 text-[16px] leading-relaxed">每到一站拍照就有 100 分；照片對不上，按回報也有 40 分。只要每一站都不跳過，就一定會過關。</p></section>}

            <section className="mt-5 rounded-3xl bg-white/80 px-4 py-2 shadow-[0_6px_20px_rgba(35,48,42,.1)]">
              {v.list.map((x) => <div key={x.no} className="flex min-h-11 items-center gap-3 border-0 border-b border-solid border-line/10 last:border-b-0"><b className="grid size-7 shrink-0 place-items-center rounded-full bg-sage text-[14px]">{x.no}</b><span className="min-w-0 flex-1 truncate text-[16px]">{x.name}</span><b className={`shrink-0 text-[16px] ${x.pts ? 'text-forest' : 'text-line-soft'}`}>{x.pts ? `+${x.pts}` : '跳過'}</b></div>)}
              {v.finalPts > 0 && <div className="flex min-h-11 items-center gap-3"><b className="grid size-7 shrink-0 place-items-center rounded-full bg-[#F6D58B] text-[14px]">謎</b><span className="flex-1 text-[16px]">最後的謎題</span><b className={`text-[16px] ${v.finalDone === 'ok' ? 'text-forest' : 'text-line-soft'}`}>{v.finalDone === 'ok' ? `+${v.finalPts}` : '沒有解'}</b></div>}
            </section>
            <div className="mt-6 flex flex-col gap-2.5">
              {quest && !r.won && v.room < 2 && <Btn css className="w-full" onClick={() => { saveTrip(questTrip(questById(v.quest))); leave(RESUME_URL); }}>再挑戰一次</Btn>}
              {!quest && <Btn css className="w-full" onClick={onAgain}>再走一趟</Btn>}
              <Btn css tone={quest && r.won ? undefined : 'cream'} className="w-full" onClick={() => window.mituExit?.()}>{quest && r.won ? '太棒了，回到地圖' : '回到地圖'}</Btn>
            </div>
          </div>
        </div>
      )}
    </div>, document.body);
}
