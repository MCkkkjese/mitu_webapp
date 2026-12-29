/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  好友頁的資料
  - 自己：真的資料（mitu-game、mitu-profile、mitu-level）
  - 好友：雲端的好友名片（js/social.js 抓回來，存在 mitu-friends-cloud）
  - 掃了條碼但還沒連上雲端的：先存在這支手機（mitu-added-friends），等登入、有網路時 js/social.js 會自動連上
  - DEMO：示範好友，還沒有任何好友時才出現
*/
import { weekWalk, weekKeys } from '../../js/week.js';
import { cloudFriends, account } from '../../js/social.js';

export const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fb; } catch (e) { return fb; } };
export const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const arr = (v) => (Array.isArray(v) ? v : []);
const size = (o) => Object.keys(o || {}).length;

export const ADDED_KEY = 'mitu-added-friends', POSTS_KEY = 'mitu-my-posts', LIKES_KEY = 'mitu-feed-likes';

const DEMO = [
  { id: 'mei', name: '小美', lv: 23, look: { hair: '#4A2E18', shirt: '#D9A04A', hairStyle: 'ponytail' }, days: 32, cities: ['台中', '南投', '台南'], weekM: 8400,
    lions: ['lg_leopard', 'fs_moon', 'nu_sunmoon', 'tc_rainbow', 'tn_mango', 'tc_opera', 'st_goldfish', 'bell'] },
  { id: 'kai', name: '阿凱', lv: 9, look: { skin: '#E8B88E', hair: '#23302A', shirt: '#3E6B4F', hairStyle: 'spiky' }, days: 12, cities: ['台中'], weekM: 4900,
    lions: ['ap_khh', 'tc_gaomei', 'taichung', 'st_scooter', 'slippers'] },
  { id: 'dad', name: '爸爸', lv: 12, look: { hair: '#23302A', shirt: '#7A4E2D', hairStyle: 'side' }, days: 120, cities: ['台中', '南投'], weekM: 5300,
    lions: ['nantou', 'nu_dongding', 'tc_taro', 'temple', 'st_cooker', 'st_bento'] },
  { id: 'mom', name: '媽媽', lv: 14, look: { hair: '#4A2E18', shirt: '#D9A04A', hat: true, hairStyle: 'bob' }, days: 120, cities: ['台中', '台南'], weekM: 6100,
    lions: ['lg_dance', 'fs_lantern', 'nu_plum', 'tc_suncake', 'tn_danzai', 'breakfast', 'st_candy'] },
  { id: 'sis', name: '妹妹', lv: 3, look: { skin: '#F5D2B0', hair: '#7A4E2D', shirt: '#8CC08A', hairStyle: 'twintails' }, days: 120, cities: ['台中'], weekM: 2200,
    lions: ['nu_sheep', 'st_popcorn', 'classic'] },
].map((f) => ({ ...f, demo: true }));

export function loadFriends() {
  const week = weekKeys()[0], real = cloudFriends(), uids = new Set(real.map((f) => f.uid));
  const cloud = real.map((f) => ({ ...f, id: f.uid, cloud: true, days: Math.floor((Date.now() - f.since) / 864e5), cities: [], weekM: f.week === week ? f.weekM : 0 }));
  const added = arr(read(ADDED_KEY, [])).filter((f) => f?.id && f?.name && !uids.has(f.u)).map((f) => (
    { id: `f-${f.id}`, name: String(f.name), lv: f.lv || 1, look: f.look || {}, lions: arr(f.lions), days: f.t ? Math.floor((Date.now() - f.t) / 864e5) : null, cities: [], weekM: null, waiting: f.bad ? 'bad' : f.u ? (account() ? 'net' : 'login') : 'old' }));
  const list = [...cloud, ...added];
  return list.length ? list : DEMO;
}

export function loadMe() {
  const save = read('mitu-game', {}), prof = read('mitu-profile', {}), lv = read('mitu-level', { lv: 1 });
  const w = weekWalk(save);
  return { id: 'me', me: true, name: '你', nick: prof.name || '偵探', lv: Math.max(1, Math.min(50, Number(lv.lv) || 1)),
    look: { hat: true, ...(prof.look || {}) }, lions: arr(save.buddyList), pets: save.pets || {}, weekM: w.week, todayM: w.today, save };
}

/* ---------- 好友動態 ---------- */
export const postText = (p) => ({
  quest: `完成了地標任務「${p.x}」`,
  lion: `遇到新獅仔「${p.x}」`,
  county: `點亮了${p.x}`,
  stamp: `在「${p.x}」蓋了紀念章`,
  daily: '完成了今天的全部任務',
  share: `達成成就「${p.x}」`,
  trip: `走完一趟平常探索，找到 ${p.x} 個古蹟`,
}[p.k] || '有新的進度');

const H = 36e5;
const DEMO_POSTS = [
  { who: 'mei', k: 'quest', x: '埤塘暗號', ago: 2 * H, likes: 12 },
  { who: 'dad', k: 'share', x: '累積走 50 公里', ago: 5 * H, likes: 8 },
  { who: 'mom', k: 'lion', x: '元宵提燈獅', lion: 'fs_lantern', ago: 21 * H, likes: 9 },
  { who: 'kai', k: 'lion', x: '小港機場獅', lion: 'ap_khh', ago: 28 * H, likes: 5 },
  { who: 'sis', k: 'daily', ago: 47 * H, likes: 3 },
  { who: 'mei', k: 'county', x: '台南市', ago: 74 * H, likes: 6 },
];
export function loadPosts(me, friends) {
  const now = Date.now(), demo = friends.some((f) => f.demo);
  const theirs = friends.filter((f) => f.cloud).flatMap((f) => f.news.map((p) => ({ ...p, who: f.id, id: `${f.id}-${p.t}-${p.k}`, likes: 0 })));
  const mine = [...arr(me.save.news), ...arr(read(POSTS_KEY, []))].filter((p) => p?.t && p.k).map((p) => ({ ...p, who: 'me', id: `me-${p.t}-${p.k}`, likes: 0 }));
  return [...mine, ...theirs, ...(demo ? DEMO_POSTS : []).map((p) => ({ ...p, t: now - p.ago, id: `demo-${p.who}-${p.k}` }))].sort((a, b) => b.t - a.t);
}
export function ago(t) {
  const m = Math.max(0, (Date.now() - t) / 6e4);
  return m < 1 ? '剛剛' : m < 60 ? `${Math.floor(m)} 分鐘前` : m < 1440 ? `${Math.floor(m / 60)} 小時前` : m < 2880 ? '昨天' : `${Math.floor(m / 1440)} 天前`;
}

/* ---------- 可以分享的成就：都從真的存檔算 ---------- */
const GOALS = [
  ['km', '累積走', '公里', [1, 5, 10, 50, 100], (s) => (s.meters || 0) / 1000],
  ['lion', '遇到', '隻獅仔', [1, 5, 20, 50, 100], (s) => arr(s.buddyList).length],
  ['stamp', '蓋了', '個紀念章', [1, 10, 30, 100], (s) => size(s.stamps)],
  ['county', '點亮', '個縣市', [1, 3, 10, 22], (s) => size(s.litCounties)],
  ['puzzle', '解開', '道謎題', [1, 5, 20], (s) => s.puzzles || 0],
  ['butt', '撿了', '個垃圾', [10, 50, 200], (s) => (s.buttsTotal || 0) + (s.bottlesTotal || 0)],
];
// 每一類列出最高的一個已達成，和下一個目標
export function achievements(save) {
  const done = [], next = [];
  for (const [id, verb, unit, steps, get] of GOALS) {
    const v = get(save), hit = steps.filter((n) => v >= n).pop(), to = steps.find((n) => v < n);
    if (hit) done.push({ id: `${id}-${hit}`, name: `${verb} ${hit} ${unit}` });
    if (to) next.push({ id: `${id}-${to}`, name: `${verb} ${to} ${unit}`, v, to });
  }
  return { done, next };
}
export const sharedIds = () => new Set(arr(read(POSTS_KEY, [])).map((p) => p.id));
export const share = (a) => write(POSTS_KEY, [{ t: Date.now(), k: 'share', id: a.id, x: a.name }, ...arr(read(POSTS_KEY, []))].slice(0, 30));

/* ---------- 加好友的條碼 ---------- */
export function myId() {
  let id = '';
  try { id = localStorage.getItem('mitu-my-id') || ''; } catch (e) {}
  if (!id) { id = `mitu-${Math.floor(1000 + Math.random() * 9000)}`; try { localStorage.setItem('mitu-my-id', id); } catch (e) {} }
  return id;
}
// 條碼是一個網址，用手機內建相機掃也能直接打開謎途加好友：?addfriend=ID&n=暱稱&lk=膚色-髮色-衣服-帽子&hs=髮型&lv=等級&u=帳號代碼&k=鑰匙
// key：{ u, k }，登入後才有；有鑰匙才能在雲端成為好友（firestore.rules 的 friend_keys）
export function myQrUrl(me, key) {
  const l = { skin: '#F2C9A0', hair: '#4A2E18', shirt: '#3E6B4F', ...me.look };
  const url = new URL('friends.html', location.href);
  const q = new URLSearchParams({ addfriend: myId(), n: me.nick, lk: `${[l.skin, l.hair, l.shirt].map((c) => c.replace('#', '')).join('-')}-${l.hat ? 1 : 0}`, lv: me.lv });
  if (l.hairStyle) q.set('hs', l.hairStyle);
  if (key) { q.set('u', key.u); q.set('k', key.k); }
  url.search = q.toString();
  return url.href;
}
// 只接受謎途的好友條碼；內容是別人給的，每一欄都要檢查
export function parseFriendCode(text) {
  try {
    const q = new URL(text, location.href).searchParams, id = q.get('addfriend');
    if (!id || !/^mitu-\w{1,12}$/.test(id)) return null;
    const lk = (q.get('lk') || '').split('-'), look = { hat: lk[3] === '1' };
    ['skin', 'hair', 'shirt'].forEach((k, i) => { if (/^[0-9A-Fa-f]{6}$/.test(lk[i] || '')) look[k] = `#${lk[i]}`; });
    if (/^[a-z]{2,16}$/.test(q.get('hs') || '')) look.hairStyle = q.get('hs');
    return { id, look, name: (q.get('n') || '').replace(/[<>&"'`]/g, '').trim().slice(0, 10) || '謎途玩家',
      lv: Math.max(1, Math.min(50, parseInt(q.get('lv'), 10) || 1)),
      lions: [], ...(/^\w{20,40}$/.test(q.get('u') || '') && /^[0-9a-f]{16}$/.test(q.get('k') || '') ? { u: q.get('u'), k: q.get('k') } : {}) };
  } catch (e) { return null; }
}
export function addFriend(f) {
  const list = arr(read(ADDED_KEY, [])).filter((x) => x.id !== f.id); // 重掃一次就用新的
  if (list.length >= 100) return false; // 雲端規則最多 100 位
  return write(ADDED_KEY, [...list, { ...f, t: Date.now() }]);
}
export const dropAdded = (id) => write(ADDED_KEY, arr(read(ADDED_KEY, [])).filter((x) => `f-${x.id}` !== id));
