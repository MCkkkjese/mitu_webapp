/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  AI 小按鈕和 AI 整理的對話框（活動頁「今日成果」、個人頁）：和主頁的 AI 按鈕同一套（css/ai.css）
  <AiCard on={ai}>…</AiCard> 會變成 AI 樣子的卡片：從按下的 AI 按鈕刷一圈光出去，整張卡染成黑底稜鏡色；關掉時刷回按鈕
    children 是函式，收到 shown：false 平常、true 是 AI 的樣子（刷回去的時候內容先留著，刷完才收）
  <AiChip onClick>AI 整理</AiChip>；<AiReport make={() => dayReport(…)} /> 打開時才算，內容在 js/ai-day.js
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { aiLionSvg } from '../../js/ai-mark.js';
import { aiWash } from '../../js/ai-wash.js';
import { Card } from './book';
import { GlassButton } from '../components/liquid-glass';
import { IconSteps, IconLandmark, IconPuzzle, IconLeaf } from './icons';

export const AiLion = ({ size = 48, className = '' }) => <span className={`contents ${className}`} dangerouslySetInnerHTML={{ __html: aiLionSvg(size) }} />; // 謎途 AI 的標誌（js/ai-mark.js）
export const AiChip = ({ children, className = '', ...rest }) => <GlassButton css material="tinted" size="md" className={`ai-chip ${className}`} {...rest}><AiLion size={29} />{children}</GlassButton>;

export function AiCard({ on, className = '', children }) {
  const [shown, setShown] = useState(on), [tone, setTone] = useState(on), box = useRef(null), was = useRef(on);
  useLayoutEffect(() => {
    if (was.current === on) return undefined;
    was.current = on;
    let live = true;
    if (on) setShown(true);
    const t = setTimeout(() => setTone(on), on ? 380 : 440); // 光掃過去時，裡面的格子才換顏色
    aiWash(box.current, on, { from: box.current.querySelector('.ai-chip[aria-expanded]'), grow: 420 }).then((ok) => { if (live && ok && !on) setShown(false); });
    return () => { live = false; clearTimeout(t); setTone(on); };
  }, [on]);
  return <Card css ref={box} className={`ai-card ai-paint ${tone ? 'is-ai-on' : ''} ${className}`}>{children(shown)}</Card>;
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
