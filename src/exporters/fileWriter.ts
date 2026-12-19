export interface LocalFileHandleLike {
  name: string;
  createWritable(): Promise<{
    write(data: Uint8Array | Blob | string): Promise<void>;
    close(): Promise<void>;
  }>;
}

interface SavePickerWindow extends Window {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<LocalFileHandleLike>;
}

export function supportsFileSystemAccess(): boolean {
  return typeof window !== 'undefined' && typeof (window as SavePickerWindow).showSaveFilePicker === 'function';
}

export async function pickLocalFileForOverwrite(
  suggestedName: string,
  kind: 'xlsx' | 'docx'
): Promise<LocalFileHandleLike | null> {
  const win = window as SavePickerWindow;
  if (typeof win.showSaveFilePicker !== 'function') {
    return null;
  }

  const accept: Record<string, string[]> =
    kind === 'xlsx'
      ? { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] }
      : { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] };

  try {
    return await win.showSaveFilePicker({
      suggestedName,
      types: [{ description: kind === 'xlsx' ? 'Excel 活頁簿 (.xlsx)' : 'Word 文件 (.docx)', accept }]
    });
  } catch {
    return null;
  }
}

export async function writeBytesToHandleOrDownload(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  handle?: LocalFileHandleLike | null
): Promise<'overwrite' | 'download'> {
  if (handle) {
    try {
      const writable = await handle.createWritable();
      await writable.write(bytes);
      await writable.close();
      return 'overwrite';
    } catch {
      // Fall through to standard browser download if permission expired or revoked
    }
  }

  triggerBlobDownload(new Blob([bytes as BlobPart], { type: mimeType }), filename);
  return 'download';
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
