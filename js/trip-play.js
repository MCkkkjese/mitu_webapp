/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 把「下一站」接到遊戲地圖：產生路線、算距離方向、拍照過關、放棄、組隊同步
  規則在 js/trip.js，房間在 js/room.js；畫面是 src/ui/NextStop.jsx，用 window.mituTrip 溝通，內容變了會送出 mitu-trip 事件
  兩種玩法共用：平常探索（自動挑附近的古蹟）、地標任務（進度在 mitu-quest，線索和拍照在 quest.html）
*/
import { loadTrip, saveTrip, newTrip, pass, giveUp, current, nameOf, hints, wayTo, scoreOf, clean, PTS } from './trip.js';
import { myRoom, watchRoom, patchRoom, quitRoom } from './room.js';
import { loadRun, saveRun, questById, CLUES } from './quests.js';

const PAID = 'mitu-trip-paid', PLAY = 'mitu-play';
export const playMode = () => { try { return sessionStorage.getItem(PLAY) === 'quest' ? 'quest' : 'explore'; } catch (e) { return 'explore'; } };
const paid = (t) => { try { const p = JSON.parse(localStorage.getItem(PAID) || 'null'); return p?.t === t ? p.n : 0; } catch (e) { return 0; } };

export function createTrip({ getMe, places, oldOf, navigateTo, endNav, onAward, onEnd, toast }) {
  let trip = null, on = false, state = 'wait', unsub = null, room = null, alone = false, walk = 0, walkAt = 0;
  const opt = () => ({ oldOf });
  const tell = () => dispatchEvent(new Event('mitu-trip'));
  const share = () => { const r = myRoom(); if (r && trip) patchRoom(r.code, { trip: JSON.stringify(trip), stage: trip.idx }).catch(() => toast('連線不穩，隊友晚一點才會看到')); };
  // 還沒領的獎勵：自己拍過的、隊友拍過的都算大家的
  function award() {
    if (!trip) return;
    const from = paid(trip.t);
    try { localStorage.setItem(PAID, JSON.stringify({ t: trip.t, n: trip.log.length })); } catch (e) {}
    trip.log.slice(from).forEach((x) => { const s = trip.stops.find((y) => y.id === x.id); if (s && x.r !== 'skip') onAward(s, PTS[x.r] || 0); });
    if (trip.log.length > from && !current(trip)) onEnd(trip, scoreOf(trip));
  }
  function set(next, { send = true } = {}) { trip = next; saveTrip(trip); state = trip ? 'on' : 'none'; award(); if (send) share(); tell(); }
  function build() {
    if (!on || playMode() !== 'explore' || state === 'on') return;
    if (!room && !alone && myRoom()) { state = 'wait'; tell(); return; } // 還在連房間，不要自己先排
    if (room && !room.isHost) { state = 'host'; tell(); return; } // 路線由房主的手機挑
    const me = getMe();
    if (!me || !places().length) { state = 'wait'; tell(); return; }
    const t = newTrip(places(), me, opt());
    if (t) set(t); else { state = 'none'; tell(); }
  }
  function heard(r) { // 房間有變化
    room = r;
    if (r.mode === 'quest') {
      const run = loadRun(), q = run && questById(run.id);
      if (run && !run.demo && r.stage > run.stage) {
        const results = run.results.slice();
        for (let i = run.stage; i < Math.min(r.stage, q.stops.length); i++) results[i] ||= { status: 'pass', photo: '' };
        saveRun({ ...run, stage: Math.min(r.stage, q.stops.length), results });
        toast('隊友過關了，往下一站！'); tell();
      }
      return;
    }
    let t = null;
    try { t = clean(JSON.parse(r.trip || 'null')); } catch (e) {}
    if (!t) { if (r.isHost && trip) share(); else { if (!r.isHost) { trip = null; saveTrip(null); state = 'wait'; } build(); } return; }
    // 走得比較後面的算數；一樣後面就以房間為準
    if (trip && trip.t === t.t && trip.log.length > t.log.length) { share(); return; }
    if (JSON.stringify(t) === JSON.stringify(trip)) return;
    const mates = trip && t.log.length > trip.log.length;
    set(t, { send: false });
    if (mates) { endNav(); toast(t.log.at(-1)?.r === 'skip' ? '隊友決定放棄上一站，路線換了' : '隊友拍到了，往下一站！'); }
  }
  return {
    begin() {
      on = true;
      trip = loadTrip();
      state = trip && playMode() === 'explore' ? 'on' : 'wait';
      const r = myRoom();
      if (r) watchRoom(r.code, heard, () => { room = null; alone = true; toast('房間已經關閉，接下來各走各的'); build(); }).then((f) => { unsub = f; }).catch(() => { alone = true; toast('連不上房間，先自己走'); build(); });
      else build();
      tell();
    },
    // 每次定位更新
    moved(d) {
      if (!on) return;
      if (playMode() === 'quest') { // 任務的步行里程也要算
        walk += d || 0;
        if (walk > 8 && Date.now() - walkAt > 4000) {
          const run = loadRun(), me = getMe();
          if (run && !run.done && !run.demo) saveRun({ ...run, trail: [...run.trail, me].slice(-900), m: { ...run.m, walk: run.m.walk + walk, co2: run.m.co2 + (walk / 1000) * 0.21 } });
          walk = 0; walkAt = Date.now();
        }
      } else if (state === 'wait') build();
      tell();
    },
    view() {
      if (!on) return null;
      const me = getMe();
      if (playMode() === 'quest') {
        const run = loadRun(), q = run && questById(run.id);
        if (!q || run.done) return { kind: 'quest', state: 'none' };
        if (run.stage >= q.stops.length) return { kind: 'quest', state: 'end', name: q.name };
        const s = q.stops[run.stage], mine = run.team.find((m) => !m.away) || run.team[0], k = mine?.clues?.[0] || 'nav', c = s.clues[k];
        return { kind: 'quest', state: 'on', no: run.stage + 1, total: q.stops.length, name: s.title, clueLabel: CLUES[k].label, clue: mine?.age === 'kid' ? c.kid : c.t, room: !!room };
      }
      const s = current(trip);
      if (state !== 'on') return { kind: 'explore', state, room: !!room };
      if (!s) return { kind: 'explore', state: 'end', score: scoreOf(trip), log: trip.log };
      return { kind: 'explore', state: 'on', no: trip.idx + 1, total: trip.stops.length, level: trip.level, name: nameOf(trip), known: !trip.level || !!trip.hint, stop: s, way: me ? wayTo(me, s) : null, hints: hints(trip), hint: trip.hint, room: room ? room.members.length : 0 };
    },
    seeHint() { if (trip && !trip.hint) set({ ...trip, hint: 1 }); },
    go() { const s = current(trip); if (s) navigateTo(s.at, nameOf(trip) === s.n ? s.n : '下一站'); },
    pass(how) { endNav(); set(pass(trip, how)); },
    skip() { const me = getMe(); if (!trip || !me) { toast('還沒抓到你的位置，等一下再試'); return; } endNav(); set(giveUp(trip, places(), me, opt())); toast('換一條路線：會遠一點，也不會先告訴你地名'); },
    again() { trip = null; saveTrip(null); state = 'wait'; build(); },
    quit() { unsub?.(); saveTrip(null); try { sessionStorage.removeItem(PLAY); } catch (e) {} return Promise.race([quitRoom(), new Promise((r) => setTimeout(r, 1500))]); },
  };
}
