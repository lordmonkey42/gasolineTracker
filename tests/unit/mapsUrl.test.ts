import { describe, expect, it } from 'vitest';
import { buildGoogleMapsDirectionsUrl, stripPlaceLabel } from '../../src/domain/mapsUrl';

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
    expect(parsed.searchParams.get('travelmode')).toBe('driving');
  });

  it('UT-04: sets travelmode=two_wheeler for scooter trips', () => {
    const url = buildGoogleMapsDirectionsUrl('台北車站', '內湖科學園區', 'scooter');
    const parsed = new URL(url);
    expect(parsed.searchParams.get('travelmode')).toBe('two_wheeler');
  });
});
