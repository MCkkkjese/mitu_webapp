/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 離開主頁時把記憶體還給手機
  用 location.href 換頁，瀏覽器會把上一頁整個留著（為了「上一頁」能秒開），地圖＋3D＋分頁一份就有 80 MB；
  進出任務幾次就會疊到手機受不了、自己重新載入（實測 83 → 247 MB）。
  所以進出任務一律用 mituLeave(網址)：取代這一頁，並馬上拆掉地圖和 3D，不等瀏覽器慢慢回收（實測固定 83 MB）。
  設定頁不用這個：那裡會按「上一頁」回來，留著才能秒開，而且只會留一份。
*/
const jobs = [];
export const onLeave = (fn) => jobs.push(fn);
let leaving = false;
window.mituLeave = (url) => { leaving = true; location.replace(url); };
addEventListener('pagehide', () => {
  if (!leaving || !jobs.length) return;
  for (const fn of jobs.splice(0)) try { fn(); } catch (e) {}
  document.querySelectorAll('iframe').forEach((f) => f.remove());
  document.querySelectorAll('canvas').forEach((c) => {
    try { (c.getContext('webgl2') || c.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext(); } catch (e) {}
    c.width = c.height = 0;
  });
});
addEventListener('pageshow', (e) => { if (e.persisted && leaving) location.reload(); }); // 萬一還是被留著又叫回來：已經拆掉了，重新開
