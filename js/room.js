/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 組隊房間：房主開房間，朋友掃 QR Code 或輸入 6 碼代碼加入，每支手機即時同步
  Firestore rooms/{代碼}：host 房主、mode explore｜quest、quest 任務代號、state open｜go、members { 帳號: 隊員 }、trip 路線（文字）、stage 走到第幾站、until 期限
  - 隊員 { name, age, role, local }；role＝地標任務的角色（js/roles.js：nav 引路師、memory 解謎師、observe 尋寶師），local＝沒帶手機，房主幫忙加的，代號 x1、x2…
  - 要登入才能開和加入；12 小時後過期。權限在 firestore.rules：自己只能改自己，房主可以改所有人
*/
import { AGES, CLUES, MAX_TEAM } from './quests.js';
import { newCode } from './safe.js';
import { account } from './social.js';

export const ROOM_KEY = 'mitu-room', ROOM_MS = 12 * 3600e3;
export const cleanRoomCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const joinUrl = (code) => { const u = new URL('quest.html', location.href); u.search = `?join=${code}`; u.hash = '#team'; return u.href; };
// 掃到的 QR Code → 代碼；只認謎途自己的網址
export function codeFrom(text) {
  try { const u = new URL(text); return /\/quest\.html$/.test(u.pathname) && u.host === location.host ? cleanRoomCode(u.searchParams.get('join')) : ''; } catch (e) { return /^[A-Za-z0-9]{6}$/.test(String(text).trim()) ? cleanRoomCode(text) : ''; }
}
export const cleanMember = (m) => ({ name: String(m?.name || '隊員').replace(/\s+/g, ' ').trim().slice(0, 8) || '隊員', age: AGES[m?.age] ? m.age : 'adult', role: CLUES[m?.role] ? m.role : 'nav', local: !!m?.local });

export function myRoom() { try { const r = JSON.parse(localStorage.getItem(ROOM_KEY) || 'null'); return r?.code && Date.now() - r.t < ROOM_MS ? r : null; } catch (e) { return null; } }
export function keepRoom(code, host) { try { if (code) localStorage.setItem(ROOM_KEY, JSON.stringify({ code, host, t: Date.now() })); else localStorage.removeItem(ROOM_KEY); } catch (e) {} }

const NEED = Object.assign(new Error('要先登入，才能和朋友連線'), { login: true });
async function client() {
  if (!account()) throw NEED;
  const fb = await import('./firebase-app.js'), user = await fb.readyUser();
  if (!user) throw NEED;
  return { fb, uid: user.uid };
}
const shape = (code, d, uid) => {
  if (!d || d.until < Date.now()) return null;
  const members = Object.entries(d.members || {}).map(([id, m]) => ({ id, ...cleanMember(m), host: id === d.host, me: id === uid })).sort((a, b) => b.host - a.host || (a.id < b.id ? -1 : 1));
  return { code, uid, isHost: d.host === uid, mode: d.mode === 'quest' ? 'quest' : 'explore', quest: String(d.quest || ''), state: d.state, stage: d.stage | 0, trip: d.trip || '', members };
};
export async function openRoom(mode, quest, me) {
  const { fb, uid } = await client();
  for (let i = 0; ; i++) {
    const code = newCode(6);
    try { await fb.createRoom(code, { host: uid, mode, quest, state: 'open', members: { [uid]: cleanMember(me) }, trip: '', stage: 0, until: Date.now() + ROOM_MS }); keepRoom(code, true); return code; } catch (e) { if (i > 1 || e?.code !== 'permission-denied') throw e; } // 代碼剛好有人用：換一組
  }
}
export async function enterRoom(code, me) {
  const { fb, uid } = await client(), d = await fb.getRoom(code);
  if (!d || d.until < Date.now()) throw new Error('找不到這個房間，請確認代碼，或請房主重新開一個');
  if (!d.members?.[uid]) {
    if (Object.keys(d.members || {}).length >= MAX_TEAM) throw new Error(`這個房間滿了，最多 ${MAX_TEAM} 個人`);
    await fb.setRoomMember(code, uid, cleanMember(me));
  }
  keepRoom(code, d.host === uid);
  return code;
}
export async function watchRoom(code, cb, onGone) {
  const { fb, uid } = await client();
  return fb.watchRoom(code, (d) => { const r = shape(code, d, uid); if (r && r.members.some((m) => m.me)) cb(r); else onGone?.(); }, () => onGone?.());
}
export async function setMember(code, id, m) { const { fb } = await client(); await fb.setRoomMember(code, id, m && cleanMember(m)); }
export async function patchRoom(code, patch) { const { fb } = await client(); await fb.patchRoom(code, patch); }
export async function patchRoomIf(code, ok, patch) { const { fb } = await client(); await fb.patchRoomIf(code, ok, patch); }
// 房主離開、但隊友還在玩：房間留著（代碼還能用），只把這支手機記成離開
export async function stepOut(patch) { const r = myRoom(); keepRoom(''); if (r) try { await patchRoom(r.code, patch); } catch (e) {} }
export async function quitRoom() {
  const r = myRoom();
  keepRoom('');
  if (!r) return;
  try { const { fb, uid } = await client(); if (r.host) await fb.closeRoom(r.code); else await fb.setRoomMember(r.code, uid, null); } catch (e) {}
}
