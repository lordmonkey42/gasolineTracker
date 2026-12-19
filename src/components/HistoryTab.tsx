import React, { useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ExternalLink,
  Pencil,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X
} from 'lucide-react';
import type { SortDirection, TripFilterOptions, TripRecord, TripSortField, UserProfile, VehicleType } from '../types/models';
import { calculateTripAllowance, getRateForVehicle } from '../domain/mileageCalc';

interface HistoryTabProps {
  profile: UserProfile;
  trips: TripRecord[];
  totalScopedCount: number;
  filters: TripFilterOptions;
  onFiltersChange: (patch: Partial<TripFilterOptions>) => void;
  onResetFilters: () => void;
  onEditTrip: (trip: TripRecord) => void;
  onDeleteTrip: (tripId: string) => Promise<void>;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  profile,
  trips,
  totalScopedCount,
  filters,
  onFiltersChange,
  onResetFilters,
  onEditTrip,
  onDeleteTrip
}) => {
  const [selectedTrip, setSelectedTrip] = useState<TripRecord | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const hasActiveFilters = Boolean(
    filters.keyword ||
      filters.originFilter ||
      filters.destinationFilter ||
      (filters.vehicleFilter && filters.vehicleFilter !== 'all') ||
      filters.minKm !== '' ||
      filters.maxKm !== '' ||
      filters.timeFrom ||
      filters.timeTo
  );

  const toggleSortDir = () => {
    const next: SortDirection = filters.sortDir === 'asc' ? 'desc' : 'asc';
    onFiltersChange({ sortDir: next });
  };

  return (
    <section className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              本機行程紀錄（顯示 {trips.length} / {totalScopedCount} 筆）
            </h2>
            <p className="text-xs text-slate-500">
              支援依起終點、出發／抵達時間、里程數與交通方式進行排序與篩選，點擊任一筆檢視詳情
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1 self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 重設篩選
            </button>
          )}
        </div>

        {/* Primary Search, Vehicle Filter & Sort Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <div className="relative md:col-span-4">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.keyword || ''}
              onChange={(e) => onFiltersChange({ keyword: e.target.value })}
              placeholder="搜尋客戶、地點、路線或事由..."
              aria-label="搜尋行程紀錄"
              className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="篩選交通方式"
              value={filters.vehicleFilter || 'all'}
              onChange={(e) => onFiltersChange({ vehicleFilter: e.target.value as 'all' | VehicleType })}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">全部交通方式</option>
              <option value="car">汽車</option>
              <option value="scooter">機車</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="排序依據"
              value={filters.sortBy || 'departureTime'}
              onChange={(e) => onFiltersChange({ sortBy: e.target.value as TripSortField })}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="departureTime">依出發時間排序</option>
              <option value="arrivalTime">依抵達時間排序</option>
              <option value="distanceKm">依里程數 (km) 排序</option>
              <option value="origin">依起點排序</option>
              <option value="destination">依終點排序</option>
              <option value="vehicleType">依交通方式排序</option>
            </select>
          </div>

          <div className="md:col-span-3 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSortDir}
              aria-label="切換排序方向"
              className="flex-1 px-2.5 py-2 rounded-lg border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 inline-flex items-center justify-center gap-1 font-medium"
            >
              {filters.sortDir === 'asc' ? (
                <>
                  <ArrowUpNarrowWide className="w-3.5 h-3.5" /> 升冪
                </>
              ) : (
                <>
                  <ArrowDownWideNarrow className="w-3.5 h-3.5" /> 降冪
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className={`px-2.5 py-2 rounded-lg border inline-flex items-center gap-1 shrink-0 transition ${
                showAdvanced
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> 進階篩選
            </button>
          </div>
        </div>

        {/* Advanced Multi-Criteria Filter Row */}
        {showAdvanced && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label htmlFor="filter-origin" className="block text-slate-500 mb-1">
                起點包含
              </label>
              <input
                id="filter-origin"
                type="text"
                value={filters.originFilter || ''}
                onChange={(e) => onFiltersChange({ originFilter: e.target.value })}
                placeholder="例：信義區、總公司"
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label htmlFor="filter-dest" className="block text-slate-500 mb-1">
                終點包含
              </label>
              <input
                id="filter-dest"
                type="text"
                value={filters.destinationFilter || ''}
                onChange={(e) => onFiltersChange({ destinationFilter: e.target.value })}
                placeholder="例：板橋、內湖"
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label htmlFor="filter-min-km" className="block text-slate-500 mb-1">
                  最小里程 (km)
                </label>
                <input
                  id="filter-min-km"
                  type="number"
                  min="0"
                  step="0.5"
                  value={filters.minKm ?? ''}
                  onChange={(e) => onFiltersChange({ minKm: e.target.value })}
                  placeholder="0"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="filter-max-km" className="block text-slate-500 mb-1">
                  最大里程 (km)
                </label>
                <input
                  id="filter-max-km"
                  type="number"
                  min="0"
                  step="0.5"
                  value={filters.maxKm ?? ''}
                  onChange={(e) => onFiltersChange({ maxKm: e.target.value })}
                  placeholder="不限"
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 tabular-nums"
                />
              </div>
            </div>
            <div>
              <label htmlFor="filter-time-from" className="block text-slate-500 mb-1">
                出發時間晚於
              </label>
              <input
                id="filter-time-from"
                type="time"
                value={filters.timeFrom || ''}
                onChange={(e) => onFiltersChange({ timeFrom: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
            <div>
              <label htmlFor="filter-time-to" className="block text-slate-500 mb-1">
                抵達時間早於
              </label>
              <input
                id="filter-time-to"
                type="time"
                value={filters.timeTo || ''}
                onChange={(e) => onFiltersChange({ timeTo: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
              />
            </div>
          </div>
        )}

        {trips.length === 0 ? (
          <div className="text-xs text-slate-500 py-10 text-center border border-dashed border-slate-300 rounded-xl">
            目前篩選條件下尚無外出行程紀錄，請調整篩選條件或前往「新增行程」建立紀錄。
          </div>
        ) : (
          <div className="space-y-3" data-testid="history-trip-list">
            {trips.map((trip) => {
              const rate = getRateForVehicle(profile, trip.vehicleType);
              const fee = calculateTripAllowance(trip.distanceKm, rate);
              return (
                <div
                  key={trip.tripId}
                  onClick={() => setSelectedTrip(trip)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedTrip(trip);
                    }
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex flex-col sm:flex-row gap-3.5 items-start sm:items-center justify-between hover:border-blue-400 hover:bg-white transition cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {trip.screenshotDataUrl ? (
                      <img
                        src={trip.screenshotDataUrl}
                        alt="路線截圖縮圖"
                        className="w-24 h-16 object-cover rounded-lg border border-slate-200 shrink-0 bg-white"
                      />
                    ) : (
                      <div className="w-24 h-16 rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-xs text-slate-400 shrink-0">
                        無截圖
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold tabular-nums text-slate-900">{trip.date}</span>
                        <span className="text-xs text-slate-500 tabular-nums">
                          {trip.departureTime} – {trip.arrivalTime}
                        </span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-700">
                          {trip.vehicleType === 'scooter' ? '機車' : '汽車'}
                        </span>
                        {trip.clientName && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                            {trip.clientName}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium text-slate-800 truncate">
                        {trip.origin} → {trip.destination}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {[trip.purpose, trip.routeSummary ? `路線：${trip.routeSummary}` : ''].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-1.5 shrink-0 border-t sm:border-t-0 border-slate-200 pt-2 sm:pt-0">
                    <div className="text-sm font-bold tabular-nums text-slate-900">{trip.distanceKm.toFixed(1)} km</div>
                    <div className="text-xs text-slate-500 tabular-nums">補助 NT$ {fee.toLocaleString()}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Trip Detail Modal */}
      {selectedTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
          aria-label="行程詳情"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTrip(null);
          }}
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-4 sm:p-5 space-y-4 max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                {selectedTrip.date} · {selectedTrip.clientName || '外出行程詳情'}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedTrip(null)}
                aria-label="關閉詳情"
                className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> 關閉
              </button>
            </div>

            {selectedTrip.screenshotDataUrl ? (
              <img
                src={selectedTrip.screenshotDataUrl}
                alt="完整 Google 地圖路線截圖"
                className="w-full max-h-72 object-contain rounded-xl border border-slate-200 bg-slate-50"
              />
            ) : (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 py-8 text-center text-xs text-slate-500">
                此筆行程尚未附加截圖，可點下方「編輯」補貼截圖。
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500">出發時間：</span>
                <span className="font-medium tabular-nums">{selectedTrip.departureTime}</span>
              </div>
              <div>
                <span className="text-slate-500">結束時間：</span>
                <span className="font-medium tabular-nums">{selectedTrip.arrivalTime}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500">出發地點：</span>
                <span className="font-medium">{selectedTrip.origin}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500">結束地點：</span>
                <span className="font-medium">{selectedTrip.destination}</span>
              </div>
              <div>
                <span className="text-slate-500">導航里程：</span>
                <strong className="tabular-nums">{selectedTrip.distanceKm.toFixed(1)} km</strong>
                {selectedTrip.routeSummary && `（${selectedTrip.routeSummary}）`}
              </div>
              <div>
                <span className="text-slate-500">預估補助：</span>
                <strong className="tabular-nums">
                  NT$ {calculateTripAllowance(selectedTrip.distanceKm, getRateForVehicle(profile, selectedTrip.vehicleType)).toLocaleString()}
                </strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500">拜訪事由：</span>
                <span>{selectedTrip.purpose || '—'}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href={selectedTrip.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-blue-700 hover:bg-slate-100 inline-flex items-center gap-1"
              >
                開啟 Google 地圖路線 <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedTrip;
                    setSelectedTrip(null);
                    onEditTrip(target);
                  }}
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-100 text-slate-800 hover:bg-slate-200 inline-flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" /> 編輯紀錄
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const id = selectedTrip.tripId;
                    setSelectedTrip(null);
                    await onDeleteTrip(id);
                  }}
                  className="text-xs px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" /> 刪除此筆紀錄
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
