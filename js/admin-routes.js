/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  管理員後台・任務路線（admin.html）：現有的地標任務清單＋「AI 排路線」
  ⚠️ AI 還沒接上（示範版）：地點、照片、故事是文化資產局的真資料，排路線和寫線索是固定規則（js/quest-maker.js），不是 AI 寫的
    - 產生的路線只存在這台裝置的瀏覽器（mitu-ai-routes），玩家看不到
    - 之後接真的 AI：只要把 draftRoute() 換成呼叫伺服器，回傳一樣的格式就好
*/
import { QUESTS, distM, fmtM, CLUES } from './quests.js';
import { esc, safeImg, safeUrl } from './safe.js';
import { magic } from './ai-chat.js';
import { COUNTY, KIND, usable, makeStops, short } from './quest-maker.js';

const $ = (id) => document.getElementById(id), KEY = 'mitu-ai-routes';
const THEMES = { mix: ['都可以', null], temple: ['廟宇和牌坊', ['temple', 'hall', 'gate', 'monument']], house: ['老街和老房子', ['shophouse', 'mansion', 'japanese', 'courtyard', 'museum']], work: ['鐵道和產業', ['station', 'factory', 'bridge', 'theater', 'school', 'fort', 'lighthouse', 'church']] };
const WHO = { family: ['親子', 420], normal: ['一般', 750], elder: ['長輩', 330] };
const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
const write = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 30))); return true; } catch (e) { return false; } };
const lenOf = (at) => at.slice(1).reduce((a, p, i) => a + distM(at[i], p), 0) * 1.3; // 直線距離 × 1.3 估走路距離
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// 從一句話裡找出縣市、主題、給誰玩、幾站（關鍵字比對，不是語言模型）；沒提到的就不放
const PLACE = { 中壢: 'taoyuan', 中原: 'taoyuan', 大溪: 'taoyuan', 府城: 'tainan', 安平: 'tainan', 鹿港: 'changhua', 淡水: 'newtaipei', 九份: 'newtaipei', 三峽: 'newtaipei', 埔里: 'nantou', 集集: 'nantou', 馬祖: 'matsu', 艋舺: 'taipei', 大稻埕: 'taipei', 旗津: 'kaohsiung', 恆春: 'pingtung', 北港: 'yunlin' };
const NUM = { 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
export function parseRoute(text) {
  const t = text.replace(/臺/g, '台'), o = {}, c = COUNTY.find((x) => t.includes(x[1])) || COUNTY.find((x) => t.includes(x[1].slice(0, 2))), p = Object.keys(PLACE).find((k) => t.includes(k)), n = t.match(/(\d+|[一二兩三四五六七八九十])\s*(?:個)?\s*(?:站|關|景點|地點|古蹟)/);
  if (c || p) o.county = c ? c[0] : PLACE[p];
  if (/廟|牌坊|祠|宗教|拜拜/.test(t)) o.theme = 'temple'; else if (/老街|老屋|老房|洋樓|日式|古厝/.test(t)) o.theme = 'house'; else if (/鐵道|火車|工廠|產業|橋|燈塔/.test(t)) o.theme = 'work';
  if (/長輩|阿公|阿嬤|老人|銀髮|爺爺|奶奶/.test(t)) o.who = 'elder'; else if (/親子|小孩|孩子|家庭|全家|兒童/.test(t)) o.who = 'family'; else if (/年輕|大學生|朋友|情侶|一般/.test(t)) o.who = 'normal';
  if (n) { o.asked = +n[1] || NUM[n[1]]; o.want = Math.max(3, Math.min(5, o.asked)); }
  return o;
}
export const describe = (o) => `${COUNTY.find((c) => c[0] === o.county)[1]}、${THEMES[o.theme][0] === '都可以' ? '不限主題' : THEMES[o.theme][0]}、${WHO[o.who][0]}、${o.want} 站`;

let poolP = null;
const pool = () => (poolP ||= fetch('data/game/heritage.json').then((r) => r.json()).then((j) => usable(j.items)).catch((e) => { poolP = null; throw e; }));
const taken = new Set(QUESTS.flatMap((q) => q.stops.map((s) => s.name)));

// 從一個起點往外找：近、而且種類不要一直重複
function grow(list, start, want, step) {
  const out = [start];
  while (out.length < want) {
    const c = out.at(-1), next = list.filter((x) => !out.includes(x) && distM(c.at, x.at) < step && out.every((q) => distM(q.at, x.at) > 95))
      .map((x) => ({ x, v: distM(c.at, x.at) + (out.some((o) => o.kind === x.kind) ? 160 : 0) + Math.random() * 180 })).sort((a, b) => a.v - b.v)[0];
    if (!next) return null;
    out.push(next.x);
  }
  return out;
}
async function draftRoute({ county, theme, who, want }) {
  const full = COUNTY.find((c) => c[0] === county)[2], kinds = THEMES[theme][1];
  const all = (await pool()).filter((x) => x.a.replace(/\s/g, '').replace(/^台/, '臺').startsWith(full)), fresh = all.filter((x) => !taken.has(short(x.n)));
  const list = (l) => (kinds ? l.filter((x) => kinds.includes(x.kind)) : l);
  for (const [src, k] of [[list(fresh), 1], [list(all), 1], [list(all), 1.8], [all, 1.8], [all, 3.5]]) { // 找不到就慢慢放寬：先用過的地點，再走遠一點，再不限主題
    const tries = [];
    for (let i = 0; i < 40 && src.length >= want; i++) { const r = grow(src, src[Math.floor(Math.random() * src.length)], want, WHO[who][1] * k); if (r) tries.push(r); }
    if (tries.length) return { r: tries.sort((a, b) => new Set(b.map((x) => x.kind)).size - new Set(a.map((x) => x.kind)).size)[0], loose: k > 1 || src === all };
  }
  return null;
}
function pack(r, opt) {
  const c = COUNTY.find((x) => x[0] === opt.county), town = (r[0].a.replace(/\s/g, '').match(/^.{2}[市縣](.{1,3}?[區鄉鎮市])/) || [])[1] || c[1], lead = r.find((x) => x.kind !== 'temple') || r[0], m = lenOf(r.map((x) => x.at));
  return { id: `ai-${Date.now()}`, at: Date.now(), state: 'draft', name: `${town === '中西區' ? '府城' : town.length < 3 ? c[1].slice(0, 2) + town : town.replace(/[區鄉鎮市]$/, '')}${KIND[lead.kind][2]}`, area: `${c[1]}${town}`, opt, km: +(m / 1000).toFixed(1), minutes: Math.max(5, Math.round(m / (opt.who === 'elder' ? 50 : opt.who === 'family' ? 60 : 72))), ids: r.map((x) => x.id), stops: makeStops(r, town) };
}

// 路線示意圖：照真的座標比例畫
function sketch(stops) {
  const W = 320, H = 190, P = 34, [x0, y0] = stops[0].at, k = Math.cos((y0 * Math.PI) / 180), p = stops.map((s) => [(s.at[0] - x0) * k, -(s.at[1] - y0)]);
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), z = Math.min((W - 2 * P) / (Math.max(...xs) - Math.min(...xs) || 1e-9), (H - 2 * P) / (Math.max(...ys) - Math.min(...ys) || 1e-9));
  const at = p.map(([x, y]) => [(x - (Math.max(...xs) + Math.min(...xs)) / 2) * z + W / 2, (y - (Math.max(...ys) + Math.min(...ys)) / 2) * z + H / 2].map((v) => +v.toFixed(1)));
  return `<svg class="ar-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="路線示意圖，${stops.length} 站"><polyline points="${at.map((q) => q.join()).join(' ')}"/>${at.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y + 5}">${i + 1}</text>`).join('')}</svg>`;
}

export function initRoutes(api, { toast, ask }) {
  let now = null, busy = false; // now：正在看的草稿
  $('arCounty').innerHTML = COUNTY.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join(''); $('arCounty').value = 'taoyuan';
  $('arTheme').innerHTML = Object.entries(THEMES).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('');
  $('arWho').innerHTML = Object.entries(WHO).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join(''); $('arWho').value = 'normal';

  const LOOSE = '附近符合條件的古蹟不夠，所以放寬了主題、距離，或用到已經在別條路線的地點。';
  const STEPS = ['找這個縣市的古蹟', '排出走得到的順序', '寫線索，把答案遮起來', '附上每一站的出處'];
  $('arSay').addEventListener('input', () => { const o = parseRoute($('arSay').value); for (const [k, id] of [['county', 'arCounty'], ['theme', 'arTheme'], ['who', 'arWho'], ['want', 'arWant']]) if (o[k]) $(id).value = o[k]; });
  $('arForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true; const btn = $('arGo'); btn.disabled = true; btn.textContent = '生成中…'; $('arOut').innerHTML = '';
    const opt = { county: $('arCounty').value, theme: $('arTheme').value, who: $('arWho').value, want: +$('arWant').value };
    const m = magic($('arSteps'), STEPS);
    try {
      const [d] = await Promise.all([draftRoute(opt), wait(500)]);
      if (!d) { m.off(); $('arOut').innerHTML = '<p class="ad-empty">這個縣市的古蹟太分散，走路串不起來。減少站數，或換一個縣市試試。</p>'; } else {
        for (const i of [1, 2, 3]) { m.at(i); await wait(420); }
        m.end(); now = pack(d.r, opt); show(d.loose ? LOOSE : ''); $('arOut').firstElementChild?.classList.add('ai-in');
        $('arOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    } catch (x) { console.warn(x); m.off(); toast('古蹟資料讀不到，請確認網路'); }
    busy = false; btn.disabled = false; btn.textContent = '再生成一條';
  });

  const field = (label, q, v, max, rows) => `<label class="ad-field"><span>${label}</span><textarea data-r="${q}" rows="${rows}" maxlength="${max}">${esc(v)}</textarea></label>`;
  function show(note = '') {
    if (!now) { $('arOut').innerHTML = ''; return; }
    $('arOut').innerHTML = `<div class="card ad-card ad-form">
      <div class="ad-row-between"><span class="ad-badge${now.state === 'ok' ? ' is-approved' : ''}">${now.state === 'ok' ? '看過了' : '草稿'}</span><p class="ad-muted">${esc(now.area)}・${now.stops.length} 站・約 ${now.km} 公里，走 ${now.minutes} 分鐘（估算）</p></div>
      ${note ? `<p class="ar-note">${esc(note)}</p>` : ''}
      <label class="ad-field"><span>路線名稱</span><input type="text" data-r="name" maxlength="20" value="${esc(now.name)}" /></label>
      ${sketch(now.stops)}
      ${now.stops.map((s, i) => `<details class="ar-stop"${i ? '' : ' open'}><summary><img src="${esc(safeImg(s.img))}" alt="" loading="lazy" /><span><b>第 ${s.n} 站　${esc(s.name)}</b><small>${esc(s.area)}${i ? `・離上一站 ${fmtM(distM(now.stops[i - 1].at, s.at))}` : ''}</small></span></summary>
        <div class="ad-form">${field('標題（玩家先看到這個，不說地名）', `stops.${i}.title`, s.title, 20, 1)}
        ${Object.entries(CLUES).map(([k, c]) => `<div class="ad-pair">${field(`${c.label}（一般）`, `stops.${i}.clues.${k}.t`, s.clues[k].t, 200, 3)}${field(`${c.label}（未滿 12 歲）`, `stops.${i}.clues.${k}.kid`, s.clues[k].kid, 200, 3)}</div>`).join('')}
        ${field('過關後的故事', `stops.${i}.story`, s.story, 400, 4)}
        <p class="ad-muted">出處：${s.src.map((x) => `<a href="${esc(safeUrl(x.u))}" target="_blank" rel="noopener noreferrer">${esc(x.n)}</a>`).join('、')}</p>
        <button type="button" class="fr-pill" data-swap="${i}">換一個地點</button></div></details>`).join('')}
      <p class="ar-note">存好之後只有這台裝置看得到，還不會出現在玩家的地圖。上架前要有人實地走過，確認每一站開放、好走、拍得到。</p>
      <div class="ad-bottom-btns"><button type="button" class="fr-btn fr-btn-line" data-ar="drop">不要這條</button><button type="button" class="fr-cta ad-save-inline" data-ar="save">存成草稿</button></div></div>`;
  }
  const keep = () => $('arOut').querySelectorAll('[data-r]').forEach((t) => { const path = t.dataset.r.split('.'), last = path.pop(); path.reduce((o, k) => o[k], now)[last] = t.value.trim(); });
  $('arOut').addEventListener('click', async (e) => {
    const sw = e.target.closest('[data-swap]'), b = e.target.closest('[data-ar]');
    if (sw) {
      const i = +sw.dataset.swap, all = await pool(), cur = now.ids.map((id) => all.find((x) => x.id === id)), prev = cur[i - 1], next = cur[i + 1], lim = WHO[now.opt.who][1] * 2;
      const c = all.filter((x) => !now.ids.includes(x.id) && !(now.seen || []).includes(x.id) && [prev, next].filter(Boolean).every((p) => distM(p.at, x.at) < lim) && cur.every((q, k) => k === i || distM(q.at, x.at) > 95))
        .sort((a, b) => distM(cur[i].at, a.at) - distM(cur[i].at, b.at))[0];
      if (!c) { toast('附近沒有別的古蹟可以換了'); return; }
      keep(); const old = now, r = cur.slice(); r[i] = c;
      now = { ...pack(r, now.opt), id: old.id, at: old.at, name: old.name, seen: [...(old.seen || []), cur[i].id] };
      now.stops = now.stops.map((s, k) => (k === i ? s : { ...old.stops[k], clues: { ...old.stops[k].clues, ...(k === i + 1 ? { nav: s.clues.nav } : {}) } })); // 別站改過的字留著，只有下一站的方向要重算
      show(); $('arOut').querySelectorAll('.ar-stop')[i].open = true; toast(`第 ${i + 1} 站換成「${short(c.n)}」`);
      return;
    }
    if (!b) return;
    if (b.dataset.ar === 'drop') { now = null; show(); $('arSteps').hidden = true; return; }
    keep();
    if (!now.name || now.stops.some((s) => !s.title || !s.story || Object.values(s.clues).some((c) => !c.t || !c.kid))) { toast('還有空白的欄位，填好才能存'); return; }
    if (!write([now, ...read().filter((x) => x.id !== now.id)])) { toast('這台裝置的空間不夠，沒有存成功'); return; }
    toast(`「${now.name}」存成草稿了`); now = null; show(); $('arSteps').hidden = true; saved(); $('arSaved').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  function saved() {
    const l = read();
    $('arSaved').innerHTML = l.map((x) => `<article class="ad-item" data-id="${esc(x.id)}"><div><strong>${esc(x.name)}</strong><small>${esc(x.area)}・${x.stops.length} 站・約 ${x.km} 公里</small><small>${x.state === 'ok' ? '看過了，等實地確認' : '草稿，還沒看過'}</small></div>
      <div class="ad-item-btns"><button type="button" class="fr-pill" data-do="open">打開</button><button type="button" class="fr-pill" data-do="ok">${x.state === 'ok' ? '改回草稿' : '標成看過了'}</button><button type="button" class="fr-pill ad-danger" data-do="del">刪除</button></div></article>`).join('') || '<p class="ad-empty">還沒有存下來的路線。</p>';
  }
  $('arSaved').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const l = read(), x = l.find((y) => y.id === b.closest('[data-id]').dataset.id);
    if (b.dataset.do === 'open') { now = x; show(); $('arOut').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (b.dataset.do === 'del') { if (!(await ask(`刪除「${x.name}」？`, '刪掉就不能復原。', '刪除'))) return; write(l.filter((y) => y !== x)); } else { x.state = x.state === 'ok' ? 'draft' : 'ok'; write(l); }
    saved();
  });

  /* ----- 現有的任務 ----- */
  let events = [];
  const cities = [...new Set(QUESTS.filter((q) => q.ready).map((q) => (q.auto ? q.area.slice(0, 3) : '桃園市')))];
  $('rtCity').innerHTML = `<option value="">全部縣市</option>${cities.map((c) => `<option>${esc(c)}</option>`).join('')}`;
  function list() {
    const c = $('rtCity').value, n = (t, id) => events.filter((e) => e.t === t && e.k === id).length, l = QUESTS.filter((q) => q.ready && (!c || (q.auto ? q.area.slice(0, 3) : '桃園市') === c));
    $('rtList').innerHTML = `<div class="ch-table"><table><thead><tr><th scope="col">任務</th><th scope="col">地區</th><th scope="col">站數</th><th scope="col">公里</th><th scope="col">出發</th><th scope="col">走完</th></tr></thead><tbody>${l.map((q) => `<tr><th scope="row">${esc(q.name)}</th><td>${esc(q.area)}</td><td>${q.stops.length}</td><td>${q.km}</td><td>${n('start', q.id)}</td><td>${n('finish', q.id)}</td></tr>`).join('')}</tbody></table></div>`;
    $('rtNote').textContent = `${l.length} 條上架中。出發、走完是近 30 天的隊數。`;
  }
  $('rtCity').addEventListener('change', list);
  return {
    async draft(opt) { const d = await draftRoute(opt); return d && { route: pack(d.r, opt), note: d.loose ? LOOSE : '' }; }, // 給總覽的對話框用
    preview: (r) => { const el = document.createElement('div'); el.className = 'ai-res'; el.innerHTML = `<b>${esc(r.name)}</b><small>${esc(r.area)}・${r.stops.length} 站・約 ${r.km} 公里</small><div class="ai-route">${sketch(r.stops)}<ol>${r.stops.map((s) => `<li>${esc(s.name)}</li>`).join('')}</ol></div>`; return el; },
    open(r, note) { now = r; show(note); $('arSteps').hidden = true; $('arOut').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    async load() { saved(); list(); try { events = await api.adminEvents(30); list(); } catch (e) { $('rtNote').textContent = '隊數讀不到，請確認網路。'; } } };
}
