// ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
/*
  地點的完整介紹：heritage.json、places.json 只放前 90 字（地圖一打開就要載，不能太大），「看更多」和「聽介紹」要用的全文放在 data/game/story/
  - 依地點 ID 分成 128 個小檔，點開哪個地點才載那一個（js/story-full.js 用同一個算法找檔案）
  - 只收開頭 90 字對得上的，避免資料更新後張冠李戴
  用法：node scripts/build-stories.mjs（資料：文化部文化資產局、交通部觀光署，政府資料開放授權）
*/
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { shardOf } from '../js/story-full.js';

const OUT = path.resolve('data/game/story'), TMP = path.join(tmpdir(), 'mitu-story');
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true }); await mkdir(TMP, { recursive: true });
const flat = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const parse = (s) => JSON.parse(s.replace(/^\uFEFF/, ''));
const get = async (u) => { for (let i = 1; ; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(100000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return Buffer.from(await r.arrayBuffer()); } catch (e) { if (i >= 3) throw e; } } };
const full = new Map();
await Promise.all([
  ...['1.1', '1.2', '1.4', '3.2'].map(async (c) => { for (const x of parse((await get(`https://data.boch.gov.tw/opendata/v2/assetsCase/${c}.json`)).toString('utf8'))) full.set('h' + x.caseId, flat(x.pastHistory)); }),
  (async () => {
    await writeFile(path.join(TMP, 'a.zip'), await get('https://media.taiwan.net.tw/XMLReleaseAll_public/v2.0/Zh_tw/Attraction-json.zip'));
    execFileSync(process.platform === 'win32' ? 'C:/Windows/System32/tar.exe' : 'unzip', process.platform === 'win32' ? ['-xf', 'a.zip', 'AttractionList.json'] : ['-o', '-q', 'a.zip', 'AttractionList.json'], { cwd: TMP });
    for (const a of parse(await readFile(path.join(TMP, 'AttractionList.json'), 'utf8')).Attractions) full.set('p' + a.AttractionID.replace(/^Attraction_/, ''), flat(a.Description));
  })(),
]);
const bare = (s) => s.replace(/[\s…]/g, '');
const shards = Array.from({ length: 128 }, () => ({})); let ok = 0, gone = 0, moved = 0, max = 0, sum = 0;
for (const f of ['heritage', 'places']) for (const x of parse(await readFile(`data/game/${f}.json`, 'utf8')).items) {
  if (!/…$/.test(x.d || '')) continue;
  const t = full.get(x.id);
  if (!t) { gone++; continue; }
  if (!bare(t).startsWith(bare(x.d).slice(0, 40))) { moved++; continue; }
  shards[shardOf(x.id)][x.id] = t; ok++; max = Math.max(max, t.length); sum += t.length;
}
await Promise.all(shards.map((s, i) => writeFile(path.join(OUT, `${i}.json`), JSON.stringify(s))));
await rm(TMP, { recursive: true, force: true });
console.log(`完整介紹 ${ok} 筆（平均 ${Math.round(sum / ok)} 字、最長 ${max} 字），來源已沒有的 ${gone} 筆，內容改過對不上的 ${moved} 筆`);
