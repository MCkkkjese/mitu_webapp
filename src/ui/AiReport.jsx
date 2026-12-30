/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  AI 小按鈕和 AI 整理的對話框（活動頁「今日成果」、個人頁）：和主頁的 AI 按鈕同一套（css/ai.css）
  <AiCard on={ai}>…</AiCard> 會變成 AI 樣子的卡片：從按下的 AI 按鈕刷一圈光出去，整張卡染成黑底稜鏡色；關掉時刷回按鈕
    make() 整理資料；children 是函式，收到 { report 整理好的內容（沒有就是平常的樣子）, thinking 思考中 }
  <AiChip onClick>AI 整理</AiChip>；<AiReport r={report} title=… /> 內容在 js/ai-day.js
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { aiLionSvg } from '../../js/ai-mark.js';
import { aiWash, aiThink } from '../../js/ai-wash.js';
import { Card } from './book';
import { GlassButton } from '../components/liquid-glass';
import { IconSteps, IconLandmark, IconPuzzle, IconLeaf } from './icons';

export const AiLion = ({ size = 48, className = '' }) => <span className={`contents ${className}`} dangerouslySetInnerHTML={{ __html: aiLionSvg(size) }} />; // 謎途 AI 的標誌（js/ai-mark.js）
export const AiChip = ({ children, className = '', ...rest }) => <GlassButton css material="tinted" size="md" className={`ai-chip ${className}`} {...rest}><AiLion size={29} />{children}</GlassButton>;

export function AiCard({ on, make, className = '', children }) {
  const [thinking, setThinking] = useState(false), [report, setReport] = useState(null), [tone, setTone] = useState(false), box = useRef(null), first = useRef(true);
  const chip = () => box.current.querySelector('.ai-chip[aria-expanded]');
  useEffect(() => { // 打開：一邊真的整理資料、一邊顯示思考中；關掉：先刷回去再收內容
    if (first.current) { first.current = false; if (!on) return undefined; }
    let live = true;
    if (on) {
      setThinking(true);
      Promise.all([Promise.resolve().then(make).catch(() => ({ list: [{ k: 'walk', t: '這次沒有整理成功，關掉再按一次。' }], tip: '' })), aiThink(box.current, 1000)]).then(([r]) => { if (live) { setThinking(false); setReport(r); } });
    } else {
      setThinking(false); const t = setTimeout(() => setTone(false), 440);
      aiWash(box.current, false, { from: chip() }).then((ok) => { clearTimeout(t); if (live) { setTone(false); if (ok) setReport(null); } });
    }
    return () => { live = false; };
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { // 內容放好、高度定了才刷，光圈才蓋得滿
    if (!report || !on) return undefined;
    const t = setTimeout(() => setTone(true), 380);
    aiWash(box.current, true, { from: chip() });
    return () => clearTimeout(t);
  }, [report]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Card css ref={box} className={`ai-card ai-paint ${tone ? 'is-ai-on' : ''} ${className}`}>{children({ report, thinking })}</Card>;
}
export const ThinkText = () => <span role="status">思考中<i className="ai-dots" aria-hidden="true"><b>.</b><b>.</b><b>.</b></i></span>;

const PIC = { walk: IconSteps, place: IconLandmark, done: IconPuzzle, leaf: IconLeaf };
export function AiReport({ r, title }) {
  return (
    <div className="ai-say" role="status" aria-live="polite">
      <b className="ai-say-t">{title}</b>
      {(
        <>
          <ul>{r.list.map((x, i) => { const I = PIC[x.k]; return <li key={x.t} style={{ animationDelay: `${0.35 + i * 0.12}s` }}><i><I size={20} /></i><span>{x.t}</span></li>; })}</ul>
          {r.tip && <p className="ai-say-tip" style={{ animationDelay: `${0.35 + r.list.length * 0.12}s` }}>{r.tip}</p>}
        </>
      )}
    </div>
  );
}
