/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地標任務組隊的三個角色：大家一起走同一站，每個人的手機只看得到自己那一部分，要說出來才走得到
    引路師 nav      只有素素的地圖、路線和導航
    解謎師 memory   沒有地圖，只有這一站的故事和線索（名字遮起來）
    尋寶師 observe  沒有地圖，有這一站和附近的照片，到了由他拍照過關
  - 房間裡每支手機存一個角色（members.{帳號}.role），房主的手機用 fixRoles() 幫大家分
  - 真的在玩時用 holders()：人不夠三個就有人兼兩個；有人離開，他的角色馬上交給留下的人。每支手機算出來都一樣
  - 只有一支手機（一個人玩、或隊友都沒帶手機）：三個角色都有，畫面和單人一樣
*/
export const ROLES = {
  nav: { name: '引路師', color: '#3E6B4F', short: '看地圖帶路', job: '只有你看得到地圖。帶大家走到下一站。' },
  memory: { name: '解謎師', color: '#94561A', short: '看故事解謎', job: '只有你看得到這裡的故事。說給大家聽，一起猜是哪裡。' },
  observe: { name: '尋寶師', color: '#2C6783', short: '看照片找地方、拍照', job: '只有你看得到照片。快到了要提醒大家，到了由你拍照過關。' },
};
const ALL = Object.keys(ROLES), SEATS = ['nav', 'observe', 'memory', 'memory', 'observe'], LIKE = { elder: 'memory', kid: 'observe', teen: 'observe', adult: 'nav' };
const phones = (members) => members.filter((m) => !m.local);

// 幫每個人分角色。prev：上一次分好的，留在房間裡的人不要被換掉，新來的補空位
export function fixRoles(members, prev = {}) {
  const list = phones(members), out = {}, free = list.length > 2 ? SEATS.slice(0, list.length) : ALL.slice();
  const take = (m, r) => { const i = free.indexOf(r); if (i < 0 || out[m.id]) return; free.splice(i, 1); out[m.id] = r; };
  for (const m of list) if (prev[m.id] === m.role) take(m, m.role);
  for (const m of list) if (prev[m.id] && prev[m.id] !== m.role) take(m, m.role); // 房主剛改過的
  for (const m of list) if (!out[m.id]) { const r = LIKE[m.age] || 'nav'; take(m, free.includes(r) ? r : free[0]); }
  return out;
}
// 房主把某個人改成 role：原本是那個角色的人換過來
export function swapRole(members, id, role) {
  const list = phones(members), me = list.find((m) => m.id === id), out = Object.fromEntries(list.map((m) => [m.id, m.role]));
  if (!me || me.role === role) return out;
  const other = list.find((m) => m.id !== id && m.role === role);
  if (other) out[other.id] = me.role;
  out[id] = role;
  return out;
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
export const roleNames = (roles) => (roles || []).map((r) => ROLES[r].name).join('、');

// 故事裡把地點自己的名字遮起來，才有得猜
export function maskName(text, n) {
  let s = String(text || '');
  const names = [n, n.replace(/[（(].*?[)）]/g, ''), ...n.split(/[（()）・\-－「」\s]/)].filter((x) => x.length >= 2).sort((a, b) => b.length - a.length);
  for (const x of names) s = s.split(x).join('○○');
  for (let len = Math.min(6, n.length); len >= 3; len--) for (let i = 0; i + len <= n.length; i++) s = s.split(n.slice(i, i + len)).join('○○');
  return s.replace(/(○○[「」『』]*){2,}/g, '○○');
}
