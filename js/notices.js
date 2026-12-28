/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 通知的規則：什麼時候要通知什麼（沒有相依、不碰畫面，可以在 node 測試）
  每則：{ id 不重複, t 時間, k 種類, title, text, go 點了去哪一頁（map／friends／feed／act）, read }
  - 每日提醒：下午 2 點後還沒走路   - 每日總結：晚上 8 點後總結今天；沒打開就隔天補昨天的
  - 新活動、活動達標              - 好友：超越你、達成成就、加你為好友
  設定頁可以關（mitu-settings 的 tDaily、tAct、tRank、tFriend），晚上 10 點到早上 8 點不產生提醒
  現在只會出現在 App 裡的「通知」。手機推播要有伺服器定時送，之後接上時沿用這些規則
*/
import { dayKey, dayStats, weekKeys, weekWalk, stepsOf, co2Of } from './week.js';

const KEEP = 60, WEEK = 7 * 864e5;
const NEWS = { quest: (x) => `完成了地標任務「${x}」`, county: (x) => `點亮了${x}`, share: (x) => `達成成就「${x}」`, trip: (x) => `走完一趟平常探索，找到 ${x} 個古蹟` };
const n = (v) => v.toLocaleString('en-US');

function summary(s, when) {
  const bits = [s.puz && `解了 ${s.puz} 題`, s.butts && `撿了 ${s.butts} 根菸蒂`, s.stamps && `蓋了 ${s.stamps} 個章`, s.lion && `遇到 ${s.lion} 隻新獅仔`].filter(Boolean);
  return `${when}走了 ${n(s.steps)} 步，省下 ${co2Of(s.m).toFixed(2)} 公斤碳排${bits.length ? `，還${bits.join('、')}` : ''}。`;
}

// friends：[{ uid, name, week, weekM, news, since, byMe }]；activities：[{ id, title, area, areaName, fromMs, toMs, target, n }]
export function makeNotices({ save, friends = [], activities = [], settings = {}, box = {}, county = '', now = new Date() }) {
  const list = Array.isArray(box.list) ? box.list.slice() : [], st = { ahead: {}, seen: {}, ...(box.state || {}) }, has = new Set([...(st.done || []), ...list.map((x) => x.id)]);
  const on = (k) => settings[k] !== false, h = now.getHours(), quiet = settings.quiet !== false && (h >= 22 || h < 8), t = now.getTime();
  const add = (id, k, title, text, go) => { if (!has.has(id)) { has.add(id); list.push({ id, t, k, title, text, go }); } };
  const today = dayKey(now), yest = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));

  if (on('tDaily') && !quiet) {
    const a = dayStats(save, today), b = dayStats(save, yest), some = (s) => s.steps + s.butts + s.puz + s.stamps + s.lion > 0;
    if (h >= 14 && h < 20 && a.steps < 100) add(`walk-${today}`, 'walk', '今天還沒出門走走', '走一小段路，獅仔也想透透氣。', 'map');
    if (h >= 20 && some(a)) add(`sum-${today}`, 'sum', '今天的總結', summary(a, '今天'), 'today');
    if (some(b) && !has.has(`sum-${yest}`)) add(`sum-${yest}`, 'sum', '昨天的總結', summary(b, '昨天'), 'today');
  }
  for (const a of activities) {
    if (!on('tAct')) break;
    if (a.area && a.area !== 'all' && a.area !== county) continue; // 別的縣市的活動不吵你
    if (t >= a.fromMs && t <= a.toMs && a.n < a.target) add(`act-${a.id}`, 'act', `新活動：${a.title}`, `${a.areaName}一起參加，到 ${new Date(a.toMs).getMonth() + 1}/${new Date(a.toMs).getDate()} 結束。`, 'act');
    if (a.n >= a.target && t <= a.toMs + WEEK) add(`goal-${a.id}`, 'goal', `活動達標：${a.title}`, '大家一起完成目標了！', 'act');
  }

  const week = weekKeys(now)[0], mine = weekWalk(save, now).week;
  if (st.week !== week) { st.week = week; st.ahead = {}; }
  const known = new Set(friends.map((f) => f.uid));
  for (const k of Object.keys(st.seen)) if (!known.has(k)) { delete st.seen[k]; delete st.ahead[k]; }
  for (const f of friends) {
    const theirs = f.week === week ? f.weekM || 0 : 0;
    if (theirs > mine) { if (st.ahead[f.uid] && on('tRank')) add(`over-${f.uid}-${today}`, 'rank', `${f.name}超越你了`, `這週走了 ${n(stepsOf(theirs))} 步，比你多 ${n(Math.max(1, stepsOf(theirs - mine)))} 步。`, 'friends'); st.ahead[f.uid] = 0; }
    else if (mine > theirs) st.ahead[f.uid] = 1; // 記住目前是我領先，被追過時才通知
    if (!(f.uid in st.seen)) { // 第一次看到這位好友：只通知加好友，不翻舊帳
      st.seen[f.uid] = Math.max(0, ...f.news.map((x) => x.t));
      if (!f.byMe && on('tFriend') && t - f.since < WEEK) add(`pair-${f.uid}-${f.since}`, 'pair', `${f.name}和你成為好友了`, '掃了你的條碼。不認識的話，可以在好友資料裡解除。', 'friends');
      continue;
    }
    const fresh = f.news.filter((x) => NEWS[x.k] && x.t > st.seen[f.uid] && t - x.t < WEEK).sort((a, b) => b.t - a.t).slice(0, 3);
    if (on('tFriend')) for (const x of fresh) add(`news-${f.uid}-${x.t}`, 'friend', `${f.name}有好消息`, `${NEWS[x.k](x.x)}。`, 'feed');
    st.seen[f.uid] = Math.max(st.seen[f.uid], ...f.news.map((x) => x.t));
  }

  list.sort((a, b) => b.t - a.t);
  st.done = [...new Set([...(st.done || []), ...list.map((x) => x.id)])].slice(-300); // 通知被擠掉之後也不要再跳一次
  return { list: list.slice(0, KEEP), state: st };
}
export const unread = (box) => (box?.list || []).filter((x) => !x.read).length;
