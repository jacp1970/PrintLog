import type { JobImage } from '../types';
import { generateId } from './format';

const MAX_LONGEST_SIDE = 1200;
const COMPRESSION_QUALITY = 0.78;

let cachedWebPSupport: boolean | null = null;

function supportsWebPEncoding(): boolean {
  if (cachedWebPSupport !== null) return cachedWebPSupport;
  try {
    const testCanvas = document.createElement('canvas');
    testCanvas.width = 2;
    testCanvas.height = 2;
    const dataUrl = testCanvas.toDataURL('image/webp', COMPRESSION_QUALITY);
    cachedWebPSupport = dataUrl.startsWith('data:image/webp');
  } catch {
    cachedWebPSupport = false;
  }
  return cachedWebPSupport;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

export interface CompressedPhotoResult {
  image: JobImage;
  sizeKB: number;
  width: number;
  height: number;
  format: 'webp' | 'jpeg';
}

/**
 * Mandatory HTML5 Canvas compression before saving to IndexedDB:
 * Resizes proportionally to max 1200px on the longest side and encodes
 * as WebP (or JPEG fallback) at 0.78 quality (~100-150 KB).
 */
export async function compressImageFile(file: File): Promise<CompressedPhotoResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('El archivo seleccionado no es una imagen válida.');
  }

  let sourceWidth: number;
  let sourceHeight: number;
  let drawSource: CanvasImageSource;
  let cleanupBitmap: (() => void) | null = null;

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
      cleanupBitmap = () => bitmap.close();
    } catch {
      const img = await loadImageElement(file);
      sourceWidth = img.naturalWidth || img.width;
      sourceHeight = img.naturalHeight || img.height;
      drawSource = img;
    }
  } else {
    const img = await loadImageElement(file);
    sourceWidth = img.naturalWidth || img.width;
    sourceHeight = img.naturalHeight || img.height;
    drawSource = img;
  }

  try {
    let targetWidth = sourceWidth;
    let targetHeight = sourceHeight;

    const longestSide = Math.max(sourceWidth, sourceHeight);
    if (longestSide > MAX_LONGEST_SIDE) {
      const scale = MAX_LONGEST_SIDE / longestSide;
      targetWidth = Math.max(1, Math.round(sourceWidth * scale));
      targetHeight = Math.max(1, Math.round(sourceHeight * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('No se pudo inicializar el lienzo de compresión.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // White background in case of transparent PNG converted to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);

    const useWebP = supportsWebPEncoding();
    const mimeType = useWebP ? 'image/webp' : 'image/jpeg';
    const dataUrl = canvas.toDataURL(mimeType, COMPRESSION_QUALITY);

    // Approximate decoded binary size from base64 dataUrl
    const base64Length = dataUrl.length - (dataUrl.indexOf(',') + 1);
    const approxBytes = Math.round((base64Length * 3) / 4);

    return {
      image: {
        id: generateId(),
        dataUrl,
        createdAt: new Date().toISOString(),
      },
      sizeKB: Math.max(1, Math.round(approxBytes / 1024)),
      width: targetWidth,
      height: targetHeight,
      format: useWebP ? 'webp' : 'jpeg',
    };
  } finally {
    if (cleanupBitmap) cleanupBitmap();
  }
}
