/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 「開始遊戲」右下角浮動鍵＋選單（有底部導覽的頁面共用：index、friends、settings）
  只要在頁面最後載入 <script src="js/playmenu.js"></script>，按鈕和選單會自動加到畫面上。
  樣式在 css/style.css 的「開始遊戲：右下角浮動鍵」。
  頁面上任何有 data-open-play 屬性的按鈕，點了也會打開這個選單（例如主畫面的開始遊戲卡片）。
*/
(function () {
  // 選單項目：href 有值就換頁，沒有就先提示尚未實作
  const OPTIONS = [
    { title: '平常探索', sub: '一個人也能玩，邊走邊聽故事、答題、收集獅仔', primary: true, href: 'index.html?start=team',
      icon: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><path d="M12 7v6M9 10h6" />' },
    { title: '組隊探索', sub: '兩個人以上一起走，才遇得到非常稀有的獅仔', href: 'quest.html?for=explore#team',
      icon: '<circle cx="8.5" cy="8.5" r="3" /><circle cx="16.5" cy="9.5" r="2.5" /><path d="M3 19c0-3.2 2.4-5.3 5.5-5.3S14 15.8 14 19M15.5 14.3c3 0 5.5 1.7 5.5 4.7" />' },
    { title: '地標任務', sub: '和家人朋友組隊，分頭找線索', href: 'quest.html#team',
      icon: '<circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M19 8v6M16 11h6" />' },
    { title: '附近的謎題', sub: '找出你身邊的關卡和 YouBike', href: 'nearby.html',
      icon: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" />' },
    { title: '掃描 QR Code', sub: '在活動現場掃碼開局',
      icon: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" />' },
  ];

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="play-scrim" id="playScrim" hidden></div>
    <div class="play-menu" id="playMenu" role="menu" aria-label="開始遊戲" hidden>
      <p class="play-menu-title">開始遊戲</p>
      ${OPTIONS.map((o, i) => `
        <button class="play-opt${o.primary ? ' is-primary' : ''}" type="button" role="menuitem" data-opt="${i}">
          <span class="play-opt-icon"><svg viewBox="0 0 24 24" aria-hidden="true">${o.icon}</svg></span>
          <span class="play-opt-text"><strong>${o.title}</strong><small>${o.sub}</small></span>
        </button>`).join('')}
    </div>
    <button class="play-fab" type="button" id="playFab" aria-label="開始遊戲" aria-haspopup="menu" aria-expanded="false" aria-controls="playMenu">
      <svg class="fab-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5Z" /></svg>
      <svg class="fab-close" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      <span class="fab-label">開始遊戲</span>
    </button>
    <div class="play-toast" id="playToast" role="status" aria-live="polite"></div>`;
  while (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);

  const fab = document.getElementById('playFab');
  const menu = document.getElementById('playMenu');
  const scrim = document.getElementById('playScrim');
  let opener = null;

  function open(from) {
    opener = from || fab;
    menu.hidden = scrim.hidden = false;
    void menu.offsetWidth; // 先顯示再加 class，才有展開動畫
    menu.classList.add('is-show');
    scrim.classList.add('is-show');
    fab.classList.add('is-open');
    fab.setAttribute('aria-expanded', 'true');
    fab.setAttribute('aria-label', '關閉選單');
    const first = menu.querySelector('.play-opt');
    if (first) first.focus({ preventScroll: true });
  }
  function close(keepFocus) {
    if (!fab.classList.contains('is-open')) return;
    menu.classList.remove('is-show');
    scrim.classList.remove('is-show');
    fab.classList.remove('is-open');
    fab.setAttribute('aria-expanded', 'false');
    fab.setAttribute('aria-label', '開始遊戲');
    setTimeout(() => { if (!fab.classList.contains('is-open')) menu.hidden = scrim.hidden = true; }, 220);
    if (!keepFocus && opener) opener.focus({ preventScroll: true });
  }

  let toastTimer;
  function toast(msg) {
    const t = document.getElementById('playToast');
    t.textContent = msg;
    t.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-show'), 2200);
  }

  fab.addEventListener('click', () => (fab.classList.contains('is-open') ? close() : open(fab)));
  scrim.addEventListener('click', () => close());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open-play]');
    if (b) { e.preventDefault(); open(b); }
  });
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-opt]');
    if (!b) return;
    const o = OPTIONS[b.dataset.opt];
    close(true);
    if (o.href) {
      // 進遊戲：先蓋上和遊戲開場一樣的米色畫面，按下去馬上有反應（載入新頁面期間 iPhone 會一直停在這一頁）
      if (o.href.startsWith('game.html')) {
        const cover = document.createElement('div');
        cover.className = 'play-cover';
        cover.innerHTML = '<b>謎途 <span>MiTu</span></b>';
        document.body.appendChild(cover);
        requestAnimationFrame(() => requestAnimationFrame(() => { location.href = o.href; }));
        return;
      }
      location.href = o.href;
      return;
    }
    setTimeout(() => toast(`${o.title}（尚未實作）`), 230);
  });

  // 從遊戲按上一頁回來（頁面從快取還原）時，把米色畫面拿掉
  addEventListener('pageshow', () => document.querySelectorAll('.play-cover').forEach((el) => el.remove()));

  window.mituPlayMenu = { open, close };
})();
