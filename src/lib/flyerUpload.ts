import { localizeError } from './publicErrors.ts';
/**
 * Browserseitige Bildkomprimierung für temporäre Flyer-Uploads auf /melden/.
 * Zielgröße: <= 650 KB (passt sicher in D1 submission_flyers und /api/submit).
 */

export const MAX_CLIENT_FLYER_INPUT_BYTES = 15 * 1024 * 1024; // 15 MB Rohdatei akzeptieren
export const MAX_COMPRESSED_FLYER_BYTES = 650 * 1024;
const MAX_DIMENSION_PX = 1600;

export interface CompressedFlyerResult {
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
}

function estimateDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return 0;
  const b64 = dataUrl.slice(comma + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - padding;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const timer = window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(localizeError('Bildladen hat zu lange gedauert (Timeout nach 8 s).')));
    }, 8_000);
    img.onload = () => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(objectUrl);
      reject(new Error(localizeError('Bild konnte nicht gelesen werden.')));
    };
    img.src = objectUrl;
  });
}

export async function compressFlyerImage(file: File): Promise<CompressedFlyerResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error(localizeError('Bitte eine Bilddatei auswählen (JPEG, PNG oder WebP).'));
  }
  if (file.size > MAX_CLIENT_FLYER_INPUT_BYTES) {
    throw new Error(localizeError('Die Datei ist zu groß (max. 15 MB).'));
  }

  const img = await loadImageFromFile(file);
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (!width || !height) {
    throw new Error(localizeError('Ungültige Bildabmessungen.'));
  }

  const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(width, height));
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(localizeError('Canvas wird von diesem Browser nicht unterstützt.'));
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // WebP zuerst versuchen (bessere Kompression), dann JPEG als universeller Fallback
  const candidates: Array<{ mime: string; quality: number }> = [
    { mime: 'image/webp', quality: 0.82 },
    { mime: 'image/webp', quality: 0.68 },
    { mime: 'image/jpeg', quality: 0.82 },
    { mime: 'image/jpeg', quality: 0.65 },
    { mime: 'image/jpeg', quality: 0.5 },
  ];

  for (const { mime, quality } of candidates) {
    const dataUrl = canvas.toDataURL(mime, quality);
    if (!dataUrl.startsWith(`data:${mime};base64,`)) continue;
    const sizeBytes = estimateDataUrlBytes(dataUrl);
    if (sizeBytes > 0 && sizeBytes <= MAX_COMPRESSED_FLYER_BYTES) {
      return { dataUrl, mimeType: mime, sizeBytes };
    }
  }

  // Letzter Versuch: kleiner skalieren
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = Math.max(1, Math.round(width * 0.65));
  smallCanvas.height = Math.max(1, Math.round(height * 0.65));
  const smallCtx = smallCanvas.getContext('2d');
  if (smallCtx) {
    smallCtx.fillStyle = '#ffffff';
    smallCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
    smallCtx.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
    const dataUrl = smallCanvas.toDataURL('image/jpeg', 0.6);
    const sizeBytes = estimateDataUrlBytes(dataUrl);
    if (sizeBytes > 0 && sizeBytes <= MAX_COMPRESSED_FLYER_BYTES) {
      return { dataUrl, mimeType: 'image/jpeg', sizeBytes };
    }
  }

  throw new Error(localizeError('Der Flyer konnte nicht weit genug verkleinert werden (max. 650 KB).'));
}
