/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  後台示範資料（admin.html?demo=1、merchant.html?demo=1）：全部是編的，不連雲端，重新整理就還原
  函式名稱和 js/firebase-app.js 一樣，後台兩邊都能用
*/
import { localDay, lastDays } from './safe.js';
import { QUESTS } from './quests.js';

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const now = Date.now(), day = 864e5, clone = (x) => JSON.parse(JSON.stringify(x));
const box = (c, t) => { const cv = document.createElement('canvas'); cv.width = 480; cv.height = 320; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 480, 320); g.fillStyle = '#fff'; g.font = '700 40px sans-serif'; g.textAlign = 'center'; g.fillText(t, 240, 175); return cv.toDataURL('image/jpeg', 0.7); };

const users = ['示範玩家小安', '示範玩家阿哲', '示範玩家美玲', '示範玩家小宇', '示範玩家阿嬤'].map((n, i) => ({ id: `demo${i}`, uid: `demo${i}`, displayName: n, email: `demo${i}@example.com`, role: 'player', merchantStatus: 'none', level: 5 + i * 6, xp: 80 * i, game: { butts: i * 3, clues: i, buddyList: ['classic'], buddies: 1 }, updatedAt: now - i * day }));
users.forEach((u, i) => { // 減碳與獅仔那一頁要用的
  const g = u.game, city = ['tainan', 'taoyuan', 'taipei', 'tainan', 'hualien'][i];
  g.walkLog = {}; g.dayLog = {}; g.meters = 0; g.transitCo2 = 0; g.buttsTotal = 0; g.bottlesTotal = 0; g.loft = 1 + (i % 4);
  lastDays(14).forEach((d) => { const m = ri(600, 5200), mrt = rnd() < 0.4 ? ri(2000, 9000) : 0, bus = rnd() < 0.3 ? ri(1500, 6000) : 0, b = ri(0, 5), p = ri(0, 3); g.walkLog[d] = m; g.dayLog[d] = { m: { [city]: m }, mrt, bus, b: { [city]: b }, p: { [city]: p } }; g.meters += m; g.transitCo2 += mrt / 1000 * 0.04 + bus / 1000 * 0.0383; g.buttsTotal += b; g.bottlesTotal += p; });
});
const merchants = [{ id: 'demoShop2', shopName: '示範豆花店', shopCategory: '冰品', city: '台南市', address: '示範路 2 號', ownerName: '示範店長', phone: '0900-000-000', email: 'shop@example.com', proofType: 'signboard_selfie', proofImages: [box('#7A5437', '示範招牌')], story: '這是示範的店家故事。', status: 'pending', submittedAt: now - day }];
let shops = [{ id: 'demoShop', name: '示範冬瓜茶舖', category: '飲料', address: '台南市示範路 1 號', hours: '10:00～20:00', closed: '週一', intro: '這是示範店家：阿公傳下來的冬瓜茶，每天早上現熬。', link: '', photo: box('#3E6B4F', '示範店面'), lat: 22.9975, lng: 120.2025, active: true, hidden: false,
  coupon: { title: '冬瓜茶折 10 元', desc: '內用外帶都可以', until: localDay(new Date(now + 30 * day)), untilMs: now + 30 * day, salt: '0011223344556677' } }];
let content = [];
let consents = Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, uid: `demo${i % 5}xxxxxx`, quest: 'pitang', kids: ri(1, 2), teens: ri(0, 1), adults: ri(1, 3), version: '2026-12-28', at: now - i * 1.7 * day }));

let events = null;
async function makeEvents() {
  if (events) return events;
  const items = (await fetch('data/game/heritage.json').then((r) => r.json())).items, pick = ['赤嵌樓', '臺南孔子廟', '祀典武廟', '臺灣府城隍廟', '淡水紅毛城', '鹿港龍山寺', '基隆二沙灣砲臺', '艋舺龍山寺'].map((n) => items.find((x) => x.n.includes(n.replace('臺', ''))) || items[ri(0, items.length - 1)]);
  events = [];
  lastDays(30).forEach((d, i) => { const wk = [0, 6].includes(new Date(`${d}T12:00`).getDay()); for (let n = ri(6, 14) + (wk ? 14 : 0) + Math.round(i / 3); n > 0; n--) { events.push({ t: 'stamp', k: pick[Math.floor(rnd() * rnd() * pick.length)].id, day: d }); if (rnd() < 0.6) events.push({ t: 'quiz', k: pick[0].id, day: d }); } });
  const q = QUESTS[0], d14 = lastDays(6);
  [[42, 'start'], [38, 1], [33, 2], [19, 3], [17, 4], [16, 'finish']].forEach(([n, s]) => { for (let i = 0; i < n; i++) events.push({ t: typeof s === 'number' ? (rnd() < 0.08 ? 'report' : 'pass') : s, k: typeof s === 'number' ? `${q.id}-${s}` : q.id, day: d14[i % 6] }); });
  for (const [id, n] of [['chihkan-1', 31], ['chihkan-3', 24], ['taipei-1', 18], ['taoyuan-1', 12], ['hualien-1', 7]]) { // 其他任務：越後面的站人越少
    const x = QUESTS.find((y) => y.id === id); if (!x) continue;
    let left = n; for (let i = 0; i < n; i++) events.push({ t: 'start', k: id, day: d14[i % 6] });
    for (const s of x.stops) { left -= ri(0, 3 + (s.n === 2 ? 3 : 0)); for (let i = 0; i < left; i++) events.push({ t: rnd() < 0.1 ? 'report' : 'pass', k: `${id}-${s.n}`, day: d14[i % 6] }); for (let i = 0; i < ri(1, 6); i++) events.push({ t: 'hint', k: `${id}-${s.n}`, day: d14[i % 6] }); }
    for (let i = 0; i < left; i++) events.push({ t: 'finish', k: id, day: d14[i % 6] });
  }
  [[1, 4, 6], [2, 7, 12], [3, 26, 31], [4, 3, 5]].forEach(([s, r, h]) => { for (let i = 0; i < r; i++) events.push({ t: 'retake', k: `${q.id}-${s}`, day: d14[i % 6] }); for (let i = 0; i < h; i++) events.push({ t: 'hint', k: `${q.id}-${s}`, day: d14[i % 6] }); });
  return events;
}

export const EVENT_LIMIT = 3000;
export const readJSON = (k, fb = null) => fb, writeJSON = () => {}, applyCloudToLocal = () => {}, collectLocalSaveBundle = () => ({ level: 8, xp: 0, game: {} });
export const authErrorText = (e) => e?.message || '操作失敗';
export const whoAmI = async () => ({ user: {}, admin: true });
export const loginAdmin = async () => ({ user: {}, mustChange: false }), changeAdminPassword = async () => {}, logoutAccount = async () => {};
export const readyUser = async () => ({ uid: 'demoShop' }), getUserDoc = async () => ({ merchantStatus: 'approved' }), getMerchantApplication = async () => null;
export const adminListUsers = async () => clone(users);
export const adminUpdateUser = async (id, p) => { Object.assign(users.find((u) => u.id === id) || {}, p); };
export const adminDisableUser = async (id, disabled) => { users.find((u) => u.id === id).disabled = disabled; };
export const adminListMerchants = async () => clone(merchants);
export const adminReviewMerchant = async (id, status, reviewNote) => { Object.assign(merchants.find((m) => m.id === id), { status, reviewNote }); };
export const adminCounts = async () => ({ total: 128, active: 46 });
export const adminEvents = async (n) => { const from = lastDays(n)[0]; return (await makeEvents()).filter((e) => e.day >= from); };
export const adminListConsents = async () => clone(consents), adminDeleteConsent = async (id) => { consents = consents.filter((c) => c.id !== id); };
export const listContent = async () => clone(content), deleteContent = async (id) => { content = content.filter((c) => c.id !== id); };
export const saveContent = async (c) => { const id = `${c.type}-${c.key}`; content = [...content.filter((x) => x.id !== id), { ...clone(c), id, at: Date.now() }]; };
export const listShops = async () => clone(shops), adminHideShop = async (id, hidden) => { shops.find((s) => s.id === id).hidden = hidden; };
export const getShop = async (id) => clone(shops.find((s) => s.id === id) || null), saveShop = async (id, s) => { shops = [...shops.filter((x) => x.id !== id), { ...clone(s), id }]; };
export const shopDays = async (id, n = 14) => lastDays(n).map((d) => { const visits = ri(2, 9) + ([0, 6].includes(new Date(`${d}T12:00`).getDay()) ? 8 : 0); return { day: d, visits, coupons: Math.round(visits * 0.4) }; });
const night = new Date(); night.setHours(0, 0, 0, 0);
let acts = [{ id: 'a1', title: '全台一起走 100 萬步', desc: '每個人走的每一步都算。', area: 'all', metric: 'steps', target: 1000000, fromMs: +night - 5 * day, toMs: +night + 9 * day - 1000, active: true, at: now, n: 612400, people: 87 },
  { id: 'a2', title: '桃園撿垃圾大作戰', desc: '', area: 'taoyuan', metric: 'butts', target: 500, fromMs: +night - 2 * day, toMs: +night + 5 * day - 1000, active: true, at: now, n: 138, people: 21 }];
export const listActivities = async () => clone(acts), deleteActivity = async (id) => { acts = acts.filter((a) => a.id !== id); };
export const saveActivity = async (id, a) => { const old = acts.find((x) => x.id === id); acts = [...acts.filter((x) => x.id !== id), { n: 0, people: 0, ...old, ...clone(a), id: id || `a${Date.now()}`, at: Date.now() }]; };
