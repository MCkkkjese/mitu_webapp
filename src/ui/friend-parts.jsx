/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  好友頁共用零件：大頭照、好友和獅仔的合照、從右邊滑進來的子頁
*/
import { useEffect, useRef, useState } from 'react';
import { RoundBtn } from './book';

// 3D 相關的程式在根目錄的 js/，需要時才載入，和遊戲地圖共用同一份
const load = (file) => import(/* @vite-ignore */ new URL(file, new URL('.', location.href)).href);
let sceneP, headP;
export const sceneLib = () => (sceneP ||= load('js/friend-scene.js').catch((e) => { sceneP = null; throw e; }));
const headLib = () => (headP ||= load('js/avatar-portrait.js').catch((e) => { headP = null; throw e; }));

export function useLions() { // 獅仔名稱、稀有度要等 3D 程式載好才查得到
  const [lib, setLib] = useState(null);
  useEffect(() => { let on = true; sceneLib().then((m) => on && setLib(m)).catch(() => {}); return () => { on = false; }; }, []);
  return lib;
}

export function Head({ look, size = 40 }) {
  const [url, setUrl] = useState('');
  const key = JSON.stringify(look);
  useEffect(() => { let on = true; headLib().then((m) => on && setUrl(m.portraitOf(look))).catch(() => {}); return () => { on = false; }; }, [key]);
  return <span className="block shrink-0 overflow-hidden rounded-full bg-lavender" style={{ width: size, height: size }}>{url && <img src={url} alt="" className="block size-full" />}</span>;
}

export function Scene({ friend, className = '' }) {
  const box = useRef(null);
  const [url, setUrl] = useState(''), [state, setState] = useState('wait');
  const key = JSON.stringify([friend.look, friend.lions, friend.pets]);
  useEffect(() => {
    let on = true;
    const go = () => sceneLib().then((m) => m.friendScene(friend.look, m.topLions(friend.lions, friend.pets)))
      .then((u) => { if (on) { setUrl(u); setState('ok'); } }).catch(() => on && setState('fail'));
    const io = new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: '160px' });
    io.observe(box.current);
    return () => { on = false; io.disconnect(); };
  }, [key]);
  return (
    <span ref={box} className={`relative block overflow-hidden rounded-[18px] bg-sky ${className}`} style={{ aspectRatio: '7 / 8' }}>
      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[38%] bg-[#BFD6C3]" />
      {url && <img src={url} alt="" draggable="false" className="absolute inset-0 size-full object-contain transition-opacity duration-300" />}
      {state !== 'ok' && <span className="absolute inset-0 grid place-items-center text-xs text-line-soft">{state === 'fail' ? '畫不出來' : '集合中…'}</span>}
    </span>
  );
}

export function Panel({ title, open, onClose, children }) {
  const [live, setLive] = useState(open), [shown, setShown] = useState(false);
  const el = useRef(null);
  useEffect(() => {
    if (open) {
      const from = document.activeElement;
      setLive(true);
      const t = setTimeout(() => { setShown(true); el.current?.querySelector('button')?.focus({ preventScroll: true }); }, 30);
      return () => { clearTimeout(t); from?.focus?.({ preventScroll: true }); };
    }
    setShown(false);
    const t = setTimeout(() => setLive(false), 300);
    return () => clearTimeout(t);
  }, [open]);
  if (!live) return null;
  return (
    <section ref={el} role="dialog" aria-modal="true" aria-label={title} data-glass-backdrop=""
      className={`paper-dots fixed inset-0 z-[45] overflow-x-hidden overflow-y-auto bg-sage pb-[calc(env(safe-area-inset-bottom)+124px)] text-line transition-transform duration-300 ease-out motion-reduce:transition-none ${shown ? 'translate-x-0' : 'translate-x-full'}`}>
      <header className="mx-auto flex max-w-[520px] items-center gap-3 px-4 pt-[calc(env(safe-area-inset-top)+14px)] pb-3">
        <RoundBtn label="返回" onClick={onClose}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></RoundBtn>
        <h2 className="m-0 min-w-0 truncate font-serif text-lg font-black">{title}</h2>
      </header>
      <div className="mx-auto flex max-w-[520px] flex-col gap-4 px-4">{children}</div>
    </section>
  );
}
