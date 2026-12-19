# MileLog — 業務外出交通里程紀錄工具（MVP 靜態本機版）

一套跨平台、零伺服器、完全免 API Key 的純靜態網頁工具（方案 B MVP / PoC），讓業務同事各自下載 ZIP 解壓縮至個人電腦雙擊 `index.html` 即可使用。

## 核心特色

- **跨平台純靜態單檔**：透過 Vite + `vite-plugin-singlefile` 打包為單一離線 `index.html`，Windows / macOS / Linux 雙擊即可開啟（無 `file://` CORS 限制），並完整支援手機／平板 RWD 響應式介面。
- **完全免 API Key（方案 B）**：一鍵以官方免費連結開啟原版 Google 地圖導航路線，確認公里數後直接 `Ctrl+V` 貼上、拖曳或從手機相簿上傳原版地圖截圖（自動縮放壓縮）。
- **天然多人資料隔離**：每位同事於個人電腦填寫「使用者資料」頁（姓名、員編、部門、職稱、車牌、油資費率與常用地點），所有紀錄自動保存於個人瀏覽器內建儲存空間（IndexedDB / Dexie.js），免安裝外部資料庫、彼此互不影響。
- **本機持續累積匯出 Word / Excel**：純前端透過 `exceljs` 與 `docx` 產出含個人抬頭、明細、總計與嵌入式原版地圖截圖的 `.xlsx` 與 `.docx` 報表（Chrome / Edge 支援 File System Access API 原地覆寫）。
- **本機 JSON 備份與換機還原**：一鍵匯出完整個人設定、常用地點與所有行程截圖，跨裝置輕鬆還原。

## 規劃與設計文件

- [專案規劃書 (MVP)](docs/project_plan.html)
- [未來進階擴充藍圖 (Future Enhancements)](docs/future_enhancements.html)
- [測試計畫書 (Test Plan)](docs/test_plan.html)
- [互動式網頁 Mockup](docs/mockup.html)

## 開發與測試指令

```bash
npm install             # 安裝相依套件
npm run dev             # 啟動本機開發伺服器
npm run typecheck       # TypeScript 靜態型別檢查
npm run test            # 執行全部 Unit Tests + Integration Tests
npm run test:unit       # 僅執行 Unit Tests
npm run test:int        # 僅執行 Integration Tests
npm run test:coverage   # 產出測試覆蓋率報告（核心邏輯門檻 >= 85%）
npm run build:zip       # 建置單檔靜態頁並打包 release/GasolineTracker_MVP.zip
```

## GitHub Actions 自動打包與發佈（Tag & Release）

本專案已內建 GitHub Actions 工作流程（`.github/workflows/release.yml`），支援以下兩種發佈方式：

1. **在 GitHub 網頁建立 Release**：前往專案頁 `Releases` → `Draft a new release` → 輸入 `v1.0.0` 類型的 Tag 並發佈，Action 會自動執行型別檢查、建置單檔靜態頁、跑完所有測試，並將 `GasolineTracker_v1.0.0.zip` 自動附加到該 Release 供下載。
2. **從本機推 Tag 自動建立 Release**：
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
   推送 `v*` 開頭的 Tag 後，Action 會自動建立對應的 GitHub Release 並上傳 `GasolineTracker_v1.0.0.zip`。

