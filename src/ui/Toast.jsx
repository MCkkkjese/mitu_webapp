/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  畫面下方的小提示：任何地方呼叫 toast('文字') 就會跳出來 2.2 秒
*/
import { useEffect, useState } from 'react';
import { Card } from './book';

let push = null;
export function toast(msg) { push?.(msg); }

export default function ToastHost() {
  const [msg, setMsg] = useState('');
  const [show, setShow] = useState(false);
  useEffect(() => {
    let t;
    push = (m) => { setMsg(m); setShow(true); clearTimeout(t); t = setTimeout(() => setShow(false), 2200); };
    return () => { push = null; clearTimeout(t); };
  }, []);
  return (
    <div role="status" aria-live="polite" data-glass-skip=""
      className={`fixed left-1/2 z-[80] -translate-x-1/2 transition-all duration-200 ${show ? 'opacity-100' : 'pointer-events-none translate-y-2 opacity-0'}`}
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 112px)' }}>
      {msg && <Card className="whitespace-nowrap px-4 py-2.5 text-base font-bold">{msg}</Card>}
    </div>
  );
}
