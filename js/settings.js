/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 設定頁
  所有設定存在這支手機的瀏覽器（localStorage），之後接帳號系統再改成存到雲端：
    mitu-settings ：開關與選項（難度、YouBike、音效、位置、兒童模式、模糊路人、通知）
    mitu-profile  ：暱稱與卡通小人樣子，好友頁（src/data/friends.js）也會讀這個
*/

/* ========== 資料 ========== */
const SETTINGS_KEY = 'mitu-settings';
const PROFILE_KEY = 'mitu-profile';

const DEFAULTS = {
  difficulty: 'auto', voice: 'sunny',
  bike: true, sound: true,
  loc: true, kid: true, photo: true,
  tDaily: true, tAct: true, tRank: true, tFriend: true, quiet: true, showNews: true,
};
const DEFAULT_PROFILE = { name: '偵探', look: { skin: '#F2C9A0', hair: '#4A2E18', shirt: '#3E6B4F', hat: true } };

const DIFFICULTIES = [
  { id: 'auto',   name: '依成員自動調整', desc: '隊伍有小孩就出簡單一點，全是大人就難一點' },
  { id: 'easy',   name: '輕鬆散步',       desc: '線索直白，適合第一次玩或帶小朋友' },
  { id: 'normal', name: '標準',           desc: '要動一下腦，偶爾需要問路' },
  { id: 'hard',   name: '挑戰偵探',       desc: '線索藏在歷史和諧音裡，沒有提示' },
];

// 開關：key 對應 DEFAULTS 的欄位
const SWITCHES = {
  game:   [['bike', '優先推薦 YouBike 路線', '距離超過 1 公里時建議騎車'],
           ['sound', '繪本風音效', '按鈕、撿垃圾、蓋章與解鎖時播放輕快音效']],
  safety: [['loc', '和隊友分享位置', '只有同隊成員看得到'],
           ['kid', '兒童安全模式', '小孩不能單獨分頭，避開大馬路'],
           ['photo', '照片自動模糊路人', '上傳前用 AI 模糊陌生人的臉'],
           ['showNews', '讓好友看到我的動態', '完成的任務、蓋章的地點和成就']],
  notify: [['tDaily', '每日提醒和總結', '還沒出門走走時提醒你，晚上幫你總結'],
           ['tAct', '官方活動', '有新活動，或大家一起達標時'],
           ['tRank', '好友超越你', '這週的步數被好友追過時'],
           ['tFriend', '好友的好消息', '好友達成成就、和你成為好友時']],
  quiet:  [['quiet', '晚上 10 點到早上 8 點不打擾', '這段時間不會提醒你走路']],
};

// 卡通小人可以選的顏色
const PALETTE = {
  skin:  [['#F7DCC0', '白皙'], ['#F2C9A0', '自然'], ['#E8B88E', '小麥'], ['#C98E64', '古銅'], ['#8F5E3E', '深棕']],
  hair:  [['#23302A', '黑'], ['#4A2E18', '深棕'], ['#7A4E2D', '栗色'], ['#B07A45', '淺棕'], ['#8A8A86', '銀灰']],
  shirt: [['#3E6B4F', '墨綠'], ['#D9A04A', '金黃'], ['#7A4E2D', '咖啡'], ['#8CC08A', '草綠'], ['#4F7FA8', '湖水藍'], ['#B5643C', '磚紅']],
};

function load(key, fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved && typeof saved === 'object') {
      const out = Object.assign({}, fallback, saved);
      if (fallback.look) out.look = Object.assign({}, fallback.look, saved.look);
      return out;
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(fallback));
}
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }

let settings = load(SETTINGS_KEY, DEFAULTS);
let profile = load(PROFILE_KEY, DEFAULT_PROFILE);

/* ========== 小工具 ========== */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const meAvatar = (size, look) => mituAvatar(Object.assign({ size: size, label: '我的卡通小人' }, look || profile.look));

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2200);
}

// 開音效時播一聲「叮咚」當示範（不用音檔，用瀏覽器內建的 Web Audio 產生）
function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [[880, 0], [1320, 0.14]].forEach(([freq, at]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.45);
      o.connect(g); g.connect(ctx.destination);
      o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.5);
    });
    setTimeout(() => ctx.close(), 900);
  } catch (e) {}
}

/* ========== 主畫面 ========== */
function switchRow([key, label, desc]) {
  return `<div class="st-row st-static">
    <span class="st-grow" id="lbl-${key}"><strong>${label}</strong><span>${desc}</span></span>
    <button class="st-switch" type="button" role="switch" aria-checked="${!!settings[key]}" aria-labelledby="lbl-${key}" data-switch="${key}"></button>
  </div>`;
}

function renderMain() {
  $('meAvatar').innerHTML = meAvatar(52);
  $('meName').textContent = profile.name;
  $('meLevel').textContent = mituRank(MITU_ME.lv);
  $('avatarValue').textContent = profile.look.hat ? '偵探帽' : '不戴帽子';
  if (speechMod) $('voiceValue').textContent = voiceName(settings.voice);
  $('difficultyValue').textContent = DIFFICULTIES.find((d) => d.id === settings.difficulty).name;
  const curTheme = window.mituTheme ? window.mituTheme.get() : 'kyoto';
  const themeEl = $('themeValue');
  const themeMeta = window.mituTheme?.list?.find((x) => x.id === curTheme);
  if (themeEl) themeEl.textContent = themeMeta ? themeMeta.name : '京都抹茶漸變';
  const onCount = SWITCHES.notify.filter(([k]) => settings[k]).length;
  $('notifyValue').textContent = onCount ? `開啟 ${onCount} 項` : '全部關閉';

  // 遊戲：第一列「謎題難度」寫在 HTML，後面接開關
  const game = $('groupGame');
  game.querySelectorAll('.st-static').forEach((r) => r.remove());
  game.insertAdjacentHTML('beforeend', SWITCHES.game.map(switchRow).join(''));
  $('groupSafety').innerHTML = SWITCHES.safety.map(switchRow).join('');
}

// 所有開關共用一個點擊處理
document.addEventListener('click', (e) => {
  const sw = e.target.closest('[data-switch]');
  if (!sw) return;
  const key = sw.dataset.switch;
  settings[key] = !settings[key];
  save(SETTINGS_KEY, settings);
  sw.setAttribute('aria-checked', settings[key]);
  if (key === 'sound' && settings.sound) chime();
  if (key === 'kid' && !settings.kid) toast('兒童安全模式已關閉，請大人多留意');
  if (key.startsWith('n') || key === 'quiet') renderMain();
});

/* ========== 編輯個人資料 ========== */
function rankHint() {
  const L = MITU_LEVELS, lv = MITU_ME.lv;
  if (lv >= L.MAX_LV) return '已經是最高段位';
  const left = Math.ceil((L.xpToNext(lv) - MITU_ME.xp) / L.XP_PER_PUZZLE);
  const next = L.tierOf(lv + 1);
  return next !== L.tierOf(lv) ? `再解 ${left} 題升到「${next.name}」` : `再解 ${left} 題升到 Lv.${lv + 1}`;
}
function renderProfile() {
  $('profileAvatar').innerHTML = meAvatar(96);
  $('profileRank').textContent = mituRank(MITU_ME.lv);
  $('profileRankHint').textContent = rankHint();
  $('nameInput').value = profile.name;
  updateNameButton();
}
function updateNameButton() {
  const v = $('nameInput').value.trim();
  const btn = $('nameSave');
  btn.disabled = !v || v === profile.name;
  btn.textContent = !v ? '先輸入暱稱' : '儲存';
}
$('nameInput').addEventListener('input', updateNameButton);
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !$('nameSave').disabled) $('nameSave').click(); });
$('nameSave').addEventListener('click', () => {
  profile.name = $('nameInput').value.trim();
  save(PROFILE_KEY, profile);
  renderMain();
  closePanel();
  toast(`暱稱已改成「${profile.name}」`);
});

/* ========== 我的卡通小人 ========== */
let draftLook = null;
function renderAvatarEditor() {
  $('avatarPreview').innerHTML = meAvatar(120, draftLook);
  document.querySelectorAll('.st-swatches').forEach((box) => {
    const part = box.dataset.part;
    box.innerHTML = PALETTE[part].map(([color, name]) =>
      `<button class="st-swatch" type="button" role="radio" aria-checked="${draftLook[part] === color}" aria-label="${name}" data-color="${color}" style="background:${color}"></button>`).join('');
  });
  $('hatGroup').innerHTML = `<div class="st-row st-static">
    <span class="st-grow" id="lbl-hat"><strong>戴偵探帽</strong><span>謎途玩家的招牌配件</span></span>
    <button class="st-switch" type="button" role="switch" aria-checked="${!!draftLook.hat}" aria-labelledby="lbl-hat" id="hatSwitch"></button>
  </div>`;
}
document.querySelectorAll('.st-swatches').forEach((box) => box.addEventListener('click', (e) => {
  const b = e.target.closest('[data-color]');
  if (!b) return;
  draftLook[box.dataset.part] = b.dataset.color;
  renderAvatarEditor();
  box.querySelector(`[data-color="${b.dataset.color}"]`).focus({ preventScroll: true });
}));
$('hatGroup').addEventListener('click', (e) => {
  if (!e.target.closest('#hatSwitch')) return;
  draftLook.hat = !draftLook.hat;
  renderAvatarEditor();
  $('hatSwitch').focus({ preventScroll: true });
});
$('avatarSave').addEventListener('click', () => {
  profile.look = Object.assign({}, draftLook);
  save(PROFILE_KEY, profile);
  renderMain();
  closePanel();
  toast('卡通小人已更新，好友頁也會換成新樣子');
});

/* ========== 段位一覽 ========== */
const LOCK = '<svg class="st-lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
let openTier = null;
function renderLevels() {
  const L = MITU_LEVELS, lv = MITU_ME.lv, cur = L.tierOf(lv);
  const need = L.xpToNext(lv), pct = Math.round((MITU_ME.xp / need) * 100);
  $('levelNow').innerHTML = `
    <div class="st-now-head">${meAvatar(56)}<div><span>目前段位</span><strong>${mituRank(lv)}</strong></div><em>${lv} / ${L.MAX_LV}</em></div>
    <div class="progress" role="progressbar" aria-label="升級進度" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${MITU_ME.xp}"><div class="progress-bar" style="--p: ${pct}%"></div></div>
    <p>${MITU_ME.xp} / ${need} 經驗・${rankHint()}</p>`;
  if (openTier === null) openTier = cur.from;
  $('tierList').innerHTML = L.TIERS.map((t, i) => {
    const state = lv > t.to ? 'done' : lv >= t.from ? 'now' : 'lock';
    const open = openTier === t.from;
    const levels = [];
    for (let n = t.from; n <= t.to; n++) {
      const cls = n < lv ? 'is-done' : n === lv ? 'is-now' : '';
      levels.push(`<li class="${cls}"><b>Lv.${n}</b><span>${n === t.from ? '解鎖：' + t.reward : n === lv ? '你在這裡' : `升級需要 ${L.xpToNext(n - 1 || 1)} 經驗`}</span></li>`);
    }
    return `<div class="st-tier st-tier-${state}${open ? ' is-open' : ''}">
      <button class="st-tier-head" type="button" aria-expanded="${open}" data-tier="${t.from}">
        <span class="st-tier-no">${i + 1}</span>
        <span class="st-grow"><strong>${t.name}</strong><span>Lv.${t.from}–${t.to}・${t.feel}</span></span>
        ${state === 'now' ? '<span class="chip st-chip">目前</span>' : state === 'lock' ? LOCK : '<span class="st-done">✓</span>'}
      </button>
      <ul class="st-tier-levels" ${open ? '' : 'hidden'}>${levels.join('')}</ul>
    </div>`;
  }).join('');
}
$('tierList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tier]');
  if (!b) return;
  const from = Number(b.dataset.tier);
  openTier = openTier === from ? -1 : from;
  renderLevels();
  $('tierList').querySelector(`[data-tier="${from}"]`).focus({ preventScroll: true });
});

/* ========== 謎題難度 ========== */
function renderDifficulty() {
  $('difficultyList').innerHTML = DIFFICULTIES.map((d) =>
    `<button class="fr-route" type="button" role="radio" aria-checked="${d.id === settings.difficulty}" data-diff="${d.id}">
      <span class="fr-radio"></span><span><strong>${d.name}</strong><span>${d.desc}</span></span></button>`).join('');
}
$('difficultyList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-diff]');
  if (!b) return;
  settings.difficulty = b.dataset.diff;
  save(SETTINGS_KEY, settings);
  renderDifficulty();
  renderMain();
  toast(`謎題難度：${DIFFICULTIES.find((d) => d.id === settings.difficulty).name}`);
});

/* ========== 朗讀的聲音（js/speech.js）：點一個就試聽 ========== */
let speechMod = null, moreVoices = false;
const loadSpeech = import('./speech.js').then((m) => { speechMod = m; m.onVoices(() => { if (!$('panel-voice').hidden) renderVoice(); renderMain(); }); renderMain(); });
const cleanVoice = (v) => v.name.replace(/^Microsoft\s+|\s+Online.*$|\s*\(Natural\).*$/gi, '').replace(/\s+-\s+.*$/, '').trim();
function voiceName(id) {
  if (id.startsWith('v:')) { const v = speechMod.voices().find((x) => x.voiceURI === id.slice(2)); if (v) return cleanVoice(v); }
  return (speechMod.PERSONAS.find((p) => p.id === id) || speechMod.PERSONAS[0]).name;
}
function voiceRow(id, name, desc) {
  return `<button class="fr-route" type="button" role="radio" aria-checked="${id === settings.voice}" data-voice="${esc(id)}"><span class="fr-radio"></span><span><strong>${esc(name)}</strong><span>${esc(desc)}</span></span></button>`;
}
function renderVoice() {
  if (!speechMod) return;
  const list = speechMod.voices(), sex = { m: '男聲', f: '女聲', '': '中文聲音' };
  $('voiceList').innerHTML = speechMod.PERSONAS.map((p) => { const w = speechMod.whoIs(p.id); return voiceRow(p.id, `${p.name}・${p.role}`, p.desc + (w.note ? `。${w.note}` : '')); }).join('');
  $('voiceMore').hidden = list.length < 2;
  $('voiceMore').textContent = moreVoices ? '收起來' : `這支手機裡的其他聲音（${list.length}）`;
  $('voiceMore').setAttribute('aria-expanded', moreVoices);
  $('voiceDevice').hidden = !moreVoices || list.length < 2;
  $('voiceDevice').innerHTML = list.map((v) => voiceRow(`v:${v.voiceURI}`, cleanVoice(v), `${sex[speechMod.genderOf(v)]}・${/tw/i.test(v.lang) ? '台灣口音' : '大陸口音'}`)).join('');
  $('voiceNone').hidden = list.length > 0;
}
$('panel-voice').addEventListener('click', (e) => {
  if (e.target.closest('#voiceMore')) { moreVoices = !moreVoices; renderVoice(); return; }
  const b = e.target.closest('[data-voice]');
  if (!b) return;
  settings.voice = b.dataset.voice;
  save(SETTINGS_KEY, settings);
  renderVoice(); renderMain();
  $('panel-voice').querySelector(`[data-voice="${CSS.escape(settings.voice)}"]`)?.focus({ preventScroll: true });
  if (!speechMod.say('歡迎來到謎途！這條巷子裡，藏著一個老故事。你準備好了嗎？')) toast('這台裝置不支援朗讀');
});

/* ========== 通知 ========== */
function renderNotify() {
  $('notifyList').innerHTML = SWITCHES.notify.map(switchRow).join('');
  $('quietList').innerHTML = SWITCHES.quiet.map(switchRow).join('');
}

/* ========== 語言 ========== */
document.querySelectorAll('[data-soon]').forEach((b) => b.addEventListener('click', () => toast(`${b.dataset.soon} 版本即將推出`)));

/* ========== 關於：版本號從 service worker 的快取名稱讀（mitu:範圍:版本） ========== */
function showVersion() {
  const set = (v) => { $('aboutVersion').textContent = v; $('aboutValue').textContent = v; };
  set('開發版');
  if (!('caches' in window)) return;
  caches.keys().then((keys) => {
    const scope = new URL('./', location.href).pathname;
    const mine = keys.filter((k) => k.startsWith(`mitu:${scope}:`)).map((k) => k.split(':').pop()).sort();
    if (mine.length) set('v' + mine[mine.length - 1]);
  }).catch(() => {});
}

/* ========== 確認視窗 ========== */
let sheetAction = null;
let sheetOpener = null;
function openSheet(title, text, okLabel, action) {
  $('sheetTitle').textContent = title;
  $('sheetText').textContent = text;
  $('sheetOk').textContent = okLabel;
  sheetAction = action;
  sheetOpener = document.activeElement;
  $('sheet').hidden = false;
  $('sheetOk').focus();
}
function closeSheet() {
  $('sheet').hidden = true;
  sheetAction = null;
  if (sheetOpener) sheetOpener.focus({ preventScroll: true });
}
document.querySelectorAll('[data-sheet-cancel]').forEach((b) => b.addEventListener('click', closeSheet));
$('sheetOk').addEventListener('click', () => { const run = sheetAction; closeSheet(); if (run) run(); });

function getAuthCached() {
  try {
    const raw = JSON.parse(localStorage.getItem('mitu-auth-user') || 'null');
    if (raw && raw.uid) return raw;
  } catch (e) {}
  try {
    const m = document.cookie.match(/(?:^|;\s*)mitu_account=([^;]+)/);
    if (m) return JSON.parse(decodeURIComponent(m[1]));
  } catch (e) {}
  return null;
}

function renderAccountSummary() {
  const u = getAuthCached();
  const val = $('accountValue');
  const sub = $('accountSub');
  const outLabel = $('logoutBtn')?.querySelector('strong');
  if (!u) {
    if (val) val.textContent = '未登入';
    if (sub) sub.textContent = '前往登入或註冊（玩家・商家）';
    if (outLabel) outLabel.textContent = '登入 / 註冊（玩家・商家）';
    return;
  }
  const roleTxt = u.role === 'merchant'
    ? (u.merchantStatus === 'approved' ? '合作商家' : u.merchantStatus === 'rejected' ? '商家需補件' : '商家審查中')
    : '探險玩家';
  if (val) val.textContent = roleTxt;
  if (sub) sub.textContent = u.email || u.displayName || '已登入雲端帳號';
  if (outLabel) outLabel.textContent = '登出帳號';
}

// 店家欄位：沒登入、玩家、審查中、需補件、已核准，看到的入口都不一樣
function renderShop() {
  const u = getAuthCached(), st = u?.role === 'merchant' ? u.merchantStatus || 'pending' : '';
  const row = (href, name, sub, value = '') => `
    <a class="st-row" href="${href}" style="text-decoration:none;color:inherit">
      <span class="st-grow"><strong>${name}</strong><span>${sub}</span></span>
      <span class="st-value">${value}</span><svg class="fr-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
    </a>`;
  const demo = row('merchant.html?demo=1', '看商家後台示範', '示範資料，不用登入');
  $('groupShop').innerHTML = st === 'approved' ? row('merchant.html', '商家後台', '店家介紹、優惠券、每天打卡人數', '已核准')
    : st === 'rejected' ? row('login.html?status=1', '補件後重新送審', '看管理員的備註，修改後再送一次', '需補件') + demo
    : st ? row('login.html?status=1', '查看審核進度', '通過之後就能使用商家後台', '審查中') + demo
    : u ? row('login.html?role=merchant', '申請成為合作店家', '填店家資料、上傳證明，等管理員審核') + demo
    : row('login.html?role=merchant&next=merchant.html', '店家登入', '已經是合作店家，從這裡進商家後台')
      + row('login.html?role=merchant&mode=register', '申請成為合作店家', '填店家資料、上傳證明，等管理員審核') + demo;
}
// 還沒核准的商家，打開設定時問一次雲端，審核結果才會是最新的
async function refreshShop() {
  const u = getAuthCached();
  if (u?.role !== 'merchant' || u.merchantStatus === 'approved') return;
  try {
    const fb = await import('./firebase-app.js'), user = await fb.readyUser();
    const d = user?.uid === u.uid && await fb.getUserDoc(user.uid);
    if (!d || d.merchantStatus === u.merchantStatus) return;
    fb.setCachedAuthUser({ ...u, role: d.role, merchantStatus: d.merchantStatus, merchantNote: d.merchantNote || '' });
    renderAccountSummary(); renderShop();
  } catch (e) { console.warn('refreshShop', e); }
}

function renderAccountPanel() {
  const u = getAuthCached();
  const card = $('accountCard');
  const acts = $('accountActions');
  if (!card || !acts) return;
  if (!u) {
    card.innerHTML = `
      <div class="st-row st-static"><span class="st-grow"><strong>目前狀態</strong><span>訪客模式（資料僅存於本機）</span></span><span class="st-value">未登入</span></div>`;
    acts.innerHTML = `
      <a class="fr-btn" href="login.html" style="display:grid;place-items:center;text-decoration:none">前往登入 / 註冊（玩家・商家）</a>`;
    return;
  }
  const roleTxt = u.role === 'merchant'
    ? (u.merchantStatus === 'approved' ? '合作商家（已核准）' : u.merchantStatus === 'rejected' ? '合作商家（待補件）' : '合作商家（審查中）')
    : '探險玩家';
  card.innerHTML = `
    <div class="st-row st-static"><span class="st-grow"><strong>帳號信箱</strong></span><span class="st-value">${esc(u.email || '未提供')}</span></div>
    <div class="st-row st-static"><span class="st-grow"><strong>目前身份</strong></span><span class="st-value">${esc(roleTxt)}</span></div>
    <div class="st-row st-static"><span class="st-grow"><strong>自動登入 Cookie</strong></span><span class="st-value">已啟用</span></div>`;
  acts.innerHTML = `
    <button class="fr-btn" type="button" id="accSyncBtn">立即同步進度到雲端</button>
    ${u.role === 'merchant' ? `<a class="fr-btn fr-btn-gold" href="${u.merchantStatus === 'approved' ? 'merchant.html' : 'login.html?status=1'}" style="display:grid;place-items:center;text-decoration:none">${u.merchantStatus === 'approved' ? '商家後台' : '查看商家審查狀態'}</a>` : ''}
    <button class="fr-btn fr-btn-line" type="button" id="accSwitchBtn">切換其他帳號登入</button>
    <button class="fr-btn st-red" type="button" id="accLogoutBtn" style="color:#fff">登出目前帳號</button>`;
  $('accSyncBtn')?.addEventListener('click', async () => {
    toast('正在同步到雲端…');
    try {
      const fb = await import('./firebase-app.js');
      await fb.syncLocalToCloud();
      toast('已同步最新等級與遊戲進度到 Firebase！');
    } catch (e) {
      toast('同步失敗，請確認網路連線');
    }
  });
  $('accSwitchBtn')?.addEventListener('click', () => doLogoutFlow('切換帳號？', '將會登出目前帳號，並前往登入／註冊畫面。'));
  $('accLogoutBtn')?.addEventListener('click', () => doLogoutFlow('要登出嗎？', `目前登入：${u.email || u.displayName || '會員'}。登出後將清除自動登入 Cookie。`));
}

function doLogoutFlow(title, text) {
  openSheet(title, text, '確定登出', async () => {
    try {
      const fb = await import('./firebase-app.js');
      await fb.logoutAccount();
    } catch (e) {
      try {
        localStorage.removeItem('mitu-auth-user');
        document.cookie = 'mitu_account=; max-age=0; path=/; SameSite=Lax';
      } catch (e2) {}
    }
    try { sessionStorage.removeItem('mitu-guest'); } catch (e) {}
    renderAccountSummary(); renderShop();
    toast('已登出帳號');
    setTimeout(() => { location.href = 'login.html'; }, 450);
  });
}

$('logoutBtn').addEventListener('click', () => {
  const u = getAuthCached();
  if (!u) { location.href = 'login.html'; return; }
  doLogoutFlow('要登出嗎？', `目前登入：${u.email || u.displayName || '會員'}。登出後將清除自動登入 Cookie。`);
});
renderAccountSummary(); renderShop(); refreshShop();

// 管理員帳號才看得到的入口
(async () => {
  if (!localStorage.getItem('mitu-auth-user') && !Object.keys(localStorage).some((k) => k.startsWith('firebase:authUser'))) return; // 沒登入就不用載入 Firebase
  try {
    const { admin } = await (await import('./firebase-app.js')).whoAmI();
    if (!admin) return;
    const a = document.createElement('a');
    a.className = 'st-row'; a.href = 'admin.html'; a.innerHTML = '<span class="st-grow"><strong>管理員後台</strong></span>';
    $('aboutVersionRow').after(a);
  } catch (e) {}
})();

// ===== 隱藏管理員後台入口：關於謎途 → 「版本」連續按 5 下 =====
(function setupAdminEasterEgg() {
  const row = $('aboutVersionRow');
  if (!row) return;
  let taps = 0, resetTimer = null;
  row.addEventListener('click', () => {
    taps++;
    clearTimeout(resetTimer);
    if (taps >= 5) {
      taps = 0;
      toast('正在前往管理員後台…');
      setTimeout(() => { location.href = 'admin.html'; }, 250);
      return;
    }
    if (taps >= 3) toast(`再按 ${5 - taps} 下進入管理員後台`);
    resetTimer = setTimeout(() => { taps = 0; }, 2500);
  });
})();

$('resetBtn').addEventListener('click', () => openSheet(
  '清除示範資料？', `會把設定、暱稱、卡通小人和自己建立的隊伍都恢復成預設值。`, '清除',
  () => {
    try { [SETTINGS_KEY, PROFILE_KEY, 'mitu-custom-teams'].forEach((k) => localStorage.removeItem(k)); } catch (e) {}
    settings = load(SETTINGS_KEY, DEFAULTS);
    profile = load(PROFILE_KEY, DEFAULT_PROFILE);
    renderMain();
    toast('已恢復成預設值');
  }));

function renderThemePanel() {
  const host = $('themeList');
  if (!host || !window.mituTheme) return;
  const cur = window.mituTheme.get();
  host.innerHTML = window.mituTheme.list.map((t) => {
    const active = t.id === cur;
    return `<button type="button" class="st-theme-card ${active ? 'is-active' : ''}" role="radio" aria-checked="${active}" data-pick-theme="${t.id}">
      <div class="st-theme-head">
        <strong>${esc(t.name)}</strong>
        ${active ? '<span class="st-theme-badge">目前使用</span>' : ''}
      </div>
      <div class="st-theme-preview" data-preview="${t.id}">
        ${t.swatches.map((c) => `<span class="st-theme-dot" style="background:${c}"></span>`).join('')}
      </div>
      <div class="st-theme-desc">${esc(t.desc)}</div>
    </button>`;
  }).join('');
}
$('themeList')?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-pick-theme]');
  if (!btn || !window.mituTheme) return;
  const picked = window.mituTheme.set(btn.dataset.pickTheme);
  settings.theme = picked;
  save(SETTINGS_KEY, settings);
  renderThemePanel();
  renderMain();
  const pickedMeta = window.mituTheme.list.find((x) => x.id === picked);
  toast(`已切換為「${pickedMeta ? pickedMeta.name : picked}」配色`);
});

/* ========== 子頁面開關（和好友頁同一套寫法） ========== */
let openStack = [];
function openPanel(name, opener) {
  if (name === 'account') renderAccountPanel();
  if (name === 'theme') renderThemePanel();
  if (name === 'profile') renderProfile();
  if (name === 'avatar') { draftLook = Object.assign({}, profile.look); renderAvatarEditor(); }
  if (name === 'difficulty') renderDifficulty();
  if (name === 'voice') renderVoice();
  if (name === 'notify') renderNotify();
  if (name === 'levels') { openTier = null; renderLevels(); }
  const p = $('panel-' + name);
  p.hidden = false;
  requestAnimationFrame(() => p.classList.add('is-open'));
  openStack.push({ panel: p, opener: opener });
  const first = p.querySelector('[data-close]');
  if (first) first.focus({ preventScroll: true });
}
function closePanel() {
  const top = openStack.pop();
  if (!top) return;
  top.panel.classList.remove('is-open');
  setTimeout(() => { top.panel.hidden = true; }, 300);
  if (top.opener) top.opener.focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const opener = e.target.closest('[data-open]');
  if (opener) { openPanel(opener.dataset.open, opener); return; }
  if (e.target.closest('[data-close]')) closePanel();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('sheet').hidden) closeSheet(); else closePanel();
});

/* ========== 底部導覽：還沒做的頁面先提示 ========== */
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', (e) => {
    if (tab.getAttribute('href') !== '#') return; // 有獨立頁面的（個人、好友、設定）就直接換頁
    e.preventDefault();
    toast(`${tab.textContent.trim()}頁（尚未實作）`);
  });
});

/* ========== 初次畫面 ========== */
renderMain();
showVersion();
// 從主畫面的段位卡點進來（settings.html#levels）就直接打開段位一覽
if (location.hash === '#levels') { history.replaceState(null, '', location.pathname); openPanel('levels'); }

/* ---------- 回上一頁：從 App 裡面進來就回到剛才那一頁，直接打開的就回個人頁 ---------- */
document.getElementById('stBack').addEventListener('click', () => {
  let from = '';
  try { from = new URL(document.referrer).origin; } catch (e) {}
  if (from === location.origin && history.length > 1) history.back(); else location.href = 'index.html#tab=me';
});
