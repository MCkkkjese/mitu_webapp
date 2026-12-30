/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  AI 小按鈕和 AI 整理的對話框（活動頁「今日成果」、個人頁）：和主頁的 AI 按鈕同一套紫金色
  <AiCard on={ai}>…</AiCard> 會變成 AI 樣子的卡片：從按下的 AI 按鈕刷一圈光出去，整張卡染成翡翠綠；關掉時刷回按鈕
    children 是函式，收到 shown：false 平常、true 是 AI 的樣子（刷回去的時候內容先留著，刷完才收）
  <AiChip onClick>AI 整理</AiChip>；<AiReport make={() => dayReport(…)} /> 打開時才算，內容在 js/ai-day.js
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Card } from './book';
import { GlassButton } from '../components/liquid-glass';
import { IconSteps, IconLandmark, IconPuzzle, IconLeaf } from './icons';

export const Spark = ({ size = 22 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true"><path d="M10 3.500c.9 4.700 2.300 6.100 7 7-4.700.9-6.100 2.300-7 7-.9-4.700-2.300-6.100-7-7 4.700-.9 6.100-2.300 7-7ZM18.500 14c.4 2.100 1 2.700 3 3.100-2 .4-2.600 1-3 3.100-.4-2.100-1-2.700-3-3.100 2-.4 2.600-1 3-3.100Z" /></svg>;
export const AiChip = ({ children, className = '', ...rest }) => <GlassButton css material="tinted" size="md" className={`ai-chip ${className}`} {...rest}><Spark size={19} />{children}</GlassButton>;

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function AiCard({ on, className = '', children }) {
  const [shown, setShown] = useState(on), [tone, setTone] = useState(on), box = useRef(null), wash = useRef(null), ring = useRef(null), was = useRef(on);
  useLayoutEffect(() => {
    if (was.current === on) return undefined;
    was.current = on;
    if (on) setShown(true);
    if (still()) { setTone(on); setShown(on); return undefined; }
    const r = box.current.getBoundingClientRect(), b = (box.current.querySelector('.ai-chip[aria-expanded]') || box.current).getBoundingClientRect();
    const x = b.left + b.width / 2 - r.left, y = b.top + b.height / 2 - r.top, far = Math.hypot(Math.max(x, r.width - x), Math.min(innerHeight * 1.15, on ? r.height + 420 : r.height)); // 打開後卡片會變長，多刷一點
    const time = on ? 950 : 620, ease = on ? 'cubic-bezier(.45,.05,.35,1)' : 'cubic-bezier(.5,0,.3,1)', c = (v) => `circle(${v}px at ${x}px ${y}px)`;
    ring.current.style.cssText = `left:${x - far}px;top:${y - far}px;width:${far * 2}px;height:${far * 2}px`;
    const a = [wash.current.animate([{ clipPath: c(on ? 0 : far) }, { clipPath: c(on ? far : 0) }], { duration: time, easing: ease, fill: 'both' }),
      ring.current.animate(on ? [{ transform: 'scale(.04)', opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: 'scale(1.08)', opacity: 0 }] : [{ transform: 'scale(1.08)', opacity: 0 }, { opacity: 0.9, offset: 0.35 }, { transform: 'scale(.04)', opacity: 0 }], { duration: time, easing: ease, fill: 'both' })];
    const t = setTimeout(() => setTone(on), on ? 380 : time * 0.72); // 光掃過標題時字才換顏色
    a[0].onfinish = () => { if (on) for (const m of a) m.cancel(); else setShown(false); };
    return () => { clearTimeout(t); setTone(on); for (const m of a) m.cancel(); };
  }, [on]);
  return (
    <Card css ref={box} className={`ai-card ${tone ? 'is-ai-on' : ''} ${className}`}>
      <span className="ai-wash-box" aria-hidden="true"><span ref={wash} className="ai-wash" hidden={!shown}><i /><i /></span><span ref={ring} className="ai-ring" /></span>
      <div className="relative">{children(shown)}</div>
    </Card>
  );
}

const PIC = { walk: IconSteps, place: IconLandmark, done: IconPuzzle, leaf: IconLeaf };
export function AiReport({ make, title }) {
  const [r, setR] = useState(null);
  useEffect(() => { let on = true; Promise.resolve(make()).then((x) => on && setR(x)).catch(() => on && setR({ list: [{ k: 'walk', t: '這次沒有整理成功，關掉再按一次。' }], tip: '' })); return () => { on = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ai-say" role="status" aria-live="polite">
      <b className="ai-say-t">{title}</b>
      {!r ? <p className="m-0 text-[15px]">整理中…</p> : (
        <>
          <ul>{r.list.map((x, i) => { const I = PIC[x.k]; return <li key={x.t} style={{ animationDelay: `${0.35 + i * 0.12}s` }}><i><I size={20} /></i><span>{x.t}</span></li>; })}</ul>
          {r.tip && <p className="ai-say-tip" style={{ animationDelay: `${0.35 + r.list.length * 0.12}s` }}>{r.tip}</p>}
        </>
      )}
    </div>
  );
}
