import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, FolderSync, HardDriveDownload, Upload } from 'lucide-react';
import type { ExportLogEntry, TripRecord, UserProfile } from '../types/models';
import { buildExportBaseFilename } from '../domain/filename';
import { calculateTripAllowance, getRateForVehicle, summarizeTrips } from '../domain/mileageCalc';
import { formatPeriodLabel, sortTripsAsc } from '../domain/tripFilter';
import { supportsFileSystemAccess } from '../exporters/fileWriter';

interface ExportTabProps {
  profile: UserProfile;
  monthScope: string;
  trips: TripRecord[];
  exportLogs: ExportLogEntry[];
  unexportedChanges: number;
  boundExcelName: string | null;
  boundWordName: string | null;
  onExportExcel: () => Promise<void>;
  onExportWord: () => Promise<void>;
  onExportBoth: () => Promise<void>;
  onBindExcelFile: () => Promise<void>;
  onBindWordFile: () => Promise<void>;
  onExportJsonBackup: () => Promise<void>;
  onImportJsonBackup: (file: File, mode: 'overwrite' | 'merge') => Promise<void>;
}

export const ExportTab: React.FC<ExportTabProps> = ({
  profile,
  monthScope,
  trips,
  exportLogs,
  unexportedChanges,
  boundExcelName,
  boundWordName,
  onExportExcel,
  onExportWord,
  onExportBoth,
  onBindExcelFile,
  onBindWordFile,
  onExportJsonBackup,
  onImportJsonBackup
}) => {
  const [previewMode, setPreviewMode] = useState<'excel' | 'word'>('excel');
  const [restoreMode, setRestoreMode] = useState<'overwrite' | 'merge'>('overwrite');
  const [busy, setBusy] = useState(false);

  const sortedTrips = sortTripsAsc(trips);
  const summary = summarizeTrips(sortedTrips, profile);
  const baseFilename = buildExportBaseFilename(monthScope, profile);
  const periodLabel = formatPeriodLabel(monthScope);
  const canBindLocal = supportsFileSystemAccess();

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4">
      {/* Export Control Center */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-slate-900">本機累積報表匯出中心（無雲端依賴）</h2>
            <p className="text-xs text-slate-500">
              彙整目前區間（{periodLabel}）的所有累積紀錄與原版地圖截圖，直接另存或覆寫至本機硬碟
            </p>
          </div>
          <button
            type="button"
            disabled={busy || sortedTrips.length === 0}
            onClick={() => void runAction(onExportBoth)}
            className="text-xs sm:text-sm font-medium px-4 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Download className="w-4 h-4" /> 一次匯出 Excel + Word
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Excel Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                    XLSX
                  </span>
                  <span className="text-sm font-medium text-slate-900 truncate" data-testid="excel-filename">
                    {baseFilename}.xlsx
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  包含 {summary.tripCount} 筆累積紀錄、{summary.screenshotCount} 張截圖
                  {boundExcelName ? ` · 已綁定覆寫：${boundExcelName}` : ''}
                </p>
              </div>
              <span
                className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${
                  unexportedChanges > 0
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                {unexportedChanges > 0 ? '有新紀錄' : '已最新'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || sortedTrips.length === 0}
                onClick={() => void runAction(onExportExcel)}
                className="text-xs px-3 py-1.5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> 匯出／更新本機 Excel
              </button>
              {canBindLocal && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(onBindExcelFile)}
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <FolderSync className="w-3.5 h-3.5" /> 指定本機檔覆寫
                </button>
              )}
            </div>
          </div>

          {/* Word Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-800 border border-blue-200">
                    DOCX
                  </span>
                  <span className="text-sm font-medium text-slate-900 truncate" data-testid="word-filename">
                    {baseFilename}.docx
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  包含 {summary.tripCount} 筆累積紀錄、{summary.screenshotCount} 張截圖
                  {boundWordName ? ` · 已綁定覆寫：${boundWordName}` : ''}
                </p>
              </div>
              <span
                className={`text-xs px-2 py-0.5 rounded-full border shrink-0 ${
                  unexportedChanges > 0
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                {unexportedChanges > 0 ? '有新紀錄' : '已最新'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || sortedTrips.length === 0}
                onClick={() => void runAction(onExportWord)}
                className="text-xs px-3 py-1.5 rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" /> 匯出／更新本機 Word
              </button>
              {canBindLocal && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(onBindWordFile)}
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1"
                >
                  <FolderSync className="w-3.5 h-3.5" /> 指定本機檔覆寫
                </button>
              )}
            </div>
          </div>
        </div>

        {/* JSON Backup & Restore */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-slate-900">本機紀錄備份與換機還原（JSON）</div>
            <p className="text-xs text-slate-500">
              完整打包使用者資料、常用地點、所有歷史行程與地圖截圖，跨電腦或跨瀏覽器一鍵還原
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void runAction(onExportJsonBackup)}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <HardDriveDownload className="w-3.5 h-3.5" /> 匯出本機備份 (.json)
            </button>
            <select
              aria-label="JSON 還原模式"
              value={restoreMode}
              onChange={(e) => setRestoreMode(e.target.value as 'overwrite' | 'merge')}
              className="text-xs bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-slate-700"
            >
              <option value="overwrite">覆蓋還原</option>
              <option value="merge">合併匯入</option>
            </select>
            <label className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> 匯入還原 (.json)
              <input
                type="file"
                accept="application/json,.json"
                aria-label="選擇 JSON 備份檔"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void runAction(() => onImportJsonBackup(file, restoreMode));
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>

        {/* Export Logs */}
        {exportLogs.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
            <div className="text-xs font-medium text-slate-500">最近本機匯出紀錄</div>
            <ul className="space-y-1 text-xs text-slate-700">
              {exportLogs.slice(0, 5).map((log) => (
                <li key={log.id} className="flex items-start gap-2">
                  <span className="text-slate-400 font-mono shrink-0 tabular-nums">
                    {log.timestamp.replace('T', ' ').slice(0, 16)}
                  </span>
                  <span>
                    [{log.mode === 'overwrite' ? '原地覆寫' : '本機下載'}] {log.filename}（共 {log.tripCount} 筆，
                    {log.totalKm.toFixed(1)} km）
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Live Preview Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">匯出檔案即時預覽</h2>
            <p className="text-xs text-slate-500">切換檢視產出的 Excel 工作表與 Word 報帳文件內容</p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-100 text-xs">
            <button
              type="button"
              onClick={() => setPreviewMode('excel')}
              className={`px-3 py-1 rounded-md font-medium transition ${
                previewMode === 'excel' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              Excel 預覽
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('word')}
              className={`px-3 py-1 rounded-md font-medium transition ${
                previewMode === 'word' ? 'bg-slate-900 text-white' : 'text-slate-600'
              }`}
            >
              Word 預覽
            </button>
          </div>
        </div>

        {previewMode === 'excel' ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-xs text-left border-collapse min-w-[680px]">
              <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-medium">#</th>
                  <th className="py-2.5 px-3 font-medium">日期與時間</th>
                  <th className="py-2.5 px-3 font-medium">出發地點 → 結束地點</th>
                  <th className="py-2.5 px-3 font-medium">客戶／事由</th>
                  <th className="py-2.5 px-3 font-medium text-right">里程 (km)</th>
                  <th className="py-2.5 px-3 font-medium text-right">補助 (NT$)</th>
                  <th className="py-2.5 px-3 font-medium">路線截圖</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sortedTrips.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      本區間尚無可預覽之行程紀錄
                    </td>
                  </tr>
                ) : (
                  sortedTrips.map((trip, idx) => {
                    const fee = calculateTripAllowance(trip.distanceKm, getRateForVehicle(profile, trip.vehicleType));
                    return (
                      <tr key={trip.tripId} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 tabular-nums text-slate-500">{idx + 1}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap tabular-nums">
                          {trip.date}
                          <br />
                          <span className="text-slate-500">
                            {trip.departureTime}–{trip.arrivalTime}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-slate-900">{trip.origin}</div>
                          <div className="text-slate-500">→ {trip.destination}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-slate-900">{trip.clientName || '—'}</div>
                          <div className="text-slate-500">{trip.purpose || '—'}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{trip.distanceKm.toFixed(1)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">{fee.toLocaleString()}</td>
                        <td className="py-2.5 px-3">
                          {trip.screenshotDataUrl ? (
                            <img
                              src={trip.screenshotDataUrl}
                              alt="截圖"
                              className="w-20 h-11 object-cover rounded border border-slate-200"
                            />
                          ) : (
                            <span className="text-slate-400">無截圖</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="bg-slate-100 font-semibold border-t border-slate-200">
                <tr>
                  <td colSpan={4} className="py-2.5 px-3 text-right">
                    {profile.employeeName || '填報人'} 累積總計（共 {summary.tripCount} 筆）
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{summary.totalKm.toFixed(1)} km</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">NT$ {summary.totalAllowance.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-slate-500 font-normal">含 {summary.screenshotCount} 張截圖</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-6 space-y-5">
            <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
              <div>
                <div className="text-xs text-slate-500">WORD 報表預覽 (.docx)</div>
                <h3 className="text-base font-bold mt-0.5 text-slate-900">
                  業務外出交通里程申報表（{periodLabel}）
                </h3>
              </div>
              <div className="text-xs text-slate-600" data-testid="word-author-meta">
                填報人：{profile.employeeName || '未填寫'}
                {profile.employeeId ? ` (${profile.employeeId})` : ''} · {[profile.department, profile.jobTitle].filter(Boolean).join(' ') || '—'} · 車牌：{profile.licensePlate || '—'}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <div className="text-xs text-slate-500">總外出次數</div>
                <div className="text-base font-bold tabular-nums mt-0.5">{summary.tripCount} 趟</div>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <div className="text-xs text-slate-500">總行駛里程</div>
                <div className="text-base font-bold tabular-nums mt-0.5">{summary.totalKm.toFixed(1)} km</div>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <div className="text-xs text-slate-500">申報交通津貼</div>
                <div className="text-base font-bold tabular-nums mt-0.5">NT$ {summary.totalAllowance.toLocaleString()}</div>
              </div>
            </div>

            <div className="space-y-3">
              {sortedTrips.map((trip, idx) => {
                const rate = getRateForVehicle(profile, trip.vehicleType);
                const fee = calculateTripAllowance(trip.distanceKm, rate);
                return (
                  <div key={trip.tripId} className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                      <div className="text-xs font-semibold text-slate-900">
                        紀錄 #{idx + 1} · {trip.date}（{trip.departureTime} – {trip.arrivalTime}）
                      </div>
                      <div className="text-xs font-bold tabular-nums text-slate-900">
                        {trip.distanceKm.toFixed(1)} km · NT$ {fee.toLocaleString()}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      <div className="md:col-span-6 space-y-1 text-xs text-slate-700">
                        <div>
                          <span className="text-slate-500">出發地點：</span>
                          {trip.origin}
                        </div>
                        <div>
                          <span className="text-slate-500">結束地點：</span>
                          {trip.destination}
                        </div>
                        <div>
                          <span className="text-slate-500">拜訪客戶：</span>
                          {trip.clientName || '—'}
                        </div>
                        <div>
                          <span className="text-slate-500">事由備註：</span>
                          {trip.purpose || '—'}
                        </div>
                        <div>
                          <span className="text-slate-500">行駛路線：</span>
                          {trip.routeSummary || 'Google 導航路線'}（{trip.vehicleType === 'scooter' ? '機車' : '汽車'}）
                        </div>
                      </div>
                      <div className="md:col-span-6">
                        {trip.screenshotDataUrl ? (
                          <img
                            src={trip.screenshotDataUrl}
                            alt="Word 內嵌路線截圖"
                            className="w-full h-36 object-contain rounded-lg border border-slate-200 bg-slate-50"
                          />
                        ) : (
                          <div className="w-full h-24 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400">
                            未附截圖
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
