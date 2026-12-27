/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  資安共用工具（後台、商家頁、遊戲共用；沒有相依，可以在 node 測試）
  - 別人填的資料放進網頁前：文字用 esc()，連結用 safeUrl()，圖片用 safeImg()，不然可以夾帶程式
  - 優惠碼雜湊（單向，算不回原本的碼），兩端都驗：
      手機：proof = SHA-256(店家代號:鹽:優惠碼)          ← 原本的優惠碼不會離開手機
      雲端：SHA-256(proof) 要等於 shop_secrets 裡的 check  ← firestore.rules 再算一次，check 誰都讀不到
    鹽每張優惠券都不同，所以同一組碼換一張券，算出來也不一樣
*/
export const esc = (s) => String(s ?? '').replace(/[&<>"'`]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));

// 只放行 http(s)；javascript:、data: 這類會執行程式的網址一律變空字串
export function safeUrl(raw) {
  try { const u = new URL(String(raw || '').trim()); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : ''; } catch (e) { return ''; }
}
// 使用者只打 fb.com/xxx 時幫忙補 https://
export const fixUrl = (raw) => { const s = String(raw || '').trim(); return !s ? '' : safeUrl(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`); };
const DATA_IMG = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
export const safeImg = (src) => (DATA_IMG.test(String(src || '')) ? src : /^img\/[\w./-]+$/.test(src || '') ? src : safeUrl(src));

export async function sha256(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export const newSalt = () => [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join('');
// 自動產生的優惠碼：拿掉容易看錯的 0 O 1 I L
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newCode(n = 6) {
  let out = '';
  while (out.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 248 && out.length < n) out += CODE_ABC[b % 31]; // 248 = 31×8，每個字機會一樣
  return out;
}
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const codeProof = (shop, salt, code) => sha256(`${shop}:${salt}:${cleanCode(code)}`);
export const codeCheck = async (shop, salt, code) => sha256(await codeProof(shop, salt, code));

// 當地日期（toISOString 是英國時間，早上 8 點前會變成前一天）
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const lastDays = (n, now = new Date()) => Array.from({ length: n }, (_, i) => localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (n - 1 - i))));

// 密碼夠不夠強；回傳空字串代表可以
export function weakPassword(p) {
  if (p.length < 12) return '至少要 12 個字';
  if (/password|admin|mitu|12345|qwerty/i.test(p)) return '不要用 password、admin、mitu 這類好猜的字';
  if (new Set(p).size < 6) return '重複的字太多了';
  return '';
}

// 照片縮小後轉成文字存進資料庫（重新畫過一次，也順便去掉照片裡的 GPS 等隱藏資訊）
export async function shrinkImage(file, maxSide = 900, limit = 480000) {
  if (!/^image\//.test(file.type)) throw new Error('請選照片檔');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('這張照片讀不出來，換一張試試')); i.src = url; });
    for (let side = maxSide, q = 0.8; ; side *= 0.85, q = Math.max(0.55, q - 0.06)) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const out = cv.toDataURL('image/jpeg', q);
      if (out.length <= limit) return out;
    }
  } finally { URL.revokeObjectURL(url); }
}
