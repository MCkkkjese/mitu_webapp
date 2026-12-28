/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 個人頁（profile.html）
  - 3D 小人：js/avatar3d.js，可以左右拖曳；「改造型」到 avatar.html?from=profile
  - 暱稱（name，好友頁和遊戲大廳會用）、名字（realName，只存在手機）：存在 mitu-profile
  - 累積成績、紀念章冊：讀遊戲存檔 mitu-game
  - 歷史戰績：讀 mitu-game-history（js/game.js 每一場結束或離開時寫入，最多 60 筆）
*/
import { createAvatarStage, BUDDY_STYLES, DEFAULT_LOOK } from './avatar3d.js';
import { shareOrDownloadCard } from './share-card.js';
import { playSfx } from './sfx.js';
import { stampIcon } from './game-icons.js';
import { ROSTER } from './game-lobby.js';
import { readRoute, dayStats, co2Of } from './week.js';
import { routeSvg, openRoute, closeRoute } from './route-map.js';

const $ = (id) => document.getElementById(id);
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };
const PROFILE_KEY = 'mitu-profile';
const profile = read(PROFILE_KEY, null) || { name: '偵探' };
let game = read('mitu-game', {}) || {};
let history = read('mitu-game-history', []) || [];
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let toastTimer;
function toast(msg) {
  const t = $('pfToast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2400);
}

/* ---------- 小人 ---------- */
const stage = createAvatarStage($('pfCanvas'), { look: Object.assign({}, DEFAULT_LOOK, profile.look || {}), camera: 'studio', companions: Array.isArray(game.buddyList) ? game.buddyList : Math.min(12, game.buddies || 0) });
stage.setSpin(-0.35);
let drag = null;
const cv = $('pfCanvas');
cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, s: stage.getSpin(), moved: false }; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
  stage.setSpin(drag.s + (e.clientX - drag.x) * 0.012);
});
cv.addEventListener('pointerup', () => { if (drag && !drag.moved) stage.triggerAction(); drag = null; });
cv.addEventListener('pointercancel', () => (drag = null));

/* ---------- 名片、暱稱、名字＋Firebase 雲端同步 ---------- */
function renderId() {
  $('pfName').textContent = profile.name || '偵探';
  $('pfRank').textContent = window.mituRank && window.MITU_ME ? mituRank(MITU_ME.lv) : '';
  const badge = $('pfAuthBadge');
  if (badge) {
    const authU = read('mitu-auth-user', null);
    if (!authU) {
      badge.textContent = '登入 / 註冊（玩家・商家）';
      badge.href = 'login.html';
    } else if (authU.role === 'merchant') {
      const st = authU.merchantStatus === 'approved' ? '合作商家' : authU.merchantStatus === 'rejected' ? '商家需補件' : '商家審查中';
      badge.textContent = `${st}・${authU.email || ''}`;
      badge.href = 'login.html?status=1';
    } else {
      badge.textContent = `已登入玩家・${authU.email || authU.displayName || ''}`;
      badge.href = 'settings.html';
    }
  }
}
renderId();
// 若已登入雲端帳號，自動拉取最新等級與數值（含管理員後台調整結果）
// 主頁會在背景先載好這一頁，所以等到真的打開個人頁才連雲端
let cloudStarted = false;
function startCloud() {
if (cloudStarted) return;
cloudStarted = true;
import('./firebase-app.js').then((fb) => {
  fb.watchAuth(async (u) => {
    if (!u || u.email === fb.ADMIN_EMAIL) return;
    try {
      const doc = await fb.ensureUserDoc(u);
      if (doc && window.MITU_ME) {
        window.MITU_ME.lv = doc.level || window.MITU_ME.lv;
        window.MITU_ME.xp = doc.xp ?? window.MITU_ME.xp;
        renderId();
      }
    } catch (e) {}
  });
}).catch(() => {});
}
$('pfNick').value = profile.name || '';
$('pfReal').value = profile.realName || '';
const dirty = () => {
  const n = $('pfNick').value.trim();
  $('pfSave').disabled = !n || (n === (profile.name || '') && $('pfReal').value.trim() === (profile.realName || ''));
};
$('pfNick').addEventListener('input', dirty);
$('pfReal').addEventListener('input', dirty);
$('pfSave').addEventListener('click', () => {
  const p = read(PROFILE_KEY, null) || {};
  p.name = profile.name = $('pfNick').value.trim();
  p.realName = profile.realName = $('pfReal').value.trim();
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (e) {}
  renderId();
  dirty();
  toast('已儲存');
});

/* ---------- 累積成績 ---------- */
const POINTS = { piece: 50, item: 10, clue: 20, puzzle: 100, buddy: 30, stamp: 30, per100m: 5 };
const count = (o) => Object.keys(o || {}).length;
const km = (m) => (m >= 1000 ? (m / 1000).toFixed(1) + ' 公里' : Math.round(m) + ' 公尺');
function renderStats() {
const stamps = game.stamps || {};
const total = count(game.pieces) * POINTS.piece + count(game.items) * POINTS.item + (game.clues || 0) * POINTS.clue
  + (game.puzzles || 0) * POINTS.puzzle + (game.buddies || 0) * POINTS.buddy + count(stamps) * POINTS.stamp
  + Math.floor((game.meters || 0) / 100) * POINTS.per100m + (game.bonus || 0);
const stats = [
  ['累積分數', total.toLocaleString()],
  ['遊玩場數', history.length],
  ['走了', km(game.meters || 0)],
  ['累積減碳', `${(((game.meters || 0) / 1000) * 0.21).toFixed(2)} kg CO₂e`],
  ['紀念章', count(stamps)],
  ['記憶碎片', count(game.pieces)],
  ['解開謎題', game.puzzles || 0],
  ['老物件', count(game.items)],
  ['獅仔夥伴', game.buddies || 0],
];
$('pfStats').innerHTML = stats.map(([k, v]) => `<div class="card pf-stat"><b>${esc(v)}</b><span>${k}</span></div>`).join('');
}
if ($('pfShareBtn')) {
  $('pfShareBtn').addEventListener('click', async () => {
    playSfx('tap');
    const co2 = ((game.meters || 0) / 1000) * 0.21 + (game.transitCo2 || 0);
    const res = await shareOrDownloadCard({
      name: profile.name || '偵探',
      look: Object.assign({}, DEFAULT_LOOK, profile.look || {}),
      co2Kg: co2,
      butts: game.buttsTotal || game.butts || 0,
      counties: Object.keys(game.litCounties || {}).length,
      buddies: game.buddies || 0,
      maxBuddies: BUDDY_STYLES.length,
      meters: game.meters || 0,
      stamps: count(game.stamps),
    });
    if (res?.method === 'download') toast('已產生並下載減碳戰報圖卡！');
  });
}

/* ---------- 今天走的路線 ---------- */
function renderRoute() {
  const pts = readRoute(), d = dayStats(game);
  $('pfRoute').innerHTML = pts.length > 1
    ? `${routeSvg(pts)}<div class="pf-route-nums"><span><b>${d.steps.toLocaleString()}</b>步</span><span><b>${(d.m / 1000).toFixed(1)}</b>公里</span><span><b>${co2Of(d.m).toFixed(2)}</b>公斤碳排省下</span></div><button type="button" class="pf-share-btn" id="pfRouteOpen">看地圖</button>`
    : '<p class="pf-empty">今天還沒有路線。打開地圖走一小段，就會畫在這裡。路線只存在這支手機。</p>';
}
$('pfRoute').addEventListener('click', (e) => {
  if (!e.target.closest('#pfRouteOpen')) return;
  $('pfRoutePanel').hidden = false;
  requestAnimationFrame(() => $('pfRoutePanel').classList.add('is-open'));
  $('pfRouteClose').focus({ preventScroll: true });
  openRoute($('pfRouteMap'), readRoute()).catch(() => { toast('地圖載入失敗，請檢查網路'); });
});
function shutRoute() {
  if ($('pfRoutePanel').hidden) return;
  $('pfRoutePanel').classList.remove('is-open');
  setTimeout(() => { $('pfRoutePanel').hidden = true; closeRoute(); }, 300);
  $('pfRouteOpen')?.focus({ preventScroll: true });
}
$('pfRouteClose').addEventListener('click', shutRoute);
addEventListener('keydown', (e) => { if (e.key === 'Escape') shutRoute(); });

/* ---------- 紀念章冊 ---------- */
const KIND_COLOR = { heritage: '#7A5437', culture: '#3E6B4F', landmark: '#C08A2E', oldshop: '#2C4F3A' };
function renderStamps() {
const stampList = Object.values(game.stamps || {}).sort((a, b) => String(b.d).localeCompare(String(a.d)));
$('pfStampN').textContent = stampList.length ? `共 ${stampList.length} 個` : '';
$('pfStamps').innerHTML = stampList.length
  ? stampList.slice(0, 24).map((s) => `<figure class="pf-stamp"><img alt="" src="${stampIcon(s.n, KIND_COLOR[s.k] || '#3E6B4F', s.d || undefined)}" /><figcaption>${esc(s.n)}</figcaption></figure>`).join('')
    + (stampList.length > 24 ? `<p class="pf-more">還有 ${stampList.length - 24} 個…</p>` : '')
  : '<p class="pf-empty">還沒蓋過章。到古蹟、老店家旁邊按遊戲裡的「蓋章」就能收集。</p>';
}

/* ---------- 歷史戰績 ---------- */
const mateName = (id) => ROSTER.find((r) => r.id === id)?.name || id;
function when(t) {
  const d = new Date(t);
  const days = Math.floor((Date.now() - t) / 86400000);
  const hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return days === 0 ? `今天 ${hm}` : days === 1 ? `昨天 ${hm}` : `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}
const mins = (r) => Math.max(1, Math.round(((r.end || r.t) - r.t) / 60000));
function renderHistory() {
$('pfHistory').innerHTML = history.length
  ? history.map((r) => `
    <article class="card pf-match${r.gaveUp ? ' is-gaveup' : ''}">
      <header><strong>${esc(r.title)}</strong><time>${when(r.t)}・${mins(r)} 分鐘${r.gaveUp ? '・已投降' : ''}</time></header>
      <div class="pf-match-score"><b>${(r.score || 0).toLocaleString()}</b><span>分</span></div>
      <p class="pf-match-detail">走了 ${km(r.m || 0)}・蓋章 ${r.st || 0}・碎片 ${r.pc || 0}${r.pz ? `・解謎 ${r.pz}` : ''}</p>
      ${r.team?.length ? `<p class="pf-match-team">隊員：${r.team.map((id, i) => `${esc(mateName(id))} ${r.mates?.[i] ?? 0} 分`).join('、')}</p>` : ''}
    </article>`).join('')
  : '<p class="card pf-empty">還沒有戰績。按主頁的「開始遊戲」玩一場，結束後會記在這裡。</p>';
}

/* ---------- 顯示時重讀 ----------
  主頁在背景先載好這一頁（一點就出現），每次切過來再讀一次最新進度；內容沒變就不重畫 */
let shown = '';
function refresh() {
  const lookBefore = JSON.stringify([profile.look, game.buddyList]);
  game = read('mitu-game', {}) || {};
  history = read('mitu-game-history', []) || [];
  const p = read(PROFILE_KEY, null) || {};
  const editing = !$('pfSave').disabled;
  Object.assign(profile, p);
  const lv = read('mitu-level', null);
  if (lv && window.MITU_ME) { MITU_ME.lv = Number(lv.lv) || MITU_ME.lv; MITU_ME.xp = Number(lv.xp) || 0; }
  const now = JSON.stringify([game, history, profile, lv, localStorage.getItem('mitu-auth-user')]);
  if (now === shown) return;
  if (shown && JSON.stringify([profile.look, game.buddyList]) !== lookBefore) {
    stage.setLook(Object.assign({}, DEFAULT_LOOK, profile.look || {}));
    stage.setCompanions(Array.isArray(game.buddyList) ? game.buddyList : Math.min(12, game.buddies || 0));
  }
  shown = now;
  renderId();
  if (!editing) { $('pfNick').value = profile.name || ''; $('pfReal').value = profile.realName || ''; dirty(); }
  renderStats(); renderRoute(); renderStamps(); renderHistory();
}
refresh();
const hiddenTab = () => { try { return window.frameElement?.style.visibility === 'hidden'; } catch (e) { return false; } };
if (!hiddenTab()) startCloud();
addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.type !== 'mitu-tab-show') return;
  refresh();
  startCloud();
});

/* ---------- 底部導覽：還沒做的頁面先提示 ---------- */
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', (e) => {
    if (tab.getAttribute('href') !== '#') return;
    e.preventDefault();
    toast(`${tab.textContent.trim()}頁（尚未實作）`);
  });
});
