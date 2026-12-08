/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 附近 YouBike（nearby.html）
  資料來源（兩個都允許網頁直接讀取，不用金鑰）：
    1. 全台站點：https://apis.youbike.com.tw/json/station-yb2.json（YouBike 官網用的資料，約 1 MB，含各縣市）
       欄位：available_spaces = 可借車輛、available_spaces_detail.eyb = 其中電輔車、empty_spaces = 可還空位、status 1 = 營運中
    2. 備用（只有台北市）：臺北市政府開放資料 youbike_immediate.json
       欄位：available_rent_bikes = 可借、available_return_bikes = 可還、act "1" = 營運中
  ⚠️ sw.js 不能快取這些網址（即時資料），已在 sw.js 的 fetch 裡排除。
*/

const YB_SOURCES = [
  {
    url: 'https://apis.youbike.com.tw/json/station-yb2.json',
    map: (s) => ({
      id: s.station_no, name: s.name_tw, area: s.district_tw, addr: s.address_tw,
      lat: +s.lat, lng: +s.lng, bikes: s.available_spaces,
      ebikes: (s.available_spaces_detail && s.available_spaces_detail.eyb) || 0,
      empty: s.empty_spaces, open: s.status === 1, time: s.updated_at,
    }),
  },
  {
    url: 'https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json',
    map: (s) => ({
      id: s.sno, name: s.sna, area: s.sarea, addr: s.ar,
      lat: +s.latitude, lng: +s.longitude, bikes: s.available_rent_bikes, ebikes: 0,
      empty: s.available_return_bikes, open: s.act === '1', time: s.mday,
    }),
  },
];

// 拿不到定位時可以選的地點（之後可換成謎題路線的起點）
const SPOTS = [
  { name: '台北車站', lat: 25.0478, lng: 121.5170 },
  { name: '台中車站', lat: 24.1372, lng: 120.6869 },
  { name: '南屯老街', lat: 24.1385, lng: 120.6430 },
  { name: '台南車站', lat: 22.9971, lng: 120.2127 },
  { name: '高雄美麗島', lat: 22.6316, lng: 120.3020 },
];

const SHOW = 8;           // 顯示最近幾站
const REFRESH_MS = 60000; // 每 60 秒自動更新

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let stations = [];
let here = null;       // { lat, lng, label }
let fetchedAt = 0;
let timer = null;

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2200);
}

/* ========== 距離 ========== */
function meters(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function distText(m) {
  const walk = Math.max(1, Math.round(m / 75)); // 步行約每分鐘 75 公尺
  return (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`) + `・走路 ${walk} 分`;
}
const cleanName = (n) => String(n || '').replace(/^YouBike2\.0_/, '');

/* ========== 抓資料 ========== */
async function loadStations() {
  for (const src of YB_SOURCES) {
    try {
      const res = await fetch(src.url, { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      const raw = await res.json();
      const list = raw.map(src.map).filter((s) => s.open && isFinite(s.lat) && isFinite(s.lng));
      if (list.length) { stations = list; fetchedAt = Date.now(); return true; }
    } catch (e) { /* 換下一個來源 */ }
  }
  return false;
}

async function refresh(silent) {
  const btn = $('ybRefresh');
  btn.classList.add('is-spin');
  if (!silent && !stations.length) renderSkeleton();
  const ok = await loadStations();
  btn.classList.remove('is-spin');
  if (!ok) {
    if (!stations.length) {
      $('ybList').innerHTML = '';
      $('ybStatus').textContent = navigator.onLine === false ? '目前沒有網路，連上網路後再按右上角重新整理。' : 'YouBike 資料暫時讀不到，等一下再按右上角重新整理。';
    } else if (!silent) toast('更新失敗，先顯示上一次的資料');
    return;
  }
  if (!silent) toast('已更新 YouBike 即時資料');
  render();
}

/* ========== 畫面 ========== */
function renderSkeleton() {
  $('ybStatus').textContent = '';
  $('ybList').innerHTML = '<div class="nb-skel"></div><div class="nb-skel"></div><div class="nb-skel"></div>';
}
function numBox(n, label, sub) {
  const cls = n === 0 ? ' is-zero' : n <= 3 ? ' is-low' : '';
  return `<div class="nb-num${cls}"><b>${n}</b><span>${label}</span><small>${sub}</small></div>`;
}
function render() {
  $('ybTime').textContent = fetchedAt ? `${new Date(fetchedAt).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })} 更新` : '';
  if (!here || !stations.length) return;
  const q = $('ybSearch').value.trim();
  const norm = (t) => String(t).replace(/臺/g, '台'); // 「台北」「臺北」都找得到
  let list = stations;
  if (q) list = list.filter((s) => norm(cleanName(s.name) + s.area + s.addr).includes(norm(q)));
  list = list.map((s) => Object.assign({ m: meters(here, s) }, s)).sort((a, b) => a.m - b.m).slice(0, SHOW);

  if (!list.length) {
    $('ybList').innerHTML = '';
    $('ybStatus').textContent = q ? `找不到「${q}」相關的站點` : '附近沒有 YouBike 站點';
    return;
  }
  $('ybStatus').textContent = !q && list[0].m > 3000 ? '你附近 3 公里內沒有 YouBike 站，下面是離你最近的幾站。' : '';
  $('ybList').innerHTML = list.map((s) => {
    const dest = `${s.lat},${s.lng}`;
    const nav = `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=walking`;
    return `<a class="card nb-station" href="${nav}" target="_blank" rel="noopener" aria-label="${esc(cleanName(s.name))}，可借 ${s.bikes} 台，可還 ${s.empty} 位，${distText(s.m)}，點一下用地圖導航">
      <div class="nb-head"><strong>${esc(cleanName(s.name))}</strong><span class="nb-dist">${distText(s.m)}</span></div>
      <div class="nb-addr">${esc(s.area)}・${esc(s.addr)}</div>
      <div class="nb-nums">
        ${numBox(s.bikes, '台可借', s.ebikes ? `其中電輔車 ${s.ebikes} 台` : '一般車')}
        ${numBox(s.empty, '位可還', s.empty ? '騎到這裡可以還車' : '目前停滿了')}
      </div>
      <div class="nb-go">導航過去<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></div>
    </a>`;
  }).join('');
}

/* ========== 位置 ========== */
function setHere(lat, lng, label) {
  here = { lat, lng, label };
  $('ybWhere').textContent = label;
  render();
}
function useGps() {
  if (!navigator.geolocation) { pickFallback('這支手機不能定位'); return; }
  $('ybWhere').textContent = '正在取得你的位置…';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      setHere(pos.coords.latitude, pos.coords.longitude, '你目前的位置附近');
      $('ybPick').hidden = true;
    },
    (err) => pickFallback(err.code === 1 ? '沒有定位權限' : '定位失敗'),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
  );
}
function pickFallback(reason) {
  $('ybPick').hidden = false;
  if (!here) setHere(SPOTS[1].lat, SPOTS[1].lng, `${reason}，先顯示「${SPOTS[1].name}」附近`);
}
$('ybSpots').innerHTML = SPOTS.map((p, i) => `<button class="fr-pill" type="button" data-spot="${i}">${p.name}</button>`).join('');
$('ybSpots').addEventListener('click', (e) => {
  const b = e.target.closest('[data-spot]');
  if (!b) return;
  const p = SPOTS[b.dataset.spot];
  $('ybSearch').value = '';
  document.querySelectorAll('[data-spot]').forEach((x) => x.classList.toggle('is-on', x === b));
  setHere(p.lat, p.lng, `「${p.name}」附近`);
});
$('ybPickBtn').addEventListener('click', () => { $('ybPick').hidden = !$('ybPick').hidden; if (!$('ybPick').hidden) $('ybSearch').focus(); });
$('ybUseGps').addEventListener('click', () => { document.querySelectorAll('[data-spot]').forEach((x) => x.classList.remove('is-on')); useGps(); });
let searchTimer;
$('ybSearch').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(render, 200); });
$('ybRefresh').addEventListener('click', () => refresh(false));

/* ========== 自動更新：畫面在前景時每分鐘更新一次 ========== */
function startTimer() { clearInterval(timer); timer = setInterval(() => refresh(true), REFRESH_MS); }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clearInterval(timer); return; }
  if (Date.now() - fetchedAt > REFRESH_MS) refresh(true);
  startTimer();
});

/* ========== 開始 ========== */
renderSkeleton();
useGps();
refresh(true).then(render);
startTimer();
