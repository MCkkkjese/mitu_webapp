/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 搭捷運、搭公車的判斷（畫面在 src/ui/MovePanel.jsx，js/game.js 每次收到定位就呼叫）
  捷運：看定位。離開一個車站、又在另一個車站出現，時間和距離像搭車，就算這兩站之間的路程
    - 車站和路線順序：data/game/metro.json（OpenStreetMap，scripts/build-metro.py），站到站走最短的路線，可以轉乘
    - 地下沒有訊號、手機放口袋都沒關係，只看上車站和下車站
    - 沒按「捷運」也會自動判斷，但中間要真的有一段收不到定位（在地下），才不會把沿著捷運開車的人算進來；高架路段要自己按「捷運」
  公車：路上到處都是，定位分不出公車和汽車，所以要在車上拍一張車內照片，之後 90 分鐘內坐的路程才算
  存檔：mitu-move { k 'walk'|'mrt'|'bus', t 選的時間 }、mitu-ride 上一個經過的車站（關掉再打開也接得上）
*/
const STATION_M = 180, OFF_M = 450;          // 離車站多近算在站內；離路線多遠算「不在捷運上」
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

/* ---------- 交通方式 ---------- */
export function getMove(now = Date.now()) {
  const x = read(MOVE);
  if (!x || !['mrt', 'bus'].includes(x.k)) return 'walk';
  return now - x.t < (x.k === 'bus' ? BUS_MIN : 180) * 60000 ? x.k : 'walk'; // 忘了切回來：公車 90 分鐘、捷運 3 小時後自動變回走路
}
export const setMove = (k, now = Date.now()) => write(MOVE, k === 'walk' ? null : { k, t: now });

/* ---------- 捷運 ---------- */
export function metroNet({ s, e }) {
  const at = s.map((x) => [x[1], x[2]]), next = s.map(() => []);
  for (const [a, b] of e) { const d = dist(at[a], at[b]); next[a].push([b, d]); next[b].push([a, d]); }
  return {
    name: (i) => s[i][0],
    near(p, r) { let best = -1, bd = r; at.forEach((q, i) => { if (Math.abs(q[1] - p[1]) < 0.004) { const d = dist(p, q); if (d < bd) { bd = d; best = i; } } }); return best; },
    off: (p) => e.reduce((m, [a, b]) => (Math.min(Math.abs(at[a][1] - p[1]), Math.abs(at[b][1] - p[1])) > 0.05 ? m : Math.min(m, toSeg(p, at[a], at[b]))), Infinity),
    path(from, to) { // 沿著路線最短多遠；沒有相連回傳 0
      const best = new Map([[from, 0]]), open = [[0, from]];
      while (open.length) {
        open.sort((x, y) => y[0] - x[0]);
        const [d, i] = open.pop();
        if (i === to) return d;
        if (d > best.get(i)) continue;
        for (const [j, w] of next[i]) if (d + w < (best.get(j) ?? Infinity)) { best.set(j, d + w); open.push([d + w, j]); }
      }
      return 0;
    },
  };
}
// 每次收到定位就呼叫：搭完一段回傳 { m 公尺, from, to }，沒有回傳 null
export function metroWatch(net) {
  let last = read(LAST), prev = 0; // last：{ i 站, t 最後在那一站的時間, p 那時的位置, gap 中間最長多久沒定位, n 站外移動幾次, off 其中幾次不在路線上 }
  return {
    reset() { last = null; write(LAST, null); },
    fix(p, now, kmh, acc = 0, chosen = false) {
      const wait = now - (prev || last?.t || now), i = net.near(p, STATION_M + Math.min(120, Math.max(0, acc - 30)));
      prev = now;
      if (last) last.gap = Math.max(last.gap || 0, wait);
      if (i < 0) { if (last && kmh > 15) { last.n = (last.n || 0) + 1; if (net.off(p) > OFF_M) last.off = (last.off || 0) + 1; } return null; }
      const was = last;
      if (was?.i === i) { was.t = now; was.p = p; was.gap = 0; was.n = was.off = 0; return null; }
      last = { i, t: now, p, gap: 0, n: 0, off: 0 };
      write(LAST, last);
      if (!was) return null;
      const m = net.path(was.i, i), sec = (now - was.t) / 1000, v = sec > 0 ? (dist(was.p || p, p) / sec) * 3.6 : 0; // 用真的移動了多遠算速度
      if (m < 300 || sec > 3 * 3600 || v > 95) return null;
      if (was.n >= 2 && was.off / was.n > 0.3) return null;       // 中間開到別的路上去了
      if (v < (chosen ? 7 : 16)) return null;                    // 走路、騎車的速度；自己選了捷運的，把等車時間算進去放寬
      if (!chosen && !(was.gap > 45000)) return null;            // 沒選捷運又一路都有定位：分不出是不是開車
      return { m: Math.round(m), from: net.name(was.i), to: net.name(i) };
    },
  };
}

/* ---------- 公車：照片通過之後，兩次定位之間算多遠 ---------- */
export function busLeg(d, sec, used) {
  if (d < 1 || !(sec > 0) || used + d > BUS_MAX_M) return 0;
  const v = (d / sec) * 3.6;
  return d <= 500 ? (v <= 110 ? d : 0) : v >= 8 && v <= 90 ? d : 0; // 手機放口袋一陣子沒定位：速度像公車就補算直線距離
}
