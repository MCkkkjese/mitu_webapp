/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  商家後台（merchant.html）：總覽（AI 對話框、人數、AI 分析）、AI 店家故事、AI 獅仔配件、店家資料、優惠券
  - 只有審核通過的商家能存（firestore.rules 會再檢查一次）
  - 優惠碼只在產生的當下看得到，存進雲端的是雜湊；忘記了就換一組新的
  - 商家只看得到人數，看不到是哪一位玩家
*/
import { safeImg, fixUrl, shrinkImage, newCode, newSalt, localDay } from './safe.js';
import { columns, tiles } from './charts.js';
import { esc } from './safe.js';
import { QUESTS, distM, fmtM } from './quests.js';
import { initMerchantAi, initGear } from './merchant-ai.js';
import { mountAi, insightCard } from './ai-chat.js';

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
  showCode(); see();
}
/* ---------- 頁籤 ---------- */
function switchTab(name) {
  document.querySelectorAll('[data-ad-tab]').forEach((b) => { const on = b.dataset.adTab === name; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on); });
  document.querySelectorAll('#shApp .ad-panel').forEach((p) => { p.hidden = p.id !== `tab-${name}`; });
  $('shForm').hidden = $('shBar').hidden = !['info', 'coupon'].includes(name); // 店家資料、優惠券是同一張表單，一起儲存
  document.querySelector(`.ad-tabs [data-ad-tab="${name}"]`).scrollIntoView({ inline: 'center', block: 'nearest' });
  scrollTo({ top: 0 });
}
$('shApp').addEventListener('click', (e) => { const b = e.target.closest('[data-ad-tab]'); if (b) switchTab(b.dataset.adTab); });
switchTab('home');

/* ---------- AI 分析（示範版）：固定規則，每句都附依據的數字 ---------- */
let daysSeen = null;
function insights() {
  if (!daysSeen) return [];
  const d = daysSeen, sum = (l, k) => l.reduce((a, x) => a + x[k], 0), a = sum(d.slice(0, 7), 'visits'), b = sum(d.slice(-7), 'visits'), all = a + b, used = sum(d, 'coupons'), out = [];
  if (a) { const p = Math.round(((b - a) / a) * 100); out.push({ text: Math.abs(p) < 5 ? '來打卡的人和上週差不多' : `這 7 天來打卡的人${p > 0 ? '增加' : '減少'}了 ${Math.abs(p)}%`, why: `前 7 天 ${a} 人次，最近 7 天 ${b} 人次` }); }
  if (all) {
    const wk = [0, 0, 0, 0, 0, 0, 0]; for (const x of d) wk[new Date(`${x.day}T12:00`).getDay()] += x.visits;
    const top = wk.indexOf(Math.max(...wk)); out.push({ text: `星期${'日一二三四五六'[top]}最多人來，可以把限定題目或優惠放在這天`, why: `近兩週的星期${'日一二三四五六'[top]}共 ${wk[top]} 人次，全部 ${all} 人次` });
  }
  if (!$('shHasC').checked) out.push({ text: '還沒有優惠券，有優惠的店會優先收到支線邀請', why: '優惠券沒有打開', label: '做優惠券', go: () => switchTab('coupon') });
  else if (all) out.push({ text: `每 100 位打卡的玩家，大約 ${Math.round((used / all) * 100)} 位會換優惠券`, why: `近 14 天 ${all} 人次打卡，兌換 ${used} 張`, label: '看優惠券', go: () => switchTab('coupon') });
  const n = $('shIntro').value.trim().length;
  if (n < 60) out.push({ text: '店家故事有點短，可以多說一點開店的由來', why: `現在 ${n} 個字`, label: '生成故事', go: () => switchTab('story') });
  return out;
}

async function numbers() {
  try {
    const d = await api.shopDays(user.uid, 14), sum = (l, k) => l.reduce((a, x) => a + x[k], 0);
    daysSeen = d; insightCard($('shInsight'), insights(), '還沒有人打卡，有紀錄之後就會有分析。');
    tiles($('shTiles'), [{ name: '今天打卡', v: d.at(-1).visits, sub: '位玩家' }, { name: '近 7 天打卡', v: sum(d.slice(-7), 'visits'), sub: '人次' }, { name: '近 14 天兌換', v: sum(d, 'coupons'), sub: '張優惠券' }]);
    columns($('shChart'), { title: '每天有幾個人來打卡', unit: '人', more: '兌換優惠', rows: d.map((x) => ({ day: x.day, v: x.visits, more: x.coupons })), empty: '還沒有人打卡。把店家介紹存好，玩家就能在地圖上找到你。' });
  } catch (e) { console.warn(e); $('shTiles').innerHTML = ''; $('shChart').innerHTML = '<p class="ad-empty">人數讀不到，請稍後再試。</p>'; }
}

/* ---------- 玩家會看到什麼、會從哪裡走過來 ---------- */
const shopAt = () => { const [lat, lng] = $('shLoc').value.trim().split(/[,，\s]+/).map(Number); return lat > 21.5 && lat < 26.6 && lng > 118 && lng < 122.3 ? [lng, lat] : null; };
function offLine(at, line) { // 離路線最近幾公尺
  const kx = 111320 * Math.cos((at[1] * Math.PI) / 180), xy = ([a, b]) => [(a - at[0]) * kx, (b - at[1]) * 111320];
  let best = Infinity;
  for (let i = 1; i < line.length; i++) { const [ax, ay] = xy(line[i - 1]), [bx, by] = xy(line[i]), dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy)); }
  return best;
}
function see() {
  const v = (id) => $(id).value.trim(), at = shopAt(), near = at ? QUESTS.filter((q) => q.ready && distM(at, q.stops[0].at) < 9000).map((q) => ({ q, d: offLine(at, q.stops.map((s) => s.at)) })).sort((a, b) => a.d - b.d) : [], on = near.filter((x) => x.d < 160);
  $('shSee').innerHTML = `<h3>玩家會看到的樣子</h3><div class="sh-see">${photo ? `<img src="${esc(photo)}" alt="" />` : '<span class="sh-nopic">還沒有照片</span>'}
    <div><b>${esc(v('shName') || '你的店名')}</b><small>${esc([v('shCat') || '在地小店', v('shHours')].filter(Boolean).join('・'))}</small><p>${esc(v('shIntro').slice(0, 90) || '店家故事會出現在這裡')}${v('shIntro').length > 90 ? '…' : ''}</p>${$('shHasC').checked && v('shCT') ? `<em>優惠：${esc(v('shCT'))}</em>` : ''}</div></div>
    <p class="ad-muted">${!at ? '填好地圖位置，就能看到你的店在哪些任務路線旁邊。' : on.length ? `你的店在這些任務路線旁邊，玩家走過時可能會收到支線邀請：${on.map((x) => `「${esc(x.q.name)}」`).join('')}。${$('shHasC').checked ? '' : '有優惠券的店會優先出現。'}` : near[0] ? `目前沒有任務路線經過你的店。最近的是「${esc(near[0].q.name)}」，離你約 ${fmtM(near[0].d)}。玩家還是可以在地圖上找到你。` : '這附近還沒有任務路線。玩家還是可以在地圖上找到你。'}</p>`;
}
let seeTimer = 0;
$('shForm').addEventListener('input', () => { clearTimeout(seeTimer); seeTimer = setTimeout(see, 250); });
const writer = initMerchantAi({ toast, info: () => ({ name: $('shName').value.trim(), category: $('shCat').value.trim() }),
  useStory: (t) => { $('shIntro').value = t; see(); switchTab('info'); }, usePhoto: (p) => { photo = safeImg(p); $('shPhoto').src = photo; $('shPhoto').hidden = false; $('shPhotoName').textContent = '換一張照片'; see(); } });
const gear = initGear({ toast, shop: () => ({ name: $('shName').value, category: $('shCat').value }) });

/* ---------- 總覽的 AI 對話框（示範版：關鍵字比對；之後把 think 換成呼叫伺服器） ---------- */
let waitFor = ''; // 上一句問了什麼：story 店的由來、gear 招牌
const CMD = /幫我|請|寫|做|生成|設計|產生|故事|介紹|口氣|風格|配件|獅仔/;
const facts = (t) => t.split(/[，。,；;\n]/).map((x) => x.trim()).filter((x) => x && !CMD.test(x)).join('，'); // 去掉指令，只留店家說的事
const pic = (src, title, sub) => { const el = document.createElement('div'); el.className = 'ai-res is-pic'; el.innerHTML = `<img src="${esc(src)}" alt="" /><div><b>${esc(title)}</b><small>${esc(sub)}</small></div>`; return el; };
const say = (text, more = {}) => ({ steps: ['讀懂你說的話'], run: async () => ({ text, ...more }) });
function think(text) {
  const last = waitFor; waitFor = '';
  const isGear = /配件|獅仔|戴|背包|道具/.test(text), isStory = /故事|介紹|文案/.test(text), isDeal = /優惠|折扣|折價|買一送一|\d\s*折|折\s*\d+/.test(text), isData = /分析|人潮|打卡|客人|最近|哪天|哪一天|星期|數據|生意|重點/.test(text);
  if (isGear || (last === 'gear' && !isStory && !isDeal && !isData)) {
    const what = text.replace(/幫我|請|做|生成|設計|產生|一個|獅仔|的?配件|戴的?/g, '').trim();
    if (!what && !$('shCat').value.trim()) { waitFor = 'gear'; return say('你的招牌商品是什麼？也可以說想要的顏色。', { chips: ['紅色的小茶壺', '小湯碗'] }); }
    return { steps: ['讀懂你說的話', '挑出像招牌的東西', '換上顏色', '幫獅仔戴上'], run: async () => {
      const r = await gear.make(what || $('shCat').value);
      return r ? { text: `${r.sure || !what ? `做了一個「${r.name}」` : `道具庫裡沒有完全一樣的，先用「${r.name}」代替`}，有三種戴法可以選。`, node: pic(r.imgs[0], r.name, '這是草稿，玩家還拿不到'), actions: [{ label: '看立體的', go: () => switchTab('gear') }] } : { text: '這台裝置畫不出立體模型，換一台試試。' };
    } };
  }
  if (isStory || (last === 'story' && !isDeal && !isData)) {
    const from = last === 'story' && !isStory ? text : facts(text);
    if (from.length < 6) { waitFor = 'story'; return say('這間店是怎麼開始的？說一兩句就好，我只會用你說的內容。'); }
    if (!$('shName').value.trim()) return say('先填好店名，我才能寫。', { actions: [{ label: '去填店名', go: () => switchTab('info') }] });
    return { steps: ['讀懂你說的話', '寫成故事', '畫三張示意圖'], run: async () => {
      const r = await writer.make({ from, tone: writer.tone(text) });
      return r ? { text: r.story, node: r.pic ? pic(r.pic, '店面示意圖', '還有兩種風格可以選') : null, actions: [{ label: '修改、放進店家資料', go: () => switchTab('story') }] } : { text: '剛剛沒有寫成功，再試一次。' };
    } };
  }
  if (isDeal) {
    const m = text.match(/折\s*(\d+)\s*(?:元|塊)?/), p = text.match(/(\d{1,2})\s*折/), t = /買一送一/.test(text) ? '買一送一' : m ? `折 ${m[1]} 元` : p ? `打 ${p[1]} 折` : '';
    if (!t) return say('想給什麼優惠？說清楚一點，例如「折 10 元」或「買一送一」。', { chips: ['優惠券折 10 元', '優惠券買一送一'] });
    return { steps: ['讀懂你說的話', '填好優惠券'], run: async () => {
      const until = localDay(new Date(Date.now() + 30 * 864e5));
      return { text: `優惠券草稿：「${t}」，到 ${until} 為止。${$('shHasC').checked ? '按下面的按鈕會換掉表單上現在的優惠名稱和日期。' : ''}按儲存之後才會給玩家看到。`, actions: [{ label: '填進優惠券', go: () => { $('shHasC').checked = true; $('shCoupon').hidden = false; $('shCT').value = t; $('shCU').value = until; see(); switchTab('coupon'); toast('填好了，確認之後記得按儲存'); } }] };
    } };
  }
  if (isData) return { steps: ['讀懂你說的話', '讀打卡人數', '整理重點'], run: async () => { const l = insights(); return { text: l.length ? `看了近 14 天的紀錄：\n${l.map((x) => `・${x.text}。（${x.why}）`).join('\n')}` : '還沒有打卡紀錄，有人來過之後再問我。' }; } };
  return say('這句我還聽不懂。現在會做四件事：寫店家故事、做獅仔配件、填優惠券、分析打卡人數。', { chips: ['幫我做獅仔配件', '整理最近的打卡重點'] });
}
const ai = mountAi($('shChat'), { title: '想讓更多人認識你的店？跟 AI 說', hint: '例如 1978 年阿公在廟口賣冬瓜茶，幫我寫成懷舊的故事', think,
  chips: ['幫我寫店家故事', '做一個綠色的茶壺配件', '整理最近的打卡重點'], note: '示範版用關鍵字聽懂指令，還沒接上語言模型。所有內容都要你確認、儲存後才會給玩家看。' });
$('btnAskAi').addEventListener('click', () => { switchTab('home'); ai.focus(); });

$('shFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { photo = await shrinkImage(f, 900, 440000); $('shPhoto').src = photo; $('shPhoto').hidden = false; $('shPhotoName').textContent = '換一張照片'; see(); } catch (x) { toast(x.message); }
});
$('shHere').addEventListener('click', () => {
  if (!navigator.geolocation) { toast('這台裝置不支援定位'); return; }
  toast('定位中…');
  navigator.geolocation.getCurrentPosition((p) => { $('shLoc').value = `${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`; see(); toast(`位置填好了，誤差約 ${Math.round(p.coords.accuracy)} 公尺`); },
    () => toast('拿不到位置，請允許定位，或自己貼上座標'), { enableHighAccuracy: true, timeout: 12000 });
});
$('shHasC').addEventListener('change', () => { $('shCoupon').hidden = !$('shHasC').checked; });
$('shCodeNew').addEventListener('click', () => { code = newCode(); salt = newSalt(); showCode(); });
$('shForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = (id) => $(id).value.trim(), [lat, lng] = v('shLoc').split(/[,，\s]+/).map(Number), has = $('shHasC').checked, link = fixUrl(v('shLink'));
  const miss = !v('shName') ? '請填店名' : !v('shIntro') ? '請寫幾句店家故事' : !(lat > 21.5 && lat < 26.6 && lng > 118 && lng < 122.3) ? '地圖位置不對，請在店裡按「用現在的位置」' : v('shLink') && !link ? '網址不對'
    : has && !v('shCT') ? '請填優惠名稱' : has && (!v('shCU') || v('shCU') < localDay()) ? '請選優惠的有效日期' : has && !salt ? '請先產生優惠碼' : '';
  if (miss) { switchTab(/優惠/.test(miss) ? 'coupon' : 'info'); toast(miss); return; }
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
    $('shApp').hidden = $('btnAskAi').hidden = false;
    await numbers();
  } catch (e) { console.warn(e); gate('暫時連不上', '請確認網路後再試一次。', '重新整理', 'merchant.html'); }
})();
