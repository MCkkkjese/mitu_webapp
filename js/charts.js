/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  後台圖表（管理員總覽、商家頁共用；樣式在 css/admin.css 的 ch-）
  - 一張圖只有一種顏色；要強調的那一條用強調色，其他變灰
  - 每張圖都能切換成表格；滑鼠移上去、點一下、或用鍵盤都看得到數字
*/
import { esc } from './safe.js';

const nf = new Intl.NumberFormat('zh-TW');
export const num = (n) => nf.format(n);
const nice = (m) => { if (m <= 4) return 4; const p = 10 ** Math.floor(Math.log10(m)); return [1, 2, 4, 5, 8, 10].map((x) => x * p).find((x) => x >= m); };

function frame(el, { title, note = '', body, head, rows, empty }) {
  const open = el.dataset.table === '1';
  el.innerHTML = `
    <div class="ch-head"><div><h3>${esc(title)}</h3>${note ? `<p>${esc(note)}</p>` : ''}</div>
      ${rows.length ? `<button type="button" class="ch-switch" aria-pressed="${open}">${open ? '看圖' : '看表格'}</button>` : ''}</div>
    ${!rows.length ? `<p class="ad-empty">${esc(empty)}</p>` : `<div class="ch-plot"${open ? ' hidden' : ''}>${body}</div>
    <div class="ch-table"${open ? '' : ' hidden'}><table><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td>${esc(typeof c === 'number' ? num(c) : c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`}`;
  const b = el.querySelector('.ch-switch');
  b?.addEventListener('click', () => {
    const on = el.dataset.table !== '1';
    el.dataset.table = on ? '1' : '0';
    b.textContent = on ? '看圖' : '看表格'; b.setAttribute('aria-pressed', on);
    el.querySelector('.ch-plot').hidden = on; el.querySelector('.ch-table').hidden = !on;
  });
}

// 每天的次數。rows: [{ day: 'YYYY-MM-DD', v, more? }]
export function columns(el, { title, note, unit = '次', rows, more, empty = '這段期間還沒有紀錄' }) {
  const max = nice(Math.max(0, ...rows.map((r) => r.v))), any = rows.some((r) => r.v || r.more), peak = rows.findIndex((r) => r.v === Math.max(...rows.map((x) => x.v)));
  const short = (d) => `${+d.slice(5, 7)}/${+d.slice(8)}`, step = Math.ceil(rows.length / 7);
  frame(el, { title, note, empty, head: ['日期', title, ...(more ? [more] : [])], rows: any ? rows.map((r) => [r.day, r.v, ...(more ? [r.more || 0] : [])]) : [],
    body: `<div class="ch-cols"><div class="ch-grid" aria-hidden="true">${[1, 0.5, 0].map((k) => `<span style="bottom:${k * 100}%">${num(max * k)}</span>`).join('')}</div>
      <div class="ch-bars">${rows.map((r, i) => `<div class="ch-col" tabindex="0" aria-label="${r.day}：${r.v} ${unit}"><i style="height:${(r.v / max) * 100}%">${i === peak && r.v ? `<b>${num(r.v)}</b>` : ''}</i>
        <div class="ch-tip"><strong>${num(r.v)} ${esc(unit)}</strong>${more ? `<span>${esc(more)} ${num(r.more || 0)}</span>` : ''}<span>${short(r.day)}</span></div></div>`).join('')}</div></div>
      <div class="ch-x" aria-hidden="true">${rows.map((r, i) => `<span>${(rows.length - 1 - i) % step === 0 ? short(r.day) : ''}</span>`).join('')}</div>` });
}
// 橫條排行。rows: [{ name, v, sub?, cells? }]；hot = 要強調第幾條
export function ranked(el, { title, note, unit = '次', rows, hot = -1, head = ['名稱', '次數'], empty = '這段期間還沒有紀錄' }) {
  const max = Math.max(1, ...rows.map((r) => r.v));
  frame(el, { title, note, empty, head, rows: rows.map((r) => [r.name, ...(r.cells || [r.v])]),
    body: `<ol class="ch-rank${hot >= 0 ? ' has-hot' : ''}">${rows.map((r, i) => `<li class="${i === hot ? 'is-hot' : ''}"><div><span>${esc(r.name)}</span><b>${num(r.v)} <small>${esc(unit)}</small></b></div>
      <i><u style="width:${(r.v / max) * 100}%"></u></i>${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</li>`).join('')}</ol>` });
}
export const tiles = (el, list) => { el.innerHTML = list.map((t) => `<${t.tab ? `button type="button" data-ad-tab="${t.tab}"` : 'div'} class="ch-tile${t.alert ? ' is-alert' : ''}"><span>${esc(t.name)}</span><strong>${esc(typeof t.v === 'number' ? num(t.v) : t.v)}</strong><small>${esc(t.sub || '')}</small></${t.tab ? 'button' : 'div'}>`).join(''); };
