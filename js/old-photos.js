/*
  ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。
  老照片對照：拍照時半透明疊在鏡頭上，讓玩家站到同一個角度再拍（src/ui/Viewfinder.jsx）
  - 資料在 data/game/oldphotos.json，圖檔在 img/old/；大多來自國家文化記憶庫的開放資料集
    https://tcmbdata.culture.tw/opendata/dataSet/culture?subject=…（免金鑰，但不開放網頁直接呼叫，所以先抓好放進專案）
  - 只收可以再利用的授權，畫面上一定要標年代、出處、授權；年代查不到就寫「年代不詳」，不要猜
  - 只收真正的老照片；現代人拍老建築的照片不收
  - key：平常探索用地點 id；地標任務用「任務 id-第幾關」，例如 pitang-1
  - 管理員在後台上傳的老照片（js/cloud-content.js）會蓋過這裡的同一個 key
*/
let photos = {};
let loading = null;
export function loadOldPhotos() {
  loading ||= fetch('data/game/oldphotos.json').then((r) => r.json()).then((d) => { photos = { ...d.items, ...photos }; }).catch(() => { loading = null; });
  return loading;
}
export function addOldPhotos(items) { photos = { ...photos, ...items }; }

// 疊在鏡頭上的老照片；這個地點沒有就回傳 null，只開鏡頭
export function overlayFor(id) {
  const o = photos[id];
  return o ? { src: o.src, label: `老照片・${o.when}`, credit: `${o.by}・${o.license}`, link: o.link } : null;
}
