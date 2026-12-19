import { describe, expect, it } from 'vitest';
import { formatPlaceText, isDuplicatePlace, parsePlaceText } from '../../src/domain/placesParser';
import { filterTrips, formatPeriodLabel, getAvailableMonths, getAvailableYears, queryTrips } from '../../src/domain/tripFilter';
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

  it('UT-08b: supports multi-criteria filtering and sorting by origin, destination, departure/arrival time, mileage, and vehicle', () => {
    const trips = [
      makeTestTrip({
        tripId: 'a',
        date: '2026-12-18',
        departureTime: '08:30',
        arrivalTime: '09:10',
        origin: '台北總公司',
        destination: '板橋車站',
        distanceKm: 12.5,
        vehicleType: 'car'
      }),
      makeTestTrip({
        tripId: 'b',
        date: '2026-12-18',
        departureTime: '14:00',
        arrivalTime: '14:25',
        origin: '內湖科技園區',
        destination: '南港軟體園區',
        distanceKm: 6.2,
        vehicleType: 'scooter'
      }),
      makeTestTrip({
        tripId: 'c',
        date: '2026-12-19',
        departureTime: '10:00',
        arrivalTime: '11:05',
        origin: '台北總公司',
        destination: '林口物流中心',
        distanceKm: 25.8,
        vehicleType: 'car'
      })
    ];

    // Sort by distance ascending & descending
    expect(queryTrips(trips, { monthKey: '2026-12', sortBy: 'distanceKm', sortDir: 'asc' }).map((t) => t.tripId)).toEqual(['b', 'a', 'c']);
    expect(queryTrips(trips, { monthKey: '2026-12', sortBy: 'distanceKm', sortDir: 'desc' }).map((t) => t.tripId)).toEqual(['c', 'a', 'b']);

    // Sort by arrivalTime ascending
    expect(queryTrips(trips, { monthKey: '2026-12', sortBy: 'arrivalTime', sortDir: 'asc' }).map((t) => t.tripId)).toEqual(['a', 'b', 'c']);

    // Sort by vehicleType descending (scooter before car)
    expect(queryTrips(trips, { monthKey: '2026-12', sortBy: 'vehicleType', sortDir: 'desc' })[0].tripId).toBe('b');

    // Sort by origin & destination
    expect(queryTrips(trips, { monthKey: '2026-12', sortBy: 'origin', sortDir: 'asc' })).toHaveLength(3);
    expect(queryTrips(trips, { monthKey: '2026-12', sortBy: 'destination', sortDir: 'desc' })).toHaveLength(3);

    // Filter by vehicleType
    expect(queryTrips(trips, { monthKey: '2026-12', vehicleFilter: 'scooter' }).map((t) => t.tripId)).toEqual(['b']);

    // Filter by origin, destination, mileage range, and time window
    expect(
      queryTrips(trips, {
        monthKey: '2026-12',
        originFilter: '總公司',
        minKm: 15,
        maxKm: 30
      }).map((t) => t.tripId)
    ).toEqual(['c']);

    expect(
      queryTrips(trips, {
        monthKey: '2026-12',
        destinationFilter: '板橋',
        timeFrom: '08:00',
        timeTo: '10:00'
      }).map((t) => t.tripId)
    ).toEqual(['a']);
  });

  it('UT-08c: supports whole-year scope filtering, available year extraction, and period label formatting', () => {
    const trips = [
      makeTestTrip({ tripId: 'y26_12', date: '2026-12-18', monthKey: '2026-12' }),
      makeTestTrip({ tripId: 'y26_05', date: '2026-05-10', monthKey: '2026-05' }),
      makeTestTrip({ tripId: 'y25_11', date: '2025-11-02', monthKey: '2025-11' })
    ];

    expect(filterTrips(trips, '2026', '').map((t) => t.tripId)).toEqual(['y26_12', 'y26_05']);
    expect(filterTrips(trips, '2025', '').map((t) => t.tripId)).toEqual(['y25_11']);
    expect(getAvailableYears(trips, '2026')).toEqual(['2026', '2025']);

    expect(formatPeriodLabel('2026')).toBe('2026 年整年');
    expect(formatPeriodLabel('2026-12')).toBe('2026 年 12 月');
    expect(formatPeriodLabel('all')).toBe('全部累計紀錄');
    expect(formatPeriodLabel('自訂')).toBe('自訂');
  });
});
