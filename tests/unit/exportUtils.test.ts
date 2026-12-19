import { describe, expect, it } from 'vitest';
import { buildExportBaseFilename, sanitizeFilenamePart } from '../../src/domain/filename';
import { calculateResizedDimensions, parseDataUrl } from '../../src/domain/imageUtils';
import { SAMPLE_PNG_DATA_URL } from '../helpers/samplePng';

describe('filename & imageUtils (UT-09, UT-10, UT-11)', () => {
  it('UT-09: builds safe personalized export filenames and strips illegal OS characters', () => {
    expect(sanitizeFilenamePart('陳/小:明*?<>|')).toBe('陳_小_明');
    expect(
      buildExportBaseFilename('2026-12', { employeeName: '陳小明', employeeId: 'EMP-2048' })
    ).toBe('2026-12_陳小明_EMP-2048_交通里程紀錄');
    expect(
      buildExportBaseFilename('2026', { employeeName: '陳小明', employeeId: 'EMP-2048' })
    ).toBe('2026年_陳小明_EMP-2048_交通里程紀錄');
    expect(
      buildExportBaseFilename('all', { employeeName: '林佳穎', employeeId: '' })
    ).toBe('全部紀錄_林佳穎_交通里程紀錄');
  });

  it('UT-10: parses valid PNG/JPEG DataURLs into extension and Uint8Array bytes', () => {
    const parsed = parseDataUrl(SAMPLE_PNG_DATA_URL);
    expect(parsed).not.toBeNull();
    expect(parsed?.extension).toBe('png');
    expect(parsed?.mimeType).toBe('image/png');
    expect(parsed?.bytes).toBeInstanceOf(Uint8Array);
    expect(parsed!.bytes.length).toBeGreaterThan(20);

    expect(parseDataUrl('not-a-data-url')).toBeNull();
  });

  it('UT-11: scales oversized image dimensions proportionally and preserves smaller images', () => {
    expect(calculateResizedDimensions(2400, 1200, 1200)).toEqual({ width: 1200, height: 600 });
    expect(calculateResizedDimensions(800, 400, 1200)).toEqual({ width: 800, height: 400 });
    expect(calculateResizedDimensions(0, 400, 1200)).toEqual({ width: 0, height: 0 });
  });
});
