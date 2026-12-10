/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  MiTu 謎途 — 卡通小人（共用）
  每個玩家在「個人」頁設定的小人樣子，用 mituAvatar() 畫出來；好友、任務、隊伍頁都共用這一個。
  先畫 2D 小人當備用，再由 js/avatar-portrait.js 換成 3D 小人大頭照（和遊戲地圖、個人頁的 3D 小人同一套）。
  參數：skin 膚色、hair 髮色、shirt 衣服色、hat 是否戴偵探帽、size 尺寸(px)、label 無障礙名稱
*/
(function () {
  function mituAvatar(o) {
    o = o || {};
    var skin = o.skin || '#F2C9A0', hair = o.hair || '#4A2E18', shirt = o.shirt || '#3E6B4F';
    var size = o.size || 40, label = o.label || '卡通小人';
    var top = o.hat
      ? '<path d="M26 30C26 14 34 8 50 8s24 6 24 22Z" fill="#7A4E2D"/><path d="M27 24h46v6H27z" fill="#4A2E18"/><ellipse cx="50" cy="31" rx="34" ry="5" fill="#7A4E2D"/>'
      : '<path d="M24 46C22 24 34 14 50 14c18 0 30 12 26 32-6-10-16-14-26-14s-20 4-26 14Z" fill="' + hair + '"/>';
    // 外層標上小人外觀，js/avatar-portrait.js 會把裡面的 2D 備用圖換成 3D 小人大頭照
    var look = {};
    Object.keys(o).forEach(function (k) { if (k !== 'size' && k !== 'label') look[k] = o[k]; });
    var data = JSON.stringify(look).replace(/&/g, '&amp;').replace(/'/g, '&#39;');
    return '<span class="avatar avatar-wrap" role="img" aria-label="' + label + '" data-mitu-look=\'' + data + '\' style="width:' + size + 'px;height:' + size + 'px">' +
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle cx="50" cy="50" r="50" fill="#E4EFE6"/>' +
      '<path d="M20 100c2-20 14-28 30-28s28 8 30 28Z" fill="' + shirt + '"/>' +
      '<circle cx="50" cy="48" r="24" fill="' + skin + '"/>' + top +
      '<circle cx="41" cy="51" r="2.8" fill="#23302A"/><circle cx="59" cy="51" r="2.8" fill="#23302A"/>' +
      '<circle cx="35" cy="58" r="3.5" fill="#F0A8A0" opacity=".7"/><circle cx="65" cy="58" r="3.5" fill="#F0A8A0" opacity=".7"/>' +
      '<path d="M44 60q6 5 12 0" fill="none" stroke="#23302A" stroke-width="2" stroke-linecap="round"/></svg></span>';
  }
  window.mituAvatar = mituAvatar;

  // 自動載入 3D 大頭照（js/avatar-portrait.js，和這支檔案放在同一個資料夾）
  var me = document.currentScript && document.currentScript.src;
  if (me && !document.querySelector('script[data-mitu-portrait]')) {
    var sc = document.createElement('script');
    sc.type = 'module';
    sc.src = new URL('avatar-portrait.js', me).href;
    sc.setAttribute('data-mitu-portrait', '');
    document.head.appendChild(sc);
  }
})();
