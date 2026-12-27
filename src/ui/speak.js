/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  聽故事（React 用；語音本體在 js/speech.js）：再按一次就停。
  const { speaking, speak, stop } = useSpeech();
*/
import { useCallback, useEffect, useState } from 'react';
import { hush, say } from '../../js/speech.js';

export function useSpeech() {
  const [speaking, setSpeaking] = useState('');
  const stop = useCallback(() => { hush(); setSpeaking(''); }, []);
  useEffect(() => stop, [stop]);
  const speak = useCallback((id, text) => {
    const ok = say(text, () => setSpeaking(''));
    if (ok) setSpeaking(id);
    return ok;
  }, []);
  return { speaking, speak, stop };
}
