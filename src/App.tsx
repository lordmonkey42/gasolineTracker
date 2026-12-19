import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  Download,
  FilePlus2,
  Leaf,
  Menu,
  SlidersHorizontal,
  Sparkles,
  User,
  X
} from 'lucide-react';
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
export type AppTheme = 'notion' | 'acnh' | 'arc';

const THEME_STORAGE_KEY = 'milelog_ui_theme';

function loadSavedTheme(): AppTheme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'acnh' || saved === 'notion' || saved === 'arc') return saved;
  } catch {
    // Ignore storage errors under strict file:// settings
  }
  return 'notion';
}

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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<AppTheme>(loadSavedTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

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

  const handleAddFavoriteRoute = async (rawRoute: string) => {
    const clean = rawRoute.trim();
    if (!clean) {
      notify('請先輸入主要行駛路線再存為常用');
      return;
    }
    if (profile.savedRoutes.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      notify('此路線已在常用清單中');
      return;
    }
    const { id: _id, updatedAt: _u, ...rest } = profile;
    const saved = await saveUserProfile({ ...rest, savedRoutes: [...profile.savedRoutes, clean] }, database);
    setProfile(saved);
    notify(`已加入常用路線「${clean}」`);
  };

  const handleDeleteFavoriteRoute = async (route: string) => {
    const { id: _id, updatedAt: _u, ...rest } = profile;
    const saved = await saveUserProfile(
      { ...rest, savedRoutes: profile.savedRoutes.filter((r) => r !== route) },
      database
    );
    setProfile(saved);
    notify(`已移除常用路線「${route}」`);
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
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-[#787774]">
        載入本機空間資料中...
      </div>
    );
  }

  const activePageMeta: Record<TabKey, { title: string; subtitle: string }> = {
    record: {
      title: editingTrip ? '編輯行程紀錄' : '新增行程與路線截圖',
      subtitle: '以文件化方式登記每次外出路線、導航公里數與 Google 地圖截圖憑證。'
    },
    history: {
      title: '本機行程紀錄',
      subtitle: `檢視、排序與多條件篩選「${formatPeriodLabel(monthScope)}」的所有外出紀錄。`
    },
    export: {
      title: '本機匯出 Word / Excel 與備份',
      subtitle: '將累積行程與路線截圖直接產出為本機報帳文件，或下載 JSON 換機備份。'
    },
    profile: {
      title: '使用者資料與常用清單',
      subtitle: '設定填報人資訊、油資補助費率，以及常用地點、客戶與拜訪事由。'
    }
  };

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      key: 'record',
      label: editingTrip ? '編輯行程' : '新增行程與路線截圖',
      icon: <FilePlus2 className="w-4 h-4 shrink-0 text-[#787774]" strokeWidth={1.6} />
    },
    {
      key: 'history',
      label: '本機行程紀錄',
      icon: <ClipboardList className="w-4 h-4 shrink-0 text-[#787774]" strokeWidth={1.6} />,
      badge: scopedTrips.length
    },
    {
      key: 'export',
      label: '本機匯出 Word / Excel 與備份',
      icon: <Download className="w-4 h-4 shrink-0 text-[#787774]" strokeWidth={1.6} />
    },
    {
      key: 'profile',
      label: '使用者資料',
      icon: <User className="w-4 h-4 shrink-0 text-[#787774]" strokeWidth={1.6} />
    }
  ];

  const handleSelectTab = (key: TabKey) => {
    setActiveTab(key);
    setMobileMenuOpen(false);
  };

  return (
    <div className="app-shell min-h-screen bg-white text-[#37352F] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/25 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Workspace Sidebar */}
      <aside
        className={`app-sidebar fixed md:sticky top-0 left-0 z-50 md:z-auto h-screen w-64 shrink-0 bg-[#F7F7F5] border-r border-[#EDEDEB] flex flex-col justify-between transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-3 space-y-5 overflow-y-auto">
          {/* Workspace Header */}
          <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-md hover:bg-[#EFEFED] transition">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="app-brand-badge w-7 h-7 rounded-md bg-[#37352F] text-white flex items-center justify-center shrink-0 transition-all">
                {theme === 'acnh' ? (
                  <Leaf className="w-3.5 h-3.5" strokeWidth={2} />
                ) : theme === 'arc' ? (
                  <Sparkles className="w-3.5 h-3.5" strokeWidth={1.9} />
                ) : (
                  <BookOpen className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#37352F] truncate">
                  MileLog 業務里程紀錄
                </div>
                <div className="text-[11px] text-[#787774] truncate">
                  {profile.employeeName || '個人本機空間'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="關閉側邊欄"
              className="md:hidden p-1 rounded hover:bg-[#E3E2DF] text-[#787774]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Navigation */}
          <div className="space-y-1">
            <div className="px-2.5 pb-1 text-[11px] font-medium text-[#9B9A97]">工作區頁面</div>
            <nav className="space-y-1" role="tablist" aria-orientation="vertical">
              {navItems.map((item) => {
                const isActive = activeTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectTab(item.key)}
                    className={`app-sidebar-tab w-full text-left text-[13px] px-3 py-1.5 rounded-md flex items-center justify-between gap-2 transition ${
                      isActive
                        ? 'bg-[#EFEFED] text-[#37352F] font-medium'
                        : 'text-[#5A5955] hover:bg-[#EFEFED] hover:text-[#37352F]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="tab-count-badge text-[11px] px-1.5 py-0.2 rounded text-[#787774] bg-[#E8E7E4]/80 tabular-nums shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Quick Workspace Summary in Sidebar */}
          <div className="pt-3 border-t border-[#EAEAE7] px-2 space-y-2 text-xs">
            <div className="text-[11px] font-medium text-[#9B9A97]">目前填報身分</div>
            <p className="text-[12px] text-[#5A5955] leading-relaxed break-words" data-testid="header-user-subtitle">
              {profile.employeeName ? `${profile.employeeName}${profile.employeeId ? ` (${profile.employeeId})` : ''}` : '尚未設定填報人'}
              {profile.department ? ` · ${profile.department}` : ''}
              {profile.licensePlate ? ` · 車牌 ${profile.licensePlate}` : ''}
              {' · 資料僅存個人本機'}
            </p>
          </div>
        </div>

        {/* Sidebar Footer Status */}
        <div className="p-3 border-t border-[#EAEAE7] text-[11px] text-[#787774] space-y-1">
          <div className="flex items-center justify-between">
            <span>{fallbackStorageActive ? '本機相容模式' : '本機已自動保存'}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
          </div>
          <div className={unexportedChanges > 0 ? 'text-amber-700' : 'text-[#9B9A97]'}>
            {fallbackStorageActive
              ? '建議定期下載 JSON 備份'
              : unexportedChanges > 0
                ? `有 ${unexportedChanges} 筆變動待匯出報表`
                : '本機報表已為最新版本'}
          </div>
        </div>
      </aside>

      {/* Main Document Column */}
      <div className="app-main-pane flex-1 min-w-0 flex flex-col bg-white">
        {/* Top Breadcrumb & Controls Bar */}
        <header className="app-topbar sticky top-0 z-30 h-12 bg-white/95 backdrop-blur-xs border-b border-[#F1F1EF] px-4 sm:px-8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="開啟側邊選單"
              className="md:hidden p-1.5 -ml-1.5 rounded-md hover:bg-[#EFEFED] text-[#37352F]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <span className="text-[#9B9A97] hidden sm:inline">MileLog</span>
            <span className="text-[#D3D1CB] hidden sm:inline">/</span>
            <span className="font-medium text-[#37352F] truncate">
              {activePageMeta[activeTab].title}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Theme Switcher: Notion / 動森 / Arc */}
            <div
              role="group"
              aria-label="切換介面風格"
              className={`inline-flex items-center p-0.5 border text-xs transition ${
                theme === 'acnh'
                  ? 'rounded-full bg-[#F0F8EA] border-[#CFE5C7]'
                  : theme === 'arc'
                    ? 'rounded-xl bg-white/50 border-white/70 backdrop-blur-md'
                    : 'rounded-md bg-[#F7F7F5] border-[#E9E9E7]'
              }`}
            >
              <button
                type="button"
                aria-pressed={theme === 'notion'}
                onClick={() => setTheme('notion')}
                className={`px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 transition ${
                  theme === 'acnh' ? 'rounded-full' : theme === 'arc' ? 'rounded-lg' : 'rounded'
                } ${
                  theme === 'notion'
                    ? 'bg-white text-[#37352F] shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352F]'
                }`}
              >
                <BookOpen className="w-3 h-3" strokeWidth={1.7} /> Notion
              </button>
              <button
                type="button"
                aria-pressed={theme === 'acnh'}
                onClick={() => setTheme('acnh')}
                className={`px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 transition ${
                  theme === 'acnh' ? 'rounded-full' : theme === 'arc' ? 'rounded-lg' : 'rounded'
                } ${
                  theme === 'acnh'
                    ? 'bg-[#4AB89E] text-white shadow-2xs'
                    : 'text-[#787774] hover:text-[#37352F]'
                }`}
              >
                <Leaf className="w-3 h-3" strokeWidth={1.8} /> 動森
              </button>
              <button
                type="button"
                aria-pressed={theme === 'arc'}
                onClick={() => setTheme('arc')}
                className={`px-2 py-1 text-[11px] font-medium inline-flex items-center gap-1 transition ${
                  theme === 'acnh' ? 'rounded-full' : theme === 'arc' ? 'rounded-lg' : 'rounded'
                } ${
                  theme === 'arc'
                    ? 'bg-gradient-to-r from-pink-500 via-violet-500 to-indigo-500 text-white shadow-xs'
                    : 'text-[#787774] hover:text-[#37352F]'
                }`}
              >
                <Sparkles className="w-3 h-3" strokeWidth={1.8} /> Arc
              </button>
            </div>

            <select
              aria-label="選擇統計月份"
              title="選擇統計月份或整年份"
              value={monthScope}
              onChange={(e) => setMonthScope(e.target.value)}
              className={`text-xs bg-white text-[#37352F] border hover:bg-[#F7F7F5] px-2.5 py-1.5 focus:outline-none transition ${
                theme === 'acnh'
                  ? 'rounded-full border-[#E3DBC4] focus:border-[#4AB89E]'
                  : theme === 'arc'
                    ? 'rounded-xl bg-white/70 border-white/75 focus:border-violet-500'
                    : 'rounded-md border-[#E9E9E7] focus:border-[#2383E2]'
              }`}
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
              onClick={() => handleSelectTab('profile')}
              className="notion-ghost-btn text-xs px-2.5 py-1.5 inline-flex items-center gap-1.5 text-[#5A5955]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span className="hidden lg:inline">編輯使用者資料</span>
            </button>
          </div>
        </header>

        {/* Spacious Document-Focused Page Canvas */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-10 py-6 sm:py-9 space-y-7 min-w-0">
          {/* Document Title & Summary Strip */}
          <div className="space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#37352F]">
                  {activePageMeta[activeTab].title}
                </h1>
                <span className="text-[11px] px-2.5 py-0.5 rounded bg-[#F1F1EF] text-[#787774]">
                  {formatPeriodLabel(monthScope)}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#787774] leading-relaxed">
                {activePageMeta[activeTab].subtitle}
              </p>
            </div>

            {/* Summary Strip */}
            <section className="kpi-strip grid grid-cols-2 lg:grid-cols-4 border border-[#E9E9E7] rounded-lg divide-y lg:divide-y-0 divide-x divide-[#E9E9E7] bg-white overflow-hidden transition-all">
              <div className="p-3.5 sm:p-4 hover:bg-[#FBFBFA] transition">
                <div className="text-[11px] text-[#787774]">區間累計里程</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-xl sm:text-2xl font-semibold tabular-nums text-[#37352F]" data-testid="kpi-distance">
                    {summary.totalKm.toFixed(1)}
                  </span>
                  <span className="text-xs text-[#9B9A97]">km</span>
                </div>
                <div className="mt-1 text-[11px] text-[#9B9A97]">依 Google 地圖導航</div>
              </div>

              <div className="p-3.5 sm:p-4 hover:bg-[#FBFBFA] transition">
                <div className="text-[11px] text-[#787774]">區間外出趟數</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-xl sm:text-2xl font-semibold tabular-nums text-[#37352F]" data-testid="kpi-trips">
                    {summary.tripCount}
                  </span>
                  <span className="text-xs text-[#9B9A97]">趟</span>
                </div>
                <div className="mt-1 text-[11px] text-[#9B9A97]">附截圖 {summary.screenshotCount} 趟</div>
              </div>

              <div className="p-3.5 sm:p-4 hover:bg-[#FBFBFA] transition">
                <div className="text-[11px] text-[#787774]">預估交通補助</div>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="text-xs text-[#9B9A97]">NT$</span>
                  <span className="text-xl sm:text-2xl font-semibold tabular-nums text-[#37352F]" data-testid="kpi-allowance">
                    {summary.totalAllowance.toLocaleString()}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-[#9B9A97]">
                  汽車 {profile.carRatePerKm} / 機車 {profile.scooterRatePerKm} 元
                </div>
              </div>

              <div className="p-3.5 sm:p-4 hover:bg-[#FBFBFA] transition">
                <div className="text-[11px] text-[#787774]">本機儲存狀態</div>
                <div className="mt-1 text-base sm:text-lg font-semibold text-[#37352F]">
                  {fallbackStorageActive ? '相容模式' : '自動保存'}
                </div>
                <div className={`mt-1 text-[11px] ${unexportedChanges > 0 ? 'text-amber-700' : 'text-[#787774]'}`}>
                  {unexportedChanges > 0 ? `${unexportedChanges} 筆待匯出` : '報表已最新'}
                </div>
              </div>
            </section>
          </div>

          {/* Active Tab Content Surface (Flat in Notion, Bubbly White Card in 動森) */}
          <div className="acnh-surface transition-all">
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
                onAddFavoriteRoute={handleAddFavoriteRoute}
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
                onAddRoute={handleAddFavoriteRoute}
                onDeleteRoute={handleDeleteFavoriteRoute}
                onClearAllData={handleClearAllData}
              />
            )}
          </div>
        </main>
      </div>

      {/* Subtle Toasts */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-xs" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="app-toast text-xs px-3.5 py-2.5 rounded-lg bg-[#37352F] text-white shadow-lg"
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
};
