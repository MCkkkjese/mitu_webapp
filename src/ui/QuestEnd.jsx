/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務在主頁玩時跳出來的兩塊：過關後的在地故事、走完全部的拼字謎題（只有設計過謎題的任務才有）
*/
import { useState } from 'react';
import { Btn } from './book';
import { Piece, StoryCard } from './quest-parts';
import { Sheet } from './NextStop';
import { toast } from './Toast';

export function StoryPanel({ s, onClose }) {
  return (
    <Sheet label="過關" onClose={onClose}>
      <div className="mb-3 flex items-center gap-3">{s.piece && <Piece piece={s.piece} i={s.no - 1} size={60} />}<div><p className="m-0 text-[15px] font-bold text-forest">過關！{s.piece ? '拿到碎片' : '找到了'} {s.no}／{s.total}</p><h2 className="m-0 font-serif text-2xl font-black">{s.name}</h2></div></div>
      <StoryCard id="stop" title="這裡的故事" text={s.text} src={s.src} />
      <Btn css className="mt-4 w-full" onClick={onClose}>{s.no < s.total ? '往下一站' : '走完了！'}</Btn>
    </Sheet>
  );
}

export function FinalPanel({ f, onClose, onDone }) {
  const right = f.pieces, [order, setOrder] = useState([2, 1, 3, 0].slice(0, right.length)), [sel, setSel] = useState(null), [ans, setAns] = useState(''), [miss, setMiss] = useState(0);
  // 兩個字的左半邊可能長得一樣（都是三點水），所以只看左右位置和右半邊是哪個字
  const joined = order.every((k, i) => right[k][1] === right[i][1] && (right[k][1] === 'L' || right[k][0] === right[i][0]));
  const tap = (i) => { if (sel === null) { setSel(i); return; } setOrder((o) => { const n = o.slice(); [n[sel], n[i]] = [n[i], n[sel]]; return n; }); setSel(null); };
  const submit = (e) => { e.preventDefault(); const a = ans.replace(/\s/g, ''); if (!a) return; if (f.answers.includes(a)) onDone(true); else { setMiss(miss + 1); setAns(''); toast('不是這兩個字，再拼拼看'); } };
  return (
    <Sheet label="最後的謎題" onClose={onClose}>
      <h2 className="m-0 text-center font-serif text-2xl font-black">最後的謎題</h2>
      <div className="mt-4 flex justify-center">{order.map((k, i) => <span key={i} style={{ marginLeft: i === 0 ? 0 : joined ? (i % 2 ? 0 : 14) : 8 }}><Piece piece={right[k]} i={k} size={74} join={joined} on={sel === i} onClick={joined ? undefined : () => tap(i)} /></span>)}</div>
      <p className="m-0 mt-2 text-center text-[15px] text-line-soft">{joined ? '拼好了！看出是哪兩個字了嗎？' : '點兩片碎片，就會交換位置'}</p>
      <p className="m-0 mt-4 text-center text-base font-bold">{f.q}</p>
      <form className="mt-3 flex gap-2" onSubmit={submit}>
        <input className="h-14 min-w-0 flex-1 rounded-2xl border border-line/15 bg-white px-3 text-center text-xl font-bold tracking-[6px] text-line" value={ans} maxLength={6} aria-label="輸入答案" placeholder="兩個字" onChange={(e) => setAns(e.target.value)} />
        <Btn css type="submit">送出</Btn>
      </form>
      {miss >= 2 && <p className="m-0 mt-3 rounded-2xl bg-sage p-3 text-base leading-relaxed">{f.hint}</p>}
      <button type="button" className="mt-2 min-h-11 w-full border-0 bg-transparent text-[15px] font-bold text-line-soft" onClick={() => onDone(false)}>不解了，直接完成</button>
    </Sheet>
  );
}
