/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  商家後台（merchant.html）：店家介紹、優惠券、打卡人數
  - 只有審核通過的商家能存（firestore.rules 會再檢查一次）
  - 優惠碼只在產生的當下看得到，存進雲端的是雜湊；忘記了就換一組新的
  - 商家只看得到人數，看不到是哪一位玩家
*/
import { safeImg, fixUrl, shrinkImage, newCode, newSalt, localDay } from './safe.js';
import { columns, tiles } from './charts.js';

if (window.top !== window.self) { document.body.textContent = ''; throw new Error('後台不能放在別的網頁裡'); }
const DEMO = new URLSearchParams(location.search).get('demo') === '1';
const api = await import(DEMO ? './backend-demo.js' : './firebase-app.js');
const $ = (id) => document.getElementById(id);
let toastTimer;
function toast(m) { const t = $('adToast'); t.textContent = m; t.classList.add('is-show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('is-show'), 2800); }
function gate(title, text, go, href) { $('shHint').textContent = ''; $('shGateT').textContent = title; $('shGateP').textContent = text; $('shGateGo').textContent = go; $('shGateGo').href = href; $('shGate').hidden = false; }

let user = null, shop = null, photo = '', salt = '', code = '';
function showCode() {
  $('shCode').hidden = !code; $('shCode').textContent = code;
  $('shCodeText').textContent = code ? '請現在抄下來給店員。存好之後就看不到了，忘記就再產生一組。' : salt ? '優惠碼已設定。為了安全，這裡不會再顯示。' : '還沒有優惠碼。';
}
function fill(s) {
  const v = (id, x) => { $(id).value = x ?? ''; };
  v('shName', s.name); v('shCat', s.category); v('shHours', s.hours); v('shClosed', s.closed); v('shAddr', s.address); v('shIntro', s.intro); v('shLink', s.link);
  v('shLoc', Number.isFinite(s.lat) ? `${s.lat}, ${s.lng}` : '');
  photo = safeImg(s.photo); $('shPhoto').hidden = !photo; if (photo) { $('shPhoto').src = photo; $('shPhotoName').textContent = '換一張照片'; }
  const c = s.coupon;
  $('shHasC').checked = !!c; $('shCoupon').hidden = !c; v('shCT', c?.title); v('shCD', c?.desc); v('shCU', c?.until); salt = c?.salt || ''; code = '';
  $('shActive').checked = s.active !== false;
  showCode();
}
async function numbers() {
  try {
    const d = await api.shopDays(user.uid, 14), sum = (l, k) => l.reduce((a, x) => a + x[k], 0);
    tiles($('shTiles'), [{ name: '今天打卡', v: d.at(-1).visits, sub: '位玩家' }, { name: '近 7 天打卡', v: sum(d.slice(-7), 'visits'), sub: '人次' }, { name: '近 14 天兌換', v: sum(d, 'coupons'), sub: '張優惠券' }]);
    columns($('shChart'), { title: '每天有幾個人來打卡', unit: '人', more: '兌換優惠', rows: d.map((x) => ({ day: x.day, v: x.visits, more: x.coupons })), empty: '還沒有人打卡。把店家介紹存好，玩家就能在地圖上找到你。' });
  } catch (e) { console.warn(e); $('shTiles').innerHTML = ''; $('shChart').innerHTML = '<p class="ad-empty">人數讀不到，請稍後再試。</p>'; }
}

$('shFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { photo = await shrinkImage(f, 900, 440000); $('shPhoto').src = photo; $('shPhoto').hidden = false; $('shPhotoName').textContent = '換一張照片'; } catch (x) { toast(x.message); }
});
$('shHere').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('這台裝置不支援定位'); return; }
  toast('定位中…');
  navigator.geolocation.getCurrentPosition((p) => { $('shLoc').value = `${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`; toast(`位置填好了，誤差約 ${Math.round(p.coords.accuracy)} 公尺`); },
    () => toast('拿不到位置，請允許定位，或自己貼上座標'), { enableHighAccuracy: true, timeout: 12000 });
});
$('shHasC').addEventListener('change', () => { $('shCoupon').hidden = !$('shHasC').checked; });
$('shCodeNew').addEventListener('click', () => { code = newCode(); salt = newSalt(); showCode(); });
$('shForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = (id) => $(id).value.trim(), [lat, lng] = v('shLoc').split(/[,，\s]+/).map(Number), has = $('shHasC').checked, link = fixUrl(v('shLink'));
  const miss = !v('shName') ? '請填店名' : !v('shIntro') ? '請寫幾句店家故事' : !(lat > 21.5 && lat < 26.6 && lng > 118 && lng < 122.3) ? '地圖位置不對，請在店裡按「用現在的位置」' : v('shLink') && !link ? '網址不對'
    : has && !v('shCT') ? '請填優惠名稱' : has && (!v('shCU') || v('shCU') < localDay()) ? '請選優惠的有效日期' : has && !salt ? '請先產生優惠碼' : '';
  if (miss) { toast(miss); return; }
  const next = { name: v('shName'), category: v('shCat'), address: v('shAddr'), hours: v('shHours'), closed: v('shClosed'), intro: v('shIntro'), link, photo, lat, lng, active: $('shActive').checked, hidden: !!shop?.hidden,
    coupon: has ? { title: v('shCT'), desc: v('shCD'), until: v('shCU'), untilMs: new Date(`${v('shCU')}T23:59:59+08:00`).getTime(), salt } : null };
  const btn = $('shSave');
  btn.disabled = true; btn.textContent = '儲存中…';
  try {
    await api.saveShop(user.uid, next, has ? code : '');
    shop = next;
    toast(code && has ? `存好了，優惠碼是 ${code}，記得抄下來` : '存好了');
    if (code) { $('shCodeText').textContent = '存好了。離開這頁之後就看不到這組優惠碼，請現在抄下來。'; code = ''; }
  } catch (x) { console.warn(x); toast(`沒有存成功：${api.authErrorText(x)}`); }
  btn.disabled = false; btn.textContent = '儲存';
});
$('shLogout').addEventListener('click', async () => { await api.logoutAccount(); location.replace('login.html'); });

(async () => {
  try {
    user = await api.readyUser();
    if (!user) { gate('請先登入商家帳號', '用你申請合作商家時的帳號登入。', '前往登入', 'login.html?role=merchant&next=merchant.html'); return; }
    $('shLogout').hidden = false;
    const u = await api.getUserDoc(user.uid);
    if (u?.disabled) { gate('這個帳號已停用', '有疑問請聯絡謎途團隊。', '回登入頁', 'login.html'); return; }
    if (u?.merchantStatus !== 'approved') { gate('還不能使用商家後台', '管理員審核通過之後，就能在這裡填店家介紹和優惠。', '查看審核狀態', 'login.html?role=merchant'); return; }
    shop = await api.getShop(user.uid);
    // 第一次進來：把申請時填過的資料帶進來
    const a = shop ? null : await api.getMerchantApplication(user.uid);
    fill(shop || { name: a?.shopName, category: a?.shopCategory, address: `${a?.city || ''}${a?.address || ''}`, hours: a?.hours, closed: a?.closedDay, intro: a?.story, link: a?.mapOrSocialUrl });
    $('shHint').textContent = DEMO ? '示範資料，不是真的店家' : shop?.hidden ? '你的店已被管理員下架，請聯絡謎途團隊' : shop ? '已上架' : '填好介紹，按儲存就會上架';
    $('shApp').hidden = false;
    await numbers();
  } catch (e) { console.warn(e); gate('暫時連不上', '請確認網路後再試一次。', '重新整理', 'merchant.html'); }
})();
