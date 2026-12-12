/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 偵探段位表（共用）
  共 50 等，分 10 個段位、每段 5 等；段位名稱跟著「走的範圍」越來越大，從自家巷口玩到環島。
  每解一題約得 40 經驗；升到下一等需要 100 + 40 ×（目前等級 − 1）經驗。
  用法：mituRank(8) → 'Lv.8 巷弄偵探'；MITU_ME 是自己目前的等級與經驗（示範資料，之後改成從帳號讀）。
*/
(function () {
  var TIERS = [
    { name: '見習偵探', from: 1,  feel: '新手，學會看線索、拍關鍵物',       reward: '基本卡通小人' },
    { name: '巷弄偵探', from: 6,  feel: '熟悉自家附近的巷子',               reward: '偵探帽' },
    { name: '社區偵探', from: 11, feel: '能帶家人一起解謎',                 reward: '建立自己的隊伍' },
    { name: '街區偵探', from: 16, feel: '走得更遠，開始騎 YouBike',         reward: '新衣服顏色' },
    { name: '城鎮偵探', from: 21, feel: '解完一整個鄉鎮的謎題',             reward: '「標準」難度' },
    { name: '城市偵探', from: 26, feel: '跨區解謎，城市就是你的棋盤',       reward: '放大鏡配件' },
    { name: '山海偵探', from: 31, feel: '開始跨縣市，山線海線都去過',       reward: '「挑戰偵探」難度' },
    { name: '環島偵探', from: 36, feel: '足跡地圖點亮大半個台灣',           reward: '金色名牌' },
    { name: '傳說偵探', from: 41, feel: '能幫新手出謎題',                   reward: '出題給好友' },
    { name: '謎途大師', from: 46, feel: '最高段位，台灣就是你的謎題本',     reward: '專屬金色偵探帽' },
  ];
  TIERS.forEach(function (t) { t.to = t.from + 4; });

  var MAX_LV = 50, XP_PER_PUZZLE = 40;
  function tierOf(lv) { return TIERS[Math.min(TIERS.length - 1, Math.floor((Math.max(1, lv) - 1) / 5))]; }
  function xpToNext(lv) { return 100 + 40 * (lv - 1); }
  function mituRank(lv) { return 'Lv.' + lv + ' ' + tierOf(lv).name; }

  // 優先讀本機儲存的等級與經驗（管理員後台調整或雲端同步後全站即時生效）
  var savedLv = { lv: 8, xp: 266 };
  try {
    var raw = JSON.parse(localStorage.getItem('mitu-level') || 'null');
    if (raw && typeof raw === 'object') {
      savedLv.lv = Math.max(1, Math.min(MAX_LV, Math.round(Number(raw.lv) || 8)));
      savedLv.xp = Math.max(0, Math.round(Number(raw.xp) || 0));
    }
  } catch (e) {}

  window.MITU_LEVELS = { TIERS: TIERS, MAX_LV: MAX_LV, XP_PER_PUZZLE: XP_PER_PUZZLE, tierOf: tierOf, xpToNext: xpToNext };
  window.mituRank = mituRank;
  window.MITU_ME = savedLv;
})();
