import fs from 'node:fs';
import path from 'node:path';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineFormat(mdLine) {
  return escapeHtml(mdLine)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function parseLatestChangeNote(changelogPath, targetVersion) {
  if (!fs.existsSync(changelogPath)) {
    return { heading: `v${targetVersion}`, html: '<p>無更新紀錄。</p>' };
  }
  const raw = fs.readFileSync(changelogPath, 'utf-8');
  const sections = raw.split(/\n(?=## \[)/g).filter((s) => s.startsWith('## ['));
  if (sections.length === 0) {
    return { heading: `v${targetVersion}`, html: '<p>無更新紀錄。</p>' };
  }

  const normalized = String(targetVersion || '').replace(/^v/i, '');
  const matched =
    sections.find((s) => s.startsWith(`## [${normalized}]`)) || sections[0];

  const lines = matched.split('\n');
  const heading = lines[0].replace(/^##\s*/, '').trim();
  const bodyLines = lines.slice(1);

  let html = '';
  let inList = false;
  for (const line of bodyLines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed === '---') {
      if (inList) {
        html += '</ul>\n';
        inList = false;
      }
      continue;
    }
    if (trimmed.startsWith('### ')) {
      if (inList) {
        html += '</ul>\n';
        inList = false;
      }
      html += `<h4>${escapeHtml(trimmed.slice(4))}</h4>\n`;
    } else if (trimmed.startsWith('- ')) {
      if (!inList) {
        html += '<ul>\n';
        inList = true;
      }
      html += `<li>${inlineFormat(trimmed.slice(2))}</li>\n`;
    } else {
      if (inList) {
        html += '</ul>\n';
        inList = false;
      }
      html += `<p>${inlineFormat(trimmed)}</p>\n`;
    }
  }
  if (inList) html += '</ul>\n';

  return { heading, html };
}

function loadScreenshotDataUri(assetsDir, filename) {
  const fullPath = path.join(assetsDir, filename);
  if (!fs.existsSync(fullPath)) {
    return '';
  }
  const b64 = fs.readFileSync(fullPath).toString('base64');
  return `data:image/png;base64,${b64}`;
}

export function generateManualHtml({ rootDir, version }) {
  const cleanVersion = String(version || '0.0.3').trim();
  const displayVersion = /^v/i.test(cleanVersion) ? cleanVersion : `v${cleanVersion}`;
  const assetsDir = path.join(rootDir, 'docs', 'manual-assets');
  const changelogPath = path.join(rootDir, 'CHANGELOG.md');
  const changeNote = parseLatestChangeNote(changelogPath, cleanVersion);
  const buildDate = new Date().toISOString().slice(0, 10);

  const img1 = loadScreenshotDataUri(assetsDir, '01_record_notion.png');
  const img2 = loadScreenshotDataUri(assetsDir, '02_date_picker.png');
  const img3 = loadScreenshotDataUri(assetsDir, '03_clock_picker.png');
  const img4 = loadScreenshotDataUri(assetsDir, '04_history_filter.png');
  const img5 = loadScreenshotDataUri(assetsDir, '05_export_preview.png');
  const img6 = loadScreenshotDataUri(assetsDir, '06_theme_acnh.png');

  const figure = (src, alt, caption) =>
    src
      ? `<figure class="shot"><img src="${src}" alt="${escapeHtml(alt)}" /><figcaption>${escapeHtml(caption)}</figcaption></figure>`
      : '';

  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MileLog 操作手冊（適用版本 ${escapeHtml(displayVersion)}）</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #37352f;
      font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif;
      line-height: 1.7;
    }
    .page {
      max-width: 920px;
      margin: 0 auto;
      padding: 40px 24px 72px;
    }
    .hero {
      border-bottom: 1px solid #ededeb;
      padding-bottom: 24px;
      margin-bottom: 28px;
    }
    .badge-row {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 12px;
    }
    .badge {
      display: inline-block;
      font-size: 12px;
      padding: 3px 10px;
      border-radius: 999px;
      background: #f1f1ef;
      color: #5a5955;
      font-weight: 500;
    }
    .badge-primary {
      background: #e7f0fa;
      color: #2383e2;
      font-weight: 600;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 30px;
      letter-spacing: -0.02em;
      color: #37352f;
    }
    .lead {
      margin: 0;
      color: #787774;
      font-size: 14px;
    }
    .toc {
      background: #f7f7f5;
      border: 1px solid #ededeb;
      border-radius: 10px;
      padding: 16px 20px;
      margin-bottom: 32px;
    }
    .toc-title {
      font-size: 12px;
      font-weight: 600;
      color: #9b9a97;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      margin: 0 0 8px;
    }
    .toc-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 6px 16px;
      font-size: 13px;
    }
    .toc a {
      color: #37352f;
      text-decoration: none;
      padding: 2px 4px;
      border-radius: 4px;
    }
    .toc a:hover {
      background: #efefed;
      color: #2383e2;
    }
    section {
      margin-bottom: 42px;
      padding-bottom: 28px;
      border-bottom: 1px solid #f1f1ef;
    }
    section:last-of-type {
      border-bottom: none;
    }
    h2 {
      font-size: 20px;
      margin: 0 0 12px;
      color: #37352f;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .step-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: #37352f;
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      flex-shrink: 0;
    }
    h4 {
      font-size: 14px;
      margin: 14px 0 6px;
      color: #37352f;
    }
    p, li {
      font-size: 14px;
      color: #37352f;
    }
    ul, ol {
      margin: 8px 0 14px;
      padding-left: 22px;
    }
    li {
      margin-bottom: 6px;
    }
    code, kbd {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 12.5px;
      background: #f1f1ef;
      border: 1px solid #e3e2df;
      border-radius: 4px;
      padding: 1px 6px;
      color: #37352f;
    }
    .callout {
      background: #f7f7f5;
      border-left: 3px solid #2383e2;
      border-radius: 6px;
      padding: 12px 16px;
      margin: 14px 0;
      font-size: 13.5px;
    }
    .callout-acnh {
      background: #f0f8ea;
      border-left: 3px solid #4ab89e;
    }
    .shot {
      margin: 18px 0;
      background: #fbfbfa;
      border: 1px solid #e9e9e7;
      border-radius: 10px;
      overflow: hidden;
    }
    .shot img {
      display: block;
      width: 100%;
      height: auto;
    }
    .shot figcaption {
      font-size: 12px;
      color: #787774;
      padding: 10px 14px;
      border-top: 1px solid #ededeb;
      background: #f7f7f5;
    }
    .shot-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 16px;
      margin: 18px 0;
    }
    .shot-grid .shot {
      margin: 0;
    }
    .changelog-box {
      background: #f7f7f5;
      border: 1px solid #e9e9e7;
      border-radius: 10px;
      padding: 18px 22px;
    }
    .changelog-meta {
      font-size: 12px;
      color: #787774;
      margin-bottom: 10px;
    }
    .footer {
      text-align: center;
      font-size: 12px;
      color: #9b9a97;
      margin-top: 32px;
      padding-top: 20px;
      border-top: 1px solid #ededeb;
    }
    @media print {
      .page { max-width: 100%; padding: 16px; }
      section { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="page">
    <header class="hero">
      <div class="badge-row">
        <span class="badge badge-primary">支援版本：${escapeHtml(displayVersion)}</span>
        <span class="badge">打包日期：${escapeHtml(buildDate)}</span>
        <span class="badge">跨平台純靜態離線版（免安裝 · 免 API Key）</span>
      </div>
      <h1>MileLog 業務外出交通里程紀錄工具 — 操作手冊</h1>
      <p class="lead">本手冊隨附於發行壓縮檔內，免連網即可離線瀏覽。完整說明日常登記、地圖截圖、排序篩選、報表匯出、主題切換與當版更新重點。</p>
    </header>

    <nav class="toc" aria-label="手冊目錄">
      <div class="toc-title">快速目錄</div>
      <div class="toc-grid">
        <a href="#sec-start">1. 啟動與首次個人資料設定</a>
        <a href="#sec-record">2. 登記外出行程與地圖截圖</a>
        <a href="#sec-pickers">3. 使用月曆日期與圓形時鐘選擇器</a>
        <a href="#sec-history">4. 查詢、排序與進階篩選紀錄</a>
        <a href="#sec-export">5. 整年／月份切換與匯出 Word / Excel</a>
        <a href="#sec-theme">6. 即時切換主題風格（Notion／動森）</a>
        <a href="#sec-changelog">7. 支援版本與本版更新說明 (Change Note)</a>
        <a href="#sec-faq">8. 常見問題 FAQ</a>
      </div>
    </nav>

    <section id="sec-start">
      <h2><span class="step-num">1</span> 啟動與首次個人資料設定</h2>
      <ol>
        <li>將下載的壓縮檔解壓縮到個人電腦資料夾，直接雙擊開啟 <code>index.html</code>（支援 Windows / macOS / Linux 及手機瀏覽器）。</li>
        <li>點擊左側（或右上角）<strong>「使用者資料」</strong>，填入<strong>填報人姓名、員工編號、部門、職稱、車牌號碼</strong>與<strong>汽車／機車每公里補助費率</strong>，按<strong>「儲存使用者資料至本機」</strong>。</li>
        <li>在同一頁下方可預先建立<strong>常用地點</strong>（如公司總部、常拜訪客戶）、<strong>常用客戶</strong>與<strong>常用事由</strong>，日後登記行程時可一鍵帶入。</li>
      </ol>
      <div class="callout">
        <strong>資料隱私與隔離：</strong>所有資料皆儲存在您個人瀏覽器的本機空間，不需登入帳號、不會上傳至伺服器，每位同事各自下載使用完全互不影響。
      </div>
    </section>

    <section id="sec-record">
      <h2><span class="step-num">2</span> 登記外出行程與 Google 地圖截圖</h2>
      <ol>
        <li>於<strong>「新增行程與路線截圖」</strong>頁填寫日期、出發／結束時間，以及起終點、客戶與事由（可自由輸入、從下拉選單選取，或直接點欄位下方的常用標籤；按<strong>「互換起終點」</strong>可快速登記回程）。</li>
        <li>點擊右側步驟 1 的<strong>「在原版 Google 地圖開啟導航路線」</strong>，系統會自動帶入起終點與交通方式（汽車／機車）。</li>
        <li>在 Google 地圖確認實際行駛路線與公里數後，以系統截圖：Windows 按 <kbd>Win</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>、Mac 按 <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd>。</li>
        <li>切回 MileLog 填入導航公里數，直接按 <kbd>Ctrl</kbd>+<kbd>V</kbd>（Mac 按 <kbd>Cmd</kbd>+<kbd>V</kbd>）貼上截圖，或拖曳／從手機相簿選取圖片，最後按<strong>「儲存此筆行程至本機紀錄」</strong>即可。</li>
      </ol>
      ${figure(img1, '新增行程與路線截圖主畫面', '圖 1：新增行程與路線截圖主畫面（Notion 風格），左欄填寫行程屬性與常用標籤，右欄一鍵開啟原版 Google 地圖並貼上截圖。')}
    </section>

    <section id="sec-pickers">
      <h2><span class="step-num">3</span> 使用月曆日期與圓形時鐘選擇器</h2>
      <ul>
        <li><strong>月曆日期選擇器</strong>：點擊「日期」欄位開啟月曆彈窗，可點選日期、點擊上方 <code>YYYY 年 MM 月 ▾</code> 展開<strong>年份網格快速跳年</strong>、按左下角<strong>「今天」</strong>快速跳回今日，或點右上角鍵盤圖示直接輸入 <code>YYYY-MM-DD</code>。</li>
        <li><strong>圓形時鐘時間選擇器</strong>：點擊「出發時間」或「結束時間」開啟圓盤，先點選或拖曳小時（選完自動切換分鐘）、選擇 <code>AM / PM</code> 與分鐘（支援 <code>-1 / +1 分</code> 微調與「現在」快捷鍵），亦可點左下角鍵盤圖示直接輸入數字（輸入 24 小時制如 <code>19</code> 會自動換算為 <code>7 PM</code>）。</li>
      </ul>
      <div class="shot-grid">
        ${figure(img2, '月曆日期選擇器畫面', '圖 2：月曆日期選擇器，支援月份切換、年份快速跳選與鍵盤輸入。')}
        ${figure(img3, '圓形時鐘時間選擇器畫面', '圖 3：圓形時鐘時間選擇器，支援指針拖曳、AM/PM 與 24H 預覽。')}
      </div>
    </section>

    <section id="sec-history">
      <h2><span class="step-num">4</span> 查詢、排序與進階篩選本機行程紀錄</h2>
      <ol>
        <li>切換至<strong>「本機行程紀錄」</strong>頁，上方提供全文關鍵字搜尋、交通方式篩選（全部／汽車／機車），以及 6 種排序依據（出發時間、抵達時間、里程數、起點、終點、交通方式）與升冪／降冪切換。</li>
        <li>點擊<strong>「進階篩選」</strong>可進一步依起點包含、終點包含、最小／最大里程區間、出發／抵達時間區間精準過濾，按<strong>「重設篩選」</strong>即可恢復全部顯示。</li>
        <li>點擊任一筆行程卡片可展開詳情視窗，檢視大張路線截圖，並可進行<strong>編輯紀錄</strong>或<strong>刪除此筆紀錄</strong>。</li>
      </ol>
      ${figure(img4, '本機行程紀錄與進階篩選畫面', '圖 4：本機行程紀錄頁，展示多條件排序、展開後的進階篩選列與紀錄卡片列表。')}
    </section>

    <section id="sec-export">
      <h2><span class="step-num">5</span> 切換統計區間與本機匯出 Word / Excel / 備份</h2>
      <ul>
        <li><strong>切換單月／整年統計</strong>：透過右上角區間下拉選單，可自由切換<strong>依月份統計</strong>（例：<code>2026 年 12 月</code>）、<strong>依整年統計</strong>（例：<code>2026 年整年</code>）或<strong>全部紀錄累計</strong>，上方 KPI、紀錄列表與報表檔名會即時連動。</li>
        <li><strong>匯出 Word 與 Excel</strong>：進入<strong>「本機匯出 Word / Excel 與備份」</strong>，可即時預覽表格與文件內容，一鍵下載含個人抬頭、明細、總計與嵌入式路線截圖的 <code>.xlsx</code> 與 <code>.docx</code>。使用 Chrome / Edge 時可先按<strong>「指定本機檔覆寫」</strong>，後續新增紀錄直接原地更新同一份檔案。</li>
        <li><strong>JSON 備份與換機還原</strong>：定期點擊<strong>「匯出本機備份 (.json)」</strong>保存於硬碟或隨身碟；更換電腦或瀏覽器時，點<strong>「匯入還原 (.json)」</strong>（支援覆蓋還原或合併匯入）即可無痛轉移所有紀錄與截圖。</li>
      </ul>
      ${figure(img5, '本機匯出 Word Excel 與預覽畫面', '圖 5：本機匯出中心，可一鍵匯出 Excel / Word、下載 JSON 備份，並於下方即時預覽報表內容。')}
    </section>

    <section id="sec-theme">
      <h2><span class="step-num">6</span> 即時切換介面風格（Notion ／ 動森）</h2>
      <p>點擊右上角的風格切換鈕，即可在不影響資料的前提下即時切換兩套介面風格，並自動記住您的偏好：</p>
      <ul>
        <li><strong>Notion 風格</strong>：純白極簡文件畫布、暖淺灰工作區側欄與淺灰懸停回饋，適合專注辦公與整理報表。</li>
        <li><strong>動森風格</strong>：奶油米白點點底紋、大圓角白色氣泡卡片、薄荷葉綠按鈕與圓潤友善字體，輕鬆療癒。</li>
      </ul>
      <div class="callout callout-acnh">
        切換主題後，月曆日期選擇器、圓形時鐘指針與氣泡彈窗皆會同步套用對應配色。
      </div>
      ${figure(img6, '動森風格介面畫面', '圖 6：切換為「動森」風格後的奶油色氣泡卡片與柔和薄荷綠介面。')}
    </section>

    <section id="sec-changelog">
      <h2><span class="step-num">7</span> 支援版本與本版更新說明（Change Note）</h2>
      <div class="changelog-box">
        <div class="changelog-meta">本手冊適用版本：<strong>${escapeHtml(displayVersion)}</strong> · 對應變更段落：<code>${escapeHtml(changeNote.heading)}</code></div>
        ${changeNote.html}
      </div>
    </section>

    <section id="sec-faq">
      <h2><span class="step-num">8</span> 常見問題 FAQ</h2>
      <ul>
        <li><strong>Q：下載 ZIP 後打開 <code>index.html</code> 變成空白頁？</strong><br/>A：請確認下載的是 GitHub Release 頁面下方的 <code>GasolineTracker_&lt;版本&gt;.zip</code>，而非 <code>Source code (zip)</code>，並請先「完整解壓縮」後再雙擊 <code>index.html</code>。</li>
        <li><strong>Q：清除瀏覽器快取會讓紀錄不見嗎？</strong><br/>A：若清除瀏覽器網站資料（IndexedDB / LocalStorage）可能會一併清空紀錄，建議每月報帳完畢後順手點一次「匯出本機備份 (.json)」留存。</li>
        <li><strong>Q：更新到新版 ZIP 後，原本的紀錄還在嗎？</strong><br/>A：若解壓縮於同路徑開啟，多數瀏覽器可沿用本機資料；為求保險，升級前先在舊版匯出一次 <code>.json</code> 備份，再用新版匯入即可 100% 保留所有歷史紀錄與設定。</li>
      </ul>
    </section>

    <footer class="footer">
      MileLog 業務外出交通里程紀錄工具 · 操作手冊 (${escapeHtml(displayVersion)}) · 純本機離線靜態版
    </footer>
  </div>
</body>
</html>
`;
}

// Allow running standalone via `node scripts/build-manual.mjs`
if (import.meta.url === `file://${process.argv[1]}`) {
  const rootDir = process.cwd();
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf-8'));
  const version = process.env.RELEASE_TAG || pkg.version || '0.0.3';
  const html = generateManualHtml({ rootDir, version });
  const outPath = path.join(rootDir, 'docs', 'manual.html');
  fs.writeFileSync(outPath, html, 'utf-8');
  console.log(`✅ 已產出離線圖文操作手冊：${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB, 版本 ${version})`);
}
