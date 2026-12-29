/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 登入與商家註冊邏輯（login.html）
*/
import {
  auth,
  loginWithGoogle,
  consumeBridgeGoogleLogin,
  consumeRedirectLogin,
  loginWithEmail,
  registerWithEmail,
  logoutAccount,
  ensureUserDoc,
  getUserDoc,
  getMerchantApplication,
  submitMerchantApplication,
  watchAuth,
  authErrorText,
  ADMIN_EMAIL,
} from './firebase-app.js';
import { esc, safeImg } from './safe.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
// 登入後要去的頁面：只能是自己網站裡的，避免被連結導到假網站
const NEXT_URL = (() => {
  try { const u = new URL(params.get('next') || 'index.html', location.href); if (u.origin === location.origin && /^https?:$/.test(u.protocol)) return u.href; } catch (e) {}
  return 'index.html';
})();

let pickedRole = params.get('role') === 'merchant' ? 'merchant' : 'player';
let authMode = params.get('mode') === 'register' ? 'register' : 'login';
let proofImages = []; // 壓縮後的 base64 JPEG（1~2 張）
let currentUser = null;

const PROOF_LABEL = {
  biz_reg: '商業登記／營業登記證',
  tax_id: '統一編號／稅籍登記證明',
  signboard_selfie: '負責人與店面招牌合照',
  lease_bill: '店面租約或水電帳單',
};

let toastTimer;
function toast(msg) {
  const t = $('lgToast');
  t.textContent = msg;
  t.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-show'), 2600);
}

function showView(id) {
  ['viewAuth', 'viewMerchantForm', 'viewMerchantStatus'].forEach((v) => {
    const el = $(v);
    if (el) el.hidden = v !== id;
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showErr(elId, msg) {
  const el = $(elId);
  el.textContent = msg || '';
  el.hidden = !msg;
}

/* ---------- 登入中的整頁提示：0 驗證帳號、1 讀取紀錄、2 打開地圖；null 收起來 ---------- */
let slowT = 0;
function busy(step, title = '', sub = '', back = false) {
  const el = $('lgWait');
  clearTimeout(slowT);
  el.hidden = step === null;
  if (step === null) return;
  $('lgWaitTitle').textContent = title;
  $('lgWaitSub').textContent = sub;
  $('lgWaitBack').hidden = !back;
  [...$('lgWaitSteps').children].forEach((li, i) => { li.className = i < step ? 'is-ok' : i === step ? 'is-now' : ''; });
  if (!back) slowT = setTimeout(() => { $('lgWaitSub').textContent = '網路有點慢，還在處理。等太久的話，可以回到登入頁再試一次'; $('lgWaitBack').hidden = false; }, 12000);
}
const VERIFY = ['正在驗證登入', '請等一下，不用再按'];
$('lgWaitBack').addEventListener('click', () => { if (routing) location.reload(); else { busy(null); $('btnGoogle').disabled = false; } });
addEventListener('pageshow', (e) => { if (e.persisted) { busy(null); $('btnGoogle').disabled = false; } }); // 在 Google 那頁按上一頁回來

/* ---------- 自動確保登入頁跑最新版 SW（避免手機卡在舊快取登入頁看不到更新提示） ---------- */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistration('./').then((reg) => {
    if (!reg) return;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded) return;
      reloaded = true;
      location.reload();
    });
    if (reg.waiting && navigator.serviceWorker.controller) {
      reg.waiting.postMessage('SKIP_WAITING');
    }
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw?.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          nw.postMessage('SKIP_WAITING');
        }
      });
    });
    reg.update().catch(() => {});
  }).catch(() => {});
}

// Google 登入在手機與 iOS/Android 主畫面 PWA 會自動經由 Firebase Hosting 同源橋接頁完成驗證並帶回憑證

/* ---------- 簡潔登入／註冊卡片（上方切換 玩家｜店家，預設為登入） ---------- */
function enterAuth(role, mode = 'login') {
  pickedRole = role === 'merchant' ? 'merchant' : 'player';
  authMode = mode === 'register' ? 'register' : 'login';
  renderAuthView();
  showView('viewAuth');
}

function renderAuthView() {
  const isMerchant = pickedRole === 'merchant';
  const isLogin = authMode === 'login';

  document.querySelectorAll('[data-pick-role]').forEach((b) => {
    const on = b.dataset.pickRole === pickedRole;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-selected', on);
  });

  $('authTitle').textContent = isLogin
    ? (isMerchant ? '店家登入' : '登入')
    : (isMerchant ? '店家註冊' : '註冊帳號');
  $('btnGoogleLabel').textContent = isLogin ? '使用 Google 帳號登入' : '使用 Google 帳號註冊';
  $('fieldName').hidden = isLogin;
  $('inPass').setAttribute('autocomplete', isLogin ? 'current-password' : 'new-password');
  $('btnAuthSubmit').textContent = isLogin
    ? '登入'
    : (isMerchant ? '下一步：填寫店家資料' : '註冊');
  $('modeSwitchText').textContent = isLogin ? '還沒註冊嗎？' : '已經有帳號？';
  $('btnToggleMode').textContent = isLogin ? '歡迎註冊' : '立即登入';
  $('authFirst').hidden = isMerchant || params.get('first') !== '1';
  showErr('authErr', '');
}

document.querySelectorAll('[data-pick-role]').forEach((b) => {
  b.addEventListener('click', () => {
    pickedRole = b.dataset.pickRole === 'merchant' ? 'merchant' : 'player';
    renderAuthView();
  });
});
$('btnToggleMode')?.addEventListener('click', () => {
  authMode = authMode === 'login' ? 'register' : 'login';
  renderAuthView();
});
renderAuthView();
// 第一次打開（主頁發現沒有登入資料，帶 first=1 過來）：說明登入有什麼好處，沒有上一頁可以回
if (params.get('first') === '1') $('lgBackBtn').hidden = true;

let routing = false;
/* ---------- 登入成功後的分流 ---------- */
async function routeAfterAuth(user) {
  if (!user || routing) return;
  routing = true;
  currentUser = user;
  busy(1, '登入成功', '正在讀取你的紀錄和獅仔');
  try {
    if (user.email === ADMIN_EMAIL) {
      location.replace('admin.html');
      return;
    }
    let existing = null;
    try { existing = await getUserDoc(user.uid); } catch (e) { console.warn('getUserDoc:', e); }

    // 若選擇「商家註冊」或既有帳號已是商家
    if (pickedRole === 'merchant' || existing?.role === 'merchant') {
      let app = null;
      try { app = await getMerchantApplication(user.uid); } catch (e) {}
      if (app) {
        renderMerchantStatus(app);
        showView('viewMerchantStatus');
        routing = false; busy(null);
        return;
      }
      // 還沒填過商家申請表 → 帶入基本資料顯示商家表單
      if (user.displayName && !$('mOwner').value) $('mOwner').value = user.displayName;
      showView('viewMerchantForm');
      routing = false; busy(null);
      return;
    }

    // 玩家：先寫入 Cookie 與同步雲端文件後直接進遊戲
    try {
      await ensureUserDoc(user, 'player');
    } catch (err) {
      if (err?.code === 'mitu/disabled') throw err;
      console.warn('ensureUserDoc fallback:', err);
      // 即使 Firestore 暫時寫入失敗，也確保使用者能進入遊戲不卡死
    }
    try { sessionStorage.removeItem('mitu-guest'); } catch (e) {}
    busy(2, '登入成功', '正在打開地圖');
    try { sessionStorage.setItem('mitu-entering', '1'); } catch (e) {} // 主頁接著顯示同一個畫面，直到地圖出來（src/index.html）
    setTimeout(() => { location.replace(NEXT_URL); }, 350);
  } catch (err) {
    routing = false; busy(null);
    showErr('authErr', authErrorText(err));
  }
}

/* ---------- Google 登入 ---------- */
$('btnGoogle').addEventListener('click', async () => {
  const btn = $('btnGoogle');
  btn.disabled = true;
  showErr('authErr', '');
  busy(0, '在 Google 選你的帳號', '選好之後會自動回到這裡', true);
  const back = () => busy(0, '正在驗證登入', '不用再按。如果 Google 的視窗還開著，先在那裡選好帳號', true); // 視窗關掉、回到這一頁
  addEventListener('focus', back);
  let left = false;
  try {
    if (pickedRole) sessionStorage.setItem('mitu-login-role', pickedRole);
    const user = await loginWithGoogle(pickedRole || 'player');
    removeEventListener('focus', back);
    left = !user; // 手機：整頁換到 Google，等一下帶著憑證回來
    if (user) await routeAfterAuth(user);
  } catch (err) {
    busy(null);
    showErr('authErr', authErrorText(err));
  } finally {
    removeEventListener('focus', back);
    btn.disabled = left;
  }
});

/* ---------- Email 註冊 / 登入 ---------- */
$('authForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  showErr('authErr', '');
  const email = $('inEmail').value.trim();
  const pass = $('inPass').value;
  const name = $('inName').value.trim();
  if (!email || !pass) { showErr('authErr', '請填寫 Email 與密碼'); return; }
  if (pass.length < 6) { showErr('authErr', '密碼至少需要 6 個字元'); return; }

  const btn = $('btnAuthSubmit');
  btn.disabled = true;
  busy(0, ...VERIFY);
  try {
    let user;
    if (authMode === 'register') {
      if (email.toLowerCase() === ADMIN_EMAIL) throw new Error('這個 Email 不能註冊');
      user = await registerWithEmail(email, pass, name || (pickedRole === 'merchant' ? '合作商家' : '偵探'));
    } else {
      user = await loginWithEmail(email, pass);
    }
    await routeAfterAuth(user);
  } catch (err) {
    busy(null);
    showErr('authErr', authErrorText(err));
  } finally {
    btn.disabled = false;
  }
});

/* ---------- 圖片壓縮上傳（商家佐證證明） ---------- */
function compressImage(file, maxSide = 720, quality = 0.65) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.naturalWidth * k));
      cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('圖片讀取失敗')); };
    img.src = url;
  });
}

function renderPreviews() {
  $('mPreviews').innerHTML = proofImages.map((src, i) => `
    <div class="lg-prev-item">
      <img src="${esc(safeImg(src))}" alt="證明照片 ${i + 1}" />
      <button type="button" class="lg-prev-del" data-del-img="${i}" aria-label="移除照片">×</button>
    </div>`).join('');
}

$('mProofFile').addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []);
  e.target.value = '';
  if (!files.length) return;
  for (const f of files) {
    if (proofImages.length >= 2) { toast('最多上傳 2 張佐證照片'); break; }
    try {
      const dataUrl = await compressImage(f);
      proofImages.push(dataUrl);
    } catch (err) {
      toast('有一張照片無法讀取，請換一張試試');
    }
  }
  renderPreviews();
});

$('mPreviews').addEventListener('click', (e) => {
  const b = e.target.closest('[data-del-img]');
  if (!b) return;
  proofImages.splice(Number(b.dataset.delImg), 1);
  renderPreviews();
});

$('mOfferCoupon').addEventListener('change', (e) => {
  $('mCouponWrap').hidden = !e.target.checked;
});

/* ---------- 送出商家審查表單 ---------- */
$('merchantForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  showErr('merchantErr', '');
  const user = auth.currentUser || currentUser;
  if (!user) { showErr('merchantErr', '請先登入帳號'); showView('viewAuth'); return; }

  const ownerName = $('mOwner').value.trim();
  const phone = $('mPhone').value.trim();
  const shopName = $('mShopName').value.trim();
  const address = $('mAddress').value.trim();
  if (!ownerName || !phone || !shopName || !address) {
    showErr('merchantErr', '請填寫所有標註 * 的必填欄位');
    return;
  }
  if (!proofImages.length) {
    showErr('merchantErr', '請至少上傳 1 張商店所有權佐證照片（營業登記、招牌合照或租約等）');
    return;
  }

  const greenFriendly = Array.from(document.querySelectorAll('input[name="mGreen"]:checked')).map((el) => el.value);
  const btn = $('btnMerchantSubmit');
  btn.disabled = true;
  btn.textContent = '送出申請中…';
  try {
    const app = await submitMerchantApplication(user, {
      ownerName,
      phone,
      shopName,
      shopCategory: $('mCategory').value,
      city: $('mCity').value,
      address,
      hours: $('mHours').value.trim(),
      closedDay: $('mClosed').value.trim(),
      story: $('mStory').value.trim(),
      proofType: $('mProofType').value,
      taxId: $('mTaxId').value.trim(),
      proofImages,
      offerCoupon: $('mOfferCoupon').checked,
      couponDesc: $('mCouponDesc').value.trim(),
      greenFriendly,
      mapOrSocialUrl: $('mUrl').value.trim(),
    });
    toast('已送出商家申請，請等待管理員審查');
    renderMerchantStatus(app);
    showView('viewMerchantStatus');
  } catch (err) {
    showErr('merchantErr', authErrorText(err));
  } finally {
    btn.disabled = false;
    btn.textContent = '送出商家審查申請';
  }
});

/* ---------- 商家審核狀態頁 ---------- */
let latestApp = null;
function renderMerchantStatus(app) {
  latestApp = app;
  const st = app.status || 'pending';
  const badge = $('stBadge');
  badge.className = 'lg-status-pill' + (st === 'approved' ? ' is-approved' : st === 'rejected' ? ' is-rejected' : '');
  badge.textContent = st === 'approved' ? '審查通過' : st === 'rejected' ? '需要補件／退回' : '審查中';

  $('stTitle').textContent = st === 'approved'
    ? `歡迎加入，${app.shopName}！`
    : st === 'rejected'
      ? '商家申請尚未通過'
      : '商家資格審查中';
  $('stDesc').textContent = st === 'approved'
    ? '管理員已核准你的合作商家資格，現在可以到商家後台填店家介紹和優惠。'
    : st === 'rejected'
      ? '請依下方管理員備註補充證明或修改資料後重新送審。'
      : '我們已收到你的商店資料與佐證照片，管理員將於後台檢視後核准。';

  const dt = app.submittedAt ? new Date(app.submittedAt).toLocaleString('zh-TW') : '';
  $('stSummary').innerHTML = `
    <div><b>商店名稱：</b>${esc(app.shopName)}（${esc(app.shopCategory)}）</div>
    <div><b>負責人：</b>${esc(app.ownerName)}・${esc(app.phone)}</div>
    <div><b>地址：</b>${esc(app.city)}${esc(app.address)}</div>
    <div><b>佐證類型：</b>${esc(PROOF_LABEL[app.proofType] || app.proofType)}（已附 ${app.proofImages?.length || 0} 張照片）</div>
    ${app.offerCoupon && app.couponDesc ? `<div><b>合作優惠：</b>${esc(app.couponDesc)}</div>` : ''}
    ${dt ? `<div><b>送審時間：</b>${esc(dt)}</div>` : ''}`;

  if (app.reviewNote) {
    $('stNoteBox').hidden = false;
    $('stNote').textContent = app.reviewNote;
  } else {
    $('stNoteBox').hidden = true;
  }

  $('btnResubmit').hidden = st !== 'rejected';
  $('btnEnterAsMerchant').hidden = $('btnMerchantDesk').hidden = st !== 'approved';
}

$('btnRefreshStatus').addEventListener('click', async () => {
  const user = auth.currentUser || currentUser;
  if (!user) return;
  toast('正在檢查最新審查狀態…');
  try {
    const app = await getMerchantApplication(user.uid);
    if (app) {
      renderMerchantStatus(app);
      toast(app.status === 'approved' ? '恭喜！審查已通過' : app.status === 'rejected' ? '申請已退回，請查看備註' : '目前仍在審查中');
    }
  } catch (e) {
    toast('無法連線檢查狀態');
  }
});

$('btnResubmit').addEventListener('click', () => {
  if (!latestApp) return;
  $('mOwner').value = latestApp.ownerName || '';
  $('mPhone').value = latestApp.phone || '';
  $('mShopName').value = latestApp.shopName || '';
  $('mCategory').value = latestApp.shopCategory || '其他';
  $('mCity').value = latestApp.city || '台南市';
  $('mAddress').value = latestApp.address || '';
  $('mHours').value = latestApp.hours || '';
  $('mClosed').value = latestApp.closedDay || '';
  $('mStory').value = latestApp.story || '';
  $('mProofType').value = latestApp.proofType || 'biz_reg';
  $('mTaxId').value = latestApp.taxId || '';
  $('mOfferCoupon').checked = !!latestApp.offerCoupon;
  $('mCouponWrap').hidden = !latestApp.offerCoupon;
  $('mCouponDesc').value = latestApp.couponDesc || '';
  $('mUrl').value = latestApp.mapOrSocialUrl || '';
  proofImages = Array.isArray(latestApp.proofImages) ? latestApp.proofImages.slice(0, 2) : [];
  renderPreviews();
  showView('viewMerchantForm');
});

$('btnStatusLogout').addEventListener('click', async () => {
  await logoutAccount();
  toast('已登出帳號');
  enterAuth(pickedRole, 'login');
});

/* ---------- 初始化：處理 Redirect 登入與既有登入狀態 ---------- */
(async function init() {
  const savedRole = sessionStorage.getItem('mitu-login-role');
  if (savedRole) {
    pickedRole = savedRole;
    sessionStorage.removeItem('mitu-login-role');
  }
  const hadRedirect = sessionStorage.getItem('mitu-redirect-pending') === '1';
  if (hadRedirect) sessionStorage.removeItem('mitu-redirect-pending');

  if (!$('lgWait').hidden) busy(0, ...VERIFY);
  // 1. 優先處理從 Firebase Hosting 同源橋接頁帶回的 Google 登入憑證
  try {
    const bridgeUser = await consumeBridgeGoogleLogin();
    if (bridgeUser) {
      await routeAfterAuth(bridgeUser);
      return;
    }
  } catch (err) {
    enterAuth(pickedRole || 'player', 'login');
    showErr('authErr', authErrorText(err));
  }
  if (!routing) busy(null);

  // 2. 相容一般 Firebase Redirect 登入
  const redirectUser = await consumeRedirectLogin();
  if (redirectUser) {
    await routeAfterAuth(redirectUser);
    return;
  }
  if (pickedRole) {
    renderAuthView();
    showView('viewAuth');
  }
  watchAuth(async (user) => {
    currentUser = user;
    if (!user) {
      if (hadRedirect) {
        enterAuth(pickedRole || 'player', 'login');
        showErr('authErr', '手機瀏覽器封鎖了 Google 跨站跳轉登入，請改用下方「Email 註冊／登入」，或在 Safari 允許彈出視窗後再試。');
      }
      return;
    }
    if (user.email === ADMIN_EMAIL) return;
    // 只要 Firebase Auth 已有登入狀態（包含從彈窗／重導回來，或先前已登入但 Cookie 被清），自動補寫 Cookie 並分流進遊戲／商家狀態頁
    await routeAfterAuth(user);
  });
})();
