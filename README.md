# MileLog — 業務外出交通里程紀錄工具

> 跨平台、免安裝、免伺服器、免 Google API Key 的個人本機靜態網頁工具。解壓縮後雙擊 `index.html` 即可在電腦或手機瀏覽器離線保存紀錄與匯出報表。

## 快速開始

- **一鍵下載最新版**：[**⬇️ 下載最新版 MileLog (GasolineTracker_latest.zip)**](https://github.com/lordmonkey42/gasolineTracker/releases/latest/download/GasolineTracker_latest.zip)（自動指向最新發佈版本）
- **查看歷史版本**：[GitHub Releases 頁面](https://github.com/lordmonkey42/gasolineTracker/releases)（請下載 `GasolineTracker_*.zip`，勿下載 `Source code`）

1. 解壓縮下載的 ZIP 至個人資料夾，雙擊 **`index.html`** 即可開始使用。
2. 壓縮檔內隨附完整圖文 **`操作手冊.html`**，雙擊即可離線查閱操作步驟與當版更新說明。

## 核心功能

- **零設定導航與多點截圖**：支援多個中途停靠點與終點同起點（`A → B → C → D → A` 原點往返），一鍵開啟原版 Google 地圖導航路線，確認公里數後按 `Ctrl + V`（或手機相簿選取）即可貼上路線截圖。
- **直覺日期與時間選擇器**：內建月曆日期選擇器（支援快速跳年）與類手機圓形時鐘選擇器（支援拖曳指針與鍵盤輸入）。
- **常用清單與三色步驟引導**：起終點、中途點、拜訪客戶、拜訪事由與主要行駛路線皆支援自由輸入、下拉選單與常用快捷標籤；右側步驟 1～3 採分色卡片與完成打勾回饋。
- **月份／整年統計與進階篩選**：右上角可切換單月、整年或全部累計；紀錄列表支援 6 種排序與起終點、里程、時間、交通方式多條件篩選。
- **三主題即時切換**：右上角一鍵切換 **Notion（極簡純白文件風）**、**動森（奶油氣泡薄荷綠風）** 與 **Arc（玫瑰紫靛玻璃擬態風）**，偏好自動記住。
- **本機報表與換機備份**：直接匯出含個人抬頭與內嵌截圖的 **Excel (`.xlsx`)** 與 **Word (`.docx`)**（Chrome/Edge 支援原地覆寫），並支援 **JSON 完整備份／還原**。

## 文件導覽

- [更新紀錄 (CHANGELOG.md)](CHANGELOG.md)
- [圖文操作手冊 (docs/manual.html)](docs/manual.html)（手動維護；打包 ZIP 時自動將圖片內嵌並隨附為 `操作手冊.html`）
- [互動式原型 (docs/mockup.html)](docs/mockup.html)
- [專案規劃書 (docs/project_plan.html)](docs/project_plan.html) · [測試計畫 (docs/test_plan.html)](docs/test_plan.html) · [未來擴充藍圖 (docs/future_enhancements.html)](docs/future_enhancements.html)

## 開發與發佈

```bash
npm install             # 安裝相依套件
npm run dev             # 啟動本機開發伺服器
npm run test:coverage   # 執行全部測試與覆蓋率檢查（>= 85%）
npm run build:zip       # 建置離線單檔並打包含操作手冊的 ZIP
```

推送版本 Tag（如 `0.0.3` 或 `v0.0.3`）或於 GitHub 建立 Release，GitHub Actions 會自動執行測試並上傳對應版本 `GasolineTracker_<Tag>.zip`。
