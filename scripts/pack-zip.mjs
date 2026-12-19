import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const rootDir = process.cwd();
const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
const releaseDir = path.join(rootDir, 'release');
const zipOutputPath = path.join(releaseDir, 'GasolineTracker_MVP.zip');

if (!fs.existsSync(distHtmlPath)) {
  console.error('找不到 dist/index.html，請先執行 npm run build');
  process.exit(1);
}

const readmeContent = `MileLog — 業務外出交通里程紀錄工具（MVP 靜態本機版）
========================================================

【快速開始（免安裝軟體、免申請 API Key、跨平台通用）】
1. 將整個壓縮檔解壓縮到您自己電腦的資料夾中（Windows / macOS / Linux 皆可）。
2. 直接雙擊開啟「index.html」，即可在 Chrome / Edge / Safari / Firefox 中使用。
3. 首次使用請點上方「使用者資料」分頁，填入您的姓名、員編、部門、車牌號碼、補助費率與常用地點（如公司地址）。

【日常登記外出里程（3 步驟）】
1. 在「新增行程與路線截圖」填寫日期、起迄時間、出發與抵達地點（支援常用地點快選與一鍵互換起終點）。
2. 點擊「在原版 Google 地圖開啟導航路線」，確認 Google 規劃的實際路線與公里數，並用系統截圖：
   - Windows：按 Win + Shift + S
   - macOS：按 Cmd + Shift + 4
3. 切回本網頁輸入里程數，直接按 Ctrl + V（Mac 按 Cmd + V）貼上截圖（手機可點選從相簿上傳），按「儲存此筆行程」即自動保存於本機。

【本機累積匯出 Word / Excel 與備份】
- 切換至「本機匯出 Word / Excel 與備份」分頁，即可一鍵匯出當月或全部累積紀錄（含嵌入式 Google 地圖截圖）。
- 使用 Chrome 或 Edge 時，可點「指定本機檔覆寫」綁定本機檔案，後續新增紀錄直接原地覆寫更新。
- 換電腦或定期備份時，請點「匯出本機備份 (.json)」保存於硬碟或隨身碟，在新電腦開啟 index.html 點「匯入還原」即可完整接續。
`;

const htmlContent = fs.readFileSync(distHtmlPath);
const zip = new JSZip();
const folder = zip.folder('GasolineTracker_MVP');
folder.file('index.html', htmlContent);
folder.file('使用說明.txt', readmeContent);

fs.mkdirSync(releaseDir, { recursive: true });
const zipBuffer = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 }
});

fs.writeFileSync(zipOutputPath, zipBuffer);
const sizeKb = (zipBuffer.length / 1024).toFixed(1);
console.log(`✅ 已成功打包：${zipOutputPath} (${sizeKb} KB)`);
