/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 平常探索的「下一站」：從附近的古蹟挑出一條路線，一站一站走過去拍照（規則，不碰畫面，可以在 node 測試）
  - 只挑有照片、而且照片能在手機上比對輪廓的地點：有收老照片的優先，再來是文化資產局的古蹟照片
  - 放棄一站：難度 +1，後面改挑更遠的，而且多走一站；難度 1 以上先不說地名，要看提示才知道
  - 地標任務也用同一套：路線固定（questTrip），名字先不說，靠線索找；跳過一站不會換路線
  - 進度存在這支手機（mitu-trip），12 小時內有效；組隊時整條路線放在房間裡，大家一樣（js/room.js）
*/
import { distM, dirName, questById, CLUES, QUESTS } from './quests.js';
import { holders } from './roles.js';

export const TRIP_KEY = 'mitu-trip', TRIP_MS = 12 * 3600e3;
export const PTS = { pass: 100, hint: 80, report: 40 }, FINAL_BONUS = 100; // 拍照過關／比對不過但人在現場
const FIRST = 4, MAX_STOPS = 8;
const OPEN = /^https:\/\/data\.boch\.gov\.tw\//; // 允許網頁讀取像素的照片來源

export function toStop(f, old = null) {
  const p = f.properties, img = old?.src || (OPEN.test(p.img) ? p.img : '');
  return img ? { id: p.id, n: p.n, at: f.geometry.coordinates.map((v) => +v.toFixed(6)), a: String(p.a || '').slice(0, 60), d: String(p.d || '').replace(/\s+/g, ' ').slice(0, 260), t: String(p.t || '').slice(0, 30),
    img, old: !!old, label: old?.label || '古蹟照片', credit: old?.credit || '文化部文化資產局' } : null;
}
// 從 from 出發，每一站離上一站 near～far 公尺；附近不夠就放寬
export function pickStops(places, from, { n = FIRST, level = 0, used = [], oldOf = () => null, rand = Math.random } = {}) {
  const out = [], skip = new Set(used), hard = 1 + level * 0.6;
  const all = places.map((f) => ({ f, at: f.geometry.coordinates })).filter((x) => !skip.has(x.f.properties.id) && distM(from, x.at) < 9000);
  let at = from;
  while (out.length < n) {
    let list = [];
    for (const [lo, hi] of [[130, 450], [90, 900], [60, 2200], [40, 6000]]) {
      list = all.filter((x) => { const d = distM(at, x.at); return !skip.has(x.f.properties.id) && d >= lo * hard && d <= hi * hard; })
        .map((x) => ({ ...x, s: toStop(x.f, oldOf(x.f.properties.id)) })).filter((x) => x.s);
      if (list.length) break;
    }
    if (!list.length) break;
    // 有老照片的機會多三倍；同名、同一個院區的只挑一個
    const w = list.map((x) => (x.s.old ? 3 : 1)), sum = w.reduce((a, b) => a + b, 0);
    let r = rand() * sum, i = 0;
    while (i < w.length - 1 && (r -= w[i]) >= 0) i++;
    const s = list[i].s;
    out.push(s); skip.add(s.id); at = s.at;
    for (const x of all) if (distM(x.at, at) < 40) skip.add(x.f.properties.id);
  }
  return out;
}
export function newTrip(places, from, opt = {}) {
  const stops = pickStops(places, from, opt);
  return stops.length ? { t: Date.now(), level: 0, idx: 0, stops, log: [], hint: 0 } : null;
}
/* ---------- 地標任務 ---------- */
const questStops = (q) => q.stops.map((s) => ({ id: `${q.id}-${s.n}`, n: s.name, at: s.at, a: s.area || '', d: s.story, t: s.title, img: s.img || '', old: false, label: '古蹟照片', credit: '文化部文化資產局', near: s.near, clues: s.clues, src: s.src, piece: s.piece }));
export const questTrip = (q) => ({ t: Date.now(), q: q.id, level: 0, idx: 0, stops: questStops(q), log: [], hint: 0, quiz: 0, final: '' });
// 存檔、傳給隊友時，任務只留代號和進度，內容每支手機自己有
export const slim = (t) => (t?.q ? { t: t.t, q: t.q, idx: t.idx, log: t.log, hint: t.hint, quiz: t.quiz || 0, final: t.final || '' } : t);
// 三種線索都給看得到線索的人（組隊時是解謎師，js/roles.js）；未滿 12 歲看簡單的說法
const MINE_KEY = 'mitu-trip-mine';
export function saveMine(kid) { try { localStorage.setItem(MINE_KEY, JSON.stringify({ kid: !!kid })); } catch (e) {} }
export function cluesOf(s) {
  let m = null;
  try { m = JSON.parse(localStorage.getItem(MINE_KEY) || 'null'); } catch (e) {}
  return s?.clues ? Object.keys(CLUES).map((k) => ({ k, label: CLUES[k].label, text: s.clues[k][m?.kid ? 'kid' : 't'] })) : [];
}
// 組隊時解謎師到站要答的題目：「這裡是哪裡？」三選一。另外兩個選項是別條任務的真實地點（同縣市優先），每支手機算出來都一樣
const hash = (t) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h; };
export function quizOf(trip) {
  const s = current(trip);
  if (!s || !trip.q) return null;
  const here = questById(trip.q).area.slice(0, 3), mine = trip.stops.map((x) => x.n), like = (a, b) => a.includes(b) || b.includes(a);
  const pool = QUESTS.filter((q) => q.ready && q.id !== trip.q).flatMap((q) => q.stops.map((x) => ({ n: x.name, far: q.area.slice(0, 3) === here ? 0 : 1 })))
    .map((x) => ({ ...x, h: hash(s.id + x.n) })).sort((a, b) => a.far - b.far || a.h - b.h), out = [s.n];
  for (const x of pool) if (out.length < 3 && !out.some((n) => like(n, x.n)) && !mine.some((n) => like(n, x.n))) out.push(x.n);
  return { options: out.sort((a, b) => hash(b + s.id) - hash(a + s.id)), ok: s.n };
}
export const current = (trip) => (trip && trip.idx < trip.stops.length ? trip.stops[trip.idx] : null);
// by：組隊時是誰找到的（房間裡的代號）
export function pass(trip, how = 'pass', by = '') {
  const s = current(trip);
  return s ? { ...trip, idx: trip.idx + 1, hint: 0, quiz: 0, log: [...trip.log, { id: s.id, r: how, ...(by ? { by } : {}) }] } : trip;
}
// 放棄這一站：剩下的重新挑，更遠，而且多一站
export function giveUp(trip, places, from, opt = {}) {
  const s = current(trip);
  if (!s) return trip;
  if (trip.q) return pass(trip, 'skip'); // 任務的路線是設計好的，跳過就往下一站
  const level = Math.min(4, trip.level + 1), left = trip.stops.length - trip.idx - 1, n = Math.max(1, Math.min(MAX_STOPS - trip.idx - 1, left + 1));
  const next = pickStops(places, from, { ...opt, level, n, used: trip.stops.slice(0, trip.idx + 1).map((x) => x.id) });
  return { ...trip, level, hint: 0, stops: [...trip.stops.slice(0, trip.idx + 1), ...(next.length ? next : trip.stops.slice(trip.idx + 1))], idx: trip.idx + 1, log: [...trip.log, { id: s.id, r: 'skip' }] };
}
export const scoreOf = (trip) => (trip?.log || []).reduce((a, x) => a + (PTS[x.r] || 0), trip?.final === 'ok' ? FINAL_BONUS : 0);
// 難度 0 直接說地名；難度 1 以上要先看提示
export const nameOf = (trip) => { const s = current(trip); return !s ? '' : trip.q ? (trip.hint || trip.quiz ? s.n : s.t) : trip.level && !trip.hint ? '這是哪裡？' : s.n; };
// 過關分數：每一站都到現場就一定夠（照片對不上用回報也有 40 分）；平常探索沒有過關分數
export const goalOf = (trip) => (trip?.q ? trip.stops.length * PTS.report : 0);
export const maxOf = (trip) => trip.stops.length * PTS.pass + (trip.q && questById(trip.q)?.final ? FINAL_BONUS : 0);
/* 結算：總分、排名、每個人可以遇到哪一種稀有度的獅仔（只有地標任務過關才有）
   - 地標任務組隊：大家分工一起走，分數是全隊的，每個人拿一樣的：八成以上非常稀有，其他稀有
   - 平常探索組隊：各自找到幾站算各自的分數，照分數排名（沒有獅仔）
   - 一個人：拿到八成以上的分數稀有，其他普通 */
export function resultOf(trip, members = [], uid = '') {
  const score = scoreOf(trip), goal = goalOf(trip), won = !goal || score >= goal, phones = members.filter((m) => !m.local), many = phones.length > 1;
  const list = (members.length ? members : [{ id: uid || 'me', name: '你', me: true }]).map((m) => {
    const got = trip.log.filter((l) => l.r !== 'skip' && (many ? l.by === m.id : m.me));
    return { id: m.id, name: m.name, me: !!m.me, local: !!m.local, found: got.length, score: got.reduce((a, l) => a + (PTS[l.r] || 0), 0) };
  });
  if (goal && many) { // 地標任務組隊：不排名
    const roles = holders(members), tier = !won ? '' : score >= maxOf(trip) * 0.8 ? 'very' : 'rare';
    for (const m of list) { m.place = 0; m.score = m.local ? 0 : score; m.roles = roles[m.id] || []; m.tier = m.local ? '' : tier; }
    return { t: trip.t, score, goal, max: maxOf(trip), won, together: true, team: list.sort((a, b) => a.local - b.local) };
  }
  for (const m of list) {
    m.place = m.local ? 0 : 1 + list.filter((x) => !x.local && x.score > m.score).length;
    m.tier = !goal || !won || m.local ? '' : score >= maxOf(trip) * 0.8 ? 'rare' : 'common';
  }
  return { t: trip.t, score, goal, max: maxOf(trip), won, team: list.sort((a, b) => a.local - b.local || b.score - a.score) };
}
export function wayTo(from, s) { const d = distM(from, s.at); return { d, dir: dirName(from, s.at) }; }
export function hints(trip) {
  const s = current(trip);
  if (!s) return [];
  if (trip.q) return [s.near];
  const first = s.d.split('。')[0], blind = first.replaceAll(s.n, '這裡').replaceAll(`「${s.n}」`, '這裡');
  return [`${trip.level ? `它叫「${s.n}」。` : ''}在${s.a.replace(/\d.*$/, '') || '附近'}一帶${s.t ? `，是${s.t.replaceAll('・', '、')}` : ''}。`, first ? `${trip.level ? first : blind}。` : '對照照片裡的屋頂和門窗，找找看。', '按「帶我去」，地圖會畫出走過去的路。'];
}

const okStop = (s) => s && typeof s.n === 'string' && Array.isArray(s.at) && s.at.every(Number.isFinite) && (OPEN.test(s.img) || /^img\/old\/[\w.]+$/.test(s.img) || /^data:image\/(jpeg|png|webp);base64,/.test(s.img));
const cleanLog = (log, n) => (Array.isArray(log) ? log : []).slice(0, n).filter((x) => x && ['pass', 'hint', 'report', 'skip'].includes(x.r)).map((x) => ({ id: String(x.id).slice(0, 60), r: x.r, ...(typeof x.by === 'string' && x.by ? { by: x.by.slice(0, 40) } : {}) }));
export function clean(t) { // 房間裡的路線是別人寫的，要檢查
  if (t?.q) {
    const q = questById(String(t.q));
    if (!q?.ready || !(t.t > 0) || Date.now() - t.t > TRIP_MS) return null;
    const log = cleanLog(t.log, q.stops.length);
    return { ...questTrip(q), t: t.t, idx: Math.max(0, Math.min(q.stops.length, t.idx | 0)), hint: t.hint ? 1 : 0, quiz: t.quiz ? 1 : 0, log, final: ['ok', 'skip'].includes(t.final) ? t.final : '' };
  }
  if (!t || !Array.isArray(t.stops) || !t.stops.length || !t.stops.every(okStop) || !(t.idx >= 0) || !(t.t > 0) || Date.now() - t.t > TRIP_MS) return null;
  return { t: t.t, level: Math.max(0, Math.min(4, t.level | 0)), idx: Math.min(t.stops.length, t.idx | 0), hint: t.hint ? 1 : 0, stops: t.stops.slice(0, MAX_STOPS), log: cleanLog(t.log, MAX_STOPS) };
}
export function loadTrip() { try { return clean(JSON.parse(localStorage.getItem(TRIP_KEY) || 'null')); } catch (e) { return null; } }
export function saveTrip(t) { try { if (t) localStorage.setItem(TRIP_KEY, JSON.stringify(slim(t))); else localStorage.removeItem(TRIP_KEY); } catch (e) {} }
