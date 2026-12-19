import Dexie, { type Table } from 'dexie';
import type {
  BackupPayload,
  ExportLogEntry,
  SavedPlace,
  TripRecord,
  UserProfile
} from '../types/models';
import {
  createDefaultProfile,
  mergeTripsByLatest,
  validateAndNormalizeBackup
} from '../domain/backupSchema';
import { isDuplicatePlace } from '../domain/placesParser';

export class MileLogDatabase extends Dexie {
  profile!: Table<UserProfile, 'default'>;
  savedPlaces!: Table<SavedPlace, string>;
  trips!: Table<TripRecord, string>;
  exportLogs!: Table<ExportLogEntry, string>;

  constructor(name = 'MileLogLocalDB') {
    super(name);
    this.version(1).stores({
      profile: 'id',
      savedPlaces: 'id, label, address, createdAt',
      trips: 'tripId, date, monthKey, createdAt, updatedAt',
      exportLogs: 'id, timestamp'
    });
  }
}

export const db = new MileLogDatabase();

export const DEFAULT_SAVED_PLACES: SavedPlace[] = [
  {
    id: 'place_hq',
    label: '公司總部',
    address: '台北市信義區市府路1號',
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

export async function getOrInitProfile(database: MileLogDatabase = db): Promise<UserProfile> {
  const existing = await database.profile.get('default');
  if (existing) return existing;
  const fresh = createDefaultProfile();
  await database.profile.put(fresh);
  return fresh;
}

export async function saveUserProfile(
  updates: Omit<UserProfile, 'id' | 'updatedAt'>,
  database: MileLogDatabase = db
): Promise<UserProfile> {
  const next: UserProfile = {
    ...updates,
    id: 'default',
    updatedAt: new Date().toISOString()
  };
  await database.profile.put(next);
  return next;
}

export async function listSavedPlaces(database: MileLogDatabase = db): Promise<SavedPlace[]> {
  const places = await database.savedPlaces.orderBy('createdAt').toArray();
  return places;
}

export async function addSavedPlace(
  label: string,
  address: string,
  database: MileLogDatabase = db
): Promise<{ added: boolean; place?: SavedPlace; reason?: string }> {
  const cleanLabel = label.trim();
  const cleanAddress = address.trim();
  if (!cleanAddress) {
    return { added: false, reason: '請輸入地點地址' };
  }

  const existing = await database.savedPlaces.toArray();
  if (isDuplicatePlace(existing, cleanAddress)) {
    return { added: false, reason: '此地址已在常用地點清單中' };
  }

  const place: SavedPlace = {
    id: `place_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: cleanLabel || (cleanAddress.length > 10 ? cleanAddress.slice(0, 10) : cleanAddress),
    address: cleanAddress,
    createdAt: new Date().toISOString()
  };
  await database.savedPlaces.put(place);
  return { added: true, place };
}

export async function deleteSavedPlace(
  id: string,
  database: MileLogDatabase = db
): Promise<void> {
  await database.savedPlaces.delete(id);
}

export async function listAllTrips(database: MileLogDatabase = db): Promise<TripRecord[]> {
  return database.trips.toArray();
}

export async function upsertTrip(
  trip: TripRecord,
  database: MileLogDatabase = db
): Promise<TripRecord> {
  await database.trips.put(trip);
  return trip;
}

export async function deleteTrip(
  tripId: string,
  database: MileLogDatabase = db
): Promise<void> {
  await database.trips.delete(tripId);
}

export async function listExportLogs(database: MileLogDatabase = db): Promise<ExportLogEntry[]> {
  const logs = await database.exportLogs.orderBy('timestamp').reverse().toArray();
  return logs.slice(0, 20);
}

export async function addExportLog(
  entry: Omit<ExportLogEntry, 'id' | 'timestamp'>,
  database: MileLogDatabase = db
): Promise<ExportLogEntry> {
  const full: ExportLogEntry = {
    ...entry,
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString()
  };
  await database.exportLogs.put(full);
  return full;
}

export async function exportBackupPayload(
  database: MileLogDatabase = db
): Promise<BackupPayload> {
  const [profile, savedPlaces, trips] = await Promise.all([
    getOrInitProfile(database),
    listSavedPlaces(database),
    listAllTrips(database)
  ]);

  return {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    profile,
    savedPlaces,
    trips
  };
}

export async function restoreBackupPayload(
  rawJson: unknown,
  mode: 'overwrite' | 'merge' = 'overwrite',
  database: MileLogDatabase = db
): Promise<{ success: boolean; tripCount?: number; error?: string }> {
  const checked = validateAndNormalizeBackup(rawJson);
  if (!checked.valid || !checked.payload) {
    return { success: false, error: checked.error || '備份檔驗證失敗' };
  }

  const { profile, savedPlaces, trips } = checked.payload;

  await database.transaction('rw', [database.profile, database.savedPlaces, database.trips], async () => {
    if (mode === 'overwrite') {
      await database.trips.clear();
      await database.savedPlaces.clear();
      await database.profile.put(profile);
      if (savedPlaces.length > 0) {
        await database.savedPlaces.bulkPut(savedPlaces);
      }
      if (trips.length > 0) {
        await database.trips.bulkPut(trips);
      }
    } else {
      const existingProfile = await database.profile.get('default');
      if (!existingProfile || !existingProfile.employeeName) {
        await database.profile.put(profile);
      }
      const existingPlaces = await database.savedPlaces.toArray();
      const placesToAdd = savedPlaces.filter((p) => !isDuplicatePlace(existingPlaces, p.address));
      if (placesToAdd.length > 0) {
        await database.savedPlaces.bulkPut(placesToAdd);
      }
      const existingTrips = await database.trips.toArray();
      const merged = mergeTripsByLatest(existingTrips, trips);
      await database.trips.bulkPut(merged);
    }
  });

  const finalTrips = await database.trips.count();
  return { success: true, tripCount: finalTrips };
}

export async function clearAllLocalData(database: MileLogDatabase = db): Promise<void> {
  await database.transaction(
    'rw',
    [database.profile, database.savedPlaces, database.trips, database.exportLogs],
    async () => {
      await database.trips.clear();
      await database.savedPlaces.clear();
      await database.exportLogs.clear();
      await database.profile.clear();
    }
  );
}
