/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 把「下一站」接到遊戲地圖：產生路線、算距離方向、拍照過關、放棄、組隊同步
  規則在 js/trip.js，房間在 js/room.js；畫面是 src/ui/NextStop.jsx，用 window.mituTrip 溝通，內容變了會送出 mitu-trip 事件
  兩種玩法同一套：平常探索（自動挑附近的古蹟）、地標任務（固定路線、看線索找，出發前由 src/pages/Team.jsx 存好）
*/
import { loadTrip, saveTrip, newTrip, pass, giveUp, current, nameOf, hints, wayTo, scoreOf, clean, slim, cluesOf, quizOf, PTS, FINAL_BONUS, goalOf, resultOf } from './trip.js';
import { myRoom, watchRoom, patchRoom, patchRoomIf, quitRoom, stepOut } from './room.js';
import { questById, distM } from './quests.js';
import { ROLES, holders, roleNames, drawRoles, lateRole } from './roles.js';

const PAID = 'mitu-trip-paid', PLAY = 'mitu-play', DONE = 'mitu-trip-done', NOW = 'mitu-room-now';
const num = (n) => Number.isInteger(n) && n > 0 && n < 1e6;
// 出發時先把房間裡有誰、各是什麼角色記在這支手機，進遊戲不用等連線就知道自己是誰
export function keepCrew(r) { try { if (r) sessionStorage.setItem(NOW, JSON.stringify({ code: r.code, uid: r.uid, isHost: r.isHost, mode: r.mode, members: r.members, who: r.who, seats: r.seats })); else sessionStorage.removeItem(NOW); } catch (e) {} }
export function crewNow() { try { const r = JSON.parse(sessionStorage.getItem(NOW) || 'null'); return r?.code && r.code === myRoom()?.code && Array.isArray(r.members) ? r : null; } catch (e) { return null; } }
export const playMode = () => { try { return sessionStorage.getItem(PLAY) === 'quest' ? 'quest' : 'explore'; } catch (e) { return 'explore'; } };
const paid = (t) => { try { const p = JSON.parse(localStorage.getItem(PAID) || 'null'); return p?.t === t ? p.n : 0; } catch (e) { return 0; } };

export function createTrip({ getMe, places, oldOf, navigateTo, endNav, onAward, onEnd, onFinal, onRoute, onEvent = () => {}, onDone = () => null, isSim = () => false, onDemo = () => {}, toast }) {
  let trip = null, on = false, state = 'wait', unsub = null, room = null, alone = false, story = null, seen = {}, told = { k: '', t: 0 }, result = null, theirs = {}, tries = 0, synced = false; // theirs：房間裡現在寫的狀態；synced：看過房間裡的進度了
  // who：抽到的角色；demo：展示模式大家在哪。都跟進度放同一格，n 越大越新
  // who.k：第幾次抽；who.off：按了退出的房主（規則不能把自己從房間拿掉，記在這裡）；seats：每個角色幾個人
  let seats = null, who = { n: 0, by: '', m: {}, k: 0, off: [] }, demo = null, demoT = 0, again = 0, helped = -1;
  const crew = () => (room?.members || []).map((m) => (ROLES[who.m[m.id]] ? { ...m, role: who.m[m.id] } : m));
  const at = (p) => (Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && p[0] > 117 && p[0] < 123 && p[1] > 20 && p[1] < 27 ? p : null);
  // 展示模式由誰帶路：引路師；平常探索沒有角色，就是房主
  const lead = () => { const h = demo && room && hold(); return !!demo && !!room && (h ? crew().find((m) => h[m.id]?.includes('nav'))?.id === room.uid : room.isHost); };
  // 位置、狀態這種小事：雲端的進度比我新就不寫，等一下就會收到
  const soft = () => { const mine = slim(trip), n = who.n; return patchRoomIf(room.code, (d) => { let r = null; try { r = JSON.parse(d.trip || 'null'); } catch (e) {} return !(r?.t === mine.t && (r.idx > mine.idx || (r.who?.n || 0) > n || (r.idx === mine.idx && ((r.quiz && !mine.quiz) || (r.hint && !mine.hint))))); }, { trip: pack(), stage: trip.idx }).catch(() => {}); };
  const later = () => { if (!again) again = setTimeout(() => { again = 0; if (room && trip) soft(); }, 200 + Math.random() * 500); };
  function demoTick() { // 房主沒開定位：全隊跟著走（位置是展示用的假位置，不是真的）
    const p = getMe();
    if (!on || !room || !trip || !synced || !p || !isSim() || room.members.filter((m) => !m.local).length < 2) return;
    if (!demo ? !room.isHost : !lead() || distM(p, demo.p) < 3) return;
    if (!demoT) demoT = setTimeout(() => { demoT = 0; const q = getMe(); if (!on || !room || !trip || !q || (demo && !lead())) return; demo = { n: (demo?.n || 0) + 1, p: q.map((x) => +x.toFixed(6)) }; soft(); tell(); }, demo ? 1200 : 0);
  }
  const opt = () => ({ oldOf });
  // 地標任務組隊：每支手機負責哪些角色（js/roles.js）。只有一支手機、或三個角色都是自己：null，畫面和單人一樣
  const hold = () => (trip?.q && room && room.members.filter((m) => !m.local).length > 1 ? holders(crew()) : null);
  const duty = () => { const r = hold()?.[room.uid]; return r && r.length < 3 ? r : null; };
  const tell = () => dispatchEvent(new Event('mitu-trip'));
  // 隊友狀態：只說「在路上／到附近了」和時間，不傳位置；跟路線放在同一格
  const mine = () => { const me = getMe(), s = current(trip); return me && s && wayTo(me, s).d <= 100 ? 'near' : 'way'; };
  const pack = () => { if (room) { told = { k: mine(), i: trip.idx, t: Date.now(), ...(result?.lion ? { l: result.lion.id } : {}) }; seen = { ...seen, [room.uid]: told }; } return JSON.stringify({ ...slim(trip), st: seen, ...(who.n ? { who } : {}), ...(seats ? { seats } : {}), ...(demo ? { demo } : {}) }); };
  function beat() { // 狀態變了馬上說，沒變每兩分鐘說一次
    if (!room || !trip || !synced || state !== 'on' || room.members.filter((m) => !m.local).length < 2) return;
    if (mine() === told.k && told.i === trip.idx && Date.now() - told.t < 120000) return;
    soft();
  }
  function hear(st) {
    if (!st || typeof st !== 'object') return;
    for (const m of room.members) { const x = st[m.id]; if (x && Number.isFinite(x.t) && x.t <= Date.now() + 60000 && x.t > (seen[m.id]?.t || 0)) seen[m.id] = { k: x.k === 'near' ? 'near' : 'way', i: x.i | 0, t: x.t, ...(/^[\w-]{1,30}$/.test(x.l) ? { l: x.l } : {}) }; }
    theirs = st;
  }
  // 過關後把自己遇到的獅仔告訴隊友（只有代號）。同時寫會互相蓋掉，發現不見了就再寫一次
  function tellLion() {
    if (!room || !result?.lion || room.members.filter((m) => !m.local).length < 2 || theirs[room.uid]?.l === result.lion.id || tries > 6) return;
    tries++;
    setTimeout(() => { if (room && trip && result?.lion && theirs[room.uid]?.l !== result.lion.id) patchRoom(room.code, { trip: pack(), stage: trip.idx }).catch(() => {}); }, 200 + Math.random() * 900);
  }
  function keepLions() { // 隊友的獅仔也存起來，房間關了還看得到
    if (!result) return;
    let more = false;
    for (const m of result.team) { const l = seen[m.id]?.l; if (!m.me && l && m.lion !== l) { m.lion = l; more = true; } }
    if (more) { result = { ...result }; try { localStorage.setItem(DONE, JSON.stringify(result)); } catch (e) {} }
  }
  const share = () => { const r = myRoom(); if (r && trip) patchRoom(r.code, { trip: pack(), stage: trip.idx }).catch(() => toast('連線不穩，隊友晚一點才會看到')); };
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
  // 真的全部結束了（有最後謎題的要解完或跳過）：算一次結算、給一次獅仔，存起來，重新打開也是同一份
  function settle() {
    result = null;
    if (!trip || current(trip) || (trip.q && questById(trip.q)?.final && !trip.final)) return;
    let old = null;
    try { old = JSON.parse(localStorage.getItem(DONE) || 'null'); } catch (e) {}
    if (old?.t === trip.t && Array.isArray(old.team)) { result = old; return; }
    result = resultOf(trip, room ? crew() : undefined, room?.uid);
    result.lion = onDone(result, trip) || null; tries = 0;
    try { localStorage.setItem(DONE, JSON.stringify(result)); } catch (e) {}
  }
  function set(next, { send = true } = {}) { trip = next; saveTrip(trip); state = trip ? 'on' : 'none'; award(); settle(); if (send) share(); onRoute(trip); tell(); }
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
    let raw = null;
    try { raw = JSON.parse(r.trip || 'null'); } catch (e) {}
    const w = raw?.who, off = (num(w?.n) && w.n >= who.n ? (Array.isArray(w.off) ? w.off : []) : who.off).map(String);
    r = { ...r, members: r.members.filter((m) => m.me || !off.includes(m.id)) };
    const before = duty(), gone = room?.members.filter((m) => !m.me && !r.members.some((x) => x.id === m.id)) || [];
    room = r;
    if (raw) hear(raw.st);
    const d = raw?.demo, swapped = num(w?.n) && w.n >= who.n && JSON.stringify(w) !== JSON.stringify(who);
    if (swapped) who = { n: w.n, by: String(w.by || '').slice(0, 40), k: w.k | 0, off, m: Object.fromEntries(r.members.filter((m) => ROLES[w.m?.[m.id]]).map((m) => [m.id, w.m[m.id]])) };
    if (raw?.seats && !seats) seats = Object.fromEntries(Object.keys(ROLES).map((k) => [k, Math.max(1, Math.min(5, raw.seats[k] | 0))]));
    if (!swapped && who.n && who.by === r.uid && !(w?.n >= who.n)) later(); // 同時有人寫，把我抽的蓋掉了：再寫一次
    if (num(d?.n) && at(d.p) && (d.n > (demo?.n || 0) || (d.n === demo?.n && !lead()))) { const first = !demo; demo = { n: d.n, p: d.p }; if (!lead() || !isSim()) onDemo(d.p, first); } else if (demo && lead() && !(d?.n >= demo.n)) later();
    // 退出又回來、或晚加入：補一個角色給自己，告訴大家
    if (trip?.q && who.k && raw?.t && (!who.m[r.uid] || who.off.includes(r.uid))) { who = { ...who, n: who.n + 1, by: r.uid, off: who.off.filter((x) => x !== r.uid), m: { ...who.m, [r.uid]: who.m[r.uid] || lateRole(r.members, who.m, r.uid) } }; setTimeout(later, 0); }
    keepCrew({ ...r, members: crew(), who, seats });
    const now = hold()?.[r.uid] || ['nav', 'memory', 'observe'], more = before && trip ? now.filter((x) => !before.includes(x)) : [];
    if (more.length && gone.length) toast(`${gone[0]?.name || '隊友'}離開了，你也要當${roleNames(more)}`, 6000);
    let t = null;
    try { t = clean(raw); } catch (e) {}
    synced ||= !!t || r.isHost;
    if (!t && !r.isHost && trip?.q && !raw?.t) { tell(); return; } // 任務的路線每支手機都有，等房主的進度時先照自己的顯示
    if (!t) { if (r.isHost && trip) share(); else { if (!r.isHost) { trip = null; saveTrip(null); state = 'wait'; onRoute(null); } build(); } return; }
    if (trip && trip.t === t.t && trip.idx === t.idx && ((trip.hint && !t.hint) || (trip.quiz && !t.quiz))) { t.hint ||= trip.hint; t.quiz ||= trip.quiz; later(); } // 看過的提示、答對的題目不會被蓋回去
    if (t.quiz && !trip?.quiz && trip?.idx === t.idx) toast(`解謎師答對了，這裡是${current(t)?.n}！${duty()?.includes('observe') ? '換你拍照' : ''}`, 4200);
    demoTick();
    if (isSim() && !demo && helped !== t.idx && current(t) && r.members.some((m) => !m.me && seen[m.id]?.k === 'near' && seen[m.id].i === t.idx)) { helped = t.idx; onDemo([current(t).at[0], current(t).at[1] - 0.0003], false); } // 我沒開定位、隊友走到了：跟著算到了
    // 走得比較後面的算數；一樣後面就以房間為準
    if (trip && trip.t === t.t && trip.log.length > t.log.length) { share(); return; }
    if (JSON.stringify(slim(t)) === JSON.stringify(slim(trip))) { keepLions(); tellLion(); tell(); return; }
    const mates = trip && t.log.length > trip.log.length;
    set(t, { send: false }); keepLions(); tellLion();
    if (mates) { endNav(); toast(t.log.at(-1)?.r === 'skip' ? (t.q ? '隊友決定跳過上一站' : '隊友決定放棄上一站，路線換了') : `${t.q ? '尋寶師 ' : ''}${r.members.find((m) => m.id === t.log.at(-1)?.by)?.name || '隊友'} ${t.q ? '拍到' : '找到'}第 ${t.log.length} 站了！${t.q ? '全隊' : '小組'} +${PTS[t.log.at(-1)?.r] || 0} 分`); }
  }
  // 每過一站全隊重抽：和進度同一次寫出去，每支手機一起換
  function redraw(next) {
    if (!hold() || !current(next)) return;
    who = { n: who.n + 1, by: room.uid, k: who.k + 1, off: who.off, m: drawRoles(crew().map((m) => ({ ...m, drawn: 1 })), seats) };
    keepCrew({ ...room, members: crew(), who, seats });
  }
  return {
    begin() {
      on = true;
      const t = loadTrip();
      trip = t && !!t.q === (playMode() === 'quest') ? t : null;
      state = trip ? 'on' : 'wait';
      const r = myRoom(), c = crewNow();
      if (c && trip) { room = c; if (num(c.who?.n) && c.who.m) who = { off: [], k: 1, ...c.who }; seats = c.seats || null; }
      if (r) watchRoom(r.code, heard, () => { room = null; alone = true; toast('房間已經關閉，接下來各走各的'); build(); }).then((f) => { unsub = f; }).catch(() => { alone = true; toast('連不上房間，先自己走'); build(); });
      else build();
      settle();
      onRoute(trip);
      tell();
    },
    moved() { if (!on) return; if (state === 'wait') build(); beat(); demoTick(); tell(); }, // 每次定位更新
    view() {
      if (!on) return null;
      const me = getMe(), kind = playMode(), q = trip?.q ? questById(trip.q) : null, s = current(trip), old = s && trip.q ? oldOf(s.id) : null;
      const list = trip ? trip.stops.map((x, i) => { // 主線：每一站走到哪了；還沒到的，任務只說線索標題，難度變高後先不說地名
        const l = trip.log.find((y) => y.id === x.id), r = l?.r, done = i < trip.idx;
        return { pts: done ? PTS[r] || 0 : i === trip.idx && trip.q && trip.hint ? PTS.hint : PTS.pass, by: l?.by || '', no: i + 1, st: done ? (r === 'skip' ? 'skip' : 'done') : i === trip.idx ? 'now' : 'next', name: done ? x.n : i === trip.idx ? nameOf(trip) : trip.q ? x.t : trip.level ? '走到了才知道' : x.n };
      }) : [];
      const finalPts = q?.final ? FINAL_BONUS : 0, team = (room?.members || []).map((m) => {
        const got = (trip?.log || []).filter((l) => l.by === m.id && l.r !== 'skip');
        return { id: m.id, name: m.name, me: m.me, local: m.local, roles: hold()?.[m.id] || null, found: got.length, score: got.reduce((a, l) => a + (PTS[l.r] || 0), 0), ...(m.me ? { k: mine(), t: 1 } : seen[m.id]) };
      });
      const base = { t: trip?.t || 0, roles: duty(), code: room?.code || '', demo: !!demo, turn: who.k, quiz: trip?.quiz || 0, kind, team, quest: trip?.q || '', goal: goalOf(trip), result, score: scoreOf(trip), max: list.length * PTS.pass + finalPts, finalPts, finalDone: trip?.final || '', room: room ? room.members.length : 0, title: q ? q.name : '平常探索', story, list };
      if (state !== 'on') return { ...base, state };
      if (!s) return { ...base, state: 'end', log: trip.log, final: q?.final && !trip.final ? { ...q.final, pieces: trip.stops.map((x) => x.piece) } : null };
      return { ...base, state: 'on', no: trip.idx + 1, total: trip.stops.length, level: trip.level, name: nameOf(trip), arrived: mine() === 'near' || (room?.members || []).some((m) => !m.me && seen[m.id]?.k === 'near' && seen[m.id].i === trip.idx), ask: duty() ? quizOf(trip) : null,
        known: trip.q ? !!(trip.hint || trip.quiz) : !trip.level || !!trip.hint,
        stop: old ? { ...s, img: old.src, old: true, label: old.label, credit: old.credit } : s, way: me ? wayTo(me, s) : null, hints: hints(trip), hint: trip.hint, clues: trip.q ? cluesOf(s) : [] };
    },
    roles: () => (on && state === 'on' && current(trip) ? duty() : null),
    following: () => !!demo && !lead(),
    solveQuiz() { if (trip?.q && !trip.quiz && current(trip)) { onEvent('quiz', current(trip).id); set({ ...trip, quiz: 1 }); } },
    target: () => (state === 'on' ? current(trip) : null),
    seeHint() { if (trip && !trip.hint) { if (trip.q) onEvent('hint', current(trip)?.id); set({ ...trip, hint: 1 }); } },
    go() { const s = current(trip); if (s) navigateTo(s.at, nameOf(trip) === s.n ? s.n : '下一站'); },
    pass(how) { const s = current(trip); endNav(); if (trip?.q && s) { onEvent(how === 'report' ? 'report' : 'pass', s.id); if (trip.idx === trip.stops.length - 1) onEvent('finish', trip.q); } const next = pass(trip, how === 'pass' && trip.q && trip.hint ? 'hint' : how, room?.uid); redraw(next); set(next); },
    skip() {
      const me = getMe();
      if (!trip || !me) { toast('還沒抓到你的位置，等一下再試'); return; }
      endNav(); if (trip.q && trip.idx === trip.stops.length - 1) onEvent('finish', trip.q);
      const next = giveUp(trip, places(), me, opt()); redraw(next); set(next);
      toast(trip.q ? '跳過了，這一站沒有分數' : '換一條路線：會遠一點，也不會先告訴你地名');
    },
    closeStory() { story = null; tell(); },
    solve(ok) { if (!trip?.q || trip.final) return; set({ ...trip, final: ok ? 'ok' : 'skip' }); if (ok) onFinal(); },
    again() { trip = null; saveTrip(null); state = 'wait'; onRoute(null); build(); },
    quit() {
      // 房主按退出、隊友還在：房間不關，隊友繼續玩，房主也能用代碼回來
      const stay = room?.isHost && trip && state === 'on' && current(trip) && room.members.filter((m) => !m.local).length > 1;
      if (stay) who = { ...who, n: who.n + 1, by: room.uid, off: [...new Set([...who.off, room.uid])], m: Object.fromEntries(Object.entries(who.m).filter(([k]) => k !== room.uid)) };
      const last = stay ? { trip: pack(), stage: trip.idx } : null, bye = () => (last ? stepOut(last) : quitRoom());
      on = false; keepCrew(null); clearTimeout(demoT); clearTimeout(again); trip = null; result = null; seen = {}; unsub?.(); saveTrip(null); try { sessionStorage.removeItem(PLAY); } catch (e) {} return Promise.race([bye(), new Promise((r) => setTimeout(r, 1500))]); },
  };
}
