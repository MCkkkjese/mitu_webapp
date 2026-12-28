/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  產生全台範例地標任務 → js/quest-routes.js（不要手改產生的檔案，要改規則改這裡再重跑：node scripts/build-quest-routes.mjs）
  - 每個縣市 2～3 條，赤嵌樓附近 4 條；每條 4 站，站和站之間走得到，照片都能做輪廓比對（文化資產局）
  - 線索、故事只用文化資產局的官方介紹改寫（把答案遮起來）和算出來的方向距離，不自己編內容；每站附出處
  - 走路路線：FOSSGIS 的 OSRM（OpenStreetMap），一秒一次，慢慢抓
*/
import fs from 'node:fs';
import { kindOf } from '../js/poi3d.js';
import { distM, dirName } from '../js/quests.js';

const items = JSON.parse(fs.readFileSync('data/game/heritage.json')).items;
const COUNTY = [['taipei', '台北市', '臺北市'], ['newtaipei', '新北市', '新北市'], ['keelung', '基隆市', '基隆市'], ['taoyuan', '桃園市', '桃園市'], ['hsinchuc', '新竹市', '新竹市'], ['hsinchux', '新竹縣', '新竹縣'], ['miaoli', '苗栗縣', '苗栗縣'], ['taichung', '台中市', '臺中市'], ['changhua', '彰化縣', '彰化縣'], ['nantou', '南投縣', '南投縣'], ['yunlin', '雲林縣', '雲林縣'],
  ['chiayic', '嘉義市', '嘉義市'], ['chiayix', '嘉義縣', '嘉義縣'], ['tainan', '台南市', '臺南市'], ['kaohsiung', '高雄市', '高雄市'], ['pingtung', '屏東縣', '屏東縣'], ['yilan', '宜蘭縣', '宜蘭縣'], ['hualien', '花蓮縣', '花蓮縣'], ['taitung', '台東縣', '臺東縣'], ['penghu', '澎湖縣', '澎湖縣'], ['kinmen', '金門縣', '金門縣'], ['matsu', '連江縣', '連江縣']];
const KIND = { // 名詞、給小孩的說法、路線主題
  temple: ['一座廟', '以前的人會來這裡拜拜，求平安。', '廟宇巡禮'], hall: ['一間祠堂或書院', '以前的人在這裡祭拜祖先，或是讀書。', '宗祠書院散步'], courtyard: ['一棟老房子', '很久以前有一家人住在這裡。', '古厝尋訪'], japanese: ['一棟日式老房子', '日本時代的人住過的房子。', '日式老屋散步'], mansion: ['一棟老洋樓', '以前的人在這裡上班辦事。', '洋樓散步'],
  shophouse: ['一間老街屋', '以前這裡是做生意的店。', '老街屋散步'], church: ['一間教堂', '大家會來這裡唱歌、禱告。', '教堂散步'], station: ['一個和火車有關的地方', '以前的人在這裡搭火車。', '鐵道散步'], gate: ['一座牌坊', '這是用石頭做的大門，用來紀念好人好事。', '牌坊散步'], fort: ['一個以前用來防守的地方', '以前的士兵在這裡保護大家。', '城門砲台探險'], school: ['一間老學校', '以前的小朋友在這裡上課。', '老校舍散步'],
  factory: ['一個老工廠或倉庫', '以前的人在這裡工作、做東西。', '產業遺跡散步'], museum: ['一棟老建築', '裡面收藏了以前的故事。', '老建築散步'], theater: ['一間老戲院或禮堂', '以前的人在這裡看表演。', '老戲院散步'], bridge: ['一座老橋', '以前的人從這裡走過去。', '老橋散步'], lighthouse: ['一座燈塔', '晚上會發光，幫船找到路。', '燈塔散步'], monument: ['一座石碑', '石頭上刻了字，記下以前的事。', '古蹟散步'],
};
const tidy = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, '').replace(/&\w+;/g, '');
const cut = (s, n) => { if (s.length <= n) return s; const t = s.slice(0, n), i = Math.max(t.lastIndexOf('。'), t.lastIndexOf('；')); return i > n * 0.4 ? t.slice(0, i + 1).replace(/；$/, '。') : `${t.replace(/[，、「（]?[^，、。；]*$/, '')}…`; };
const short = (n) => n.replace(/[(（〈].*$/, '').replace(/^(原|舊|前)(?=.{4})/, '');
function mask(text, name) { // 把答案遮起來；還看得出來就不用這段
  let t = text;
  for (const n of [name, short(name)].flatMap((x) => [x, x.replaceAll('臺', '台'), x.replaceAll('台', '臺')])) if (n.length > 1) t = t.replaceAll(`「${n}」`, '這裡').replaceAll(`『${n}』`, '這裡').replaceAll(n, '這裡');
  const core = short(name);
  for (let i = 0; i + 3 <= core.length; i++) if (t.includes(core.slice(i, i + 3)) && !/^(臺|台|基|桃|新|苗|彰|南|雲|嘉|高|屏|宜|花|澎|金|連)/.test(core.slice(i, i + 3))) return '';
  return t.replace(/^這裡，?/, '這裡').replace(/(這裡){2,}/g, '這裡');
}
const place = (a) => tidy(a).replace(/[(（].*$/, '').replace(/\d+(之\d+)?(號|鄰|巷|弄|樓).*$/, '').replace(/^.{2}[市縣]/, '');
const ok = items.map((x) => ({ ...x, at: [x.lng, x.lat], d: tidy(x.d), kind: kindOf({ n: x.n, k: 'heritage', t: `${x.c}・${x.t}` }) }))
  .filter((x) => /^https:\/\/data\.boch\.gov\.tw\//.test(x.img) && KIND[x.kind] && x.d.length >= 55 && x.a && !/墓|遺址|舊址|拆除|防空|水圳|管線|宿舍群/.test(x.n) && !/自縊|自殺|自盡|上吊|槍決|處決|處死|斬首|屠殺|姦|妓|酒家|虐|刑求|絞刑/.test(x.d) && short(x.n).length >= 3 && short(x.n).length <= 16)
  .map((x) => { const parts = x.d.match(/[^。]+。?/g) || [], m = mask(cut(parts.slice(0, 3).join(''), 95), x.n); return { ...x, clue: m.length >= 24 ? m : '' }; }).filter((x) => x.clue);

let seed = 20261229;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const used = new Set();
function build(pool, start, step = 750, want = 4) { // 從起點往外找
  const out = [start], near = (p) => out.every((q) => distM(q.at, p.at) > 95);
  while (out.length < want) {
    const c = out.at(-1), list = pool.filter((x) => !used.has(x.id) && !out.includes(x) && distM(c.at, x.at) < step && near(x));
    if (!list.length) return null;
    list.sort((a, b) => (distM(c.at, a.at) + (out.some((o) => o.kind === a.kind) ? 160 : 0)) - (distM(c.at, b.at) + (out.some((o) => o.kind === b.kind) ? 160 : 0)));
    out.push(list[Math.floor(rnd() * Math.min(2, list.length))]);
  }
  return out;
}
const len = (s) => s.slice(1).reduce((a, x, i) => a + distM(s[i].at, x.at), 0);
function choose(pool, n, center = null, within = 1e9, step = 750, want = 4) {
  const out = [];
  while (out.length < n) {
    let best = null;
    for (const s of pool.filter((x) => !used.has(x.id) && (!center || distM(center, x.at) < within))) for (let k = 0; k < 3; k++) {
      const r = build(pool, s, step, want);
      if (!r) continue;
      const L = len(r), score = new Set(r.map((x) => x.kind)).size * 260 - Math.abs(L - 1150) * 0.35 + rnd() * 120 - (out.some((o) => distM(o[0].at, r[0].at) < 900) && !center ? 700 : 0);
      if (!best || score > best.score) best = { r, score };
    }
    if (!best) break;
    best.r.forEach((x) => used.add(x.id)); out.push(best.r);
  }
  return out;
}
const names = new Set();
const RARE = ['lighthouse', 'theater', 'station', 'gate', 'church', 'bridge', 'fort', 'factory', 'school', 'shophouse', 'japanese', 'hall', 'temple', 'courtyard', 'mansion', 'museum', 'monument']; // 越前面越有特色，拿來取名
function nameOf(r, county) {
  const town = (tidy(r[0].a).match(/^.{2}[市縣](.{1,3}?[區鄉鎮市])/) || [])[1] || county, city = county.replace(/[市縣]$/, '');
  const t = town === '中西區' ? '府城' : town.length < 3 ? city + town : town.replace(/[區鄉鎮市]$/, ''), kinds = RARE.filter((k) => r.some((x) => x.kind === k));
  for (const theme of [...kinds.map((k) => KIND[k][2]), '古蹟散步', '老城探險', '時光散步', '舊時光尋寶']) if (!names.has(t + theme)) { names.add(t + theme); return [t + theme, town]; }
  return [`${t}古蹟散步 ${names.size}`, town];
}
const round = (p) => p.map((v) => +v.toFixed(5));
async function walk(s) {
  await new Promise((r) => setTimeout(r, 1050));
  try {
    const j = await (await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${s.map((x) => x.at.join()).join(';')}?overview=full&geometries=geojson`, { signal: AbortSignal.timeout(15000) })).json(), r = j.routes[0], c = r.geometry.coordinates, k = Math.max(1, Math.ceil(c.length / 45));
    return { route: c.filter((_, i) => i % k === 0 || i === c.length - 1).map(round), m: r.distance };
  } catch (e) { return { route: s.map((x) => round(x.at)), m: len(s) * 1.3 }; }
}
const routes = [];
const jobs = [['chihkan', '台南市', choose(ok.filter((x) => x.a.startsWith('臺南市')), 4, [120.2026, 22.9975], 700)]];
for (const [id, name, full] of COUNTY) {
  const pool = ok.filter((x) => tidy(x.a).replace(/^台/, '臺').startsWith(full)), list = choose(pool, 3);
  if (list.length < 2) list.push(...choose(pool, 2 - list.length, null, 1e9, 1500, 3)); // 古蹟比較分散的縣市：站少一點、走遠一點
  if (list.length < 2) list.push(...choose(pool, 2 - list.length, null, 1e9, 2600, 3));
  jobs.push([id, name, list]);
}
for (const [id, county, list] of jobs) for (const [i, r] of list.entries()) {
  const [name, town] = nameOf(r, county), w = await walk(r);
  if (w.m > 9000) continue; // 直線近但要繞很遠
  routes.push({ id: `${id}-${i + 1}`, ready: true, auto: true, name, area: `${county}${town}`, km: +(w.m / 1000).toFixed(1), minutes: Math.round(w.m / 72), color: '#B5482E',
    stops: r.map((x, n) => {
      const [noun, kid] = KIND[x.kind], p = r[n - 1], d = p && distM(p.at, x.at), dir = p && dirName(p.at, x.at), m = d && Math.round(d / 10) * 10;
      return { n: n + 1, name: short(x.n), at: round(x.at), area: place(x.a) || town, title: `找${noun}`, img: x.img, ...(n === r.length - 1 ? { meet: true } : {}),
        clues: { memory: { t: x.clue, kid: `我們要找${noun}。${kid}` },
          nav: p ? { t: `從「${short(p.n)}」往${dir}走，直線大約 ${m} 公尺。`, kid: `請大人帶你往${dir}邊走，大約要走 ${Math.max(1, Math.round((d * 1.3) / 60))} 分鐘。` } : { t: `起點在${place(x.a) || town}一帶。`, kid: `請大人帶你走到${place(x.a) || town}附近。` },
          observe: { t: `找${noun}。站到和照片一樣的角度，對照屋頂、門和窗的線條。`, kid: `看看照片，找到一樣的地方，把它拍下來！` } },
        near: `答案是「${short(x.n)}」，在${tidy(x.a).replace(/^.{2}[市縣]/, '')}。`, story: cut(x.d, 190), src: [{ n: `國家文化資產網・${short(x.n)}`, u: x.url.replace(/^http:/, 'https:') }] };
    }), route: w.route });
}
fs.writeFileSync('js/quest-routes.js', `/*\n  ⚠️ 這個檔案是產生出來的，不要手改：node scripts/build-quest-routes.mjs\n  全台範例地標任務 ${routes.length} 條。地點、照片、介紹：文化部文化資產局（政府資料開放授權）；路線：© OpenStreetMap 貢獻者（ODbL）\n*/\nexport default [\n${routes.map((r) => JSON.stringify(r)).join(',\n')}\n];\n`);
console.log(routes.length, '條', Math.round(fs.statSync('js/quest-routes.js').size / 1024), 'KB');
const by = {}; for (const r of routes) (by[r.area.slice(0, 3)] ||= []).push(`${r.name} ${r.km}km`); for (const [k, v] of Object.entries(by)) console.log(k, v.join('、'));
