/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  React 版建置設定（2026-12-09 起，遊戲分支逐頁從純 HTML 換成 React）
  - React 頁面的原始碼在 src/（src/index.html 是主頁）
  - npm run build 會把做好的頁面直接輸出到專案根目錄（index.html、assets/），
    GitHub Pages 照舊直接發布分支裡的檔案，不用改部署流程
  - 還沒換成 React 的頁面（settings.html、nearby.html…）和 css/、js/、icons/ 照舊放在根目錄
  - 改完 src/ 一定要 npm run build 再 commit，不然網站上看到的是舊的
*/
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { BUDDY_STYLES } from './js/avatar3d.js';

const ROOT = path.resolve(import.meta.dirname);

// 建置完把 assets/ 的檔名寫進 sw.js 的預先快取清單（檔名每次建置都會變）
function swAssets() {
  return {
    name: 'mitu-sw-assets',
    closeBundle() {
      const files = fs.readdirSync(path.join(ROOT, 'assets')).map((f) => `  './assets/${f}',`);
      const sw = path.join(ROOT, 'sw.js');
      const raw = fs.readFileSync(sw, 'utf8');
      const src = raw.replace(/\r\n/g, '\n'); // Windows 上是 CRLF，不先統一會對不到標記、清單不會更新
      const out = src.replace(/\/\/ @build-assets-start\n[\s\S]*?\/\/ @build-assets-end/,
        `// @build-assets-start\n${files.join('\n')}\n  // @build-assets-end`);
      if (!out.includes(files[0])) throw new Error('sw.js 的 @build-assets 標記不見了，預先快取清單沒有更新');
      fs.writeFileSync(sw, raw.includes('\r\n') ? out.replace(/\n/g, '\r\n') : out);
    },
  };
}

export default defineConfig({
  root: 'src',
  base: './',
  define: { __LION_TOTAL__: BUDDY_STYLES.length }, // 獅仔總數：頁面上的「x / 總數」跟著款式清單自動更新
  publicDir: ROOT, // 開發時根目錄的舊檔案（css/、js/、icons/、其他頁面）照樣讀得到
  plugins: [react(), tailwindcss(), swAssets()],
  build: {
    outDir: ROOT,
    emptyOutDir: false,
    copyPublicDir: false,
    assetsDir: 'assets',
    rollupOptions: { input: { index: path.join(ROOT, 'src/index.html'), quest: path.join(ROOT, 'src/quest.html'), game: path.join(ROOT, 'src/game.html'), missions: path.join(ROOT, 'src/missions.html'), friends: path.join(ROOT, 'src/friends.html'), profile: path.join(ROOT, 'src/profile.html'), nav: path.join(ROOT, 'src/nav.jsx') },
      // 舊頁面的導覽列（src/nav.jsx）要固定檔名，舊 HTML 才能直接引用
      output: { entryFileNames: (c) => (c.name === 'nav' ? 'assets/mitu-nav.js' : 'assets/[name]-[hash].js') } },
  },
  server: { port: 5173 },
});
