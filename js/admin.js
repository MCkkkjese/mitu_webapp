/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 管理員後台程式（admin.html）
*/
import { BUDDY_STYLES } from './avatar3d.js';
import { esc, safeImg, safeUrl, localDay, weakPassword } from './safe.js';
import { renderDash, bindDash, insights, seenDays } from './admin-dash.js';
import { mountAi } from './ai-chat.js';
import { initContent } from './admin-content.js';
import { initActivities } from './admin-activities.js';
import { initRoutes, parseRoute, describe } from './admin-routes.js';
import { renderEco } from './admin-eco.js';
import { LOFTS, loftLv } from './my-lions.js';

if (window.top !== window.self) {
  document.body.textContent = '';
  try { if (window.top.location.origin === location.origin) window.top.location.href = location.href; } catch (e) {} // 謎途自己的框（個人頁 → 設定）：跳成整頁；別的網站會進 catch，維持空白
  throw new Error('後台不能放在別的網頁裡');
} // 防止被別的網站框起來騙點擊

const DEMO = new URLSearchParams(location.search).get('demo') === '1';
const api = await import(DEMO ? './backend-demo.js' : './firebase-app.js');
const { loginAdmin, logoutAccount, adminListUsers, adminUpdateUser, adminListMerchants, adminReviewMerchant, adminDisableUser, changeAdminPassword, collectLocalSaveBundle, applyCloudToLocal, readJSON, writeJSON, authErrorText } = api;

const $ = (id) => document.getElementById(id);

const OLD_ITEMS = [
  '彈珠汽水瓶', '鐵皮糖果罐', '老火車票', '花磚碎片', '竹蜻蜓', '紅龜粿印模',
  '布袋戲偶', '黑膠唱片', '老郵票', '搪瓷杯', '麥芽糖罐', '古早味汽水蓋',
];
// 全部獅仔 ID（直接從 avatar3d.js 的 BUDDY_STYLES 讀取，確保與圖鑑 100% 同步）
const ALL_BUDDY_IDS = BUDDY_STYLES.map((b) => b.id);
const PROOF_LABEL = {
  biz_reg: '商業登記／營業登記證',
  tax_id: '統一編號／稅籍登記證明',
  signboard_selfie: '負責人與店面招牌合照',
  lease_bill: '店面租約或水電帳單',
};

let isCloudAdmin = false;
let cloudUsers = [];
let cloudMerchants = [];
let merchantFilter = 'pending';
let editingState = null; // 正在編輯的 { targetId, level, xp, game }

let toastTimer;
function toast(msg) {
  const t = $('adToast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2600);
}

// 不能復原的動作先問一次
function ask(title, text, yes) {
  const d = $('adAsk');
  $('adAskT').textContent = title; $('adAskP').textContent = text; $('adAskYes').textContent = yes;
  d.showModal();
  return new Promise((ok) => {
    const done = (v) => { d.onclick = null; d.oncancel = null; d.close(); ok(v); };
    d.onclick = (e) => { const b = e.target.closest('button'); if (b) done(b.value === 'yes'); };
    d.oncancel = (e) => { e.preventDefault(); done(false); };
  });
}
const content = initContent(api, { toast, ask }), acts = initActivities(api, { toast, ask }), routes = initRoutes(api, { toast, ask });
$('vLoft').max = LOFTS.length;

/* ---------- 登入 ---------- */
async function enter() {
  isCloudAdmin = true;
  $('viewAdminLogin').hidden = $('viewAdminPass').hidden = true;
  $('viewAdminApp').hidden = false;
  $('btnAdminLogout').hidden = $('btnAskAi').hidden = false;
  $('adModeHint').textContent = DEMO ? '示範資料，不是真的玩家' : '已登入';
  document.body.classList.toggle('is-demo', DEMO);
  resetIdle();
  await refreshAll();
}
// 閒置 20 分鐘自動登出
let idle = 0;
function resetIdle() {
  clearTimeout(idle);
  if (!DEMO && !$('viewAdminApp').hidden) idle = setTimeout(() => { $('btnAdminLogout').click(); toast('閒置太久，已自動登出'); }, 20 * 60000);
}
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, resetIdle, { passive: true }));
$('adminPassForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const a = $('adNew1').value, bad = weakPassword(a) || (a !== $('adNew2').value ? '兩次輸入的不一樣' : ''), err = $('adPassErr');
  err.hidden = !bad; err.textContent = bad;
  if (bad) return;
  try { await changeAdminPassword(a); $('adNew1').value = $('adNew2').value = ''; toast('密碼換好了'); await enter(); } catch (x) { err.textContent = authErrorText(x); err.hidden = false; }
});
$('adminLoginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = $('adLoginErr');
  errEl.hidden = true;
  const user = $('adUser').value.trim();
  const pass = $('adPass').value;
  const btn = $('btnAdminLogin');
  btn.disabled = true;
  btn.textContent = '驗證中…';
  try {
    const res = await loginAdmin(user, pass);
    $('adPass').value = '';
    if (res.mustChange) { $('viewAdminLogin').hidden = true; $('viewAdminPass').hidden = false; $('btnAdminLogout').hidden = false; $('adNew1').focus(); return; }
    await enter();
  } catch (err) {
    errEl.textContent = authErrorText(err);
    errEl.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = '登入後台';
  }
});

$('btnAdminLogout').addEventListener('click', async () => {
  try { await logoutAccount(); } catch (e) {}
  clearTimeout(idle);
  isCloudAdmin = false; cloudUsers = []; cloudMerchants = [];
  document.querySelectorAll('.ad-list').forEach((x) => { x.innerHTML = ''; }); // 登出後畫面不留個人資料
  $('viewAdminApp').hidden = $('viewAdminPass').hidden = true;
  $('viewAdminLogin').hidden = false;
  $('btnAdminLogout').hidden = $('btnAskAi').hidden = true;
  ai.clear();
  $('adModeHint').textContent = '未登入';
  $('adPass').value = '';
  toast('已登出後台');
});

/* ---------- 頁籤切換 ---------- */
function switchTab(name) {
  document.querySelectorAll('[data-ad-tab]').forEach((b) => {
    const on = b.dataset.adTab === name;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-selected', on);
  });
  document.querySelectorAll('.ad-panel').forEach((p) => { p.hidden = p.id !== `tab-${name}`; });
  document.querySelector(`.ad-tabs [data-ad-tab="${name}"]`).scrollIntoView({ inline: 'center', block: 'nearest' });
  scrollTo({ top: 0 });
  if (name === 'consents') content.loadConsents();
  if (name === 'acts') acts.load();
  if (name === 'routes') routes.load();
  if (name === 'eco') renderEco(cloudUsers);
}
$('viewAdminApp').addEventListener('click', (e) => { const b = e.target.closest('[data-ad-tab]'); if (b) switchTab(b.dataset.adTab); });

/* ---------- 總覽的 AI 對話框（示範版：關鍵字比對；之後把 think 換成呼叫伺服器） ---------- */
let half = null; // 話說一半的路線條件（還沒說縣市）
const TOPICS = [[/卡關|卡住|太難|哪一關/, 'stuck'], [/熱門|最多人|人氣/, 'hot'], [/完成率|走完|完成/, 'done'], [/審核/, 'shop'], [/蓋章|趨勢|增加|減少|成長|下降/, 'trend']];
const GOTO = [[/審核/, 'merchants', '商家審核'], [/活動/, 'acts', '活動'], [/店家|優惠/, 'shops', '合作店家'], [/減碳|獅仔|垃圾/, 'eco', '減碳與獅仔'], [/玩家|會員/, 'users', '玩家'], [/謎題/, 'puzzles', '謎題'], [/老照片/, 'photos', '老照片']];
function think(text) {
  const o = parseRoute(text), topic = TOPICS.filter(([re]) => re.test(text)).map((x) => x[1]), wantsRoute = /路線|任務|幾站/.test(text) && /排|生成|產生|設計|規劃|做|新增|想要|幫/.test(text);
  if (wantsRoute || (half && o.county) || (o.county && !topic.length && (o.want || o.theme || o.who))) {
    const opt = { theme: 'mix', who: 'normal', want: 4, ...half, ...o };
    if (!opt.county) { half = { ...half, ...o }; return { steps: ['讀懂你說的話'], run: async () => ({ text: '想排在哪個縣市？說一個就好。', chips: ['桃園市', '台南市', '彰化縣', '台北市'] }) }; }
    half = null;
    return { steps: ['讀懂你說的話', '找附近的古蹟', '排出走得到的順序', '寫線索，把答案遮起來', '附上出處'], run: async () => {
      const d = await routes.draft(opt);
      if (!d) return { text: `我用這些條件找過了：${describe(opt)}。古蹟太分散，走路串不起來，換個縣市或減少站數試試。`, chips: ['在台南排 4 站', '在台北排 3 站'] };
      return { text: `排好了，條件是${describe(opt)}。${opt.asked && opt.asked !== opt.want ? `你說 ${opt.asked} 站，現在只能排 3 到 5 站，先用 ${opt.want} 站。` : ''}${d.note}這是草稿，玩家還看不到。`, node: routes.preview(d.route), actions: [{ label: '打開來改線索', go: () => { switchTab('routes'); routes.open(d.route, d.note); } }, { label: '再排一條', go: () => ai.ask(text) }] };
    } };
  }
  half = null;
  if (topic.length || /分析|建議|狀況|最近|整理|重點|怎麼樣/.test(text)) return { steps: ['讀懂你說的話', '讀總覽的數據', '整理重點'], run: async () => {
    const l = insights({ about: topic.length ? topic.join() : '' });
    return { text: l.length ? `看了近 ${seenDays()} 天的紀錄：\n${l.map((x) => `・${x.text}。（${x.why}）`).join('\n')}` : '這方面的紀錄還不夠，累積一些之後再問我。', actions: topic.includes('shop') ? [{ label: '去審核', go: () => switchTab('merchants') }] : [], chips: topic.length ? ['整理最近的重點'] : ['哪一關最多隊伍卡住？'] };
  } };
  const g = GOTO.find(([re]) => re.test(text));
  if (g) return { steps: ['讀懂你說的話'], run: async () => ({ text: `這件事要在「${g[2]}」處理，我還不能直接幫你改。`, actions: [{ label: `打開「${g[2]}」`, go: () => switchTab(g[1]) }] }) };
  return { steps: ['讀懂你說的話'], run: async () => ({ text: '這句我還聽不懂。現在會做兩件事：排任務路線、分析總覽的數據。', chips: ['在桃園排 4 站的親子路線', '整理最近的重點'] }) };
}
const ai = mountAi($('adAi'), { title: '今天想做什麼？跟 AI 說一聲', hint: '例如 在台南排 4 站的廟宇路線，要適合帶小孩', think,
  chips: ['在桃園排 4 站的親子路線', '哪一關最多隊伍卡住？', '整理最近的重點'], note: '示範版用關鍵字聽懂指令，還沒接上語言模型。地點和故事是文化資產局的真資料。' });
$('btnAskAi').addEventListener('click', () => { switchTab('home'); ai.focus(); });

/* ---------- 載入全部資料 ---------- */
async function refreshAll() {
  const [, , c] = await Promise.all([loadUsers(), loadMerchants(), content.load()]);
  shopCount = c.shops;
  await dash();
  loadTargetIntoEditor($('targetSelect').value || '__local__');
}

let shopCount = 0;
const dash = () => renderDash(api, { pending: cloudMerchants.filter((m) => (m.status || 'pending') === 'pending').length, shops: shopCount, go: switchTab });
bindDash(dash);

async function loadUsers() {
  if (!isCloudAdmin) {
    cloudUsers = [];
    renderTargetOptions();
    renderUserList();
    return;
  }
  try {
    cloudUsers = await adminListUsers();
  } catch (e) {
    console.warn('loadUsers failed:', e);
    cloudUsers = [];
    toast('讀取雲端會員清單失敗（請確認 Firestore 已啟用）');
  }
  renderTargetOptions();
  renderUserList();
}

function renderTargetOptions() {
  const sel = $('targetSelect');
  const prev = sel.value || '__local__';
  sel.innerHTML = '<option value="__local__">目前這支手機（本機存檔）</option>' +
    cloudUsers.map((u) => {
      const roleTag = u.role === 'merchant' ? '商家' : '玩家';
      return `<option value="${esc(u.id)}">[${roleTag}] ${esc(u.displayName || '未命名')} (${esc(u.email || u.id.slice(0, 8))}) — Lv.${u.level || 1}</option>`;
    }).join('');
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

/* ---------- 數值編輯器 ---------- */
function buildItemsGrid() {
  $('adItemsGrid').innerHTML = OLD_ITEMS.map((name, i) => `
    <label class="ad-item-row">
      <span>${esc(name)}</span>
      <input type="number" min="0" max="9999" data-item-idx="${i}" value="0" />
    </label>`).join('');
}
buildItemsGrid();

function updateRankPreview() {
  const lv = Math.max(1, Math.min(50, Number($('vLevel').value) || 1));
  $('adRankPreview').textContent = window.mituRank ? window.mituRank(lv) : `Lv.${lv}`;
}

function loadTargetIntoEditor(targetId) {
  let lv = 1, xp = 0, game = {};
  if (targetId === '__local__') {
    const lvObj = readJSON('mitu-level', { lv: 1, xp: 0 });
    lv = Number(lvObj.lv) || 1;
    xp = Number(lvObj.xp) || 0;
    game = readJSON('mitu-game', {}) || {};
  } else {
    const u = cloudUsers.find((x) => x.id === targetId);
    if (!u) return;
    lv = Number(u.level) || 1;
    xp = Number(u.xp) || 0;
    game = JSON.parse(JSON.stringify(u.game || {}));
  }
  game.items = game.items || {};
  game.stamps = game.stamps || {};
  game.pieces = game.pieces || {};
  game.pk = game.pk || {};
  game.buddyList = Array.isArray(game.buddyList) ? game.buddyList : [];

  editingState = { targetId, level: lv, xp, game };
  $('vLevel').value = lv;
  $('vXp').value = xp;
  $('vButts').value = Number(game.butts) || 0;
  $('vButtsTotal').value = Number(game.buttsTotal) || 0;
  $('vCoins').value = Number(game.coins) || 0;
  $('vBottles').value = Number(game.bottles) || 0;
  $('vBottlesTotal').value = Number(game.bottlesTotal) || 0;
  $('vLoft').value = loftLv(game);
  $('vClues').value = Number(game.clues) || 0;
  $('vPuzzles').value = Number(game.puzzles) || 0;
  $('vBuddies').value = Number(game.buddies) || 0;
  $('vBonus').value = Number(game.bonus) || 0;
  $('vMeters').value = Math.round(Number(game.meters) || 0);
  $('vTransitCo2').value = Number(game.transitCo2 || 0).toFixed(2);

  OLD_ITEMS.forEach((name, i) => {
    const inp = document.querySelector(`[data-item-idx="${i}"]`);
    if (inp) inp.value = Number(game.items[name]) || 0;
  });
  updateRankPreview();
  updateExtraCounts();
  updateBackupUI();
}

function getBackupFor(targetId) {
  if (targetId !== '__local__') {
    const u = cloudUsers.find((x) => x.id === targetId);
    if (u?.backupBeforeAdmin) return u.backupBeforeAdmin;
  }
  return readJSON(`mitu-admin-backup:${targetId}`, null);
}

function updateBackupUI() {
  if (!editingState) return;
  const bk = getBackupFor(editingState.targetId);
  const btn = $('btnRestoreBackup');
  const hint = $('adBackupHint');
  if (bk && bk.savedAt) {
    btn.disabled = false;
    hint.textContent = `已有修改前備份（${new Date(bk.savedAt).toLocaleString('zh-TW')}・Lv.${bk.level || 1}），可隨時一鍵恢復`;
  } else {
    btn.disabled = true;
    hint.textContent = '修改並儲存時會自動備份修改前的數據，方便隨時還原';
  }
}

function updateExtraCounts() {
  if (!editingState) return;
  const g = editingState.game;
  const st = Object.keys(g.stamps || {}).length;
  const pc = Object.keys(g.pieces || {}).length;
  const bl = Array.isArray(g.buddyList) ? g.buddyList.length : 0;
  $('adExtraCounts').textContent = `目前紀念章 ${st} 個・記憶碎片 ${pc} 個・已解鎖獅仔 ${bl} / ${ALL_BUDDY_IDS.length} 款`;
}

$('targetSelect').addEventListener('change', (e) => loadTargetIntoEditor(e.target.value));
$('btnReloadValues').addEventListener('click', () => refreshAll().then(() => toast('已重新讀取')));
$('vLevel').addEventListener('input', updateRankPreview);

document.querySelectorAll('[data-quick-lv]').forEach((b) => {
  b.addEventListener('click', () => {
    $('vLevel').value = b.dataset.quickLv;
    updateRankPreview();
  });
});

$('btnUnlockAllLions').addEventListener('click', () => {
  if (!editingState) return;
  editingState.game.buddyList = ALL_BUDDY_IDS.slice();
  $('vBuddies').value = ALL_BUDDY_IDS.length;
  updateExtraCounts();
  toast(`已標記解鎖全部 ${ALL_BUDDY_IDS.length} 款獅仔，請按最下方「套用並儲存」`);
});

$('btnAddStamps').addEventListener('click', () => {
  if (!editingState) return;
  const g = editingState.game;
  const today = localDay();
  const base = Object.keys(g.stamps).length;
  for (let i = 1; i <= 5; i++) {
    const id = `admin_st_${Date.now()}_${i}`;
    g.stamps[id] = { n: `管理員紀念章 #${base + i}`, k: 'heritage', d: today };
  }
  updateExtraCounts();
  toast('已新增 5 個紀念章，請按最下方「套用並儲存」');
});

$('btnAddPieces').addEventListener('click', () => {
  if (!editingState) return;
  const g = editingState.game;
  const base = Object.keys(g.pieces).length;
  for (let i = 1; i <= 5; i++) {
    const id = `admin_pc_${Date.now()}_${i}`;
    g.pieces[id] = `管理員記憶碎片 #${base + i}`;
    g.pk[id] = 'heritage';
  }
  updateExtraCounts();
  toast('已新增 5 個記憶碎片，請按最下方「套用並儲存」');
});

$('btnAllItemsPlus5').addEventListener('click', () => {
  document.querySelectorAll('[data-item-idx]').forEach((inp) => {
    inp.value = (Number(inp.value) || 0) + 5;
  });
  toast('所有老物件已各 +5，請按最下方「套用並儲存」');
});

$('btnSaveValues').addEventListener('click', async () => {
  if (!editingState) return;
  const targetId = editingState.targetId;
  // 先抓取修改前的原始數據做備份（若尚未備份過，或每次修改前都更新成這一次修改前的狀態）
  let prevSnapshot = null;
  if (targetId === '__local__') {
    const curBundle = collectLocalSaveBundle();
    prevSnapshot = { savedAt: Date.now(), level: curBundle.level, xp: curBundle.xp, game: curBundle.game };
  } else {
    const u = cloudUsers.find((x) => x.id === targetId);
    if (u) {
      prevSnapshot = { savedAt: Date.now(), level: Number(u.level) || 1, xp: Number(u.xp) || 0, game: JSON.parse(JSON.stringify(u.game || {})) };
    }
  }

  const lv = Math.max(1, Math.min(50, Math.round(Number($('vLevel').value) || 1)));
  const xp = Math.max(0, Math.round(Number($('vXp').value) || 0));
  const g = editingState.game;
  g.butts = Math.max(0, Math.round(Number($('vButts').value) || 0));
  g.buttsTotal = Math.max(g.butts, Math.round(Number($('vButtsTotal').value) || 0));
  g.coins = Math.max(0, Math.round(Number($('vCoins').value) || 0));
  g.bottles = Math.max(0, Math.round(Number($('vBottles').value) || 0));
  g.bottlesTotal = Math.max(g.bottles, Math.round(Number($('vBottlesTotal').value) || 0));
  g.loft = loftLv({ loft: $('vLoft').value });
  g.clues = Math.max(0, Math.round(Number($('vClues').value) || 0));
  g.puzzles = Math.max(0, Math.round(Number($('vPuzzles').value) || 0));
  g.buddies = Math.max(0, Math.min(ALL_BUDDY_IDS.length, Math.round(Number($('vBuddies').value) || 0)));
  g.bonus = Math.max(0, Math.round(Number($('vBonus').value) || 0));
  g.meters = Math.max(0, Math.round(Number($('vMeters').value) || 0));
  g.transitCo2 = Math.max(0, Number($('vTransitCo2').value) || 0);

  const items = {};
  OLD_ITEMS.forEach((name, i) => {
    const n = Math.max(0, Math.round(Number(document.querySelector(`[data-item-idx="${i}"]`)?.value) || 0));
    if (n > 0) items[name] = n;
  });
  g.items = items;

  const btn = $('btnSaveValues');
  btn.disabled = true;
  btn.textContent = '上傳雲端中…';
  try {
    if (prevSnapshot) writeJSON(`mitu-admin-backup:${targetId}`, prevSnapshot);

    if (targetId === '__local__') {
      writeJSON('mitu-level', { lv, xp });
      writeJSON('mitu-game', g);
      // 若這支手機有登入玩家，連同本機所有存檔一併上傳到雲端 Firestore
      const cached = readJSON('mitu-auth-user', null);
      if (isCloudAdmin && cached?.uid) {
        const full = collectLocalSaveBundle();
        await adminUpdateUser(cached.uid, { ...full, backupBeforeAdmin: prevSnapshot });
        await loadUsers();
        toast('已套用並同步完整存檔至雲端（已備份修改前數據）！');
      } else {
        toast('已套用到本機存檔（已備份修改前數據）');
      }
    } else {
      await adminUpdateUser(targetId, { level: lv, xp, game: g, backupBeforeAdmin: prevSnapshot });
      const cached = readJSON('mitu-auth-user', null);
      if (cached && cached.uid === targetId) {
        writeJSON('mitu-level', { lv, xp });
        writeJSON('mitu-game', g);
      }
      await loadUsers();
      toast('已更新該玩家的雲端存檔（已備份修改前數據）！');
    }
    updateBackupUI();
  } catch (err) {
    toast('儲存失敗：' + authErrorText(err));
  } finally {
    btn.disabled = false;
    btn.textContent = '套用並上傳雲端';
  }
});

$('btnRestoreBackup').addEventListener('click', async () => {
  if (!editingState) return;
  const targetId = editingState.targetId;
  const bk = getBackupFor(targetId);
  if (!bk) { toast('目前沒有可恢復的備份數據'); return; }
  const btn = $('btnRestoreBackup');
  btn.disabled = true;
  btn.textContent = '恢復中…';
  try {
    const lv = Number(bk.level) || 1;
    const xp = Number(bk.xp) || 0;
    const g = JSON.parse(JSON.stringify(bk.game || {}));
    if (targetId === '__local__') {
      writeJSON('mitu-level', { lv, xp });
      writeJSON('mitu-game', g);
      const cached = readJSON('mitu-auth-user', null);
      if (isCloudAdmin && cached?.uid) {
        await adminUpdateUser(cached.uid, { level: lv, xp, game: g, backupBeforeAdmin: null });
        await loadUsers();
      }
    } else {
      await adminUpdateUser(targetId, { level: lv, xp, game: g, backupBeforeAdmin: null });
      const cached = readJSON('mitu-auth-user', null);
      if (cached && cached.uid === targetId) {
        applyCloudToLocal({ level: lv, xp, game: g });
      }
      await loadUsers();
    }
    try { localStorage.removeItem(`mitu-admin-backup:${targetId}`); } catch (e) {}
    loadTargetIntoEditor(targetId);
    toast('已恢復修改前的數據並同步回雲端！');
  } catch (err) {
    toast('恢復失敗：' + authErrorText(err));
  } finally {
    btn.textContent = '恢復修改前數據';
    updateBackupUI();
  }
});

/* ---------- 商家註冊審查 ---------- */
async function loadMerchants() {
  if (!isCloudAdmin) {
    cloudMerchants = [];
    renderMerchantList();
    return;
  }
  try {
    cloudMerchants = await adminListMerchants();
  } catch (e) {
    console.warn('loadMerchants failed:', e);
    cloudMerchants = [];
  }
  const pendingN = cloudMerchants.filter((m) => (m.status || 'pending') === 'pending').length;
  const dot = $('adPendingCount');
  dot.textContent = pendingN;
  dot.hidden = pendingN === 0;
  renderMerchantList();
}

function renderMerchantList() {
  const box = $('adMerchantList');
  if (!isCloudAdmin) {
    box.innerHTML = '<p class="ad-empty">目前為離線模式，連線至 Firebase 後可審查商家申請。</p>';
    return;
  }
  const list = merchantFilter === 'all'
    ? cloudMerchants
    : cloudMerchants.filter((m) => (m.status || 'pending') === merchantFilter);
  if (!list.length) {
    box.innerHTML = `<p class="ad-empty">目前沒有「${merchantFilter === 'pending' ? '待審核' : merchantFilter === 'approved' ? '已核准' : merchantFilter === 'rejected' ? '已退回' : '任何'}」商家申請。</p>`;
    return;
  }
  box.innerHTML = list.map((m) => {
    const st = m.status || 'pending';
    const badgeCls = st === 'approved' ? 'is-approved' : st === 'rejected' ? 'is-rejected' : '';
    const badgeText = st === 'approved' ? '已核准' : st === 'rejected' ? '已退回' : '待審核';
    const dt = m.submittedAt ? new Date(m.submittedAt).toLocaleString('zh-TW') : '';
    const imgs = (m.proofImages || []).map(safeImg).filter(Boolean).map((src, idx) =>
      `<img class="ad-proof-thumb" src="${esc(src)}" data-zoom-img="1" alt="佐證證明 ${idx + 1}" />`).join('');
    return `
      <article class="card ad-mcard" data-mid="${esc(m.id)}">
        <div class="ad-mhead">
          <div>
            <strong>${esc(m.shopName || '未命名商店')}</strong>
            <small>${esc(m.shopCategory || '')}・${esc(m.city || '')}${esc(m.address || '')}</small>
          </div>
          <span class="ad-badge ${badgeCls}">${badgeText}</span>
        </div>
        <div class="ad-meta">
          <div><b>負責人：</b>${esc(m.ownerName)}・${esc(m.phone)}（${esc(m.email)}）</div>
          ${m.hours || m.closedDay ? `<div><b>營業：</b>${esc(m.hours || '未填')}／公休：${esc(m.closedDay || '未填')}</div>` : ''}
          <div><b>佐證類型：</b>${esc(PROOF_LABEL[m.proofType] || m.proofType)}${m.taxId ? `（統編：${esc(m.taxId)}）` : ''}</div>
          ${m.story ? `<div><b>在地故事：</b>${esc(m.story)}</div>` : ''}
          ${m.offerCoupon ? `<div><b>合作優惠：</b>${esc(m.couponDesc || '有意願提供')}</div>` : ''}
          ${m.greenFriendly?.length ? `<div><b>綠色友善：</b>${esc(m.greenFriendly.join('、'))}</div>` : ''}
          ${m.mapOrSocialUrl ? `<div><b>參考連結：</b>${safeUrl(m.mapOrSocialUrl) ? `<a href="${esc(safeUrl(m.mapOrSocialUrl))}" target="_blank" rel="noopener noreferrer">${esc(m.mapOrSocialUrl)}</a>` : `${esc(m.mapOrSocialUrl)}（不是網址）`}</div>` : ''}
          ${dt ? `<div><b>送審時間：</b>${esc(dt)}</div>` : ''}
        </div>
        ${imgs ? `<div class="ad-proofs">${imgs}</div>` : '<p class="ad-muted">未附佐證照片</p>'}
        <input type="text" class="ad-note-input" placeholder="審核備註（核准歡迎詞或退回補件原因）" value="${esc(m.reviewNote || '')}" />
        <div class="ad-actions">
          <button type="button" class="fr-btn" data-review="approved">核准通過</button>
          <button type="button" class="fr-btn ad-reject-btn" data-review="rejected">退回補件</button>
        </div>
      </article>`;
  }).join('');
}

document.querySelectorAll('[data-mfilter]').forEach((b) => {
  b.addEventListener('click', () => {
    merchantFilter = b.dataset.mfilter;
    document.querySelectorAll('[data-mfilter]').forEach((x) => x.classList.toggle('is-on', x === b));
    renderMerchantList();
  });
});
$('btnRefreshMerchants').addEventListener('click', () => loadMerchants().then(() => toast('已重新整理商家清單')));

$('viewAdminApp').addEventListener('click', (e) => {
  const img = e.target.closest('[data-zoom-img]');
  if (img) { $('adLbImg').src = img.src; $('adLightbox').hidden = false; }
});
$('adMerchantList').addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-review]');
  if (!btn) return;
  const card = btn.closest('[data-mid]');
  const uid = card.dataset.mid;
  const status = btn.dataset.review;
  const note = card.querySelector('.ad-note-input')?.value.trim() || '';
  if (status === 'rejected' && !note) {
    toast('退回補件請先填寫退回原因備註');
    card.querySelector('.ad-note-input')?.focus();
    return;
  }
  btn.disabled = true;
  try {
    await adminReviewMerchant(uid, status, note);
    toast(status === 'approved' ? '已核准該商家申請！' : '已退回該商家申請');
    await Promise.all([loadMerchants(), loadUsers()]);
  } catch (err) {
    toast('審查更新失敗：' + authErrorText(err));
  } finally {
    btn.disabled = false;
  }
});

/* ---------- 會員清單 ---------- */
function renderUserList() {
  const box = $('adUserList');
  if (!isCloudAdmin) {
    box.innerHTML = '<p class="ad-empty">目前為離線模式，僅可於「遊戲數值」分頁調整本機存檔。</p>';
    return;
  }
  const q = ($('adUserSearch').value || '').trim().toLowerCase();
  const list = cloudUsers.filter((u) => {
    if (!q) return true;
    return `${u.displayName || ''} ${u.email || ''} ${u.role || ''} ${u.merchantStatus || ''}`.toLowerCase().includes(q);
  });
  if (!list.length) {
    box.innerHTML = '<p class="ad-empty">找不到符合條件的會員。</p>';
    return;
  }
  box.innerHTML = list.map((u) => {
    const role = u.role === 'merchant'
      ? `商家（${u.merchantStatus === 'approved' ? '已核准' : u.merchantStatus === 'rejected' ? '已退回' : '審核中'}）`
      : '玩家';
    const rank = window.mituRank ? window.mituRank(u.level || 1) : `Lv.${u.level || 1}`;
    return `
      <div class="card ad-ucard">
        <div>
          <strong>${esc(u.displayName || '未命名')}・${esc(rank)}</strong>
          <small>${esc(role)}・${esc(u.email || u.id)}${u.disabled ? '・<b class="ad-off">已停用</b>' : ''}</small>
        </div>
        <div class="ad-item-btns"><button type="button" class="fr-pill" data-edit-uid="${esc(u.id)}">調整數值</button><button type="button" class="fr-pill${u.disabled ? '' : ' ad-danger'}" data-disable-uid="${esc(u.id)}">${u.disabled ? '恢復帳號' : '停用'}</button></div>
      </div>`;
  }).join('');
}

$('adUserSearch').addEventListener('input', renderUserList);
$('btnRefreshUsers').addEventListener('click', () => loadUsers().then(() => toast('已重新整理會員清單')));
$('adUserList').addEventListener('click', async (e) => {
  const off = e.target.closest('[data-disable-uid]');
  if (off) {
    const u = cloudUsers.find((x) => x.id === off.dataset.disableUid);
    if (!u.disabled && !(await ask(`停用「${u.displayName || u.email}」？`, '他會不能登入和存檔，紀錄會保留，之後可以恢復。', '停用'))) return;
    try { await adminDisableUser(u.id, !u.disabled); toast(u.disabled ? '已恢復帳號' : '已停用帳號'); await loadUsers(); } catch (err) { toast(`沒有成功：${authErrorText(err)}`); }
    return;
  }
  const b = e.target.closest('[data-edit-uid]');
  if (!b) return;
  $('targetSelect').value = b.dataset.editUid;
  loadTargetIntoEditor(b.dataset.editUid);
  switchTab('values');
  toast('已切換編輯對象');
});

/* ---------- 圖片燈箱 ---------- */
if (DEMO) enter(); // 示範：直接看畫面
else (async () => {
  $('btnAdminLogin').disabled = false; $('btnAdminLogin').textContent = '登入後台'; // 程式都載好了才能按，不然按了只會重新整理
  try {
    const { user, admin } = await api.whoAmI();
    if (admin) { await enter(); return; }
    if (user && $('viewAdminApp').hidden) { $('adWho').hidden = false; $('adWho').textContent = `現在登入的是「${user.displayName || user.email || '玩家'}」，不是管理員帳號。用管理員帳號登入後，這支手機的玩家帳號會先登出，之後要再登入一次。`; }
  } catch (e) { console.warn(e); $('adWho').hidden = false; $('adWho').textContent = '連不上登入服務，請確認網路後重新整理。'; }
})();

$('adLbClose').addEventListener('click', () => { $('adLightbox').hidden = true; });
$('adLightbox').addEventListener('click', (e) => { if (e.target === $('adLightbox')) $('adLightbox').hidden = true; });
