/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  朗讀：用手機內建的中文語音（Web Speech API，免音檔、免費、不上傳）；同一時間只會唸一段。
  - 整篇拆成一句一句唸，才不會唸到一半被瀏覽器切掉，也才能暫停、從那一句繼續
  - 唸的人有 4 位（PERSONAS）：挑手機裡的男聲或女聲，再調快慢和高低；設定頁可以改，存在 mitu-settings 的 voice
    手機沒有男聲時，把女聲調低代替（whoIs 會說明）。也可以直接指定手機裡的某個聲音：voice = 'v:' + voiceURI
  read(代號, 文字, 狀態改變時呼叫) → 不支援就回傳 false；狀態 { id, state: 'play'｜'pause'｜'end'｜'stop', i }，i 是唸到第幾句
  pause()、resume()、hush()（停止）；say(文字, 唸完或被停掉時呼叫) 給短短一句用的
*/
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const PERSONAS = [
  { id: 'sunny', name: '小晴', role: '活力導覽員', g: 'f', rate: 1.12, pitch: 1.2, wave: 0.1, desc: '女聲，語調高、有精神' },
  { id: 'bro', name: '阿哲', role: '熱情大哥哥', g: 'm', rate: 1.1, pitch: 1.06, wave: 0.1, desc: '男聲，明快、像在跟你聊天' },
  { id: 'warm', name: '美惠姐', role: '溫柔說書人', g: 'f', rate: 0.94, pitch: 1, wave: 0.03, desc: '女聲，慢一點、好入睡的語氣' },
  { id: 'uncle', name: '老街阿伯', role: '巷口講古', g: 'm', rate: 0.86, pitch: 0.84, wave: 0.05, desc: '男聲，低沉、慢慢講' },
];
const MALE = /yun(jhe|xi|jian|yang|ze|xia|feng|hao|jie|ye)|雲哲|云哲|云希|云健|云扬|云泽|云夏|zhiwei|志威|kangkang|康康|danny|-ct[de]-|\bmale\b|男/i;
const FEMALE = /hsiao|xiao|曉|晓|hanhan|涵|yating|雅婷|mei-?jia|美佳|美嘉|ting-?ting|婷婷|li-?mu|yaoyao|瑤瑤|瑶瑶|huihui|慧慧|google|-ctc-|female|女/i;
export const genderOf = (v) => (MALE.test(`${v.name} ${v.voiceURI}`) && !/female/i.test(v.name) ? 'm' : FEMALE.test(`${v.name} ${v.voiceURI}`) ? 'f' : '');
const isTw = (v) => /zh[-_]?(hant[-_]?)?tw|cmn[-_]?(hant[-_]?)?tw/i.test(v.lang);
// 手機裡的國語聲音：台灣口音在前，自然一點的在前；粵語不算
export function voices() {
  const nice = (v) => (isTw(v) ? 0 : 4) + (/natural|neural|premium|enhanced|online/i.test(v.name) ? 0 : 1);
  return (synth?.getVoices?.() || []).filter((v) => /^(zh|cmn)/i.test(v.lang) && !/hk|mo|yue/i.test(v.lang) && !/liaoning|shaanxi|東北|陝西/i.test(`${v.lang} ${v.name}`)).sort((a, b) => nice(a) - nice(b));
}
export const canSpeak = () => !!synth && typeof SpeechSynthesisUtterance !== 'undefined';
export function onVoices(fn) { synth?.addEventListener?.('voiceschanged', fn); return () => synth?.removeEventListener?.('voiceschanged', fn); }
synth?.getVoices?.(); // 先叫一次，瀏覽器才會開始載入聲音清單

export function myVoice() { try { return JSON.parse(localStorage.getItem('mitu-settings') || '{}').voice || 'sunny'; } catch (e) { return 'sunny'; } }
// 這個選擇實際會用哪個聲音：{ voice, rate, pitch, wave, note }
export function whoIs(id = myVoice()) {
  const all = voices();
  if (id.startsWith('v:')) { const voice = all.find((v) => v.voiceURI === id.slice(2)); if (voice) return { voice, rate: 1.04, pitch: 1.05, wave: 0.06, note: '' }; }
  const p = PERSONAS.find((x) => x.id === id) || PERSONAS[0], same = all.filter((v) => genderOf(v) === p.g), tw = same.filter(isTw), pool = tw.length ? tw : same, second = p.id === 'warm' || p.id === 'uncle';
  if (pool.length) return { voice: (second && pool[1]) || pool[0], rate: p.rate, pitch: p.pitch, wave: p.wave, note: tw.length ? '' : '這支手機的這個聲音是大陸口音' };
  const any = all[0] || null, low = p.g === 'm';
  return { voice: any, rate: p.rate, pitch: any && !genderOf(any) && !low ? p.pitch : low ? p.pitch * 0.68 : p.pitch * 1.2, wave: p.wave, note: !any ? '這支手機還沒有中文聲音' : low ? '這支手機沒有中文男聲，先把聲音調低代替' : '' };
}

// 拆句：接起來會和原文一模一樣（畫面要標示唸到哪一句）
export function sentences(text) {
  const out = [];
  for (const s of String(text || '').match(/[^。！？!?；;\n]+[。！？!?；;\n]*[」』）)”]*|[。！？!?；;\n]+/g) || []) {
    if (s.length <= 64) { out.push(s); continue; }
    let cur = '';
    for (const c of (s.match(/[^，,、：:]*[，,、：:]+|[^，,、：:]+/g) || [s]).flatMap((x) => (x.length > 90 ? x.match(/[\s\S]{1,60}/g) : [x]))) { if (cur && cur.length + c.length > 56) { out.push(cur); cur = ''; } cur += c; }
    if (cur) out.push(cur);
  }
  for (let i = out.length - 1; i > 0; i--) if (out[i].trim().length < 4) out.splice(i - 1, 2, out[i - 1] + out[i]);
  return out;
}

let job = null, live = null; // live：留著參考，Chrome 會把沒人用的語音物件回收，唸到一半就停
const tell = (state) => { if (job) { job.state = state; job.on?.({ id: job.id, state, i: job.i }); } };
const quiet = () => { const l = live; live = null; clearTimeout(l?.guard); clearTimeout(l?.start); synth?.cancel(); };
function next(gap = 0) {
  const me = job;
  if (!me || me.state !== 'play') return;
  if (me.i >= me.parts.length) { const on = me.on; job = null; on?.({ id: me.id, state: 'end', i: -1 }); return; }
  const s = me.parts[me.i], words = s.replace(/[「」『』《》（）()…]/g, ' ').trim();
  if (!/[\p{L}\p{N}]/u.test(words)) { me.i++; next(); return; }
  const u = new SpeechSynthesisUtterance(words), w = me.who, up = /[！!]/.test(s) ? 1.2 : /[？?]/.test(s) ? 1 : me.i % 3 === 0 ? 0.5 : me.i % 3 === 1 ? -0.5 : 0; // 每句高低不一樣，才不會平平的
  if (w.voice) u.voice = w.voice;
  u.lang = w.voice?.lang || 'zh-TW'; u.volume = 1; u.rate = w.rate * (/[！!]/.test(s) ? 1.04 : 1); u.pitch = Math.max(0.3, Math.min(2, w.pitch + w.wave * up));
  const l = { u }; let over = false;
  const done = (e) => {
    if (over || live !== l) return;
    over = true; clearTimeout(l.guard);
    if (e?.type === 'error' && !['interrupted', 'canceled'].includes(e.error) && ++me.bad >= 2) { const on = me.on; live = null; job = null; on?.({ id: me.id, state: 'stop', i: -1, error: e.error || 'error' }); return; }
    if (e?.type !== 'error') me.bad = 0;
    live = null; me.i++; next(140);
  };
  u.onend = u.onerror = done;
  live = l;
  l.start = setTimeout(() => {
    if (live !== l) return;
    tell('play');
    synth.resume(); synth.speak(u);
    l.guard = setTimeout(() => { if (live === l) { synth.cancel(); done(); } }, 6000 + (words.length * 420) / w.rate); // 有些手機唸完不會通知，等太久就接下一句
  }, gap);
}
export function read(id, text, on, { who } = {}) {
  if (!canSpeak()) return false;
  hush();
  let parts = Array.isArray(text) ? text : sentences(text);
  if (parts.length > 1 && /…$/.test(parts.at(-1))) parts = parts.slice(0, -1); // 資料本身沒寫完的最後半句不唸
  job = { id, parts, i: 0, on, who: whoIs(who), state: 'play', bad: 0 };
  next(60);
  return true;
}
export function pause() { if (job?.state !== 'play') return; quiet(); tell('pause'); }
export function resume() { if (job?.state !== 'pause') return; job.state = 'play'; job.who = whoIs(); tell('play'); next(60); } // 從停下來的那一句開頭繼續
export const reading = () => (job ? { id: job.id, state: job.state, i: job.i, n: job.parts.length } : null);
export function hush() { const j = job; job = null; quiet(); j?.on?.({ id: j.id, state: 'stop', i: -1 }); }
export function say(text, done, opt) { return read('say', text, (s) => { if (s.state === 'end' || s.state === 'stop') done?.(); }, opt); }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); // 切走或關螢幕：先停在這一句，回來按「繼續念」
