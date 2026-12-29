/*
  MiTu 謎途 — 「謎途減碳戰報」一鍵生成分享圖卡（Canvas ＋ navigator.share()）
  純前端繪製 720×960 PNG 圖卡，支援個人頁與本趟結算慶祝。
*/
import { portraitOf } from './avatar-portrait.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) { resolve(null); return; }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function generateShareCard({ name = '偵探', look, co2Kg = 0, trash = 0, counties = 0, buddies = 0, maxBuddies = 0, meters = 0, stamps = 0 } = {}) {
  const W = 720, H = 960;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  // 奶油米色底＋手繪點點紋理
  ctx.fillStyle = '#F3EEE2';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(62, 107, 79, 0.06)';
  for (let y = 24; y < H; y += 36) {
    for (let x = 24; x < W; x += 36) {
      ctx.beginPath(); ctx.arc(x + ((y / 36) % 2 ? 12 : 0), y, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 外框雙線
  ctx.strokeStyle = '#3E6B4F'; ctx.lineWidth = 6;
  roundRect(ctx, 24, 24, W - 48, H - 48, 36); ctx.stroke();
  ctx.strokeStyle = '#D9A04A'; ctx.lineWidth = 2.5;
  roundRect(ctx, 36, 36, W - 72, H - 72, 28); ctx.stroke();

  // 頂部標題徽章
  ctx.fillStyle = '#3E6B4F';
  roundRect(ctx, 210, 56, 300, 44, 22); ctx.fill();
  ctx.fillStyle = '#FBF8F0';
  ctx.font = 'bold 21px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MiTu 謎途・低碳探險戰報', W / 2, 86);

  // 3D 頭像圓框
  ctx.fillStyle = '#FBF8F0';
  ctx.beginPath(); ctx.arc(W / 2, 198, 76, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#D9A04A'; ctx.lineWidth = 5; ctx.stroke();
  try {
    const dataUrl = look ? portraitOf(look) : '';
    const img = await loadImg(dataUrl);
    if (img) {
      ctx.save();
      ctx.beginPath(); ctx.arc(W / 2, 198, 70, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(img, W / 2 - 70, 128, 140, 140);
      ctx.restore();
    }
  } catch (e) {}

  // 玩家名稱與日期
  ctx.fillStyle = '#23302A';
  ctx.font = 'bold 34px "Noto Sans TC", sans-serif';
  ctx.fillText(name, W / 2, 316);
  ctx.fillStyle = '#5C6B62';
  ctx.font = '18px "Noto Sans TC", sans-serif';
  ctx.fillText(new Date().toLocaleDateString('zh-TW', { year: 'numeric', month: 'long', day: 'numeric' }), W / 2, 348);

  // 主視覺：減碳量 Hero 卡片
  ctx.fillStyle = '#3E6B4F';
  roundRect(ctx, 64, 376, W - 128, 196, 28); ctx.fill();
  ctx.fillStyle = '#EFE7D6';
  ctx.font = 'bold 20px "Noto Sans TC", sans-serif';
  ctx.fillText('累積減少碳排放量（以開車每人每公里 0.115 kg 為基準）', W / 2, 418);
  ctx.fillStyle = '#F7DF9C';
  ctx.font = '900 72px "Noto Sans TC", sans-serif';
  ctx.fillText(`${Number(co2Kg || 0).toFixed(2)} kg`, W / 2, 502);
  const trees = Math.max(0.1, (Number(co2Kg || 0) / 12) * 365).toFixed(0);
  ctx.fillStyle = '#FBF8F0';
  ctx.font = '18px "Noto Sans TC", sans-serif';
  ctx.fillText(`相當於為台灣街頭種下約 ${trees} 棵樹一天的吸碳量！`, W / 2, 546);

  // 四格戰績
  const distText = meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
  const cells = [
    ['撿垃圾', `${trash} 個`],
    ['點亮台灣', `${counties} / 22 縣市`],
    ['獅仔夥伴', maxBuddies ? `${buddies} / ${maxBuddies} 款` : `${buddies} 款`],
    ['低碳探索', `${distText}・${stamps} 章`],
  ];
  cells.forEach(([lbl, val], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = 64 + col * 304, y = 598 + row * 124;
    ctx.fillStyle = '#FBF8F0';
    roundRect(ctx, x, y, 288, 108, 22); ctx.fill();
    ctx.strokeStyle = '#DFD5C3'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5C6B62';
    ctx.font = 'bold 18px "Noto Sans TC", sans-serif';
    ctx.fillText(lbl, x + 22, y + 38);
    ctx.fillStyle = '#23302A';
    ctx.font = '900 32px "Noto Sans TC", sans-serif';
    ctx.fillText(val, x + 22, y + 84);
  });

  // 底部標語
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7A5437';
  ctx.font = 'bold 19px "Noto Sans TC", sans-serif';
  ctx.fillText('用雙腳走讀台灣故事，讓城市更乾淨一點', W / 2, 888);

  return new Promise((resolve) => cv.toBlob((blob) => resolve({ blob, dataUrl: cv.toDataURL('image/png') }), 'image/png'));
}

export async function shareOrDownloadCard(opts) {
  const { blob, dataUrl } = await generateShareCard(opts);
  const fileName = `mitu-eco-report-${Date.now()}.png`;
  if (blob && navigator.canShare) {
    try {
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: '我的 MiTu 謎途減碳戰報',
          text: `我在 MiTu 謎途累積減少了 ${Number(opts.co2Kg || 0).toFixed(2)} kg CO₂e 碳排，撿了 ${opts.trash || 0} 個垃圾！`,
        });
        return { method: 'share' };
      }
    } catch (e) {
      if (e?.name === 'AbortError') return { method: 'cancel' };
    }
  }
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return { method: 'download', dataUrl };
}
