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
import { formatTripStops, normalizeWaypoints } from '../domain/mapsUrl';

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
    <section className="space-y-5">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-2.5 border-b border-[#EDEDEB]">
          <div>
            <h2 className="text-sm font-semibold text-[#37352F]">
              本機行程紀錄（顯示 {trips.length} / {totalScopedCount} 筆）
            </h2>
            <p className="text-xs text-[#787774] mt-0.5">
              支援依起終點、出發／抵達時間、里程數與交通方式進行排序與篩選，點擊任一筆檢視詳情
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="notion-ghost-btn text-xs px-2.5 py-1.5 border border-[#E9E9E7] text-[#5A5955] inline-flex items-center gap-1 self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 重設篩選
            </button>
          )}
        </div>

        {/* Notion Database Toolbar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
          <div className="relative md:col-span-4">
            <Search className="w-3.5 h-3.5 text-[#9B9A97] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.keyword || ''}
              onChange={(e) => onFiltersChange({ keyword: e.target.value })}
              placeholder="搜尋客戶、地點、路線或事由..."
              aria-label="搜尋行程紀錄"
              className="notion-input w-full pl-8 pr-3 py-2"
            />
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="篩選交通方式"
              value={filters.vehicleFilter || 'all'}
              onChange={(e) => onFiltersChange({ vehicleFilter: e.target.value as 'all' | VehicleType })}
              className="notion-input w-full px-2.5 py-2"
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
              className="notion-input w-full px-2.5 py-2"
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
              className="notion-ghost-btn flex-1 px-2.5 py-2 border border-[#E9E9E7] text-[#37352F] inline-flex items-center justify-center gap-1 font-medium"
            >
              {filters.sortDir === 'asc' ? (
                <>
                  <ArrowUpNarrowWide className="w-3.5 h-3.5 text-[#787774]" /> 升冪
                </>
              ) : (
                <>
                  <ArrowDownWideNarrow className="w-3.5 h-3.5 text-[#787774]" /> 降冪
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className={`px-2.5 py-2 rounded-md border inline-flex items-center gap-1 shrink-0 transition ${
                showAdvanced
                  ? 'border-[#2383E2] bg-[#2383E2]/8 text-[#2383E2]'
                  : 'border-[#E9E9E7] bg-white text-[#37352F] hover:bg-[#EFEFED]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> 進階篩選
            </button>
          </div>
        </div>

        {/* Collapsible Advanced Filters */}
        {showAdvanced && (
          <div className="rounded-lg border border-[#EDEDEB] bg-[#F7F7F5] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label htmlFor="filter-origin" className="block text-[#787774] mb-1">
                起點包含
              </label>
              <input
                id="filter-origin"
                type="text"
                value={filters.originFilter || ''}
                onChange={(e) => onFiltersChange({ originFilter: e.target.value })}
                placeholder="例：信義區、總公司"
                className="notion-input w-full px-2.5 py-1.5"
              />
            </div>
            <div>
              <label htmlFor="filter-dest" className="block text-[#787774] mb-1">
                終點包含
              </label>
              <input
                id="filter-dest"
                type="text"
                value={filters.destinationFilter || ''}
                onChange={(e) => onFiltersChange({ destinationFilter: e.target.value })}
                placeholder="例：板橋、內湖"
                className="notion-input w-full px-2.5 py-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label htmlFor="filter-min-km" className="block text-[#787774] mb-1">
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
                  className="notion-input w-full px-2.5 py-1.5 tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="filter-max-km" className="block text-[#787774] mb-1">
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
                  className="notion-input w-full px-2.5 py-1.5 tabular-nums"
                />
              </div>
            </div>
            <div>
              <label htmlFor="filter-time-from" className="block text-[#787774] mb-1">
                出發時間晚於
              </label>
              <input
                id="filter-time-from"
                type="time"
                value={filters.timeFrom || ''}
                onChange={(e) => onFiltersChange({ timeFrom: e.target.value })}
                className="notion-input w-full px-2.5 py-1.5"
              />
            </div>
            <div>
              <label htmlFor="filter-time-to" className="block text-[#787774] mb-1">
                抵達時間早於
              </label>
              <input
                id="filter-time-to"
                type="time"
                value={filters.timeTo || ''}
                onChange={(e) => onFiltersChange({ timeTo: e.target.value })}
                className="notion-input w-full px-2.5 py-1.5"
              />
            </div>
          </div>
        )}

        {trips.length === 0 ? (
          <div className="text-xs text-[#787774] py-12 text-center border border-dashed border-[#DFDFDC] rounded-lg">
            目前篩選條件下尚無外出行程紀錄，請調整篩選條件或前往「新增行程」建立紀錄。
          </div>
        ) : (
          <div className="border-t border-b border-[#EDEDEB] divide-y divide-[#EDEDEB]" data-testid="history-trip-list">
            {trips.map((trip) => {
              const rate = getRateForVehicle(profile, trip.vehicleType);
              const fee = calculateTripAllowance(trip.distanceKm, rate);
              const waypoints = normalizeWaypoints(trip.waypoints);
              const isRoundTrip = Boolean(trip.origin.trim() && trip.origin.trim() === trip.destination.trim());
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
                  className="py-3.5 px-2.5 flex flex-col sm:flex-row gap-3.5 items-start sm:items-center justify-between hover:bg-[#F7F7F5] transition cursor-pointer rounded-md"
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    {trip.screenshotDataUrl ? (
                      <img
                        src={trip.screenshotDataUrl}
                        alt="路線截圖縮圖"
                        className="w-24 h-15 object-cover rounded border border-[#E9E9E7] shrink-0 bg-white"
                      />
                    ) : (
                      <div className="w-24 h-15 rounded border border-dashed border-[#DFDFDC] bg-[#FBFBFA] flex items-center justify-center text-[11px] text-[#9B9A97] shrink-0">
                        無截圖
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold tabular-nums text-[#37352F]">{trip.date}</span>
                        <span className="text-xs text-[#787774] tabular-nums">
                          {trip.departureTime} – {trip.arrivalTime}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#5A5955]">
                          {trip.vehicleType === 'scooter' ? '機車' : '汽車'}
                        </span>
                        {trip.clientName && (
                          <span className="text-[11px] px-2 py-0.5 rounded bg-[#F7F7F5] border border-[#E9E9E7] text-[#37352F]">
                            {trip.clientName}
                          </span>
                        )}
                        {waypoints.length > 0 && (
                          <span className="text-[11px] px-2 py-0.5 rounded bg-sky-50 border border-sky-200/70 text-sky-700 font-medium">
                            含 {waypoints.length} 中途點{isRoundTrip ? ' · 返原點' : ''}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium text-[#37352F] truncate">
                        {formatTripStops(trip.origin, trip.destination, waypoints)}
                      </div>
                      <div className="text-xs text-[#787774] truncate">
                        {[trip.purpose, trip.routeSummary ? `路線：${trip.routeSummary}` : ''].filter(Boolean).join(' · ') || '—'}
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-1 shrink-0 border-t sm:border-t-0 border-[#EDEDEB] pt-2 sm:pt-0">
                    <div className="text-sm font-semibold tabular-nums text-[#37352F]">{trip.distanceKm.toFixed(1)} km</div>
                    <div className="text-xs text-[#787774] tabular-nums">補助 NT$ {fee.toLocaleString()}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Notion Page-Preview Style Detail Modal */}
      {selectedTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/25 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="行程詳情"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTrip(null);
          }}
        >
          <div className="bg-white border border-[#E9E9E7] rounded-xl max-w-xl w-full p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto shadow-[0_8px_32px_rgba(15,15,15,0.14)]">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EDEDEB]">
              <h3 className="text-base font-semibold text-[#37352F]">
                {selectedTrip.date} · {selectedTrip.clientName || '外出行程詳情'}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedTrip(null)}
                aria-label="關閉詳情"
                className="notion-ghost-btn text-xs px-2.5 py-1 text-[#787774] inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" /> 關閉
              </button>
            </div>

            {selectedTrip.screenshotDataUrl ? (
              <img
                src={selectedTrip.screenshotDataUrl}
                alt="完整 Google 地圖路線截圖"
                className="w-full max-h-72 object-contain rounded-lg border border-[#E9E9E7] bg-[#FBFBFA]"
              />
            ) : (
              <div className="rounded-lg border border-dashed border-[#DFDFDC] bg-[#FBFBFA] py-8 text-center text-xs text-[#787774]">
                此筆行程尚未附加截圖，可點下方「編輯」補貼截圖。
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#F7F7F5] p-4 rounded-lg border border-[#EDEDEB] text-xs">
              <div>
                <span className="text-[#787774]">出發時間：</span>
                <span className="font-medium tabular-nums text-[#37352F]">{selectedTrip.departureTime}</span>
              </div>
              <div>
                <span className="text-[#787774]">結束時間：</span>
                <span className="font-medium tabular-nums text-[#37352F]">{selectedTrip.arrivalTime}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#787774]">出發地點：</span>
                <span className="font-medium text-[#37352F]">{selectedTrip.origin}</span>
              </div>
              {normalizeWaypoints(selectedTrip.waypoints).length > 0 && (
                <div className="sm:col-span-2">
                  <span className="text-[#787774]">中途停靠點：</span>
                  <ol className="mt-1 ml-4 list-decimal space-y-0.5 text-[#37352F] font-medium">
                    {normalizeWaypoints(selectedTrip.waypoints).map((wp, idx) => (
                      <li key={`detail_wp_${idx}`}>{wp}</li>
                    ))}
                  </ol>
                </div>
              )}
              <div className="sm:col-span-2">
                <span className="text-[#787774]">結束地點：</span>
                <span className="font-medium text-[#37352F]">{selectedTrip.destination}</span>
              </div>
              <div>
                <span className="text-[#787774]">導航里程：</span>
                <strong className="tabular-nums text-[#37352F]">{selectedTrip.distanceKm.toFixed(1)} km</strong>
                {selectedTrip.routeSummary && `（${selectedTrip.routeSummary}）`}
              </div>
              <div>
                <span className="text-[#787774]">預估補助：</span>
                <strong className="tabular-nums text-[#37352F]">
                  NT$ {calculateTripAllowance(selectedTrip.distanceKm, getRateForVehicle(profile, selectedTrip.vehicleType)).toLocaleString()}
                </strong>
              </div>
              <div className="sm:col-span-2">
                <span className="text-[#787774]">拜訪事由：</span>
                <span className="text-[#37352F]">{selectedTrip.purpose || '—'}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <a
                href={selectedTrip.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="notion-ghost-btn text-xs px-3 py-1.5 border border-[#E9E9E7] text-[#2383E2] inline-flex items-center gap-1"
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
                  className="notion-ghost-btn text-xs px-3 py-1.5 border border-[#E9E9E7] text-[#37352F] inline-flex items-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#787774]" /> 編輯紀錄
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const id = selectedTrip.tripId;
                    setSelectedTrip(null);
                    await onDeleteTrip(id);
                  }}
                  className="text-xs px-3 py-1.5 rounded-md border border-[#EB5757]/30 text-[#EB5757] hover:bg-[#EB5757]/10 inline-flex items-center gap-1 transition"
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
