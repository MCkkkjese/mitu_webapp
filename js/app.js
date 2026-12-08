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

/* =========================================================
   版本更新：Service Worker 註冊 + 「有新版本」提示
   流程：先用快取秒開 → 馬上檢查 sw.js 有沒有新版 → 有就跳出更新卡片
   （發新版時記得改 sw.js 的 VERSION，詳見 ai.md）
   ========================================================= */
(function setupUpdater() {
  if (!('serviceWorker' in navigator)) return;

  const banner = document.getElementById('updateBanner');
  const btnNow = document.getElementById('updateNow');
  const btnLater = document.getElementById('updateLater');
  let waitingWorker = null;
  let reloading = false;
  let userAskedUpdate = false; // 只有使用者按了「立即更新」才重新整理（第一次安裝不會亂跳）

  function showBanner(worker) {
    waitingWorker = worker;
    banner.hidden = false;
    requestAnimationFrame(() => banner.classList.add('is-show'));
  }
  function hideBanner() {
    banner.classList.remove('is-show');
    setTimeout(() => { banner.hidden = true; }, 250);
  }

  // 新版接手後自動重新整理一次，載入新檔案
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !userAskedUpdate) return;
    reloading = true;
    location.reload();
  });

  btnNow.addEventListener('click', () => {
    btnNow.disabled = true;
    btnNow.textContent = '更新中…';
    userAskedUpdate = true;
    if (waitingWorker) waitingWorker.postMessage('SKIP_WAITING');
    else location.reload();
  });
  btnLater.addEventListener('click', hideBanner);

  // updateViaCache: 'none' → 檢查更新時不吃瀏覽器 HTTP 快取，直接問 GitHub Pages
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    // 已經有下載好、等待中的新版（例如上次按了「稍後」）
    if (reg.waiting && navigator.serviceWorker.controller) showBanner(reg.waiting);

    // 背景發現新版 → 下載完成後跳提示（第一次安裝不跳）
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) showBanner(nw);
      });
    });

    // 一開就馬上檢查一次
    reg.update().catch(() => {});

    // iOS 主畫面 App 常常是「切回來」而不是重開，所以回到前景時也檢查
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch((err) => console.warn('Service Worker 註冊失敗', err));
})();
