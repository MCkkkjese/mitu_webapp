/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 全站外觀主題控制器
  預設使用新配色「京都抹茶漸變（Kyoto Matcha）」，同時完整保留「香檳金屬漸變（Champagne Slate）」
  與原始「經典繪本探險風（classic）」，可隨時在「設定 → 外觀配色」一鍵切換。
*/
(function () {
  const THEME_KEY = 'mitu-theme';
  const DEFAULT_THEME = 'kyoto';
  const VALID = new Set(['kyoto', 'champagne', 'classic']);
  const META_COLORS = {
    kyoto: '#FFFFFF',
    champagne: '#E2D4B7',
    classic: '#F3EEE2',
  };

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

  window.addEventListener('storage', function (e) {
    if (e.key === THEME_KEY) applyTheme(getTheme());
  });

  window.mituTheme = {
    get: getTheme,
    set: setTheme,
    toggle: function () { return setTheme(getTheme() === 'classic' ? 'kyoto' : 'classic'); },
    list: [
      { id: 'kyoto',     name: '京都抹茶漸變', desc: 'Kyoto Matcha・晨光障子紙漸層至古寺青苔（目前新配色）', swatches: ['#F5F3E8', '#C9CFAF', '#68734A', '#252A18'] },
      { id: 'champagne', name: '香檳金屬漸變', desc: 'Champagne Slate・珍珠香檳漸層至濕潤鈦金', swatches: ['#F9F5EB', '#E2D4B7', '#8B8780', '#242321'] },
      { id: 'classic',   name: '經典繪本探險風', desc: '原本的鼠尾草米白與森林綠探險配色（保留可隨時切回）', swatches: ['#F3EEE2', '#FBF8F0', '#3E6B4F', '#D9A04A'] },
    ],
  };
})();
