/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 全站外觀主題控制器
  預設使用新配色「京都抹茶漸變（Kyoto Matcha）」，同時完整保留「香檳金屬漸變（Champagne Slate）」
  與原始「經典繪本探險風（classic）」，可隨時在「設定 → 外觀配色」一鍵切換。
*/
/* 每一支手機看到的版面比例都一樣：不管螢幕多寬，一律用 402 點寬來排版，再由瀏覽器等比例放大縮小。平板、電腦不變 */
(function () {
  var W = 402, meta = document.querySelector('meta[name="viewport"]');
  if (!meta || Math.min(screen.width, screen.height) >= 600) return;
  var base = meta.content, fit = function () {
    var wide = matchMedia('(orientation: landscape)').matches, v = wide ? base : 'width=' + W + ', viewport-fit=cover, user-scalable=no';
    if (meta.content !== v) meta.content = v;
  };
  fit();
  addEventListener('orientationchange', function () { setTimeout(fit, 60); });
})();
(function () {
  const THEME_KEY = 'mitu-theme';
  const DEFAULT_THEME = 'classic';
  const VALID = new Set(['classic', 'game', 'kyoto', 'champagne']);
  const META_COLORS = {
    kyoto: '#FFFFFF',
    champagne: '#E2D4B7',
    classic: '#F3EEE2',
    game: '#CFE0D3',
  };

  // 新玩家從 Lv.1 開始（以前預設 Lv.8）。玩過但還沒存過等級的舊玩家，先把原本看到的 Lv.8 存下來，才不會突然掉級。
  // 放在這裡是因為每一頁最先載入的就是這支
  try {
    if (!localStorage.getItem('mitu-level')) {
      const g = JSON.parse(localStorage.getItem('mitu-game') || 'null');
      if (g && !g.starter && (g.buddyList?.length || g.meters >= 300 || g.puzzles)) localStorage.setItem('mitu-level', JSON.stringify({ lv: 8, xp: 266 }));
    }
  } catch (e) {}

  function getTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved && VALID.has(saved)) return saved;
    } catch (e) {}
    return DEFAULT_THEME;
  }

  function applyTheme(name) {
    const theme = VALID.has(name) ? name : DEFAULT_THEME;
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', META_COLORS[theme] || META_COLORS.kyoto);
    return theme;
  }

  function setTheme(name) {
    const theme = applyTheme(name);
    try {
      localStorage.setItem(THEME_KEY, theme);
      const raw = JSON.parse(localStorage.getItem('mitu-settings') || '{}');
      if (raw && typeof raw === 'object') {
        raw.theme = theme;
        localStorage.setItem('mitu-settings', JSON.stringify(raw));
      }
    } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('mitu-theme-change', { detail: { theme } })); } catch (e) {}
    return theme;
  }

  applyTheme(getTheme());
  if (window.self !== window.top) {
    document.documentElement.classList.add('is-embed');
    // 嵌在主頁裡時：連結（設定、改造型、登入）開在最上層。導覽列主頁已經有了，不用再載 assets/mitu-nav.js
    if (!document.querySelector('base')) {
      const base = document.createElement('base');
      base.target = '_top';
      document.head.appendChild(base);
    }
  }

  /* ---------- iPhone 主畫面 App 底部空白 ----------
     透明狀態列安裝的 App，iOS 有時把畫面高度少算一個狀態列，position:fixed 的東西畫不到最底，露出一條底色。
     設定頁這種「內容比螢幕長」的頁面不會有事，所以讓主頁、遊戲頁的網頁高度和地圖也等於整支螢幕（CSS 看 html.is-fullscreen）。
     只在「主畫面 App＋直向＋佔滿整個螢幕寬＋狀態列在畫面裡（頂部安全區>0）」時啟用，其他情況照舊 */
  if (window.self === window.top) {
    const root = document.documentElement;
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:0;visibility:hidden;pointer-events:none;height:env(safe-area-inset-top,0px)';
    root.appendChild(probe);
    const fit = function () {
      const app = navigator.standalone === true;
      const on = app && screen.height > screen.width && Math.abs(innerWidth - screen.width) < 2 && probe.offsetHeight > 0;
      root.classList.toggle('is-fullscreen', on);
      if (on) root.style.setProperty('--screen-h', screen.height + 'px');
    };
    fit();
    addEventListener('resize', fit);
    addEventListener('pageshow', fit);
    addEventListener('orientationchange', function () { setTimeout(fit, 300); });
  }

  window.addEventListener('storage', function (e) {
    if (e.key === THEME_KEY) applyTheme(getTheme());
  });

  window.mituTheme = {
    get: getTheme,
    set: setTheme,
    toggle: function () { return setTheme(getTheme() === 'classic' ? 'kyoto' : 'classic'); },
    list: [
      { id: 'classic',   name: '經典繪本探險風', desc: '原版鼠尾草米白與森林綠探險配色（目前預設）', swatches: ['#F3EEE2', '#FBF8F0', '#3E6B4F', '#D9A04A'] },
      { id: 'game',      name: '遊戲繪本風',   desc: '來自遊戲分支・鼠尾草綠底、奶油白卡片、珊瑚紅按鈕與深棕線條', swatches: ['#CFE0D3', '#FBF7EE', '#BF4733', '#F2C661'] },
      { id: 'kyoto',     name: '京都抹茶漸變', desc: 'Kyoto Matcha・白底搭配抹茶漸層組件', swatches: ['#FFFFFF', '#F5F3E8', '#C9CFAF', '#68734A'] },
      { id: 'champagne', name: '香檳金屬漸變', desc: 'Champagne Slate・珍珠香檳漸層至濕潤鈦金', swatches: ['#F9F5EB', '#E2D4B7', '#8B8780', '#242321'] },
    ],
  };
})();
