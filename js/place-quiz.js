/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 地點問答（企劃書「平常探索」：走近古蹟、老店 → 聽故事 → 答題 → 蓋章）
  題目全部從地點卡片上的開放資料產生，只問「故事裡寫了什麼」，不自己編答案：
    1. 年份題：故事裡出現過哪一個年份
    2. 認故事：這裡的故事裡有哪一句（其他選項是附近同類地點的真實介紹，名字會遮起來）
    3. 老店沒有介紹文字：問在哪一區、或是哪一類店
  buildQuiz(p, others, rand) → { q, options, a, why } 或 null（資料不夠就不出題）
*/
const YEAR = /(?<!\d)(1[6-9]\d\d|20[0-2]\d)(?=\s?年)/g;
const shuffle = (list, rand) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pack = (q, right, wrong, why, rand) => {
  const options = shuffle([right, ...wrong], rand);
  return { q, options, a: options.indexOf(right), why };
};
const district = (a) => (/^.{2}[縣市](.{1,3}?[區鄉鎮市])/.exec(a || '') || [])[1] || '';

// 取第一句（太長就在逗號切），把地點自己的名字遮起來，才不會看名字就猜到
export function maskedLine(p) {
  const d = (p.d || '').replace(/\s+/g, '').replace(/…$/, '').replace(/^(建築興建史、使用變遷史|[一1][、.]?建物[^：:]{0,8}[：:])/, '');
  if (d.length < 16) return '';
  let s = '';
  for (const part of d.split(/(?<=[，。；！？])/)) { if (s.length >= 18 && (s + part).length > 46) break; s += part; if (s.length >= 26 && /[。！？]$/.test(part)) break; }
  s = s.slice(0, 60);
  const names = [p.n, p.n.replace(/[（(].*?[)）]/g, ''), ...p.n.split(/[（()）・\-－「」\s]/)].filter((x) => x.length >= 2).sort((a, b) => b.length - a.length);
  for (const n of names) s = s.split(n).join('○○');
  for (let len = Math.min(6, p.n.length); len >= 3; len--) for (let i = 0; i + len <= p.n.length; i++) s = s.split(p.n.slice(i, i + len)).join('○○');
  s = s.replace(/[，；、]$/, '…').replace(/(○○[「」『』]*){2,}/g, '○○');
  return s.replace(/[○…「」，。]/g, '').length >= 12 ? s : '';
}

export function buildQuiz(p, others, rand = Math.random) {
  const quizzes = [], type = (p.t || '').replace(/・?\d{4} 年開業$/, '');
  const years = [...new Set([...(p.d || '').matchAll(YEAR)].map((m) => +m[0]))];
  if (years.length) {
    const right = years[Math.floor(rand() * years.length)], wrong = new Set();
    for (let k = 0; wrong.size < 3 && k < 60; k++) {
      const y = right + (rand() < 0.5 ? -1 : 1) * (6 + Math.floor(rand() * 44));
      if (y < 1600 || y > 2025 || years.includes(y) || [...wrong].some((w) => Math.abs(w - y) < 4)) continue;
      wrong.add(y);
    }
    if (wrong.size === 3) quizzes.push(pack('故事裡出現過哪一個年份？', `${right} 年`, [...wrong].map((y) => `${y} 年`), `故事裡寫的是 ${right} 年。`, rand));
  }
  const line = maskedLine(p);
  if (line) {
    const wrong = [];
    for (const o of others) {
      if (wrong.length === 3) break;
      if (o.id === p.id || o.n === p.n || o.n.includes(p.n) || p.n.includes(o.n)) continue;
      const l = maskedLine(o);
      if (l && l !== line && !wrong.includes(l)) wrong.push(l);
    }
    if (wrong.length === 3) quizzes.push(pack(`「${p.n}」的故事裡，有哪一句？`, line, wrong, '這一句就是這裡的故事。', rand));
  }
  if (!quizzes.length && p.k === 'oldshop') {
    const here = district(p.a), more = [...new Set(others.map((o) => district(o.a)).filter((x) => x && x !== here))].slice(0, 3);
    if (here && more.length === 3) quizzes.push(pack('這間老店在哪一區？', here, more, `它在${here}。`, rand));
    else if (type && !['店家', '餐廳', '小吃'].includes(type)) {
      const kinds = shuffle(['藥房', '飲料', '糕餅', '冰品', '熟食', '咖啡・茶', '雜貨', '服飾', '五金'].filter((x) => x !== type && !(type === '餅舖' && x === '糕餅')), rand).slice(0, 3);
      quizzes.push(pack('這間老店是哪一類？', type, kinds, `它是${type}老店。`, rand));
    }
  }
  return quizzes.length ? quizzes[Math.floor(rand() * quizzes.length)] : null;
}

// 老店沒有介紹文字：只說查得到的事
export function storyText(p) {
  if (p.d) return p.d;
  const where = district(p.a);
  return `${p.n}是${where ? `${where}的` : '這附近的'}${p.o ? '老店' : '在地小店'}${p.t && !p.t.startsWith('店家') ? `，類別是${p.t.split(/・(?=\d)/)[0]}` : ''}。它的故事還沒有人寫下來，進去坐坐，可以問問老闆。`;
}
