import { describe, expect, it } from 'vitest';
import {
  buildGoogleMapsDirectionsUrl,
  formatTripStops,
  normalizeWaypoints,
  stripPlaceLabel
} from '../../src/domain/mapsUrl';

describe('mapsUrl (UT-03, UT-04)', () => {
  it('UT-03: strips parenthesized labels and builds driving Google Maps URL with encoded Chinese addresses', () => {
    expect(stripPlaceLabel('台北市信義區市府路1號（台北總公司）')).toBe('台北市信義區市府路1號');
    expect(stripPlaceLabel('新北市板橋區縣民大道二段7號 (宏遠科技)')).toBe('新北市板橋區縣民大道二段7號');

    const url = buildGoogleMapsDirectionsUrl(
      '台北市信義區市府路1號（台北總公司）',
      '新北市板橋區縣民大道二段7號（宏遠科技）',
      'car'
    );
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe('https://www.google.com/maps/dir/');
    expect(parsed.searchParams.get('api')).toBe('1');
    expect(parsed.searchParams.get('origin')).toBe('台北市信義區市府路1號');
    expect(parsed.searchParams.get('destination')).toBe('新北市板橋區縣民大道二段7號');
    expect(parsed.searchParams.get('waypoints')).toBeNull();
    expect(parsed.searchParams.get('travelmode')).toBe('driving');
  });

  it('UT-04: sets travelmode=two_wheeler for scooter trips', () => {
    const url = buildGoogleMapsDirectionsUrl('台北車站', '內湖科學園區', 'scooter');
    const parsed = new URL(url);
    expect(parsed.searchParams.get('travelmode')).toBe('two_wheeler');
  });

  it('UT-04b: builds multi-stop round-trip URL (A -> B -> C -> D -> A) with pipe-separated waypoints', () => {
    const waypoints = [
      '新北市板橋區縣民大道二段7號（客戶B）',
      '  ',
      '台北市內湖區瑞光路513巷 (客戶C)',
      '台北市南港區三重路19-10號'
    ];
    expect(normalizeWaypoints(waypoints)).toEqual([
      '新北市板橋區縣民大道二段7號（客戶B）',
      '台北市內湖區瑞光路513巷 (客戶C)',
      '台北市南港區三重路19-10號'
    ]);

    const url = buildGoogleMapsDirectionsUrl(
      '台北市信義區市府路1號（台北總公司）',
      '台北市信義區市府路1號（台北總公司）',
      'car',
      waypoints
    );
    const parsed = new URL(url);
    expect(parsed.searchParams.get('origin')).toBe('台北市信義區市府路1號');
    expect(parsed.searchParams.get('destination')).toBe('台北市信義區市府路1號');
    expect(parsed.searchParams.get('waypoints')).toBe(
      '新北市板橋區縣民大道二段7號|台北市內湖區瑞光路513巷|台北市南港區三重路19-10號'
    );
    expect(formatTripStops('台北總公司', '台北總公司', ['客戶B', '客戶C', '客戶D'])).toBe(
      '台北總公司 → 客戶B → 客戶C → 客戶D → 台北總公司'
    );
  });
});
