/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  管理員後台・官方活動（admin.html 的「活動」）：設計大家一起完成的活動，看目前進度
  存到 Firestore 的 activities/；玩家端由 js/social.js 讀取、累積。上架後不能換地區和種類，不然進度會對不起來
*/
import { AREAS, METRICS, areaName } from './social.js';
import { esc, localDay } from './safe.js';

const $ = (id) => document.getElementById(id), num = (n) => Number(n || 0).toLocaleString('zh-TW');
const DAY = 864e5, at = (day, end) => +new Date(`${day}T${end ? '23:59:59' : '00:00:00'}+08:00`); // 都用台灣時間
const PER = { steps: [3000, '每人每天走 3,000 步'], butts: [5, '每人每天撿 5 根'], stamps: [1, '每人每天蓋 1 個章'] };

export function initActivities(api, { toast, ask }) {
  let list = [], editing = '';
  $('acArea').innerHTML = AREAS.map(([id, n]) => `<option value="${id}">${n}</option>`).join('');
  $('acMetric').innerHTML = Object.entries(METRICS).map(([id, m]) => `<option value="${id}">${m.name}</option>`).join('');
  const val = (id) => $(id).value.trim();

  function hint() {
    const m = val('acMetric'), days = val('acFrom') && val('acTo') ? Math.round((at(val('acTo'), true) - at(val('acFrom'))) / DAY) : 0, target = +val('acTarget');
    $('acUnit').textContent = METRICS[m].unit;
    $('acHint').textContent = days > 0 && target > 0 ? `為期 ${days} 天。以${PER[m][1]}來算，大約要 ${num(Math.ceil(target / days / PER[m][0]))} 個人才會達標。` : '';
  }
  function reset() {
    editing = '';
    $('acForm').reset();
    $('acFrom').value = localDay(); $('acTo').value = localDay(new Date(Date.now() + 6 * DAY));
    $('acArea').disabled = $('acMetric').disabled = false;
    $('acHead').textContent = '設計新活動'; $('acSave').textContent = '上架活動'; $('acCancel').hidden = true;
    hint();
  }
  $('acForm').addEventListener('input', hint);
  $('acCancel').addEventListener('click', reset);
  $('acForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const old = list.find((a) => a.id === editing), target = Number(val('acTarget'));
    const miss = !val('acTitle') ? '請填活動名稱' : !val('acFrom') || !val('acTo') ? '請選開始和結束日期' : val('acTo') < val('acFrom') ? '結束日期不能比開始早'
      : at(val('acTo'), true) < Date.now() ? '結束日期已經過了' : !Number.isInteger(target) || target < 1 || target > 1e9 ? '目標要填 1 到 10 億的整數' : '';
    if (miss) { toast(miss); return; }
    const b = $('acSave');
    b.disabled = true;
    try {
      await api.saveActivity(editing, { title: val('acTitle'), desc: val('acDesc'), area: old?.area || val('acArea'), metric: old?.metric || val('acMetric'), target, fromMs: at(val('acFrom')), toMs: at(val('acTo'), true), active: old ? old.active : true });
      toast(old ? '活動改好了' : '活動上架了');
      reset(); await load();
    } catch (err) { console.warn(err); toast(`沒有存成功：${api.authErrorText(err)}`); } finally { b.disabled = false; }
  });

  function render() {
    const now = Date.now();
    $('acList').innerHTML = list.map((a) => {
      const m = METRICS[a.metric] || METRICS.steps, pct = Math.min(100, Math.floor((a.n / a.target) * 100)), day = (ms) => localDay(new Date(ms));
      return `<article class="ad-item" data-act="${esc(a.id)}"><div><strong>${esc(a.title)}</strong><small>${areaName(a.area)}・${m.name}・${day(a.fromMs)} 到 ${day(a.toMs)}</small>${a.desc ? `<p>${esc(a.desc)}</p>` : ''}
        <small>${num(a.n)} / ${num(a.target)} ${m.unit}（${pct}%）・${num(a.people)} 人參加</small><progress class="ad-progress" max="100" value="${pct}" aria-label="進度"></progress>
        <small>${!a.active ? '已下架' : now > a.toMs ? '已結束' : now < a.fromMs ? '還沒開始' : '進行中'}</small></div>
        <div class="ad-item-btns"><button type="button" class="fr-pill" data-do="edit">修改</button><button type="button" class="fr-pill" data-do="toggle">${a.active ? '下架' : '上架'}</button><button type="button" class="fr-pill" data-do="delete">刪除</button></div></article>`;
    }).join('') || '<p class="ad-empty">還沒有活動。在上面設計第一個吧。</p>';
  }
  $('acList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const a = list.find((x) => x.id === b.closest('[data-act]').dataset.act), what = b.dataset.do;
    if (what === 'edit') {
      editing = a.id;
      $('acTitle').value = a.title; $('acDesc').value = a.desc || ''; $('acArea').value = a.area; $('acMetric').value = a.metric; $('acTarget').value = a.target;
      $('acFrom').value = localDay(new Date(a.fromMs)); $('acTo').value = localDay(new Date(a.toMs));
      $('acArea').disabled = $('acMetric').disabled = true;
      $('acHead').textContent = `修改「${a.title}」`; $('acSave').textContent = '儲存修改'; $('acCancel').hidden = false;
      hint(); $('acForm').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (what === 'delete' && !(await ask(`刪除「${a.title}」？`, '大家累積的進度會一起不見，不能復原。只是暫時不想用的話，按「下架」就好。', '刪除'))) return;
    b.disabled = true;
    try {
      if (what === 'delete') await api.deleteActivity(a.id);
      else await api.saveActivity(a.id, { title: a.title, desc: a.desc || '', area: a.area, metric: a.metric, target: a.target, fromMs: a.fromMs, toMs: a.toMs, active: !a.active });
      toast(what === 'delete' ? '已刪除' : a.active ? '已下架' : '已上架');
      if (editing === a.id) reset();
      await load();
    } catch (err) { console.warn(err); toast(`沒有成功：${api.authErrorText(err)}`); b.disabled = false; }
  });

  async function load() {
    try { list = (await api.listActivities()).sort((a, b) => b.toMs - a.toMs); render(); } catch (e) { console.warn(e); $('acList').innerHTML = '<p class="ad-empty">讀不到活動，請確認網路，或雲端規則是否已經更新。</p>'; }
  }
  reset();
  return { load };
}
