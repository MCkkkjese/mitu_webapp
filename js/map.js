/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 足跡地圖頁（map.html）
  需要先載入 js/avatar.js、js/levels.js、js/counties.js、js/footprint.js。
  點縣市 → 下方滑出面板：已完成／去過的看回憶，沒去過的看推薦路線與低碳交通。
  「分享我的足跡」用 canvas 畫一張 1080×1920（IG 限動）圖片，可直接分享或下載。
*/
const FP = window.MITU_FOOTPRINT;
const $ = (id) => document.getElementById(id);
const byId = (id) => MITU_COUNTIES.find((c) => c.id === id);
const WISH_KEY = 'mitu-wishlist';

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2200);
}
function loadWish() { try { return JSON.parse(localStorage.getItem(WISH_KEY) || '[]'); } catch (e) { return []; } }
function saveWish(list) { try { localStorage.setItem(WISH_KEY, JSON.stringify(list)); } catch (e) {} }
function myProfile() {
  try { return Object.assign({ name: '偵探', look: { hat: true } }, JSON.parse(localStorage.getItem('mitu-profile') || 'null') || {}); }
  catch (e) { return { name: '偵探', look: { hat: true } }; }
}

/* ========== 上方數字 ========== */
function renderStats() {
  const t = FP.totals();
  const num = (n, u, l) => `<div class="mp-num"><b>${n}<small>${u}</small></b><span>${l}</span></div>`;
  $('mpNums').innerHTML = num(t.lit, `/ ${t.all}`, '點亮縣市') + num(t.km, 'km', '低碳里程') + num(t.co2, 'kg', '減少碳排');
  $('mpBar').setAttribute('aria-valuenow', t.lit);
  $('mpBarFill').style.setProperty('--p', Math.round((t.lit / t.all) * 100) + '%');
}

/* ========== 地圖 ========== */
let selected = null;
function renderMap() {
  $('mpMap').innerHTML = FP.taiwanSvg({ interactive: true, selected });
}
$('mpMap').addEventListener('click', (e) => {
  const p = e.target.closest('[data-county]');
  if (p) openCounty(p.dataset.county, p);
});
$('mpMap').addEventListener('keydown', (e) => {
  const p = e.target.closest('[data-county]');
  if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCounty(p.dataset.county, p); }
});

/* ========== 縣市面板 ========== */
const ICON_OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12l4 4 8-8"/></svg>';
const ICON_FIND = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>';
const ICON_BIKE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h6l2 7M10 9l3 7H6M14 6h3"/></svg>';

let sheetOpener = null;
function openCounty(id, opener) {
  const c = byId(id);
  const f = FP.FOOTPRINT[id];
  const st = FP.stateOf(id);
  selected = id;
  renderMap();
  sheetOpener = opener ? opener.dataset.county : null;

  const tag = { done: ['已完成', 'mp-tag-done'], visit: ['去過、還沒完成', 'mp-tag-visit'], none: ['還沒去過', 'mp-tag-none'] }[st];
  let html = `<div class="mp-title"><h2 id="sheetTitle">${c.name}</h2><span class="mp-tag ${tag[1]}">${tag[0]}</span></div>`;
  let btns = '';

  if (f) {
    const solved = f.puzzles.length;
    html += `<p class="mp-sub">第一次來：${f.first}・和${f.team}</p>
      <div class="mp-box">
        <div class="mp-num"><b>${solved}<small>${st === 'done' ? '題' : ` / ${f.total} 題`}</small></b><span>解開謎題</span></div>
        <div class="mp-num"><b>${f.km}<small>km</small></b><span>走路＋騎車</span></div>
        <div class="mp-num"><b>${f.co2}<small>kg</small></b><span>減少碳排</span></div>
      </div>
      <h3 class="mp-h3">在這裡解開的謎題</h3>
      ${f.puzzles.map(([t, m]) => `<div class="mp-row"><span class="mp-check">${ICON_OK}</span><div><strong>${t}</strong><span>${m}</span></div></div>`).join('')}`;
    const left = Math.max(0, f.total - solved);
    btns = `<button class="fr-btn fr-btn-line" type="button" data-act="album">看相簿回憶</button>
      <button class="fr-btn" type="button" data-act="play">${left ? `${c.short}還有 ${left} 題` : `再挑戰${c.short}`}</button>`;
    if (st === 'visit') html = html.replace('</p>', `</p><p class="mp-sub">再解 ${left} 題就能點亮${c.short}</p>`);
  } else {
    const r = FP.RECOMMEND[id];
    const wished = loadWish().includes(id);
    html += `<p class="mp-sub">${r ? r.hint : `還沒有在${c.short}解過謎題`}</p>
      <div class="mp-transit">${ICON_BIKE}<span>${r ? r.transit : `搭台鐵或客運到${c.short}，下車改騎 YouBike 或走路，就是最低碳的玩法`}</span></div>`;
    if (r) {
      html += `<h3 class="mp-h3">推薦謎題路線</h3><div class="mp-routes">${r.routes.map(([t, m, g]) =>
        `<div class="mp-route"><span class="mp-route-ic">${ICON_FIND}</span><div><strong>${t}</strong><span>${m}</span><em>${g}</em></div></div>`).join('')}</div>`;
    } else {
      html += `<div class="mp-empty">${c.short}的謎題路線還在準備中。先加入想去清單，上架時就會通知你。</div>`;
    }
    btns = `<button class="fr-btn fr-btn-line" type="button" data-act="wish" aria-pressed="${wished}">${wished ? '已在想去清單' : '加入想去清單'}</button>
      <a class="fr-btn" href="friends.html">約隊友一起去</a>`;
  }
  $('sheetBody').innerHTML = html;
  $('sheetBtns').innerHTML = btns;
  $('sheetBtns').dataset.county = id;
  showSheet($('sheet'));
}

function showSheet(el) {
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('is-open'));
  const first = el.querySelector('.mp-grab');
  if (first) first.focus({ preventScroll: true });
}
function hideSheet(el, after) {
  el.classList.remove('is-open');
  setTimeout(() => { el.hidden = true; if (after) after(); }, 280);
}
function closeCounty() {
  if ($('sheet').hidden) return;
  hideSheet($('sheet'));
  const back = sheetOpener;
  selected = null;
  renderMap();
  if (back) { const p = $('mpMap').querySelector(`[data-county="${back}"]`); if (p) p.focus({ preventScroll: true }); }
}
document.querySelectorAll('[data-close-sheet]').forEach((b) => b.addEventListener('click', closeCounty));

$('sheetBtns').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const id = $('sheetBtns').dataset.county;
  if (b.dataset.act === 'album') toast('相簿回憶（尚未實作）');
  if (b.dataset.act === 'play') location.href = 'index.html?start=team';
  if (b.dataset.act === 'wish') {
    let list = loadWish();
    const on = !list.includes(id);
    list = on ? list.concat(id) : list.filter((x) => x !== id);
    saveWish(list);
    b.textContent = on ? '已在想去清單' : '加入想去清單';
    b.setAttribute('aria-pressed', on);
    toast(on ? `已把${byId(id).short}加入想去清單` : `已從想去清單移除${byId(id).short}`);
  }
});

/* ========== 分享卡：canvas 畫 1080×1920 ========== */
function svgToImage(svg) {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
async function makeShareCard() {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  const W = 1080, H = 1920;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const serif = '"Noto Sans TC", sans-serif', sans = '"Noto Sans TC", sans-serif';

  ctx.fillStyle = '#2F6B4F'; ctx.fillRect(0, 0, W, H);

  // 頭像、暱稱、段位
  const prof = myProfile();
  const avSvg = mituAvatar(Object.assign({ size: 140 }, prof.look)).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  try { ctx.drawImage(await svgToImage(avSvg), 80, 90, 140, 140); } catch (e) {}
  ctx.fillStyle = '#F6EEDC'; ctx.font = `700 46px ${sans}`; ctx.textBaseline = 'alphabetic';
  ctx.fillText(prof.name, 250, 155);
  ctx.fillStyle = '#CFE2D4'; ctx.font = `500 34px ${sans}`;
  ctx.fillText(window.mituRank ? mituRank(MITU_ME.lv) : '', 250, 205);
  ctx.fillStyle = '#E9A23B'; ctx.font = `800 52px ${sans}`; ctx.textAlign = 'right';
  ctx.fillText('MiTu', W - 80, 175);

  // 標題
  ctx.textAlign = 'center'; ctx.fillStyle = '#F6EEDC'; ctx.font = `900 84px ${serif}`;
  ctx.fillText('我的謎途足跡', W / 2, 360);

  // 地圖（白色圓角卡片）
  ctx.fillStyle = '#FFFBF2'; roundRect(ctx, 90, 420, W - 180, 1060, 56); ctx.fill();
  const style = '<style>.fp-c{stroke:#FFFBF2;stroke-width:.9;stroke-linejoin:round}.fp-inset{fill:none;stroke:#C9BC9F;stroke-width:1;stroke-dasharray:3 3}</style>';
  const mapSvg = FP.taiwanSvg({ labels: false }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="780" height="968" ').replace('>', '>' + style);
  try { ctx.drawImage(await svgToImage(mapSvg), 150, 466, 780, 968); } catch (e) {}

  // 數字
  const t = FP.totals();
  [[`${t.lit}`, ` / ${t.all}`, '點亮縣市'], [`${t.km}`, ' km', '低碳里程'], [`${t.co2}`, ' kg', '減少碳排']].forEach(([n, u, l], i) => {
    const x = 200 + i * 340;
    ctx.textAlign = 'right'; ctx.fillStyle = '#E9A23B'; ctx.font = `800 76px ${sans}`;
    const nw = ctx.measureText(n).width;
    ctx.font = `700 38px ${sans}`;
    const uw = ctx.measureText(u).width;
    ctx.textAlign = 'left';
    ctx.font = `800 76px ${sans}`; ctx.fillText(n, x - (nw + uw) / 2, 1600);
    ctx.fillStyle = '#F6EEDC'; ctx.font = `700 38px ${sans}`; ctx.fillText(u, x - (nw + uw) / 2 + nw, 1600);
    ctx.textAlign = 'center'; ctx.fillStyle = '#CFE2D4'; ctx.font = `500 34px ${sans}`; ctx.fillText(l, x, 1656);
  });

  // 標語
  ctx.fillStyle = '#F6EEDC'; ctx.font = `700 40px ${serif}`; ctx.textAlign = 'center';
  ctx.fillText('讓迷路，成為一種樂趣。', W / 2, 1810);
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}

let shareBlob = null, shareUrl = null;
async function openShare() {
  toast('正在產生分享卡…');
  try { shareBlob = await makeShareCard(); } catch (e) { shareBlob = null; }
  if (!shareBlob) { toast('分享卡產生失敗，請再試一次'); return; }
  if (shareUrl) URL.revokeObjectURL(shareUrl);
  shareUrl = URL.createObjectURL(shareBlob);
  $('shareImg').src = shareUrl;
  $('shareDownload').href = shareUrl;
  showSheet($('shareSheet'));
}
$('shareBtn').addEventListener('click', openShare);
$('shareTop').addEventListener('click', openShare);
document.querySelectorAll('[data-close-share]').forEach((b) => b.addEventListener('click', () => hideSheet($('shareSheet'))));
$('shareSend').addEventListener('click', async () => {
  const file = new File([shareBlob], '謎途足跡.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: '我的謎途足跡', text: '一起來謎途解謎！' }); } catch (e) {}
  } else {
    $('shareDownload').click();
    toast('這個瀏覽器不能直接分享，已幫你下載圖片');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('shareSheet').hidden) hideSheet($('shareSheet')); else closeCounty();
});

/* ========== 開始 ========== */
renderStats();
renderMap();
