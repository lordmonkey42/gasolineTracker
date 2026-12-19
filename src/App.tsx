import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardList, Download, Map, PlusCircle, User } from 'lucide-react';
import type { ExportLogEntry, SavedPlace, TripFilterOptions, TripRecord, UserProfile } from './types/models';
import {
  addExportLog,
  addSavedPlace,
  clearAllLocalData,
  db as defaultDb,
  deleteSavedPlace,
  deleteTrip,
  exportBackupPayload,
  getOrInitProfile,
  isUsingFallbackStorage,
  listAllTrips,
  listExportLogs,
  listSavedPlaces,
  MileLogDatabase,
  restoreBackupPayload,
  saveUserProfile,
  upsertTrip
} from './db/database';
import { createDefaultProfile } from './domain/backupSchema';
import { buildExportBaseFilename } from './domain/filename';
import { summarizeTrips } from './domain/mileageCalc';
import { filterTrips, formatPeriodLabel, getAvailableMonths, getAvailableYears, queryTrips } from './domain/tripFilter';
import { generateExcelBuffer } from './exporters/excelExporter';
import { generateWordBuffer } from './exporters/wordExporter';
import {
  type LocalFileHandleLike,
  pickLocalFileForOverwrite,
  triggerBlobDownload,
  writeBytesToHandleOrDownload
} from './exporters/fileWriter';
import { TripFormTab } from './components/TripFormTab';
import { HistoryTab } from './components/HistoryTab';
import { ExportTab } from './components/ExportTab';
import { ProfileTab } from './components/ProfileTab';

type TabKey = 'record' | 'history' | 'export' | 'profile';

interface AppProps {
  database?: MileLogDatabase;
}

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export const App: React.FC<AppProps> = ({ database = defaultDb }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('record');
  const [profile, setProfile] = useState<UserProfile>(createDefaultProfile);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const [allTrips, setAllTrips] = useState<TripRecord[]>([]);
  const [exportLogs, setExportLogs] = useState<ExportLogEntry[]>([]);
  const [monthScope, setMonthScope] = useState<string>(getCurrentMonthKey);
  const [historyFilters, setHistoryFilters] = useState<Omit<TripFilterOptions, 'monthKey'>>({
    keyword: '',
    originFilter: '',
    destinationFilter: '',
    vehicleFilter: 'all',
    minKm: '',
    maxKm: '',
    timeFrom: '',
    timeTo: '',
    sortBy: 'departureTime',
    sortDir: 'desc'
  });
  const [editingTrip, setEditingTrip] = useState<TripRecord | null>(null);
  const [unexportedChanges, setUnexportedChanges] = useState(0);
  const [excelHandle, setExcelHandle] = useState<LocalFileHandleLike | null>(null);
  const [wordHandle, setWordHandle] = useState<LocalFileHandleLike | null>(null);
  const [toasts, setToasts] = useState<Array<{ id: number; message: string }>>([]);
  const [loaded, setLoaded] = useState(false);
  const [fallbackStorageActive, setFallbackStorageActive] = useState(false);

  const notify = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const reloadFromDb = useCallback(async () => {
    try {
      const [p, places, trips, logs] = await Promise.all([
        getOrInitProfile(database),
        listSavedPlaces(database),
        listAllTrips(database),
        listExportLogs(database)
      ]);
      setProfile(p);
      setSavedPlaces(places);
      setAllTrips(trips);
      setExportLogs(logs);
      setFallbackStorageActive(isUsingFallbackStorage(database));
    } finally {
      setLoaded(true);
    }
  }, [database]);

  useEffect(() => {
    void reloadFromDb();
  }, [reloadFromDb]);

  const availableMonths = useMemo(
    () => getAvailableMonths(allTrips, getCurrentMonthKey()),
    [allTrips]
  );

  const availableYears = useMemo(
    () => getAvailableYears(allTrips, String(new Date().getFullYear())),
    [allTrips]
  );

  const scopedTrips = useMemo(
    () => filterTrips(allTrips, monthScope, ''),
    [allTrips, monthScope]
  );

  const historyTrips = useMemo(
    () => queryTrips(allTrips, { ...historyFilters, monthKey: monthScope }),
    [allTrips, monthScope, historyFilters]
  );

  const handleHistoryFiltersChange = (patch: Partial<TripFilterOptions>) => {
    setHistoryFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleResetHistoryFilters = () => {
    setHistoryFilters({
      keyword: '',
      originFilter: '',
      destinationFilter: '',
      vehicleFilter: 'all',
      minKm: '',
      maxKm: '',
      timeFrom: '',
      timeTo: '',
      sortBy: 'departureTime',
      sortDir: 'desc'
    });
  };

  const summary = useMemo(() => summarizeTrips(scopedTrips, profile), [scopedTrips, profile]);

  const handleSaveTrip = async (trip: TripRecord, isEdit: boolean) => {
    await upsertTrip(trip, database);
    await reloadFromDb();
    setEditingTrip(null);
    setUnexportedChanges((c) => c + 1);
    const scopeMatchesTrip =
      monthScope === 'all' ||
      trip.monthKey === monthScope ||
      (/^\d{4}$/.test(monthScope) && trip.date.startsWith(`${monthScope}-`));
    if (!scopeMatchesTrip) {
      setMonthScope(trip.monthKey);
    }
    notify(isEdit ? `已更新行程：${trip.clientName || trip.destination}` : `已儲存行程（${trip.distanceKm.toFixed(1)} km）`);
  };

  const handleDeleteTrip = async (tripId: string) => {
    await deleteTrip(tripId, database);
    await reloadFromDb();
    setUnexportedChanges((c) => c + 1);
    notify('已從本機空間刪除該筆行程');
  };

  const handleSaveProfile = async (updates: Omit<UserProfile, 'id' | 'updatedAt'>) => {
    const saved = await saveUserProfile(updates, database);
    setProfile(saved);
    notify('已儲存使用者資料至本機，報表檔名與抬頭已同步更新');
  };

  const handleAddPlace = async (label: string, address: string) => {
    const res = await addSavedPlace(label, address, database);
    if (!res.added) {
      notify(res.reason || '無法新增常用地點');
      return;
    }
    await reloadFromDb();
    notify(`已加入常用地點「${res.place?.label}」`);
  };

  const handleDeletePlace = async (id: string) => {
    await deleteSavedPlace(id, database);
    await reloadFromDb();
    notify('已刪除該常用地點');
  };

  const handleAddFavoriteClient = async (rawClient: string) => {
    const clean = rawClient.trim();
    if (!clean) {
      notify('請先輸入客戶名稱再存為常用');
      return;
    }
    if (profile.savedClients.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      notify('此客戶已在常用清單中');
      return;
    }
    const { id: _id, updatedAt: _u, ...rest } = profile;
    const saved = await saveUserProfile({ ...rest, savedClients: [...profile.savedClients, clean] }, database);
    setProfile(saved);
    notify(`已加入常用客戶「${clean}」`);
  };

  const handleDeleteFavoriteClient = async (client: string) => {
    const { id: _id, updatedAt: _u, ...rest } = profile;
    const saved = await saveUserProfile(
      { ...rest, savedClients: profile.savedClients.filter((c) => c !== client) },
      database
    );
    setProfile(saved);
    notify(`已移除常用客戶「${client}」`);
  };

  const handleAddFavoritePurpose = async (rawPurpose: string) => {
    const clean = rawPurpose.trim();
    if (!clean) {
      notify('請先輸入拜訪事由再存為常用');
      return;
    }
    if (profile.savedPurposes.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      notify('此事由已在常用清單中');
      return;
    }
    const { id: _id, updatedAt: _u, ...rest } = profile;
    const saved = await saveUserProfile({ ...rest, savedPurposes: [...profile.savedPurposes, clean] }, database);
    setProfile(saved);
    notify(`已加入常用事由「${clean}」`);
  };

  const handleDeleteFavoritePurpose = async (purpose: string) => {
    const { id: _id, updatedAt: _u, ...rest } = profile;
    const saved = await saveUserProfile(
      { ...rest, savedPurposes: profile.savedPurposes.filter((p) => p !== purpose) },
      database
    );
    setProfile(saved);
    notify(`已移除常用事由「${purpose}」`);
  };

  const handleExportExcel = async () => {
    const periodLabel = formatPeriodLabel(monthScope);
    const filename = `${buildExportBaseFilename(monthScope, profile)}.xlsx`;
    const bytes = await generateExcelBuffer({ periodLabel, profile, trips: scopedTrips });
    const mode = await writeBytesToHandleOrDownload(
      bytes,
      filename,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      excelHandle
    );
    await addExportLog(
      {
        format: 'xlsx',
        filename: mode === 'overwrite' && excelHandle ? excelHandle.name : filename,
        tripCount: summary.tripCount,
        totalKm: summary.totalKm,
        mode
      },
      database
    );
    setUnexportedChanges(0);
    await reloadFromDb();
    notify(`已匯出本機 Excel：${filename}`);
  };

  const handleExportWord = async () => {
    const periodLabel = formatPeriodLabel(monthScope);
    const filename = `${buildExportBaseFilename(monthScope, profile)}.docx`;
    const bytes = await generateWordBuffer({ periodLabel, profile, trips: scopedTrips });
    const mode = await writeBytesToHandleOrDownload(
      bytes,
      filename,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      wordHandle
    );
    await addExportLog(
      {
        format: 'docx',
        filename: mode === 'overwrite' && wordHandle ? wordHandle.name : filename,
        tripCount: summary.tripCount,
        totalKm: summary.totalKm,
        mode
      },
      database
    );
    setUnexportedChanges(0);
    await reloadFromDb();
    notify(`已匯出本機 Word：${filename}`);
  };

  const handleExportBoth = async () => {
    await handleExportExcel();
    await handleExportWord();
  };

  const handleBindExcel = async () => {
    const suggested = `${buildExportBaseFilename(monthScope, profile)}.xlsx`;
    const handle = await pickLocalFileForOverwrite(suggested, 'xlsx');
    if (handle) {
      setExcelHandle(handle);
      notify(`已綁定本機 Excel 檔案（${handle.name}），之後按匯出將直接原地覆寫`);
    }
  };

  const handleBindWord = async () => {
    const suggested = `${buildExportBaseFilename(monthScope, profile)}.docx`;
    const handle = await pickLocalFileForOverwrite(suggested, 'docx');
    if (handle) {
      setWordHandle(handle);
      notify(`已綁定本機 Word 檔案（${handle.name}），之後按匯出將直接原地覆寫`);
    }
  };

  const handleExportJsonBackup = async () => {
    const payload = await exportBackupPayload(database);
    const filename = `${buildExportBaseFilename('備份', profile)}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, filename);
    await addExportLog(
      {
        format: 'json',
        filename,
        tripCount: payload.trips.length,
        totalKm: summarizeTrips(payload.trips, payload.profile).totalKm,
        mode: 'download'
      },
      database
    );
    await reloadFromDb();
    notify(`已匯出本機備份檔：${filename}`);
  };

  const handleImportJsonBackup = async (file: File, mode: 'overwrite' | 'merge') => {
    const text = await file.text();
    const res = await restoreBackupPayload(text, mode, database);
    if (!res.success) {
      notify(`還原失敗：${res.error}`);
      return;
    }
    await reloadFromDb();
    notify(`已成功還原備份（目前共 ${res.tripCount} 筆紀錄）`);
  };

  const handleClearAllData = async () => {
    await clearAllLocalData(database);
    setExcelHandle(null);
    setWordHandle(null);
    setUnexportedChanges(0);
    await reloadFromDb();
    notify('已清除所有本機紀錄與設定');
  };

  if (!loaded) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        載入本機空間資料中...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 min-w-0">
        {/* Header */}
        <header className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Map className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                  MileLog 業務里程紀錄
                </h1>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  跨平台本機靜態版
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate" data-testid="header-user-subtitle">
                {profile.employeeName ? `${profile.employeeName}${profile.employeeId ? ` (${profile.employeeId})` : ''}` : '尚未設定填報人'}
                {profile.department ? ` · ${profile.department}` : ''}
                {profile.licensePlate ? ` · 車牌 ${profile.licensePlate}` : ''}
                {' · 資料僅存個人本機'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              aria-label="選擇統計月份"
              title="選擇統計月份或整年份"
              value={monthScope}
              onChange={(e) => setMonthScope(e.target.value)}
              className="text-xs bg-slate-50 text-slate-800 border border-slate-300 rounded-lg px-2.5 py-1.5"
            >
              <optgroup label="依月份統計">
                {availableMonths.map((m) => (
                  <option key={m} value={m}>
                    {m.replace('-', ' 年 ')} 月
                  </option>
                ))}
              </optgroup>
              <optgroup label="依整年統計">
                {availableYears.map((y) => (
                  <option key={y} value={y}>
                    {y} 年整年
                  </option>
                ))}
              </optgroup>
              <optgroup label="全部">
                <option value="all">全部紀錄累計</option>
              </optgroup>
            </select>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200 inline-flex items-center gap-1.5 transition"
            >
              <User className="w-3.5 h-3.5" /> 編輯使用者資料
            </button>
          </div>
        </header>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
            <div className="text-xs text-slate-500">區間累計里程</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-bold tabular-nums" data-testid="kpi-distance">
                {summary.totalKm.toFixed(1)}
              </span>
              <span className="text-xs text-slate-500">km</span>
            </div>
            <div className="mt-1 text-xs text-slate-400">依 Google 地圖導航里程</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
            <div className="text-xs text-slate-500">區間外出趟數</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-bold tabular-nums" data-testid="kpi-trips">
                {summary.tripCount}
              </span>
              <span className="text-xs text-slate-500">趟</span>
            </div>
            <div className="mt-1 text-xs text-slate-400">附截圖 {summary.screenshotCount} 趟</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
            <div className="text-xs text-slate-500">預估交通補助</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xs text-slate-500">NT$</span>
              <span className="text-xl sm:text-2xl font-bold tabular-nums" data-testid="kpi-allowance">
                {summary.totalAllowance.toLocaleString()}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-400">
              汽車 NT$ {profile.carRatePerKm} / 機車 NT$ {profile.scooterRatePerKm}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs">
            <div className="text-xs text-slate-500">本機儲存狀態</div>
            <div className="mt-1 text-base sm:text-lg font-bold text-slate-900">
              {fallbackStorageActive ? '本機相容模式' : '已自動保存'}
            </div>
            <div className={`mt-1 text-xs ${unexportedChanges > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
              {fallbackStorageActive
                ? '建議定期至匯出頁下載 JSON 備份'
                : unexportedChanges > 0
                  ? `有 ${unexportedChanges} 筆變動待匯出報表`
                  : '本機報表已為最新版本'}
            </div>
          </div>
        </section>

        {/* Navigation Tabs */}
        <nav
          className="bg-white border border-slate-200 rounded-xl p-1.5 flex items-center gap-1.5 overflow-x-auto whitespace-nowrap shadow-xs"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'record'}
            onClick={() => setActiveTab('record')}
            className={`text-xs sm:text-sm font-medium px-3.5 py-2 rounded-lg transition inline-flex items-center gap-2 shrink-0 ${
              activeTab === 'record' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <PlusCircle className="w-4 h-4" /> {editingTrip ? '編輯行程' : '新增行程與路線截圖'}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className={`text-xs sm:text-sm font-medium px-3.5 py-2 rounded-lg transition inline-flex items-center gap-2 shrink-0 ${
              activeTab === 'history' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="w-4 h-4" /> 本機行程紀錄
            <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-800 tabular-nums">
              {scopedTrips.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'export'}
            onClick={() => setActiveTab('export')}
            className={`text-xs sm:text-sm font-medium px-3.5 py-2 rounded-lg transition inline-flex items-center gap-2 shrink-0 ${
              activeTab === 'export' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Download className="w-4 h-4" /> 本機匯出 Word / Excel 與備份
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'profile'}
            onClick={() => setActiveTab('profile')}
            className={`text-xs sm:text-sm font-medium px-3.5 py-2 rounded-lg transition inline-flex items-center gap-2 shrink-0 ${
              activeTab === 'profile' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <User className="w-4 h-4" /> 使用者資料
          </button>
        </nav>

        {/* Active Tab Content */}
        {activeTab === 'record' && (
          <TripFormTab
            profile={profile}
            savedPlaces={savedPlaces}
            editingTrip={editingTrip}
            onCancelEdit={() => setEditingTrip(null)}
            onSaveTrip={handleSaveTrip}
            onAddFavoritePlace={handleAddPlace}
            onAddFavoriteClient={handleAddFavoriteClient}
            onAddFavoritePurpose={handleAddFavoritePurpose}
            onNotify={notify}
          />
        )}

        {activeTab === 'history' && (
          <HistoryTab
            profile={profile}
            trips={historyTrips}
            totalScopedCount={scopedTrips.length}
            filters={{ ...historyFilters, monthKey: monthScope }}
            onFiltersChange={handleHistoryFiltersChange}
            onResetFilters={handleResetHistoryFilters}
            onEditTrip={(trip) => {
              setEditingTrip(trip);
              setActiveTab('record');
            }}
            onDeleteTrip={handleDeleteTrip}
          />
        )}

        {activeTab === 'export' && (
          <ExportTab
            profile={profile}
            monthScope={monthScope}
            trips={scopedTrips}
            exportLogs={exportLogs}
            unexportedChanges={unexportedChanges}
            boundExcelName={excelHandle?.name ?? null}
            boundWordName={wordHandle?.name ?? null}
            onExportExcel={handleExportExcel}
            onExportWord={handleExportWord}
            onExportBoth={handleExportBoth}
            onBindExcelFile={handleBindExcel}
            onBindWordFile={handleBindWord}
            onExportJsonBackup={handleExportJsonBackup}
            onImportJsonBackup={handleImportJsonBackup}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            profile={profile}
            savedPlaces={savedPlaces}
            monthScope={monthScope}
            onSaveProfile={handleSaveProfile}
            onAddPlace={handleAddPlace}
            onDeletePlace={handleDeletePlace}
            onAddClient={handleAddFavoriteClient}
            onDeleteClient={handleDeleteFavoriteClient}
            onAddPurpose={handleAddFavoritePurpose}
            onDeletePurpose={handleDeleteFavoritePurpose}
            onClearAllData={handleClearAllData}
          />
        )}
      </div>

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-xs" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="text-xs px-3.5 py-2.5 rounded-xl bg-slate-900 text-white shadow-lg border border-slate-700"
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
};
