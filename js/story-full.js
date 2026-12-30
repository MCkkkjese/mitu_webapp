/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  地點的完整介紹（data/game/story/，由 scripts/build-stories.mjs 產生）：點開地點時才載那一小檔
  fullStory(地點 ID) → 全文；沒有或沒網路就回傳 ''，畫面照樣用前 90 字
*/
export const shardOf = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 128; };
const got = new Map(); // 只留最近幾檔，省記憶體
export async function fullStory(id) {
  if (!/^[hp]/.test(String(id))) return '';
  const n = shardOf(id);
  if (!got.has(n)) {
    const p = fetch(`data/game/story/${n}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
    got.set(n, p); p.catch(() => got.delete(n));
    if (got.size > 6) got.delete(got.keys().next().value);
  }
  try { return (await got.get(n))[id] || ''; } catch (e) { return ''; }
}
