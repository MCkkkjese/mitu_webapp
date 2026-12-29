/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  管理員後台・總覽（admin.html）：玩家數、每天蓋章、最熱門地點、最多隊伍卡在哪一關
  數據來自不記名事件 events（玩家端 js/cloud-content.js 的 track），示範模式不會列入
*/
import { QUESTS } from './quests.js';
import { lastDays } from './safe.js';
import { columns, ranked, tiles } from './charts.js';
import { placeName } from './admin-content.js';

const $ = (id) => document.getElementById(id);

// 卡關：走到這一關的隊伍，有幾隊沒有過
export function stageStats(events, q) {
  const n = (t, k) => events.filter((e) => e.t === t && e.k === k).length;
  let reach = n('start', q.id);
  const out = q.stops.map((s) => {
    const k = `${q.id}-${s.n}`, pass = n('pass', k) + n('report', k), here = Math.max(reach, pass);
    reach = pass;
    return { name: `第 ${s.n} 關 ${s.name}`, here, pass, stuck: here - pass, retake: n('retake', k), hint: n('hint', k), report: n('report', k) };
  });
  const done = n('finish', q.id);
  out.push({ name: '會合結算', here: Math.max(reach, done), pass: done, stuck: Math.max(0, reach - done), retake: 0, hint: 0, report: 0 });
  return out;
}

let days = 14, stuckId = ''; // stuckId：自己選的任務；沒選就看最多人玩的那條
export async function renderDash(api, { pending, shops }) {
  const box = $('tab-home');
  box.classList.add('is-loading');
  try {
    const [counts, events] = await Promise.all([api.adminCounts(), api.adminEvents(days)]);
    const stamps = events.filter((e) => e.t === 'stamp'), starts = events.filter((e) => e.t === 'start').length, ends = events.filter((e) => e.t === 'finish').length;
    tiles($('adTiles'), [
      { name: '玩家', v: counts.total, sub: `近 7 天有 ${counts.active} 位來玩`, tab: 'users' },
      { name: `近 ${days} 天蓋章`, v: stamps.length, sub: `答對 ${events.filter((e) => e.t === 'quiz').length} 題` },
      { name: '地標任務完成', v: starts ? `${Math.round((Math.min(ends, starts) / starts) * 100)}%` : '—', sub: starts ? `${starts} 隊出發，${ends} 隊走完` : '還沒有隊伍出發' },
      { name: '商家待審核', v: pending, sub: pending ? '點這裡去看' : `${shops} 間店家上架中`, tab: 'merchants', alert: pending > 0 },
    ]);
    const list = lastDays(days), by = Object.fromEntries(list.map((d) => [d, 0]));
    for (const e of stamps) if (e.day in by) by[e.day]++;
    columns($('chStamps'), { title: '每天蓋章次數', rows: list.map((day) => ({ day, v: by[day] })) });
    const hot = {};
    for (const e of stamps) hot[e.k] = (hot[e.k] || 0) + 1;
    const top = await Promise.all(Object.entries(hot).sort((a, b) => b[1] - a[1]).slice(0, 8).map(async ([k, v]) => ({ name: await placeName(k), v })));
    ranked($('chHot'), { title: '最熱門的地點', note: '蓋章次數最多的前 8 名', rows: top, head: ['地點', '蓋章次數'] });
    const runs = {}, ready = QUESTS.filter((x) => x.ready);
    for (const e of events) if (e.t === 'start' || e.t === 'finish') (runs[e.k] ||= { start: 0, finish: 0 })[e.t]++;
    const popular = Object.entries(runs).map(([id, r]) => ({ q: ready.find((x) => x.id === id), ...r })).filter((x) => x.q).sort((a, b) => b.start - a.start);
    ranked($('chQuests'), { title: '最多人玩的任務', unit: '隊', note: '出發最多的前 8 條', head: ['任務', '出發', '走完'], empty: '還沒有隊伍出發', rows: popular.slice(0, 8).map((x) => ({ name: x.q.name, v: x.start, sub: `${x.q.area}・${x.finish} 隊走完`, cells: [x.start, x.finish] })) });
    const q = ready.find((x) => x.id === stuckId) || popular[0]?.q || ready[0], qStarts = runs[q.id]?.start || 0;
    $('adStuckQuest').innerHTML = [...popular.map((x) => x.q), ...ready.filter((x) => !runs[x.id])].map((x) => `<option value="${x.id}"${x === q ? ' selected' : ''}>${x.name}（${runs[x.id]?.start || 0} 隊）</option>`).join('');
    const st = stageStats(events, q), worst = st.reduce((b, s, i) => (s.stuck > (st[b]?.stuck || 0) ? i : b), -1);
    ranked($('chStuck'), { title: '最多隊伍卡在哪一關', unit: '隊', hot: worst, note: worst < 0 ? `「${q.name}」目前沒有隊伍卡住` : `「${q.name}」最多隊伍停在${st[worst].name}`,
      rows: qStarts ? st.map((s) => ({ name: s.name, v: s.stuck, sub: `${s.here} 隊走到這裡，${s.pass} 隊過關`, cells: [s.here, s.pass, s.stuck, s.retake, s.hint, s.report] })) : [],
      head: ['關卡', '走到', '過關', '卡住', '重拍次數', '看提示', '回報'], empty: '還沒有隊伍出發' });
    $('adDashNote').textContent = events.length >= (api.EVENT_LIMIT || 3000) ? `紀錄很多，只算最近 ${api.EVENT_LIMIT} 筆。` : '只算有登入的玩家；示範模式不列入。數據不含姓名和位置。';
  } catch (e) {
    console.warn(e);
    $('adDashNote').textContent = '數據讀不到，請確認網路，或雲端規則是否已經更新。';
  }
  box.classList.remove('is-loading');
}
export function bindDash(reload) {
  $('adStuckQuest').addEventListener('change', (e) => { stuckId = e.target.value; reload(); });
  $('adRange').addEventListener('click', (e) => {
    const b = e.target.closest('[data-days]');
    if (!b) return;
    days = +b.dataset.days;
    $('adRange').querySelectorAll('button').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-pressed', x === b); });
    reload();
  });
}
