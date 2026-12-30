/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — AI 推薦（主頁左下角的 AI 按鈕）：店家和地標任務分開推薦
  - 全部在這支手機上算：興趣、位置、打的字、去過哪裡都不會傳出去，沒有網路也能用
  - ⚠️ 這裡是規則和計分，還沒接語言模型。之後要接，只要把 readWish() 換成呼叫伺服器，回傳一樣的格式就好
  - SHOPS 店家種類、THEMES 地標任務主題；要加種類就加一行：
      t 看店家類別、n 看店名、say 使用者打字時會怎麼說、not 排除、hot 這幾個小時特別適合
  - sortPlace() 一個地方屬於哪幾種；readWish() 看懂一句話；pickPlaces() 挑店家；pickQuests() 挑地標任務
  - why 是推薦的理由，只寫資料裡查得到的事
*/
const isShop = (k) => k === 'oldshop' || k === 'shop';
export const SHOPS = [
  { id: 'noodle', g: 0, name: '麵食水餃', n: /麵(?!包|粉)|米粉|[粄板]條|米線|河粉|餛飩|水餃|鍋貼|餃/, say: /麵(?!包)|米粉|粄條|餛飩|餃/, hot: [11, 12, 13, 17, 18, 19], tip: '現在吃正好' },
  { id: 'rice', g: 0, name: '飯和便當', n: /飯(?![店糰])|便當|自助餐|排骨|雞腿|燴/, say: /飯(?![店糰])|便當|自助餐/, hot: [11, 12, 13, 17, 18, 19], tip: '現在吃正好' },
  { id: 'snack', g: 0, name: '台灣小吃', t: /小吃|熟食|美食/, n: /小吃|肉圓|臭豆腐|蚵|滷味|碗粿|粽|潤餅|鹹酥雞|鹽酥|雞排|羹|米糕|黑輪|甜不辣/, say: /小吃|夜市|肉圓|臭豆腐|蚵仔|滷味|碗粿|粽|雞排|鹹酥雞|羹|古早味/, hot: [15, 16, 17, 18, 19, 20, 21], tip: '現在吃正好' },
  { id: 'early', g: 0, name: '早餐店', n: /早餐|早點|早午餐|豆漿|蛋餅|飯糰|brunch|三明治|吐司|漢堡/i, say: /早餐|早點|早午餐|豆漿|蛋餅|飯糰|brunch|三明治|漢堡/i, hot: [6, 7, 8, 9, 10], tip: '早餐時間剛好' },
  { id: 'pot', g: 0, name: '火鍋燒烤', n: /火鍋|涮|鍋物|小鍋|砂鍋|燒烤|烤肉|串燒|鐵板|羊肉爐|薑母鴨|燒肉|搶鍋/, say: /火鍋|鍋物|涮|燒烤|烤肉|串燒|鐵板|羊肉爐|薑母鴨/, hot: [17, 18, 19, 20, 21], tip: '現在吃正好' },
  { id: 'japan', g: 0, name: '日式料理', n: /壽司|丼|日式|日本|居酒屋|拉麵|和食|食堂|定食|烏龍/, say: /日式|日本|壽司|丼|拉麵|居酒屋|定食/, hot: [11, 12, 13, 17, 18, 19, 20], tip: '現在吃正好' },
  { id: 'world', g: 0, name: '異國料理', n: /泰式|泰國|越南|義大利|義式|披薩|比薩|pizza|韓|印度|墨西哥|牛排|美式|法式|餐酒/i, say: /異國|泰式|泰國|越南|義大利|披薩|比薩|pizza|韓式|韓國|印度|牛排|西餐|美式/i, hot: [11, 12, 13, 17, 18, 19, 20], tip: '現在吃正好' },
  { id: 'veg', g: 0, name: '素食蔬食', n: /素食|蔬食|全素|素[菜華香緣園]|健康素/, say: /素|蔬食|吃菜/, hot: [11, 12, 13, 17, 18], tip: '現在吃正好' },
  { id: 'food', g: 0, name: '各式餐廳', t: /餐廳|^飯|餐飲/, say: /餐廳|吃飯|吃東西|好吃|肚子餓|午餐|晚餐|宵夜|美食|聚餐/, hot: [11, 12, 13, 17, 18, 19, 20], tip: '現在吃正好' },
  { id: 'cafe', g: 1, name: '咖啡店', t: /咖啡/, n: /咖啡|珈琲|coffee|caf[eé]/i, say: /咖啡|coffee|caf[eé]|下午茶|坐一下|休息|看書/i, hot: [9, 10, 14, 15, 16], tip: '現在喝正好' },
  { id: 'drink', g: 1, name: '手搖飲料', t: /飲料|果汁/, n: /手搖|飲料|果汁|奶茶|紅茶|珍珠|冬瓜茶|青草茶/, say: /飲料|手搖|奶茶|珍奶|果汁|紅茶|綠茶|冬瓜茶|青草茶|口渴|喝的/, hot: [13, 14, 15, 16, 17], tip: '現在喝正好' },
  { id: 'tea', g: 1, name: '茶行茶館', t: /茶行|茶葉/, n: /茶行|茶莊|茶葉|茶館|茗茶|茶坊/, say: /茶行|茶葉|茶莊|茶館|泡茶|買茶/ },
  { id: 'bread', g: 1, name: '麵包蛋糕', t: /麵包|烘焙|甜點/, n: /麵包|烘焙|bakery|蛋糕|西點|甜點/i, say: /麵包|蛋糕|烘焙|甜點|甜的|西點|點心/, hot: [14, 15, 16, 17], tip: '點心時間剛好' },
  { id: 'ice', g: 1, name: '冰品豆花', t: /冰品/, n: /冰(?!箱)|豆花|雪花|粉圓/, say: /冰|豆花|好熱|消暑/, hot: [12, 13, 14, 15, 16, 20, 21], tip: '現在吃正涼快' },
  { id: 'gift', g: 1, name: '糕餅伴手禮', t: /餅舖|糖果/, n: /餅|糕(?!點)|鳳梨酥|麻糬|名產|伴手|蜜餞|花生糖|麵茶/, not: /蛋糕|餅乾|蛋餅|潤餅/, say: /伴手禮|名產|土產|糕餅|喜餅|鳳梨酥|麻糬|送禮|蜜餞|糖果/ },
  { id: 'fresh', g: 2, name: '蔬果生鮮', t: /蔬果|水果|海產|肉舖|市場|食材/, n: /水果|青果|海產|市場/, say: /水果|蔬菜|菜市場|市場|海鮮|海產|買菜|生鮮|肉舖/, hot: [7, 8, 9, 10, 11], tip: '早上最新鮮' },
  { id: 'book', g: 2, name: '書店', t: /書/, n: /書店|書局|書坊|書房/, say: /書店|書局|買書|二手書|漫畫/ },
  { id: 'pen', g: 2, name: '文具', t: /文具/, n: /文具|筆墨/, say: /文具|鋼筆|筆記本|卡片/ },
  { id: 'art', g: 2, name: '工藝藝術', t: /工藝|藝術|手作/, n: /工藝|手作|陶|木工|藝廊|藍染|畫室|雕刻/, say: /工藝|手作|藝術|陶|木工|藝廊|藍染|畫|雕刻|diy/i },
  { id: 'cloth', g: 2, name: '布料衣服', t: /布行|裁縫|服飾/, n: /布行|布莊|裁縫|旗袍|服飾/, say: /布|裁縫|衣服|旗袍|服飾|改衣/ },
  { id: 'music', g: 2, name: '樂器攝影', t: /樂器|攝影/, n: /樂器|琴|照相|攝影|相館/, say: /樂器|吉他|鋼琴|相機|攝影|照相|拍照|底片/ },
  { id: 'flower', g: 2, name: '花店', t: /花店|花藝|植栽/, n: /花坊|花藝|(?<!豆)花店|園藝/, say: /花店|買花|花束|植物|盆栽|鮮花/ },
  { id: 'toy', g: 2, name: '玩具模型', t: /玩具/, n: /玩具|模型|公仔/, say: /玩具|模型|公仔|小孩|小朋友|孩子/ },
  { id: 'herb', g: 2, name: '中藥青草', t: /中藥|藥房/, n: /中藥|藥行|參藥|青草(?!茶)/, say: /中藥|藥房|藥行|青草|養生/ },
  { id: 'old', g: 2, name: '懷舊老店', t: /老件|鐘錶|五金|宗教|雜貨|^店家/, n: /老店|古早|老牌|古物|柑仔店|佛具/, aged: true, say: /老店|懷舊|復古|古早|古董|老東西|柑仔店|雜貨|鐘錶|佛具|長輩|阿公|阿嬤/ },
];
export const GROUPS = ['吃的', '喝的和甜的', '逛的'];
export const THEMES = [
  { id: 'q_temple', name: '廟宇', t: /寺廟/, q: /廟宇/, say: /廟|媽祖|拜拜|土地公|城隍|宮/ },
  { id: 'q_church', name: '教堂', t: /教堂/, q: /教堂/, say: /教堂|教會/ },
  { id: 'q_hall', name: '宗祠書院', t: /祠堂|書院/, q: /宗祠/, say: /宗祠|祠堂|書院/ },
  { id: 'q_japan', name: '日式老屋', t: /宅第/, q: /日式/, say: /日式|日本|老屋|老房子|宿舍/ },
  { id: 'q_house', name: '老洋樓', t: /官邸|衙署|銀行|醫院|機關/, q: /洋樓/, say: /洋樓|老屋|老房子|官邸/ },
  { id: 'q_school', name: '老校舍', t: /學校/, q: /校舍/, say: /學校|校舍|校園/ },
  { id: 'q_show', name: '老戲院', t: /戲劇院|集會堂/, q: /戲院/, say: /戲院|電影|劇場/ },
  { id: 'q_rail', name: '鐵道車站', t: /車站/, q: /鐵道/, say: /鐵道|火車|車站|鐵路/ },
  { id: 'q_work', name: '老工廠', t: /產業/, q: /產業/, say: /工廠|產業|糖廠|酒廠|倉庫/ },
  { id: 'q_fort', name: '城門砲台', t: /關塞|城郭|古戰場/, q: /城門|砲台/, say: /城門|砲台|砲臺|古城|城牆|打仗/ },
  { id: 'q_bridge', name: '老橋', t: /橋樑|堤閘/, q: /老橋/, say: /橋/ },
  { id: 'q_arch', name: '牌坊燈塔', t: /牌坊|燈塔/, q: /牌坊|燈塔/, say: /牌坊|燈塔|看海/ },
];
const ALL = [...SHOPS, ...THEMES];
export const likeById = (id) => ALL.find((l) => l.id === id);
export const listOf = (mode) => (mode === 'quest' ? THEMES : SHOPS);
export const cleanLikes = (list, mode = 'shop') => (Array.isArray(list) ? listOf(mode).map((l) => l.id).filter((id) => list.includes(id)) : []);

// 一個地方屬於哪幾種（店家至少一種；古蹟對到主題的才有）
export function sortPlace({ k = '', n = '', t = '', o = 0 }) {
  const kind = t.replace(/・?\d{4} 年開業$/, ''), year = +(/(\d{4}) 年開業/.exec(t) || [])[1];
  if (k === 'heritage') return THEMES.filter((l) => l.t.test(kind)).map((l) => l.id);
  if (!isShop(k)) return [];
  const hit = SHOPS.filter((l) => l.t?.test(kind) || (l.n?.test(n) && !l.not?.test(n)) || (l.aged && (o || (year && year < 1980)))).map((l) => l.id);
  if (/糕餅/.test(kind) && !hit.includes('gift') && !hit.includes('bread')) hit.push('bread'); // 類別只寫「糕餅」、店名也看不出來的，大多是麵包店
  return hit.length ? hit : ['old']; // 店家自己填的類別對不到：放「懷舊老店」，不會漏掉
}

/* ---------- 看懂使用者打的字 ----------
  回傳 { likes 對到的種類, key 要在店名裡找的字, near 想要近的, fresh 想去沒去過的, coupon 想要有優惠的 } */
const FILL = /好吃|好喝|好看|好買|便宜|我|想要|想|要|請|幫忙|幫|找一?下?|推薦|附近|有沒有|有什麼|哪裡|哪|去|逛逛|逛|吃|喝|買|看看|看|適合|帶|一起|一間|一家|幾間|間|家|的店|店家|的|可以|好玩|地方|任務|地標|路線|走走|走路|散步|近一點|很近|最近|近|沒去過|新的|優惠券?|折扣|今天|現在|跟|和|或|有|在|了|嗎|呢|吧|啊|[\s，。、！？!?,.~～「」『』]/g;
export function readWish(text, mode = 'shop') {
  const s = String(text || '').trim().replaceAll('臺', '台').slice(0, 40);
  const likes = s ? listOf(mode).filter((l) => l.say.test(s)).map((l) => l.id) : [];
  if (likes.length > 1 && likes.includes('food')) likes.splice(likes.indexOf('food'), 1); // 「好吃的牛肉麵」：說得出是什麼就不用再找全部的餐廳
  const key = s.replace(FILL, '');
  return { text: s, likes, key: key.length >= 2 ? key : s.length >= 2 && s.length <= 4 && !likes.length ? s : '', near: /近|走路|不遠/.test(s), fresh: /沒去過|新的/.test(s), coupon: /優惠|折扣|便宜/.test(s) };
}

export function distM([a, b], [c, d]) {
  const r = Math.PI / 180, x = (c - a) * r * Math.cos(((b + d) / 2) * r), y = (d - b) * r;
  return Math.hypot(x, y) * 6371000;
}
export const walkMin = (m) => Math.max(1, Math.round((m * 1.3) / 75)); // 直線距離估走路時間：路會繞，抓 1.3 倍

const plain = (s) => String(s || '').replaceAll('臺', '台').toLowerCase();
/*
  items：地圖上的地點（GeoJSON）；at：現在位置；likes：選的種類；wish：readWish() 的結果；seen：去過的 id；taste：{ 種類: 去過幾次 }；hour：現在幾點
  回傳 [{ f, d, like, why }]，分數高的在前面
*/
export function pickPlaces(items, { at, likes = [], wish = null, seen = new Set(), taste = {}, hour = new Date().getHours(), max = 24, gap = 60 }) {
  const want = new Set([...likes, ...(wish?.likes || [])]), key = plain(wish?.key), all = [];
  const box = 0.2; // 約 20 公里以內才看
  for (const f of items) {
    const g = f.geometry.coordinates, p = f.properties;
    if (!isShop(p.k) || Math.abs(g[0] - at[0]) > box || Math.abs(g[1] - at[1]) > box) continue;
    const kinds = sortPlace(p), mine = kinds.filter((id) => want.has(id)), hit = key ? plain(p.n).includes(key) : false;
    if (mine.length || hit) all.push({ f, d: distM(at, g), mine: mine.length ? mine : kinds, hit });
  }
  // 從走得到的開始找，不夠 10 個才往外；店名對到的放寬到 6 公里
  let near = [], reach = 0;
  for (reach of wish?.near ? [500, 900, 2500, 20000] : [700, 1200, 2500, 6000, 20000]) { near = all.filter((o) => o.d <= reach || (o.hit && o.d <= 6000)); if (near.length >= (want.size ? 10 : 1)) break; }
  const visits = Object.values(taste).reduce((a, n) => a + n, 0) || 1;
  for (const o of near) {
    const p = o.f.properties, l = o.mine.map(likeById);
    o.fresh = !seen.has(p.id); o.now = l.find((x) => x.hot?.includes(hour)); o.year = +(/(\d{4}) 年開業/.exec(p.t || '') || [])[1] || 0;
    o.s = 1 - o.d / reach + (o.hit ? 2.5 : 0) + (o.fresh ? 0.35 : 0) * (wish?.fresh ? 3 : 1) + (p.k === 'shop' ? 0.5 : 0) + (p.i === 'shopc' ? 0.3 : 0) * (wish?.coupon ? 6 : 1) + (p.o ? 0.2 : 0) + (o.now ? 0.2 : 0) + (p.d ? 0.1 : 0) + (o.mine.length - 1) * 0.1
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
    out.push({ f: best.f, d: best.d, like, hit: best.hit,
      why: best.hit ? `店名有「${wish.key}」` : p.i === 'shopc' ? '有優惠券' : best.year && best.year < 1980 ? `${best.year} 年開到現在` : best.now ? best.now.tip : best.fresh ? '還沒去過' : '再去一次也不錯' });
  }
  return out;
}

/*
  地標任務：主題對得上、名字或地區對得上、離你近、還沒完成的排前面；什麼都沒選就推薦最近的
  回傳 [{ q, d, why }]
*/
export function pickQuests(quests, { at, likes = [], wish = null, done = {}, max = 6 }) {
  const want = [...new Set([...likes, ...(wish?.likes || [])])].map(likeById), key = plain(wish?.key);
  const all = quests.filter((q) => q.ready).map((q) => ({ q, d: distM(at, q.stops[0].at), theme: want.find((l) => l.q.test(q.name)), hit: !!key && plain(`${q.name}${q.area}${q.stops.map((s) => s.name).join('')}`).includes(key) }));
  const city = (/台北|新北|基隆|桃園|新竹|苗栗|台中|彰化|南投|雲林|嘉義|台南|高雄|屏東|宜蘭|花蓮|台東|澎湖|金門|馬祖/.exec(wish?.text || '') || [])[0]; // 「台南的老屋」：只看那個縣市
  if (city) { const there = all.filter((o) => plain(o.q.area).includes(city)); if (there.length) return pickThere(there, want, done, max); }
  let list = key && all.some((o) => o.hit) ? all.filter((o) => o.hit) : all;
  if (want.length) list = list.filter((o) => o.theme);
  if (!list.length || (key && !want.length && !all.some((o) => o.hit))) return [];
  return rank(list, done, max);
}
function pickThere(there, want, done, max) { const t = want.length ? there.filter((o) => o.theme) : there; return rank((t.length ? t : there).map((o) => ({ ...o, hit: true })), done, max); }
function rank(list, done, max) {
  for (const o of list) o.s = -o.d / 6000 - (done[o.q.id] ? 0.8 : 0);
  return list.sort((a, b) => b.s - a.s).slice(0, max).map(({ q, d, theme, hit }) => ({ q, d, why: [theme ? `${theme.name}主題` : hit ? '符合你找的' : d < 3000 ? '離你不遠' : '', done[q.id] ? '完成過，可以再挑戰' : `${q.stops.length} 站・${q.km} 公里`].filter(Boolean).join('・') }));
}
