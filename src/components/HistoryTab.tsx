import React, { useState } from 'react';
import { ExternalLink, Pencil, Search, Trash2, X } from 'lucide-react';
import type { TripRecord, UserProfile } from '../types/models';
import { calculateTripAllowance, getRateForVehicle } from '../domain/mileageCalc';

interface HistoryTabProps {
  profile: UserProfile;
  trips: TripRecord[];
  searchKeyword: string;
  onSearchChange: (val: string) => void;
  onEditTrip: (trip: TripRecord) => void;
  onDeleteTrip: (tripId: string) => Promise<void>;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  profile,
  trips,
  searchKeyword,
  onSearchChange,
  onEditTrip,
  onDeleteTrip
}) => {
  const [selectedTrip, setSelectedTrip] = useState<TripRecord | null>(null);

  return (
    <section className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">本機行程紀錄</h2>
            <p className="text-xs text-slate-500">
              紀錄自動保存於目前瀏覽器本機空間（免安裝資料庫），點擊任一筆可檢視完整截圖、編輯或刪除
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="搜尋客戶、地點、路線或事由..."
              aria-label="搜尋行程紀錄"
              className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg pl-8 pr-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {trips.length === 0 ? (
          <div className="text-xs text-slate-500 py-10 text-center border border-dashed border-slate-300 rounded-xl">
            目前篩選條件下尚無外出行程紀錄，請前往「新增行程」建立第一筆紀錄。
          </div>
        ) : (
          <div className="space-y-3">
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
