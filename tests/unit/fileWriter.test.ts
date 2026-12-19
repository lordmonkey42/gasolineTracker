import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  pickLocalFileForOverwrite,
  supportsFileSystemAccess,
  triggerBlobDownload,
  writeBytesToHandleOrDownload
} from '../../src/exporters/fileWriter';

afterEach(() => {
  vi.restoreAllMocks();
  delete (window as unknown as Record<string, unknown>).showSaveFilePicker;
});

describe('fileWriter (File System Access API overwrite & download fallback)', () => {
  it('detects File System Access API support and picks file handle when available', async () => {
    expect(supportsFileSystemAccess()).toBe(false);
    expect(await pickLocalFileForOverwrite('test.xlsx', 'xlsx')).toBeNull();

    const mockHandle = {
      name: '2026-12_陳小明_交通里程紀錄.xlsx',
      createWritable: vi.fn()
    };
    const pickerSpy = vi.fn().mockResolvedValue(mockHandle);
    (window as unknown as Record<string, unknown>).showSaveFilePicker = pickerSpy;

    expect(supportsFileSystemAccess()).toBe(true);
    const picked = await pickLocalFileForOverwrite('2026-12_陳小明_交通里程紀錄.xlsx', 'xlsx');
    expect(picked).toBe(mockHandle);
    expect(pickerSpy).toHaveBeenCalledOnce();

    const pickedDocx = await pickLocalFileForOverwrite('report.docx', 'docx');
    expect(pickedDocx).toBe(mockHandle);
  });

  it('writes bytes directly to bound file handle (overwrite mode) and falls back to blob download on failure or no handle', async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);
    const handle = {
      name: 'bound.xlsx',
      createWritable: vi.fn().mockResolvedValue({ write, close })
    };

    const bytes = new Uint8Array([1, 2, 3, 4]);
    const overwriteMode = await writeBytesToHandleOrDownload(
      bytes,
      'bound.xlsx',
      'application/octet-stream',
      handle
    );
    expect(overwriteMode).toBe('overwrite');
    expect(write).toHaveBeenCalledWith(bytes);
    expect(close).toHaveBeenCalledOnce();

    // Fallback download when handle throws
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const brokenHandle = {
      name: 'broken.xlsx',
      createWritable: vi.fn().mockRejectedValue(new Error('permission revoked'))
    };
    const fallbackMode = await writeBytesToHandleOrDownload(
      bytes,
      'fallback.xlsx',
      'application/octet-stream',
      brokenHandle
    );
    expect(fallbackMode).toBe('download');
    expect(clickSpy).toHaveBeenCalledOnce();

    // Direct blob download helper
    triggerBlobDownload(new Blob(['hello'], { type: 'text/plain' }), 'hello.txt');
    expect(clickSpy).toHaveBeenCalledTimes(2);
  });
});
