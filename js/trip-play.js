/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 把「下一站」接到遊戲地圖：產生路線、算距離方向、拍照過關、放棄、組隊同步
  規則在 js/trip.js，房間在 js/room.js；畫面是 src/ui/NextStop.jsx，用 window.mituTrip 溝通，內容變了會送出 mitu-trip 事件
  兩種玩法同一套：平常探索（自動挑附近的古蹟）、地標任務（固定路線、看線索找，出發前由 src/pages/Team.jsx 存好）
*/
import { loadTrip, saveTrip, newTrip, pass, giveUp, current, nameOf, hints, wayTo, scoreOf, clean, slim, cluesOf, PTS } from './trip.js';
import { myRoom, watchRoom, patchRoom, quitRoom } from './room.js';
import { questById } from './quests.js';

const PAID = 'mitu-trip-paid', PLAY = 'mitu-play';
export const playMode = () => { try { return sessionStorage.getItem(PLAY) === 'quest' ? 'quest' : 'explore'; } catch (e) { return 'explore'; } };
const paid = (t) => { try { const p = JSON.parse(localStorage.getItem(PAID) || 'null'); return p?.t === t ? p.n : 0; } catch (e) { return 0; } };

export function createTrip({ getMe, places, oldOf, navigateTo, endNav, onAward, onEnd, onFinal, onRoute, toast }) {
  let trip = null, on = false, state = 'wait', unsub = null, room = null, alone = false, story = null;
  const opt = () => ({ oldOf });
  const tell = () => dispatchEvent(new Event('mitu-trip'));
  const share = () => { const r = myRoom(); if (r && trip) patchRoom(r.code, { trip: JSON.stringify(slim(trip)), stage: trip.idx }).catch(() => toast('連線不穩，隊友晚一點才會看到')); };
  // 還沒領的獎勵：自己拍過的、隊友拍過的都算大家的
  function award() {
    if (!trip) return;
    const from = paid(trip.t);
    try { localStorage.setItem(PAID, JSON.stringify({ t: trip.t, n: trip.log.length })); } catch (e) {}
    trip.log.slice(from).forEach((x) => {
      const s = trip.stops.find((y) => y.id === x.id);
      if (!s || x.r === 'skip') return;
      onAward(s, PTS[x.r] || 0, !!trip.q);
      if (trip.q) story = { name: s.n, text: s.d, src: s.src, piece: s.piece, no: trip.idx, total: trip.stops.length };
    });
    if (trip.log.length > from && !current(trip)) onEnd(trip, scoreOf(trip), room ? room.members.length : 1);
  }
  function set(next, { send = true } = {}) { trip = next; saveTrip(trip); state = trip ? 'on' : 'none'; award(); if (send) share(); onRoute(trip); tell(); }
  function build() {
    if (!on || state === 'on') return;
    if (!room && !alone && myRoom()) { state = 'wait'; tell(); return; } // 還在連房間，不要自己先排
    if (room && !room.isHost) { state = 'host'; tell(); return; } // 路線由房主的手機挑
    if (playMode() === 'quest') { state = 'none'; tell(); return; }
    const me = getMe();
    if (!me || !places().length) { state = 'wait'; tell(); return; }
    const t = newTrip(places(), me, opt());
    if (t) set(t); else { state = 'none'; tell(); }
  }
  function heard(r) { // 房間有變化
    room = r;
    let t = null;
    try { t = clean(JSON.parse(r.trip || 'null')); } catch (e) {}
    if (!t) { if (r.isHost && trip) share(); else { if (!r.isHost) { trip = null; saveTrip(null); state = 'wait'; onRoute(null); } build(); } return; }
    // 走得比較後面的算數；一樣後面就以房間為準
    if (trip && trip.t === t.t && trip.log.length > t.log.length) { share(); return; }
    if (JSON.stringify(slim(t)) === JSON.stringify(slim(trip))) return;
    const mates = trip && t.log.length > trip.log.length;
    set(t, { send: false });
    if (mates) { endNav(); toast(t.log.at(-1)?.r === 'skip' ? (t.q ? '隊友決定跳過上一站' : '隊友決定放棄上一站，路線換了') : '隊友拍到了，往下一站！'); }
  }
  return {
    begin() {
      on = true;
      const t = loadTrip();
      trip = t && !!t.q === (playMode() === 'quest') ? t : null;
      state = trip ? 'on' : 'wait';
      const r = myRoom();
      if (r) watchRoom(r.code, heard, () => { room = null; alone = true; toast('房間已經關閉，接下來各走各的'); build(); }).then((f) => { unsub = f; }).catch(() => { alone = true; toast('連不上房間，先自己走'); build(); });
      else build();
      onRoute(trip);
      tell();
    },
    moved() { if (!on) return; if (state === 'wait') build(); tell(); }, // 每次定位更新
    view() {
      if (!on) return null;
      const me = getMe(), kind = playMode(), q = trip?.q ? questById(trip.q) : null, s = current(trip), old = s && trip.q ? oldOf(s.id) : null;
      const list = trip ? trip.stops.map((x, i) => { // 主線：每一站走到哪了；還沒到的，任務只說線索標題，難度變高後先不說地名
        const r = trip.log.find((l) => l.id === x.id)?.r, done = i < trip.idx;
        return { no: i + 1, st: done ? (r === 'skip' ? 'skip' : 'done') : i === trip.idx ? 'now' : 'next', name: done ? x.n : i === trip.idx ? nameOf(trip) : trip.q ? x.t : trip.level ? '走到了才知道' : x.n };
      }) : [];
      const base = { kind, room: room ? room.members.length : 0, title: q ? q.name : '平常探索', story, list };
      if (state !== 'on') return { ...base, state };
      if (!s) return { ...base, state: 'end', score: scoreOf(trip), log: trip.log, final: q?.final && !trip.final ? { ...q.final, pieces: trip.stops.map((x) => x.piece) } : null };
      return { ...base, state: 'on', no: trip.idx + 1, total: trip.stops.length, level: trip.level, name: nameOf(trip), known: trip.q ? !!trip.hint : !trip.level || !!trip.hint,
        stop: old ? { ...s, img: old.src, old: true, label: old.label, credit: old.credit } : s, way: me ? wayTo(me, s) : null, hints: hints(trip), hint: trip.hint, clues: trip.q ? cluesOf(s) : [] };
    },
    target: () => (state === 'on' ? current(trip) : null),
    seeHint() { if (trip && !trip.hint) set({ ...trip, hint: 1 }); },
    go() { const s = current(trip); if (s) navigateTo(s.at, nameOf(trip) === s.n ? s.n : '下一站'); },
    pass(how) { endNav(); set(pass(trip, how === 'pass' && trip.q && trip.hint ? 'hint' : how)); },
    skip() {
      const me = getMe();
      if (!trip || !me) { toast('還沒抓到你的位置，等一下再試'); return; }
      endNav(); set(giveUp(trip, places(), me, opt()));
      toast(trip.q ? '跳過了，這一站沒有分數' : '換一條路線：會遠一點，也不會先告訴你地名');
    },
    closeStory() { story = null; tell(); },
    solve(ok) { if (!trip?.q || trip.final) return; set({ ...trip, final: ok ? 'ok' : 'skip' }); if (ok) onFinal(); },
    again() { trip = null; saveTrip(null); state = 'wait'; onRoute(null); build(); },
    quit() { on = false; trip = null; unsub?.(); saveTrip(null); try { sessionStorage.removeItem(PLAY); } catch (e) {} return Promise.race([quitRoom(), new Promise((r) => setTimeout(r, 1500))]); },
  };
}
