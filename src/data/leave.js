/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  主頁 ↔ 選任務頁 換頁一律用 leave(網址)：用「取代」的方式，瀏覽器才不會把上一頁整份留在記憶體（js/release.js）
*/
export const leave = (url) => {
  const w = window.top || window, to = new URL(url, new URL('.', location.href)).href;
  if (w.mituLeave) w.mituLeave(to); else w.location.replace(to);
};
