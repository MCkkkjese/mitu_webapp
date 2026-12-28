/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  玩家端的雲端內容：後台上傳的老照片、謎題、合作店家；打卡、兌換優惠；家長同意；不記名數據
  - 讀取用 Firestore 的公開網址，不用載入 Firebase 套件，也不用登入；連不上就用上次存的，再沒有就用內建內容
  - 寫入要登入（訪客、示範模式都不會送），才載入 firebase-app.js；離線時先存在手機，下次再送
  - 數據不含帳號、姓名、座標，只有「哪一天、哪個地點或關卡、發生什麼事」
*/
import { addOldPhotos } from './old-photos.js';
import { applyQuestPatch } from './quests.js';
import { localDay, safeImg, safeUrl } from './safe.js';

const BASE = 'https://firestore.googleapis.com/v1/projects/mitu-webapp-tw/databases/(default)/documents/';
const CACHE = 'mitu-cloud', QUEUE = 'mitu-events', CONSENTS = 'mitu-consents';
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

// Firestore 網址回傳的格式 → 一般物件
const plain = (v) => ('mapValue' in v ? fields(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(plain)
  : 'integerValue' in v ? Number(v.integerValue) : 'nullValue' in v ? null : Object.values(v)[0]);
const fields = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, plain(v)]));

export async function one(path) { // 讀一份公開文件；沒有或連不上回傳 null
  try { const r = await fetch(BASE + path, { signal: AbortSignal.timeout?.(8000) }); return r.ok ? fields((await r.json()).fields) : null; } catch (e) { return null; }
}
export async function list(name, strict = false) { // strict：連不上又沒有上次的，就丟出錯誤，不要當成「沒有資料」
  const url = `${BASE}${name}?pageSize=300`, store = 'caches' in window ? await caches.open(CACHE).catch(() => null) : null;
  let res = null;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout?.(8000) });
    if (!res.ok) res = null; else store?.put(url, res.clone()).catch(() => {});
  } catch (e) {}
  res ||= await store?.match(url);
  if (!res) { if (strict) throw new Error('offline'); return []; }
  return ((await res.json()).documents || []).map((d) => ({ id: d.name.split('/').pop(), ...fields(d.fields) }));
}

export const cloud = { quizzes: {}, shops: [] };
let loading = null;
export function loadCloud({ shops = true } = {}) {
  loading ||= (async () => {
    const [content, shopList] = await Promise.all([list('content'), shops ? list('shops') : []]);
    for (const c of content) {
      if (!c.active) continue;
      try {
        const j = JSON.parse(c.json);
        if (c.type === 'photo' && safeImg(c.src)) addOldPhotos({ [c.key]: { src: c.src, when: String(j.when), by: String(j.by), license: String(j.license), link: safeUrl(j.link) } });
        else if (c.type === 'quiz') cloud.quizzes[c.key] = j;
        else if (c.type === 'quest') applyQuestPatch(c.key, j);
      } catch (e) { console.warn('後台內容格式不對，略過', c.id); }
    }
    const now = Date.now();
    cloud.shops = shopList.filter((s) => s.active && !s.hidden && s.name && Number.isFinite(s.lat) && Number.isFinite(s.lng))
      .map((s) => ({ ...s, photo: safeImg(s.photo), link: safeUrl(s.link), coupon: s.coupon && s.coupon.untilMs > now ? s.coupon : null }));
    return cloud;
  })().catch((e) => { console.warn('cloud content:', e); return cloud; });
  return loading;
}

/* ---------- 後台自訂的題目 ---------- */
export const cloudStory = (id) => cloud.quizzes[id]?.story || '';
export function cloudQuiz(id, rand = Math.random) {
  const c = cloud.quizzes[id];
  if (!c?.q || !c.right || !Array.isArray(c.wrong) || !c.wrong.length) return null;
  const options = [c.right, ...c.wrong.slice(0, 3)].map((x) => [rand(), String(x)]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return { q: String(c.q), options, a: options.indexOf(String(c.right)), why: String(c.why || '') };
}

/* ---------- 寫入 ---------- */
const signedIn = () => !!read('mitu-auth-user', null)?.uid;
async function client() {
  if (!signedIn()) return null;
  const fb = await import('./firebase-app.js'), user = await fb.readyUser();
  return user ? { fb, user } : null;
}
let timer = 0;
export function track(t, k, n = 1) {
  if (!signedIn() || !/^[\w-]{1,80}$/.test(k)) return;
  const q = read(QUEUE, []);
  for (let i = 0; i < n; i++) q.push({ t, k, day: localDay() });
  write(QUEUE, q.slice(-200));
  clearTimeout(timer);
  timer = setTimeout(flush, 4000);
}
let busy = false;
export async function flush() {
  if (busy || !navigator.onLine) return;
  if (!read(QUEUE, []).length && !read(CONSENTS, []).length) return;
  busy = true;
  try {
    const c = await client();
    if (c) {
      const consents = read(CONSENTS, []);
      for (const x of consents) await c.fb.sendConsent(c.user.uid, x);
      if (consents.length) write(CONSENTS, read(CONSENTS, []).slice(consents.length));
      const batch = read(QUEUE, []).slice(0, 100);
      if (batch.length) { await c.fb.sendEvents(batch); write(QUEUE, read(QUEUE, []).slice(batch.length)); }
    }
  } catch (e) { console.warn('數據晚點再送：', e?.code || e); } finally { busy = false; }
}
// 家長同意：不記姓名，只記幾位未成年、同意的文字版本
export const CONSENT_VERSION = '2026-12-28';
export function recordConsent(quest, team) {
  const n = (a) => team.filter((m) => a.includes(m.age)).length;
  write(CONSENTS, [...read(CONSENTS, []), { quest, kids: n(['kid']), teens: n(['teen']), adults: n(['adult', 'elder']), version: CONSENT_VERSION }].slice(-10));
  flush();
}

/* ---------- 合作店家 ---------- */
const denied = (e) => e?.code === 'permission-denied';
export async function checkIn(shop) {
  try {
    const c = await client();
    if (!c) return false;
    await c.fb.visitShop(c.user.uid, shop);
    return true;
  } catch (e) { if (!denied(e)) console.warn('checkIn', e); return false; } // 被拒絕多半是今天已經打過卡
}
export async function redeem(shop, salt, code) {
  try {
    const c = await client();
    if (!c) return { ok: false, text: '登入帳號之後才能兌換' };
    await c.fb.redeemCoupon(c.user.uid, shop, salt, code);
    return { ok: true, text: '兌換成功！' };
  } catch (e) { return { ok: false, text: denied(e) ? '優惠碼不對，或這張優惠已經用過了' : '連線不穩，請再試一次' }; }
}
