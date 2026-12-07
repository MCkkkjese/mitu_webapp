/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 主畫面互動（目前為假資料示意）
*/

// 依時間顯示問候語
(function setGreeting() {
  const h = new Date().getHours();
  const word = h < 5 ? '晚安' : h < 11 ? '早安' : h < 18 ? '午安' : '晚安';
  document.getElementById('greetWord').textContent = word;
})();

// 底部導覽切換（其他頁面尚未實作，只切換選取狀態）
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('is-active'));
    tab.classList.add('is-active');
  });
});

// TODO: 開始遊戲、地圖頁尚未實作
document.getElementById('playBtn').addEventListener('click', () => {
  alert('開始遊戲（尚未實作）');
});
document.getElementById('mapBtn').addEventListener('click', () => {
  alert('地圖頁（尚未實作）');
});
