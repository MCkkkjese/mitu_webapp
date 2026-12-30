/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 每天走多少、步數與減碳換算、好友動態的紀錄（遊戲地圖 js/game.js 寫，好友頁 src/pages/Friends.jsx 讀）
  存檔（都在 mitu-game 裡，會跟著雲端同步）：
    save.walkLog  { '2026-12-29': 公尺 }，只留最近 35 天
    save.dayLog   { 日期: { puz 解謎, send 派獅仔叼回, quest 地標任務, lion 新獅仔, mrt／bus／bike 搭（騎）了幾公尺, m／b／p／s: { 縣市: 走幾公尺／撿幾根菸蒂／撿幾個保特瓶／蓋幾個章 } } }，只留 35 天
    save.news     [{ t 時間, k 種類, x 名稱 }]，新的在前面，最多 30 筆
  另外存在手機、不上傳：mitu-route { d 日期, p: [[經度, 緯度]…] } 今天走的路線；mitu-county 現在在哪個縣市
  換算方式（要調整只改這幾個數字）：
    步數：網頁讀不到手機的計步器，所以用 GPS 走的距離換算
    減碳：同一段路，開車的碳排減掉你用的方式的碳排（每人每公里，公斤 CO2e）
      開車 0.115   自用小客車（汽油），環境部碳足跡排放係數、交通部運輸研究所
      公車 0.0767  甲類市區公車運輸服務，環境部碳足跡排放係數（交通部觀光署《旅行業遊程碳足跡計算指引》引用）
      捷運 0.075   臺北捷運旅客運輸服務碳足跡標籤（2025 年），含車站用電
      走路、單車 0（單車只算騎的時候，不含製造和 YouBike 調度）
*/
export const STEPS_PER_KM = 1000;
export const CAR_KG_PER_KM = 0.115;
export const RIDES = { mrt: { name: '捷運', kg: 0.075 }, bus: { name: '公車', kg: 0.0767 }, bike: { name: '單車', kg: 0 } };
const KEEP_DAYS = 35, KEEP_NEWS = 30;

export const stepsOf = (m) => Math.round((m / 1000) * STEPS_PER_KM);
export const co2Of = (m) => (m / 1000) * CAR_KG_PER_KM;                                   // 走路省下的
export const rideCo2 = (k, m) => (m / 1000) * (CAR_KG_PER_KM - RIDES[k].kg);             // 搭車省下的
export const allCo2 = (save) => co2Of(Number(save?.meters) || 0) + (Number(save?.transitCo2) || 0); // 從以前到現在總共省下

const two = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; // 手機當地的日期
// 這一週（週一到週日）七天的日期
export function weekKeys(now = new Date()) {
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => dayKey(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)));
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
export function addWalk(save, m, now = new Date()) {
  if (!(m > 0)) return;
  if (!isObj(save.walkLog)) save.walkLog = {};
  const k = dayKey(now), fresh = !(k in save.walkLog);
  save.walkLog[k] = (Number(save.walkLog[k]) || 0) + m;
  if (fresh) for (const old of Object.keys(save.walkLog).sort().slice(0, -KEEP_DAYS)) delete save.walkLog[old];
}
export function weekWalk(save, now = new Date()) {
  const log = isObj(save?.walkLog) ? save.walkLog : {};
  return { week: weekKeys(now).reduce((a, k) => a + (Number(log[k]) || 0), 0), today: Number(log[dayKey(now)]) || 0 };
}

export function addNews(save, k, x = '') {
  save.news = [{ t: Date.now(), k, x }, ...(Array.isArray(save.news) ? save.news : [])].slice(0, KEEP_NEWS);
}

/* ---------- 每天做了什麼（今日成果、官方活動） ---------- */
export function addDay(save, k, n, county = null, now = new Date()) {
  if (!(n > 0)) return;
  if (!isObj(save.dayLog)) save.dayLog = {};
  const day = dayKey(now), fresh = !(day in save.dayLog), d = (save.dayLog[day] ||= {});
  if (county === null) d[k] = (d[k] || 0) + n;
  else { const c = county || '_'; d[k] ||= {}; d[k][c] = (d[k][c] || 0) + n; } // '_'＝示範模式，不算進活動
  if (fresh) for (const old of Object.keys(save.dayLog).sort().slice(0, -KEEP_DAYS)) delete save.dayLog[old];
}
const sum = (o, area = '') => Object.entries(isObj(o) ? o : {}).reduce((a, [c, v]) => a + ((area ? (area === 'all' ? c !== '_' : c === area) : true) ? Number(v) || 0 : 0), 0);
export function dayStats(save, day = dayKey()) {
  const d = isObj(save?.dayLog?.[day]) ? save.dayLog[day] : {}, m = Number(save?.walkLog?.[day]) || 0;
  const mrt = Number(d.mrt) || 0, bus = Number(d.bus) || 0, bike = Number(d.bike) || 0;
  return { m, steps: stepsOf(m), mrt, bus, bike, kg: co2Of(m) + rideCo2('mrt', mrt) + rideCo2('bus', bus) + rideCo2('bike', bike), butts: sum(d.b), bottles: sum(d.p), trash: sum(d.b) + sum(d.p), stamps: sum(d.s), puz: d.puz || 0, send: d.send || 0, quest: d.quest || 0, lion: d.lion || 0 };
}
// 某個官方活動裡，這支手機累積了多少
export function activityScore(save, a) {
  const from = dayKey(new Date(a.fromMs)), to = dayKey(new Date(a.toMs)), k = { steps: 'm', butts: 'b', stamps: 's' }[a.metric]; // butts＝一起撿垃圾：菸蒂和保特瓶都算
  const n = Object.entries(isObj(save?.dayLog) ? save.dayLog : {}).reduce((t, [day, d]) => t + (day >= from && day <= to ? sum(d?.[k], a.area) + (k === 'b' ? sum(d?.p, a.area) : 0) : 0), 0);
  return a.metric === 'steps' ? stepsOf(n) : n;
}

/* ---------- 今天走的路線：每 12 公尺記一點 ---------- */
const ROUTE_KEY = 'mitu-route', gap = ([x, y], [u, v]) => Math.hypot((x - u) * 111320 * Math.cos((y * Math.PI) / 180), (y - v) * 111320);
let route = null;
export function readRoute() {
  try { const r = JSON.parse(localStorage.getItem(ROUTE_KEY) || 'null'); if (r?.d === dayKey() && Array.isArray(r.p)) return r.p; } catch (e) {}
  return [];
}
export function addRoute(at) {
  const d = dayKey();
  if (route?.d !== d) route = { d, p: readRoute() };
  const last = route.p[route.p.length - 1];
  if (last && gap(last, at) < 12) return;
  route.p.push([+at[0].toFixed(5), +at[1].toFixed(5)]);
  if (route.p.length > 1500) route.p = route.p.filter((_, i) => i % 2 === 0); // 走很遠時隔點留一點，形狀還在
  try { localStorage.setItem(ROUTE_KEY, JSON.stringify(route)); } catch (e) {}
}
