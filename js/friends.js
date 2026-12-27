/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 好友頁互動（friends.html）
  目前全部是示範用的假資料，集中寫在下面的 DATA；之後接資料庫時只要換掉這裡。
  需要先載入 js/avatar.js（畫卡通小人）、js/levels.js（段位）、js/vendor/qrcode.js（產生條碼）；
  掃描條碼時才會載入 js/vendor/jsQR.js（辨識條碼）。
*/

/* ========== 假資料 ========== */
// lv：等級（1–50），段位名稱由 js/levels.js 的 mituRank() 換算
const PEOPLE = {
  me:  { name: '你',   look: { hat: true },                                          lv: MITU_ME.lv },
  dad: { name: '爸爸', look: { hair: '#23302A', shirt: '#7A4E2D' },                  lv: 12 },
  mom: { name: '媽媽', look: { hair: '#4A2E18', shirt: '#D9A04A', hat: true },       lv: 14 },
  sis: { name: '妹妹', look: { skin: '#F5D2B0', hair: '#7A4E2D', shirt: '#8CC08A' }, lv: 3 },
  mei: { name: '小美', look: { hair: '#4A2E18', shirt: '#D9A04A' },                  lv: 23 },
  kai: { name: '阿凱', look: { skin: '#E8B88E', hair: '#23302A', shirt: '#3E6B4F' }, lv: 9 },
};

const TEAMS = [
  { id: 'family', name: '家人隊',     members: ['me', 'dad', 'mom', 'sis'], weekKm: 6.2 },
  { id: 'uni',    name: '大學朋友隊', members: ['me', 'mei', 'kai'],        weekKm: 3.4 },
];

// 自己建立的隊伍：存在這支手機的瀏覽器（localStorage），重開 App 還在；之後接資料庫再改成存到雲端
const SAVED_TEAMS_KEY = 'mitu-custom-teams';
function loadCustomTeams() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_TEAMS_KEY) || '[]');
    saved.forEach((t) => { if (t && t.id && t.name && Array.isArray(t.members)) TEAMS.push(t); });
  } catch (e) { /* 讀不到就當沒有 */ }
}
function saveCustomTeams() {
  try { localStorage.setItem(SAVED_TEAMS_KEY, JSON.stringify(TEAMS.filter((t) => t.custom))); } catch (e) {}
}
loadCustomTeams();

// 本週低碳排行榜：km = 步行／騎車公里數，kg = 少排的二氧化碳
const RANKING = [
  { who: 'mei', km: 8.4, kg: 1.6 },
  { who: 'me',  km: 6.2, kg: 1.2 },
  { who: 'kai', km: 4.9, kg: 0.9 },
];

// 好友求救（null = 目前沒人求救）
let SOS = { who: 'sis', stage: '貓咪壁畫' };

const FEED = [
  { who: 'mei', text: '完成了「南屯老街的石獅之謎」', meta: '2 小時前・走了 1.8 km', photo: 'street', likes: 12, comments: 3 },
  { who: 'kai', text: '解開了「公園裡的老樹密碼」',   meta: '昨天・騎 YouBike 3.2 km', photo: 'park', likes: 5, comments: 1 },
];

// 好友清單（shared = 一起去過的城市、photos = 合照）
const FRIENDS = [
  { who: 'mei', note: '一起去過 3 個城市', shared: ['台中', '南投', '台南'], photos: ['lake', 'park'], days: 32 },
  { who: 'kai', note: '一起去過 1 個城市', shared: ['台中'], photos: ['street'], days: 12 },
  { who: 'dad', note: '家人隊',           shared: ['台中', '南投'], photos: ['lake'], days: 120 },
];

const ROUTES = [
  { id: 'lion',  title: '南屯老街的石獅之謎', meta: '5 關・1.8 km・步行 40 分鐘' },
  { id: 'signs', title: '巷弄裡的老招牌',     meta: '4 關・2.6 km・建議騎 YouBike' },
];
const TIMES = ['今天下午', '週六上午 10:00', '自訂時間'];

// 用 QR Code 加的好友：存在這支手機（localStorage 的 mitu-added-friends），重開 App 還在
const ADDED_KEY = 'mitu-added-friends';
try {
  (JSON.parse(localStorage.getItem(ADDED_KEY) || '[]') || []).forEach((f) => {
    PEOPLE['f-' + f.id] = { name: f.name, look: f.look || {}, lv: 1, id: f.id };
    FRIENDS.push({ who: 'f-' + f.id, note: '用 QR Code 加的好友', shared: [], photos: [], days: 0 });
  });
} catch (e) {}
Object.values(PEOPLE).forEach((p) => { p.level = mituRank(p.lv); });

/* 照片示意圖（之後換成玩家真的拍的照片） */
const PHOTO = {
  street: '<rect width="300" height="200" fill="#F1DDBF"/><rect y="160" width="300" height="40" fill="#D9C7A4"/><path d="M20 160V70l70-40 70 40v90Z" fill="#B5643C"/><path d="M176 160V60h110v100Z" fill="#E3C08E"/><rect x="196" y="80" width="28" height="26" fill="#FBF8F0"/><rect x="240" y="80" width="28" height="26" fill="#FBF8F0"/><rect x="70" y="110" width="40" height="50" fill="#23302A"/><ellipse cx="236" cy="140" rx="26" ry="26" fill="#B9B2A3"/><circle cx="236" cy="116" r="18" fill="#C8C1B2"/>',
  lake:   '<rect width="300" height="200" fill="#CFE2D4"/><path d="M0 110l70-60 60 40 60-50 110 80v80H0Z" fill="#8CC08A"/><path d="M0 130h300v70H0Z" fill="#9CC3CC"/><circle cx="236" cy="40" r="20" fill="#D9A04A"/>',
  park:   '<rect width="300" height="200" fill="#DCE7EC"/><rect y="130" width="300" height="70" fill="#B9D3BE"/><circle cx="80" cy="90" r="44" fill="#5E9A5C"/><rect x="74" y="110" width="12" height="40" fill="#7A4E2D"/><circle cx="220" cy="100" r="34" fill="#8CC08A"/><rect x="215" y="118" width="10" height="34" fill="#7A4E2D"/>',
};

// 自己的暱稱與卡通小人：在設定頁改（js/settings.js 存在 localStorage 的 mitu-profile）
let myName = '偵探';
try {
  const prof = JSON.parse(localStorage.getItem('mitu-profile') || 'null');
  if (prof && prof.look) PEOPLE.me.look = Object.assign({}, PEOPLE.me.look, prof.look);
  if (prof && prof.name) myName = prof.name;
} catch (e) {}

/* ========== 小工具 ========== */
const $ = (id) => document.getElementById(id);
const av = (key, size) => mituAvatar(Object.assign({ size: size || 40, label: PEOPLE[key].name }, PEOPLE[key].look));
const photo = (key, label) => `<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}">${PHOTO[key]}</svg>`;
const CHEV = '<svg class="fr-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const CHECK = '<span class="fr-check"><svg viewBox="0 0 24 24"><path d="M6 12l4 4 8-8"/></svg></span>';

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2200);
}

/* ========== 隊伍 ========== */
let currentTeam = TEAMS[0].id;
function renderTeams() {
  $('teamPills').innerHTML =
    TEAMS.map((t) => `<button class="fr-pill${t.id === currentTeam ? ' is-on' : ''}" type="button" role="tab" aria-selected="${t.id === currentTeam}" data-team="${t.id}">${t.name}</button>`).join('') +
    '<button class="fr-pill" type="button" data-team="new">＋ 新隊伍</button>';
  const team = TEAMS.find((t) => t.id === currentTeam);
  $('teamCard').innerHTML = `
    <div class="fr-team-head"><strong>${team.name}</strong><span>${team.members.length} 人・${team.weekKm ? `本週一起走了 ${team.weekKm} km` : '還沒一起出發過'}</span></div>
    <div class="fr-avatars">${team.members.map((m) => av(m, 48)).join('')}</div>
    <button class="fr-gold-btn" type="button" data-open="invite">邀請一起出發</button>`;
}
$('teamPills').addEventListener('click', (e) => {
  const b = e.target.closest('[data-team]');
  if (!b) return;
  if (b.dataset.team === 'new') { openPanel('newteam', b); return; }
  currentTeam = b.dataset.team;
  renderTeams();
  resetInvite();
});

/* ========== 求救 ========== */
function renderSos() {
  const card = $('sosCard');
  if (!SOS) { card.hidden = true; return; }
  const p = PEOPLE[SOS.who];
  card.hidden = false;
  card.innerHTML = `
    <div class="fr-sos-who">${av(SOS.who, 40)}<div><strong>${p.name}在求救！</strong><span>卡在「${SOS.stage}」這一關，想要一個提示</span></div></div>
    <div class="fr-row-btns">
      <button class="fr-btn fr-btn-gold" type="button" id="sosSend">送${p.name}一個提示</button>
      <button class="fr-btn fr-btn-ghost" type="button" id="sosLater">稍後</button>
    </div>`;
  $('sosSend').addEventListener('click', () => { toast(`已送出提示給${p.name}`); SOS = null; renderSos(); });
  $('sosLater').addEventListener('click', () => { SOS = null; renderSos(); });
}

/* ========== 排行榜 ========== */
function renderRanking() {
  $('rankList').innerHTML = RANKING.map((r, i) => `
    <div class="fr-rank-row${r.who === 'me' ? ' is-me' : ''}">
      <span class="fr-medal fr-medal-${i + 1}">${i + 1}</span>${av(r.who, 32)}
      <span class="fr-rank-name">${PEOPLE[r.who].name}</span>
      <span class="fr-rank-km">${r.km} km</span><span class="fr-rank-kg">−${r.kg} kg</span>
    </div>`).join('');
}

/* ========== 好友動態 ========== */
function renderFeed() {
  $('feed').innerHTML = FEED.map((f, i) => `
    <article class="card fr-post">
      <div class="fr-post-head">${av(f.who, 36)}<p><b>${PEOPLE[f.who].name}</b> ${f.text}<small>${f.meta}</small></p></div>
      <div class="fr-post-photo">${photo(f.photo, PEOPLE[f.who].name + '拍的照片')}</div>
      <div class="fr-post-acts">
        <button class="fr-act${f.liked ? ' is-liked' : ''}" type="button" data-like="${i}" aria-pressed="${!!f.liked}" aria-label="按讚，${f.likes} 個讚">
          <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>${f.likes}</button>
        <button class="fr-act" type="button" data-comment="${i}" aria-label="留言，${f.comments} 則">
          <svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>${f.comments}</button>
      </div>
    </article>`).join('');
}
$('feed').addEventListener('click', (e) => {
  const like = e.target.closest('[data-like]');
  if (like) {
    const f = FEED[like.dataset.like];
    f.liked = !f.liked;
    f.likes += f.liked ? 1 : -1;
    renderFeed();
    return;
  }
  if (e.target.closest('[data-comment]')) toast('留言功能（尚未實作）');
});

/* ========== 好友清單 → 共同足跡 ========== */
function renderFriends() {
  $('friendList').innerHTML = FRIENDS.map((f, i) => `
    <button class="fr-friend" type="button" data-friend="${i}">${av(f.who, 42)}
      <span class="fr-grow"><strong>${PEOPLE[f.who].name}</strong><span>${f.note}</span></span>${CHEV}</button>`).join('');
}
$('friendList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-friend]');
  if (!b) return;
  const f = FRIENDS[b.dataset.friend];
  const p = PEOPLE[f.who];
  $('detailName').textContent = p.name;
  $('detailProfile').innerHTML = `${av(f.who, 76)}<div><strong>${p.name}</strong><span>${p.level}・好友 ${f.days} 天</span></div>`;
  $('detailCount').textContent = `一起去過 ${f.shared.length} 個城市`;
  $('detailCities').innerHTML = f.shared.map((c) => `<span class="fr-pill is-on">${c}</span>`).join('');
  $('detailPhotos').innerHTML = f.photos.map((ph) => photo(ph, `和${p.name}的合照`)).join('');
  $('detailHint').textContent = `送${p.name}一個提示`;
  $('detailHint').onclick = () => toast(`已送出提示給${p.name}`);
  openPanel('detail', b);
});

/* ========== 邀請一起出發 ========== */
let invite;
function resetInvite() {
  const team = TEAMS.find((t) => t.id === currentTeam);
  invite = { people: team.members.filter((m) => m !== 'me'), route: ROUTES[0].id, time: TIMES[1] };
}
function renderInvite() {
  const candidates = Object.keys(PEOPLE).filter((k) => k !== 'me');
  $('invitePick').innerHTML = candidates.map((k) => `
    <button class="fr-pick-btn" type="button" data-pick="${k}" aria-pressed="${invite.people.includes(k)}">
      <span class="fr-pick-ring">${av(k, 52)}${CHECK}</span>${PEOPLE[k].name}</button>`).join('');
  $('inviteRoutes').innerHTML = ROUTES.map((r) => `
    <button class="fr-route" type="button" role="radio" data-route="${r.id}" aria-checked="${r.id === invite.route}">
      <span class="fr-radio"></span><span><strong>${r.title}</strong><span>${r.meta}</span></span></button>`).join('');
  $('inviteTimes').innerHTML = TIMES.map((t) => `
    <button class="fr-pill${t === invite.time ? ' is-on' : ''}" type="button" role="radio" aria-checked="${t === invite.time}" data-time="${t}">${t}</button>`).join('');
  const route = ROUTES.find((r) => r.id === invite.route);
  const team = TEAMS.find((t) => t.id === currentTeam);
  $('invitePreview').innerHTML = `<b>邀請預覽：</b>${invite.time}一起去解「${route.title}」！對方按接受，就會自動加入${team.name}。`;
  const send = $('inviteSend');
  send.textContent = invite.people.length ? `送出邀請（${invite.people.length} 人）` : '先選要邀請的好友';
  send.disabled = !invite.people.length;
}
$('panel-invite').addEventListener('click', (e) => {
  const pick = e.target.closest('[data-pick]');
  const route = e.target.closest('[data-route]');
  const time = e.target.closest('[data-time]');
  if (pick) {
    const k = pick.dataset.pick;
    invite.people = invite.people.includes(k) ? invite.people.filter((x) => x !== k) : invite.people.concat(k);
  } else if (route) invite.route = route.dataset.route;
  else if (time) invite.time = time.dataset.time;
  else return;
  renderInvite();
});
$('inviteSend').addEventListener('click', () => {
  closePanel();
  toast(`邀請已送出給 ${invite.people.length} 位好友`);
});

/* ========== 建立新隊伍 ========== */
let newTeam = { people: [] };
function renderNewTeamPick() {
  const candidates = Object.keys(PEOPLE).filter((k) => k !== 'me');
  $('newTeamPick').innerHTML = candidates.map((k) => `
    <button class="fr-pick-btn" type="button" data-npick="${k}" aria-pressed="${newTeam.people.includes(k)}">
      <span class="fr-pick-ring">${av(k, 52)}${CHECK}</span>${PEOPLE[k].name}</button>`).join('');
  updateNewTeamButton();
}
function updateNewTeamButton() {
  const name = $('newTeamName').value.trim();
  const btn = $('newTeamCreate');
  if (!name) { btn.textContent = '先輸入隊伍名稱'; btn.disabled = true; }
  else if (!newTeam.people.length) { btn.textContent = '至少選一位隊員'; btn.disabled = true; }
  else { btn.textContent = `建立隊伍（${newTeam.people.length + 1} 人）`; btn.disabled = false; }
}
function resetNewTeam() {
  newTeam = { people: [] };
  $('newTeamName').value = '';
  renderNewTeamPick();
}
$('newTeamName').addEventListener('input', updateNewTeamButton);
$('newTeamPick').addEventListener('click', (e) => {
  const b = e.target.closest('[data-npick]');
  if (!b) return;
  const k = b.dataset.npick;
  newTeam.people = newTeam.people.includes(k) ? newTeam.people.filter((x) => x !== k) : newTeam.people.concat(k);
  renderNewTeamPick();
});
$('newTeamCreate').addEventListener('click', () => {
  const name = $('newTeamName').value.trim();
  if (!name || !newTeam.people.length) return;
  if (TEAMS.some((t) => t.name === name)) { toast('已經有同名的隊伍了'); return; }
  const team = { id: 't' + Date.now(), name: name, members: ['me'].concat(newTeam.people), weekKm: 0, custom: true };
  TEAMS.push(team);
  saveCustomTeams();
  currentTeam = team.id;
  renderTeams();
  resetInvite();
  closePanel();
  toast(`已建立「${name}」`);
  const pills = $('teamPills');
  pills.scrollTo({ left: pills.scrollWidth, behavior: 'smooth' });
});

/* ========== QR Code：我的條碼 ========== */
// 每支手機第一次開會產生一個示範 ID（mitu-四位數），存在 localStorage
let myId = 'mitu-0000';
try {
  myId = localStorage.getItem('mitu-my-id') || ('mitu-' + String(Math.floor(1000 + Math.random() * 9000)));
  localStorage.setItem('mitu-my-id', myId);
} catch (e) {}

// 條碼內容是一個網址：用手機內建相機掃也能直接打開謎途並加好友
// ?addfriend=ID&n=暱稱&lk=膚色-髮色-衣服-帽子
function myQrUrl() {
  const l = Object.assign({ skin: '#F2C9A0', hair: '#4A2E18', shirt: '#3E6B4F' }, PEOPLE.me.look);
  const lk = [l.skin, l.hair, l.shirt].map((c) => c.replace('#', '')).join('-') + '-' + (l.hat ? 1 : 0);
  const url = new URL('friends.html', location.href);
  url.search = `?addfriend=${encodeURIComponent(myId)}&n=${encodeURIComponent(myName)}&lk=${lk}`;
  return url.href;
}
function renderMyQr() {
  const qr = qrcode(0, 'H'); // H：容錯最高，中間蓋金點也掃得到
  qr.addData(myQrUrl());
  qr.make();
  const n = qr.getModuleCount();
  let cells = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cells += `M${c} ${r}h1v1h-1z`;
  const mid = n / 2;
  $('qrCode').innerHTML = `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" aria-hidden="true">
    <rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#FBF8F0"/><path d="${cells}" fill="#1E2420"/>
    <circle cx="${mid}" cy="${mid}" r="${n * 0.07}" fill="#FBF8F0" shape-rendering="auto"/>
    <circle cx="${mid}" cy="${mid}" r="${n * 0.05}" fill="#D9A04A" shape-rendering="auto"/></svg>`;
}
$('qrAvatar').innerHTML = av('me', 72);
$('qrName').textContent = myName;
$('qrId').textContent = 'ID：' + myId;
renderMyQr();

function switchQrTab(mode) {
  document.querySelectorAll('[data-qr]').forEach((x) => { const on = x.dataset.qr === mode; x.classList.toggle('is-on', on); x.setAttribute('aria-selected', on); });
  $('qrMine').hidden = mode !== 'mine';
  $('qrScan').hidden = mode !== 'scan';
  $('qrNote').textContent = mode === 'mine' ? '見面時讓對方掃這個條碼，就能直接加為好友' : '也可以用手機內建相機掃好友的條碼，會自動打開謎途';
  if (mode === 'scan') startScan(); else stopScan();
}
document.querySelectorAll('[data-qr]').forEach((b) => b.addEventListener('click', () => switchQrTab(b.dataset.qr)));

/* ========== QR Code：掃描好友 ========== */
let scanStream = null, scanTimer = null, jsQRReady = null;
const scanCanvas = document.createElement('canvas');
const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

// jsQR 檔案比較大（約 250 KB），第一次要掃描時才載入
function loadJsQR() {
  if (window.jsQR) return Promise.resolve();
  if (!jsQRReady) jsQRReady = new Promise((ok, fail) => {
    const sc = document.createElement('script');
    sc.src = 'js/vendor/jsQR.js';
    sc.onload = ok; sc.onerror = () => { jsQRReady = null; fail(); };
    document.head.appendChild(sc);
  });
  return jsQRReady;
}
function setScanStatus(msg) { $('scanStatus').textContent = msg; }

async function startScan() {
  if (scanStream || !$('scanFound').hidden) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setScanStatus('這個瀏覽器不能開相機，請改用「從相簿選」');
    return;
  }
  setScanStatus('正在開啟相機…');
  try {
    const [stream] = await Promise.all([
      navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }),
      loadJsQR(),
    ]);
    // 開相機的同時使用者可能已經切走或關掉面板
    if ($('qrScan').hidden || !$('scanFound').hidden || !$('panel-qr').classList.contains('is-open')) { stream.getTracks().forEach((t) => t.stop()); return; }
    scanStream = stream;
    const v = $('scanVideo');
    v.srcObject = stream;
    await v.play();
    $('scanBox').classList.add('is-live');
    $('scanStart').textContent = '關閉相機';
    setScanStatus('把好友的條碼對準框框');
    scanTimer = setInterval(scanFrame, 250);
  } catch (err) {
    stopScan();
    const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
    setScanStatus(denied ? '沒有相機權限：請到手機設定允許瀏覽器使用相機，或改用「從相簿選」' : '打不開相機，請改用「從相簿選」');
  }
}
function stopScan() {
  clearInterval(scanTimer); scanTimer = null;
  if (scanStream) scanStream.getTracks().forEach((t) => t.stop());
  scanStream = null;
  const v = $('scanVideo');
  v.srcObject = null;
  $('scanBox').classList.remove('is-live');
  $('scanStart').textContent = '開啟相機';
}
function decode(source, w, h) {
  // 縮到最長邊 640px 再辨識，比較快
  const k = Math.min(1, 640 / Math.max(w, h));
  scanCanvas.width = Math.round(w * k); scanCanvas.height = Math.round(h * k);
  scanCtx.drawImage(source, 0, 0, scanCanvas.width, scanCanvas.height);
  const img = scanCtx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
  return jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
}
function scanFrame() {
  const v = $('scanVideo');
  if (!v.videoWidth) return;
  const code = decode(v, v.videoWidth, v.videoHeight);
  if (code && code.data) { stopScan(); handleScanned(code.data); }
}
$('scanStart').addEventListener('click', () => { if (scanStream) { stopScan(); setScanStatus('相機已關閉'); } else startScan(); });

// 從相簿選一張有條碼的照片（電腦或不能開相機時用）
$('scanFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  stopScan();
  setScanStatus('辨識照片中…');
  try {
    await loadJsQR();
    const bmp = await createImageBitmap(file);
    const code = decode(bmp, bmp.width, bmp.height);
    if (code && code.data) handleScanned(code.data);
    else setScanStatus('這張照片裡找不到條碼，換一張試試');
  } catch (err) { setScanStatus('讀不到這張照片，換一張試試'); }
});

// 解析條碼內容：只接受謎途的好友條碼
function parseFriendCode(text) {
  try {
    const u = new URL(text, location.href);
    const id = u.searchParams.get('addfriend');
    if (!id || !/^mitu-\w{1,12}$/.test(id)) return null;
    // 暱稱會顯示在好友清單，先拿掉 HTML 符號，避免別人的條碼塞進奇怪的內容
    const name = (u.searchParams.get('n') || '').replace(/[<>&"'`]/g, '').trim().slice(0, 10) || '謎途玩家';
    const lk = (u.searchParams.get('lk') || '').split('-');
    const hex = (x) => (/^[0-9A-Fa-f]{6}$/.test(x || '') ? '#' + x : undefined);
    const look = { skin: hex(lk[0]), hair: hex(lk[1]), shirt: hex(lk[2]), hat: lk[3] === '1' };
    Object.keys(look).forEach((k) => look[k] === undefined && delete look[k]);
    return { id, name, look };
  } catch (e) { return null; }
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let scanned = null;
function handleScanned(text) {
  const f = parseFriendCode(text);
  const box = $('scanFound');
  if (!f) {
    setScanStatus('這不是謎途的好友條碼，再掃一次試試');
    setTimeout(() => { if ($('scanFound').hidden && !$('qrScan').hidden) startScan(); }, 1600);
    return;
  }
  scanned = f;
  const already = !!PEOPLE['f-' + f.id];
  const self = f.id === myId;
  if (navigator.vibrate) navigator.vibrate(60);
  box.innerHTML = `${mituAvatar(Object.assign({ size: 64, label: f.name }, f.look))}
    <div><strong>${esc(f.name)}</strong><span>ID：${esc(f.id)}</span></div>
    <div class="fr-row-btns fr-full">
      <button class="fr-btn fr-btn-line" type="button" id="scanAgain">重新掃描</button>
      <button class="fr-btn" type="button" id="scanAdd" ${already || self ? 'disabled' : ''}>${self ? '這是你自己' : already ? '已經是好友' : '加為好友'}</button>
    </div>`;
  box.hidden = false;
  $('scanBox').hidden = true;
  $('scanStart').parentElement.hidden = true;
  setScanStatus(self ? '這是你自己的條碼喔' : already ? `${f.name} 已經在你的好友清單裡` : '找到了！');
}
function resetScanResult() {
  scanned = null;
  $('scanFound').hidden = true;
  $('scanBox').hidden = false;
  $('scanStart').parentElement.hidden = false;
}
$('scanFound').addEventListener('click', (e) => {
  if (e.target.closest('#scanAgain')) { resetScanResult(); startScan(); return; }
  if (e.target.closest('#scanAdd') && scanned) {
    const f = scanned;
    PEOPLE['f-' + f.id] = { name: f.name, look: f.look, lv: 1, level: mituRank(1), id: f.id };
    FRIENDS.push({ who: 'f-' + f.id, note: '用 QR Code 加的好友', shared: [], photos: [], days: 0 });
    try {
      const saved = JSON.parse(localStorage.getItem(ADDED_KEY) || '[]');
      saved.push({ id: f.id, name: f.name, look: f.look });
      localStorage.setItem(ADDED_KEY, JSON.stringify(saved));
    } catch (err) {}
    renderFriends();
    resetScanResult();
    closePanel();
    toast(`已加「${f.name}」為好友`);
  }
});

// 用手機內建相機掃到條碼 → 直接打開 friends.html?addfriend=… → 跳出加好友畫面
function openFromLink() {
  const params = new URLSearchParams(location.search);
  if (!params.has('addfriend')) return;
  const text = location.href;
  history.replaceState(null, '', location.pathname);
  openPanel('qr');
  handleScanned(text); // 先顯示結果，切到「掃描好友」時就不會再開相機
  switchQrTab('scan');
}

/* ========== 子頁面開關 ========== */
let openStack = [];
function openPanel(name, opener) {
  if (name === 'invite') { if (!invite) resetInvite(); renderInvite(); }
  if (name === 'newteam') resetNewTeam();
  const p = $('panel-' + name);
  p.hidden = false;
  requestAnimationFrame(() => p.classList.add('is-open'));
  openStack.push({ panel: p, opener: opener });
  const first = name === 'newteam' ? $('newTeamName') : p.querySelector('[data-close]');
  if (first) setTimeout(() => first.focus({ preventScroll: true }), name === 'newteam' ? 320 : 0);
}
function closePanel() {
  const top = openStack.pop();
  if (!top) return;
  if (top.panel.id === 'panel-qr') { stopScan(); resetScanResult(); switchQrTab('mine'); }
  top.panel.classList.remove('is-open');
  setTimeout(() => { top.panel.hidden = true; }, 300);
  if (top.opener) top.opener.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-open]');
  if (opener) { openPanel(opener.dataset.open, opener); return; }
  if (e.target.closest('[data-close]')) closePanel();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });

/* ========== 底部導覽：還沒做的頁面先提示 ========== */
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', (e) => {
    if (tab.getAttribute('href') !== '#') return; // 有獨立頁面的（個人、好友）就直接換頁
    e.preventDefault();
    toast(`${tab.textContent.trim()}頁（尚未實作）`);
  });
});

/* ========== 初次畫面 ========== */
resetInvite();
renderTeams();
renderSos();
renderRanking();
renderFeed();
renderFriends();
openFromLink();

/* ========== 主頁在背景先載好這一頁：自己的等級、暱稱、造型在別頁改了，趁還沒顯示時重新載入 ========== */
if (window.self !== window.top) {
  let timer;
  addEventListener('storage', (e) => {
    if (e.key !== 'mitu-profile' && e.key !== 'mitu-level') return;
    clearTimeout(timer);
    timer = setTimeout(() => { if (window.frameElement?.style.visibility === 'hidden') location.reload(); }, 800);
  });
}
