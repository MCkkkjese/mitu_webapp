/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 遊戲用的小圖示（canvas 畫的，不用額外圖檔）
  腳印（台灣金／Logo 綠）、路邊收集物、紀念章。大廳、遊戲地圖、個人頁都會用到，所以獨立成這個小檔案，
  大廳一打開就能畫，不用等地圖引擎載完。
*/
const today = () => new Date().toISOString().slice(0, 10);
/* ========== 圖示（畫在 canvas 上給地圖用） ========== */
export const GOLD = '#D9A04A', GREEN = '#3E6B4F', CREAM = '#FBF8F0';
// 台灣本島輪廓（經緯度，簡化）
const TAIWAN = [[121.54, 25.3], [121.75, 25.15], [122.0, 25.01], [121.86, 24.6], [121.62, 23.98], [121.38, 23.1], [121.15, 22.75], [120.9, 22.33], [120.85, 21.9], [120.73, 21.93], [120.58, 22.37], [120.27, 22.62], [120.1, 23.0], [120.15, 23.45], [120.4, 24.1], [120.5, 24.27], [120.92, 24.83], [121.05, 25.05], [121.4, 25.18]];
function iconCanvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  return g.getImageData(0, 0, size, size);
}
export const ICONS = {
  // 台灣腳印：金色，白色細邊（白色只是讓它在地圖上看得清楚）
  tw: () => iconCanvas(64, (g, S) => {
    const xs = TAIWAN.map((p) => p[0] * 0.916), ys = TAIWAN.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const k = (S - 12) / Math.max(maxX - minX, maxY - minY);
    const ox = (S - (maxX - minX) * k) / 2, oy = 6;
    g.beginPath();
    TAIWAN.forEach((p, i) => { const x = ox + (p[0] * 0.916 - minX) * k, y = oy + (maxY - p[1]) * k; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 5; g.strokeStyle = CREAM; g.stroke();
    g.fillStyle = GOLD; g.fill();
  }),
  // Logo 腳印：像 App 圖示一樣的墨綠圓角方塊＋米白 M（斜著看也認得出來）
  logo: () => iconCanvas(64, (g, S) => {
    g.fillStyle = CREAM;
    g.beginPath(); g.roundRect(4, 4, S - 8, S - 8, 15); g.fill();
    g.fillStyle = GREEN;
    g.beginPath(); g.roundRect(7, 7, S - 14, S - 14, 12); g.fill();
    g.save();
    g.translate(S / 2, S / 2); g.scale(0.058, 0.058); g.translate(-512, -540);
    const m = new Path2D('M212 657 V367 A100 100 0 0 1 412 367 V467 A100 100 0 0 0 612 467 V367 A100 100 0 0 1 812 367 V657');
    g.lineCap = g.lineJoin = 'round';
    g.lineWidth = 90; g.strokeStyle = CREAM; g.stroke(m);
    g.beginPath(); g.arc(212, 790, 30, 0, 7); g.lineWidth = 24; g.stroke();
    g.beginPath(); g.arc(812, 790, 38, 0, 7); g.fillStyle = CREAM; g.fill();
    g.restore();
  }),
  // 路邊：老物件（金色寶盒）
  'sp-item': () => iconCanvas(72, (g) => {
    g.fillStyle = CREAM; g.beginPath(); g.arc(36, 36, 31, 0, 7); g.fill();
    g.fillStyle = GOLD; g.beginPath(); g.arc(36, 36, 26, 0, 7); g.fill();
    g.fillStyle = CREAM; g.fillRect(22, 30, 28, 18); g.fillRect(20, 24, 32, 8);
    g.fillStyle = GOLD; g.fillRect(34, 24, 4, 24);
  }),
  // 路邊：謎題線索卡（綠色卡片＋問號）
  'sp-clue': () => iconCanvas(72, (g) => {
    g.fillStyle = CREAM; g.beginPath(); g.arc(36, 36, 31, 0, 7); g.fill();
    g.fillStyle = GREEN; g.beginPath(); g.arc(36, 36, 26, 0, 7); g.fill();
    g.fillStyle = CREAM; g.fillRect(25, 20, 22, 32);
    g.fillStyle = GREEN; g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 36, 37);
  }),
  // 路邊：小夥伴獅仔（米白臉＋金色鬃毛）
  'sp-buddy': () => iconCanvas(72, (g) => {
    g.fillStyle = CREAM; g.beginPath(); g.arc(36, 36, 31, 0, 7); g.fill();
    g.fillStyle = GOLD;
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.beginPath(); g.arc(36 + Math.cos(a) * 17, 37 + Math.sin(a) * 17, 8, 0, 7); g.fill(); }
    g.fillStyle = '#EFE8D8'; g.beginPath(); g.arc(36, 37, 15, 0, 7); g.fill();
    g.fillStyle = '#23302A'; g.beginPath(); g.arc(31, 35, 2.4, 0, 7); g.arc(41, 35, 2.4, 0, 7); g.fill();
    g.fillStyle = '#B5643C'; g.beginPath(); g.ellipse(36, 41, 4, 2.6, 0, 0, 7); g.fill();
    g.fillStyle = GOLD; g.beginPath(); g.arc(36, 28, 2.2, 0, 7); g.fill();
  }),
  // 路邊：煙蒂（暖陶橘底＋斜放煙蒂＋環保閃光）
  'sp-butt': () => iconCanvas(72, (g) => {
    g.fillStyle = CREAM; g.beginPath(); g.arc(36, 36, 31, 0, 7); g.fill();
    g.fillStyle = '#BF5B46'; g.beginPath(); g.arc(36, 36, 26, 0, 7); g.fill();
    g.save();
    g.translate(36, 37); g.rotate(-0.45);
    // 白色紙捲段
    g.fillStyle = CREAM;
    g.beginPath(); g.roundRect(-16, -5.5, 19, 11, 2.5); g.fill();
    // 焦黃濾嘴段
    g.fillStyle = '#E5A952';
    g.beginPath(); g.roundRect(2, -5.5, 13, 11, 2.5); g.fill();
    // 熄滅的灰燼端
    g.fillStyle = '#5B564E';
    g.beginPath(); g.roundRect(-17, -5.5, 4, 11, 2); g.fill();
    g.restore();
    // 小亮點（代表可撿拾兌換）
    g.fillStyle = GOLD;
    g.beginPath(); g.arc(50, 22, 3.5, 0, 7); g.fill();
  }),
};
export function iconUrl(name) { // 給彈出卡片用
  const d = ICONS[name]();
  const c = document.createElement('canvas'); c.width = d.width; c.height = d.height;
  c.getContext('2d').putImageData(d, 0, 0);
  return c.toDataURL();
}

// 紀念章圖案：圓形印框＋地點名稱前兩個字
export function stampIcon(name, color, date = today()) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.translate(64, 64); g.rotate(-0.12);
  g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 6;
  g.beginPath(); g.arc(0, 0, 56, 0, 7); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 47, 0, 7); g.stroke();
  g.font = '900 34px "Noto Sans TC", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name.replace(/[（(].*$/, '').slice(0, 2), 0, -6);
  g.font = '700 13px "Noto Sans TC", sans-serif'; g.fillText(date.slice(5).replace("-", "."), 0, 28);
  return c.toDataURL();
}
