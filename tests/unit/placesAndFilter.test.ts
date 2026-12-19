import { describe, expect, it } from 'vitest';
import { formatPlaceText, isDuplicatePlace, parsePlaceText } from '../../src/domain/placesParser';
import { filterTrips, getAvailableMonths } from '../../src/domain/tripFilter';
import { makeTestTrip } from '../helpers/samplePng';

describe('placesParser & tripFilter (UT-07, UT-08)', () => {
  it('UT-07: parses address/label pairs and detects duplicate addresses case-insensitively', () => {
    expect(parsePlaceText('台北市信義區市府路1號（台北總公司）')).toEqual({
      address: '台北市信義區市府路1號',
      label: '台北總公司'
    });
    expect(parsePlaceText('新北市板橋區縣民大道二段7號(板橋站)')).toEqual({
      address: '新北市板橋區縣民大道二段7號',
      label: '板橋站'
    });
    expect(parsePlaceText('新竹市東區力行二路1號')).toEqual({
      address: '新竹市東區力行二路1號',
      label: '新竹市東區力行二路1'
    });
    expect(formatPlaceText({ label: '總公司', address: '台北市信義區市府路1號' })).toBe(
      '台北市信義區市府路1號（總公司）'
    );

    const existing = [{ label: 'HQ', address: '123 Main St' }];
    expect(isDuplicatePlace(existing, '  123 main st ')).toBe(true);
    expect(isDuplicatePlace(existing, '456 Second Ave')).toBe(false);
  });

  it('UT-08: filters trips by month and keyword case-insensitively and sorts descending', () => {
    const trips = [
      makeTestTrip({ tripId: 't1', date: '2026-12-10', monthKey: '2026-12', departureTime: '09:00', clientName: 'Alpha Corp' }),
      makeTestTrip({ tripId: 't2', date: '2026-12-18', monthKey: '2026-12', departureTime: '14:00', clientName: 'Beta Tech' }),
      makeTestTrip({ tripId: 't3', date: '2026-11-25', monthKey: '2026-11', departureTime: '11:00', clientName: 'Alpha Branch' })
    ];

    const decOnly = filterTrips(trips, '2026-12', '');
    expect(decOnly.map((t) => t.tripId)).toEqual(['t2', 't1']);

    const keywordAll = filterTrips(trips, 'all', 'alpha');
    expect(keywordAll.map((t) => t.tripId)).toEqual(['t1', 't3']);

    expect(getAvailableMonths(trips, '2026-12')).toEqual(['2026-12', '2026-11']);
  });
});
