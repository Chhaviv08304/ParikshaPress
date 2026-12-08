import type { UploadedImage } from '../types/exam';

/**
 * Compresses/resizes uploaded study material photos on the client so multiple
 * high-megapixel phone photos stay fast and well within API payload limits
 * while preserving crisp text legibility.
 */
export async function processUploadedImageFile(file: File): Promise<UploadedImage> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const { base64, mimeType, previewUrl, width, height } = await resizeIfLarge(
    rawDataUrl,
    file.type || 'image/jpeg',
    1600,
    0.88
  );

  return {
    id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    mimeType,
    base64,
    previewUrl,
    note: '',
    width,
    height,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function resizeIfLarge(
  dataUrl: string,
  originalMime: string,
  maxDim: number,
  quality: number
): Promise<{
  base64: string;
  mimeType: string;
  previewUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      const needsResize = width > maxDim || height > maxDim;

      if (!needsResize && (originalMime === 'image/jpeg' || originalMime === 'image/png' || originalMime === 'image/webp')) {
        const commaIdx = dataUrl.indexOf(',');
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          mimeType: originalMime,
          previewUrl: dataUrl,
          width,
          height,
        });
        return;
      }

      if (width > height && width > maxDim) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else if (height >= width && height > maxDim) {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        const commaIdx = dataUrl.indexOf(',');
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          mimeType: originalMime,
          previewUrl: dataUrl,
          width: img.width,
          height: img.height,
        });
        return;
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const outMime = 'image/jpeg';
      const outUrl = canvas.toDataURL(outMime, quality);
      const commaIdx = outUrl.indexOf(',');
      resolve({
        base64: commaIdx >= 0 ? outUrl.slice(commaIdx + 1) : outUrl,
        mimeType: outMime,
        previewUrl: outUrl,
        width,
        height,
      });
    };
    img.onerror = () => {
      const commaIdx = dataUrl.indexOf(',');
      resolve({
        base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
        mimeType: originalMime,
        previewUrl: dataUrl,
        width: 0,
        height: 0,
      });
    };
    img.src = dataUrl;
  });
}
