import { describe, expect, it, vi } from 'vitest';
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import {
  addExportLog,
  addSavedPlace,
  clearAllLocalData,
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
} from '../../src/db/database';
import { generateExcelBuffer } from '../../src/exporters/excelExporter';
import { generateWordBuffer } from '../../src/exporters/wordExporter';
import { makeTestProfile, makeTestTrip, SAMPLE_PNG_DATA_URL } from '../helpers/samplePng';

function createFreshTestDb(suffix: string): MileLogDatabase {
  return new MileLogDatabase(`MileLogExportTest_${suffix}_${Date.now()}_${Math.random().toString(36).slice(2)}`);
}

describe('Exporters & Backup Integration Tests (IT-05 ~ IT-08)', () => {
  it('IT-05: generates real .xlsx workbook, reads it back via exceljs, and verifies headers, totals, and embedded images', async () => {
    const profile = makeTestProfile({
      employeeName: '陳小明',
      employeeId: 'EMP-2048',
      licensePlate: 'ABC-1234',
      carRatePerKm: 6
    });
    const trips = [
      makeTestTrip({
        tripId: 'x1',
        date: '2026-12-10',
        distanceKm: 12.5,
        clientName: '宏遠科技',
        waypoints: ['內湖園區', '南港園區'],
        destination: '台北市信義區市府路1號（台北總公司）',
        screenshotDataUrl: SAMPLE_PNG_DATA_URL
      }),
      makeTestTrip({ tripId: 'x2', date: '2026-12-18', distanceKm: 20.0, clientName: '智聯系統', screenshotDataUrl: SAMPLE_PNG_DATA_URL })
    ];

    const bytes = await generateExcelBuffer({ periodLabel: '2026-12', profile, trips });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(2000);

    // Reverse-load the exact generated xlsx buffer
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.buffer as ArrayBuffer);

    const sheet = wb.getWorksheet('交通里程明細');
    expect(sheet).toBeDefined();
    expect(String(sheet!.getCell('A1').value)).toContain('2026-12');
    expect(String(sheet!.getCell('B2').value)).toContain('陳小明 (EMP-2048)');
    expect(String(sheet!.getCell('I2').value)).toBe('ABC-1234');

    // Data rows start at row 6
    expect(String(sheet!.getCell('E6').value)).toContain('途經：內湖園區 → 南港園區');
    expect(sheet!.getCell('F6').value).toBe('宏遠科技');
    expect(sheet!.getCell('I6').value).toBe(12.5);
    expect(sheet!.getCell('J6').value).toBe(75);
    expect(sheet!.getCell('F7').value).toBe('智聯系統');
    expect(sheet!.getCell('I7').value).toBe(20);
    expect(sheet!.getCell('J7').value).toBe(120);

    // Summary row 8 formulas
    const sumKmCell = sheet!.getCell('I8').value as { formula?: string; result?: number };
    expect(sumKmCell.formula).toBe('SUM(I6:I7)');
    expect(sumKmCell.result).toBe(32.5);

    // Embedded screenshots verification
    const images = sheet!.getImages();
    expect(images).toHaveLength(2);
  });

  it('IT-06: generates real .docx document, unzips with JSZip, and verifies XML text and embedded media images', async () => {
    const profile = makeTestProfile({
      employeeName: '王大明',
      employeeId: 'EMP-5566',
      licensePlate: 'KLM-8899'
    });
    const trips = [
      makeTestTrip({
        tripId: 'w1',
        date: '2026-12-15',
        clientName: '新創雲端資訊',
        waypoints: ['板橋站', '林口物流'],
        distanceKm: 18.4,
        screenshotDataUrl: SAMPLE_PNG_DATA_URL
      }),
      makeTestTrip({ tripId: 'w2', date: '2026-12-19', clientName: '無圖測試客戶', distanceKm: 6.0, screenshotDataUrl: null })
    ];

    const bytes = await generateWordBuffer({ periodLabel: '2026-12', profile, trips });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(2000);

    const zip = await JSZip.loadAsync(bytes);
    const docXmlFile = zip.file('word/document.xml');
    expect(docXmlFile).not.toBeNull();

    const xml = await docXmlFile!.async('string');
    expect(xml).toContain('王大明（EMP-5566）');
    expect(xml).toContain('KLM-8899');
    expect(xml).toContain('新創雲端資訊');
    expect(xml).toContain('中途停靠點');
    expect(xml).toContain('板橋站 → 林口物流');
    expect(xml).toContain('18.4 km');
    expect(xml).toContain('無圖測試客戶');

    // Check embedded screenshot media file exists in word/media/
    const mediaFiles = Object.keys(zip.files).filter((f) => f.startsWith('word/media/') && !zip.files[f].dir);
    expect(mediaFiles.length).toBe(1);
  });

  it('IT-07: reflects cumulative additions and deletions accurately on subsequent Excel/Word re-exports', async () => {
    const testDb = createFreshTestDb('it07');
    const profile = await saveUserProfile(
      {
        employeeName: '陳小明',
        employeeId: 'EMP-2048',
        department: '北區業務一部',
        jobTitle: '業務專員',
        email: '',
        licensePlate: 'ABC-1234',
        defaultVehicle: 'car',
        carRatePerKm: 6,
        scooterRatePerKm: 3,
        defaultOriginAddress: '台北總公司',
        savedClients: [],
        savedPurposes: ['產品簡報'],
        savedRoutes: ['國道一號']
      },
      testDb
    );

    await upsertTrip(makeTestTrip({ tripId: 'c1', date: '2026-12-01', clientName: '客戶一', distanceKm: 10 }), testDb);
    await upsertTrip(makeTestTrip({ tripId: 'c2', date: '2026-12-05', clientName: '客戶二', distanceKm: 20 }), testDb);

    // First export: 2 trips
    const firstExcel = await generateExcelBuffer({
      periodLabel: '2026-12',
      profile,
      trips: await listAllTrips(testDb)
    });
    const wb1 = new ExcelJS.Workbook();
    await wb1.xlsx.load(firstExcel.buffer as ArrayBuffer);
    expect(wb1.getWorksheet('交通里程明細')!.getImages()).toHaveLength(2);

    // Add 3rd trip and delete 1st trip
    await upsertTrip(makeTestTrip({ tripId: 'c3', date: '2026-12-12', clientName: '客戶三', distanceKm: 15 }), testDb);
    await deleteTrip('c1', testDb);

    // Re-export: should contain only 客戶二 and 客戶三 (total 35 km)
    const secondWord = await generateWordBuffer({
      periodLabel: '2026-12',
      profile,
      trips: await listAllTrips(testDb)
    });
    const zip = await JSZip.loadAsync(secondWord);
    const xml = await zip.file('word/document.xml')!.async('string');
    expect(xml).not.toContain('客戶一');
    expect(xml).toContain('客戶二');
    expect(xml).toContain('客戶三');
    expect(xml).toContain('35.0 km');

    await testDb.delete();
  });

  it('IT-08: exports JSON backup, clears IndexedDB, restores completely, and safely rejects corrupted backups', async () => {
    const testDb = createFreshTestDb('it08');
    await saveUserProfile(
      {
        employeeName: '張志豪',
        employeeId: 'EMP-7788',
        department: '專案業務組',
        jobTitle: '經理',
        email: 'david@company.com',
        licensePlate: 'DEF-9999',
        defaultVehicle: 'scooter',
        carRatePerKm: 6,
        scooterRatePerKm: 4,
        defaultOriginAddress: '高雄分公司',
        savedClients: ['備份客戶A'],
        savedPurposes: ['合約簽署'],
        savedRoutes: ['市民大道高架']
      },
      testDb
    );
    await addSavedPlace('高雄分公司', '高雄市前鎮區成功二路1號', testDb);
    await upsertTrip(makeTestTrip({ tripId: 'b1', clientName: '備份客戶A', distanceKm: 9.5 }), testDb);
    await upsertTrip(makeTestTrip({ tripId: 'b2', clientName: '備份客戶B', distanceKm: 14.2 }), testDb);

    const backupPayload = await exportBackupPayload(testDb);
    const backupJsonString = JSON.stringify(backupPayload);

    // Wipe entire local DB
    await clearAllLocalData(testDb);
    expect(await listAllTrips(testDb)).toHaveLength(0);
    expect(await listSavedPlaces(testDb)).toHaveLength(0);

    // Restore from JSON
    const restoreRes = await restoreBackupPayload(backupJsonString, 'overwrite', testDb);
    expect(restoreRes.success).toBe(true);
    expect(restoreRes.tripCount).toBe(2);

    const restoredProfile = await getOrInitProfile(testDb);
    expect(restoredProfile.employeeName).toBe('張志豪');
    expect(restoredProfile.licensePlate).toBe('DEF-9999');

    const restoredPlaces = await listSavedPlaces(testDb);
    expect(restoredPlaces).toHaveLength(1);
    expect(restoredPlaces[0].label).toBe('高雄分公司');

    const restoredTrips = await listAllTrips(testDb);
    expect(restoredTrips).toHaveLength(2);
    expect(restoredTrips.find((t) => t.tripId === 'b1')?.screenshotDataUrl).toBe(SAMPLE_PNG_DATA_URL);

    // Corrupted JSON must fail without touching existing restored data
    const badRes = await restoreBackupPayload('{corrupted!!!', 'overwrite', testDb);
    expect(badRes.success).toBe(false);
    expect(await listAllTrips(testDb)).toHaveLength(2);

    // Merge mode should keep existing trips and append non-duplicate incoming trips
    const mergeJson = JSON.stringify({
      schemaVersion: '1.0',
      profile: makeTestProfile({ employeeName: '不應覆蓋既有姓名' }),
      savedPlaces: [{ id: 'p_new', label: '台北總公司', address: '台北市信義區市府路1號' }],
      trips: [makeTestTrip({ tripId: 'b3', clientName: '合併新增客戶C', distanceKm: 11.0 })]
    });
    const mergeRes = await restoreBackupPayload(mergeJson, 'merge', testDb);
    expect(mergeRes.success).toBe(true);
    expect(mergeRes.tripCount).toBe(3);
    expect((await getOrInitProfile(testDb)).employeeName).toBe('張志豪');
    expect(await listSavedPlaces(testDb)).toHaveLength(2);

    await testDb.delete();
  });

  it('IT-08b: transparently falls back to localStorage/memory when IndexedDB is blocked under file://', async () => {
    const blockedDb = createFreshTestDb('blocked_idb');
    // Force Dexie table operations to reject as browsers do under strict file:// SecurityError
    vi.spyOn(blockedDb.profile, 'get').mockRejectedValue(new Error('SecurityError: IndexedDB denied'));

    const initProfile = await getOrInitProfile(blockedDb);
    expect(isUsingFallbackStorage(blockedDb)).toBe(true);
    expect(initProfile.carRatePerKm).toBe(6);

    await saveUserProfile(
      {
        employeeName: '本機相容測試員',
        employeeId: 'EMP-0001',
        department: '測試部',
        jobTitle: '業務',
        email: '',
        licensePlate: 'AAA-1111',
        defaultVehicle: 'car',
        carRatePerKm: 7,
        scooterRatePerKm: 3,
        defaultOriginAddress: '台北總公司',
        savedClients: [],
        savedPurposes: ['例行拜訪'],
        savedRoutes: ['國道一號']
      },
      blockedDb
    );
    expect((await getOrInitProfile(blockedDb)).employeeName).toBe('本機相容測試員');

    const added = await addSavedPlace('公司', '台北市信義區市府路1號', blockedDb);
    expect(added.added).toBe(true);
    expect(await listSavedPlaces(blockedDb)).toHaveLength(1);
    await deleteSavedPlace(added.place!.id, blockedDb);
    expect(await listSavedPlaces(blockedDb)).toHaveLength(0);

    await upsertTrip(makeTestTrip({ tripId: 'fb1', distanceKm: 10 }), blockedDb);
    await upsertTrip(makeTestTrip({ tripId: 'fb1', distanceKm: 12 }), blockedDb);
    expect((await listAllTrips(blockedDb))[0].distanceKm).toBe(12);
    await deleteTrip('fb1', blockedDb);
    expect(await listAllTrips(blockedDb)).toHaveLength(0);

    await addExportLog(
      { format: 'xlsx', filename: 'test.xlsx', tripCount: 1, totalKm: 12, mode: 'download' },
      blockedDb
    );
    expect(await listExportLogs(blockedDb)).toHaveLength(1);

    const backup = JSON.stringify({
      schemaVersion: '1.0',
      profile: makeTestProfile({ employeeName: '還原測試' }),
      savedPlaces: [{ id: 'sp1', label: '據點', address: '台北市大安區' }],
      trips: [makeTestTrip({ tripId: 'fb_restored', distanceKm: 9.5 })]
    });
    expect((await restoreBackupPayload(backup, 'overwrite', blockedDb)).success).toBe(true);
    expect((await restoreBackupPayload(backup, 'merge', blockedDb)).success).toBe(true);
    expect(await listAllTrips(blockedDb)).toHaveLength(1);

    await clearAllLocalData(blockedDb);
    expect(await listAllTrips(blockedDb)).toHaveLength(0);
  });
});
