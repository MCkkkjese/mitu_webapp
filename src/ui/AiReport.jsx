/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  AI 小按鈕和 AI 整理的對話框（活動頁「今日成果」、個人頁）：和主頁的 AI 按鈕同一套紫金色
  <AiChip onClick>AI 整理</AiChip>；<AiReport make={() => dayReport(…)} /> 打開時才算，內容在 js/ai-day.js
*/
import { useEffect, useState } from 'react';
import { GlassButton } from '../components/liquid-glass';
import { IconSteps, IconLandmark, IconPuzzle, IconLeaf } from './icons';

export const Spark = ({ size = 22 }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true"><path d="M10 3.500c.9 4.700 2.300 6.100 7 7-4.700.9-6.100 2.300-7 7-.9-4.700-2.300-6.100-7-7 4.700-.9 6.100-2.300 7-7ZM18.500 14c.4 2.100 1 2.700 3 3.100-2 .4-2.600 1-3 3.100-.4-2.100-1-2.700-3-3.100 2-.4 2.600-1 3-3.100Z" /></svg>;
export const AiChip = ({ children, className = '', ...rest }) => <GlassButton css material="tinted" size="md" className={`ai-chip ${className}`} {...rest}><Spark size={19} />{children}</GlassButton>;

const PIC = { walk: IconSteps, place: IconLandmark, done: IconPuzzle, leaf: IconLeaf };
export function AiReport({ make, title }) {
  const [r, setR] = useState(null);
  useEffect(() => { let on = true; Promise.resolve(make()).then((x) => on && setR(x)).catch(() => on && setR({ list: [{ k: 'walk', t: '這次沒有整理成功，關掉再按一次。' }], tip: '' })); return () => { on = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ai-say" role="status" aria-live="polite">
      <b className="ai-say-t">{title}</b>
      {!r ? <p className="m-0 text-[15px]">整理中…</p> : (
        <>
          <ul>{r.list.map((x, i) => { const I = PIC[x.k]; return <li key={x.t} style={{ animationDelay: `${i * 0.12}s` }}><i><I size={20} /></i><span>{x.t}</span></li>; })}</ul>
          {r.tip && <p className="ai-say-tip" style={{ animationDelay: `${r.list.length * 0.12}s` }}>{r.tip}</p>}
        </>
      )}
    </div>
  );
}
