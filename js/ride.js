/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 搭捷運、搭公車的判斷（畫面在 src/ui/MovePanel.jsx，js/game.js 每次收到定位就呼叫）
  資料：data/game/metro.json（scripts/build-metro.py）— 車站位置來自 OpenStreetMap，站到站的行車時間來自交通部 TDX
  捷運：
    - 玩家在站附近按「進站」、下車後按「出站」：拿花的時間和官方行車時間比，太快（開車、高鐵）或太久都不算（judge）
    - 忘了按「進站」：手機在地下收不到定位、又從另一站出來，時間和速度也對得上，就自動算（metroWatch）
  公車：路上到處都是，定位分不出公車和汽車，所以要在車上拍一張車內照片，之後 90 分鐘內坐的路程才算
  單車：玩家自己選，兩次定位之間照距離算，超過時速 25 公里不算；騎的時候照樣能探索，但不算步數
  存檔：mitu-move { k 'mrt'|'bus'|'bike'|'car'（開車：只能看，不累積）, t 開始的時間, from 進哪一站 }，走路就沒有這一筆；mitu-ride 上一個經過的車站
*/
export const STATION_M = 300;                // 離車站多近可以按進站、出站（大站的出口離站中心很遠）
const PASS_M = 180, OFF_M = 450;             // 自動判斷用：多近算經過車站；離路線多遠算「不在捷運上」
export const BUS_MIN = 90, BUS_MAX_M = 40000; // 一張車內照片能用多久、最多算多遠
const MOVE = 'mitu-move', LAST = 'mitu-ride';
const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const write = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) {} };

const M = 111320, dist = (a, b) => Math.hypot((a[0] - b[0]) * M * Math.cos((a[1] * Math.PI) / 180), (a[1] - b[1]) * M);
function toSeg(p, a, b) { // 點到線段的距離
  const k = Math.cos((p[1] * Math.PI) / 180), ax = (a[0] - p[0]) * k, ay = a[1] - p[1], dx = (b[0] - a[0]) * k, dy = b[1] - a[1], L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
  return Math.hypot(ax + dx * t, ay + dy * t) * M;
}

/* ---------- 現在怎麼移動 ---------- */
export function getRide(now = Date.now()) {
  const x = read(MOVE);
  if (!x || !['mrt', 'bus', 'bike', 'car'].includes(x.k) || (x.k === 'mrt' && !Number.isInteger(x.from))) return { k: 'walk' };
  return now - x.t < (x.k === 'bus' ? BUS_MIN : x.k === 'car' || x.k === 'bike' ? 360 : 180) * 60000 ? x : { k: 'walk' }; // 忘了下車：公車 90 分鐘、捷運 3 小時、單車和開車 6 小時後自動變回走路
}
export const setRide = (x) => write(MOVE, x);

/* ---------- 捷運路網 ---------- */
export function metroNet({ s, e }) {
  const at = s.map((x) => [x[1], x[2]]), next = s.map(() => []);
  for (const [a, b, sec] of e) { const m = dist(at[a], at[b]); next[a].push([b, sec, m]); next[b].push([a, sec, m]); }
  return {
    name: (i) => s[i][0], colors: (i) => (s[i][3] || '').split(',').filter(Boolean),
    find: (name) => s.findIndex((x) => x[0] === name),
    nearest(p) { let i = -1, d = Infinity; at.forEach((q, j) => { const v = dist(p, q); if (v < d) { d = v; i = j; } }); return { i, d }; },
    off: (p) => e.reduce((m, [a, b]) => (Math.min(Math.abs(at[a][1] - p[1]), Math.abs(at[b][1] - p[1])) > 0.05 ? m : Math.min(m, toSeg(p, at[a], at[b]))), Infinity),
    trip(from, to) { // 搭過去最快要多久、沿著路線多遠；沒有相連回傳 null
      const best = new Map([[from, 0]]), open = [[0, from, 0]];
      while (open.length) {
        open.sort((x, y) => y[0] - x[0]);
        const [sec, i, m] = open.pop();
        if (i === to) return { sec, m };
        if (sec > best.get(i)) continue;
        for (const [j, w, d] of next[i]) if (sec + w < (best.get(j) ?? Infinity)) { best.set(j, sec + w); open.push([sec + w, j, m + d]); }
      }
      return null;
    },
    hop(from, n) { let i = from, was = -1; while (n-- > 0) { const to = next[i].find(([j]) => j !== was); if (!to) break; was = i; i = to[0]; } return i; }, // 往前坐幾站（展示模式用）
  };
}
// 進站、出站都按了：和官方行車時間比。walked：這段時間手機量到用走的多遠
export function judge(net, from, to, sec, walked = 0) {
  const name = net.name(to);
  if (from === to) return { no: `定位還在「${name}」，走到要下車的站外面再按一次` };
  const t = net.trip(from, to);
  if (!t) return { no: `「${net.name(from)}」和「${name}」不在同一個捷運系統` };
  const min = Math.max(1, Math.round(t.sec / 60)), real = Math.max(1, Math.round(sec / 60));
  if (sec < t.sec * 0.65) return { no: `搭捷運大約要 ${min} 分鐘，你只花了 ${real} 分鐘，這趟不能算` };
  if (sec > t.sec * 1.7 + 1200) return { no: `搭捷運大約 ${min} 分鐘，你花了 ${real} 分鐘，這趟不能算` }; // 多給 20 分鐘等車、轉乘、走出站
  if (walked > t.m * 0.6) return { no: '這段路看起來是用走的，已經算在走路裡了' };
  return { m: Math.round(t.m), from: net.name(from), to: name, min, real };
}
// 沒按進站的人：每次收到定位就呼叫，搭完一段回傳 { m, from, to }，沒有回傳 null
export function metroWatch(net) {
  let last = read(LAST), prev = 0; // last：{ i 站, t 最後在那一站的時間, p 那時的位置, gap 中間最長多久沒定位, n 站外移動幾次, off 其中幾次不在路線上 }
  return {
    last: () => last,
    reset() { last = null; write(LAST, null); },
    fix(p, now, kmh, acc = 0) {
      const wait = now - (prev || last?.t || now), x = net.nearest(p), i = x.d < PASS_M + Math.min(120, Math.max(0, acc - 30)) ? x.i : -1;
      prev = now;
      if (last) last.gap = Math.max(last.gap || 0, wait);
      if (i < 0) { if (last && kmh > 15) { last.n = (last.n || 0) + 1; if (net.off(p) > OFF_M) last.off = (last.off || 0) + 1; } return null; }
      const was = last;
      if (was?.i === i) { was.t = now; was.p = p; was.gap = 0; was.n = was.off = 0; return null; }
      last = { i, t: now, p, gap: 0, n: 0, off: 0 };
      write(LAST, last);
      if (!was || !(was.gap > 45000)) return null;               // 一路都有定位：分不出是不是開車
      const sec = (now - was.t) / 1000, v = sec > 0 ? (dist(was.p || p, p) / sec) * 3.6 : 0;
      if (v < 16 || (was.n >= 2 && was.off / was.n > 0.3)) return null; // 走路、騎車的速度，或中間開到別的路上去了
      const r = judge(net, was.i, i, sec);
      return r.no ? null : r;
    },
  };
}

/* ---------- 單車：兩次定位之間算多遠。太慢是定位飄移，太快不是單車，隔太久沒定位的不補 ---------- */
export function bikeLeg(d, sec) {
  if (d < 1 || !(sec > 0) || sec > 180) return 0;
  const v = (d / sec) * 3.6;
  return v >= 3 && v <= 28 ? d : 0; // 上限 25，留一點定位誤差
}

/* ---------- 公車：照片通過之後，兩次定位之間算多遠 ---------- */
export function busLeg(d, sec, used) {
  if (d < 1 || !(sec > 0) || used + d > BUS_MAX_M) return 0;
  const v = (d / sec) * 3.6;
  return d <= 500 ? (v <= 110 ? d : 0) : v >= 8 && v <= 90 ? d : 0; // 手機放口袋一陣子沒定位：速度像公車就補算直線距離
}
