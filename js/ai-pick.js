/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — AI 推薦（主頁左下角的 AI 按鈕）：把店家分類，照興趣挑出適合的店家和地標任務
  - 全部在這支手機上算：興趣、位置、去過哪裡都不會傳出去，沒有網路也能用
  - 分類：sortPlace() 先看店家類別，再看店名（類別寫「餐廳」、店名有「咖啡」的，兩邊都算）；要調整就改 LIKES
  - 挑選：pickPlaces() 每個地方算分數（興趣、遠近、去過沒、現在的時段、平常愛去哪一類、老店、優惠），
    一次挑一個，已經挑很多的那一類會扣分，太靠近的也跳過，才不會全部擠在一起、都是同一種
  - why 是推薦的理由，只寫資料裡查得到的事
*/
const SHOP = (k) => k === 'oldshop' || k === 'shop';
// t：看類別；n：看店名；q：地標任務的主題；hot：這幾個小時特別適合
export const LIKES = [
  { id: 'food', name: '吃飯小吃', t: /餐廳|小吃|熟食|美食|早餐|便當|麵|飯/, n: /麵|飯|粥|餃|滷|鍋|便當|小吃|食堂|餐館|早餐/, hot: [11, 12, 13, 17, 18, 19, 20], say: '現在吃正好' },
  { id: 'cafe', name: '咖啡茶飲', t: /咖啡|飲料|茶|果汁/, n: /咖啡|珈琲|coffee|caf[eé]|茶|冰室/i, hot: [9, 10, 14, 15, 16], say: '現在喝正好' },
  { id: 'sweet', name: '甜點烘焙', t: /糕|餅|甜點|糖果|冰品|麵包|烘焙/, n: /甜點|蛋糕|烘焙|麵包|餅舖|餅店|豆花|冰店|剉冰/, hot: [14, 15, 16, 20, 21], say: '點心時間剛好' },
  { id: 'fresh', name: '食材雜貨', t: /蔬果|水果|海產|肉舖|雜貨|市場|食材/, n: /水果|青果|雜貨|柑仔店|市場/, hot: [8, 9, 10, 11], say: '早上最新鮮' },
  { id: 'book', name: '書店文具', t: /書|文具/, n: /書店|書局|書坊|文具/ },
  { id: 'art', name: '手作藝術', t: /工藝|藝術|布行|裁縫|樂器|攝影|手作|服飾/, n: /工藝|手作|陶|木工|藝廊|藍染|畫室/ },
  { id: 'old', name: '懷舊老店', t: /老件|中藥|藥房|鐘錶|五金|宗教|^店家/, n: /老店|古早|老牌|古物/, aged: true },
  { id: 'fun', name: '花草玩具', t: /花店|玩具|花藝|植栽/, n: /花坊|花藝|花店|玩具|模型/ },
  { id: 'faith', name: '廟宇教堂', place: true, t: /寺廟|教堂|祠堂|書院/, q: /廟宇|教堂|宗祠/ },
  { id: 'house', name: '老屋戲院', place: true, t: /宅第|學校|戲劇院|官邸|衙署|牌坊|集會堂|銀行|醫院|商店/, q: /老屋|洋樓|校舍|戲院|牌坊/ },
  { id: 'rail', name: '鐵道工廠', place: true, t: /車站|產業/, q: /鐵道|產業/ },
  { id: 'fort', name: '城門老橋', place: true, t: /關塞|城郭|古戰場|橋樑|燈塔|堤閘/, q: /城門|老橋|燈塔/ },
];
export const likeById = (id) => LIKES.find((l) => l.id === id);
export const cleanLikes = (list) => (Array.isArray(list) ? LIKES.map((l) => l.id).filter((id) => list.includes(id)) : []);

// 一個地方屬於哪些分類（店家至少一類；古蹟對到的才有）
export function sortPlace({ k = '', n = '', t = '', o = 0 }) {
  const kind = t.replace(/・?\d{4} 年開業$/, ''), year = +(/(\d{4}) 年開業/.exec(t) || [])[1];
  if (k === 'heritage') return LIKES.filter((l) => l.place && l.t.test(kind)).map((l) => l.id);
  if (!SHOP(k)) return [];
  const shops = LIKES.filter((l) => !l.place), hit = shops.filter((l) => l.t.test(kind) || l.n.test(n) || (l.aged && (o || (year && year < 1980)))).map((l) => l.id);
  return hit.length ? hit : ['fun']; // 店家自己填的類別對不到：先放「花草玩具」這一格，不會漏掉
}

export function distM([a, b], [c, d]) {
  const r = Math.PI / 180, x = (c - a) * r * Math.cos(((b + d) / 2) * r), y = (d - b) * r;
  return Math.hypot(x, y) * 6371000;
}
export const walkMin = (m) => Math.max(1, Math.round((m * 1.3) / 75)); // 直線距離估走路時間：路會繞，抓 1.3 倍

/*
  items：地圖上的地點（GeoJSON）；at：現在位置；likes：選的興趣；seen：去過的 id；taste：{ 分類: 去過幾次 }；hour：現在幾點
  回傳 [{ f, d, like, why }]，分數高的在前面
*/
export function pickPlaces(items, { at, likes, seen = new Set(), taste = {}, hour = new Date().getHours(), max = 24, gap = 60 }) {
  const want = new Set(likes), all = [];
  const box = 0.2; // 約 20 公里以內才看
  for (const f of items) {
    const g = f.geometry.coordinates;
    if (Math.abs(g[0] - at[0]) > box || Math.abs(g[1] - at[1]) > box) continue;
    const mine = sortPlace(f.properties).filter((id) => want.has(id));
    if (mine.length) all.push({ f, d: distM(at, g), mine });
  }
  // 從走得到的開始找，不夠 10 個才往外
  let near = [], reach = 0;
  for (reach of [700, 1200, 2500, 6000, 20000]) { near = all.filter((o) => o.d <= reach); if (near.length >= 10) break; }
  const visits = Object.values(taste).reduce((a, n) => a + n, 0) || 1;
  for (const o of near) {
    const p = o.f.properties, l = o.mine.map(likeById);
    o.fresh = !seen.has(p.id); o.now = l.find((x) => x.hot?.includes(hour)); o.year = +(/(\d{4}) 年開業/.exec(p.t || '') || [])[1] || 0;
    o.s = 1 - o.d / reach + (o.fresh ? 0.35 : 0) + (p.k === 'shop' ? 0.5 : 0) + (p.i === 'shopc' ? 0.3 : 0) + (p.o ? 0.2 : 0) + (o.now ? 0.2 : 0) + (p.d ? 0.1 : 0) + (o.mine.length - 1) * 0.15
      + Math.max(...o.mine.map((id) => (taste[id] || 0) / visits)) * 0.3;
  }
  const out = [], count = {};
  while (out.length < max && near.length) {
    let best = null, top = -Infinity;
    for (const o of near) { const s = o.s - Math.min(...o.mine.map((id) => count[id] || 0)) * 0.12; if (s > top) { top = s; best = o; } }
    near.splice(near.indexOf(best), 1);
    if (out.some((o) => distM(o.f.geometry.coordinates, best.f.geometry.coordinates) < gap)) continue;
    const like = best.mine.slice().sort((a, b) => (count[a] || 0) - (count[b] || 0))[0], p = best.f.properties;
    count[like] = (count[like] || 0) + 1;
    out.push({ f: best.f, d: best.d, like,
      why: p.i === 'shopc' ? '有優惠券' : best.year && best.year < 1980 ? `${best.year} 年開到現在` : best.now ? best.now.say : best.fresh ? '還沒去過' : '再去一次也不錯' });
  }
  return out;
}

// 離一條路線多近（公尺）
function offRoute(p, path) {
  const kx = 111320 * Math.cos((p[1] * Math.PI) / 180), ky = 111320;
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const ax = (path[i - 1][0] - p[0]) * kx, ay = (path[i - 1][1] - p[1]) * ky, dx = (path[i][0] - p[0]) * kx - ax, dy = (path[i][1] - p[1]) * ky - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(ax + dx * t, ay + dy * t));
  }
  return best;
}
/*
  地標任務：主題對得上興趣、沿路有你喜歡的店家、離你近、還沒完成的排前面
  回傳 [{ q, d, why }]
*/
export function pickQuests(quests, { at, likes, items, done = {}, max = 3 }) {
  const want = likes.map(likeById), shops = want.filter((l) => !l.place).map((l) => l.id);
  return quests.filter((q) => q.ready).map((q) => ({ q, d: distM(at, q.stops[0].at) })).sort((a, b) => a.d - b.d).slice(0, 8).map((o) => {
    const { q } = o, theme = want.find((l) => l.q?.test(q.name)), path = q.route?.length > 1 ? q.route : q.stops.map((s) => s.at), [x, y] = q.stops[0].at, n = {};
    if (shops.length) for (const f of items) {
      const g = f.geometry.coordinates;
      if (Math.abs(g[0] - x) > 0.03 || Math.abs(g[1] - y) > 0.03 || !SHOP(f.properties.k)) continue;
      const hit = sortPlace(f.properties).filter((id) => shops.includes(id));
      if (hit.length && offRoute(g, path) < 120) for (const id of hit) n[id] = (n[id] || 0) + 1;
    }
    const [like, many] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || ['', 0];
    const s = (theme ? 1 : 0) + Math.min(1, many / 6) - o.d / 6000 - (done[q.id] ? 0.8 : 0);
    return { ...o, s, why: [theme && `你喜歡${theme.name}`, many && `沿路有 ${many} 間${likeById(like).name}`].filter(Boolean).join('・') || (o.d < 3000 ? '離你不遠' : '下次可以去走走') };
  }).sort((a, b) => b.s - a.s).slice(0, max).map(({ q, d, why }) => ({ q, d, why }));
}
