/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — Firebase 共用模組（Authentication + Cloud Firestore）
  專案：mitu-webapp-tw
  功能：
    1. Google 登入 / Email 註冊與登入 / 登出
    2. 玩家與商家角色管理（商家申請寫入 merchant_applications/{uid}，需管理員審查）
    3. 本機遊戲資料（mitu-game / mitu-profile / mitu-level）與 Firestore users/{uid} 雙向同步
    4. 管理員後台帳號與所有玩家／商家資料讀寫（密碼只交給 Firebase 驗證，程式裡不能寫任何密碼）
    5. 後台上傳的內容、店家、打卡、優惠券、家長同意、不記名數據（權限都在 firestore.rules，前端檢查只是方便使用者）
*/
import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import {
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signInWithPopup,
  signInWithRedirect,
  signInWithCredential,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  updatePassword,
  signOut,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  runTransaction,
  onSnapshot,
  deleteField,
  increment,
  serverTimestamp,
  getCountFromServer,
  where,
  collection,
  getDocs,
  query,
  orderBy,
  limit,
} from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

import { fixUrl, codeProof, codeCheck, localDay, lastDays, weakPassword, newSalt } from './safe.js';

export const FIREBASE_CONFIG = {
  projectId: 'mitu-webapp-tw',
  appId: '1:366268178234:web:d9b8dd070052423bc9ba03',
  storageBucket: 'mitu-webapp-tw.firebasestorage.app',
  apiKey: 'AIzaSyAiCy9Wa6ZpO0g5-to2oS9jpW0ZbrYpjgk',
  authDomain: 'mitu-webapp-tw.firebaseapp.com',
  messagingSenderId: '366268178234',
};

// 管理員帳號打 admin 就好；密碼在 Firebase，不寫在這裡
export const ADMIN_ALIAS = 'admin';
export const ADMIN_EMAIL = 'admin@mitu.app';

const app = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
// 登入狀態固定放在 localStorage 一個地方。以前先用預設（IndexedDB）再搬到 localStorage，每開一頁就搬一次；
// 主頁同時載好幾頁時，剛好在搬的那一刻會讀成「沒登入」，已登入的人就被要求再登入一次。
// 舊的登入（存在 IndexedDB）第一次打開會自動搬過來
export const auth = (() => {
  try { return initializeAuth(app, { persistence: [browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence], popupRedirectResolver: browserPopupRedirectResolver }); } catch (e) { return getAuth(app); }
})();
export const db = getFirestore(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const USER_CACHE_KEY = 'mitu-auth-user';
const ACCOUNT_COOKIE = 'mitu_account';
const LEVEL_KEY = 'mitu-level';
const GAME_KEY = 'mitu-game';
const PROFILE_KEY = 'mitu-profile';
const HISTORY_KEY = 'mitu-game-history';
const SETTINGS_KEY = 'mitu-settings';
const TEAMS_KEY = 'mitu-custom-teams';
const FRIENDS_KEY = 'mitu-added-friends';
const WISHLIST_KEY = 'mitu-wishlist';

export function readJSON(k, fb = null) {
  try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; }
}
export function writeJSON(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
}

export function getAccountCookie() {
  try {
    const m = document.cookie.match(/(?:^|;\s*)mitu_account=([^;]+)/);
    return m ? JSON.parse(decodeURIComponent(m[1])) : null;
  } catch (e) { return null; }
}
export function setAccountCookie(u) {
  try {
    if (!u) {
      document.cookie = `${ACCOUNT_COOKIE}=; max-age=0; path=/; SameSite=Lax`;
      return;
    }
    const slim = {
      uid: u.uid || '',
      email: u.email || '',
      role: u.role || 'player',
      merchantStatus: u.merchantStatus || 'none',
    };
    document.cookie = `${ACCOUNT_COOKIE}=${encodeURIComponent(JSON.stringify(slim))}; max-age=7776000; path=/; SameSite=Lax`;
  } catch (e) {}
}

export function getCachedAuthUser() {
  return readJSON(USER_CACHE_KEY, null) || getAccountCookie();
}
export function setCachedAuthUser(u) {
  if (!u) {
    try { localStorage.removeItem(USER_CACHE_KEY); } catch (e) {}
    setAccountCookie(null);
    return;
  }
  writeJSON(USER_CACHE_KEY, u);
  setAccountCookie(u);
}

/* ---------- 錯誤訊息中文化 ---------- */
export function authErrorText(err) {
  const code = err?.code || '';
  const map = {
    'auth/email-already-in-use': '這個 Email 已經註冊過了，請直接登入',
    'auth/invalid-email': 'Email 格式不正確',
    'auth/weak-password': '密碼太短，請至少輸入 6 個字元',
    'auth/user-not-found': '找不到這個帳號，請先註冊',
    'auth/wrong-password': '密碼不正確',
    'auth/invalid-credential': '帳號或密碼不正確',
    'auth/popup-closed-by-user': '已取消 Google 登入視窗',
    'auth/popup-blocked': '瀏覽器封鎖了彈出視窗，請允許彈窗或改用 Email 登入',
    'auth/unauthorized-domain': '此網域尚未加入 Firebase 授權網域（請在 Firebase Console 加入網域）',
    'auth/network-request-failed': '網路連線異常，請確認網路後再試',
    'auth/too-many-requests': '嘗試次數過多，請稍後再試',
    'permission-denied': '權限不足或 Firestore 尚未完成設定',
  };
  return map[code] || err?.message || '操作失敗，請稍後再試';
}

/* ---------- 認證操作 ---------- */
const GOOGLE_AUTH_BRIDGE = 'https://mitu-webapp-tw.firebaseapp.com/auth-bridge.html';

export function startGoogleBridgeLogin(role) {
  const ret = new URL(location.href);
  ret.hash = '';
  if (role) ret.searchParams.set('role', role);
  const url = `${GOOGLE_AUTH_BRIDGE}?returnTo=${encodeURIComponent(ret.toString())}`;
  location.href = url;
}

export async function consumeBridgeGoogleLogin() {
  const rawHash = (location.hash || '').replace(/^#/, '');
  if (!rawHash || (!rawHash.includes('google_id_token=') && !rawHash.includes('google_access_token=') && !rawHash.includes('google_auth_error='))) {
    return null;
  }
  const hp = new URLSearchParams(rawHash);
  const idToken = hp.get('google_id_token') || '';
  const accessToken = hp.get('google_access_token') || '';
  const authErr = hp.get('google_auth_error') || '';
  // 立即從網址列移除憑證，避免殘留在瀏覽紀錄中
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}

  if (authErr) {
    const err = new Error(authErr);
    err.code = authErr === 'cancelled' ? 'auth/popup-closed-by-user' : authErr;
    throw err;
  }
  if (!idToken && !accessToken) return null;
  const cred = GoogleAuthProvider.credential(idToken || null, accessToken || null);
  const res = await signInWithCredential(auth, cred);
  return res.user;
}

export async function loginWithGoogle(role) {
  const isMobileOrPwa = navigator.standalone === true
    || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches)
    || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

  // 手機瀏覽器與 iOS/Android 主畫面 PWA 一律走 Firebase Hosting 同源橋接頁：
  // 徹底避開 Safari ITP 封鎖跨網域 iframe 與主畫面 PWA 彈窗無法回傳的問題
  if (isMobileOrPwa) {
    startGoogleBridgeLogin(role);
    return null;
  }

  // 桌機優先使用彈窗（最快），若被阻擋或環境不支援則自動改走同源橋接頁
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return cred.user;
  } catch (err) {
    const fallbackCodes = new Set([
      'auth/popup-blocked',
      'auth/operation-not-supported-in-this-environment',
      'auth/cancelled-popup-request',
      'auth/internal-error',
    ]);
    if (fallbackCodes.has(err?.code)) {
      startGoogleBridgeLogin(role);
      return null;
    }
    throw err;
  }
}

export async function consumeRedirectLogin() {
  try {
    const res = await getRedirectResult(auth);
    return res?.user || null;
  } catch (e) {
    console.warn('Redirect login check:', e);
    return null;
  }
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmail(email, password, displayName) {
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName) {
    try { await updateProfile(cred.user, { displayName: displayName.trim() }); } catch (e) {}
  }
  return cred.user;
}

export async function logoutAccount() {
  await signOut(auth);
  setCachedAuthUser(null);
}

/* ---------- 使用者與遊戲資料雲端同步 ---------- */
export function collectLocalSaveBundle() {
  const localGame = readJSON(GAME_KEY, {}) || {};
  const localProf = readJSON(PROFILE_KEY, { name: '偵探', look: {} }) || { name: '偵探', look: {} };
  const localLv = readJSON(LEVEL_KEY, { lv: 1, xp: 0 }) || { lv: 1, xp: 0 };
  const history = (readJSON(HISTORY_KEY, []) || []).slice(0, 60);
  const settings = readJSON(SETTINGS_KEY, {}) || {};
  const customTeams = (readJSON(TEAMS_KEY, []) || []).slice(0, 30);
  const addedFriends = (readJSON(FRIENDS_KEY, []) || []).slice(0, 100);
  const wishlist = (readJSON(WISHLIST_KEY, []) || []).slice(0, 30);
  return {
    level: Math.max(1, Math.min(50, Number(localLv.lv) || 1)),
    xp: Math.max(0, Number(localLv.xp) || 0),
    profile: localProf,
    game: localGame,
    history,
    settings,
    customTeams,
    addedFriends,
    wishlist,
  };
}

export function buildDefaultUserDoc(user, role = 'player') {
  const bundle = collectLocalSaveBundle();
  return {
    uid: user.uid,
    email: user.email || '',
    displayName: bundle.profile.name || user.displayName || '偵探',
    photoURL: user.photoURL || '',
    role,
    merchantStatus: role === 'merchant' ? 'pending' : 'none',
    merchantNote: '',
    ...bundle,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function getUserDoc(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}

export async function ensureUserDoc(user, role = 'player') {
  // 先寫入本機快取與瀏覽器 Cookie，確保手機端不會因網路抖動或重載而陷入重複登入迴圈
  const fallbackCache = {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || '偵探',
    role,
    merchantStatus: role === 'merchant' ? 'pending' : 'none',
    merchantNote: '',
  };
  setCachedAuthUser(fallbackCache);

  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data();
    if (data.disabled) {
      await logoutAccount();
      throw Object.assign(new Error('這個帳號已被管理員停用，有疑問請聯絡謎途團隊'), { code: 'mitu/disabled' });
    }
    applyCloudToLocal(data);
    setCachedAuthUser({
      uid: user.uid,
      email: data.email || user.email || '',
      displayName: data.displayName || user.displayName || '偵探',
      role: data.role || 'player',
      merchantStatus: data.merchantStatus || 'none',
      merchantNote: data.merchantNote || '',
    });
    return data;
  }
  const fresh = buildDefaultUserDoc(user, role);
  await setDoc(ref, fresh);
  applyCloudToLocal(fresh);
  setCachedAuthUser({
    uid: user.uid,
    email: fresh.email,
    displayName: fresh.displayName,
    role: fresh.role,
    merchantStatus: fresh.merchantStatus,
    merchantNote: '',
  });
  return fresh;
}

export function applyCloudToLocal(data) {
  if (!data) return;
  if (typeof data.level === 'number' || typeof data.xp === 'number') {
    const cur = readJSON(LEVEL_KEY, { lv: 1, xp: 0 });
    writeJSON(LEVEL_KEY, {
      lv: Math.max(1, Math.min(50, Number(data.level ?? cur.lv) || 1)),
      xp: Math.max(0, Number(data.xp ?? cur.xp) || 0),
    });
  }
  if (data.profile && typeof data.profile === 'object') {
    const cur = readJSON(PROFILE_KEY, { name: '偵探', look: {} });
    writeJSON(PROFILE_KEY, Object.assign({}, cur, data.profile));
  } else if (data.displayName) {
    const cur = readJSON(PROFILE_KEY, { name: '偵探', look: {} });
    if (!cur.name || cur.name === '偵探') {
      cur.name = data.displayName;
      writeJSON(PROFILE_KEY, cur);
    }
  }
  if (data.game && typeof data.game === 'object' && Object.keys(data.game).length > 0) {
    const cur = readJSON(GAME_KEY, {});
    writeJSON(GAME_KEY, Object.assign({}, cur, data.game));
  }
  if (Array.isArray(data.history) && data.history.length > 0) writeJSON(HISTORY_KEY, data.history);
  if (data.settings && typeof data.settings === 'object' && Object.keys(data.settings).length > 0) writeJSON(SETTINGS_KEY, data.settings);
  if (Array.isArray(data.customTeams) && data.customTeams.length > 0) writeJSON(TEAMS_KEY, data.customTeams);
  if (Array.isArray(data.addedFriends) && data.addedFriends.length > 0) writeJSON(FRIENDS_KEY, data.addedFriends);
  if (Array.isArray(data.wishlist) && data.wishlist.length > 0) writeJSON(WISHLIST_KEY, data.wishlist);
}

export async function syncLocalToCloud() {
  const user = auth.currentUser;
  if (!user || user.email === ADMIN_EMAIL) return false;
  const bundle = collectLocalSaveBundle();
  await setDoc(doc(db, 'users', user.uid), {
    displayName: bundle.profile.name || user.displayName || '偵探',
    ...bundle,
    updatedAt: Date.now(),
  }, { merge: true });
  return true;
}

/* ---------- 商家註冊申請 ---------- */
export async function submitMerchantApplication(user, payload) {
  const now = Date.now();
  const appDoc = {
    uid: user.uid,
    email: user.email || '',
    ownerName: String(payload.ownerName || '').trim(),
    phone: String(payload.phone || '').trim(),
    shopName: String(payload.shopName || '').trim(),
    shopCategory: String(payload.shopCategory || '其他').trim(),
    city: String(payload.city || '').trim(),
    address: String(payload.address || '').trim(),
    hours: String(payload.hours || '').trim(),
    closedDay: String(payload.closedDay || '').trim(),
    story: String(payload.story || '').trim(),
    proofType: String(payload.proofType || 'biz_reg'),
    taxId: String(payload.taxId || '').trim(),
    proofImages: Array.isArray(payload.proofImages) ? payload.proofImages.slice(0, 2) : [],
    offerCoupon: !!payload.offerCoupon,
    couponDesc: String(payload.couponDesc || '').trim(),
    greenFriendly: Array.isArray(payload.greenFriendly) ? payload.greenFriendly : [],
    mapOrSocialUrl: fixUrl(payload.mapOrSocialUrl),
    status: 'pending',
    reviewNote: '',
    submittedAt: now,
    updatedAt: now,
  };
  await setDoc(doc(db, 'merchant_applications', user.uid), appDoc);

  // 同步使用者角色為商家（審核中）
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    await updateDoc(userRef, {
      role: 'merchant',
      merchantStatus: 'pending',
      displayName: appDoc.shopName || appDoc.ownerName || user.displayName || '商家',
      updatedAt: now,
    });
  } else {
    const base = buildDefaultUserDoc(user, 'merchant');
    base.displayName = appDoc.shopName || appDoc.ownerName || base.displayName;
    await setDoc(userRef, base);
  }
  setCachedAuthUser({
    uid: user.uid,
    email: user.email || '',
    displayName: appDoc.shopName || appDoc.ownerName || '商家',
    role: 'merchant',
    merchantStatus: 'pending',
    merchantNote: '',
  });
  return appDoc;
}

export async function getMerchantApplication(uid) {
  const snap = await getDoc(doc(db, 'merchant_applications', uid));
  return snap.exists() ? snap.data() : null;
}

/* ---------- 管理員後台操作 ---------- */
export async function loginAdmin(username, password) {
  const u = String(username || '').trim().toLowerCase();
  // 管理員只在這個分頁保持登入，關掉就登出
  await setPersistence(auth, browserSessionPersistence);
  const cred = await signInWithEmailAndPassword(auth, u === ADMIN_ALIAS ? ADMIN_EMAIL : u, String(password || ''));
  if (!(await isAdminUser(cred.user))) {
    await logoutAccount();
    throw Object.assign(new Error('密碼是對的，但這個帳號不是管理員。請換管理員帳號，或請管理員把你加進名單。'), { code: 'mitu/not-admin' }); // 只有密碼對的本人才看得到這句
  }
  return { user: cred.user, mustChange: !!weakPassword(String(password || '')) };
}
export async function isAdminUser(user) {
  if (!user) return false;
  if (user.email === ADMIN_EMAIL) return true;
  try { return (await getDoc(doc(db, 'admins', user.uid))).exists(); } catch (e) { return false; }
}
// 已經用管理員帳號登入了（例如從一般登入頁過來）：後台直接打開，不用再登入一次
export async function whoAmI() {
  await auth.authStateReady();
  const u = auth.currentUser;
  return { user: u, admin: await isAdminUser(u) };
}
export async function changeAdminPassword(next) {
  const bad = weakPassword(next);
  if (bad) throw new Error(`密碼${bad}`);
  await updatePassword(auth.currentUser, next);
}

export async function adminListUsers() {
  const snap = await getDocs(query(collection(db, 'users'), orderBy('updatedAt', 'desc'), limit(100)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function adminUpdateUser(uid, patch) {
  await setDoc(doc(db, 'users', uid), { ...patch, updatedAt: Date.now() }, { merge: true });
}

export async function adminListMerchants() {
  const snap = await getDocs(query(collection(db, 'merchant_applications'), orderBy('updatedAt', 'desc'), limit(100)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function adminReviewMerchant(uid, status, reviewNote = '') {
  const now = Date.now();
  const by = auth.currentUser?.email || ADMIN_EMAIL;
  await updateDoc(doc(db, 'merchant_applications', uid), {
    status,
    reviewNote,
    reviewedAt: now,
    reviewedBy: by,
    updatedAt: now,
  });
  await setDoc(doc(db, 'users', uid), {
    role: 'merchant',
    merchantStatus: status,
    merchantNote: reviewNote,
    updatedAt: now,
  }, { merge: true });
  if (status === 'rejected') await adminHideShop(uid, true).catch(() => {}); // 資格被退回，店家一起下架（還沒上架過就略過）
}

export function watchAuth(cb) {
  return onAuthStateChanged(auth, cb);
}

/* ---------- 後台：總覽數據 ---------- */
export async function adminCounts() {
  const users = collection(db, 'users'), week = Date.now() - 7 * 864e5;
  const n = (q) => getCountFromServer(q).then((s) => s.data().count);
  const [total, active] = await Promise.all([n(users), n(query(users, where('updatedAt', '>=', week)))]);
  return { total, active };
}
export const EVENT_LIMIT = 3000;
export async function adminEvents(days) {
  const from = new Date(); from.setHours(0, 0, 0, 0); from.setDate(from.getDate() - days + 1);
  const snap = await getDocs(query(collection(db, 'events'), where('at', '>=', from), orderBy('at', 'desc'), limit(EVENT_LIMIT)));
  return snap.docs.map((d) => d.data());
}
export async function adminListConsents() {
  const snap = await getDocs(query(collection(db, 'consents'), orderBy('at', 'desc'), limit(200)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), at: d.data().at?.toMillis?.() || 0 }));
}
export const adminDeleteConsent = (id) => deleteDoc(doc(db, 'consents', id));
export const adminDisableUser = (uid, disabled) => updateDoc(doc(db, 'users', uid), { disabled, updatedAt: Date.now() });

/* ---------- 後台上傳的內容（老照片、謎題） ---------- */
export async function listContent() {
  const snap = await getDocs(collection(db, 'content'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), at: d.data().updatedAt?.toMillis?.() || 0 }));
}
export const contentId = (type, key) => `${type}-${key}`.replace(/[^\w-]/g, '_');
export async function saveContent({ type, key, title, json, src, active }) {
  const d = { type, key, title, json, active, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid };
  if (src) d.src = src;
  await setDoc(doc(db, 'content', contentId(type, key)), d);
}
export const deleteContent = (id) => deleteDoc(doc(db, 'content', id));

/* ---------- 店家 ---------- */
export async function listShops() {
  const snap = await getDocs(collection(db, 'shops'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
export const adminHideShop = (id, hidden) => updateDoc(doc(db, 'shops', id), { hidden, updatedAt: serverTimestamp() });
export async function getShop(uid) {
  const s = await getDoc(doc(db, 'shops', uid));
  return s.exists() ? s.data() : null;
}
// 優惠碼只在這裡算成雜湊，不會存原文
export async function saveShop(uid, shop, code) {
  const b = writeBatch(db);
  b.set(doc(db, 'shops', uid), { ...shop, updatedAt: serverTimestamp() });
  if (code) b.set(doc(db, 'shop_secrets', uid), { check: await codeCheck(uid, shop.coupon.salt, code), updatedAt: serverTimestamp() });
  await b.commit();
}
export async function shopDays(uid, n = 14) {
  const days = lastDays(n), snap = await getDocs(query(collection(db, 'shops', uid, 'days'), where('__name__', '>=', days[0])));
  const m = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
  return days.map((day) => ({ day, visits: m[day]?.visits || 0, coupons: m[day]?.coupons || 0 }));
}

/* ---------- 玩家端（js/cloud-content.js 呼叫） ---------- */
export async function readyUser() { await auth.authStateReady(); return auth.currentUser?.email === ADMIN_EMAIL ? null : auth.currentUser; }
export async function sendEvents(list) {
  const b = writeBatch(db);
  for (const e of list) b.set(doc(collection(db, 'events')), { t: e.t, k: e.k, day: e.day, at: serverTimestamp() });
  await b.commit();
}
export async function sendConsent(uid, c) {
  await setDoc(doc(collection(db, 'consents')), { uid, quest: c.quest, kids: c.kids, teens: c.teens, adults: c.adults, version: c.version, at: serverTimestamp() });
}
export async function visitShop(uid, shop) {
  const day = localDay(), ref = doc(db, 'visits', `${shop}_${uid}_${day}`);
  const b = writeBatch(db);
  b.set(ref, { shop, day, at: serverTimestamp() });
  b.set(doc(db, 'shops', shop, 'days', day), { visits: increment(1) }, { merge: true });
  await b.commit();
}
export async function redeemCoupon(uid, shop, salt, code) {
  const b = writeBatch(db);
  b.set(doc(db, 'redemptions', `${shop}_${uid}_${salt}`), { shop, proof: await codeProof(shop, salt, code), at: serverTimestamp() });
  b.set(doc(db, 'shops', shop, 'days', localDay()), { coupons: increment(1) }, { merge: true });
  await b.commit();
}

/* ---------- 好友（js/social.js 呼叫） ---------- */
export const pairId = (x, y) => (x < y ? `${x}_${y}` : `${y}_${x}`);
// 條碼裡的鑰匙：第一次用到才產生，之後每支手機都一樣
export async function friendKey(uid) {
  const ref = doc(db, 'friend_keys', uid), s = await getDoc(ref);
  if (s.exists()) return s.data().key;
  const key = newSalt();
  await setDoc(ref, { key });
  return key;
}
export async function linkFriend(uid, other, key) {
  const [a, b] = uid < other ? [uid, other] : [other, uid], ref = doc(db, 'friends', pairId(uid, other));
  if ((await getDoc(ref)).exists()) return;
  await setDoc(ref, { a, b, by: uid, key, at: serverTimestamp() });
}
export const unlinkFriend = (uid, other) => deleteDoc(doc(db, 'friends', pairId(uid, other)));
export async function friendCards(uid) {
  const col = collection(db, 'friends');
  const [x, y] = await Promise.all(['a', 'b'].map((k) => getDocs(query(col, where(k, '==', uid), limit(100)))));
  return Promise.all([...x.docs, ...y.docs].map(async (d) => {
    const p = d.data(), other = p.a === uid ? p.b : p.a;
    const c = await getDoc(doc(db, 'cards', other)); // 讀失敗就整批失敗，沿用上次的資料，不要誤以為好友不見了
    return { uid: other, since: p.at?.toMillis?.() || Date.now(), byMe: p.by === uid, card: c.exists() ? c.data() : null };
  }));
}
export const saveCard = (uid, card) => setDoc(doc(db, 'cards', uid), { ...card, at: serverTimestamp() });

/* ---------- 官方活動 ---------- */
// 把自己的累積數字送上去，總數同時加上差額；回傳雲端上自己的數字
export function contribute(uid, id, n) {
  const me = doc(db, 'activities', id, 'players', uid), total = doc(db, 'activities', id, 'stats', 'total');
  return runTransaction(db, async (t) => {
    const [m, all] = [await t.get(me), await t.get(total)];
    const before = m.exists() ? m.data().n : 0, next = Math.min(n, before + 60000);
    if (next <= before) return before;
    t.set(me, { n: next, at: serverTimestamp() });
    t.set(total, { n: (all.exists() ? all.data().n : 0) + next - before, people: (all.exists() ? all.data().people : 0) + (m.exists() ? 0 : 1) });
    return next;
  });
}
export async function listActivities() {
  const snap = await getDocs(collection(db, 'activities'));
  return Promise.all(snap.docs.map(async (d) => {
    const t = await getDoc(doc(db, 'activities', d.id, 'stats', 'total'));
    return { id: d.id, ...d.data(), at: d.data().updatedAt?.toMillis?.() || 0, n: t.data()?.n || 0, people: t.data()?.people || 0 };
  }));
}
export async function saveActivity(id, a) {
  const ref = id ? doc(db, 'activities', id) : doc(collection(db, 'activities'));
  await setDoc(ref, { ...a, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.uid });
}
export const deleteActivity = (id) => deleteDoc(doc(db, 'activities', id));

/* ---------- 組隊房間（js/room.js 呼叫） ---------- */
const roomRef = (code) => doc(db, 'rooms', code);
export const createRoom = (code, room) => setDoc(roomRef(code), room);
export async function getRoom(code) { const s = await getDoc(roomRef(code)); return s.exists() ? s.data() : null; }
export const setRoomMember = (code, id, m) => updateDoc(roomRef(code), { [`members.${id}`]: m || deleteField() });
export const patchRoom = (code, patch) => updateDoc(roomRef(code), patch);
// 先看雲端最新的，ok(房間) 說可以才寫，不會把別人剛寫的進度蓋掉
export const patchRoomIf = (code, ok, patch) => runTransaction(db, async (t) => { const s = await t.get(roomRef(code)); if (s.exists() && ok(s.data())) t.update(roomRef(code), patch); });
export const closeRoom = (code) => deleteDoc(roomRef(code));
export const watchRoom = (code, cb, fail) => onSnapshot(roomRef(code), (s) => cb(s.exists() ? s.data() : null), fail);

/* ---------- 手機推播（js/push.js 呼叫） ---------- */
export async function getPush(uid) { const s = await getDoc(doc(db, 'push', uid)); return s.exists() ? s.data() : null; }
export const savePush = (uid, d) => setDoc(doc(db, 'push', uid), { ...d, at: serverTimestamp() });
export const touchPush = (uid, d) => updateDoc(doc(db, 'push', uid), { ...d, at: serverTimestamp() });
