import React, { useState } from 'react';
import { Download, FileSpreadsheet, FileText, FolderSync, HardDriveDownload, Upload } from 'lucide-react';
import type { ExportLogEntry, TripRecord, UserProfile } from '../types/models';
import { buildExportBaseFilename } from '../domain/filename';
import { calculateTripAllowance, getRateForVehicle, summarizeTrips } from '../domain/mileageCalc';
import { normalizeWaypoints } from '../domain/mapsUrl';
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
    <section className="space-y-8">
      {/* Export Control Center */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-[#EDEDEB]">
          <div className="space-y-0.5">
            <h2 className="text-sm font-semibold text-[#37352F]">本機累積報表匯出中心（無雲端依賴）</h2>
            <p className="text-xs text-[#787774]">
              彙整目前區間（{periodLabel}）的所有累積紀錄與原版地圖截圖，直接另存或覆寫至本機硬碟
            </p>
          </div>
          <button
            type="button"
            disabled={busy || sortedTrips.length === 0}
            onClick={() => void runAction(onExportBoth)}
            className="text-xs sm:text-sm font-medium px-4 py-2 rounded-md bg-[#2383E2] text-white hover:bg-[#1B6EC2] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 shrink-0 transition"
          >
            <Download className="w-4 h-4" /> 一次匯出 Excel + Word
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Excel Card */}
          <div className="rounded-lg border border-[#E9E9E7] bg-[#FBFBFA] p-4 space-y-3 hover:bg-[#F7F7F5] transition">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#E7F3EE] text-[#2F6F4E]">
                    XLSX
                  </span>
                  <span className="text-sm font-medium text-[#37352F] truncate" data-testid="excel-filename">
                    {baseFilename}.xlsx
                  </span>
                </div>
                <p className="text-xs text-[#787774] mt-1">
                  包含 {summary.tripCount} 筆累積紀錄、{summary.screenshotCount} 張截圖
                  {boundExcelName ? ` · 已綁定覆寫：${boundExcelName}` : ''}
                </p>
              </div>
              <span
                className={`text-[11px] px-2 py-0.5 rounded shrink-0 ${
                  unexportedChanges > 0
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-[#F1F1EF] text-[#787774]'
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
                className="text-xs px-3 py-1.5 rounded-md bg-[#37352F] text-white hover:bg-[#22211D] disabled:opacity-50 inline-flex items-center gap-1.5 transition"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" /> 匯出／更新本機 Excel
              </button>
              {canBindLocal && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(onBindExcelFile)}
                  className="notion-ghost-btn text-xs px-3 py-1.5 border border-[#DFDFDC] bg-white text-[#37352F] inline-flex items-center gap-1"
                >
                  <FolderSync className="w-3.5 h-3.5 text-[#787774]" /> 指定本機檔覆寫
                </button>
              )}
            </div>
          </div>

          {/* Word Card */}
          <div className="rounded-lg border border-[#E9E9E7] bg-[#FBFBFA] p-4 space-y-3 hover:bg-[#F7F7F5] transition">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#E7F0FA] text-[#2383E2]">
                    DOCX
                  </span>
                  <span className="text-sm font-medium text-[#37352F] truncate" data-testid="word-filename">
                    {baseFilename}.docx
                  </span>
                </div>
                <p className="text-xs text-[#787774] mt-1">
                  包含 {summary.tripCount} 筆累積紀錄、{summary.screenshotCount} 張截圖
                  {boundWordName ? ` · 已綁定覆寫：${boundWordName}` : ''}
                </p>
              </div>
              <span
                className={`text-[11px] px-2 py-0.5 rounded shrink-0 ${
                  unexportedChanges > 0
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-[#F1F1EF] text-[#787774]'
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
                className="text-xs px-3 py-1.5 rounded-md bg-[#37352F] text-white hover:bg-[#22211D] disabled:opacity-50 inline-flex items-center gap-1.5 transition"
              >
                <FileText className="w-3.5 h-3.5" /> 匯出／更新本機 Word
              </button>
              {canBindLocal && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(onBindWordFile)}
                  className="notion-ghost-btn text-xs px-3 py-1.5 border border-[#DFDFDC] bg-white text-[#37352F] inline-flex items-center gap-1"
                >
                  <FolderSync className="w-3.5 h-3.5 text-[#787774]" /> 指定本機檔覆寫
                </button>
              )}
            </div>
          </div>
        </div>

        {/* JSON Backup Callout */}
        <div className="rounded-lg border border-[#EDEDEB] bg-[#F7F7F5] p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-[#37352F]">本機紀錄備份與換機還原（JSON）</div>
            <p className="text-xs text-[#787774]">
              完整打包使用者資料、常用地點、所有歷史行程與地圖截圖，跨電腦或跨瀏覽器一鍵還原
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void runAction(onExportJsonBackup)}
              className="notion-ghost-btn text-xs px-3 py-1.5 border border-[#DFDFDC] bg-white text-[#37352F] inline-flex items-center gap-1.5"
            >
              <HardDriveDownload className="w-3.5 h-3.5 text-[#787774]" /> 匯出本機備份 (.json)
            </button>
            <select
              aria-label="JSON 還原模式"
              value={restoreMode}
              onChange={(e) => setRestoreMode(e.target.value as 'overwrite' | 'merge')}
              className="notion-input text-xs px-2 py-1.5"
            >
              <option value="overwrite">覆蓋還原</option>
              <option value="merge">合併匯入</option>
            </select>
            <label className="notion-ghost-btn text-xs px-3 py-1.5 border border-[#DFDFDC] bg-white text-[#37352F] inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#787774]" /> 匯入還原 (.json)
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
          <div className="rounded-lg border border-[#EDEDEB] bg-white p-3.5 space-y-1.5">
            <div className="text-[11px] font-medium text-[#9B9A97]">最近本機匯出紀錄</div>
            <ul className="space-y-1 text-xs text-[#5A5955]">
              {exportLogs.slice(0, 5).map((log) => (
                <li key={log.id} className="flex items-start gap-2">
                  <span className="text-[#9B9A97] font-mono shrink-0 tabular-nums">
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
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EDEDEB]">
          <div>
            <h2 className="text-sm font-semibold text-[#37352F]">匯出檔案即時預覽</h2>
            <p className="text-xs text-[#787774]">切換檢視產出的 Excel 工作表與 Word 報帳文件內容</p>
          </div>
          <div className="inline-flex rounded-md border border-[#E9E9E7] p-0.5 bg-[#F7F7F5] text-xs">
            <button
              type="button"
              onClick={() => setPreviewMode('excel')}
              className={`px-3 py-1 rounded font-medium transition ${
                previewMode === 'excel' ? 'bg-white text-[#37352F] shadow-2xs' : 'text-[#787774] hover:text-[#37352F]'
              }`}
            >
              Excel 預覽
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('word')}
              className={`px-3 py-1 rounded font-medium transition ${
                previewMode === 'word' ? 'bg-white text-[#37352F] shadow-2xs' : 'text-[#787774] hover:text-[#37352F]'
              }`}
            >
              Word 預覽
            </button>
          </div>
        </div>

        {previewMode === 'excel' ? (
          <div className="overflow-x-auto rounded-lg border border-[#E9E9E7]">
            <table className="w-full text-xs text-left border-collapse min-w-[680px]">
              <thead className="bg-[#F7F7F5] text-[#787774] border-b border-[#E9E9E7]">
                <tr>
                  <th className="py-2.5 px-3 font-medium">#</th>
                  <th className="py-2.5 px-3 font-medium">日期與時間</th>
                  <th className="py-2.5 px-3 font-medium">起點 → 中途點 → 終點</th>
                  <th className="py-2.5 px-3 font-medium">客戶／事由</th>
                  <th className="py-2.5 px-3 font-medium text-right">里程 (km)</th>
                  <th className="py-2.5 px-3 font-medium text-right">補助 (NT$)</th>
                  <th className="py-2.5 px-3 font-medium">路線截圖</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDEDEB]">
                {sortedTrips.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-[#9B9A97]">
                      本區間尚無可預覽之行程紀錄
                    </td>
                  </tr>
                ) : (
                  sortedTrips.map((trip, idx) => {
                    const fee = calculateTripAllowance(trip.distanceKm, getRateForVehicle(profile, trip.vehicleType));
                    const waypoints = normalizeWaypoints(trip.waypoints);
                    return (
                      <tr key={trip.tripId} className="hover:bg-[#FBFBFA]">
                        <td className="py-2.5 px-3 tabular-nums text-[#9B9A97]">{idx + 1}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap tabular-nums">
                          {trip.date}
                          <br />
                          <span className="text-[#787774]">
                            {trip.departureTime}–{trip.arrivalTime}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-[#37352F]">{trip.origin}</div>
                          {waypoints.map((wp, wIdx) => (
                            <div key={`exp_wp_${trip.tripId}_${wIdx}`} className="text-[#2383E2]">
                              經 {wIdx + 1} · {wp}
                            </div>
                          ))}
                          <div className="text-[#787774]">→ {trip.destination}</div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-[#37352F]">{trip.clientName || '—'}</div>
                          <div className="text-[#787774]">{trip.purpose || '—'}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{trip.distanceKm.toFixed(1)}</td>
                        <td className="py-2.5 px-3 text-right tabular-nums">{fee.toLocaleString()}</td>
                        <td className="py-2.5 px-3">
                          {trip.screenshotDataUrl ? (
                            <img
                              src={trip.screenshotDataUrl}
                              alt="截圖"
                              className="w-20 h-11 object-cover rounded border border-[#E9E9E7]"
                            />
                          ) : (
                            <span className="text-[#9B9A97]">無截圖</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="bg-[#F7F7F5] font-semibold border-t border-[#E9E9E7]">
                <tr>
                  <td colSpan={4} className="py-2.5 px-3 text-right">
                    {profile.employeeName || '填報人'} 累積總計（共 {summary.tripCount} 筆）
                  </td>
                  <td className="py-2.5 px-3 text-right tabular-nums">{summary.totalKm.toFixed(1)} km</td>
                  <td className="py-2.5 px-3 text-right tabular-nums">NT$ {summary.totalAllowance.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-[#787774] font-normal">含 {summary.screenshotCount} 張截圖</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="rounded-lg border border-[#E9E9E7] bg-[#FBFBFA] p-5 sm:p-7 space-y-5">
            <div className="border-b border-[#EDEDEB] pb-3.5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
              <div>
                <div className="text-[11px] text-[#9B9A97]">WORD 報表預覽 (.docx)</div>
                <h3 className="text-base font-bold mt-0.5 text-[#37352F]">
                  業務外出交通里程申報表（{periodLabel}）
                </h3>
              </div>
              <div className="text-xs text-[#787774]" data-testid="word-author-meta">
                填報人：{profile.employeeName || '未填寫'}
                {profile.employeeId ? ` (${profile.employeeId})` : ''} · {[profile.department, profile.jobTitle].filter(Boolean).join(' ') || '—'} · 車牌：{profile.licensePlate || '—'}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-lg bg-white border border-[#E9E9E7]">
                <div className="text-xs text-[#787774]">總外出次數</div>
                <div className="text-base font-semibold tabular-nums mt-0.5">{summary.tripCount} 趟</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#E9E9E7]">
                <div className="text-xs text-[#787774]">總行駛里程</div>
                <div className="text-base font-semibold tabular-nums mt-0.5">{summary.totalKm.toFixed(1)} km</div>
              </div>
              <div className="p-3 rounded-lg bg-white border border-[#E9E9E7]">
                <div className="text-xs text-[#787774]">申報交通津貼</div>
                <div className="text-base font-semibold tabular-nums mt-0.5">NT$ {summary.totalAllowance.toLocaleString()}</div>
              </div>
            </div>

            <div className="space-y-3">
              {sortedTrips.map((trip, idx) => {
                const rate = getRateForVehicle(profile, trip.vehicleType);
                const fee = calculateTripAllowance(trip.distanceKm, rate);
                const waypoints = normalizeWaypoints(trip.waypoints);
                return (
                  <div key={trip.tripId} className="rounded-lg border border-[#E9E9E7] bg-white p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDEDEB] pb-2">
                      <div className="text-xs font-semibold text-[#37352F]">
                        紀錄 #{idx + 1} · {trip.date}（{trip.departureTime} – {trip.arrivalTime}）
                      </div>
                      <div className="text-xs font-semibold tabular-nums text-[#37352F]">
                        {trip.distanceKm.toFixed(1)} km · NT$ {fee.toLocaleString()}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      <div className="md:col-span-6 space-y-1 text-xs text-[#5A5955]">
                        <div>
                          <span className="text-[#9B9A97]">出發地點：</span>
                          {trip.origin}
                        </div>
                        {waypoints.length > 0 && (
                          <div>
                            <span className="text-[#9B9A97]">中途停靠：</span>
                            {waypoints.join(' → ')}
                          </div>
                        )}
                        <div>
                          <span className="text-[#9B9A97]">結束地點：</span>
                          {trip.destination}
                        </div>
                        <div>
                          <span className="text-[#9B9A97]">拜訪客戶：</span>
                          {trip.clientName || '—'}
                        </div>
                        <div>
                          <span className="text-[#9B9A97]">事由備註：</span>
                          {trip.purpose || '—'}
                        </div>
                        <div>
                          <span className="text-[#9B9A97]">行駛路線：</span>
                          {trip.routeSummary || 'Google 導航路線'}（{trip.vehicleType === 'scooter' ? '機車' : '汽車'}）
                        </div>
                      </div>
                      <div className="md:col-span-6">
                        {trip.screenshotDataUrl ? (
                          <img
                            src={trip.screenshotDataUrl}
                            alt="Word 內嵌路線截圖"
                            className="w-full h-36 object-contain rounded border border-[#E9E9E7] bg-[#FBFBFA]"
                          />
                        ) : (
                          <div className="w-full h-24 rounded border border-dashed border-[#DFDFDC] flex items-center justify-center text-xs text-[#9B9A97]">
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
