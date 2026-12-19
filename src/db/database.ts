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

interface FallbackStoreData {
  profile: UserProfile | null;
  savedPlaces: SavedPlace[];
  trips: TripRecord[];
  exportLogs: ExportLogEntry[];
}

const FALLBACK_STORAGE_PREFIX = 'milelog_fallback_store_v1:';
const memoryFallbackStores = new Map<string, FallbackStoreData>();
const fallbackModeByDbName = new Map<string, boolean>();

function readFallbackStore(dbName: string): FallbackStoreData {
  const key = `${FALLBACK_STORAGE_PREFIX}${dbName}`;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<FallbackStoreData>;
        return {
          profile: parsed.profile ?? null,
          savedPlaces: Array.isArray(parsed.savedPlaces) ? parsed.savedPlaces : [],
          trips: Array.isArray(parsed.trips) ? parsed.trips : [],
          exportLogs: Array.isArray(parsed.exportLogs) ? parsed.exportLogs : []
        };
      }
    }
  } catch {
    // localStorage may also be restricted under strict file:// policies
  }

  const mem = memoryFallbackStores.get(dbName);
  if (mem) return mem;
  const fresh: FallbackStoreData = { profile: null, savedPlaces: [], trips: [], exportLogs: [] };
  memoryFallbackStores.set(dbName, fresh);
  return fresh;
}

function writeFallbackStore(dbName: string, data: FallbackStoreData): void {
  memoryFallbackStores.set(dbName, data);
  const key = `${FALLBACK_STORAGE_PREFIX}${dbName}`;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(data));
    }
  } catch {
    // Keep in-memory fallback when localStorage quota exceeded or blocked
  }
}

export function isUsingFallbackStorage(database: MileLogDatabase = db): boolean {
  return fallbackModeByDbName.get(database.name) === true;
}

async function withStorageFallback<T>(
  database: MileLogDatabase,
  idbAction: () => Promise<T>,
  fallbackAction: (store: FallbackStoreData) => T
): Promise<T> {
  if (fallbackModeByDbName.get(database.name)) {
    const store = readFallbackStore(database.name);
    const result = fallbackAction(store);
    writeFallbackStore(database.name, store);
    return result;
  }

  try {
    return await idbAction();
  } catch {
    fallbackModeByDbName.set(database.name, true);
    const store = readFallbackStore(database.name);
    const result = fallbackAction(store);
    writeFallbackStore(database.name, store);
    return result;
  }
}

function ensureProfileDefaults(profile: UserProfile): UserProfile {
  const defaults = createDefaultProfile();
  return {
    ...defaults,
    ...profile,
    savedClients: Array.isArray(profile.savedClients) ? profile.savedClients : defaults.savedClients,
    savedPurposes: Array.isArray(profile.savedPurposes) ? profile.savedPurposes : defaults.savedPurposes,
    savedRoutes: Array.isArray(profile.savedRoutes) ? profile.savedRoutes : defaults.savedRoutes
  };
}

export async function getOrInitProfile(database: MileLogDatabase = db): Promise<UserProfile> {
  return withStorageFallback(
    database,
    async () => {
      const existing = await database.profile.get('default');
      if (existing) return ensureProfileDefaults(existing);
      const fresh = createDefaultProfile();
      await database.profile.put(fresh);
      return fresh;
    },
    (store) => {
      if (store.profile) return ensureProfileDefaults(store.profile);
      const fresh = createDefaultProfile();
      store.profile = fresh;
      return fresh;
    }
  );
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

  return withStorageFallback(
    database,
    async () => {
      await database.profile.put(next);
      return next;
    },
    (store) => {
      store.profile = next;
      return next;
    }
  );
}

export async function listSavedPlaces(database: MileLogDatabase = db): Promise<SavedPlace[]> {
  return withStorageFallback(
    database,
    async () => database.savedPlaces.orderBy('createdAt').toArray(),
    (store) => [...store.savedPlaces].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  );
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

  return withStorageFallback(
    database,
    async () => {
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
    },
    (store) => {
      if (isDuplicatePlace(store.savedPlaces, cleanAddress)) {
        return { added: false, reason: '此地址已在常用地點清單中' };
      }
      const place: SavedPlace = {
        id: `place_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        label: cleanLabel || (cleanAddress.length > 10 ? cleanAddress.slice(0, 10) : cleanAddress),
        address: cleanAddress,
        createdAt: new Date().toISOString()
      };
      store.savedPlaces.push(place);
      return { added: true, place };
    }
  );
}

export async function deleteSavedPlace(
  id: string,
  database: MileLogDatabase = db
): Promise<void> {
  await withStorageFallback(
    database,
    async () => {
      await database.savedPlaces.delete(id);
    },
    (store) => {
      store.savedPlaces = store.savedPlaces.filter((p) => p.id !== id);
    }
  );
}

export async function listAllTrips(database: MileLogDatabase = db): Promise<TripRecord[]> {
  return withStorageFallback(
    database,
    async () => database.trips.toArray(),
    (store) => [...store.trips]
  );
}

export async function upsertTrip(
  trip: TripRecord,
  database: MileLogDatabase = db
): Promise<TripRecord> {
  return withStorageFallback(
    database,
    async () => {
      await database.trips.put(trip);
      return trip;
    },
    (store) => {
      const idx = store.trips.findIndex((t) => t.tripId === trip.tripId);
      if (idx >= 0) {
        store.trips[idx] = trip;
      } else {
        store.trips.push(trip);
      }
      return trip;
    }
  );
}

export async function deleteTrip(
  tripId: string,
  database: MileLogDatabase = db
): Promise<void> {
  await withStorageFallback(
    database,
    async () => {
      await database.trips.delete(tripId);
    },
    (store) => {
      store.trips = store.trips.filter((t) => t.tripId !== tripId);
    }
  );
}

export async function listExportLogs(database: MileLogDatabase = db): Promise<ExportLogEntry[]> {
  return withStorageFallback(
    database,
    async () => {
      const logs = await database.exportLogs.orderBy('timestamp').reverse().toArray();
      return logs.slice(0, 20);
    },
    (store) => [...store.exportLogs].sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 20)
  );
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
  return withStorageFallback(
    database,
    async () => {
      await database.exportLogs.put(full);
      return full;
    },
    (store) => {
      store.exportLogs.unshift(full);
      return full;
    }
  );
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

  const finalCount = await withStorageFallback(
    database,
    async () => {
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
      return database.trips.count();
    },
    (store) => {
      if (mode === 'overwrite') {
        store.profile = profile;
        store.savedPlaces = [...savedPlaces];
        store.trips = [...trips];
      } else {
        if (!store.profile || !store.profile.employeeName) {
          store.profile = profile;
        }
        const placesToAdd = savedPlaces.filter((p) => !isDuplicatePlace(store.savedPlaces, p.address));
        store.savedPlaces = [...store.savedPlaces, ...placesToAdd];
        store.trips = mergeTripsByLatest(store.trips, trips);
      }
      return store.trips.length;
    }
  );

  return { success: true, tripCount: finalCount };
}

export async function clearAllLocalData(database: MileLogDatabase = db): Promise<void> {
  await withStorageFallback(
    database,
    async () => {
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
    },
    (store) => {
      store.profile = null;
      store.savedPlaces = [];
      store.trips = [];
      store.exportLogs = [];
    }
  );
}
