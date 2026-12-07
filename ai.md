# MiTu 謎途 — AI 開發紀錄（ai.md）

> ⚠️ **規則：每次修改專案（不論是人或 AI），都必須在下方「修改紀錄」新增一筆。**
> 程式碼檔案開頭也有相同提醒。

## 專案概要

- 形式：Web App（純 HTML / CSS / JS，無框架、無建置步驟）
- 目前呈現方式：iPhone 用 Safari 開啟 → 分享 → 「加入主畫面」，以全螢幕 standalone 模式執行
- 設計風格：米色點點底、墨綠主色 `#3E6B4F`、金色強調 `#D9A04A`、標題用襯線字（Noto Serif TC）

## 檔案結構

| 檔案 | 用途 |
|---|---|
| `index.html` | 主畫面（個人頁）：問候、段位卡、勝率卡、台灣足跡地圖、底部導覽 |
| `css/style.css` | 全部樣式；顏色等設計變數集中在 `:root` |
| `js/app.js` | 主畫面互動（問候語依時間、底部導覽切換、按鈕暫時提示） |
| `manifest.webmanifest` | PWA 設定（名稱、圖示、standalone） |
| `icons/` | App 圖示：`icon.svg` 為原檔，PNG 由它轉出（`apple-touch-icon.png` 給 iOS 主畫面用） |

## 如何在 iPhone 上測試

1. 在電腦專案資料夾執行：`python3 -m http.server 8000`
2. iPhone 與電腦連同一個 Wi‑Fi，用 Safari 開 `http://<電腦的區網 IP>:8000`
3. 點分享 → 「加入主畫面」，從主畫面圖示開啟即為全螢幕 App

## 待辦 / 尚未實作

- [ ] 任務、好友、設定、地圖頁
- [ ] 中間「開始遊戲」按鈕的遊戲流程
- [ ] 段位、勝率、足跡改由真實資料驅動（目前為寫死的假資料）
- [ ] 台灣地圖目前是用經緯度換算的簡化輪廓，之後可換成更精細的 SVG
- [ ] 離線快取（Service Worker）

## 修改紀錄

| 日期 | 修改者 | 內容 |
|---|---|---|
| 2026-12-07 | Claude | 依主畫面構思圖建立初版：`index.html`、`css/style.css`、`js/app.js`、`manifest.webmanifest`、`icons/`；加入 iOS「加入主畫面」相關 meta 與安全區域（瀏海／Home 條）處理；建立本紀錄檔 |
