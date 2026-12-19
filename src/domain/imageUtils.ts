export interface ParsedDataUrl {
  mimeType: string;
  extension: 'png' | 'jpeg';
  base64: string;
  bytes: Uint8Array;
}

export function calculateResizedDimensions(
  width: number,
  height: number,
  maxWidth = 1200
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: 0, height: 0 };
  }
  if (width <= maxWidth) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const ratio = maxWidth / width;
  return {
    width: Math.round(maxWidth),
    height: Math.round(height * ratio)
  };
}

export function parseDataUrl(dataUrl: string): ParsedDataUrl | null {
  const match = (dataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;

  const mimeType = match[1].toLowerCase();
  const base64 = match[2];
  const extension: 'png' | 'jpeg' = mimeType.includes('png') ? 'png' : 'jpeg';

  let bytes: Uint8Array;
  if (typeof atob === 'function') {
    const binary = atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
  } else {
    bytes = new Uint8Array(Buffer.from(base64, 'base64'));
  }

  return { mimeType, extension, base64, bytes };
}

export function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('無法讀取圖片內容'));
      }
    };
    reader.onerror = () => reject(new Error('圖片讀取失敗'));
    reader.readAsDataURL(file);
  });
}

export function compressImageDataUrl(
  dataUrl: string,
  maxWidth = 1200,
  quality = 0.84
): Promise<string> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      resolve(dataUrl);
      return;
    }

    let testCtx: CanvasRenderingContext2D | null = null;
    try {
      const probeCanvas = document.createElement('canvas');
      testCtx = typeof probeCanvas.getContext === 'function' ? probeCanvas.getContext('2d') : null;
    } catch {
      testCtx = null;
    }
    if (!testCtx) {
      resolve(dataUrl);
      return;
    }

    let settled = false;
    const finish = (result: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };

    const timer = setTimeout(() => finish(dataUrl), 1500);

    const img = new Image();
    img.onload = () => {
      try {
        const dims = calculateResizedDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height, maxWidth);
        if (dims.width <= 0 || dims.height <= 0) {
          finish(dataUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = dims.width;
        canvas.height = dims.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, dims.width, dims.height);
        ctx.drawImage(img, 0, 0, dims.width, dims.height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        finish(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        finish(dataUrl);
      }
    };
    img.onerror = () => finish(dataUrl);
    img.src = dataUrl;
  });
}
