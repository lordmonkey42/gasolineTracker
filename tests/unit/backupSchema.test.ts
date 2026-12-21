import { describe, expect, it } from 'vitest';
import { mergeTripsByLatest, validateAndNormalizeBackup } from '../../src/domain/backupSchema';
import { makeTestProfile, makeTestTrip } from '../helpers/samplePng';

describe('backupSchema (UT-12, UT-13, UT-14)', () => {
  it('UT-12: validates valid JSON backup and normalizes missing optional defaults', () => {
    const raw = JSON.stringify({
      schemaVersion: '1.0',
      profile: { employeeName: '林佳穎', carRatePerKm: 8 },
      savedPlaces: [{ label: '總公司', address: '台北市信義區市府路1號' }],
      trips: [
        {
          tripId: 't1',
          date: '2026-12-19',
          origin: '台北總公司',
          waypoints: ['內湖園區', '  ', '南港園區'],
          destination: '台北總公司',
          distanceKm: 12.5
        }
      ]
    });

    const result = validateAndNormalizeBackup(raw);
    expect(result.valid).toBe(true);
    expect(result.payload?.profile.employeeName).toBe('林佳穎');
    expect(result.payload?.profile.carRatePerKm).toBe(8);
    expect(result.payload?.profile.scooterRatePerKm).toBe(3); // default filled
    expect(result.payload?.trips[0].monthKey).toBe('2026-12');
    expect(result.payload?.trips[0].waypoints).toEqual(['內湖園區', '南港園區']);
    expect(result.payload?.trips[0].googleMapsUrl).toContain('google.com/maps/dir');
    expect(new URL(result.payload!.trips[0].googleMapsUrl).searchParams.get('waypoints')).toBe('內湖園區|南港園區');
  });

  it('UT-13: rejects invalid JSON, non-object inputs, and missing trips array safely', () => {
    expect(validateAndNormalizeBackup('{invalid json').valid).toBe(false);
    expect(validateAndNormalizeBackup(null).valid).toBe(false);
    expect(validateAndNormalizeBackup({ profile: makeTestProfile() }).valid).toBe(false);
    expect(
      validateAndNormalizeBackup({
        trips: [{ date: 'bad-date', origin: '', destination: '', distanceKm: 5 }]
      }).valid
    ).toBe(false);
  });

  it('UT-14: merges incoming trips by tripId keeping the latest updatedAt version', () => {
    const existing = [
      makeTestTrip({ tripId: 't1', clientName: '舊名稱', updatedAt: '2026-12-19T10:00:00.000Z' }),
      makeTestTrip({ tripId: 't2', clientName: '原紀錄二', updatedAt: '2026-12-19T11:00:00.000Z' })
    ];
    const incoming = [
      makeTestTrip({ tripId: 't1', clientName: '更新後名稱', updatedAt: '2026-12-19T12:00:00.000Z' }),
      makeTestTrip({ tripId: 't2', clientName: '過時版本', updatedAt: '2026-12-19T08:00:00.000Z' }),
      makeTestTrip({ tripId: 't3', clientName: '新紀錄三', updatedAt: '2026-12-19T13:00:00.000Z' })
    ];

    const merged = mergeTripsByLatest(existing, incoming);
    expect(merged).toHaveLength(3);
    expect(merged.find((t) => t.tripId === 't1')?.clientName).toBe('更新後名稱');
    expect(merged.find((t) => t.tripId === 't2')?.clientName).toBe('原紀錄二');
    expect(merged.find((t) => t.tripId === 't3')?.clientName).toBe('新紀錄三');
  });
});
