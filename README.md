# MiTu 謎途

<!-- ⚠️ 修改提醒：每次修改本專案任何檔案，請同步在 ai.md 的「修改紀錄」新增一筆紀錄。 -->

城市解謎 Web App。用 iPhone Safari 開啟網址 → 分享 → 「加入主畫面」，就能像 App 一樣全螢幕使用。

## 網址

**最新版（給所有人用）：https://mckkkjese.github.io/mitu_webapp/**

| 分支 | 用途 | 網址 |
|---|---|---|
| `main` | 主分支、正式版 | https://mckkkjese.github.io/mitu_webapp/ |
| `探險風` | 開發分支，目前內容和正式版相同（陳威中、何彥緻、遊戲都已合併進來） | https://mckkkjese.github.io/mitu_webapp/preview/explore/ |
| `遊戲` | 舊分支，已合併，只留作紀錄 | https://mckkkjese.github.io/mitu_webapp/preview/game/ |

- 推送到任何一個分支後，約 1～2 分鐘會自動部署（進度看 GitHub 的 **Actions** 分頁）。
- 開發在 `探險風` 上做，確認沒問題再合併到 `main`（正式版）。
- 各網址的快取互不影響，可以在同一支手機上分別加入主畫面。

## 發布新版

在 `sw.js` 的 `CHANGES` 最上面新增一筆（版本號＋這次改了什麼），並把 `VERSION` 改成同一個版本號，使用者打開 App 就會看到更新提示。

## 開發紀錄

詳細說明、檔案結構與每次的修改紀錄都在 [ai.md](ai.md)。
