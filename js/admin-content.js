/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  管理員後台・上傳的內容（admin.html）：老照片、地標任務的謎題文字、地點題目、合作店家上下架、家長同意紀錄
  存到 Firestore 的 content/、shops/、consents/；玩家端由 js/cloud-content.js 讀取
*/
import { QUESTS, CLUES, PATCH_MAX, questById } from './quests.js';
import { esc, safeImg, safeUrl, fixUrl, shrinkImage } from './safe.js';

const $ = (id) => document.getElementById(id);
const when = (ms) => (ms ? new Date(ms).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' }) : '剛剛');

/* ---------- 地點名單（跟遊戲地圖同一份） ---------- */
let placesP = null, shopNames = {};
export const loadPlaces = () => (placesP ||= Promise.all(['heritage', 'places', 'oldshops'].map((f) => fetch(`data/game/${f}.json`).then((r) => r.json()).catch(() => ({ items: [] }))))
  .then((l) => new Map(l.flatMap((x) => x.items).map((x) => [x.id, x]))));
export async function placeName(key) {
  if (key.startsWith('shop-')) return shopNames[key.slice(5)] || '合作店家（已移除）';
  const m = /^(\w+)-(\d+)$/.exec(key), q = m && questById(m[1]), s = q?.stops.find((x) => x.n === +m[2]);
  return s ? `${q.name}・第 ${s.n} 關 ${s.name}` : (await loadPlaces()).get(key)?.n || key;
}
// 搜尋地點：打字 → 選一個
function picker(root, { stops = false, onPick }) {
  root.innerHTML = `<label class="ad-field"><span>地點</span><input type="search" placeholder="打地點名稱，例如 赤嵌樓" autocomplete="off" /></label><div class="ad-pick" hidden></div>`;
  const input = root.querySelector('input'), box = root.querySelector('.ad-pick');
  const all = stops ? QUESTS.flatMap((q) => q.stops.map((s) => ({ id: `${q.id}-${s.n}`, n: s.name, a: `${q.name}・第 ${s.n} 關` }))) : [];
  input.addEventListener('input', async () => {
    root.dataset.key = '';
    const v = input.value.trim().replaceAll('台', '臺');
    if (!v) { box.hidden = true; return; }
    const hit = [...all, ...(await loadPlaces()).values()].filter((x) => x.n.replaceAll('台', '臺').includes(v)).slice(0, 8);
    box.innerHTML = hit.length ? hit.map((x) => `<button type="button" data-key="${esc(x.id)}" data-n="${esc(x.n)}"><b>${esc(x.n)}</b><small>${esc(x.a || '')}</small></button>`).join('') : '<p>找不到這個地點</p>';
    box.hidden = false;
  });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-key]');
    if (b) set(b.dataset.key, b.dataset.n);
  });
  const set = (key, n, quiet) => { root.dataset.key = key; root.dataset.n = n; input.value = n; box.hidden = true; if (!quiet) onPick?.(key); };
  return { get: () => (root.dataset.key ? { key: root.dataset.key, name: root.dataset.n } : null), set, clear: () => { root.dataset.key = ''; input.value = ''; } };
}

export function initContent(api, { toast, ask }) {
  let items = [], shops = [], photo = '';
  const fail = (e) => toast(`沒有存成功：${api.authErrorText(e)}`);
  const byType = (t) => items.filter((x) => x.type === t).sort((a, b) => b.at - a.at);
  const data = (x) => { try { return JSON.parse(x.json); } catch (e) { return {}; } };
  async function busy(btn, fn) {
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = '儲存中…';
    try { await fn(); } catch (e) { console.warn(e); fail(e); } finally { btn.disabled = false; btn.textContent = old; }
  }

  /* ----- 老照片 ----- */
  const phPick = picker($('phPlace'), { stops: true });
  $('phFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try { photo = await shrinkImage(f, 1000, 650000); $('phPreview').src = photo; $('phPreview').hidden = false; $('phFileName').textContent = '換一張照片'; } catch (err) { toast(err.message); }
  });
  $('phForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = phPick.get(), link = fixUrl($('phLink').value);
    const miss = !p ? '請先從清單選一個地點' : !photo ? '請選一張照片' : !$('phWhen').value.trim() ? '請填年代，查不到就填「年代不詳」' : !$('phBy').value.trim() ? '請填作者或出處'
      : $('phLink').value.trim() && !link ? '出處連結的網址不對' : !$('phOk').checked ? '請確認是真正的老照片，而且可以使用' : '';
    if (miss) { toast(miss); return; }
    busy($('phSave'), async () => {
      await api.saveContent({ type: 'photo', key: p.key, title: p.name, src: photo, active: true,
        json: JSON.stringify({ when: $('phWhen').value.trim(), by: $('phBy').value.trim(), license: $('phLic').value, link }) });
      toast(`「${p.name}」的老照片上架了`);
      photo = ''; e.target.reset(); phPick.clear(); $('phPreview').hidden = true; $('phFileName').textContent = '選照片';
      await load();
    });
  });

  /* ----- 地標任務謎題 ----- */
  const area = (label, id, v, max, rows = 3) => `<label class="ad-field"><span>${esc(label)}</span><textarea data-q="${id}" rows="${rows}" maxlength="${max}">${esc(v)}</textarea></label>`;
  const q = QUESTS.find((x) => x.ready), origin = JSON.stringify({ stops: q.stops.map((s) => ({ title: s.title, near: s.near, story: s.story, clues: s.clues })), final: { q: q.final.q, hint: q.final.hint } });
  let draft = JSON.parse(origin), stop = 0;
  $('qzStops').innerHTML = `${q.stops.map((s, i) => `<button type="button" class="fr-pill" data-stop="${i}">第 ${s.n} 關</button>`).join('')}<button type="button" class="fr-pill" data-stop="${q.stops.length}">最終謎題</button>`;
  function keep() {
    $('qzEdit').querySelectorAll('[data-q]').forEach((t) => {
      const path = t.dataset.q.split('.'), last = path.pop(), at = path.reduce((o, k) => o[k], stop < q.stops.length ? draft.stops[stop] : draft.final);
      at[last] = t.value.trim();
    });
  }
  function showStop(i) {
    stop = i;
    $('qzStops').querySelectorAll('button').forEach((b, k) => { b.classList.toggle('is-on', k === i); b.setAttribute('aria-pressed', k === i); });
    const s = draft.stops[i];
    $('qzEdit').innerHTML = s ? `<p class="ad-muted">答案：${esc(q.stops[i].name)}（地點、路線和碎片不能在這裡改）</p>
      ${area('關卡標題', 'title', s.title, PATCH_MAX.title, 1)}
      ${Object.entries(CLUES).map(([k, c]) => `<div class="ad-pair">${area(`${c.label}（一般）`, `clues.${k}.t`, s.clues[k].t, PATCH_MAX.clue)}${area(`${c.label}（未滿 12 歲）`, `clues.${k}.kid`, s.clues[k].kid, PATCH_MAX.clue)}</div>`).join('')}
      ${area('第三級提示（近乎答案）', 'near', s.near, PATCH_MAX.near, 2)}${area('過關後的故事（要查得到出處）', 'story', s.story, PATCH_MAX.story, 5)}`
      : `<p class="ad-muted">答案：${esc(q.final.word)}（跟碎片的字綁在一起，不能在這裡改）</p>${area('題目', 'q', draft.final.q, PATCH_MAX.q, 2)}${area('答錯兩次後的提示', 'hint', draft.final.hint, PATCH_MAX.hint)}`;
  }
  $('qzStops').addEventListener('click', (e) => { const b = e.target.closest('[data-stop]'); if (b) { keep(); showStop(+b.dataset.stop); } });
  $('qzSave').addEventListener('click', (e) => {
    keep();
    const blank = draft.stops.findIndex((s) => [s.title, s.near, s.story, ...Object.values(s.clues).flatMap((c) => [c.t, c.kid])].some((x) => !x));
    if (blank >= 0 || !draft.final.q || !draft.final.hint) { showStop(blank >= 0 ? blank : q.stops.length); toast('還有空白的欄位，填好才能存'); return; }
    busy(e.currentTarget, async () => { await api.saveContent({ type: 'quest', key: q.id, title: q.name, json: JSON.stringify(draft), active: true }); toast('謎題已更新，玩家下次打開就會看到'); await load(); });
  });
  $('qzReset').addEventListener('click', async () => {
    const saved = items.find((x) => x.type === 'quest' && x.key === q.id);
    if (!saved) { draft = JSON.parse(origin); showStop(stop); toast('已還原成原本的內容'); return; }
    if (!(await ask('改回原本的謎題？', '你在後台改過的文字會刪掉，不能復原。', '改回原本的'))) return;
    try { await api.deleteContent(saved.id); draft = JSON.parse(origin); showStop(stop); await load(); toast('已改回原本的謎題'); } catch (e) { fail(e); }
  });

  /* ----- 地點題目 ----- */
  const pqPick = picker($('pqPlace'), { onPick: async (k) => {
    const old = items.find((x) => x.type === 'quiz' && x.key === k), d = old ? data(old) : {}, p = (await loadPlaces()).get(k);
    $('pqStory').value = d.story || p?.d || ''; $('pqQ').value = d.q || ''; $('pqRight').value = d.right || ''; $('pqWhy').value = d.why || '';
    [1, 2, 3].forEach((n) => { $(`pqWrong${n}`).value = d.wrong?.[n - 1] || ''; });
  } });
  $('pqForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const p = pqPick.get(), v = (id) => $(id).value.trim(), wrong = [1, 2, 3].map((n) => v(`pqWrong${n}`)).filter(Boolean);
    const miss = !p ? '請先從清單選一個地點' : !v('pqStory') ? '請填故事，答案要在故事裡' : !v('pqQ') || !v('pqRight') ? '請填題目和正確答案' : wrong.length < 2 ? '至少要兩個錯的選項' : new Set([v('pqRight'), ...wrong]).size <= wrong.length ? '選項不能重複' : '';
    if (miss) { toast(miss); return; }
    busy($('pqSave'), async () => {
      await api.saveContent({ type: 'quiz', key: p.key, title: p.name, active: true, json: JSON.stringify({ story: v('pqStory'), q: v('pqQ'), right: v('pqRight'), wrong, why: v('pqWhy') }) });
      toast(`「${p.name}」的題目存好了`); e.target.reset(); pqPick.clear(); await load();
    });
  });

  /* ----- 清單：老照片、題目 ----- */
  const row = (x, sub, img) => `<article class="ad-item" data-id="${esc(x.id)}">${img ? `<img src="${esc(img)}" alt="" data-zoom-img="1" />` : ''}
    <div><strong>${esc(x.title)}</strong><small>${sub}</small><small>${x.active ? '上架中' : '已下架'}・${esc(when(x.at))}</small></div>
    <div class="ad-item-btns">${x.type === 'quiz' ? '<button type="button" class="fr-pill" data-do="edit">修改</button>' : ''}<button type="button" class="fr-pill" data-do="toggle">${x.active ? '下架' : '上架'}</button><button type="button" class="fr-pill ad-danger" data-do="delete">刪除</button></div></article>`;
  function renderItems() {
    const ph = byType('photo'), qz = byType('quiz');
    $('phList').innerHTML = ph.map((x) => { const d = data(x); return row(x, `${esc(d.when)}・${esc(d.by)}・${esc(d.license)}`, safeImg(x.src)); }).join('') || '<p class="ad-empty">還沒有從後台上傳的老照片。遊戲裡本來就有 30 張。</p>';
    $('pqList').innerHTML = qz.map((x) => row(x, esc(data(x).q))).join('') || '<p class="ad-empty">還沒有自己出的題目。沒有的地點，遊戲會從故事自動出題。</p>';
    const qs = items.find((x) => x.type === 'quest' && x.key === q.id);
    $('qzState').textContent = qs ? `後台改過，更新於 ${when(qs.at)}` : '目前是原本的內容';
  }
  async function act(e) {
    const b = e.target.closest('[data-do]');
    if (!b) return;
    const x = items.find((y) => y.id === b.closest('[data-id]').dataset.id);
    if (b.dataset.do === 'edit') { pqPick.set(x.key, x.title); $('pqForm').scrollIntoView({ behavior: 'smooth' }); return; }
    if (b.dataset.do === 'delete' && !(await ask(`刪除「${x.title}」？`, '刪掉就不能復原。只是暫時不想用的話，按「下架」就好。', '刪除'))) return;
    b.disabled = true;
    try {
      if (b.dataset.do === 'delete') await api.deleteContent(x.id); else await api.saveContent({ ...x, active: !x.active });
      toast(b.dataset.do === 'delete' ? '已刪除' : x.active ? '已下架' : '已上架');
      await load();
    } catch (err) { fail(err); b.disabled = false; }
  }
  $('phList').addEventListener('click', act); $('pqList').addEventListener('click', act);

  /* ----- 合作店家 ----- */
  function renderShops() {
    $('spList').innerHTML = shops.map((s) => `<article class="ad-item" data-shop="${esc(s.id)}">${safeImg(s.photo) ? `<img src="${esc(safeImg(s.photo))}" alt="" data-zoom-img="1" />` : ''}
      <div><strong>${esc(s.name)}</strong><small>${esc([s.category, s.address].filter(Boolean).join('・'))}</small><p>${esc(s.intro)}</p>
        ${s.coupon ? `<small>優惠：${esc(s.coupon.title)}（到 ${esc(s.coupon.until)}）</small>` : ''}${safeUrl(s.link) ? `<small><a href="${esc(safeUrl(s.link))}" target="_blank" rel="noopener noreferrer">店家連結</a></small>` : ''}
        <small>${s.hidden ? '已被管理員下架' : s.active ? '上架中' : '店家自己關閉'}</small></div>
      <div class="ad-item-btns"><button type="button" class="fr-pill" data-hide="${s.hidden ? '0' : '1'}">${s.hidden ? '恢復上架' : '下架'}</button></div></article>`).join('') || '<p class="ad-empty">還沒有店家上架。商家審核通過後，可以自己在商家後台填寫。</p>';
  }
  $('spList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-hide]');
    if (!b) return;
    const s = shops.find((x) => x.id === b.closest('[data-shop]').dataset.shop);
    b.disabled = true;
    try { await api.adminHideShop(s.id, b.dataset.hide === '1'); toast(b.dataset.hide === '1' ? `「${s.name}」已下架` : `「${s.name}」恢復上架`); await load(); } catch (err) { fail(err); b.disabled = false; }
  });

  /* ----- 家長同意 ----- */
  async function loadConsents() {
    try {
      const l = await api.adminListConsents();
      $('csList').innerHTML = l.length ? `<div class="ch-table"><table><thead><tr><th scope="col">時間</th><th scope="col">任務</th><th scope="col">未滿 12 歲</th><th scope="col">12～17 歲</th><th scope="col">大人</th><th scope="col">帳號代碼</th><th></th></tr></thead><tbody>${l.map((c) => `
        <tr data-cid="${esc(c.id)}"><th scope="row">${esc(when(c.at))}</th><td>${esc(questById(c.quest)?.name || c.quest)}</td><td>${+c.kids}</td><td>${+c.teens}</td><td>${+c.adults}</td><td>${esc(String(c.uid).slice(0, 8))}</td><td><button type="button" class="fr-pill ad-danger">刪除</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="ad-empty">還沒有同意紀錄。</p>';
    } catch (e) { console.warn(e); $('csList').innerHTML = '<p class="ad-empty">讀不到同意紀錄，請確認網路，或雲端規則是否已經更新。</p>'; }
  }
  $('csList').addEventListener('click', async (e) => {
    const tr = e.target.closest('button') && e.target.closest('[data-cid]');
    if (!tr || !(await ask('刪除這筆同意紀錄？', '只有家長要求刪除時才需要。刪掉就不能復原。', '刪除'))) return;
    try { await api.adminDeleteConsent(tr.dataset.cid); toast('已刪除'); await loadConsents(); } catch (err) { fail(err); }
  });

  let first = true;
  async function load() {
    try { [items, shops] = await Promise.all([api.listContent(), api.listShops()]); } catch (e) { console.warn(e); toast('讀不到上傳的內容，雲端規則可能還沒更新'); }
    shopNames = Object.fromEntries(shops.map((s) => [s.id, s.name]));
    if (first) { first = false; const s = items.find((x) => x.type === 'quest' && x.key === q.id); if (s) { const d = data(s); if (d.stops?.length === q.stops.length && d.final) draft = d; } showStop(0); }
    renderItems(); renderShops();
    return { shops: shops.filter((s) => s.active && !s.hidden).length };
  }
  return { load, loadConsents };
}
