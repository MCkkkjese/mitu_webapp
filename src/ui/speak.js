/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  聽故事（React 用；語音本體在 js/speech.js）：一句一句唸，可以暫停、繼續。
  const { speaking, paused, speak, pause, resume, stop } = useSpeech();   speaking：正在唸（或暫停中）的代號，沒有就是 ''
*/
import { useCallback, useEffect, useRef, useState } from 'react';
import { hush, pause, read, reading, resume } from '../../js/speech.js';

export function useSpeech() {
  const [at, setAt] = useState({ id: '', paused: false }), mine = useRef('');
  const stop = useCallback(() => { if (mine.current && reading()?.id === mine.current) hush(); mine.current = ''; setAt({ id: '', paused: false }); }, []);
  useEffect(() => stop, [stop]);
  const speak = useCallback((id, text) => {
    const ok = read(id, text, (s) => { const over = s.state === 'end' || s.state === 'stop'; if (over && mine.current === id) mine.current = ''; setAt(over ? { id: '', paused: false } : { id, paused: s.state === 'pause' }); });
    if (ok) { mine.current = id; setAt({ id, paused: false }); }
    return ok;
  }, []);
  return { speaking: at.id, paused: at.paused, speak, pause, resume, stop };
}
