/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務組隊的三個角色：大家一起走同一站，每個人的手機只看得到自己那一部分，要說出來才走得到
    引路師 nav      只有素素的地圖、路線和導航
    解謎師 memory   沒有地圖，只有這一站的故事和線索（名字遮起來）
    尋寶師 observe  沒有地圖，有這一站和附近的照片，到了由他拍照過關
  - 組隊頁只決定每個角色幾個人（seatsOf）；誰當什麼是抽的（drawRoles）：出發時抽一次，每過一站全隊重抽，結果跟進度存在同一格（js/trip-play.js 的 who）
  - 真的在玩時用 holders()：人不夠三個就有人兼兩個；有人離開，他的角色馬上交給留下的人。每支手機算出來都一樣
  - 只有一支手機（一個人玩、或隊友都沒帶手機）：三個角色都有，畫面和單人一樣
*/
export const ROLES = {
  nav: { name: '引路師', color: '#3E6B4F', short: '看地圖帶路', job: '只有你看得到地圖。帶大家走到下一站。' },
  memory: { name: '解謎師', color: '#94561A', short: '看故事解謎', job: '只有你看得到這裡的故事。說給大家聽，一起猜是哪裡。' },
  observe: { name: '尋寶師', color: '#2C6783', short: '看照片找地方、拍照', job: '只有你看得到照片。快到了要提醒大家，到了由你拍照過關。' },
};
const ALL = Object.keys(ROLES), phones = (members) => members.filter((m) => !m.local);

// 每個角色幾個人（房主在組隊頁調）。每個角色至少一個人，加起來剛好是手機數；不到三支手機就不用調，有人會兼兩個
export function seatsOf(n, want) {
  if (n < 3) return null;
  const out = Object.fromEntries(ALL.map((r) => [r, Math.max(1, Math.min(n, want?.[r] | 0))])), sum = () => ALL.reduce((a, r) => a + out[r], 0);
  while (sum() > n) out[['nav', 'memory', 'observe'].sort((a, b) => out[b] - out[a])[0]]--;
  while (sum() < n) out[['memory', 'observe', 'nav'].sort((a, b) => out[a] - out[b])[0]]++;
  return out;
}
// 某個角色多一個或少一個：從人最多的那個角色拿，或分給人最少的
export function moveSeat(seats, role, by) {
  const rest = ALL.filter((r) => r !== role), other = by > 0 ? rest.filter((r) => seats[r] > 1).sort((a, b) => seats[b] - seats[a])[0] : rest.sort((a, b) => seats[a] - seats[b])[0];
  return !other || seats[role] + by < 1 ? null : { ...seats, [role]: seats[role] + by, [other]: seats[other] - by };
}
// 抽角色：照每個角色的人數洗牌，盡量不要抽到和上一關一樣的
export function drawRoles(members, want, rand = Math.random) {
  const list = phones(members), n = list.length, held = holders(members), seats = seatsOf(n, want);
  let best = null, least = Infinity;
  for (let k = 0; k < 24 && least > 0; k++) {
    const bag = seats ? ALL.flatMap((r) => Array(seats[r]).fill(r)) : ['nav', rand() < 0.5 ? 'memory' : 'observe'].slice(0, n);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    const same = list.filter((m, i) => m.drawn && (n < 3 ? held[m.id].includes('nav') === (bag[i] === 'nav') : m.role === bag[i])).length;
    if (same < least) { least = same; best = Object.fromEntries(list.map((m, i) => [m.id, bag[i]])); }
  }
  return best;
}
// 現在每個人負責哪些角色
export function holders(members) {
  const list = phones(members), out = Object.fromEntries(list.map((m) => [m.id, [ROLES[m.role] ? m.role : 'nav']]));
  if (!list.length) return out;
  const least = (arr) => arr.slice().sort((a, b) => out[a.id].length - out[b.id].length)[0];
  for (const r of ['nav', 'observe', 'memory']) {
    if (list.some((m) => out[m.id].includes(r))) continue;
    const grown = list.filter((m) => m.age !== 'kid'), rest = list.filter((m) => !out[m.id].includes('nav'));
    const m = r === 'nav' ? least(grown.length ? grown : list) : least(rest.length ? rest : list); // 地圖優先給大人；故事和照片優先給不用看地圖的人
    out[m.id].push(r);
  }
  for (const k in out) out[k].sort((a, b) => ALL.indexOf(a) - ALL.indexOf(b));
  return out;
}
// 中途回來（或晚加入）的人還沒抽過：給他一個現在沒有人專門負責的角色，下一關再跟大家一起抽
export function lateRole(members, m, id) {
  const taken = phones(members).filter((x) => x.id !== id && ROLES[m[x.id]]).map((x) => m[x.id]), n = (r) => taken.filter((x) => x === r).length;
  return ['nav', 'memory', 'observe'].sort((a, b) => n(a) - n(b))[0];
}
export const roleNames = (roles) => (roles || []).map((r) => ROLES[r].name).join('、');

// 故事裡把地點自己的名字遮起來，才有得猜
export function maskName(text, n) {
  let s = String(text || '');
  const names = [n, n.replace(/[（(].*?[)）]/g, ''), ...n.split(/[（()）・\-－「」\s]/)].filter((x) => x.length >= 2).sort((a, b) => b.length - a.length);
  for (const x of names) s = s.split(x).join('○○');
  for (let len = Math.min(6, n.length); len >= 3; len--) for (let i = 0; i + len <= n.length; i++) s = s.split(n.slice(i, i + len)).join('○○');
  return s.replace(/(○○[「」『』]*){2,}/g, '○○');
}
