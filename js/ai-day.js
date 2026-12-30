/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — AI 整理今天：把今天走的路線、步數、撿的垃圾、解的謎整理成幾句話（活動頁的「AI 整理」、個人頁的「AI 分析」）
  - 全部在這支手機上算，路線不會傳出去；每一句都來自真的紀錄，沒有的就不說
  - dayReport()：今天走去哪、經過哪些古蹟、做了什麼、下一步建議
  - meReport()：今天和平常比、連續走了幾天、最常去哪一類地方、快拿到的成就
*/
import { dayStats, dayKey, stepsOf } from './week.js';
import { sortPlace, likeById, distM } from './ai-pick.js';

const km = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.max(10, Math.round(m / 10) * 10)} 公尺`), num = (v) => Math.round(v).toLocaleString('en-US');
const DIRS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
const dirOf = (a, b) => DIRS[Math.round(((Math.atan2((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]) * 180) / Math.PI + 360) / 45) % 8];

// 路線旁邊 60 公尺內的古蹟，照經過的先後
export function passed(route, places, near = 60) {
  if (route.length < 2) return [];
  const xs = route.map((p) => p[0]), ys = route.map((p) => p[1]), pad = 0.0008, x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
  return places.filter((p) => p.lng > x0 && p.lng < x1 && p.lat > y0 && p.lat < y1)
    .map((p) => ({ p, i: route.findIndex((r) => distM(r, [p.lng, p.lat]) <= near) })).filter((o) => o.i >= 0).sort((a, b) => a.i - b.i).map((o) => o.p);
}

export function dayReport(save, route, places) {
  const d = dayStats(save), list = [], seen = passed(route, places);
  if (route.length > 1 && d.m >= 50) {
    const from = route[0], end = route.at(-1), far = route.reduce((a, p) => (distM(from, p) > distM(from, a) ? p : a), from), way = distM(from, far);
    list.push({ k: 'walk', t: way < 80 ? `今天在附近走了 ${km(d.m)}，約 ${num(d.steps)} 步。` : `今天往${dirOf(from, far)}邊走，最遠離出發的地方 ${km(way)}，${distM(from, end) < 150 ? '最後又走回來。' : '還在外面探險。'}全部走了 ${km(d.m)}，約 ${num(d.steps)} 步。` });
  } else if (d.m >= 50) list.push({ k: 'walk', t: `今天走了 ${km(d.m)}，約 ${num(d.steps)} 步。` });
  if (seen.length) list.push({ k: 'place', t: `路上經過 ${seen.length} 個古蹟：${seen.slice(0, 3).map((p) => p.n).join('、')}${seen.length > 3 ? '…' : '。'}` });
  const did = [d.stamps && `蓋了 ${d.stamps} 個紀念章`, d.puz && `解了 ${d.puz} 題`, d.quest && `完成 ${d.quest} 個地標任務`, d.trash && `撿了 ${d.trash} 個垃圾`, d.lion && `遇見 ${d.lion} 隻新獅仔`].filter(Boolean);
  if (did.length) list.push({ k: 'done', t: `你${did.join('、')}。` });
  const ride = [d.bike && `騎單車 ${km(d.bike)}`, d.mrt && `搭捷運 ${km(d.mrt)}`, d.bus && `搭公車 ${km(d.bus)}`].filter(Boolean);
  if (d.kg * 1000 >= 1) list.push({ k: 'leaf', t: `${ride.length ? `${ride.join('、')}，加上走路，` : '和開車比，'}今天省下 ${num(d.kg * 1000)} 公克碳。` });
  const tip = d.m < 50 ? '出門走 10 分鐘，大約就有 700 步。' : !d.trash ? '接下來可以找找路邊的菸蒂和保特瓶，走近就能撿。' : !d.puz ? '接下來可以找一間老店或古蹟，拍照答一題。' : d.m < 3000 ? `再走 ${km(3000 - d.m)}，今天就滿 3 公里了。` : '今天走很多了，記得喝水休息一下。';
  return { empty: !list.length, list: list.length ? list : [{ k: 'walk', t: '今天還沒有走路的紀錄。' }], tip };
}

export function meReport(save, next = [], now = new Date()) {
  const log = save?.walkLog || {}, back = (n) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n)), today = Number(log[back(0)]) || 0;
  const days = Array.from({ length: 7 }, (_, i) => Number(log[back(i + 1)]) || 0).filter((m) => m >= 50), avg = days.reduce((a, m) => a + m, 0) / (days.length || 1), list = [];
  if (days.length && today >= 50) { const r = Math.round((today / avg - 1) * 100); list.push({ k: 'walk', t: Math.abs(r) < 8 ? `今天走了 ${num(stepsOf(today))} 步，和你平常差不多。` : `今天走了 ${num(stepsOf(today))} 步，比平常${r > 0 ? '多' : '少'} ${Math.abs(r)}%。` }); }
  else if (today >= 50) list.push({ k: 'walk', t: `今天走了 ${num(stepsOf(today))} 步，是這一週第一次出門。` });
  else if (days.length) list.push({ k: 'walk', t: `今天還沒出門。你最近出門時，一天大約走 ${num(stepsOf(avg))} 步。` });
  let run = today >= 50 ? 1 : 0; while ((Number(log[back(today >= 50 ? run : run + 1)]) || 0) >= 50 && run < 35) run++;
  if (run >= 2) list.push({ k: 'done', t: `已經連續 ${run} 天出門走路。` });
  const kinds = {}; // 蓋過章的地方是哪一類
  for (const s of Object.values(save?.stamps || {})) for (const id of sortPlace({ k: s.k, n: s.n || '', t: s.t || '' })) kinds[id] = (kinds[id] || 0) + 1;
  const top = Object.entries(kinds).sort((a, b) => b[1] - a[1])[0], old = Object.values(save?.stamps || {}).filter((s) => s.k === 'heritage').length;
  if (top?.[1] >= 2) list.push({ k: 'place', t: `你最常去「${likeById(top[0]).name}」，蓋過 ${top[1]} 個章。` });
  else if (old >= 2) list.push({ k: 'place', t: `你去過 ${old} 個古蹟，很喜歡老地方。` });
  const goal = next.filter((a) => a.v > 0).sort((a, b) => b.v / b.to - a.v / a.to)[0] || next[0];
  return { empty: !list.length, list: list.length ? list : [{ k: 'walk', t: '紀錄還不多。多走幾天，AI 就能看出你喜歡去哪裡。' }], tip: goal ? `最快可以拿到的成就：「${goal.name}」，現在 ${Math.floor(goal.v * 10) / 10}／${goal.to}。` : '' };
}
