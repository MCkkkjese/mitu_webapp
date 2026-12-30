/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  第一次進來的流程（登入之後、主頁地圖上）：歡迎 → 送原版小獅仔 → 一步一步帶著點的操作教學 → 抽一隻獅仔
  - 誰會看到：window.mituKeep.needTour()（js/game.js）說是新玩家的人；設定頁「重看操作教學」（index.html?tour=1）誰都能再看
  - 教學每一步把一個地方打亮：tap 的步驟要真的點那裡（頁面跟著換），其他的按「下一步」；亮起來以外的地方點不到
  - 送的獅仔記在存檔的 save.starter（1 拿到原版、2 抽過了），看完或跳過記在 save.tour；跳過教學一樣拿得到獅仔
  - 要改內容就改 STEPS：at 要打亮的元素、tap 要不要真的點、done 點完的樣子、ready 先把畫面準備好、skip 這一步不用做、after 按下一步之後做什麼
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import { Btn, Card } from './book';

const $ = (s, root = document) => root?.querySelector(s) || null;
const keep = () => window.mituKeep;
const tabNow = () => (location.hash.match(/tab=(\w+)/) || [])[1] || 'map';
const goTab = (v) => { if (tabNow() !== v) dispatchEvent(new CustomEvent('mitu-switch-tab', { detail: v })); };
const tab = (label) => $(`.mitu-tabbar [role=radio][aria-label="${label}"]`);
const inFrame = (title, s) => { try { return $(s, $(`iframe[title="${title}"]`)?.contentDocument); } catch (e) { return null; } };
const tile = (name) => [...document.querySelectorAll('[role=dialog][aria-label="獅仔的家"] button')].find((b) => b.querySelector('b')?.textContent === name) || null;
const lionBox = () => $('#gmGroupLion'), lionBtn = () => $('[aria-controls=gmGroupLion]');
const asking = () => document.body.classList.contains('playask-open');
const toMap = () => { goTab('map'); window.mituPage?.(null); if (asking()) window.mituOpenPlay?.(); };

const STEPS = [
  { ready: toMap, at: () => ({ left: innerWidth / 2 - 100, top: innerHeight * 0.47 - 100, width: 200, height: 200 }), t: '你走，小人就跟著走', d: '單指拖一拖可以轉方向，兩指可以放大、縮小地圖。' },
  { at: () => $('.gm-home-top [data-status]'), t: '這裡看你今天的成果', d: '走了幾步、省了多少碳，右邊是金幣和撿到的菸蒂、保特瓶。' },
  { at: () => $('[data-move-btn]'), t: '換交通方式', d: '走路、單車、捷運、公車都可以。出發前按這裡換一下，省的碳才會算進來。' },
  { at: () => $('[data-ai-btn]'), t: '不知道去哪？問謎途 AI', d: '先選找店家還是地標任務，再點種類或直接打字，AI 就在地圖上刷出來。' },
  { tap: 1, at: lionBtn, done: () => lionBox()?.hidden === false, t: '來看看我住哪裡', d: '獅仔的事都在這顆按鈕裡。' },
  { tap: 1, ready: () => { if (lionBox()?.hidden) lionBtn()?.click(); }, at: () => $('#gmPetsBtn'), done: () => !!$('[aria-label="獅仔的家"]'), t: '打開「我的獅仔」', d: '另外兩顆：派獅仔去撿東西、叫大家集合。' },
  { tap: 1, skip: () => !keep().save.buddyList.includes('classic'), at: () => tile('原版小獅仔'), done: () => !!tile('雞蛋糕'), t: '點我一下', d: '點哪一隻，就照顧哪一隻。' },
  { tap: 1, skip: () => !(keep().save.snacks.cake > 0) || !tile('雞蛋糕'), at: () => tile('雞蛋糕'), t: '我肚子餓了', d: '餵我吃一塊雞蛋糕吧！' },
  { skip: () => !$('[role=progressbar][aria-label="吃飽"]'), at: () => $('[role=progressbar][aria-label="吃飽"]')?.closest('.p-3\\.5'), t: '把我養大', d: '吃飽、健康、裝備三條都滿，我就會升級。你走越多路，我越健康。', after: () => window.mituPage?.(null) },
  { tap: 1, ready: () => window.mituPage?.(null), at: () => tab('活動'), done: () => tabNow() === 'mission', t: '接著看「活動」', d: '每天有什麼可以做，都在這一頁。' },
  { ready: () => goTab('mission'), at: () => inFrame('任務與活動', '[role=radiogroup]'), t: '任務、活動和通知', d: '每天的小任務、地圖上的地標任務、官方活動，從這一排切換。' },
  { tap: 1, at: () => tab('好友'), done: () => tabNow() === 'friends', t: '再來看「好友」', d: '謎途可以一個人玩，也可以找朋友一起。' },
  { ready: () => goTab('friends'), at: () => inFrame('好友', '[role=radiogroup]'), t: '和朋友一起走', d: '掃對方的條碼就能加好友，看彼此這週走了多少、最近的動態。' },
  { tap: 1, at: () => tab('個人'), done: () => tabNow() === 'me', t: '這裡是你自己的頁面', d: '點「個人」看看。' },
  { ready: () => goTab('me'), at: () => inFrame('個人', 'button[aria-label="設定"]'), t: '設定在右上角', d: '想改暱稱、換造型就來這一頁。忘記怎麼玩，也可以從設定重看教學。' },
  { tap: 1, at: () => tab('地圖'), done: () => tabNow() === 'map', t: '回到地圖', d: '最後一件事，也是最重要的。' },
  { tap: 1, ready: () => goTab('map'), at: () => $('.mitu-tabbar [aria-label="開始遊戲"]'), done: asking, t: '按「開始」出發', d: '準備好出門的時候，就按這一顆。' },
  { ready: () => { if (!asking()) window.mituOpenPlay?.(); }, at: () => $('.mitu-ask'), t: '自己開，或加入朋友', d: '「開始遊戲」選玩法，一個人或組隊都可以；朋友已經開好了，就按「加入遊戲」掃他的條碼。' }, // 選單由 toMap() 收掉
];

const rectOf = (el) => { // 打亮的範圍：比元素大一圈
  if (!el) return null;
  const r = el.getBoundingClientRect ? el.getBoundingClientRect() : el;
  if (!r.width || !r.height) return null;
  const pad = el.getBoundingClientRect ? 6 : 0, left = Math.max(4, r.left - pad), top = Math.max(4, r.top - pad);
  return { left, top, width: Math.min(innerWidth - 4, r.left + r.width + pad) - left, height: Math.min(innerHeight - 4, r.top + r.height + pad) - top, r: el.getBoundingClientRect ? Math.min(30, (r.height + 12) / 2) : 100 };
};
const same = (a, b) => a === b || (a && b && ['left', 'top', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) < 0.6));

function Guide({ pic, onEnd }) {
  const [i, setI] = useState(0), [hole, setHole] = useState(null), [seen, setSeen] = useState(false), moving = useRef(false), s = STEPS[i];
  const next = useCallback(() => {
    let n = i + 1;
    while (STEPS[n]?.skip?.()) n++;
    if (n >= STEPS.length) onEnd(); else { setSeen(false); setI(n); }
  }, [i, onEnd]);
  useEffect(() => {
    let scrolled = false, t = 0;
    const from = Date.now();
    moving.current = false;
    s.ready?.();
    const go = (ms) => { if (moving.current) return; moving.current = true; t = setTimeout(next, ms); };
    const look = () => {
      if (moving.current) return;
      const el = s.at();
      if (el?.scrollIntoView && !scrolled) { scrolled = true; el.scrollIntoView({ block: 'nearest' }); }
      const r = rectOf(el);
      setHole((old) => (same(old, r) ? old : r));
      if (r) setSeen(true);
      else if (Date.now() - from > 5000) { if (s.tap) go(0); else setSeen(true); } // 找不到要點的地方：不要卡住
      if (s.tap && s.done?.()) go(350);
    };
    look();
    const loop = setInterval(look, 120);
    const onClick = (e) => { if (s.tap && !s.done && s.at()?.contains?.(e.target)) go(1300); }; // 沒有換畫面的（餵點心）：等動畫播完
    addEventListener('click', onClick, true);
    return () => { clearInterval(loop); clearTimeout(t); removeEventListener('click', onClick, true); };
  }, [i]); // eslint-disable-line react-hooks/exhaustive-deps

  const low = hole && hole.top + hole.height / 2 > innerHeight / 2; // 打亮的地方在下半邊：說明放上面
  const place = !hole ? { top: '40%' } : low ? { bottom: innerHeight - hole.top + 14 } : { top: hole.top + hole.height + 14 };
  return (
    <div className="tour pointer-events-none fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="操作教學">
      {hole && <div className={`tour-hole ${s.tap ? 'is-tap' : ''}`} style={{ left: hole.left, top: hole.top, width: hole.width, height: hole.height, borderRadius: hole.r }} />}
      {/* 擋住其他地方：要點的步驟只留打亮的那一塊 */}
      {hole && s.tap ? [[0, 0, innerWidth, hole.top], [0, hole.top + hole.height, innerWidth, innerHeight], [0, hole.top, hole.left, hole.height], [hole.left + hole.width, hole.top, innerWidth, hole.height]]
        .map(([left, top, width, height], k) => <div key={k} className="pointer-events-auto absolute" style={{ left, top, width, height }} />) : <div className={`pointer-events-auto absolute inset-0 ${hole ? '' : 'bg-[rgba(24,34,28,.55)]'}`} />}
      {seen && (
        <div key={i} className="tour-say pointer-events-auto absolute inset-x-4 mx-auto max-w-[420px]" style={place}>
          <Card css tint={0.96} className="p-4 text-line">
            <div className="flex items-start gap-3">
              {pic && <img src={pic} alt="" className="-mt-1 size-16 shrink-0 object-contain" />}
              <div className="min-w-0 flex-1" aria-live="polite"><b className="block font-serif text-[19px] leading-snug font-black">{s.t}</b><p className="m-0 mt-1 text-[15px] leading-relaxed">{s.d}</p></div>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <button type="button" onClick={onEnd} className="min-h-11 shrink-0 border-0 bg-transparent px-1 text-[14px] font-bold text-line-soft">跳過教學</button>
              <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-line/10" role="progressbar" aria-label="教學進度" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1}><i className="block h-full rounded-full bg-forest transition-[width] duration-300" style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} /></span>
              {s.tap ? <b className="shrink-0 py-2.5 text-[15px] text-[#A83E2A]">點亮起來的地方</b> : <Btn css size="md" onClick={() => { s.after?.(); next(); }}>下一步</Btn>}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

const Full = ({ label, children }) => (
  <div className="tour paper-dots fixed inset-0 z-[80] grid place-items-center overflow-y-auto bg-sage px-6 text-center text-line" role="dialog" aria-modal="true" aria-label={label}
    style={{ paddingTop: 'calc(env(safe-area-inset-top) + 20px)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 20px)' }}><div className="w-full max-w-[400px]">{children}</div></div>
);
const Fog = ({ big, children }) => <span className={`tour-fog ${big ? 'is-big' : ''}`} aria-hidden="true"><i /><i /><i /><b>{children}</b></span>;

const signedIn = () => { try { return sessionStorage.getItem('mitu-guest') === '1' || !!JSON.parse(localStorage.getItem('mitu-auth-user') || 'null')?.uid || /mitu_account=/.test(document.cookie); } catch (e) { return false; } };
const myName = () => { try { const n = JSON.parse(localStorage.getItem('mitu-profile') || 'null')?.name; return n && n !== '偵探' ? `，${n}` : ''; } catch (e) { return ''; } };
const again = new URLSearchParams(location.search).get('tour') === '1';

export default function Tour() {
  const [at, setAt] = useState(''), [pic, setPic] = useState(''), waiting = useRef(0); // '' 還沒開始、hi 歡迎、show 獅仔現身中、guide 教學、draw 抽獅仔
  useEffect(() => { // 開場動畫收掉、遊戲準備好、確定登入了才開始
    const t = setInterval(() => {
      if (document.getElementById('splash') || document.getElementById('entering') || !keep()?.needTour || !window.mituPage || !signedIn()) return;
      clearInterval(t);
      if (again) history.replaceState(null, '', location.pathname);
      if (sessionStorage.getItem('mitu-playing') === '1' || !(again || keep().needTour())) return;
      setAt('hi');
    }, 200);
    return () => { clearInterval(t); clearInterval(waiting.current); };
  }, []);
  useEffect(() => { document.body.classList.toggle('tour-on', !!at); }, [at]);

  const meet = (give, then) => { // 獅仔現身（js/game.js 的 #gmUnlock），關掉之後接著下一段
    if (!give()) { then(); return; }
    setAt('show');
    clearInterval(waiting.current);
    waiting.current = setInterval(() => { if (document.getElementById('gmUnlock')?.hidden !== false) { clearInterval(waiting.current); then(); } }, 200);
  };
  const guide = () => { try { setPic(keep().lionPic('classic') || ''); } catch (e) {} setAt('guide'); };
  const finish = () => { keep().tourDone(); setAt(''); keep().toast('準備好了，出門走走吧！'); };
  const endGuide = useCallback(() => { toMap(); if (keep().starter() < 2) setAt('draw'); else finish(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (at === 'hi') {
    const got = keep().starter() > 0;
    return (
      <Full label="歡迎來到謎途">
        <Fog big>？</Fog>
        <h1 className="m-0 mt-6 font-serif text-[28px] leading-tight font-black">{got ? '再帶你走一次' : `歡迎來到謎途${myName()}`}</h1>
        <p className="mx-auto mt-3 mb-7 max-w-[300px] text-[17px] leading-relaxed [text-wrap:balance]">{got ? '小獅仔會帶你把每一頁都看過，大約一分鐘。' : '霧裡有一隻迷路的小獅仔在等你。帶牠回家，牠會教你怎麼玩。'}</p>
        <Btn css className="w-full" onClick={() => meet(() => keep().giveStarter(), guide)}>{got ? '開始' : '去找牠'}</Btn>
      </Full>
    );
  }
  if (at === 'guide') return <Guide pic={pic} onEnd={endGuide} />;
  if (at === 'draw') return (
    <Full label="抽一隻獅仔">
      <h1 className="m-0 font-serif text-[28px] leading-tight font-black">抽一隻新夥伴</h1>
      <p className="mt-3 mb-8 text-[17px] leading-relaxed [text-wrap:balance]">霧裡還躲著獅仔。選一團霧，看看是誰跟你回家。</p>
      <div className="grid grid-cols-3 gap-2">
        {['左邊', '中間', '右邊'].map((n) => <button key={n} type="button" aria-label={`${n}的霧`} onClick={() => meet(() => keep().drawStarter(), finish)} className="grid place-items-center border-0 bg-transparent p-0 text-line transition-transform active:scale-90"><Fog>？</Fog></button>)}
      </div>
    </Full>
  );
  return null;
}
