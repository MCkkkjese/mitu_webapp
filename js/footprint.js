/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 足跡資料與台灣 22 縣市地圖（主畫面、足跡地圖頁共用）
  需要先載入 js/counties.js（縣市邊界）。
  FOOTPRINT 是示範資料：state 'done' = 已完成（金黃色）、'visit' = 去過還沒完成（淺黃色）、沒寫 = 還沒去（綠色）。
  之後接後端，把 FOOTPRINT 換成從資料庫讀就好，畫地圖的程式不用改。
*/
(function () {
  const FOOTPRINT = {
    taipei: {
      state: 'done', first: '2026 年 11 月 20 日', team: '大學朋友隊', km: 6.2, co2: 1.1, total: 3,
      puzzles: [['大稻埕的百年招牌', '11 月 20 日・4 關・步行 2.1 km'], ['象山步道的數字密碼', '11 月 21 日・3 關・步行 1.6 km'], ['四四南村的眷村門牌', '11 月 21 日・3 關・YouBike 2.5 km']],
    },
    taichung: {
      state: 'done', first: '2026 年 10 月 12 日', team: '家人隊', km: 12.4, co2: 2.3, total: 10,
      puzzles: [['南屯老街的石獅之謎', '11 月 2 日・5 關・步行 1.8 km'], ['彩虹眷村的顏色密碼', '10 月 26 日・4 關・YouBike 3.6 km'], ['審計新村的郵筒謎題', '10 月 12 日・3 關・步行 1.2 km']],
    },
    nantou: {
      state: 'done', first: '2026 年 9 月 28 日', team: '大學朋友隊', km: 9.8, co2: 1.9, total: 3,
      puzzles: [['暨大校園的湖畔失蹤案', '9 月 28 日・5 關・步行 3.2 km'], ['埔里紙教堂的光影謎題', '10 月 5 日・4 關・YouBike 4.1 km'], ['日月潭環湖的碼頭暗號', '10 月 19 日・4 關・YouBike 2.5 km']],
    },
    tainan: {
      state: 'done', first: '2026 年 8 月 15 日', team: '家人隊', km: 5.6, co2: 1.0, total: 2,
      puzzles: [['府城暗號：赤崁樓的石碑', '8 月 15 日・5 關・步行 2.4 km'], ['神農街的老屋門牌', '8 月 16 日・3 關・步行 1.4 km']],
    },
    kaohsiung: {
      state: 'done', first: '2026 年 8 月 17 日', team: '家人隊', km: 4.8, co2: 0.9, total: 2,
      puzzles: [['駁二倉庫的貨櫃密碼', '8 月 17 日・4 關・YouBike 2.6 km'], ['蓮池潭的龍虎謎題', '8 月 18 日・3 關・步行 1.5 km']],
    },
    hualien: {
      state: 'done', first: '2026 年 7 月 30 日', team: '家人隊', km: 2.1, co2: 0.6, total: 1,
      puzzles: [['七星潭的石頭排列', '7 月 30 日・4 關・步行 2.1 km']],
    },
    newtaipei: { state: 'visit', first: '2026 年 11 月 22 日', team: '大學朋友隊', km: 1.0, co2: 0.2, total: 3, puzzles: [['淡水老街的紅毛城暗號', '11 月 22 日・3 關・步行 1.0 km']] },
    changhua: { state: 'visit', first: '2026 年 10 月 3 日', team: '家人隊', km: 0.4, co2: 0.1, total: 3, puzzles: [['扇形車庫的轉盤謎題', '10 月 3 日・2 關・步行 0.4 km']] },
    chiayicity: { state: 'visit', first: '2026 年 8 月 14 日', team: '家人隊', km: 0.3, co2: 0.1, total: 2, puzzles: [['噴水圓環的雞肉飯地圖', '8 月 14 日・2 關・步行 0.3 km']] },
  };

  // 還沒去過的縣市：推薦路線（示範）；沒寫的縣市會顯示「路線準備中」
  const RECOMMEND = {
    yunlin: {
      hint: '點亮雲林，中部就只差苗栗了',
      transit: '從台中搭台鐵到斗六約 50 分鐘，下車騎 YouBike 就到，比開車少約 3.1 kg 碳排',
      routes: [['虎尾糖廠的煙囪密碼', '4 關・2.1 km・步行約 45 分鐘', '適合全家'], ['北港朝天宮的石獅子', '5 關・1.6 km・步行約 40 分鐘', '熱門路線'], ['斗六太平老街的招牌字謎', '3 關・2.8 km・建議騎 YouBike', '新上架']],
    },
    miaoli: {
      hint: '苗栗和雲林都點亮，就能把中部全部點亮',
      transit: '搭台鐵到三義站，走路就能到第一關',
      routes: [['勝興車站的舊鐵道暗號', '4 關・2.4 km・步行約 50 分鐘', '適合全家'], ['龍騰斷橋的紅磚謎題', '3 關・1.2 km・步行約 30 分鐘', '熱門路線']],
    },
    keelung: {
      hint: '台北、新北、基隆一起點亮，北部就快完成了',
      transit: '從台北車站搭區間車到基隆站約 45 分鐘',
      routes: [['正濱漁港的彩色屋密碼', '4 關・1.8 km・步行約 40 分鐘', '熱門路線'], ['廟口夜市的攤位編號', '3 關・0.9 km・步行約 20 分鐘', '晚上限定']],
    },
    yilan: {
      hint: '東部只點亮了花蓮，宜蘭是下一站',
      transit: '從台北搭客運到宜蘭轉運站約 1 小時，再騎 YouBike',
      routes: [['宜蘭舊城的城牆遺跡', '4 關・2.2 km・步行約 45 分鐘', '適合全家'], ['羅東林場的小火車謎題', '3 關・1.5 km・步行約 35 分鐘', '新上架']],
    },
  };

  const COLORS = { done: '#E9A23B', visit: '#F5DCA8', none: '#CFE2D4' };
  const stateOf = (id) => (FOOTPRINT[id] && FOOTPRINT[id].state) || 'none';

  function totals() {
    let lit = 0, km = 0, co2 = 0;
    Object.values(FOOTPRINT).forEach((f) => { if (f.state === 'done') lit++; km += f.km || 0; co2 += f.co2 || 0; });
    return { lit, all: MITU_COUNTIES.length, km: Math.round(km * 10) / 10, co2: Math.round(co2 * 10) / 10 };
  }

  // 畫地圖。opts：interactive 可點、selected 選中的縣市、labels 顯示已去過縣市的名字、title 無障礙說明
  function taiwanSvg(opts) {
    opts = opts || {};
    const sel = opts.selected;
    const box = '<rect x="3" y="14" width="66" height="62" rx="8" class="fp-inset"/><rect x="3" y="98" width="66" height="50" rx="8" class="fp-inset"/>';
    const paths = MITU_COUNTIES.map((c) => {
      const st = stateOf(c.id);
      const label = `${c.name}：${st === 'done' ? '已完成' : st === 'visit' ? '去過、還沒完成' : '還沒去過'}`;
      const a11y = opts.interactive ? ` tabindex="0" role="button" aria-label="${label}"` : '';
      return `<path d="${c.d}" class="fp-c fp-${st}${c.id === sel ? ' is-sel' : ''}" data-county="${c.id}" fill="${COLORS[st]}" fill-rule="evenodd"${a11y}/>`;
    });
    // 選中的縣市最後畫，外框才不會被鄰居蓋住
    if (sel) {
      const c = MITU_COUNTIES.find((x) => x.id === sel);
      paths.push(`<path d="${c.d}" class="fp-outline" fill="none" aria-hidden="true"/>`);
    }
    let labels = '';
    if (opts.labels !== false) {
      labels = MITU_COUNTIES.filter((c) => stateOf(c.id) !== 'none').map((c) =>
        `<text x="${c.lx}" y="${c.ly}" text-anchor="${c.anchor}" class="fp-label">${c.short}</text>`).join('');
      // 離島沒去過也標名字（灰色），不然看不出小框裡是哪裡
      [['lienchiang', 36, 72, '馬祖'], ['kinmen', 36, 144, '金門'], ['penghu', 64, 276, '澎湖']].forEach(([id, x, y, n]) => {
        if (stateOf(id) === 'none') labels += `<text x="${x}" y="${y}" class="fp-label fp-dim" text-anchor="middle">${n}</text>`;
      });
    }
    const t = totals();
    const title = opts.title || `台灣 22 縣市足跡地圖：已點亮 ${t.lit} 個縣市`;
    return `<svg class="fp-map" viewBox="0 0 340 422" role="${opts.interactive ? 'group' : 'img'}" aria-label="${title}">${box}${paths.join('')}<g aria-hidden="true">${labels}</g></svg>`;
  }

  window.MITU_FOOTPRINT = { FOOTPRINT, RECOMMEND, COLORS, stateOf, totals, taiwanSvg };

  // 主畫面「我的足跡」卡片
  const home = document.getElementById('homeMap');
  if (home) {
    home.innerHTML = taiwanSvg();
    const t = totals();
    const chip = document.getElementById('homeMapChip');
    if (chip) chip.textContent = `已點亮 ${t.lit}／${t.all} 縣市`;
  }
})();
