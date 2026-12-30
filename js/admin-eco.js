/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  管理員後台・減碳與獅仔（admin.html）：玩家一起走多遠、搭多少車、省多少碳、撿多少垃圾、獅仔養得怎樣
  資料是玩家的雲端存檔（最近更新的 100 位），換算方式和遊戲裡一樣（js/week.js）
*/
import { allCo2, dayStats, stepsOf, dayKey } from './week.js';
import { loftLv, LOFTS, petLv } from './my-lions.js';
import { columns, ranked, tiles, num } from './charts.js';
import { COUNTY_NAMES } from './avatar3d.js';

const $ = (id) => document.getElementById(id), add = (l, f) => l.reduce((a, x) => a + (Number(f(x)) || 0), 0);
export function renderEco(users) {
  const g = users.filter((u) => u.role !== 'merchant' && u.game).map((u) => u.game), days = Array.from({ length: 14 }, (_, i) => dayKey(new Date(Date.now() - (13 - i) * 864e5)));
  const per = days.map((d) => ({ day: d, s: g.map((x) => dayStats(x, d)) })), sum = (k) => add(per, (p) => add(p.s, (x) => x[k]));
  const lions = add(g, (x) => (Array.isArray(x.buddyList) ? x.buddyList.length : 0)), top = Math.max(0, ...g.flatMap((x) => Object.values(x.pets || {}).map((v) => petLv(Number(v) || 0))));
  tiles($('ecTiles'), [
    { name: '總共省下的碳', v: `${num(Math.round(add(g, allCo2)))} 公斤`, sub: `走路 ${num(Math.round(add(g, (x) => x.meters) / 1000))} 公里` },
    { name: '近 14 天搭捷運', v: `${num(Math.round(sum('mrt') / 1000))} 公里`, sub: `公車 ${num(Math.round(sum('bus') / 1000))} 公里・單車 ${num(Math.round(sum('bike') / 1000))} 公里` },
    { name: '撿到的垃圾', v: add(g, (x) => (x.buttsTotal || 0) + (x.bottlesTotal || 0)), sub: `菸蒂 ${num(add(g, (x) => x.buttsTotal))}・保特瓶 ${num(add(g, (x) => x.bottlesTotal))}` },
    { name: '帶回家的獅仔', v: lions, sub: top ? `最高養到 Lv.${top}` : '還沒有人開始養' },
  ]);
  columns($('ecSteps'), { title: '每天大家一起走幾步', unit: '步', rows: per.map((p) => ({ day: p.day, v: stepsOf(add(p.s, (x) => x.m)) })) });
  const city = {};
  for (const x of g) for (const d of days) for (const k of ['b', 'p']) for (const [c, v] of Object.entries(x.dayLog?.[d]?.[k] || {})) if (COUNTY_NAMES[c]) city[c] = (city[c] || 0) + (Number(v) || 0);
  ranked($('ecTrash'), { title: '哪個縣市撿最多垃圾', unit: '個', note: '近 14 天，菸蒂加保特瓶', head: ['縣市', '個數'], rows: Object.entries(city).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([c, v]) => ({ name: COUNTY_NAMES[c], v })) });
  ranked($('ecLoft'), { title: '賽鴿場升到幾級', unit: '人', note: '用保特瓶升級，等級越高獅仔長越快', head: ['等級', '人數'], rows: g.length ? LOFTS.map((l, i) => ({ name: `Lv.${i + 1}`, v: g.filter((x) => loftLv(x) === i + 1).length })) : [], empty: '還沒有玩家資料' });
  $('ecNote').textContent = `算的是最近更新的 ${g.length} 位玩家（最多 100 位），不是全部玩家。碳排係數：開車每公里 115 公克、公車 76.7、捷運 75。`;
}
