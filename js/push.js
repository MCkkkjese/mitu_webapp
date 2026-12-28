/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 手機推播（App 關著也收得到）：在這支手機開啟、關閉，並把「要不要通知」需要的資料放上雲端
  - 推播由 GitHub 定時執行 scripts/push.mjs 送出（.github/workflows/push.yml），規則和 App 內的通知一樣（js/notices.js）
  - Firestore push/{帳號}：subs 這個人的手機（最多 5 支）、county、settings、days 最近幾天走多少；只有本人和伺服器讀得到
  - iPhone 要先把謎途加到主畫面，從主畫面打開才能開通知
*/
import { account } from './social.js';
import { weekKeys, dayKey } from './week.js';

export const PUSH_KEY = 'BI_PzSGbNnhaDBDtgva8K4BvwUBkSbjUwky7mDeJfb26YwGnT2RaooPPFb8aAXJgvpgz2GfXx1IEXz5w0F-EOb8'; // 公開金鑰，另一半在 GitHub 的加密設定 VAPID_PRIVATE_KEY
const ON = 'mitu-push';
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };
const top = () => { try { return window.top.document ? window.top : window; } catch (e) { return window; } }; // 分頁放在主頁的框裡，權限要用最外層問

export function pushState() {
  if (PUSH_KEY.length < 80) return 'none'; // 還沒設定推播金鑰：不顯示開關
  const w = top(), n = w.navigator, ios = /iPhone|iPad|iPod/.test(n.userAgent), app = n.standalone === true || w.matchMedia('(display-mode: standalone)').matches;
  if (ios && !app) return 'install';
  if (!('Notification' in w) || !('serviceWorker' in n) || !('PushManager' in w)) return 'none';
  if (w.Notification.permission === 'denied') return 'denied';
  return w.Notification.permission === 'granted' && read(ON, null)?.uid === account() && account() ? 'on' : account() ? 'off' : 'login';
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function client() { const fb = await import('./firebase-app.js'), user = await fb.readyUser(); if (!user) throw new Error('請先登入'); return { fb, uid: user.uid }; }

// 一定要在點按鈕時直接呼叫，手機才會跳出詢問
export async function enablePush() {
  const w = top();
  if (await w.Notification.requestPermission() !== 'granted') return pushState();
  const reg = await w.navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(PUSH_KEY) });
  const { fb, uid } = await client(), j = sub.toJSON(), one = { e: j.endpoint, p: j.keys.p256dh, a: j.keys.auth };
  const old = (await fb.getPush(uid))?.subs, list = old ? JSON.parse(old) : [];
  await fb.savePush(uid, { ...facts(), subs: JSON.stringify([one, ...list.filter((x) => x.e !== one.e)].slice(0, 5)) });
  localStorage.setItem(ON, JSON.stringify({ uid, e: one.e }));
  return 'on';
}
export async function disablePush() {
  const mine = read(ON, null);
  localStorage.removeItem(ON);
  const reg = await top().navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
  await sub?.unsubscribe();
  const { fb, uid } = await client(), d = await fb.getPush(uid);
  if (d) await fb.savePush(uid, { ...facts(), subs: JSON.stringify(JSON.parse(d.subs || '[]').filter((x) => x.e !== mine?.e)) });
  return pushState();
}
// 伺服器判斷要不要通知時需要的：這週每天走多少、今天和昨天做了什麼
function facts() {
  const save = read('mitu-game', {}), s = read('mitu-settings', {}), y = new Date(), days = {};
  y.setDate(y.getDate() - 1);
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k]).map((k) => [k, o[k]]));
  days.walkLog = pick(save.walkLog, [...new Set([...weekKeys(), dayKey(y)])]);
  days.dayLog = pick(save.dayLog, [dayKey(y), dayKey()]);
  let county = '';
  try { county = localStorage.getItem('mitu-county') || ''; } catch (e) {}
  return { county, days: JSON.stringify(days), settings: JSON.stringify(Object.fromEntries(['tDaily', 'tAct', 'tRank', 'tFriend', 'quiet'].map((k) => [k, s[k] !== false]))) };
}
let sent = '';
export async function syncPush({ fb, uid }) { // js/social.js 每次同步時順便更新
  if (read(ON, null)?.uid !== uid) return;
  const f = facts(), k = JSON.stringify(f);
  if (k === sent) return;
  await fb.touchPush(uid, f);
  sent = k;
}
