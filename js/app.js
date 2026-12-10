/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 主畫面互動（目前為假資料示意）
*/

/* =========================================================
   頂部沉浸式輪播
   新增 / 修改投影片：只要改下面 HERO_SLIDES 陣列
     c1 / c2  ：背景漸層（上 → 下）
     accent   ：小標、圖示、光環的顏色
     art      ：中間圖示，對應 HERO_ART 裡的 key
   ========================================================= */
const HERO_SLIDES = [
  { eyebrow: '本週主打謎題', title: '府城暗號',       sub: '台南・限時 7 天',   cta: '開始解謎', c1: '#3E7A57', c2: '#1B3A2B', accent: '#F2C46D', art: 'magnifier' },
  { eyebrow: '冬季限定活動', title: '湖畔失蹤案',     sub: '日月潭・雙人合作', cta: '查看活動', c1: '#2F7488', c2: '#123543', accent: '#A8E3EA', art: 'lake' },
  { eyebrow: '好友對決',     title: '誰先找到出口？', sub: '邀請好友即時對戰', cta: '邀請好友', c1: '#C98A3C', c2: '#5E3613', accent: '#FFE6B0', art: 'duel' },
  { eyebrow: '新城市解鎖',   title: '太魯閣密道',     sub: '花蓮・即將開放',   cta: '搶先預約', c1: '#7A5845', c2: '#2B1E17', accent: '#F0C59A', art: 'mountain' },
];
const HERO_DURATION = 5; // 每張停留秒數

// 圖示（viewBox 0 0 100 100；用 stroke 畫線，class="fill" 為實心）
const HERO_ART = {
  magnifier: '<circle cx="43" cy="43" r="24"/><path d="M61 61 80 80"/><path d="M43 32c-6 0-10 4.5-10 10 0 7.5 10 16 10 16s10-8.5 10-16c0-5.5-4-10-10-10Z"/><circle class="fill" cx="43" cy="42" r="3.5"/>',
  lake: '<circle class="fill" cx="70" cy="28" r="10"/><path d="M14 56c8-6 14-6 22 0s14 6 22 0 14-6 22 0"/><path d="M14 70c8-6 14-6 22 0s14 6 22 0 14-6 22 0"/><path d="M24 84c6-4 10-4 16 0s10 4 16 0 10-4 16 0"/>',
  duel: '<circle cx="30" cy="34" r="10"/><path d="M14 74c0-11 7-18 16-18s16 7 16 18"/><circle cx="70" cy="34" r="10"/><path d="M54 74c0-11 7-18 16-18s16 7 16 18"/><path d="M44 18l6 10 6-10"/>',
  mountain: '<path d="M8 80 36 34l14 22 10-14 32 38Z"/><path d="M30 44l6-10 6 10" /><path d="M50 80c0-8 8-10 8-18" stroke-dasharray="3 6"/><circle class="fill" cx="58" cy="60" r="3.5"/>',
};

(function setupHero() {
  const hero = document.getElementById('hero');
  const track = document.getElementById('heroTrack');
  const dotsBox = document.getElementById('heroDots');
  hero.style.setProperty('--hero-dur', HERO_DURATION + 's');

  const rings = `<svg class="rings" viewBox="0 0 200 200" aria-hidden="true">
      <circle class="r3" cx="100" cy="100" r="94"/>
      <circle class="r2" cx="100" cy="100" r="84"/>
      <circle class="r1" cx="100" cy="100" r="74"/></svg>`;

  HERO_SLIDES.forEach((s, i) => {
    const el = document.createElement('article');
    el.className = 'slide';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', `${i + 1} / ${HERO_SLIDES.length}：${s.title}`);
    el.style.cssText = `--c1:${s.c1};--c2:${s.c2};--accent:${s.accent}`;
    el.innerHTML = `
      <div class="slide-art">${rings}
        <div class="tile-wrap"><div class="tile"><svg viewBox="0 0 100 100" aria-hidden="true">${HERO_ART[s.art] || ''}</svg></div></div>
      </div>
      <div class="slide-text">
        <div class="slide-eyebrow">${s.eyebrow}</div>
        <h2 class="slide-title">${s.title}</h2>
        <div class="slide-sub">${s.sub}</div>
      </div>
      <button class="slide-cta" type="button">${s.cta}</button>`;
    // TODO: 各活動頁尚未實作
    el.querySelector('.slide-cta').addEventListener('click', () => alert(`${s.title}（尚未實作）`));
    track.appendChild(el);

    const dot = document.createElement('button');
    dot.className = 'hero-dot';
    dot.type = 'button';
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-label', `第 ${i + 1} 張：${s.title}`);
    dot.addEventListener('click', () => goTo(i));
    dotsBox.appendChild(dot);
  });

  const slides = [...track.children];
  const dots = [...dotsBox.children];
  let current = -1;

  function setActive(i) {
    if (i === current) return;
    current = i;
    slides.forEach((el, k) => el.classList.toggle('is-active', k === i));
    dots.forEach((d, k) => {
      d.classList.remove('is-active');
      d.setAttribute('aria-selected', k === i);
    });
    void dotsBox.offsetWidth;              // 重新觸發進度條動畫
    dots[i].classList.add('is-active');
  }

  function goTo(i) {
    track.scrollTo({ left: i * track.clientWidth, behavior: 'smooth' });
    setActive(i);
  }

  // 進度條跑完 → 自動下一張（最後一張回到第一張）
  dotsBox.addEventListener('animationend', (e) => {
    if (e.target === dots[current]) goTo((current + 1) % slides.length);
  });

  // 手滑之後依位置更新目前是哪一張
  let scrollTimer;
  track.addEventListener('scroll', () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => setActive(Math.round(track.scrollLeft / track.clientWidth)), 80);
  }, { passive: true });

  // 手指按著時暫停自動播放
  const pause = () => hero.classList.add('is-paused');
  const resume = () => hero.classList.remove('is-paused');
  track.addEventListener('pointerdown', pause);
  track.addEventListener('touchstart', pause, { passive: true });
  ['pointerup', 'pointercancel', 'touchend', 'touchcancel'].forEach((ev) => track.addEventListener(ev, resume));
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));

  // 視窗大小改變（轉向）時對齊目前這張
  window.addEventListener('resize', () => { track.scrollLeft = current * track.clientWidth; });

  setActive(0);

  // 啟動動畫結束後，重播第一張的進場動畫並重新計時（不然會被啟動畫面蓋掉）
  window.addEventListener('mitu:splashdone', () => {
    const i = current;
    current = -1;
    slides[i].classList.remove('is-active');
    void track.offsetWidth;
    setActive(i);
  });

  // 捲離輪播後，狀態列加上底色
  const shade = document.getElementById('statusbarShade');
  const onScroll = () => shade.classList.toggle('is-show', window.scrollY > hero.offsetHeight - 60);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

// 依時間顯示問候語
(function setGreeting() {
  const h = new Date().getHours();
  const word = h < 5 ? '晚安' : h < 11 ? '早安' : h < 18 ? '午安' : '晚安';
  document.getElementById('greetWord').textContent = word;
})();

// 底部導覽切換：有獨立頁面的（例如好友 friends.html）直接換頁；其他頁面尚未實作，只切換選取狀態
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', (e) => {
    if (tab.getAttribute('href') !== '#') return;
    e.preventDefault();
    alert(`${tab.textContent.trim()}頁（尚未實作）`);
  });
});

// 開始遊戲：右下角浮動鍵＋選單在 js/playmenu.js
// 右上角「地圖」→ 附近頁（目前有附近 YouBike 即時車輛，之後再加謎題起點）
document.getElementById('mapBtn').addEventListener('click', () => {
  location.href = 'nearby.html';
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
    navigator.storage?.persist?.().catch?.(() => {});
    const triggerWarm = () => {
      const target = navigator.serviceWorker.controller || reg.active;
      if (target) target.postMessage('WARM_CACHE');
      else navigator.serviceWorker.ready.then((r) => r.active?.postMessage('WARM_CACHE')).catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(triggerWarm, { timeout: 2500 });
    } else {
      setTimeout(triggerWarm, 1500);
    }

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
