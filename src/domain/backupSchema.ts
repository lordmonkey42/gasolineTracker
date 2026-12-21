import type { BackupPayload, SavedPlace, TripRecord, UserProfile } from '../types/models';
import { buildGoogleMapsDirectionsUrl, normalizeWaypoints } from './mapsUrl';
import { roundKm } from './mileageCalc';

export interface BackupValidationResult {
  valid: boolean;
  payload?: BackupPayload;
  error?: string;
}

export const DEFAULT_PURPOSES = ['產品簡報', '報價洽談', '合約簽署', '例行拜訪', '現場勘查'];
export const DEFAULT_ROUTES = ['國道一號', '國道三號', '市民大道高架', '環東大道', '建國高架'];

export function createDefaultProfile(): UserProfile {
  return {
    id: 'default',
    employeeName: '',
    employeeId: '',
    department: '',
    jobTitle: '',
    email: '',
    licensePlate: '',
    defaultVehicle: 'car',
    carRatePerKm: 6,
    scooterRatePerKm: 3,
    defaultOriginAddress: '',
    savedClients: [],
    savedPurposes: [...DEFAULT_PURPOSES],
    savedRoutes: [...DEFAULT_ROUTES],
    updatedAt: new Date().toISOString()
  };
}

function normalizeStringList(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const clean = item.trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        out.push(clean);
      }
    }
  }
  return out;
}

export function validateAndNormalizeBackup(rawInput: unknown): BackupValidationResult {
  let parsed: unknown = rawInput;
  if (typeof rawInput === 'string') {
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return { valid: false, error: '檔案不是有效的 JSON 格式' };
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: '備份檔結構無效' };
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.trips)) {
    return { valid: false, error: '備份檔缺少 trips 行程陣列欄位' };
  }

  const baseProfile = createDefaultProfile();
  const rawProfile = (obj.profile && typeof obj.profile === 'object' ? obj.profile : {}) as Record<string, unknown>;

  const profile: UserProfile = {
    ...baseProfile,
    employeeName: typeof rawProfile.employeeName === 'string' ? rawProfile.employeeName : baseProfile.employeeName,
    employeeId: typeof rawProfile.employeeId === 'string' ? rawProfile.employeeId : baseProfile.employeeId,
    department: typeof rawProfile.department === 'string' ? rawProfile.department : baseProfile.department,
    jobTitle: typeof rawProfile.jobTitle === 'string' ? rawProfile.jobTitle : baseProfile.jobTitle,
    email: typeof rawProfile.email === 'string' ? rawProfile.email : baseProfile.email,
    licensePlate: typeof rawProfile.licensePlate === 'string' ? rawProfile.licensePlate : baseProfile.licensePlate,
    defaultVehicle: rawProfile.defaultVehicle === 'scooter' ? 'scooter' : 'car',
    carRatePerKm:
      typeof rawProfile.carRatePerKm === 'number' && Number.isFinite(rawProfile.carRatePerKm) && rawProfile.carRatePerKm >= 0
        ? rawProfile.carRatePerKm
        : baseProfile.carRatePerKm,
    scooterRatePerKm:
      typeof rawProfile.scooterRatePerKm === 'number' &&
      Number.isFinite(rawProfile.scooterRatePerKm) &&
      rawProfile.scooterRatePerKm >= 0
        ? rawProfile.scooterRatePerKm
        : baseProfile.scooterRatePerKm,
    defaultOriginAddress:
      typeof rawProfile.defaultOriginAddress === 'string'
        ? rawProfile.defaultOriginAddress
        : baseProfile.defaultOriginAddress,
    savedClients: normalizeStringList(rawProfile.savedClients, baseProfile.savedClients),
    savedPurposes: normalizeStringList(rawProfile.savedPurposes, baseProfile.savedPurposes),
    savedRoutes: normalizeStringList(rawProfile.savedRoutes, baseProfile.savedRoutes),
    updatedAt: typeof rawProfile.updatedAt === 'string' ? rawProfile.updatedAt : new Date().toISOString()
  };

  const rawPlaces = Array.isArray(obj.savedPlaces) ? obj.savedPlaces : [];
  const savedPlaces: SavedPlace[] = rawPlaces
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id ? item.id : `place_${idx + 1}`,
      label: typeof item.label === 'string' ? item.label : '',
      address: typeof item.address === 'string' ? item.address : '',
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString()
    }))
    .filter((p) => p.address.trim().length > 0);

  const trips: TripRecord[] = [];
  for (let i = 0; i < obj.trips.length; i++) {
    const raw = obj.trips[i];
    if (!raw || typeof raw !== 'object') {
      return { valid: false, error: `第 ${i + 1} 筆行程格式異常` };
    }
    const r = raw as Record<string, unknown>;
    const date = typeof r.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : '';
    const origin = typeof r.origin === 'string' ? r.origin.trim() : '';
    const waypoints = normalizeWaypoints(Array.isArray(r.waypoints) ? (r.waypoints as string[]) : []);
    const destination = typeof r.destination === 'string' ? r.destination.trim() : '';
    const distanceKm = roundKm(Number(r.distanceKm));

    if (!date || !origin || !destination) {
      return { valid: false, error: `第 ${i + 1} 筆行程缺少必要欄位（date / origin / destination）` };
    }

    const vehicleType = r.vehicleType === 'scooter' ? 'scooter' : 'car';
    const defaultRate = vehicleType === 'scooter' ? profile.scooterRatePerKm : profile.carRatePerKm;
    const ratePerKm =
      typeof r.ratePerKm === 'number' && Number.isFinite(r.ratePerKm) && r.ratePerKm >= 0
        ? r.ratePerKm
        : defaultRate;
    const nowIso = new Date().toISOString();

    trips.push({
      tripId: typeof r.tripId === 'string' && r.tripId ? r.tripId : `restored_${Date.now()}_${i}`,
      date,
      monthKey: typeof r.monthKey === 'string' && /^\d{4}-\d{2}$/.test(r.monthKey) ? r.monthKey : date.slice(0, 7),
      departureTime: typeof r.departureTime === 'string' ? r.departureTime : '09:00',
      arrivalTime: typeof r.arrivalTime === 'string' ? r.arrivalTime : '09:30',
      origin,
      waypoints,
      destination,
      googleMapsUrl:
        typeof r.googleMapsUrl === 'string' && r.googleMapsUrl
          ? r.googleMapsUrl
          : buildGoogleMapsDirectionsUrl(origin, destination, vehicleType, waypoints),
      distanceKm,
      routeSummary: typeof r.routeSummary === 'string' ? r.routeSummary : '',
      screenshotDataUrl: typeof r.screenshotDataUrl === 'string' ? r.screenshotDataUrl : null,
      clientName: typeof r.clientName === 'string' ? r.clientName : '',
      purpose: typeof r.purpose === 'string' ? r.purpose : '',
      vehicleType,
      ratePerKm,
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : nowIso,
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : nowIso
    });
  }

  return {
    valid: true,
    payload: {
      schemaVersion: '1.0',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      profile,
      savedPlaces,
      trips
    }
  };
}

export function mergeTripsByLatest(
  existingTrips: readonly TripRecord[],
  incomingTrips: readonly TripRecord[]
): TripRecord[] {
  const map = new Map<string, TripRecord>();
  for (const trip of existingTrips) {
    map.set(trip.tripId, trip);
  }
  for (const incoming of incomingTrips) {
    const prev = map.get(incoming.tripId);
    if (!prev || incoming.updatedAt >= prev.updatedAt) {
      map.set(incoming.tripId, incoming);
    }
  }
  return Array.from(map.values());
}
