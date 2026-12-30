// ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
// 量每個特色地標模型的高和半寬，寫回 js/landmarks/list.js，順便檢查模型和清單有沒有漏。用法：node scripts/measure-landmarks.mjs
import fs from 'node:fs';
import { lm } from '../js/landmarks/kit.js';
import { NORTH } from '../js/landmarks/north.js';
import { CENTRAL } from '../js/landmarks/central.js';
import { SOUTH } from '../js/landmarks/south.js';
import { EAST } from '../js/landmarks/east.js';
import { MORE } from '../js/landmarks/more.js';
const file = new URL('../js/landmarks/list.js', import.meta.url), all = { ...NORTH, ...CENTRAL, ...SOUTH, ...EAST, ...MORE }, used = new Set(), bad = [];
const heavy = [];
const out = fs.readFileSync(file, 'utf8').replace(/\['([^']+)', ([\d.]+), ([\d.]+), '(\w+)'(?:, [\d.]+, [\d.]+)?\]/g, (m, n, x, y, id) => {
  if (!all[id] || used.has(id)) { bad.push(id); return m; }
  used.add(id); const k = lm(); all[id](k); const g = k.done(); g.computeBoundingBox(); const b = g.boundingBox, v = g.attributes.position.count;
  if (v > 60000) heavy.push(`${id} ${v}`);
  if (![b.max.y, b.max.x, b.min.x].every(Number.isFinite)) bad.push(id + ' NaN');
  return `['${n}', ${x}, ${y}, '${id}', ${Math.round(b.max.y)}, ${Math.round(Math.max(b.max.x, -b.min.x))}]`;
});
fs.writeFileSync(file, out);
console.log('地標', used.size, '｜清單沒用到的模型', Object.keys(all).filter((i) => !used.has(i)), '｜有問題', bad, '｜面數多的', heavy);
