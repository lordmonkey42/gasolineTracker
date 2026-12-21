import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';

const rootDir = process.cwd();
const distHtmlPath = path.join(rootDir, 'dist', 'index.html');
const docsDir = path.join(rootDir, 'docs');
const docsManualPath = path.join(docsDir, 'manual.html');
const releaseDir = path.join(rootDir, 'release');
const zipOutputPath = path.join(releaseDir, 'GasolineTracker_MVP.zip');

if (!fs.existsSync(distHtmlPath)) {
  console.error('找不到 dist/index.html，請先執行 npm run build');
  process.exit(1);
}

if (!fs.existsSync(docsManualPath)) {
  console.error('找不到 docs/manual.html，請先準備手動維護的操作手冊');
  process.exit(1);
}

const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
const releaseVersion = (process.env.RELEASE_TAG || pkg.version || '0.0.5').trim();
const displayVersion = /^v/i.test(releaseVersion) ? releaseVersion : `v${releaseVersion}`;

/**
 * Reads the manually maintained docs/manual.html (without modifying it on disk)
 * and inlines any local image references (e.g. manual-assets/*.png) into Base64
 * for the bundled ZIP copy so 操作手冊.html works as a single offline file.
 */
function buildOfflineManualForZip(manualPath) {
  const rawHtml = fs.readFileSync(manualPath, 'utf-8');
  const baseDir = path.dirname(manualPath);
  return rawHtml.replace(
    /(<img\b[^>]*\bsrc=["'])([^"']+)(["'][^>]*>)/gi,
    (full, prefix, src, suffix) => {
      if (/^(data:|https?:|\/\/)/i.test(src)) return full;
      const imgFile = path.resolve(baseDir, src);
      if (!fs.existsSync(imgFile)) return full;
      const ext = path.extname(imgFile).toLowerCase();
      const mime =
        ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.svg'
              ? 'image/svg+xml'
              : 'image/png';
      const b64 = fs.readFileSync(imgFile).toString('base64');
      return `${prefix}data:${mime};base64,${b64}${suffix}`;
    }
  );
}

const bundledManualHtml = buildOfflineManualForZip(docsManualPath);

const readmeContent = `MileLog — 業務外出交通里程紀錄工具（${displayVersion} 本機靜態版）
========================================================

【壓縮檔內容】
- index.html      ：MileLog 主程式（雙擊即可離線使用）
- 操作手冊.html   ：完整圖文操作手冊（含實機畫面截圖與本版 Change Note）
- 使用說明.txt    ：快速文字指南

【快速開始（免安裝軟體、免申請 API Key、跨平台通用）】
1. 將整個壓縮檔解壓縮到個人電腦資料夾（Windows / macOS / Linux 皆可）。
2. 直接雙擊開啟「index.html」，即可在 Chrome / Edge / Safari / Firefox 中使用。
3. 首次使用請點左側「使用者資料」填寫姓名、員編、車牌、補助費率與常用地點／客戶／事由／行駛路線。

【日常登記（3 步驟，支援多點停靠 A→B→C→D→A）】
1. 選擇日期與起迄時間，輸入或快選起終點（可按「＋ 新增中途停靠點」加入多站，並可按「↩ 同起點」設定原點往返）。
2. 點擊步驟 1「在原版 Google 地圖開啟導航路線」確認路線並截圖（Win+Shift+S / Cmd+Shift+4）。
3. 切回網頁於步驟 2 先按 Ctrl + V（Mac 按 Cmd + V）貼上截圖，再於步驟 3 對照截圖填入里程與常用路線並按「儲存」。

【匯出報表與備份】
- 右上角可切換「依月份」、「依整年」或「全部累計」，以及「Notion／動森／Arc」三主題風格。
- 至「本機匯出 Word / Excel 與備份」可匯出含嵌入式截圖與中途點明細的 .xlsx / .docx，或下載 .json 備份檔。
`;

const htmlContent = fs.readFileSync(distHtmlPath);
const zip = new JSZip();
const folder = zip.folder('GasolineTracker_MVP');
folder.file('index.html', htmlContent);
folder.file('操作手冊.html', bundledManualHtml);
folder.file('使用說明.txt', readmeContent);

fs.mkdirSync(releaseDir, { recursive: true });
const zipBuffer = await zip.generateAsync({
  type: 'nodebuffer',
  compression: 'DEFLATE',
  compressionOptions: { level: 6 }
});

fs.writeFileSync(zipOutputPath, zipBuffer);
const sizeKb = (zipBuffer.length / 1024).toFixed(1);
console.log(`✅ 已成功打包 (${displayVersion})：${zipOutputPath} (${sizeKb} KB，已隨附 docs/manual.html)`);
