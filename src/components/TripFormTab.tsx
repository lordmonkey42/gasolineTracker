import React, { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CornerDownLeft,
  ExternalLink,
  ImagePlus,
  MapPin,
  Plus,
  Route,
  Trash2,
  X
} from 'lucide-react';
import type { SavedPlace, TripFormInput, TripRecord, UserProfile } from '../types/models';
import { buildGoogleMapsDirectionsUrl, formatTripStops, normalizeWaypoints } from '../domain/mapsUrl';
import { calculateTripAllowance, getRateForVehicle, roundKm } from '../domain/mileageCalc';
import { formatPlaceText, parsePlaceText } from '../domain/placesParser';
import { validateTripInput } from '../domain/tripValidator';
import { compressImageDataUrl, readFileAsDataUrl } from '../domain/imageUtils';
import { CalendarDatePicker } from './CalendarDatePicker';
import { ClockTimePicker } from './ClockTimePicker';

interface TripFormTabProps {
  profile: UserProfile;
  savedPlaces: SavedPlace[];
  editingTrip: TripRecord | null;
  onCancelEdit: () => void;
  onSaveTrip: (trip: TripRecord, isEdit: boolean) => Promise<void>;
  onAddFavoritePlace: (label: string, address: string) => Promise<void>;
  onAddFavoriteClient: (client: string) => Promise<void>;
  onAddFavoritePurpose: (purpose: string) => Promise<void>;
  onAddFavoriteRoute: (route: string) => Promise<void>;
  onNotify: (message: string) => void;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const TripFormTab: React.FC<TripFormTabProps> = ({
  profile,
  savedPlaces,
  editingTrip,
  onCancelEdit,
  onSaveTrip,
  onAddFavoritePlace,
  onAddFavoriteClient,
  onAddFavoritePurpose,
  onAddFavoriteRoute,
  onNotify
}) => {
  const [form, setForm] = useState<TripFormInput>(() => ({
    date: getTodayDateString(),
    departureTime: '09:00',
    arrivalTime: '09:30',
    origin: profile.defaultOriginAddress || '',
    waypoints: [],
    destination: '',
    distanceKm: '',
    routeSummary: '',
    clientName: '',
    purpose: '',
    vehicleType: profile.defaultVehicle || 'car'
  }));
  const [screenshotDataUrl, setScreenshotDataUrl] = useState<string | null>(null);
  const [screenshotSource, setScreenshotSource] = useState<string>('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  // Sync defaults when creating new trip or loading an editing trip
  useEffect(() => {
    if (editingTrip) {
      setForm({
        date: editingTrip.date,
        departureTime: editingTrip.departureTime,
        arrivalTime: editingTrip.arrivalTime,
        origin: editingTrip.origin,
        waypoints: normalizeWaypoints(editingTrip.waypoints),
        destination: editingTrip.destination,
        distanceKm: String(editingTrip.distanceKm),
        routeSummary: editingTrip.routeSummary,
        clientName: editingTrip.clientName,
        purpose: editingTrip.purpose,
        vehicleType: editingTrip.vehicleType
      });
      setScreenshotDataUrl(editingTrip.screenshotDataUrl);
      setScreenshotSource(editingTrip.screenshotDataUrl ? '既有截圖' : '');
      setErrors({});
    } else {
      setForm((prev) => ({
        ...prev,
        origin: prev.origin || profile.defaultOriginAddress || '',
        vehicleType: profile.defaultVehicle || prev.vehicleType
      }));
    }
  }, [editingTrip, profile.defaultOriginAddress, profile.defaultVehicle]);

  const handleImageBlob = async (blob: Blob, sourceLabel: string) => {
    try {
      const rawUrl = await readFileAsDataUrl(blob);
      const optimized = await compressImageDataUrl(rawUrl, 1200, 0.84);
      setScreenshotDataUrl(optimized);
      setScreenshotSource(sourceLabel);
      onNotify(`已載入 Google 地圖截圖（${sourceLabel}）`);
    } catch {
      onNotify('圖片讀取失敗，請重試');
    }
  };

  // Global Ctrl+V paste listener when this tab is mounted
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleImageBlob(blob, 'Ctrl+V 貼上');
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const waypointsList = form.waypoints ?? [];
  const cleanWaypoints = normalizeWaypoints(waypointsList);
  const mapsUrl = buildGoogleMapsDirectionsUrl(form.origin, form.destination, form.vehicleType, cleanWaypoints);
  const isRoundTrip = Boolean(
    form.origin.trim() && form.destination.trim() && form.origin.trim() === form.destination.trim()
  );
  const numericKm = Number(form.distanceKm);
  const safeKm = Number.isFinite(numericKm) && numericKm > 0 ? roundKm(numericKm) : 0;
  const activeRate = getRateForVehicle(profile, form.vehicleType);
  const estimatedFee = calculateTripAllowance(safeKm, activeRate);

  const handleSwap = () => {
    setForm((prev) => ({
      ...prev,
      origin: prev.destination,
      waypoints: [...(prev.waypoints ?? [])].reverse(),
      destination: prev.origin
    }));
    onNotify(
      waypointsList.length > 0
        ? '已反轉整段行程順序（含中途停靠點）'
        : '已互換起點與終點（可快速登記回程）'
    );
  };

  const handleAddWaypoint = () => {
    setForm((prev) => ({
      ...prev,
      waypoints: [...(prev.waypoints ?? []), '']
    }));
  };

  const handleUpdateWaypoint = (index: number, value: string) => {
    setForm((prev) => {
      const next = [...(prev.waypoints ?? [])];
      next[index] = value;
      return { ...prev, waypoints: next };
    });
  };

  const handleRemoveWaypoint = (index: number) => {
    setForm((prev) => ({
      ...prev,
      waypoints: (prev.waypoints ?? []).filter((_, i) => i !== index)
    }));
  };

  const handleMoveWaypoint = (index: number, delta: -1 | 1) => {
    setForm((prev) => {
      const next = [...(prev.waypoints ?? [])];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, waypoints: next };
    });
  };

  const handleSetDestSameAsOrigin = () => {
    if (!form.origin.trim()) {
      onNotify('請先輸入出發起點地址');
      return;
    }
    setForm((prev) => ({
      ...prev,
      destination: prev.origin
    }));
    onNotify('已將終點設為與起點相同（適合 A→B→C→A 往返原點）');
  };

  const handleQuickSavePlace = async (rawText: string) => {
    const parsed = parsePlaceText(rawText);
    if (!parsed.address) {
      onNotify('請先輸入地點地址再存為常用地點');
      return;
    }
    await onAddFavoritePlace(parsed.label, parsed.address);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateTripInput(form);
    setErrors(validation.errors);
    if (!validation.valid) {
      onNotify('請檢查表單紅色提示欄位');
      return;
    }

    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const km = roundKm(Number(form.distanceKm));
      const record: TripRecord = {
        tripId: editingTrip ? editingTrip.tripId : `trip_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        date: form.date,
        monthKey: form.date.slice(0, 7),
        departureTime: form.departureTime,
        arrivalTime: form.arrivalTime,
        origin: form.origin.trim(),
        waypoints: cleanWaypoints,
        destination: form.destination.trim(),
        googleMapsUrl: mapsUrl,
        distanceKm: km,
        routeSummary: form.routeSummary.trim(),
        screenshotDataUrl,
        clientName: form.clientName.trim(),
        purpose: form.purpose.trim(),
        vehicleType: form.vehicleType,
        ratePerKm: activeRate,
        createdAt: editingTrip ? editingTrip.createdAt : nowIso,
        updatedAt: nowIso
      };

      await onSaveTrip(record, Boolean(editingTrip));

      if (!editingTrip) {
        setForm({
          date: form.date,
          departureTime: form.arrivalTime,
          arrivalTime: form.arrivalTime,
          origin: profile.defaultOriginAddress || form.origin,
          waypoints: [],
          destination: '',
          distanceKm: '',
          routeSummary: '',
          clientName: '',
          purpose: '',
          vehicleType: profile.defaultVehicle || 'car'
        });
        setScreenshotDataUrl(null);
        setScreenshotSource('');
      }
      setErrors({});
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8" noValidate>
      {/* Left Column: Notion-Style Trip Properties */}
      <div className="lg:col-span-5 space-y-5 min-w-0">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 border-b border-[#EDEDEB]">
            <div>
              <h2 className="text-sm font-semibold text-[#37352F]">
                {editingTrip ? '編輯外出行程紀錄' : '登記外出行程'}
              </h2>
              <p className="text-xs text-[#787774] mt-0.5">
                可自由輸入任意地址或公司名稱，亦可點選常用標籤快速帶入
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {editingTrip && (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="notion-ghost-btn text-xs px-2 py-1 text-[#787774] inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> 取消編輯
                </button>
              )}
              <button
                type="button"
                onClick={handleSwap}
                className="notion-ghost-btn text-xs px-2.5 py-1.5 border border-[#E9E9E7] text-[#37352F] inline-flex items-center gap-1"
                title="一鍵互換起點與終點（去程變回程）"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-[#787774]" strokeWidth={1.6} /> 互換起終點
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-[1.35fr_1fr_1fr] gap-2">
              <CalendarDatePicker
                id="trip-date"
                label="日期 *"
                value={form.date}
                onChange={(next) => setForm((prev) => ({ ...prev, date: next }))}
                error={errors.date}
              />
              <ClockTimePicker
                id="trip-start"
                label="出發時間 *"
                value={form.departureTime}
                onChange={(next) => setForm((prev) => ({ ...prev, departureTime: next }))}
                error={errors.departureTime}
              />
              <ClockTimePicker
                id="trip-end"
                label="結束時間 *"
                value={form.arrivalTime}
                onChange={(next) => setForm((prev) => ({ ...prev, arrivalTime: next }))}
                error={errors.arrivalTime}
              />
            </div>

            {/* Origin */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="trip-origin" className="text-xs font-medium text-[#787774] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#787774]" strokeWidth={1.6} /> 起點（出發地點）*
                </label>
                <button
                  type="button"
                  onClick={() => void handleQuickSavePlace(form.origin)}
                  className="text-xs text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 transition"
                >
                  <Plus className="w-3 h-3" /> 存為常用地點
                </button>
              </div>
              <input
                id="trip-origin"
                type="text"
                list="saved-places-datalist"
                value={form.origin}
                onChange={(e) => setForm({ ...form, origin: e.target.value })}
                placeholder="輸入出發地址、公司名稱或地標..."
                className="notion-input w-full text-xs px-3 py-2"
              />
              {errors.origin && <p className="text-xs text-[#EB5757]">{errors.origin}</p>}
              {savedPlaces.length > 0 && (
                <div className="flex flex-wrap gap-1.5" aria-label="起點常用地點快捷">
                  {savedPlaces.map((p) => (
                    <button
                      key={`origin_${p.id}`}
                      type="button"
                      onClick={() => setForm({ ...form, origin: formatPlaceText(p) })}
                      className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#37352F] hover:bg-[#E5E4E0] transition"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Intermediate Waypoints (A -> B -> C -> D -> A) */}
            <div className="space-y-2 pl-2.5 border-l-2 border-dashed border-[#DFDFDC]">
              {waypointsList.map((wp, idx) => (
                <div
                  key={`waypoint_row_${idx}`}
                  className="rounded-lg border border-[#E9E9E7] bg-[#FBFBFA] p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <label
                      htmlFor={`trip-waypoint-${idx}`}
                      className="text-xs font-medium text-[#5A5955] flex items-center gap-1.5"
                    >
                      <span className="w-4 h-4 rounded-full bg-[#EFEFED] text-[#37352F] text-[10px] font-semibold inline-flex items-center justify-center">
                        {idx + 1}
                      </span>
                      中途停靠點 {idx + 1}
                    </label>
                    <div className="flex items-center gap-1">
                      {waypointsList.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveWaypoint(idx, -1)}
                            aria-label={`上移中途點 ${idx + 1}`}
                            title="上移此停靠點"
                            className="p-0.5 rounded text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] disabled:opacity-30 transition"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === waypointsList.length - 1}
                            onClick={() => handleMoveWaypoint(idx, 1)}
                            aria-label={`下移中途點 ${idx + 1}`}
                            title="下移此停靠點"
                            className="p-0.5 rounded text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] disabled:opacity-30 transition"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleQuickSavePlace(wp)}
                        className="text-[11px] text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 transition"
                      >
                        <Plus className="w-3 h-3" /> 存為常用
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveWaypoint(idx)}
                        aria-label={`移除中途點 ${idx + 1}`}
                        title="移除此中途點"
                        className="p-0.5 rounded text-[#9B9A97] hover:text-[#EB5757] hover:bg-[#EB5757]/10 transition"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <input
                    id={`trip-waypoint-${idx}`}
                    type="text"
                    list="saved-places-datalist"
                    value={wp}
                    onChange={(e) => handleUpdateWaypoint(idx, e.target.value)}
                    placeholder={`輸入第 ${idx + 1} 個中途停靠地址、客戶公司或地標...`}
                    className="notion-input w-full text-xs px-3 py-1.5"
                  />
                  {savedPlaces.length > 0 && (
                    <div className="flex flex-wrap gap-1" aria-label={`中途點 ${idx + 1} 常用地點快捷`}>
                      {savedPlaces.map((p) => (
                        <button
                          key={`wp_${idx}_${p.id}`}
                          type="button"
                          onClick={() => handleUpdateWaypoint(idx, formatPlaceText(p))}
                          className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#37352F] hover:bg-[#E5E4E0] transition"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleAddWaypoint}
                  className="text-xs text-[#2383E2] hover:bg-[#2383E2]/8 px-2.5 py-1 rounded-md border border-dashed border-[#2383E2]/40 inline-flex items-center gap-1 font-medium transition"
                >
                  <Plus className="w-3.5 h-3.5" /> 新增中途停靠點
                </button>
                {waypointsList.length > 0 ? (
                  <span className="text-[11px] text-[#787774]">
                    已加入 {waypointsList.length} 個中途點（支援 A→B→C→D→A 多點與原點往返）
                  </span>
                ) : (
                  <span className="text-[11px] text-[#9B9A97]">
                    多點拜訪或繞回原點（A→B→C→A）可點此新增
                  </span>
                )}
              </div>
            </div>

            {/* Destination */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label htmlFor="trip-dest" className="text-xs font-medium text-[#787774] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#787774]" strokeWidth={1.6} /> 終點（抵達地點）*
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSetDestSameAsOrigin}
                    title="將終點設為與起點相同（適合 A→B→C→A 往返行程）"
                    className="text-xs text-[#2383E2] hover:bg-[#2383E2]/8 px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 transition"
                  >
                    <CornerDownLeft className="w-3 h-3" /> 同起點
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickSavePlace(form.destination)}
                    className="text-xs text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 transition"
                  >
                    <Plus className="w-3 h-3" /> 存為常用地點
                  </button>
                </div>
              </div>
              <input
                id="trip-dest"
                type="text"
                list="saved-places-datalist"
                value={form.destination}
                onChange={(e) => setForm({ ...form, destination: e.target.value })}
                placeholder="輸入抵達地址、客戶公司或地標..."
                className="notion-input w-full text-xs px-3 py-2"
              />
              {errors.destination && <p className="text-xs text-[#EB5757]">{errors.destination}</p>}
              {savedPlaces.length > 0 && (
                <div className="flex flex-wrap gap-1.5" aria-label="終點常用地點快捷">
                  {savedPlaces.map((p) => (
                    <button
                      key={`dest_${p.id}`}
                      type="button"
                      onClick={() => setForm({ ...form, destination: formatPlaceText(p) })}
                      className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#37352F] hover:bg-[#E5E4E0] transition"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <datalist id="saved-places-datalist">
              {savedPlaces.map((p) => (
                <option key={p.id} value={formatPlaceText(p)} />
              ))}
            </datalist>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="trip-client" className="text-xs font-medium text-[#787774]">
                  拜訪客戶名稱（自由輸入或選常用）
                </label>
                <button
                  type="button"
                  onClick={() => void onAddFavoriteClient(form.clientName)}
                  className="text-xs text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 transition"
                >
                  <Plus className="w-3 h-3" /> 存為常用客戶
                </button>
              </div>
              <input
                id="trip-client"
                type="text"
                list="saved-clients-datalist"
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                placeholder="輸入客戶或單位，或點選下方常用客戶..."
                className="notion-input w-full text-xs px-3 py-2"
              />
              {profile.savedClients.length > 0 && (
                <div className="flex flex-wrap gap-1.5" aria-label="常用客戶快捷">
                  {profile.savedClients.map((c) => (
                    <button
                      key={`client_${c}`}
                      type="button"
                      onClick={() => setForm({ ...form, clientName: c })}
                      className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#37352F] hover:bg-[#E5E4E0] transition"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
              <datalist id="saved-clients-datalist">
                {profile.savedClients.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="trip-vehicle" className="block text-xs font-medium text-[#787774] mb-1">
                交通工具
              </label>
              <select
                id="trip-vehicle"
                value={form.vehicleType}
                onChange={(e) => setForm({ ...form, vehicleType: e.target.value as 'car' | 'scooter' })}
                className="notion-input w-full text-xs px-3 py-2"
              >
                <option value="car">汽車（NT$ {profile.carRatePerKm}/km）</option>
                <option value="scooter">機車（NT$ {profile.scooterRatePerKm}/km）</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="trip-purpose" className="text-xs font-medium text-[#787774]">
                  拜訪事由／備註（自由輸入或選常用）
                </label>
                <button
                  type="button"
                  onClick={() => void onAddFavoritePurpose(form.purpose)}
                  className="text-xs text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 transition"
                >
                  <Plus className="w-3 h-3" /> 存為常用事由
                </button>
              </div>
              <input
                id="trip-purpose"
                type="text"
                list="saved-purposes-datalist"
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="例：產品簡報、合約簽署、現場勘查..."
                className="notion-input w-full text-xs px-3 py-2"
              />
              {profile.savedPurposes.length > 0 && (
                <div className="flex flex-wrap gap-1.5" aria-label="常用事由快捷">
                  {profile.savedPurposes.map((p) => (
                    <button
                      key={`purpose_${p}`}
                      type="button"
                      onClick={() => setForm({ ...form, purpose: p })}
                      className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#37352F] hover:bg-[#E5E4E0] transition"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
              <datalist id="saved-purposes-datalist">
                {profile.savedPurposes.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Document Body — Google Maps Callout + Mileage + Screenshot Embed */}
      <div className="lg:col-span-7 lg:pl-8 lg:border-l lg:border-[#EDEDEB] space-y-5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EDEDEB]">
          <div>
            <h2 className="text-sm font-semibold text-[#37352F]">Google 地圖導航查詢與路線截圖（免 API Key）</h2>
            <p className="text-xs text-[#787774] mt-0.5">
              開啟原版 Google 地圖截圖後先按 Ctrl+V 貼上，再對照截圖填入公里數與主要路線
            </p>
          </div>
          <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-[#F7F7F5] text-[#37352F] border border-[#E9E9E7] tabular-nums">
            預估補助 NT$ {estimatedFee.toLocaleString()}（{safeKm.toFixed(1)} km × NT$ {activeRate}）
          </span>
        </div>

        {/* Vertical 3-Step Visual Stepper */}
        <div className="space-y-3.5">
          {/* Step 1 Card (Sky Blue) */}
          <div className="step-card step-card-1 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="step-badge-1 w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="text-sm font-semibold text-[#37352F]">
                  步驟 1 · 開啟原版 Google 地圖確認導航路線與里程
                </span>
              </div>
              <span className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#787774]">
                免費官方連結 · 免設定
              </span>
            </div>
            {cleanWaypoints.length > 0 && (
              <div
                className="rounded-md bg-white/80 border border-[#DFDFDC] px-3 py-2 text-xs text-[#37352F] space-y-1"
                data-testid="multistop-preview"
              >
                <div className="flex items-center gap-1.5 font-medium text-[#2383E2]">
                  <Route className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    多點路線（共 {cleanWaypoints.length + 2} 站 · 含 {cleanWaypoints.length} 個中途點
                    {isRoundTrip ? ' · 往返原點' : ''}）
                  </span>
                </div>
                <div className="text-[#5A5955] break-words leading-relaxed">
                  {formatTripStops(form.origin || '起點', form.destination || '終點', cleanWaypoints)}
                </div>
                {cleanWaypoints.length > 9 && (
                  <p className="text-[11px] text-amber-700">
                    提醒：Google 地圖連結單次最多帶入 9 個中途點，超過站點可於開啟後直接在地圖中補加。
                  </p>
                )}
              </div>
            )}
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium py-2.5 px-4 rounded-md bg-white border border-[#DFDFDC] text-[#37352F] hover:bg-[#EFEFED] transition"
            >
              在原版 Google 地圖開啟導航路線 <ExternalLink className="w-3.5 h-3.5 text-[#787774]" />
            </a>
            <p className="text-xs text-[#787774] leading-relaxed">
              點擊後直接帶入起點、所有中途停靠點、終點與交通方式；選好實際路線後，於電腦按{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#DFDFDC] font-mono text-[#37352F]">Win+Shift+S</kbd>
              （Mac 按{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#DFDFDC] font-mono text-[#37352F]">Cmd+Shift+4</kbd>
              ）截下 Google 地圖畫面。
            </p>
          </div>

          {/* Step 2 Card (Warm Amber) — Paste / Upload Screenshot first */}
          <div className="step-card step-card-2 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`${screenshotDataUrl ? 'step-badge-done' : 'step-badge-2'} w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 transition`}
                >
                  {screenshotDataUrl ? '✓' : '2'}
                </span>
                <span className="text-sm font-semibold text-[#37352F]">
                  步驟 2 · 貼上或上傳原版 Google 地圖截圖
                </span>
              </div>
              {screenshotDataUrl ? (
                <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                  已附截圖
                </span>
              ) : (
                <span className="text-[11px] text-[#9B9A97]">支援 Ctrl+V ／ 拖曳 ／ 相簿</span>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file && file.type.startsWith('image/')) {
                  void handleImageBlob(file, '拖曳上傳');
                }
              }}
              className={`rounded-lg border border-dashed p-5 text-center space-y-2.5 transition ${
                isDragging
                  ? 'border-[#2383E2] bg-[#2383E2]/5'
                  : 'border-[#D3D1CB] bg-white/80 hover:bg-white'
              }`}
            >
              <div className="text-xs font-medium text-[#37352F]">
                直接按{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-white border border-[#DFDFDC] font-mono">Ctrl + V</kbd>{' '}
                貼上截圖，或拖曳圖片至此區
              </div>
              <p className="text-xs text-[#787774]">
                支援電腦剪貼簿貼圖，以及手機／平板直接從相簿選取 Google 地圖截圖
              </p>
              <div className="pt-1">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium py-1.5 px-3.5 rounded-md border border-[#DFDFDC] bg-white text-[#37352F] hover:bg-[#EFEFED] transition cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5 text-[#787774]" strokeWidth={1.6} /> 從本機或手機相簿選取圖片
                  <input
                    type="file"
                    accept="image/*"
                    aria-label="上傳地圖截圖"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleImageBlob(file, '相簿／檔案選取');
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {screenshotDataUrl && (
              <div className="rounded-lg border border-[#E9E9E7] bg-white p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-xs font-medium text-[#37352F]">
                      已附加路線截圖（{screenshotSource} · 匯出 Word / Excel 自動內嵌）
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setScreenshotDataUrl(null);
                      setScreenshotSource('');
                    }}
                    className="text-xs text-[#EB5757] hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 移除截圖
                  </button>
                </div>
                <img
                  src={screenshotDataUrl}
                  alt="Google 地圖路線截圖預覽"
                  className="w-full max-h-56 object-contain rounded border border-[#E9E9E7] bg-white"
                />
              </div>
            )}
          </div>

          {/* Step 3 Card (Mint Emerald) — Enter Mileage & Route referencing screenshot */}
          <div className="step-card step-card-3 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`${safeKm > 0 ? 'step-badge-done' : 'step-badge-3'} w-6 h-6 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 transition`}
                >
                  {safeKm > 0 ? '✓' : '3'}
                </span>
                <span className="text-sm font-semibold text-[#37352F]">
                  步驟 3 · 填入導航里程與主要路線
                </span>
              </div>
              {safeKm > 0 && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium tabular-nums">
                  已填 {safeKm.toFixed(1)} km
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="trip-km" className="block font-medium text-[#787774] mb-1">
                  Google 地圖導航里程（km）*
                </label>
                <input
                  id="trip-km"
                  type="number"
                  min="0"
                  step="0.1"
                  value={form.distanceKm}
                  onChange={(e) => setForm({ ...form, distanceKm: e.target.value })}
                  placeholder="例如：12.5"
                  className="notion-input w-full px-3 py-2 font-semibold tabular-nums"
                />
                {errors.distanceKm && <p className="text-xs text-[#EB5757] mt-1">{errors.distanceKm}</p>}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="trip-route" className="font-medium text-[#787774]">
                    主要行駛路線（自由輸入或選常用）
                  </label>
                  <button
                    type="button"
                    onClick={() => void onAddFavoriteRoute(form.routeSummary)}
                    className="text-xs text-[#787774] hover:text-[#37352F] hover:bg-[#EFEFED] px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 transition"
                  >
                    <Plus className="w-3 h-3" /> 存為常用路線
                  </button>
                </div>
                <input
                  id="trip-route"
                  type="text"
                  list="saved-routes-datalist"
                  value={form.routeSummary}
                  onChange={(e) => setForm({ ...form, routeSummary: e.target.value })}
                  placeholder="例：市民大道高架、國道一號"
                  className="notion-input w-full px-3 py-2"
                />
                {profile.savedRoutes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5" aria-label="常用路線快捷">
                    {profile.savedRoutes.map((r) => (
                      <button
                        key={`route_${r}`}
                        type="button"
                        onClick={() => setForm({ ...form, routeSummary: r })}
                        className="text-[11px] px-2 py-0.5 rounded bg-[#F1F1EF] text-[#37352F] hover:bg-[#E5E4E0] transition"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                )}
                <datalist id="saved-routes-datalist">
                  {profile.savedRoutes.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-medium py-2.5 px-4 rounded-md bg-[#2383E2] text-white hover:bg-[#1B6EC2] disabled:opacity-50 transition"
        >
          <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
          {editingTrip ? '更新此筆本機行程紀錄' : '儲存此筆行程至本機紀錄'}
        </button>
      </div>
    </form>
  );
};
