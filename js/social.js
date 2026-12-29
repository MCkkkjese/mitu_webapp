/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 好友、官方活動、通知的同步
  主頁（src/main.jsx）打開時、切回來時、每 5 分鐘跑一次 sync()：
    1. 官方活動：公開讀取，不用登入   2. 登入的人：上傳自己的好友名片、抓好友名片、送出活動貢獻   3. 算出新通知
  結果存在手機，好友頁和活動頁直接讀，沒網路也看得到上次的：
    mitu-friends-cloud { uid, list }   mitu-activities [..]   mitu-notices { list, state }   mitu-social { 上次送了什麼 }
  權限都在 firestore.rules；別人的名片是別人寫的，讀進來要先檢查
*/
import { list as cloudList, one } from './cloud-content.js';
import { weekKeys, weekWalk, activityScore } from './week.js';
import { makeNotices, unread } from './notices.js';
import { syncPush } from './push.js';

export const AREAS = [['all', '全台灣'], ['taipei', '台北市'], ['newtaipei', '新北市'], ['keelung', '基隆市'], ['taoyuan', '桃園市'], ['hsinchuc', '新竹市'], ['hsinchux', '新竹縣'], ['miaoli', '苗栗縣'],
  ['taichung', '台中市'], ['changhua', '彰化縣'], ['nantou', '南投縣'], ['yunlin', '雲林縣'], ['chiayic', '嘉義市'], ['chiayix', '嘉義縣'], ['tainan', '台南市'], ['kaohsiung', '高雄市'], ['pingtung', '屏東縣'],
  ['yilan', '宜蘭縣'], ['hualien', '花蓮縣'], ['taitung', '台東縣'], ['penghu', '澎湖縣'], ['kinmen', '金門縣'], ['matsu', '連江縣']];
export const areaName = (id) => AREAS.find((a) => a[0] === id)?.[1] || '全台灣';
export const METRICS = { steps: { name: '一起走路', unit: '步' }, butts: { name: '一起撿垃圾', unit: '個' }, stamps: { name: '一起蓋紀念章', unit: '個' } };

const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const arr = (v) => (Array.isArray(v) ? v : []);
const FRIENDS = 'mitu-friends-cloud', ACTS = 'mitu-activities', BOX = 'mitu-notices', STATE = 'mitu-social', ADDED = 'mitu-added-friends';

export const account = () => { const u = read('mitu-auth-user', null); return u?.uid && u.role !== 'admin' ? u.uid : ''; };
async function client() {
  if (!account()) return null;
  const fb = await import('./firebase-app.js'), user = await fb.readyUser();
  return user ? { fb, uid: user.uid } : null;
}

/* ---------- 官方活動 ---------- */
const okAct = (a) => typeof a.title === 'string' && METRICS[a.metric] && Number.isFinite(a.fromMs) && Number.isFinite(a.toMs) && a.target > 0;
async function pullActivities() {
  const all = (await cloudList('activities', true)).filter((a) => a.active && okAct(a) && Date.now() < a.toMs + 7 * 864e5).slice(0, 80), st = read(STATE, {}) || {}, now = here();
  const mine = (a) => a.area === 'all' || a.area === now || Object.keys(st.sent || {}).some((k) => k.endsWith(`:${a.id}`)); // 只抓跟自己有關的總數，省流量
  const list = await Promise.all(all.filter(mine).map(async (a) => { const t = await one(`activities/${a.id}/stats/total`); return { ...a, areaName: areaName(a.area), n: Number(t?.n) || 0, people: Number(t?.people) || 0 }; }));
  write(ACTS, list.sort((a, b) => a.toMs - b.toMs));
}
// 換了縣市：馬上重抓，不等下一次
export const activities = () => arr(read(ACTS, [])).filter(okAct);
export const myScore = (a) => activityScore(read('mitu-game', {}), a);
async function sendScores(c, st) {
  const now = Date.now(), save = read('mitu-game', {});
  st.sent ||= {};
  for (const a of activities()) {
    if (now < a.fromMs || now > a.toMs + 864e5) continue;
    const k = `${c.uid}:${a.id}`, n = Math.floor(activityScore(save, a));
    if (n <= (st.sent[k] || 0)) continue;
    try { st.sent[k] = await c.fb.contribute(c.uid, a.id, n); } catch (e) { console.warn('活動貢獻晚點再送', e?.code || e); }
  }
}

/* ---------- 好友名片 ---------- */
const LOOK = /^(#[0-9a-fA-F]{6}|[a-z]{2,16})$/;
const parse = (s, fb) => { try { return JSON.parse(s) ?? fb; } catch (e) { return fb; } };
export function cleanCard(c) { // 別人寫的內容：只留認得的欄位和格式
  const raw = parse(c?.look, {}), look = {};
  for (const [k, v] of Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(0, 24)) if (/^[a-zA-Z]{2,12}$/.test(k) && (typeof v === 'boolean' || (k === 'eye' && v > 0 && v < 3) || LOOK.test(v))) look[k] = v;
  return { name: String(c?.name || '謎途玩家').slice(0, 20), look, lv: Math.max(1, Math.min(50, Math.round(c?.lv) || 1)), lions: arr(c?.lions).filter((x) => /^\w{2,24}$/.test(x)).slice(0, 6),
    week: String(c?.week || ''), weekM: Math.max(0, Number(c?.weekM) || 0),
    news: arr(parse(c?.news, [])).filter((x) => x && Number.isFinite(x.t) && x.t <= Date.now() + 6e5 && /^[a-z]{2,8}$/.test(x.k)).slice(0, 10).map((x) => ({ t: x.t, k: x.k, x: String(x.x ?? '').slice(0, 40) })) };
}
async function myCard() {
  const save = read('mitu-game', {}), prof = read('mitu-profile', {}), lv = read('mitu-level', {}), { topLions } = await import('./lion-rank.js');
  const news = read('mitu-settings', {}).showNews === false ? [] : [...arr(save.news), ...arr(read('mitu-my-posts', []))].filter((x) => x?.t && x.k).sort((a, b) => b.t - a.t).slice(0, 10).map((x) => ({ t: x.t, k: x.k, x: String(x.x ?? '').slice(0, 40) }));
  return { name: String(prof.name || '偵探').trim().slice(0, 20) || '偵探', look: JSON.stringify({ hat: true, ...(prof.look || {}) }).slice(0, 1500), lv: Math.max(1, Math.min(50, Math.round(lv.lv) || 8)),
    lions: topLions(arr(save.buddyList), save.pets), week: weekKeys()[0], weekM: Math.min(700000, Math.round(weekWalk(save).week)), news: JSON.stringify(news) };
}
async function linkWaiting(c) { // 掃過條碼、還沒連上雲端的好友
  const list = arr(read(ADDED, []));
  let changed = false;
  for (const f of list.filter((x) => x.u && !x.bad && x.u !== c.uid)) {
    try { await c.fb.linkFriend(c.uid, f.u, f.k); f.linked = true; changed = true; } catch (e) { if (e?.code === 'permission-denied') { f.bad = true; changed = true; } }
  }
  if (!changed) return;
  write(ADDED, list.filter((x) => !x.linked));
  c.fb.syncLocalToCloud().catch(() => {});
}
async function pullFriends(c) {
  const list = (await c.fb.friendCards(c.uid)).map((x) => ({ uid: x.uid, since: x.since, byMe: x.byMe, ...cleanCard(x.card) }));
  write(FRIENDS, { uid: c.uid, list });
}
export const cloudFriends = () => { const b = read(FRIENDS, null); return b && b.uid === account() ? arr(b.list) : []; };
export async function qrKey() { const c = await client(); return c ? { u: c.uid, k: await c.fb.friendKey(c.uid) } : null; }
export async function removeFriend(uid) {
  const c = await client();
  if (!c) throw new Error('要登入才能解除');
  await c.fb.unlinkFriend(c.uid, uid);
  const b = read(FRIENDS, null);
  if (b) write(FRIENDS, { ...b, list: b.list.filter((f) => f.uid !== uid) });
}

/* ---------- 通知 ---------- */
export const notices = () => arr(read(BOX, {})?.list);
export const unreadCount = () => unread(read(BOX, {}));
export function readAll() { const b = read(BOX, {}) || {}; write(BOX, { ...b, list: arr(b.list).map((x) => ({ ...x, read: true })) }); tell(); }
const here = () => { try { return localStorage.getItem('mitu-county') || ''; } catch (e) { return ''; } };
function refreshNotices() {
  write(BOX, makeNotices({ save: read('mitu-game', {}), friends: account() ? cloudFriends() : [], activities: activities(), settings: read('mitu-settings', {}), box: read(BOX, {}), county: here() }));
}
// 告訴主頁和其他分頁：資料更新了
function tell() { try { (window.top || window).postMessage({ type: 'mitu-social' }, location.origin); } catch (e) {} }

/* ---------- 同步 ---------- */
let running = null;
export function sync() {
  running ||= (async () => {
    if (navigator.onLine !== false) {
      const st = read(STATE, {}) || {}, warn = (what) => (e) => console.warn(`${what}晚點再試`, e?.code || e);
      await pullActivities().catch(warn('活動'));
      const c = await client().catch(warn('登入'));
      if (c) {
        await linkWaiting(c).catch(warn('加好友'));
        await (async () => {
          const card = await myCard(), hash = `${c.uid}${JSON.stringify(card)}`;
          if (hash !== st.card) { await c.fb.saveCard(c.uid, card); st.card = hash; }
        })().catch(warn('名片'));
        await syncPush(c).catch(warn('推播'));
        await Promise.all([pullFriends(c).catch(warn('好友')), sendScores(c, st)]);
        write(STATE, st);
      }
    }
    refreshNotices();
    tell();
  })().finally(() => { running = null; });
  return running;
}
export const syncAgain = () => (running ? running.catch(() => {}).then(sync) : sync()); // 剛改了東西：正在跑的那次可能沒算到，跑完再來一次
export function startSocial() {
  let last = 0;
  const go = () => { if (!document.hidden && Date.now() - last > 60000) { last = Date.now(); sync().catch(() => {}); } };
  go();
  setInterval(go, 5 * 60000);
  document.addEventListener('visibilitychange', go);
  addEventListener('online', go);
}
