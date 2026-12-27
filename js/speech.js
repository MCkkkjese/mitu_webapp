/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  用手機內建的中文語音唸出文字（Web Speech API，免音檔）；同一時間只會唸一段。
  say(文字, 唸完或被停掉時呼叫) → 這支手機不支援就回傳 false；hush() 停止
*/
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
let cur = null; // 留著參考：Chrome 會把沒人用的語音物件回收，唸到一半就停
export function hush() {
  const c = cur;
  cur = null;
  synth?.cancel();
  c?.done?.();
}
export function say(text, done) {
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return false;
  hush();
  const u = new SpeechSynthesisUtterance(text), vs = synth.getVoices();
  const v = vs.find((x) => /zh[-_]?TW/i.test(x.lang)) || vs.find((x) => /^(zh|cmn)/i.test(x.lang));
  if (v) u.voice = v;
  u.lang = v?.lang || 'zh-TW';
  const me = { u, done };
  u.onend = u.onerror = () => { if (cur === me) { cur = null; done?.(); } };
  cur = me;
  setTimeout(() => { if (cur === me) { synth.resume(); synth.speak(u); } }, 60);
  return true;
}
